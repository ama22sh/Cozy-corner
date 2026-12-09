import type { BookData, Decor, Level, PlacedBook, Position, ShelfData } from "./types";
import { canPlace, LAYERS, obeysRules } from "./gameLogic";

/**
 * Levels 1–30: one carved cabinet per level, divided into cubbies of
 * different sizes. Each level is built from a fixed seed:
 *
 *   1. the cabinet is cut into compartments (guillotine cuts, so the
 *      cubbies stagger like a modern wall shelf);
 *   2. a few cubbies get an ornament (vase, plant…) and take no books;
 *   3. every other cubby is cut into book strips (1×n or n×1).
 *
 * Step 3 *is* a solution, so every level is solvable by construction.
 * Only some books can be rotated (marked with ↻ in the tray), and many of
 * those start turned the wrong way, so players have to work out which books
 * can turn and which way each one fits.
 */

type Rect = { x: number; y: number; w: number; h: number };

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const NAMES = [
  "A Quiet Start", "The First Cubbies", "Little Nooks", "Turn It Over",
  "The Reading Nook", "A Vase of Tulips", "Staggered Steps", "Sideways Thinking",
  "The Study Wall", "Handle with Care", "Corners and Crannies", "The Heavy Tomes",
  "Mosaic of Shelves", "The Archivist's Wall", "Twists and Turns", "Lantern Light",
  "The Collector's Cabinet", "Odd Angles", "A Room of Cubbies", "The Map Room",
  "Patchwork Library", "Midnight Catalogue", "The Clockmaker's Case", "Tight Quarters",
  "The Curator's Puzzle", "Labyrinth of Oak", "The Scholar's Reliquary", "Every Last Gap",
  "The Grand Cabinet", "The Master Librarian",
  // 31–50: wider cupboards, pairs and trios, and wooden blocks in the cubbies
  "Blocks in the Way", "The Wide Cupboard", "Twin Cupboards", "Bookends", "Three Little Cabinets",
  "Knots in the Oak", "Narrow Passages", "A Pair of Wardrobes", "Splinters", "The Trio",
  "The Carpenter's Joke", "Pegs and Posts", "Mirror Cupboards", "The Long Gallery", "Three Small Rooms",
  "Dovetails", "The Locked Wing", "Two of a Kind", "The Final Catalogue", "The Grand Archive",
  // 51–80: tall cupboards that scroll, with tighter move and time limits
  "Upper Shelves", "The Library Ladder", "Twin Towers of Oak", "Higher Still", "Looking Up",
  "Three Tall Stacks", "The Attic Cupboard", "The Long Climb", "A Pair of Spires", "The Belfry Shelves",
  "Hidden Rows", "Three Chimneys", "The Tower Archive", "Deep Cubbies", "Twin Lighthouses",
  "Lofty Collections", "The Clock Tower", "Three Pillars", "Out of Sight", "The Observatory",
  "Two Vaulted Wings", "Cathedral Shelves", "Columns of Oak", "Three Stairwells", "The Endless Case",
  "The Archivist's Tower", "Two Ladders", "The Sky Shelves", "The Highest Hall", "The Great Tower",
];

const TITLES = [
  "Poetry", "Botany", "History of Rome", "Astronomy", "Sonnets", "Encyclopedia", "Memoirs",
  "Philosophy", "Atlas", "Recipes", "Fiction", "Nature", "Almanac", "Spells", "Beasts",
  "Potions", "Journals", "Ledger", "Letters", "Notes", "Herbology", "Geology", "Myths",
  "Fables", "Tales", "Lore", "Secrets", "Oceans", "Forests", "Deserts", "Mountains",
  "Chronicles", "Cartography", "Edicts", "Calendars", "Voyages", "Diaries", "Treaties",
  "Flora", "Manuscripts", "Tablets", "Folklore", "Codex", "Lexicon", "Proverbs", "Ballads",
  "Odes", "Sagas", "Legends", "Relics", "Ruins", "Temples", "Summits", "Ciphers", "Keys",
  "Embers", "Crowns", "Frost", "Glaciers", "Compass", "Journeys", "Hourglass", "Echoes",
  "Feasts", "Gardens", "Roots", "Groves", "Tides", "Rivers", "Harbors", "Shadows", "Ghosts",
  "Knights", "Romance", "Dreams", "Alchemy", "Elements", "Canvas", "Melodies", "Hymns",
  "Remedies", "Markets", "Riddles", "Mysteries", "Portraits", "Classics", "Castles",
  "Towers", "Crystals", "Shores", "Anchors", "Sailing", "Regions", "Comets", "Orbits",
  "Eclipse", "Solstice", "Nebulae", "Theorems", "Proofs", "Geometry", "Scrolls", "Runes",
  "Verse", "Laws", "Epics", "Dawn", "Dusk", "Moonlight", "Equinox", "Galaxies", "Lanterns",
];

const COLORS = [
  "bg-amber-800", "bg-emerald-800", "bg-red-900", "bg-blue-900", "bg-stone-700",
  "bg-amber-700", "bg-emerald-900", "bg-red-800", "bg-blue-800", "bg-stone-800",
  "bg-amber-900", "bg-stone-900",
];
const PATTERNS: BookData["pattern"][] = ["lines", "dots", "diamonds", "double-lines", "stars", "none"];
const DECOR: Decor[] = ["vase", "plant", "candle", "globe", "hourglass"];

type Params = {
  w: number;
  /** Widths of cupboards standing side by side (one cupboard when absent). */
  widths?: number[];
  /** Wooden blocks placed inside the cubbies. */
  blocks: number;
  h: number;
  cubbies: number;
  decor: number;
  maxLen: number;
  /** Share of non-square books that can be rotated. */
  rotateChance: number;
  /** Share of rotatable books that start turned the wrong way. */
  flipChance: number;
  fragile: number;
  heavy: number;
  /** Rows on screen at once; the cupboard scrolls when `h` is larger. */
  visibleRows?: number;
  /** Tallest cubby allowed, so every cubby fits on screen while scrolling. */
  maxCubbyH?: number;
  /**
   * How likely a single-book piece is, relative to a longer one (1 = as
   * likely). Single books fill any gap, so fewer of them = harder packing.
   */
  ones: number;
  /** Share of 2-cell pieces that are one big tome instead of two books. */
  tome: number;
  /** Share of cubbies split in two, each part filled its own way. */
  mix: number;
  /**
   * Share of row stretches filled with thinner piles stacked on each other
   * (2+1, 1+2 or 1+1+1 books) instead of one full pile of 3.
   */
  split: number;
  /** Share of narrow cubbies filled with books standing upright. */
  stand: number;
};

/** Piece-size difficulty for level n: single books grow rare, stacked piles grow common. */
function pieceParams(n: number): Pick<Params, "ones" | "tome" | "mix" | "split" | "stand"> {
  const ones =
    n <= 4 ? 0.7 : n <= 30 ? 0.55 - (n - 5) * 0.016 : n <= 50 ? 0.14 - (n - 31) * 0.003 : 0.08 - (n - 51) * 0.0017;
  return {
    ones: Math.max(0.03, ones),
    tome: n < 6 ? 0 : Math.min(0.22, 0.1 + n * 0.0016),
    mix: Math.min(0.65, 0.15 + n * 0.008),
    split: Math.min(0.6, 0.12 + n * 0.006),
    // About half the cubby space is filled with books standing upright.
    // Standing columns make fewer pieces than lying rows, so they are picked
    // more often to end up at about half of all books.
    stand: 0.65,
  };
}

/** Rows a cupboard shows at once: the full height of the level 31–50 cupboards. */
const VISIBLE_ROWS = 6;

function paramsFor(n: number): Params {
  if (n > 50) {
    // 51–80: cupboards grow taller (8 → 14 rows) but keep the on-screen size
    // of the level 31–50 cupboards; the extra rows scroll. Every level adds
    // rows, blocks, fragile and heavy books, and tightens the limits.
    const k = n - 50;
    // Pairs at 53/59/65/71/77, trios at 56/62/68/74; the finale (80) is one grand tower.
    const kind = k === 30 ? 1 : k % 6 === 0 ? 3 : k % 6 === 3 ? 2 : 1;
    const widths = kind === 3 ? [4, 4, 4] : kind === 2 ? [6, 6] : [k >= 15 ? 14 : 13];
    const h = k === 30 ? 14 : 8 + Math.floor((k - 1) / 5);
    const w = widths.reduce((a, b) => a + b, 0);
    return {
      w,
      widths,
      h,
      visibleRows: VISIBLE_ROWS,
      maxCubbyH: 5,
      blocks: 3 + Math.floor(k * 0.3),
      // Roomier cubbies than before so book counts stay playable.
      cubbies: Math.round((w * h) / 7),
      decor: 3 + Math.floor(k / 6),
      maxLen: 5,
      rotateChance: 0.7,
      flipChance: 0.75,
      fragile: 3 + Math.floor(k / 6),
      heavy: 3 + Math.floor(k / 6),
      ...pieceParams(n),
    };
  }
  if (n > 30) {
    // 31–50: one wide cupboard, or 2 medium / 3 small ones side by side that
    // take about the same space; more wooden blocks every level.
    const k = n - 30;
    // Pairs at 33/38/43/48, trios at 35/40/45; the finale (50) is one grand cupboard.
    const kind = k % 5 === 0 && k < 20 ? 3 : k % 5 === 3 ? 2 : 1;
    // Pairs and trios fit in the footprint of the single 14-wide cupboard.
    const widths = kind === 3 ? [4, 3, 4] : kind === 2 ? [6, 6] : [k >= 10 ? 14 : 13];
    return {
      w: widths.reduce((a, b) => a + b, 0),
      widths,
      h: 6,
      blocks: 2 + Math.floor(k * 0.4),
      cubbies: 11 + Math.floor(k / 4),
      decor: 3,
      maxLen: 5,
      rotateChance: 0.65,
      flipChance: 0.7,
      fragile: 2 + Math.floor(k / 8),
      heavy: 2 + Math.floor(k / 8),
      ...pieceParams(n),
    };
  }
  return {
    ...pieceParams(n),
    // A few wooden blocks from level 4 on, so the hammer has something to clear.
    blocks: n < 4 ? 0 : 1 + Math.floor((n - 4) / 7),
    w: Math.min(12, 4 + Math.ceil(n / 2.8)),
    h: Math.min(6, 2 + Math.floor((n + 1) / 6)),
    cubbies: 2 + Math.floor((n - 1) / 3),
    decor: n < 5 ? 0 : n < 14 ? 1 : n < 24 ? 2 : 3,
    maxLen: n <= 3 ? 3 : n <= 12 ? 4 : 5,
    rotateChance: Math.min(0.7, 0.45 + n * 0.01),
    flipChance: n <= 2 ? 0 : Math.min(0.7, 0.4 + n * 0.01),
    fragile: n < 10 ? 0 : n < 20 ? 1 : 2,
    heavy: n < 12 ? 0 : n < 22 ? 1 : 2,
  };
}

/** Pick a cut position in 1..len-1, favouring cuts that avoid 1-wide slivers. */
function cutAt(len: number, rnd: () => number): number {
  if (len >= 4 && rnd() < 0.7) return 2 + Math.floor(rnd() * (len - 3));
  return 1 + Math.floor(rnd() * (len - 1));
}

function layoutCubbies(
  p: { w: number; h: number; cubbies: number; maxCubbyH?: number },
  rnd: () => number,
): Rect[] {
  const rects: Rect[] = [{ x: 0, y: 0, w: p.w, h: p.h }];
  let guard = 0;
  const maxH = p.maxCubbyH ?? Infinity;
  // Keep splitting until there are enough cubbies and none is oversized.
  const oversized = (r: Rect) => r.w > 5 || r.w * r.h > 10 || r.h > maxH;
  while ((rects.length < p.cubbies || rects.some(oversized)) && guard++ < (p.maxCubbyH ? 400 : 200)) {
    // Split one of the bigger cubbies.
    const candidates = rects
      .map((r, i) => ({ r, i }))
      .filter(({ r }) => r.w * r.h >= 3 && (r.w >= 2 || r.h >= 2))
      .filter(({ r }) => rects.length < p.cubbies || oversized(r));
    if (candidates.length === 0) break;
    candidates.sort((a, b) => b.r.w * b.r.h - a.r.w * a.r.h);
    const pick = candidates[Math.floor(rnd() * Math.min(3, candidates.length))];
    const r = pick.r;
    // Prefer vertical walls in wide cubbies, horizontal in tall ones.
    const vertical = r.h < 2 ? true : r.w < 2 ? false : rnd() < r.w / (r.w + r.h * 1.4);
    let a: Rect, b: Rect;
    if (vertical) {
      const c = cutAt(r.w, rnd);
      a = { x: r.x, y: r.y, w: c, h: r.h };
      b = { x: r.x + c, y: r.y, w: r.w - c, h: r.h };
    } else {
      const c = cutAt(r.h, rnd);
      a = { x: r.x, y: r.y, w: r.w, h: c };
      b = { x: r.x, y: r.y + c, w: r.w, h: r.h - c };
    }
    rects.splice(pick.i, 1, a, b);
  }
  return rects;
}

/** A solution piece: a strip of cells, optionally one big tome. */
type Cut = Rect & { big?: boolean };

/**
 * Split a run of `len` cells into book lengths (1..maxLen). Longer books
 * are favoured; single books — which fit into any gap — get the weight
 * `ones`, and a split that would strand a single cell is avoided too.
 */
function partition(len: number, p: Params, rnd: () => number): number[] {
  const parts: number[] = [];
  let left = len;
  while (left > 0) {
    const max = Math.min(p.maxLen, left);
    const opts: [number, number][] = [];
    for (let k = 1; k <= max; k++) {
      // 2- and 3-book piles are the normal books; 4 and 5 add variety.
      let w = k === 1 ? p.ones : k <= 3 ? 1 : k === 4 ? 0.6 : 0.4;
      if (left - k === 1) w *= p.ones * 1.5; // would leave a lone cell
      opts.push([k, w]);
    }
    const total = opts.reduce((a, [, w]) => a + w, 0);
    let t = rnd() * total;
    let pick = opts[opts.length - 1][0];
    for (const [k, w] of opts) {
      if ((t -= w) <= 0) {
        pick = k;
        break;
      }
    }
    parts.push(pick);
    left -= pick;
  }
  return shuffle(parts, rnd);
}

/** How a row stretch's 3 layers are shared between piles (top to bottom). */
const BANDS: [number[], number][] = [
  [[2, 1], 0.4],
  [[1, 2], 0.4],
  [[1, 1, 1], 0.2],
];

function pickBands(rnd: () => number): number[] {
  let t = rnd();
  for (const [bands, w] of BANDS) if ((t -= w) <= 0) return bands;
  return BANDS[0][0];
}

/**
 * Cut a cubby (cell units) into book pieces (x in cells, y and h in
 * layers). Every row of the cubby is filled right up: each stretch of the
 * row between wooden blocks gets either one full pile of 3 books, or thinner
 * piles stacked on each other (2 books on 1, 1 on 2, 1 on 1 on 1), each
 * layer cut into its own lengths. Narrow cubbies may hold books standing
 * upright instead, and later levels split cubbies in two so each part is
 * filled its own way.
 */
function cutIntoBooks(r: Rect, blocked: Set<string>, p: Params, rnd: () => number, out: Cut[]) {
  const push = (c: Cut) => {
    // Some full 2-cell piles are one big book rather than three.
    if (c.h === LAYERS && c.w === 2 && rnd() < p.tome) c.big = true;
    out.push(c);
  };
  // Split the cubby in two first sometimes, so one part can stand and the other lie.
  if (r.w >= 2 && r.h >= 2 && rnd() < p.mix) {
    const vertical = rnd() < r.w / (r.w + r.h);
    if (vertical) {
      const c = cutAt(r.w, rnd);
      cutIntoBooks({ x: r.x, y: r.y, w: c, h: r.h }, blocked, p, rnd, out);
      cutIntoBooks({ x: r.x + c, y: r.y, w: r.w - c, h: r.h }, blocked, p, rnd, out);
    } else {
      const c = cutAt(r.h, rnd);
      cutIntoBooks({ x: r.x, y: r.y, w: r.w, h: c }, blocked, p, rnd, out);
      cutIntoBooks({ x: r.x, y: r.y + c, w: r.w, h: r.h - c }, blocked, p, rnd, out);
    }
    return;
  }
  // Books standing upright, one column at a time. A wooden block splits
  // its column into shorter runs, each with its own standing books.
  if (r.h >= 2 && rnd() < p.stand) {
    for (let x = r.x; x < r.x + r.w; x++) {
      let start = r.y;
      for (let y = r.y; y <= r.y + r.h; y++) {
        if (y === r.y + r.h || blocked.has(`${x},${y}`)) {
          let at = start;
          for (const k of y > start ? partition(y - start, p, rnd) : []) {
            push({ x, y: at * LAYERS, w: 1, h: k * LAYERS });
            at += k;
          }
          start = y + 1;
        }
      }
    }
    return;
  }
  // Piles lying in rows.
  const fill = (x0: number, len: number, row: number) => {
    const bands = rnd() < p.split ? pickBands(rnd) : [LAYERS];
    let layer = row * LAYERS;
    for (const t of bands) {
      let at = 0;
      for (const k of partition(len, p, rnd)) {
        push({ x: x0 + at, y: layer, w: k, h: t });
        at += k;
      }
      layer += t;
    }
  };
  for (let y = r.y; y < r.y + r.h; y++) {
    let start = r.x;
    for (let x = r.x; x <= r.x + r.w; x++) {
      if (x === r.x + r.w || blocked.has(`${x},${y}`)) {
        if (x > start) fill(start, x - start, y);
        start = x + 1;
      }
    }
  }
}

function shuffle<T>(arr: T[], rnd: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** A piece's length in cells: along the row when lying, rows tall when standing. */
export const pieceLength = (b: { width: number; height: number }) =>
  b.width === 1 && b.height > LAYERS ? b.height / LAYERS : b.width;

function buildLevel(n: number, attempt: number): Level | null {
  const p = paramsFor(n);
  const rnd = mulberry32(n * 7919 + attempt * 104729 + 17);
  const widths = p.widths ?? [p.w];
  const totalW = widths.reduce((acc, w) => acc + w, 0);

  // The solution: every open cubby filled with books (y and h in layers).
  type Piece = Cut & { floor: number; shelfId: string };
  const pieces: Piece[] = [];
  const shelves: ShelfData[] = [];
  let decorLeft = p.decor;
  let blocksLeft = p.blocks;
  widths.forEach((w, si) => {
    const shelfId = `s${si + 1}`;
    // Cubbies, ornaments and blocks are shared out by width between cupboards.
    const share = w / totalW;
    const cubbies = layoutCubbies(
      { w, h: p.h, cubbies: Math.round(p.cubbies * share), maxCubbyH: p.maxCubbyH },
      rnd,
    );
    const last = si === widths.length - 1;
    const decorHere = last ? decorLeft : Math.round(p.decor * share);
    decorLeft -= decorHere;
    const blocksHere = last ? blocksLeft : Math.round(p.blocks * share);
    blocksLeft -= blocksHere;

    // Ornaments go in small or tall cubbies, never more than a quarter of them.
    const decorSlots = shuffle(
      cubbies.filter((c) => c.w <= 2 && c.h <= 3 && c.w * c.h <= 4),
      rnd,
    ).slice(0, Math.min(decorHere, Math.floor(cubbies.length / 4)));
    const open = cubbies.filter((c) => !decorSlots.includes(c));

    // Wooden blocks: single cells inside cubbies 3+ wide, which split their
    // row into shorter stretches. At most one per cubby row.
    const blocked = new Set<string>();
    const cells: Position[] = [];
    for (let k = 0, guard = 0; k < blocksHere && guard < 60; guard++) {
      const c = open.filter((o) => o.w >= 3)[Math.floor(rnd() * open.filter((o) => o.w >= 3).length)];
      if (!c) break;
      const y = c.y + Math.floor(rnd() * c.h);
      const x = c.x + Math.floor(rnd() * c.w);
      if ([...blocked].some((b) => b.endsWith(`,${y}`) && +b.split(",")[0] >= c.x && +b.split(",")[0] < c.x + c.w)) continue;
      blocked.add(`${x},${y}`);
      cells.push({ x, y });
      k++;
    }

    for (const c of open) {
      const out: Cut[] = [];
      cutIntoBooks(c, blocked, p, rnd, out);
      for (const r of out) pieces.push({ ...r, floor: (c.y + c.h) * LAYERS, shelfId });
    }
    shelves.push({
      id: shelfId,
      width: w,
      height: p.h * LAYERS,
      compartments: cubbies.map((c) => {
        const i = decorSlots.indexOf(c);
        const inLayers = { x: c.x, y: c.y * LAYERS, w: c.w, h: c.h * LAYERS };
        return i >= 0 ? { ...inLayers, decor: DECOR[(n + si + i) % DECOR.length] } : inLayers;
      }),
      ...(cells.length
        ? { blockedCells: cells.flatMap((b) => Array.from({ length: LAYERS }, (_, l) => ({ x: b.x, y: b.y * LAYERS + l }))) }
        : {}),
      ...(p.visibleRows && p.h > p.visibleRows ? { visibleRows: p.visibleRows } : {}),
    });
  });

  // Fragile books sit on their cubby floor in the solution; heavy books
  // never sit right above a fragile one.
  const fragile = new Set<Piece>(
    shuffle(pieces.filter((q) => q.y + q.h === q.floor && q.w * q.h >= 3), rnd).slice(0, p.fragile),
  );
  const restsOnFragile = (q: Piece) =>
    [...fragile].some(
      (f) => f.shelfId === q.shelfId && f.y === q.y + q.h && f.x < q.x + q.w && q.x < f.x + f.w,
    );
  // (Drawn only to keep the random sequence; no book is fragile or heavy now.)
  void new Set<Piece>(
    shuffle(pieces.filter((q) => !fragile.has(q) && !restsOnFragile(q) && q.w * q.h >= 3), rnd).slice(0, p.heavy),
  );

  const titles = shuffle(TITLES, rnd);
  const order = shuffle(pieces, rnd);
  // Full piles and standing books can turn (unless turning changes nothing).
  const turnable = (q: Cut) => q.h % LAYERS === 0 && !(q.w === 1 && q.h === LAYERS);
  // How many books the old rules would have made turnable: level picking
  // still scores by it, so the same levels come out as before.
  let oldTurnable = 0;
  const books: BookData[] = order.map((q, i) => {
    // Fragile, heavy and turnable books were removed from the game. The
    // random draws stay (results unused) so every level keeps its layout.
    const rotatable = turnable(q) && rnd() < p.rotateChance;
    void (rotatable && rnd() < p.flipChance);
    if (rotatable) oldTurnable++;
    return {
      id: `b${i + 1}`,
      width: q.w,
      height: q.h,
      color: COLORS[Math.floor(rnd() * COLORS.length)],
      title: titles[i % titles.length],
      pattern: PATTERNS[Math.floor(rnd() * PATTERNS.length)],
      big: q.big || undefined,
    };
  });


  // Replay the solution through the real game rules (bottom-up, so books
  // are placed on their supports first). Reject the seed if anything fails.
  const placed: PlacedBook[] = [];
  const solution = order
    .map((q, i) => ({ q, book: books[i] }))
    .sort((a, b) => b.q.y + b.q.h - (a.q.y + a.q.h));
  for (const { q, book } of solution) {
    const shelf = shelves.find((sh) => sh.id === q.shelfId)!;
    const rotated = book.width !== q.w || book.height !== q.h;
    if (
      !canPlace(shelf, placed, book, rotated, q.x, q.y) ||
      !obeysRules(shelf, placed, book, rotated, q.x, q.y)
    ) {
      return null;
    }
    placed.push({ book, shelfId: shelf.id, x: q.x, y: q.y, rotated });
  }

  // Shape stats for picking the best seed (see generate).
  const standing = pieces.filter((q) => q.w === 1 && q.h > LAYERS).length;
  const lying = pieces.filter((q) => !(q.w === 1 && q.h >= LAYERS)).length;
  const shapes = new Set(pieces.map((q) => (q.w === 1 && q.h > LAYERS ? `s${q.h}` : `l${q.w}x${q.h}${q.big ? "b" : ""}`))).size;

  const count = books.length;
  // Books are piles that stack on each other and fill every row, so each
  // takes some thought. 51–80: both limits still tighten every level — spare moves
  // shrink from ~22% to ~13% of the book count, seconds per book from ~7 to ~5.8.
  const k = n - 50;
  const constraints =
    n > 50
      ? {
          moveLimit: count + Math.max(4, Math.round(count * (0.22 - k * 0.003))),
          timeLimit: Math.round(count * (7 - k * 0.04)) + 40,
        }
      : n > 30
      ? { moveLimit: count + Math.max(4, Math.round(count * 0.25)), timeLimit: count * 7 + 30 }
      : n >= 16
      ? {
          moveLimit: count + Math.max(3, Math.round(count * (n >= 24 ? 0.25 : 0.4))),
          timeLimit: n >= 24 ? count * 7 + 30 : undefined,
        }
      : undefined;

  const level: Level = {
    id: n,
    name: NAMES[n - 1],
    tier: Math.min(9, 1 + Math.floor((n - 1) / 4)),
    shelves,
    books,
    constraints,
    solution: placed.map((q) => ({ id: q.book.id, shelfId: q.shelfId, x: q.x, y: q.y, rotated: q.rotated })),
  };
  STATS.set(level, {
    standShare: standing / Math.max(1, standing + lying),
    shapes,
    rotShare:
      (oldTurnable || (n >= 3 && books.some((x) => turnable({ x: 0, y: 0, w: x.width, h: x.height })) ? 1 : 0)) /
      Math.max(1, books.length),
  });
  return level;
}

/** Per-candidate shape stats, kept beside the level so they never reach the saved data. */
export const STATS = new WeakMap<Level, { standShare: number; shapes: number; rotShare: number }>();

/** Distinct book shapes a level should have: ~6 early, up to 12 later. */
const targetShapes = (n: number) => Math.min(12, 5 + Math.floor(n / 7));

export const CABINET_LEVEL_COUNT = 80;

/**
 * Average length (cells) per book piece each level aims for: ~1.7 at level 1 (mostly
 * pairs and singles), ~2.3 by level 30, ~2.5 by 50 and ~2.65 by 80. Later
 * levels are mostly piles of 2 and 3 with few singles, plus the odd long
 * piece or big book, so they only fit together in a few ways.
 */
const targetAvgLen = (n: number) =>
  n <= 30 ? 1.9 + (n - 1) * 0.02 : n <= 50 ? 2.45 + (n - 31) * 0.01 : 2.65 + (n - 51) * 0.005;

/** Most single-cell books (they fit any gap) a level may have, as a share of its books. */
const maxOnesShare = (n: number) =>
  n <= 10 ? 0.45 : n <= 30 ? 0.3 - (n - 11) * 0.005 : Math.max(0.06, 0.2 - (n - 31) * 0.003);

/**
 * Try many seeds per level and keep the one whose book lengths best match
 * the target for that level, with few single books, and in levels 1–30
 * a growing book count, so each level has more to shelve.
 */
function generate(): Level[] {
  const out: Level[] = [];
  let prev = 0;
  for (let n = 1; n <= CABINET_LEVEL_COUNT; n++) {
    let best: Level | null = null;
    let bestScore = Infinity;
    for (let attempt = 0; attempt < 120; attempt++) {
      const lvl = buildLevel(n, attempt);
      if (!lvl) continue;
      const count = lvl.books.length;
      const cells = lvl.books.reduce((a, b) => a + pieceLength(b), 0);
      const ones = lvl.books.filter((b) => pieceLength(b) === 1).length;
      // 1–30: more books every level; later levels may dip a little.
      const grows = n <= 30 ? count > prev : count >= prev * 0.85;
      const tooManyOnes = Math.max(0, ones / count - maxOnesShare(n));
      // Aim for half the books standing and half lying, in many sizes.
      const st = STATS.get(lvl)!;
      const score =
        Math.abs(cells / count - targetAvgLen(n)) * 10 +
        tooManyOnes * 40 +
        (grows ? 0 : 100) +
        Math.abs(st.standShare - 0.5) * 40 +
        // About a third of the books can turn (levels 3+).
        (n >= 3 ? Math.max(0, 0.3 - st.rotShare) * 30 : 0) +
        Math.max(0, targetShapes(n) - st.shapes) * 1.5;
      if (score < bestScore) {
        best = lvl;
        bestScore = score;
        if (score < 0.3) break;
      }
    }
    out.push(best!);
    prev = best!.books.length;
  }
  return out;
}

/**
 * Generating all levels takes a few seconds, and they are the same every
 * time, so keep them in the browser between visits. Bump the version
 * whenever generation changes so stale levels are rebuilt.
 */
const CACHE_KEY = "cabinetLevels:layers-v4";

/**
 * Fragile, heavy and turnable books were removed from the game. Levels saved
 * before that may still carry them: each book is turned the way it stands in
 * the solution and loses those flags, so the level stays the same and solvable.
 */
function withoutSpecialBooks(levels: Level[]): Level[] {
  for (const level of levels) {
    const turned = new Set((level.solution ?? []).filter((s) => s.rotated).map((s) => s.id));
    for (const b of level.books) {
      if (turned.has(b.id)) {
        const w = b.width;
        b.width = b.height / LAYERS;
        b.height = w * LAYERS;
      }
      delete b.rotatable;
      delete b.fragile;
      delete b.heavy;
    }
    for (const s of level.solution ?? []) s.rotated = false;
  }
  return levels;
}

function loadOrGenerate(): Level[] {
  try {
    const cached = globalThis.localStorage?.getItem(CACHE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached) as Level[];
      // Older saves lack the solution the hint search starts from: rebuild them.
      if (parsed.length === CABINET_LEVEL_COUNT && parsed.every((l) => l.solution)) return withoutSpecialBooks(parsed);
    }
  } catch {
    /* no storage: generate */
  }
  const levels = withoutSpecialBooks(generate());
  try {
    globalThis.localStorage?.setItem(CACHE_KEY, JSON.stringify(levels));
  } catch {
    /* storage full or blocked */
  }
  return levels;
}

export const cabinetLevels: Level[] = loadOrGenerate();
