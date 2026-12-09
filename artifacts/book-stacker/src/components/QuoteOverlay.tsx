/**
 * The level's quote shown large on a parchment card over the game, opened
 * by clicking the hanging sign. Closes on the ✕, a click outside the card,
 * or Escape (which here only closes the card, never restarts the level).
 */
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { X } from "lucide-react";
import type { Quote } from "@/game/quotes";

export function QuoteOverlay({ quote, onClose }: { quote: Quote; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Keep the game's own Escape (restart) from firing.
      e.stopImmediatePropagation();
      e.preventDefault();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  // Rendered at the top of the page so no game layer can cover it.
  return createPortal(
    <motion.div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
        background: "rgb(8 4 2 / .72)",
        backdropFilter: "blur(3px)",
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Quote by ${quote.author}`}
      data-testid="quote-overlay"
    >
      <motion.div
        className="rounded-xl"
        initial={{ scale: 0.85, y: 20, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 22 }}
        onClick={(e) => e.stopPropagation()}
        style={{
          position: "relative",
          width: "100%",
          maxWidth: 560,
          padding: 12,
          background: "var(--sign-frame, linear-gradient(135deg, #8a6338, #5a3c1f 45%, #3d2814 80%, #6e4c29))",
          boxShadow: "0 30px 70px rgba(0,0,0,.7), inset 0 0 0 2px rgba(255,220,160,.25), inset 0 0 10px rgba(0,0,0,.6)",
        }}
      >
        <div
          className="font-serif text-center rounded-lg px-10 py-12 sm:px-14"
          style={{
            background: "var(--sign-paper, radial-gradient(ellipse 85% 80% at 60% 45%, #f4e7c9, #dfc9a0 60%, #bfa070 100%))",
            boxShadow: "inset 0 0 28px var(--sign-paper-shade, rgba(90,60,25,.55))",
            color: "var(--sign-text, #3a2716)",
          }}
        >
          <div aria-hidden className="leading-none select-none" style={{ fontSize: 64, opacity: 0.35, marginBottom: -12 }}>
            “
          </div>
          <p className="italic" style={{ fontSize: "clamp(22px, calc(var(--app-w, 100vw) * 0.032), 30px)", lineHeight: 1.4 }}>
            {quote.text}
          </p>
          <svg aria-hidden width={110} height={20} viewBox="0 0 70 16" className="mx-auto my-5">
            <path d="M2 8 H26 M44 8 H68" strokeWidth="1.4" style={{ stroke: "var(--sign-orn, #5b4026)" }} />
            <path d="M35 2 C31 6 31 10 35 14 C39 10 39 6 35 2 Z M28 8 C31 5 33 6 35 8 C37 6 39 5 42 8 C39 11 37 10 35 8 C33 10 31 11 28 8 Z" style={{ fill: "var(--sign-orn, #5b4026)" }} />
          </svg>
          <div className="uppercase" style={{ fontSize: 15, letterSpacing: "0.2em", opacity: 0.85 }}>
            {quote.author}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          data-testid="quote-close"
          className="rounded-full flex items-center justify-center transition-transform hover:scale-110"
          style={{
            position: "absolute",
            top: -12,
            right: -12,
            width: 36,
            height: 36,
            background: "var(--sign-button, radial-gradient(circle at 35% 30%, hsl(40 80% 62%), hsl(28 65% 34%)))",
            color: "var(--sign-button-ink, hsl(25 60% 12%))",
            boxShadow: "0 4px 10px rgba(0,0,0,.6), inset 0 1px 0 hsl(45 90% 75% / .7)",
          }}
        >
          <X className="w-4 h-4" strokeWidth={3} />
        </button>
      </motion.div>
    </motion.div>,
    document.body,
  );
}
