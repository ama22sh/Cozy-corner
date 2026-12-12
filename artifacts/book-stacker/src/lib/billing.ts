/**
 * Real-money packs of coins and notes, and the one place a purchase goes
 * through.
 *
 * Billing is not connected yet. In the Android app this is where Google Play
 * Billing will be called (through the WebView bridge in mobile/App.tsx), with
 * each pack's `productId` set up in Play Console. Until then:
 *  - with test tools on (SHOW_TEST_TOOLS in lib/unlocks.ts) a purchase is a
 *    free test grant, clearly labelled, so the flow can be tried;
 *  - otherwise it reports that purchases open in the store version.
 * Prices are display prices in US dollars; the store's own price will replace
 * them once billing is wired.
 */
import { addCoins } from "@/lib/economy";
import { addNotes } from "@/lib/wallet";
import { SHOW_TEST_TOOLS } from "@/lib/unlocks";

export type Pack = {
  id: string;
  /** Play Console product id (to create there). */
  productId: string;
  currency: "coins" | "notes";
  amount: number;
  usd: number;
  /** Small ribbon, e.g. "Popular". */
  tag?: string;
};

export const PACKS: Pack[] = [
  // About 300 coins or 1 note per dollar, with more per dollar in the bigger packs.
  { id: "coins-s", productId: "coins_300", currency: "coins", amount: 300, usd: 0.99 },
  { id: "coins-m", productId: "coins_650", currency: "coins", amount: 650, usd: 1.99, tag: "+8%" },
  { id: "coins-l", productId: "coins_1750", currency: "coins", amount: 1750, usd: 4.99, tag: "Popular" },
  { id: "coins-xl", productId: "coins_3800", currency: "coins", amount: 3800, usd: 9.99, tag: "Best value" },
  { id: "notes-s", productId: "notes_1", currency: "notes", amount: 1, usd: 0.99 },
  { id: "notes-m", productId: "notes_2", currency: "notes", amount: 2, usd: 1.99 },
  { id: "notes-l", productId: "notes_6", currency: "notes", amount: 6, usd: 4.99, tag: "Popular" },
  { id: "notes-xl", productId: "notes_13", currency: "notes", amount: 13, usd: 9.99, tag: "Best value" },
];

export const formatUsd = (usd: number) => `$${usd.toFixed(2)}`;

/** True once real payments are connected (Google Play Billing). */
export const BILLING_READY = false;

export type PurchaseResult =
  | { ok: true; test: boolean; pack: Pack }
  | { ok: false; reason: "unavailable" | "cancelled" | "failed"; pack: Pack };

export async function purchasePack(pack: Pack): Promise<PurchaseResult> {
  if (!BILLING_READY) {
    if (!SHOW_TEST_TOOLS) return { ok: false, reason: "unavailable", pack };
    grant(pack);
    return { ok: true, test: true, pack };
  }
  // Google Play Billing goes here: ask the app for `pack.productId`, wait for
  // a verified purchase, then grant(pack) and acknowledge it.
  return { ok: false, reason: "unavailable", pack };
}

function grant(pack: Pack) {
  if (pack.currency === "coins") addCoins(pack.amount);
  else addNotes(pack.amount);
}
