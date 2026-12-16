import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { motion } from "framer-motion";
import { BookX, Home, Play, RefreshCw, RotateCw } from "lucide-react";
import { levels } from "@/game/levels";
import type { BookData, Level, PlacedBook, ShelfData } from "@/game/types";
import { findHint, type HintStep } from "@/game/solver";
import { quoteFor } from "@/game/quotes";
import { PowerUps, type Charges, type Tool } from "@/components/PowerUps";
import {
  anyBookFits,
  canPlace,
  canTurn,
  computeStars,
  holdsUpOthers,
  obeysRules,
  isLevelWon,
  LAYERS,
  rowsOf,
  settle,
} from "@/game/gameLogic";
import { Shelf, createHoverStore } from "@/components/Shelf";
import { BookTray } from "@/components/BookTray";
import { HUD } from "@/components/HUD";
import { CompleteOverlay } from "@/components/CompleteOverlay";
import { WinShine, winShineAllowed } from "@/components/WinShine";
import { usePlayTime } from "@/lib/playTime";
import { AmbientDust } from "@/components/AmbientDust";
import { GameBackground, LAMP_RIGHT } from "@/components/GameBackground";
import { WALL_LAMP } from "@/components/CozyProps";
import { Book } from "@/components/Book";
import { getBookDims } from "@/game/gameLogic";
import { recordLevelResult, loadProgress } from "@/lib/storage";
import { audio } from "@/lib/audio";
import { MIN_VIEW_H, MIN_VIEW_W, propScale, viewHeight } from "@/lib/viewport";
import { Button } from "@/components/ui/button";
import { loseBook, useBookCount } from "@/lib/lives";
import { rewardLevel } from "@/lib/economy";
import { adsAvailable, countLevelEnd, maybeShowExitAd } from "@/lib/ads";
import { maybeAskNotify } from "@/lib/notify";
import { claimMilestones, type Milestone } from "@/lib/unlocks";
import { saveShelfZone } from "@/lib/shelfZone";
import { consumePowerUp, grantPowerUps, usePowerUpStock, type PowerUpKind } from "@/lib/powerups";
import { RewardAdButton } from "@/components/RewardAdButton";
import { clearSavedGame, loadSavedGame, saveGame, type SavedGame } from "@/lib/savedGame";
import { OutOfBooks } from "@/components/BooksMeter";
import { isOcean, tint, usePageSkin } from "@/lib/skin";
import { TUTORIAL_FINISH, TUTORIAL_LEVEL, TUTORIAL_STEPS, setTutorialDone, tutorialPending } from "@/lib/tutorial";
import { TutorialFinish, TutorialGuide, type TutorialSpot } from "@/components/Tutorial";
import { markTipSeen, tipsFor, type LevelTip } from "@/lib/levelTips";
import { panelCard } from "@/lib/panelLook";
import { MagicBookArt } from "@/components/MagicBookArt";
import { spendMagicBook, useMagicBookCount } from "@/lib/magicBook";

/** Space between cupboards standing side by side (px). */
const CUPBOARD_GAP = 22;

type State = {
  /** The level's shelves as played: removing a block changes them. */
  shelves: ShelfData[];
  tool: Tool | null;
  /**
   * A shelved book picked up with Move, as it was on the shelf. Until it is
   * placed again the Move isn't used up; dropped or abandoned, it goes back
   * to exactly this spot.
   */
  lifted: PlacedBook | null;
  placed: PlacedBook[];
  pending: BookData[];
  heldId: string | null;
  heldRotated: boolean;
  moves: number;
  status: "playing" | "won" | "lost";
  reason?: string;
  history: PlacedBook[][];
  startedAt: number;
  finishedAt?: number;
  lastPlacedId?: string | null;
  /** A power-up (Hint, Move, Remove block) was used: the level gives one star less. */
  poweredUp: boolean;
};

type PlaceResult = "ok" | "invalid";

type Action =
  /** Start the level fresh, or (with `resume`) where the player left it. */
  | { type: "init"; level: Level; resume?: SavedGame | null }
  | { type: "pickUp"; bookId: string }
  | { type: "lift"; bookId: string }
  | { type: "rotate" }
  | { type: "place"; shelfId: string; x: number; y: number; level: Level; result?: { value: PlaceResult } }
  | { type: "drop" }
  /** A book being moved, dropped on the Remaining books column: it stays there. */
  | { type: "toTray" }
  | { type: "undo" }
  | { type: "setTool"; tool: Tool | null; stock?: Charges }
  | { type: "removeBlock"; shelfId: string; x: number; y: number }
  | { type: "tick"; now: number; level: Level }
  /** Paused for `by` ms: move the start on so the play clock skips that time. */
  | { type: "shiftStart"; by: number }
  | { type: "fail"; reason: string }
  /** A power-up was used in this level (costs a star at the end). */
  | { type: "poweredUp" };

function init(level: Level): State {
  return {
    shelves: level.shelves,
    tool: null,
    lifted: null,
    placed: [],
    pending: [...level.books],
    heldId: null,
    heldRotated: false,
    moves: 0,
    status: "playing",
    history: [],
    startedAt: Date.now(),
    lastPlacedId: null,
    poweredUp: false,
  };
}

/**
 * Puts a book lifted with Move back where it was, as if it was never picked
 * up (no Move used). Anything that lets go of it without placing it does this.
 */
function returnLifted(state: State): State {
  const l = state.lifted;
  if (!l) return state;
  return {
    ...state,
    lifted: null,
    placed: [...state.placed, l],
    pending: state.pending.filter((b) => b.id !== l.book.id),
    heldId: state.heldId === l.book.id ? null : state.heldId,
    heldRotated: state.heldId === l.book.id ? false : state.heldRotated,
  };
}

/** The level as the player left it. */
function resumeFrom(level: Level, g: SavedGame): State {
  return {
    ...init(level),
    shelves: g.shelves,
    placed: g.placed,
    pending: g.pending,
    moves: g.moves,
    history: g.history ?? [],
    startedAt: Date.now() - (g.elapsedMs ?? 0),
    poweredUp: !!g.poweredUp,
  };
}

/** Stars for a won level: one less if a power-up was used (never below one; the lesson always gives its stars). */
function levelStars(level: Level, state: State, elapsed: number, lesson: boolean): number {
  const stars = computeStars(level, state.moves, elapsed);
  return state.poweredUp && !lesson ? Math.max(1, stars - 1) : stars;
}

/** The saved game for this level, if the player left it unfinished. */
const savedFor = (level: Level) => {
  const g = loadSavedGame();
  return g && g.levelId === level.id ? g : null;
};

/** Opening a level: continue it if it was left unfinished, else start fresh. */
const startState = (level: Level) => {
  const g = savedFor(level);
  return g ? resumeFrom(level, g) : init(level);
};

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "init":
      return action.resume ? resumeFrom(action.level, action.resume) : init(action.level);

    case "poweredUp":
      return state.poweredUp ? state : { ...state, poweredUp: true };

    case "pickUp": {
      if (state.status !== "playing") return state;
      // Taking another book from the tray lets go of a lifted one.
      if (state.lifted && state.lifted.book.id !== action.bookId) state = returnLifted(state);
      const book = state.pending.find((b) => b.id === action.bookId);
      if (!book) return state;
      // Picking the held book up again keeps the way it is turned.
      return {
        ...state,
        tool: null,
        heldId: book.id,
        heldRotated: state.heldId === book.id ? state.heldRotated : false,
      };
    }

    case "lift": {
      if (state.status !== "playing" || state.heldId) return state;
      const placed = state.placed.find((p) => p.book.id === action.bookId);
      if (!placed) return state;
      // Shelved books are fixed: only the Move tool frees one (Game checks a
      // Move is in stock; it's only used up once the book is placed again).
      if (state.tool !== "move") return state;
      // A book with others resting on it can't be pulled out from under them.
      if (holdsUpOthers(state.placed, placed)) return state;
      return {
        ...state,
        tool: null,
        lifted: placed,
        placed: state.placed.filter((p) => p.book.id !== action.bookId),
        pending: [...state.pending, placed.book],
        heldId: placed.book.id,
        heldRotated: placed.rotated,
      };
    }

    case "rotate": {
      if (!state.heldId) return state;
      const book =
        state.pending.find((b) => b.id === state.heldId) ??
        state.placed.find((p) => p.book.id === state.heldId)?.book;
      if (!book?.rotatable || !canTurn(book)) return state;
      return { ...state, heldRotated: !state.heldRotated };
    }

    case "toTray":
      if (!state.lifted || state.heldId !== state.lifted.book.id) return state;
      // Off the shelf for good: it waits in the tray like any other book.
      return { ...state, lifted: null, heldId: null, heldRotated: false };

    case "drop":
      // A lifted book goes back to its old spot; a tray book back to the tray.
      if (state.lifted && state.heldId === state.lifted.book.id) return returnLifted(state);
      return { ...state, heldId: null, heldRotated: false };

    case "place": {
      if (!state.heldId) {
        if (action.result) action.result.value = "invalid";
        return state;
      }
      const book = state.pending.find((b) => b.id === state.heldId);
      if (!book) {
        if (action.result) action.result.value = "invalid";
        return state;
      }
      const shelf = action.level.shelves.find((s) => s.id === action.shelfId);
      if (!shelf) {
        if (action.result) action.result.value = "invalid";
        return state;
      }
      const rotated = state.heldRotated;
      // The book comes to rest at the lowest free spot of the row it was dropped in.
      const y = settle(shelf, state.placed, book, rotated, action.x, action.y);
      if (
        !canPlace(shelf, state.placed, book, rotated, action.x, y)
      ) {
        if (action.result) action.result.value = "invalid";
        return state;
      }
      // Fragile must rest on a floor; heavy cannot rest on fragile.
      if (!obeysRules(shelf, state.placed, book, rotated, action.x, y)) {
        if (action.result) action.result.value = "invalid";
        return state;
      }

      const newPlaced: PlacedBook[] = [
        ...state.placed,
        {
          book,
          shelfId: action.shelfId,
          x: action.x,
          y,
          rotated,
        },
      ];
      const newPending = state.pending.filter((b) => b.id !== book.id);
      const won = newPending.length === 0 && isLevelWon(action.level, newPlaced);
      if (action.result) action.result.value = "ok";
      return {
        ...state,
        placed: newPlaced,
        pending: newPending,
        heldId: null,
        heldRotated: false,
        // A lifted book is home again: that Move is done (Game uses it up).
        lifted: state.lifted?.book.id === book.id ? null : state.lifted,
        moves: state.moves + 1,
        history: [...state.history, state.placed],
        status: won ? "won" : "playing",
        finishedAt: won ? Date.now() : state.finishedAt,
        lastPlacedId: book.id,
      };
    }

    case "undo": {
      if (state.status !== "playing") return state;
      state = returnLifted(state);
      if (state.history.length === 0) return state;
      const prev = state.history[state.history.length - 1];
      const prevIds = new Set(prev.map((p) => p.book.id));
      const addedBook = state.placed.find((p) => !prevIds.has(p.book.id));
      if (!addedBook) {
        return {
          ...state,
          placed: prev,
          history: state.history.slice(0, -1),
        };
      }
      return {
        ...state,
        placed: prev,
        pending: [...state.pending, addedBook.book],
        history: state.history.slice(0, -1),
        heldId: null,
        heldRotated: false,
      };
    }

    case "setTool": {
      if (state.status !== "playing") return state;
      const tool = action.tool && state.tool !== action.tool && (action.stock?.[action.tool] ?? 0) > 0 ? action.tool : null;
      // Switching a tool on empties the hand (a lifted book goes back).
      if (tool) state = returnLifted(state);
      return { ...state, tool, heldId: tool ? null : state.heldId, heldRotated: tool ? false : state.heldRotated };
    }

    case "removeBlock": {
      const fail = () => state;
      if (state.status !== "playing" || state.tool !== "remove") return fail();
      const row = Math.floor(action.y / LAYERS);
      let changed = false;
      const shelves = state.shelves.map((s) => {
        if (s.id !== action.shelfId) return s;
        // A wooden block fills one cell of a row (all its layers).
        const blocked = s.blockedCells?.filter((c) => !(c.x === action.x && Math.floor(c.y / LAYERS) === row));
        if (blocked && blocked.length !== s.blockedCells!.length) {
          changed = true;
          return { ...s, blockedCells: blocked };
        }
        // Ornament cubbies are decoration, not blocks: the hammer leaves them.
        return s;
      });
      if (!changed) return fail();
      return { ...state, shelves, tool: null };
    }

    case "shiftStart":
      return state.status === "playing" ? { ...state, startedAt: state.startedAt + action.by } : state;

    case "tick": {
      if (state.status !== "playing") return state;
      // No time limits for now: only a move limit can end a level.
      const moveLimit = action.level.constraints?.moveLimit;
      if (moveLimit && state.moves >= moveLimit && state.pending.length > 0) {
        return {
          ...state,
          status: "lost",
          reason: "No moves left.",
          finishedAt: action.now,
        };
      }
      return state;
    }

    case "fail":
      return {
        ...state,
        status: "lost",
        reason: action.reason,
        finishedAt: Date.now(),
      };

    default:
      return state;
  }
}

/** Room the shelves and tray leave for the props drawn on the wall. */
function useSideInsets() {
  const calc = () => {
    const p = propScale();
    return {
      // Right after the quote sign (2.12p from the left, 17 × 0.65p wide).
      left: Math.round((2.12 + 17 * 0.65) * p + 14),
      // Up to the wall lamp (WALL_LAMP is 15p wide, LAMP_RIGHT p from the edge).
      right: Math.round((LAMP_RIGHT + WALL_LAMP.w) * p + 6),
      // Over ~90% of the desk (its back edge is 26u = 26/1.35 p up).
      bottom: Math.round((26 / 1.35) * p * 0.1),
    };
  };
  const [insets, setInsets] = useState(calc);
  useEffect(() => {
    const on = () => setInsets(calc());
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return insets;
}

/** Puts the carried book so its grabbed point (ox, oy px into it) is under the finger. */
const ghostTransform = (x: number, y: number, ox: number, oy: number) =>
  `translate3d(${x - ox}px, ${y - oy}px, 0)`;

/** A centred wooden card over the dimmed board (pause menu, questions). */
const POWERUP_ONE: Record<PowerUpKind, string> = { hint: "Hint", move: "Move", remove: "Remove block" };
const POWERUP_PLURAL: Record<PowerUpKind, string> = { hint: "Hints", move: "Moves", remove: "Remove blocks" };

function GameDialog({ title, testId, children }: { title: string; testId: string; children: React.ReactNode }) {
  // Colour theme: warm wood (classic), navy porcelain (Ocean Blue), or the
  // same recoloured to emerald by tint() (Forest Green). Buttons and text
  // already follow the theme through its colour variables (skins.css).
  const ocean = isOcean();
  const card = panelCard();
  return (
    <div
      className="absolute inset-0 z-[60] flex items-center justify-center"
      style={{ background: ocean ? tint("rgba(3,12,28,.62)") : "rgba(10,6,3,.62)", backdropFilter: "blur(2px)" }}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      data-testid={testId}
    >
      <div
        // ocean-page: the theme's colour variables (skins.css) for the title, text and buttons.
        className={`relative w-[420px] max-w-[90%] rounded-2xl border-2 p-6 flex flex-col gap-4${ocean ? " ocean-page" : ""}`}
        style={card}
      >
        <h2 className="font-serif text-3xl text-primary text-center">{title}</h2>
        {children}
      </div>
    </div>
  );
}

/** A callback with a fixed identity that always runs the latest `fn`. */
function useStable<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
  const ref = useRef(fn);
  ref.current = fn;
  return useCallback((...args: A) => ref.current(...args), []);
}

/** Width of the "Remaining books" column. */
const TRAY_COLUMN_W = 300;
/** Largest cell size: small cupboards grow up to this so books are easy to place. */
const MAX_CELL = 150;

export default function Game({ levelId }: { levelId: string }) {
  const id = parseInt(levelId, 10);
  const level = levels.find((l) => l.id === id);
  const [, setLocation] = useLocation();
  // The colour skin (Settings → Colour theme) only applies while a level is open.
  usePageSkin();
  const [state, dispatch] = useReducer(reducer, level ?? levels[0], startState);
  // Leaving a level unfinished (menu, back, another screen) may show an ad
  // (lib/ads.ts paces it). Not on the way to the Shop: players come straight back.
  const statusRef = useRef(state.status);
  statusRef.current = state.status;
  useEffect(
    () => () => {
      const to = window.location.hash.replace(/^#/, "") || window.location.pathname;
      if (statusRef.current === "playing" && !to.includes("/shop")) maybeShowExitAd();
    },
    [],
  );
  /** Paused: the pause menu is open over the board. */
  const [paused, setPaused] = useState(false);
  /** When the pause menu opened (the clock stands still from then). */
  const [pausedAt, setPausedAt] = useState<number | null>(null);
  // Total play time (Settings statistics): only while the level is in play and not paused.
  usePlayTime(state.status === "playing" && !paused);
  const pause = () => {
    setPaused(true);
    setPausedAt(Date.now());
  };
  const resume = () => {
    if (pausedAt) dispatch({ type: "shiftStart", by: Date.now() - pausedAt });
    setPaused(false);
    setPausedAt(null);
  };
  /**
   * Ad for a power-up that ran out: the player tapped an empty one, or the
   * "Watch ad" under it. The clock stands still meanwhile.
   */
  const [outOf, setOutOf] = useState<{ kind: PowerUpKind } | null>(null);
  const offerPowerUp = (kind: PowerUpKind) => {
    setOutOf({ kind });
    setPausedAt(Date.now());
  };
  const closeOutOf = () => {
    if (pausedAt) dispatch({ type: "shiftStart", by: Date.now() - pausedAt });
    setPausedAt(null);
    setOutOf(null);
  };
  /**
   * First-time tutorial (lib/tutorial.ts): the step shown on level 1, or null.
   * `tutRan` stays true once the lesson was played this visit (clock, finish card).
   */
  const lessonFor = (lid: number) => lid === TUTORIAL_LEVEL && tutorialPending();
  const [tutIdx, setTutIdx] = useState<number | null>(() => (lessonFor(id) ? 0 : null));
  const [tutRan, setTutRan] = useState(() => lessonFor(id));
  const [tutNote, setTutNote] = useState<string | null>(null);
  const [tutFinish, setTutFinish] = useState(false);
  const tutStep = tutIdx !== null ? TUTORIAL_STEPS[tutIdx] ?? null : null;
  /** Another level was left unfinished: ask before playing this one. */
  const [conflict, setConflict] = useState<SavedGame | null>(() => {
    const g = loadSavedGame();
    return g && g.levelId !== id ? g : null;
  });
  const [cellSize, setCellSize] = useState(48);
  const containerRef = useRef<HTMLDivElement>(null);
  const recordedRef = useRef(false);
  const bookTakenRef = useRef(false);
  const [coinsEarned, setCoinsEarned] = useState(0);
  // Level-progress rewards reached by this win (lib/unlocks.ts).
  const [rewards, setRewards] = useState<Milestone[]>([]);
  const bookCount = useBookCount();
  // Hint / Move / Remove block: one stock shared by every level.
  const stock = usePowerUpStock();
  const magicCount = useMagicBookCount();
  const [magicOpen, setMagicOpen] = useState(false);
  const outOfBooks = bookCount <= 0;
  const lastFailRef = useRef(0);

  // Drag state
  const [dragging, setDragging] = useState(false);
  // Tall cupboards scroll by finger only while no book is being carried (Shelf.tsx).
  useEffect(() => {
    document.body.dataset.carrying = dragging ? "1" : "";
    return () => {
      document.body.dataset.carrying = "";
    };
  }, [dragging]);
  // Where the drag started; while dragging, the ghost is moved directly
  // (ghostRef) so following the finger doesn't re-render the whole board.
  const [pointerPos, setPointerPos] = useState<{ x: number; y: number } | null>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  // The cell under the finger / mouse lives in a small store, not in state:
  // dragging across a cupboard then redraws only its preview (Shelf.tsx).
  const [hoverStore] = useState(createHoverStore);
  const setHoverCell = hoverStore.set;
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const isDragRef = useRef(false);
  /**
   * Where the carried book was grabbed, as fractions of its width / height
   * (that point stays under the finger), and the size it was drawn at when
   * picked up, relative to its shelf size.
   */
  const grabRef = useRef({ fx: 0.5, fy: 0.5, startScale: 1, dx: 0, dy: 0 });
  /**
   * The finger / mouse's latest position, always kept: a slow phone can miss
   * moves while it redraws for the pick-up, and the carried book is put here
   * before its first frame so it never shows behind and then jumps.
   */
  const lastPtrRef = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => {
    const on = (e: PointerEvent) => {
      lastPtrRef.current = { x: e.clientX, y: e.clientY };
    };
    window.addEventListener("pointermove", on, { capture: true, passive: true });
    return () => window.removeEventListener("pointermove", on, { capture: true });
  }, []);
  /** Size of the carried book on the shelves (px), kept current every render. */
  const ghostSizeRef = useRef({ w: 0, h: 0 });
  /** Until this time, a click on empty space doesn't drop the held book. */
  const suppressClickUntil = useRef(0);
  /** "mouse", "touch" or "pen": what the player last pressed with. */
  const lastPointerType = useRef("mouse");
  useEffect(() => {
    const on = (e: PointerEvent) => {
      lastPointerType.current = e.pointerType || "mouse";
    };
    window.addEventListener("pointerdown", on, true);
    return () => window.removeEventListener("pointerdown", on, true);
  }, []);

  // Player's choices from Settings: where the books column goes, and
  // whether books are dragged or tapped into place.
  const [prefs] = useState(() => loadProgress().settings);
  // Drag and tap both work (a tap picks a book up, a drag carries it), so the
  // old tap-only mode from Settings is no longer used.
  const tapMode = false;
  // Remaining books: a column on the left / right, or a row along the table.
  const trayBottom = prefs.traySide === "bottom";
  const trayLeft = prefs.traySide === "left";

  // Reset on level change
  useEffect(() => {
    if (level) {
      recordedRef.current = false;
      setRewards([]);
      // The lesson always starts from an empty cupboard.
      const lesson = lessonFor(level.id);
      setTutIdx(lesson ? 0 : null);
      setTutRan(lesson);
      setTutNote(null);
      setTutFinish(false);
      dispatch({ type: "init", level, resume: lesson ? null : savedFor(level) });
      const g = loadSavedGame();
      setConflict(g && g.levelId !== level.id ? g : null);
      setPaused(false);
      setPausedAt(null);
      setHoverCell(null);
      setDragging(false);
      setPointerPos(null);
    }
  }, [id, level]);

  /**
   * One-time tips on the level that first brings in something new (lib/levelTips.ts),
   * shown just after it opens; the clock waits until they are closed.
   */
  const [tips, setTips] = useState<LevelTip[]>([]);
  useEffect(() => {
    setTips([]);
    if (!level || lessonFor(level.id)) return undefined;
    const list = tipsFor(level);
    if (!list.length) return undefined;
    const t = setTimeout(() => {
      // Not over the "unfinished level" question: they show next time instead.
      const g = loadSavedGame();
      if (g && g.levelId !== level.id) return;
      setTips(list);
      setPausedAt((p) => p ?? Date.now());
    }, 700);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, level]);
  const tip = tips[0] ?? null;
  const closeTip = () => {
    if (!tip) return;
    audio.click();
    markTipSeen(tip.id);
    const rest = tips.slice(1);
    setTips(rest);
    if (!rest.length && !paused) {
      if (pausedAt) dispatch({ type: "shiftStart", by: Date.now() - pausedAt });
      setPausedAt(null);
    }
  };

  // Lesson: once the asked-for book is on the shelf, go on to the next step.
  useEffect(() => {
    if (tutStep?.kind !== "place") return;
    if (state.placed.some((p) => p.book.id === tutStep.bookId)) {
      setTutNote(null);
      setTutIdx((i) => (i === null ? null : i + 1 < TUTORIAL_STEPS.length ? i + 1 : null));
    }
  }, [state.placed, tutStep]);
  // Lesson won: it's done for good; the closing card shows over "level complete".
  useEffect(() => {
    if (tutRan && state.status === "won") {
      setTutorialDone();
      setTutIdx(null);
      setTutFinish(true);
    }
  }, [tutRan, state.status]);

  // Audio bootstrap is handled at the App level (works on any page).
  // Here we only re-sync the current sound preference each time the
  // game page mounts, in case the user toggled it elsewhere.
  useEffect(() => {
    const { settings } = loadProgress();
    audio.applySettings(settings);
  }, []);

  // Several cupboards in one level stand side by side, not stacked.
  const sideBySide = !!level && level.shelves.length > 1 && level.shelves.every((s) => !!s.compartments);

  // Every device plays with the phone layout: the books column on one side
  // (left or right, from Settings) and the shelves filling the rest.
  const touch = true as boolean;
  const insets = useSideInsets();
  const shelfAreaRef = useRef<HTMLDivElement>(null);
  const shelvesRef = useRef<HTMLDivElement>(null);
  // Phones are wide and short: shelves that would stack go side by side
  // instead whenever that lets them be bigger.
  const [touchRow, setTouchRow] = useState(sideBySide);
  const inRow = touch ? touchRow : sideBySide;

  // Responsive cell size
  useEffect(() => {
    const calcTouch = () => {
      if (!level) return;
      const area = shelfAreaRef.current;
      if (!area) return;
      const W = area.clientWidth;
      const H = area.clientHeight;
      const n = level.shelves.length;
      const shownRows = (s: (typeof level.shelves)[number]) => Math.min(rowsOf(s), s.visibleRows ?? rowsOf(s));
      const tallest = Math.max(...level.shelves.map(shownRows));
      // Each cupboard adds its carved columns (~74px); its crown, base and
      // "Rows x–y" label take ~1.2 rows plus ~40px.
      // Side by side, wrapping onto `lines` lines when that is bigger.
      const sumW = level.shelves.reduce((a, s) => a + s.width, 0);
      let rowCell = 0;
      for (let lines = 1; lines <= Math.min(n, 3); lines++) {
        const perLine = Math.ceil(n / lines);
        const c = Math.min(
          // A line holds roughly its share of the widths (+15% for uneven splits).
          (W - perLine * 74 - (perLine - 1) * CUPBOARD_GAP) / ((sumW / lines) * (lines > 1 ? 1.15 : 1)),
          (H - 40 - (lines - 1) * (24 + 60)) / (lines * (tallest + 1.2)),
        );
        rowCell = Math.max(rowCell, c);
      }
      const colCell = Math.min(
        (W - 90) / Math.max(...level.shelves.map((s) => s.width)),
        (H - 40 - (n - 1) * 32 - n * 60) / level.shelves.reduce((a, s) => a + shownRows(s) + 1.2, 0),
      );
      const row = n > 1 && (sideBySide || rowCell >= colCell);
      setTouchRow(row);
      // A first guess; the layout effect below trims it if it still overflows.
      setCellSize(Math.floor(Math.max(28, Math.min(MAX_CELL, row ? rowCell : colCell))));
    };
    const calc = () => {
      if (touch) return calcTouch();
      if (!level) return;
      const maxW = containerRef.current?.clientWidth ?? 600;
      // Cupboards side by side: their widths add up, and each one has its
      // own carved columns (~70px) plus a gap between cupboards.
      const n = level.shelves.length;
      // Side-by-side cupboards never take more room than one 14-wide
      // cupboard would on this screen.
      // Tall cupboards scroll, so only their visible rows need to fit.
      const shownRows = (s: (typeof level.shelves)[number]) => Math.min(rowsOf(s), s.visibleRows ?? rowsOf(s));
      const tallest = Math.max(...level.shelves.map(shownRows));
      const fitHeight = Math.max(36, Math.floor((viewHeight() - 400) / (tallest + 1.2)));
      const singleCell = Math.min(64, Math.floor((maxW - 90) / 14), fitHeight);
      // One 14-wide cupboard is 14 cells plus its columns (~64px).
      const budget = Math.min(maxW, 14 * singleCell + 64);
      const target = sideBySide
        ? Math.floor((budget - n * 74 - (n - 1) * CUPBOARD_GAP) / level.shelves.reduce((a, s) => a + s.width, 0))
        : Math.floor((maxW - 90) / Math.max(...level.shelves.map((s) => s.width)));
      // Cupboard levels should also fit the screen height above the tray.
      const single = sideBySide || n === 1 ? tallest : null;
      const byHeight = single !== null
        ? Math.floor((viewHeight() - 400) / (single + 1.2))
        : 64;
      setCellSize(Math.max(28, Math.min(64, target, Math.max(36, byHeight))));
    };
    calc();
    window.addEventListener("resize", calc);
    return () => window.removeEventListener("resize", calc);
  }, [id, level, sideBySide, touch, insets]);

  // Touch layout: if the cupboards still don't fit their area (the estimate
  // above is approximate), shrink until they do.
  useLayoutEffect(() => {
    if (!touch) return;
    const area = shelfAreaRef.current;
    const content = shelvesRef.current;
    if (!area || !content) return;
    const fit = Math.min(
      area.clientWidth / Math.max(1, content.scrollWidth),
      area.clientHeight / Math.max(1, content.scrollHeight),
    );
    if (fit < 0.995 && cellSize > 28) {
      setCellSize((c) => Math.max(28, Math.min(c - 1, Math.floor(c * fit))));
    }
    // Remember where the shelves can go, for the Decorations page (lib/shelfZone.ts).
    saveShelfZone(area.getBoundingClientRect(), prefs.traySide);
  }, [touch, cellSize, state.shelves, touchRow, prefs.traySide]);

  // Only needed once the level is over (stars, best time); the running clock
  // lives in the HUD so it doesn't re-render the whole board every tick.
  // The clock stands still during the lesson (always 3 stars).
  const elapsed = tutRan ? 0 : state.finishedAt ? (state.finishedAt - state.startedAt) / 1000 : 0;

  // The level as played right now: removed blocks are gone from its shelves.
  const playLevel = useMemo<Level | undefined>(
    () => (level ? { ...level, shelves: state.shelves } : undefined),
    [level, state.shelves],
  );

  // Short messages shown above the shelves (tool tips, hint results).
  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const say = (msg: string, ms = 3200) => {
    setNotice(msg);
    clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(null), ms);
  };
  useEffect(() => () => clearTimeout(noticeTimer.current), []);

  // Hint: the next few placements of a full solution, shown as glowing ghosts.
  const [hints, setHints] = useState<HintStep[]>([]);
  const [thinking, setThinking] = useState(false);
  useEffect(() => {
    setHints([]);
    setNotice(null);
  }, [state.startedAt]);
  // A hint goes away once its book is shelved, or when its spot is taken.
  useEffect(() => {
    if (!playLevel) return;
    setHints((hs) =>
      hs.filter((h) => {
        if (!state.pending.some((b) => b.id === h.book.id)) return false;
        const shelf = playLevel.shelves.find((s) => s.id === h.shelfId);
        return (
          !!shelf &&
          canPlace(shelf, state.placed, h.book, h.rotated, h.x, h.y) &&
          obeysRules(shelf, state.placed, h.book, h.rotated, h.x, h.y)
        );
      }),
    );
  }, [playLevel, state.placed, state.pending]);

  const onHint = () => {
    if (!playLevel || state.status !== "playing" || thinking) return;
    if (stock.hint <= 0) {
      audio.invalid();
      if (adsAvailable()) return offerPowerUp("hint");
      return say("No Hints left. Get more in the Shop with coins.");
    }
    dispatch({ type: "setTool", tool: null });
    setThinking(true);
    // Let the button show it is thinking before the search runs.
    setTimeout(() => {
      const found = findHint(playLevel, state.placed, state.pending);
      setThinking(false);
      if (found.kind !== "none") {
        const steps = found.steps;
        setHints(steps);
        // Only a hint that found something is used up.
        const first = spendPowerUp("hint");
        audio.pick();
        const list = steps.map((h, i) => `${i + 1}. ${h.book.title}`).join("  ·  ");
        say(
          found.kind === "sure"
            ? `Hint: ${list} — place them on the glowing spots.${first ? ` ${STAR_NOTE}` : ""}`
            : `Hint: ${list} — good spots, though some shelved books may need moving to finish.${first ? ` ${STAR_NOTE}` : ""}`,
          6500,
        );
      } else {
        audio.invalid();
        say(
          found.proven
            ? "No way to finish from here — try Move or Remove block. (Hint not used.)"
            : "No clear next spot from here — try moving a book. (Hint not used.)",
          4500,
        );
      }
    }, 40);
  };

  const onTool = (tool: Tool) => {
    const turningOn = state.tool !== tool;
    if (turningOn && stock[tool] <= 0) {
      audio.invalid();
      if (adsAvailable()) return offerPowerUp(tool);
      return say(`No ${tool === "move" ? "Moves" : "Remove blocks"} left. Get more in the Shop with coins.`);
    }
    dispatch({ type: "setTool", tool, stock });
    audio.click();
    if (!turningOn) return setNotice(null);
    say(
      tool === "move"
        ? "Move: pick up one shelved book, then place it again."
        : "Remove block: tap a wooden block to clear it.",
      4500,
    );
  };

  // Tick for move limits (stopped while paused or asking about another level)
  useEffect(() => {
    if (!level || state.status !== "playing" || outOfBooks || paused || outOf || conflict) return;
    const t = setInterval(() => {
      dispatch({ type: "tick", now: Date.now(), level });
    }, 250);
    return () => clearInterval(t);
  }, [level, state.status, outOfBooks, paused, outOf, conflict]);

  // Save the level after every move so it can be continued later. Nothing is
  // saved before the first book goes in; a restart, win or loss forgets it.
  useEffect(() => {
    if (!level || conflict) return;
    if (state.status !== "playing" || state.moves === 0) {
      clearSavedGame(level.id);
      return;
    }
    saveNow();
  }, [level, conflict, state]);

  /** Saves the level as it is now, with the time played so far. */
  const saveNow = () => {
    if (!level || conflict || state.status !== "playing" || state.moves === 0) return;
    // A book being moved counts as still on its shelf.
    const s = returnLifted(state);
    saveGame({
      levelId: level.id,
      shelves: s.shelves,
      placed: s.placed,
      pending: s.pending,
      moves: s.moves,
      history: s.history,
      elapsedMs: Math.max(0, (pausedAt ?? Date.now()) - s.startedAt),
      poweredUp: s.poweredUp,
      savedAt: Date.now(),
    });
  };
  const saveNowRef = useRef(saveNow);
  saveNowRef.current = saveNow;
  // Leaving the level (back, main menu, another page) saves the clock too.
  useEffect(() => () => saveNowRef.current(), []);

  // No remaining book fits anywhere: the level is over. Move and Remove
  // block are the player's to use whenever they like during play, never a
  // forced rescue. A short pause lets the last placement land first.
  useEffect(() => {
    if (!playLevel || state.status !== "playing") return;
    if (state.pending.length === 0) return;
    if (anyBookFits(playLevel, state.placed, state.pending)) return;
    const t = setTimeout(() => dispatch({ type: "fail", reason: "No moves left — no remaining book fits." }), 700);
    return () => clearTimeout(t);
  }, [playLevel, state.status, state.placed, state.pending]);

  // Every finished level (won or lost) counts toward the next full-screen ad.
  const endCountedRef = useRef(false);
  useEffect(() => {
    if (state.status === "playing") endCountedRef.current = false;
    else if (!endCountedRef.current) {
      endCountedRef.current = true;
      countLevelEnd();
      // After the first finished level: Android asks once whether the game may send reminders.
      if (state.status === "won") maybeAskNotify();
    }
  }, [state.status, state.startedAt]);

  // A lost level costs one book (once per attempt).
  useEffect(() => {
    if (state.status === "playing") bookTakenRef.current = false;
    else if (state.status === "lost" && !bookTakenRef.current) {
      bookTakenRef.current = true;
      loseBook();
    }
  }, [state.status, state.startedAt]);

  // A won level first plays the gold outline show on the shelf (components/WinShine.tsx), then the card.
  const [shine, setShine] = useState(false);
  // Set when the outline show ends (or is tapped away): the win sound waits for it.
  const shineEndedRef = useRef(false);
  // Before paint, so the card never flashes up first.
  useLayoutEffect(() => {
    setShine(state.status === "won" && winShineAllowed());
  }, [state.status]);

  // Centralised win/lose audio cue — fires on any path into those states. A won
  // level with the outline show (which has its own sound) gets the win sound
  // once the show ends and the card comes up.
  const winSoundRef = useRef(false);
  useEffect(() => {
    if (state.status !== "won") {
      winSoundRef.current = false;
      shineEndedRef.current = false;
    }
    if (state.status === "won") {
      const waiting = winShineAllowed() && !shineEndedRef.current;
      if (!waiting && !winSoundRef.current) {
        winSoundRef.current = true;
        audio.win();
      }
    } else if (state.status === "lost") {
      audio.lose();
    }
  }, [state.status, shine]);

  const heldIdRef = useRef<string | null>(null);
  heldIdRef.current = state.heldId;

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!level) return;
      if (e.key === "r" || e.key === "R") {
        dispatch({ type: "rotate" });
      } else if (e.key === "Escape") {
        dispatch({ type: "init", level });
      }
    };
    // Right-click turns the book you are holding.
    const onContext = (e: MouseEvent) => {
      if (!heldIdRef.current) return;
      e.preventDefault();
      dispatch({ type: "rotate" });
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("contextmenu", onContext);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("contextmenu", onContext);
    };
  }, [level]);

  /**
   * Uses up a power-up in this level. Any power-up costs one star at the end
   * (never below one; not in the first-time lesson). Returns true the first
   * time in the level, so the player can be told.
   */
  const spendPowerUp = (kind: PowerUpKind): boolean => {
    if (!consumePowerUp(kind)) return false;
    const first = !state.poweredUp && !tutRan;
    dispatch({ type: "poweredUp" });
    return first;
  };
  const STAR_NOTE = "Power-up used: this level now gives at most 2 stars.";

  // Save result on win
  useEffect(() => {
    if (state.status === "won" && level && !recordedRef.current) {
      recordedRef.current = true;
      const stars = levelStars(level, state, elapsed, tutRan);
      const prev = loadProgress().levels[level.id];
      setCoinsEarned(rewardLevel(level.id, levels.length, prev?.completed ? prev.stars : null, stars));
      // A replayed lesson (clock frozen at 0:00) keeps the level's real best time.
      if (!(tutRan && prev?.completed)) recordLevelResult(
        level.id,
        {
          stars,
          bestMoves: state.moves,
          bestTime: elapsed,
          completed: true,
        },
        levels.length,
      );
      // Milestones reached (Library, themes, free power-ups and coins).
      setRewards(claimMilestones());
    }
  }, [state.status, level, state.moves, elapsed, tutRan]);

  const heldBook = useMemo<BookData | null>(() => {
    if (!state.heldId) return null;
    return state.pending.find((b) => b.id === state.heldId) ?? null;
  }, [state.heldId, state.pending]);

  /**
   * A book picked up by tapping shows a steady green outline of itself on
   * the first free spot that fits, so you can judge its size before tapping
   * where it goes. (A mouse hovering a shelf, or a drag, shows its own.)
   */
  const sizePreview = useMemo<{ shelfId: string; x: number; y: number } | null>(() => {
    if (!tapMode || !prefs.tapPreview || !heldBook || dragging || state.status !== "playing") return null;
    const rotated = state.heldRotated;
    const { w } = getBookDims(heldBook, rotated);
    for (const shelf of state.shelves) {
      for (let row = 0; row < rowsOf(shelf); row++) {
        for (let x = 0; x <= shelf.width - w; x++) {
          const y = settle(shelf, state.placed, heldBook, rotated, x, row * LAYERS);
          if (canPlace(shelf, state.placed, heldBook, rotated, x, y) && obeysRules(shelf, state.placed, heldBook, rotated, x, y)) {
            return { shelfId: shelf.id, x, y: row * LAYERS };
          }
        }
      }
    }
    return null;
  }, [tapMode, prefs.tapPreview, heldBook, dragging, state.status, state.heldRotated, state.shelves, state.placed]);
  // While a shelved book is moved, only the drag preview shows (no automatic size preview).
  const liftedRef = useRef(false);
  /** True while a moved book is carried over the Remaining books column. */
  const [overTray, setOverTray] = useState(false);
  // A plain box check (a full-page hit test on every move was slow on old phones).
  const isOverTray = (x: number, y: number) => {
    const r = document.querySelector<HTMLElement>('[data-testid="tray-column"]')?.getBoundingClientRect();
    return !!r && x >= r.left && x < r.right && y >= r.top && y < r.bottom;
  };
  liftedRef.current = !!state.lifted;

  /**
   * True when placing the held book at (x, y) really moves a book lifted with
   * Move: putting it straight back where it was doesn't use the Move up.
   */
  const movedForReal = (shelfId: string, x: number, y: number) => {
    const l = state.lifted;
    if (!l || !heldBook || l.book.id !== heldBook.id) return false;
    const shelf = state.shelves.find((s) => s.id === shelfId);
    const landed = shelf ? settle(shelf, state.placed, heldBook, state.heldRotated, x, y) : y;
    return !(l.shelfId === shelfId && l.x === x && l.y === landed && l.rotated === state.heldRotated);
  };

  /** Checks a shelved book can be picked up with Move; says why not if it can't. */
  const canLift = (bookId: string) => {
    // Shelved books stay put unless the Move tool is on.
    const p = state.placed.find((q) => q.book.id === bookId);
    if (state.tool !== "move" || !p) {
      audio.invalid();
      say(stock.move > 0 ? "Shelved books are fixed. Use the Move tool to shift one." : "Shelved books are fixed, and no Moves are left.");
      return false;
    }
    if (holdsUpOthers(state.placed, p)) {
      audio.invalid();
      say("Another book rests on this one — move that one first.");
      return false;
    }
    return true;
  };

  /**
   * Starts carrying a book (drag mode). `rect` is where the pressed book was
   * drawn and `grab` the point pressed on it: that same point of the book
   * stays under the finger / cursor all the way, so nothing jumps.
   */
  const beginDrag = (
    bookId: string,
    fromTray: boolean,
    x: number,
    y: number,
    rect: DOMRect,
    grab: { x: number; y: number },
  ) => {
    if (state.status !== "playing") return;
    let book: BookData | undefined;
    let rotated = false;
    if (fromTray) {
      book = state.pending.find((b) => b.id === bookId);
      rotated = state.heldId === bookId && state.heldRotated;
      dispatch({ type: "pickUp", bookId });
    } else {
      const p = state.placed.find((q) => q.book.id === bookId);
      book = p?.book;
      rotated = !!p?.rotated;
      dispatch({ type: "lift", bookId });
      setNotice(null);
    }
    if (!book) return;
    const { w } = getBookDims(book, rotated);
    const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
    grabRef.current = {
      fx: clamp01((grab.x - rect.left) / Math.max(1, rect.width)),
      fy: clamp01((grab.y - rect.top) / Math.max(1, rect.height)),
      // Tray books are drawn smaller: the carried book grows from that size.
      startScale: Math.max(0.2, Math.min(1.5, rect.width / Math.max(1, w * cellSize))),
      // The finger has moved a little before a drag starts: the book starts
      // where it sat and glides to the finger (ghost-grow), instead of
      // jumping there in one frame.
      dx: grab.x - x,
      dy: grab.y - y,
    };
    lastPtrRef.current = { x, y };
    audio.pick();
    // Start with no target: one is found as soon as the book moves.
    setHoverCell(null);
    dragStartRef.current = { x, y };
    isDragRef.current = true;
    setDragging(true);
    setPointerPos({ x, y });
  };

  /**
   * A finger / button pressed on a book in the tray. Nothing is decided until
   * it moves or lifts: a sideways move carries the book (drag mode), an
   * up/down swipe scrolls the books column, and a tap picks the book up (or
   * puts it back), ready to be placed by tapping a shelf.
   */
  const pressTrayBook = (bookId: string, e: React.PointerEvent) => {
    if (state.status !== "playing") return;
    const bookEl = e.currentTarget as HTMLElement;
    const scrollEl = bookEl.closest<HTMLElement>(".tray-scroll");
    const start = { x: e.clientX, y: e.clientY };
    // Where the book sat and where it was pressed, for a jump-free pick-up.
    const rect = bookEl.getBoundingClientRect();
    // The column scrolls up/down; the row along the table scrolls sideways.
    const row = scrollEl?.dataset.row === "1";
    const pos0 = (row ? scrollEl?.scrollLeft : scrollEl?.scrollTop) ?? 0;
    const setPos = (v: number) => {
      if (!scrollEl) return;
      if (row) scrollEl.scrollLeft = v;
      else scrollEl.scrollTop = v;
    };
    const canScroll = !!scrollEl && (row ? scrollEl.scrollWidth > scrollEl.clientWidth + 1 : scrollEl.scrollHeight > scrollEl.clientHeight + 1);
    const pid = e.pointerId;
    let mode: "pending" | "scroll" | "done" = "pending";
    const end = () => {
      mode = "done";
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
    };
    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pid || mode === "done") return;
      const dx = ev.clientX - start.x;
      const dy = ev.clientY - start.y;
      // Along the list (scrolls it) and across it (towards the shelves).
      const along = row ? dx : dy;
      const across = row ? dy : dx;
      if (mode === "scroll") {
        // A swipe that turns towards the shelves becomes a drag after all.
        if (!tapMode && Math.abs(across) > 36 && Math.abs(across) > Math.abs(along) * 0.6) {
          setPos(pos0);
          end();
          beginDragStable(bookId, true, ev.clientX, ev.clientY, rect, start);
          return;
        }
        setPos(pos0 - along);
        return;
      }
      if (Math.hypot(dx, dy) < 8) return;
      // Only a swipe clearly along the list scrolls; anything slanted carries the book.
      const scrollSwipe = Math.abs(along) > Math.abs(across) * 2;
      if (scrollSwipe && canScroll) {
        mode = "scroll";
        setPos(pos0 - along);
      } else if (!tapMode) {
        end();
        beginDragStable(bookId, true, ev.clientX, ev.clientY, rect, start);
      } else {
        // Tap mode never drags: a slide that isn't a scroll is just ignored.
        mode = "scroll";
      }
    };
    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId !== pid) return;
      const wasTap = mode === "pending";
      end();
      suppressClickUntil.current = Date.now() + 400;
      if (wasTap) tapTrayBookStable(bookId);
    };
    const onCancel = (ev: PointerEvent) => {
      if (ev.pointerId !== pid) return;
      end();
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
  };

  /** Tap on a tray book: pick it up, or put it back if it is already held. */
  const tapTrayBook = (bookId: string) => {
    if (state.status !== "playing") return;
    if (state.heldId === bookId) {
      dispatch({ type: "drop" });
      setHoverCell(null);
      audio.click();
      return;
    }
    dispatch({ type: "pickUp", bookId });
    setHoverCell(null);
    audio.pick();
  };

  /** A shelved book pressed (only does something with the Move tool on). */
  const pressPlacedBook = (bookId: string, e: React.PointerEvent) => {
    if (state.status !== "playing") return;
    suppressClickUntil.current = Date.now() + 600;
    if (!canLift(bookId)) return;
    // Moving a shelved book is always a drag (even in tap mode): it is
    // carried under the finger and lands where it is let go.
    const el = e.currentTarget as HTMLElement;
    beginDrag(bookId, false, e.clientX, e.clientY, el.getBoundingClientRect(), { x: e.clientX, y: e.clientY });
  };

  /**
   * Where a tapped / clicked cell puts the held book: the nearest spot that
   * covers the tapped cell and is free, so tapping anywhere on the space you
   * want works (not only its top-left corner).
   */
  const spotFor = (shelfId: string, cx: number, cy: number) => {
    const shelf = state.shelves.find((s) => s.id === shelfId);
    if (!shelf || !heldBook) return { x: cx, y: cy, ok: false };
    const rotated = state.heldRotated;
    const { w, h } = getBookDims(heldBook, rotated);
    const rows = Math.max(1, Math.ceil(h / LAYERS));
    const row = Math.floor(cy / LAYERS);
    const centered = Math.max(0, Math.min(shelf.width - w, cx - Math.floor((w - 1) / 2)));
    const cands: { x: number; y: number; d: number }[] = [];
    for (let x = Math.max(0, cx - w + 1); x <= Math.min(cx, shelf.width - w); x++) {
      for (let r = row; r >= Math.max(0, row - rows + 1); r--) {
        cands.push({ x, y: r * LAYERS, d: Math.abs(x - centered) + (row - r) * 0.5 });
      }
    }
    cands.sort((a, b) => a.d - b.d);
    for (const c of cands) {
      const y = settle(shelf, state.placed, heldBook, rotated, c.x, c.y);
      if (canPlace(shelf, state.placed, heldBook, rotated, c.x, y) && obeysRules(shelf, state.placed, heldBook, rotated, c.x, y)) {
        return { x: c.x, y: c.y, ok: true };
      }
    }
    return { x: centered, y: row * LAYERS, ok: false };
  };

  // The ghost is centered on the cursor with translate(-50%,-50%).
  // To find the cell that the ghost's TOP-LEFT corner sits over, we
  // probe at cursor - ((W-1)/2, (H-1)/2) in pixels. This yields the
  // top-left cell index directly via elementsFromPoint.
  const probeTopLeftCell = (clientX: number, clientY: number) => {
    if (!heldBook) return null;
    const { w, h } = getBookDims(heldBook, state.heldRotated);
    // The carried book's top-left corner, from the grabbed point under the
    // finger; probe the middle of its first cell.
    const left = clientX - grabRef.current.fx * w * cellSize;
    const top = clientY - (grabRef.current.fy * h * cellSize) / LAYERS;
    const px = left + cellSize / 2;
    const py = top + cellSize / LAYERS / 2;
    // Work the cell out from each cupboard's grid position: a full-page hit
    // test (elementsFromPoint) on every move was slow on older phones.
    const grids = document.querySelectorAll<HTMLElement>("[data-cell-grid]");
    for (const g of grids) {
      const r = g.getBoundingClientRect();
      if (px < r.left || px >= r.right || py < r.top || py >= r.bottom) continue;
      // Tall cupboards: only the rows scrolled into view count.
      const view = g.closest<HTMLElement>(".shelf-scroll");
      if (view) {
        const v = view.getBoundingClientRect();
        if (px < v.left || px >= v.right || py < v.top || py >= v.bottom) continue;
      }
      const gw = Number(g.dataset.gw), gh = Number(g.dataset.gh);
      const x = Math.min(gw - 1, Math.floor(((px - r.left) / r.width) * gw));
      const y = Math.min(gh - 1, Math.floor(((py - r.top) / r.height) * gh));
      return { shelfId: g.dataset.cellGrid!, x, y };
    }
    return null;
  };

  /** The lesson's current book: where it goes (its spot in the level's solution). */
  const tutSpot: TutorialSpot | null = (() => {
    if (tutStep?.kind !== "place" || !level) return null;
    const sol = level.solution?.find((p) => p.id === tutStep.bookId);
    const book = level.books.find((b) => b.id === tutStep.bookId);
    if (!sol || !book) return null;
    const d = getBookDims(book, sol.rotated);
    return { shelfId: sol.shelfId, x: sol.x, y: sol.y, w: d.w, h: d.h };
  })();
  /**
   * The lesson's book dropped (top-left cell x, y; size in cells / layers)
   * touching its glowing spot: where to shelve it. Anything else: null.
   */
  const tutSnap = (shelfId: string, x: number, y: number, size: { w: number; h: number }) => {
    if (!tutSpot || !heldBook || tutStep?.kind !== "place" || heldBook.id !== tutStep.bookId) return null;
    if (shelfId !== tutSpot.shelfId) return null;
    const touches = x < tutSpot.x + tutSpot.w && x + size.w > tutSpot.x && y < tutSpot.y + tutSpot.h && y + size.h > tutSpot.y;
    return touches ? { shelfId, x: tutSpot.x, y: tutSpot.y } : null;
  };
  const tutRefuse = () => {
    const name = tutStep?.kind === "place" ? level?.books.find((b) => b.id === tutStep.bookId)?.title : null;
    setTutNote(
      heldBook && tutStep?.kind === "place" && heldBook.id !== tutStep.bookId
        ? `Let's shelve ${name ?? "the highlighted book"} first.`
        : "Not quite: drop it on the glowing spot.",
    );
  };

  const tryPlaceFromPointer = (clientX: number, clientY: number) => {
    if (!playLevel) return false;
    const target = probeTopLeftCell(clientX, clientY);
    if (tutStep) {
      const snap = target && heldBook ? tutSnap(target.shelfId, target.x, target.y, getBookDims(heldBook, state.heldRotated)) : null;
      if (snap) {
        dispatch({ type: "place", shelfId: snap.shelfId, x: snap.x, y: snap.y, level: playLevel });
        audio.place();
        return true;
      }
      tutRefuse();
      audio.invalid();
      return false;
    }
    // Checked here: the reducer may run later, so it can't report back in time.
    const shelf = state.shelves.find((s) => s.id === target?.shelfId);
    const ok =
      !!target &&
      !!shelf &&
      !!heldBook &&
      (() => {
        const y = settle(shelf, state.placed, heldBook, state.heldRotated, target.x, target.y);
        return (
          canPlace(shelf, state.placed, heldBook, state.heldRotated, target.x, y) &&
          obeysRules(shelf, state.placed, heldBook, state.heldRotated, target.x, y)
        );
      })();
    if (target && ok) {
      if (movedForReal(target.shelfId, target.x, target.y) && spendPowerUp("move")) say(STAR_NOTE);
      dispatch({ type: "place", shelfId: target.shelfId, x: target.x, y: target.y, level: playLevel });
    }
    if (ok) {
      audio.place();
      return true;
    } else {
      const now = Date.now();
      if (now - lastFailRef.current > 200) {
        audio.invalid();
        lastFailRef.current = now;
      }
      return false;
    }
  };

  // Global pointer handlers while dragging. A layout effect: they are on,
  // and the book is at the finger's latest spot, before the first frame shows.
  useLayoutEffect(() => {
    if (!dragging) return;
    {
      const ghost = ghostRef.current;
      const p = lastPtrRef.current;
      if (ghost && p)
        ghost.style.transform = ghostTransform(p.x, p.y, grabRef.current.fx * ghostSizeRef.current.w, grabRef.current.fy * ghostSizeRef.current.h);
    }
    const onMove = (e: PointerEvent) => {
      const ghost = ghostRef.current;
      if (ghost) ghost.style.transform = ghostTransform(
          e.clientX,
          e.clientY,
          grabRef.current.fx * ghostSizeRef.current.w,
          grabRef.current.fy * ghostSizeRef.current.h,
        );
      // Update hover cell using the same offset-aware probe so the
      // ghost preview on the shelf matches where the floating book
      // will actually land on release.
      // A moved book can go back to the Remaining books column.
      if (liftedRef.current) {
        const over = isOverTray(e.clientX, e.clientY);
        setOverTray((prev) => (prev === over ? prev : over));
      }
      if (level && heldBook) {
        const target = probeTopLeftCell(e.clientX, e.clientY);
        // Only re-render when the target cell actually changes.
        setHoverCell((prev) =>
          prev === target ||
          (prev && target && prev.shelfId === target.shelfId && prev.x === target.x && prev.y === target.y)
            ? prev
            : target,
        );
      }
    };
    const onUp = (e: PointerEvent) => {
      const start = dragStartRef.current;
      const moved =
        start &&
        Math.hypot(e.clientX - start.x, e.clientY - start.y) > 6;
      isDragRef.current = false;
      setDragging(false);
      setPointerPos(null);
      // The click that follows this release must not count as a tap on empty
      // space (that would put the book straight back in the tray).
      suppressClickUntil.current = Date.now() + 400;
      if (moved) {
        // Drag release: try to place; if not, drop (deselect).
        if (liftedRef.current && isOverTray(e.clientX, e.clientY)) {
          // Taken off the shelf into the tray: that is a real move.
          if (spendPowerUp("move")) say(STAR_NOTE);
          audio.place();
          dispatch({ type: "toTray" });
        } else {
          const placed = tryPlaceFromPointer(e.clientX, e.clientY);
          if (!placed) dispatch({ type: "drop" });
        }
      } else if (liftedRef.current) {
        // Move is drag-only: a moved book let go without being carried
        // anywhere goes straight back to its spot (no Move used).
        dispatch({ type: "drop" });
      }
      // The drop spot is done with either way: left behind, it flashed the
      // next book picked up there until the finger moved.
      setHoverCell(null);
      setOverTray(false);
      // If it was a tap (no movement), keep book held → click-to-place mode.
    };
    // The browser took the touch over (rare now): keep the book in hand,
    // ready to tap onto a shelf, instead of throwing it back.
    const onCancel = () => {
      // A moved book goes back to its spot; a tray book stays in hand.
      if (liftedRef.current) dispatch({ type: "drop" });
      setOverTray(false);
      isDragRef.current = false;
      setDragging(false);
      setPointerPos(null);
      setHoverCell(null);
      suppressClickUntil.current = Date.now() + 400;
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
    };
  }, [dragging, playLevel, heldBook]);

  // Shelf handlers keep the same identity between renders (they always call
  // the latest code), so memoised cupboards don't re-render needlessly.
  const onRemoveBlock = useStable((shelfId: string, x: number, y: number) => {
  const s = state.shelves.find((q) => q.id === shelfId);
  const row = Math.floor(y / LAYERS);
  const removable =
    state.tool === "remove" &&
    stock.remove > 0 &&
    !!s &&
    !!s.blockedCells?.some((c) => c.x === x && Math.floor(c.y / LAYERS) === row);
  if (removable) {
    dispatch({ type: "removeBlock", shelfId, x, y });
    const first = spendPowerUp("remove");
    audio.place();
    say(first ? `Block removed. ${STAR_NOTE}` : "Block removed — there's more room now.");
  } else {
    audio.invalid();
  }
      });
  const onCellEnter = useStable((shelfId: string, x: number, y: number) => {
    if (state.lifted) return;
    // Phones send fake mouse "hovers" where the finger last was: only a real
    // mouse previews by hovering (touch shows the steady preview instead).
    if (lastPointerType.current !== "mouse") return;
    // Preview exactly where a click here would put the book.
    const s = spotFor(shelfId, x, y);
    setHoverCell({ shelfId, x: s.x, y: s.y });
  });
  const onCellLeave = useStable(() => {
  if (!dragging) setHoverCell(null);
      });
  const onPlace = useStable((shelfId: string, cx: number, cy: number) => {
  // A book being moved is only ever dragged, never tapped into place.
  if (state.lifted) return;
  if (tutStep) {
    // The lesson: a tap anywhere on the glowing spot shelves the book there.
    const snap = heldBook ? tutSnap(shelfId, cx, cy, { w: 1, h: 1 }) : null;
    if (snap) {
      dispatch({ type: "place", shelfId: snap.shelfId, x: snap.x, y: snap.y, level: playLevel! });
      audio.place();
    } else if (heldBook) {
      tutRefuse();
      audio.invalid();
    }
    setHoverCell(null);
    return;
  }
  // Checked here, not read back from the reducer: React may run the
  // reducer later, so its result isn't known yet at this point.
  const { x, y, ok } = spotFor(shelfId, cx, cy);
  if (ok) {
    // A book lifted with Move is home again: now that Move is used up.
    if (movedForReal(shelfId, x, y) && spendPowerUp("move")) say(STAR_NOTE);
    dispatch({ type: "place", shelfId, x, y, level: playLevel! });
  }
  // Whatever happens, the old preview spot is gone (a stale one flashed the
  // next book picked up there).
  setHoverCell(null);
  if (ok) {
    audio.place();
    setHoverCell(null);
  } else {
    audio.invalid();
  }
      });
  const beginDragStable = useStable(beginDrag);
  const tapTrayBookStable = useStable(tapTrayBook);
  const onTrayPointerDown = useStable(pressTrayBook);
  const onTrayRotate = useStable((bid: string) => {
    if (state.heldId !== bid) dispatch({ type: "pickUp", bookId: bid });
    dispatch({ type: "rotate" });
    audio.pick();
  });
  const hintNumbers = useMemo(() => Object.fromEntries(hints.map((h, i) => [h.book.id, i + 1])), [hints]);
  const onPickUpPlaced = useStable(pressPlacedBook);

  if (!level) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4">
        <h1 className="font-serif text-2xl mb-4">Chapter not found.</h1>
        <Link href="/levels">
          <Button>Back to library</Button>
        </Link>
      </div>
    );
  }

  const shelvesList = (
    <>
    {state.shelves.map((shelf, i) => (
      <motion.div
        // Per level, so a tall cupboard starts scrolled to the top.
        key={`${level.id}-${shelf.id}`}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: i * 0.08 }}
        // Fenced off (layout, style and paint): a placed book only re-lays
        // out and repaints its own cupboard, not the page. The 40px of
        // padding (cancelled by the margin) keeps the cupboard's shadow and
        // trim inside the fence; that ring lets taps through (index.css).
        style={{ contain: "layout style paint", padding: 40, margin: -40 }}
        data-shelf-layer
      >
        <Shelf
          shelf={shelf}
          placed={state.placed}
          cellSize={cellSize}
          heldBook={heldBook}
          heldRotated={state.heldRotated}
          hoverStore={hoverStore}
          sizePreview={sizePreview?.shelfId === shelf.id ? sizePreview : null}
          lifted={!!state.lifted}
          dragging={dragging}
          justPlacedId={state.lastPlacedId ?? null}
          tool={state.tool}
          hints={hints}
          onRemoveBlock={onRemoveBlock}
          onCellEnter={onCellEnter}
          onCellLeave={onCellLeave}
          onPlace={onPlace}
          onPickUpPlaced={onPickUpPlaced}
        />
      </motion.div>
    ))}
    </>
  );
  const holdingHint = (
    <div
      className="text-xs text-muted-foreground italic font-serif mt-2 flex items-center justify-center gap-3 flex-wrap"
      style={{ minHeight: "1.75rem", visibility: heldBook ? "visible" : "hidden" }}
    >
      <span>
        {heldBook
          ? `Holding "${heldBook.title}" — ${tapMode ? "tap a shelf spot to place it" : "drag to a shelf, or tap a shelf spot"}${heldBook.rotatable ? " · R or right-click to rotate" : ""}`
          : " "}
      </span>
      {heldBook?.rotatable && (
        <Button
          size="sm"
          variant="outline"
          className="h-7 not-italic font-sans"
          onClick={(e) => {
            e.stopPropagation();
            dispatch({ type: "rotate" });
          }}
          data-testid="button-rotate-held"
        >
          <RotateCw className="w-3.5 h-3.5 mr-1" /> Rotate
        </Button>
      )}
    </div>
  );
  const trayEl = (vertical: boolean) => (
    <BookTray
      vertical={vertical}
      row={!vertical}
      books={state.pending}
      hintNumbers={hintNumbers}
      heldBookId={state.heldId}
      heldRotated={state.heldRotated}
      onBookPointerDown={onTrayPointerDown}
      onRotateBook={onTrayRotate}
      cellSize={cellSize}
      railSide={prefs.trayRailSide}
    />
  );

  // Size of the carried book on the shelves; the drag code reads it via a ref.
  const ghostSize = heldBook
    ? (() => {
        const d = getBookDims(heldBook, state.heldRotated);
        return { w: d.w * cellSize, h: (d.h * cellSize) / LAYERS };
      })()
    : { w: 0, h: 0 };
  ghostSizeRef.current = ghostSize;

  const stars =
    state.status === "won" ? levelStars(level, state, elapsed, tutRan) : 0;
  const nextLevel = levels.find((l) => l.id === level.id + 1);

  return (
    <div
      className="overflow-hidden flex flex-col relative select-none"
      data-game-root
      // Never smaller than the minimum layout; a smaller window scrolls.
      style={{ minWidth: MIN_VIEW_W, height: `max(var(--app-h, 100dvh), ${MIN_VIEW_H}px)` }}
    >
      <GameBackground quote={quoteFor(level.id)} />
      <AmbientDust />

      <div className="relative z-10 flex flex-col flex-1 min-h-0">
        <HUD
          levelId={level.id}
          levelName={level.name}
          moves={state.moves}
          moveLimit={level.constraints?.moveLimit}
          startedAt={state.startedAt}
          finishedAt={state.finishedAt}
          // Stands still while paused, or while asked about another level.
          frozenAt={pausedAt ?? (conflict || tutRan ? state.startedAt : null)}
          onPause={() => {
            audio.click();
            pause();
          }}
        />

        {notice && state.status === "playing" && (
          <div className="absolute left-1/2 -translate-x-1/2 z-30 pointer-events-none" style={{ top: 104 }}>
            <div
              className="font-serif text-sm px-4 py-2 rounded-full text-center max-w-[640px]"
              data-testid="game-notice"
              style={{
                background: "hsl(22 45% 12% / .92)",
                color: "hsl(40 85% 75%)",
                border: "1px solid hsl(38 60% 45%)",
                boxShadow: "0 6px 18px rgba(0,0,0,.55)",
              }}
            >
              {notice}
            </div>
          </div>
        )}

        <main
          className={`flex-1 min-h-0 w-full flex pt-3 ${trayBottom ? "flex-col gap-1" : trayLeft ? "flex-row-reverse gap-4" : "flex-row gap-4"}`}
          style={{ paddingLeft: insets.left, paddingRight: insets.right, paddingBottom: insets.bottom }}
          onClick={() => {
            // The click that ends a tap / drag on a book isn't a cancel.
            if (Date.now() < suppressClickUntil.current) return;
            // Clicking empty space drops a held book (cancel).
            if (state.heldId && !dragging) {
              dispatch({ type: "drop" });
              setHoverCell(null);
            }
            if (state.tool) {
              dispatch({ type: "setTool", tool: null });
              setNotice(null);
            }
          }}
        >
          {/* Shelves fill everything from the quote sign to the books column */}
          <div className="flex-1 min-w-0 min-h-0 flex flex-col">
            <div ref={shelfAreaRef} className="flex-1 min-h-0 flex items-center justify-center">
              <div
                ref={shelvesRef}
                className={`flex justify-center ${inRow ? "flex-row flex-wrap items-center content-center" : "flex-col items-center gap-8"}`}
                style={inRow ? { columnGap: CUPBOARD_GAP, rowGap: 24, maxWidth: "100%" } : undefined}
              >
                {shelvesList}
              </div>
            </div>
            {holdingHint}
          </div>

          {/* Remaining books: a column beside the shelves (left by default,
              right after the quote sign; or on the right, before the lamp),
              or a row laid along the table under the shelves */}
          <div
            className="shrink-0 min-h-0 flex flex-col rounded-2xl transition-shadow"
            style={{
              width: trayBottom ? "100%" : TRAY_COLUMN_W,
              // Books leaving the list only re-lay out this column.
              contain: "layout style",
              boxShadow: dragging && state.lifted
                ? overTray
                  ? "0 0 0 3px hsl(42 90% 60%), 0 0 24px hsl(42 95% 60% / .6)"
                  : "0 0 0 2px hsl(42 70% 55% / .45)"
                : undefined,
            }}
            data-testid="tray-column"
          >
            {trayEl(!trayBottom)}
          </div>
        </main>
      </div>

      <PowerUps
        noBlocks={!state.shelves.some((s) => (s.blockedCells?.length ?? 0) > 0)}
        charges={stock}
        // Lit while a book picked up with Move is still being carried.
        tool={state.lifted ? "move" : state.tool}
        thinking={thinking}
        // Not during the lesson: it shelves the books in a set order.
        disabled={state.status !== "playing" || !!tutStep}
        onHint={onHint}
        onTool={onTool}
        onAd={adsAvailable() ? (kind) => offerPowerUp(kind) : undefined}
      />

      {/* Floating drag ghost */}
      {dragging && heldBook && pointerPos && (
        <div
          ref={ghostRef}
          className="fixed pointer-events-none z-50"
          style={{
            // Moved with a transform on its own GPU layer: following the
            // finger then needs no layout and no repaint of the shadow.
            left: 0,
            top: 0,
            transform: ghostTransform(pointerPos.x, pointerPos.y, grabRef.current.fx * ghostSize.w, grabRef.current.fy * ghostSize.h),
            willChange: "transform",
            opacity: 0.92,
          }}
        >
          {/* Grows from its tray size to its shelf size around the grabbed point.
              Its shadow is a plain box shadow, drawn once: a blur filter here
              was recomputed by the phone's GPU on every frame of the drag. */}
          <div
            className="ghost-grow"
            style={
              {
                boxShadow: "0 8px 16px rgba(0,0,0,.6)",
                transformOrigin: `${grabRef.current.fx * 100}% ${grabRef.current.fy * 100}%`,
                "--ghost-from": grabRef.current.startScale,
                "--ghost-dx": `${grabRef.current.dx}px`,
                "--ghost-dy": `${grabRef.current.dy}px`,
              } as React.CSSProperties
            }
          >
            <Book
              book={heldBook}
              rotated={state.heldRotated}
              cellSize={cellSize}
            />
          </div>
        </div>
      )}

      {/* First-time lesson (lib/tutorial.ts), hidden while a card is open over the board. */}
      {tutStep && state.status === "playing" && !paused && !magicOpen && !outOf && !conflict && (
        <TutorialGuide
          step={tutStep}
          stepNo={tutIdx!}
          total={TUTORIAL_STEPS.length}
          spot={tutSpot}
          note={tutNote}
          onNext={() => {
            audio.click();
            setTutIdx((i) => (i === null ? null : i + 1 < TUTORIAL_STEPS.length ? i + 1 : null));
          }}
          onSkip={() => {
            audio.click();
            setTutorialDone();
            setTutIdx(null);
            setTutNote(null);
          }}
        />
      )}
      {tip && !tutStep && state.status === "playing" && !paused && !magicOpen && !outOf && !conflict && (
        <TutorialGuide
          key={tip.id}
          step={{ kind: "info", title: tip.title, text: tip.text, target: tip.target, button: "Got it" }}
          stepNo={0}
          total={1}
          spot={null}
          note={null}
          onNext={closeTip}
        />
      )}
      {shine && state.status === "won" && <WinShine
          onDone={() => {
            shineEndedRef.current = true;
            setShine(false);
          }}
        />}

      {tutFinish && state.status === "won" && !shine && (
        <TutorialFinish title={TUTORIAL_FINISH.title} text={TUTORIAL_FINISH.text} onDone={() => setTutFinish(false)} />
      )}

      {state.status !== "playing" && !shine && (
        <CompleteOverlay
          status={state.status}
          stars={stars}
          starLost={state.status === "won" && state.poweredUp && !tutRan}
          moves={state.moves}
          elapsed={elapsed}
          reason={state.reason}
          hasNext={!!nextLevel}
          nextHref={nextLevel ? `/play/${nextLevel.id}` : undefined}
          onRestart={() => dispatch({ type: "init", level })}
          booksLeft={state.status === "lost" ? bookCount : undefined}
          coinsEarned={state.status === "won" ? coinsEarned : undefined}
          rewards={state.status === "won" ? rewards : undefined}
        />
      )}

      {state.status === "playing" && bookCount <= 0 && <OutOfBooks />}

      {outOf && state.status === "playing" && (
        <GameDialog title={`Out of ${POWERUP_PLURAL[outOf.kind]}`} testId="out-of-powerup">
          <p className="text-center text-muted-foreground font-serif italic">
            Watch a short ad for one more, or get more in the Shop.
          </p>
          <RewardAdButton
            label={`Watch an ad · +1 ${POWERUP_ONE[outOf.kind]}`}
            onReward={() => {
              grantPowerUps({ [outOf.kind]: 1 });
              closeOutOf();
            }}
            testId="button-ad-powerup"
          />
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={closeOutOf} data-testid="button-outof-close">
              Close
            </Button>
            <Button variant="outline" className="flex-1" onClick={() => setLocation("/shop")}>
              Shop
            </Button>
          </div>
        </GameDialog>
      )}

      {paused && !magicOpen && state.status === "playing" && !conflict && (
        <GameDialog title="Paused" testId="pause-menu">
          <Button size="lg" className="w-full h-14 text-lg" onClick={resume} data-testid="button-resume">
            <Play className="w-5 h-5 mr-2" /> Resume
          </Button>
          <Button
            size="lg"
            variant="outline"
            className="w-full h-14 text-lg"
            onClick={() => {
              // Restarting a level you've started costs a book, like losing it
              // (nothing placed yet: nothing to lose, so it's free).
              if (state.moves > 0) {
                loseBook();
                audio.lose();
              }
              dispatch({ type: "init", level });
              setPaused(false);
              setPausedAt(null);
            }}
            data-testid="button-pause-restart"
          >
            <RefreshCw className="w-5 h-5 mr-2" /> Restart level{state.moves > 0 ? " (lose 1 book)" : ""}
          </Button>
          {/* The Magical Book floats in the card's corner; tap it to skip the level. */}
          <button
            type="button"
            className="absolute -top-7 -right-6 mb-float transition-transform hover:scale-110 active:scale-95"
            style={{ filter: "drop-shadow(0 6px 10px rgba(0,0,0,.55))" }}
            aria-label={`Magical Book: skip this level (${magicCount} owned)`}
            title="Magical Book: skip this level"
            onClick={() => {
              audio.bookOpen();
              setMagicOpen(true);
            }}
            data-testid="button-pause-magic"
          >
            <MagicBookArt size={64} animated={false} />
            <span
              className="absolute -bottom-1 -left-1 rounded-full px-1.5 min-w-[24px] h-6 flex items-center justify-center font-bold text-xs tabular-nums"
              style={{ background: "linear-gradient(180deg, #fbe39a, #c98f2c)", color: "#2a1200", boxShadow: "0 1px 3px rgba(0,0,0,.5)" }}
              aria-hidden
            >
              {magicCount}
            </span>
          </button>
          <Button size="lg" variant="outline" className="w-full h-14 text-lg" onClick={() => setLocation("/")} data-testid="button-pause-menu">
            <Home className="w-5 h-5 mr-2" /> Main menu
          </Button>
        </GameDialog>
      )}

      {magicOpen && state.status === "playing" && !conflict && (
        <GameDialog title="The Magical Book" testId="magic-dialog">
          <div className="flex justify-center mb-float">
            <MagicBookArt size={150} />
          </div>
          {magicCount > 0 ? (
            <>
              <p className="font-serif text-center">
                Open the Magical Book to skip <span className="text-primary">Level {level.id}</span>?
                <span className="block text-sm text-muted-foreground mt-1">
                  {nextLevel ? `Level ${nextLevel.id} unlocks. ` : ""}No stars or coins for a skipped level. You own {magicCount}.
                </span>
              </p>
              <button
                type="button"
                className="w-full h-14 text-lg rounded-md font-bold magic-btn"
                onClick={() => {
                  if (!spendMagicBook(level.id, levels.length)) return;
                  clearSavedGame(level.id);
                  audio.win();
                  setMagicOpen(false);
                  setPaused(false);
                  setPausedAt(null);
                  setLocation(nextLevel ? `/play/${nextLevel.id}` : "/levels");
                }}
                data-testid="button-magic-skip"
              >
                ✦ Use it and skip
              </button>
            </>
          ) : (
            <>
              <p className="font-serif text-center">You don’t own a Magical Book yet.</p>
              <Button size="lg" className="w-full h-14 text-lg" onClick={() => setLocation("/settings")} data-testid="button-magic-buy">
                Go to Settings
              </Button>
            </>
          )}
          <Button
            size="lg"
            variant="outline"
            className="w-full h-12"
            onClick={() => {
              audio.click();
              setMagicOpen(false);
            }}
            data-testid="button-magic-close"
          >
            Back
          </Button>
        </GameDialog>
      )}

      {conflict && (
        <GameDialog title="Unfinished level" testId="unfinished-dialog">
          <p className="font-serif text-center">
            You left <span className="text-primary">Level {conflict.levelId}</span> unfinished.
          </p>
          <Button
            size="lg"
            className="w-full h-14 text-lg"
            onClick={() => setLocation(`/play/${conflict.levelId}`)}
            data-testid="button-continue-saved"
          >
            <Play className="w-5 h-5 mr-2" /> Continue Level {conflict.levelId}
          </Button>
          <Button
            size="lg"
            variant="outline"
            className="w-full h-14 text-lg"
            onClick={() => {
              // Abandoning costs a book, like losing the level.
              clearSavedGame();
              loseBook();
              audio.lose();
              setConflict(null);
              dispatch({ type: "init", level });
            }}
            data-testid="button-abandon-saved"
          >
            <BookX className="w-5 h-5 mr-2" /> Abandon it (lose 1 book)
          </Button>
        </GameDialog>
      )}
    </div>
  );
}
