/**
 * Decorations: the player's own reading room, for the colour theme chosen in
 * Settings. The live game room fills the screen with a sample bookcase inside
 * the bookshelf area; a panel picks this theme's bookcase style and which of
 * its desk props are out, and "Arrange room" opens the decorate tool (drag,
 * resize, layer), which keeps props out of the bookshelf area so they never
 * sit over the shelves. Everything is saved and shows in every level.
 * Styles and props unlock with level progress (lib/unlocks.ts).
 */
import { useMemo, useState } from "react";
import { Link } from "wouter";
import { ArrowLeft, Check, Lock, Move, Paintbrush } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { GameBackground } from "@/components/GameBackground";
import { Shelf } from "@/components/Shelf";
import { levels } from "@/game/levels";
import { LAYERS } from "@/game/gameLogic";
import type { PlacedBook } from "@/game/types";
import { usePageSkin } from "@/lib/skin";
import { shelfArea } from "@/lib/shelfZone";
import { viewWidth } from "@/lib/viewport";
import {
  CABINET_STYLES,
  DESK_PROPS,
  propAvailable,
  propLevel,
  setCabinetStyle,
  setPropShown,
  styleAvailable,
  styleLevel,
  useDecor,
  type CabinetStyle,
} from "@/lib/decor";
import { audio } from "@/lib/audio";
import { MIN_VIEW_H, MIN_VIEW_W } from "@/lib/viewport";

const THEME_NAMES = { classic: "Classic Wood", ocean: "Ocean Blue", forest: "Forest Green" } as const;

/**
 * The sample bookcase, filled with its level's solution: the largest cupboard
 * in the game that shows whole (no scrolling), so the chosen style is seen on
 * the biggest piece of furniture. Ties go to the later level.
 */
function useSampleShelf() {
  return useMemo(() => {
    let best = { level: levels[0], shelf: levels[0].shelves[0], area: 0 };
    for (const level of levels) {
      for (const shelf of level.shelves) {
        if (shelf.visibleRows) continue;
        const area = shelf.width * shelf.height;
        if (area >= best.area) best = { level, shelf, area };
      }
    }
    const { level, shelf } = best;
    const placed: PlacedBook[] = (level.solution ?? [])
      .filter((s) => s.shelfId === shelf.id)
      .map((s) => ({ book: level.books.find((b) => b.id === s.id)!, shelfId: s.shelfId, x: s.x, y: s.y, rotated: s.rotated }));
    return { shelf, placed, rows: Math.ceil(shelf.height / LAYERS) };
  }, []);
}

const noop = () => {};

export default function Decorations() {
  usePageSkin();
  const decor = useDecor();
  const theme = decor.theme;
  const [arranging, setArranging] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const sample = useSampleShelf();
  // The sample bookcase stands where the game puts shelves: centred in its shelf area.
  const shelfZone = shelfArea();
  // This page has no books column but does have the side panel (320px + margins):
  // the sample stands in the open wall between the left desk props and the panel
  // (the whole shelf area while arranging, when the panel is hidden).
  const vw = viewWidth();
  const zone = arranging
    ? shelfZone
    : { ...shelfZone, left: Math.round(vw * 0.2), right: vw - 344 };
  // Big enough to fill the shelf area (the cupboard adds columns, crown and plinth around its cells).
  const sampleCell = Math.max(
    20,
    Math.min(
      46,
      Math.floor(((zone.right - zone.left) * 0.96 - 70) / sample.shelf.width),
      Math.floor(((zone.bottom - zone.top) * 0.96 - 40) / (sample.rows + 1.2)),
    ),
  );

  const pickStyle = (s: CabinetStyle) => {
    if (!styleAvailable(s)) {
      audio.click();
      setNote(`Finish level ${styleLevel(s)} to unlock ${s.label}.`);
      return;
    }
    setNote(null);
    setCabinetStyle(theme, s.id);
    audio.click();
  };

  return (
    // Same box as the game page (pages/Game.tsx data-game-root), so props sit exactly where they will in levels.
    <div
      className="relative overflow-hidden select-none"
      style={{ minWidth: MIN_VIEW_W, height: `max(var(--app-h, 100dvh), ${MIN_VIEW_H}px)` }}
      data-testid="decorations-page"
    >
      {/* The room itself (the decorate tool shows the bookshelf area while arranging) */}
      <GameBackground decorating={arranging} onDoneDecorating={() => setArranging(false)} />

      {/* Sample bookcase where the shelves go, so the chosen style can be seen (not playable) */}
      <div
        className="absolute z-[16] flex items-center justify-center pointer-events-none"
        style={{ left: zone.left, top: zone.top, width: zone.right - zone.left, height: zone.bottom - zone.top }}
        aria-hidden
      >
        <div style={{ opacity: arranging ? 0.35 : 1, transition: "opacity 300ms" }}>
          <Shelf
            key={`${theme}-${decor.style.id}`}
            shelf={sample.shelf}
            placed={sample.placed}
            cellSize={sampleCell}
            heldBook={null}
            heldRotated={false}
            hoverCell={null}
            onCellEnter={noop}
            onCellLeave={noop}
            onPlace={noop}
            onPickUpPlaced={noop}
          />
        </div>
      </div>

      {!arranging && (
        <>
          <div className="absolute top-3 left-3 z-30">
            <Link href="/">
              <Button variant="secondary" size="sm" data-testid="button-home">
                <ArrowLeft className="w-4 h-4 mr-1" /> Home
              </Button>
            </Link>
          </div>

          {/* Choices panel */}
          <div
            className="absolute z-30 right-3 top-3 bottom-3 w-[min(320px,calc(100vw-24px))] overflow-y-auto rounded-lg border border-amber-200/25 bg-stone-950/85 backdrop-blur p-4 text-amber-50 shadow-2xl"
            data-testid="decorations-panel"
          >
            <h1 className="font-display text-2xl text-amber-200 flex items-center gap-2">
              <Paintbrush className="w-5 h-5" /> Decorations
            </h1>
            <p className="text-xs text-amber-50/70 mb-1">Make the reading room yours. Changes show in every level.</p>
            <p className="text-xs text-amber-50/70 mb-4" data-testid="decor-theme">
              Theme: <span className="text-amber-200">{THEME_NAMES[theme]}</span>. Each theme has its own styles and props; change theme in
              Settings.
            </p>

            <Button className="w-full mb-5" onClick={() => setArranging(true)} data-testid="button-arrange">
              <Move className="w-4 h-4 mr-2" /> Arrange room
            </Button>

            <h2 className="font-serif text-lg text-amber-200 mb-2">Bookcase style</h2>
            <div className="grid grid-cols-2 gap-2 mb-5">
              {CABINET_STYLES[theme].map((s) => {
                const locked = !styleAvailable(s);
                const active = decor.style.id === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => pickStyle(s)}
                    aria-pressed={active}
                    aria-disabled={locked}
                    data-testid={`style-${s.id}`}
                    className={`rounded-md border p-2 text-left transition-colors ${active ? "border-amber-300 ring-2 ring-amber-300/40" : "border-amber-200/20 hover:border-amber-200/50"}`}
                  >
                    <div
                      className="h-8 rounded-sm"
                      style={{
                        background: `linear-gradient(180deg, ${s.swatch[0]}, ${s.swatch[1]} 55%, ${s.swatch[2]})`,
                        filter: locked ? "grayscale(.8) brightness(.55)" : undefined,
                      }}
                    />
                    <div className="mt-1.5 flex items-center justify-between gap-1 text-sm font-serif">
                      <span className="truncate">{s.label}</span>
                      {active && <Check className="w-4 h-4 shrink-0 text-amber-300" />}
                      {locked && (
                        <span className="flex shrink-0 items-center gap-1 text-[11px] text-amber-50/60 font-sans">
                          <Lock className="w-3 h-3" /> Lv {styleLevel(s)}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            <h2 className="font-serif text-lg text-amber-200 mb-2">Desk props</h2>
            <div className="space-y-2 mb-4">
              {DESK_PROPS.filter((d) => d.theme === theme).map((d) => {
                const unlocked = propAvailable(d);
                return (
                  <div key={d.id} className="flex items-center justify-between gap-3 rounded-md border border-amber-200/15 px-3 py-2" data-testid={`prop-${d.id}`}>
                    <span className="font-serif">{d.label}</span>
                    {unlocked ? (
                      <Switch
                        checked={!decor.hidden.includes(d.id)}
                        onCheckedChange={(v) => {
                          setPropShown(d.id, v);
                          audio.click();
                        }}
                        data-testid={`switch-prop-${d.id}`}
                      />
                    ) : (
                      <span className="flex items-center gap-1 text-xs text-amber-50/60">
                        <Lock className="w-3.5 h-3.5" /> Finish level {propLevel(d)}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {note && (
              <p className="text-sm text-amber-100/90" data-testid="decor-note">
                {note}
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
