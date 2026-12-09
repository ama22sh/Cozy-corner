/**
 * The two legendary books sold beside the Magical Book in the Shop:
 *  - Book of Themes: opens every colour theme at once (one-time purchase).
 *  - Book of Power: 5 Hints, 5 Moves and 5 Remove blocks (buy as often as you like).
 */
import { grantPowerUps } from "@/lib/powerups";
import { charge } from "@/lib/wallet";
import { allThemesOpen, grantThemesBook } from "@/lib/unlocks";

/** Legendary books are bought with notes only. */
export const THEMES_BOOK_PRICE = 9;
export const POWER_BOOK_PRICE = 2;
const inNotes = (notes: number) => ({ coins: Infinity, notes });
export const POWER_BOOK_GIVES = { hint: 5, move: 5, remove: 5 };

/** "owned" when every theme is already open; "short" when coins are too few. */
export function buyThemesBook(): "ok" | "owned" | "short" {
  if (allThemesOpen()) return "owned";
  if (!charge(inNotes(THEMES_BOOK_PRICE), "notes")) return "short";
  grantThemesBook();
  return "ok";
}

export function buyPowerBook(): "ok" | "short" {
  if (!charge(inNotes(POWER_BOOK_PRICE), "notes")) return "short";
  grantPowerUps(POWER_BOOK_GIVES);
  return "ok";
}
