/**
 * Whole-app scaling for phones and tablets (landscape).
 *
 * Every screen is laid out for a minimum "design" window. On a touch device
 * whose screen is smaller, we widen the layout viewport through the
 * <meta name="viewport"> tag, and the browser zooms the page out to fit. The
 * layout is then exactly the one you get on a big screen — same breakpoints,
 * nothing squashed, overlapped or pushed off screen — just drawn smaller.
 *
 * Because the browser itself does the scaling, CSS px, vh/vw, media queries,
 * pointer coordinates and getBoundingClientRect all stay consistent, so no
 * component needs to know about it. `--app-w` / `--app-h` hold the window
 * size in CSS px for code that prefers variables over vw / vh.
 *
 * Desktop browsers ignore the viewport tag, so desktop behaves as before.
 */

export type DesignSize = { w: number; h: number };

/** Menus, readers, kids pages, etc. */
export const MENU_DESIGN: DesignSize = { w: 820, h: 600 };
/** The puzzle board needs more room (matches lib/viewport MIN_VIEW_*). */
export const GAME_DESIGN: DesignSize = { w: 1147, h: 837 };

const DEFAULT_VIEWPORT =
  "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover";

let design: DesignSize = MENU_DESIGN;


/** Window size in CSS px. */
export const layoutWidth = () => window.innerWidth;
export const layoutHeight = () => window.innerHeight;

/** Phones / tablets: the main pointer is a finger. */
const isTouchDevice = () => window.matchMedia("(pointer: coarse)").matches;

/** Width of the device screen in CSS px, in the current orientation. */
function deviceWidth() {
  const a = window.screen.width;
  const b = window.screen.height;
  const landscape = window.matchMedia("(orientation: landscape)").matches;
  return landscape ? Math.max(a, b) : Math.min(a, b);
}

function viewportMeta() {
  let meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = "viewport";
    document.head.appendChild(meta);
  }
  return meta;
}

function apply() {
  if (isTouchDevice()) {
    // The window's aspect ratio doesn't depend on the layout width, so we can
    // read it from the current window whatever width is set right now.
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    const dw = deviceWidth();
    const width = Math.ceil(Math.max(dw, design.w, design.h * aspect));
    // Upright phones only see the "rotate your phone" card: keep it full size.
    const portrait = window.matchMedia("(orientation: portrait)").matches;
    const content =
      portrait || width <= dw + 1
        ? DEFAULT_VIEWPORT
        : `width=${width}, user-scalable=no, viewport-fit=cover`;
    const meta = viewportMeta();
    if (meta.content !== content) meta.content = content;
  }
  const root = document.documentElement;
  root.style.setProperty("--app-w", `${window.innerWidth}px`);
  root.style.setProperty("--app-h", `${window.innerHeight}px`);
}

/** Pick the design size for the current screen and rescale if needed. */
export function setDesignSize(next: DesignSize) {
  if (next.w === design.w && next.h === design.h) return;
  design = next;
  apply();
  // Let the browser settle on the new viewport, then refresh the size
  // variables and let components re-measure.
  requestAnimationFrame(() => {
    apply();
    window.dispatchEvent(new Event("resize"));
  });
}

let installed = false;
export function installAppScale() {
  if (installed) return;
  installed = true;
  apply();
  const onResize = () => apply();
  // Capture phase so the variables are fresh before components re-measure.
  window.addEventListener("resize", onResize, true);
  window.addEventListener("orientationchange", () => setTimeout(apply, 250));
}
