/**
 * A short loading screen when opening a level or Decorations. Those pages take
 * a moment to build on slow phones (the screen froze for a fraction of a
 * second); the cover goes up first, the page is built underneath it, and the
 * cover fades away once the page is ready. Leaving a level needs no cover.
 *
 * `useCoveredLocation` gives the location the page switch should show (it
 * lags behind the real one while the cover goes up) and the cover to draw.
 */
import { useLayoutEffect, useState } from "react";
import { flushSync } from "react-dom";
import { useLocation } from "wouter";
import { GameLogo } from "@/components/GameLogo";
import { SlowSpinner } from "@/components/SlowSpinner";
import { GAME_DESIGN, MENU_DESIGN, setDesignSize } from "@/lib/appScale";

/** The puzzle board and Decorations (the same room) need a bigger design window than the menus. */
const sizeFor = (path: string) => (path.startsWith("/play/") || path.startsWith("/decorations") ? GAME_DESIGN : MENU_DESIGN);

/**
 * Shows a page: switches the app's size for it in the same step, so the page
 * being left is never drawn at the next page's size (seen as a zoom on slow phones).
 */
function showAt(path: string, setShown: (p: string) => void) {
  setDesignSize(sizeFor(path));
  // Draw the new page right now, in this same step: left to React's usual
  // timing, a slow phone could paint the old page at the new size first.
  flushSync(() => setShown(path));
}
import { levels } from "@/game/levels";

/** Pages that open behind the cover. */
export const covered = (path: string) => path.startsWith("/play/") || path === "/decorations";
/** Shortest time the cover shows, so it reads as a screen and not a flicker. */
const MIN_MS = 600;
const FADE_MS = 300;

function labelFor(path: string): { title: string; sub: string } {
  if (path === "/decorations") return { title: "Decorations", sub: "Arranging your corner…" };
  const id = Number(path.split("/")[2]);
  const level = levels.find((l) => l.id === id);
  return { title: `Level ${id}`, sub: level?.name ?? "Getting the shelves ready…" };
}

/** Runs `fn` once the browser has drawn the current screen. */
export function afterPaint(fn: () => void) {
  let done = false;
  const go = () => {
    if (done) return;
    done = true;
    fn();
  };
  requestAnimationFrame(() => setTimeout(go, 0));
  // Animation frames pause in the background: don't wait forever.
  setTimeout(go, 150);
}

/** `quick`: any other screen. Nothing shows unless building it runs long; then a spinner fades in. */
export type Cover = { title: string; sub: string; leaving: boolean; quick?: boolean } | null;

export function useCoveredLocation(): [string, Cover] {
  const [location] = useLocation();
  const [shown, setShown] = useState(location);
  const [cover, setCover] = useState<Cover>(null);

  // The first page shown: its size before it's drawn.
  useLayoutEffect(() => {
    setDesignSize(sizeFor(location));
    // Only on the first page; later pages switch size in showAt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useLayoutEffect(() => {
    if (location === shown) return;
    let alive = true;
    if (!covered(location)) {
      // Any other page: put up the (still invisible) wait spinner first, then
      // build the page. On a slow phone the spinner fades in while it builds,
      // instead of the screen just freezing.
      setCover({ title: "", sub: "", leaving: false, quick: true });
      afterPaint(() => {
        if (!alive) return;
        showAt(location, setShown);
        afterPaint(() => alive && setCover((c) => (c?.quick ? null : c)));
      });
      return () => {
        alive = false;
      };
    }
    const t0 = performance.now();
    setCover({ ...labelFor(location), leaving: false });
    // Cover first, then build the page under it, then let the page settle.
    afterPaint(() => {
      if (!alive) return;
      showAt(location, setShown);
      afterPaint(() => {
        if (!alive) return;
        setTimeout(() => {
          if (!alive) return;
          setCover((c) => c && { ...c, leaving: true });
          setTimeout(() => alive && setCover(null), FADE_MS);
        }, Math.max(0, MIN_MS - (performance.now() - t0)));
      });
    });
    return () => {
      alive = false;
    };
    // `shown` is left out on purpose: only a new location starts a cover.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location]);

  return [shown, cover];
}

export function PageCover({ cover }: { cover: Cover }) {
  if (!cover) return null;
  if (cover.quick) {
    // Catches taps during the switch, so a second tap can't open something else.
    return (
      <div className="fixed inset-0 z-[70]" data-testid="page-wait">
        <SlowSpinner size={44} delayMs={350} />
      </div>
    );
  }
  return (
    <div
      className="fixed inset-0 z-[70] flex flex-col items-center justify-center px-4"
      style={{
        // Plain painted background (no photo, no blur): cheap to draw at once.
        background: "radial-gradient(ellipse at 50% 40%, #4a2a14 0%, #2a1709 55%, #160c05 100%)",
        opacity: cover.leaving ? 0 : 1,
        transition: `opacity ${FADE_MS}ms ease`,
        pointerEvents: cover.leaving ? "none" : "auto",
        // Sized to the screen height (vh), not in pixels: the game switches to
        // its own screen size while the cover is up, and pixel sizes made the
        // emblem, title and bar shrink partway through.
        gap: "1.33vh",
      }}
      role="status"
      aria-label={`Loading ${cover.title}`}
      data-testid="page-cover"
    >
      <div className="logo-still cover-logo" style={{ width: "12vh" }}>
        <GameLogo size={72} />
      </div>
      <div className="welcome-title text-center" style={{ fontSize: "6vh", lineHeight: 1.1 }}>
        {cover.title}
      </div>
      <p className="font-serif text-amber-50/85 text-center" style={{ fontSize: "2.35vh", marginTop: "-0.67vh" }}>
        {cover.sub}
      </p>
      <div
        className="rounded-full bg-black/45 border border-amber-200/40 overflow-hidden"
        style={{ width: "32vh", maxWidth: "70vw", height: "1.67vh", marginTop: "1.33vh" }}
      >
        <div className="loading-fill h-full w-full rounded-full" />
      </div>
    </div>
  );
}
