/**
 * Book lives UI: the pill shown in top bars, the details card it opens,
 * and the screen that blocks play when no books are left.
 */
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Clock, List, ShoppingBag, X, Sparkles, Heart } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { MAX_BOOKS, REFILL_MS, formatCountdown, grantBook, useLives } from "@/lib/lives";
import { RewardAdButton } from "@/components/RewardAdButton";
import { isOcean, PORCELAIN, tint, tw } from "@/lib/skin";

/**
 * Life books are solid gold: a polished gilt spine (dark edges, bright
 * middle), engraved bands, a soft breathing glow and a light streak that
 * sweeps across now and then. Each slot runs a little behind the one before,
 * so the shine travels along the row.
 */
const GOLD_SPINE =
  "linear-gradient(90deg, #6b470b 0%, #b8862a 14%, #f3d27a 34%, #fff4c8 46%, #f0c75e 58%, #b07a1e 82%, #5e3d08 100%)";
/** Engraved band: a dark groove with a bright lip under it. */
const GOLD_BAND = "linear-gradient(180deg, #5a3a07 0%, #8a6014 45%, #ffe7a0 55%, #c8952c 100%)";
/** Ocean Blue colour theme: blue life books, dark navy in the middle. */
const BLUE_SPINE =
  "linear-gradient(90deg, #5a8cc4 0%, #2c6aa6 16%, #0f4c82 36%, #0b3560 50%, #0f4c82 64%, #2c6aa6 84%, #5a8cc4 100%)";
const BLUE_BAND = "linear-gradient(180deg, #071d3a 0%, #0f4c82 45%, #dcebfa 55%, #5a8cc4 100%)";

/** One book spine. Empty slots show a dashed outline where the book was. */
function Spine({
  index,
  filled,
  w,
  h,
  delay = 0,
}: {
  index: number;
  filled: boolean;
  w: number;
  h: number;
  delay?: number;
}) {
  // Slight height variation so the row reads as real books.
  const height = h * [1, 0.88, 0.96, 0.84, 0.92][index % 5];
  const ocean = isOcean();
  if (!filled) {
    return (
      <div
        style={{ width: w, height }}
        className={`rounded-[3px] border border-dashed ${ocean ? tw("border-sky-200/35") : "border-amber-300/30"} bg-black/25`}
      />
    );
  }
  const band = Math.max(1, Math.round(h * 0.06));
  // Each book's shine and glow start a little after the previous one's.
  const stagger = { animationDelay: `${(index % 5) * 0.35}s` };
  const gem = Math.max(4, w * 0.32);
  return (
    // Layers (see .life-* in index.css): the wrapper only slides in; the glow
    // only fades; the face clips the bands, gem and moving shine.
    <motion.div
      initial={{ y: -8, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ delay, type: "spring", stiffness: 380, damping: 20 }}
      style={{ width: w, height }}
      className="relative"
      data-life-book
    >
      <div className="life-glow" style={stagger} />
      <div
        className="life-face"
        style={{
          background: ocean ? tint(BLUE_SPINE) : GOLD_SPINE,
          boxShadow: ocean
            ? tint("inset 0 0 0 1px rgba(4,20,40,.8), inset 0 1px 0 rgba(220,235,250,.6), inset 0 -1px 0 rgba(0,10,25,.6), 0 1px 3px rgba(0,0,0,.55)")
            : tint("inset 0 0 0 1px rgba(90,58,7,.75), inset 0 1px 0 rgba(255,250,220,.7), inset 0 -1px 0 rgba(60,35,0,.6), 0 1px 3px rgba(0,0,0,.55)"),
        }}
      >
        {/* engraved bands */}
        <div className="absolute inset-x-0" style={{ top: "13%", height: band, background: ocean ? tint(BLUE_BAND) : GOLD_BAND }} />
        <div className="absolute inset-x-0" style={{ bottom: "13%", height: band, background: ocean ? tint(BLUE_BAND) : GOLD_BAND }} />
        {/* a small gem in the middle of larger spines: gilt, or dark blue with Ocean Blue */}
        {h >= 40 && (
          <div
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rotate-45"
            style={{
              width: gem,
              height: gem,
              background: ocean
                ? tint("linear-gradient(135deg, #2c6aa6, #0b3560 55%, #061830)")
                : tint("linear-gradient(135deg, #fff6d0, #d9a63d 55%, #7a520e)"),
              boxShadow: ocean
                ? tint("0 0 0 1px rgba(156,200,240,.75), 0 0 4px rgba(120,179,232,.6)")
                : tint("0 0 0 1px rgba(90,58,7,.7), 0 0 4px rgba(255,230,150,.6)"),
            }}
          />
        )}
        {/* the light streak that sweeps across */}
        <div className="life-shine" style={stagger} />
      </div>
    </motion.div>
  );
}

/** The five book slots standing on a small plank. */
function BookRow({ books, w, h, gap }: { books: number; w: number; h: number; gap: number }) {
  return (
    <div className="flex flex-col items-center">
      <div className="flex items-end" style={{ gap, height: h }}>
        {Array.from({ length: MAX_BOOKS }, (_, i) => (
          <Spine key={i} index={i} filled={i < books} w={w} h={h} delay={i * 0.06} />
        ))}
      </div>
      <div
        className="rounded-sm"
        style={{
          width: MAX_BOOKS * w + (MAX_BOOKS - 1) * gap + w,
          height: Math.max(3, h * 0.12),
          background: isOcean() ? tint("linear-gradient(#2c6aa6, #0b3560)") : tint("linear-gradient(#8a5a2b, #5a3616)"),
          boxShadow: tint("0 2px 4px rgba(0,0,0,.5)"),
        }}
      />
    </div>
  );
}

/**
 * Just the life books, all filled, on their plank: the same art as the book
 * lives card, for showing what the Shop sells (one book, or a full shelf).
 */
export function LifeBooksArt({ count, w = 16, h = 52, gap = 4 }: { count: number; w?: number; h?: number; gap?: number }) {
  return (
    <div className="flex flex-col items-center" aria-hidden>
      <div className="flex items-end" style={{ gap, height: h }}>
        {Array.from({ length: count }, (_, i) => (
          <Spine key={i} index={i} filled w={w} h={h} delay={i * 0.06} />
        ))}
      </div>
      <div
        className="rounded-sm"
        style={{
          width: count * w + (count - 1) * gap + w,
          height: Math.max(3, h * 0.12),
          background: isOcean() ? tint("linear-gradient(#2c6aa6, #0b3560)") : tint("linear-gradient(#8a5a2b, #5a3616)"),
          boxShadow: tint("0 2px 4px rgba(0,0,0,.5)"),
        }}
      />
    </div>
  );
}

/** Pill for top bars. Click opens the book lives card. */
/** `large`: finger-sized, matching the big buttons of the in-game top bar. */
export function BooksMeter({ compact = false, large = false }: { compact?: boolean; large?: boolean }) {
  const { books, nextInMs } = useLives();
  const [open, setOpen] = useState(false);
  const empty = books <= 0;
  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        className={`group shrink-0 flex items-center ${large ? "gap-3 px-4 rounded-xl border-2 text-xl" : "gap-2 pl-2.5 pr-3 py-1 rounded-full border text-sm"} backdrop-blur transition-all hover:scale-[1.03] active:scale-[0.98] ${
          empty
            ? "bg-red-950/70 border-red-500/50"
            : "bg-card/85 border-amber-500/40 hover:border-amber-400"
        }`}
        style={{
          boxShadow: tint("0 2px 10px rgba(0,0,0,.35), inset 0 1px 0 rgba(255,220,150,.08)"),
          ...(large ? { height: 60 } : null),
          // Ocean Blue (inside levels): the same navy glass pill as the timer
          ...(isOcean() && !empty
            ? { background: PORCELAIN.pill, borderColor: PORCELAIN.pillBorder, borderRadius: 9999, boxShadow: tint("0 4px 10px rgba(0,8,24,.5), inset 0 1px 0 rgba(220,235,250,.35)") }
            : null),
        }}
        title="Your books"
        aria-label={`Books: ${books} of ${MAX_BOOKS}`}
        data-testid="books-meter"
      >
        {compact ? (
          <Spine index={0} filled={!empty} w={large ? 11 : 7} h={large ? 30 : 18} />
        ) : (
          <BookRow books={books} w={6} h={18} gap={2} />
        )}
        <span className="flex flex-col items-start leading-none">
          <span className={`font-serif tabular-nums ${empty ? "text-red-300" : isOcean() ? tw("text-sky-100") : "text-amber-300"}`}>
            {books}
            <span className={`text-muted-foreground ${large ? "text-sm" : "text-xs"}`}>/{MAX_BOOKS}</span>
          </span>
          {nextInMs !== null ? (
            <span className={`font-mono tabular-nums ${large ? "text-xs mt-1" : "text-[10px] mt-0.5"} text-muted-foreground`} data-testid="books-timer">
              {formatCountdown(nextInMs)}
            </span>
          ) : (
            <span className={`${large ? "text-xs mt-1" : "text-[10px] mt-0.5"} uppercase tracking-wider text-emerald-400/90`}>Full</span>
          )}
        </span>
      </button>
      <AnimatePresence>{open && <BooksOverlay onClose={() => setOpen(false)} />}</AnimatePresence>
    </>
  );
}

/** Shared modal shell, rendered on top of everything. */
function Modal({ onClose, children, testId }: { onClose?: () => void; children: React.ReactNode; testId: string }) {
  useEffect(() => {
    if (!onClose) return;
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

  return createPortal(
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
      onPointerDown={(e) => e.stopPropagation()}
      role="dialog"
      aria-modal="true"
      data-testid={testId}
    >
      <motion.div
        initial={{ scale: 0.88, y: 24 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.92, y: 12, opacity: 0 }}
        transition={{ type: "spring", stiffness: 300, damping: 24 }}
        onClick={(e) => e.stopPropagation()}
        // Ocean Blue: navy card, sky border; .ocean-page turns its buttons and title blue too.
        className={`relative w-full max-w-sm rounded-xl border-2 p-7 text-center ${isOcean() ? tw("ocean-page border-sky-300/50") : "border-amber-500/50"}`}
        style={{
          background: isOcean()
            ? tint("radial-gradient(120% 90% at 50% 0%, #12406e 0%, #071d3a 70%)")
            : "radial-gradient(120% 90% at 50% 0%, hsl(30 40% 18%) 0%, hsl(22 40% 10%) 70%)",
          boxShadow: isOcean()
            ? tint("0 24px 60px rgba(0,8,24,.65), inset 0 1px 0 rgba(220,235,250,.18)")
            : tint("0 24px 60px rgba(0,0,0,.6), inset 0 1px 0 rgba(255,220,150,.12)"),
        }}
      >
        {onClose && (
          <button
            onClick={onClose}
            className="absolute top-3 right-3 p-1.5 rounded-full text-muted-foreground hover:text-foreground hover:bg-white/5"
            aria-label="Close"
            data-testid="books-overlay-close"
          >
            <X className="w-4 h-4" />
          </button>
        )}
        {children}
      </motion.div>
    </motion.div>,
    document.body,
  );
}

/** Progress toward the next book, with countdowns. */
function RefillProgress({ books, nextInMs }: { books: number; nextInMs: number | null }) {
  if (nextInMs === null) {
    return (
      <div className="flex items-center justify-center gap-2 text-emerald-400 font-serif mb-6">
        <Sparkles className="w-4 h-4" /> Your shelf is full — Keep Playing!
      </div>
    );
  }
  const progress = 1 - nextInMs / REFILL_MS;
  const ocean = isOcean();
  const fullIn = nextInMs + (MAX_BOOKS - books - 1) * REFILL_MS;
  return (
    <div className="mb-6 text-left">
      <div className="flex items-center justify-between text-xs text-muted-foreground mb-1.5">
        <span className="flex items-center gap-1">
          <Clock className={`w-3.5 h-3.5 ${ocean ? tw("text-sky-300") : "text-amber-400"}`} /> Next book in
        </span>
        <span className={`font-mono tabular-nums text-sm ${ocean ? tw("text-sky-100") : "text-amber-200"}`}>{formatCountdown(nextInMs)}</span>
      </div>
      <div className={`h-2.5 rounded-full bg-black/40 overflow-hidden border ${ocean ? tw("border-sky-900/60") : "border-amber-900/50"}`}>
        <motion.div
          className="h-full rounded-full"
          style={{ background: ocean ? tint("linear-gradient(90deg, #2c6aa6, #8cc2f0)") : tint("linear-gradient(90deg, #b07a24, #f2c35b)") }}
          initial={false}
          animate={{ width: `${Math.max(2, progress * 100)}%` }}
          transition={{ duration: 0.6 }}
        />
      </div>
      {books < MAX_BOOKS - 1 && (
        <div className="text-xs text-muted-foreground mt-1.5 text-right">
          Full shelf in <span className="font-mono tabular-nums">{formatCountdown(fullIn)}</span>
        </div>
      )}
    </div>
  );
}

/** Details card opened from the pill. */
function BooksOverlay({ onClose }: { onClose: () => void }) {
  const { books, nextInMs } = useLives();
  return (
    <Modal onClose={onClose} testId="books-overlay">
      <div className={`text-xs uppercase tracking-[0.25em] mb-1 ${isOcean() ? tw("text-sky-300/90") : "text-amber-400/80"}`}>Your Lives</div>
      <div className="font-serif text-4xl text-primary mb-5">
        {books}
        <span className="text-xl text-muted-foreground"> / {MAX_BOOKS}</span>
      </div>
      <div className="flex justify-center mb-6">
        <BookRow books={books} w={22} h={64} gap={6} />
      </div>
      <RefillProgress books={books} nextInMs={nextInMs} />
      {books < MAX_BOOKS && (
        <RewardAdButton label="Watch an ad · +1 Life" onReward={grantBook} testId="button-ad-life" className="mb-3" />
      )}
      <div className="flex gap-2">
        <Button variant="outline" className="flex-1" onClick={onClose}>
          Close
        </Button>
        <Link href="/shop" className="flex-1">
          <Button className="w-full" disabled={books >= MAX_BOOKS} data-testid="button-overlay-shop">
            <ShoppingBag className="w-4 h-4 mr-2" />
            Get more
          </Button>
        </Link>
      </div>
    </Modal>
  );
}

/** Blocks play when the player has no books left. */
export function OutOfBooks() {
  const { books, nextInMs } = useLives();
  return (
    <Modal testId="overlay-out-of-books">
      <div className="flex justify-center mb-5">
        <BookRow books={0} w={22} h={64} gap={6} />
      </div>
      <h2 className="font-serif text-3xl mb-2 text-primary">Out of Lives</h2>
      <p className="text-muted-foreground font-serif italic mb-5">
        Your shelf is empty. Wait for a Live to come back, or get more in the Shop.
      </p>
      <RefillProgress books={books} nextInMs={nextInMs} />
      <RewardAdButton label="Watch an ad · +1 Life" onReward={grantBook} testId="button-ad-life" className="mb-3" />
      <div className="flex gap-2">
        <Link href="/levels" className="flex-1">
          <Button variant="outline" className="w-full">
            <List className="w-4 h-4 mr-2" />
            Levels
          </Button>
        </Link>
        <Link href="/shop" className="flex-1">
          <Button className="w-full" data-testid="button-go-shop">
            <ShoppingBag className="w-4 h-4 mr-2" />
            Shop
          </Button>
        </Link>
      </div>
    </Modal>
  );
}

/**
 * Shown on the level-lost card: the book row, with the book just lost
 * tipping off the shelf, and when the next one comes back.
 */
export function LostBook({ booksLeft }: { booksLeft: number }) {
  const { nextInMs } = useLives();
  const w = 18;
  const h = 52;
  const gap = 5;
  const lostIndex = Math.min(booksLeft, MAX_BOOKS - 1);
  return (
    <div className="mb-6" data-testid="lost-book">
      <div className="relative flex justify-center mb-3">
        <BookRow books={booksLeft} w={w} h={h} gap={gap} />
        {/* the lost book falls away from its slot */}
        <div
          className="absolute top-0 pointer-events-none"
          style={{
            left: `calc(50% - ${(MAX_BOOKS * w + (MAX_BOOKS - 1) * gap) / 2}px + ${lostIndex * (w + gap)}px)`,
          }}
        >
          <motion.div
            initial={{ y: 0, rotate: 0, opacity: 1 }}
            animate={{ y: 46, rotate: 38, opacity: 0 }}
            transition={{ delay: 0.45, duration: 0.9, ease: [0.5, 0, 0.75, 0] }}
            style={{ transformOrigin: "100% 100%" }}
          >
            <Spine index={lostIndex} filled w={w} h={h} />
          </motion.div>
        </div>
      </div>
      <div className="font-serif text-sm">
        <span className="text-red-300">−1 book</span>
        <span className="text-muted-foreground"> · {booksLeft} of {MAX_BOOKS} left</span>
      </div>
      {nextInMs !== null && (
        <div className="mt-1 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
          <Clock className="w-3.5 h-3.5 text-amber-400" />
          Next book in <span className="font-mono tabular-nums text-amber-200">{formatCountdown(nextInMs)}</span>
        </div>
      )}
    </div>
  );
}
