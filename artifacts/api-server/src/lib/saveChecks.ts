/**
 * Plausibility checks on a cloud save: numbers the game could never produce
 * are refused, so an edited save can't be uploaded (and later rank on
 * leaderboards or carry into purchases).
 *
 * Two kinds of check:
 *  - limits: values no honest save can reach (negative coins, 4 stars...);
 *  - growth: how much progress can appear since the last save, by elapsed
 *    time. These are generous on purpose: a false alarm stops a real player's
 *    backups, a missed cheat costs little. Purchases fit well inside them.
 *
 * Every refusal is logged with the player and the rule, so limits can be
 * tuned from real data.
 */

const PROGRESS = "book-stacker-progress-v1";
const ECONOMY = "book-stacker-economy-v1";

/** Far above the real level count, so new levels never trip it. */
const MAX_LEVEL = 5_000;
const MAX_COINS = 50_000_000;
const MAX_NOTES = 500_000;

/** Growth allowed in one go, plus per hour since the last save. */
const COINS_BURST = 100_000;
const COINS_PER_HOUR = 60_000;
const NOTES_BURST = 1_000;
const NOTES_PER_HOUR = 600;
/** A level takes well over 10 seconds; allow 20 at once for offline play. */
const LEVELS_BURST = 20;
const LEVELS_PER_HOUR = 360;

type Snapshot = Record<string, string>;
type Facts = { levels: number; coins: number; notes: number };

export type CheckResult = { ok: true } | { ok: false; rule: string; message: string };

const fail = (rule: string, message = "This save has values the game can't produce."): CheckResult => ({
  ok: false,
  rule,
  message,
});

function parse(raw: string | undefined): unknown {
  if (raw === undefined) return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

const isInt = (n: unknown, min: number, max: number): n is number =>
  typeof n === "number" && Number.isInteger(n) && n >= min && n <= max;

/** Checks the limits and returns the numbers used for the growth check. */
function inspect(data: Snapshot): { facts: Facts } | { error: CheckResult } {
  let levels = 0;
  const progress = parse(data[PROGRESS]);
  if (progress === null) return { error: fail("progress-json") };
  if (progress !== undefined) {
    if (typeof progress !== "object") return { error: fail("progress-shape") };
    const p = progress as { levels?: unknown; highestUnlocked?: unknown };
    if (p.highestUnlocked !== undefined && !isInt(p.highestUnlocked, 1, MAX_LEVEL + 1)) {
      return { error: fail("progress-highest") };
    }
    if (p.levels !== undefined) {
      if (typeof p.levels !== "object" || p.levels === null || Array.isArray(p.levels)) {
        return { error: fail("progress-levels") };
      }
      for (const [id, r] of Object.entries(p.levels as Record<string, unknown>)) {
        if (!/^\d{1,5}$/.test(id) || Number(id) < 1 || Number(id) > MAX_LEVEL) return { error: fail("level-id") };
        const res = r as { stars?: unknown; bestMoves?: unknown; bestTime?: unknown; completed?: unknown };
        if (typeof r !== "object" || r === null) return { error: fail("level-shape") };
        if (res.stars !== undefined && !isInt(res.stars, 0, 3)) return { error: fail("level-stars") };
        if (res.bestMoves !== undefined && !(typeof res.bestMoves === "number" && res.bestMoves >= 0)) {
          return { error: fail("level-moves") };
        }
        if (res.bestTime !== undefined && !(typeof res.bestTime === "number" && res.bestTime >= 0)) {
          return { error: fail("level-time") };
        }
        if (res.completed === true) levels++;
      }
    }
  }

  let coins = 0;
  let notes = 0;
  const economy = parse(data[ECONOMY]);
  if (economy === null) return { error: fail("economy-json") };
  if (economy !== undefined) {
    if (typeof economy !== "object") return { error: fail("economy-shape") };
    const e = economy as { coins?: unknown; notes?: unknown };
    if (e.coins !== undefined) {
      if (!isInt(e.coins, 0, MAX_COINS)) return { error: fail("coins-limit") };
      coins = e.coins;
    }
    if (e.notes !== undefined) {
      if (!isInt(e.notes, 0, MAX_NOTES)) return { error: fail("notes-limit") };
      notes = e.notes;
    }
  }
  return { facts: { levels, coins, notes } };
}

/**
 * @param next      the save being uploaded
 * @param previous  the save it replaces, if any, and when that was stored
 */
export function checkSave(next: Snapshot, previous?: { data: Snapshot; updatedAt: Date } | null): CheckResult {
  const n = inspect(next);
  if ("error" in n) return n.error;
  if (!previous) return { ok: true };

  const p = inspect(previous.data);
  // An old save that breaks today's limits (stored before these checks)
  // can't be a baseline: only the limits apply.
  if ("error" in p) return { ok: true };

  const hours = Math.max(0, (Date.now() - previous.updatedAt.getTime()) / 3_600_000);
  if (n.facts.coins - p.facts.coins > COINS_BURST + COINS_PER_HOUR * hours) return fail("coins-growth");
  if (n.facts.notes - p.facts.notes > NOTES_BURST + NOTES_PER_HOUR * hours) return fail("notes-growth");
  if (n.facts.levels - p.facts.levels > LEVELS_BURST + LEVELS_PER_HOUR * hours) return fail("levels-growth");
  return { ok: true };
}
