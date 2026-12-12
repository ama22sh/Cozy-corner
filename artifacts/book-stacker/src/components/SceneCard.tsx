/**
 * Picture card for Discovery and Puzzle level lists: the scene on top, a
 * dark panel below with the title, stats and a round gold play button.
 */
import { SlowSpinner } from "@/components/SlowSpinner";
import { useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import { Play } from "lucide-react";

export function SceneCard({
  title,
  picture,
  stats,
  index,
  aspect,
  onPlay,
  testId,
}: {
  title: string;
  picture: string;
  stats: ReactNode;
  index: number;
  /** Picture shape, e.g. "1 / 1" or "5 / 4". */
  aspect: string;
  onPlay: () => void;
  testId?: string;
}) {
  const [loaded, setLoaded] = useState(false);
  return (
    <motion.button
      type="button"
      onClick={onPlay}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06, duration: 0.4 }}
      whileHover={{ y: -5 }}
      whileTap={{ scale: 0.985 }}
      className="group relative w-full text-left rounded-[1.4rem] overflow-hidden border-2 border-amber-600/50 hover:border-amber-400 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300 focus-visible:outline-offset-4"
      style={{
        background: "linear-gradient(180deg, #2a1a0e, #1c1008)",
        boxShadow: "0 14px 30px rgba(0,0,0,.5), inset 0 0 0 1px rgba(255,220,160,.1)",
      }}
      data-testid={testId}
    >
      {/* Picture */}
      <div className="relative overflow-hidden bg-[#1a0f07]" style={{ aspectRatio: aspect }}>
        {!loaded && <SlowSpinner />}
        <img
          src={picture}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          onLoad={() => setLoaded(true)}
          className={`absolute inset-0 w-full h-full object-cover transition-[transform,opacity] duration-700 ease-out group-hover:scale-[1.04] ${
            loaded ? "opacity-100" : "opacity-0"
          }`}
        />
        {/* soft vignette and a fade into the panel */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "radial-gradient(ellipse 110% 90% at 50% 45%, transparent 62%, rgba(0,0,0,.35) 100%), linear-gradient(180deg, transparent 78%, rgba(28,16,8,.85) 100%)",
          }}
        />
      </div>

      {/* Panel */}
      <div className="relative flex items-center gap-3 px-4 sm:px-5 py-3 sm:py-3.5 border-t border-amber-700/40">
        <div className="flex-1 min-w-0">
          <div className="font-serif text-lg sm:text-xl text-amber-100 leading-tight truncate">{title}</div>
          <div className="mt-1 flex items-center gap-4 text-sm text-amber-100/80 font-serif">{stats}</div>
        </div>
        <span
          className="shrink-0 w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center text-amber-950 transition-transform duration-300 group-hover:scale-110"
          style={{
            background: "radial-gradient(circle at 35% 30%, #f6d58a, #c9902f 60%, #8a5a18)",
            boxShadow: "0 4px 10px rgba(0,0,0,.5), inset 0 1px 0 rgba(255,255,255,.4)",
          }}
          aria-hidden
        >
          <Play className="w-5 h-5 fill-current translate-x-[1px]" />
        </span>
      </div>
    </motion.button>
  );
}
