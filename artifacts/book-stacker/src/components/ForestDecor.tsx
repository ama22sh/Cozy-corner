/**
 * Forest Green level backdrop (Settings → Colour theme → Forest Green).
 *
 *   ForestWall     – misty pine forest at dusk: three layers of pines with fog
 *                    between them and an undergrowth of ferns
 *   Fireflies      – soft glowing dots drifting over the forest (they keep
 *                    glowing when the lamp is off)
 *   Terrarium      – glass cloche over moss, ferns and a toadstool
 *   FernPlant, Toadstools, FireflyJar, WoodenMug – the desk props
 *   ForestCrown, ForestPilaster – the cabinet: a green arch framing a moonlit
 *                    forest scene, on two dark green columns
 *   ForestVines    – pothos vines trailing down over the cabinet
 *   LightCone, FallenLeaves – lamp light from above; leaves strewn on the desk
 *
 * Palette: #1D2E28, #14452F, #0F5132, #0A5C36, jade #4E9777, warm woods.
 * Sizes are in `u` like the other props (see GameBackground).
 */
import { useId, memo } from "react";
import type { Leather } from "./Book";

/**
 * Glowing firefly dots drawn as HTML over an SVG, not inside it: phones fade
 * HTML on the graphics chip, while a fading SVG part repaints the whole drawing
 * every frame (that cost the Forest theme smoothness on slow phones).
 * x, y, glow and core are in the SVG's viewBox units (vw × vh).
 */
type Glow = { x: number; y: number; glow: number; core: number; delay: number };
function GlowDots({ dots, vw, vh, on = true }: { dots: Glow[]; vw: number; vh: number; on?: boolean }) {
  return (
    <>
      {dots.map((d, i) => {
        const coreAt = (d.core / d.glow) * 100;
        return (
          <span
            key={i}
            aria-hidden
            className={on ? "forest-jar-bug" : undefined}
            style={{
              position: "absolute",
              pointerEvents: "none",
              left: `${((d.x - d.glow) / vw) * 100}%`,
              top: `${((d.y - d.glow) / vh) * 100}%`,
              width: `${((2 * d.glow) / vw) * 100}%`,
              height: `${((2 * d.glow) / vh) * 100}%`,
              borderRadius: "50%",
              background: on
                ? `radial-gradient(circle closest-side, #fbffd6 ${coreAt}%, rgba(234,255,154,.33) ${coreAt}%, rgba(234,255,154,.33) 99%, transparent 100%)`
                : `radial-gradient(circle closest-side, #8a9a6a ${coreAt}%, transparent ${coreAt}%)`,
              animationDelay: `${d.delay}s`,
              opacity: on ? undefined : 0.25,
              transition: "opacity 700ms ease",
            }}
          />
        );
      })}
    </>
  );
}

type U = { u: number };

/* ───────────────────────── wall ───────────────────────── */

/** One pine: trunk and four stacked, slightly ragged tiers. */
function pine(x: number, base: number, h: number, w: number, fill: string) {
  const tiers = [0, 1, 2, 3].map((i) => {
    const top = base - h + i * h * 0.2;
    const bot = top + h * 0.36;
    const hw = w * (0.2 + i * 0.12);
    return `M${x} ${top} L${x + hw * 0.55} ${bot - h * 0.06} L${x + hw * 0.4} ${bot - h * 0.05} L${x + hw} ${bot} L${x - hw} ${bot} L${x - hw * 0.4} ${bot - h * 0.05} L${x - hw * 0.55} ${bot - h * 0.06} Z`;
  });
  return `<rect x="${x - w * 0.05}" y="${base - h * 0.2}" width="${w * 0.1}" height="${h * 0.2}" fill="${fill}"/><path d="${tiers.join(" ")}" fill="${fill}"/>`;
}

const tile = (w: number, h: number, body: string) =>
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">${body}</svg>`);

const FAR_TREES = tile(
  240,
  200,
  [
    [18, 150, 30], [52, 120, 26], [84, 170, 34], [122, 135, 28], [150, 110, 22], [184, 160, 32], [220, 125, 26],
  ].map(([x, h, w]) => pine(x, 200, h, w, "#24503a")).join(""),
);
const MID_TREES = tile(
  200,
  220,
  [
    [26, 190, 46], [78, 150, 38], [128, 205, 50], [172, 160, 40],
  ].map(([x, h, w]) => pine(x, 220, h, w, "#153826")).join(""),
);
const NEAR_TREES = tile(
  300,
  260,
  [
    [40, 250, 70], [190, 230, 64],
  ].map(([x, h, w]) => pine(x, 260, h, w, "#0c2418")).join(""),
);

/** Ferns and bushes along the forest floor. */
const UNDERGROWTH = tile(
  160,
  60,
  `<g fill="#0a1f14">
    <path d="M0 60 C10 30 22 26 30 40 C34 20 50 14 58 34 C64 22 78 22 84 40 C92 26 108 24 114 42 C120 28 138 26 146 40 C150 30 158 32 160 36 V60 Z"/>
  </g>
  <g fill="none" stroke="#173a27" stroke-width="2" stroke-linecap="round">
    <path d="M30 60 C28 46 22 38 12 34"/><path d="M30 60 C34 44 42 38 52 36"/>
    <path d="M110 60 C108 48 100 40 92 38"/><path d="M110 60 C114 46 122 40 132 38"/>
  </g>`,
);

export function ForestWall({ u, desk }: U & { desk: number }) {
  const layer = (src: string, w: number, h: number, bottom: number, opacity = 1, offset = 0): React.CSSProperties => ({
    position: "absolute",
    left: 0,
    right: 0,
    bottom,
    height: h,
    opacity,
    backgroundImage: `url("data:image/svg+xml,${src}")`,
    backgroundSize: `${w}px ${h}px`,
    backgroundRepeat: "repeat-x",
    backgroundPosition: `${offset}px bottom`,
  });
  return (
    <div className="absolute inset-0">
      {/* Dusk sky through the canopy: deep green above, misty jade near the ground */}
      <div
        className="absolute inset-0"
        style={{
          background: [
            "linear-gradient(180deg, #08160f 0%, #0f2a1c 30%, #1b4630 62%, #2c6447 82%, #3a7656 100%)",
          ].join(", "),
        }}
      />
      <div style={layer(FAR_TREES, 34 * u, 44 * u, desk + 14 * u, 0.9)} />
      {/* Fog between the far and middle trees */}
      <div
        className="absolute left-0 right-0"
        style={{ bottom: desk + 10 * u, height: 22 * u, background: "linear-gradient(180deg, transparent, rgba(150,200,165,.16) 55%, transparent)" }}
      />
      <div style={layer(MID_TREES, 30 * u, 50 * u, desk + 6 * u, 1, 9 * u)} />
      <div
        className="absolute left-0 right-0"
        style={{ bottom: desk + 3 * u, height: 14 * u, background: "linear-gradient(180deg, transparent, rgba(140,190,155,.12) 60%, transparent)" }}
      />
      <div style={layer(NEAR_TREES, 64 * u, 58 * u, desk, 1, -6 * u)} />
      <div style={layer(UNDERGROWTH, 24 * u, 9 * u, desk - 1, 1)} />
      {/* Canopy shade at the top */}
      <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(3,10,6,.55), transparent 22%)" }} />
    </div>
  );
}

/** Fixed, hand-placed firefly spots (% of the screen) so they never jump between renders. */
const FIREFLIES = [
  [8, 34, 0], [16, 58, 1.7], [27, 44, 3.1], [35, 66, 0.8], [44, 28, 2.4], [52, 52, 4.2], [61, 38, 1.2],
  [69, 62, 3.6], [76, 30, 0.4], [84, 50, 2.8], [91, 40, 1.9], [22, 24, 4.8], [57, 70, 2.1], [39, 48, 5.3],
];

/** Fireflies over the forest; drawn above the "lamp off" darkness so they glow at night. */
export function Fireflies({ u, z }: U & { z: number }) {
  return (
    <div className="absolute inset-0 pointer-events-none" style={{ zIndex: z }}>
      {FIREFLIES.map(([x, y, delay], i) => (
        <span
          key={i}
          className="forest-firefly absolute rounded-full"
          style={{
            left: `${x}%`,
            top: `${y}%`,
            width: 0.7 * u,
            height: 0.7 * u,
            animationDelay: `${delay}s, ${delay * 0.6}s`,
          }}
        />
      ))}
    </div>
  );
}

/* ───────────────────────── wall pieces ───────────────────────── */

const LEAF = "M0 0 C-4.5 -6 -4.5 -15 0 -22 C4.5 -15 4.5 -6 0 0 Z";

/** Glass cloche over a moss mound with ferns and a tiny toadstool. */
export function Terrarium({ u }: U) {
  const id = useId().replace(/:/g, "");
  return (
    <svg width={13 * u} height={20 * u} viewBox="0 0 65 100" style={{ overflow: "visible", display: "block" }}>
      <defs>
        <linearGradient id={`glass-${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#e6fff0" stopOpacity=".28" />
          <stop offset=".3" stopColor="#c8f0d8" stopOpacity=".06" />
          <stop offset="1" stopColor="#0a2416" stopOpacity=".3" />
        </linearGradient>
      </defs>
      <ellipse cx="32.5" cy="98" rx="30" ry="2.5" fill="rgba(0,0,0,.5)" />
      {/* moss mound */}
      <path d="M10 88 C12 74 24 70 33 72 C44 70 54 76 55 88 Z" fill="#2f6b45" />
      <path d="M10 88 C16 80 26 79 33 80 C42 79 50 82 55 88 Z" fill="#4e9777" opacity=".55" />
      {/* ferns */}
      <g fill="none" stroke="#6aa77c" strokeWidth="1.6" strokeLinecap="round">
        <path d="M22 78 C20 66 14 60 8 56" />
        <path d="M18 70 l-5 -1 M16 65 l-5 -2 M14 61 l-4 -2 M19 69 l1 -5 M16 64 l1 -4" />
        <path d="M40 76 C42 62 48 56 54 52" />
        <path d="M43 66 l5 -1 M46 60 l4 -2 M42 70 l5 0 M44 64 l-1 -4" />
      </g>
      {/* toadstool */}
      <rect x="30" y="68" width="4" height="9" rx="1.5" fill="#efe3c8" />
      <path d="M25 69 C25 60 39 60 39 69 Z" fill="#b5482a" />
      <circle cx="29" cy="65" r="1.2" fill="#f7ecd2" />
      <circle cx="34.5" cy="64" r="1" fill="#f7ecd2" />
      {/* pebbles */}
      <ellipse cx="46" cy="84" rx="4" ry="2.4" fill="#8b8f7e" />
      <ellipse cx="18" cy="85" rx="3" ry="2" fill="#6f7466" />
      {/* cloche */}
      <path d="M8 88 V46 C8 20 57 20 57 46 V88 Z" fill={`url(#glass-${id})`} stroke="#d8f5e2" strokeOpacity=".55" strokeWidth="1.3" />
      <circle cx="32.5" cy="22" r="4" fill="#d8f5e2" fillOpacity=".35" stroke="#d8f5e2" strokeOpacity=".6" />
      <path d="M14 46 C14 34 20 28 26 26" stroke="#fff" strokeOpacity=".45" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path d="M13 54 V80" stroke="#fff" strokeOpacity=".22" strokeWidth="2" strokeLinecap="round" />
      {/* wooden base */}
      <rect x="4" y="88" width="57" height="8" rx="2" fill="#6b4426" />
      <rect x="4" y="88" width="57" height="2" rx="1" fill="#a87a48" />
    </svg>
  );
}

/* ───────────── desk props (same sizes as CozyProps / OceanDecor) ───────────── */

/** Leather for the decorative stacks: mosses, pines, bark and sage. */
const leather = (h: number, s: number, l: number, cream = false): Leather => ({
  main: `hsl(${h} ${s}% ${l}%)`,
  dark: `hsl(${h} ${s}% ${Math.max(6, l - 12)}%)`,
  light: `hsl(${h} ${s}% ${l + 10}%)`,
  ...(cream ? { cream } : {}),
});
export const FOREST_LEATHER = {
  pine: leather(152, 55, 18),
  moss: leather(95, 32, 30),
  emerald: leather(150, 70, 24),
  bark: leather(28, 38, 24),
  fern: leather(140, 30, 38),
  sage: leather(110, 22, 72, true),
};

/** One fern frond: a curved stem with leaflets shrinking towards the tip. */
function Frond({ x, y, angle, len, bend, color, vein }: { x: number; y: number; angle: number; len: number; bend: number; color: string; vein: string }) {
  const a = (angle * Math.PI) / 180;
  const tip = { x: x + Math.cos(a) * len, y: y + Math.sin(a) * len };
  const ctrl = { x: (x + tip.x) / 2 - Math.sin(a) * bend * len, y: (y + tip.y) / 2 + Math.cos(a) * bend * len };
  const at = (t: number) => ({
    x: (1 - t) ** 2 * x + 2 * (1 - t) * t * ctrl.x + t * t * tip.x,
    y: (1 - t) ** 2 * y + 2 * (1 - t) * t * ctrl.y + t * t * tip.y,
  });
  const dir = (t: number) => {
    const dx = 2 * (1 - t) * (ctrl.x - x) + 2 * t * (tip.x - ctrl.x);
    const dy = 2 * (1 - t) * (ctrl.y - y) + 2 * t * (tip.y - ctrl.y);
    return (Math.atan2(dy, dx) * 180) / Math.PI;
  };
  const leaflets = [];
  for (let t = 0.14; t < 0.96; t += 0.075) {
    const p = at(t);
    const d = dir(t);
    const l = Math.max(2.5, (1 - t) * len * 0.26);
    for (const side of [-1, 1]) {
      leaflets.push(
        <ellipse key={`${t}-${side}`} cx={l / 2} cy={0} rx={l / 2} ry={l * 0.2} fill={color} transform={`translate(${p.x} ${p.y}) rotate(${d + side * 62})`} />,
      );
    }
  }
  return (
    <g>
      {leaflets}
      <path d={`M${x} ${y} Q${ctrl.x} ${ctrl.y} ${tip.x} ${tip.y}`} stroke={vein} strokeWidth="1.4" fill="none" strokeLinecap="round" />
    </g>
  );
}

/** Fern in a mossy clay pot (same footprint as PottedPlant). */
export function FernPlant({ u }: U) {
  const id = useId().replace(/:/g, "");
  const fronds = [
    { angle: -160, len: 50, bend: -0.18, color: "#1f5136" },
    { angle: -20, len: 50, bend: 0.18, color: "#1f5136" },
    { angle: -138, len: 58, bend: -0.16, color: "#2f6b45" },
    { angle: -42, len: 58, bend: 0.16, color: "#2f6b45" },
    { angle: -115, len: 62, bend: -0.12, color: "#3f8558" },
    { angle: -65, len: 62, bend: 0.12, color: "#3f8558" },
    { angle: -92, len: 64, bend: 0.06, color: "#5a9c6c" },
  ];
  return (
    <svg width={13 * u} height={18 * u} viewBox="0 0 100 140" style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id={`pot-${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#4a2c17" />
          <stop offset=".4" stopColor="#8a5a33" />
          <stop offset=".7" stopColor="#a8703f" />
          <stop offset="1" stopColor="#5a3519" />
        </linearGradient>
      </defs>
      {fronds.map((f, i) => (
        <Frond key={i} x={50} y={78} {...f} vein="#123522" />
      ))}
      <ellipse cx="50" cy="139" rx="34" ry="3.5" fill="rgba(0,0,0,.45)" />
      <path d="M22 82 H78 L72 134 Q50 141 28 134 Z" fill={`url(#pot-${id})`} />
      <rect x="18" y="74" width="64" height="12" rx="4" fill={`url(#pot-${id})`} />
      {/* moss spilling over the rim */}
      <path d="M18 78 C24 72 30 80 36 75 C42 71 48 79 55 74 C62 70 68 79 74 74 C78 72 82 76 82 78 V80 H18 Z" fill="#4e7d3a" />
      <path d="M24 86 C26 92 30 90 31 86 M60 86 C61 94 66 92 66 86" fill="#4e7d3a" />
      {/* painted leaf band */}
      <path d="M28 104 H72" stroke="#e9d3a8" strokeWidth="1.4" opacity=".6" />
      {[34, 44, 54, 64].map((x) => (
        <path key={x} d={`M${x} 112 C${x - 3} 108 ${x - 2} 102 ${x + 2} 100 C${x + 4} 104 ${x + 3} 109 ${x} 112 Z`} fill="#e9d3a8" opacity=".55" />
      ))}
      <path d="M30 88 V128" stroke="#ffe2b8" strokeWidth="4" opacity=".12" strokeLinecap="round" />
    </svg>
  );
}

/** Cluster of toadstools on a moss mound (candle footprint). */
export function Toadstools({ u }: U) {
  return (
    <svg width={5 * u} height={9 * u} viewBox="0 0 50 90" style={{ overflow: "visible" }}>
      <ellipse cx="25" cy="88" rx="24" ry="3" fill="rgba(0,0,0,.5)" />
      {/* tall one */}
      <path d="M21 86 C21 66 20 50 22 40 H29 C31 50 30 66 30 86 Z" fill="#efe3c8" />
      <path d="M22 54 C25 56 28 56 30 54" stroke="#d2c19e" strokeWidth="2" fill="none" />
      <path d="M6 42 C6 22 44 18 45 40 Q25 46 6 42 Z" fill="#b5482a" />
      <path d="M6 42 Q25 46 45 40 Q25 50 6 42 Z" fill="#7a2a18" />
      {[[16, 32, 2.6], [27, 26, 2.2], [36, 33, 2], [22, 37, 1.5], [10, 38, 1.3]].map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="#f7ecd2" />
      ))}
      {/* small ones */}
      <path d="M9 86 C9 78 10 72 11 68 H15 C16 72 16 78 16 86 Z" fill="#e6d8b8" />
      <path d="M3 69 C3 58 23 58 23 69 Q13 72 3 69 Z" fill="#c8663a" />
      <circle cx="9" cy="64" r="1.4" fill="#f7ecd2" />
      <circle cx="16" cy="63" r="1.2" fill="#f7ecd2" />
      <path d="M36 86 C36 80 37 76 38 74 H41 C42 76 42 80 42 86 Z" fill="#e6d8b8" />
      <path d="M32 75 C32 67 47 67 47 75 Q39 77 32 75 Z" fill="#d68a3c" />
      {/* moss mound */}
      <path d="M0 88 C2 80 10 79 16 82 C22 77 32 78 36 82 C42 79 50 82 50 88 Z" fill="#3f7a42" />
      <path d="M4 88 C8 84 14 84 18 86 M30 86 C34 83 40 83 46 86" stroke="#6aa765" strokeWidth="1.4" fill="none" />
    </svg>
  );
}

/** Mason jar of fireflies with a bronze lid and a twine handle (lantern footprint). Off: the fireflies rest, dim. */
export function FireflyJar({ u, on = true }: U & { on?: boolean }) {
  const id = useId().replace(/:/g, "");
  const bugs = [[26, 60, 0], [42, 52, 0.9], [34, 76, 1.6], [46, 86, 0.4], [24, 92, 2.2], [38, 98, 1.2]];
  return (
    <span style={{ position: "relative", display: "inline-block", width: 7 * u, height: 13 * u, lineHeight: 0 }}>
    <svg width={7 * u} height={13 * u} viewBox="0 0 70 130" style={{ overflow: "visible", display: "block" }}>
      <defs>
        <radialGradient id={`jarGlow-${id}`} cx=".5" cy=".55" r=".55">
          <stop offset="0" stopColor="#f2ffb0" stopOpacity=".55" />
          <stop offset=".6" stopColor="#c6ef7a" stopOpacity=".18" />
          <stop offset="1" stopColor="#c6ef7a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`lid-${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#4a3313" />
          <stop offset=".45" stopColor="#b08a4a" />
          <stop offset=".6" stopColor="#d6b46e" />
          <stop offset="1" stopColor="#5a3e18" />
        </linearGradient>
      </defs>
      <ellipse cx="35" cy="128" rx="30" ry="3" fill="rgba(0,0,0,.5)" />
      {/* twine handle */}
      <path d="M14 26 C10 2 60 2 56 26" stroke="#c9a36b" strokeWidth="2.6" fill="none" strokeDasharray="4 1.5" />
      {/* glass */}
      <path d="M16 34 H54 Q60 34 60 42 V116 Q60 126 50 126 H20 Q10 126 10 116 V42 Q10 34 16 34 Z" fill="#cdeccf" fillOpacity=".14" stroke="#e0f7e2" strokeOpacity=".55" strokeWidth="1.4" />
      <rect x="10" y="34" width="50" height="92" rx="9" fill={`url(#jarGlow-${id})`} style={{ opacity: on ? 1 : 0, transition: "opacity 700ms ease" }} />
      {/* moss and a twig inside */}
      <path d="M12 116 C16 108 26 108 32 112 C40 106 52 108 58 116 V118 Q58 124 50 124 H20 Q12 124 12 118 Z" fill="#2f6b45" />
      <path d="M20 112 C26 96 34 90 44 84 M32 98 L28 90" stroke="#6b4426" strokeWidth="2" fill="none" strokeLinecap="round" />
      {/* glass shine */}
      <path d="M16 44 V108" stroke="#fff" strokeOpacity=".35" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M52 48 V70" stroke="#fff" strokeOpacity=".2" strokeWidth="1.5" strokeLinecap="round" />
      {/* lid */}
      <rect x="12" y="22" width="46" height="12" rx="2" fill={`url(#lid-${id})`} />
      <path d="M14 26 H56 M14 30 H56" stroke="#3a2610" strokeWidth=".8" opacity=".6" />
    </svg>
    {/* fireflies (HTML, see GlowDots) */}
    <GlowDots vw={70} vh={130} on={on} dots={bugs.map(([x, y, d]) => ({ x, y, glow: on ? 5 : 2, core: 2, delay: d }))} />
    </span>
  );
}

/** Wooden stave mug with iron bands and tea steam (mug footprint). */
export function WoodenMug({ u }: U) {
  const id = useId().replace(/:/g, "");
  return (
    <svg width={10 * u} height={15 * u} viewBox="0 0 100 150" style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id={`stave-${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#3d2410" />
          <stop offset=".35" stopColor="#8a5a2e" />
          <stop offset=".6" stopColor="#a7743f" />
          <stop offset="1" stopColor="#4a2c14" />
        </linearGradient>
      </defs>
      <g fill="none" stroke="rgba(235,240,220,.5)" strokeWidth="3" strokeLinecap="round">
        <path className="cozy-steam" style={{ animationDelay: "0s" }} d="M38 60 C30 48 46 40 38 26 C32 16 42 8 40 0" />
        <path className="cozy-steam" style={{ animationDelay: "1.3s" }} d="M52 60 C46 46 60 38 52 24 C47 14 56 6 54 -2" />
        <path className="cozy-steam" style={{ animationDelay: "2.6s" }} d="M64 60 C58 50 70 42 64 30 C60 22 66 14 64 6" />
      </g>
      <ellipse cx="48" cy="147" rx="38" ry="3.5" fill="rgba(0,0,0,.55)" />
      <path d="M82 82 C104 82 104 124 80 126" stroke="#5a3519" strokeWidth="10" fill="none" strokeLinecap="round" />
      <path d="M84 86 C98 88 98 118 82 120" stroke="#a7743f" strokeWidth="2" fill="none" opacity=".6" />
      <path d="M12 64 H84 V136 Q84 146 74 146 H22 Q12 146 12 136 Z" fill={`url(#stave-${id})`} />
      {[24, 36, 48, 60, 72].map((x) => (
        <path key={x} d={`M${x} 66 V145`} stroke="#2a1708" strokeWidth="1" opacity=".45" />
      ))}
      <rect x="10" y="76" width="76" height="6" rx="1.5" fill="#2b2b24" />
      <rect x="10" y="126" width="76" height="6" rx="1.5" fill="#2b2b24" />
      <path d="M10 77 H86 M10 127 H86" stroke="#7a7a66" strokeWidth="1" opacity=".7" />
      <ellipse cx="48" cy="64" rx="36" ry="6.5" fill="#6b4426" />
      <ellipse cx="48" cy="65" rx="31" ry="4.6" fill="#4a3018" />
      <ellipse cx="48" cy="65.5" rx="28" ry="3.6" fill="#6e4a1c" />
      {/* carved leaf */}
      <path d="M48 112 C42 106 42 96 48 90 C54 96 54 106 48 112 Z M48 112 V90" stroke="#3d2410" strokeWidth="1.4" fill="#c49058" opacity=".85" />
      <path d="M20 70 V140" stroke="rgba(255,230,190,.14)" strokeWidth="4" />
    </svg>
  );
}

/* ───────────────────────── cabinet ───────────────────────── */

const LEAF_GREENS = ["#2f6b45", "#4e9777", "#1f5136", "#3f8558", "#6aa77c"];

/** Small deterministic random numbers, so the scene looks hand-scattered but never changes between renders. */
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const BARK = "#5a3b20";
const BARK_LO = "#3a2412";
const GOLD = "#c9a36b";

/** Standing stag, facing left, feet at (0,0), about 40 units tall. */
const STAG =
  "M-14 0 L-13 -12 C-14 -15 -15 -18 -13 -20 C-8 -22 4 -22 9 -20 C11 -19 12 -16 11 -12 L12 0 L10 0 L9 -11 L6 -13 L5 0 L3 0 L2 -13 C-2 -13 -6 -13 -9 -13 L-10 0 L-12 0 L-11.5 -12 L-12 -12 Z " +
  "M-13 -20 C-15 -24 -17 -28 -18 -31 L-21 -31 C-23 -31 -24 -29 -22 -28 L-19 -27 C-18 -25 -16 -22 -15 -19 Z";
const ANTLERS =
  "M-18 -31 C-19 -35 -18 -38 -15 -41 M-17 -35 L-20 -37 M-16 -38 L-13 -40 M-18 -31 C-21 -34 -23 -37 -24 -41 M-22 -36 L-26 -37 M-23 -39 L-21 -42";

/**
 * Forest cabinet crown: a smooth green arch with gold piping, and inside it a
 * moonlit forest painted like a carved, inlaid panel — stars, moon, misty
 * hills, three rows of pines, a stag on a knoll, ferns, toadstools and
 * fireflies — with carved fern sprigs either side. Same sizes as ShelfCrown.
 */
/**
 * How far the Forest crown's arch rises above the cupboard's top edge (px):
 * it is taller than the other crowns, to hold its night scene. The cupboard
 * reserves this room above itself so the arch is never cut off.
 */
export function forestCrownLift(crownH: number): number {
  const bandY = crownH * 0.8;
  const rise = Math.max(34, crownH * 1.55);
  return Math.ceil(Math.max(0, rise - bandY) + 3); // +3: the arch's rim line
}

function ForestCrownDrawing({ width, height, capWidth }: { width: number; height: number; capWidth: number }) {
  const uid = useId().replace(/:/g, "");
  const rnd = seeded(Math.round(width) * 17 + 11);
  const W = width;
  const H = height;
  const cap = capWidth;
  const cx = W / 2;
  const bandY = H * 0.8;
  const rise = Math.max(34, H * 1.55); // taller than the other crowns: room for the scene
  const peakY = bandY - rise;
  const arch = `M0 ${bandY} C${W * 0.26} ${bandY} ${W * 0.3} ${peakY} ${cx} ${peakY} C${W * 0.7} ${peakY} ${W * 0.74} ${bandY} ${W} ${bandY}`;
  const shrink = (sx: number, sy: number) => `translate(${cx} ${bandY}) scale(${sx} ${sy}) translate(${-cx} ${-bandY})`;
  const NX = 0.66;
  const NY = 0.86;
  const pW = W * NX;
  const pH = rise * NY;
  // Panel coordinates: fx 0..1 across, fy 0 (top) .. 1 (bottom).
  const px = (fx: number) => cx + (fx - 0.5) * pW;
  const py = (fy: number) => bandY - pH + fy * pH;
  const sz = pH / 60; // scene scale

  const stars = Array.from({ length: 22 }, () => ({ x: px(0.2 + rnd() * 0.6), y: py(0.12 + rnd() * 0.38), r: (0.4 + rnd() * 0.7) * sz }));
  const hills = (fy: number, amp: number, waves: number, ph: number) => {
    const pts = Array.from({ length: 41 }, (_, i) => {
      const t = i / 40;
      return `L${px(t).toFixed(1)} ${(py(fy) - Math.sin(t * Math.PI * waves + ph) * amp * pH - Math.sin(t * Math.PI) * amp * pH * 0.6).toFixed(1)}`;
    });
    return `M${px(0)} ${bandY} ${pts.join(" ")} L${px(1)} ${bandY} Z`;
  };
  const row = (fy: number, n: number, h: number, fill: string, from = 0, to = 1) =>
    Array.from({ length: n }, (_, i) => {
      const t = from + ((i + 0.5) / n) * (to - from) + (rnd() - 0.5) * 0.02;
      const hh = h * pH * (0.75 + rnd() * 0.5);
      return pine(px(t), py(fy) + rnd() * 2, hh, hh * 0.5, fill);
    }).join("");
  const fireflies = Array.from({ length: 9 }, () => ({ x: px(0.15 + rnd() * 0.7), y: py(0.5 + rnd() * 0.35), d: rnd() * 3 }));
  const moon = { x: px(0.62), y: py(0.34), r: Math.max(4, pH * 0.1) };

  /** Carved fern sprig in relief on the arch surface, beside the panel. */
  const sprig = (dir: 1 | -1) => {
    const x0 = cx + dir * (pW / 2 + Math.max(6, W * 0.02));
    const y0 = bandY - 2;
    const len = Math.min(pH * 0.75, (W - pW) / 2 * 0.9);
    return <Frond x={x0} y={y0} angle={dir > 0 ? -35 : -145} len={len} bend={dir * 0.25} color="#2a6b4a" vein="#0f3322" />;
  };

  return (
    <div style={{ position: "relative", width: W, height: H, pointerEvents: "none" }}>
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden style={{ display: "block", overflow: "visible", pointerEvents: "none" }}>
      <defs>
        <linearGradient id={`fsurf-${uid}`} gradientUnits="userSpaceOnUse" x1="0" y1={peakY} x2="0" y2={H}>
          <stop offset="0" stopColor="#2a5a3c" />
          <stop offset=".55" stopColor="#174530" />
          <stop offset="1" stopColor="#0f3322" />
        </linearGradient>
        <linearGradient id={`sky-${uid}`} gradientUnits="userSpaceOnUse" x1="0" y1={py(0)} x2="0" y2={bandY}>
          <stop offset="0" stopColor="#071a12" />
          <stop offset=".55" stopColor="#123d29" />
          <stop offset=".85" stopColor="#3f8558" />
          <stop offset="1" stopColor="#6aa77c" />
        </linearGradient>
        <radialGradient id={`moon-${uid}`}>
          <stop offset="0" stopColor="#f6f1cf" stopOpacity=".55" />
          <stop offset="1" stopColor="#f6f1cf" stopOpacity="0" />
        </radialGradient>
        <clipPath id={`panel-${uid}`}>
          <path d={`${arch} Z`} transform={shrink(NX, NY)} />
        </clipPath>
      </defs>

      {/* green wood surface, gold piping along the top */}
      <path d={`${arch} L${W} ${H} L0 ${H} Z`} fill={`url(#fsurf-${uid})`} />
      <path d={arch} fill="none" stroke={GOLD} strokeWidth="1.6" />
      <path d={arch} fill="none" stroke="#0a2a1a" strokeWidth="1" transform={`translate(0 3)`} opacity=".6" />
      {sprig(1)}
      {sprig(-1)}

      {/* the forest scene, clipped to the panel */}
      <g clipPath={`url(#panel-${uid})`}>
        <rect x={px(0)} y={py(0) - 2} width={pW} height={pH + 4} fill={`url(#sky-${uid})`} />
        {stars.map((s, i) => (
          <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#eef6d8" opacity={0.45 + (i % 3) * 0.2} />
        ))}
        <circle cx={moon.x} cy={moon.y} r={moon.r * 2.6} fill={`url(#moon-${uid})`} />
        <circle cx={moon.x} cy={moon.y} r={moon.r} fill="#f3ecc8" />
        <circle cx={moon.x - moon.r * 0.3} cy={moon.y - moon.r * 0.2} r={moon.r * 0.18} fill="#ddd3a6" />
        <circle cx={moon.x + moon.r * 0.35} cy={moon.y + moon.r * 0.3} r={moon.r * 0.12} fill="#ddd3a6" />
        {/* far mountains and mist */}
        <path d={hills(0.62, 0.14, 3, 0.4)} fill="#3f7d5a" opacity=".55" />
        <rect x={px(0)} y={py(0.6)} width={pW} height={pH * 0.12} fill="#9fd1b3" opacity=".12" />
        <g dangerouslySetInnerHTML={{ __html: row(0.78, 16, 0.28, "#24603f") }} />
        <path d={hills(0.82, 0.07, 2, 1.2)} fill="#174a31" />
        <g dangerouslySetInnerHTML={{ __html: row(0.9, 9, 0.38, "#103a26", 0, 0.32) + row(0.9, 9, 0.38, "#103a26", 0.68, 1) }} />
        {/* stag on the knoll */}
        <g transform={`translate(${px(0.42)} ${py(0.84)}) scale(${sz * 0.42})`}>
          <path d={STAG} fill="#06231a" />
          <path d={ANTLERS} stroke="#06231a" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        </g>
        {/* front pines at the edges */}
        <g dangerouslySetInnerHTML={{ __html: pine(px(0.06), py(1.02), pH * 0.72, pH * 0.36, "#08281a") + pine(px(0.15), py(1.02), pH * 0.5, pH * 0.26, "#08281a") + pine(px(0.94), py(1.02), pH * 0.75, pH * 0.38, "#08281a") + pine(px(0.85), py(1.02), pH * 0.48, pH * 0.25, "#08281a") }} />
        {/* forest floor: ferns and toadstools */}
        <path d={`M${px(0)} ${bandY} L${px(0)} ${py(0.95)} Q${cx} ${py(0.9)} ${px(1)} ${py(0.95)} L${px(1)} ${bandY} Z`} fill="#06231a" />
        {[0.25, 0.33, 0.58, 0.66, 0.74].map((f, i) => (
          <Frond key={i} x={px(f)} y={bandY} angle={-90 + (i % 2 ? 28 : -28)} len={pH * 0.18} bend={i % 2 ? 0.2 : -0.2} color="#2f6b45" vein="#0a2a1a" />
        ))}
        {[0.29, 0.62].map((f, i) => (
          <g key={f} transform={`translate(${px(f)} ${bandY}) scale(${sz * (i ? 0.45 : 0.55)})`}>
            <path d="M-1.5 0 V-7 H1.5 V0 Z" fill="#efe3c8" />
            <path d="M-6 -6.5 C-6 -13 6 -13 6 -6.5 Q0 -5 -6 -6.5 Z" fill="#b5482a" />
            <circle cx="-2" cy="-9.5" r="1" fill="#f7ecd2" />
            <circle cx="2.2" cy="-10" r=".8" fill="#f7ecd2" />
          </g>
        ))}
      </g>

      {/* carved double frame around the panel */}
      <path d={`${arch} Z`} fill="none" stroke={GOLD} strokeWidth="1.6" transform={shrink(NX, NY)} vectorEffect="non-scaling-stroke" />
      <path d={`${arch} Z`} fill="none" stroke="#4e9777" strokeWidth="1" transform={shrink(NX * 1.03, NY * 1.05)} vectorEffect="non-scaling-stroke" opacity=".8" />

      {/* acorn finials on the corners */}
      {[0, W - cap].map((x) => {
        const fr = Math.max(3, cap * 0.22);
        const ax = x + cap / 2;
        return (
          <g key={x}>
            <rect x={ax - fr * 0.4} y={bandY - fr * 0.9} width={fr * 0.8} height={fr} fill={BARK} />
            <ellipse cx={ax} cy={bandY - fr * 1.6} rx={fr * 0.8} ry={fr} fill="#b9803f" stroke={BARK_LO} strokeWidth=".8" />
            <path d={`M${ax - fr * 0.95} ${bandY - fr * 2} Q${ax} ${bandY - fr * 3} ${ax + fr * 0.95} ${bandY - fr * 2} Z`} fill="#6b4a26" stroke={BARK_LO} strokeWidth=".8" />
            <rect x={ax - fr * 0.1} y={bandY - fr * 2.9} width={fr * 0.2} height={fr * 0.5} fill={BARK_LO} />
          </g>
        );
      })}
    </svg>
    {/* fireflies over the night scene (HTML, see GlowDots) */}
    <GlowDots vw={W} vh={H} dots={fireflies.map((f) => ({ x: f.x, y: f.y, glow: sz * 1.6, core: sz * 0.6, delay: f.d }))} />
    </div>
  );
}

/* ───────────────────────── trailing pothos vines ───────────────────────── */

/** Heart-shaped pothos leaf, stalk end at (0,0), tip pointing down (+y), 28 units long. */
const HEART = "M0 3 C-3 -1 -11 0 -11 9 C-11 17 -5 22 0 28 C5 22 11 17 11 9 C11 0 3 -1 0 3 Z";
/** Right half of the leaf, drawn lighter so each leaf reads as folded along its midrib. */
const HEART_HALF = "M0 3 C3 -1 11 0 11 9 C11 17 5 22 0 28 Z";
const POTHOS = [
  { base: "#0a5c36", light: "#2f8a5c" },
  { base: "#0f5132", light: "#2a7550" },
  { base: "#14452f", light: "#3f8558" },
  { base: "#1f6b45", light: "#4e9777" },
  { base: "#0d4a2c", light: "#2f6b45" },
];

type Leaf = { x: number; y: number; rot: number; s: number; c: number };

function HeartLeaf({ x, y, rot, s, c }: Leaf) {
  const col = POTHOS[c % POTHOS.length];
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
      <path d={HEART} fill={col.base} stroke="#06231a" strokeWidth=".8" />
      <path d={HEART_HALF} fill={col.light} opacity=".55" />
      <path d="M0 3 C0.6 10 0.4 18 0 25" stroke="#062a1a" strokeWidth=".7" fill="none" />
      <path d="M0 9 l-5 3 M0 15 l-5 3 M0 9 l5 3 M0 15 l5 3" stroke="#062a1a" strokeWidth=".45" opacity=".6" />
    </g>
  );
}

/**
 * One trailing strand: a thin stem swaying down from (x, y) for `len`, with
 * leaves on alternate sides, getting smaller towards the tip.
 */
function strand(rnd: () => number, x: number, y: number, len: number, size: number, drift = 0) {
  const sway = 6 + rnd() * 8;
  const phase = rnd() * Math.PI * 2;
  const at = (t: number) => ({ x: x + Math.sin(phase + t * 5) * sway * t + drift * t * len * 0.15, y: y + t * len });
  const stem = Array.from({ length: 31 }, (_, i) => {
    const p = at(i / 30);
    return `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
  }).join(" ");
  const step = 18 * size;
  const count = Math.max(2, Math.floor(len / step));
  const leaves: Leaf[] = Array.from({ length: count }, (_, i) => {
    const t = (i + 0.6) / count;
    const p = at(t);
    const side = i % 2 ? 1 : -1;
    return {
      x: p.x + side * 2,
      y: p.y,
      rot: side * (30 + rnd() * 25),
      s: size * (1.05 - t * 0.45) * (0.85 + rnd() * 0.3),
      c: Math.floor(rnd() * POTHOS.length),
    };
  });
  return { stem, leaves };
}

/** A bushy clump of leaves where the vines start, facing every way. */
function clump(rnd: () => number, x: number, y: number, n: number, size: number): Leaf[] {
  return Array.from({ length: n }, () => {
    const a = rnd() * Math.PI * 2;
    const d = rnd() * 14 * size;
    return { x: x + Math.cos(a) * d * 1.4, y: y + Math.sin(a) * d * 0.6, rot: rnd() * 360, s: size * (0.8 + rnd() * 0.4), c: Math.floor(rnd() * POTHOS.length) };
  });
}

/**
 * Pothos vines growing on top of the forest cabinet and trailing down its
 * front and sides, like a houseplant left on a bookcase. Drawn over the
 * whole cabinet (w × h); `top` is where the cabinet's top edge is. Never takes clicks.
 */
function ForestVinesDrawing({ w, h, top }: { w: number; h: number; top: number }) {
  const rnd = seeded(Math.round(w) * 31 + Math.round(h));
  const size = Math.max(0.75, Math.min(1.25, h / 320));
  const body = h - top;
  const strands = [
    // left corner: one long strand down the column, two shorter over the front
    strand(rnd, 10, top, body * 0.95, size),
    strand(rnd, 30, top + 2, body * 0.55, size, 1),
    strand(rnd, -4, top, body * 0.7, size, -1),
    // right corner
    strand(rnd, w - 12, top, body * 0.8, size),
    strand(rnd, w - 34, top + 2, body * 0.4, size, -1),
  ];
  const clumps = [...clump(rnd, 22, top - 4, 12, size), ...clump(rnd, w - 22, top - 4, 9, size)];
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="absolute left-0 top-0" style={{ overflow: "visible", pointerEvents: "none" }} aria-hidden>
      {strands.map((s, i) => (
        <path key={`s${i}`} d={s.stem} stroke="#0a3a22" strokeWidth={1.4 * size} fill="none" strokeLinecap="round" />
      ))}
      {strands.flatMap((s, i) => s.leaves.map((l, j) => <HeartLeaf key={`l${i}-${j}`} {...l} />))}
      {clumps.map((l, i) => (
        <HeartLeaf key={`c${i}`} {...l} />
      ))}
    </svg>
  );
}

/** Soft cone of light falling from the (unseen) lamp shade at x (from the right) / y (from the bottom). */
export function LightCone({ x, y, p }: { x: number; y: number; p: number }) {
  const w = 70 * p;
  return (
    <div
      className="absolute pointer-events-none"
      style={{
        right: x - w / 2,
        width: w,
        top: `calc(100% - ${y}px)`,
        bottom: 0,
        clipPath: "polygon(44% 0, 56% 0, 100% 100%, 0 100%)",
        background: "linear-gradient(180deg, rgba(255,236,180,0), rgba(255,236,180,.22) 8%, rgba(255,236,180,.08) 55%, rgba(255,236,180,.02))",
        filter: "blur(6px)",
        mixBlendMode: "screen",
      }}
    />
  );
}

/** Fallen leaves scattered over the desk, flattened a little because the desk is seen at an angle. */
export function FallenLeaves({ u, desk }: { u: number; desk: number }) {
  const rnd = seeded(42);
  const colors = ["#2f6b45", "#4e9777", "#1f5136", "#6aa77c", "#7a8a3a", "#3f8558", "#5a9c6c", "#a07a32", "#2f6b45", "#6aa77c"];
  const leaves = Array.from({ length: 120 }, () => ({
    left: rnd() * 100,
    top: 8 + rnd() * 82,
    size: (2.2 + rnd() * 2.4) * u,
    rot: rnd() * 360,
    c: colors[Math.floor(rnd() * colors.length)],
    curl: rnd() > 0.7,
  }));
  // Pothos cuttings on the table: a few loose heart leaves and two vines lying across it.
  const hearts = Array.from({ length: 16 }, () => ({
    left: rnd() * 96,
    top: 12 + rnd() * 75,
    size: (3 + rnd() * 2.2) * u,
    rot: rnd() * 360,
    c: Math.floor(rnd() * POTHOS.length),
  }));
  const tableVines = [0.3, 0.62].map((x, i) => {
    const r = seeded(97 + i);
    const len = 34 * u;
    const pts = Array.from({ length: 21 }, (_, k) => ({ x: (k / 20) * len, y: Math.sin(k * 0.7 + i) * 1.2 * u }));
    const leaves: Leaf[] = Array.from({ length: 8 }, (_, k) => {
      const p = pts[Math.round(((k + 0.5) / 8) * 20)];
      return { x: p.x, y: p.y, rot: (k % 2 ? 1 : -1) * (60 + r() * 50), s: (u / 9) * (1.1 - k * 0.05), c: Math.floor(r() * POTHOS.length) };
    });
    return { left: x * 100, top: i ? 55 : 30, rot: i ? -8 : 6, len, d: pts.map((p, k) => `${k ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" "), leaves };
  });
  return (
    <div className="absolute left-0 right-0 bottom-0 pointer-events-none overflow-hidden" style={{ height: desk }}>
      {/* a little moss on the edge of the table */}
      <div className="absolute left-0 right-0 top-0" style={{ height: 0.6 * u, background: "linear-gradient(180deg, rgba(110,170,100,.55), transparent)" }} />
      {leaves.map((l, i) => (
        <svg
          key={i}
          width={l.size}
          height={l.size}
          viewBox="-12 -24 24 26"
          className="absolute"
          style={{ left: `${l.left}%`, top: `${l.top}%`, transform: `scaleY(.55) rotate(${l.rot}deg)`, overflow: "visible" }}
        >
          <path d={LEAF} fill={l.c} stroke="rgba(0,0,0,.35)" strokeWidth=".7" />
          <path d="M0 0 V-20" stroke="rgba(0,0,0,.3)" strokeWidth=".7" />
          {l.curl && <path d="M0 -22 C3 -18 4 -12 2 -6" stroke="rgba(255,255,220,.25)" strokeWidth="1" fill="none" />}
        </svg>
      ))}
      {/* pothos vines and loose heart leaves on the table (flattened: the table is seen at an angle) */}
      {tableVines.map((v, i) => (
        <svg
          key={`vine${i}`}
          width={v.len}
          height={6 * u}
          viewBox={`0 ${-3 * u} ${v.len} ${6 * u}`}
          className="absolute"
          style={{ left: `${v.left}%`, top: `${v.top}%`, transform: `scaleY(.6) rotate(${v.rot}deg)`, overflow: "visible" }}
        >
          <path d={v.d} stroke="#0a3a22" strokeWidth={0.25 * u} fill="none" strokeLinecap="round" />
          {v.leaves.map((l, j) => (
            <HeartLeaf key={j} {...l} />
          ))}
        </svg>
      ))}
      {hearts.map((l, i) => (
        <svg
          key={`heart${i}`}
          width={l.size}
          height={l.size}
          viewBox="-12 -1 24 30"
          className="absolute"
          style={{ left: `${l.left}%`, top: `${l.top}%`, transform: `scaleY(.55) rotate(${l.rot}deg)`, overflow: "visible" }}
        >
          <HeartLeaf x={0} y={0} rot={0} s={1} c={l.c} />
        </svg>
      ))}
    </div>
  );
}

/** Dark green column with an ivy vine winding up it. */
function ForestPilasterDrawing({ width, height }: { width: number; height: number }) {
  const marks = Array.from({ length: Math.max(4, Math.floor(height / 26)) }, (_, i) => ({
    y: ((i + 0.5) / Math.max(4, Math.floor(height / 26))) * height,
    x: i % 2 ? width * 0.2 : width * 0.45,
    w: width * (i % 3 ? 0.35 : 0.5),
  }));
  const turns = Math.max(3, Math.round(height / 70));
  const vine = Array.from({ length: turns * 8 + 1 }, (_, i) => {
    const t = i / (turns * 8);
    return `${i ? "L" : "M"}${(width / 2 + Math.sin(t * turns * Math.PI * 2) * width * 0.38).toFixed(1)} ${(height - t * height).toFixed(1)}`;
  }).join(" ");
  const ivy = Array.from({ length: turns * 3 }, (_, i) => {
    const t = (i + 0.5) / (turns * 3);
    return { x: width / 2 + Math.sin(t * turns * Math.PI * 2) * width * 0.38, y: height - t * height, r: i % 2 ? 40 : -40 };
  });
  return (
    <div
      aria-hidden
      className="absolute"
      style={{
        width,
        height,
        borderRadius: width * 0.3,
        background: "linear-gradient(90deg, #06231a, #0f5132 30%, #14603d 50%, #0f5132 75%, #06231a)",
        boxShadow: "inset 0 0 0 1px rgba(0,0,0,.45), 0 0 6px rgba(0,0,0,.4)",
      }}
    >
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="absolute inset-0" style={{ overflow: "visible" }}>
        {marks.map((m, i) => (
          <path key={i} d={`M${m.x} ${m.y} q${m.w / 2} -2 ${m.w} 0`} stroke="#04180f" strokeWidth={i % 2 ? 1.2 : 1.8} strokeLinecap="round" fill="none" opacity=".55" />
        ))}
        <path d={vine} stroke="#4e9777" strokeWidth="1.4" fill="none" opacity=".8" />
        {ivy.map((l, i) => (
          <path key={i} d={LEAF} fill={LEAF_GREENS[i % LEAF_GREENS.length]} stroke="#0c2416" strokeWidth=".7" transform={`translate(${l.x} ${l.y}) rotate(${l.r}) scale(${Math.max(0.5, width / 36)})`} />
        ))}
      </svg>
    </div>
  );
}

/**
 * A small pale-green sheet of paper lying flat on the table (tilted away from
 * the viewer), the level's quote written on it in up-and-down lines that read
 * bottom to top, the lines running left to right (author last). Whatever
 * doesn't fit is simply cut off; the caller makes it a button that opens the
 * full quote.
 */
export function QuotePage({ u, text, author }: U & { text: string; author: string }) {
  return (
    <div
      className="font-serif"
      style={{
        width: 14 * u,
        height: 7 * u,
        padding: `${0.6 * u}px ${0.8 * u}px`,
        overflow: "hidden",
        transform: `perspective(${60 * u}px) rotateX(30deg) rotate(-3deg)`,
        transformOrigin: "50% 100%",
        background: "linear-gradient(170deg, #f4f9ee, #e3eedb 55%, #cddcc2)",
        borderRadius: 2,
        boxShadow: `0 ${0.5 * u}px ${1 * u}px rgba(0,0,0,.55), inset 0 0 ${0.5 * u}px rgba(20,60,30,.12)`,
        color: "#1f3326",
      }}
    >
      {/* Vertical text turned half way round: letters face the other way and
          the lines start on the left (works everywhere, unlike "sideways-lr"). */}
      <div style={{ width: "100%", height: "100%", overflow: "hidden", writingMode: "vertical-rl", transform: "rotate(180deg)" }}>
        <span className="italic" style={{ fontSize: Math.max(8, 0.95 * u), lineHeight: 1.35 }}>
          “{text}”
        </span>
        <span className="uppercase" style={{ display: "block", marginRight: 0.5 * u, fontSize: Math.max(6, 0.65 * u), letterSpacing: "0.1em", opacity: 0.7 }}>
          — {author}
        </span>
      </div>
    </div>
  );
}

// These drawings only change with their size: memo keeps them from being
// redrawn every time the level re-renders (picking up / dropping a book).
export const ForestCrown = memo(ForestCrownDrawing);
export const ForestVines = memo(ForestVinesDrawing);
export const ForestPilaster = memo(ForestPilasterDrawing);
