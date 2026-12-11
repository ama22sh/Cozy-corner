import { audio } from "./audio";

/**
 * Testing aid: inside the Expo app, send a short performance summary to the
 * native side every few seconds (it shows up in the `expo start` terminal):
 * frame rate, janky frames, main-thread stalls and the audio engine's state.
 * Does nothing in a normal browser.
 */
type RNWindow = Window & { ReactNativeWebView?: { postMessage: (msg: string) => void } };

export function installPerfReport(intervalMs = 5000, codeReadyMs?: number) {
  const rn = (window as RNWindow).ReactNativeWebView;
  if (!rn) return;
  sendStartupReport(rn, codeReadyMs);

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
    if (dt > 50) gapTime += dt;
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

  // Slow frames, broken down (Chrome's long-animation-frame timing): how much
  // was the game's code, how much page layout, and what started it.
  type Slow = { ms: number; code: number; layout: number; by: string; when: string };
  // What the finger was doing when each slow frame started.
  let down = false;
  let downAt = -1e9;
  let upAt = -1e9;
  let lastMoveAt = -1e9;
  window.addEventListener("pointerdown", () => { down = true; downAt = performance.now(); }, true);
  window.addEventListener("pointermove", () => { lastMoveAt = performance.now(); }, true);
  const lift = () => { down = false; upAt = performance.now(); };
  window.addEventListener("pointerup", lift, true);
  window.addEventListener("pointercancel", lift, true);
  const whenAt = (t: number) => {
    const sinceDown = t - downAt;
    const sinceUp = t - upAt;
    if (down || (sinceUp < 0 && sinceDown >= 0)) {
      return sinceDown < 300 ? `pickup+${Math.round(sinceDown)}` : t - lastMoveAt < 100 ? "dragging" : "holding";
    }
    return sinceUp < 1500 ? `drop+${Math.round(sinceUp)}` : "idle";
  };
  let slow: Slow[] = [];
  let slowFrameTime = 0; // total ms covered by these slow frames
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as unknown as {
        duration: number;
        startTime: number;
        renderStart: number;
        styleAndLayoutStart: number;
        scripts: { duration: number; invoker: string; invokerType: string }[];
      }[]) {
        slowFrameTime += e.duration;
        const end = e.startTime + e.duration;
        const code = e.scripts.reduce((a, x) => a + x.duration, 0);
        const layout = e.styleAndLayoutStart ? end - e.styleAndLayoutStart : 0;
        const top = [...e.scripts].sort((a, b) => b.duration - a.duration)[0];
        slow.push({
          ms: Math.round(e.duration),
          code: Math.round(code),
          layout: Math.round(layout),
          by: top ? `${top.invoker}`.slice(0, 40) : "-",
          when: whenAt(e.startTime),
        });
      }
    }).observe({ type: "long-animation-frame", buffered: false });
  } catch {
    /* not supported */
  }
  // Frame gaps the main thread can't explain (drawing on the graphics chip).
  let gapTime = 0;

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
        slowFrames: slow.sort((a, b) => b.ms - a.ms).slice(0, 6),
        // ms of >50ms frame gaps not covered by slow main-thread frames
        unexplainedMs: Math.max(0, Math.round(gapTime - slowFrameTime)),
      }),
    );
    frames = 0;
    jank = 0;
    worstFrame = 0;
    longTasks = 0;
    longest = 0;
    slow = [];
    slowFrameTime = 0;
    gapTime = 0;
  }, intervalMs);
}

/**
 * Once, 15 s after start: where the first seconds went (page and code load,
 * first paint, every long freeze with when it began, and slow or big files).
 */
function sendStartupReport(rn: { postMessage: (msg: string) => void }, codeReadyMs?: number) {
  const freezes: { at: number; ms: number }[] = [];
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) freezes.push({ at: Math.round(e.startTime), ms: Math.round(e.duration) });
    }).observe({ type: "longtask", buffered: true });
  } catch {
    /* not supported */
  }
  window.setTimeout(() => {
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    const paint = (name: string) => Math.round(performance.getEntriesByName(name)[0]?.startTime ?? -1);
    const files = (performance.getEntriesByType("resource") as PerformanceResourceTiming[])
      .filter((r) => r.duration > 300 || r.encodedBodySize > 150_000)
      .map((r) => ({
        file: r.name.split("/").pop()?.split("?")[0],
        at: Math.round(r.startTime),
        ms: Math.round(r.duration),
        kb: Math.round(r.encodedBodySize / 1024),
      }));
    rn.postMessage(
      JSON.stringify({
        type: "perf",
        startup: true,
        htmlMs: Math.round(nav?.responseEnd ?? -1),
        codeReadyMs: Math.round(codeReadyMs ?? -1),
        firstPaintMs: paint("first-paint"),
        firstContentMs: paint("first-contentful-paint"),
        freezes: freezes.filter((f) => f.ms >= 100),
        files,
        cores: navigator.hardwareConcurrency,
        memGb: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
        ua: navigator.userAgent.match(/Chrome\/[\d.]+/)?.[0],
      }),
    );
  }, 15000);
}
