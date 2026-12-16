/**
 * Room decoration choices (pages/Decorations.tsx), separate for each colour
 * theme: the bookcase style and which desk props are out. Every theme has its
 * own styles and props, unlocked with level progress (lib/unlocks.ts); the
 * Decorations page shows the ones for the theme chosen in Settings. Where
 * props stand is the decorate tool's layout (components/DecorateMode.tsx).
 */
import { useEffect, useState } from "react";
import { isUnlocked, FEATURE_LEVEL, type Feature } from "./unlocks";
import { loadProgress } from "./storage";

export type Theme = "classic" | "ocean" | "forest" | "pink";

export type CabinetStyle = {
  id: string;
  label: string;
  /** Light, mid and dark tone, for the picker. */
  swatch: [string, string, string];
  /** Colour filter laid over every part of the bookcase (never the books). */
  filter?: string;
  /** Unlocked by; none = the theme's own style, always open. */
  feature?: Feature;
};

export const CABINET_STYLES: Record<Theme, CabinetStyle[]> = {
  classic: [
    { id: "honey", label: "Honey oak", swatch: ["hsl(27 66% 42%)", "hsl(23 64% 30%)", "hsl(19 60% 20%)"] },
    { id: "oak", label: "Golden oak", swatch: ["hsl(40 62% 58%)", "hsl(34 56% 45%)", "hsl(28 50% 32%)"], filter: "brightness(1.28) saturate(.9) hue-rotate(8deg)", feature: "wood-oak" },
    { id: "walnut", label: "Walnut", swatch: ["hsl(22 34% 30%)", "hsl(18 32% 21%)", "hsl(15 30% 12%)"], filter: "brightness(.62) saturate(.7) hue-rotate(-6deg)", feature: "wood-walnut" },
    { id: "birch", label: "Birch", swatch: ["hsl(42 45% 80%)", "hsl(38 36% 68%)", "hsl(34 28% 54%)"], filter: "brightness(1.8) saturate(.45) hue-rotate(10deg)", feature: "wood-birch" },
  ],
  ocean: [
    { id: "navy", label: "Navy lacquer", swatch: ["#2c6aa6", "#0f4c82", "#0b3560"] },
    { id: "seafoam", label: "Seafoam", swatch: ["#3a9aa2", "#17707a", "#0d4d57"], filter: "hue-rotate(-32deg) saturate(.85) brightness(1.15)", feature: "style-seafoam" },
    { id: "pearl", label: "Pearl", swatch: ["#d6dde4", "#a9b6c2", "#7c8a97"], filter: "saturate(.22) brightness(1.9)", feature: "style-pearl" },
    { id: "midnight", label: "Midnight", swatch: ["#1a3d62", "#0a2c4b", "#061c33"], filter: "brightness(.55) saturate(1.1)", feature: "style-midnight" },
  ],
  forest: [
    { id: "emerald", label: "Emerald", swatch: ["#2a5a3c", "#174530", "#0f3322"] },
    { id: "moss", label: "Moss", swatch: ["#66753e", "#47552b", "#2f3a1d"], filter: "hue-rotate(28deg) saturate(.75) brightness(1.15)", feature: "style-moss" },
    // Was "Autumn" (orange, didn't suit the theme). Same id and unlock, so
    // players who picked or earned it get Jade.
    { id: "autumn", label: "Jade", swatch: ["#2c706a", "#1b5753", "#123f3c"], filter: "hue-rotate(30deg) saturate(.95) brightness(1.2)", feature: "style-autumn" },
    { id: "nightpine", label: "Night pine", swatch: ["#1c3828", "#102c1f", "#0a2017"], filter: "brightness(.6) saturate(.8)", feature: "style-nightpine" },
  ],
  pink: [
    { id: "rose", label: "Rose lacquer", swatch: ["#f78db7", "#e8559a", "#c83c7c"] },
    { id: "blush", label: "Blush", swatch: ["#fcd3e1", "#f6aac6", "#e486ab"], filter: "brightness(1.3) saturate(.7)", feature: "style-blush" },
    { id: "cherry", label: "Cherry", swatch: ["#b02a4f", "#8c1d3c", "#5e1229"], filter: "brightness(.68) saturate(1.15) hue-rotate(8deg)", feature: "style-cherry" },
    { id: "lilac", label: "Lilac", swatch: ["#c7a3e6", "#a47fcf", "#7d5aab"], filter: "hue-rotate(-45deg) saturate(.7) brightness(1.1)", feature: "style-lilac" },
  ],
};

export type PropSlot = "a" | "b" | "c";
export type DeskProp = { id: string; label: string; theme: Theme; feature: Feature; slot: PropSlot };

/** Each theme's own desk props; `slot` picks its default spot (GameBackground PLACES). */
export const DESK_PROPS: DeskProp[] = [
  { id: "teapot", label: "Teapot", theme: "classic", feature: "prop-teapot", slot: "a" },
  { id: "globe", label: "Desk globe", theme: "classic", feature: "prop-globe", slot: "b" },
  { id: "cat", label: "Sleeping cat", theme: "classic", feature: "prop-cat", slot: "c" },
  { id: "ship", label: "Ship in a bottle", theme: "ocean", feature: "prop-ship", slot: "a" },
  { id: "shell", label: "Conch shell", theme: "ocean", feature: "prop-shell", slot: "b" },
  { id: "lighthouse", label: "Little lighthouse", theme: "ocean", feature: "prop-lighthouse", slot: "c" },
  { id: "owl", label: "Sleepy owl", theme: "forest", feature: "prop-owl", slot: "a" },
  { id: "hedgehog", label: "Hedgehog", theme: "forest", feature: "prop-hedgehog", slot: "b" },
  { id: "nest", label: "Bird's nest", theme: "forest", feature: "prop-nest", slot: "c" },
  { id: "musicbox", label: "Music box", theme: "pink", feature: "prop-musicbox", slot: "a" },
  { id: "bunny", label: "Bunny plush", theme: "pink", feature: "prop-bunny", slot: "b" },
  { id: "macarons", label: "Macaron tower", theme: "pink", feature: "prop-macarons", slot: "c" },
];

/** The colour theme in use: the one chosen in Settings, or Classic while that one is still locked. */
export function currentTheme(): Theme {
  const t = loadProgress().settings.skin;
  if (t === "ocean" && !isUnlocked("skin-ocean")) return "classic";
  if (t === "forest" && !isUnlocked("skin-forest")) return "classic";
  if (t === "pink" && !isUnlocked("skin-pink")) return "classic";
  return t;
}

export const styleAvailable = (s: CabinetStyle) => !s.feature || isUnlocked(s.feature);
export const styleLevel = (s: CabinetStyle) => (s.feature ? FEATURE_LEVEL[s.feature] : 0);
export const propAvailable = (p: DeskProp) => isUnlocked(p.feature);
export const propLevel = (p: DeskProp) => FEATURE_LEVEL[p.feature];

type Prefs = { styles: Partial<Record<Theme, string>>; hidden: string[] };
const KEY = "book-stacker-decor-v1";
const EVENT = "book-stacker-decor-changed";

export function loadDecor(): Prefs {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    const styles: Prefs["styles"] = typeof p.styles === "object" && p.styles ? p.styles : {};
    // Older saves kept only the Classic wood ("theme" meant the default honey oak).
    if (typeof p.wood === "string" && !styles.classic) styles.classic = p.wood === "theme" ? "honey" : p.wood;
    return { styles, hidden: Array.isArray(p.hidden) ? p.hidden : [] };
  } catch {
    return { styles: {}, hidden: [] };
  }
}

function save(p: Prefs) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function setCabinetStyle(theme: Theme, id: string) {
  const p = loadDecor();
  save({ ...p, styles: { ...p.styles, [theme]: id } });
}
/**
 * The room's own props (always there unless removed in Decorations → Arrange
 * room; removed ones are listed under Desk props to place back). The sign and
 * the wall lamp can't be removed. Ocean Blue adds its plates and vase.
 */
export const ROOM_PROPS: { id: string; label: string; forest?: string; pink?: string; theme?: Theme }[] = [
  { id: "mythsStack", label: "Myths books", forest: "Woodland books", pink: "Poetry books" },
  { id: "plant", label: "Plant", forest: "Fern", pink: "Blossom bonsai" },
  { id: "lantern", label: "Lantern", forest: "Firefly jar", pink: "Paper lantern" },
  { id: "openBook", label: "Open book", forest: "Terrarium" },
  { id: "tallStack", label: "Book stack" },
  { id: "candle", label: "Candle", forest: "Toadstools", pink: "Heart candle" },
  { id: "frontStack", label: "Small stack" },
  { id: "mug", label: "Mug", pink: "Teacup" },
  { id: "plateBig", label: "Big plate", theme: "ocean" },
  { id: "plateSmall", label: "Small plate", theme: "ocean" },
  { id: "vase", label: "Leaf vase", theme: "ocean" },
  { id: "roseVase", label: "Rose vase", theme: "pink" },
  { id: "teddy", label: "Teddy bear", theme: "pink" },
  { id: "heartFrame", label: "Heart mirror", theme: "pink" },
];
export function roomPropsFor(theme: Theme) {
  return ROOM_PROPS.filter((r) => !r.theme || r.theme === theme).map((r) => ({
    id: r.id,
    label: theme === "forest" && r.forest ? r.forest : theme === "pink" && r.pink ? r.pink : r.label,
  }));
}

export function setPropShown(id: string, shown: boolean) {
  const p = loadDecor();
  save({ ...p, hidden: shown ? p.hidden.filter((h) => h !== id) : [...new Set([...p.hidden, id])] });
}

/** The bookcase style in use for a theme: the chosen one if unlocked, else the theme's own. */
export function activeStyle(theme: Theme = currentTheme()): CabinetStyle {
  const list = CABINET_STYLES[theme];
  const chosen = list.find((s) => s.id === loadDecor().styles[theme]);
  return chosen && styleAvailable(chosen) ? chosen : list[0];
}

/** Desk props to draw for a theme: its own, unlocked and not put away. */
export function shownProps(theme: Theme = currentTheme()): DeskProp[] {
  const { hidden } = loadDecor();
  return DESK_PROPS.filter((d) => d.theme === theme && propAvailable(d) && !hidden.includes(d.id));
}

/** Re-renders when decoration choices, unlocks or the theme change. */
export function useDecor(theme?: Theme) {
  const [, setN] = useState(0);
  useEffect(() => {
    const on = () => setN((n) => n + 1);
    const events = [EVENT, "book-stacker-rewards-changed", "storage"];
    events.forEach((e) => window.addEventListener(e, on));
    return () => events.forEach((e) => window.removeEventListener(e, on));
  }, []);
  const t = theme ?? currentTheme();
  return { theme: t, hidden: loadDecor().hidden, style: activeStyle(t), props: shownProps(t) };
}
