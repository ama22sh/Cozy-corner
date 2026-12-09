import type { BookData, Level, PlacedBook, ShelfData } from "./types";
import { canPlace, canTurn, compartmentAt, floorBelow, getBookDims, isCellBlocked, LAYERS, obeysRules, settle } from "./gameLogic";

/** One suggested placement: drop `book` turned `rotated` at (x, y) of `shelfId`. */
export type HintStep = { book: BookData; shelfId: string; x: number; y: number; rotated: boolean };

/** Grid cell: WALL (blocked / outside a cubby), FREE, or the index + 1 of the book in it. */
const WALL = -1;
const FREE = 0;

type Grid = { shelf: ShelfData; cells: Int32Array; w: number };

/**
 * Finds a way to shelve every pending book from the current position.
 *
 * Cells are filled in a fixed order: shelves in turn, rows top to bottom,
 * and inside a row its layers bottom to top, left to right. The first free
 * cell in that order must be covered by the bottom-left corner of some book
 * (or left empty, when there is spare room), so every book placed this way
 * rests on the board or on books already placed: the order of the found
 * placements can be played as is. Books of the same shape and rules are
 * interchangeable, so each shape is tried once per cell. Gives up after
 * `ms` milliseconds so a hint never freezes the game.
 *
 * Returns the placements, or null with `timedOut` telling whether the search
 * ran out of time (unknown) or tried everything (no way to finish).
 */
export function solve(
  level: Level,
  placed: PlacedBook[],
  pending: BookData[],
  ms = 900,
): { path: HintStep[] | null; timedOut: boolean } {
  const deadline = Date.now() + ms;
  const books: BookData[] = [];
  const grids: Grid[] = level.shelves.map((shelf) => {
    const cells = new Int32Array(shelf.width * shelf.height);
    for (let y = 0; y < shelf.height; y++)
      for (let x = 0; x < shelf.width; x++) if (isCellBlocked(shelf, x, y)) cells[y * shelf.width + x] = WALL;
    return { shelf, cells, w: shelf.width };
  });
  const fill = (g: Grid, x: number, y: number, w: number, h: number, v: number) => {
    for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) g.cells[(y + dy) * g.w + x + dx] = v;
  };
  for (const p of placed) {
    const g = grids.find((q) => q.shelf.id === p.shelfId);
    if (!g) continue;
    books.push(p.book);
    const d = getBookDims(p.book, p.rotated);
    fill(g, p.x, p.y, d.w, d.h, books.length);
  }

  // Spare room: free cells that will stay empty once every book is in.
  let free = 0;
  for (const g of grids) for (const c of g.cells) if (c === FREE) free++;
  const need = pending.reduce((a, b) => a + b.width * b.height, 0);
  let slack = free - need;
  if (slack < 0) return { path: null, timedOut: false };

  // Pending books grouped by shape and rules; each group is a stack to draw from.
  const groups = new Map<string, BookData[]>();
  for (const b of pending) {
    const key = shapeKey(b);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(b);
  }
  // Big pieces first: they have the fewest places to go.
  const kinds = [...groups.values()].sort((a, b) => b[0].width * b[0].height - a[0].width * a[0].height);

  const fits = (g: Grid, book: BookData, rotated: boolean, x: number, y: number): boolean => {
    const s = g.shelf;
    const { w, h } = getBookDims(book, rotated);
    if (x < 0 || y < 0 || x + w > s.width || y + h > s.height) return false;
    // Row rule (see gameLogic.fitsRows).
    if (h % LAYERS !== 0 ? Math.floor(y / LAYERS) !== Math.floor((y + h - 1) / LAYERS) : y % LAYERS !== 0) return false;
    if (s.compartments) {
      const c = compartmentAt(s, x, y);
      if (!c || x + w > c.x + c.w || y + h > c.y + c.h) return false;
    }
    for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) if (g.cells[(y + dy) * g.w + x + dx] !== FREE) return false;
    const below = y + h;
    const floor = floorBelow(s, x, y);
    if (below % LAYERS !== 0) {
      // Must rest on books along its whole length; heavy never on fragile.
      for (let dx = 0; dx < w; dx++) {
        const v = g.cells[below * g.w + x + dx];
        if (v <= 0) return false;
        if (book.heavy && below < floor && books[v - 1].fragile) return false;
      }
    }
    if (book.fragile && below !== floor) return false;
    return true;
  };

  // Fill order, one cubby at a time (a plain shelf is one region): rows top
  // to bottom, each row's layers bottom to top, left to right. Finishing a
  // cubby before starting the next finds dead ends early.
  const order: { g: Grid; x: number; y: number }[] = [];
  for (const g of grids) {
    const s = g.shelf;
    const regions = s.compartments?.filter((c) => !c.decor) ?? [{ x: 0, y: 0, w: s.width, h: s.height }];
    for (const r of regions)
      for (let row = r.y / LAYERS; row < (r.y + r.h) / LAYERS; row++)
        for (let l = LAYERS - 1; l >= 0; l--)
          for (let x = r.x; x < r.x + r.w; x++) order.push({ g, x, y: row * LAYERS + l });
  }

  // The level's known solution: which shape goes at each cell first.
  const kindByKey = new Map([...groups.entries()]);
  const preferred = new Map<string, { kind: BookData[]; rotated: boolean }>();
  for (const s of level.solution ?? []) {
    const b = level.books.find((q) => q.id === s.id);
    const kind = b && kindByKey.get(shapeKey(b));
    if (!b || !kind) continue;
    const { h } = getBookDims(b, s.rotated);
    preferred.set(`${s.shelfId}:${s.x},${s.y + Math.min(h, LAYERS) - 1}`, { kind, rotated: s.rotated });
  }

  const path: HintStep[] = [];
  let left = pending.length;
  let timedOut = false;
  let tick = 0;

  const dfs = (from: number): boolean => {
    if (left === 0) return true;
    if ((++tick & 255) === 0 && Date.now() > deadline) timedOut = true;
    if (timedOut) return false;
    let i = from;
    while (i < order.length && order[i].g.cells[order[i].y * order[i].g.w + order[i].x] !== FREE) i++;
    if (i === order.length) return false;
    const { g, x, y } = order[i];
    const pref = preferred.get(`${g.shelf.id}:${x},${y}`);
    for (const kind of pref ? [pref.kind, ...kinds.filter((k) => k !== pref.kind)] : kinds) {
      if (kind.length === 0) continue;
      const book = kind[kind.length - 1];
      const turns = book.rotatable && canTurn(book) ? [false, true] : [false];
      // The known solution's way round first.
      const rotations = pref && kind === pref.kind && turns.length === 2 && pref.rotated ? [true, false] : turns;
      for (const rotated of rotations) {
        const { w, h } = getBookDims(book, rotated);
        // This cell is the book's lowest layer in its top row, at its left edge.
        const y0 = y - Math.min(h, LAYERS) + 1;
        if (!fits(g, book, rotated, x, y0)) continue;
        kind.pop();
        books.push(book);
        fill(g, x, y0, w, h, books.length);
        path.push({ book, shelfId: g.shelf.id, x, y: y0, rotated });
        left--;
        if (dfs(i + 1)) return true;
        left++;
        path.pop();
        fill(g, x, y0, w, h, FREE);
        books.pop();
        kind.push(book);
        if (timedOut) return false;
      }
    }
    // Leave this cell empty for good, if there is room to spare.
    if (slack > 0) {
      slack--;
      g.cells[y * g.w + x] = WALL;
      const ok = dfs(i + 1);
      g.cells[y * g.w + x] = FREE;
      slack++;
      if (ok) return true;
    }
    return false;
  };

  const found = dfs(0);
  return { path: found ? path : null, timedOut: !found && timedOut };
}

/** Same shape and rules: such books can take each other's place. */
const shapeKey = (b: BookData) => `${b.width},${b.height},${b.rotatable && canTurn(b) ? 1 : 0},${b.fragile ? 1 : 0},${b.heavy ? 1 : 0}`;

/**
 * When the search runs out of time: spots of the level's saved solution
 * that are still free and that a pending book of the right shape can rest
 * in right now. They are taken in the solution's own (bottom-up) order, each
 * one counting as placed for the next.
 */
function solutionSpots(level: Level, placed: PlacedBook[], pending: BookData[], count: number): HintStep[] {
  const out: HintStep[] = [];
  const board = [...placed];
  const used = new Set<string>();
  for (const s of level.solution ?? []) {
    if (out.length >= count) break;
    const want = level.books.find((b) => b.id === s.id);
    const shelf = level.shelves.find((q) => q.id === s.shelfId);
    if (!want || !shelf) continue;
    // The book itself if it is still in the tray, else one just like it.
    const book =
      pending.find((b) => b.id === want.id && !used.has(b.id)) ??
      pending.find((b) => !used.has(b.id) && shapeKey(b) === shapeKey(want));
    if (!book) continue;
    if (
      settle(shelf, board, book, s.rotated, s.x, s.y) !== s.y ||
      !canPlace(shelf, board, book, s.rotated, s.x, s.y) ||
      !obeysRules(shelf, board, book, s.rotated, s.x, s.y)
    )
      continue;
    used.add(book.id);
    board.push({ book, shelfId: s.shelfId, x: s.x, y: s.y, rotated: s.rotated });
    out.push({ book, shelfId: s.shelfId, x: s.x, y: s.y, rotated: s.rotated });
  }
  return out;
}

/**
 * What a hint can say:
 *  - "sure": these placements lead to a full solution;
 *  - "likely": the search ran out of time, but these spots of the saved
 *    solution are still open (good moves, though not proven to finish);
 *  - "none": no way to finish (`proven`), or nothing found in time.
 */
export type HintResult =
  | { kind: "sure"; steps: HintStep[] }
  | { kind: "likely"; steps: HintStep[] }
  | { kind: "none"; proven: boolean };

/** A few next placements to show as a hint. They can be placed in the order shown. */
export function findHint(level: Level, placed: PlacedBook[], pending: BookData[], count = 3): HintResult {
  const { path, timedOut } = solve(level, placed, pending);
  if (path) return { kind: "sure", steps: path.slice(0, count) };
  if (!timedOut) return { kind: "none", proven: true };
  const steps = solutionSpots(level, placed, pending, count);
  return steps.length ? { kind: "likely", steps } : { kind: "none", proven: false };
}
