import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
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
import { Book, type BookInsets } from "./Book";
import type { HintStep } from "@/game/solver";
import { DecorPiece, OceanCrown, OceanPilaster, Pilaster, ShelfCrown } from "./ShelfOrnaments";
import { isForest, isOcean, PORCELAIN, tint } from "@/lib/skin";
import { ForestCrown, ForestPilaster, ForestVines } from "./ForestDecor";
import { activeStyle, type Theme } from "@/lib/decor";

/** Half the thickness of the wooden walls between cubbies. */
const WALL = 4;

type HoverCell = { shelfId: string; x: number; y: number } | null;

type Props = {
  shelf: ShelfData;
  placed: PlacedBook[];
  cellSize: number;
  heldBook: BookData | null;
  heldRotated: boolean;
  hoverCell: HoverCell;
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
  hoverCell,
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
  const moving = tool === "move";
  const myHints = hints
    .map((h, i) => ({ ...h, n: i + 1 }))
    .filter((h) => h.shelfId === shelf.id);
  const onShelf = placed.filter((p) => p.shelfId === shelf.id);
  // Preview where the held book would come to rest in the row it is over.
  const hover =
    hoverCell && hoverCell.shelfId === shelf.id
      ? {
          x: hoverCell.x,
          y: heldBook ? settle(shelf, placed, heldBook, heldRotated, hoverCell.x, hoverCell.y) : hoverCell.y,
        }
      : null;

  const hoverValid =
    hover && heldBook
      ? canPlace(shelf, placed, heldBook, heldRotated, hover.x, hover.y) &&
        obeysRules(shelf, placed, heldBook, heldRotated, hover.x, hover.y)
      : false;

  const cabinet = !!shelf.compartments;
  // Ocean Blue colour theme: lacquered blue cabinet (see skins.css, OceanCrown, OceanPilaster).
  const ocean = isOcean();
  const forest = isForest();
  const Column = forest ? ForestPilaster : ocean ? OceanPilaster : Pilaster;
  const Crown = forest ? ForestCrown : ocean ? OceanCrown : ShelfCrown;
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
  const canUp = scrollable && scroll.top > 1;
  const canDown = scrollable && scroll.top < maxScroll - 1;
  const firstRow = Math.min(rows - viewRows, Math.round(scroll.top / cellSize)) + 1;
  const thumbH = (viewH * viewH) / innerH;
  const thumbTop = maxScroll > 0 ? (scroll.top / maxScroll) * (viewH - thumbH) : 0;

  return (
    <div className="relative inline-block" style={{ width: outerW, height: crownH + bodyH + baseH }}>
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
              className="absolute left-0 right-0 rounded-full"
              data-testid={`scroll-thumb-${shelf.id}`}
              style={{
                top: thumbTop,
                height: thumbH,
                background: ocean ? tint("linear-gradient(180deg, #eef6fd, #78b3e8)") : "linear-gradient(180deg, hsl(42 85% 66%), hsl(34 75% 46%))",
                boxShadow: ocean ? tint("0 0 6px rgba(120,179,232,.7)") : "0 0 6px hsl(40 90% 60% / .6)",
              }}
            />
          </div>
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
      )}

      <div
        ref={scroll.ref}
        onScroll={scroll.onScroll}
        className={`absolute ${scrollable ? "shelf-scroll" : ""}`}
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
                // Finger scrolling is done by useShelfScroll (works over books too).
                touchAction: "none",
                // Snap to whole rows, except while auto-scrolling with a book.
                scrollSnapType: heldBook ? "none" : "y proximity",
              }
            : {}),
        }}
      >
      {/* Shelf interior — back panel */}
      <div
        className={`relative ${cabinet ? "shelf-wood" : "shelf-back"}`}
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

        {/* Cell grid */}
        {Array.from({ length: shelf.height }).map((_, y) =>
          Array.from({ length: shelf.width }).map((_, x) => {
            const blocked = isCellBlocked(shelf, x, y);
            const isHover =
              hover &&
              heldBook &&
              (() => {
                const { w, h } = getBookDims(heldBook, heldRotated);
                return (
                  x >= hover.x &&
                  x < hover.x + w &&
                  y >= hover.y &&
                  y < hover.y + h
                );
              })();
            return (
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
                  background: blocked
                    ? cabinet
                      ? "transparent"
                      : ocean
                      ? tint("repeating-linear-gradient(45deg, #061830, #061830 4px, #0b2a50 4px, #0b2a50 8px)")
                      : "repeating-linear-gradient(45deg, hsl(20 25% 8%), hsl(20 25% 8%) 4px, hsl(20 25% 12%) 4px, hsl(20 25% 12%) 8px)"
                    : isHover
                    ? hoverValid
                      ? "radial-gradient(hsl(140 55% 45% / 0.45), hsl(140 55% 30% / 0.25))"
                      : "radial-gradient(hsl(0 65% 45% / 0.45), hsl(0 65% 30% / 0.25))"
                    : "transparent",
                  cursor: heldBook && !blocked ? "pointer" : "default",
                  transition: "background-color 120ms ease",
                }}
                onMouseEnter={() => heldBook && !blocked && onCellEnter(shelf.id, x, y)}
                onMouseLeave={() => onCellLeave()}
                onClick={(e) => {
                  e.stopPropagation();
                  if (removing && blocked) {
                    onRemoveBlock?.(shelf.id, x, y);
                    return;
                  }
                  if (!heldBook || blocked) return;
                  onPlace(shelf.id, x, y);
                }}
              />
            );
          }),
        )}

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
              holding={!!heldBook}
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
        {hover && heldBook && (
          <div
            className="absolute pointer-events-none z-20"
            style={{
              left: hover.x * cellSize,
              top: hover.y * layerPx,
            }}
          >
            <Book
              book={heldBook}
              rotated={heldRotated}
              cellSize={cellSize}
              rowLayer={hover.y % LAYERS}
              insets={insetsAt(heldBook, heldRotated, hover.x, hover.y)}
              ghost
              invalid={!hoverValid}
            />
          </div>
        )}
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
  const [top, setTop] = useState(0);

  const onScroll = useCallback(() => {
    if (ref.current) setTop(ref.current.scrollTop);
  }, []);

  // Re-read the position when the cell size changes (window resize).
  useLayoutEffect(() => {
    if (ref.current) setTop(ref.current.scrollTop);
  }, [cellSize, enabled]);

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
      const pid = e.pointerId;
      const startY = e.clientY;
      const startX = e.clientX;
      const top0 = el.scrollTop;
      const scale = el.getBoundingClientRect().height / Math.max(1, el.clientHeight);
      let scrolling = false;
      const done = () => {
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
        el.scrollTop = top0 - dy;
      };
      const onUp = (ev: PointerEvent) => {
        if (ev.pointerId !== pid) return;
        done();
        if (!scrolling) return;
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

  return { ref, top, onScroll, by, railDown, railMove, railUp };
}

/** Re-renders only when its own props change (see Game's stable handlers). */
export const Shelf = memo(ShelfImpl);

/**
 * A book standing on a shelf. Memoised on plain values, so moving a carried
 * book across the cupboard (which redraws the cupboard's hover preview) does
 * not redraw every book already shelved.
 */
const ShelfBook = memo(function ShelfBook({
  book,
  x,
  y,
  rotated,
  cellSize,
  moving,
  holding,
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
  holding: boolean;
  justPlaced: boolean;
  insL?: number;
  insR?: number;
  insT?: number;
  insB?: number;
  onPickUpPlaced: (bookId: string, e: React.PointerEvent) => void;
}) {
  const layerPx = cellSize / LAYERS;
  const insets = useMemo<BookInsets | undefined>(
    () => (insL === undefined ? undefined : { l: insL, r: insR!, t: insT!, b: insB! }),
    [insL, insR, insT, insB],
  );
  return (
    <div
      className={`absolute z-10 ${moving ? "cursor-grab hover:brightness-125 transition-[filter]" : ""}`}
      style={{ left: x * cellSize, top: y * layerPx, outline: moving ? "1px dashed hsl(45 90% 65% / .7)" : undefined }}
    >
      <Book
        book={book}
        rotated={rotated}
        cellSize={cellSize}
        rowLayer={y % LAYERS}
        insets={insets}
        justPlaced={justPlaced}
        onPointerDown={(e) => {
          if (!holding) {
            e.stopPropagation();
            onPickUpPlaced(book.id, e);
          }
        }}
      />
    </div>
  );
});
