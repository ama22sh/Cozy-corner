/**
 * Daily login calendar: 30 little tiles, today's glowing, past ones ticked.
 * Days 10 and 20 are gold chests, day 30 is the Magical Book. Claiming shows
 * what was won, then the popup can be closed.
 */
import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { Check, Coins, Gift, Lightbulb, Move, Sparkles, Trash2, X } from "lucide-react";
import { MagicBookArt } from "@/components/MagicBookArt";
import { audio } from "@/lib/audio";
import { RewardAdButton } from "@/components/RewardAdButton";
import { adsAvailable } from "@/lib/ads";
import {
  CYCLE_DAYS,
  DAILY_REWARDS,
  claimDailyLogin,
  recoverMissedDay,
  useDailyLogin,
  type DailyReward,
} from "@/lib/dailyLogin";

const POWERUP_ICON = { hint: Lightbulb, move: Move, remove: Trash2 } as const;
const POWERUP_NAME = { hint: "Hint", move: "Move", remove: "Remove block" } as const;

/** The reward's pieces as short labels, e.g. "150 coins", "3× Hint". */
function rewardParts(r: DailyReward): string[] {
  const parts: string[] = [];
  if (r.magicBooks) parts.push(`${r.magicBooks} Magical Book`);
  if (r.coins) parts.push(`${r.coins} coins`);
  if (r.notes) parts.push(`${r.notes} note${r.notes === 1 ? "" : "s"}`);
  for (const [k, n] of Object.entries(r.powerups ?? {})) {
    if (n) parts.push(`${n}× ${POWERUP_NAME[k as keyof typeof POWERUP_NAME]}`);
  }
  return parts;
}

/** Small icon row for a tile. */
function TileContent({ r }: { r: DailyReward }) {
  if (r.tier === "legendary") {
    return <MagicBookArt size={34} animated={false} />;
  }
  if (r.tier === "big") {
    return <Gift className="w-7 h-7 text-amber-300 drop-shadow-[0_0_6px_rgba(252,211,77,.7)]" />;
  }
  const pu = Object.entries(r.powerups ?? {}).filter(([, n]) => n);
  return (
    <div className="flex flex-col items-center leading-none gap-0.5">
      {r.coins ? (
        <span className="flex items-center gap-0.5 text-amber-300 text-xs font-bold">
          <Coins className="w-3.5 h-3.5" />
          {r.coins}
        </span>
      ) : null}
      {pu.length > 0 && (
        <span className="flex items-center gap-1 text-sky-200 text-[11px] font-bold">
          {pu.map(([k, n]) => {
            const Icon = POWERUP_ICON[k as keyof typeof POWERUP_ICON];
            return (
              <span key={k} className="flex items-center">
                <Icon className="w-3 h-3" />
                {n}
              </span>
            );
          })}
        </span>
      )}
    </div>
  );
}

type Props = { open: boolean; onClose: () => void; onClaimed?: () => void };

export function DailyRewardModal({ open, onClose, onClaimed }: Props) {
  const status = useDailyLogin();
  const [won, setWon] = useState<{ day: number; reward: DailyReward } | null>(null);
  const [recovered, setRecovered] = useState<{ day: number; reward: DailyReward } | null>(null);

  const claim = () => {
    const res = claimDailyLogin();
    if (!res) return;
    audio.perfect();
    setWon(res);
    onClaimed?.();
  };

  const close = () => {
    setWon(null);
    setRecovered(null);
    onClose();
  };

  const nextBig = [10, 20, 30].find((d) => d >= status.today) ?? 30;
  const toBig = nextBig - status.today;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-3"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={close}
          data-testid="daily-reward-modal"
        >
          <motion.div
            className="relative w-full max-w-[740px] rounded-2xl border border-amber-300/40 bg-card/95 shadow-2xl p-5 [@media(max-height:480px)]:p-3"
            initial={{ scale: 0.9, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.9, y: 20 }}
            transition={{ type: "spring", stiffness: 260, damping: 22 }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={close}
              className="absolute top-3 right-3 text-muted-foreground hover:text-primary"
              aria-label="Close"
              data-testid="daily-reward-close"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 mb-1">
              <Sparkles className="ml-65 w-5 h-5 text-amber-400" />
              <h2 className="font-display text-2xl text-primary">Daily Rewards</h2>
            </div>
            <p className="text-xs text-muted-foreground mb-3">
              Come back every day to collect a gift.
              {status.missed && !(status.recoverable && adsAvailable()) && (
                <span className="text-amber-300"> You missed a day, so it's back to day 1.</span>
              )}
              {recovered && (
                <span className="text-emerald-300" data-testid="daily-recovered">
                  {" "}Day {recovered.day} claimed: {rewardParts(recovered.reward).join(", ")}. Your streak continues!
                </span>
              )}
            </p>
            {status.missed && status.recoverable && adsAvailable() && (
              <div className="mb-3 rounded-lg border border-amber-300/50 bg-amber-400/10 p-3 flex items-center gap-3 flex-wrap" data-testid="daily-missed">
                <p className="text-sm text-amber-100 flex-1 min-w-[200px]">
                  You missed day {status.recoverable}. Watch an ad to claim its gift and keep your streak going.
                </p>
                <RewardAdButton
                  label={`Watch an ad · claim day ${status.recoverable}`}
                  onReward={() => {
                    const r = recoverMissedDay();
                    if (r) {
                      audio.perfect();
                      setRecovered(r);
                    }
                  }}
                  testId="button-ad-daily"
                  className="min-w-[220px]"
                />
              </div>
            )}

            <div className="grid grid-cols-10 gap-1.5" data-testid="daily-reward-grid">
              {DAILY_REWARDS.map((r, i) => {
                const day = i + 1;
                const claimed = day <= status.claimedThrough;
                const isToday = day === status.today && status.canClaim;
                const special = r.tier !== "small";
                return (
                  <div
                    key={day}
                    className={[
                      "relative rounded-lg border flex flex-col items-center justify-between py-1 h-[62px] [@media(max-height:480px)]:h-[52px]",
                      r.tier === "legendary"
                        ? "border-violet-300/70 bg-gradient-to-b from-violet-900/80 to-indigo-950/80"
                        : special
                          ? "border-amber-300/70 bg-gradient-to-b from-amber-800/60 to-amber-950/60"
                          : "border-border bg-black/30",
                      isToday ? "ring-2 ring-amber-300 daily-today" : "",
                      claimed ? "opacity-55" : "",
                    ].join(" ")}
                    title={`Day ${day}: ${rewardParts(r).join(", ")}`}
                    data-testid={`daily-day-${day}`}
                  >
                    <span className={`text-[10px] font-semibold ${special ? "text-amber-200" : "text-muted-foreground"}`}>
                      Day {day}
                    </span>
                    <TileContent r={r} />
                    {claimed && (
                      <span className="absolute inset-0 flex items-center justify-center">
                        <span className="rounded-full bg-emerald-500/90 p-1">
                          <Check className="w-4 h-4 text-white" />
                        </span>
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-4 flex items-center justify-between gap-3 flex-wrap">
              <div className="text-sm text-muted-foreground">
                {status.canClaim ? (
                  <>
                    Today is <b className="text-amber-200">day {status.today}</b>
                    {toBig > 0 && <> · {toBig} more day{toBig === 1 ? "" : "s"} to the day {nextBig} reward</>}
                  </>
                ) : (
                  <>
                    Claimed day <b className="text-amber-200">{status.today}</b> . Come back tomorrow for day{" "}
                    {status.today >= CYCLE_DAYS ? 1 : status.today + 1}!
                  </>
                )}
              </div>
              {status.canClaim ? (
                <button
                  type="button"
                  onClick={claim}
                  className="rounded-lg px-6 py-2 font-bold magic-btn"
                  data-testid="daily-reward-claim"
                >
                  Claim day {status.today}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={close}
                  className="rounded-lg px-6 py-2 border border-border text-sm hover:bg-muted"
                >
                  Close
                </button>
              )}
            </div>

            {/* What was just won. */}
            <AnimatePresence>
              {won && (
                <motion.div
                  className="absolute inset-0 rounded-2xl bg-black/80 flex flex-col items-center justify-center text-center p-6"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  data-testid="daily-reward-won"
                >
                  <motion.div
                    initial={{ scale: 0.3, rotate: -15 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: "spring", stiffness: 200, damping: 12 }}
                    className="mb-3"
                  >
                    {won.reward.tier === "legendary" ? (
                      <MagicBookArt size={120} />
                    ) : won.reward.tier === "big" ? (
                      <Gift className="w-20 h-20 text-amber-300 drop-shadow-[0_0_14px_rgba(252,211,77,.8)]" />
                    ) : (
                      <Sparkles className="w-16 h-16 text-amber-300" />
                    )}
                  </motion.div>
                  <div className="text-xs uppercase tracking-[0.25em] text-amber-200/80">Day {won.day} reward</div>
                  <div className="font-display text-3xl magic-gold-text mt-1">
                    {won.reward.tier === "legendary" ? "The Magical Book!" : won.reward.tier === "big" ? "Big chest!" : "You got"}
                  </div>
                  <div className="mt-2 text-lg text-amber-50">{rewardParts(won.reward).join(" · ")}</div>
                  <button
                    type="button"
                    onClick={close}
                    className="mt-5 rounded-lg px-8 py-2 font-bold magic-btn"
                    data-testid="daily-reward-done"
                  >
                    Yay!
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
