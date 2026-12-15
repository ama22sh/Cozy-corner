/**
 * Reminder notifications, sent by the Android app (mobile/notify.ts) while
 * the player is away. No server: the phone schedules them itself.
 *
 * When the game goes to the background it works out what to remind about
 * and hands the app the whole list; coming back clears it. So nothing is
 * ever sent while someone is playing, and each list reflects the latest state:
 *  - Continue your level: an unfinished level, an hour after leaving it.
 *  - Lives refilled: when the books are back to MAX_BOOKS.
 *  - Streak warning: 7 pm on a day the daily gift hasn't been claimed yet,
 *    while a streak is going.
 *  - Come-back: two days after leaving, early evening.
 *  - Feeling bored: four days after leaving, once the Library is open.
 * Never between 9 pm and 9 am (moved to 9 am). One switch in Settings turns
 * them all off; Android's own permission is asked after the first level.
 */
import { useEffect, useState } from "react";
import { getLives, MAX_BOOKS, REFILL_MS } from "@/lib/lives";
import { loadSavedGame } from "@/lib/savedGame";
import { getDailyLogin, CYCLE_DAYS } from "@/lib/dailyLogin";
import { serverNow } from "@/lib/serverConfig";
import { classicsOpen, isUnlocked } from "@/lib/unlocks";

const ON_KEY = "book-stacker-notify-v1";
/** Device-only bookkeeping: the permission prompt was shown on this phone. */
const ASKED_KEY = "cozy-notify-asked";
const EVENT = "cozy-notify-changed";

const HOUR = 60 * 60 * 1000;
const CONTINUE_AFTER = 1 * HOUR;
const COME_BACK_DAYS = 2;
const READ_AFTER_DAYS = 4;
const EVENING = 19;
const QUIET_FROM = 21;
const QUIET_TO = 9;

const w = window as unknown as {
  __cozyNative?: { notify?: boolean };
  ReactNativeWebView?: { postMessage(m: string): void };
};

/** In the Android app, with notifications built in. */
export const notifyAvailable = () => !!w.ReactNativeWebView && w.__cozyNative?.notify === true;

export function notifyOn(): boolean {
  try {
    return localStorage.getItem(ON_KEY) !== "0";
  } catch {
    return true;
  }
}

function setOn(on: boolean) {
  try {
    localStorage.setItem(ON_KEY, on ? "1" : "0");
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function useNotifyOn(): boolean {
  const [on, setState] = useState(notifyOn);
  useEffect(() => {
    const update = () => setState(notifyOn());
    window.addEventListener(EVENT, update);
    return () => window.removeEventListener(EVENT, update);
  }, []);
  return on;
}

/* ───────────── Permission ───────────── */

function askApp(): Promise<"granted" | "denied"> {
  return new Promise((resolve) => {
    const id = Math.random().toString(36).slice(2);
    const timer = setTimeout(() => finish("denied"), 2 * 60 * 1000);
    function finish(v: "granted" | "denied") {
      clearTimeout(timer);
      window.removeEventListener("cozy-native", onAnswer);
      resolve(v);
    }
    function onAnswer(e: Event) {
      const d = (e as CustomEvent<{ id?: string; notify?: "granted" | "denied" }>).detail;
      if (d?.id === id) finish(d.notify === "granted" ? "granted" : "denied");
    }
    window.addEventListener("cozy-native", onAnswer);
    w.ReactNativeWebView!.postMessage(JSON.stringify({ type: "notify-ask", id }));
  });
}

/** After the first finished level: asks Android's permission once (if notifications are on). */
export function maybeAskNotify() {
  if (!notifyAvailable() || !notifyOn()) return;
  try {
    if (localStorage.getItem(ASKED_KEY)) return;
    localStorage.setItem(ASKED_KEY, "1");
  } catch {
    return;
  }
  void askApp();
}

/**
 * The Settings switch. Turning it on asks Android's permission; "denied"
 * means notifications are off for the game in the phone's settings.
 */
export async function setNotify(on: boolean): Promise<"ok" | "denied"> {
  setOn(on);
  if (!on || !notifyAvailable()) return "ok";
  return (await askApp()) === "granted" ? "ok" : "denied";
}

/* ───────────── What to send ───────────── */

export type NotifyItem = { at: number; title: string; body: string };

/** Moves a time out of the night (9 pm – 9 am) to the next 9 am. */
function awake(at: number): number {
  const d = new Date(at);
  const h = d.getHours();
  if (h >= QUIET_FROM) return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, QUIET_TO).getTime();
  if (h < QUIET_TO) return new Date(d.getFullYear(), d.getMonth(), d.getDate(), QUIET_TO).getTime();
  return at;
}

/** The reminders due if the player left right now. */
export function buildSchedule(now = Date.now()): NotifyItem[] {
  const items: NotifyItem[] = [];
  // Phone clock for "when"; the game's own clock (serverNow) for lives and days.
  const skew = serverNow() - now;

  const saved = loadSavedGame();
  if (saved && saved.moves > 0) {
    items.push({
      at: awake(now + CONTINUE_AFTER),
      title: "Your shelf is waiting 📚",
      body: `Level ${saved.levelId} is still half sorted. Come back and finish it!`,
    });
  }

  const lives = getLives(now + skew);
  if (lives.books < MAX_BOOKS && lives.nextInMs !== null) {
    const full = now + lives.nextInMs + (MAX_BOOKS - lives.books - 1) * REFILL_MS;
    items.push({
      at: awake(full),
      title: "Your books are back!",
      body: `All ${MAX_BOOKS} books are ready. Time for another cozy puzzle?`,
    });
  }

  const daily = getDailyLogin(new Date(now + skew));
  const today = new Date(now);
  const evening = (plusDays: number) =>
    new Date(today.getFullYear(), today.getMonth(), today.getDate() + plusDays, EVENING).getTime();
  if (daily.canClaim && daily.claimedThrough > 0 && !daily.missed) {
    // A streak is going and today's gift is still waiting.
    if (evening(0) > now + 30 * 60 * 1000) {
      items.push({
        at: evening(0),
        title: "Keep your streak going 🔥",
        body: `Day ${daily.today} of your daily gift is waiting. Claim it before midnight!`,
      });
    }
  } else if (!daily.canClaim && daily.today < CYCLE_DAYS) {
    // Claimed today: remind tomorrow evening, unless they're back before then.
    items.push({
      at: evening(1),
      title: "Keep your streak going 🔥",
      body: `Day ${daily.today + 1} of your daily gift is waiting. Claim it before midnight!`,
    });
  }

  const back = new Date(today.getFullYear(), today.getMonth(), today.getDate() + COME_BACK_DAYS, 18).getTime();
  items.push({
    at: back,
    title: "Your cozy corner misses you",
    body: "New shelves to sort and stories to read. Come back for a cozy break!",
  });

  // Once the Library is open: a nudge toward its classics, a few days later.
  if (isUnlocked("library")) {
    const books = classicsOpen();
    items.push({
      at: new Date(today.getFullYear(), today.getMonth(), today.getDate() + READ_AFTER_DAYS, 17).getTime(),
      title: "Feeling bored? Curl up with a classic 📖",
      body: `${books} timeless books and stories are waiting for you in the Library.`,
    });
  }

  return items.sort((a, b) => a.at - b.at);
}

/* ───────────── Hand-off to the app ───────────── */

function send(items: NotifyItem[]) {
  w.ReactNativeWebView?.postMessage(JSON.stringify({ type: "notify-schedule", items }));
}

/**
 * Once, at start-up: schedules the reminders whenever the game goes to the
 * background, and clears them when it comes back.
 */
export function installNotify() {
  if (!notifyAvailable()) return;
  const update = () => {
    if (document.hidden) send(notifyOn() ? buildSchedule() : []);
    else send([]);
  };
  document.addEventListener("visibilitychange", update);
  window.addEventListener(EVENT, () => !notifyOn() && send([]));
  send([]); // back in the game: nothing pending
}
