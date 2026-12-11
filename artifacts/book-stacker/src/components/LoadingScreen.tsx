/**
 * Shown after the welcome screen and at every launch, before the main menu:
 * the golden book emblem, the game's name, a filling progress bar and cozy
 * little "getting ready" lines. It waits for the room painting to load (at
 * least ~2 s, at most ~6 s), then fades out.
 */
import { useEffect, useState } from "react";
import { GameLogo } from "@/components/GameLogo";
import { DayRoomBackdrop } from "@/pages/Welcome";

const ROOM = `${import.meta.env.BASE_URL}menu_room_day.png`;
const MIN_MS = 2200;
const MAX_WAIT_MS = 6000;
const LINES = ["Brewing a pot of tea…", "Dusting the shelves…", "Lighting the lamps…", "Fluffing the cushions…", "Opening the curtains…"];

export function LoadingScreen({ onDone }: { onDone: () => void }) {
  const [progress, setProgress] = useState(0);
  const [line, setLine] = useState(0);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    let alive = true;
    let roomReady = false;
    const img = new Image();
    img.onload = img.onerror = () => {
      roomReady = true;
    };
    img.src = ROOM;
    const giveUp = setTimeout(() => (roomReady = true), MAX_WAIT_MS);
    const lines = setInterval(() => setLine((n) => (n + 1) % LINES.length), 900);
    // A plain timer (not animation frames, which pause in the background).
    const t0 = Date.now();
    let done = false;
    const timer = setInterval(() => {
      if (!alive || done) return;
      let v = Math.min(1, (Date.now() - t0) / MIN_MS);
      if (!roomReady) v = Math.min(v, 0.92);
      setProgress(v);
      if (v >= 1) {
        done = true;
        setLeaving(true);
        setTimeout(() => alive && onDone(), 450);
      }
    }, 50);
    return () => {
      alive = false;
      clearInterval(timer);
      clearTimeout(giveUp);
      clearInterval(lines);
    };
  }, [onDone]);

  return (
    <div
      className={`fixed inset-0 z-50 overflow-hidden transition-opacity duration-500 ${leaving ? "opacity-0" : "opacity-100"}`}
      role="status"
      aria-label="Loading"
      data-testid="loading-screen"
    >
      <DayRoomBackdrop blur />
      <div className="relative h-full flex flex-col items-center justify-center gap-2 px-4">
        <div className="logo-still">
          <GameLogo size={96} />
        </div>
        <div className="welcome-title text-4xl sm:text-5xl text-center">Cozy Corner</div>
        <div className="mt-2 w-64 max-w-[80vw] h-3 rounded-full bg-black/45 border border-amber-200/50 overflow-hidden shadow-inner">
          <div
            className="loading-fill h-full rounded-full"
            style={{ width: `${Math.round(progress * 100)}%` }}
            data-testid="loading-bar"
          />
        </div>
        <p className="font-serif text-sm text-amber-50/90 h-5 drop-shadow" key={line}>
          <span className="loading-line">{LINES[line]}</span>
        </p>
      </div>
    </div>
  );
}
