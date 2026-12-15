/**
 * Ads (AdMob), and when they may appear.
 *
 * The Android app shows them (mobile/ads.ts); the game asks through the
 * WebView bridge and gets an answer back as a "cozy-native" event. In a
 * plain browser there are no ads, except in development, where a stand-in
 * ad lets the flows be tried.
 *
 *  - Rewarded ads: the player chooses to watch one for a reward
 *    (+1 Life, double a level's coins). At most REWARDED_PER_DAY a day.
 *  - Full-screen ads: when leaving every finished level (won or lost), except
 *    the very first one (the tutorial) and right after a rewarded ad.
 *  - Leaving a level before finishing it: every EXIT_AD_EVERY such exits, not
 *    within EXIT_AD_GAP_MS of another full-screen ad.
 */
import { useEffect, useState } from "react";
import { audio } from "@/lib/audio";
import { serverNow } from "@/lib/serverConfig";

export const REWARDED_PER_DAY = 10;
/** The first level ever finished (the tutorial) has no ad. */
const FIRST_AD_AFTER = 1;
/** Every finished level. */
const INTERSTITIAL_EVERY = 1;
const INTERSTITIAL_GAP_MS = 0;
const EXIT_AD_EVERY = 2;
const EXIT_AD_GAP_MS = 60 * 1000;
/** No full-screen ad this soon after a rewarded one. */
const AFTER_REWARDED_MS = 2 * 60 * 1000;

const KEY = "cozy-ads-v1";
const EVENT = "cozy-ads-changed";

type Pacing = {
  /** Finished levels (won or lost) since install, and since the last full-screen ad. */
  ends: number;
  endsSinceAd: number;
  /** Levels left unfinished since the last ad for doing so. */
  exitsSinceAd: number;
  lastAdAt: number;
  lastRewardedAt: number;
  /** Rewarded ads watched today (day = server date). */
  day: string;
  rewardedToday: number;
};

const today = () => new Date(serverNow()).toISOString().slice(0, 10);

function read(): Pacing {
  const fresh: Pacing = { ends: 0, endsSinceAd: 0, exitsSinceAd: 0, lastAdAt: 0, lastRewardedAt: 0, day: today(), rewardedToday: 0 };
  try {
    const p = { ...fresh, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") } as Pacing;
    if (p.day !== fresh.day) return { ...p, day: fresh.day, rewardedToday: 0 };
    return p;
  } catch {
    return fresh;
  }
}

function write(p: Pacing) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event(EVENT));
}

/* ───────────── Remove ads (bought in Settings) ───────────── */

/**
 * Bought once: no more full-screen ads and no ad on the home room's book.
 * Rewarded ads stay, as the player's own choice. Saved under a book-stacker-
 * key, so it backs up with the account (lib/cloud.ts).
 */
const NO_ADS_KEY = "book-stacker-no-ads-v1";

export function adsRemoved(): boolean {
  try {
    return localStorage.getItem(NO_ADS_KEY) === "1";
  } catch {
    return false;
  }
}

export function setAdsRemoved() {
  try {
    localStorage.setItem(NO_ADS_KEY, "1");
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event(EVENT));
}

/** Whether Remove ads was bought, kept up to date. */
export function useAdsRemoved(): boolean {
  const [removed, setRemoved] = useState(adsRemoved);
  useEffect(() => {
    const update = () => setRemoved(adsRemoved());
    window.addEventListener(EVENT, update);
    return () => window.removeEventListener(EVENT, update);
  }, []);
  return removed;
}

/* ───────────── The bridge ───────────── */

const w = window as unknown as {
  __cozyNative?: { ads?: boolean };
  ReactNativeWebView?: { postMessage(m: string): void };
};

const NATIVE = () => !!w.ReactNativeWebView && w.__cozyNative?.ads === true;
/** Development in a browser: a stand-in ad instead of a real one. */
const STAND_IN = () => import.meta.env.DEV && !w.ReactNativeWebView;

export function adsAvailable(): boolean {
  return NATIVE() || STAND_IN();
}

type AdResult = "rewarded" | "shown" | "closed" | "unavailable";

function ask<T>(message: object, key: string, timeoutMs: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const id = Math.random().toString(36).slice(2);
    const timer = setTimeout(() => finish(fallback), timeoutMs);
    function finish(v: T) {
      clearTimeout(timer);
      window.removeEventListener("cozy-native", onAnswer);
      resolve(v);
    }
    function onAnswer(e: Event) {
      const d = (e as CustomEvent<Record<string, unknown> & { id?: string }>).detail;
      if (d?.id === id) finish(d[key] as T);
    }
    window.addEventListener("cozy-native", onAnswer);
    w.ReactNativeWebView!.postMessage(JSON.stringify({ ...message, id }));
  });
}

let busy = false;

async function show(kind: "rewarded" | "interstitial"): Promise<AdResult> {
  if (busy) return "unavailable";
  busy = true;
  audio.pauseForAd();
  try {
    if (NATIVE()) return await ask<AdResult>({ type: "ad-show", kind }, "ad", 10 * 60 * 1000, "unavailable");
    if (STAND_IN()) return await standInAd(kind);
    return "unavailable";
  } finally {
    audio.resumeAfterAd();
    busy = false;
  }
}

/* ───────────── Rewarded ads ───────────── */

export function rewardedLeftToday(): number {
  return Math.max(0, REWARDED_PER_DAY - read().rewardedToday);
}

/** How many rewarded ads are left today, kept up to date. */
export function useRewardedLeft(): number {
  const [left, setLeft] = useState(rewardedLeftToday);
  useEffect(() => {
    const update = () => setLeft(rewardedLeftToday());
    window.addEventListener(EVENT, update);
    return () => window.removeEventListener(EVENT, update);
  }, []);
  return left;
}

/**
 * Shows a rewarded ad. "rewarded" means it was watched to the end: give the
 * reward. "closed": closed early. "unavailable": none could be shown
 * (also when today's limit is reached).
 */
export async function watchRewardedAd(): Promise<AdResult> {
  if (!adsAvailable() || rewardedLeftToday() <= 0) return "unavailable";
  const r = await show("rewarded");
  if (r === "rewarded") {
    const p = read();
    write({ ...p, rewardedToday: p.rewardedToday + 1, lastRewardedAt: Date.now() });
  }
  return r;
}

/* ───────────── Full-screen ads ───────────── */

/** Call once per finished level, won or lost. */
export function countLevelEnd() {
  const p = read();
  write({ ...p, ends: p.ends + 1, endsSinceAd: p.endsSinceAd + 1 });
}

/** Shows a full-screen ad if one is due (leaving a finished level). Never waits for one to load. */
export function maybeShowInterstitial() {
  if (!adsAvailable() || adsRemoved()) return;
  const p = read();
  const now = Date.now();
  if (p.ends < FIRST_AD_AFTER) return;
  if (p.endsSinceAd < INTERSTITIAL_EVERY) return;
  if (now - p.lastAdAt < INTERSTITIAL_GAP_MS) return;
  if (now - p.lastRewardedAt < AFTER_REWARDED_MS) return;
  void show("interstitial").then((r) => {
    if (r === "shown") write({ ...read(), endsSinceAd: 0, lastAdAt: Date.now() });
  });
}

/**
 * Leaving a level before finishing it (menu, back, another screen): sometimes
 * a full-screen ad, every EXIT_AD_EVERY such exits. Never waits for one to load.
 */
export function maybeShowExitAd() {
  if (!adsAvailable() || adsRemoved()) return;
  const p = read();
  const now = Date.now();
  const exits = p.exitsSinceAd + 1;
  write({ ...p, exitsSinceAd: exits });
  if (p.ends < FIRST_AD_AFTER || exits < EXIT_AD_EVERY) return;
  if (now - p.lastAdAt < EXIT_AD_GAP_MS || now - p.lastRewardedAt < AFTER_REWARDED_MS) return;
  void show("interstitial").then((r) => {
    if (r === "shown") write({ ...read(), exitsSinceAd: 0, lastAdAt: Date.now() });
  });
}

/* ───────────── Privacy choices ───────────── */

export function adPrivacyAvailable(): boolean {
  return NATIVE();
}

/** Opens Google's ad privacy form; "not-needed" where the region has none. */
export function openAdPrivacyOptions(): Promise<"shown" | "not-needed" | "unavailable"> {
  if (!NATIVE()) return Promise.resolve("unavailable");
  return ask({ type: "ad-privacy" }, "privacy", 5 * 60 * 1000, "unavailable" as const);
}

/* ───────────── Ad Inspector (Settings › Testing) ───────────── */

/**
 * Asks the Android app to open Google's Ad Inspector. "opened" when it did
 * (and was closed again), otherwise a sentence saying why it couldn't.
 */
export function openAdInspector(): Promise<string> {
  if (!w.ReactNativeWebView) return Promise.resolve("The Ad Inspector only opens in the Android app.");
  if (!NATIVE()) return Promise.resolve("This build of the app has no ads module.");
  return ask({ type: "ad-inspector" }, "inspector", 10 * 60 * 1000, "No answer from the app.");
}

/* ───────────── Development stand-in ───────────── */

function standInAd(kind: "rewarded" | "interstitial"): Promise<AdResult> {
  return new Promise((resolve) => {
    const box = document.createElement("div");
    box.dataset.testid = "stand-in-ad";
    box.style.cssText =
      "position:fixed;inset:0;z-index:5000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;background:#111;color:#eee;font:16px sans-serif";
    const label = document.createElement("div");
    label.textContent = kind === "rewarded" ? "Test rewarded ad (development only)" : "Test full-screen ad (development only)";
    box.appendChild(label);
    const button = (text: string, testId: string, result: AdResult) => {
      const b = document.createElement("button");
      b.textContent = text;
      b.dataset.testid = testId;
      b.style.cssText = "padding:10px 18px;border:1px solid #888;border-radius:8px;background:#333;color:#fff";
      b.onclick = () => {
        box.remove();
        resolve(result);
      };
      box.appendChild(b);
    };
    if (kind === "rewarded") {
      button("Watch to the end", "stand-in-ad-finish", "rewarded");
      button("Close early", "stand-in-ad-close", "closed");
    } else {
      button("Close ad", "stand-in-ad-finish", "shown");
    }
    document.body.appendChild(box);
  });
}

/* ───────────── The ad book (home room) ───────────── */

/**
 * Keeps the app's native ad on `el` (the open book's blank pages in the home
 * room) while `visible`. The ad is a native view on top of the game, so it
 * is hidden whenever a popup (role="dialog") is open. While this is mounted
 * the app keeps the ad loaded; leaving the room drops it.
 * In a development browser the pages show a stand-in instead.
 */
export function useAdBookSlot(el: HTMLElement | null, visible: boolean, skew = { x: 0, y: 0 }) {
  useEffect(() => {
    if (!NATIVE() || !el) return;
    let last = "";
    const send = () => {
      const show = visible && !document.querySelector('[role="dialog"]') && !document.hidden;
      const r = el.getBoundingClientRect();
      const rect = show
        ? { x: r.left, y: r.top, w: r.width, h: r.height, vw: window.innerWidth, vh: window.innerHeight }
        : null;
      // `rect` is the box before tilting; the app tilts it by `skew` (degrees) around its centre.
      const msg = JSON.stringify({ type: "ad-book", room: true, rect, skew });
      if (msg === last) return;
      last = msg;
      w.ReactNativeWebView?.postMessage(msg);
    };
    send();
    // Measuring forces layout, so DOM changes are checked at most once a frame.
    let frame = 0;
    const soon = () => {
      if (!frame) frame = requestAnimationFrame(() => ((frame = 0), send()));
    };
    const mo = new MutationObserver(soon);
    mo.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("resize", soon);
    document.addEventListener("visibilitychange", soon);
    const t = setInterval(soon, 1000);
    return () => {
      mo.disconnect();
      clearInterval(t);
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", soon);
      document.removeEventListener("visibilitychange", soon);
      w.ReactNativeWebView?.postMessage(JSON.stringify({ type: "ad-book", room: false, rect: null }));
    };
  }, [el, visible, skew.x, skew.y]);
}

/** Whether the ad book should show a development stand-in. */
export const adBookStandIn = () => STAND_IN();
