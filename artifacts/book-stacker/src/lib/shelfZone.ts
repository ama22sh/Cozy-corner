/**
 * Where the bookshelves are on screen, for the Decorations page: decorations
 * may never sit over the shelves.
 *
 * - shelfArea(): the box the game lays its shelves out in (pages/Game.tsx
 *   records it each time a level is laid out; saved as fractions of the
 *   screen so it fits any size, mirrored when the books column changes side).
 * - shelfZone(): the biggest bookcase any level actually draws in that box,
 *   worked out with the game's own sizing rules (shelvesSize below). Only
 *   this is off limits, so the free room around it (e.g. the desk below the
 *   shelves) can be decorated.
 */
import { loadProgress } from "./storage";
import { isForest } from "./skin";
import { forestCrownLift } from "@/components/ForestDecor";
import { viewHeight, viewWidth } from "./viewport";
import { levels } from "@/game/levels";
import type { Level, ShelfData } from "@/game/types";

// v2: measured against the game's layout size (v1 used the window size).
const KEY = "book-stacker-shelf-zone-v2";

type TraySide = "left" | "right" | "bottom";
/** `trayLeft` is from saves made before the books could lie on the table. */
type Saved = { l: number; t: number; r: number; b: number; side?: TraySide; trayLeft?: boolean };
/** Height of the books row along the table (header + wooden box; components/BookTray ROW_HEIGHT), plus the hint line above it. */
const TABLE_TRAY_H = 200;
const HINT_H = 36;
export type Zone = { left: number; top: number; right: number; bottom: number };

// Fractions of the game's layout size (never smaller than its minimum), which the
// game page and the Decorations page share; rects are taken at the page's top.
export function saveShelfZone(rect: DOMRect, side: TraySide) {
  const vw = viewWidth();
  const vh = viewHeight();
  const top = rect.top + window.scrollY;
  const left = rect.left + window.scrollX;
  if (!vw || !vh || rect.width < 50 || rect.height < 50) return;
  const s: Saved = { l: left / vw, t: top / vh, r: (left + rect.width) / vw, b: (top + rect.height) / vh, side };
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}

/**
 * The game's shelf area on this screen, in px. Without a saved one (no level
 * played yet on this device) it is estimated from the game's layout: the HUD
 * on top, the books column (300px) on its side, and the room the wall props keep.
 */
export function shelfArea(): Zone {
  const vw = viewWidth();
  const vh = viewHeight();
  const side = loadProgress().settings.traySide;
  const trayLeft = side === "left";
  let s: Saved | null = null;
  try {
    s = JSON.parse(localStorage.getItem(KEY) ?? "null");
  } catch {
    s = null;
  }
  const savedSide: TraySide | null = s ? (s.side ?? (s.trayLeft ? "left" : "right")) : null;
  // A save from the other kind of layout (column vs table) doesn't fit: estimate instead.
  if (s && typeof s.l === "number" && savedSide && (savedSide === "bottom") === (side === "bottom")) {
    const mirror = savedSide !== side;
    const l = mirror ? 1 - s.r : s.l;
    const r = mirror ? 1 - s.l : s.r;
    return { left: l * vw, top: s.t * vh, right: r * vw, bottom: s.b * vh };
  }
  // Estimate (same sizes as Game.tsx useSideInsets / TRAY_COLUMN_W).
  const p = 1.35 * Math.min(vh / 100, vw * 0.0065);
  const sideL = (2.12 + 17 * 0.65) * p + 14;
  const sideR = (1.5 + 15) * p + 6;
  const tray = 300 + 16;
  if (side === "bottom") {
    return {
      left: sideL,
      top: Math.min(84, vh * 0.16),
      right: vw - sideR,
      bottom: vh - (26 / 1.35) * p * 0.1 - TABLE_TRAY_H - HINT_H,
    };
  }
  return {
    left: sideL + (trayLeft ? tray : 0),
    top: Math.min(84, vh * 0.16),
    right: vw - sideR - (trayLeft ? 0 : tray),
    bottom: vh - (26 / 1.35) * p * 0.1,
  };
}

/* ── The game's shelf sizing (pages/Game.tsx calcTouch + its fit loop, components/Shelf.tsx) ── */

const LAYERS = 3;
const MAX_CELL = 150;
const CUPBOARD_GAP = 22;
const ROW_GAP = 24; // between wrapped lines of cupboards
const COL_GAP = 32; // stacked cupboards (gap-8)

const shownRows = (s: ShelfData) => Math.min(s.height / LAYERS, s.visibleRows ?? s.height / LAYERS);

/** One cupboard's outer size at a cell size (columns, crown, base included). */
function cupboardSize(s: ShelfData, cell: number) {
  const trim = Math.max(16, Math.min(26, Math.round(cell * 0.42)));
  const crownH = Math.max(46, Math.min(80, Math.round(cell * 1.15)));
  const pad = 6;
  const baseH = 14;
  // +6: the strip under the base (measured against the game: exact width, height within 1px).
  // Forest Green's taller crown arch has room reserved above the cupboard.
  const lift = isForest() ? forestCrownLift(crownH) : 0;
  return { w: s.width * cell + 2 * (trim + pad), h: lift + crownH + shownRows(s) * cell + 2 * pad + baseH + 6 };
}

/** Size of a level's shelves, laid out in a W×H area the way the game does it. */
export function shelvesSize(level: Level, W: number, H: number): { w: number; h: number } {
  const shelves = level.shelves;
  const n = shelves.length;
  const sideBySide = n > 1 && shelves.every((s) => !!s.compartments);
  const tallest = Math.max(...shelves.map(shownRows));
  const sumW = shelves.reduce((a, s) => a + s.width, 0);
  let rowCell = 0;
  for (let lines = 1; lines <= Math.min(n, 3); lines++) {
    const perLine = Math.ceil(n / lines);
    const c = Math.min(
      (W - perLine * 74 - (perLine - 1) * CUPBOARD_GAP) / ((sumW / lines) * (lines > 1 ? 1.15 : 1)),
      (H - 40 - (lines - 1) * (24 + 60)) / (lines * (tallest + 1.2)),
    );
    rowCell = Math.max(rowCell, c);
  }
  const colCell = Math.min(
    (W - 90) / Math.max(...shelves.map((s) => s.width)),
    (H - 40 - (n - 1) * 32 - n * 60) / shelves.reduce((a, s) => a + shownRows(s) + 1.2, 0),
  );
  const inRow = n > 1 && (sideBySide || rowCell >= colCell);

  const layout = (cell: number) => {
    const sizes = shelves.map((s) => cupboardSize(s, cell));
    if (!inRow) {
      return { w: Math.max(...sizes.map((z) => z.w)), h: sizes.reduce((a, z) => a + z.h, 0) + COL_GAP * (n - 1) };
    }
    // Side by side, wrapping onto new lines when a line is full.
    const lines: { w: number; h: number }[] = [];
    for (const z of sizes) {
      const line = lines[lines.length - 1];
      if (line && line.w + CUPBOARD_GAP + z.w <= W) {
        line.w += CUPBOARD_GAP + z.w;
        line.h = Math.max(line.h, z.h);
      } else lines.push({ ...z });
    }
    return { w: Math.max(...lines.map((l) => l.w)), h: lines.reduce((a, l) => a + l.h, 0) + ROW_GAP * (lines.length - 1) };
  };

  // The first guess, then shrink until it fits (as the game's layout effect does).
  let cell = Math.floor(Math.max(28, Math.min(MAX_CELL, inRow ? rowCell : colCell)));
  let size = layout(cell);
  for (let i = 0; i < 60; i++) {
    const fit = Math.min(W / Math.max(1, size.w), H / Math.max(1, size.h));
    if (fit >= 0.995 || cell <= 28) break;
    cell = Math.max(28, Math.min(cell - 1, Math.floor(cell * fit)));
    size = layout(cell);
  }
  return { w: Math.min(size.w, W), h: Math.min(size.h, H) };
}

/**
 * Every bookcase shape the levels draw on this screen, centred in the shelf
 * area like the game centres them (with a little margin for the crown and
 * shadows). Together they are the space decorations must stay out of: e.g. a
 * wide, low box for most levels plus a narrow, tall one for the tall
 * cupboards, so the desk beside the narrow part stays free. Shapes inside a
 * bigger one are dropped.
 */
export function shelfZones(area: Zone = shelfArea()): Zone[] {
  const W = area.right - area.left;
  const H = area.bottom - area.top;
  const margin = 8;
  const cx = (area.left + area.right) / 2;
  const cy = (area.top + area.bottom) / 2;
  const boxes = levels.map((level) => {
    const { w, h } = shelvesSize(level, W, H);
    return {
      left: Math.max(area.left, cx - w / 2 - margin),
      top: Math.max(area.top - margin, cy - h / 2 - margin),
      right: Math.min(area.right, cx + w / 2 + margin),
      bottom: Math.min(area.bottom, cy + h / 2 + margin),
    };
  });
  const inside = (a: Zone, b: Zone) => a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom;
  let shapes = boxes.filter((b, i) => !boxes.some((o, j) => j !== i && inside(b, o) && (!inside(o, b) || j < i)));
  // Near-identical shapes (their joint outline barely bigger than both) become one, so
  // the outline reads as a few clear boxes rather than many almost-overlapping ones.
  const sizeOf = (z: Zone) => (z.right - z.left) * (z.bottom - z.top);
  const join = (a: Zone, b: Zone): Zone => ({ left: Math.min(a.left, b.left), top: Math.min(a.top, b.top), right: Math.max(a.right, b.right), bottom: Math.max(a.bottom, b.bottom) });
  for (let merged = true; merged; ) {
    merged = false;
    for (let i = 0; i < shapes.length && !merged; i++)
      for (let j = i + 1; j < shapes.length && !merged; j++) {
        const both = join(shapes[i], shapes[j]);
        if (sizeOf(both) <= 1.15 * Math.max(sizeOf(shapes[i]), sizeOf(shapes[j]))) {
          shapes = [...shapes.filter((_, k) => k !== i && k !== j), both];
          merged = true;
        }
      }
  }
  return shapes;
}

/** The books column beside the shelf area: props there are hidden behind it during play. */
export function trayZone(area: Zone = shelfArea()): Zone {
  const side = loadProgress().settings.traySide;
  if (side === "bottom") {
    const top = area.bottom + HINT_H;
    return { left: area.left, top, right: area.right, bottom: top + TABLE_TRAY_H };
  }
  const w = 300;
  return side === "left"
    ? { left: area.left - 16 - w, top: area.top, right: area.left - 16, bottom: area.bottom }
    : { left: area.right + 16, top: area.top, right: area.right + 16 + w, bottom: area.bottom };
}

/** How much a rectangle overlaps any of the zones (0 when it is clear of them all). */
export function overlapWithAll(zones: Zone[], r: Zone): number {
  return zones.reduce((a, z) => a + overlapWith(z, r), 0);
}

/** Overlap area of a rectangle with the zone (0 when they don't touch). */
export function overlapWith(z: Zone, r: { left: number; top: number; right: number; bottom: number }): number {
  const w = Math.min(z.right, r.right) - Math.max(z.left, r.left);
  const h = Math.min(z.bottom, r.bottom) - Math.max(z.top, r.top);
  return w > 0 && h > 0 ? w * h : 0;
}
