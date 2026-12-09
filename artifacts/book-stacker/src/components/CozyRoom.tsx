/**
 * Cozy reading room background — uses real painted images.
 * Default: daytime. Clicking the window toggles day ↔ night
 * with a crossfade animation, a flash overlay, and a time-of-day
 * sound effect from the audio engine.
 *
 * The TimeContext at app level owns the isNight flag so every page
 * shares the same state.
 */
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { CSSProperties } from "react";
import { useTime } from "@/lib/TimeContext";

/**
 * Aspect ratio of the painted room (menu_day.png / menu_night.png are 1672×941,
 * about 16:9). menu_night.png is pre-warped so every object sits exactly where
 * it is in menu_day.png, so the two crossfade without shifting.
 */
const SCENE_RATIO = 1672 / 941;

/**
 * Box the paintings are drawn in: covers the screen like `object-cover`
 * (anchored left, centred vertically) but keeps the painting's exact aspect
 * ratio, so percentages inside it map to fixed spots in the painting.
 */
export const SCENE_BOX: CSSProperties = {
  position: "absolute",
  left: 0,
  top: "50%",
  width: `max(var(--app-w, 100vw), calc(var(--app-h, 100vh) * ${SCENE_RATIO}))`,
  aspectRatio: `${SCENE_RATIO}`,
  transform: "translateY(-50%)",
};


/**
 * The window (outer edge of its wooden frame) in painting %, measured from the
 * pixels of menu_day.png (1672×941): x 365–660, y 42–493. Its top is a
 * semicircle (radius ≈148 px = 50% of the width, 32.8% of the height); the
 * bottom corners are square. menu_night.png is aligned to the same spot.
 */
export const WINDOW_RECT = {
  left: "21.830%",
  top: "4.463%",
  width: "17.644%",
  height: "47.928%",
  borderRadius: "50% 50% 0 0 / 32.8% 32.8% 0 0",
} as const;

/**
 * The glass inside the frame, as insets of WINDOW_RECT (x 389–641, y 65–471
 * in the painting; semicircular top, radius ≈126 px). Effects that should
 * only light the glass (not the wooden frame) use this.
 */
export const GLASS_INSET = {
  left: "8.14%",
  right: "6.44%",
  top: "5.10%",
  bottom: "4.88%",
  borderRadius: "50% 50% 0 0 / 31% 31% 0 0",
} as const;

export function CozyRoom() {
  const { isNight, transitioning } = useTime();
  const [flashVisible, setFlashVisible] = useState(false);

  // Trigger flash when transitioning starts
  useEffect(() => {
    if (!transitioning) return;
    setFlashVisible(true);
    const t = setTimeout(() => setFlashVisible(false), 800);
    return () => clearTimeout(t);
  }, [transitioning]);

  return (
    <div
      aria-hidden
      className="fixed inset-0 z-0 overflow-hidden"
    >
      {/* ── Background images (crossfade) ─────────────────────── */}
      {/* Both paintings share one box with the painting's exact aspect
          ratio, so they line up and nothing shifts when toggling. */}
      <div style={SCENE_BOX}>
        <img
          src={`${import.meta.env.BASE_URL}menu_day.png`}
          alt=""
          className="absolute inset-0 w-full h-full transition-opacity duration-[1200ms] pointer-events-none select-none"
          style={{ opacity: isNight ? 0 : 1 }}
          aria-hidden
          draggable={false}
        />
        <img
          src={`${import.meta.env.BASE_URL}menu_night.png`}
          alt=""
          className="absolute inset-0 w-full h-full transition-opacity duration-[1200ms] pointer-events-none select-none"
          style={{ opacity: isNight ? 1 : 0 }}
          aria-hidden
          draggable={false}
        />
      </div>

      {/* ── Overall tint overlay — slightly dims the scene ──────── */}
      <div
        className="absolute inset-0 transition-all duration-[1200ms]"
        style={{
          background: isNight
            ? "linear-gradient(180deg, rgba(10,5,30,0.45) 0%, rgba(10,5,30,0.25) 100%)"
            : "linear-gradient(180deg, rgba(255,245,220,0.08) 0%, rgba(200,160,80,0.06) 100%)",
        }}
      />

      {/* ── Night: twinkling stars layer ────────────────────────── */}
      <AnimatePresence>
        {isNight && (
          <motion.div
            key="stars"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.2 }}
            style={{ ...SCENE_BOX, pointerEvents: "none" }}
          >
            <div
              className="absolute overflow-hidden"
              style={{ ...WINDOW_RECT, height: "20%" }}
            >
            {STARS.map((s, i) => (
              <span
                key={i}
                className="absolute rounded-full bg-white"
                style={{
                  left: s.x + "%",
                  top: s.y + "%",
                  width: s.r + "px",
                  height: s.r + "px",
                  opacity: 0,
                  animation: `twinkle ${s.dur}s ease-in-out ${s.delay}s infinite`,
                }}
              />
            ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Transition flash overlay ─────────────────────────────── */}
      <AnimatePresence>
        {flashVisible && (
          <motion.div
            key="flash"
            initial={{ opacity: 0 }}
            animate={{ opacity: isNight ? 0.55 : 0.35 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
            className="absolute inset-0"
            style={{
              background: isNight
                ? "radial-gradient(ellipse at 22% 35%, rgba(180,200,255,0.7), rgba(10,10,60,0.6) 70%)"
                : "radial-gradient(ellipse at 22% 35%, rgba(255,240,180,0.9), rgba(255,200,60,0.3) 70%)",
              pointerEvents: "none",
            }}
          />
        )}
      </AnimatePresence>

    </div>
  );
}

// ── Pre-generated star positions ─────────────────────────────────────────────
// Stars sit in the sky part of the window, in % of that area.
const STARS = Array.from({ length: 16 }, (_, i) => ({
  x: 8 + Math.abs(Math.sin(i * 2.37) * 84),
  y: 6 + Math.abs(Math.cos(i * 1.77) * 88),
  r: 0.8 + Math.abs(Math.sin(i * 0.93)) * 1.4,
  dur: 1.6 + (i % 4) * 0.5,
  delay: (i * 0.31) % 2.5,
}));
