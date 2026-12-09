import { audio } from "./audio";

/**
 * Testing aid: inside the Expo app, send a short performance summary to the
 * native side every few seconds (it shows up in the `expo start` terminal):
 * frame rate, janky frames, main-thread stalls and the audio engine's state.
 * Does nothing in a normal browser.
 */
type RNWindow = Window & { ReactNativeWebView?: { postMessage: (msg: string) => void } };

export function installPerfReport(intervalMs = 5000) {
  const rn = (window as RNWindow).ReactNativeWebView;
  if (!rn) return;

  let frames = 0;
  let jank = 0; // frames slower than ~2 refreshes
  let worstFrame = 0;
  let last = performance.now();
  const onFrame = (t: number) => {
    const dt = t - last;
    last = t;
    frames++;
    if (dt > 34) jank++;
    if (dt > worstFrame) worstFrame = dt;
    requestAnimationFrame(onFrame);
  };
  requestAnimationFrame(onFrame);

  let longTasks = 0;
  let longest = 0;
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        longTasks++;
        longest = Math.max(longest, e.duration);
      }
    }).observe({ type: "longtask", buffered: false });
  } catch {
    /* longtask timing not supported */
  }

  let windowStart = performance.now();
  window.setInterval(() => {
    const now = performance.now();
    const secs = (now - windowStart) / 1000;
    windowStart = now;
    rn.postMessage(
      JSON.stringify({
        type: "perf",
        path: location.pathname,
        fps: Math.round(frames / secs),
        jankyFrames: jank,
        worstFrameMs: Math.round(worstFrame),
        longTasks,
        longestTaskMs: Math.round(longest),
        audio: audio.debugInfo(),
        screen: `${innerWidth}x${innerHeight}@${devicePixelRatio}`,
      }),
    );
    frames = 0;
    jank = 0;
    worstFrame = 0;
    longTasks = 0;
    longest = 0;
  }, intervalMs);
}
