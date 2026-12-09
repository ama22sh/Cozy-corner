/**
 * The open pages of a book, turned like a real one.
 *
 * Clicking the right page turns one leaf forward, clicking the left page
 * turns one leaf back. A turn lifts the leaf at the spine and swings it over
 * in 3D: the next pages are already lying underneath, the turning leaf shows
 * the current page on its front and the coming page on its back, darkens as
 * it bends away from the light, and casts a moving shadow on the page below.
 *
 * Positions are opaque (a spread number, or a chapter and spread); the
 * parent says how to step from one to the next and what each spread shows.
 */
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState, type ReactNode } from "react";
import { animate, motion, useMotionValue, useTransform, type MotionValue } from "framer-motion";

export type Spread = { left: ReactNode; right: ReactNode };

export type FlipBookHandle = {
  /** Turn one leaf: 1 forward, -1 back. Ignored at either end or while a leaf is turning. */
  turn: (dir: 1 | -1) => void;
};

type Props<P> = {
  position: P;
  next: (p: P) => P | null;
  prev: (p: P) => P | null;
  render: (p: P) => Spread;
  /** Called once a turn has finished, with the new position. */
  onTurned: (p: P) => void;
  /** Called as a turn starts (for the page sound). */
  onTurnStart?: (dir: 1 | -1) => void;
  /** Key that, when it changes, means the spreads were laid out anew. */
  layoutKey?: string | number;
};

/** How long one leaf takes to turn (seconds), and its ease: a quick lift, a long glide, a soft landing. */
const TURN_S = 0.8;
const TURN_EASE: [number, number, number, number] = [0.42, 0.0, 0.18, 1];

function FlipBookInner<P>(
  { position, next, prev, render, onTurned, onTurnStart }: Props<P>,
  ref: React.ForwardedRef<FlipBookHandle>,
) {
  const [turning, setTurning] = useState<{ dir: 1 | -1; to: P } | null>(null);
  const busy = useRef(false);
  // Leaf angle in degrees: 0 flat on its side, ±180 flat on the other.
  const angle = useMotionValue(0);
  // How far through the turn (0 → 1), whichever way.
  const progress = useTransform(angle, (a) => Math.min(1, Math.abs(a) / 180));
  // The leaf darkens as it rises away from the light, most at the upright point.
  const frontShade = useTransform(progress, [0, 0.5, 1], [0, 0.32, 0.5]);
  const backShade = useTransform(progress, [0, 0.5, 1], [0.5, 0.3, 0]);
  // The shadow it casts on the page underneath grows, then fades as it lands.
  const castShadow = useTransform(progress, [0, 0.15, 0.55, 1], [0, 0.45, 0.35, 0]);
  const castWidth = useTransform(progress, [0, 0.5, 1], ["0%", "60%", "100%"]);
  // A soft highlight runs along the bending edge.
  const sheen = useTransform(progress, [0, 0.25, 0.5, 0.75, 1], [0, 0.18, 0.05, 0.12, 0]);

  /** A click made while a leaf is still turning: the next leaf starts as soon as it lands. */
  const queued = useRef<1 | -1 | null>(null);

  const turn = useCallback(
    (dir: 1 | -1) => {
      if (busy.current) {
        queued.current = dir;
        return;
      }
      const to = dir === 1 ? next(position) : prev(position);
      if (to === null) return;
      busy.current = true;
      onTurnStart?.(dir);
      angle.set(0);
      setTurning({ dir, to });
      animate(angle, dir === 1 ? -180 : 180, {
        duration: TURN_S,
        ease: TURN_EASE,
        onComplete: () => {
          onTurned(to);
          setTurning(null);
          angle.set(0);
          busy.current = false;
        },
      });
    },
    [position, next, prev, onTurned, onTurnStart, angle],
  );

  useImperativeHandle(ref, () => ({ turn }), [turn]);

  // Once the last leaf has landed (and the new position is in), turn the queued one.
  useEffect(() => {
    if (turning || queued.current === null) return;
    const dir = queued.current;
    queued.current = null;
    turn(dir);
  }, [turning, position, turn]);

  const cur = render(position);
  const target = turning ? render(turning.to) : null;
  const canPrev = prev(position) !== null;
  const canNext = next(position) !== null;

  // What lies flat while a leaf turns:
  //  forward: current left stays; the next spread's right lies under the leaf.
  //  back:    current right stays; the previous spread's left lies under the leaf.
  const flatLeft = turning?.dir === -1 ? target!.left : cur.left;
  const flatRight = turning?.dir === 1 ? target!.right : cur.right;

  return (
    <div className="absolute inset-0" style={{ perspective: 2400, perspectiveOrigin: "50% 40%" }}>
      {/* Flat pages */}
      <div className="absolute inset-y-0 left-0 w-1/2 overflow-hidden">
        {flatLeft}
        {turning?.dir === -1 && <CastShadow side="left" opacity={castShadow} width={castWidth} />}
        <SpineFold side="left" />
      </div>
      <div className="absolute inset-y-0 right-0 w-1/2 overflow-hidden">
        {flatRight}
        {turning?.dir === 1 && <CastShadow side="right" opacity={castShadow} width={castWidth} />}
        <SpineFold side="right" />
      </div>

      {/* The turning leaf, hinged at the spine */}
      {turning && (
        <motion.div
          className="absolute inset-y-0 w-1/2"
          style={{
            [turning.dir === 1 ? "left" : "right"]: "50%",
            transformOrigin: turning.dir === 1 ? "left center" : "right center",
            transformStyle: "preserve-3d",
            rotateY: angle,
            zIndex: 20,
          }}
        >
          {/* Front: the page being turned */}
          <Face shade={frontShade} sheen={sheen} spine={turning.dir === 1 ? "left" : "right"}>
            {turning.dir === 1 ? cur.right : cur.left}
          </Face>
          {/* Back: the page that will be showing on the other side */}
          <Face back shade={backShade} sheen={sheen} spine={turning.dir === 1 ? "right" : "left"}>
            {turning.dir === 1 ? target!.left : target!.right}
          </Face>
        </motion.div>
      )}

      {/* Click either page to turn: right goes forward, left goes back */}
      <button
        type="button"
        onClick={() => turn(-1)}
        disabled={!canPrev}
        aria-label="Previous page"
        title={canPrev ? "Previous page" : undefined}
        className="group absolute inset-y-0 left-0 w-1/2 z-30 cursor-pointer disabled:cursor-default bg-transparent"
        data-testid="page-left"
      >
        <CornerHint side="left" show={canPrev && !turning} />
      </button>
      <button
        type="button"
        onClick={() => turn(1)}
        disabled={!canNext}
        aria-label="Next page"
        title={canNext ? "Next page" : undefined}
        className="group absolute inset-y-0 right-0 w-1/2 z-30 cursor-pointer disabled:cursor-default bg-transparent"
        data-testid="page-right"
      >
        <CornerHint side="right" show={canNext && !turning} />
      </button>
    </div>
  );
}

/** One side of the turning leaf, with its own paper, bend shading and spine shadow. */
function Face({
  children,
  back,
  shade,
  sheen,
  spine,
}: {
  children: ReactNode;
  back?: boolean;
  shade: MotionValue<number>;
  sheen: MotionValue<number>;
  spine: "left" | "right";
}) {
  const towardsEdge = spine === "left" ? "90deg" : "270deg";
  return (
    <div
      className="absolute inset-0 overflow-hidden"
      style={{
        backfaceVisibility: "hidden",
        WebkitBackfaceVisibility: "hidden",
        transform: back ? "rotateY(180deg)" : undefined,
        background: "linear-gradient(180deg, hsl(40 35% 88%) 0%, hsl(38 30% 80%) 100%)",
      }}
    >
      {children}
      {/* Paper curving into the spine */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ background: `linear-gradient(${towardsEdge}, rgba(60,35,15,.28), rgba(60,35,15,0) 14%)` }}
      />
      {/* Darkening as the leaf turns away from the light */}
      <motion.div
        className="absolute inset-0 pointer-events-none"
        style={{ opacity: shade, background: `linear-gradient(${towardsEdge}, rgba(40,22,8,.55), rgba(40,22,8,.15) 70%, rgba(40,22,8,.35))` }}
      />
      {/* Light catching the bend */}
      <motion.div
        className="absolute inset-0 pointer-events-none"
        style={{ opacity: sheen, background: `linear-gradient(${towardsEdge}, transparent 55%, rgba(255,248,225,.9) 80%, transparent 96%)` }}
      />
    </div>
  );
}

/**
 * The fold at the spine, matched to the reference look (measured from it):
 *  - the left page darkens over its last 13px, to about 75% brightness at the edge;
 *  - the right page starts much darker, about 60%, so the edge is a clear step,
 *    and lightens back over about 46px;
 *  - both are strongest a little above the middle and fainter at the top and bottom.
 */
const FOLD_INK = "30,20,10";
const FOLD = {
  left: {
    width: 14,
    // From the spine outwards: [px, opacity]
    stops: [[0, 0.29], [2, 0.28], [4, 0.24], [6, 0.195], [8, 0.15], [10, 0.09], [12, 0.035], [14, 0]],
    mask: "linear-gradient(180deg, rgba(0,0,0,.15) 0%, rgba(0,0,0,.27) 19%, #000 39%, rgba(0,0,0,.49) 66%, rgba(0,0,0,.3) 100%)",
  },
  right: {
    width: 46,
    stops: [[0, 0.47], [2, 0.44], [4, 0.41], [6, 0.355], [8, 0.3], [10, 0.24], [12, 0.19], [14, 0.165], [16, 0.16], [20, 0.135], [24, 0.115], [28, 0.09], [32, 0.07], [38, 0.04], [46, 0]],
    mask: "linear-gradient(180deg, rgba(0,0,0,.55) 0%, rgba(0,0,0,.65) 19%, #000 39%, rgba(0,0,0,.73) 66%, rgba(0,0,0,.6) 100%)",
  },
} as const;

function SpineFold({ side }: { side: "left" | "right" }) {
  const f = FOLD[side];
  const dir = side === "left" ? "270deg" : "90deg";
  const grad = `linear-gradient(${dir}, ${f.stops.map(([px, a]) => `rgba(${FOLD_INK},${a}) ${px}px`).join(", ")})`;
  return (
    <div
      aria-hidden
      className="absolute inset-y-0 pointer-events-none"
      style={{
        [side === "left" ? "right" : "left"]: 0,
        width: f.width,
        background: grad,
        maskImage: f.mask,
        WebkitMaskImage: f.mask,
        zIndex: 12,
      }}
      data-testid={`spine-fold-${side}`}
    />
  );
}

/** Shadow the turning leaf throws on the page beneath it, spreading out from the spine. */
function CastShadow({
  side,
  opacity,
  width,
}: {
  side: "left" | "right";
  opacity: MotionValue<number>;
  width: MotionValue<string>;
}) {
  return (
    <motion.div
      className="absolute inset-y-0 pointer-events-none"
      style={{
        [side === "right" ? "left" : "right"]: 0,
        width,
        opacity,
        background: `linear-gradient(${side === "right" ? "90deg" : "270deg"}, rgba(30,16,6,.55), rgba(30,16,6,.18) 60%, transparent)`,
        zIndex: 10,
      }}
    />
  );
}

/** A small page-corner curl that appears on hover, showing the page can be turned. */
function CornerHint({ side, show }: { side: "left" | "right"; show: boolean }) {
  if (!show) return null;
  const right = side === "right";
  return (
    <span
      aria-hidden
      className="absolute bottom-0 w-10 h-10 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"
      style={{
        [right ? "right" : "left"]: 0,
        background: right
          ? "linear-gradient(315deg, hsl(30 25% 55% / .0) 45%, hsl(35 30% 72%) 46%, hsl(40 35% 90%) 70%)"
          : "linear-gradient(45deg, hsl(30 25% 55% / .0) 45%, hsl(35 30% 72%) 46%, hsl(40 35% 90%) 70%)",
        boxShadow: right ? "-3px -3px 6px rgba(0,0,0,.18)" : "3px -3px 6px rgba(0,0,0,.18)",
        borderTopLeftRadius: right ? 6 : 0,
        borderTopRightRadius: right ? 0 : 6,
      }}
    />
  );
}

/** Generic forwardRef wrapper (forwardRef loses type parameters). */
export const FlipBook = forwardRef(FlipBookInner) as <P>(
  props: Props<P> & { ref?: React.Ref<FlipBookHandle> },
) => ReturnType<typeof FlipBookInner>;
