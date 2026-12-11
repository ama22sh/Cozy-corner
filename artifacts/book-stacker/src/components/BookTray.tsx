import { memo, useEffect, useRef, useState } from "react";
import { ScrollRail } from "./ScrollRail";
import type { BookData } from "@/game/types";
import { RotateCw } from "lucide-react";
import { Book } from "./Book";
import { LAYERS, getBookDims } from "@/game/gameLogic";
import { isOcean, PORCELAIN, tint } from "@/lib/skin";

type Props = {
  books: BookData[];
  heldBookId: string | null;
  heldRotated?: boolean;
  onBookPointerDown: (id: string, e: React.PointerEvent) => void;
  /** Turn a book on its side (picks it up first if it is not held). */
  onRotateBook?: (id: string) => void;
  cellSize: number;
  /** Books a hint points to, with their order (1, 2, 3). */
  hintNumbers?: Record<string, number>;
  /** Phones: a tall column that fills its parent's height and scrolls down. */
  vertical?: boolean;
  /** Side of the books column the scrollbar sits on (Settings). */
  railSide?: "left" | "right";
  /** Laid along the table under the shelves: one row of books that scrolls sideways. */
  row?: boolean;
};

const GOLD_CLASSIC = "hsl(38 55% 62%)";
/** Label / trim colour: gold, or sky blue with the Ocean Blue colour theme. */
const gold = () => (isOcean() ? PORCELAIN.label : GOLD_CLASSIC);

/** Cell size of books in the tray (px). */
const TRAY_CELL = 44;
/**
 * Phones (column on the right): books are drawn much larger — one or two per
 * row — so they're easy to see and grab. A book never gets wider than the
 * column's inside width.
 */
const COLUMN_CELL = 66;
const COLUMN_INNER_W = 206;

/**
 * Fixed height of the tray well: one row of books up to two cells tall
 * (with its name label) plus a ~10% peek at the next row, so players can
 * see there is more to scroll to. It never changes, so rotating a book in
 * the tray can't push the shelf around.
 *   20 padding + 88 book + 19 label + 20 row gap + 11 peek = 158
 */
const TRAY_HEIGHT = 158;

/**
 * The row along the table: books up to two cells of ROW_CELL tall, one row,
 * scrolled sideways (so lifting a book up towards the shelves carries it).
 *   2 × 12 padding + 100 book + 4 + 16 label = 144
 */
const ROW_CELL = 50;
const ROW_HEIGHT = 146;

/** Thin gold rule ending in a small diamond, used either side of the header. */
function Flourish({ flip = false }: { flip?: boolean }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 120 12"
      className="h-3 w-16 sm:w-28 shrink-0"
      style={{ transform: flip ? "scaleX(-1)" : undefined }}
      fill="none"
      stroke={gold()}
      strokeWidth="1"
    >
      {isOcean() ? (
        <>
          <path d="M0 6 q6 -4 12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t6 -2" opacity="0.8" />
          <circle cx="104" cy="6" r="4.5" />
          <circle cx="104" cy="6" r="1.8" fill={gold()} stroke="none" />
          <line x1="111" y1="6" x2="120" y2="6" opacity="0.7" />
        </>
      ) : (
        <>
          <line x1="0" y1="6" x2="84" y2="6" opacity="0.7" />
          <circle cx="90" cy="6" r="1.6" fill={gold()} stroke="none" />
          <path d="M104 1 L109 6 L104 11 L99 6 Z" />
          <path d="M104 3.6 L106.4 6 L104 8.4 L101.6 6 Z" fill={gold()} stroke="none" />
          <line x1="111" y1="6" x2="120" y2="6" opacity="0.7" />
        </>
      )}
    </svg>
  );
}

type ItemProps = {
  book: BookData;
  held: boolean;
  heldRotated: boolean;
  hintNumber?: number;
  vertical: boolean;
  row: boolean;
  traySize: number;
  onBookPointerDown: (id: string, e: React.PointerEvent) => void;
  onRotateBook?: (id: string) => void;
};

/**
 * One book in the tray. Memoised: picking up, rotating or hinting one book
 * redraws just that book, not all of them (Game passes stable handlers).
 */
const TrayItem = memo(function TrayItem({
  book,
  held,
  heldRotated,
  hintNumber,
  vertical,
  row,
  traySize,
  onBookPointerDown,
  onRotateBook,
}: ItemProps) {
    // Books taller than two cells are shown smaller so every row of
    // the tray is the same height and the names stay in one line.
    // Rows the piece stands (its height is in layers; turned, its width is rows).
    const tall = held && heldRotated ? book.width : book.height / LAYERS;
    const wide = getBookDims(book, held && heldRotated).w;
    const size = vertical
      ? Math.min(
          COLUMN_CELL,
          Math.floor((COLUMN_CELL * 2) / Math.max(1, tall)),
          Math.floor(COLUMN_INNER_W / Math.max(1, wide)),
        )
      : row
        ? Math.min(ROW_CELL, Math.floor((ROW_CELL * 2) / Math.max(1, tall)))
        : Math.min(traySize, Math.floor((TRAY_CELL * 2) / Math.max(1, tall)));
    return (
      <div
        data-tray-item="1"
        data-tray-book={book.id}
        className={`relative flex flex-col items-center${row ? " shrink-0" : ""}`}
        // Books scrolled out of the column aren't drawn or laid out.
        // (padding keeps the corner rotate / hint badges inside the clipped box)
        style={vertical ? { contentVisibility: "auto", containIntrinsicSize: "auto 190px", padding: 10 } : row ? { paddingTop: 8 } : undefined}
      >
        <Book
          book={book}
          rotated={held && heldRotated}
          cellSize={size}
          selected={held}
          // The browser never takes over a touch on a book (that cancelled
          // drags and sent the book back): Game tells a sideways drag (carry
          // the book) from an up/down swipe (scroll the list) itself.
          onPointerDown={(e) => {
            e.stopPropagation();
            onBookPointerDown(book.id, e);
          }}
        />
        {hintNumber && (
          <div
            className={`absolute ${vertical ? "top-0 right-0" : "-top-2 -right-2"} z-40 rounded-full w-5 h-5 flex items-center justify-center font-sans font-bold text-[11px] pointer-events-none hint-glow`}
            style={{ background: "hsl(45 95% 62%)", color: "hsl(20 50% 10%)", borderRadius: 9999 }}
            data-testid={`hint-tray-${book.id}`}
          >
            {hintNumber}
          </div>
        )}
        {book.rotatable && onRotateBook && (
          <button
            type="button"
            title="Rotate this book"
            aria-label={`Rotate ${book.title}`}
            data-testid={`rotate-${book.id}`}
            className={`absolute ${vertical ? "top-0 left-0" : "-top-2 -left-2"} z-40 rounded-full p-1 shadow-md transition-transform hover:scale-110 active:rotate-90`}
            style={
              isOcean()
                ? { background: held ? PORCELAIN.faceActive : PORCELAIN.face, color: PORCELAIN.ink, border: `1px solid ${PORCELAIN.rim}` }
                : { background: held ? gold() : "hsl(24 40% 18%)", color: held ? "hsl(20 40% 12%)" : gold(), border: `1px solid ${gold()}` }
            }
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onRotateBook(book.id);
            }}
          >
            <RotateCw className="w-3 h-3" strokeWidth={2.5} />
          </button>
        )}
        {/* Book name, readable however small the spines are */}
        <div
          className="font-book text-center truncate select-none pointer-events-none"
          style={{
            marginTop: vertical ? 6 : 4,
            maxWidth: vertical ? COLUMN_INNER_W : row ? 120 : 84,
            fontSize: vertical ? 14 : row ? 12.5 : 10.5,
            lineHeight: 1.2,
            letterSpacing: "0.04em",
            color: held ? (isOcean() ? PORCELAIN.labelHeld : "hsl(42 85% 72%)") : gold(),
            textShadow: tint("0 1px 2px rgba(0,0,0,.9)"),
          }}
        >
          {book.title}
        </div>
      </div>
    );
});

/** Tray books built straight away when a level opens (the rest follow). */
const FIRST_BOOKS = 12;

function BookTrayImpl({
  books,
  heldBookId,
  heldRotated = false,
  onBookPointerDown,
  onRotateBook,
  cellSize,
  hintNumbers = {},
  vertical = false,
  railSide = "left",
  row = false,
}: Props) {
  // Books in the tray are always a fixed medium size, whatever the shelf
  // size; the tray scrolls when they don't all fit.
  void cellSize;
  const ocean = isOcean();
  const traySize = TRAY_CELL;
  const scrollRef = useRef<HTMLDivElement>(null);
  // A big level has ~80 books waiting: build the first few at once and the
  // rest right after the level appears, so opening it doesn't stall.
  const [shown, setShown] = useState(FIRST_BOOKS);
  useEffect(() => {
    if (shown >= books.length) return;
    const t = setTimeout(() => setShown(Infinity), 60);
    return () => clearTimeout(t);
  }, [shown, books.length]);

  return (
    <div className={`relative w-full${vertical ? " h-full min-h-0 flex flex-col" : ""}`} data-testid="book-tray">
      {/* Header: REMAINING BOOKS · n, framed by gold flourishes */}
      <div className="flex items-center justify-center gap-3 mb-2 select-none">
        {!vertical && <Flourish />}
        <div
          className="font-serif uppercase whitespace-nowrap"
          style={{
            color: gold(),
            fontSize: 15,
            letterSpacing: "0.12em",
            textShadow: tint("0 1px 2px rgba(0,0,0,.95), 0 0 10px rgba(0,0,0,.65), 0 0 2px rgba(0,0,0,.8)"),
            fontWeight: 600,
          }}
        >
          Remaining books <span style={{ opacity: 0.8 }}>·</span> {books.length}
        </div>
        {!vertical && <Flourish flip />}
      </div>

      {/* Carved wooden box: warm frame around a dark recessed well */}
      <div
        className={`${ocean ? "" : "tray-panel"} ${vertical ? `relative flex-1 min-h-0 flex ${railSide === "left" ? "flex-row-reverse" : "flex-row"} gap-1.5` : "relative"}`}
        style={
          ocean
            ? {
                // Ocean Blue: lacquered blue chest with white rope piping and porthole corners
                borderRadius: 22,
                padding: 12,
                background:
                  tint("linear-gradient(180deg, rgba(220,235,250,.22), rgba(220,235,250,0) 14%), repeating-linear-gradient(-38deg, transparent 0 7px, rgba(220,235,250,.05) 7px 9px), linear-gradient(180deg, #2c6aa6, #0f4c82 50%, #0b3560)"),
                boxShadow:
                  tint("0 14px 30px rgba(0,8,24,.6), 0 0 0 1px rgba(0,0,0,.5), inset 0 0 0 3px #0b3560, inset 0 0 0 5px #dcebfa, inset 0 0 0 6px #5a8cc4, inset 0 -3px 6px rgba(0,0,0,.45)"),
              }
            : {
                borderRadius: 14,
                padding: 10,
                background:
                  "repeating-linear-gradient(90deg, transparent 0 17px, hsl(18 50% 10% / 0.25) 17px 18px, transparent 18px 41px, hsl(32 60% 45% / 0.10) 41px 43px), linear-gradient(180deg, hsl(24 45% 28%), hsl(20 42% 19%) 55%, hsl(18 40% 13%))",
                boxShadow:
                  tint("0 14px 30px rgba(0,0,0,.55), 0 0 0 1px rgba(0,0,0,.5), inset 0 2px 0 hsl(36 75% 62% / 0.5), inset 0 -3px 6px rgba(0,0,0,.45)"),
              }
        }
      >
        <div
          ref={scrollRef}
          className={
            row
              ? `tray-scroll tray-row ${ocean ? "" : "tray-well"} relative flex flex-nowrap items-end overflow-x-auto overflow-y-hidden overscroll-contain gap-x-5 px-4 py-3`
              : `tray-scroll ${ocean ? "" : "tray-well"} ${vertical ? "tray-scroll-railed flex-1 min-w-0" : ""} relative flex flex-wrap items-end justify-center content-start overflow-y-auto overscroll-contain ${vertical ? "gap-x-1 gap-y-2 px-1 py-2" : "gap-x-6 gap-y-5 px-4 sm:px-6 py-5"}`
          }
          // Read by Game's press handler: a sideways swipe scrolls this list.
          data-row={row ? "1" : undefined}
          style={{
            height: vertical ? "100%" : row ? ROW_HEIGHT : TRAY_HEIGHT,
            borderRadius: ocean ? 14 : 9,
            background: ocean
              ? tint("radial-gradient(ellipse 80% 120% at 50% 0%, rgba(120,179,232,.28), transparent 70%), repeating-linear-gradient(90deg, rgba(0,0,0,.4) 0 2px, rgba(156,200,240,.08) 2px 3px, transparent 3px 18px), linear-gradient(180deg, #0d3866, #071d3a)")
              : "radial-gradient(ellipse 80% 120% at 50% 0%, hsl(28 50% 30% / 0.45), transparent 70%), repeating-linear-gradient(90deg, transparent 0 22px, hsl(18 45% 9% / 0.35) 22px 23px), linear-gradient(180deg, hsl(22 40% 17%), hsl(20 38% 12%))",
            boxShadow: ocean
              ? tint("inset 0 6px 14px rgba(0,0,0,.7), inset 0 -2px 4px rgba(0,0,0,.55), inset 0 0 0 1px rgba(156,200,240,.35)")
              : tint("inset 0 6px 14px rgba(0,0,0,.75), inset 0 -2px 4px rgba(0,0,0,.6), inset 0 0 0 1px hsl(30 45% 35% / 0.35)"),
          }}
        >
          {books.length === 0 && (
            <div className={`italic font-serif text-sm w-full text-center ${row ? "self-center" : "py-6"}`} style={{ color: gold() }}>
              All books shelved.
            </div>
          )}
          {(shown < books.length ? books.slice(0, shown) : books).map((book) => (
            <TrayItem
              key={book.id}
              book={book}
              held={book.id === heldBookId}
              heldRotated={book.id === heldBookId && heldRotated}
              hintNumber={hintNumbers[book.id]}
              vertical={vertical}
              row={row}
              traySize={traySize}
              onBookPointerDown={onBookPointerDown}
              onRotateBook={onRotateBook}
            />
          ))}
        </div>
        {vertical && <ScrollRail target={scrollRef} />}
      </div>
    </div>
  );
}

/** Re-renders only when its own props change (Game passes stable handlers). */
export const BookTray = memo(BookTrayImpl);
