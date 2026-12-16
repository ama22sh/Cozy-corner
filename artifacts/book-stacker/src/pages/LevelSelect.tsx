import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { ArrowLeft, Lock, Play, Gift } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BooksMeter } from "@/components/BooksMeter";
import { levels } from "@/game/levels";
import type { Level } from "@/game/types";
import { loadProgress, UNLOCK_ALL_LEVELS, type LevelResult } from "@/lib/storage";
import { isForest, isOcean, PORCELAIN, tint, tw, usePageSkin } from "@/lib/skin";
import { MILESTONES, rewardLabel } from "@/lib/unlocks";
import { RewardPreview } from "@/components/RewardPreview";

/** Every level cover uses the same warm leather brown (classic blue with Ocean Blue). */
const COVER: [string, string] = ["#7a4a2a", "#4a2a14"];
const OCEAN_COVER: [string, string] = ["#2c6aa6", "#0b3560"];

/**
 * Tailwind classes for the cover details: gold on brown, or porcelain white
 * and sky blue on classic blue with the Ocean Blue colour theme.
 */
const LOOK = {
  classic: {
    star: "text-amber-400",
    ring: "ring-amber-300",
    glow: "0 0 22px rgba(251,191,36,.45), 0 8px 18px rgba(0,0,0,.45)",
    pages: "bg-amber-50/30",
    frame: "border-amber-300/35",
    label: "text-amber-200/70",
    number: "text-amber-200",
    name: "text-amber-50/85",
    play: "bg-amber-300 text-amber-950",
    clock: "text-amber-200/80",
    ribbon: "bg-red-700",
  },
  ocean: {
    star: "text-sky-100",
    ring: "ring-sky-200",
    glow: "0 0 22px rgba(120,179,232,.6), 0 8px 18px rgba(0,8,24,.5)",
    pages: "bg-sky-50/50",
    frame: "border-sky-100/45",
    label: "text-sky-200/80",
    number: "text-white",
    name: "text-sky-50/90",
    play: "bg-white text-[#0f4c82]",
    clock: "text-sky-100/90",
    ribbon: "bg-sky-200",
  },
};
const look = () => {
  if (!isOcean()) return LOOK.classic;
  // Forest Green: the same look with emerald classes (see tw in lib/skin.ts)
  return isForest() ? (Object.fromEntries(Object.entries(LOOK.ocean).map(([k, v]) => [k, tw(v)])) as typeof LOOK.ocean) : LOOK.ocean;
};

/** Ocean Blue: plain dark navy page behind the covers. */
const OCEAN_PAGE_BG: React.CSSProperties = { background: "#071d3a" };

function fmtTime(sec: number) {
  return `${Math.floor(sec / 60)}:${(Math.floor(sec) % 60).toString().padStart(2, "0")}`;
}

/** Three stars as plain text (the list shows ~240 of them: icons and
 *  shadow filters for each made opening the page stutter on phones). */
function Stars({ value }: { value: number }) {
  const on = look().star;
  return (
    <div className="flex gap-0.5 text-[15px] leading-none" aria-label={`${value} of 3 stars`}>
      {[1, 2, 3].map((i) => (
        <span
          key={i}
          aria-hidden
          className={i <= value ? on : "text-white/20"}
          style={i <= value ? { textShadow: "0 1px 2px rgba(0,0,0,.55)" } : undefined}
        >
          ★
        </span>
      ))}
    </div>
  );
}

/** One level, drawn as a small book cover. */
function LevelCover({
  lvl,
  result,
  locked,
  current,
}: {
  lvl: Level;
  result?: LevelResult;
  locked: boolean;
  current: boolean;
}) {
  const done = !!result?.completed;
  const timed = !!lvl.constraints?.timeLimit;

  const L = look();
  const milestone = MILESTONES.find((m) => m.level === lvl.id);
  const [light, dark] = isOcean() ? (OCEAN_COVER.map(tint) as [string, string]) : COVER;
  const cover = (
      <button
        type="button"
        disabled={locked}
        className={`level-cover group relative w-full aspect-[3/4] rounded-r-md rounded-l-sm overflow-hidden text-left ${
          current ? `ring-2 ${L.ring} ring-offset-2 ring-offset-background` : ""
        } ${locked ? "cursor-not-allowed" : ""}`}
        style={{
          background: `linear-gradient(160deg, ${light} 0%, ${dark} 100%)`,
          boxShadow: current
            ? tint(L.glow)
            : tint("0 6px 14px rgba(0,0,0,.4)"),
          // Locked: the same book, a little dimmed, with a lock on top.
          opacity: done || current ? 1 : locked ? 1 : 0.88,
          filter: locked ? "brightness(.55) saturate(.7)" : undefined,
        }}
        aria-label={locked ? `Level ${lvl.id}: locked` : undefined}
        data-testid={locked ? `level-${lvl.id}-locked` : `level-${lvl.id}`}
        data-current={current || undefined}
      >
        {/* spine */}
        <div
          className="absolute inset-y-0 left-0 w-[10%] border-r border-black/30"
          style={{ background: `linear-gradient(90deg, ${dark}, rgba(0,0,0,.15))` }}
        />
        {/* page edges */}
        <div className={`absolute inset-y-1 right-0 w-[3px] ${L.pages} rounded-l`} />
        {/* gold frame */}
        <div className={`absolute inset-[9%] left-[17%] rounded-sm border ${L.frame}`} />

        <div className="relative h-full flex flex-col items-center justify-between pl-[12%] pr-[4%] py-[12%] text-center">
          <div className={`mt-1.5 text-[10px] uppercase tracking-[0.2em] ${L.label}`}>Level</div>
          <div>
            <div className={`font-serif text-3xl sm:text-4xl leading-none ${L.number} drop-shadow-[0_2px_2px_rgba(0,0,0,.6)]`}>
              {lvl.id}
            </div>
            <div className={`mt-1.5 text-[11px] font-serif ${L.name} leading-tight line-clamp-2 px-1`}>
              {lvl.name}
            </div>
          </div>
          {/* Stars and the Play tag share one spot on the cover. */}
          <div className="relative self-stretch mb-5 h-5 flex items-center justify-center">
            {/* The real reward, right above the stars and inside the gold frame
                (6% in from this row's edges = the frame line), so the level
                number and name stay in the same place on every card. Rows wrap
                instead of crossing the frame. */}
            {milestone && (
              <div
                // Locked: no stars, so the rewards drop into their row and leave room for the lock.
                className={`absolute ${locked ? "bottom-0" : "bottom-full mb-1"} left-[6%] right-[6%] flex items-end justify-center pointer-events-none`}
                data-testid={`level-${lvl.id}-reward`}
              >
                <RewardPreview rewards={milestone.rewards} collected={done} />
              </div>
            )}
            {done ? (
              <Stars value={result!.stars} />
            ) : current ? (
              <span className={`flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider ${L.play} rounded-full px-2 py-0.5 shadow`}>
                <Play className="w-3 h-3 fill-current" /> Play
              </span>
            ) : locked ? null : (
              <Stars value={0} />
            )}
          </div>
        </div>

        {done && (
          <div className={`absolute top-0 left-[22%] w-3 h-6 ${L.ribbon} shadow`} style={{ clipPath: "polygon(0 0,100% 0,100% 100%,50% 75%,0 100%)" }} />
        )}
        {/* sheen */}
        {!locked && (
          <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/0 to-white/10 opacity-0 group-hover:opacity-100 transition-opacity" />
        )}
      </button>
  );
  if (!locked) return <Link href={`/play/${lvl.id}`}>{cover}</Link>;
  // The lock sits outside the dimmed book, so it stays bright.
  return (
    <div className="relative">
      {cover}
      {/* A plain, see-through lock on the dimmed cover, in the gap between the level name and the rewards. */}
      <div className="absolute inset-x-0 top-[63%] -translate-y-1/2 flex justify-center pl-[8%] pointer-events-none" data-testid={`level-${lvl.id}-lock`}>
        <Lock
          className="w-6 h-6"
          style={{ color: "hsl(40 60% 85% / .55)", filter: "drop-shadow(0 2px 3px rgba(0,0,0,.5))" }}
        />
      </div>
    </div>
  );
}

export default function LevelSelect() {
  // Ocean Blue colour theme reaches the level list too (dark navy page, covers, top bar).
  usePageSkin();
  const ocean = isOcean();
  const progress = loadProgress();
  const currentRef = useRef<HTMLDivElement>(null);

  // The level to play next: the first one not yet completed.
  const currentId = levels.find((l) => !progress.levels[l.id]?.completed)?.id ?? null;
  const completed = levels.filter((l) => progress.levels[l.id]?.completed).length;

  // Building all the covers at once froze slow phones for a moment. The
  // first rows and the ones around your level are built straight away; the
  // rest fill in a few per frame (same-size placeholders until then).
  const curIdx = Math.max(0, levels.findIndex((l) => l.id === currentId));
  const nearNow = (i: number) => i < 15 || Math.abs(i - curIdx) <= 10;
  const [builtUpTo, setBuiltUpTo] = useState(0);
  const allBuilt = builtUpTo >= levels.length;
  useEffect(() => {
    if (allBuilt) return;
    const t = setTimeout(() => setBuiltUpTo((n) => n + 12), builtUpTo === 0 ? 150 : 16);
    return () => clearTimeout(t);
  }, [builtUpTo, allBuilt]);

  // Open the page scrolled to the level you're up to.
  useEffect(() => {
    if (completed === 0) return;
    // Wait a beat so layout (and any route scroll reset) has settled.
    const t = setTimeout(() => currentRef.current?.scrollIntoView({ block: "center", behavior: "smooth" }), 120);
    return () => clearTimeout(t);
  }, [completed]);

  return (
    <div className="ocean-page min-h-screen pb-16" style={ocean ? { background: tint(OCEAN_PAGE_BG.background as string) } : undefined}>
      {/* Top bar */}
      <div
        className="sticky top-0 z-30 bg-background/85 backdrop-blur border-b border-border"
        style={ocean ? { background: PORCELAIN.pill, borderColor: tint("rgba(156,200,240,.45)") } : undefined}
      >
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center gap-3">
          <Link href="/">
            <Button variant="ghost" size="sm" data-testid="button-home">
              <ArrowLeft className="w-4 h-4 sm:mr-1" />
              <span className="hidden sm:inline">Home</span>
            </Button>
          </Link>
          <h1 className="font-serif font-bold text-2xl sm:text-3xl text-primary truncate" style={ocean ? { color: tint("#eef6fd") } : undefined}>
            Choose a Level
          </h1>
          <div className="flex-1" />
          <BooksMeter />
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4">
        <NextReward finished={(id) => !!progress.levels[id]?.completed} />
        {/* All levels */}
        <div className="mt-6 grid grid-cols-3 sm:grid-cols-5 md:grid-cols-5 gap-3 sm:gap-4">
          {levels.map((lvl, i) => {
            const locked = !UNLOCK_ALL_LEVELS && lvl.id > progress.highestUnlocked;
            const current = lvl.id === currentId;
            return (
              <div
                key={lvl.id}
                ref={current ? currentRef : undefined}
                className="level-slot"
                style={{ animationDelay: `${(i % 6) * 30}ms` }}
              >
                {nearNow(i) || i < builtUpTo ? (
                  <LevelCover
                    lvl={lvl}
                    result={progress.levels[lvl.id]}
                    locked={locked}
                    current={current}
                  />
                ) : (
                  <div className="aspect-[3/4]" />
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/**
 * The next level-progress reward and how close it is: a goal to keep
 * playing for (lib/unlocks.ts).
 */
function NextReward({ finished }: { finished: (id: number) => boolean }) {
  const next = MILESTONES.find((m) => !finished(m.level));
  if (!next) {
    return (
      <div className="mt-5 rounded-md border border-border bg-card/70 px-4 py-3 font-serif text-center" data-testid="next-reward">
        Every reward collected. Master Librarian!
      </div>
    );
  }
  const prevLevel = MILESTONES.filter((m) => m.level < next.level).at(-1)?.level ?? 0;
  const span = next.level - prevLevel;
  let done = 0;
  for (let id = prevLevel + 1; id <= next.level; id++) if (finished(id)) done++;
  const left = span - done;
  return (
    <div className="mt-5 rounded-md border border-border bg-card/70 px-4 py-3" data-testid="next-reward">
      <div className="flex items-center gap-3">
        <Gift className="w-6 h-6 shrink-0 text-amber-300" />
        <div className="min-w-0 flex-1">
          <div className="font-serif text-base sm:text-lg leading-tight truncate">
            Next reward at level {next.level}: <span className="text-primary">{next.title}</span>
          </div>
          <div className="text-xs text-muted-foreground truncate">
            {next.rewards.map(rewardLabel).join(" · ")} — {left} level{left === 1 ? "" : "s"} to go
          </div>
        </div>
      </div>
      <div className="mt-2 h-2 rounded-full bg-black/30 overflow-hidden">
        <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${Math.round((done / span) * 100)}%` }} />
      </div>
    </div>
  );
}
