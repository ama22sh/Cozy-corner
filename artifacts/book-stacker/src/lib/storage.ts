const KEY = "book-stacker-progress-v1";

/**
 * Testing switch: open every level regardless of progress. On everywhere
 * except Play Store builds (mobile: npm run sync-game -- --release).
 */
export const UNLOCK_ALL_LEVELS = import.meta.env.VITE_RELEASE !== "1";

export type LevelResult = {
  stars: number;
  bestMoves: number;
  bestTime: number;
  completed: boolean;
};

export type ProgressState = {
  levels: Record<number, LevelResult>;
  highestUnlocked: number;
  settings: {
    /** Colour skin for menus and levels (see lib/skin.ts, skins.css). */
    skin: "classic" | "ocean" | "forest" | "pink";
    /** Sound effects on/off. */
    sound: boolean;
    /** Background music on/off, which track, and the two volume sliders (0–1). */
    music: boolean;
    musicTrack: "coffee" | "cozy" | "fog";
    musicVolume: number;
    sfxVolume: number;
    /** Where the remaining books go: a column on the left or right, or a row along the table under the shelves. */
    traySide: "left" | "right" | "bottom";
    /** Side of the "Remaining books" column its scrollbar sits on. */
    trayRailSide: "left" | "right";
    /** How books go on shelves: drag them, or tap a book then tap a spot. */
    placeMode: "drag" | "tap";
    /** Tap mode: show a faded preview of the picked book on a free spot. */
    tapPreview: boolean;
    /** Home screen: the old button menu instead of the painted room menu. */
    classicMenu: boolean;
  };
};

const DEFAULT: ProgressState = {
  levels: {},
  highestUnlocked: 1,
  settings: {
    skin: "classic",
    sound: true,
    music: true,
    musicTrack: "coffee",
    musicVolume: 0.7,
    sfxVolume: 0.7,
    traySide: "left", trayRailSide: "left", placeMode: "drag", tapPreview: true, classicMenu: false },
};

/** Old saves carry a "theme" (light/dark) key from the removed light mode: drop it. */
function withoutTheme(s: ProgressState["settings"] & { theme?: unknown }): ProgressState["settings"] {
  const { theme: _removed, ...rest } = s;
  void _removed;
  return rest;
}

/** A saved music track that is no longer in the game (e.g. the old "reading") goes back to the first one. */
const MUSIC_IDS = ["coffee", "cozy", "fog"] as const;
function knownTrack<T extends { musicTrack: string }>(settings: T): T {
  return (MUSIC_IDS as readonly string[]).includes(settings.musicTrack) ? settings : { ...settings, musicTrack: "coffee" };
}

export function loadProgress(): ProgressState {
  try {
    const raw = localStorage.getItem(KEY);
    // Fresh copy: callers mutate the result (updateSettings), DEFAULT must stay intact.
    if (!raw) return { ...DEFAULT, settings: { ...DEFAULT.settings }, levels: {} };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT,
      ...parsed,
      settings: knownTrack(withoutTheme({
        ...DEFAULT.settings,
        // Older saves had one "sound" switch for everything: music follows it.
        music: parsed.settings?.sound ?? true,
        ...(parsed.settings || {}),
      })),
      levels: { ...(parsed.levels || {}) },
    };
  } catch {
    return { ...DEFAULT, settings: { ...DEFAULT.settings }, levels: {} };
  }
}

export function saveProgress(state: ProgressState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* ignore */
  }
}

export function recordLevelResult(
  levelId: number,
  result: LevelResult,
  totalLevels: number,
): ProgressState {
  const state = loadProgress();
  const prev = state.levels[levelId];
  const merged: LevelResult = prev
    ? {
        stars: Math.max(prev.stars, result.stars),
        bestMoves: Math.min(prev.bestMoves, result.bestMoves),
        bestTime: Math.min(prev.bestTime, result.bestTime),
        completed: true,
      }
    : result;
  state.levels[levelId] = merged;
  state.highestUnlocked = Math.max(
    state.highestUnlocked,
    Math.min(levelId + 1, totalLevels),
  );
  saveProgress(state);
  return state;
}

export function updateSettings(
  settings: Partial<ProgressState["settings"]>,
): ProgressState {
  const state = loadProgress();
  state.settings = { ...state.settings, ...settings };
  saveProgress(state);
  return state;
}

export function resetProgress(): ProgressState {
  const state = loadProgress();
  const reset: ProgressState = {
    ...DEFAULT,
    settings: state.settings,
  };
  saveProgress(reset);
  return reset;
}
