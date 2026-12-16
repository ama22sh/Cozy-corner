/**
 * Blossom Pink level backdrop (Settings → Colour theme → Blossom Pink).
 *
 *   BlossomWall    – deep rose wallpaper with a sakura print and soft stripes,
 *                    a scalloped fabric valance along the top, a cherry branch
 *                    reaching in under it, and cream wainscoting with arched panels
 *   FallingPetals  – a few cherry petals drifting down (transform-only animation)
 *   BlossomCrown, BlossomPilaster – the cabinet: a scalloped rose canopy with a
 *                    heart medallion, a blossom garland and a bow, on cream
 *                    columns wrapped in a pink ribbon
 *   BlossomBonsai, HeartCandle, PaperLantern, Teacup, RoseVase, HeartMirror
 *                  – the room's own props
 *   MusicBox, BunnyPlush, MacaronTower – desk props unlocked with levels
 *
 * Palette: #A8325F, #C83C7C, #E8559A, #F06FA6, #F78DB7, #FBA8C4, #FBBCCD,
 * with cream and rose gold. Sizes are in `u` like the other props (GameBackground).
 */
import { memo, useId } from "react";
import type { Leather } from "./Book";

type U = { u: number };

const ROSE_DEEP = "#a8325f";
const ROSE = "#c83c7c";
const PINK = "#e8559a";
const PINK_MID = "#f06fa6";
const PINK_SOFT = "#f78db7";
const PINK_PALE = "#fba8c4";
const BLUSH = "#fbd3e0";
const CREAM = "#fff4f0";
const ROSE_GOLD = "#e0a48f";
const ROSE_GOLD_LO = "#a8645a";
const ROSE_GOLD_HI = "#fbd9c9";
const LEAF = "#6f9a63";
const BARK = "#5a2f2c";

/** A five-petal cherry blossom centred on (x, y), radius r, as SVG markup (for tiles and garlands). */
function blossomSvg(x: number, y: number, r: number, petal: string, heart: string, rot = 0) {
  const petals = Array.from({ length: 5 }, (_, i) => {
    const a = rot + i * 72;
    return `<ellipse cx="0" cy="${-r * 0.55}" rx="${r * 0.42}" ry="${r * 0.55}" fill="${petal}" transform="rotate(${a})"/>`;
  }).join("");
  return `<g transform="translate(${x} ${y})">${petals}<circle r="${r * 0.22}" fill="${heart}"/></g>`;
}

/** One blossom as a React element. */
function Blossom({ x, y, r, petal = BLUSH, heart = PINK, rot = 0 }: { x: number; y: number; r: number; petal?: string; heart?: string; rot?: number }) {
  return <g dangerouslySetInnerHTML={{ __html: blossomSvg(x, y, r, petal, heart, rot) }} />;
}

/* ───────────── Wall ───────────── */

const BLOSSOM_TILE = encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="112" viewBox="0 0 96 112">
  <g opacity=".22">
    ${blossomSvg(24, 26, 9, "#fbd3e0", "#f06fa6", 10)}
    ${blossomSvg(72, 82, 7, "#fbd3e0", "#f06fa6", 40)}
    ${blossomSvg(78, 20, 3.5, "#fbd3e0", "#fbd3e0", 0)}
    ${blossomSvg(20, 92, 3, "#fbd3e0", "#fbd3e0", 20)}
  </g>
  <g fill="#fbd3e0" opacity=".16">
    <ellipse cx="50" cy="52" rx="3" ry="1.6" transform="rotate(30 50 52)"/>
    <ellipse cx="8" cy="60" rx="2.6" ry="1.4" transform="rotate(-20 8 60)"/>
  </g>
</svg>`);

/** Wainscot panel: cream frame, an arched pink inset with a small heart under the arch. */
const PANEL_TILE = encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="160" height="220" viewBox="0 0 160 220" preserveAspectRatio="none">
  <rect width="160" height="220" fill="#f3d6dc"/>
  <rect width="160" height="220" fill="url(#g)"/>
  <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff4f0" stop-opacity=".35"/><stop offset="1" stop-color="#a8325f" stop-opacity=".35"/></linearGradient></defs>
  <path d="M20 200 V70 C20 30 140 30 140 70 V200 Z" fill="#e9a3bb" stroke="#fff4f0" stroke-width="5"/>
  <path d="M30 192 V74 C30 44 130 44 130 74 V192 Z" fill="none" stroke="#c83c7c" stroke-opacity=".35" stroke-width="2"/>
  <path d="M80 70 C76 62 64 64 66 74 C68 82 80 88 80 88 C80 88 92 82 94 74 C96 64 84 62 80 70 Z" fill="#fff4f0" opacity=".75"/>
  <rect x="0" y="0" width="160" height="220" fill="none" stroke="#a8325f" stroke-opacity=".3" stroke-width="3"/>
</svg>`);

/** The scalloped fabric valance along the top of the wall (one repeat). */
const VALANCE_TILE = encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="60" height="44" viewBox="0 0 60 44">
  <defs><linearGradient id="v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c83c7c"/><stop offset=".7" stop-color="#e8559a"/><stop offset="1" stop-color="#f78db7"/></linearGradient></defs>
  <path d="M0 0 H60 V26 C60 40 40 44 30 44 C20 44 0 40 0 26 Z" fill="url(#v)"/>
  <path d="M2 27 C4 38 20 41 30 41 C40 41 56 38 58 27" fill="none" stroke="#fff4f0" stroke-width="2.2" stroke-dasharray="3 3"/>
  <path d="M15 0 V30 M45 0 V30" stroke="#a8325f" stroke-opacity=".25" stroke-width="2"/>
  <circle cx="30" cy="40" r="3.2" fill="#fbd9c9"/>
</svg>`);

export function BlossomWall({ u, desk }: U & { desk: number }) {
  const wainscot = 22 * u;
  const rail = 1.8 * u;
  const valance = 5 * u;
  return (
    <div className="absolute inset-0">
      {/* Wallpaper: deep rose, a little lighter towards the lamp, with a sakura print and soft stripes */}
      <div
        className="absolute inset-0"
        style={{
          backgroundColor: "#5e1733",
          backgroundImage: [
            "linear-gradient(180deg, rgba(20,0,8,.35), transparent 30%)",
            `url("data:image/svg+xml,${BLOSSOM_TILE}")`,
            "repeating-linear-gradient(90deg, transparent 0 38px, rgba(251,211,224,.05) 38px 52px)",
            "linear-gradient(90deg, #3e0f24, #6a1a3b 50%, #8a2650)",
          ].join(", "),
          backgroundSize: "auto, 96px 112px, auto, auto",
        }}
      />
      {/* A cherry branch reaching in under the valance */}
      <CherryBranch u={u} top={valance * 0.7} />
      {/* Scalloped valance along the top */}
      <div
        className="absolute left-0 right-0 top-0"
        style={{
          height: valance,
          backgroundImage: `url("data:image/svg+xml,${VALANCE_TILE}")`,
          backgroundSize: `${valance * (60 / 44)}px ${valance}px`,
          backgroundRepeat: "repeat-x",
          filter: `drop-shadow(0 ${0.5 * u}px ${0.8 * u}px rgba(30,0,12,.5))`,
        }}
      />
      {/* Arched wainscot panels below the rail */}
      <div
        className="absolute left-0 right-0"
        style={{
          bottom: desk,
          height: wainscot,
          backgroundImage: `url("data:image/svg+xml,${PANEL_TILE}")`,
          backgroundSize: `${16 * u}px ${wainscot}px`,
          backgroundRepeat: "repeat-x",
          backgroundPosition: "left bottom",
          opacity: 0.5,
        }}
      />
      {/* Rose-gold rail */}
      <div
        className="absolute left-0 right-0"
        style={{
          bottom: desk + wainscot,
          height: rail,
          background: `linear-gradient(180deg, ${ROSE_GOLD_HI}, ${ROSE_GOLD} 35%, ${ROSE_GOLD_LO} 75%, #6e3632)`,
          boxShadow: `0 ${0.6 * u}px ${1.2 * u}px rgba(30,0,12,.5)`,
        }}
      />
    </div>
  );
}

/** A dark cherry branch with clusters of blossoms, across the top of the wall (left of centre). */
function CherryBranch({ u, top }: U & { top: number }) {
  const w = 70 * u;
  const h = 16 * u;
  const flowers: [number, number, number, number][] = [
    [70, 30, 9, 10], [92, 22, 7, 40], [120, 40, 10, 0], [150, 30, 8, 25], [176, 48, 9, 50],
    [210, 34, 10, 15], [236, 54, 7, 35], [262, 40, 9, 5], [300, 52, 8, 45], [330, 44, 6, 20],
    [106, 56, 6, 30], [196, 66, 6, 10], [280, 70, 5, 60], [140, 62, 5, 15], [320, 70, 5, 0],
  ];
  return (
    <svg
      aria-hidden
      className="absolute"
      style={{ left: "14%", top, width: w, height: h, overflow: "visible", opacity: 0.9 }}
      viewBox="0 0 360 82"
      preserveAspectRatio="xMinYMin meet"
    >
      <g fill="none" stroke={BARK} strokeLinecap="round">
        <path d="M-10 8 C40 14 90 24 140 30 S240 40 340 50" strokeWidth="6" />
        <path d="M110 27 C120 40 130 52 140 62" strokeWidth="3" />
        <path d="M190 36 C200 48 196 60 198 68" strokeWidth="3" />
        <path d="M260 44 C270 56 276 64 282 72" strokeWidth="2.5" />
        <path d="M60 18 C70 12 82 10 94 18" strokeWidth="2.5" />
      </g>
      {flowers.map(([x, y, r, rot], i) => (
        <Blossom key={i} x={x} y={y} r={r} rot={rot} petal={i % 3 === 0 ? PINK_PALE : BLUSH} heart={i % 2 ? PINK : ROSE} />
      ))}
    </svg>
  );
}

/* ───────────── Falling petals ───────────── */

const PETALS = [
  { left: 18, delay: 0, dur: 14, dx: 60, s: 1 },
  { left: 32, delay: 5, dur: 17, dx: -40, s: 0.8 },
  { left: 47, delay: 9, dur: 15, dx: 50, s: 1.1 },
  { left: 58, delay: 2, dur: 19, dx: -60, s: 0.7 },
  { left: 70, delay: 11, dur: 16, dx: 40, s: 0.9 },
  { left: 84, delay: 6, dur: 18, dx: -50, s: 1 },
  { left: 26, delay: 13, dur: 20, dx: 30, s: 0.75 },
  { left: 64, delay: 16, dur: 15, dx: -30, s: 0.85 },
];

/** Cherry petals drifting down the wall: a few, slow, transform-only (cheap on phones). */
export function FallingPetals({ u, z, few }: U & { z: number; few?: boolean }) {
  const list = few ? PETALS.slice(0, 5) : PETALS;
  return (
    <div aria-hidden className="absolute inset-0 overflow-hidden pointer-events-none" style={{ zIndex: z }}>
      {list.map((p, i) => (
        <span
          key={i}
          className="blossom-petal"
          style={{
            left: `${p.left}%`,
            width: 1.6 * u * p.s,
            height: 1.1 * u * p.s,
            animationDuration: `${p.dur}s`,
            animationDelay: `${-p.delay}s`,
            ["--petal-dx" as string]: `${p.dx * (u / 8)}px`,
          }}
        />
      ))}
    </div>
  );
}

/* ───────────── Cabinet ───────────── */

/** Point on a cubic bezier. */
function bez(t: number, a: number, b: number, c: number, d: number) {
  const m = 1 - t;
  return m * m * m * a + 3 * m * m * t * b + 3 * m * t * t * c + t * t * t * d;
}

const HEART = (cx: number, cy: number, s: number) =>
  `M${cx} ${cy - 0.3 * s} C${cx - 0.1 * s} ${cy - 0.9 * s} ${cx - s} ${cy - 0.8 * s} ${cx - s} ${cy - 0.1 * s} C${cx - s} ${cy + 0.5 * s} ${cx - 0.4 * s} ${cy + 0.8 * s} ${cx} ${cy + 1.1 * s} C${cx + 0.4 * s} ${cy + 0.8 * s} ${cx + s} ${cy + 0.5 * s} ${cx + s} ${cy - 0.1 * s} C${cx + s} ${cy - 0.8 * s} ${cx + 0.1 * s} ${cy - 0.9 * s} ${cx} ${cy - 0.3 * s} Z`;

function BlossomCrownDrawing({ width, height, capWidth }: { width: number; height: number; capWidth: number }) {
  const uid = useId().replace(/:/g, "");
  const W = width;
  const H = height;
  const cap = capWidth;
  const cx = W / 2;
  // The canopy sits straight on the cabinet top: no flat band under it.
  const bandY = H;
  const rise = Math.max(26, H * 1.05);
  const peakY = bandY - rise;
  // The canopy: a soft bonnet shape, flatter than the Ocean arch, rising in the middle.
  const P = [0, bandY, W * 0.18, bandY - rise * 0.35, W * 0.32, peakY, cx, peakY] as const;
  const Q = [cx, peakY, W * 0.68, peakY, W * 0.82, bandY - rise * 0.35, W, bandY] as const;
  const arch = `M${P[0]} ${P[1]} C${P[2]} ${P[3]} ${P[4]} ${P[5]} ${P[6]} ${P[7]} C${Q[2]} ${Q[3]} ${Q[4]} ${Q[5]} ${Q[6]} ${Q[7]}`;
  const shrink = (sx: number, sy: number) => `translate(${cx} ${bandY}) scale(${sx} ${sy}) translate(${-cx} ${-bandY})`;

  /** Points along the canopy edge, left to right. */
  const sample = (count: number) =>
    Array.from({ length: count + 1 }, (_, i) => {
      const t = i / count;
      const seg = t < 0.5 ? P : Q;
      const tt = t < 0.5 ? t * 2 : (t - 0.5) * 2;
      return { x: bez(tt, seg[0], seg[2], seg[4], seg[6]), y: bez(tt, seg[1], seg[3], seg[5], seg[7]) };
    });
  const fine = sample(80);
  /** Height of the canopy edge above x. */
  const edgeY = (x: number) => {
    for (let i = 1; i < fine.length; i++) {
      const p = fine[i - 1];
      const q = fine[i];
      if (x <= q.x) return p.y + ((q.y - p.y) * (x - p.x)) / Math.max(0.001, q.x - p.x);
    }
    return bandY;
  };

  // Scallops along the canopy edge.
  const n = Math.max(10, Math.round(W / 22));
  const edge = sample(n);
  const sr = Math.max(3, Math.min(8, W / n / 2.1));
  // Pearls along a lace line just inside the edge.
  const pearls = sample(Math.max(16, Math.round(W / 12)))
    .map((p) => ({ x: cx + (p.x - cx) * 0.9, y: bandY + (p.y - bandY) * 0.84 }))
    .filter((p) => bandY - p.y > 6);

  // Heart medallion.
  const mS = Math.max(8, Math.min(rise * 0.3, W * 0.055));
  const mY = bandY - rise * 0.56;
  const fr = Math.max(2.6, Math.min(6.5, rise * 0.1));

  // Garland: two swags on each side, from near the corners in to the medallion.
  const anchorsX = (side: -1 | 1) => [cx + side * W * 0.4, cx + side * W * 0.24, cx + side * mS * 1.45];
  const swags = ([-1, 1] as const).flatMap((side) => {
    const xs = anchorsX(side);
    const pts = xs.map((x, i) => ({ x, y: i === 2 ? mY + mS * 0.6 : edgeY(x) + rise * 0.22 }));
    return pts.slice(1).map((p, i) => {
      const o = pts[i];
      const qx = (o.x + p.x) / 2;
      const qy = Math.max(o.y, p.y) + rise * 0.17;
      const at = (t: number) => {
        const m = 1 - t;
        return { x: m * m * o.x + 2 * m * t * qx + t * t * p.x, y: m * m * o.y + 2 * m * t * qy + t * t * p.y };
      };
      return { side, d: `M${o.x} ${o.y} Q${qx} ${qy} ${p.x} ${p.y}`, anchor: o, small: [at(0.3), at(0.5), at(0.7)] };
    });
  });
  // Clusters of blossoms where the swags are pinned up, and a bouquet on each corner.
  const clusters = ([-1, 1] as const).flatMap((side) => anchorsX(side).slice(0, 2).map((x) => ({ x, y: edgeY(x) + rise * 0.22, side })));
  const corners = [
    { x: W * 0.06, y: edgeY(W * 0.06) - fr * 0.2 },
    { x: W * 0.94, y: edgeY(W * 0.94) - fr * 0.2 },
  ];
  // Little hearts scattered over the quilted canopy (clear of the medallion and the edge).
  const hs = Math.max(2.4, Math.min(5.5, rise * 0.085));
  const sprinkled: { x: number; y: number; s: number; c: string }[] = [];
  for (let row = 0; row < 4; row++) {
    const y = bandY - rise * (0.12 + row * 0.2);
    const step = Math.max(26, W / 16);
    for (let x = step / 2 + (row % 2) * (step / 2); x < W; x += step) {
      const top = edgeY(x);
      if (y < top + hs * 2.2) continue;
      if (Math.abs(x - cx) < mS * 2 && y < mY + mS * 2.4) continue;
      const k = sprinkled.length;
      sprinkled.push({ x, y, s: hs * (k % 3 === 0 ? 1.1 : 0.8), c: k % 3 === 0 ? CREAM : k % 3 === 1 ? PINK_PALE : ROSE_GOLD_HI });
    }
  }
  const leaf = (x: number, y: number, rot: number, k: string | number) => (
    <ellipse key={k} cx={x} cy={y} rx={fr * 0.8} ry={fr * 0.34} fill={LEAF} transform={`rotate(${rot} ${x} ${y})`} />
  );
  const bunch = (x: number, y: number, s: number, k: string | number) => (
    <g key={k}>
      {leaf(x - fr * 1.3 * s, y + fr * 0.5 * s, -25, "a")}
      {leaf(x + fr * 1.3 * s, y + fr * 0.5 * s, 25, "b")}
      <Blossom x={x - fr * 0.9 * s} y={y + fr * 0.2 * s} r={fr * 0.8 * s} rot={12} petal={CREAM} heart={ROSE} />
      <Blossom x={x + fr * 0.9 * s} y={y + fr * 0.25 * s} r={fr * 0.8 * s} rot={40} petal={PINK_PALE} heart={ROSE} />
      <Blossom x={x} y={y - fr * 0.45 * s} r={fr * 1.05 * s} rot={0} petal={BLUSH} heart={ROSE} />
    </g>
  );

  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden style={{ display: "block", overflow: "visible" }}>
      <defs>
        <linearGradient id={`bc-${uid}`} gradientUnits="userSpaceOnUse" x1="0" y1={peakY} x2="0" y2={bandY}>
          <stop offset="0" stopColor={PINK_SOFT} />
          <stop offset="0.5" stopColor={PINK} />
          <stop offset="1" stopColor={ROSE} />
        </linearGradient>
        <radialGradient id={`sheen-${uid}`} gradientUnits="userSpaceOnUse" cx={cx} cy={peakY + rise * 0.25} r={W * 0.45}>
          <stop offset="0" stopColor="#fff" stopOpacity=".28" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`bg-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={ROSE_GOLD_HI} />
          <stop offset="0.5" stopColor={ROSE_GOLD} />
          <stop offset="1" stopColor={ROSE_GOLD_LO} />
        </linearGradient>
        <clipPath id={`clip-${uid}`}>
          <path d={`${arch} Z`} />
        </clipPath>
      </defs>

      {/* Scallop trim just outside the canopy edge */}
      {edge.map((p, i) =>
        i % 4 === 2 ? (
          <path key={i} d={HEART(p.x, p.y - sr * 0.1, sr * 1.15)} fill={PINK_SOFT} stroke={CREAM} strokeWidth="1" />
        ) : (
          <circle key={i} cx={p.x} cy={p.y} r={sr} fill={CREAM} stroke={PINK_SOFT} strokeWidth="1" />
        ),
      )}
      {/* The canopy, sitting right on the cabinet */}
      <path d={`${arch} Z`} fill={`url(#bc-${uid})`} />
      {/* Quilted diamonds with a little stitch where they cross, and a soft satin sheen */}
      <g clipPath={`url(#clip-${uid})`}>
        <g stroke={CREAM} strokeOpacity=".2" strokeWidth="1" strokeDasharray="3 2">
          {Array.from({ length: Math.ceil(W / 16) + 8 }, (_, i) => {
            const x = i * 16 - rise;
            return (
              <g key={i}>
                <path d={`M${x} ${bandY} L${x + rise} ${peakY}`} />
                <path d={`M${x} ${peakY} L${x + rise} ${bandY}`} />
              </g>
            );
          })}
        </g>
        <rect x="0" y={peakY} width={W} height={rise} fill={`url(#sheen-${uid})`} />
      </g>
      <g clipPath={`url(#clip-${uid})`} opacity=".8">
        {sprinkled.map((h, i) => (
          <path key={i} d={HEART(h.x, h.y, h.s)} fill={h.c} />
        ))}
      </g>
      <path d={arch} fill="none" stroke={ROSE_GOLD_HI} strokeWidth="1.6" />
      {/* Lace line and pearls just inside the edge */}
      <path d={arch} fill="none" stroke={CREAM} strokeOpacity=".55" strokeWidth="1.2" strokeDasharray="1 3" strokeLinecap="round" transform={shrink(0.9, 0.84)} vectorEffect="non-scaling-stroke" />
      {pearls.map((p, i) =>
        Math.abs(p.x - cx) < mS * 1.6 ? null : <circle key={i} cx={p.x} cy={p.y} r={Math.max(1.1, fr * 0.22)} fill={CREAM} opacity=".85" />,
      )}

      {/* Blossom garland: swags pinned up with little bunches */}
      {swags.map((g, i) => (
        <g key={i}>
          <path d={g.d} fill="none" stroke={LEAF} strokeWidth={Math.max(1.4, fr * 0.32)} strokeLinecap="round" />
          {g.small.map((p, j) => (
            <g key={j}>
              {leaf(p.x + fr * 0.6, p.y + fr * 0.4, g.side * 35, "l")}
              <Blossom x={p.x} y={p.y} r={fr * (j === 1 ? 0.75 : 0.6)} rot={j * 30 + i * 11} petal={j === 1 ? CREAM : PINK_PALE} heart={ROSE} />
            </g>
          ))}
        </g>
      ))}
      {clusters.map((c, i) => bunch(c.x, c.y, 0.9, `c${i}`))}
      {corners.map((c, i) => bunch(c.x, c.y, 1, `k${i}`))}

      {/* Heart medallion in rose gold, ringed with pearls */}
      {Array.from({ length: 14 }, (_, i) => {
        const a = (i / 14) * Math.PI * 2;
        return <circle key={i} cx={cx + Math.cos(a) * mS * 1.55} cy={mY + mS * 0.1 + Math.sin(a) * mS * 1.45} r={Math.max(1, mS * 0.09)} fill={CREAM} opacity=".9" />;
      })}
      <path d={HEART(cx, mY, mS * 1.18)} fill={`url(#bg-${uid})`} stroke={ROSE_GOLD_LO} strokeWidth="1" />
      <path d={HEART(cx, mY, mS)} fill={CREAM} />
      <path d={HEART(cx, mY, mS * 0.72)} fill={PINK_MID} />
      <Blossom x={cx} y={mY + mS * 0.05} r={mS * 0.32} petal={CREAM} heart={ROSE_GOLD} />
      <ellipse cx={cx - mS * 0.42} cy={mY - mS * 0.25} rx={mS * 0.2} ry={mS * 0.1} fill="#fff" opacity=".7" transform={`rotate(-35 ${cx - mS * 0.42} ${mY - mS * 0.25})`} />

      {/* A satin bow under the medallion, its ribbon tails hanging down */}
      <g transform={`translate(${cx} ${mY + mS * 1.3})`}>
        <path d={`M-1 0 C${-mS * 0.3} ${mS * 0.5} ${-mS * 0.2} ${mS * 0.8} ${-mS * 0.5} ${mS * 1.05} L${-mS * 0.25} ${mS * 0.95} L${-mS * 0.2} ${mS * 1.15} C${0} ${mS * 0.7} ${-mS * 0.05} ${mS * 0.4} 1 0 Z`} fill={PINK_SOFT} stroke={ROSE} strokeWidth="0.7" />
        <path d={`M1 0 C${mS * 0.3} ${mS * 0.5} ${mS * 0.2} ${mS * 0.8} ${mS * 0.5} ${mS * 1.05} L${mS * 0.25} ${mS * 0.95} L${mS * 0.2} ${mS * 1.15} C${0} ${mS * 0.7} ${mS * 0.05} ${mS * 0.4} -1 0 Z`} fill={PINK_SOFT} stroke={ROSE} strokeWidth="0.7" />
        <path d={`M0 0 C${-mS * 0.9} ${-mS * 0.6} ${-mS * 1.3} ${mS * 0.3} ${-mS * 0.2} ${mS * 0.15} Z`} fill={PINK_PALE} stroke={ROSE} strokeWidth="0.8" />
        <path d={`M0 0 C${mS * 0.9} ${-mS * 0.6} ${mS * 1.3} ${mS * 0.3} ${mS * 0.2} ${mS * 0.15} Z`} fill={PINK_PALE} stroke={ROSE} strokeWidth="0.8" />
        <circle r={mS * 0.18} fill={ROSE} />
      </g>

      {/* Rose-gold heart finials on the corners */}
      {[0, W - cap].map((x) => {
        const fs = Math.max(3, cap * 0.24);
        const fx = x + cap / 2;
        return (
          <g key={x}>
            <rect x={fx - fs * 0.35} y={bandY - fs * 1.1} width={fs * 0.7} height={fs * 1.1} fill={ROSE_GOLD_LO} />
            <path d={HEART(fx, bandY - fs * 1.9, fs)} fill={`url(#bg-${uid})`} stroke={ROSE_GOLD_LO} strokeWidth="0.8" />
          </g>
        );
      })}
    </svg>
  );
}

/** Cream column with a pink satin ribbon spiralling round it, heart caps top and bottom. */
function BlossomPilasterDrawing({ width, height }: { width: number; height: number }) {
  const block = Math.max(14, width + 2);
  const stripe = Math.max(10, width * 0.9);
  return (
    <div aria-hidden className="absolute" style={{ width, height }}>
      <div
        className="absolute"
        style={{
          left: 1,
          right: 1,
          top: block,
          bottom: block,
          backgroundImage: [
            "linear-gradient(90deg, rgba(120,20,60,.35), transparent 30%, rgba(255,255,255,.35) 50%, transparent 70%, rgba(120,20,60,.35))",
            `repeating-linear-gradient(-35deg, transparent 0 ${stripe}px, ${PINK_SOFT} ${stripe}px ${stripe * 1.55}px, ${ROSE} ${stripe * 1.55}px ${stripe * 1.7}px)`,
            `linear-gradient(90deg, #f1d4d6, ${CREAM} 50%, #f1d4d6)`,
          ].join(", "),
          boxShadow: "inset 0 0 0 1px rgba(120,20,60,.35)",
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
          <rect x={-1} y={0} width={width + 2} height={block} rx={3} fill={ROSE} stroke={ROSE_GOLD_HI} strokeWidth="1.2" />
          <path d={HEART(width / 2, block / 2 - 1, Math.min(width, block) * 0.28)} fill={CREAM} />
        </svg>
      ))}
    </div>
  );
}

export const BlossomCrown = memo(BlossomCrownDrawing);
export const BlossomPilaster = memo(BlossomPilasterDrawing);

/* ───────────── Book covers ───────────── */

const rose = (h: number, s: number, l: number, cream = false): Leather => ({
  main: `hsl(${h} ${s}% ${l}%)`,
  dark: `hsl(${h} ${s}% ${Math.max(6, l - 12)}%)`,
  light: `hsl(${h} ${s}% ${l + 10}%)`,
  ...(cream ? { cream } : {}),
});
export const PINK_LEATHER = {
  wine: rose(338, 55, 24),
  rose: rose(334, 55, 41),
  pink: rose(332, 76, 62),
  blush: rose(340, 80, 80, true),
  mauve: rose(320, 25, 45),
  plum: rose(318, 40, 30),
};

/* ───────────── Room props (same sizes as CozyProps) ───────────── */

/** Cherry blossom bonsai in a glazed pink pot (13 × 18 u, like PottedPlant). */
export function BlossomBonsai({ u }: U) {
  const id = useId().replace(/:/g, "");
  const flowers: [number, number, number][] = [
    [24, 34, 8], [36, 24, 9], [50, 18, 10], [64, 24, 9], [76, 34, 8], [30, 46, 7], [70, 46, 7],
    [44, 32, 8], [58, 34, 8], [18, 48, 6], [84, 46, 6], [52, 44, 7], [40, 14, 6], [62, 12, 6],
  ];
  return (
    <svg width={13 * u} height={18 * u} viewBox="0 0 100 140" style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id={`pot-${id}`} x1="0" x2="1">
          <stop offset="0" stopColor={ROSE_DEEP} />
          <stop offset=".4" stopColor={PINK} />
          <stop offset=".7" stopColor={PINK_SOFT} />
          <stop offset="1" stopColor={ROSE} />
        </linearGradient>
      </defs>
      {/* trunk and branches */}
      <g fill="none" stroke={BARK} strokeLinecap="round">
        <path d="M50 92 C46 78 56 70 50 58 C46 50 48 42 50 34" strokeWidth="7" />
        <path d="M50 64 C40 58 30 52 24 40" strokeWidth="4" />
        <path d="M51 58 C62 54 72 46 78 36" strokeWidth="4" />
        <path d="M50 44 C44 36 38 28 36 22" strokeWidth="3" />
        <path d="M50 42 C56 34 62 26 64 20" strokeWidth="3" />
      </g>
      {flowers.map(([x, y, r], i) => (
        <Blossom key={i} x={x} y={y} r={r} rot={i * 23} petal={i % 3 ? BLUSH : PINK_PALE} heart={ROSE} />
      ))}
      <ellipse cx="50" cy="139" rx="34" ry="3.5" fill="rgba(0,0,0,.45)" />
      <path d="M18 98 H82 L76 132 Q50 140 24 132 Z" fill={`url(#pot-${id})`} />
      <rect x="14" y="90" width="72" height="11" rx="4" fill={`url(#pot-${id})`} />
      <rect x="14" y="90" width="72" height="3" rx="1.5" fill={CREAM} opacity=".55" />
      <path d={HEART(50, 114, 6)} fill={CREAM} opacity=".85" />
      <path d="M26 104 V126" stroke={CREAM} strokeWidth="4" opacity=".16" strokeLinecap="round" />
      {/* moss */}
      <ellipse cx="50" cy="91" rx="32" ry="3" fill="#5d8a55" />
    </svg>
  );
}

/** Pink pillar candle with a heart and a lit flame (5 × 9 u, like Candle; flame at 2.5, 7.1 u). */
export function HeartCandle({ u }: U) {
  const id = useId().replace(/:/g, "");
  return (
    <svg width={5 * u} height={9 * u} viewBox="0 0 50 90" style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id={`wax-${id}`} x1="0" x2="1">
          <stop offset="0" stopColor={PINK} />
          <stop offset=".45" stopColor={PINK_PALE} />
          <stop offset="1" stopColor={ROSE} />
        </linearGradient>
        <radialGradient id={`fl-${id}`} cx=".5" cy=".7" r=".6">
          <stop offset="0" stopColor="#fff8e6" />
          <stop offset=".5" stopColor="#ffd08a" />
          <stop offset="1" stopColor="#ff8a6a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="25" cy="88" rx="22" ry="3" fill="rgba(0,0,0,.5)" />
      <rect x="8" y="40" width="34" height="48" rx="3" fill={`url(#wax-${id})`} />
      <ellipse cx="25" cy="40" rx="17" ry="4.5" fill={BLUSH} />
      <path d="M12 42 C12 50 15 52 15 58" stroke={CREAM} strokeWidth="3" fill="none" strokeLinecap="round" opacity=".7" />
      <path d={HEART(25, 64, 7)} fill={CREAM} opacity=".9" />
      <path d="M25 40 V33" stroke="#3a1a12" strokeWidth="1.6" />
      <path className="cozy-flame" d="M25 12 C31 20 31 28 25 33 C19 28 19 20 25 12 Z" fill={`url(#fl-${id})`} />
      <path d="M25 22 C27 26 27 29 25 31 C23 29 23 26 25 22 Z" fill="#fffdf2" />
    </svg>
  );
}

/** Round paper lantern in pink with rose-gold ends, glowing (7 × 13 u; glow centre at 3.5, 6.5 u). */
export function PaperLantern({ u }: U) {
  const id = useId().replace(/:/g, "");
  return (
    <svg width={7 * u} height={13 * u} viewBox="0 0 70 130" style={{ overflow: "visible" }}>
      <defs>
        <radialGradient id={`pl-${id}`} cx=".5" cy=".5" r=".55">
          <stop offset="0" stopColor="#fff2f6" />
          <stop offset=".55" stopColor={PINK_PALE} />
          <stop offset="1" stopColor={PINK} />
        </radialGradient>
      </defs>
      <path d="M35 0 V22" stroke={ROSE_GOLD_LO} strokeWidth="2" />
      <ellipse cx="35" cy="128" rx="24" ry="2.5" fill="rgba(0,0,0,.4)" />
      {/* stand */}
      <path d="M35 102 V122 M20 124 H50" stroke={ROSE_GOLD_LO} strokeWidth="4" strokeLinecap="round" />
      <rect x="22" y="22" width="26" height="8" rx="3" fill={ROSE_GOLD} />
      <ellipse cx="35" cy="65" rx="30" ry="38" fill={`url(#pl-${id})`} />
      {/* paper ribs */}
      <g fill="none" stroke={ROSE} strokeOpacity=".35" strokeWidth="1.2">
        {[38, 48, 58, 68, 78, 88].map((y) => (
          <path key={y} d={`M${35 - 30 * Math.sqrt(Math.max(0, 1 - ((y - 65) / 38) ** 2))} ${y} H${35 + 30 * Math.sqrt(Math.max(0, 1 - ((y - 65) / 38) ** 2))}`} />
        ))}
      </g>
      <Blossom x={35} y={64} r={8} petal={CREAM} heart={ROSE} />
      <rect x="22" y="99" width="26" height="7" rx="3" fill={ROSE_GOLD} />
      <path d="M35 106 V116" stroke={PINK} strokeWidth="2" />
      <circle cx="35" cy="118" r="2.5" fill={PINK} />
    </svg>
  );
}

/** Pink porcelain teacup on a saucer, with steam (10 × 15 u, like SteamingMug). */
export function Teacup({ u }: U) {
  const id = useId().replace(/:/g, "");
  return (
    <svg width={10 * u} height={15 * u} viewBox="0 0 100 150" style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id={`cup-${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#f3c6d4" />
          <stop offset=".4" stopColor={CREAM} />
          <stop offset="1" stopColor="#e9a3bb" />
        </linearGradient>
      </defs>
      <g fill="none" stroke="rgba(255,235,242,.55)" strokeWidth="3" strokeLinecap="round">
        <path className="cozy-steam" style={{ animationDelay: "0s" }} d="M40 78 C32 66 48 58 40 44 C34 34 44 26 42 18" />
        <path className="cozy-steam" style={{ animationDelay: "1.4s" }} d="M56 78 C50 64 64 56 56 42 C51 32 60 24 58 16" />
      </g>
      <ellipse cx="50" cy="147" rx="44" ry="3" fill="rgba(0,0,0,.5)" />
      {/* saucer */}
      <ellipse cx="50" cy="138" rx="44" ry="8" fill={PINK_SOFT} />
      <ellipse cx="50" cy="136" rx="40" ry="6" fill={CREAM} />
      {/* handle */}
      <path d="M80 96 C98 96 98 122 78 124" stroke={ROSE_GOLD} strokeWidth="6" fill="none" />
      {/* cup */}
      <path d="M14 84 H86 C86 112 74 134 50 134 C26 134 14 112 14 84 Z" fill={`url(#cup-${id})`} />
      <ellipse cx="50" cy="84" rx="36" ry="6.5" fill={ROSE_GOLD_HI} />
      <ellipse cx="50" cy="85" rx="32" ry="4.5" fill="#b0566a" />
      <path d="M16 96 H84" stroke={ROSE_GOLD} strokeWidth="2" />
      <Blossom x={36} y={112} r={6} petal={PINK_SOFT} heart={ROSE} />
      <Blossom x={52} y={118} r={4.5} petal={PINK_PALE} heart={ROSE} rot={30} />
    </svg>
  );
}

/** Rose-gold bud vase with a few pink roses (about the Ocean leaf vase's size). */
export function RoseVase({ u }: U) {
  const id = useId().replace(/:/g, "");
  const rosebud = (x: number, y: number, r: number, c: string) => (
    <g key={`${x}-${y}`}>
      <circle cx={x} cy={y} r={r} fill={c} />
      <path d={`M${x - r * 0.6} ${y} C${x - r * 0.4} ${y - r * 0.7} ${x + r * 0.5} ${y - r * 0.6} ${x + r * 0.5} ${y}`} stroke={ROSE_DEEP} strokeWidth="1.4" fill="none" opacity=".6" />
      <path d={`M${x - r * 0.3} ${y + r * 0.2} C${x} ${y - r * 0.2} ${x + r * 0.2} ${y + r * 0.1} ${x} ${y + r * 0.4}`} stroke={ROSE_DEEP} strokeWidth="1.2" fill="none" opacity=".5" />
    </g>
  );
  return (
    <svg width={10 * u} height={18 * u} viewBox="0 0 100 180" style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id={`rv-${id}`} x1="0" x2="1">
          <stop offset="0" stopColor={ROSE_GOLD_LO} />
          <stop offset=".45" stopColor={ROSE_GOLD_HI} />
          <stop offset="1" stopColor={ROSE_GOLD_LO} />
        </linearGradient>
      </defs>
      <g fill="none" stroke={LEAF} strokeWidth="2.5" strokeLinecap="round">
        <path d="M50 110 C46 80 30 60 28 40" />
        <path d="M50 110 C52 76 56 50 52 26" />
        <path d="M50 110 C56 82 70 64 74 46" />
      </g>
      <ellipse cx="38" cy="78" rx="8" ry="3.5" fill={LEAF} transform="rotate(-30 38 78)" />
      <ellipse cx="62" cy="70" rx="8" ry="3.5" fill={LEAF} transform="rotate(30 62 70)" />
      {rosebud(28, 38, 11, PINK)}
      {rosebud(52, 24, 13, PINK_MID)}
      {rosebud(74, 44, 10, PINK_SOFT)}
      <ellipse cx="50" cy="177" rx="26" ry="3" fill="rgba(0,0,0,.45)" />
      <path d="M38 108 H62 C62 122 76 132 76 152 C76 170 64 176 50 176 C36 176 24 170 24 152 C24 132 38 122 38 108 Z" fill={`url(#rv-${id})`} />
      <rect x="35" y="104" width="30" height="6" rx="3" fill={ROSE_GOLD_HI} />
      <path d={HEART(50, 150, 7)} fill={PINK_MID} opacity=".85" />
    </svg>
  );
}

/** Heart-shaped mirror in a rose-gold frame, hung on a ribbon (wall decoration). */
export function HeartMirror({ u }: U) {
  const id = useId().replace(/:/g, "");
  return (
    <svg width={11 * u} height={12 * u} viewBox="0 0 110 120" style={{ overflow: "visible", display: "block" }}>
      <defs>
        <linearGradient id={`hm-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={ROSE_GOLD_HI} />
          <stop offset=".5" stopColor={ROSE_GOLD} />
          <stop offset="1" stopColor={ROSE_GOLD_LO} />
        </linearGradient>
        <linearGradient id={`gl-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fde6ee" />
          <stop offset=".55" stopColor="#e9b9c9" />
          <stop offset="1" stopColor="#b97a92" />
        </linearGradient>
      </defs>
      <path d="M55 6 L34 34 M55 6 L76 34" stroke={PINK_SOFT} strokeWidth="3" fill="none" />
      <path d="M48 2 C52 8 58 8 62 2 C60 12 50 12 48 2 Z" fill={PINK} />
      <path d={HEART(55, 70, 46)} fill={`url(#hm-${id})`} />
      <path d={HEART(55, 70, 38)} fill={`url(#gl-${id})`} />
      <path d="M30 58 C34 44 46 38 54 42" stroke="#fff" strokeOpacity=".6" strokeWidth="4" fill="none" strokeLinecap="round" />
      <Blossom x={22} y={56} r={7} petal={BLUSH} heart={ROSE} />
      <Blossom x={30} y={46} r={4.5} petal={CREAM} heart={ROSE} rot={20} />
    </svg>
  );
}

/** Cherry leaves and petals dropped on the table, flattened because the table is seen at an angle. */
export function BlossomFallen({ u, desk }: U & { desk: number }) {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const leafColors = ["#e8559a", "#f78db7", "#c83c7c", "#fbbccd"];
  const petalColors = [PINK_PALE, BLUSH, CREAM, PINK_SOFT];
  const bits = Array.from({ length: 55 }, (_, i) => {
    const leaf = i % 3 === 0;
    return {
      leaf,
      left: rnd() * 98,
      top: 10 + rnd() * 80,
      size: (leaf ? 2.6 + rnd() * 1.8 : 1.4 + rnd() * 1.2) * u,
      rot: rnd() * 360,
      c: leaf ? leafColors[Math.floor(rnd() * 4)] : petalColors[Math.floor(rnd() * 4)],
    };
  });
  return (
    <div className="absolute left-0 right-0 bottom-0 pointer-events-none overflow-hidden" style={{ height: desk }}>
      {bits.map((b, i) => (
        <svg
          key={i}
          width={b.size}
          height={b.size}
          viewBox="-12 -24 24 26"
          className="absolute"
          style={{ left: `${b.left}%`, top: `${b.top}%`, transform: `scaleY(.55) rotate(${b.rot}deg)`, overflow: "visible" }}
        >
          {b.leaf ? (
            <>
              <path d="M0 2 C-9 -4 -9 -16 0 -23 C9 -16 9 -4 0 2 Z" fill={b.c} stroke="rgba(150,30,80,.4)" strokeWidth=".7" />
              <path d="M0 1 V-20" stroke="rgba(255,240,246,.55)" strokeWidth=".8" />
            </>
          ) : (
            <path d="M0 2 C-10 -6 -8 -20 -2 -22 L0 -18 L2 -22 C8 -20 10 -6 0 2 Z" fill={b.c} stroke="rgba(150,30,80,.35)" strokeWidth=".7" />
          )}
        </svg>
      ))}
    </div>
  );
}

/** A big, soft teddy bear sitting against the wall, hugging a heart, with a satin bow (20 × 24 u). */
export function TeddyBear({ u }: U) {
  const id = useId().replace(/:/g, "");
  const fur = `url(#fur-${id})`;
  return (
    <svg width={20 * u} height={24 * u} viewBox="0 0 200 240" style={{ overflow: "visible", display: "block" }}>
      <defs>
        <radialGradient id={`fur-${id}`} cx=".4" cy=".35" r=".75">
          <stop offset="0" stopColor="#ffe1ea" />
          <stop offset=".55" stopColor="#f4adc4" />
          <stop offset="1" stopColor="#c9708f" />
        </radialGradient>
        <radialGradient id={`muz-${id}`} cx=".5" cy=".4" r=".6">
          <stop offset="0" stopColor="#fff6f8" />
          <stop offset="1" stopColor="#f6d3de" />
        </radialGradient>
      </defs>
      <ellipse cx="100" cy="236" rx="78" ry="6" fill="rgba(30,0,12,.45)" />
      {/* legs, with pink paw pads */}
      <ellipse cx="52" cy="206" rx="30" ry="26" fill={fur} />
      <ellipse cx="148" cy="206" rx="30" ry="26" fill={fur} />
      <ellipse cx="46" cy="212" rx="16" ry="14" fill={PINK_PALE} />
      <ellipse cx="154" cy="212" rx="16" ry="14" fill={PINK_PALE} />
      {[40, 47, 54].map((x) => <circle key={x} cx={x} cy={199} r="3.4" fill={PINK_SOFT} />)}
      {[146, 153, 160].map((x) => <circle key={x} cx={x} cy={199} r="3.4" fill={PINK_SOFT} />)}
      {/* body */}
      <ellipse cx="100" cy="166" rx="56" ry="58" fill={fur} />
      <ellipse cx="100" cy="176" rx="34" ry="36" fill={`url(#muz-${id})`} opacity=".8" />
      {/* ears */}
      <circle cx="52" cy="40" r="22" fill={fur} />
      <circle cx="148" cy="40" r="22" fill={fur} />
      <circle cx="53" cy="42" r="12" fill={PINK_PALE} />
      <circle cx="147" cy="42" r="12" fill={PINK_PALE} />
      {/* head */}
      <ellipse cx="100" cy="78" rx="56" ry="50" fill={fur} />
      <ellipse cx="100" cy="96" rx="24" ry="18" fill={`url(#muz-${id})`} />
      <ellipse cx="100" cy="88" rx="8" ry="5.5" fill="#4a2a24" />
      <ellipse cx="97" cy="86.5" rx="2.5" ry="1.4" fill="#fff" opacity=".7" />
      <path d="M100 93 V100 M100 100 C95 106 89 105 87 101 M100 100 C105 106 111 105 113 101" stroke="#4a2a24" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      {/* eyes, shining */}
      <circle cx="78" cy="72" r="6.5" fill="#2e1a16" />
      <circle cx="122" cy="72" r="6.5" fill="#2e1a16" />
      <circle cx="80" cy="69.5" r="2.2" fill="#fff" />
      <circle cx="124" cy="69.5" r="2.2" fill="#fff" />
      {/* blush */}
      <ellipse cx="66" cy="90" rx="10" ry="6" fill={PINK_SOFT} opacity=".55" />
      <ellipse cx="134" cy="90" rx="10" ry="6" fill={PINK_SOFT} opacity=".55" />
      {/* bow at the neck */}
      <g transform="translate(100 128)">
        <path d="M0 0 C-22 -18 -36 6 -6 6 Z" fill={PINK} stroke={ROSE_DEEP} strokeWidth="1.5" />
        <path d="M0 0 C22 -18 36 6 6 6 Z" fill={PINK} stroke={ROSE_DEEP} strokeWidth="1.5" />
        <path d="M-4 4 L-14 24 L-6 20 L-2 26 Z M4 4 L14 24 L6 20 L2 26 Z" fill={PINK_MID} />
        <circle r="6" fill={ROSE} />
      </g>
      {/* arms hugging a big heart */}
      <path d={HEART(100, 164, 26)} fill={ROSE} stroke={ROSE_DEEP} strokeWidth="2" />
      <path d={HEART(100, 164, 20)} fill={PINK_MID} />
      <path d="M86 152 C90 146 98 146 100 150" stroke="#fff" strokeOpacity=".6" strokeWidth="3" fill="none" strokeLinecap="round" />
      <ellipse cx="68" cy="168" rx="16" ry="22" fill={fur} transform="rotate(-28 68 168)" />
      <ellipse cx="132" cy="168" rx="16" ry="22" fill={fur} transform="rotate(28 132 168)" />
      {/* stitched seam on the tummy */}
      <path d="M100 196 V214" stroke="#c9708f" strokeWidth="1.6" strokeDasharray="3 3" />
    </svg>
  );
}

/* ───────────── Desk props (Decorations) ───────────── */

/** Pink music box with its lid open and a little dancer on top (13 × 12 u). */
export function MusicBox({ u }: U) {
  const id = useId().replace(/:/g, "");
  return (
    <svg width={13 * u} height={12 * u} viewBox="0 0 130 120" style={{ overflow: "visible", display: "block" }}>
      <defs>
        <linearGradient id={`mb-${id}`} x1="0" x2="1">
          <stop offset="0" stopColor={ROSE} />
          <stop offset=".45" stopColor={PINK_SOFT} />
          <stop offset="1" stopColor={ROSE_DEEP} />
        </linearGradient>
      </defs>
      <ellipse cx="65" cy="117" rx="54" ry="4" fill="rgba(0,0,0,.45)" />
      {/* open lid with a mirror inside */}
      <path d="M18 66 L28 18 H102 L112 66 Z" fill={`url(#mb-${id})`} />
      <path d="M26 62 L34 24 H96 L104 62 Z" fill="#f3d1dc" />
      <path d="M40 56 L46 30" stroke="#fff" strokeOpacity=".7" strokeWidth="3" strokeLinecap="round" />
      {/* box */}
      <rect x="14" y="66" width="102" height="48" rx="5" fill={`url(#mb-${id})`} />
      <rect x="14" y="66" width="102" height="6" rx="3" fill={ROSE_GOLD_HI} />
      <path d="M14 104 H116" stroke={ROSE_GOLD} strokeWidth="2.5" />
      <path d={HEART(65, 88, 8)} fill={CREAM} />
      <circle cx="118" cy="88" r="4" fill={ROSE_GOLD} />
      <path d="M118 88 H126 M126 82 V94" stroke={ROSE_GOLD_LO} strokeWidth="2.5" strokeLinecap="round" />
      {/* dancer */}
      <g className="musicbox-spin" style={{ transformOrigin: "65px 66px" }}>
        <ellipse cx="65" cy="66" rx="12" ry="3" fill={ROSE_GOLD_LO} />
        <path d="M65 64 V54" stroke="#f6d3c2" strokeWidth="2.2" />
        <path d="M52 52 C58 44 72 44 78 52 C72 50 58 50 52 52 Z" fill={PINK_PALE} stroke={ROSE} strokeWidth="0.8" />
        <path d="M61 52 L65 38 L69 52 Z" fill={PINK} />
        <path d="M61 40 C56 34 54 30 56 26 M69 40 C74 34 76 30 74 26" stroke="#f6d3c2" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        <circle cx="65" cy="33" r="4.2" fill="#f6d3c2" />
        <circle cx="65" cy="29.5" r="3" fill="#6a3a2a" />
      </g>
      {/* music notes */}
      <g fill={PINK_PALE} opacity=".9">
        <circle cx="104" cy="12" r="3" />
        <path d="M107 12 V0 L113 2" stroke={PINK_PALE} strokeWidth="1.6" fill="none" />
        <circle cx="22" cy="8" r="2.5" />
        <path d="M24.5 8 V-2" stroke={PINK_PALE} strokeWidth="1.4" />
      </g>
    </svg>
  );
}

/** A soft pink bunny plush sitting up, with a bow (12 × 12 u). */
export function BunnyPlush({ u }: U) {
  const id = useId().replace(/:/g, "");
  return (
    <svg width={12 * u} height={12 * u} viewBox="0 0 120 120" style={{ overflow: "visible", display: "block" }}>
      <defs>
        <radialGradient id={`bp-${id}`} cx=".4" cy=".35" r=".7">
          <stop offset="0" stopColor="#fff2f5" />
          <stop offset=".6" stopColor="#f6c3d3" />
          <stop offset="1" stopColor="#d98aa6" />
        </radialGradient>
      </defs>
      <ellipse cx="60" cy="117" rx="40" ry="4" fill="rgba(0,0,0,.45)" />
      {/* ears */}
      <path d="M44 44 C30 20 34 0 44 2 C54 4 54 26 52 42 Z" fill={`url(#bp-${id})`} />
      <path d="M45 40 C38 24 40 10 45 10 C50 10 50 26 49 38 Z" fill={PINK_SOFT} opacity=".75" />
      <path d="M76 44 C90 18 84 -2 74 2 C64 6 66 28 68 42 Z" fill={`url(#bp-${id})`} />
      <path d="M75 40 C82 24 80 10 75 10 C70 10 70 26 71 38 Z" fill={PINK_SOFT} opacity=".75" />
      {/* body and feet */}
      <ellipse cx="60" cy="92" rx="32" ry="24" fill={`url(#bp-${id})`} />
      <ellipse cx="40" cy="112" rx="12" ry="6" fill="#f3bccd" />
      <ellipse cx="80" cy="112" rx="12" ry="6" fill="#f3bccd" />
      {/* head */}
      <circle cx="60" cy="56" r="24" fill={`url(#bp-${id})`} />
      <circle cx="51" cy="54" r="2.6" fill="#3a1a24" />
      <circle cx="69" cy="54" r="2.6" fill="#3a1a24" />
      <circle cx="51.8" cy="53" r=".8" fill="#fff" />
      <circle cx="69.8" cy="53" r=".8" fill="#fff" />
      <ellipse cx="45" cy="62" rx="4.5" ry="2.5" fill={PINK_SOFT} opacity=".6" />
      <ellipse cx="75" cy="62" rx="4.5" ry="2.5" fill={PINK_SOFT} opacity=".6" />
      <path d="M57 60 L63 60 L60 63 Z" fill={ROSE} />
      <path d="M60 63 C58 67 55 67 54 65 M60 63 C62 67 65 67 66 65" stroke="#8a4a5a" strokeWidth="1.2" fill="none" strokeLinecap="round" />
      {/* bow */}
      <g transform="translate(76 36) rotate(20)">
        <path d="M0 0 C-10 -8 -14 4 -2 2 Z M0 0 C10 -8 14 4 2 2 Z" fill={PINK} stroke={ROSE_DEEP} strokeWidth=".8" />
        <circle r="2.6" fill={ROSE} />
      </g>
      {/* heart patch */}
      <path d={HEART(60, 94, 7)} fill={PINK_MID} opacity=".8" />
    </svg>
  );
}

/** A three-tier stand of pastel macarons (12 × 14 u). */
export function MacaronTower({ u }: U) {
  const colours = [PINK_SOFT, "#f6e1b8", "#c9e6cf", PINK_PALE, "#e3cdf2", "#fbd3e0"];
  const macaron = (x: number, y: number, c: string, k: number) => (
    <g key={k}>
      <ellipse cx={x} cy={y + 3} rx="9" ry="3.6" fill={c} />
      <rect x={x - 8} y={y - 1} width="16" height="3.4" rx="1.5" fill={CREAM} />
      <ellipse cx={x} cy={y - 2.4} rx="9" ry="4" fill={c} />
      <ellipse cx={x - 3} cy={y - 3.6} rx="3" ry="1.2" fill="#fff" opacity=".45" />
    </g>
  );
  const tiers = [
    { y: 112, w: 50, cups: [-30, -10, 10, 30] },
    { y: 78, w: 36, cups: [-18, 0, 18] },
    { y: 46, w: 24, cups: [-9, 9] },
  ];
  let k = 0;
  return (
    <svg width={12 * u} height={14 * u} viewBox="0 0 120 140" style={{ overflow: "visible", display: "block" }}>
      <ellipse cx="60" cy="137" rx="44" ry="3.5" fill="rgba(0,0,0,.45)" />
      <path d="M60 18 V132" stroke={ROSE_GOLD_LO} strokeWidth="3" />
      <circle cx="60" cy="16" r="4" fill={ROSE_GOLD} />
      {tiers.map((t) => (
        <g key={t.y}>
          <ellipse cx="60" cy={t.y + 6} rx={t.w} ry="5" fill={ROSE_GOLD_LO} />
          <ellipse cx="60" cy={t.y + 4} rx={t.w} ry="5" fill={CREAM} stroke={ROSE_GOLD} strokeWidth="1.5" />
          {t.cups.map((dx) => macaron(60 + dx, t.y - 3, colours[k % colours.length], k++))}
        </g>
      ))}
      <ellipse cx="60" cy="134" rx="16" ry="3" fill={ROSE_GOLD} />
    </svg>
  );
}
