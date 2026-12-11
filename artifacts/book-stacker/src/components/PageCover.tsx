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
import { useLocation } from "wouter";
import { GameLogo } from "@/components/GameLogo";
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

export type Cover = { title: string; sub: string; leaving: boolean } | null;

export function useCoveredLocation(): [string, Cover] {
  const [location] = useLocation();
  const [shown, setShown] = useState(location);
  const [cover, setCover] = useState<Cover>(null);

  useLayoutEffect(() => {
    if (location === shown) return;
    if (!covered(location)) {
      // Leaving a level (or any other page): straight there.
      setShown(location);
      setCover(null);
      return;
    }
    let alive = true;
    const t0 = performance.now();
    setCover({ ...labelFor(location), leaving: false });
    // Cover first, then build the page under it, then let the page settle.
    afterPaint(() => {
      if (!alive) return;
      setShown(location);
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
