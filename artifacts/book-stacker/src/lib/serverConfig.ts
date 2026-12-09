/**
 * Server control of the game (GET /api/config), read at start-up and every
 * 15 minutes:
 *  - minClientVersion: older apps must update (a blocking screen).
 *  - latestClientVersion: a newer app exists (a dismissible note).
 *  - maintenance: a message, and cloud save pauses while it is on.
 *  - serverTime: the server's clock, so daily rewards and lives refill don't
 *    depend on the phone's clock being right.
 * Change these on Railway (MIN_CLIENT_VERSION, LATEST_CLIENT_VERSION,
 * MAINTENANCE_MESSAGE) without a new release. Offline, the game just plays.
 */
import { useEffect, useState } from "react";
import { API, pauseSync, resumeSync } from "@/lib/cloud";

/** This build's version: mobile/app.json expo.version, set at build time. */
export const APP_VERSION: string = __APP_VERSION__;
export const STORE_URL = "https://play.google.com/store/apps/details?id=com.cozycorner.bookstacker";

type Config = {
  minClientVersion: string;
  latestClientVersion: string | null;
  maintenance: { active: boolean; message: string | null };
  serverTime: number;
};

export type ServerNotice = {
  mustUpdate: boolean;
  canUpdate: boolean;
  maintenance: string | null;
};

/** Device-only (outside the cloud save's key pattern). */
const OFFSET_KEY = "cozy-clock-offset";
const EVENT = "cozy-server-config";
const EVERY_MS = 15 * 60_000;

let notice: ServerNotice = { mustUpdate: false, canUpdate: false, maintenance: null };
let offset = (() => {
  const n = Number(localStorage.getItem(OFFSET_KEY));
  return Number.isFinite(n) ? n : 0;
})();

/** "1.10.2" vs "1.9" → 1. Missing parts count as 0. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split(".").map((x) => parseInt(x, 10) || 0);
  const pb = b.split(".").map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d) return d > 0 ? 1 : -1;
  }
  return 0;
}

/**
 * Now, by the server's clock: the phone's clock plus the difference measured
 * the last time we were online. (Offline it is the phone's clock, shifted.)
 */
export function serverNow(): number {
  return Date.now() + offset;
}

async function refresh() {
  if (!API) return;
  try {
    const sent = Date.now();
    const r = await fetch(`${API}/config`, { cache: "no-store" });
    if (!r.ok) return;
    const c = (await r.json()) as Config;
    const got = Date.now();
    // The server stamped its time roughly halfway through the round trip.
    if (typeof c.serverTime === "number") {
      offset = Math.round(c.serverTime - (sent + got) / 2);
      // Under two minutes off is just network noise: keep the phone's clock.
      if (Math.abs(offset) < 120_000) offset = 0;
      localStorage.setItem(OFFSET_KEY, String(offset));
    }
    const wasPaused = notice.maintenance !== null;
    notice = {
      mustUpdate: compareVersions(APP_VERSION, c.minClientVersion ?? "0") < 0,
      canUpdate: !!c.latestClientVersion && compareVersions(APP_VERSION, c.latestClientVersion) < 0,
      maintenance: c.maintenance?.active ? (c.maintenance.message ?? "Online features are paused for a moment.") : null,
    };
    if (notice.maintenance && !wasPaused) void pauseSync();
    if (!notice.maintenance && wasPaused) resumeSync();
    window.dispatchEvent(new Event(EVENT));
  } catch {
    /* offline: keep what we had */
  }
}

export function startServerConfig() {
  void refresh();
  setInterval(() => void refresh(), EVERY_MS);
  window.addEventListener("online", () => void refresh());
}

export function useServerNotice(): ServerNotice {
  const [n, setN] = useState(notice);
  useEffect(() => {
    const on = () => setN(notice);
    window.addEventListener(EVENT, on);
    on(); // the config may have arrived before this component mounted
    return () => window.removeEventListener(EVENT, on);
  }, []);
  return n;
}

/** Opens the store page: through the Android app when inside it, else a new tab. */
export function openStore() {
  const rn = (window as unknown as { ReactNativeWebView?: { postMessage(m: string): void } }).ReactNativeWebView;
  if (rn) rn.postMessage(JSON.stringify({ type: "open-url", url: STORE_URL }));
  else window.open(STORE_URL, "_blank", "noopener");
}
