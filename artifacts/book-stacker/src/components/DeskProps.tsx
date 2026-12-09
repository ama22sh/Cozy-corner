/**
 * Desk props players unlock with level progress and set out in Decorations
 * (lib/decor.ts), three per theme: Classic Wood (teapot, desk globe, sleeping
 * cat), Ocean Blue (ship in a bottle, conch shell, lighthouse) and Forest
 * Green (sleepy owl, hedgehog, bird's nest).
 * Sizes are in `u` like the other props (see GameBackground).
 */
import { useId } from "react";

type U = { u: number };

/** Round ceramic teapot with a gilt band, a curved spout and gentle steam. */
export function Teapot({ u }: U) {
  const id = useId().replace(/:/g, "");
  return (
    <svg width={13 * u} height={12 * u} viewBox="0 0 130 120" style={{ overflow: "visible", display: "block" }}>
      <defs>
        <radialGradient id={`pot-${id}`} cx=".38" cy=".35" r=".75">
          <stop offset="0" stopColor="#fbf5ea" />
          <stop offset=".55" stopColor="#e9dcc6" />
          <stop offset="1" stopColor="#b9a487" />
        </radialGradient>
      </defs>
      <g fill="none" stroke="rgba(255,245,230,.5)" strokeWidth="2.5" strokeLinecap="round">
        <path className="cozy-steam" style={{ animationDelay: ".4s" }} d="M24 28 C18 18 30 12 24 2" />
        <path className="cozy-steam" style={{ animationDelay: "2s" }} d="M32 30 C27 20 37 14 32 4" />
      </g>
      <ellipse cx="66" cy="116" rx="46" ry="4" fill="rgba(0,0,0,.45)" />
      {/* spout */}
      <path d="M30 78 C18 70 14 52 22 34 L30 36 C26 50 30 62 40 68 Z" fill={`url(#pot-${id})`} stroke="#8a7458" strokeWidth="1.2" />
      {/* handle */}
      <path d="M100 56 C124 54 124 92 100 92" stroke="#8a7458" strokeWidth="9" fill="none" strokeLinecap="round" />
      <path d="M100 56 C120 56 120 90 100 90" stroke="#efe4d0" strokeWidth="5" fill="none" strokeLinecap="round" />
      {/* body */}
      <ellipse cx="66" cy="80" rx="40" ry="34" fill={`url(#pot-${id})`} stroke="#8a7458" strokeWidth="1.2" />
      <path d="M28 78 Q66 90 104 78" stroke="#c49a4a" strokeWidth="3" fill="none" />
      <path d="M30 86 Q66 98 102 86" stroke="#2f5a7a" strokeWidth="1.6" fill="none" opacity=".7" />
      {/* painted flower */}
      <g transform="translate(66 72)">
        {[0, 72, 144, 216, 288].map((a) => (
          <ellipse key={a} cx="0" cy="-6" rx="3.2" ry="6" fill="#4a79a8" opacity=".85" transform={`rotate(${a})`} />
        ))}
        <circle r="3" fill="#c49a4a" />
      </g>
      {/* lid */}
      <ellipse cx="66" cy="48" rx="24" ry="6" fill="#e9dcc6" stroke="#8a7458" strokeWidth="1.2" />
      <path d="M48 48 Q66 30 84 48" fill={`url(#pot-${id})`} stroke="#8a7458" strokeWidth="1.2" />
      <circle cx="66" cy="34" r="5" fill="#c49a4a" stroke="#8a6a2e" strokeWidth="1" />
      <ellipse cx="50" cy="68" rx="8" ry="14" fill="#fff" opacity=".35" transform="rotate(-20 50 68)" />
    </svg>
  );
}

/** Antique desk globe on a brass meridian and a wooden foot. */
export function DeskGlobe({ u }: U) {
  const id = useId().replace(/:/g, "");
  return (
    <svg width={11 * u} height={16 * u} viewBox="0 0 110 160" style={{ overflow: "visible", display: "block" }}>
      <defs>
        <radialGradient id={`sea-${id}`} cx=".35" cy=".3" r=".8">
          <stop offset="0" stopColor="#d9c99a" />
          <stop offset=".6" stopColor="#b8a26a" />
          <stop offset="1" stopColor="#7d6838" />
        </radialGradient>
        <linearGradient id={`brass-${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#6b4a1c" />
          <stop offset=".5" stopColor="#d9b36a" />
          <stop offset="1" stopColor="#7a5520" />
        </linearGradient>
      </defs>
      <ellipse cx="55" cy="156" rx="34" ry="4" fill="rgba(0,0,0,.45)" />
      {/* foot */}
      <path d="M30 154 Q55 138 80 154 Z" fill="#4a2c14" />
      <rect x="51" y="118" width="8" height="26" fill={`url(#brass-${id})`} />
      {/* globe */}
      <circle cx="55" cy="66" r="44" fill={`url(#sea-${id})`} stroke="#5a4520" strokeWidth="1.2" />
      <g fill="#6f7f4a" opacity=".85">
        <path d="M30 44 C38 36 52 38 54 48 C56 58 46 60 44 70 C42 78 32 78 30 68 C28 60 24 52 30 44 Z" />
        <path d="M64 34 C74 30 86 38 88 50 C90 60 82 62 76 58 C70 54 62 46 64 34 Z" />
        <path d="M62 78 C70 74 80 80 78 92 C76 102 66 104 62 96 C58 90 56 82 62 78 Z" />
      </g>
      <g stroke="#5a4520" strokeWidth=".7" fill="none" opacity=".45">
        <ellipse cx="55" cy="66" rx="44" ry="14" />
        <ellipse cx="55" cy="66" rx="18" ry="44" />
        <path d="M11 66 H99" />
      </g>
      {/* brass meridian ring */}
      <path d="M55 16 A50 50 0 0 1 55 116" stroke={`url(#brass-${id})`} strokeWidth="6" fill="none" transform="rotate(-20 55 66)" />
      <ellipse cx="38" cy="46" rx="12" ry="7" fill="#fff" opacity=".3" transform="rotate(-30 38 46)" />
    </svg>
  );
}

/** A ginger cat curled up asleep, tail around its nose, breathing slowly. */
export function SleepingCat({ u }: U) {
  return (
    <svg width={16 * u} height={9 * u} viewBox="0 0 160 90" style={{ overflow: "visible", display: "block" }}>
      <ellipse cx="80" cy="86" rx="66" ry="5" fill="rgba(0,0,0,.45)" />
      <g className="cat-breathe" style={{ transformBox: "fill-box", transformOrigin: "50% 100%" }}>
        {/* body */}
        <path d="M20 84 C14 52 46 26 86 28 C126 30 148 56 142 84 Z" fill="#d98a3d" />
        {/* stripes */}
        <g stroke="#b5672a" strokeWidth="5" strokeLinecap="round" fill="none">
          <path d="M70 32 C66 44 68 54 74 62" />
          <path d="M92 31 C92 44 96 54 104 60" />
          <path d="M112 38 C114 50 120 58 128 62" />
        </g>
        {/* tail curled to the front */}
        <path d="M140 80 C150 92 70 96 44 84" stroke="#c97a33" strokeWidth="12" fill="none" strokeLinecap="round" />
        <path d="M60 86 C52 85 46 84 42 82" stroke="#f3d6b0" strokeWidth="10" fill="none" strokeLinecap="round" />
        {/* head resting on the paws */}
        <path d="M18 84 C10 70 16 50 36 48 C56 46 64 62 60 84 Z" fill="#e39a4e" />
        <path d="M22 54 L20 36 L34 48 Z" fill="#e39a4e" />
        <path d="M46 48 L54 34 L56 52 Z" fill="#e39a4e" />
        <path d="M23 50 L22 41 L30 48 Z" fill="#f2b8a0" />
        <path d="M49 49 L53 41 L54 51 Z" fill="#f2b8a0" />
        {/* closed eyes, nose, whiskers */}
        <path d="M28 66 Q32 69 36 66 M44 66 Q48 69 52 66" stroke="#4a2a12" strokeWidth="2" fill="none" strokeLinecap="round" />
        <path d="M38 72 L42 72 L40 75 Z" fill="#c86a6a" />
        <path d="M30 74 L14 72 M30 77 L15 79 M50 74 L64 72 M50 77 L63 79" stroke="#f6e6d0" strokeWidth="1" opacity=".8" />
        {/* paws */}
        <ellipse cx="32" cy="84" rx="9" ry="4" fill="#f3d6b0" />
        <ellipse cx="50" cy="84" rx="9" ry="4" fill="#f3d6b0" />
      </g>
      {/* little z's */}
      <g fill="#f6e6d0" opacity=".75" fontFamily="Georgia, serif" fontStyle="italic">
        <text className="cozy-steam" style={{ animationDelay: "0s" }} x="58" y="36" fontSize="12">z</text>
        <text className="cozy-steam" style={{ animationDelay: "1.6s" }} x="66" y="24" fontSize="9">z</text>
      </g>
    </svg>
  );
}

/* ───────────────────────── Ocean Blue props ───────────────────────── */

/** A little sailing ship inside a glass bottle, lying on a wooden cradle. */
export function ShipInBottle({ u }: U) {
  const id = useId().replace(/:/g, "");
  return (
    <svg width={16 * u} height={8 * u} viewBox="0 0 160 80" style={{ overflow: "visible", display: "block" }}>
      <defs>
        <linearGradient id={`glass-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e8f4fb" stopOpacity=".45" />
          <stop offset=".5" stopColor="#a9d3e8" stopOpacity=".18" />
          <stop offset="1" stopColor="#3f7a9a" stopOpacity=".35" />
        </linearGradient>
      </defs>
      <ellipse cx="78" cy="77" rx="62" ry="3.5" fill="rgba(0,0,0,.45)" />
      {/* cradle */}
      <path d="M34 74 L42 56 H52 L48 74 Z M104 74 L108 56 H118 L126 74 Z" fill="#6b4426" />
      {/* sea and ship inside */}
      <path d="M22 54 Q50 48 78 54 T132 54 L132 62 Q78 66 22 62 Z" fill="#2c6aa6" opacity=".9" />
      <path d="M58 52 H100 L94 58 H64 Z" fill="#5a3519" />
      <path d="M78 22 V52 M66 30 V52" stroke="#3a2412" strokeWidth="1.6" />
      <path d="M80 24 L96 46 H80 Z M68 32 L78 46 H68 Z" fill="#f4efe2" />
      <path d="M78 20 L86 23 L78 26 Z" fill="#c0392b" />
      {/* bottle */}
      <path
        d="M18 34 Q18 26 26 26 H118 Q128 26 132 34 L138 38 H150 V54 H138 L132 58 Q128 66 118 66 H26 Q18 66 18 58 Z"
        fill={`url(#glass-${id})`}
        stroke="#d4ecf6"
        strokeOpacity=".8"
        strokeWidth="1.4"
      />
      <rect x="148" y="36" width="9" height="20" rx="2" fill="#a0723f" />
      <path d="M26 31 H112" stroke="#fff" strokeOpacity=".55" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

/** A pink-and-cream conch shell. */
export function ConchShell({ u }: U) {
  return (
    <svg width={11 * u} height={8 * u} viewBox="0 0 110 80" style={{ overflow: "visible", display: "block" }}>
      <ellipse cx="55" cy="77" rx="44" ry="3.5" fill="rgba(0,0,0,.45)" />
      <path
        d="M10 60 C6 40 26 18 54 16 C74 15 90 24 100 34 C92 36 86 40 84 46 C96 50 102 58 98 70 C80 76 40 78 18 72 C14 70 11 66 10 60 Z"
        fill="#f3d9c4"
        stroke="#b98a6c"
        strokeWidth="1.2"
      />
      {[0, 1, 2, 3].map((i) => (
        <path
          key={i}
          d={`M${22 + i * 14} ${66 - i * 2} C${30 + i * 14} ${50 - i * 6} ${40 + i * 12} ${34 - i * 3} ${54 + i * 10} ${24 + i * 2}`}
          stroke="#c99a7c"
          strokeWidth="1.6"
          fill="none"
          opacity=".75"
        />
      ))}
      <path d="M84 46 C78 54 70 60 58 64 C72 68 88 66 98 70 C102 58 96 50 84 46 Z" fill="#e9a3a0" />
      <path d="M60 22 L66 14 M74 24 L82 16 M46 22 L48 13" stroke="#b98a6c" strokeWidth="2" strokeLinecap="round" />
      <ellipse cx="34" cy="40" rx="10" ry="5" fill="#fff" opacity=".4" transform="rotate(-25 34 40)" />
    </svg>
  );
}

/** A small red-and-white lighthouse on a rock, its lamp softly glowing. */
export function Lighthouse({ u }: U) {
  return (
    <svg width={7 * u} height={16 * u} viewBox="0 0 70 160" style={{ overflow: "visible", display: "block" }}>
      <ellipse cx="35" cy="157" rx="30" ry="3.5" fill="rgba(0,0,0,.45)" />
      <path d="M6 156 C8 142 20 136 35 138 C52 136 64 144 64 156 Z" fill="#5f6b78" />
      {/* tower with two red bands */}
      <path d="M20 140 L26 46 H44 L50 140 Z" fill="#f4efe2" />
      <path d="M21.3 120 L22.6 100 H47.4 L48.7 120 Z" fill="#c0392b" />
      <path d="M23.9 80 L25.2 60 H44.8 L46.1 80 Z" fill="#c0392b" />
      <rect x="30" y="122" width="10" height="16" rx="5" fill="#3a2a1a" />
      {/* gallery and lamp room */}
      <rect x="20" y="40" width="30" height="6" rx="1" fill="#2b2b33" />
      <rect x="26" y="22" width="18" height="18" rx="2" fill="#fff3b0" opacity=".95" className="cozy-glow" />
      <path d="M26 22 V40 M35 22 V40 M44 22 V40" stroke="#2b2b33" strokeWidth="1.5" />
      <path d="M22 22 L35 8 L48 22 Z" fill="#c0392b" />
      <circle cx="35" cy="31" r="16" fill="#fff6c8" opacity=".25" />
    </svg>
  );
}

/* ───────────────────────── Forest Green props ───────────────────────── */

/** A round little owl dozing on a branch stub. */
export function SleepyOwl({ u }: U) {
  return (
    <svg width={8 * u} height={11 * u} viewBox="0 0 80 110" style={{ overflow: "visible", display: "block" }}>
      <ellipse cx="40" cy="107" rx="32" ry="3.5" fill="rgba(0,0,0,.45)" />
      <rect x="6" y="94" width="68" height="12" rx="6" fill="#5a3b20" />
      <path d="M10 98 H70" stroke="#3a2412" strokeWidth="1.2" opacity=".6" />
      <g className="cat-breathe" style={{ transformBox: "fill-box", transformOrigin: "50% 100%" }}>
        {/* body and wings */}
        <ellipse cx="40" cy="62" rx="28" ry="34" fill="#8a6a46" />
        <path d="M14 58 C10 74 16 90 26 94 C22 80 20 68 22 56 Z M66 58 C70 74 64 90 54 94 C58 80 60 68 58 56 Z" fill="#6b4f31" />
        <ellipse cx="40" cy="72" rx="16" ry="20" fill="#d8c09a" />
        {[0, 1, 2].flatMap((r) =>
          [-1, 0, 1].map((c) => (
            <path key={`${r}${c}`} d={`M${36 + c * 8} ${62 + r * 9} q4 4 8 0`} stroke="#a88a62" strokeWidth="1.2" fill="none" />
          )),
        )}
        {/* face */}
        <path d="M16 34 L22 22 L30 32 Z M64 34 L58 22 L50 32 Z" fill="#6b4f31" />
        <circle cx="29" cy="44" r="10" fill="#efe0c2" />
        <circle cx="51" cy="44" r="10" fill="#efe0c2" />
        <path d="M23 45 Q29 49 35 45 M45 45 Q51 49 57 45" stroke="#3a2412" strokeWidth="2" fill="none" strokeLinecap="round" />
        <path d="M37 50 L43 50 L40 56 Z" fill="#d9a03a" />
        <path d="M30 94 l-3 6 M34 94 l0 6 M46 94 l0 6 M50 94 l3 6" stroke="#d9a03a" strokeWidth="2" strokeLinecap="round" />
      </g>
      <g fill="#e9f3dc" opacity=".75" fontFamily="Georgia, serif" fontStyle="italic">
        <text className="cozy-steam" x="62" y="26" fontSize="11">
          z
        </text>
      </g>
    </svg>
  );
}

/** A curled-up hedgehog with a little leaf caught on its spines. */
export function Hedgehog({ u }: U) {
  const spines = Array.from({ length: 15 }, (_, i) => {
    const a = Math.PI * (0.95 - (i / 14) * 0.95);
    return { x: 62 + Math.cos(a) * 40, y: 62 - Math.sin(a) * 34, a: (a * 180) / Math.PI };
  });
  return (
    <svg width={12 * u} height={8 * u} viewBox="0 0 120 80" style={{ overflow: "visible", display: "block" }}>
      <ellipse cx="62" cy="77" rx="50" ry="3.5" fill="rgba(0,0,0,.45)" />
      {spines.map((s, i) => (
        <path key={i} d="M0 -6 L16 0 L0 6 Z" fill={i % 2 ? "#5a4028" : "#7a5a3a"} transform={`translate(${s.x} ${s.y}) rotate(${-s.a})`} />
      ))}
      <path d="M22 74 C20 44 44 26 70 28 C96 30 108 50 104 74 Z" fill="#6b4c2e" />
      {/* face */}
      <path d="M22 74 C14 72 6 64 8 56 C12 52 20 52 28 56 C30 62 28 70 22 74 Z" fill="#e3c9a2" />
      <circle cx="8" cy="57" r="3" fill="#2b1a0c" />
      <circle cx="18" cy="60" r="1.8" fill="#2b1a0c" />
      <path d="M26 56 Q30 52 34 56" stroke="#a88a62" strokeWidth="1.5" fill="none" />
      <ellipse cx="34" cy="76" rx="6" ry="3" fill="#e3c9a2" />
      <ellipse cx="88" cy="76" rx="6" ry="3" fill="#e3c9a2" />
      <path d="M76 26 C70 18 74 8 84 6 C88 14 86 22 76 26 Z" fill="#d9822b" />
      <path d="M76 26 L84 8" stroke="#8a4a14" strokeWidth="1" />
    </svg>
  );
}

/** A woven twig nest with three speckled blue eggs. */
export function BirdNest({ u }: U) {
  return (
    <svg width={12 * u} height={7 * u} viewBox="0 0 120 70" style={{ overflow: "visible", display: "block" }}>
      <ellipse cx="60" cy="67" rx="52" ry="3.5" fill="rgba(0,0,0,.45)" />
      {[38, 60, 82].map((x, i) => {
        const y = i === 1 ? 26 : 30;
        return (
          <g key={x}>
            <ellipse cx={x} cy={y} rx="11" ry="14" fill="#b9dce6" />
            <circle cx={x - 3} cy={y - 4} r="1.4" fill="#6f8f9a" />
            <circle cx={x + 4} cy={y + 2} r="1.1" fill="#6f8f9a" />
            <ellipse cx={x - 4} cy={y - 6} rx="3" ry="5" fill="#fff" opacity=".45" />
          </g>
        );
      })}
      <path d="M8 34 C10 58 30 66 60 66 C90 66 110 58 112 34 C96 42 24 42 8 34 Z" fill="#8a6238" />
      <g stroke="#5a3b20" strokeWidth="1.6" fill="none" strokeLinecap="round">
        <path d="M10 38 C40 48 80 48 110 38" />
        <path d="M14 46 C44 56 76 56 106 46" />
        <path d="M22 56 C46 62 74 62 98 56" />
        <path d="M6 34 L20 40 M114 34 L100 40 M30 30 L40 44 M90 30 L80 44" />
      </g>
      <g stroke="#b88a52" strokeWidth="1" fill="none" opacity=".8">
        <path d="M16 42 C40 50 82 50 104 42" />
        <path d="M28 54 C50 60 72 60 94 54" />
      </g>
      <path d="M100 30 C108 24 116 26 118 32" stroke="#3f8558" strokeWidth="2" fill="none" />
      <path d="M112 26 C116 20 120 22 120 26 C118 28 114 28 112 26 Z" fill="#4e9777" />
    </svg>
  );
}
