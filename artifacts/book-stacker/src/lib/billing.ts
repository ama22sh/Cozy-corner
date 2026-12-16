/**
 * Real-money purchases: coin and note packs, and Remove ads.
 *
 * In the Android app they go through Google Play Billing (mobile/billing.ts),
 * over the WebView bridge. Each product's `productId` must exist in Play
 * Console › Monetize › Products › In-app products, with the same id.
 *
 *  - Buying: the app opens Google Play's sheet. When Play reports the
 *    purchase, the app sends it here ("purchase" event); the reward is given
 *    once per purchase token, and only then does the app finish it with Play.
 *    A purchase that completes later (a pending payment, or the app closed
 *    mid-way) arrives the same way at the next start.
 *  - Remove ads is owned for good: Play lists it on every start, so it comes
 *    back on a new phone or after reinstalling.
 *  - Prices shown are Google Play's own, in the player's currency, once Play
 *    has sent them; until then the US dollar prices below.
 *
 * Without Google Play (a browser, Expo Go, or an APK installed outside Play):
 * with test tools on (SHOW_TEST_TOOLS) a purchase is a free, clearly
 * labelled test grant; otherwise it says purchases open in the store version.
 *
 * Purchases are checked by Google Play on the phone only: there's no server
 * check of purchase tokens yet (see the note in docs/billing.md).
 */
import { useEffect, useState } from "react";
import { addCoins } from "@/lib/economy";
import { addNotes } from "@/lib/wallet";
import { SHOW_TEST_TOOLS } from "@/lib/unlocks";
import { setAdsRemoved } from "@/lib/ads";

export type Pack = {
  id: string;
  /** Play Console product id. */
  productId: string;
  currency: "coins" | "notes";
  amount: number;
  usd: number;
  /** Small ribbon, e.g. "Popular". */
  tag?: string;
};

export const PACKS: Pack[] = [
  // About 400 coins or 1 note per dollar, with more per dollar in the bigger packs
  // (coins: +12%, +24%, +36%; a note trades for 450 coins, see NOTE_TRADES).
  { id: "coins-s", productId: "coins_400", currency: "coins", amount: 400, usd: 0.99 },
  { id: "coins-m", productId: "coins_900", currency: "coins", amount: 900, usd: 1.99, tag: "+12%" },
  { id: "coins-l", productId: "coins_2500", currency: "coins", amount: 2500, usd: 4.99, tag: "Popular" },
  { id: "coins-xl", productId: "coins_5500", currency: "coins", amount: 5500, usd: 9.99, tag: "Best value" },
  { id: "notes-s", productId: "notes_1", currency: "notes", amount: 1, usd: 0.99 },
  { id: "notes-m", productId: "notes_2", currency: "notes", amount: 2, usd: 1.99 },
  { id: "notes-l", productId: "notes_6", currency: "notes", amount: 6, usd: 4.99, tag: "Popular" },
  { id: "notes-xl", productId: "notes_13", currency: "notes", amount: 13, usd: 9.99, tag: "Best value" },
];

/**
 * Remove ads: a one-time purchase (non-consumable, id `remove_ads`). Turns
 * off the full-screen ads and the ad on the home room's book; rewarded ads
 * stay as the player's choice (lib/ads.ts).
 */
export const REMOVE_ADS = { productId: "remove_ads", usd: 4.99 };

export const formatUsd = (usd: number) => `$${usd.toFixed(2)}`;

/* ───────────── The bridge ───────────── */

const w = window as unknown as {
  __cozyNative?: { billing?: boolean };
  ReactNativeWebView?: { postMessage(m: string): void };
};

/** In the Android app, with Google Play Billing built in. */
export const billingAvailable = () => !!w.ReactNativeWebView && w.__cozyNative?.billing === true;

const post = (m: object) => w.ReactNativeWebView?.postMessage(JSON.stringify(m));

type BuyAnswer = "purchased" | "pending" | "cancelled" | "owned" | "failed" | "unavailable";

function askBuy(productId: string): Promise<BuyAnswer> {
  return new Promise((resolve) => {
    const id = Math.random().toString(36).slice(2);
    const timer = setTimeout(() => finish("failed"), 15 * 60 * 1000);
    function finish(v: BuyAnswer) {
      clearTimeout(timer);
      window.removeEventListener("cozy-native", onAnswer);
      resolve(v);
    }
    function onAnswer(e: Event) {
      const d = (e as CustomEvent<{ id?: string; buy?: BuyAnswer }>).detail;
      if (d?.id === id) finish(d.buy ?? "failed");
    }
    window.addEventListener("cozy-native", onAnswer);
    post({ type: "billing-buy", id, productId });
  });
}

/* ───────────── Store prices ───────────── */

const EVENT = "cozy-billing-changed";
const prices = new Map<string, string>();

/** Google Play's price for a product (e.g. "₹89.00"), or the US dollar price until Play has answered. */
export function usePrice(productId: string, usd: number): string {
  const [price, setPrice] = useState(() => prices.get(productId) ?? formatUsd(usd));
  useEffect(() => {
    const update = () => setPrice(prices.get(productId) ?? formatUsd(usd));
    update();
    window.addEventListener(EVENT, update);
    return () => window.removeEventListener(EVENT, update);
  }, [productId, usd]);
  return price;
}

/* ───────────── Giving purchases, once each ───────────── */

/** Purchase tokens already given (backed up with the account, so a restore can't give them twice). */
const GRANTED_KEY = "book-stacker-iap-granted-v1";

function granted(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(GRANTED_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((t): t is string => typeof t === "string") : [];
  } catch {
    return [];
  }
}

function markGranted(token: string) {
  try {
    localStorage.setItem(GRANTED_KEY, JSON.stringify([...granted(), token].slice(-300)));
  } catch {
    /* ignore */
  }
}

/** Gives what a product is worth. False for an unknown product. */
function give(productId: string): boolean {
  if (productId === REMOVE_ADS.productId) {
    setAdsRemoved();
    return true;
  }
  const pack = PACKS.find((p) => p.productId === productId);
  if (!pack) return false;
  if (pack.currency === "coins") addCoins(pack.amount);
  else addNotes(pack.amount);
  return true;
}

function onPurchase(productId: string, token: string) {
  if (!granted().includes(token)) {
    if (!give(productId)) return; // unknown product: leave it unfinished
    markGranted(token);
  }
  // Given (now or before): Play can finish it.
  post({ type: "billing-done", token });
}

/**
 * Once, at start-up (App.tsx): listens for Google Play's prices, owned
 * products and purchases, and asks the app for them.
 */
export function installBilling() {
  if (!billingAvailable()) return;
  window.addEventListener("cozy-native", (e) => {
    const d = (e as CustomEvent<Record<string, unknown>>).detail;
    if (!d || typeof d.billing !== "string") return;
    if (d.billing === "products" && Array.isArray(d.products)) {
      for (const p of d.products as { id?: unknown; price?: unknown }[]) {
        if (typeof p?.id === "string" && typeof p.price === "string" && p.price) prices.set(p.id, p.price);
      }
      window.dispatchEvent(new Event(EVENT));
    } else if (d.billing === "owned" && Array.isArray(d.productIds)) {
      if (d.productIds.includes(REMOVE_ADS.productId)) setAdsRemoved();
    } else if (d.billing === "purchase" && typeof d.productId === "string" && typeof d.token === "string") {
      onPurchase(d.productId, d.token);
    }
  });
  post({ type: "billing-hello" });
}

/* ───────────── Buying ───────────── */

export type PurchaseReason = "unavailable" | "cancelled" | "failed" | "pending";
export type PurchaseResult = { ok: true; test: boolean } | { ok: false; reason: PurchaseReason };

/** Buys one product. The reward itself is given by onPurchase, before this answers. */
async function buy(productId: string): Promise<PurchaseResult> {
  if (billingAvailable()) {
    const r = await askBuy(productId);
    if (r === "purchased" || r === "owned") return { ok: true, test: false };
    if (r === "pending" || r === "cancelled" || r === "failed") return { ok: false, reason: r };
    // "unavailable": no Google Play here (e.g. an APK installed outside Play): fall through.
  }
  if (!SHOW_TEST_TOOLS) return { ok: false, reason: "unavailable" };
  give(productId);
  return { ok: true, test: true };
}

export const purchasePack = (pack: Pack) => buy(pack.productId);
export const purchaseRemoveAds = () => buy(REMOVE_ADS.productId);

/** What to tell the player after a purchase that didn't go through. */
export function purchaseMessage(reason: PurchaseReason, what: string): string | null {
  switch (reason) {
    case "pending":
      return `Your payment is still being processed. ${what} will be added as soon as Google Play confirms it.`;
    case "unavailable":
      return "Purchases with real money open in the store version of the game.";
    case "failed":
      return "The purchase didn't go through. Nothing was charged.";
    default:
      return null; // cancelled: nothing to say
  }
}
