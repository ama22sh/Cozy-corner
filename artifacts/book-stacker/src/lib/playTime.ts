/**
 * Total time spent playing levels (Settings → Profile → Statistics).
 * Counts only while a level is in play, on screen and not paused; saved under a
 * "book-stacker-" key so the cloud save carries it like the rest of progress.
 */
import { useEffect } from "react";

const KEY = "book-stacker-play-time";

/** Seconds played so far. */
export function playSeconds(): number {
  try {
    const n = Number(localStorage.getItem(KEY));
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

function addSeconds(s: number) {
  if (s <= 0) return;
  try {
    localStorage.setItem(KEY, String(Math.round(playSeconds() + s)));
  } catch {
    /* storage full or blocked: skip */
  }
}

/** "3h 25m", "12m", "45s". */
export function formatPlayTime(total: number): string {
  const s = Math.floor(total);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h.toLocaleString()}h ${m}m`;
  if (m > 0) return `${m}m`;
  return `${s}s`;
}

/** Adds play time while `active`: saved every 15 s, when hidden, and when it stops. */
export function usePlayTime(active: boolean) {
  useEffect(() => {
    if (!active) return;
    let since = document.hidden ? 0 : Date.now();
    const flush = () => {
      if (since) addSeconds((Date.now() - since) / 1000);
      since = document.hidden ? 0 : Date.now();
    };
    const id = window.setInterval(flush, 15000);
    document.addEventListener("visibilitychange", flush);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", flush);
      flush();
    };
  }, [active]);
}
