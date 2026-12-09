import { useEffect } from "react";

/**
 * Full-screen "turn your phone sideways" card. Pure CSS decides when it shows
 * (phone/tablet held upright — see `.rotate-prompt` in index.css), so it never
 * appears on desktop.
 */
export function RotatePrompt() {
  return (
    <div className="rotate-prompt" role="alert" aria-live="polite">
      <svg width="72" height="72" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="7" y="2" width="10" height="20" rx="2" />
        <line x1="11" y1="18" x2="13" y2="18" />
      </svg>
      <p style={{ fontSize: 22, margin: 0 }}>Please rotate your phone</p>
      <p style={{ fontSize: 14, margin: 0, opacity: 0.75, fontFamily: "var(--app-font-sans)" }}>
        Cozy Corner is played in landscape.
      </p>
    </div>
  );
}

type LockableOrientation = ScreenOrientation & { lock?: (o: string) => Promise<void> };

/**
 * In a mobile browser, on the first tap go full screen and lock the screen to
 * landscape where the browser allows it (Android Chrome). Inside the Expo app
 * the native side already locks orientation, so this does nothing there.
 */
export function useLandscapeLock() {
  useEffect(() => {
    const isTouch = window.matchMedia("(pointer: coarse)").matches;
    const inNativeApp = "ReactNativeWebView" in window;
    const standalone = window.matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches;
    if (!isTouch || inNativeApp) return;

    const lock = () => {
      const orientation = screen.orientation as LockableOrientation | undefined;
      orientation?.lock?.("landscape").catch(() => {});
    };
    if (standalone) {
      lock();
      return;
    }
    const onFirstTap = async () => {
      window.removeEventListener("pointerup", onFirstTap);
      try {
        if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen({ navigationUI: "hide" });
        }
      } catch {
        /* not allowed (e.g. iOS Safari) — the rotate prompt still covers portrait */
      }
      lock();
    };
    window.addEventListener("pointerup", onFirstTap);
    return () => window.removeEventListener("pointerup", onFirstTap);
  }, []);
}
