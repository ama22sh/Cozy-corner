/**
 * Play limit ("books"). The player holds up to MAX_BOOKS; losing a level
 * costs one. While below the max, one book comes back every REFILL_MS.
 * Extra books can be bought with coins in the Shop.
 *
 * Stored as { books, since }: `since` is when the current refill countdown
 * began. Refills are computed lazily from the clock on every read, so they
 * keep accruing while the game is closed.
 */
import { serverNow } from "@/lib/serverConfig";
import { useEffect, useState } from "react";
import { charge, type Currency, type Price } from "@/lib/wallet";

const KEY = "book-stacker-lives-v1";
const EVENT = "book-stacker-lives-changed";

export const MAX_BOOKS = 5;
export const REFILL_MS = 2 * 60 * 60 * 1000;

/** Shop prices, in coins or notes. */
export const BOOK_PRICES: Record<"one" | "full", Price> = {
  one: { coins: 100, notes: 1 },
  full: { coins: 450, notes: 1 },
};

type Stored = { books: number; since: number };

export type Lives = {
  books: number;
  /** ms until the next book refills; null when full. */
  nextInMs: number | null;
};

function read(): Stored {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (typeof p.books === "number" && typeof p.since === "number") return p;
    }
  } catch {
    /* ignore */
  }
  return { books: MAX_BOOKS, since: serverNow() };
}

function write(s: Stored) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event(EVENT));
}

/** Applies any refills that have come due and returns the current state. */
function settle(now = serverNow()): Stored {
  const s = read();
  if (s.books >= MAX_BOOKS) return { books: s.books, since: now };
  const earned = Math.floor((now - s.since) / REFILL_MS);
  if (earned <= 0) return s;
  const books = Math.min(MAX_BOOKS, s.books + earned);
  const since = books >= MAX_BOOKS ? now : s.since + earned * REFILL_MS;
  const next = { books, since };
  write(next);
  return next;
}

export function getLives(now = serverNow()): Lives {
  const s = settle(now);
  return {
    books: s.books,
    nextInMs: s.books >= MAX_BOOKS ? null : Math.max(0, s.since + REFILL_MS - now),
  };
}

/** Takes one book for a lost level. */
export function loseBook(): Lives {
  const now = serverNow();
  const s = settle(now);
  if (s.books <= 0) return getLives(now);
  // Losing from full starts the refill countdown now.
  write({ books: s.books - 1, since: s.books >= MAX_BOOKS ? now : s.since });
  return getLives(now);
}

/** One book from a rewarded ad. Returns false when already full. */
export function grantBook(): boolean {
  const now = serverNow();
  const s = settle(now);
  if (s.books >= MAX_BOOKS) return false;
  const books = s.books + 1;
  write({ books, since: books >= MAX_BOOKS ? now : s.since });
  return true;
}

/** Buys books with coins or notes. Returns false when short or already full. */
export function buyBooks(kind: "one" | "full", currency: Currency = "coins"): boolean {
  const now = serverNow();
  const s = settle(now);
  if (s.books >= MAX_BOOKS) return false;
  if (!charge(BOOK_PRICES[kind], currency)) return false;
  const books = kind === "one" ? s.books + 1 : MAX_BOOKS;
  write({ books, since: books >= MAX_BOOKS ? now : s.since });
  return true;
}

export function formatCountdown(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = m.toString().padStart(2, "0");
  const ss = s.toString().padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${m}:${ss}`;
}

/** Live view of the player's books, ticking every second. */
export function useLives(): Lives {
  const [lives, setLives] = useState<Lives>(() => getLives());
  useEffect(() => {
    const update = () => setLives(getLives());
    const t = setInterval(update, 1000);
    window.addEventListener(EVENT, update);
    window.addEventListener("storage", update);
    return () => {
      clearInterval(t);
      window.removeEventListener(EVENT, update);
      window.removeEventListener("storage", update);
    };
  }, []);
  return lives;
}

/**
 * Just the number of books left. Unlike useLives (whose refill countdown
 * changes every second), this only re-renders when the count changes — use
 * it on heavy screens like the game board.
 */
export function useBookCount(): number {
  const [books, setBooks] = useState(() => getLives().books);
  useEffect(() => {
    // Same number → React skips the re-render.
    const update = () => setBooks(getLives().books);
    const t = setInterval(update, 1000);
    window.addEventListener(EVENT, update);
    window.addEventListener("storage", update);
    return () => {
      clearInterval(t);
      window.removeEventListener(EVENT, update);
      window.removeEventListener("storage", update);
    };
  }, []);
  return books;
}
