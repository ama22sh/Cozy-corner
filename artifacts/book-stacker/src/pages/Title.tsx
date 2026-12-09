import { Link } from "wouter";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import {
  Play,
  ShoppingBag,
  List,
  Settings as SettingsIcon,
  Library,
  Smile,
  Coins,
  Sparkles,
  BookOpen,
  LayoutGrid,
  Award,
  Paintbrush,
  Gift,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { loadProgress } from "@/lib/storage";
import { loadSavedGame } from "@/lib/savedGame";
import { levels } from "@/game/levels";
import { loadEconomy } from "@/lib/economy";
import { pickDaily } from "@/story/stories";
import { AmbientDust } from "@/components/AmbientDust";
import { GameLogo } from "@/components/GameLogo";
import { BooksMeter } from "@/components/BooksMeter";
import { BOOK_LOOKS, MenuBookButton } from "@/components/MenuBookButton";
import { FEATURE_LEVEL, playerTitle, useUnlocks } from "@/lib/unlocks";
import { DailyRewardModal } from "@/components/DailyReward";
import { WalletPill } from "@/components/Currency";
import { useDailyLogin } from "@/lib/dailyLogin";

/** The daily reward pops up by itself once per app launch, when a gift is waiting. */
let dailyRewardAutoShown = false;

export default function Title() {
  const [showDaily, setShowDaily] = useState(false);
  const login = useDailyLogin();
  const [showLogin, setShowLogin] = useState(false);
  // Bumped after a claim so the coin counter re-reads the new total.
  const [, setRefresh] = useState(0);
  useEffect(() => {
    if (login.canClaim && !dailyRewardAutoShown) {
      dailyRewardAutoShown = true;
      const t = setTimeout(() => setShowLogin(true), 700);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [login.canClaim]);
  const progress = loadProgress();
  const econ = loadEconomy();
  const continueLevel = Math.min(progress.highestUnlocked, levels.length);
  // A level left unfinished: the main button takes the player straight back.
  const saved = loadSavedGame();
  const completed = Object.values(progress.levels).filter((l) => l.completed).length;
  const daily = pickDaily();
  // The Library opens once its level is finished (lib/unlocks.ts).
  const { isUnlocked, devUnlockAll } = useUnlocks();
  const libraryOpen = isUnlocked("library");
  const rank = playerTitle();
  const libraryLevel = FEATURE_LEVEL.library;
  const [lockedNote, setLockedNote] = useState<string | null>(null);

  return (
    // One screen, never scrolls: on short (phone) screens the logo, title and
    // spacing tighten so everything fits.
    <div className="h-screen overflow-hidden flex flex-col items-center justify-center px-4 py-6 [@media(max-height:480px)]:py-2 relative">
      <AmbientDust />
      {/* The hidden developer switch is on (Settings → Developer): say so, so locks never look broken. */}
      {devUnlockAll && (
        <Link href="/settings">
          <div
            className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-full border border-dashed border-amber-300/70 bg-black/60 text-amber-200 text-xs font-sans cursor-pointer"
            data-testid="dev-unlock-badge"
          >
            Developer: everything unlocked (tap to change)
          </div>
        </Link>
      )}
      {/* Top left: the player's title (earned by finishing levels, lib/unlocks.ts), then the daily gift. */}
      <div className="absolute top-4 left-4 z-20 flex items-center gap-2 flex-wrap max-w-[60%]">
        <div className="inline-flex items-center gap-2 rounded-full bg-black/45 border border-amber-300/40 px-3 py-1 font-serif" data-testid="player-title">
          <Award className="w-4 h-4 text-amber-300" />
          <span className="text-amber-100">{rank.title}</span>
        </div>
      <button
        type="button"
        onClick={() => setShowLogin(true)}
        className="relative flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-card/80 backdrop-blur border border-amber-300/50 text-amber-200 text-sm"
        data-testid="button-daily-reward"
      >
        <Gift className="w-4 h-4" />
        Day {login.today || 1}
        {login.canClaim && (
          <span className="daily-dot absolute -top-1 -right-1 w-3 h-3 rounded-full bg-red-500 border border-white/70" />
        )}
      </button>
      </div>
      <DailyRewardModal
        open={showLogin}
        onClose={() => setShowLogin(false)}
        onClaimed={() => setRefresh((n) => n + 1)}
      />
      <div className="absolute top-4 right-4 z-20 flex items-center gap-2">
        <WalletPill />
        <BooksMeter />
      </div>
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="text-center mb-8 [@media(max-height:680px)]:mb-4 [@media(max-height:480px)]:mb-2 relative z-10"
      >
        <div className="flex justify-center mb-3 [@media(max-height:680px)]:mb-1 [@media(max-height:680px)]:[zoom:0.75] [@media(max-height:480px)]:hidden">
          {/* The game's emblem; tapping it opens today's daily story. */}
          <motion.button
            onClick={() => setShowDaily(true)}
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 180, damping: 14 }}
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.95 }}
            className="relative cursor-pointer bg-transparent border-none p-0"
            title="Today's story"
            aria-label="Cozy Corner — open today's story"
            data-testid="button-logo"
          >
            <GameLogo size={124} />
          </motion.button>
        </div>
        <h1 className="font-display text-6xl sm:text-7xl [@media(max-height:680px)]:text-5xl [@media(max-height:480px)]:text-4xl text-primary mb-2 [@media(max-height:680px)]:mb-0 tracking-tight">
          Cozy Corner
        </h1>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3, duration: 0.5 }}
        className="flex flex-col gap-3 [@media(max-height:680px)]:gap-2 [@media(max-height:480px)]:grid [@media(max-height:480px)]:grid-cols-2 [@media(max-height:480px)]:max-w-xl w-full max-w-xs relative z-10"
      >
        {/* Each button is a little book whose cover shows what it opens (MenuBookButton). */}
        <Link href={`/play/${saved ? saved.levelId : continueLevel}`}>
          <MenuBookButton look={BOOK_LOOKS.continue} icon={Play} data-testid="button-play">
            Continue where you left
          </MenuBookButton>
        </Link>
        <Link href="/modes">
          <MenuBookButton look={BOOK_LOOKS.modes} icon={LayoutGrid} data-testid="button-mode-selection">
            Mode Selection
          </MenuBookButton>
        </Link>
        {libraryOpen ? (
          <Link href="/library">
            <MenuBookButton look={BOOK_LOOKS.library} icon={Library} data-testid="button-library">
              Library
            </MenuBookButton>
          </Link>
        ) : (
          <MenuBookButton
            look={BOOK_LOOKS.library}
            icon={Library}
            lockedHint={`Finish level ${libraryLevel}`}
            onClick={() => setLockedNote(`The Library opens when you finish level ${libraryLevel}. Keep shelving!`)}
            data-testid="button-library-locked"
          >
            Library
          </MenuBookButton>
        )}
        {lockedNote && (
          <p className="-mt-1 [@media(max-height:480px)]:mt-0 [@media(max-height:480px)]:col-span-2 [@media(max-height:480px)]:order-last text-center text-xs text-amber-200/90 font-serif" data-testid="library-locked-note">
            {lockedNote}
          </p>
        )}
        <Link href="/decorations">
          <MenuBookButton look={BOOK_LOOKS.decorations} icon={Paintbrush} data-testid="button-decorations">
            Decorations
          </MenuBookButton>
        </Link>
        <Link href="/kids">
          <MenuBookButton look={BOOK_LOOKS.kids} icon={Smile} data-testid="button-kids">
            Kids Corner
          </MenuBookButton>
        </Link>
        <Link href="/shop">
          <MenuBookButton look={BOOK_LOOKS.shop} icon={ShoppingBag} data-testid="button-shop">
            Shop
          </MenuBookButton>
        </Link>

        <div className="flex gap-3 [@media(max-height:480px)]:col-span-2">
          <Link href="/how" className="flex-1">
            <Button
              variant="ghost"
              className="w-full"
              data-testid="button-how"
            >
              <BookOpen className="w-4 h-4 mr-2" />
              How to play
            </Button>
          </Link>
          <Link href="/settings" className="flex-1">
            <Button
              variant="ghost"
              className="w-full"
              data-testid="button-settings"
            >
              <SettingsIcon className="w-4 h-4 mr-2" />
              Settings
            </Button>
          </Link>
        </div>
      </motion.div>


      {/* Today's Pick Modal */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: showDaily ? 1 : 0 }}
        transition={{ duration: 0.3 }}
        onClick={() => setShowDaily(false)}
        className={`fixed inset-0 bg-black/50 backdrop-blur z-40 ${
          showDaily ? "pointer-events-auto" : "pointer-events-none"
        }`}
      />
      
      {/* Centred by a flex box: framer-motion's own transform would cancel a translate(-50%) centring. */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{
          opacity: showDaily ? 1 : 0,
          scale: showDaily ? 1 : 0.9,
          y: showDaily ? 0 : 20,
        }}
        transition={{ duration: 0.3 }}
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md ${showDaily ? "pointer-events-auto" : "pointer-events-none"}`}
      >
        <div className="w-full rounded-lg border border-primary/40 bg-card/95 backdrop-blur p-6 shadow-2xl">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-400" />
              <h2 className="text-sm uppercase tracking-wider text-amber-400 font-semibold">
                Today's pick
              </h2>
            </div>
            <button
              onClick={() => setShowDaily(false)}
              className="text-muted-foreground hover:text-primary transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="font-serif text-2xl text-primary leading-tight mb-3">
            {daily.story?.title ?? daily.fact?.title}
          </div>
          
          <div className="text-sm text-muted-foreground mb-4 leading-relaxed">
            {daily.story?.blurb ?? daily.fact?.body}
          </div>

          <div className="flex gap-2">
            {libraryOpen ? (
              <Link href="/library" className="flex-1">
                <Button
                  size="sm"
                  className="w-full"
                  onClick={() => setShowDaily(false)}
                >
                  Open the library
                </Button>
              </Link>
            ) : (
              <Button size="sm" className="flex-1" disabled>
                Library opens at level {libraryLevel}
              </Button>
            )}
            <button
              onClick={() => setShowDaily(false)}
              className="px-4 py-2 text-sm rounded-md border border-border hover:bg-muted transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </motion.div>
      </div>
    </div>
  );
}
