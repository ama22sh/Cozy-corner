import { useEffect, useRef, type RefObject } from "react";
import { isOcean, tint } from "@/lib/skin";

const GOLD_DARK = "hsl(32 55% 40%)";
const GOLD = "hsl(38 60% 55%)";

/**
 * A wide scrollbar for touch screens: the thumb can be held and dragged up
 * and down (phones' own scrollbars can't be grabbed), and tapping the track
 * jumps there. It follows the scroll box `target` and moves the thumb
 * directly (no React state), so scrolling stays smooth.
 */
export function ScrollRail({ target, width = 26 }: { target: RefObject<HTMLDivElement | null>; width?: number }) {
  const track = useRef<HTMLDivElement>(null);
  const ocean = isOcean();
  const thumb = useRef<HTMLDivElement>(null);
  const drag = useRef<{ startY: number; startTop: number } | null>(null);

  /** Thumb height and the scroll range, for the box as it is now. */
  const measure = () => {
    const el = target.current;
    const t = track.current;
    if (!el || !t) return null;
    const trackH = t.clientHeight;
    const max = Math.max(0, el.scrollHeight - el.clientHeight);
    const thumbH = Math.max(56, trackH * Math.min(1, el.clientHeight / Math.max(1, el.scrollHeight)));
    return { el, trackH, max, thumbH, travel: Math.max(1, trackH - thumbH) };
  };

  useEffect(() => {
    const el = target.current;
    if (!el) return;
    const sync = () => {
      const m = measure();
      const th = thumb.current;
      if (!m || !th || !track.current) return;
      const y = m.max > 0 ? (m.el.scrollTop / m.max) * m.travel : 0;
      th.style.height = `${m.thumbH}px`;
      th.style.transform = `translateY(${y}px)`;
      track.current.style.opacity = m.max > 0 ? "1" : "0.35";
    };
    // Measuring reads layout, so it waits for the next frame: measuring
    // straight after a book is placed forced a full page layout mid-update
    // (the pause on placing, on slow phones).
    let frame = 0;
    const soon = () => {
      if (!frame) frame = requestAnimationFrame(() => ((frame = 0), sync()));
    };
    sync();
    el.addEventListener("scroll", soon, { passive: true });
    const ro = new ResizeObserver(soon);
    ro.observe(el);
    // Books added / removed change how far the list scrolls.
    const mo = new MutationObserver(soon);
    mo.observe(el, { childList: true });
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("scroll", soon);
      ro.disconnect();
      mo.disconnect();
    };
  }, [target]);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    const m = measure();
    const th = thumb.current;
    if (!m || !th || m.max <= 0) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* pointer already gone — the drag still works while it stays on the rail */
    }
    const r = th.getBoundingClientRect();
    if (e.clientY < r.top || e.clientY > r.bottom) {
      // Tap on the track: jump so the thumb centres under the finger.
      const tr = e.currentTarget.getBoundingClientRect();
      const scale = tr.height / Math.max(1, m.trackH); // screen px per layout px
      const y = (e.clientY - tr.top) / scale - m.thumbH / 2;
      m.el.scrollTop = (Math.min(m.travel, Math.max(0, y)) / m.travel) * m.max;
    }
    drag.current = { startY: e.clientY, startTop: m.el.scrollTop };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const m = measure();
    if (!d || !m) return;
    const tr = e.currentTarget.getBoundingClientRect();
    const scale = tr.height / Math.max(1, m.trackH);
    const dy = (e.clientY - d.startY) / scale;
    m.el.scrollTop = d.startTop + (dy / m.travel) * m.max;
  };

  const end = () => {
    drag.current = null;
  };

  return (
    <div
      ref={track}
      role="scrollbar"
      aria-orientation="vertical"
      aria-label="Scroll the remaining books"
      data-no-click-sound
      className="relative shrink-0 rounded-full"
      style={{
        width,
        touchAction: "none",
        background: ocean ? tint("#071d3a") : "hsl(20 38% 9%)",
        boxShadow: ocean
          ? tint("inset 0 2px 6px rgba(0,0,0,.8), inset 0 0 0 1px rgba(156,200,240,.35)")
          : tint("inset 0 2px 6px rgba(0,0,0,.8), inset 0 0 0 1px hsl(30 45% 35% / 0.35)"),
        transition: "opacity 200ms",
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <div
        ref={thumb}
        className="absolute left-0 right-0 top-0 rounded-full"
        style={{
          margin: "0 3px",
          background: ocean ? tint("linear-gradient(90deg, #a9cdef, #ffffff 55%, #a9cdef)") : `linear-gradient(90deg, ${GOLD_DARK}, ${GOLD} 55%, ${GOLD_DARK})`,
          boxShadow: ocean ? tint("0 2px 6px rgba(0,0,0,.6), inset 0 0 0 1.5px #5a8cc4") : tint("0 2px 6px rgba(0,0,0,.6), inset 0 1px 0 hsl(45 90% 75% / .6)"),
          willChange: "transform",
        }}
      >
        {/* Grip lines so it reads as something to hold */}
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 pointer-events-none">
          {[0, 1, 2].map((i) => (
            <span key={i} style={{ width: width * 0.45, height: 2, borderRadius: 1, background: ocean ? tint("#1f5d96") : "hsl(25 50% 20% / .7)" }} />
          ))}
        </div>
      </div>
    </div>
  );
}
