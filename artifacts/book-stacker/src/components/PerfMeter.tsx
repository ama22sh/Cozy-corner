/**
 * Testing tool: a small smoothness meter in the corner (Settings → Testing).
 * It counts how many frames the game draws per second, and after each scroll
 * of a cupboard or the book list it shows how that scroll went: frames per
 * second, how many frames came late, the slowest one, and how much time the
 * game itself was busy (long tasks). Off unless switched on; costs nothing then.
 */
import { useEffect, useState } from "react";

const KEY = "book-stacker-perf-meter";
const EVENT = "book-stacker-perf-meter-changed";

export function perfMeterOn(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}
export function setPerfMeter(on: boolean) {
  try {
    if (on) localStorage.setItem(KEY, "1");
    else localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event(EVENT));
}

type ScrollReport = { kind: "scroll" | "drag"; fps: number; late: number; frames: number; worst: number; busyMs: number; busyCount: number; why: string | null };

/** Chrome's long-animation-frame entry (not in TypeScript's lib yet). */
type LoAF = PerformanceEntry & {
  renderStart: number;
  styleAndLayoutStart: number;
  scripts: { invoker: string; duration: number; sourceFunctionName: string; sourceURL: string; sourceCharPosition: number }[];
};

/** What the slowest frame spent its time on: scripts, styles + layout, drawing. */
function explain(e: LoAF): string {
  const end = e.startTime + e.duration;
  const styleLayout = e.styleAndLayoutStart ? end - e.styleAndLayoutStart : 0;
  const scriptMs = e.scripts.reduce((t, x) => t + x.duration, 0);
  // Everything else in the frame: mostly drawing (paint) and waiting on it.
  const render = Math.max(0, e.duration - scriptMs - styleLayout);
  const top = [...e.scripts].sort((a, b) => b.duration - a.duration)[0];
  const where = top
    ? ` (${top.invoker} ${Math.round(top.duration)}ms ${top.sourceFunctionName || "?"}@${top.sourceURL.split("/").pop() ?? ""}:${top.sourceCharPosition})`
    : "";
  return `slowest ${Math.round(e.duration)}ms = script ${Math.round(scriptMs)}${where} · style+layout ${Math.round(styleLayout)} · paint/other ${Math.round(render)}`;
}

export function PerfMeter() {
  const [on, setOn] = useState(perfMeterOn);
  const [fps, setFps] = useState(0);
  const [last, setLast] = useState<ScrollReport | null>(null);

  useEffect(() => {
    const f = () => setOn(perfMeterOn());
    window.addEventListener(EVENT, f);
    return () => window.removeEventListener(EVENT, f);
  }, []);

  useEffect(() => {
    if (!on) return;
    let raf = 0;
    let prev = performance.now();
    let count = 0;
    let since = prev;
    // The scroll being measured.
    let s: { kind: "scroll" | "drag"; start: number; lastAt: number; frames: number; late: number; worst: number; busyMs: number; busyCount: number; loaf: LoAF | null } | null = null;
    let idle = 0;

    const tick = (now: number) => {
      const dt = now - prev;
      prev = now;
      count++;
      if (now - since >= 1000) {
        setFps(Math.round((count * 1000) / (now - since)));
        count = 0;
        since = now;
      }
      // Only frames while the scroll is moving (not the quiet moment after it).
      if (s && now - s.lastAt < 100) {
        s.frames++;
        if (dt > 25) s.late++;
        s.worst = Math.max(s.worst, dt);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    const finish = () => {
      if (!s) return;
      const secs = (s.lastAt - s.start) / 1000 + 0.1;
      setLast({
        kind: s.kind,
        fps: Math.round(s.frames / Math.max(0.05, secs)),
        late: s.late,
        frames: s.frames,
        worst: Math.round(s.worst),
        busyMs: Math.round(s.busyMs),
        busyCount: s.busyCount,
        why: s.loaf ? explain(s.loaf) : null,
      });
      s = null;
    };
    const onScroll = (kind: "scroll" | "drag" = "scroll") => {
      if (!s) s = { kind, start: performance.now(), lastAt: 0, frames: 0, late: 0, worst: 0, busyMs: 0, busyCount: 0, loaf: null };
      s.lastAt = performance.now();
      window.clearTimeout(idle);
      idle = window.setTimeout(finish, 300);
    };
    const onScrollEvent = () => onScroll("scroll");
    // Carrying a book (drag): measured the same way while the finger moves.
    const onMove = () => {
      if (document.body.dataset.carrying === "1") onScroll("drag");
    };
    window.addEventListener("scroll", onScrollEvent, { capture: true, passive: true });
    window.addEventListener("pointermove", onMove, { passive: true });

    let po: PerformanceObserver | null = null;
    try {
      po = new PerformanceObserver((list) => {
        if (!s) return;
        for (const e of list.getEntries()) {
          s.busyMs += e.duration;
          s.busyCount++;
        }
      });
      po.observe({ entryTypes: ["longtask"] });
    } catch {
      po = null; // not supported here
    }

    // Slow frames, with what they were busy with (newer Chrome / WebView only).
    let lo: PerformanceObserver | null = null;
    try {
      lo = new PerformanceObserver((list) => {
        if (!s) return;
        for (const e of list.getEntries() as LoAF[]) if (!s.loaf || e.duration > s.loaf.duration) s.loaf = e;
      });
      lo.observe({ type: "long-animation-frame", buffered: false } as PerformanceObserverInit);
    } catch {
      lo = null;
    }

    return () => {
      lo?.disconnect();
      cancelAnimationFrame(raf);
      window.clearTimeout(idle);
      window.removeEventListener("scroll", onScrollEvent, { capture: true } as EventListenerOptions);
      window.removeEventListener("pointermove", onMove);
      po?.disconnect();
    };
  }, [on]);

  if (!on) return null;
  return (
    <div
      className="fixed left-1 bottom-1 z-[200] pointer-events-none rounded-md bg-black/80 px-2 py-1 font-mono text-[11px] leading-tight text-lime-200"
      data-testid="perf-meter"
    >
      <div>{fps} fps now</div>
      {last ? (
        <div>
          Last {last.kind}: {last.fps} fps · {last.late}/{last.frames} late · worst {last.worst} ms · busy {last.busyCount}× {last.busyMs} ms
          {last.why && <div className="max-w-[60vw] break-all">{last.why}</div>}
        </div>
      ) : (
        <div>Scroll a cupboard or drag a book to measure</div>
      )}
    </div>
  );
}
