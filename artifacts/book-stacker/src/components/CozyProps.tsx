/**
 * Hand-drawn (SVG/CSS) props for the cozy reading-room backdrop.
 * Every size is given in `u`, the backdrop's scale unit in pixels, so the
 * whole scene keeps its proportions at any screen size.
 */
import { Spine, leatherFor, iconFor, type Leather } from "./Book";
import type { BookData } from "@/game/types";
import type { Quote } from "@/game/quotes";
import { useLayoutEffect, useRef, useState } from "react";

type U = { u: number };

/* ───────────────────────── Hanging sign ───────────────────────── */
/** Shown when no level quote is given. */
const DEFAULT_QUOTE: Quote = { text: "A room without books is like a body without a soul.", author: "Cicero" };

/**
 * The quote and its author, at the largest size that fits the sign's card:
 * starts big and shrinks step by step until nothing overflows.
 */
function FittedQuote({ u, quote }: { u: number; quote: Quote }) {
  const box = useRef<HTMLDivElement>(null);
  const [fs, setFs] = useState(1.7 * u);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    let size = 1.7 * u;
    el.style.fontSize = `${size}px`;
    while (size > 0.8 * u && (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)) {
      size *= 0.94;
      el.style.fontSize = `${size}px`;
    }
    setFs(size);
  }, [u, quote.text, quote.author]);
  return (
    <div
      ref={box}
      className="w-full flex-1 min-h-0 flex flex-col items-center justify-center overflow-hidden"
      style={{ fontSize: fs }}
    >
      <div style={{ fontStyle: "italic", lineHeight: 1.3, overflowWrap: "break-word" }}>“{quote.text}”</div>
      {/* ornament line, then the author below it */}
      <svg width="4.6em" height="1.05em" viewBox="0 0 70 16" style={{ marginTop: "0.4em", flexShrink: 0 }}>
        <path d="M2 8 H26 M44 8 H68" strokeWidth="1.4" style={{ stroke: "var(--sign-orn, #5b4026)" }} />
        <path d="M35 2 C31 6 31 10 35 14 C39 10 39 6 35 2 Z M28 8 C31 5 33 6 35 8 C37 6 39 5 42 8 C39 11 37 10 35 8 C33 10 31 11 28 8 Z" style={{ fill: "var(--sign-orn, #5b4026)" }} />
      </svg>
      <div style={{ marginTop: "0.2em", fontSize: "0.72em", letterSpacing: "0.12em", textTransform: "uppercase", opacity: 0.8 }}>
        {quote.author}
      </div>
    </div>
  );
}

export function HangingSign({ u, quote = DEFAULT_QUOTE }: U & { quote?: Quote }) {
  const w = 17 * u;
  const h = 20 * u;
  const chain = 6 * u;
  return (
    <div style={{ width: w, height: h + chain, position: "relative" }}>
      {/* nail + chain */}
      <svg width={w} height={chain + u} viewBox="0 0 170 70" style={{ position: "absolute", top: 0, left: 0 }} preserveAspectRatio="none">
        <path d="M85 8 L22 66 M85 8 L148 66"  strokeWidth="2.4" strokeDasharray="5 2.5" strokeLinecap="round" fill="none" style={{ stroke: "var(--sign-chain, #6b5232)" }} />
        <circle cx="85" cy="7" r="5" strokeWidth="1.5" style={{ fill: "var(--sign-nail, #8a6a3c)", stroke: "var(--sign-ink, #3a2a17)" }} />
        <circle cx="83.5" cy="5.5" r="1.6"  opacity=".8" style={{ fill: "var(--sign-glint, #e9c98f)" }} />
      </svg>
      {/* frame */}
      <div
        style={{
          position: "absolute",
          top: chain,
          left: 0,
          width: w,
          height: h,
          padding: 1.1 * u,
          borderRadius: 0.5 * u,
          background: "var(--sign-frame, linear-gradient(135deg, #8a6338, #5a3c1f 45%, #3d2814 80%, #6e4c29))",
          boxShadow: `0 ${1.2 * u}px ${2.6 * u}px rgba(0,0,0,.55), inset 0 0 0 ${0.15 * u}px rgba(255,220,160,.25), inset 0 0 ${0.6 * u}px rgba(0,0,0,.6)`,
        }}
      >
        <div
          className="font-serif flex flex-col items-center justify-center text-center"
          style={{
            width: "100%",
            height: "100%",
            borderRadius: 0.25 * u,
            background:
              "var(--sign-paper, radial-gradient(ellipse 85% 80% at 60% 45%, #f1e2c2, #dcc59a 60%, #b99a68 100%))",
            boxShadow: `inset 0 0 ${1.4 * u}px var(--sign-paper-shade, rgba(90,60,25,.55))`,
            color: "var(--sign-text, #3a2716)",
            padding: `${0.9 * u}px ${1 * u}px`,
          }}
        >
          <FittedQuote u={u} quote={quote} />
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── Potted plant ───────────────────────── */
export function PottedPlant({ u }: U) {
  const w = 13 * u;
  const h = 18 * u;
  const leaves = [
    { d: "M50 70 C40 50 22 40 8 44 C20 56 34 66 50 72 Z", c: "#3f6b34" },
    { d: "M50 70 C60 48 78 38 94 42 C82 56 66 66 50 72 Z", c: "#46753a" },
    { d: "M50 72 C36 42 34 20 42 4 C52 22 56 46 50 72 Z", c: "#5a8a45" },
    { d: "M50 72 C58 44 70 24 84 16 C82 36 70 58 50 72 Z", c: "#4f803f" },
    { d: "M50 72 C40 46 26 28 12 22 C16 44 32 60 50 72 Z", c: "#527f40" },
    { d: "M50 72 C46 56 52 40 62 30 C64 46 58 62 50 72 Z", c: "#6a9a52" },
  ];
  return (
    <svg width={w} height={h} viewBox="0 0 100 140" style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id="potGrad" x1="0" x2="1">
          <stop offset="0" stopColor="#4a2f1c" />
          <stop offset=".45" stopColor="#8a5a36" />
          <stop offset=".75" stopColor="#a8714a" />
          <stop offset="1" stopColor="#5d3a22" />
        </linearGradient>
        <radialGradient id="leafLight" cx=".8" cy=".2" r="1">
          <stop offset="0" stopColor="#ffd98a" stopOpacity=".35" />
          <stop offset=".6" stopColor="#ffd98a" stopOpacity="0" />
        </radialGradient>
      </defs>
      {leaves.map((l, i) => (
        <g key={i}>
          <path d={l.d} fill={l.c} />
          <path d={l.d} fill="url(#leafLight)" />
        </g>
      ))}
      {/* mid-ribs */}
      <g stroke="#2c4a24" strokeWidth="0.9" fill="none" opacity=".6">
        <path d="M50 71 C38 58 24 50 12 46" />
        <path d="M50 71 C62 58 76 50 90 44" />
        <path d="M50 71 C44 48 42 26 43 8" />
        <path d="M50 71 C60 52 70 34 82 19" />
      </g>
      {/* pot */}
      <ellipse cx="50" cy="139" rx="34" ry="3.5" fill="rgba(0,0,0,.45)" />
      <path d="M20 80 H80 L74 134 Q50 141 26 134 Z" fill="url(#potGrad)" />
      <rect x="16" y="72" width="68" height="12" rx="4" fill="url(#potGrad)" />
      <rect x="16" y="72" width="68" height="3" rx="1.5" fill="#d9a070" opacity=".45" />
      <path d="M26 92 Q50 98 74 92" stroke="#3a2414" strokeWidth="1.2" fill="none" opacity=".5" />
    </svg>
  );
}

/* ───────────────────────── Lantern ───────────────────────── */
export function Lantern({ u }: U) {
  return (
    <svg width={7 * u} height={13 * u} viewBox="0 0 70 130" style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id="metal" x1="0" x2="1">
          <stop offset="0" stopColor="#1e1712" />
          <stop offset=".5" stopColor="#4a3c2c" />
          <stop offset="1" stopColor="#1e1712" />
        </linearGradient>
        <radialGradient id="glass" cx=".5" cy=".6" r=".7">
          <stop offset="0" stopColor="#ffe3a3" />
          <stop offset=".35" stopColor="#f2a64a" stopOpacity=".85" />
          <stop offset="1" stopColor="#5a2e10" stopOpacity=".7" />
        </radialGradient>
      </defs>
      <path d="M35 2 C24 2 22 14 26 18 M35 2 C46 2 48 14 44 18" stroke="#3b3026" strokeWidth="3" fill="none" />
      <path d="M18 30 L28 16 H42 L52 30 Z" fill="url(#metal)" />
      <rect x="14" y="30" width="42" height="5" rx="2" fill="url(#metal)" />
      <rect x="17" y="35" width="36" height="72" rx="3" fill="url(#glass)" />
      {/* candle + flame */}
      <rect x="30" y="80" width="10" height="24" rx="2" fill="#f3e6cc" />
      <g className="cozy-flame" style={{ transformOrigin: "35px 80px" }}>
        <path d="M35 60 C29 70 30 78 35 80 C40 78 41 70 35 60 Z" fill="#ffd27a" />
        <path d="M35 68 C32 73 33 78 35 79 C37 78 38 73 35 68 Z" fill="#fff6dc" />
      </g>
      {/* frame bars */}
      <g fill="url(#metal)">
        <rect x="14" y="35" width="4" height="72" />
        <rect x="52" y="35" width="4" height="72" />
        <rect x="33" y="35" width="4" height="72" opacity=".55" />
      </g>
      <rect x="10" y="107" width="50" height="8" rx="2" fill="url(#metal)" />
      <rect x="6" y="115" width="58" height="9" rx="3" fill="url(#metal)" />
      <ellipse cx="35" cy="128" rx="32" ry="3" fill="rgba(0,0,0,.5)" />
    </svg>
  );
}

/* ───────────────────────── Candle ───────────────────────── */
export function Candle({ u }: U) {
  return (
    <svg width={5 * u} height={9 * u} viewBox="0 0 50 90" style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id="wax" x1="0" x2="1">
          <stop offset="0" stopColor="#d9c59f" />
          <stop offset=".45" stopColor="#fbf1dc" />
          <stop offset="1" stopColor="#c9b089" />
        </linearGradient>
        <radialGradient id="waxTop" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#fff3c4" />
          <stop offset="1" stopColor="#f0d9a8" />
        </radialGradient>
      </defs>
      <ellipse cx="25" cy="88" rx="22" ry="3" fill="rgba(0,0,0,.5)" />
      <rect x="8" y="40" width="34" height="48" rx="3" fill="url(#wax)" />
      <ellipse cx="25" cy="40" rx="17" ry="4.5" fill="url(#waxTop)" />
      <path d="M12 42 C12 50 15 52 15 58" stroke="#e8d3a8" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M25 40 V33" stroke="#2a1d12" strokeWidth="1.6" />
      <g className="cozy-flame" style={{ transformOrigin: "25px 35px" }}>
        <path d="M25 8 C17 20 18 31 25 35 C32 31 33 20 25 8 Z" fill="#ffc861" />
        <path d="M25 18 C21 25 22 31 25 33 C28 31 29 25 25 18 Z" fill="#fff7de" />
      </g>
    </svg>
  );
}

/* ───────────────────────── Mug with steam ───────────────────────── */
export function SteamingMug({ u }: U) {
  return (
    <svg width={10 * u} height={15 * u} viewBox="0 0 100 150" style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id="mug" x1="0" x2="1">
          <stop offset="0" stopColor="#120e0c" />
          <stop offset=".35" stopColor="#3a302a" />
          <stop offset=".6" stopColor="#2a221d" />
          <stop offset="1" stopColor="#0d0a08" />
        </linearGradient>
        <radialGradient id="coffee" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#4a2a16" />
          <stop offset="1" stopColor="#1f120a" />
        </radialGradient>
      </defs>
      {/* steam */}
      <g fill="none" stroke="rgba(255,240,220,.55)" strokeWidth="3" strokeLinecap="round">
        <path className="cozy-steam" style={{ animationDelay: "0s" }} d="M38 60 C30 48 46 40 38 26 C32 16 42 8 40 0" />
        <path className="cozy-steam" style={{ animationDelay: "1.3s" }} d="M52 60 C46 46 60 38 52 24 C47 14 56 6 54 -2" />
        <path className="cozy-steam" style={{ animationDelay: "2.6s" }} d="M64 60 C58 50 70 42 64 30 C60 22 66 14 64 6" />
      </g>
      <ellipse cx="48" cy="147" rx="38" ry="3.5" fill="rgba(0,0,0,.55)" />
      <path d="M82 84 C102 84 102 122 80 124" stroke="#1c1612" strokeWidth="9" fill="none" />
      <path d="M82 84 C98 86 98 118 80 120" stroke="#4a3d34" strokeWidth="2" fill="none" opacity=".6" />
      <path d="M12 66 H84 V132 Q84 146 70 146 H26 Q12 146 12 132 Z" fill="url(#mug)" />
      <ellipse cx="48" cy="66" rx="36" ry="7" fill="#2b231e" />
      <ellipse cx="48" cy="67" rx="31" ry="5" fill="url(#coffee)" />
      {/* gold leaf emblem */}
      <g fill="none" stroke="#b9894a" strokeWidth="1.8" opacity=".9">
        <path d="M48 128 V96" />
        <path d="M48 98 C40 102 38 110 40 114 C46 112 49 106 48 98 Z" fill="#b9894a" opacity=".85" />
        <path d="M48 98 C56 102 58 110 56 114 C50 112 47 106 48 98 Z" fill="#b9894a" opacity=".85" />
        <path d="M48 110 C42 114 40 120 42 124 M48 110 C54 114 56 120 54 124" />
      </g>
      <path d="M20 72 V128" stroke="rgba(255,220,170,.12)" strokeWidth="4" />
    </svg>
  );
}

/* ───────────────────────── Open book ───────────────────────── */
/** Page colours of the open book: warm parchment, or light blue for the Ocean Blue theme. */
const PAPER = {
  warm: { l: ["#b48a52", "#ecd29c", "#c9a46a"], r: ["#c69a5e", "#f6e2b0", "#d7b47a"], block: "#e6cf9f", edge: "#b8966a", spine: "#8a6638", ink: "#6e5332" },
  blue: { l: ["#8fb6dc", "#d6e8f8", "#aecbea"], r: ["#9ec2e4", "#e8f2fc", "#bcd6ef"], block: "#cfe2f5", edge: "#8fb3d6", spine: "#5a8cc4", ink: "#3f6a96" },
};

export function OpenBook({ u, cover = "#3a2010", glow = "#ffd88a", paper = "warm" }: U & { cover?: string; glow?: string; paper?: keyof typeof PAPER }) {
  const pp = PAPER[paper];
  const lines = Array.from({ length: 9 }, (_, i) => i);
  return (
    <svg width={27 * u} height={12 * u} viewBox="0 0 270 120" style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id="pageL" x1="0" x2="1">
          <stop offset="0" stopColor={pp.l[0]} />
          <stop offset=".7" stopColor={pp.l[1]} />
          <stop offset="1" stopColor={pp.l[2]} />
        </linearGradient>
        <linearGradient id="pageR" x1="0" x2="1">
          <stop offset="0" stopColor={pp.r[0]} />
          <stop offset=".25" stopColor={pp.r[1]} />
          <stop offset="1" stopColor={pp.r[2]} />
        </linearGradient>
        <radialGradient id="pageGlow" cx=".75" cy=".3" r=".8">
          <stop offset="0" stopColor={glow} stopOpacity=".45" />
          <stop offset="1" stopColor={glow} stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="135" cy="116" rx="128" ry="5" fill="rgba(0,0,0,.55)" />
      {/* cover + page block */}
      <path d="M6 96 L135 108 L264 96 L262 108 L135 118 L8 108 Z" fill={cover} />
      <path d="M10 92 L135 104 L260 92 L258 101 L135 112 L12 101 Z" fill={pp.block} />
      <g stroke={pp.edge} strokeWidth=".8" opacity=".6">
        <path d="M14 96 L135 107 L256 96" />
        <path d="M14 99 L135 110 L256 99" />
      </g>
      {/* pages */}
      <path d="M135 104 C100 88 50 86 10 92 L22 14 C62 8 104 12 135 28 Z" fill="url(#pageL)" />
      <path d="M135 104 C170 88 220 86 260 92 L248 14 C208 8 166 12 135 28 Z" fill="url(#pageR)" />
      <path d="M135 104 C170 88 220 86 260 92 L248 14 C208 8 166 12 135 28 Z" fill="url(#pageGlow)" />
      <path d="M135 28 V104" stroke={pp.spine} strokeWidth="1.2" opacity=".6" />
      {/* text lines */}
      <g stroke={pp.ink} strokeWidth="1.4" strokeLinecap="round" opacity=".45">
        {lines.map((i) => (
          <path key={`l${i}`} d={`M${34 + i * 1.2} ${28 + i * 7.5} C${70} ${24 + i * 7.5} ${100} ${30 + i * 7.5} ${124} ${38 + i * 7.2}`} />
        ))}
        {lines.map((i) => (
          <path key={`r${i}`} d={`M${146} ${38 + i * 7.2} C${170} ${30 + i * 7.5} ${200} ${24 + i * 7.5} ${236 - i * 1.2} ${28 + i * 7.5}`} />
        ))}
      </g>
    </svg>
  );
}

/* ───────────────────────── Decorative book stack ─────────────── */
export type DecorBook = {
  title: string;
  color: string;
  pattern?: BookData["pattern"];
  len: number;
  thick: number;
  shift?: number;
  /** Exact cover colours, instead of picking one from the `color` family. */
  leather?: Leather;
};

/** Flat stack, bottom book first. Uses the same spine design as the game books. */
export function BookStack({ u, books, align = "left" }: U & { books: DecorBook[]; align?: "left" | "right" }) {
  return (
    <div className="flex flex-col-reverse" style={{ alignItems: align === "left" ? "flex-start" : "flex-end", filter: `drop-shadow(0 ${0.6 * u}px ${0.8 * u}px rgba(0,0,0,.55))` }}>
      {books.map((b, i) => {
        const book: BookData = { id: `decor-${b.title}-${i}`, width: 1, height: 1, title: b.title, color: b.color, pattern: b.pattern ?? "none" };
        return (
          <div key={i} style={{ transform: `translateX(${(b.shift ?? 0) * u}px)`, marginTop: 0.1 * u }}>
            <Spine
              w={b.len * u}
              h={b.thick * u}
              leather={b.leather ?? leatherFor(book)}
              Icon={iconFor(b.title)}
              title={b.title}
              pattern={book.pattern}
              tone={i % 2 ? 0.04 : -0.03}
            />
          </div>
        );
      })}
    </div>
  );
}

/* ───────────────────────── Wall lamp (sconce) ─────────────────────
 * Brass back plate and arm with a pleated fabric bell shade. `on` cross-
 * fades between the lit and unlit shade so switching is a soft fade.
 * The shade's centre is at (0.5, 0.26) of the drawing.                */
export const WALL_LAMP = { w: 15, h: 25, shade: { x: 0.5, y: 0.26 } };

export function WallLamp({ u, on }: U & { on: boolean }) {
  const fade = { transition: "opacity 700ms ease" };
  return (
    <svg width={WALL_LAMP.w * u} height={WALL_LAMP.h * u} viewBox="0 0 150 250" style={{ overflow: "visible", display: "block" }}>
      <defs>
        <linearGradient id="brass" x1="0" x2="1">
          <stop offset="0" style={{ stopColor: "var(--lamp-brass-1, #5a3d1c)" }} />
          <stop offset=".35" style={{ stopColor: "var(--lamp-brass-2, #c08b45)" }} />
          <stop offset=".55" style={{ stopColor: "var(--lamp-brass-3, #e6b56a)" }} />
          <stop offset="1" style={{ stopColor: "var(--lamp-brass-4, #6b4822)" }} />
        </linearGradient>
        <linearGradient id="shadeOn" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: "var(--lamp-on-1, #fff4d8)" }} />
          <stop offset=".55" style={{ stopColor: "var(--lamp-on-2, #ffdd98)" }} />
          <stop offset="1" style={{ stopColor: "var(--lamp-on-3, #f5b25c)" }} />
        </linearGradient>
        <linearGradient id="shadeOff" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: "var(--lamp-off-1, #8d7b62)" }} />
          <stop offset="1" style={{ stopColor: "var(--lamp-off-2, #5a4935)" }} />
        </linearGradient>
        <linearGradient id="shadeSide" x1="0" x2="1">
          <stop offset="0" stopColor="#000" stopOpacity=".28" />
          <stop offset=".3" stopColor="#000" stopOpacity="0" />
          <stop offset=".7" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".32" />
        </linearGradient>
        <radialGradient id="beam" cx=".5" cy=".5" r=".5">
          <stop offset="0"  stopOpacity=".6" style={{ stopColor: "var(--lamp-beam-1, #ffe2a6)" }} />
          <stop offset=".45"  stopOpacity=".22" style={{ stopColor: "var(--lamp-beam-2, #ffd08a)" }} />
          <stop offset="1"  stopOpacity="0" style={{ stopColor: "var(--lamp-beam-2, #ffd08a)" }} />
        </radialGradient>
      </defs>

      {/* light thrown down the wall from under the shade */}
      <ellipse cx="75" cy="108" rx="80" ry="150" fill="url(#beam)" style={{ ...fade, opacity: on ? 0.6 : 0 }} />

      {/* back plate */}
      <path d="M58 138 H92 L102 152 V188 L92 202 H58 L48 188 V152 Z" fill="url(#brass)"  strokeWidth="1.5" style={{ stroke: "var(--lamp-ink, #3b2812)" }} />
      <path d="M62 146 H88 L95 156 V184 L88 194 H62 L55 184 V156 Z" fill="none"  strokeOpacity=".35" strokeWidth="1.2" style={{ stroke: "var(--lamp-trim, #f0c98a)" }} />
      <circle cx="75" cy="170" r="6" fill="url(#brass)"  strokeWidth="1" style={{ stroke: "var(--lamp-ink, #3b2812)" }} />
      {/* arm */}
      <path d="M75 166 C104 160 106 134 77 122"  strokeWidth="8" fill="none" strokeLinecap="round" style={{ stroke: "var(--lamp-ink, #3b2812)" }} />
      <path d="M75 166 C104 160 106 134 77 122" stroke="url(#brass)" strokeWidth="5.5" fill="none" strokeLinecap="round" />
      {/* socket cup */}
      <path d="M64 108 H86 L82 122 H68 Z" fill="url(#brass)"  strokeWidth="1" style={{ stroke: "var(--lamp-ink, #3b2812)" }} />

      {/* shade: unlit fabric underneath, lit fabric fades over it */}
      <path d="M46 24 Q75 17 104 24 L128 104 Q75 116 22 104 Z" fill="url(#shadeOff)" />
      <path d="M46 24 Q75 17 104 24 L128 104 Q75 116 22 104 Z" fill="url(#shadeOn)" style={{ ...fade, opacity: on ? 1 : 0 }} />
      <path d="M46 24 Q75 17 104 24 L128 104 Q75 116 22 104 Z" fill="url(#shadeSide)" />
      {/* pleats */}
      <g  strokeOpacity=".22" strokeWidth="1" style={{ stroke: "var(--lamp-pleat, #7a5a30)" }}>
        {[0.18, 0.34, 0.5, 0.66, 0.82].map((t) => (
          <path key={t} d={`M${46 + 58 * t} 23 L${22 + 106 * t} ${104 + Math.sin(Math.PI * t) * 9}`} />
        ))}
      </g>
      {/* glowing lower rim */}
      <path d="M22 104 Q75 116 128 104"  strokeWidth="3" fill="none" style={{ ...fade, opacity: on ? 0.9 : 0, stroke: "var(--lamp-rim, #fff1c8)" }} />
      {/* brass trims and finial */}
      <path d="M46 24 Q75 17 104 24" stroke="url(#brass)" strokeWidth="3.5" fill="none" />
      <path d="M22 104 Q75 116 128 104" stroke="url(#brass)" strokeWidth="2.5" fill="none" strokeOpacity=".8" />
      <circle cx="75" cy="13" r="5" fill="url(#brass)"  strokeWidth="1" style={{ stroke: "var(--lamp-ink, #3b2812)" }} />
    </svg>
  );
}
