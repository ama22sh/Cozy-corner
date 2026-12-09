/**
 * Faint, colourful old books scattered across a page's background, mostly
 * around the edges so the middle stays calm for the content. Leather covers
 * with gold tooling and an emblem, plus a few stacks seen from the spine.
 * Purely decorative: fixed behind the page, never takes clicks.
 */
type Emblem = "compass" | "tree" | "moon" | "sun" | "diamond" | "none";
type Cover = { kind: "cover"; x: number; y: number; w: number; rot: number; color: string; emblem: Emblem; o: number; blur?: number };
type Stack = { kind: "stack"; x: number; y: number; w: number; rot: number; colors: string[]; o: number; blur?: number };

/* Positions in % of the screen (x, y = centre), width in vmin. */
const BOOKS: (Cover | Stack)[] = [
  { kind: "cover", x: 7, y: 30, w: 15, rot: -14, color: "#7a2a1e", emblem: "none", o: 0.42 },
  { kind: "cover", x: 9, y: 80, w: 15, rot: 16, color: "#24407a", emblem: "compass", o: 0.45 },
  { kind: "cover", x: 23, y: 6, w: 12, rot: -18, color: "#2c4a6e", emblem: "diamond", o: 0.3 },
  { kind: "stack", x: 3, y: 4, w: 9, rot: 20, colors: ["#5e3a1e", "#3d4f2a", "#6b2a24"], o: 0.3 },
  { kind: "stack", x: 2, y: 60, w: 6, rot: -20, colors: ["#4a2c18", "#6b3b1f"], o: 0.22, blur: 1 },
  { kind: "cover", x: 53, y: 6, w: 12, rot: 14, color: "#3a2f5e", emblem: "sun", o: 0.28 },
  { kind: "stack", x: 79, y: 10, w: 12, rot: 22, colors: ["#6b2a24", "#4a2c18", "#3a4f6e", "#5e3a1e"], o: 0.3 },
  { kind: "cover", x: 91, y: 34, w: 14, rot: 18, color: "#2f5a3a", emblem: "tree", o: 0.45 },
  { kind: "stack", x: 97, y: 58, w: 7, rot: -14, colors: ["#5c2e5a", "#6b2a24"], o: 0.28 },
  { kind: "cover", x: 87, y: 82, w: 15, rot: -16, color: "#4d2f73", emblem: "moon", o: 0.5 },
  { kind: "cover", x: 30, y: 75, w: 11, rot: 12, color: "#6b3b1f", emblem: "none", o: 0.16, blur: 2 },
  { kind: "cover", x: 62, y: 88, w: 12, rot: -10, color: "#7a2a1e", emblem: "diamond", o: 0.2, blur: 1.5 },
  { kind: "stack", x: 24, y: 58, w: 7, rot: -8, colors: ["#4a2c18", "#5e3a1e"], o: 0.14, blur: 2 },
  { kind: "cover", x: 72, y: 50, w: 9, rot: 26, color: "#1f5a5a", emblem: "compass", o: 0.12, blur: 2.5 },
];

const GOLD = "#c9a24a";

function EmblemArt({ kind }: { kind: Emblem }) {
  const s = { stroke: GOLD, fill: "none", strokeWidth: 1.6, strokeLinecap: "round" as const };
  switch (kind) {
    case "compass":
      return (
        <g {...s}>
          <path d="M60 46 L64 62 L60 78 L56 62 Z" fill={GOLD} fillOpacity=".55" />
          <path d="M44 62 L60 58 L76 62 L60 66 Z" fill={GOLD} fillOpacity=".55" />
          <path d="M49 51 L71 73 M71 51 L49 73" strokeWidth="1" />
          <circle cx="60" cy="62" r="10" strokeWidth="1" />
        </g>
      );
    case "tree":
      return (
        <g {...s}>
          <path d="M60 82 V58 M60 66 L50 58 M60 62 L70 54 M60 72 L52 66 M60 72 L68 68" />
          <circle cx="60" cy="52" r="15" strokeWidth="1.2" />
          <path d="M52 82 Q60 78 68 82" />
        </g>
      );
    case "moon":
      return (
        <g {...s}>
          <path d="M66 48 A16 16 0 1 0 66 76 A12 12 0 1 1 66 48 Z" fill={GOLD} fillOpacity=".6" />
          {[[40, 50], [74, 58], [46, 80], [78, 76], [36, 66]].map(([x, y], i) => (
            <path key={i} d={`M${x} ${y - 3} L${x + 1} ${y - 1} L${x + 3} ${y} L${x + 1} ${y + 1} L${x} ${y + 3} L${x - 1} ${y + 1} L${x - 3} ${y} L${x - 1} ${y - 1} Z`} fill={GOLD} stroke="none" />
          ))}
        </g>
      );
    case "sun":
      return (
        <g {...s}>
          <circle cx="60" cy="62" r="8" fill={GOLD} fillOpacity=".5" />
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i / 12) * Math.PI * 2;
            return <path key={i} d={`M${60 + Math.cos(a) * 12} ${62 + Math.sin(a) * 12} L${60 + Math.cos(a) * 18} ${62 + Math.sin(a) * 18}`} />;
          })}
        </g>
      );
    case "diamond":
      return (
        <g {...s}>
          <path d="M60 46 L72 62 L60 78 L48 62 Z" />
          <path d="M60 53 L66 62 L60 71 L54 62 Z" fill={GOLD} fillOpacity=".5" />
        </g>
      );
    default:
      return null;
  }
}

/** A closed book seen from above: spine on the left, pages along the bottom edge. */
function CoverArt({ color, emblem }: { color: string; emblem: Emblem }) {
  const corner = (x: number, y: number, sx: number, sy: number) => (
    <path d={`M${x} ${y + sy * 12} Q${x} ${y} ${x + sx * 12} ${y} M${x + sx * 4} ${y + sy * 4} l${sx * 4} ${sy * 4}`} stroke={GOLD} strokeWidth="1.1" fill="none" />
  );
  return (
    <svg viewBox="0 0 110 132" width="100%" style={{ display: "block", overflow: "visible" }}>
      {/* page block peeking out below and right */}
      <path d="M16 118 L104 118 L106 126 L18 126 Z" fill="#d8c49a" />
      <path d="M104 10 L108 14 L108 124 L104 118 Z" fill="#c9b38a" />
      {/* cover */}
      <rect x="8" y="6" width="96" height="114" rx="3" fill={color} />
      <rect x="8" y="6" width="96" height="114" rx="3" fill="url(#sbShade)" />
      {/* spine with raised bands */}
      <rect x="0" y="4" width="16" height="120" rx="4" fill={color} />
      <rect x="0" y="4" width="16" height="120" rx="4" fill="rgba(0,0,0,.35)" />
      {[22, 46, 70, 94, 112].map((y) => (
        <rect key={y} x="1" y={y} width="14" height="4" rx="2" fill="rgba(255,220,150,.25)" />
      ))}
      {/* gold frame with corner flourishes */}
      <rect x="22" y="16" width="74" height="94" rx="2" fill="none" stroke={GOLD} strokeWidth="1.2" />
      {corner(26, 20, 1, 1)}
      {corner(92, 20, -1, 1)}
      {corner(26, 106, 1, -1)}
      {corner(92, 106, -1, -1)}
      <EmblemArt kind={emblem} />
    </svg>
  );
}

/** A few books lying on their side, seen from the spine. */
function StackArt({ colors }: { colors: string[] }) {
  const h = 20;
  return (
    <svg viewBox={`0 0 110 ${colors.length * h + 4}`} width="100%" style={{ display: "block" }}>
      {colors.map((c, i) => {
        const y = i * h + 2, inset = (i % 2) * 6;
        return (
          <g key={i}>
            <rect x={inset} y={y} width={104 - inset} height={h - 2} rx="4" fill={c} />
            <rect x={inset} y={y} width={104 - inset} height={h - 2} rx="4" fill="url(#sbShade)" />
            {[18, 80].map((x) => (
              <rect key={x} x={inset + x} y={y + 1} width="3" height={h - 4} fill="rgba(255,220,150,.3)" />
            ))}
            <rect x={inset + 34} y={y + 6} width="30" height="5" rx="1" fill="none" stroke={GOLD} strokeWidth=".8" />
          </g>
        );
      })}
    </svg>
  );
}

export function ScatteredBooks() {
  return (
    <div aria-hidden className="fixed inset-0 z-0 pointer-events-none overflow-hidden" data-testid="scattered-books">
      {/* shared soft shading for leather */}
      <svg width="0" height="0" style={{ position: "absolute" }}>
        <defs>
          <radialGradient id="sbShade" cx="0.35" cy="0.3" r="0.9">
            <stop offset="0" stopColor="#fff" stopOpacity=".14" />
            <stop offset="1" stopColor="#000" stopOpacity=".45" />
          </radialGradient>
        </defs>
      </svg>
      {BOOKS.map((b, i) => (
        <div
          key={i}
          className="absolute"
          style={{
            left: `${b.x}%`,
            top: `${b.y}%`,
            width: `${b.w}vmin`,
            transform: `translate(-50%, -50%) rotate(${b.rot}deg)`,
            opacity: b.o,
            filter: `${b.blur ? `blur(${b.blur}px) ` : ""}drop-shadow(0 6px 10px rgba(0,0,0,.6))`,
          }}
        >
          {b.kind === "cover" ? <CoverArt color={b.color} emblem={b.emblem} /> : <StackArt colors={b.colors} />}
        </div>
      ))}
      {/* keep the middle calm: darken the centre slightly */}
      <div className="absolute inset-0" style={{ background: "radial-gradient(ellipse 55% 60% at 50% 50%, hsl(var(--background) / .55), transparent 75%)" }} />
    </div>
  );
}
