/**
 * The guide drawn over level 1 during the first-time tutorial (lib/tutorial.ts).
 *
 * - Explaining steps dim the screen except the thing being explained, and wait
 *   for "Next" (the board can't be touched meanwhile).
 * - Shelving steps dim the screen lightly except the book and its spot, outline
 *   the spot in glowing gold and show a finger sliding from the book to the
 *   spot; the board stays playable (the dim layer lets touches through).
 *
 * Everything is found on screen by its test id, measured a few times a second
 * (the board settles its size after opening, and the book list can scroll).
 */
import { useEffect, useLayoutEffect, useState } from "react";
import { Hand, X } from "lucide-react";
import type { TutorialStep, TutorialTarget } from "@/lib/tutorial";
import { isOcean } from "@/lib/skin";

type Box = { left: number; top: number; right: number; bottom: number };
/** Where a book goes: shelf, top-left cell, size in cells (w) and layers (h). */
export type TutorialSpot = { shelfId: string; x: number; y: number; w: number; h: number };

const PAD = 8;
const BUBBLE_W = 340;

function boxOf(el: Element | null, inset = 0): Box | null {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return null;
  return { left: r.left + inset, top: r.top + inset, right: r.right - inset, bottom: r.bottom - inset };
}

function union(a: Box | null, b: Box | null): Box | null {
  if (!a) return b;
  if (!b) return a;
  return { left: Math.min(a.left, b.left), top: Math.min(a.top, b.top), right: Math.max(a.right, b.right), bottom: Math.max(a.bottom, b.bottom) };
}

const q = (sel: string) => document.querySelector(sel);

/** The part of a box on screen (the menu painting is larger than the screen on some phones). */
function onScreen(b: Box | null): Box | null {
  if (!b) return null;
  const c = { left: Math.max(4, b.left), top: Math.max(4, b.top), right: Math.min(window.innerWidth - 4, b.right), bottom: Math.min(window.innerHeight - 4, b.bottom) };
  return c.right > c.left && c.bottom > c.top ? c : null;
}

function targetBox(t: TutorialTarget): Box | null {
  if (t.startsWith("menu-")) {
    const id = t.slice(5);
    // The counters top right; every other target is an area of the room (its touch shape).
    if (id === "wallet") return onScreen(boxOf(q('[data-testid="room-menu"] [data-testid="wallet"]')));
    if (id === "books") return onScreen(boxOf(q('[data-testid="room-menu"] [data-testid="books-meter"]')));
    return onScreen(boxOf(q(`[data-testid="zone-${id}"]`)));
  }
  switch (t) {
    // The cupboard's layer has 40px of padding around it (Game.tsx).
    case "cupboard":
      return boxOf(q("[data-shelf-layer]"), 40);
    case "tray":
      return boxOf(q('[data-testid="tray-column"]'));
    case "powerups":
      return boxOf(q('[data-testid="power-ups"]'));
    case "clock":
      return union(boxOf(q('[data-testid="hud-time"]')), boxOf(q('[data-testid="hud-moves"]')));
    case "moves":
      return boxOf(q('[data-testid="hud-moves"]'));
    case "time":
      return boxOf(q('[data-testid="hud-time"]'));
    case "books":
      return boxOf(q('[data-game-root] [data-testid="books-meter"]'));
    case "pause":
      return boxOf(q('[data-testid="button-pause"]'));
    // The wall lamp, or the firefly jar in the forest theme (it can sit at the screen edge).
    case "lamp":
      return onScreen(boxOf(q('[data-testid="wall-lamp"]') ?? q('[data-testid="firefly-jar"]')));
    default:
      return null;
  }
}

function spotBox(s: TutorialSpot): Box | null {
  let b: Box | null = null;
  for (let x = s.x; x < s.x + s.w; x++)
    for (let y = s.y; y < s.y + s.h; y++) b = union(b, boxOf(q(`[data-testid="cell-${s.shelfId}-${x}-${y}"]`)));
  return b;
}

const same = (a: Box | null, b: Box | null) =>
  a === b ||
  (!!a && !!b && Math.abs(a.left - b.left) < 1 && Math.abs(a.top - b.top) < 1 && Math.abs(a.right - b.right) < 1 && Math.abs(a.bottom - b.bottom) < 1);

/** Re-measures `measure` a few times a second while mounted. */
function useMeasured(measure: () => Box | null, key: string): Box | null {
  const [box, setBox] = useState<Box | null>(null);
  useLayoutEffect(() => {
    const run = () => {
      const b = measure();
      setBox((prev) => (same(prev, b) ? prev : b));
    };
    run();
    const t = window.setInterval(run, 200);
    window.addEventListener("resize", run);
    return () => {
      window.clearInterval(t);
      window.removeEventListener("resize", run);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return box;
}

const pad = (b: Box, p = PAD): Box => ({ left: b.left - p, top: b.top - p, right: b.right + p, bottom: b.bottom + p });
const overlaps = (a: Box, b: Box) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

/**
 * Where the speech bubble goes: beside the focus box (right, left, below,
 * above, in that order), the first spot that fits on screen and covers none of
 * the boxes to keep clear; else the bottom or top middle of the screen.
 */
function bubblePlace(focus: Box | null, keepClear: Box[], h: number): { left: number; top: number } {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const m = 14;
  const w = Math.min(BUBBLE_W, vw - 2 * m);
  const fits = (l: number, t: number) => {
    const b = { left: l, top: t, right: l + w, bottom: t + h };
    return l >= m && t >= m && b.right <= vw - m && b.bottom <= vh - m && !keepClear.some((k) => overlaps(b, pad(k, 6)));
  };
  if (focus) {
    const cy = Math.min(vh - m - h, Math.max(m, (focus.top + focus.bottom) / 2 - h / 2));
    const cx = Math.min(vw - m - w, Math.max(m, (focus.left + focus.right) / 2 - w / 2));
    const tries: [number, number][] = [
      [focus.right + 18, cy],
      [focus.left - 18 - w, cy],
      [cx, focus.bottom + 18],
      [cx, focus.top - 18 - h],
    ];
    for (const [l, t] of tries) if (fits(l, t)) return { left: l, top: t };
  }
  const left = (vw - w) / 2;
  if (fits(left, vh - m - h)) return { left, top: vh - m - h };
  return { left, top: m + 70 };
}

type Props = {
  step: TutorialStep;
  stepNo: number;
  total: number;
  /** For shelving steps: where the book goes. */
  spot: TutorialSpot | null;
  /** A short note after a refused drop ("That's not its spot…"). */
  note: string | null;
  onNext: () => void;
  /** Leave out for a single card (a level tip): no Skip. */
  onSkip?: () => void;
};

export function TutorialGuide({ step, stepNo, total, spot, note, onNext, onSkip }: Props) {
  const placing = step.kind === "place";
  const key = `${stepNo}`;
  const focus = useMeasured(() => (step.kind === "info" ? (step.target ? targetBox(step.target) : null) : null), key);
  const book = useMeasured(() => (placing ? boxOf(q(`[data-tray-book="${step.bookId}"]`)) : null), key);
  const target = useMeasured(() => (placing && spot ? spotBox(spot) : null), key);

  // Bring the book to be shelved into view in the book list.
  useEffect(() => {
    if (!placing) return;
    const t = window.setTimeout(() => {
      q(`[data-tray-book="${step.bookId}"]`)?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
    }, 150);
    return () => window.clearTimeout(t);
  }, [placing, key, step]);

  const [bubbleH, setBubbleH] = useState(170);
  const holes = (placing ? [book, target] : [focus]).filter((b): b is Box => !!b).map((b) => pad(b));
  const where = bubblePlace(placing ? target : focus, holes, bubbleH);
  const ocean = isOcean();

  return (
    <>
      {/* Dim layer with holes. Explaining steps catch every touch; shelving steps let them through. */}
      <svg
        className={`fixed inset-0 w-full h-full ${placing ? "z-40 pointer-events-none" : "z-[65]"}`}
        aria-hidden
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
      >
        <defs>
          <mask id="tut-mask">
            <rect width="100%" height="100%" fill="white" />
            {holes.map((h, i) => (
              <rect key={i} x={h.left} y={h.top} width={h.right - h.left} height={h.bottom - h.top} rx="14" fill="black" />
            ))}
          </mask>
        </defs>
        <rect width="100%" height="100%" fill={placing ? "rgba(0,0,0,.42)" : "rgba(0,0,0,.62)"} mask="url(#tut-mask)" />
        {holes.map((h, i) => (
          <rect
            key={i}
            x={h.left}
            y={h.top}
            width={h.right - h.left}
            height={h.bottom - h.top}
            rx="14"
            fill="none"
            className={placing && i === 1 ? "tut-spot" : "tut-ring"}
          />
        ))}
      </svg>

      {/* The finger showing the drag, from the book to its spot. */}
      {placing && book && target && (
        <div
          className="tut-finger fixed z-[66] pointer-events-none"
          style={
            {
              left: 0,
              top: 0,
              "--fx": `${(book.left + book.right) / 2}px`,
              "--fy": `${(book.top + book.bottom) / 2}px`,
              "--tx": `${(target.left + target.right) / 2}px`,
              "--ty": `${(target.top + target.bottom) / 2}px`,
            } as React.CSSProperties
          }
        >
          <Hand className="w-9 h-9 -translate-x-1/3 -translate-y-1/4" strokeWidth={1.8} />
        </div>
      )}

      {/* The speech bubble */}
      <div
        ref={(el) => {
          if (el && Math.abs(el.offsetHeight - bubbleH) > 2) setBubbleH(el.offsetHeight);
        }}
        className={`tut-bubble fixed z-[66] rounded-2xl border-2 p-4 flex flex-col gap-2 bg-card text-card-foreground${ocean ? " ocean-page" : ""}`}
        style={{
          left: where.left,
          top: where.top,
          width: Math.min(BUBBLE_W, window.innerWidth - 28),
          borderColor: "hsl(var(--primary))",
          boxShadow: "0 14px 34px rgba(0,0,0,.6)",
          transition: "left .25s ease, top .25s ease",
        }}
        role="dialog"
        aria-live="polite"
        aria-label={step.title}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        data-testid="tutorial-bubble"
        data-step={stepNo}
      >
        <div className="flex items-start gap-2">
          <div className="font-serif text-lg text-primary leading-tight flex-1">{step.title}</div>
          {onSkip && (
            <button
              type="button"
              className="shrink-0 text-xs text-muted-foreground hover:text-foreground flex items-center gap-0.5"
              onClick={onSkip}
              data-testid="tutorial-skip"
            >
              Skip <X className="w-3 h-3" />
            </button>
          )}
        </div>
        <p className="font-serif text-[15px] leading-snug">{step.text}</p>
        {note && (
          <p className="text-sm font-serif italic" style={{ color: "hsl(12 85% 70%)" }} data-testid="tutorial-note">
            {note}
          </p>
        )}
        <div className="flex items-center justify-between gap-3 mt-1">
          <span className="text-xs text-muted-foreground tabular-nums">{total > 1 ? `${stepNo + 1} / ${total}` : ""}</span>
          {step.kind === "info" && (
            <button
              type="button"
              className="rounded-md px-4 h-9 font-serif bg-primary text-primary-foreground hover:brightness-110 active:scale-95 transition"
              onClick={onNext}
              data-testid="tutorial-next"
            >
              {step.button ?? "Next"}
            </button>
          )}
        </div>
      </div>
    </>
  );
}

/** The closing card, drawn over "level complete". */
export function TutorialFinish({ title, text, onDone }: { title: string; text: string; onDone: () => void }) {
  return (
    <div
      className={`tut-bubble fixed z-[80] left-1/2 top-6 -translate-x-1/2 w-[360px] max-w-[92vw] rounded-2xl border-2 p-4 flex flex-col gap-2 bg-card text-card-foreground${isOcean() ? " ocean-page" : ""}`}
      style={{ borderColor: "hsl(var(--primary))", boxShadow: "0 14px 34px rgba(0,0,0,.6)" }}
      role="dialog"
      aria-label={title}
      data-testid="tutorial-finish"
    >
      <div className="font-serif text-xl text-primary">{title}</div>
      <p className="font-serif text-[15px] leading-snug">{text}</p>
      <button
        type="button"
        className="self-end rounded-md px-4 h-9 font-serif bg-primary text-primary-foreground hover:brightness-110 active:scale-95 transition"
        onClick={onDone}
        data-testid="tutorial-finish-ok"
      >
        Got it
      </button>
    </div>
  );
}

/**
 * The main menu before the lesson: the room dims except the Play tablet, a
 * finger taps on it and a bubble says what to do. Only the tablet can be
 * touched (blockers cover the rest of the screen around it).
 */
export function MenuPointer({ title, text, onSkip, step }: { title: string; text: string; onSkip: () => void; step?: string }) {
  // The tablet itself (pages/RoomMenu.tsx TABLET), not the whole table around it.
  const tablet = useMeasured(() => boxOf(q('[data-testid="menu-tablet"]')), "menu");
  const [bubbleH, setBubbleH] = useState(120);
  if (!tablet) return null;
  const h = pad(tablet, 10);
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const w = Math.min(320, vw - 28);
  // Above the tablet if there is room, else below it; centred on it.
  const left = Math.min(vw - 14 - w, Math.max(14, (h.left + h.right) / 2 - w / 2));
  const top = h.top - 18 - bubbleH >= 14 ? h.top - 18 - bubbleH : Math.min(vh - 14 - bubbleH, h.bottom + 18);
  const block = (style: React.CSSProperties) => (
    <div className="fixed z-[45]" style={style} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()} />
  );
  return (
    <>
      {block({ left: 0, top: 0, width: vw, height: Math.max(0, h.top) })}
      {block({ left: 0, top: h.bottom, width: vw, height: Math.max(0, vh - h.bottom) })}
      {block({ left: 0, top: h.top, width: Math.max(0, h.left), height: h.bottom - h.top })}
      {block({ left: h.right, top: h.top, width: Math.max(0, vw - h.right), height: h.bottom - h.top })}
      <svg className="fixed inset-0 w-full h-full z-[44] pointer-events-none" aria-hidden>
        <defs>
          <mask id="menu-tut-mask">
            <rect width="100%" height="100%" fill="white" />
            <rect x={h.left} y={h.top} width={h.right - h.left} height={h.bottom - h.top} rx="18" fill="black" />
          </mask>
        </defs>
        <rect width="100%" height="100%" fill="rgba(0,0,0,.55)" mask="url(#menu-tut-mask)" />
        <rect x={h.left} y={h.top} width={h.right - h.left} height={h.bottom - h.top} rx="18" fill="none" className="tut-spot" />
      </svg>
      <div
        className="tut-tap fixed z-[46] pointer-events-none"
        // On the tablet's lower-right corner, clear of its "Play" label.
        style={{ left: h.right - 26, top: h.bottom - 30 }}
        aria-hidden
      >
        <Hand className="w-10 h-10" strokeWidth={1.8} />
      </div>
      <div
        ref={(el) => {
          if (el && Math.abs(el.offsetHeight - bubbleH) > 2) setBubbleH(el.offsetHeight);
        }}
        className="tut-bubble fixed z-[46] rounded-2xl border-2 p-4 flex flex-col gap-1.5 bg-card text-card-foreground"
        style={{ left, top, width: w, borderColor: "hsl(var(--primary))", boxShadow: "0 14px 34px rgba(0,0,0,.6)" }}
        role="dialog"
        aria-label={title}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        data-testid="menu-pointer"
      >
        <div className="flex items-start gap-2">
          <div className="font-serif text-lg text-primary leading-tight flex-1">{title}</div>
          <button
            type="button"
            className="shrink-0 text-xs text-muted-foreground hover:text-foreground flex items-center gap-0.5"
            onClick={onSkip}
            data-testid="menu-pointer-skip"
          >
            Skip <X className="w-3 h-3" />
          </button>
        </div>
        <p className="font-serif text-[15px] leading-snug">{text}</p>
        {step && <span className="text-xs text-muted-foreground tabular-nums">{step}</span>}
      </div>
    </>
  );
}
