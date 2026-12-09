import { useEffect, useState } from "react";
import { layoutHeight, layoutWidth } from "./appScale";

/**
 * Smallest window the game is laid out for. On a smaller window the whole
 * page is zoomed out (see lib/appScale) so the layout still has at least
 * this much room; on larger windows it grows as usual, up to its normal
 * maximum sizes.
 */
export const MIN_VIEW_W = 1147;
export const MIN_VIEW_H = 837;

/** Window width in layout px, never less than the minimum layout width. */
export const viewWidth = () => Math.max(layoutWidth(), MIN_VIEW_W);
/** Window height in layout px, never less than the minimum layout height. */
export const viewHeight = () => Math.max(layoutHeight(), MIN_VIEW_H);

/**
 * Size unit of the room's props (lamp, sign, plant…) in px: 1% of the screen
 * height, capped on narrow screens, drawn 1.35× larger (see GameBackground).
 */
export const propScale = () => 1.35 * Math.min(viewHeight() / 100, viewWidth() * 0.0065);

const TOUCH_QUERY = "(pointer: coarse)";

/** True on phones / tablets (finger is the main pointer). */
export function useTouchLayout() {
  const [touch, setTouch] = useState(() => window.matchMedia(TOUCH_QUERY).matches);
  useEffect(() => {
    const mql = window.matchMedia(TOUCH_QUERY);
    const on = () => setTouch(mql.matches);
    mql.addEventListener("change", on);
    return () => mql.removeEventListener("change", on);
  }, []);
  return touch;
}
