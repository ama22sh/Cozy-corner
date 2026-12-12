/**
 * Hand-drawn (SVG/CSS) props for the cozy reading-room backdrop.
 * Every size is given in `u`, the backdrop's scale unit in pixels, so the
 * whole scene keeps its proportions at any screen size.
 */
import { Spine, leatherFor, iconFor, type Leather } from "./Book";
import type { BookData } from "@/game/types";
import type { Quote } from "@/game/quotes";
import { useId, useLayoutEffect, useRef, useState } from "react";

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

/**
 * Points along the right page's top edge (a cubic curve), moved `dy` down and
 * kept between x0 and x1: one line of "text" that follows the page's bow.
 */
function pageLine(dy: number, x0: number, x1: number, mirror: boolean): string {
  // Right page top edge: M135 28 C166 12 208 8 248 14
  const P = [
    [135, 28],
    [166, 12],
    [208, 8],
    [248, 14],
  ];
  const pts: string[] = [];
  for (let i = 0; i <= 60; i++) {
    const t = i / 60;
    const m = 1 - t;
    const x = m * m * m * P[0][0] + 3 * m * m * t * P[1][0] + 3 * m * t * t * P[2][0] + t * t * t * P[3][0];
    // Lower lines flatten a little as the page settles toward the table.
    const y = m * m * m * P[0][1] + 3 * m * m * t * P[1][1] + 3 * m * t * t * P[2][1] + t * t * t * P[3][1];
    if (x < x0 || x > x1) continue;
    const yy = y + dy - (y - 14) * (dy / 140);
    const xx = mirror ? 270 - x : x;
    pts.push(`${xx.toFixed(1)} ${yy.toFixed(1)}`);
  }
  return pts.length > 1 ? `M${pts.join(" L")}` : "";
}

/** The height of a text line (see pageLine) at x on the right page. */
function pageY(dy: number, x: number): number {
  const d = pageLine(dy, x - 1.5, x + 1.5, false).match(/[d.]+ ([d.]+)/);
  return d ? Number(d[1]) : 14 + dy;
}

/** One page of writing: a short heading, then paragraphs with indents and ragged ends. */
type PageText = { heading?: boolean; lines: { dy: number; indent?: number; end?: number }[] };
const RIGHT_TEXT: PageText = {
  heading: true,
  lines: [
    { dy: 22, indent: 8 },
    { dy: 28.5 },
    { dy: 35 },
    { dy: 41.5, end: 0.55 },
    { dy: 50, indent: 8 },
    { dy: 56.5 },
    { dy: 63 },
    { dy: 69.5, end: 0.7 },
  ],
};
const LEFT_TEXT: PageText = {
  lines: [
    { dy: 12 },
    { dy: 18.5 },
    { dy: 25, end: 0.6 },
    { dy: 33.5, indent: 8 },
    { dy: 40 },
    { dy: 46.5 },
    { dy: 53 },
    { dy: 59.5, end: 0.45 },
    { dy: 68, indent: 8 },
    { dy: 74.5, end: 0.8 },
  ],
};

export function OpenBook({ u, cover = "#3a2010", glow = "#ffd88a", paper = "warm" }: U & { cover?: string; glow?: string; paper?: keyof typeof PAPER }) {
  const pp = PAPER[paper];
  const id = useId().replace(/:/g, "");
  // Text block: a margin from the spine and from the outer edge.
  const X0 = 150;
  const X1 = 236;
  const text = (page: PageText, mirror: boolean) =>
    page.lines.map((l, i) => {
      // Lines start at the page's outer side on the left page (it's mirrored),
      // so there the indent and the ragged end swap ends.
      const short = (X1 - X0) * (1 - (l.end ?? 1));
      const x0 = mirror ? X0 + short : X0 + (l.indent ?? 0);
      const x1 = mirror ? X1 - (l.indent ?? 0) : X1 - short;
      return <path key={i} d={pageLine(l.dy, x0, x1, mirror)} />;
    });
  return (
    <svg width={27 * u} height={12 * u} viewBox="0 0 270 120" style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id={`${id}pl`} x1="0" x2="1">
          <stop offset="0" stopColor={pp.l[0]} />
          <stop offset=".7" stopColor={pp.l[1]} />
          <stop offset="1" stopColor={pp.l[2]} />
        </linearGradient>
        <linearGradient id={`${id}pr`} x1="0" x2="1">
          <stop offset="0" stopColor={pp.r[0]} />
          <stop offset=".25" stopColor={pp.r[1]} />
          <stop offset="1" stopColor={pp.r[2]} />
        </linearGradient>
        <radialGradient id={`${id}glow`} cx=".75" cy=".3" r=".8">
          <stop offset="0" stopColor={glow} stopOpacity=".4" />
          <stop offset="1" stopColor={glow} stopOpacity="0" />
        </radialGradient>
        {/* The pages dip into the spine: a soft shadow along it on each side. */}
        <linearGradient id={`${id}gr`} gradientUnits="userSpaceOnUse" x1="135" x2="168" y1="0" y2="0">
          <stop offset="0" stopColor="#3a2410" stopOpacity=".45" />
          <stop offset="1" stopColor="#3a2410" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}gl`} gradientUnits="userSpaceOnUse" x1="135" x2="102" y1="0" y2="0">
          <stop offset="0" stopColor="#3a2410" stopOpacity=".45" />
          <stop offset="1" stopColor="#3a2410" stopOpacity="0" />
        </linearGradient>
      </defs>
      <ellipse cx="135" cy="116" rx="128" ry="5" fill="rgba(0,0,0,.55)" />
      {/* cover + page block */}
      <path d="M6 96 L135 108 L264 96 L262 108 L135 118 L8 108 Z" fill={cover} />
      <path d="M10 92 L135 104 L260 92 L258 101 L135 112 L12 101 Z" fill={pp.block} />
      <g stroke={pp.edge} strokeWidth=".6" opacity=".55" fill="none">
        <path d="M14 95 L135 106.5 L256 95" />
        <path d="M14 97.5 L135 109 L256 97.5" />
        <path d="M14 100 L135 111 L256 100" />
      </g>
      {/* the underside of each page where it curves up off the page block */}
      <path d="M10 92 C50 86 100 88 135 104 Z" fill={pp.edge} />
      <path d="M260 92 C220 86 170 88 135 104 Z" fill={pp.edge} />
      {/* pages */}
      <path d="M135 104 C100 88 50 86 10 92 L22 14 C62 8 104 12 135 28 Z" fill={`url(#${id}pl)`} />
      <path d="M135 104 C170 88 220 86 260 92 L248 14 C208 8 166 12 135 28 Z" fill={`url(#${id}pr)`} />
      <path d="M135 104 C170 88 220 86 260 92 L248 14 C208 8 166 12 135 28 Z" fill={`url(#${id}glow)`} />
      <path d="M135 104 C170 88 220 86 260 92 L248 14 C208 8 166 12 135 28 Z" fill={`url(#${id}gr)`} />
      <path d="M135 104 C100 88 50 86 10 92 L22 14 C62 8 104 12 135 28 Z" fill={`url(#${id}gl)`} />
      {/* a page lifting a little at the outer corner of each side */}
      <path d="M248 14 C252 30 256 60 260 92" stroke={pp.edge} strokeWidth=".7" fill="none" opacity=".5" />
      <path d="M22 14 C18 30 14 60 10 92" stroke={pp.edge} strokeWidth=".7" fill="none" opacity=".5" />
      <path d="M135 28 V104" stroke={pp.spine} strokeWidth="1" opacity=".55" />
      {/* writing: thin lines in paragraphs, following the bow of each page */}
      <g stroke={pp.ink} strokeWidth=".9" strokeLinecap="round" fill="none" opacity=".4">
        {text(RIGHT_TEXT, false)}
        {text(LEFT_TEXT, true)}
      </g>
      {/* chapter heading on the right page: a short line between two dots */}
      <g fill={pp.ink} opacity=".55">
        <path d={pageLine(10, 178, 208, false)} stroke={pp.ink} strokeWidth="1.3" strokeLinecap="round" fill="none" />
        <circle cx="172" cy={pageY(10, 172)} r="1.1" />
        <circle cx="214" cy={pageY(10, 214)} r="1.1" />
      </g>
      {/* ribbon bookmark from the spine, hanging over the page block */}
      <path d="M134 30 L134 112 L135.75 109.5 L137.5 112 L137.5 30 Z" fill="#9b2f2f" />
      <path d="M134 30 L134 112" stroke="#c9564f" strokeWidth=".5" opacity=".8" />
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
