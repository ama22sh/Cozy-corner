/**
 * Talking to the Android app around the game (mobile/App.tsx).
 *
 * The app marks what it can do before the game loads
 * (window.__cozyNative = { google: true }), takes requests through
 * ReactNativeWebView.postMessage, and answers with a "cozy-native" window
 * event. In a plain browser none of this exists and Google sign-in is hidden.
 */
type NativeCaps = { google?: boolean };
type NativeAnswer = { id: string; idToken?: string; cancelled?: boolean; error?: string };

const w = window as unknown as {
  __cozyNative?: NativeCaps;
  ReactNativeWebView?: { postMessage(m: string): void };
};

export function nativeGoogleAvailable(): boolean {
  return !!w.ReactNativeWebView && w.__cozyNative?.google === true;
}

export class GoogleCancelled extends Error {}

/** Opens Google's account picker in the app; resolves to an ID token for our server. */
export function nativeGoogleSignIn(): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!nativeGoogleAvailable()) return reject(new Error("Google sign-in isn't available here."));
    const id = Math.random().toString(36).slice(2);
    const timer = setTimeout(() => finish({ id, error: "Google sign-in took too long. Please try again." }), 120_000);
    function finish(a: NativeAnswer) {
      if (a.id !== id) return;
      clearTimeout(timer);
      window.removeEventListener("cozy-native", onAnswer);
      if (a.idToken) resolve(a.idToken);
      else if (a.cancelled) reject(new GoogleCancelled());
      else reject(new Error(a.error ?? "Google sign-in didn't work. Please try again."));
    }
    function onAnswer(e: Event) {
      finish((e as CustomEvent<NativeAnswer>).detail);
    }
    window.addEventListener("cozy-native", onAnswer);
    w.ReactNativeWebView!.postMessage(JSON.stringify({ type: "google-signin", id }));
  });
}

/** Signs out of Google in the app too, so the next sign-in shows the account picker. */
export function nativeGoogleSignOut() {
  if (nativeGoogleAvailable()) w.ReactNativeWebView!.postMessage(JSON.stringify({ type: "google-signout" }));
}
