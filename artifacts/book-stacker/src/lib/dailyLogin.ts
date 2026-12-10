/**
 * Daily login reward: a 30-day calendar. Each day the player opens the game
 * they claim the next day's gift. Days 10 and 20 are big chests, day 30 is the
 * Magical Book. After day 30 the calendar starts again at day 1.
 *
 * Missing a day (not claiming yesterday) sends the calendar back to day 1, so
 * coming back every day is what reaches the big rewards. Set RESET_ON_MISS to
 * false to keep progress through missed days instead.
 */
import { serverNow } from "@/lib/serverConfig";
import { useEffect, useState } from "react";
import { addCoins } from "@/lib/economy";
import { grantPowerUps, type PowerUpStock } from "@/lib/powerups";
import { grantMagicBooks } from "@/lib/magicBook";
import { addNotes } from "@/lib/wallet";

const KEY = "book-stacker-daily-login-v1";
const EVENT = "book-stacker-daily-login-changed";

export const CYCLE_DAYS = 30;
export const RESET_ON_MISS = true;

export type DailyReward = {
  coins?: number;
  powerups?: Partial<PowerUpStock>;
  magicBooks?: number;
  /** Notes, the rare currency: only in the big chests. */
  notes?: number;
  /** "big" for days 10 and 20, "legendary" for day 30. */
  tier: "small" | "big" | "legendary";
};

const small = (coins?: number, powerups?: Partial<PowerUpStock>): DailyReward => ({
  coins,
  powerups,
  tier: "small",
});

/** The gift for each day of the cycle (index 0 = day 1). */
export const DAILY_REWARDS: DailyReward[] = [
  // Days 1–10
  small(10),
  small(undefined, { hint: 1 }),
  small(15),
  small(undefined, { move: 1 }),
  small(20),
  small(undefined, { hint: 1, move: 1 }),
  small(25, { remove: 1 }),
  small(20),
  small(undefined, { hint: 2 }),
  { coins: 150, notes: 1, powerups: { hint: 3, move: 3, remove: 1 }, tier: "big" },
  // Days 11–20
  small(15),
  small(undefined, { remove: 1 }),
  small(20),
  small(undefined, { move: 2 }),
  small(30, { hint: 1 }),
  small(20),
  small(undefined, { hint: 2 }),
  small(25),
  small(undefined, { move: 1, remove: 1 }),
  { coins: 250, notes: 2, powerups: { hint: 5, move: 5, remove: 2 }, tier: "big" },
  // Days 21–30
  small(20),
  small(undefined, { hint: 2 }),
  small(25),
  small(undefined, { move: 2 }),
  small(35, { remove: 1 }),
  small(25),
  small(undefined, { hint: 2, move: 2 }),
  small(30),
  small(40, { remove: 1 }),
  { coins: 100, notes: 3, magicBooks: 1, tier: "legendary" },
];

type Stored = {
  /** Local date (YYYY-MM-DD) of the last claim. */
  lastClaimed: string | null;
  /** Day of the cycle last claimed, 1–30 (0 before the first claim). */
  day: number;
  /** How many full 30-day cycles the player has finished. */
  cycles: number;
};

export type DailyLoginStatus = {
  /** True when today's gift is waiting. */
  canClaim: boolean;
  /** The day the player claims next (or claimed today), 1–30. */
  today: number;
  /** Days already claimed in the current cycle (they show as ticked). */
  claimedThrough: number;
  /** The streak was broken since the last claim, so it went back to day 1. */
  missed: boolean;
  /**
   * Exactly one day was missed: watching an ad claims that day's gift and
   * keeps the streak (recoverMissedDay). The missed day's number, else null.
   */
  recoverable: number | null;
  cycles: number;
};

function dateKey(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

function todayKey(now = new Date(serverNow())): string {
  return dateKey(now);
}

function yesterdayKey(now = new Date(serverNow())): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  return dateKey(d);
}

function daysAgoKey(n: number, now = new Date(serverNow())): string {
  return dateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - n));
}

/** The one missed day that an ad can win back, or null. */
function recoverableDay(s: Stored, now: Date): number | null {
  if (!RESET_ON_MISS || !s.lastClaimed || s.day >= CYCLE_DAYS) return null;
  return s.lastClaimed === daysAgoKey(2, now) ? s.day + 1 : null;
}

function give(reward: DailyReward) {
  if (reward.coins) addCoins(reward.coins);
  if (reward.powerups) grantPowerUps(reward.powerups);
  if (reward.magicBooks) grantMagicBooks(reward.magicBooks);
  if (reward.notes) addNotes(reward.notes);
}

function read(): Stored {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        lastClaimed: typeof p.lastClaimed === "string" ? p.lastClaimed : null,
        day: typeof p.day === "number" ? Math.min(CYCLE_DAYS, Math.max(0, Math.floor(p.day))) : 0,
        cycles: typeof p.cycles === "number" ? Math.max(0, Math.floor(p.cycles)) : 0,
      };
    }
  } catch {
    /* ignore */
  }
  return { lastClaimed: null, day: 0, cycles: 0 };
}

function write(s: Stored) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function getDailyLogin(now = new Date(serverNow())): DailyLoginStatus {
  const s = read();
  const today = todayKey(now);
  if (s.lastClaimed === today) {
    return { canClaim: false, today: s.day, claimedThrough: s.day, missed: false, recoverable: null, cycles: s.cycles };
  }
  const continued = s.lastClaimed === yesterdayKey(now) || (!RESET_ON_MISS && s.lastClaimed !== null);
  // A finished cycle (day 30 claimed) starts fresh at day 1.
  if (!continued || s.day >= CYCLE_DAYS) {
    const missed = s.lastClaimed !== null && !continued;
    return { canClaim: true, today: 1, claimedThrough: 0, missed, recoverable: missed ? recoverableDay(s, now) : null, cycles: s.cycles };
  }
  return { canClaim: true, today: s.day + 1, claimedThrough: s.day, missed: false, recoverable: null, cycles: s.cycles };
}

/**
 * After a rewarded ad: claims the one missed day's gift, as if it had been
 * claimed yesterday, so today continues the streak.
 */
export function recoverMissedDay(now = new Date(serverNow())): { day: number; reward: DailyReward } | null {
  const s = read();
  const day = recoverableDay(s, now);
  if (!day || s.lastClaimed === todayKey(now)) return null;
  const reward = DAILY_REWARDS[day - 1];
  give(reward);
  write({ lastClaimed: yesterdayKey(now), day, cycles: s.cycles + (day === CYCLE_DAYS ? 1 : 0) });
  return { day, reward };
}

/** Claims today's gift. Returns the reward given, or null if already claimed. */
export function claimDailyLogin(now = new Date(serverNow())): { day: number; reward: DailyReward } | null {
  const status = getDailyLogin(now);
  if (!status.canClaim) return null;
  const day = status.today;
  const reward = DAILY_REWARDS[day - 1];
  give(reward);
  write({
    lastClaimed: todayKey(now),
    day,
    cycles: status.cycles + (day === CYCLE_DAYS ? 1 : 0),
  });
  return { day, reward };
}

/** Live status; also refreshes when the date rolls over while the game is open. */
export function useDailyLogin(): DailyLoginStatus {
  const [status, setStatus] = useState(() => getDailyLogin());
  useEffect(() => {
    const update = () => setStatus(getDailyLogin());
    const t = setInterval(update, 60_000);
    window.addEventListener(EVENT, update);
    window.addEventListener("storage", update);
    return () => {
      clearInterval(t);
      window.removeEventListener(EVENT, update);
      window.removeEventListener("storage", update);
    };
  }, []);
  return status;
}
