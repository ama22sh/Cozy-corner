/**
 * Ocean Blue level backdrop (Settings → Colour theme → Ocean Blue).
 *
 *   OceanWall      – classic-blue wallpaper with a hosta-leaf print, chair
 *                    rail and navy panelled wainscoting
 *   PorcelainPlate – blue-and-white plate hung on the wall
 *   LeafVase       – porcelain vase of blue hosta leaves on the desk
 *
 * Palette: navy #08264A, classic blue #0F4C82, #1F5D96, #5A8CC4, sky #78B3E8.
 * Sizes are in `u` like the other props (see GameBackground).
 */
type U = { u: number };

/** One hosta leaf: broad heart shape with a midrib and curved side veins, base at (0,0), tip up. */
const LEAF = "M0 0 C-5 -2 -19 1 -19 -13 C-19 -25 -7 -31 0 -38 C7 -31 19 -25 19 -13 C19 1 5 -2 0 0 Z";
const VEINS = [
  "M0 -2 L0 -35",
  "M0 -8 C-7 -9 -12 -14 -14 -21",
  "M0 -16 C-6 -17 -10 -22 -11 -28",
  "M0 -8 C7 -9 12 -14 14 -21",
  "M0 -16 C6 -17 10 -22 11 -28",
];

export function leafSvg(x: number, y: number, rot: number, scale: number, fill: string, line: string, width = 1.1) {
  return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${scale})">
    <path d="M0 0 C1 5 3 9 6 13" stroke="${line}" stroke-width="${width}" fill="none"/>
    <path d="${LEAF}" fill="${fill}" stroke="${line}" stroke-width="${width}"/>
    ${VEINS.map((d) => `<path d="${d}" stroke="${line}" stroke-width="${width * 0.7}" fill="none"/>`).join("")}
  </g>`;
}

/** Wallpaper tile: a pair of leaves; drawn twice, offset, for a half-drop repeat. */
const LEAF_TILE = encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="90" height="110" viewBox="0 0 90 110">
  ${leafSvg(30, 66, -24, 1, "rgba(120,179,232,.10)", "rgba(156,200,240,.30)")}
  ${leafSvg(52, 70, 22, 0.72, "rgba(90,140,196,.10)", "rgba(156,200,240,.22)")}
  <circle cx="74" cy="22" r="1.3" fill="rgba(185,216,245,.35)"/>
  <circle cx="12" cy="96" r="1" fill="rgba(185,216,245,.3)"/>
</svg>`);

/** One wainscot panel: stile, raised panel with lit top-left bevel and shaded bottom-right. */
const PANEL_TILE = encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="160" height="220" viewBox="0 0 160 220" preserveAspectRatio="none">
  <rect width="160" height="220" fill="#0a2d55"/>
  <rect x="0" y="0" width="3" height="220" fill="rgba(0,0,0,.35)"/>
  <rect x="3" y="0" width="1.5" height="220" fill="rgba(185,216,245,.12)"/>
  <rect x="16" y="20" width="128" height="166" rx="3" fill="#0d3866"/>
  <path d="M16 186 V23 Q16 20 19 20 H144" stroke="rgba(185,216,245,.45)" stroke-width="2.5" fill="none"/>
  <path d="M144 20 V183 Q144 186 141 186 H16" stroke="rgba(0,0,0,.55)" stroke-width="2.5" fill="none"/>
  <rect x="30" y="34" width="100" height="138" rx="2" fill="#0f3f72"/>
  <path d="M30 172 V36 Q30 34 32 34 H130" stroke="rgba(0,0,0,.4)" stroke-width="1.5" fill="none"/>
  <path d="M130 34 V170 Q130 172 128 172 H30" stroke="rgba(185,216,245,.28)" stroke-width="1.5" fill="none"/>
  <rect x="0" y="198" width="160" height="22" fill="#071d3a"/>
  <rect x="0" y="198" width="160" height="2" fill="rgba(185,216,245,.25)"/>
</svg>`);

export function OceanWall({ u, desk }: U & { desk: number }) {
  const wainscot = 22 * u;
  const rail = 1.8 * u;
  return (
    <div className="absolute inset-0">
      {/* Wallpaper: navy at the far edge, brighter classic blue towards the lamp */}
      <div
        className="absolute inset-0"
        style={{
          backgroundColor: "#0b3560",
          backgroundImage: [
            "linear-gradient(180deg, rgba(0,0,0,.38), transparent 28%)",
            `url("data:image/svg+xml,${LEAF_TILE}")`,
            `url("data:image/svg+xml,${LEAF_TILE}")`,
            "repeating-linear-gradient(90deg, transparent 0 44px, rgba(185,216,245,.045) 44px 46px)",
            "linear-gradient(90deg, #08264a, #0f4c82 50%, #1f5d96)",
          ].join(", "),
          backgroundSize: "auto, 90px 110px, 90px 110px, auto, auto",
          backgroundPosition: "0 0, 0 0, 45px 55px, 0 0, 0 0",
        }}
      />
      {/* Panelled wainscoting below the chair rail */}
      <div
        className="absolute left-0 right-0"
        style={{
          bottom: desk,
          height: wainscot,
          backgroundImage: `url("data:image/svg+xml,${PANEL_TILE}")`,
          backgroundSize: `${16 * u}px ${wainscot}px`,
          backgroundRepeat: "repeat-x",
          backgroundPosition: "left bottom",
        }}
      />
      {/* Chair rail */}
      <div
        className="absolute left-0 right-0"
        style={{
          bottom: desk + wainscot,
          height: rail,
          background: "linear-gradient(180deg, #dcebfa, #8cc2f0 30%, #2c6aa6 65%, #0b3560)",
          boxShadow: `0 ${0.6 * u}px ${1.2 * u}px rgba(0,0,0,.5)`,
        }}
      />
    </div>
  );
}

/** Blue-and-white plate hung on a wire, a hosta leaf painted in the middle. */
export function PorcelainPlate({ u, size = 12 }: U & { size?: number }) {
  const w = size * u;
  const scallops = Array.from({ length: 18 }, (_, i) => {
    const a = (i / 18) * Math.PI * 2;
    return { x: 50 + Math.cos(a) * 42.5, y: 60 + Math.sin(a) * 42.5 };
  });
  return (
    <svg width={w} height={w * 1.1} viewBox="0 0 100 110" style={{ overflow: "visible", display: "block" }}>
      <defs>
        <radialGradient id="plateGlaze" cx=".38" cy=".34" r=".75">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset=".6" stopColor="#eef6fd" />
          <stop offset="1" stopColor="#c6ddf2" />
        </radialGradient>
      </defs>
      {/* wire + hook */}
      <path d="M50 4 L22 30 M50 4 L78 30" stroke="#5a8cc4" strokeWidth="1.4" fill="none" />
      <circle cx="50" cy="4" r="3" fill="#1f5d96" stroke="#071d3a" strokeWidth="1" />
      <circle cx="50" cy="60" r="47" fill="url(#plateGlaze)" stroke="#0b3560" strokeWidth="2" />
      {scallops.map((s, i) => (
        <circle key={i} cx={s.x} cy={s.y} r="2.6" fill="#0f4c82" />
      ))}
      <circle cx="50" cy="60" r="37" fill="none" stroke="#1f5d96" strokeWidth="1.6" />
      <circle cx="50" cy="60" r="33.5" fill="none" stroke="#5a8cc4" strokeWidth="0.8" strokeDasharray="2 2.4" />
      {/* painted leaves */}
      <g dangerouslySetInnerHTML={{
        __html:
          leafSvg(44, 80, -28, 0.78, "#1f5d96", "#dcebfa", 1.2) +
          leafSvg(57, 82, 30, 0.62, "#0f4c82", "#dcebfa", 1.2) +
          leafSvg(50, 84, 0, 0.5, "#5a8cc4", "#eef6fd", 1.2),
      }} />
      {/* glaze shine */}
      <ellipse cx="33" cy="40" rx="11" ry="5" fill="#fff" opacity=".55" transform="rotate(-35 33 40)" />
    </svg>
  );
}

/** Porcelain vase holding blue hosta leaves, like the reference photo. */
export function LeafVase({ u }: U) {
  const w = 13 * u;
  const h = 20 * u;
  return (
    <svg width={w} height={h} viewBox="0 0 65 100" style={{ overflow: "visible", display: "block" }}>
      <defs>
        <linearGradient id="vaseShade" x1="0" x2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity=".55" />
          <stop offset=".35" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="1" stopColor="#08264a" stopOpacity=".45" />
        </linearGradient>
      </defs>
      {/* hosta leaves */}
      <g dangerouslySetInnerHTML={{
        __html:
          leafSvg(26, 52, -42, 0.95, "#0f4c82", "#78b3e8") +
          leafSvg(40, 52, 40, 0.9, "#1f5d96", "#9cc8f0") +
          leafSvg(30, 50, -12, 1.05, "#2c6aa6", "#b9d8f5") +
          leafSvg(36, 50, 14, 0.85, "#5a8cc4", "#dcebfa") +
          leafSvg(33, 54, -70, 0.7, "#0b3560", "#5a8cc4") +
          leafSvg(34, 54, 72, 0.65, "#0b3560", "#5a8cc4"),
      }} />
      {/* vase body */}
      <path
        d="M24 50 H41 Q42 56 39 60 C52 64 56 74 52 86 Q49 95 41 98 H24 Q16 95 13 86 C9 74 13 64 26 60 Q23 56 24 50 Z"
        fill="#eef6fd"
        stroke="#0b3560"
        strokeWidth="1.2"
      />
      {/* painted bands and a leaf on the belly */}
      <path d="M24 52 H41" stroke="#0f4c82" strokeWidth="2.4" />
      <path d="M17 68 C26 65 39 65 48 68" stroke="#0f4c82" strokeWidth="2" fill="none" />
      <path d="M17 68 C26 71 39 71 48 68" stroke="#5a8cc4" strokeWidth="1" fill="none" />
      <path d="M19 92 H46" stroke="#0f4c82" strokeWidth="2.2" />
      <g dangerouslySetInnerHTML={{ __html: leafSvg(32.5, 89, 0, 0.42, "#1f5d96", "#eef6fd", 1.4) }} />
      <path
        d="M24 50 H41 Q42 56 39 60 C52 64 56 74 52 86 Q49 95 41 98 H24 Q16 95 13 86 C9 74 13 64 26 60 Q23 56 24 50 Z"
        fill="url(#vaseShade)"
      />
    </svg>
  );
}

/* ───────────── Replacements for the desk props (same sizes as CozyProps) ───────────── */

/** Book covers in the palette's blues, for the decorative stacks. */
const blue = (h: number, s: number, l: number, cream = false) => ({
  main: `hsl(${h} ${s}% ${l}%)`,
  dark: `hsl(${h} ${s}% ${Math.max(6, l - 12)}%)`,
  light: `hsl(${h} ${s}% ${l + 10}%)`,
  ...(cream ? { cream } : {}),
});
export const BLUE_LEATHER = {
  navy: blue(213, 75, 17),
  classic: blue(208, 79, 28),
  cobalt: blue(210, 62, 38),
  steel: blue(212, 32, 42),
  sky: blue(209, 58, 54),
  powder: blue(207, 55, 78, true),
};

/** Steel-blue lantern, switched off: dark glass, unlit candle, no glow. */
export function BlueLantern({ u }: U) {
  return (
    <svg width={7 * u} height={13 * u} viewBox="0 0 70 130" style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id="oceanMetal" x1="0" x2="1">
          <stop offset="0" stopColor="#071d3a" />
          <stop offset=".45" stopColor="#2c6aa6" />
          <stop offset=".6" stopColor="#5a8cc4" />
          <stop offset="1" stopColor="#08264a" />
        </linearGradient>
        <linearGradient id="oceanGlass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5a8cc4" stopOpacity=".45" />
          <stop offset=".5" stopColor="#0f4c82" stopOpacity=".35" />
          <stop offset="1" stopColor="#071d3a" stopOpacity=".7" />
        </linearGradient>
      </defs>
      <path d="M35 2 C24 2 22 14 26 18 M35 2 C46 2 48 14 44 18" stroke="#1f5d96" strokeWidth="3" fill="none" />
      <path d="M18 30 L28 16 H42 L52 30 Z" fill="url(#oceanMetal)" />
      <rect x="14" y="30" width="42" height="5" rx="2" fill="url(#oceanMetal)" />
      <rect x="17" y="35" width="36" height="72" rx="3" fill="url(#oceanGlass)" />
      {/* unlit candle with a bent black wick */}
      <rect x="30" y="80" width="10" height="24" rx="2" fill="#dcebfa" />
      <ellipse cx="35" cy="80" rx="5" ry="1.5" fill="#b9d8f5" />
      <path d="M35 80 C35 76 36 75 37 74" stroke="#111" strokeWidth="1.3" fill="none" />
      {/* reflections on the glass */}
      <path d="M21 40 V100" stroke="#dcebfa" strokeOpacity=".35" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M46 44 V70" stroke="#dcebfa" strokeOpacity=".2" strokeWidth="1.5" strokeLinecap="round" />
      <g fill="url(#oceanMetal)">
        <rect x="14" y="35" width="4" height="72" />
        <rect x="52" y="35" width="4" height="72" />
        <rect x="33" y="35" width="4" height="72" opacity=".55" />
      </g>
      <rect x="10" y="107" width="50" height="8" rx="2" fill="url(#oceanMetal)" />
      <rect x="6" y="115" width="58" height="9" rx="3" fill="url(#oceanMetal)" />
      <ellipse cx="35" cy="128" rx="32" ry="3" fill="rgba(0,0,0,.5)" />
    </svg>
  );
}

/** Blue pillar candle, not lit. */
export function BlueCandle({ u }: U) {
  return (
    <svg width={5 * u} height={9 * u} viewBox="0 0 50 90" style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id="oceanWax" x1="0" x2="1">
          <stop offset="0" stopColor="#1f5d96" />
          <stop offset=".45" stopColor="#78b3e8" />
          <stop offset="1" stopColor="#0f4c82" />
        </linearGradient>
      </defs>
      <ellipse cx="25" cy="88" rx="22" ry="3" fill="rgba(0,0,0,.5)" />
      <rect x="8" y="40" width="34" height="48" rx="3" fill="url(#oceanWax)" />
      <ellipse cx="25" cy="40" rx="17" ry="4.5" fill="#9cc8f0" />
      <path d="M12 42 C12 50 15 52 15 58" stroke="#b9d8f5" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M8 74 H42" stroke="#eef6fd" strokeWidth="2" opacity=".7" />
      <path d="M25 40 C25 36 26 35 27.5 34" stroke="#111" strokeWidth="1.6" fill="none" />
    </svg>
  );
}

/** Hosta in a glazed blue pot (same footprint as PottedPlant). */
export function BluePottedPlant({ u }: U) {
  return (
    <svg width={13 * u} height={18 * u} viewBox="0 0 100 140" style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id="oceanPot" x1="0" x2="1">
          <stop offset="0" stopColor="#08264a" />
          <stop offset=".4" stopColor="#1f5d96" />
          <stop offset=".7" stopColor="#5a8cc4" />
          <stop offset="1" stopColor="#0b3560" />
        </linearGradient>
      </defs>
      <g dangerouslySetInnerHTML={{
        __html:
          leafSvg(36, 76, -62, 1.05, "#0b3560", "#5a8cc4", 1.3) +
          leafSvg(64, 76, 60, 1.05, "#0f4c82", "#78b3e8", 1.3) +
          leafSvg(42, 76, -28, 1.3, "#1f5d96", "#9cc8f0", 1.3) +
          leafSvg(58, 76, 26, 1.25, "#2c6aa6", "#b9d8f5", 1.3) +
          leafSvg(50, 78, -2, 1.45, "#3f74ac", "#dcebfa", 1.3),
      }} />
      <ellipse cx="50" cy="139" rx="34" ry="3.5" fill="rgba(0,0,0,.45)" />
      <path d="M20 80 H80 L74 134 Q50 141 26 134 Z" fill="url(#oceanPot)" />
      <rect x="16" y="72" width="68" height="12" rx="4" fill="url(#oceanPot)" />
      <rect x="16" y="72" width="68" height="3" rx="1.5" fill="#dcebfa" opacity=".5" />
      {/* white painted wave band */}
      <path d="M23 100 q6 -6 12 0 t12 0 t12 0 t12 0 t6 -2" stroke="#eef6fd" strokeWidth="2.2" fill="none" opacity=".85" />
      <path d="M25 118 H75" stroke="#eef6fd" strokeWidth="1.4" opacity=".55" />
      <path d="M28 86 V128" stroke="#eef6fd" strokeWidth="4" opacity=".14" strokeLinecap="round" />
    </svg>
  );
}

/** Blue enamel mug with a white rim, tea steam and a painted leaf. */
export function BlueMug({ u }: U) {
  return (
    <svg width={10 * u} height={15 * u} viewBox="0 0 100 150" style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id="oceanMug" x1="0" x2="1">
          <stop offset="0" stopColor="#071d3a" />
          <stop offset=".35" stopColor="#1f5d96" />
          <stop offset=".6" stopColor="#0f4c82" />
          <stop offset="1" stopColor="#061830" />
        </linearGradient>
      </defs>
      <g fill="none" stroke="rgba(220,235,250,.55)" strokeWidth="3" strokeLinecap="round">
        <path className="cozy-steam" style={{ animationDelay: "0s" }} d="M38 60 C30 48 46 40 38 26 C32 16 42 8 40 0" />
        <path className="cozy-steam" style={{ animationDelay: "1.3s" }} d="M52 60 C46 46 60 38 52 24 C47 14 56 6 54 -2" />
        <path className="cozy-steam" style={{ animationDelay: "2.6s" }} d="M64 60 C58 50 70 42 64 30 C60 22 66 14 64 6" />
      </g>
      <ellipse cx="48" cy="147" rx="38" ry="3.5" fill="rgba(0,0,0,.55)" />
      <path d="M82 84 C102 84 102 122 80 124" stroke="#0b3560" strokeWidth="9" fill="none" />
      <path d="M82 84 C98 86 98 118 80 120" stroke="#5a8cc4" strokeWidth="2" fill="none" opacity=".6" />
      <path d="M12 66 H84 V132 Q84 146 70 146 H26 Q12 146 12 132 Z" fill="url(#oceanMug)" />
      <ellipse cx="48" cy="66" rx="36" ry="7" fill="#eef6fd" />
      <ellipse cx="48" cy="67" rx="31" ry="5" fill="#3a2a1a" />
      <g dangerouslySetInnerHTML={{ __html: leafSvg(48, 126, 0, 0.75, "#9cc8f0", "#eef6fd", 1.4) }} />
      <path d="M20 72 V128" stroke="rgba(220,235,250,.18)" strokeWidth="4" />
    </svg>
  );
}
