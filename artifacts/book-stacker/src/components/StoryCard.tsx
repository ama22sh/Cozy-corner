/**
 * A short story in the library, laid out like the classic-book cards
 * (ClassicShelf): a drawn leather cover on the left — spine, gold frame,
 * category emblem, title and author — and the details on the right.
 * Locked stories show a veil and their price on the cover; finished ones a
 * ribbon.
 */
import { motion } from "framer-motion";
import { BookOpen, CheckCircle2, Coins, Compass, FlaskConical, Landmark, Lock, Search, Sparkles, Sun, type LucideIcon } from "lucide-react";
import { CATEGORIES } from "@/story/stories";
import type { Story, StoryCategory } from "@/story/types";

const EMBLEM: Record<StoryCategory, LucideIcon> = {
  adventure: Compass,
  mystery: Search,
  history: Landmark,
  science: FlaskConical,
  fantasy: Sparkles,
  motivational: Sun,
};

export function StoryCard({
  story,
  index,
  unlocked,
  read,
  onOpen,
}: {
  story: Story;
  index: number;
  unlocked: boolean;
  read: boolean;
  onOpen: () => void;
}) {
  const Emblem = EMBLEM[story.category];
  const label = CATEGORIES.find((c) => c.id === story.category)?.label;
  const leather = story.spine ?? "hsl(28 60% 40%)";
  return (
    <motion.button
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.04 * index }}
      whileHover={{ y: -3 }}
      onClick={onOpen}
      className="text-left rounded-lg border border-border bg-card/85 backdrop-blur overflow-hidden hover:border-primary/60 transition-colors flex"
      data-testid={`story-card-${story.id}`}
    >
      {/* Cover */}
      <div
        className="relative shrink-0 w-24 sm:w-28 overflow-hidden"
        style={{ background: `linear-gradient(160deg, ${leather}, hsl(20 30% 12%))`, minHeight: 150 }}
      >
        <div className="absolute inset-0 book-pattern opacity-25" />
        {/* spine and page edges */}
        <div className="absolute inset-y-0 left-0 w-[11%] border-r border-black/30" style={{ background: "linear-gradient(90deg, rgba(0,0,0,.45), rgba(0,0,0,.1))" }} />
        <div className="absolute inset-y-1.5 right-0 w-[3px] rounded-l bg-amber-50/35" />
        {/* gold frame */}
        <div className="absolute top-[7%] bottom-[7%] left-[18%] right-[8%] rounded-sm border border-amber-300/45" />
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 pl-[16%] pr-[8%] text-center">
          <div className="w-8 h-8 rounded-full flex items-center justify-center border border-amber-300/60 bg-black/25 text-amber-200">
            <Emblem className="w-4 h-4" />
          </div>
          <div className="font-serif text-white/95 text-[13px] leading-tight drop-shadow line-clamp-3 px-1">{story.title}</div>
          <div className="w-6 h-px bg-amber-300/50" />
          <div className="text-[9px] uppercase tracking-wider text-amber-200/80 line-clamp-1 px-1">{story.author}</div>
        </div>
        {/* locked: veil + price */}
        {!unlocked && (
          <div className="absolute inset-0 bg-black/75 backdrop-blur-[2px] flex flex-col items-center justify-center gap-1 text-amber-300">
            <Lock className="w-5 h-5" />
            <span className="flex items-center gap-1 text-xs font-semibold">
              <Coins className="w-3.5 h-3.5" /> {story.cost}
            </span>
          </div>
        )}
        {/* finished: ribbon */}
        {read && (
          <div
            className="absolute top-0 right-[18%] w-3.5 h-7 bg-emerald-600 shadow"
            style={{ clipPath: "polygon(0 0,100% 0,100% 100%,50% 75%,0 100%)" }}
            title="Read"
          />
        )}
      </div>
      {/* Details */}
      <div className="p-3 min-w-0 flex flex-col">
        <div className="text-[10px] uppercase tracking-wider text-amber-400/90 mb-1">
          {label} · {story.readTime} min
        </div>
        <div className="font-serif text-lg leading-tight text-primary">{story.title}</div>
        <div className="text-xs text-muted-foreground italic mb-1.5">{story.author}</div>
        <p className="font-serif text-[13px] text-foreground/80 line-clamp-3">{story.blurb}</p>
        <div className="mt-auto pt-2 flex items-center gap-2 text-xs text-muted-foreground">
          {!unlocked ? (
            <>
              <Lock className="w-3.5 h-3.5" />
              <span>
                Unlock for <span className="text-amber-300">{story.cost} coins</span>
              </span>
            </>
          ) : read ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>Read · read again</span>
            </>
          ) : (
            <>
              <BookOpen className="w-3.5 h-3.5" />
              <span>Start reading</span>
              <span className="ml-auto flex items-center gap-1 text-amber-300/90">
                <Coins className="w-3.5 h-3.5" /> +{story.reward}
              </span>
            </>
          )}
        </div>
      </div>
    </motion.button>
  );
}
