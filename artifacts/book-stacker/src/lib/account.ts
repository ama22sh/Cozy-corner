/**
 * Accounts (email + password) on top of cloud save (lib/cloud.ts).
 *
 * - Create account: the guest already signed in on this device becomes the
 *   account. Same player, so every bit of progress stays.
 * - Sign in: this device switches to the account's player. If both this device
 *   and the account have progress, the player chooses which to keep.
 * - Sign out / delete: this device starts fresh as a new guest.
 */
import {
  API,
  applyAndReload,
  call,
  clearSignedOutNotice,
  fingerprint,
  pauseSync,
  progressScore,
  readState,
  resumeSync,
  snapshot,
  syncNow,
  writeState,
  type AccountInfo,
  type CloudSave,
  type Snapshot,
} from "@/lib/cloud";
import { nativeGoogleSignOut } from "@/lib/native";

export type Account = {
  playerId: string;
  displayName: string | null;
  isGuest: boolean;
  email: string | null;
  emailVerified: boolean;
  /** Has an email + password login. */
  hasPassword: boolean;
  /** Signed in with Google (the Google address, if it shared one). */
  google: { email: string | null } | null;
};

export class AccountError extends Error {}

type Result<T> = { status: number; body: T & { error?: string } };

async function send<T>(path: string, method: string, body?: unknown, token = readState()?.token): Promise<Result<T>> {
  if (!API) throw new AccountError("Accounts need the internet version of the game.");
  try {
    return await call<T & { error?: string }>(path, {
      method,
      token,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw new AccountError("Can't reach the server. Check your internet connection and try again.");
  }
}

function fail(r: Result<unknown>, fallback: string): never {
  throw new AccountError(r.body?.error ?? fallback);
}

function remember(a: Account | null) {
  const s = readState();
  if (!s) return;
  const account: AccountInfo | null =
    a && !a.isGuest ? { email: a.email, displayName: a.displayName, emailVerified: a.emailVerified } : null;
  writeState({ ...s, account });
}

/** Makes sure this device has a player (a guest) before creating an account for it. */
async function ensurePlayer() {
  if (readState()) return;
  await syncNow(true);
  if (!readState()) throw new AccountError("Can't reach the server. Check your internet connection and try again.");
}

export async function fetchAccount(): Promise<Account> {
  await ensurePlayer();
  const r = await send<Account>("/me", "GET");
  if (r.status !== 200) fail(r, "Couldn't load your account.");
  remember(r.body);
  return r.body;
}

export async function createAccount(email: string, password: string, displayName: string, ageConfirmed: boolean) {
  await ensurePlayer();
  const r = await send<{ account: Account; emailSent: boolean }>("/auth/register", "POST", {
    email,
    password,
    ageConfirmed,
    ...(displayName.trim() ? { displayName } : {}),
  });
  if (r.status !== 201) fail(r, "Couldn't create your account.");
  remember(r.body.account);
  clearSignedOutNotice();
  void syncNow();
  return r.body;
}

export async function sendVerifyCode() {
  const r = await send<{ sent?: boolean; alreadyVerified?: boolean }>("/auth/verify-email/send", "POST", {});
  if (r.status !== 200 && r.status !== 202) fail(r, "Couldn't send the code.");
  return r.body;
}

export async function verifyEmail(code: string): Promise<Account> {
  const r = await send<Account>("/auth/verify-email", "POST", { code });
  if (r.status !== 200) fail(r, "That code didn't work.");
  remember(r.body);
  return r.body;
}

export async function rename(displayName: string): Promise<Account> {
  const r = await send<Account>("/me", "PATCH", { displayName });
  if (r.status !== 200) fail(r, "Couldn't change your name.");
  remember(r.body);
  return r.body;
}

export async function changePassword(currentPassword: string, newPassword: string) {
  const r = await send("/auth/password/change", "POST", { currentPassword, newPassword });
  if (r.status !== 204) fail(r, "Couldn't change your password.");
}

export async function forgotPassword(email: string) {
  const r = await send<{ message: string }>("/auth/password/forgot", "POST", { email }, undefined);
  if (r.status !== 202) fail(r, "Couldn't send the code.");
}

export async function resetPassword(email: string, code: string, newPassword: string) {
  const r = await send("/auth/password/reset", "POST", { email, code, newPassword }, undefined);
  if (r.status !== 204) fail(r, "Couldn't reset your password.");
}

/* ───────────── Signing in: whose progress to keep ───────────── */

export type ProgressSummary = { levels: number; stars: number; coins: number };

export function summarize(s: Snapshot | null): ProgressSummary {
  const out = { levels: 0, stars: 0, coins: 0 };
  if (!s) return out;
  try {
    const p = JSON.parse(s["book-stacker-progress-v1"] ?? "null") as { levels?: Record<string, { stars?: number; completed?: boolean }> } | null;
    for (const l of Object.values(p?.levels ?? {})) {
      if (l.completed) out.levels++;
      out.stars += l.stars ?? 0;
    }
  } catch {
    /* unreadable */
  }
  try {
    out.coins = (JSON.parse(s["book-stacker-economy-v1"] ?? "null") as { coins?: number } | null)?.coins ?? 0;
  } catch {
    /* unreadable */
  }
  return out;
}

/** Both this device and the account have progress: the player picks one. */
export type SaveChoice = {
  device: ProgressSummary;
  account: ProgressSummary;
  keepDevice: () => Promise<void>;
  useAccount: () => void;
  cancel: () => Promise<void>;
};

/**
 * Signs in. Resolves to null when done (the page may reload to load the
 * account's progress), or to a SaveChoice when the player must choose.
 */
export async function signIn(email: string, password: string): Promise<SaveChoice | null> {
  const r = await send<{ playerId: string; token: string; account: Account }>("/auth/login", "POST", { email, password }, undefined);
  if (r.status !== 200) fail(r, "Couldn't sign you in.");
  return switchPlayer(r.body.token, r.body.playerId, r.body.account);
}

export type GoogleResult =
  | { kind: "done" }
  | { kind: "choose"; choice: SaveChoice }
  | { kind: "needs-age" };

/**
 * Sign in with Google, with the ID token from the Android app. A Google
 * account new to us becomes this player's account (progress stays); a known
 * one switches this device to it, like an email sign-in.
 */
export async function signInWithGoogle(idToken: string, ageConfirmed = false): Promise<GoogleResult> {
  await ensurePlayer();
  const r = await send<{ playerId: string; token: string | null; account: Account; needsAge?: boolean }>(
    "/auth/google",
    "POST",
    { idToken, ...(ageConfirmed ? { ageConfirmed } : {}) },
  );
  if (r.status === 400 && r.body.needsAge) return { kind: "needs-age" };
  if (r.status !== 200 && r.status !== 201) fail(r, "Couldn't sign you in with Google.");
  if (!r.body.token) {
    // Same player: this device is now (or already was) that account.
    remember(r.body.account);
    clearSignedOutNotice();
    void syncNow();
    return { kind: "done" };
  }
  const choice = await switchPlayer(r.body.token, r.body.playerId, r.body.account);
  return choice ? { kind: "choose", choice } : { kind: "done" };
}

/**
 * Moves this device to another player (after a sign-in): takes the
 * account's progress, keeps the device's, or returns a SaveChoice.
 */
async function switchPlayer(token: string, playerId: string, account: Account): Promise<SaveChoice | null> {
  await pauseSync();
  try {
    const cr = await send<CloudSave>("/save", "GET", undefined, token);
    if (cr.status !== 200) fail(cr, "Couldn't load your account's progress.");
    const cloud = cr.body;
    const local = snapshot();
    const previous = readState();
    const accountInfo: AccountInfo = { email: account.email, displayName: account.displayName, emailVerified: account.emailVerified };

    /** Switches this device to the account; the old guest sign-in is dropped. */
    const switchTo = (version: number, lastSynced: string | null) => {
      writeState({ token, playerId, version, lastSynced, lastSyncedAt: lastSynced ? Date.now() : null, account: accountInfo });
      clearSignedOutNotice();
      if (previous && previous.playerId !== playerId) {
        void send("/auth/logout", "POST", {}, previous.token).catch(() => {});
      }
    };
    const useAccount = () => {
      switchTo(cloud.version, cloud.data ? fingerprint(cloud.data) : null);
      applyAndReload(cloud.data ?? {});
    };
    const keepDevice = async () => {
      // Upload over the account's save (based on its version, so it's accepted).
      switchTo(cloud.version, null);
      resumeSync();
      await syncNow();
    };

    const deviceHasProgress = progressScore(local) > Object.keys(local).length;
    const accountHasProgress = cloud.data !== null && progressScore(cloud.data) > Object.keys(cloud.data).length;

    if (!cloud.data) {
      await keepDevice();
      return null;
    }
    if (!deviceHasProgress || fingerprint(local) === fingerprint(cloud.data)) {
      useAccount();
      return null;
    }
    if (!accountHasProgress) {
      await keepDevice();
      return null;
    }
    return {
      device: summarize(local),
      account: summarize(cloud.data),
      keepDevice,
      useAccount,
      cancel: async () => {
        void send("/auth/logout", "POST", {}, token).catch(() => {});
        resumeSync();
      },
    };
  } catch (e) {
    resumeSync();
    throw e;
  }
}

/* ───────────── Signing out / deleting ───────────── */

/** Clears this device's game data and starts again as a new guest. */
function startFresh() {
  clearSignedOutNotice();
  writeState(null);
  applyAndReload({});
}

export async function signOut() {
  await pauseSync();
  // Last upload first, so nothing played on this device is lost.
  const s = readState();
  if (s) {
    resumeSync();
    await syncNow();
    await pauseSync();
    await send("/auth/logout", "POST", {}).catch(() => {});
  }
  nativeGoogleSignOut();
  startFresh();
}

export async function deleteAccount() {
  await pauseSync();
  const r = await send("/me", "DELETE");
  if (r.status !== 204) {
    resumeSync();
    fail(r, "Couldn't delete your account.");
  }
  nativeGoogleSignOut();
  startFresh();
}
