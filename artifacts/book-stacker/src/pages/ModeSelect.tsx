/**
 * Mode Selection: the three ways to play, as big picture cards.
 * Layout: Shelves Mode is a tall card on the left; Discovery Mode and
 * Puzzle Mode are wide cards stacked on the right. On narrow screens the
 * cards stack in one column.
 */
import { SlowSpinner } from "@/components/SlowSpinner";
import { Link, useLocation } from "wouter";
import { motion } from "framer-motion";
import { ArrowLeft, ChevronRight, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { audio } from "@/lib/audio";

const img = (name: string) => `${import.meta.env.BASE_URL}modes/${name}`;

type Mode = {
  id: string;
  title: string;
  picture: string;
  href: string | null;
  /** Where the picture's subject sits, so cropping keeps it in view. */
  focus: string;
};

const MODES: Mode[] = [
  {
    id: "shelves",
    title: "Shelves Mode",
    picture: img("shelves.jpg"),
    href: "/levels",
    focus: "50% 40%",
  },
  {
    id: "discovery",
    title: "Discovery Mode",
    picture: img("discovery.jpg"),
    href: null, // coming soon
    focus: "50% 55%",
  },
  {
    id: "puzzle",
    title: "Puzzle Mode",
    picture: img("puzzle.jpg"),
    href: null, // coming soon
    focus: "50% 60%",
  },
];

export default function ModeSelect() {
  const [shelves, discovery, puzzle] = MODES;
  return (
    <div className="min-h-screen relative flex flex-col px-4 sm:px-8 py-5">
      <header className="relative z-10 flex items-center justify-between mb-5 max-w-6xl w-full mx-auto">
        <Link href="/">
          <Button variant="ghost" size="sm" data-testid="button-back-modes">
            <ArrowLeft className="w-4 h-4 mr-1" /> Home
          </Button>
        </Link>
        <h1 className="font-serif font-bold text-3xl sm:text-4xl text-primary tracking-tight">Mode Selection</h1>
        <div className="w-[76px]" />
      </header>

      <div
        className="relative z-10 flex-1 w-full max-w-6xl mx-auto grid gap-5 sm:gap-6 grid-cols-1 md:grid-cols-[2fr_3fr] md:grid-rows-2"
        style={{ minHeight: "min(680px, calc(var(--app-h, 100dvh) - 120px))" }}
      >
        <ModeCard mode={shelves} index={0} className="md:row-span-2 min-h-[420px]" tall />
        <ModeCard mode={discovery} index={1} className="min-h-[220px]" />
        <ModeCard mode={puzzle} index={2} className="min-h-[220px]" />
      </div>
    </div>
  );
}

function ModeCard({ mode, index, className = "", tall }: { mode: Mode; index: number; className?: string; tall?: boolean }) {
  const [, setLocation] = useLocation();
  const open = () => {
    if (!mode.href) return;
    audio.click();
    setLocation(mode.href);
  };
  const soon = !mode.href;
  return (
    <motion.button
      type="button"
      onClick={open}
      disabled={soon}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.08 * index, duration: 0.45 }}
      whileHover={soon ? undefined : { y: -4 }}
      whileTap={soon ? undefined : { scale: 0.985 }}
      className={`group relative overflow-hidden text-left rounded-[2.25rem] border-[3px] border-primary/60 shadow-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300 focus-visible:outline-offset-4 ${
        soon ? "cursor-default" : "cursor-pointer hover:border-primary"
      } ${className}`}
      style={{ boxShadow: "0 18px 40px rgba(0,0,0,.55), inset 0 0 0 1px rgba(255,220,160,.12)" }}
      aria-label={soon ? `${mode.title} (coming soon)` : mode.title}
      data-testid={`mode-${mode.id}`}
    >
      {/* Picture (a spinner under it shows if it's slow to arrive) */}
      <SlowSpinner />
      <img
        src={mode.picture}
        alt=""
        className={`absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-out ${soon ? "" : "group-hover:scale-105"}`}
        style={{ objectPosition: mode.focus }}
        draggable={false}
      />
      {/* Warm vignette and a dark band at the bottom for the text */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "linear-gradient(180deg, rgba(0,0,0,0) 60%, rgba(18,9,3,.5) 80%, rgba(14,7,2,.85) 100%), radial-gradient(ellipse 120% 90% at 50% 40%, transparent 60%, rgba(0,0,0,.35) 100%)",
        }}
      />

      {/* Not open yet: the whole card is dimmed under a "Coming soon" cover and can't be opened. */}
      {soon && (
        <div
          className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-black/60 backdrop-blur-[2px]"
          data-testid={`mode-${mode.id}-coming-soon`}
        >
          <Lock className="w-8 h-8 text-amber-200/90" />
          <span className="font-serif text-2xl sm:text-3xl text-amber-100 tracking-wide" style={{ textShadow: "0 2px 10px rgba(0,0,0,.8)" }}>
            Coming soon
          </span>
        </div>
      )}

      {/* Text */}
      <div className={`absolute inset-x-0 bottom-0 ${tall ? "px-7 pb-6 sm:px-8 sm:pb-7" : "px-6 pb-5 sm:px-7 sm:pb-6"} flex items-end justify-between gap-4`}>
        <div className="min-w-0">
          <div
            className={`font-serif ${tall ? "text-4xl sm:text-5xl" : "text-3xl sm:text-4xl"} text-amber-100 leading-tight`}
            style={{ textShadow: "0 2px 10px rgba(0,0,0,.8)" }}
          >
            {mode.title}
          </div>
        </div>
        {!soon && (
          <span className="shrink-0 w-11 h-11 rounded-full flex items-center justify-center bg-primary text-primary-foreground shadow-lg transition-transform duration-300 group-hover:translate-x-1">
            <ChevronRight className="w-5 h-5" />
          </span>
        )}
      </div>
    </motion.button>
  );
}
