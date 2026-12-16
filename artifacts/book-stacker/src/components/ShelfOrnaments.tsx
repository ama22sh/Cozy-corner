import { useId, memo } from "react";
import type { Decor } from "@/game/types";
import { leafSvg } from "./OceanDecor";

/* Shared wood tones for the carved parts of the cabinet. */
const WOOD_HI = "hsl(34 68% 52%)";
const WOOD_MID = "hsl(25 62% 36%)";
const WOOD_LO = "hsl(19 58% 20%)";
const GROOVE = "hsl(18 60% 9%)";
const EDGE = "hsl(38 75% 64%)";

/* ───────────────────────── Carved crown ─────────────────────────────
 * The pediment that sits on top of every shelf: a cornice that rises into
 * a shallow arch, a moulded groove following it, a carved leaf in the
 * centre, square capitals over each column and a rail along the bottom.  */
function ShelfCrownDrawing({ width, height, capWidth }: { width: number; height: number; capWidth: number }) {
  const uid = useId().replace(/:/g, "");
  const W = width;
  const H = height;
  const cap = capWidth;
  const shoulder = H * 0.36; // height of the flat ends below the arch peak
  const rail = H * 0.22; // the flat rail along the bottom
  const archL = cap + W * 0.04;
  const archR = W - archL;

  // Outer top edge: flat over the capitals, then a shallow arch to the middle.
  const top = `M0 ${shoulder} L${archL} ${shoulder} C ${archL + W * 0.1} ${shoulder} ${W * 0.3} 2 ${W / 2} 2 C ${W * 0.7} 2 ${archR - W * 0.1} ${shoulder} ${archR} ${shoulder} L${W} ${shoulder}`;
  const body = `${top} L${W} ${H} L0 ${H} Z`;
  // Moulding grooves running parallel to the arch.
  const groove = (d: number) =>
    `M${cap} ${shoulder + d} L${archL} ${shoulder + d} C ${archL + W * 0.1} ${shoulder + d} ${W * 0.3} ${2 + d} ${W / 2} ${2 + d} C ${W * 0.7} ${2 + d} ${archR - W * 0.1} ${shoulder + d} ${archR} ${shoulder + d} L${W - cap} ${shoulder + d}`;
  const g1 = Math.max(5, H * 0.1);
  const g2 = g1 + Math.max(3, H * 0.06);

  // Carved leaf ornament, sized to the space under the arch.
  // The leaf (23.5 units tall, centred on y=10.75) sits in the middle of the
  // arched panel: between the inner groove at the arch peak and the rail.
  const panelTop = 2 + g2 + 2;
  const panelBottom = H - rail - 2;
  const ornS = Math.min(((panelBottom - panelTop) * 0.85) / 23.5, 40 / 24);
  const ornY = (panelTop + panelBottom) / 2;

  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden style={{ display: "block", overflow: "visible" }}>
      <defs>
        <linearGradient id={`wood-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={WOOD_HI} />
          <stop offset="0.45" stopColor={WOOD_MID} />
          <stop offset="1" stopColor={WOOD_LO} />
        </linearGradient>
        <linearGradient id={`panel-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="hsl(24 58% 30%)" />
          <stop offset="1" stopColor="hsl(20 55% 21%)" />
        </linearGradient>
        <pattern id={`grain-${uid}`} width="40" height="6" patternUnits="userSpaceOnUse">
          <path d="M0 2 Q10 0 20 2 T40 2" stroke="hsl(18 60% 12% / 0.25)" fill="none" strokeWidth="0.8" />
          <path d="M0 5 Q12 4 24 5 T40 5" stroke="hsl(36 70% 60% / 0.10)" fill="none" strokeWidth="0.8" />
        </pattern>
        <radialGradient id={`orn-${uid}`} cx="0.4" cy="0.3" r="0.8">
          <stop offset="0" stopColor="hsl(32 65% 50%)" />
          <stop offset="1" stopColor="hsl(22 60% 26%)" />
        </radialGradient>
      </defs>

      {/* Body of the pediment */}
      <path d={body} fill={`url(#panel-${uid})`} />
      <path d={body} fill={`url(#grain-${uid})`} />

      {/* Cornice: the lit top edge and its shadowed underside */}
      <path d={top} fill="none" stroke={`url(#wood-${uid})`} strokeWidth={Math.max(5, H * 0.1)} strokeLinejoin="round" />
      <path d={top} fill="none" stroke={EDGE} strokeOpacity="0.7" strokeWidth="1.2" />

      {/* Two moulding grooves following the arch */}
      <path d={groove(g1)} fill="none" stroke={GROOVE} strokeOpacity="0.75" strokeWidth="1.6" />
      <path d={groove(g1 + 1.4)} fill="none" stroke={EDGE} strokeOpacity="0.28" strokeWidth="1" />
      <path d={groove(g2)} fill="none" stroke={GROOVE} strokeOpacity="0.55" strokeWidth="1.2" />
      <path d={groove(g2 + 1.2)} fill="none" stroke={EDGE} strokeOpacity="0.22" strokeWidth="0.8" />

      {/* Carved leaf in the centre */}
      <g transform={`translate(${W / 2} ${ornY}) scale(${ornS}) translate(-20 -10.75)`}>
        <g fill={`url(#orn-${uid})`} stroke={GROOVE} strokeOpacity="0.8" strokeWidth="0.9" strokeLinejoin="round">
          {/* outer side leaves curling down */}
          <path d="M18 15 C 11 15 4 13 1 16 C 4 18 11 19 17 17 Z" />
          <path d="M22 15 C 29 15 36 13 39 16 C 36 18 29 19 23 17 Z" />
          {/* inner side petals */}
          <path d="M18.5 14 C 14 12 11 7 12 2 C 16 5 19 9 19.5 13 Z" />
          <path d="M21.5 14 C 26 12 29 7 28 2 C 24 5 21 9 20.5 13 Z" />
          {/* central upright petal */}
          <path d="M20 15 C 16.5 11 16.8 5 20 -1 C 23.2 5 23.5 11 20 15 Z" />
          {/* drop below */}
          <path d="M20 15.5 C 22.5 17 22.5 20.5 20 22.5 C 17.5 20.5 17.5 17 20 15.5 Z" />
        </g>
        <g stroke={EDGE} strokeOpacity="0.45" strokeWidth="0.6" fill="none">
          <path d="M20 13 L20 2" />
          <path d="M18.6 12.5 C 16 10 14.5 7 14 4" />
          <path d="M21.4 12.5 C 24 10 25.5 7 26 4" />
        </g>
      </g>

      {/* Bottom rail with a bead along its top */}
      <rect x={cap} y={H - rail} width={W - cap * 2} height={rail} fill={`url(#wood-${uid})`} />
      <rect x={cap} y={H - rail} width={W - cap * 2} height={rail} fill={`url(#grain-${uid})`} />
      <line x1={cap} x2={W - cap} y1={H - rail + 0.6} y2={H - rail + 0.6} stroke={EDGE} strokeOpacity="0.7" strokeWidth="1.2" />
      <line x1={cap} x2={W - cap} y1={H - rail * 0.45} y2={H - rail * 0.45} stroke={GROOVE} strokeOpacity="0.5" strokeWidth="1" />

      {/* Capitals over the two columns */}
      {[0, W - cap].map((x) => (
        <g key={x}>
          <rect x={x} y={shoulder - 3} width={cap} height={H - shoulder + 3} fill={`url(#wood-${uid})`} />
          <rect x={x} y={shoulder - 3} width={cap} height={H - shoulder + 3} fill={`url(#grain-${uid})`} />
          <rect x={x - 2} y={shoulder - 5} width={cap + 4} height={5} rx={1.5} fill={WOOD_HI} />
          <line x1={x - 2} x2={x + cap + 2} y1={shoulder - 4.4} y2={shoulder - 4.4} stroke={EDGE} strokeWidth="1" />
          <rect x={x + 3} y={shoulder + 3} width={cap - 6} height={H - shoulder - rail - 4} fill="none" stroke={GROOVE} strokeOpacity="0.55" strokeWidth="1" rx={1} />
          <line x1={x} x2={x + cap} y1={H - rail} y2={H - rail} stroke={GROOVE} strokeOpacity="0.6" strokeWidth="1" />
        </g>
      ))}

      {/* Soft shadow the crown casts on the shelf below */}
      <rect x={cap} y={H - 2} width={W - cap * 2} height={2} fill="black" opacity="0.35" />
    </svg>
  );
}

/* ───────────────────────── Fluted column ─────────────────────────── */
function PilasterDrawing({ width, height }: { width: number; height: number }) {
  const flutes = Math.max(2, Math.floor((width - 8) / 5));
  return (
    <div
      aria-hidden
      className="absolute"
      style={{
        width,
        height,
        background: `linear-gradient(90deg, ${WOOD_LO}, ${WOOD_MID} 30%, hsl(28 64% 42%) 55%, ${WOOD_MID} 80%, ${WOOD_LO})`,
        boxShadow: "inset 0 0 0 1px rgba(0,0,0,.45), inset 1px 0 0 hsl(36 75% 62% / 0.35)",
      }}
    >
      <div
        className="absolute flex justify-center"
        style={{ left: 3, right: 3, top: 8, bottom: 8, gap: 2 }}
      >
        {Array.from({ length: flutes }, (_, i) => (
          <div
            key={i}
            style={{
              flex: 1,
              borderRadius: 999,
              background: "linear-gradient(90deg, hsl(18 60% 10% / 0.75), hsl(22 58% 24% / 0.6) 45%, hsl(34 70% 58% / 0.35))",
            }}
          />
        ))}
      </div>
    </div>
  );
}

/* ───────────────────────── Cubby ornaments ──────────────────────────
 * Small illustrations for cubbies that hold a decoration instead of books. */
function DecorPieceDrawing({ kind, width, height }: { kind: Decor; width: number; height: number }) {
  const size = Math.min(width * 0.8, height * 0.88);
  const common = { width: size, height: size, viewBox: "0 0 40 40", "aria-hidden": true } as const;
  let art: React.ReactNode;
  switch (kind) {
    case "vase":
      art = (
        <svg {...common}>
          <path d="M20 22 C 18 14 13 10 11 6" stroke="hsl(110 35% 30%)" strokeWidth="1.2" fill="none" />
          <path d="M20 22 C 20 14 21 9 21 4" stroke="hsl(110 35% 30%)" strokeWidth="1.2" fill="none" />
          <path d="M20 22 C 23 15 27 11 30 8" stroke="hsl(110 35% 30%)" strokeWidth="1.2" fill="none" />
          <path d="M8.5 7 C 8.5 3.5 13.5 3.5 13.5 7 C 13.5 9 8.5 9 8.5 7 Z" fill="hsl(350 65% 45%)" />
          <path d="M18.5 4.5 C 18.5 0.5 23.5 0.5 23.5 4.5 C 23.5 6.5 18.5 6.5 18.5 4.5 Z" fill="hsl(40 85% 55%)" />
          <path d="M27.5 9 C 27.5 5 32.5 5 32.5 9 C 32.5 11 27.5 11 27.5 9 Z" fill="hsl(15 75% 50%)" />
          <path d="M16 22 L24 22 C 24 25 27 27 27 32 C 27 36 24 38 20 38 C 16 38 13 36 13 32 C 13 27 16 25 16 22 Z" fill="hsl(200 15% 22%)" />
          <path d="M17 26 C 16 29 15.5 32 16.5 35" stroke="hsl(200 20% 55% / 0.5)" strokeWidth="1" fill="none" />
        </svg>
      );
      break;
    case "plant":
      art = (
        <svg {...common}>
          <path d="M20 27 C 14 22 8 22 5 16 C 11 15 17 19 20 27 Z" fill="hsl(130 35% 32%)" />
          <path d="M20 27 C 26 22 32 22 35 16 C 29 15 23 19 20 27 Z" fill="hsl(125 35% 28%)" />
          <path d="M20 27 C 16 19 15 12 19 4 C 24 12 23 19 20 27 Z" fill="hsl(135 38% 36%)" />
          <path d="M20 27 C 12 24 10 14 12 9 C 17 14 19 20 20 27 Z" fill="hsl(128 32% 26%)" />
          <path d="M12 27 L28 27 L26 38 L14 38 Z" fill="hsl(14 50% 38%)" />
          <rect x="11" y="26" width="18" height="3" rx="1" fill="hsl(14 50% 45%)" />
        </svg>
      );
      break;
    case "candle":
      art = (
        <svg {...common}>
          <ellipse cx="20" cy="7" rx="5" ry="7" fill="hsl(40 100% 60% / 0.25)" />
          <path d="M20 3 C 22.5 6 22 9 20 10 C 18 9 17.5 6 20 3 Z" fill="hsl(42 100% 62%)" />
          <rect x="17" y="10" width="6" height="16" rx="1" fill="hsl(42 40% 88%)" />
          <path d="M14 27 L26 27 L24 30 L21.5 31 L21.5 35 L26 37 L26 38.5 L14 38.5 L14 37 L18.5 35 L18.5 31 L16 30 Z" fill="hsl(40 55% 45%)" />
        </svg>
      );
      break;
    case "globe":
      art = (
        <svg {...common}>
          <circle cx="20" cy="17" r="12" fill="hsl(200 40% 35%)" />
          <path d="M13 12 C 16 10 18 13 16 16 C 14 19 11 17 10 15 Z M22 9 C 27 9 29 13 27 16 C 25 18 23 15 24 13 Z M20 22 C 24 21 27 24 24 27 C 21 28 19 25 20 22 Z" fill="hsl(80 30% 45%)" />
          <path d="M6 17 A 14 14 0 0 0 34 17" stroke="hsl(40 55% 48%)" strokeWidth="1.8" fill="none" />
          <path d="M20 31 L20 35" stroke="hsl(40 55% 40%)" strokeWidth="2" />
          <ellipse cx="20" cy="37" rx="8" ry="2" fill="hsl(25 50% 25%)" />
        </svg>
      );
      break;
    case "hourglass":
      art = (
        <svg {...common}>
          <rect x="10" y="3" width="20" height="3" rx="1" fill="hsl(25 55% 30%)" />
          <rect x="10" y="34" width="20" height="3" rx="1" fill="hsl(25 55% 30%)" />
          <path d="M13 6 L27 6 C 27 13 21 17 21 20 C 21 23 27 27 27 34 L13 34 C 13 27 19 23 19 20 C 19 17 13 13 13 6 Z" fill="hsl(195 30% 80% / 0.35)" stroke="hsl(195 20% 70% / 0.6)" strokeWidth="0.8" />
          <path d="M16 11 L24 11 C 23 14 21 16 20 18 C 19 16 17 14 16 11 Z" fill="hsl(40 70% 62%)" />
          <path d="M14.5 33 C 16 29 19 27.5 20 27.5 C 21 27.5 24 29 25.5 33 Z" fill="hsl(40 70% 62%)" />
          <line x1="20" y1="18" x2="20" y2="28" stroke="hsl(40 70% 62%)" strokeWidth="0.8" />
        </svg>
      );
      break;
  }
  return (
    <div className="absolute inset-0 flex items-end justify-center pointer-events-none" style={{ paddingBottom: 2 }}>
      {art}
    </div>
  );
}

/* ───────────────────────── Ocean Blue cabinet parts ─────────────────
 * Same sizes as ShelfCrown / Pilaster, used with the Ocean Blue colour
 * theme. Crown: a smooth lacquered arch with a wide navy design area
 * (porcelain leaf medallion, white wave flourishes, leaves, pearls) over
 * one plain lacquered band with porcelain finials at the corners.
 * Columns: smooth plain lacquer.                       */
const O_LACQUER_HI = "#2c6aa6";
const O_LACQUER = "#0f4c82";
const O_LACQUER_LO = "#0b3560";
const O_NAVY = "#071d3a";
const O_PIPING = "#dcebfa";

/** Carved rosette: eight porcelain petals around a navy button. */
function Rosette({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r * 1.12} fill={O_NAVY} opacity="0.55" />
      {Array.from({ length: 8 }, (_, i) => (
        <ellipse
          key={i}
          cx={cx}
          cy={cy - r * 0.55}
          rx={r * 0.26}
          ry={r * 0.48}
          fill={i % 2 ? "#a9cdef" : "#eef6fd"}
          stroke={O_LACQUER_LO}
          strokeWidth="0.6"
          transform={`rotate(${i * 45} ${cx} ${cy})`}
        />
      ))}
      <circle cx={cx} cy={cy} r={r * 0.3} fill={O_LACQUER} stroke={O_PIPING} strokeWidth="0.8" />
      <circle cx={cx - r * 0.09} cy={cy - r * 0.09} r={r * 0.09} fill="#fff" opacity="0.7" />
    </g>
  );
}

function OceanCrownDrawing({ width, height, capWidth }: { width: number; height: number; capWidth: number }) {
  const uid = useId().replace(/:/g, "");
  const W = width;
  const H = height;
  const cap = capWidth;
  const cx = W / 2;

  // One smooth lacquered surface: the arch continues down into a slim
  // strip along the top of the cabinet (about a fifth of the crown box).
  const bandY = H * 0.8;

  // Smooth arched pediment: one solid lacquered arch from corner to corner,
  // rising above the crown box (the svg overflows upwards).
  const rise = Math.max(24, H * 1.05);
  const peakY = bandY - rise;
  const arch = `M0 ${bandY} C${W * 0.26} ${bandY} ${W * 0.3} ${peakY} ${cx} ${peakY} C${W * 0.7} ${peakY} ${W * 0.74} ${bandY} ${W} ${bandY}`;
  /** The arch shrunk towards its bottom centre (always stays inside the arch). */
  const shrink = (sx: number, sy: number) => `translate(${cx} ${bandY}) scale(${sx} ${sy}) translate(${-cx} ${-bandY})`;

  // Centre design area: a wide navy panel following the arch's shape.
  const NX = 0.62; // panel width, as a share of the arch
  const NY = 0.86; // panel height, as a share of the rise
  const pW = W * NX;
  const pH = rise * NY;
  const mR = Math.max(9, Math.min(pH * 0.42, pW * 0.09));
  const mY = bandY - pH * 0.48;

  // Flourishes either side of the medallion: a long wave curl ending in a
  // bud, a counter-curl under it, and leaves along the way.
  const flourish = (dir: 1 | -1) => {
    const x0 = cx + dir * (mR + 3);
    // The panel narrows towards its ends, so the curls stop at ~70% of its
    // half-width and flatten as they go out, staying inside it.
    const len = (pW / 2) * 0.7 - mR - 3;
    const at = (f: number) => x0 + dir * len * f;
    const room = (f: number) => pH * (0.6 - 0.42 * f);
    return {
      main: `M${x0} ${mY + mR * 0.3} C${at(0.25)} ${mY + room(0.25) * 0.55} ${at(0.45)} ${mY - room(0.45) * 0.55} ${at(0.7)} ${mY - room(0.7) * 0.1} S${at(0.92)} ${mY + room(0.9) * 0.35} ${at(1)} ${mY + room(1) * 0.05}`,
      counter: `M${x0} ${mY - mR * 0.3} C${at(0.15)} ${mY - room(0.15) * 0.5} ${at(0.32)} ${mY - room(0.32) * 0.15} ${at(0.38)} ${mY + room(0.38) * 0.22}`,
      buds: [
        { x: at(1), y: mY + room(1) * 0.05, r: Math.max(1.8, mR * 0.16) },
        { x: at(0.38), y: mY + room(0.38) * 0.22, r: Math.max(1.4, mR * 0.11) },
      ],
      leaves: [
        { x: at(0.3), y: mY + room(0.3) * 0.62, rot: dir * 68, s: mR / 44 },
        { x: at(0.66), y: mY + room(0.66) * 0.55, rot: dir * 58, s: mR / 54 },
      ],
    };
  };
  // Small pearls along the bottom of the design area.
  const pearls = Array.from({ length: 7 }, (_, i) => cx + (i - 3) * (pW * 0.09));

  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden style={{ display: "block", overflow: "visible" }}>
      <defs>
        {/* One gradient over the whole crown, arch top to cabinet, so it reads as one surface */}
        <linearGradient id={`surf-${uid}`} gradientUnits="userSpaceOnUse" x1="0" y1={peakY} x2="0" y2={H}>
          <stop offset="0" stopColor="#3a78b6" />
          <stop offset="0.45" stopColor={O_LACQUER_HI} />
          <stop offset="0.8" stopColor={O_LACQUER} />
          <stop offset="1" stopColor={O_LACQUER_LO} />
        </linearGradient>
        <radialGradient id={`porc-${uid}`} cx="0.38" cy="0.32" r="0.75">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.6" stopColor="#e6f1fc" />
          <stop offset="1" stopColor="#a9cdef" />
        </radialGradient>
      </defs>

      {/* One smooth lacquered surface: the arch runs straight down into the cabinet top */}
      <path d={`${arch} L${W} ${H} L0 ${H} Z`} fill={`url(#surf-${uid})`} />
      <path d={arch} fill="none" stroke={O_PIPING} strokeWidth="2.2" />

      {/* Centre design area, shaped like the arch */}
      <path d={`${arch} Z`} fill={O_NAVY} stroke={O_PIPING} strokeWidth="1.3" transform={shrink(NX, NY)} vectorEffect="non-scaling-stroke" />
      {[flourish(1), flourish(-1)].map((f, i) => (
        <g key={i} fill="none" strokeLinecap="round">
          <path d={f.main} stroke="#dcebfa" strokeWidth="1.4" />
          <path d={f.counter} stroke="#78b3e8" strokeWidth="1.1" />
          {f.buds.map((b, j) => (
            <circle key={j} cx={b.x} cy={b.y} r={b.r} fill="#dcebfa" stroke="none" />
          ))}
          <g
            dangerouslySetInnerHTML={{
              __html: f.leaves.map((l) => leafSvg(l.x, l.y, l.rot, l.s, "#1f5d96", "#9cc8f0", 1.2)).join(""),
            }}
          />
        </g>
      ))}
      {pearls.map((x, i) =>
        Math.abs(x - cx) < mR + 4 ? null : (
          <circle key={i} cx={x} cy={bandY - Math.max(3, pH * 0.08)} r={Math.max(1.2, mR * 0.09)} fill="#9cc8f0" opacity="0.8" />
        ),
      )}

      {/* Porcelain medallion with a painted hosta leaf */}
      <circle cx={cx} cy={mY} r={mR + 2} fill={O_LACQUER_LO} stroke={O_PIPING} strokeWidth="1" />
      <circle cx={cx} cy={mY} r={mR} fill={`url(#porc-${uid})`} />
      <circle cx={cx} cy={mY} r={mR * 0.82} fill="none" stroke={O_LACQUER} strokeWidth="0.9" strokeDasharray="1.6 1.8" />
      <g dangerouslySetInnerHTML={{ __html: leafSvg(cx, mY + mR * 0.55, 0, mR / 30, O_LACQUER, "#eef6fd", 1.3) }} />
      <ellipse
        cx={cx - mR * 0.35}
        cy={mY - mR * 0.4}
        rx={mR * 0.28}
        ry={mR * 0.12}
        fill="#fff"
        opacity="0.6"
        transform={`rotate(-35 ${cx - mR * 0.35} ${mY - mR * 0.4})`}
      />


      {/* Porcelain finials on the corners */}
      {[0, W - cap].map((x) => {
        const fr = Math.max(3, cap * 0.22);
        return (
          <g key={x}>
            <rect x={x + cap / 2 - fr * 0.45} y={bandY - fr * 0.9} width={fr * 0.9} height={fr} fill={O_LACQUER} />
            <circle cx={x + cap / 2} cy={bandY - fr * 1.5} r={fr} fill={`url(#porc-${uid})`} stroke={O_LACQUER_LO} strokeWidth="1" />
            <circle cx={x + cap / 2} cy={bandY - fr * 2.6} r={fr * 0.3} fill={O_LACQUER} />
          </g>
        );
      })}

    </svg>
  );
}

/** Smooth, plain lacquered column with a rosette block at the top and the bottom. */
function OceanPilasterDrawing({ width, height }: { width: number; height: number }) {
  const block = Math.max(14, width + 2);
  return (
    <div
      aria-hidden
      className="absolute"
      style={{
        width,
        height,
        background: `linear-gradient(90deg, ${O_NAVY}, ${O_LACQUER} 30%, ${O_LACQUER_HI} 55%, ${O_LACQUER} 80%, ${O_NAVY})`,
        boxShadow: "inset 0 0 0 1px rgba(0,0,0,.45)",
      }}
    >
      {/* Smooth lacquered shaft with a soft highlight and thin white edges */}
      <div
        className="absolute"
        style={{
          left: 2,
          right: 2,
          top: block,
          bottom: block,
          background: `linear-gradient(90deg, ${O_LACQUER_LO}, ${O_LACQUER} 25%, ${O_LACQUER_HI} 48%, #3f7fbf 55%, ${O_LACQUER} 78%, ${O_LACQUER_LO})`,
          boxShadow: "inset 1px 0 0 rgba(220,235,250,.55), inset -1px 0 0 rgba(220,235,250,.35)",
        }}
      />
      {[0, 1].map((i) => (
        <svg
          key={i}
          width={width}
          height={block}
          viewBox={`0 0 ${width} ${block}`}
          className="absolute left-0"
          style={{ [i ? "bottom" : "top"]: 0, overflow: "visible" }}
        >
          <rect x={-1} y={0} width={width + 2} height={block} rx={2} fill={O_LACQUER} stroke={O_PIPING} strokeWidth="1.4" />
          <Rosette cx={width / 2} cy={block / 2} r={Math.min(width, block) * 0.36} />
        </svg>
      ))}
    </div>
  );
}

// These drawings only change with their size: memo keeps them from being
// redrawn every time the level re-renders (picking up / dropping a book).
export const ShelfCrown = memo(ShelfCrownDrawing);
export const Pilaster = memo(PilasterDrawing);
export const DecorPiece = memo(DecorPieceDrawing);
export const OceanCrown = memo(OceanCrownDrawing);
export const OceanPilaster = memo(OceanPilasterDrawing);
