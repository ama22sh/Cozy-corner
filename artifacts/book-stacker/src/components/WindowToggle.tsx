/**
 * Transparent fixed-position button overlaid on the painted window.
 * Rendered at the App level (z-40) so it sits above all page content.
 * Hidden on Kids routes which have their own opaque background.
 */
import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useLocation } from "wouter";
import { useTime } from "@/lib/TimeContext";
import { audio } from "@/lib/audio";
import { Sun, Moon } from "lucide-react";
import { GLASS_INSET, SCENE_BOX, WINDOW_RECT } from "@/components/CozyRoom";

export function WindowToggle() {
  const { isNight, toggle } = useTime();
  const [location] = useLocation();
  const cooldown = useRef(false);
  const [tooltip, setTooltip] = useState(false);
  const [hovered, setHovered] = useState(false);

  // Show tooltip hint briefly on mount
  useEffect(() => {
    const t = setTimeout(() => setTooltip(true), 800);
    const t2 = setTimeout(() => setTooltip(false), 4800);
    return () => {
      clearTimeout(t);
      clearTimeout(t2);
    };
  }, []);

  // All hooks called — now safe to conditionally return
  if (location.startsWith("/kids")) return null;

  const handleClick = () => {
    if (cooldown.current) return;
    cooldown.current = true;
    const toNight = !isNight;
    audio.timeToggle(toNight);
    toggle();
    setTimeout(() => {
      cooldown.current = false;
    }, 1800);
  };

  return (
    <>
      {/* ── The clickable window zone ───────────────────────────── */}
      {/* Same box as the painting, so the button sits exactly on the window. */}
      <div
        className="fixed inset-0 overflow-hidden"
        style={{ zIndex: 40, pointerEvents: "none" }}
      >
      <div style={SCENE_BOX}>
      <button
        onClick={handleClick}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        aria-label={isNight ? "Switch to daytime" : "Switch to nighttime"}
        data-testid="window-toggle"
        data-no-click-sound="1"
        style={{
          position: "absolute",
          ...WINDOW_RECT,
          pointerEvents: "auto",
          overflow: "hidden",
          cursor: "pointer",
          background: "transparent",
          border: "none",
          padding: 0,
        }}
      >
        {/* Pulsing window glow: on the glass only, never on the wooden frame */}
        <motion.div
          className="absolute pointer-events-none"
          style={GLASS_INSET}
          animate={{
            boxShadow: hovered
              ? isNight
                ? "inset 0 0 30px 8px rgba(180,200,255,0.28)"
                : "inset 0 0 30px 8px rgba(255,240,120,0.22)"
              : [
                  "inset 0 0 0px 0px rgba(255,255,255,0)",
                  isNight
                    ? "inset 0 0 18px 5px rgba(180,200,255,0.18)"
                    : "inset 0 0 20px 6px rgba(255,240,100,0.16)",
                  "inset 0 0 0px 0px rgba(255,255,255,0)",
                ],
          }}
          transition={
            hovered
              ? { duration: 0.25 }
              : { duration: 2.8, repeat: Infinity, ease: "easeInOut" }
          }
        />

        {/* Icon badge — small pill in the window corner */}
        <motion.div
          initial={false}
          animate={{ opacity: hovered ? 1 : 0.6, scale: hovered ? 1 : 0.9 }}
          transition={{ duration: 0.2 }}
          className="absolute bottom-3 right-3 flex items-center gap-1 px-2 py-1 rounded-full text-xs font-sans"
          style={{
            background: isNight
              ? "rgba(20,15,50,0.72)"
              : "rgba(255,245,200,0.75)",
            color: isNight ? "#c8d8ff" : "#7a5c00",
            backdropFilter: "blur(4px)",
          }}
        >
          {isNight ? (
            <Moon className="w-3 h-3" />
          ) : (
            <Sun className="w-3 h-3" />
          )}
          {isNight ? "Night" : "Day"}
        </motion.div>
      </button>
        {/* ── Hint tooltip ────────────────────────────────────────── */}
        <AnimatePresence>
          {tooltip && (
            <motion.div
              key="hint"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.4 }}
              style={{
                // Beside the window on its left (over the bookshelf), at about
                // mid-height: the menu buttons sit below the window, so a hint
                // under it would cover them. Painting coordinates.
                position: "absolute",
                right: `calc(100% - ${WINDOW_RECT.left} + 0.8%)`,
                top: `calc(${WINDOW_RECT.top} + ${WINDOW_RECT.height} * 0.45)`,
                zIndex: 41,
                pointerEvents: "none",
              }}
              className="px-2 py-1 rounded bg-black/60 text-white text-xs font-sans backdrop-blur-sm whitespace-nowrap"
            >
              Click the window to{" "}
              {isNight ? "bring back the sun" : "watch the stars"}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      </div>

    </>
  );
}
