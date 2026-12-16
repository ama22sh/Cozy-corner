/**
 * The moment a level is won, before the "Shelved!" card: a gold line traces
 * around every book on the shelf, one after another from left to right, the
 * outlines glow, and a soft band of light sweeps across the cupboard.
 *
 * Drawn once over the board from measured book positions (no re-measuring, no
 * per-frame JavaScript): CSS animations of stroke, opacity and transform only,
 * for about 1.8 s. A tap anywhere skips straight to the card.
 */
import { useLayoutEffect, useState } from "react";
import { audio } from "@/lib/audio";

type Box = { x: number; y: number; w: number; h: number };

/** How long the whole show lasts (Game.tsx waits this long before the card). */
export const WIN_SHINE_MS = 1800;
const STEP_MS = 55; // delay between one book's outline and the next
const MAX_STAGGER_MS = 650; // long shelves trace faster so the show stays short
// The band of light (.win-sweep in index.css): starts after 800 ms, lasts 750 ms.
const SWEEP_AT_MS = 800;
const SWEEP_MS = 750;

export const winShineAllowed = () => {
  try {
    return !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return true;
  }
};

export function WinShine({ onDone }: { onDone: () => void }) {
  const [books, setBooks] = useState<Box[]>([]);
  const [area, setArea] = useState<Box | null>(null);

  useLayoutEffect(() => {
    const layer = document.querySelector("[data-shelf-layer]");
    const els = layer ? Array.from(layer.querySelectorAll<HTMLElement>('[data-testid^="book-"]')) : [];
    // The book just placed is still in its pop-in (it starts at 60% size):
    // finish it so the outline is measured around the full-size book.
    for (const e of els) {
      e.classList.remove("book-pop");
      for (const a of e.getAnimations?.() ?? []) {
        try {
          if (a.effect?.getTiming().iterations !== Infinity) a.finish();
        } catch {
          /* ignore */
        }
      }
    }
    const boxes = els
      .map((e) => e.getBoundingClientRect())
      .filter((r) => r.width > 0 && r.height > 0)
      .map((r) => ({ x: r.left, y: r.top, w: r.width, h: r.height }))
      .sort((a, b) => a.x - b.x || a.y - b.y);
    setBooks(boxes);
    if (boxes.length) {
      const x0 = Math.min(...boxes.map((b) => b.x));
      const y0 = Math.min(...boxes.map((b) => b.y));
      const x1 = Math.max(...boxes.map((b) => b.x + b.w));
      const y1 = Math.max(...boxes.map((b) => b.y + b.h));
      setArea({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
      // Its sound: a bell per outline, then a shimmer with the sweep.
      const step = boxes.length > 1 ? Math.min(STEP_MS, MAX_STAGGER_MS / (boxes.length - 1)) : 0;
      audio.winShine(boxes.length, step, SWEEP_AT_MS, SWEEP_MS);
    }
    const t = window.setTimeout(onDone, WIN_SHINE_MS);
    return () => window.clearTimeout(t);
    // Measured once, when the level is won.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const step = books.length > 1 ? Math.min(STEP_MS, MAX_STAGGER_MS / (books.length - 1)) : 0;

  return (
    <div className="fixed inset-0 z-[45]" onPointerDown={onDone} aria-hidden data-testid="win-shine">
      <svg className="absolute inset-0 w-full h-full pointer-events-none">
        <defs>
          <linearGradient id="win-gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fff3c4" />
            <stop offset="50%" stopColor="#f5c860" />
            <stop offset="100%" stopColor="#d99a3c" />
          </linearGradient>
        </defs>
        {books.map((b, i) => {
          const perimeter = 2 * (b.w + b.h) + 8;
          const delay = `${Math.round(i * step)}ms`;
          return (
            <g key={i}>
              {/* Soft glow: a wide, faint gold line that fades in once traced. */}
              <rect
                x={b.x - 2}
                y={b.y - 2}
                width={b.w + 4}
                height={b.h + 4}
                rx={4}
                className="win-glow"
                style={{ animationDelay: delay }}
              />
              {/* The bright line drawing itself around the book. */}
              <rect
                x={b.x - 1}
                y={b.y - 1}
                width={b.w + 2}
                height={b.h + 2}
                rx={3}
                className="win-trace"
                style={{ strokeDasharray: perimeter, strokeDashoffset: perimeter, animationDelay: delay, ["--win-len" as string]: perimeter }}
              />
            </g>
          );
        })}
      </svg>
      {/* A band of warm light sweeping across the books once they are all outlined. */}
      {area && (
        <div className="absolute overflow-hidden pointer-events-none rounded-sm" style={{ left: area.x, top: area.y, width: area.w, height: area.h }}>
          <div className="win-sweep absolute inset-y-0 left-0" style={{ width: Math.max(80, area.w * 0.35), ["--sweep-to" as string]: `${area.w}px` }} />
        </div>
      )}
    </div>
  );
}
