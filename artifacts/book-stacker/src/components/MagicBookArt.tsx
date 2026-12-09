/**
 * The Magical Book, drawn in SVG: deep violet leather, gold filigree frame
 * and corners, a gold medallion holding a glowing jewel, gilded page edges
 * and a gold clasp. A slow light sweeps over the cover, a soft aura breathes
 * behind it and little stars twinkle around it (`animated`).
 */
import { useId } from "react";


/** Leather, glow and jewel colours for each legendary book. */
export type BookVariant = "magic" | "themes" | "power";
const PALETTES: Record<BookVariant, {
  aura: [string, string]; leather: [string, string, string]; sheen: string;
  gem: [string, string, string]; gemGlow: [string, string]; dark: string; title: string; label: string;
}> = {
  magic: { aura: ["#b77cff", "#6a2cff"], leather: ["#4a1c7a", "#2a0d4d", "#14052a"], sheen: "#c9a2ff", gem: ["#9ff3ff", "#2f8cff", "#2a1a8a"], gemGlow: ["#bdf6ff", "#5aa8ff"], dark: "#1b0636", title: "ARCANUM", label: "Magical Book" },
  themes: { aura: ["#6ff0c8", "#ff6fd0"], leather: ["#17705c", "#0b4438", "#05221c"], sheen: "#9ff0d8", gem: ["#ffe08a", "#ff6fb5", "#5a2ab0"], gemGlow: ["#ffd6f2", "#ff8ad0"], dark: "#052a22", title: "CHROMA", label: "Book of Themes" },
  power: { aura: ["#ff9a4a", "#ff3a2a"], leather: ["#8a1f2a", "#550e17", "#2a050a"], sheen: "#ffb0a0", gem: ["#fff0a0", "#ff9a2f", "#8a2a0a"], gemGlow: ["#ffe7a8", "#ff9a3a"], dark: "#2a0610", title: "VIGOR", label: "Book of Power" },
};

type Props = { size?: number; animated?: boolean; className?: string; variant?: BookVariant };

export function MagicBookArt({ size = 160, animated = true, className, variant = "magic" }: Props) {
  const P = PALETTES[variant];
  const raw = useId().replace(/[^a-zA-Z0-9]/g, "");
  const id = (n: string) => `mb${raw}${n}`;
  const url = (n: string) => `url(#${id(n)})`;
  const anim = animated ? "" : " mb-still";

  // One ornate gold corner flourish (top-left); the others are mirrored.
  const corner = (
    <g fill="none" stroke={url("gold")} strokeWidth="2.2" strokeLinecap="round">
      <path d="M44 34 Q44 44 54 44" />
      <path d="M40 30 C40 52 50 58 66 58 C58 52 56 46 60 40" />
      <path d="M40 30 C62 30 68 40 68 56 C62 48 56 46 50 50" />
      <circle cx="40" cy="30" r="3.4" fill={url("gold")} stroke="none" />
      <path d="M58 30 q6 -4 12 0" />
      <path d="M40 48 q-4 6 0 12" />
    </g>
  );

  return (
    <svg
      viewBox="0 0 240 260"
      width={size}
      height={(size * 260) / 240}
      className={`magic-book${anim} ${className ?? ""}`}
      role="img"
      aria-label={P.label}
    >
      <defs>
        <radialGradient id={id("aura")} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffd77a" stopOpacity=".55" />
          <stop offset="45%" stopColor={P.aura[0]} stopOpacity=".28" />
          <stop offset="100%" stopColor={P.aura[1]} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id("leather")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={P.leather[0]} />
          <stop offset="50%" stopColor={P.leather[1]} />
          <stop offset="100%" stopColor={P.leather[2]} />
        </linearGradient>
        <radialGradient id={id("sheen")} cx="35%" cy="25%" r="70%">
          <stop offset="0%" stopColor={P.sheen} stopOpacity=".35" />
          <stop offset="100%" stopColor={P.sheen} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id("gold")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff3c4" />
          <stop offset="30%" stopColor="#f2c14e" />
          <stop offset="60%" stopColor="#b9822a" />
          <stop offset="85%" stopColor="#f7d77c" />
          <stop offset="100%" stopColor="#a06a1c" />
        </linearGradient>
        <linearGradient id={id("pages")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff1c2" />
          <stop offset="100%" stopColor="#d9a842" />
        </linearGradient>
        <radialGradient id={id("gem")} cx="38%" cy="32%" r="70%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="22%" stopColor={P.gem[0]} />
          <stop offset="60%" stopColor={P.gem[1]} />
          <stop offset="100%" stopColor={P.gem[2]} />
        </radialGradient>
        <radialGradient id={id("gemGlow")} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={P.gemGlow[0]} stopOpacity=".9" />
          <stop offset="100%" stopColor={P.gemGlow[1]} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id("shine")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#fff" stopOpacity="0" />
          <stop offset="50%" stopColor="#fff" stopOpacity=".38" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id={id("cover")}>
          <rect x="30" y="20" width="176" height="214" rx="10" />
        </clipPath>
        <filter id={id("soft")} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="3" />
        </filter>
      </defs>

      {/* Aura */}
      <ellipse className="mb-aura" cx="120" cy="128" rx="118" ry="128" fill={url("aura")} />

      {/* Shadow under the book */}
      <ellipse cx="124" cy="246" rx="86" ry="9" fill="#000" opacity=".35" filter={url("soft")} />

      {/* Gilded page block, peeking out right and bottom */}
      <rect x="44" y="28" width="172" height="212" rx="8" fill={url("pages")} />
      {Array.from({ length: 9 }, (_, i) => (
        <line key={i} x1="208" x2="214" y1={40 + i * 22} y2={40 + i * 22} stroke="#b8862e" strokeWidth=".8" opacity=".6" />
      ))}
      <line x1="56" x2="206" y1="236" y2="236" stroke="#b8862e" strokeWidth=".8" opacity=".6" />

      {/* Cover */}
      <rect x="30" y="20" width="176" height="214" rx="10" fill={url("leather")} />
      <rect x="30" y="20" width="176" height="214" rx="10" fill={url("sheen")} />
      {/* Spine edge with gold bands */}
      <rect x="30" y="20" width="18" height="214" rx="8" fill={P.dark} opacity=".75" />
      {[44, 92, 164, 212].map((y) => (
        <rect key={y} x="30" y={y} width="18" height="4" fill={url("gold")} />
      ))}

      {/* Double gold frame */}
      <rect x="58" y="34" width="136" height="186" rx="6" fill="none" stroke={url("gold")} strokeWidth="2.4" />
      <rect x="64" y="40" width="124" height="174" rx="4" fill="none" stroke={url("gold")} strokeWidth="1" opacity=".75" />

      {/* Corner flourishes */}
      <g transform="translate(18 4)">{corner}</g>
      <g transform="translate(234 4) scale(-1 1)">{corner}</g>
      <g transform="translate(18 250) scale(1 -1)">{corner}</g>
      <g transform="translate(234 250) scale(-1 -1)">{corner}</g>

      {/* Medallion */}
      <g transform="translate(126 127)">
        <circle r="44" fill="none" stroke={url("gold")} strokeWidth="1.2" opacity=".7" strokeDasharray="2 4" />
        {/* eight-point star */}
        <path
          d="M0 -40 L9 -12 L28 -28 L12 -9 L40 0 L12 9 L28 28 L9 12 L0 40 L-9 12 L-28 28 L-12 9 L-40 0 L-12 -9 L-28 -28 L-9 -12 Z"
          fill={url("gold")}
          stroke="#7a4a10"
          strokeWidth=".8"
        />
        <circle r="19" fill={P.dark} stroke={url("gold")} strokeWidth="2.4" />
        <circle className="mb-gemglow" r="24" fill={url("gemGlow")} />
        <path d="M0 -14 L12 -4 L8 12 L-8 12 L-12 -4 Z" fill={url("gem")} stroke="#e8fbff" strokeWidth=".8" />
        <path d="M0 -14 L4 -4 L-4 -4 Z M-12 -4 L-4 -4 L-8 12 Z" fill="#fff" opacity=".35" />
        <circle cx="-4" cy="-6" r="2.2" fill="#fff" opacity=".9" />
      </g>

      {/* Title plate */}
      <rect x="86" y="190" width="80" height="16" rx="3" fill={P.dark} stroke={url("gold")} strokeWidth="1.4" />
      <text x="126" y="202" textAnchor="middle" fontFamily="Georgia, serif" fontSize="9.5" letterSpacing="1.6" fill={url("gold")}>
        {P.title}
      </text>
      <path d="M96 60 Q126 50 156 60" fill="none" stroke={url("gold")} strokeWidth="1.4" />
      <circle cx="126" cy="54" r="2.4" fill={url("gold")} />

      {/* Clasp */}
      <rect x="196" y="112" width="22" height="30" rx="5" fill={url("gold")} stroke="#7a4a10" strokeWidth="1" />
      <circle cx="207" cy="127" r="4.6" fill={url("gem")} stroke="#fff3c4" strokeWidth="1" />

      {/* Light sweep */}
      <g clipPath={url("cover")}>
        <rect className="mb-shine" x="-60" y="0" width="60" height="260" fill={url("shine")} transform="skewX(-18)" />
      </g>

      {/* Sparkles */}
      {[
        [20, 40, 1],
        [222, 58, 0.8],
        [14, 186, 0.7],
        [228, 200, 1],
        [120, 8, 0.75],
        [200, 18, 0.6],
      ].map(([x, y, s], i) => (
        <path
          key={i}
          className="mb-spark"
          style={{ animationDelay: `${i * 0.45}s` }}
          transform={`translate(${x} ${y}) scale(${s})`}
          d="M0 -9 C1 -2 2 -1 9 0 C2 1 1 2 0 9 C-1 2 -2 1 -9 0 C-2 -1 -1 -2 0 -9 Z"
          fill="#fff6d6"
        />
      ))}
    </svg>
  );
}
