import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import type { BookData, PlacedBook, ShelfData } from "@/game/types";
import {
  canPlace,
  compartmentAt,
  getBookDims,
  isCellBlocked,
  LAYERS,
  obeysRules,
  rowsOf,
  settle,
} from "@/game/gameLogic";
import { Book, rowLayerShift, type BookInsets } from "./Book";
import type { HintStep } from "@/game/solver";
import { DecorPiece, OceanCrown, OceanPilaster, Pilaster, ShelfCrown } from "./ShelfOrnaments";
import { isForest, isOcean, isPink, PORCELAIN, tint } from "@/lib/skin";
import { ForestCrown, ForestPilaster, ForestVines, forestCrownLift } from "./ForestDecor";
import { BlossomCrown, BlossomPilaster } from "./BlossomDecor";
import { activeStyle, type Theme } from "@/lib/decor";

/** Half the thickness of the wooden walls between cubbies. */
const WALL = 4;

type HoverCell = { shelfId: string; x: number; y: number } | null;

/**
 * Where a carried book is over, kept outside React state: moving across cells
 * then redraws only the small preview layers below, not the game screen or
 * the cupboard (that was what slowed dragging down on phones).
 */
export type HoverStore = {
  get: () => HoverCell;
  set: (next: HoverCell | ((prev: HoverCell) => HoverCell)) => void;
  subscribe: (fn: () => void) => () => void;
};
export function createHoverStore(): HoverStore {
  let value: HoverCell = null;
  const subs = new Set<() => void>();
  return {
    get: () => value,
    set: (next) => {
      const v = typeof next === "function" ? next(value) : next;
      if (v === value) return;
      value = v;
      subs.forEach((f) => f());
    },
    subscribe: (fn) => {
      subs.add(fn);
      return () => void subs.delete(fn);
    },
  };
}

type Props = {
  shelf: ShelfData;
  placed: PlacedBook[];
  cellSize: number;
  heldBook: BookData | null;
  heldRotated: boolean;
  /** Live hover/drag position (all cupboards share it). */
  hoverStore: HoverStore;
  /** Steady "fits here" outline for a tapped book, on this cupboard (or null). */
  sizePreview: HoverCell;
  /** A shelved book is being moved (then only the drag preview shows). */
  lifted: boolean;
  /** A book is being dragged: the highlight alone shows the landing spot. */
  dragging?: boolean;
  justPlacedId?: string | null;
  onCellEnter: (shelfId: string, x: number, y: number) => void;
  onCellLeave: () => void;
  onPlace: (shelfId: string, x: number, y: number) => void;
  onPickUpPlaced: (bookId: string, e: React.PointerEvent) => void;
  /** Active tool: "move" lets one shelved book be picked up, "remove" clears a block. */
  tool?: "move" | "remove" | null;
  /** Hinted placements (any shelf); the ones on this shelf are drawn as glowing ghosts. */
  hints?: HintStep[];
  onRemoveBlock?: (shelfId: string, x: number, y: number) => void;
};

function ShelfImpl({
  shelf,
  placed,
  cellSize,
  heldBook,
  heldRotated,
  hoverStore,
  sizePreview,
  lifted,
  dragging = false,
  justPlacedId,
  onCellEnter,
  onCellLeave,
  onPlace,
  onPickUpPlaced,
  tool = null,
  hints = [],
  onRemoveBlock,
}: Props) {
  const removing = tool === "remove";
  const holdingRef = useRef(false);
  holdingRef.current = !!heldBook;
  const moving = tool === "move";
  const myHints = hints
    .map((h, i) => ({ ...h, n: i + 1 }))
    .filter((h) => h.shelfId === shelf.id);
  const onShelf = placed.filter((p) => p.shelfId === shelf.id);
  const cabinet = !!shelf.compartments;
  // Ocean Blue colour theme: lacquered blue cabinet (see skins.css, OceanCrown, OceanPilaster).
  const ocean = isOcean();
  const forest = isForest();
  const pink = isPink();
  const Column = forest ? ForestPilaster : pink ? BlossomPilaster : ocean ? OceanPilaster : Pilaster;
  const Crown = forest ? ForestCrown : pink ? BlossomCrown : ocean ? OceanCrown : ShelfCrown;
  // Bookcase style chosen in Decorations for this theme: a colour filter over every
  // part of the bookcase (frame, columns, crown, backs, boards, walls), never the books.
  const woodFilter = activeStyle((document.documentElement.dataset.skin as Theme | undefined) ?? "classic").filter;

  // Keep books clear of the cubby walls so they are never half hidden.
  const insetsAt = (book: BookData, rotated: boolean, x: number, y: number): BookInsets | undefined => {
    const c = cabinet ? compartmentAt(shelf, x, y) : undefined;
    if (!c) return undefined;
    const { w, h } = getBookDims(book, rotated);
    const edge = WALL + 1;
    return {
      l: x === c.x ? edge : 1,
      r: x + w === c.x + c.w ? edge : 1,
      t: y === c.y ? edge : 3,
      b: y + h === c.y + c.h ? edge : 3,
    };
  };
  // x is in cells; y in layers (LAYERS per row).
  const rows = rowsOf(shelf);
  const layerPx = cellSize / LAYERS;
  const innerW = shelf.width * cellSize;
  const innerH = rows * cellSize;
  // Tall cupboards show `visibleRows` rows and scroll through the rest.
  const viewRows = Math.min(rows, shelf.visibleRows ?? rows);
  const scrollable = viewRows < rows;
  const viewH = viewRows * cellSize;
  const trim = Math.max(16, Math.min(26, Math.round(cellSize * 0.42)));
  const crownH = Math.max(46, Math.min(80, Math.round(cellSize * 1.15)));
  const pad = 6; // wood margin between the columns and the interior
  const baseH = 14;
  const outerW = innerW + 2 * (trim + pad);
  const bodyH = viewH + 2 * pad;

  const scroll = useShelfScroll(scrollable, !!heldBook, cellSize);
  const maxScroll = innerH - viewH;
  const thumbH = (viewH * viewH) / innerH;
  scroll.geom.current = { max: maxScroll, travel: viewH - thumbH };
  const liveTop = scroll.ref.current?.scrollTop ?? 0;
  const thumbY = maxScroll > 0 ? (liveTop / maxScroll) * (viewH - thumbH) : 0;

  return (
    // Forest Green: room above for the crown's tall arch, counted in the
    // cupboard's size so the level's fitting never lets it be cut off.
    <div className="relative inline-block" style={{ width: outerW, height: crownH + bodyH + baseH, marginTop: forest ? forestCrownLift(crownH) : 0 }}>
      {/* Cabinet carcass */}
      <div
        className="absolute shelf-wood"
        style={{
          left: 0,
          right: 0,
          top: crownH - 4,
          height: bodyH + 8,
          filter: woodFilter,
          boxShadow: ocean
            ? tint("0 16px 36px rgba(0,8,24,.6), 0 0 0 1px rgba(0,0,0,.45), inset 0 2px 0 rgba(220,235,250,.6), inset 0 -3px 6px rgba(0,0,0,.45)")
            : tint("0 16px 36px rgba(0,0,0,.55), 0 0 0 1px rgba(0,0,0,.45), inset 0 2px 0 hsl(35 65% 58% / 0.55), inset 0 -3px 6px rgba(0,0,0,.45)"),
        }}
      />
      {/* Fluted columns either side */}
      <div className="absolute" style={{ left: 0, top: crownH, width: trim, height: bodyH, filter: woodFilter }}>
        <Column width={trim} height={bodyH} />
      </div>
      <div className="absolute" style={{ right: 0, top: crownH, width: trim, height: bodyH, filter: woodFilter }}>
        <Column width={trim} height={bodyH} />
      </div>
      {/* Carved crown */}
      <div className="absolute pointer-events-none" style={{ left: 0, top: 0, zIndex: 2, filter: woodFilter }}>
        <Crown width={outerW} height={crownH} capWidth={trim} />
      </div>
      {/* Forest Green: pothos vines trailing down over the cabinet (above the books, never takes clicks) */}
      {forest && (
        <div className="absolute inset-0 pointer-events-none" style={{ zIndex: 40 }}>
          <ForestVines w={outerW} h={crownH + bodyH + baseH} top={crownH - 4} />
        </div>
      )}
      {/* Plinth */}
      <div
        className="absolute shelf-wood"
        style={{
          left: -5,
          right: -5,
          bottom: 0,
          height: baseH + 2,
          borderRadius: 3,
          filter: woodFilter,
          boxShadow: ocean
            ? tint("0 8px 14px rgba(0,0,0,.55), inset 0 2px 0 #dcebfa, inset 0 -2px 0 rgba(0,0,0,.4)")
            : tint("0 8px 14px rgba(0,0,0,.55), inset 0 2px 0 hsl(38 70% 62% / 0.55)"),
        }}
      />
      {ocean &&
        [8, outerW - 8 - 22].map((x) => (
          <div
            key={x}
            className="absolute"
            style={{
              left: x,
              bottom: -7,
              width: 22,
              height: 9,
              borderRadius: "0 0 50% 50%",
              background: tint("radial-gradient(ellipse at 40% 20%, #9cc8f0, #1f5d96 60%, #071d3a)"),
              boxShadow: tint("0 3px 5px rgba(0,0,0,.5)"),
              filter: woodFilter,
            }}
          />
        ))}

      {/* Tall cupboards: up/down arrows, fades and a scroll gauge on the right column */}
      {scrollable && (
        <>
          {/* The whole right column is the scrollbar's grip: drag it, or tap to jump. */}
          <div
            className="absolute cursor-grab"
            role="scrollbar"
            aria-orientation="vertical"
            aria-label="Scroll shelf"
            data-no-click-sound
            data-testid={`scroll-rail-${shelf.id}`}
            style={{ right: -6, top: crownH + pad, width: trim + 12, height: viewH, zIndex: 32, touchAction: "none" }}
            onPointerDown={(e) => scroll.railDown(e, viewH, thumbH)}
            onPointerMove={scroll.railMove}
            onPointerUp={scroll.railUp}
            onPointerCancel={scroll.railUp}
          />
          <div
            className="absolute pointer-events-none"
            style={{ right: trim / 2 - 4, top: crownH + pad, width: 8, height: viewH, zIndex: 3 }}
          >
            <div
              className="absolute inset-0 rounded-full"
              style={{ background: tint("rgba(0,0,0,.45)"), boxShadow: tint("inset 0 1px 2px rgba(0,0,0,.6)") }}
            />
            <div
              className="absolute left-0 right-0 rounded-full shelf-thumb"
              ref={scroll.thumbRef}
              data-testid={`scroll-thumb-${shelf.id}`}
              style={{
                top: 0,
                transform: `translateY(${thumbY}px)`,
                height: thumbH,
                background: ocean ? tint("linear-gradient(180deg, #eef6fd, #78b3e8)") : "linear-gradient(180deg, hsl(42 85% 66%), hsl(34 75% 46%))",
                boxShadow: ocean ? tint("0 0 6px rgba(120,179,232,.7)") : "0 0 6px hsl(40 90% 60% / .6)",
              }}
            />
          </div>
          {/* Row label, edge fades and arrows follow the scroll on their own, so
              scrolling never redraws the cupboard and its books. */}
          <ScrollWatch store={scroll.topStore}>
          {(top) => {
          const canUp = top > 1;
          const canDown = top < maxScroll - 1;
          const firstRow = Math.min(rows - viewRows, Math.round(top / cellSize)) + 1;
          return (
          <>
          <div
            className="absolute pointer-events-none select-none font-serif text-center"
            style={{
              left: 0,
              right: 0,
              bottom: 0,
              height: baseH + 2,
              lineHeight: `${baseH + 2}px`,
              fontSize: 10,
              color: ocean ? tint("#eef6fd") : "hsl(40 80% 78%)",
              textShadow: tint("0 1px 1px rgba(0,0,0,.8)"),
              zIndex: 3,
            }}
          >
            Rows {firstRow}–{firstRow + viewRows - 1} of {rows}
          </div>
          {(["up", "down"] as const).map((dir) => {
            const on = dir === "up" ? canUp : canDown;
            const Icon = dir === "up" ? ChevronUp : ChevronDown;
            return (
              <div key={dir}>
                <div
                  className="absolute pointer-events-none transition-opacity duration-200"
                  style={{
                    left: trim + pad,
                    width: innerW,
                    height: Math.round(cellSize * 0.55),
                    [dir === "up" ? "top" : "bottom"]: (dir === "up" ? crownH : baseH) + pad,
                    background: `linear-gradient(${dir === "up" ? "180deg" : "0deg"}, ${ocean ? tint("rgba(4,14,30,.7), rgba(4,14,30,0)") : tint("rgba(20,10,4,.7), rgba(20,10,4,0)")})`,
                    opacity: on ? 1 : 0,
                    zIndex: 30,
                  }}
                />
                <button
                  type="button"
                  aria-label={dir === "up" ? "Scroll shelf up" : "Scroll shelf down"}
                  data-testid={`shelf-scroll-${dir}-${shelf.id}`}
                  className="absolute flex items-center justify-center rounded-full transition-all duration-200 hover:scale-110"
                  style={{
                    left: "50%",
                    [dir === "up" ? "top" : "bottom"]: (dir === "up" ? crownH : baseH) + pad + 4,
                    width: 26,
                    height: 26,
                    marginLeft: -13,
                    background: ocean ? PORCELAIN.face : "radial-gradient(circle at 35% 30%, hsl(40 80% 62%), hsl(28 65% 34%))",
                    color: ocean ? PORCELAIN.ink : "hsl(25 60% 12%)",
                    boxShadow: ocean ? PORCELAIN.shadow : tint("0 3px 8px rgba(0,0,0,.6), inset 0 1px 0 hsl(45 90% 75% / .7)"),
                    opacity: on ? 1 : 0,
                    pointerEvents: on ? "auto" : "none",
                    zIndex: 31,
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    scroll.by((dir === "up" ? -2 : 2) * cellSize);
                  }}
                >
                  <Icon className="w-4 h-4" strokeWidth={3} />
                </button>
              </div>
            );
          })}
          </>
          );
          }}
          </ScrollWatch>
        </>
      )}

      <div
        ref={scroll.ref}
        onScroll={scroll.onScroll}
        className={`absolute ${scrollable ? "shelf-scroll" : ""}`}
        data-shelf-view={shelf.id}
        data-testid={scrollable ? `shelf-viewport-${shelf.id}` : undefined}
        style={{
          left: trim + pad,
          top: crownH + pad,
          ...(scrollable
            ? {
                width: innerW,
                height: viewH,
                overflowX: "hidden",
                overflowY: "auto",
                overscrollBehavior: "contain",
                // Finger scrolling is the browser's own (pan-y): it runs apart from
                // the game, so it stays smooth on slow phones. With the Move tool on,
                // a press on a book must carry it, so the game scrolls instead.
                touchAction: moving ? "none" : "pan-y",
                // Snap to whole rows, except while auto-scrolling with a book.
                scrollSnapType: heldBook ? "none" : "y proximity",
              }
            : {}),
        }}
      >
      {/* Shelf interior — back panel */}
      <div
        className={`relative shelf-layer ${cabinet ? "shelf-wood" : "shelf-back"}`}
        style={{
          width: innerW,
          height: innerH,
          // Scrolling cupboards: nothing (e.g. a book preview hanging below
          // the last row) may stretch the scroll range past the real rows.
          overflow: scrollable ? "hidden" : undefined,
          borderRadius: 2,
          boxShadow: cabinet ? tint("inset 0 0 0 1px rgba(0,0,0,.4)") : undefined,
          // With a bookcase style the wood is drawn by the layer below instead, so its filter skips the books.
          backgroundImage: woodFilter ? "none" : undefined,
        }}
      >
        {woodFilter && (
          <div
            aria-hidden
            className={`absolute inset-0 pointer-events-none ${cabinet ? "shelf-wood" : "shelf-back"}`}
            style={{ borderRadius: 2, filter: woodFilter }}
          />
        )}
        {/* Cabinet: each cubby has its own recessed back panel */}
        {cabinet &&
          shelf.compartments!.map((c, i) => (
            <div
              key={`back-${i}`}
              className="absolute shelf-back pointer-events-none"
              style={{
                left: c.x * cellSize + WALL,
                top: c.y * layerPx + WALL,
                width: c.w * cellSize - 2 * WALL,
                height: c.h * layerPx - 2 * WALL,
                filter: woodFilter,
              }}
            >
              {c.decor && (
                <DecorPiece kind={c.decor} width={c.w * cellSize - 2 * WALL} height={c.h * layerPx - 2 * WALL} />
              )}
            </div>
          ))}

        {/* Cabinet: thin boards between rows inside tall cubbies */}
        {cabinet &&
          shelf.compartments!.flatMap((c, i) =>
            c.decor
              ? []
              : Array.from({ length: c.h / LAYERS - 1 }, (_, r) => (
                  <div
                    key={`board-${i}-${r}`}
                    className="absolute shelf-wood pointer-events-none"
                    style={{
                      left: c.x * cellSize + WALL,
                      width: c.w * cellSize - 2 * WALL,
                      top: (c.y + (r + 1) * LAYERS) * layerPx - 2,
                      height: 4,
                      boxShadow: tint("0 2px 3px rgba(0,0,0,.5)"),
                      zIndex: 5,
                      filter: woodFilter,
                    }}
                  />
                )),
          )}

        {/* Cabinet: blocked cells are solid carved blocks of wood, a whole cell each */}
        {cabinet &&
          (shelf.blockedCells ?? []).filter((b) => b.y % LAYERS === 0).map((b) => (
            <div
              key={`block-${b.x}-${b.y}`}
              data-testid={`block-${shelf.id}-${b.x}-${b.y / LAYERS}`}
              className={`absolute shelf-wood flex items-center justify-center ${removing ? "removable" : "pointer-events-none"}`}
              onClick={(e) => {
                if (!removing) return;
                e.stopPropagation();
                onRemoveBlock?.(shelf.id, b.x, b.y);
              }}
              style={{
                left: b.x * cellSize + 2,
                top: b.y * layerPx + 2,
                width: cellSize - 4,
                height: cellSize - 4,
                borderRadius: 2,
                filter: woodFilter,
                boxShadow:
                  tint("0 3px 6px rgba(0,0,0,.55), inset 0 1px 0 hsl(38 75% 62% / 0.6), inset 0 0 0 1px rgba(0,0,0,.45), inset 0 -3px 5px rgba(0,0,0,.35)"),
                zIndex: 12,
              }}
            >
              {/* Recessed panel with a small carved diamond */}
              <div
                style={{
                  width: "62%",
                  height: "62%",
                  borderRadius: 2,
                  boxShadow: tint("inset 0 1px 3px rgba(0,0,0,.6), 0 1px 0 hsl(38 75% 62% / 0.35)"),
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <div
                  style={{
                    width: cellSize * 0.16,
                    height: cellSize * 0.16,
                    transform: "rotate(45deg)",
                    background: ocean ? tint("#dcebfa") : "hsl(30 60% 30%)",
                    boxShadow: ocean ? tint("inset 1px 1px 0 #fff, inset -1px -1px 1px rgba(0,0,0,.4)") : tint("inset 1px 1px 0 hsl(38 75% 62% / 0.5), inset -1px -1px 1px rgba(0,0,0,.6)"),
                  }}
                />
              </div>
            </div>
          ))}

        {/* Horizontal shelf dividers (wood planks) — classic shelves only */}
        {!cabinet && Array.from({ length: rows - 1 }).map((_, i) => (
          <div
            key={`div-${i}`}
            className="absolute left-0 right-0 shelf-wood pointer-events-none"
            style={{
              top: (i + 1) * cellSize - 3,
              height: 6,
              borderRadius: 1,
              filter: woodFilter,
              boxShadow: tint("0 2px 3px rgba(0,0,0,.5)"),
              zIndex: 5,
              opacity: 0.95,
            }}
          />
        ))}

        {/* Snap points: one per row, so scrolling settles on whole rows */}
        {scrollable &&
          Array.from({ length: rows - viewRows + 1 }, (_, r) => (
            <div
              key={`snap-${r}`}
              className="absolute left-0 w-px pointer-events-none"
              style={{ top: r * cellSize, height: viewH, scrollSnapAlign: "start" }}
            />
          ))}

        {/* Cell grid: drawn once and left alone while a book is carried (one
            set of handlers for the whole grid). Only the small highlight
            below moves, so dragging over a big cupboard stays smooth. */}
        <div
          className="absolute left-0 top-0"
          // Fixed size and contained: changes inside never re-lay out the page.
          data-cell-grid={shelf.id}
          data-gw={shelf.width}
          data-gh={shelf.height}
          style={{ width: innerW, height: shelf.height * layerPx, cursor: heldBook ? "pointer" : "default", contain: "strict" }}
          onMouseOver={(e) => {
            const c = (e.target as HTMLElement).closest<HTMLElement>("[data-cell]");
            if (!c) return;
            const x = Number(c.dataset.cx), y = Number(c.dataset.cy);
            if (heldBook && !isCellBlocked(shelf, x, y)) onCellEnter(shelf.id, x, y);
            else onCellLeave();
          }}
          onMouseLeave={() => onCellLeave()}
          onClick={(e) => {
            const c = (e.target as HTMLElement).closest<HTMLElement>("[data-cell]");
            if (!c) return;
            e.stopPropagation();
            const x = Number(c.dataset.cx), y = Number(c.dataset.cy);
            const blocked = isCellBlocked(shelf, x, y);
            if (removing && blocked) {
              onRemoveBlock?.(shelf.id, x, y);
              return;
            }
            if (!heldBook || blocked) return;
            onPlace(shelf.id, x, y);
          }}
        >
          <CellGrid
            shelf={shelf}
            cellSize={cellSize}
            layerPx={layerPx}
            blockedBg={
              cabinet
                ? "transparent"
                : ocean
                ? tint("repeating-linear-gradient(45deg, #061830, #061830 4px, #0b2a50 4px, #0b2a50 8px)")
                : "repeating-linear-gradient(45deg, hsl(20 25% 8%), hsl(20 25% 8%) 4px, hsl(20 25% 12%) 4px, hsl(20 25% 12%) 8px)"
            }
          />
        </div>

        {/* Placed books */}
        {onShelf.map((p) => {
          const ins = insetsAt(p.book, p.rotated, p.x, p.y);
          return (
            <ShelfBook
              key={p.book.id}
              book={p.book}
              x={p.x}
              y={p.y}
              rotated={p.rotated}
              cellSize={cellSize}
              moving={moving}
              holdingRef={holdingRef}
              justPlaced={p.book.id === justPlacedId}
              insL={ins?.l}
              insR={ins?.r}
              insT={ins?.t}
              insB={ins?.b}
              onPickUpPlaced={onPickUpPlaced}
            />
          );
        })}

        {/* Cabinet: wooden walls framing every cubby, drawn over the book edges */}
        {cabinet &&
          shelf.compartments!.map((c, i) => (
            <div
              key={`wall-${i}`}
              className="absolute pointer-events-none"
              style={{
                left: c.x * cellSize,
                top: c.y * layerPx,
                width: c.w * cellSize,
                height: c.h * layerPx,
                borderStyle: "solid",
                borderWidth: WALL,
                borderColor: ocean
                  ? tint("#1f5d96 #0b3560 #2c6aa6 #0f4c82")
                  : "hsl(27 60% 36%) hsl(22 56% 25%) hsl(31 64% 44%) hsl(24 58% 30%)",
                boxShadow:
                  tint("inset 0 5px 7px -2px rgba(0,0,0,.55), inset 3px 0 5px -3px rgba(0,0,0,.5), inset -3px 0 5px -3px rgba(0,0,0,.5), inset 0 0 0 1px rgba(0,0,0,.35)"),
                zIndex: 15,
                filter: woodFilter,
              }}
            />
          ))}

        {/* Remove-block mode: plain-shelf blocks (one per row cell) pulse */}
        {removing &&
          !cabinet &&
          (shelf.blockedCells ?? []).filter((b) => b.y % LAYERS === 0).map((b) => (
            <div
              key={`rm-${b.x}-${b.y}`}
              className="absolute removable"
              data-testid={`removable-${shelf.id}-${b.x}-${b.y / LAYERS}`}
              style={{ left: b.x * cellSize + 2, top: b.y * layerPx + 2, width: cellSize - 4, height: cellSize - 4, zIndex: 16, borderRadius: 3 }}
              onClick={(e) => {
                e.stopPropagation();
                onRemoveBlock?.(shelf.id, b.x, b.y);
              }}
            />
          ))}

        {/* Hinted placements: glowing ghosts, numbered in the order to place them */}
        {myHints.map((h) => {
          const { w, h: hh } = getBookDims(h.book, h.rotated);
          return (
            <div
              key={`hint-${h.book.id}`}
              className="absolute pointer-events-none"
              data-testid={`hint-${h.book.id}`}
              style={{ left: h.x * cellSize, top: h.y * layerPx, width: w * cellSize, height: hh * layerPx, zIndex: 19 }}
            >
              <div className="absolute inset-0 hint-glow" />
              <Book
                book={h.book}
                rotated={h.rotated}
                cellSize={cellSize}
                rowLayer={h.y % LAYERS}
                insets={insetsAt(h.book, h.rotated, h.x, h.y)}
                ghost
              />
              <div
                className="absolute -top-2 -left-2 rounded-full w-5 h-5 flex items-center justify-center font-sans font-bold text-[11px]"
                style={{ background: "hsl(45 95% 62%)", color: "hsl(20 50% 10%)", boxShadow: tint("0 2px 6px rgba(0,0,0,.6)") }}
              >
                {h.n}
              </div>
            </div>
          );
        })}

        {/* Hover ghost preview */}
        <HoverLayer part="cells" store={hoverStore} sizePreview={sizePreview} lifted={lifted} shelf={shelf} placed={placed} heldBook={heldBook} heldRotated={heldRotated} cellSize={cellSize} insetsAt={insetsAt} />
        {/* The held book itself, faded, where it would land (while dragging too). */}
        <HoverLayer part="ghost" store={hoverStore} sizePreview={sizePreview} lifted={lifted} shelf={shelf} placed={placed} heldBook={heldBook} heldRotated={heldRotated} cellSize={cellSize} insetsAt={insetsAt} />
      </div>
      </div>
    </div>
  );
}

/**
 * Scrolling for tall cupboards: tracks the scroll position, scrolls by a few
 * rows from the arrow buttons, and — while a book is held — scrolls on its
 * own when the pointer nears the top or bottom edge of the cupboard, so a
 * book can be carried to rows that are off screen.
 */
function useShelfScroll(enabled: boolean, holding: boolean, cellSize: number) {
  const ref = useRef<HTMLDivElement>(null);
  // The scroll bar's thumb follows the scroll directly (no re-render). The
  // cupboard itself only re-renders when what it shows changes (which rows,
  // whether the up/down arrows show): re-rendering every book on each scroll
  // step made scrolling stutter on slow phones.
  const thumbRef = useRef<HTMLDivElement>(null);
  const geom = useRef({ max: 0, travel: 0 });
  // The position in whole rows, kept outside React state (see ScrollWatch).
  const topStore = useMemo(() => makeTopStore(), []);

  const sync = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const t = el.scrollTop;
    const { max, travel } = geom.current;
    if (thumbRef.current) thumbRef.current.style.transform = `translateY(${max > 0 ? (t / max) * travel : 0}px)`;
    // Whole rows only, plus the exact ends (for the arrows).
    const q = t <= 1 ? 0 : t >= max - 1 ? max : Math.min(max - 2, Math.max(2, Math.round(t / cellSize) * cellSize));
    topStore.set(q);
  }, [cellSize, topStore]);
  // Scroll events can come faster than frames: update the gauge and the row
  // label once per frame, never during the event itself.
  const rafRef = useRef(0);
  const onScroll = useCallback(() => {
    if (rafRef.current) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0;
      sync();
    });
  }, [sync]);
  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  // Re-read the position when the cell size changes (window resize).
  useLayoutEffect(() => {
    sync();
  }, [sync, enabled]);

  const by = useCallback((dy: number) => {
    ref.current?.scrollBy({ top: dy, behavior: "smooth" });
  }, []);

  useEffect(() => {
    if (!enabled || !holding) return;
    let last: { x: number; y: number } | null = null;
    let raf = 0;
    const onMove = (e: PointerEvent) => {
      if (e.isTrusted) last = { x: e.clientX, y: e.clientY };
    };
    const tick = () => {
      const el = ref.current;
      if (el && last) {
        const r = el.getBoundingClientRect();
        // Edge band: a bit inside the cupboard and a bit outside it.
        const zone = Math.max(30, cellSize * 0.8);
        let v = 0;
        if (last.x >= r.left - 24 && last.x <= r.right + 24) {
          if (last.y < r.top + zone && last.y > r.top - zone * 1.5) {
            v = -Math.min(1, (r.top + zone - last.y) / (zone * 1.5));
          } else if (last.y > r.bottom - zone && last.y < r.bottom + zone * 1.5) {
            v = Math.min(1, (last.y - (r.bottom - zone)) / (zone * 1.5));
          }
        }
        if (v !== 0) {
          const before = el.scrollTop;
          el.scrollTop = before + v * 12;
          if (el.scrollTop !== before) {
            // Let the game re-check which cell the carried book is over.
            window.dispatchEvent(
              new PointerEvent("pointermove", { clientX: last.x, clientY: last.y }),
            );
          }
        }
      }
      raf = requestAnimationFrame(tick);
    };
    window.addEventListener("pointermove", onMove);
    raf = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(raf);
    };
  }, [enabled, holding, cellSize]);

  // Finger / mouse drag anywhere on the cupboard (empty cells or shelved
  // books) scrolls it, as long as no book is being carried. A clear up/down
  // swipe becomes a scroll; the tap that would follow is swallowed.
  useEffect(() => {
    const el = ref.current;
    if (!enabled || !el) return;
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || document.body.dataset.carrying === "1") return;
      // Touch scrolling is native (pan-y) unless the Move tool turned it off.
      if (e.pointerType === "touch" && el.style.touchAction !== "none") return;
      const pid = e.pointerId;
      const startY = e.clientY;
      const startX = e.clientX;
      const top0 = el.scrollTop;
      const scale = el.getBoundingClientRect().height / Math.max(1, el.clientHeight);
      let scrolling = false;
      // Apply at most once per frame: slow phones send more moves than they can draw.
      let want = top0;
      let raf = 0;
      const apply = () => {
        raf = 0;
        el.scrollTop = want;
      };
      const done = () => {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        window.removeEventListener("pointermove", onMove, true);
        window.removeEventListener("pointerup", onUp, true);
        window.removeEventListener("pointercancel", onUp, true);
      };
      const onMove = (ev: PointerEvent) => {
        if (ev.pointerId !== pid) return;
        if (document.body.dataset.carrying === "1") {
          done();
          return;
        }
        const dy = (ev.clientY - startY) / scale;
        const dx = (ev.clientX - startX) / scale;
        if (!scrolling) {
          if (Math.abs(dy) < 8 || Math.abs(dy) < Math.abs(dx) * 1.2) return;
          scrolling = true;
          el.style.scrollSnapType = "none";
        }
        want = top0 - dy;
        if (!raf) raf = requestAnimationFrame(apply);
      };
      const onUp = (ev: PointerEvent) => {
        if (ev.pointerId !== pid) return;
        const pending = raf !== 0;
        done();
        if (!scrolling) return;
        if (pending) el.scrollTop = want;
        el.style.scrollSnapType = "";
        // Swallow the click this release would make (no accidental placing).
        const swallow = (c: MouseEvent) => {
          c.stopPropagation();
          c.preventDefault();
        };
        window.addEventListener("click", swallow, { capture: true, once: true });
        setTimeout(() => window.removeEventListener("click", swallow, true), 350);
      };
      window.addEventListener("pointermove", onMove, true);
      window.addEventListener("pointerup", onUp, true);
      window.addEventListener("pointercancel", onUp, true);
    };
    el.addEventListener("pointerdown", onDown, true);
    return () => el.removeEventListener("pointerdown", onDown, true);
  }, [enabled]);

  // The scrollbar on the right column: drag the thumb, or tap the track to jump.
  const rail = useRef<{ startY: number; top0: number; scale: number; travel: number } | null>(null);
  const railDown = useCallback((e: React.PointerEvent<HTMLDivElement>, viewH: number, thumbH: number) => {
    const el = ref.current;
    if (!el) return;
    e.stopPropagation();
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    const max = Math.max(0, el.scrollHeight - el.clientHeight);
    const r = e.currentTarget.getBoundingClientRect();
    const scale = r.height / Math.max(1, viewH);
    const travel = Math.max(1, viewH - thumbH);
    const thumbTop = max > 0 ? (el.scrollTop / max) * travel : 0;
    const y = (e.clientY - r.top) / scale;
    el.style.scrollSnapType = "none";
    if (y < thumbTop || y > thumbTop + thumbH) {
      // Tap on the track: centre the thumb under the finger.
      el.scrollTop = (Math.min(travel, Math.max(0, y - thumbH / 2)) / travel) * max;
    }
    rail.current = { startY: e.clientY, top0: el.scrollTop, scale, travel };
  }, []);
  const railMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const d = rail.current;
    const el = ref.current;
    if (!d || !el) return;
    const max = Math.max(0, el.scrollHeight - el.clientHeight);
    el.scrollTop = d.top0 + ((e.clientY - d.startY) / d.scale / d.travel) * max;
  }, []);
  const railUp = useCallback(() => {
    rail.current = null;
    if (ref.current) ref.current.style.scrollSnapType = "";
  }, []);

  return { ref, topStore, onScroll, by, railDown, railMove, railUp, thumbRef, geom };
}

type TopStore = { get: () => number; set: (n: number) => void; subscribe: (f: () => void) => () => void };
function makeTopStore(): TopStore {
  let v = 0;
  const subs = new Set<() => void>();
  return {
    get: () => v,
    set: (n) => {
      if (n === v) return;
      v = n;
      subs.forEach((f) => f());
    },
    subscribe: (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
  };
}

/** Redraws only its own children when the cupboard scrolls past a row. */
function ScrollWatch({ store, children }: { store: TopStore; children: (top: number) => React.ReactNode }) {
  const top = useSyncExternalStore(store.subscribe, store.get, store.get);
  return <>{children(top)}</>;
}

/** Re-renders only when its own props change (see Game's stable handlers). */
export const Shelf = memo(ShelfImpl);

/**
 * A book standing on a shelf. Memoised on plain values, so moving a carried
 * book across the cupboard (which redraws the cupboard's hover preview) does
 * not redraw every book already shelved.
 */
/** The drop preview on one cupboard: the cell highlight (under the books)
 *  or the see-through book (over them). Follows the hover store by itself. */
function HoverLayer({
  part,
  store,
  sizePreview,
  lifted,
  shelf,
  placed,
  heldBook,
  heldRotated,
  cellSize,
  insetsAt,
}: {
  part: "cells" | "ghost";
  store: HoverStore;
  sizePreview: HoverCell;
  lifted: boolean;
  shelf: ShelfData;
  placed: PlacedBook[];
  heldBook: BookData | null;
  heldRotated: boolean;
  cellSize: number;
  insetsAt: (book: BookData, rotated: boolean, x: number, y: number) => BookInsets | undefined;
}) {
  const live = useSyncExternalStore(store.subscribe, store.get);
  const shown = lifted ? live : (live ?? sizePreview);
  const layerPx = cellSize / LAYERS;
  if (!heldBook || !shown || shown.shelfId !== shelf.id) {
    // The highlight's GPU layer stays when nothing is shown (invisible), so
    // picking up and dropping a book doesn't add and remove a layer, which
    // made slow phones redraw the whole cupboard each time.
    return part === "cells" ? (
      <div
        className="absolute pointer-events-none z-20"
        aria-hidden
        style={{ left: 0, top: 0, width: cellSize, height: layerPx, opacity: 0, transform: "translate3d(0,0,0)", willChange: "transform" }}
      />
    ) : null;
  }
  // Where the held book would come to rest in the row it is over.
  const x = shown.x;
  const y = settle(shelf, placed, heldBook, heldRotated, shown.x, shown.y);
  const valid =
    canPlace(shelf, placed, heldBook, heldRotated, x, y) && obeysRules(shelf, placed, heldBook, heldRotated, x, y);
  if (part === "cells") {
    const { w, h } = getBookDims(heldBook, heldRotated);
    return (
      <div
        className="absolute pointer-events-none z-20"
        data-testid="drop-highlight"
        style={{
          // Above the books (it is see-through: a free spot looks the same,
          // a blocked one tints what's in the way) on its own GPU layer, so
          // following the finger repaints nothing in the cupboard.
          left: 0,
          top: 0,
          transform: `translate3d(${x * cellSize}px, ${y * layerPx}px, 0)`,
          willChange: "transform",
          width: w * cellSize,
          height: h * layerPx,
          // The same soft glow in every cell it covers.
          backgroundImage: valid
            ? "radial-gradient(hsl(140 55% 45% / 0.45), hsl(140 55% 30% / 0.25))"
            : "radial-gradient(hsl(0 65% 45% / 0.45), hsl(0 65% 30% / 0.25))",
          backgroundSize: `${cellSize}px ${layerPx}px`,
        }}
      />
    );
  }
  // Drawn once at its default layer; the layer it would sit on only shifts it.
  const shift = rowLayerShift(heldBook, heldRotated, cellSize, y % LAYERS);
  return (
    // Above everything else in the cupboard, so its own GPU layer moves
    // without repainting the wood or regrouping books. Only the position and
    // the fade change from cell to cell; the book drawing is kept (memo), so
    // dragging over the cupboard stays light on slow phones.
    <div
      className="absolute pointer-events-none z-20"
      data-testid="drop-ghost"
      style={{
        left: 0,
        top: 0,
        transform: `translate3d(${x * cellSize}px, ${y * layerPx + shift}px, 0)`,
        willChange: "transform, opacity",
        // Clearly see-through: the green / red glow underneath still shows.
        opacity: valid ? 0.78 : 0.45,
      }}
    >
      <GhostBook book={heldBook} rotated={heldRotated} cellSize={cellSize} />
    </div>
  );
}

/** The held book as drawn in the drop preview: same colours, pattern and border art. */
const GhostBook = memo(function GhostBook({ book, rotated, cellSize }: { book: BookData; rotated: boolean; cellSize: number }) {
  return <Book book={book} rotated={rotated} cellSize={cellSize} className="pointer-events-none" />;
});

/** The shelf's cells: invisible tap targets (blocked ones patterned). Only
 *  re-drawn when the cupboard itself or its size changes. */
const CellGrid = memo(function CellGrid({
  shelf,
  cellSize,
  layerPx,
  blockedBg,
}: {
  shelf: ShelfData;
  cellSize: number;
  layerPx: number;
  blockedBg: string;
}) {
  const cells = [];
  for (let y = 0; y < shelf.height; y++)
    for (let x = 0; x < shelf.width; x++) {
      const blocked = isCellBlocked(shelf, x, y);
      cells.push(
        <div
          key={`${x}-${y}`}
          data-testid={`cell-${shelf.id}-${x}-${y}`}
          data-cell="1"
          data-shelf-id={shelf.id}
          data-cx={x}
          data-cy={y}
          className="absolute"
          style={{
            left: x * cellSize,
            top: y * layerPx,
            width: cellSize,
            height: layerPx,
            background: blocked ? blockedBg : undefined,
          }}
        />,
      );
    }
  return <>{cells}</>;
});

const ShelfBook = memo(function ShelfBook({
  book,
  x,
  y,
  rotated,
  cellSize,
  moving,
  holdingRef,
  justPlaced,
  insL,
  insR,
  insT,
  insB,
  onPickUpPlaced,
}: {
  book: BookData;
  x: number;
  y: number;
  rotated: boolean;
  cellSize: number;
  moving: boolean;
  /** Whether a book is in hand (read on tap, so picking one up redraws no books). */
  holdingRef: { current: boolean };
  justPlaced: boolean;
  insL?: number;
  insR?: number;
  insT?: number;
  insB?: number;
  onPickUpPlaced: (bookId: string, e: React.PointerEvent) => void;
}) {
  const layerPx = cellSize / LAYERS;
  // A tap counts only if it was pressed on this book (not the click that just placed it).
  const pressed = useRef(false);
  const insets = useMemo<BookInsets | undefined>(
    () => (insL === undefined ? undefined : { l: insL, r: insR!, t: insT!, b: insB! }),
    [insL, insR, insT, insB],
  );
  return (
    <div
      className={`absolute z-10 ${moving ? "cursor-grab hover:brightness-125 transition-[filter]" : ""}`}
      style={{ left: x * cellSize, top: y * layerPx, outline: moving ? "1px dashed hsl(45 90% 65% / .7)" : undefined }}
      // Without the Move tool a tap just explains that shelved books are fixed.
      // (Not on press: that would block native scrolling over the books.)
      onPointerDown={() => {
        pressed.current = !moving && !holdingRef.current;
      }}
      onClick={
        moving
          ? undefined
          : (e) => {
              const mine = pressed.current;
              pressed.current = false;
              if (!mine || holdingRef.current) return;
              e.stopPropagation();
              onPickUpPlaced(book.id, e as unknown as React.PointerEvent);
            }
      }
    >
      <Book
        book={book}
        rotated={rotated}
        cellSize={cellSize}
        rowLayer={y % LAYERS}
        insets={insets}
        justPlaced={justPlaced}
        onPointerDown={
          moving
            ? (e) => {
                if (!holdingRef.current) {
                  e.stopPropagation();
                  onPickUpPlaced(book.id, e);
                }
              }
            : undefined
        }
      />
    </div>
  );
});
