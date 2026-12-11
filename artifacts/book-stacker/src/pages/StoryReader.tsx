import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ChevronLeft, ChevronRight, Coins } from "lucide-react";
import { Button } from "@/components/ui/button";
import { stories } from "@/story/stories";
import {
  isUnlocked,
  loadEconomy,
  markRead,
  setStoryPage,
} from "@/lib/economy";
import { audio } from "@/lib/audio";
import { FlipBook, type FlipBookHandle, type Spread } from "@/components/FlipBook";
import { PAGE_INNER, PAGE_OUTER, Page, paginate, type PageData } from "@/pages/BookReader";

export default function StoryReader({ id }: { id: string }) {
  const [, setLocation] = useLocation();
  const story = useMemo(() => stories.find((s) => s.id === id), [id]);
  const [opened, setOpened] = useState(false);
  const [pageIdx, setPageIdx] = useState(0);
  const flip = useRef<FlipBookHandle>(null);
  const [reward, setReward] = useState<number | null>(null);

  /*
   * Pages are filled to the bottom: the story's paragraphs are laid out by
   * measuring a hidden page (the same layout as the Library books), and laid
   * out again when the book changes size or the font loads.
   */
  const measureRef = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState<PageData[]>([]);
  const [layoutKey, setLayoutKey] = useState(0);
  useLayoutEffect(() => {
    const box = measureRef.current;
    if (!story || !box || box.clientHeight < 40) return;
    setPages(paginate(box, { title: story.title, paragraphs: story.pages }));
  }, [story, layoutKey, opened]);
  useEffect(() => {
    const box = measureRef.current;
    if (!box) return undefined;
    let t: ReturnType<typeof setTimeout>;
    let size = `${box.clientWidth}x${box.clientHeight}`;
    const ro = new ResizeObserver(() => {
      const now = `${box.clientWidth}x${box.clientHeight}`;
      if (now === size) return;
      size = now;
      clearTimeout(t);
      t = setTimeout(() => setLayoutKey((k) => k + 1), 150);
    });
    ro.observe(box);
    document.fonts?.ready.then(() => setLayoutKey((k) => k + 1));
    return () => {
      ro.disconnect();
      clearTimeout(t);
    };
  }, [story]);

  // Pair pages into spreads of 2 for the book layout
  const spreads = useMemo(() => {
    const out: { left: PageData; right: PageData | null; index: number }[] = [];
    for (let i = 0; i < pages.length; i += 2) out.push({ left: pages[i], right: pages[i + 1] ?? null, index: i });
    return out;
  }, [pages]);

  // Open animation + sound
  useEffect(() => {
    if (!story) return;
    if (!isUnlocked(story.id, story.access)) {
      setLocation("/library");
      return;
    }
    const t = setTimeout(() => {
      audio.bookOpen();
      setOpened(true);
    }, 200);
    return () => clearTimeout(t);
  }, [story, setLocation]);

  // Resume from saved page
  useEffect(() => {
    if (!story) return;
    const e = loadEconomy();
    const saved = e.storyPage[story.id] ?? 0;
    setPageIdx(Math.max(0, Math.min(Math.floor(saved / 2), spreads.length - 1)));
  }, [story, spreads.length]);

  // Persist page + reward on last spread
  useEffect(() => {
    if (!story || !spreads.length) return;
    setStoryPage(story.id, pageIdx * 2);
    if (pageIdx === spreads.length - 1 && spreads.length > 0) {
      const e = markRead(story.id, story.reward);
      // Show reward toast only once per session per story
      if (e.read.includes(story.id) && reward === null) {
        setReward(story.reward);
        setTimeout(() => setReward(null), 2400);
      }
    }
  }, [story, pageIdx, spreads.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keyboard navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === " ") {
        e.preventDefault();
        flip.current?.turn(1);
      } else if (e.key === "ArrowLeft") flip.current?.turn(-1);
      else if (e.key === "Escape") setLocation("/library");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pageIdx, spreads.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const next = () => flip.current?.turn(1);
  const prev = () => flip.current?.turn(-1);
  const stepNext = useCallback((i: number) => (i < spreads.length - 1 ? i + 1 : null), [spreads.length]);
  const stepPrev = useCallback((i: number) => (i > 0 ? i - 1 : null), []);
  const renderSpread = useCallback(
    (i: number): Spread => {
      const sp = spreads[i];
      return {
        left: sp ? withEnd(<Page items={sp.left} number={sp.index + 1} side="left" />, !sp.right && i === spreads.length - 1) : null,
        right: sp?.right ? (
          withEnd(<Page items={sp.right} number={sp.index + 2} side="right" />, i === spreads.length - 1)
        ) : (
          <div className="relative h-full flex items-center justify-center text-muted-foreground/60 italic font-serif text-sm select-none">
            <div className="text-center px-6">
              <div className="text-3xl mb-2 text-foreground/60">·</div>
              End of the story.
            </div>
          </div>
        ),
      };
    },
    [spreads],
  );

  if (!story) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center">
        <p className="font-serif text-xl mb-4">Story not found.</p>
        <Link href="/library">
          <Button>Back to library</Button>
        </Link>
      </div>
    );
  }

  const spread = spreads[pageIdx];
  const isLast = pageIdx === spreads.length - 1;

  return (
    <div className="min-h-screen relative flex flex-col">

      <header className="relative z-20 flex items-center justify-between p-4">
        <Link href="/library">
          <Button variant="ghost" size="sm" data-testid="button-back-reader">
            <ArrowLeft className="w-4 h-4 mr-1" /> Library
          </Button>
        </Link>
        <div className="text-center">
          <div className="font-serif text-lg text-primary leading-tight">
            {story.title}
          </div>
          <div className="text-xs text-muted-foreground italic">
            by {story.author}
          </div>
        </div>
        <div className="text-xs text-muted-foreground font-mono">
          {pageIdx + 1} / {spreads.length}
        </div>
      </header>

      <div className="relative z-10 flex-1 flex items-center justify-center px-4 pb-8">
        {/* Book */}
        <motion.div
          initial={{ rotateX: -25, scale: 0.85, opacity: 0 }}
          animate={{
            rotateX: opened ? 0 : -25,
            scale: opened ? 1 : 0.85,
            opacity: opened ? 1 : 0,
          }}
          transition={{ type: "spring", stiffness: 110, damping: 18 }}
              className="w-full max-w-4xl aspect-[7/4] relative"
          data-testid="book-spread"
        >
          {/* Outer book / leather */}
          <div
            className="absolute inset-0 rounded-lg shadow-2xl wood-grain"
            style={{
              background: story.spine ?? "hsl(28 60% 40%)",
              padding: 14,
            }}
          >
            <div
              className="absolute inset-0 rounded-lg book-pattern"
              style={{ opacity: 0.12 }}
            />
            {/* Pages */}
            <div
              className="relative h-full rounded shadow-inner"
              style={{
                background:
                  "linear-gradient(180deg, hsl(40 35% 88%) 0%, hsl(38 30% 80%) 100%)",
              }}
            >
              {/* Hidden page used to measure how much text fits */}
              <div aria-hidden className="absolute left-0 top-0 h-full w-1/2 overflow-hidden" style={{ visibility: "hidden", pointerEvents: "none" }}>
                <div className={PAGE_OUTER}>
                  <div ref={measureRef} className={PAGE_INNER} style={{ color: "hsl(25 40% 18%)" }} />
                </div>
              </div>
              {spreads.length > 0 && <FlipBook<number>
                ref={flip}
                position={pageIdx}
                next={stepNext}
                prev={stepPrev}
                render={renderSpread}
                onTurnStart={() => audio.pageFlip()}
                onTurned={setPageIdx}
              />}
            </div>
          </div>
        </motion.div>
      </div>

      {/* Footer controls */}
      <div className="relative z-20 flex items-center justify-center gap-3 pb-6">
        <Button
          variant="outline"
          onClick={prev}
          disabled={pageIdx === 0}
          data-testid="button-prev-page"
        >
          <ChevronLeft className="w-4 h-4 mr-1" /> Back
        </Button>
        <div className="text-xs text-muted-foreground font-mono w-20 text-center">
          page {pageIdx + 1}/{spreads.length}
        </div>
        <Button
          onClick={next}
          disabled={isLast}
          data-testid="button-next-page"
        >
          Next <ChevronRight className="w-4 h-4 ml-1" />
        </Button>
      </div>

      <AnimatePresence>
        {reward !== null && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-md bg-card border border-amber-400 text-sm shadow-xl flex items-center gap-2"
            data-testid="toast-reward"
          >
            <Coins className="w-4 h-4 text-amber-400" />
            +{reward} coins · story complete
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** The story's last page: a small "The End" on the footer line, beside the page number (never over text). */
function withEnd(page: React.ReactNode, last: boolean) {
  if (!last) return page;
  return (
    <div className="relative h-full">
      {page}
      <div
        className="absolute left-0 right-0 bottom-2.5 text-center font-serif italic text-sm pointer-events-none select-none"
        style={{ color: "hsl(28 50% 35% / 0.8)" }}
        data-testid="story-the-end"
      >
        ❦ The End ❦
      </div>
    </div>
  );
}
