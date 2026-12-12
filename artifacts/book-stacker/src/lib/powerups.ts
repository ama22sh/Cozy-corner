/**
 * Power-ups (Hint, Move, Remove block) the player owns. One shared stock for
 * the whole game, not per level: using one in any level uses it up, and more
 * can be bought with coins or notes in the Shop. A use is only taken when the power-up
 * really did its job (a hint found, a moved book put back on a shelf, a block
 * cleared).
 */
import { useEffect, useState } from "react";
import { charge, type Currency, type Price } from "@/lib/wallet";

const KEY = "book-stacker-powerups-v1";
const EVENT = "book-stacker-powerups-changed";

export type PowerUpKind = "hint" | "move" | "remove";
export type PowerUpStock = Record<PowerUpKind, number>;

/** What a new player starts with. */
const STARTING: PowerUpStock = { hint: 3, move: 3, remove: 1 };

/** Shop prices for one use, in coins or notes. */
export const POWERUP_PRICES: Record<PowerUpKind, Price> = {
  hint: { coins: 200, notes: 1 },
  move: { coins: 200, notes: 1 },
  remove: { coins: 250, notes: 1 },
};

export function loadPowerUps(): PowerUpStock {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw);
      const n = (v: unknown) => (typeof v === "number" && v >= 0 ? Math.floor(v) : 0);
      return { hint: n(p.hint), move: n(p.move), remove: n(p.remove) };
    }
  } catch {
    /* ignore */
  }
  return { ...STARTING };
}

function save(s: PowerUpStock) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event(EVENT));
}

/** Takes one use of a power-up. Returns false if none were left. */
export function consumePowerUp(kind: PowerUpKind): boolean {
  const s = loadPowerUps();
  if (s[kind] <= 0) return false;
  s[kind] -= 1;
  save(s);
  return true;
}

/** Adds free power-ups (level rewards, see lib/unlocks.ts). */
export function grantPowerUps(give: Partial<PowerUpStock>): PowerUpStock {
  const s = loadPowerUps();
  for (const k of Object.keys(give) as PowerUpKind[]) s[k] += Math.max(0, give[k] ?? 0);
  save(s);
  return s;
}

/** Paying with a note gets this many uses (a note is worth about 500 coins). */
export const POWERUPS_PER_NOTE = 2;

/** Buys one use with coins, or two with a note. Returns the new stock, or null when short. */
export function buyPowerUp(kind: PowerUpKind, currency: Currency = "coins"): PowerUpStock | null {
  if (!charge(POWERUP_PRICES[kind], currency)) return null;
  const s = loadPowerUps();
  s[kind] += currency === "notes" ? POWERUPS_PER_NOTE : 1;
  save(s);
  return s;
}

/** The current stock, kept up to date when it changes anywhere. */
export function usePowerUpStock(): PowerUpStock {
  const [stock, setStock] = useState(loadPowerUps);
  useEffect(() => {
    const on = () => setStock(loadPowerUps());
    window.addEventListener(EVENT, on);
    window.addEventListener("storage", on);
    return () => {
      window.removeEventListener(EVENT, on);
      window.removeEventListener("storage", on);
    };
  }, []);
  return stock;
}
