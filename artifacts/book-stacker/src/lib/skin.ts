/**
 * Colour skin of the level screen (wall, lamp, quote board, shelves, tray, HUD). The colours themselves live
 * in `src/skins.css`; this only sets `<html data-skin="…">` and lets the few
 * things CSS variables can't reach (e.g. SVG data-URLs) pick their colours.
 */
import { useLayoutEffect } from "react";
import { loadProgress } from "./storage";
import { isUnlocked } from "./unlocks";

export type Skin = "classic" | "ocean" | "forest" | "pink";

export const SKINS: { id: Skin; label: string; swatches: string[] }[] = [
  { id: "classic", label: "Classic Wood", swatches: ["#2a1a12", "#7a3f1d", "#a8642a", "#d9a85c", "#f3d27a"] },
  { id: "ocean", label: "Ocean Blue", swatches: ["#08264a", "#0f4c82", "#1f5d96", "#5a8cc4", "#78b3e8"] },
  { id: "forest", label: "Forest Green", swatches: ["#1d2e28", "#14452f", "#0f5132", "#0a5c36", "#4e9777"] },
  { id: "pink", label: "Blossom Pink", swatches: ["#a8325f", "#c83c7c", "#e8559a", "#f78db7", "#fbbccd"] },
];

/** A theme the player can use right now: locked ones (see lib/unlocks.ts) fall back to Classic Wood. */
export function skinAvailable(skin: Skin): boolean {
  if (skin === "ocean") return isUnlocked("skin-ocean");
  if (skin === "forest") return isUnlocked("skin-forest");
  if (skin === "pink") return isUnlocked("skin-pink");
  return true;
}

/** Turn the level skin on (while a level is open) or off (`null`, back to menus). */
export function applySkin(skin: Skin | null): void {
  if (skin && skin !== "classic" && skinAvailable(skin)) document.documentElement.dataset.skin = skin;
  else delete document.documentElement.dataset.skin;
}

export function currentSkin(): Skin {
  const s = document.documentElement.dataset.skin;
  return s === "ocean" || s === "forest" || s === "pink" ? s : "classic";
}

/**
 * True for the porcelain-style skins: Ocean Blue and Forest Green. Forest Green
 * reuses every Ocean Blue shape and decoration, recoloured to deep emerald:
 * colour literals go through `tint()`, and purely decorative layers (wall, desk
 * props, wall lamp, quote board, cabinet crown and columns) get FOREST_FILTER.
 */
export const isOcean = () => currentSkin() !== "classic";
export const isForest = () => currentSkin() === "forest";
/** Blossom Pink: the porcelain look recoloured to rose (like Forest Green), with its own room (BlossomDecor.tsx). */
export const isPink = () => currentSkin() === "pink";

/* ── Ocean Blue → Forest Green ─────────────────────────────────────────────
 * The same hue-rotate + saturate that FOREST_FILTER applies, so tinted
 * colours and filtered layers match exactly (#0f4c82 → #09562f, etc.). */
const FOREST_HUE = -70;
const FOREST_SAT = 0.75;
export const FOREST_FILTER = `hue-rotate(${FOREST_HUE}deg) saturate(${FOREST_SAT})`;
/** CSS `filter` for decorative layers: forest recolouring, or nothing. */
export const skinFilter = (): string | undefined => (isForest() ? FOREST_FILTER : undefined);

/* Ocean Blue → Blossom Pink: blues turn rose (#0f4c82 → #9f2a5c, sky → #ff92c1). */
const PINK_HUE = 115;
const PINK_SAT = 1.15;

function hueMatrix(hue: number, s: number): number[][] {
  const r = (hue * Math.PI) / 180;
  const c = Math.cos(r);
  const n = Math.sin(r);
  const H = [
    [0.213 + c * 0.787 - n * 0.213, 0.715 - c * 0.715 - n * 0.715, 0.072 - c * 0.072 + n * 0.928],
    [0.213 - c * 0.213 + n * 0.143, 0.715 + c * 0.285 + n * 0.14, 0.072 - c * 0.072 - n * 0.283],
    [0.213 - c * 0.213 - n * 0.787, 0.715 - c * 0.715 + n * 0.715, 0.072 + c * 0.928 + n * 0.072],
  ];
  const S = [
    [0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s],
    [0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s],
    [0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s],
  ];
  return S.map((row) => [0, 1, 2].map((j) => row.reduce((a, v, k) => a + v * H[k][j], 0)));
}
const FOREST_MATRIX = hueMatrix(FOREST_HUE, FOREST_SAT);
const PINK_MATRIX = hueMatrix(PINK_HUE, PINK_SAT);

const shift = (m: number[][], rgb: number[]) =>
  m.map((m) => Math.max(0, Math.min(255, Math.round(m[0] * rgb[0] + m[1] * rgb[1] + m[2] * rgb[2]))));

/** Only bluish colours move: golds, browns, black and white stay as they are. */
function isBluish([r, g, b]: number[]): boolean {
  return b > r && b >= g && b - Math.min(r, g) > 6;
}

const hex2 = (v: number) => v.toString(16).padStart(2, "0");
const COLOR = /#([0-9a-f]{6}|[0-9a-f]{3})\b|rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(,\s*[\d.]+\s*)?\)/gi;

/** With Forest Green or Blossom Pink on, recolours every bluish colour in a CSS value; otherwise returns it unchanged. */
export function tint(value: string): string {
  const skin = currentSkin();
  const mat = skin === "forest" ? FOREST_MATRIX : skin === "pink" ? PINK_MATRIX : null;
  if (!mat) return value;
  return value.replace(COLOR, (m, hex: string | undefined, r: string, g: string, b: string, alpha: string | undefined) => {
    let rgb: number[];
    if (hex) {
      const h = hex.length === 3 ? hex.replace(/./g, (x) => x + x) : hex;
      rgb = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
    } else rgb = [r, g, b].map(Number);
    if (!isBluish(rgb)) return m;
    const o = shift(mat, rgb);
    if (hex) return `#${o.map(hex2).join("")}`;
    return alpha ? `rgba(${o.join(",")}${alpha.replace(/\s/g, "")})` : `rgb(${o.join(",")})`;
  });
}

/**
 * Tailwind classes of the Ocean look, swapped to emerald with Forest Green
 * (`text-sky-100` → `text-emerald-100`). Tailwind only builds classes it finds
 * written out in the source, so every forest class used is listed in FOREST_CLASSES.
 */
export function tw(classes: string): string {
  if (isPink()) return classes.replace(/(sky|blue)-/g, "pink-").replace("text-[#0f4c82]", "text-[#9f2a5c]");
  if (!isForest()) return classes;
  return classes.replace(/\b(sky|blue)-/g, "emerald-").replace("text-[#0f4c82]", "text-[#09562f]");
}
export const FOREST_CLASSES =
  "border-emerald-200/35 text-emerald-100 border-emerald-300/50 text-emerald-300 border-emerald-900/60 text-emerald-300/90 " +
  "fill-emerald-100 ring-emerald-200 bg-emerald-50/50 border-emerald-100/45 text-emerald-200/80 text-emerald-50/90 " +
  "text-emerald-100/90 bg-emerald-200 bg-emerald-900 text-[#09562f]";

/** `tint` for every string value of a style object. */
export const PINK_CLASSES =
  "border-pink-200/35 text-pink-100 border-pink-300/50 text-pink-300 border-pink-900/60 text-pink-300/90 " +
  "fill-pink-100 ring-pink-200 bg-pink-50/50 border-pink-100/45 text-pink-200/80 text-pink-50/90 " +
  "text-pink-100/90 bg-pink-200 bg-pink-900 text-[#9f2a5c]";

export function tintStyle<T extends object>(style: T): T {
  const skin = currentSkin();
  if (skin !== "forest" && skin !== "pink") return style;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(style)) out[k] = typeof v === "string" ? tint(v) : v;
  return out as T;
}

/**
 * Ocean Blue "porcelain" controls: glazed white-blue face, classic-blue icon,
 * navy rim with a thin sky ring. Used by the top bar, power-ups, tray and shelf.
 * With Forest Green every value comes back tinted to pale jade and emerald.
 */
const PORCELAIN_BASE = {
  face: "radial-gradient(circle at 35% 28%, #ffffff, #e3f0fc 45%, #a9cdef 100%)",
  faceActive: "radial-gradient(circle at 35% 28%, #e6f2fd, #78b3e8 55%, #1f5d96)",
  ink: "#0f4c82",
  inkActive: "#071d3a",
  rim: "#0b3560",
  shadow: "0 4px 10px rgba(0,10,30,.55), inset 0 0 0 3px #ffffff, inset 0 0 0 4.5px #5a8cc4, inset 0 -3px 6px rgba(15,76,130,.25)",
  shadowActive: "0 0 0 3px rgba(120,179,232,.45), 0 0 18px rgba(120,179,232,.8), inset 0 0 0 3px #eef6fd",
  /** Navy glass pill for read-outs (timer, moves). */
  pill: "linear-gradient(180deg, rgba(31,93,150,.85), rgba(8,38,74,.9))",
  pillBorder: "#9cc8f0",
  pillText: "#eef6fd",
  label: "#b9d8f5",
  labelHeld: "#eef6fd",
};
export const PORCELAIN: typeof PORCELAIN_BASE = new Proxy(PORCELAIN_BASE, {
  get: (t, k) => {
    const v = t[k as keyof typeof PORCELAIN_BASE];
    return typeof v === "string" ? tint(v) : v;
  },
});

/**
 * Turns the saved colour skin on while the calling page is mounted (the level
 * screen and the level list) and back off when it goes, so other menus keep
 * the classic look. Set during render too, so the first paint already has it.
 */
export function usePageSkin(): void {
  if (typeof document !== "undefined") applySkin(loadProgress().settings.skin);
  useLayoutEffect(() => {
    applySkin(loadProgress().settings.skin); // re-apply after the previous page unmounts
    return () => applySkin(null);
  }, []);
}
