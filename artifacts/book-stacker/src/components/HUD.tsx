import { useEffect, useState } from "react";
import { Move, ArrowLeft, Pause, Clock } from "lucide-react";
import { useLocation } from "wouter";
import { BooksMeter } from "@/components/BooksMeter";
import { isForest, isOcean, isPink, PORCELAIN, tint } from "@/lib/skin";

type Props = {
  levelId: number;
  levelName: string;
  moves: number;
  moveLimit?: number;
  /**
   * Play clock: how long the level has taken so far. It counts from
   * `startedAt` and shows a still time once finished (`finishedAt`) or while
   * paused (`frozenAt`). The HUD ticks it itself, so the board doesn't
   * re-render every second.
   */
  startedAt: number;
  finishedAt?: number;
  frozenAt?: number | null;
  onPause: () => void;
};

/** Seconds played: stops when finished or paused. */
function useElapsed(startedAt: number, stopAt: number | null | undefined) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (stopAt) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [stopAt]);
  return Math.max(0, ((stopAt ?? now) - startedAt) / 1000);
}

function fmt(sec: number) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

/**
 * Space between the buttons, and between the outer buttons and the screen's
 * corners: the same everywhere, so the bar looks even.
 */
const GAP = 16;
/** Big, finger-sized buttons. */
const SIZE = 60;
const ICON = 28;
/** Keeps the level name readable straight on the patterned wall. */
const TITLE_SHADOW = "0 1px 2px rgba(0,0,0,.95), 0 0 12px rgba(0,0,0,.7)";

/** One round-cornered wooden button of the top bar. */
function BarButton({
  title,
  onClick,
  disabled,
  testId,
  children,
}: {
  title: string;
  onClick?: () => void;
  disabled?: boolean;
  testId: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={(e) => {
        e.stopPropagation();
        onClick?.();
      }}
      disabled={disabled}
      data-testid={testId}
      className={`shrink-0 flex items-center justify-center ${isOcean() ? "rounded-full" : "rounded-xl border-2"} transition-transform ${
        disabled ? "opacity-40 cursor-not-allowed" : "hover:scale-105 active:scale-95 cursor-pointer"
      }`}
      style={
        isOcean()
          ? // Ocean Blue: round porcelain button
            { width: SIZE, height: SIZE, color: PORCELAIN.ink, background: PORCELAIN.face, border: `2px solid ${PORCELAIN.rim}`, boxShadow: PORCELAIN.shadow }
          : {
              width: SIZE,
              height: SIZE,
              color: "hsl(40 85% 72%)",
              borderColor: "hsl(38 60% 52%)",
              background: "radial-gradient(circle at 35% 30%, hsl(28 45% 30%), hsl(20 45% 14%))",
              boxShadow: tint("0 4px 10px rgba(0,0,0,.5), inset 0 1px 0 hsl(38 75% 62% / .45)"),
            }
      }
    >
      {children}
    </button>
  );
}

export function HUD({
  levelId,
  levelName,
  moves,
  moveLimit,
  startedAt,
  finishedAt,
  frozenAt,
  onPause,
}: Props) {
  const [, navigate] = useLocation();
  const elapsed = useElapsed(startedAt, finishedAt ?? frozenAt);
  const movesLeft = moveLimit ? Math.max(0, moveLimit - moves) : null;
  const movesWarn = movesLeft !== null && movesLeft <= 2;
  const ocean = isOcean();
  // Read-outs (timer, moves): dark wooden plaque, or a navy glass pill with Ocean Blue.
  const readout = ocean
    ? { borderColor: PORCELAIN.pillBorder, background: PORCELAIN.pill, boxShadow: tint("0 4px 10px rgba(0,8,24,.5), inset 0 1px 0 rgba(220,235,250,.35)") }
    : { borderColor: "hsl(38 60% 52% / .6)", background: "hsl(20 40% 10% / .6)" };
  const readoutText = ocean ? PORCELAIN.pillText : "hsl(40 85% 72%)";
  // Level number and name in the theme's colours: gold (classic), sky blue (Ocean), leaf green (Forest).
  const title = isForest()
    ? { level: "#8fc9a4", name: "#d4ecc0" }
    : isPink()
      ? { level: "#fff4f8", name: "#ffffff" }
    : ocean
      ? { level: "#8cc2f0", name: "#dcebfa" }
      : { level: "hsl(38 45% 78%)", name: undefined };

  return (
    // No bar of its own: the buttons sit straight on the room's wall.
    <header className="w-full">
      <div className="relative w-full flex items-center" style={{ padding: GAP, gap: GAP }}>
        {/* Switches screens in the app. (A link around this button made the
            browser load the whole page again, because the button keeps its
            click to itself.) */}
        <BarButton title="Back to levels" onClick={() => navigate("/levels")} testId="button-back">
          <ArrowLeft style={{ width: ICON, height: ICON }} />
        </BarButton>
        <BarButton title="Pause" onClick={onPause} testId="button-pause">
          <Pause style={{ width: ICON, height: ICON }} />
        </BarButton>
        <BooksMeter compact large />

        {/* Level name, centred in the bar */}
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-center pointer-events-none whitespace-nowrap">
          <div className="text-sm uppercase tracking-[0.2em] font-sans" style={{ color: title.level, textShadow: isPink() ? "0 1px 2px rgba(60,0,24,.9), 0 0 8px rgba(60,0,24,.7)" : TITLE_SHADOW }}>Level {levelId}</div>
          <div className="font-serif text-2xl leading-tight text-primary" style={{ color: title.name, textShadow: isPink() ? "0 1px 2px rgba(60,0,24,.9), 0 0 10px rgba(60,0,24,.6)" : TITLE_SHADOW }} data-testid="text-level-name">
            {levelName}
          </div>
        </div>

        <div className="flex-1" />

        <div
          className={`shrink-0 flex items-center justify-center gap-2 ${ocean ? "rounded-full" : "rounded-xl"} border-2 px-4`}
          style={{ height: SIZE, minWidth: SIZE, color: readoutText, ...readout }}
          title="Time taken"
          data-testid="hud-time"
        >
          <Clock style={{ width: 22, height: 22 }} />
          <span className="font-mono tabular-nums text-xl">{fmt(elapsed)}</span>
        </div>

        <div
          className={`shrink-0 flex items-center justify-center gap-2 ${ocean ? "rounded-full" : "rounded-xl"} border-2 px-4 ${movesWarn ? "text-destructive" : ""}`}
          style={{ height: SIZE, minWidth: SIZE, color: movesWarn ? undefined : readoutText, ...readout }}
          title={movesLeft !== null ? "Moves left" : "Moves"}
          data-testid="hud-moves"
        >
          <Move style={{ width: 22, height: 22 }} />
          <span className="font-mono tabular-nums text-xl">{movesLeft !== null ? movesLeft : moves}</span>
        </div>

      </div>
    </header>
  );
}
