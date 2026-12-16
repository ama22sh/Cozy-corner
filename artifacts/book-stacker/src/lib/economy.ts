/**
 * Coins, daily streaks, story progress, and Kids Mode quiz progress.
 * All persisted to localStorage under a single namespaced key so it
 * survives reloads and migrations gracefully.
 */
const KEY = "book-stacker-economy-v1";

import { serverNow } from "@/lib/serverConfig";

export type Economy = {
  coins: number;
  /** Notes: the rare, premium currency (about 100 coins each). */
  notes: number;
  unlocked: string[]; // story ids
  read: string[]; // story ids the player has finished
  storyPage: Record<string, number>; // last opened page index
  daily: {
    lastClaimed: string | null; // dailyKey()
    streak: number;
    longestStreak: number;
  };
  quiz: {
    bestScore: number;
    timesPlayed: number;
  };
};

const DEFAULT: Economy = {
  coins: 0,
  notes: 0,
  unlocked: [],
  read: [],
  storyPage: {},
  daily: { lastClaimed: null, streak: 0, longestStreak: 0 },
  quiz: { bestScore: 0, timesPlayed: 0 },
};

export function loadEconomy(): Economy {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT,
      ...parsed,
      daily: { ...DEFAULT.daily, ...(parsed.daily ?? {}) },
      quiz: { ...DEFAULT.quiz, ...(parsed.quiz ?? {}) },
      storyPage: { ...(parsed.storyPage ?? {}) },
      unlocked: Array.isArray(parsed.unlocked) ? parsed.unlocked : [],
      read: Array.isArray(parsed.read) ? parsed.read : [],
    };
  } catch {
    return DEFAULT;
  }
}

/** Fired whenever coins or notes change, so wallets on screen stay current. */
export const ECONOMY_EVENT = "book-stacker-economy-changed";

export function saveEconomy(e: Economy) {
  try {
    localStorage.setItem(KEY, JSON.stringify(e));
  } catch {
    /* ignore */
  }
  try {
    window.dispatchEvent(new Event(ECONOMY_EVENT));
  } catch {
    /* no window (tests) */
  }
}

export function addCoins(amount: number): Economy {
  const e = loadEconomy();
  e.coins = Math.max(0, e.coins + amount);
  saveEconomy(e);
  return e;
}

export function spendCoins(amount: number): Economy | null {
  const e = loadEconomy();
  if (e.coins < amount) return null;
  e.coins -= amount;
  saveEconomy(e);
  return e;
}

export function unlockStory(storyId: string, cost: number): Economy | null {
  const e = loadEconomy();
  if (e.unlocked.includes(storyId)) return e;
  if (e.coins < cost) return null;
  e.coins -= cost;
  e.unlocked.push(storyId);
  saveEconomy(e);
  return e;
}

export function isUnlocked(storyId: string, access: "free" | "premium"): boolean {
  if (access === "free") return true;
  const e = loadEconomy();
  return e.unlocked.includes(storyId);
}

export function setStoryPage(storyId: string, page: number) {
  const e = loadEconomy();
  e.storyPage[storyId] = page;
  saveEconomy(e);
}

export function markRead(storyId: string, reward: number): Economy {
  const e = loadEconomy();
  let updated = false;
  if (!e.read.includes(storyId)) {
    e.read.push(storyId);
    e.coins += reward;
    updated = true;
  }
  if (updated) saveEconomy(e);
  return e;
}

/**
 * Claim today's daily reward. Returns the new economy and whether it was
 * already claimed today (in which case no coins are awarded).
 */
export function claimDaily(
  todayKey: string,
  reward = 5,
): { economy: Economy; alreadyClaimed: boolean } {
  const e = loadEconomy();
  if (e.daily.lastClaimed === todayKey) {
    return { economy: e, alreadyClaimed: true };
  }
  // streak: continued if the previous claim was yesterday by string compare
  // (we just check that it is exactly 1 day before today).
  const yesterday = (() => {
    const d = new Date(serverNow());
    d.setDate(d.getDate() - 1);
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  })();
  if (e.daily.lastClaimed === yesterday) {
    e.daily.streak += 1;
  } else {
    e.daily.streak = 1;
  }
  e.daily.longestStreak = Math.max(e.daily.longestStreak, e.daily.streak);
  e.daily.lastClaimed = todayKey;
  e.coins += reward;
  saveEconomy(e);
  return { economy: e, alreadyClaimed: false };
}

export function recordQuizResult(score: number): Economy {
  const e = loadEconomy();
  e.quiz.bestScore = Math.max(e.quiz.bestScore, score);
  e.quiz.timesPlayed += 1;
  // 1 coin per correct answer
  e.coins += score;
  saveEconomy(e);
  return e;
}

/**
 * A level's full reward (first clear with 3 stars): 20 coins on level 1,
 * rising evenly to 120 on the last level. 40% of it is for clearing, 20% per star.
 * (Kept modest so a Full Shelf refill, 450 coins, takes about 15 levels to earn.)
 */
export function levelCoinTotal(levelId: number, totalLevels: number): number {
  const t = totalLevels > 1 ? (levelId - 1) / (totalLevels - 1) : 0;
  return 20 + Math.min(1, Math.max(0, t)) * 100;
}
const round5 = (n: number) => Math.round(n / 5) * 5;

/**
 * Pays out for a won level. Only progress pays: a first clear earns the
 * clear bonus plus every star; a replay earns only for stars beyond the
 * previous best, so easy levels can't be farmed for coins.
 */
export function rewardLevel(
  levelId: number,
  totalLevels: number,
  prevStars: number | null,
  stars: number,
): number {
  const total = levelCoinTotal(levelId, totalLevels);
  const first = prevStars === null;
  const newStars = Math.max(0, stars - (prevStars ?? 0));
  const coins = (first ? round5(total * 0.4) : 0) + newStars * round5(total * 0.2);
  if (coins > 0) addCoins(coins);
  return coins;
}
