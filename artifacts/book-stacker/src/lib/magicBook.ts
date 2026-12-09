/**
 * The Magical Book: a rare, costly item that skips the current level. It is
 * bought with notes in the Shop and kept in one stock for the whole game.
 * A skipped level counts as finished (the next level opens) but earns no
 * stars and no coins — replay it any time to earn those properly.
 */
import { useEffect, useState } from "react";
import { charge } from "@/lib/wallet";
import { loadProgress, recordLevelResult } from "@/lib/storage";

const KEY = "book-stacker-magic-book-v1";
const EVENT = "book-stacker-magic-book-changed";

/** Legendary books are bought with notes only. One Magical Book: 5 notes. */
export const MAGIC_BOOK_PRICE = 5;
/** The bundle: three books for a little less. */
export const MAGIC_BUNDLE = { count: 3, price: 13 };

export function loadMagicBooks(): number {
  try {
    const n = Number(localStorage.getItem(KEY));
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}

function save(n: number) {
  try {
    localStorage.setItem(KEY, String(Math.max(0, n)));
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event(EVENT));
}

/** Adds free books (the 30th-day login reward, see lib/dailyLogin.ts). */
export function grantMagicBooks(count: number): number {
  const n = loadMagicBooks() + Math.max(0, Math.floor(count));
  save(n);
  return n;
}

/** Buys books with notes. Returns the new count, or null when short. */
export function buyMagicBooks(size: "one" | "bundle"): number | null {
  const notes = size === "one" ? MAGIC_BOOK_PRICE : MAGIC_BUNDLE.price;
  const count = size === "one" ? 1 : MAGIC_BUNDLE.count;
  if (!charge({ coins: Infinity, notes }, "notes")) return null;
  const n = loadMagicBooks() + count;
  save(n);
  return n;
}

/**
 * Uses one book to skip a level: marks it finished (no stars) so the next one
 * opens. Returns false if the player has no book.
 */
export function spendMagicBook(levelId: number, totalLevels: number): boolean {
  const n = loadMagicBooks();
  if (n <= 0) return false;
  save(n - 1);
  const prev = loadProgress().levels[levelId];
  // A level already finished keeps its real result untouched.
  recordLevelResult(
    levelId,
    prev?.completed ? prev : { stars: 0, bestMoves: 9999, bestTime: 99999, completed: true },
    totalLevels,
  );
  return true;
}

/** Current count, kept up to date when it changes anywhere. */
export function useMagicBookCount(): number {
  const [n, setN] = useState(loadMagicBooks);
  useEffect(() => {
    const on = () => setN(loadMagicBooks());
    window.addEventListener(EVENT, on);
    window.addEventListener("storage", on);
    return () => {
      window.removeEventListener(EVENT, on);
      window.removeEventListener("storage", on);
    };
  }, []);
  return n;
}
