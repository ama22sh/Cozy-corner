import { useState } from "react";
import { motion } from "framer-motion";
import { RewardAdButton } from "@/components/RewardAdButton";
import { maybeShowInterstitial } from "@/lib/ads";
import { addCoins } from "@/lib/economy";
import { MAX_BOOKS, grantBook } from "@/lib/lives";
import { Star, ArrowRight, RefreshCw, List, Coins, Gift } from "lucide-react";
import { LostBook } from "@/components/BooksMeter";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { rewardLabel, type Milestone } from "@/lib/unlocks";
import { isOcean, tint } from "@/lib/skin";
import { panelCard } from "@/lib/panelLook";

type Props = {
  status: "won" | "lost";
  stars: number;
  /** A power-up was used: one star was taken off. */
  starLost?: boolean;
  moves: number;
  elapsed: number;
  reason?: string;
  hasNext: boolean;
  nextHref?: string;
  onRestart: () => void;
  /** Books left after a loss. */
  booksLeft?: number;
  /** Coins paid out for this win (0 when nothing new was earned). */
  coinsEarned?: number;
  /** Level-progress rewards this win reached (Library, themes, power-ups). */
  rewards?: Milestone[];
};

export function CompleteOverlay({
  status,
  stars,
  starLost,
  moves,
  elapsed,
  reason,
  hasNext,
  nextHref,
  onRestart,
  booksLeft,
  coinsEarned,
  rewards,
}: Props) {
  const won = status === "won";
  // Coins doubled by a rewarded ad (once per win).
  const [doubled, setDoubled] = useState(false);
  const [lifeBack, setLifeBack] = useState(false);
  // Leaving a finished level is when a full-screen ad may show (lib/ads.ts paces them).
  const leave = () => maybeShowInterstitial();
  // Same look as the pause menu (GameDialog in pages/Game.tsx): the wooden
  // card of the colour theme over a dimmed, lightly blurred board.
  const ocean = isOcean();
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: ocean ? tint("rgba(3,12,28,.62)") : "rgba(10,6,3,.62)", backdropFilter: "blur(2px)" }}
      data-testid={won ? "overlay-won" : "overlay-lost"}
    >
      <motion.div
        initial={{ scale: 0.92, y: 12 }}
        animate={{ scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 280, damping: 24 }}
        className={`relative w-[420px] max-w-[90%] max-h-[92vh] overflow-y-auto rounded-2xl border-2 p-6 text-center${ocean ? " ocean-page" : ""}`}
        style={panelCard()}
      >
        <h2 className="font-serif text-3xl mb-2 text-primary">
          {won ? "Shelved!" : "Out of Order"}
        </h2>
        <p className="text-muted-foreground font-serif italic mb-6">
          {won
            ? "Every volume found its place."
            : reason ?? "The shelf was not completed."}
        </p>

        {!won && booksLeft !== undefined && (
          <LostBook booksLeft={booksLeft} />
        )}
        {!won && booksLeft !== undefined && booksLeft < MAX_BOOKS && !lifeBack && (
          <RewardAdButton
            label="Watch an ad · get your Life back"
            onReward={() => setLifeBack(grantBook())}
            testId="button-ad-life-back"
            className="mb-4"
          />
        )}
        {lifeBack && (
          <p className="mb-4 font-serif text-emerald-300" data-testid="life-back">+1 Life. Thanks for watching!</p>
        )}

        {won && (
          <>
            <div className="flex justify-center gap-2 mb-6" data-testid="stars-display">
              {[1, 2, 3].map((i) => (
                <motion.div
                  key={i}
                  initial={{ scale: 0, rotate: -180 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ delay: 0.2 + i * 0.15, type: "spring" }}
                >
                  <Star
                    className={`w-12 h-12 ${
                      i <= stars
                        ? "fill-amber-400 text-amber-400"
                        : "text-muted-foreground/30"
                    }`}
                  />
                </motion.div>
              ))}
            </div>
            {starLost && (
              <p className="-mt-4 mb-4 text-sm text-muted-foreground" data-testid="star-lost">
                −1 star for using a power-up
              </p>
            )}
            {/* Coins line only when coins were earned (no "beat your best" nudge). */}
            {coinsEarned !== undefined && coinsEarned > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.8 }}
                className="flex items-center justify-center gap-1.5 mb-5 text-amber-400 font-serif"
                data-testid="coins-earned"
              >
                <Coins className="w-5 h-5" />
                <span className="text-lg">+{doubled ? coinsEarned * 2 : coinsEarned} coins{doubled ? " (doubled!)" : ""}</span>
              </motion.div>
            )}
            {coinsEarned !== undefined && coinsEarned > 0 && !doubled && (
              <RewardAdButton
                label={`Watch an ad · double your coins (+${coinsEarned})`}
                onReward={() => {
                  addCoins(coinsEarned);
                  setDoubled(true);
                }}
                testId="button-ad-double"
                className="mb-5"
              />
            )}
            {rewards && rewards.length > 0 && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 1, type: "spring", stiffness: 260, damping: 18 }}
                className="mb-6 rounded-md border border-amber-400/60 bg-amber-400/10 px-4 py-3 text-left"
                data-testid="rewards-unlocked"
              >
                {rewards.map((m) => (
                  <div key={m.level} className="flex items-start gap-3 py-1">
                    <Gift className="w-6 h-6 shrink-0 text-amber-300" />
                    <div>
                      <div className="font-serif text-lg text-amber-200 leading-tight">Unlocked: {m.title}</div>
                      <div className="text-sm text-muted-foreground">{m.rewards.map(rewardLabel).join(" · ")}</div>
                    </div>
                  </div>
                ))}
              </motion.div>
            )}
            <div className="flex justify-center gap-6 text-sm font-mono mb-6">
              <div>
                <div className="text-muted-foreground text-xs">MOVES</div>
                <div className="text-lg">{moves}</div>
              </div>
              <div>
                <div className="text-muted-foreground text-xs">TIME</div>
                <div className="text-lg">
                  {Math.floor(elapsed / 60)}:
                  {(Math.floor(elapsed) % 60).toString().padStart(2, "0")}
                </div>
              </div>
            </div>
          </>
        )}

        <div className="flex flex-col gap-3">
          {won && hasNext && nextHref && (
            <Link href={nextHref} onClick={leave}>
              <Button size="lg" className="w-full h-14 text-lg" data-testid="button-overlay-next">
                Next level
                <ArrowRight className="w-5 h-5 ml-2" />
              </Button>
            </Link>
          )}
          <Button
            size="lg"
            variant={won && hasNext ? "outline" : "default"}
            onClick={() => {
              leave();
              onRestart();
            }}
            className="w-full h-14 text-lg"
            data-testid="button-overlay-restart"
          >
            <RefreshCw className="w-5 h-5 mr-2" />
            Try Again
          </Button>
          <Link href="/levels" onClick={leave}>
            <Button size="lg" variant="outline" className="w-full h-14 text-lg" data-testid="button-overlay-levels">
              <List className="w-5 h-5 mr-2" />
              Levels
            </Button>
          </Link>
        </div>
      </motion.div>
    </motion.div>
  );
}
