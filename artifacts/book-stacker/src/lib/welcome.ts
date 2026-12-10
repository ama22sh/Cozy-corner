/**
 * The first screen (pages/Welcome.tsx): sign in, create an account, continue
 * with Google, or play as a guest. It shows until the player is signed in or
 * has chosen to play as a guest on this device; signing out shows it again.
 *
 * Sign in / create account / Google run on the Account page; `start` tells
 * that page which form to open and that it should come back here when done.
 */
import { readState } from "@/lib/cloud";
import { nativeGoogleAvailable } from "@/lib/native";

/** Device-only (outside the cloud save's key pattern). */
const KEY = "cozy-welcome-done";

export type WelcomeStart = "signin" | "register" | "google";

let start: WelcomeStart | null = null;

/** Google sign-in works in the Android app; in development a stand-in tries the flow. */
export const googleHere = () => nativeGoogleAvailable() || import.meta.env.DEV;

export function needsWelcome(): boolean {
  return !readState()?.account && localStorage.getItem(KEY) !== "1";
}

/** Signed in, or chose to play as a guest: don't show the welcome screen again. */
export function finishWelcome() {
  localStorage.setItem(KEY, "1");
}

/** After signing out or deleting the account, the welcome screen shows again. */
export function resetWelcome() {
  localStorage.removeItem(KEY);
}

export function setWelcomeStart(s: WelcomeStart | null) {
  start = s;
}

export function welcomeStart(): WelcomeStart | null {
  return start;
}
