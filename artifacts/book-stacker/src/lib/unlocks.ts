/**
 * Rewards for progress through the levels. Finishing a milestone level
 * unlocks something for good (the Library, a colour theme) or pays out free
 * power-ups and coins once. MILESTONES is the one list to edit.
 *
 * - "Finished" = the level was completed at least once (any stars).
 * - Power-ups and coins are paid once per milestone, even if progress is
 *   reset, so they can't be farmed.
 * - A hidden developer switch (Settings → tap the title 5 times) unlocks
 *   every feature at once for testing; it doesn't pay out power-ups or coins.
 */
import { useEffect, useState } from "react";
import { loadProgress } from "./storage";
import { addCoins } from "./economy";
import { grantPowerUps, type PowerUpStock } from "./powerups";

export type Feature =
  | "library"
  | "skin-ocean"
  | "skin-forest"
  | "skin-pink"
  // Library: more classic books (4 open with the Library, +2 per set)
  | "classics-2"
  | "classics-3"
  | "classics-4"
  // Decorations (pages/Decorations.tsx): bookcase styles and desk props, per theme
  // Classic Wood
  | "wood-oak"
  | "wood-walnut"
  | "wood-birch"
  | "prop-teapot"
  | "prop-globe"
  | "prop-cat"
  // Ocean Blue
  | "style-seafoam"
  | "style-pearl"
  | "style-midnight"
  | "prop-ship"
  | "prop-shell"
  | "prop-lighthouse"
  // Forest Green
  | "style-moss"
  | "style-autumn"
  | "style-nightpine"
  | "prop-owl"
  | "prop-hedgehog"
  | "prop-nest"
  // Blossom Pink
  | "style-blush"
  | "style-cherry"
  | "style-lilac"
  | "prop-musicbox"
  | "prop-bunny"
  | "prop-macarons";

const FEATURE_NAMES: Record<Feature, string> = {
  library: "The Library",
  "skin-ocean": "Ocean Blue theme",
  "skin-forest": "Forest Green theme",
  "skin-pink": "Blossom Pink theme",
  "classics-2": "2 more classic books",
  "classics-3": "2 more classic books",
  "classics-4": "2 more classic books",
  "wood-oak": "Oak shelf style",
  "wood-walnut": "Walnut shelf style",
  "wood-birch": "Birch shelf style",
  "prop-teapot": "Teapot for your desk",
  "prop-globe": "Desk globe",
  "prop-cat": "A sleeping cat",
  "style-seafoam": "Seafoam bookcase (Ocean Blue)",
  "style-pearl": "Pearl bookcase (Ocean Blue)",
  "style-midnight": "Midnight bookcase (Ocean Blue)",
  "prop-ship": "Ship in a bottle (Ocean Blue)",
  "prop-shell": "Conch shell (Ocean Blue)",
  "prop-lighthouse": "Little lighthouse (Ocean Blue)",
  "style-moss": "Moss bookcase (Forest Green)",
  "style-autumn": "Jade bookcase (Forest Green)",
  "style-nightpine": "Night pine bookcase (Forest Green)",
  "prop-owl": "Sleepy owl (Forest Green)",
  "prop-hedgehog": "Hedgehog (Forest Green)",
  "prop-nest": "Bird's nest (Forest Green)",
  "style-blush": "Blush bookcase (Blossom Pink)",
  "style-cherry": "Cherry bookcase (Blossom Pink)",
  "style-lilac": "Lilac bookcase (Blossom Pink)",
  "prop-musicbox": "Music box (Blossom Pink)",
  "prop-bunny": "Bunny plush (Blossom Pink)",
  "prop-macarons": "Macaron tower (Blossom Pink)",
};

export type Reward =
  | { kind: "feature"; feature: Feature }
  | { kind: "powerups"; give: Partial<PowerUpStock> }
  | { kind: "coins"; amount: number };

export type Milestone = { level: number; title: string; rewards: Reward[] };

const pu = (give: Partial<PowerUpStock>): Reward => ({ kind: "powerups", give });
const coins = (amount: number): Reward => ({ kind: "coins", amount });
const feature = (f: Feature): Reward => ({ kind: "feature", feature: f });

/** In level order. Big unlocks every 5 levels early on, a gift in between. */
export const MILESTONES: Milestone[] = [
  { level: 3, title: "A helping hand", rewards: [pu({ hint: 2 })] },
  { level: 5, title: "Shelf mover", rewards: [pu({ move: 2, remove: 1 })] },
  { level: 7, title: "Pocket money", rewards: [coins(25)] },
  { level: 10, title: "The Library opens", rewards: [feature("library"), coins(50)] },
  { level: 12, title: "Bright ideas", rewards: [pu({ hint: 3 })] },
  { level: 15, title: "Handy helpers", rewards: [pu({ move: 2, hint: 1 })] },
  { level: 18, title: "Builder's kit", rewards: [pu({ move: 3, remove: 2 })] },
  { level: 20, title: "Ocean Blue theme", rewards: [feature("skin-ocean"), feature("classics-2"), coins(60)] },
  { level: 22, title: "Oak shelves", rewards: [feature("wood-oak")] },
  { level: 24, title: "Seafoam bookcase", rewards: [feature("style-seafoam")] },
  { level: 25, title: "Librarian's bundle", rewards: [feature("prop-teapot"), pu({ hint: 5, move: 5, remove: 2 })] },
  { level: 26, title: "Ship in a bottle", rewards: [feature("prop-ship")] },
  { level: 27, title: "Moss bookcase", rewards: [feature("style-moss")] },
  { level: 28, title: "Walnut shelves", rewards: [feature("wood-walnut")] },
  { level: 29, title: "A sleepy owl", rewards: [feature("prop-owl")] },
  { level: 30, title: "Silver purse", rewards: [feature("classics-3"), coins(120)] },
  { level: 32, title: "Pearl bookcase", rewards: [feature("style-pearl")] },
  { level: 34, title: "A conch shell", rewards: [feature("prop-shell"), pu({ move: 3 })] },
  { level: 35, title: "A desk globe", rewards: [feature("prop-globe"), pu({ hint: 3 })] },
  { level: 37, title: "Jade bookcase", rewards: [feature("style-autumn")] },
  { level: 38, title: "Birch shelves", rewards: [feature("wood-birch")] },
  { level: 39, title: "A hedgehog", rewards: [feature("prop-hedgehog"), coins(40)] },
  { level: 40, title: "Forest Green theme", rewards: [feature("skin-forest"), feature("classics-4"), pu({ hint: 6, move: 6, remove: 3 }), coins(80)] },
  { level: 42, title: "Midnight bookcase", rewards: [feature("style-midnight")] },
  { level: 44, title: "A little lighthouse", rewards: [feature("prop-lighthouse")] },
  { level: 45, title: "A sleeping cat", rewards: [feature("prop-cat"), coins(60)] },
  { level: 47, title: "Night pine bookcase", rewards: [feature("style-nightpine")] },
  { level: 49, title: "A bird's nest", rewards: [feature("prop-nest"), pu({ hint: 4 })] },
  { level: 50, title: "Gold purse", rewards: [coins(250)] },
  { level: 52, title: "Blush bookcase", rewards: [feature("style-blush")] },
  { level: 54, title: "A music box", rewards: [feature("prop-musicbox")] },
  { level: 57, title: "Cherry bookcase", rewards: [feature("style-cherry")] },
  { level: 60, title: "Blossom Pink theme", rewards: [feature("skin-pink"), pu({ hint: 8, move: 8, remove: 4 })] },
  { level: 62, title: "A bunny plush", rewards: [feature("prop-bunny")] },
  { level: 65, title: "Lilac bookcase", rewards: [feature("style-lilac")] },
  { level: 67, title: "A macaron tower", rewards: [feature("prop-macarons")] },
  { level: 70, title: "Grand purse", rewards: [coins(400)] },
  { level: 80, title: "Master Librarian", rewards: [pu({ hint: 15, move: 15, remove: 8 }), coins(800)] },
];

/** Which milestone unlocks a feature. */
export const FEATURE_LEVEL: Record<Feature, number> = Object.fromEntries(
  MILESTONES.flatMap((m) => m.rewards.flatMap((r) => (r.kind === "feature" ? [[r.feature, m.level]] : []))),
) as Record<Feature, number>;

/**
 * Testing: show the "Unlock everything" switch at the top of Settings for
 * everyone, except in Play Store builds (npm run sync-game -- --release),
 * where it stays hidden until the "Settings" title is tapped 5 times.
 */
export const SHOW_TEST_TOOLS = import.meta.env.VITE_RELEASE !== "1";

const KEY = "book-stacker-rewards-v1";
const EVENT = "book-stacker-rewards-changed";
type Saved = { claimed: number[]; devUnlockAll: boolean; themesBook: boolean };

function load(): Saved {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return {
      claimed: Array.isArray(p.claimed) ? p.claimed.filter((n: unknown) => typeof n === "number") : [],
      devUnlockAll: p.devUnlockAll === true,
      themesBook: p.themesBook === true,
    };
  } catch {
    return { claimed: [], devUnlockAll: false, themesBook: false };
  }
}

function save(s: Saved) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event(EVENT));
}

/** True once the level has been finished at least once. */
export const levelFinished = (level: number) => !!loadProgress().levels[level]?.completed;

/** Colour themes: opened by their level, or all at once by the Book of Themes (Shop). */
export const THEME_FEATURES: Feature[] = ["skin-ocean", "skin-forest", "skin-pink"];

export function isUnlocked(f: Feature): boolean {
  const s = load();
  if (s.themesBook && THEME_FEATURES.includes(f)) return true;
  return (SHOW_TEST_TOOLS && s.devUnlockAll) || levelFinished(FEATURE_LEVEL[f]);
}

/** True when every colour theme can already be used (so the Book of Themes has nothing left to give). */
export const allThemesOpen = () => THEME_FEATURES.every(isUnlocked);
/** Bought the Book of Themes. */
export const hasThemesBook = () => load().themesBook;
/** Records the Book of Themes purchase (lib/legendaryBooks.ts takes the coins). */
export function grantThemesBook() {
  save({ ...load(), themesBook: true });
}

/**
 * Pays out every milestone that is finished but not yet claimed (power-ups,
 * coins) and returns them, so the win screen can show what was earned.
 * Features need no payout: isUnlocked reads progress directly.
 */
export function claimMilestones(): Milestone[] {
  const s = load();
  const earned = MILESTONES.filter((m) => !s.claimed.includes(m.level) && levelFinished(m.level));
  for (const m of earned) {
    for (const r of m.rewards) {
      if (r.kind === "powerups") grantPowerUps(r.give);
      if (r.kind === "coins") addCoins(r.amount);
    }
    s.claimed.push(m.level);
  }
  if (earned.length) save(s);
  return earned;
}

/** The next milestone not yet reached, or undefined when all are done. */
export function nextMilestone(): Milestone | undefined {
  return MILESTONES.find((m) => !levelFinished(m.level));
}

/** Testing builds only: a release build ignores a switch saved by an older test build. */
export const devUnlockAll = () => SHOW_TEST_TOOLS && load().devUnlockAll;
export function setDevUnlockAll(on: boolean) {
  save({ ...load(), devUnlockAll: on });
}
/** Developer: forget which rewards were paid, so they can be earned again. */
export function resetClaimedRewards() {
  save({ ...load(), claimed: [] });
}

/** Re-renders when unlocks change (developer switch, a claim). */
export function useUnlocks() {
  const [, setN] = useState(0);
  useEffect(() => {
    const on = () => setN((n) => n + 1);
    window.addEventListener(EVENT, on);
    window.addEventListener("storage", on);
    return () => {
      window.removeEventListener(EVENT, on);
      window.removeEventListener("storage", on);
    };
  }, []);
  return { isUnlocked, devUnlockAll: devUnlockAll() };
}

/* ───────────── Player titles: earned by the number of levels finished ───────────── */

export const TITLES: { from: number; name: string }[] = [
  { from: 0, name: "Apprentice" },
  { from: 10, name: "Bookkeeper" },
  { from: 25, name: "Librarian" },
  { from: 50, name: "Head Librarian" },
  { from: 80, name: "Master Librarian" },
];

export function levelsFinished(): number {
  return Object.values(loadProgress().levels).filter((l) => l.completed).length;
}

/** The player's title now, and the next one with how many more levels it takes. */
export function playerTitle(finished = levelsFinished()) {
  let i = 0;
  while (i + 1 < TITLES.length && finished >= TITLES[i + 1].from) i++;
  const next = TITLES[i + 1];
  return { title: TITLES[i].name, finished, next: next ? { name: next.name, left: next.from - finished } : null };
}

/* ───────────── Library: classic books open in sets ───────────── */

const CLASSIC_SETS: Feature[] = ["classics-2", "classics-3", "classics-4"];

/** How many classic books the Library shows: 4 with the Library, then 2 per set unlocked. */
export function classicsOpen(): number {
  return 4 + CLASSIC_SETS.filter((f) => isUnlocked(f)).length * 2;
}

/** Level that opens the classic book at this position in the list (0-based). */
export function classicLevel(index: number): number {
  if (index < 4) return FEATURE_LEVEL.library;
  const set = CLASSIC_SETS[Math.floor((index - 4) / 2)];
  return set ? FEATURE_LEVEL[set] : FEATURE_LEVEL[CLASSIC_SETS[CLASSIC_SETS.length - 1]];
}

/** Short text for one reward, e.g. "Library", "+3 Hints", "+100 coins". */
export function rewardLabel(r: Reward): string {
  if (r.kind === "feature") return FEATURE_NAMES[r.feature];
  if (r.kind === "coins") return `+${r.amount} coins`;
  const names: Record<keyof PowerUpStock, [string, string]> = { hint: ["Hint", "Hints"], move: ["Move", "Moves"], remove: ["Remove block", "Remove blocks"] };
  return (Object.entries(r.give) as [keyof PowerUpStock, number][])
    .filter(([, n]) => n > 0)
    .map(([k, n]) => `+${n} ${names[k][n === 1 ? 0 : 1]}`)
    .join(", ");
}
