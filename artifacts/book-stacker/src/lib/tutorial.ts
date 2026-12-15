/**
 * The first-time tutorial: level 1, played step by step with a guide.
 *
 * Steps either explain something (with a "Next" button), or ask the player to
 * shelve one particular book into a glowing spot (its place in the level's
 * known solution, so the lesson can never get stuck). The clock stands still
 * for the whole lesson. Once level 1 is won (or the lesson skipped), level 2
 * and everything after are played alone.
 */

import { loadProgress } from "./storage";

/** The level the lesson is played on. */
export const TUTORIAL_LEVEL = 1;

/** "done" once finished or skipped; "replay" after Replay / starting over as a new player. */
const KEY = "book-stacker-tutorial-v1";

/**
 * The lesson is still to come: asked for again (replay), or a new player who
 * hasn't finished any level yet (players from before the lesson existed, with
 * levels behind them, never get it unasked).
 */
export function tutorialPending(): boolean {
  try {
    const v = localStorage.getItem(KEY);
    if (v === "done") return false;
    if (v === "replay") return true;
    return !Object.values(loadProgress().levels).some((l) => l.completed);
  } catch {
    return false;
  }
}

export function setTutorialDone(): void {
  try {
    localStorage.setItem(KEY, "done");
  } catch {
    /* storage blocked */
  }
}

/** Set once the menu tour reached the Play pointer, so coming back to the menu doesn't repeat it (this device only). */
const TOUR_KEY = "cozy-menu-tour-seen";

/** The tour of the main menu is still to come (before the level 1 lesson). */
export function menuTourPending(): boolean {
  try {
    return tutorialPending() && localStorage.getItem(TOUR_KEY) !== "1";
  } catch {
    return false;
  }
}

export function setMenuTourSeen(): void {
  try {
    localStorage.setItem(TOUR_KEY, "1");
  } catch {
    /* storage blocked */
  }
}

/** "Replay the tutorial" (How to Play) / start over as a new player: the menu tour and level 1 teach again. */
export function resetTutorial(): void {
  try {
    localStorage.removeItem(TOUR_KEY);
    localStorage.setItem(KEY, "replay");
  } catch {
    /* storage blocked */
  }
}

/** What a step points at on the level screen (see components/Tutorial.tsx). */
export type LevelTarget = "cupboard" | "tray" | "powerups" | "clock" | "moves" | "time" | "books" | "pause" | "lamp";

/** What a step points at on the main menu: the room's areas and the counters top right. */
export type MenuTarget =
  | "menu-wallet"
  | "menu-books"
  | "menu-daily"
  | "menu-shop"
  | "menu-decorations"
  | "menu-modes"
  | "menu-library"
  | "menu-how"
  | "menu-settings";

export type TutorialTarget = LevelTarget | MenuTarget;

/**
 * The main menu, before the lesson: a short tour of the room, one area at a
 * time, ending at the Play tablet (MENU_POINTER), which opens level 1.
 * The library line names the level it opens at (filled in by menuTour()).
 */
export function menuTour(libraryLevel: number): TutorialStep[] {
  return [
    {
      kind: "info",
      title: "Welcome to Cozy Corner!",
      text: "This room is your main menu. Every area in it opens a part of the game. Let's take a quick look around.",
      button: "Show me",
    },
    {
      kind: "info",
      target: "menu-wallet",
      title: "Coins and notes",
      text: "Coins and notes you earn from levels and daily gifts. Spend them in the Shop.",
    },
    {
      kind: "info",
      target: "menu-books",
      title: "Play books",
      text: "Your book lives that cost you upon losing and refills over time.",
    },
    {
      kind: "info",
      target: "menu-daily",
      title: "Daily reward",
      text: "The treasure chest holds a free gift every day. Come back daily to keep your streak.",
    },
    {
      kind: "info",
      target: "menu-shop",
      title: "Shop",
      text: "Stock up on power-ups, book lives and more.",
    },
    {
      kind: "info",
      target: "menu-decorations",
      title: "Decorations",
      text: "Decorate your room with all the ornaments you've collected.",
    },
    {
      kind: "info",
      target: "menu-modes",
      title: "Select mode",
      text: "Here you choose what you're in the mood to play.",
    },
    {
      kind: "info",
      target: "menu-library",
      title: "Library",
      text: `Here you can read a variety of classic books and stories. It opens when you finish level ${libraryLevel}.`,
    },
    {
      kind: "info",
      target: "menu-how",
      title: "How to Play",
      text: "The open guidebook explains everything again, whenever you need it.",
    },
    {
      kind: "info",
      target: "menu-settings",
      title: "Settings",
      text: "Personalize your game and manage your account.",
    },
  ];
}

/** The tour's last step: a pointer at the Play tablet, which opens level 1. */
export const MENU_POINTER = { title: "Ready to play?", text: "Tap Play on the tablet to shelve your first books." };

export type TutorialStep =
  | { kind: "info"; title: string; text: string; target?: TutorialTarget; button?: string }
  /** Shelve this book (by id) into its spot from the level's solution. */
  | { kind: "place"; bookId: string; title: string; text: string };

/**
 * Level 1: one cupboard with two cubbies, five books.
 *   Dusk (b5) and Journeys (b3): tall, fill the narrow cubby.
 *   Philosophy (b2, three wide), Chronicles (b4, two wide) and Portraits (b1): the wide cubby.
 */
export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    kind: "info",
    title: "Your first level",
    text: "Let's shelve your first books together. It only takes a minute.",
    button: "Let's go",
  },
  {
    kind: "info",
    target: "cupboard",
    title: "Your cupboard",
    text: "Wooden walls divide it into cubbies. A book must sit fully inside one cubby.",
  },
  {
    kind: "info",
    target: "tray",
    title: "Remaining books",
    text: "These books are waiting for a home. Shelve every one of them to finish the level. The number shows how many are left.",
  },
  {
    kind: "place",
    bookId: "b5",
    title: "Shelve your first book",
    text: "Drag Dusk onto the glowing spot (or tap it, then tap the spot). Tall books like this fill both rows of a cubby.",
  },
  {
    kind: "place",
    bookId: "b3",
    title: "Well done!",
    text: "Journeys is just as tall. Put it beside Dusk to fill this cubby.",
  },
  {
    kind: "info",
    target: "powerups",
    title: "Power-ups",
    text: "Stuck? Hint shows where the next books go. Move lifts a shelved book so you can place it again. Remove block clears a wooden block from a cubby.",
  },
  {
    kind: "info",
    target: "clock",
    title: "Clock and moves",
    text: "Finish quickly for up to 3 stars. Every book you shelve is a move.",
  },
  {
    kind: "info",
    target: "books",
    title: "Play books",
    text: "Losing a level, or leaving one unfinished to play another, costs one play book. They refill over time.",
  },
  {
    kind: "place",
    bookId: "b2",
    title: "Back to shelving",
    text: "Philosophy is wide: it needs three spaces side by side. Drag it onto the glowing spot.",
  },
  {
    kind: "place",
    bookId: "b4",
    title: "Nice!",
    text: "Chronicles takes two spaces. Find its glowing spot.",
  },
  {
    kind: "place",
    bookId: "b1",
    title: "Last one!",
    text: "Drop Portraits into the final gap to finish the level.",
  },
];

/** Shown over the "level complete" card when the lesson is won. */
export const TUTORIAL_FINISH = {
  title: "You did it!",
  text: "That's everything you need to know. Level 2 is all yours. Good luck!",
};
