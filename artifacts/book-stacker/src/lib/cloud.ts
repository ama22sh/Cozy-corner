/**
 * Cloud save: backs up the game's saved data to our server, in the background.
 *
 * The game keeps working from this device's storage at all times; the cloud is
 * a copy. On the first run this device signs in as a guest (no form), then
 * every 30 seconds, and when the game is hidden, any change is uploaded.
 *
 * Every upload names the cloud version it was based on. If another device
 * saved in between, the server refuses (409) and sends its copy: the copy with
 * more progress is kept. A brand-new device with no progress takes the cloud
 * copy. (For guests this matters little; it matters once accounts let one
 * player use several devices.)
 */
import { useEffect, useState } from "react";

const PACKED = import.meta.env.VITE_HASH_ROUTER === "1";
const EXPLICIT = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "");
/**
 * Where the API is. The website uses its own /api; the Android app's packed
 * game has no server of its own, so it needs VITE_API_URL at build time, and
 * cloud save stays off without it.
 */
export const API: string | null = EXPLICIT
  ? `${EXPLICIT}/api`
  : PACKED
    ? null
    : `${import.meta.env.BASE_URL.replace(/\/$/, "")}/api`;

/** Must match SAVE_KEY on the server (artifacts/api-server/src/lib/saveData.ts). */
const SAVE_KEY = /^(book-stacker-[a-z0-9-]{1,48}|book-pos-\d{1,9}|cozy-lamp-on)$/;
const DEVICE_ONLY = new Set(["book-stacker-shelf-zone-v2", "book-stacker-show-zones"]);
const PROGRESS_KEY = "book-stacker-progress-v1";

/** This device's sign-in and sync bookkeeping. Its name is outside SAVE_KEY, so it is never uploaded. */
const STATE_KEY = "cozy-cloud-v1";
const EVENT = "cozy-cloud-changed";
const EVERY_MS = 30_000;

export type State = {
  token: string;
  playerId: string;
  /** Cloud version this device last matched (0 = never synced). */
  version: number;
  /** Fingerprint of the last data uploaded or downloaded. */
  lastSynced: string | null;
  lastSyncedAt: number | null;
  /** The account signed in on this device (null for a guest), kept for showing offline. */
  account?: AccountInfo | null;
};

export type AccountInfo = { email: string | null; displayName: string | null; emailVerified: boolean };

export type CloudStatus = {
  enabled: boolean;
  playerId: string | null;
  account: AccountInfo | null;
  lastSyncedAt: number | null;
  /** The last attempt failed (offline, server down…). Retried automatically. */
  error: boolean;
};

let lastError = false;

export function readState(): State | null {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    return raw ? (JSON.parse(raw) as State) : null;
  } catch {
    return null;
  }
}
export function writeState(s: State | null) {
  try {
    if (s) localStorage.setItem(STATE_KEY, JSON.stringify(s));
    else localStorage.removeItem(STATE_KEY);
  } catch {
    /* storage unavailable */
  }
  window.dispatchEvent(new Event(EVENT));
}

/** Email of an account whose sign-in stopped working on this device (password changed elsewhere…). */
const SIGNED_OUT_KEY = "cozy-cloud-signed-out";
export function signedOutEmail(): string | null {
  try {
    return localStorage.getItem(SIGNED_OUT_KEY);
  } catch {
    return null;
  }
}
export function clearSignedOutNotice() {
  try {
    localStorage.removeItem(SIGNED_OUT_KEY);
  } catch {
    /* storage unavailable */
  }
}
/** The server refused this device's sign-in: remember who it was, then carry on as a new guest. */
function signedOut(s: State) {
  try {
    if (s.account) localStorage.setItem(SIGNED_OUT_KEY, s.account.email ?? "your account");
  } catch {
    /* storage unavailable */
  }
  writeState(null);
}

export type Snapshot = Record<string, string>;

/** The game's saved keys, in a stable order. */
export function snapshot(): Snapshot {
  const out: Snapshot = {};
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && SAVE_KEY.test(k) && !DEVICE_ONLY.has(k)) keys.push(k);
    }
    for (const k of keys.sort()) out[k] = localStorage.getItem(k) ?? "";
  } catch {
    /* storage unavailable */
  }
  return out;
}

/** Short fingerprint (FNV-1a) so the bookkeeping does not store a second copy of the save. */
export function fingerprint(s: Snapshot): string {
  const str = JSON.stringify(s);
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `${(h >>> 0).toString(36)}-${str.length}`;
}

/** How far a save has got: finished levels and stars count most, then how much is stored. */
export function progressScore(s: Snapshot | null): number {
  if (!s) return 0;
  let score = Object.keys(s).length;
  try {
    const p = JSON.parse(s[PROGRESS_KEY] ?? "null") as { levels?: Record<string, { stars?: number; completed?: boolean }> } | null;
    for (const l of Object.values(p?.levels ?? {})) score += (l.completed ? 100 : 0) + (l.stars ?? 0) * 10;
  } catch {
    /* unreadable progress counts as none */
  }
  return score;
}

/** Replaces this device's saved keys with a cloud copy, then restarts the game so every screen reads it. */
export function applyAndReload(data: Snapshot) {
  try {
    for (const k of Object.keys(snapshot())) if (!(k in data)) localStorage.removeItem(k);
    for (const [k, v] of Object.entries(data)) if (SAVE_KEY.test(k) && !DEVICE_ONLY.has(k)) localStorage.setItem(k, v);
  } catch {
    return;
  }
  window.location.reload();
}

export async function call<T>(path: string, init: RequestInit & { token?: string } = {}): Promise<{ status: number; body: T }> {
  const { token, ...rest } = init;
  const res = await fetch(`${API}${path}`, {
    ...rest,
    headers: {
      ...(rest.body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  const body = (await res.json().catch(() => null)) as T;
  return { status: res.status, body };
}

export type CloudSave = { data: Snapshot | null; version: number };

async function ensureSignedIn(): Promise<State | null> {
  const s = readState();
  if (s) return s;
  const r = await call<{ playerId: string; token: string }>("/auth/guest", { method: "POST" });
  if (r.status !== 201) return null;
  const fresh: State = { token: r.body.token, playerId: r.body.playerId, version: 0, lastSynced: null, lastSyncedAt: null };
  writeState(fresh);
  return fresh;
}

async function upload(s: State, data: Snapshot, baseVersion: number, firstRun: boolean): Promise<void> {
  const r = await call<{ version: number; current?: CloudSave }>("/save", {
    method: "PUT",
    token: s.token,
    body: JSON.stringify({ data, baseVersion }),
  });
  if (r.status === 200) {
    writeState({ ...s, version: r.body.version, lastSynced: fingerprint(data), lastSyncedAt: Date.now() });
    return;
  }
  if (r.status === 409 && r.body.current) {
    const cloud = r.body.current;
    // Mid-game, never swap the save under the player: theirs is kept and wins next round.
    if (firstRun && progressScore(cloud.data) > progressScore(data) && cloud.data) {
      writeState({ ...s, version: cloud.version, lastSynced: fingerprint(cloud.data), lastSyncedAt: Date.now() });
      applyAndReload(cloud.data);
      return;
    }
    await upload(s, data, cloud.version, false);
    return;
  }
  if (r.status === 401) {
    // The sign-in was revoked or the player deleted: start over as a new guest next time.
    signedOut(s);
    return;
  }
  throw new Error(`cloud save failed (${r.status})`);
}

let running: Promise<void> | null = null;

async function syncOnce(firstRun: boolean): Promise<void> {
  if (!API || (typeof navigator !== "undefined" && navigator.onLine === false)) return;
  const s = await ensureSignedIn();
  if (!s) throw new Error("could not sign in as a guest");
  const local = snapshot();

  if (s.version === 0 || firstRun) {
    // First sync on this device (or a fresh start): look before overwriting anything.
    const r = await call<CloudSave>("/save", { token: s.token });
    if (r.status === 401) return signedOut(s);
    if (r.status !== 200) throw new Error(`cloud read failed (${r.status})`);
    const cloud = r.body;
    if (cloud.data && cloud.version !== s.version && progressScore(cloud.data) > progressScore(local)) {
      writeState({ ...s, version: cloud.version, lastSynced: fingerprint(cloud.data), lastSyncedAt: Date.now() });
      applyAndReload(cloud.data);
      return;
    }
    if (fingerprint(local) === s.lastSynced && cloud.version === s.version) return;
    return upload(s, local, cloud.version, firstRun);
  }

  if (fingerprint(local) === s.lastSynced) return;
  return upload(s, local, s.version, false);
}

/** While signing in or out, syncing waits, so nothing is uploaded to the wrong player. */
let paused = false;
export async function pauseSync(): Promise<void> {
  paused = true;
  await running;
}
export function resumeSync() {
  paused = false;
}

/** Runs one sync, unless one is already running. Never throws. */
export function syncNow(firstRun = false): Promise<void> {
  if (paused) return Promise.resolve();
  running ??= syncOnce(firstRun)
    .then(() => {
      lastError = false;
    })
    .catch(() => {
      lastError = true;
    })
    .finally(() => {
      running = null;
      window.dispatchEvent(new Event(EVENT));
    });
  return running;
}

let started = false;
/** Called once at start-up (main.tsx). */
export function startCloudSync() {
  if (started || !API) return;
  started = true;
  // A short delay so start-up work (music, first screen) goes first.
  setTimeout(() => void syncNow(true), 3000);
  setInterval(() => void syncNow(), EVERY_MS);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") void syncNow();
  });
  window.addEventListener("online", () => void syncNow());
}

export function cloudStatus(): CloudStatus {
  const s = readState();
  return {
    enabled: API !== null,
    playerId: s?.playerId ?? null,
    account: s?.account ?? null,
    lastSyncedAt: s?.lastSyncedAt ?? null,
    error: lastError,
  };
}

export function useCloudStatus(): CloudStatus {
  const [status, setStatus] = useState(cloudStatus);
  useEffect(() => {
    const update = () => setStatus(cloudStatus());
    window.addEventListener(EVENT, update);
    return () => window.removeEventListener(EVENT, update);
  }, []);
  return status;
}
