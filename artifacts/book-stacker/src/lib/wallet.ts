/**
 * The two currencies and paying with either:
 *  - coins: earned mostly by playing (levels, stories, daily gifts);
 *  - notes: rare and premium, about 500 coins each (big daily chests, bought, or traded for coins).
 * Every Shop item has a price in both; the player picks which to pay with.
 */
import { useEffect, useState } from "react";
import { ECONOMY_EVENT, loadEconomy, saveEconomy } from "@/lib/economy";

export type Currency = "coins" | "notes";
export type Price = { coins: number; notes: number };

/** Roughly how many coins one note is worth. */
export const COINS_PER_NOTE = 500;

/** Notes bought with coins in the Shop: bigger trades are a little cheaper per note. */
export const NOTE_TRADES = [
  { notes: 1, coins: 500 },
  { notes: 3, coins: 1250 },
  { notes: 5, coins: 2200 },
] as const;

/** Trades coins for notes. False when there aren't enough coins. */
export function tradeCoinsForNotes(notes: number, coins: number): boolean {
  const e = loadEconomy();
  if (e.coins < coins) return false;
  e.coins -= coins;
  e.notes += notes;
  saveEconomy(e);
  return true;
}

export function canAfford(price: Price, currency: Currency): boolean {
  return loadEconomy()[currency] >= price[currency];
}

/** Takes the price in the chosen currency. False when there isn't enough. */
export function charge(price: Price, currency: Currency): boolean {
  const e = loadEconomy();
  const cost = price[currency];
  if (e[currency] < cost) return false;
  e[currency] -= cost;
  saveEconomy(e);
  return true;
}

export function addNotes(n: number) {
  const e = loadEconomy();
  e.notes = Math.max(0, e.notes + Math.floor(n));
  saveEconomy(e);
}

/** Coins and notes on hand, kept current when either changes anywhere. */
export function useWallet(): { coins: number; notes: number } {
  const read = () => {
    const e = loadEconomy();
    return { coins: e.coins, notes: e.notes };
  };
  const [w, setW] = useState(read);
  useEffect(() => {
    const on = () => setW(read());
    window.addEventListener(ECONOMY_EVENT, on);
    window.addEventListener("storage", on);
    return () => {
      window.removeEventListener(ECONOMY_EVENT, on);
      window.removeEventListener("storage", on);
    };
  }, []);
  return w;
}
