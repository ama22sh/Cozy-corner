import type { BookData, Compartment, Level, PlacedBook, ShelfData } from "./types";

/**
 * Every shelf row is split into LAYERS layers, one per book lying flat.
 * Grid units: x in cells, y in layers. A pile of 1, 2 or 3 books lying in a
 * row is 1, 2 or 3 layers tall, so piles take exactly the room they fill and
 * other books can go on top of them.
 */
export const LAYERS = 3;

/** Shelf rows (a shelf's height is stored in layers). */
export const rowsOf = (shelf: ShelfData) => shelf.height / LAYERS;

/**
 * Size of a piece in grid units. Turning a full pile on its side stands the
 * books up: a pile of 3 books L cells long (L × 3 layers) becomes 3 books
 * standing L rows tall in one cell (1 × 3L layers), and back.
 */
export function getBookDims(book: BookData, rotated: boolean): { w: number; h: number } {
  return rotated
    ? { w: book.height / LAYERS, h: book.width * LAYERS }
    : { w: book.width, h: book.height };
}

/** Only pieces a whole number of rows tall (full piles, standing books) can turn. */
export const canTurn = (book: BookData) => book.height % LAYERS === 0;

/** The book-holding compartment that contains a cell, if the shelf has a cabinet layout. */
export function compartmentAt(shelf: ShelfData, x: number, y: number): Compartment | undefined {
  return shelf.compartments?.find(
    (c) => !c.decor && x >= c.x && x < c.x + c.w && y >= c.y && y < c.y + c.h,
  );
}

export function isCellBlocked(shelf: ShelfData, x: number, y: number): boolean {
  if (shelf.compartments && !compartmentAt(shelf, x, y)) return true;
  return !!shelf.blockedCells?.some((c) => c.x === x && c.y === y);
}

/**
 * The layer index just below the floor a book at (x, y) rests on: the bottom
 * of its compartment, or of the whole shelf when there are no compartments.
 */
export function floorBelow(shelf: ShelfData, x: number, y: number): number {
  const c = compartmentAt(shelf, x, y);
  return c ? c.y + c.h : shelf.height;
}

/**
 * Row rule: a pile thinner than a row stays inside one row (it can't cross
 * a shelf board); pieces a whole number of rows tall start at a row's top.
 */
function fitsRows(y: number, h: number): boolean {
  if (h % LAYERS !== 0) return Math.floor(y / LAYERS) === Math.floor((y + h - 1) / LAYERS);
  return y % LAYERS === 0;
}

/** The placed book covering a cell, if any. */
function bookAt(shelf: ShelfData, placed: PlacedBook[], x: number, y: number, ignoreId?: string) {
  return placed.find((p) => {
    if (p.shelfId !== shelf.id || p.book.id === ignoreId) return false;
    const d = getBookDims(p.book, p.rotated);
    return x >= p.x && x < p.x + d.w && y >= p.y && y < p.y + d.h;
  });
}

export function canPlace(
  shelf: ShelfData,
  placed: PlacedBook[],
  book: BookData,
  rotated: boolean,
  x: number,
  y: number,
  ignoreId?: string,
): boolean {
  if (rotated && !canTurn(book)) return false;
  const { w, h } = getBookDims(book, rotated);
  if (x < 0 || y < 0 || x + w > shelf.width || y + h > shelf.height) return false;
  if (!fitsRows(y, h)) return false;
  // Cabinet shelves: the whole book must sit inside one compartment.
  if (shelf.compartments) {
    const c = compartmentAt(shelf, x, y);
    if (!c || x + w > c.x + c.w || y + h > c.y + c.h) return false;
  }
  for (let dx = 0; dx < w; dx++) {
    for (let dy = 0; dy < h; dy++) {
      if (isCellBlocked(shelf, x + dx, y + dy)) return false;
      if (bookAt(shelf, placed, x + dx, y + dy, ignoreId)) return false;
    }
  }
  return true;
}

/**
 * A book must rest on something: a shelf board (the bottom of a row), or
 * books under its whole length.
 */
export function isSupported(
  shelf: ShelfData,
  placed: PlacedBook[],
  book: BookData,
  rotated: boolean,
  x: number,
  y: number,
): boolean {
  const { w, h } = getBookDims(book, rotated);
  const below = y + h;
  if (below % LAYERS === 0) return true;
  for (let dx = 0; dx < w; dx++) if (!bookAt(shelf, placed, x + dx, below)) return false;
  return true;
}

/**
 * Rules on top of the geometric check:
 *  - a book must rest on a board or on books (see isSupported);
 *  - fragile books must rest on the floor of their compartment (or shelf);
 *  - heavy books cannot rest directly on a fragile book.
 */
export function obeysRules(
  shelf: ShelfData,
  placed: PlacedBook[],
  book: BookData,
  rotated: boolean,
  x: number,
  y: number,
): boolean {
  if (!isSupported(shelf, placed, book, rotated, x, y)) return false;
  const { w, h } = getBookDims(book, rotated);
  const floor = floorBelow(shelf, x, y);
  if (book.fragile && y + h !== floor) return false;
  // Heavy books only rest on a fragile one in the same row (not across a board).
  if (book.heavy && y + h < floor && (y + h) % LAYERS !== 0) {
    for (let dx = 0; dx < w; dx++) {
      if (bookAt(shelf, placed, x + dx, y + h)?.book.fragile) return false;
    }
  }
  return true;
}

/**
 * Where a book dropped at (x, y) comes to rest: it falls to the lowest free
 * spot of the row it was dropped in, on the board or on the books below.
 * Pieces a whole number of rows tall snap to the top of that row. Returns
 * the settled y; when nothing in the row fits, the bottom of the row (so a
 * preview can show it as invalid).
 */
export function settle(
  shelf: ShelfData,
  placed: PlacedBook[],
  book: BookData,
  rotated: boolean,
  x: number,
  y: number,
): number {
  const { h } = getBookDims(book, rotated);
  const rowTop = Math.floor(y / LAYERS) * LAYERS;
  if (h % LAYERS === 0) return rowTop;
  for (let yy = rowTop + LAYERS - h; yy >= rowTop; yy--) {
    if (canPlace(shelf, placed, book, rotated, x, yy) && isSupported(shelf, placed, book, rotated, x, yy)) return yy;
  }
  return rowTop + LAYERS - h;
}

/** True when another book rests on this one (so it can't be pulled out). */
export function holdsUpOthers(placed: PlacedBook[], p: PlacedBook): boolean {
  // A book reaching the top of its row has a board above it, not books.
  if (p.y % LAYERS === 0) return false;
  const d = getBookDims(p.book, p.rotated);
  return placed.some((q) => {
    if (q === p || q.shelfId !== p.shelfId) return false;
    const e = getBookDims(q.book, q.rotated);
    return q.y + e.h === p.y && q.x < p.x + d.w && p.x < q.x + e.w;
  });
}

export function totalShelfArea(level: Level): number {
  return level.shelves.reduce((acc, s) => {
    let open = 0;
    for (let y = 0; y < s.height; y++)
      for (let x = 0; x < s.width; x++) if (!isCellBlocked(s, x, y)) open++;
    return acc + open;
  }, 0);
}

export function totalBookArea(level: Level): number {
  return level.books.reduce((acc, b) => acc + b.width * b.height, 0);
}

export function isLevelWon(level: Level, placed: PlacedBook[]): boolean {
  return placed.length === level.books.length;
}

/**
 * Returns true if any pending book can be placed somewhere right now.
 * Considers turning, support and the fragile-on-floor rule. Heavy-on-fragile
 * is left out, so the game never ends early on a stacking choice.
 */
export function anyBookFits(level: Level, placed: PlacedBook[], pending: BookData[]): boolean {
  for (const book of pending) {
    const rotations = canTurn(book) && book.rotatable ? [false, true] : [false];
    for (const rotated of rotations) {
      for (const shelf of level.shelves) {
        const { w, h } = getBookDims(book, rotated);
        if (w > shelf.width || h > shelf.height) continue;
        for (let y = 0; y <= shelf.height - h; y++) {
          for (let x = 0; x <= shelf.width - w; x++) {
            if (book.fragile && y + h !== floorBelow(shelf, x, y)) continue;
            if (
              canPlace(shelf, placed, book, rotated, x, y) &&
              isSupported(shelf, placed, book, rotated, x, y)
            )
              return true;
          }
        }
      }
    }
  }
  return false;
}

/**
 * Par time for a level, in seconds: about 12 s a book, never under 30 s.
 * Finishing within 60% of it earns 3 stars, within it 2 stars, slower 1 star.
 */
export const parTime = (level: Level) => Math.max(30, level.books.length * 12);

/** Stars for a finished level, from the time it took (time spent paused doesn't count). */
export function computeStars(level: Level, moves: number, timeSec: number): number {
  void moves;
  const par = parTime(level);
  if (timeSec <= par * 0.6) return 3;
  if (timeSec <= par) return 2;
  return 1;
}
