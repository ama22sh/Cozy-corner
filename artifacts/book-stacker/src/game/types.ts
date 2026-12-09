export type Position = { x: number; y: number };

/** Decorations that fill a cubby so no book can go there. */
export type Decor = "vase" | "plant" | "candle" | "globe" | "hourglass";

/**
 * One cubby of a cabinet shelf. A book must fit entirely inside a single
 * compartment — it can never cross the wooden walls between them.
 */
export type Compartment = {
  x: number;
  y: number;
  w: number;
  h: number;
  /** When set the cubby holds an ornament and takes no books. */
  decor?: Decor;
};

export type ShelfData = {
  id: string;
  width: number;
  height: number;
  blockedCells?: Position[];
  /**
   * Cabinet layout: the shelf is divided into cubbies of different sizes.
   * Cells outside every book-holding compartment are solid wood.
   */
  compartments?: Compartment[];
  /**
   * Tall cupboards (levels 51+): how many rows are on screen at once. The
   * cupboard keeps that outer size and its interior scrolls vertically to
   * show the rest of the `height` rows.
   */
  visibleRows?: number;
  /**
   * Hardcore levels (80+): number of visual zoom sections this shelf is split into.
   * When set, the shelf is divided into `sections` equal horizontal zones.
   * The game camera zooms into one section at a time for clarity.
   */
  sections?: number;
};

export type BookData = {
  id: string;
  width: number;
  height: number;
  color: string;
  title: string;
  pattern: "lines" | "dots" | "diamonds" | "double-lines" | "stars" | "none";
  fragile?: boolean;
  heavy?: boolean;
  rotatable?: boolean;
  /**
   * A big tome: one large volume covering the whole piece (2 cells).
   * Otherwise a piece is a set of normal volumes, one per cell, so a
   * piece of 3 cells always shows 3 books.
   */
  big?: boolean;
  /**
   * Set when a multi-row book was split into one piece per row. Pieces of
   * one series share a look and continue the volume numbering: index 0 is
   * the bottom row.
   */
  series?: { id: string; index: number; count: number };
};

export type Constraints = {
  timeLimit?: number; // seconds
  moveLimit?: number;
};

export type Level = {
  id: number;
  name: string;
  shelves: ShelfData[];
  books: BookData[];
  constraints?: Constraints;
  /**
   * Tier label for UI display and progression grouping.
   * 1=Tutorial, 2=Easy, 3=Beginner, 4=Intermediate, 5=Challenging,
   * 6=Hard, 7=Expert, 8=Master, 9=Hardcore
   */
  tier?: number;
  /**
   * One known way to shelve every book (generated levels). The hint search
   * tries these spots first, so it is quick while the player follows it.
   */
  solution?: { id: string; shelfId: string; x: number; y: number; rotated: boolean }[];
};

export type PlacedBook = {
  book: BookData;
  shelfId: string;
  x: number;
  y: number;
  rotated: boolean; // if true, width and height are swapped visually and logically
};

/**
 * Tracks zoom section progress for hardcore levels (80+).
 * activeSection is 0-indexed. When a section is filled, it moves to the next.
 */
export type SectionState = {
  shelfId: string;
  activeSection: number;
  completedSections: number[];
};

export type GameState = {
  levelId: number;
  status: "playing" | "won" | "lost";
  placedBooks: PlacedBook[];
  pendingBooks: BookData[];
  moves: number;
  startTime: number;
  elapsedTime: number;
  heldBookId: string | null;
  heldBookRotated: boolean;
  /** Present only on hardcore levels (80+) that use section-based zoom */
  sectionStates?: SectionState[];
};