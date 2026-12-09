/**
 * Main-menu button: a plain, smooth colour with little books scattered
 * across it at random (see BOOK_LOOKS).
 */
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Lock, type LucideIcon } from "lucide-react";

const svg = (s: string) => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;

/* ───────── Scattered little books (the buttons' book theme) ───────── */
const BOOK_COLOURS = ["#8e2f24", "#24407a", "#2f5a3a", "#4d2f73", "#1f5a5a", "#6b3b1f", "#7a5a1e", "#5c2e5a"];
const GILT = "#e6c27a";

/** Small deterministic random numbers, so each button keeps its own layout. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/** A closed book seen from above (spine left, pages right, gilt frame). */
function coverSvg(x: number, y: number, rot: number, w: number, color: string) {
  const h = w * 1.3;
  return `<g transform="translate(${x} ${y}) rotate(${rot})">
    <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="1.2" fill="${color}"/>
    <rect x="${-w / 2}" y="${-h / 2}" width="${w * 0.2}" height="${h}" rx="1" fill="#000" fill-opacity=".3"/>
    <rect x="${w / 2 - 1}" y="${-h / 2 + 1}" width="1.2" height="${h - 2}" fill="#f1e2c2" fill-opacity=".8"/>
    <rect x="${-w / 2 + w * 0.3}" y="${-h / 2 + 2}" width="${w * 0.58}" height="${h - 4}" rx=".6" fill="none" stroke="${GILT}" stroke-width=".7" stroke-opacity=".8"/>
    <circle cx="${w * 0.09}" cy="0" r="${w * 0.1}" fill="${GILT}" fill-opacity=".7"/>
  </g>`;
}

/** A book lying flat, seen from the spine (with two gilt bands). */
function spineSvg(x: number, y: number, rot: number, w: number, color: string) {
  const h = w * 0.28;
  return `<g transform="translate(${x} ${y}) rotate(${rot})">
    <rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${h / 2.5}" fill="${color}"/>
    <rect x="${-w / 2 + w * 0.18}" y="${-h / 2}" width="1.4" height="${h}" fill="${GILT}" fill-opacity=".75"/>
    <rect x="${w / 2 - w * 0.18}" y="${-h / 2}" width="1.4" height="${h}" fill="${GILT}" fill-opacity=".75"/>
  </g>`;
}

/**
 * A strip of little books scattered at random (fixed per seed): covers and
 * flat spines in many leather colours, tilted every which way, faint so the
 * label stays easy to read. 320×48 = the width of a menu button.
 */
function scatteredBooks(seed: number) {
  const r = rng(seed);
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const parts: string[] = [];
  const n = 11;
  for (let i = 0; i < n; i++) {
    // spread across the width, jittered; any height, half-hanging off the edges
    const x = (i + 0.2 + r() * 0.6) * (320 / n);
    const y = 4 + r() * 40;
    const rot = Math.round(r() * 80 - 40);
    const colour = pick(BOOK_COLOURS);
    parts.push(r() < 0.65 ? coverSvg(x, y, rot, 11 + r() * 6, colour) : spineSvg(x, y, rot, 20 + r() * 10, colour));
  }
  return svg(
    `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="48" viewBox="0 0 320 48"><g opacity=".42">${parts.join("")}</g></svg>`,
  );
}


export type BookLook = {
  /** Leather colours, light to dark. */
  leather: [string, string];
  /** Design laid over the colour (the scattered books). */
  motif?: string;
  motifSize?: string;
  /** Lettering colour. */
  ink?: string;
  /** Text shadow (light buttons use a soft light one). */
  shadow?: string;
};

/**
 * Each menu button: a smooth colour from the main menu's painted reading room
 * (lamp-light honey, the olive armchair, the chestnut shelves, the red
 * armchair, the green rug) with little books scattered across it, in its own
 * random arrangement.
 */
const BOOKS_SIZE = "320px 48px";
export const BOOK_LOOKS = {
  /** Continue: honey lamp-light (the main action). */
  continue: {
    leather: ["#e2b45c", "#b07a2c"],
    motif: scatteredBooks(11),
    motifSize: BOOKS_SIZE,
    ink: "#2b1a0b",
    shadow: "0 1px 0 rgba(255,236,190,.55)",
  },
  /** Mode Selection: olive armchair green. */
  modes: { leather: ["#7a8a42", "#3f4a1e"], motif: scatteredBooks(27), motifSize: BOOKS_SIZE },
  /** Library: chestnut shelf wood. */
  library: { leather: ["#8a5a33", "#46280f"], motif: scatteredBooks(43), motifSize: BOOKS_SIZE },
  /** Decorations: plum velvet cushion. */
  decorations: { leather: ["#8a5a8a", "#4a2a4f"], motif: scatteredBooks(64), motifSize: BOOKS_SIZE },
  /** Kids Corner: red armchair. */
  kids: { leather: ["#c8573f", "#7e2a1c"], motif: scatteredBooks(58), motifSize: BOOKS_SIZE, ink: "#fff3e0" },
  /** Shop: green rug. */
  shop: { leather: ["#3f6b5a", "#1f3d33"], motif: scatteredBooks(71), motifSize: BOOKS_SIZE },
} satisfies Record<string, BookLook>;

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  look: BookLook;
  icon: LucideIcon;
  children: ReactNode;
  /** Locked: greyed out, with a padlock and this hint (e.g. "Finish level 10"). */
  lockedHint?: string;
};

export const MenuBookButton = forwardRef<HTMLButtonElement, Props>(function MenuBookButton(
  { look, icon: Icon, children, className = "", style, lockedHint, ...rest },
  ref,
) {
  const ink = look.ink ?? "#f3d9a0";
  const [light, dark] = look.leather;
  return (
    <button
      ref={ref}
      type="button"
      {...rest}
      className={`group relative w-full h-12 rounded-md overflow-hidden text-base font-serif font-semibold tracking-wide transition-transform duration-150 hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0 active:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 ${className}`}
      style={{
        // Plain and smooth: the colour gradient plus the button's own design, nothing on the sides.
        color: ink,
        backgroundColor: dark,
        backgroundImage: [look.motif ?? "none", `linear-gradient(100deg, ${light}, ${dark})`].join(", "),
        backgroundSize: `${look.motifSize ?? "auto"}, auto`,
        boxShadow: "0 4px 10px rgba(0,0,0,.4)",
        textShadow: look.shadow ?? "0 1px 2px rgba(0,0,0,.55)",
        ...(lockedHint ? { filter: "grayscale(.8) brightness(.7)" } : {}),
        ...style,
      }}
    >
      {/* label */}
      <span className="relative flex items-center justify-center gap-2 px-3">
        {lockedHint ? <Lock className="w-5 h-5 shrink-0" /> : <Icon className="w-5 h-5 shrink-0" />}
        {children}
        {lockedHint && <span className="text-xs font-sans font-normal opacity-85">· {lockedHint}</span>}
      </span>
      {/* sheen on hover */}
      <span aria-hidden className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
    </button>
  );
});
