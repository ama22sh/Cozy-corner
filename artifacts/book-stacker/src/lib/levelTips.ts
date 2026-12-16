/**
 * One-time tips on the level that first brings in something new (turning
 * books, wooden blocks, a move limit, a time limit). Found from the level data,
 * so a tip follows its feature if levels change. Each shows once per device;
 * the clock stands still while it's open (pages/Game.tsx).
 */
import { levels } from "@/game/levels";
import type { Level } from "@/game/types";
import type { TutorialTarget } from "./tutorial";

const KEY = "book-stacker-tips-v1";

export type LevelTip = { id: string; title: string; text: string; target?: TutorialTarget };

type TipDef = {
  id: string;
  has: (l: Level) => boolean;
  tip: (l: Level) => Omit<LevelTip, "id">;
};

const fmtTime = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : `${s} seconds`);

/** The level that reminds players the room itself can be tapped (lamp, quote and so on). */
export const ROOM_TIP_LEVEL = 11;

const DEFS: TipDef[] = [
  {
    id: "lamp",
    has: (l) => l.id === ROOM_TIP_LEVEL,
    tip: () => ({
      title: "Your room is alive",
      text: "Tap the lamp to switch the light off or on, and tap the quote on the wall to read it. Look around: other things in the room can be tapped too!",
      target: "lamp",
    }),
  },
  {
    id: "rotate",
    has: (l) => l.books.some((b) => b.rotatable),
    tip: () => ({
      title: "Turning books",
      text: "Some books show a ↻ button: tap it to turn the book on its side, then place it. Look for the books that only fit when turned.",
      target: "tray",
    }),
  },
  {
    id: "blocks",
    has: (l) => l.shelves.some((s) => (s.blockedCells?.length ?? 0) > 0),
    tip: () => ({
      title: "Wooden blocks",
      text: "Some spaces in this cupboard are filled with wooden blocks: no book can go there, so plan around them. Stuck? The Remove block power-up clears one.",
      target: "cupboard",
    }),
  },
  {
    id: "moves",
    has: (l) => !!l.constraints?.moveLimit,
    tip: (l) => ({
      title: "Move limit",
      text: `This level gives you only ${l.constraints!.moveLimit} moves (the counter at the top shows how many are left). Every book you shelve is a move, so plan before you place!`,
      target: "moves",
    }),
  },
  {
    id: "time",
    has: (l) => !!l.constraints?.timeLimit,
    tip: (l) => ({
      title: "Time limit",
      text: `Beat the clock: shelve every book within ${fmtTime(l.constraints!.timeLimit!)}. Pausing stops the clock.`,
      target: "time",
    }),
  },
];

/** The first level (by number) that has each feature. */
const FIRST: Record<string, number | undefined> = Object.fromEntries(
  DEFS.map((d) => [d.id, [...levels].sort((a, b) => a.id - b.id).find(d.has)?.id]),
);

function seen(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export function markTipSeen(id: string): void {
  try {
    localStorage.setItem(KEY, JSON.stringify([...new Set([...seen(), id])]));
  } catch {
    /* storage blocked */
  }
}

/** Tips this level introduces that haven't been shown on this device yet. */
export function tipsFor(level: Level): LevelTip[] {
  const done = seen();
  return DEFS.filter((d) => FIRST[d.id] === level.id && !done.includes(d.id)).map((d) => ({ id: d.id, ...d.tip(level) }));
}
