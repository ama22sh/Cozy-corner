/**
 * Google Play Billing (expo-iap): coin and note packs, and Remove ads.
 *
 * The game owns what each product gives (artifacts/book-stacker/src/lib/billing.ts);
 * this file only talks to Google Play and passes purchases along:
 *
 *  game → app  { type: "billing-hello" }               the game is listening:
 *              app answers with the store prices, what the player owns
 *              (Remove ads), and any purchase not yet given to the player.
 *  game → app  { type: "billing-buy", id, productId }  start a purchase;
 *              answered { id, buy: "purchased" | "pending" | "cancelled" | "owned" | "failed" | "unavailable" }.
 *  game → app  { type: "billing-done", token }         the game gave the
 *              player that purchase: Play can now finish it (packs are
 *              consumed so they can be bought again; Remove ads is acknowledged).
 *  app → game  { billing: "products", products: [{ id, price }] }
 *              { billing: "owned", productIds }
 *              { billing: "purchase", productId, token }
 *
 * A purchase is only finished after the game confirms it gave the reward, so
 * nothing is lost if the app closes in between: Play lists it again at the
 * next start (and refunds it after 3 days if it's never finished).
 */
import { Platform } from "react-native";

type IapModule = typeof import("expo-iap");
type Purchase = import("expo-iap").Purchase;

const IAP: IapModule | null = (() => {
  if (Platform.OS !== "android") return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("expo-iap") as IapModule;
  } catch {
    return null; // Expo Go has no billing module
  }
})();

export const BILLING_READY = !!IAP;

/** Every product, as created in Play Console › Monetize › Products › In-app products. */
export const PRODUCT_IDS = [
  "coins_400",
  "coins_900",
  "coins_2500",
  "coins_5500",
  "notes_1",
  "notes_2",
  "notes_6",
  "notes_13",
  "remove_ads",
];
/** Bought once and kept (acknowledged, never consumed). */
const NON_CONSUMABLE = new Set(["remove_ads"]);

export type BillingEvent =
  | { billing: "products"; products: { id: string; price: string }[] }
  | { billing: "owned"; productIds: string[] }
  | { billing: "purchase"; productId: string; token: string };

export type BuyResult = "purchased" | "pending" | "cancelled" | "owned" | "failed" | "unavailable";

let send: (e: BillingEvent) => void = () => {};
let connected: Promise<boolean> | null = null;
/** Purchases the game hasn't confirmed yet, by token. */
const waiting = new Map<string, Purchase>();
/** A purchase in progress, answered when Play reports back. */
let buying: { productId: string; done: (r: BuyResult) => void } | null = null;

function connect(): Promise<boolean> {
  if (!IAP) return Promise.resolve(false);
  connected ??= (async () => {
    const ok = await IAP.initConnection();
    IAP.purchaseUpdatedListener((p) => onPurchase(p));
    IAP.purchaseErrorListener((e) => {
      const r: BuyResult =
        e.code === IAP.ErrorCode.UserCancelled
          ? "cancelled"
          : e.code === IAP.ErrorCode.AlreadyOwned
            ? "owned"
            : "failed";
      if (r === "owned" && e.productId) send({ billing: "owned", productIds: [e.productId] });
      buying?.done(r);
      buying = null;
    });
    return ok !== false;
  })().catch((e) => {
    if (__DEV__) console.warn("[billing] connect", e);
    connected = null; // try again next time
    return false;
  });
  return connected;
}

function onPurchase(p: Purchase) {
  const token = p.purchaseToken ?? p.id;
  if (p.purchaseState === "pending") {
    // Paid with cash or a slow method: Play tells us again once it's paid.
    if (buying?.productId === p.productId) {
      buying.done("pending");
      buying = null;
    }
    return;
  }
  if (p.purchaseState !== "purchased" || !token) return;
  waiting.set(token, p);
  send({ billing: "purchase", productId: p.productId, token });
  if (buying?.productId === p.productId) {
    buying.done("purchased");
    buying = null;
  }
}

/** The game is listening: prices, what's owned, and purchases still to give. */
export async function billingHello(sendToGame: (e: BillingEvent) => void) {
  send = sendToGame;
  if (!(await connect()) || !IAP) return;
  try {
    const products = (await IAP.fetchProducts({ skus: PRODUCT_IDS, type: "in-app" })) ?? [];
    send({
      billing: "products",
      products: (products as { id: string; displayPrice: string }[]).map((p) => ({ id: p.id, price: p.displayPrice })),
    });
  } catch (e) {
    if (__DEV__) console.warn("[billing] products", e);
  }
  try {
    const held = await IAP.getAvailablePurchases();
    const owned = held.filter((p) => NON_CONSUMABLE.has(p.productId) && p.purchaseState === "purchased").map((p) => p.productId);
    if (owned.length) send({ billing: "owned", productIds: owned });
    // Paid for but never given to the player (the app closed mid-way, or a pending payment went through).
    for (const p of held) onPurchase(p);
  } catch (e) {
    if (__DEV__) console.warn("[billing] purchases", e);
  }
}

/** Opens Google Play's purchase sheet for one product. */
export async function billingBuy(productId: string): Promise<BuyResult> {
  if (!PRODUCT_IDS.includes(productId)) return "failed";
  if (!(await connect()) || !IAP) return "unavailable";
  if (buying) return "failed"; // one at a time
  return new Promise<BuyResult>((resolve) => {
    // Play answers through the listeners; give up after 10 minutes.
    const timer = setTimeout(() => {
      buying = null;
      resolve("failed");
    }, 10 * 60 * 1000);
    buying = {
      productId,
      done: (r) => {
        clearTimeout(timer);
        resolve(r);
      },
    };
    IAP.requestPurchase({ request: { google: { skus: [productId] } }, type: "in-app" }).catch((e: unknown) => {
      if (__DEV__) console.warn("[billing] buy", e);
      buying?.done("failed");
      buying = null;
    });
  });
}

/** The game gave the player this purchase: finish it with Play. */
export async function billingDone(token: string) {
  const p = waiting.get(token);
  if (!p || !IAP) return;
  try {
    await IAP.finishTransaction({ purchase: p, isConsumable: !NON_CONSUMABLE.has(p.productId) });
    waiting.delete(token);
  } catch (e) {
    if (__DEV__) console.warn("[billing] finish", e);
  }
}
