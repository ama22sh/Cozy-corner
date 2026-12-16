/**
 * The one unfinished level the player can come back to. It is saved after
 * every move, so leaving a level (back button, main menu, closing the app)
 * keeps it. Starting a different level asks first: continue this one, or
 * abandon it, which costs a book like a lost level.
 */
import type { BookData, PlacedBook, ShelfData } from "@/game/types";

const KEY = "book-stacker-saved-game-v1";

export type SavedGame = {
  levelId: number;
  /** Shelves as played (removed blocks stay removed). */
  shelves: ShelfData[];
  placed: PlacedBook[];
  pending: BookData[];
  moves: number;
  history: PlacedBook[][];
  /** Time played so far (ms); the clock carries on from here. */
  elapsedMs?: number;
  /** A power-up was used in the level (it then gives one star less). */
  poweredUp?: boolean;
  savedAt: number;
};

export function loadSavedGame(): SavedGame | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const g = JSON.parse(raw);
    if (typeof g?.levelId !== "number" || !Array.isArray(g.placed) || !Array.isArray(g.pending)) return null;
    return g as SavedGame;
  } catch {
    return null;
  }
}

export function saveGame(g: SavedGame) {
  try {
    localStorage.setItem(KEY, JSON.stringify(g));
  } catch {
    /* storage unavailable: the level just can't be continued later */
  }
}

/** Forgets the saved level (finished, restarted or abandoned). */
export function clearSavedGame(levelId?: number) {
  try {
    if (levelId !== undefined && loadSavedGame()?.levelId !== levelId) return;
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
