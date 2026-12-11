/**
 * Reader for the real books (public-domain classics from /api/books/:id).
 * Same open-book design as the story reader, but the text is long, so it
 * is laid out into pages by measuring: a hidden copy of a page is filled
 * paragraph by paragraph (splitting a paragraph across pages when needed)
 * until it is full. Only the open chapter is laid out, and it is laid out
 * again when the window size changes.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { AnimatePresence, motion } from "framer-motion";
import { FlipBook, type FlipBookHandle, type Spread } from "@/components/FlipBook";
import { ArrowLeft, ChevronLeft, ChevronRight, List, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getBook, loadPosition, savePosition, type Book, type Chapter } from "@/books/api";
import { audio } from "@/lib/audio";

type Item = { kind: "title"; text: string } | { kind: "p"; text: string; cont: boolean; first: boolean };
export type PageData = Item[];

/* Classes shared by the shown pages and the hidden measuring page, so both lay out the same. */
export const PAGE_OUTER = "relative h-full px-6 pt-6 pb-10 sm:px-10 sm:pt-9 sm:pb-12";
export const PAGE_INNER = "h-full overflow-hidden font-serif text-[15px] sm:text-[17px] leading-relaxed";
const itemClass = (it: Item) => (it.kind === "title" ? "book-title" : `book-p${it.cont ? " cont" : ""}${it.first ? " first" : ""}`);

function makeNode(it: Item): HTMLElement {
  const el = document.createElement(it.kind === "title" ? "h2" : "p");
  el.className = itemClass(it);
  el.textContent = it.text;
  return el;
}

/** Lay a chapter out into pages that fit the measuring box. */
export function paginate(box: HTMLDivElement, chapter: Chapter): PageData[] {
  const pages: PageData[] = [];
  let cur: PageData = [];
  box.replaceChildren();
  const overflows = () => box.scrollHeight > box.clientHeight + 0.5;
  const newPage = () => {
    pages.push(cur);
    cur = [];
    box.replaceChildren();
  };
  const place = (it: Item) => {
    const node = makeNode(it);
    box.appendChild(node);
    if (!overflows()) {
      cur.push(it);
      return;
    }
    if (it.kind === "title") {
      // A title never ends a page: start a fresh one with it.
      box.removeChild(node);
      if (cur.length) newPage();
      box.appendChild(node);
      cur.push(it);
      return;
    }
    // Fit as many words as possible on this page, carry the rest over.
    const words = it.text.split(" ");
    let lo = 0;
    let hi = words.length;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      node.textContent = words.slice(0, mid).join(" ");
      if (overflows()) hi = mid - 1;
      else lo = mid;
    }
    // Avoid a single orphaned line of 1–2 words at the bottom.
    if (lo > 0 && lo < 3 && words.length > 3) lo = 0;
    if (lo === 0) {
      box.removeChild(node);
      if (!cur.length) {
        // Nothing fits on an empty page (a huge word): place it anyway.
        cur.push(it);
        newPage();
        return;
      }
      newPage();
      place(it);
      return;
    }
    cur.push({ ...it, text: words.slice(0, lo).join(" ") });
    newPage();
    place({ ...it, text: words.slice(lo).join(" "), cont: true, first: false });
  };
  place({ kind: "title", text: chapter.title });
  chapter.paragraphs.forEach((text, i) => place({ kind: "p", text, cont: false, first: i === 0 }));
  if (cur.length) pages.push(cur);
  box.replaceChildren();
  return pages;
}

type Pos = { chapter: number; spread: number };

export default function BookReader({ id }: { id: string }) {
  const bookId = Number(id);
  const [, setLocation] = useLocation();
  const [book, setBook] = useState<Book | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [opened, setOpened] = useState(false);

  // Position: chapter, and spread (two pages) inside it.
  const saved = useMemo(() => loadPosition(bookId), [bookId]);
  const [pos, setPos] = useState<Pos>({ chapter: saved?.chapter ?? 0, spread: saved?.spread ?? 0 });
  const [contentsOpen, setContentsOpen] = useState(false);
  const flip = useRef<FlipBookHandle>(null);

  // Load the book.
  useEffect(() => {
    let live = true;
    setError(null);
    getBook(bookId)
      .then((b) => {
        if (!live) return;
        setBook(b);
        setPos((p) => ({ ...p, chapter: Math.min(p.chapter, b.chapters.length - 1) }));
        setTimeout(() => {
          audio.bookOpen();
          setOpened(true);
        }, 150);
      })
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [bookId, attempt]);

  // Chapters are laid out on demand (the open one, and the next or previous one
  // as a leaf turns into it) and kept until the page size changes.
  const measureRef = useRef<HTMLDivElement>(null);
  const [layoutKey, setLayoutKey] = useState(0);
  const [measured, setMeasured] = useState(false);
  const cache = useRef<{ key: string; pages: Map<number, PageData[]> }>({ key: "", pages: new Map() });
  const pagesOf = useCallback(
    (ch: number): PageData[] => {
      const box = measureRef.current;
      if (!book || !box) return [];
      const key = `${book.id}:${layoutKey}`;
      if (cache.current.key !== key) cache.current = { key, pages: new Map() };
      let ps = cache.current.pages.get(ch);
      if (!ps) {
        ps = paginate(box, book.chapters[ch]);
        cache.current.pages.set(ch, ps);
      }
      return ps;
    },
    [book, layoutKey],
  );
  const spreadsOf = useCallback((ch: number) => Math.max(1, Math.ceil(pagesOf(ch).length / 2)), [pagesOf]);

  // The measuring page exists only after the first paint: lay out then.
  useLayoutEffect(() => {
    if (book && measureRef.current) setMeasured(true);
  }, [book]);

  // Lay out again when the page size changes or the book font finishes loading.
  useEffect(() => {
    const box = measureRef.current;
    if (!box) return;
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
  }, [book]);

  // After a new layout the page count may shrink: stay inside the chapter.
  useEffect(() => {
    if (!book || !measured) return;
    const last = spreadsOf(pos.chapter) - 1;
    if (pos.spread > last) setPos((p) => ({ ...p, spread: last }));
  }, [book, measured, layoutKey, pos.chapter, pos.spread, spreadsOf]);

  const lastChapter = book ? book.chapters.length - 1 : 0;
  const next = useCallback(
    (p: Pos): Pos | null => {
      if (!book) return null;
      if (p.spread < spreadsOf(p.chapter) - 1) return { chapter: p.chapter, spread: p.spread + 1 };
      if (p.chapter < lastChapter) return { chapter: p.chapter + 1, spread: 0 };
      return null;
    },
    [book, lastChapter, spreadsOf],
  );
  const prev = useCallback(
    (p: Pos): Pos | null => {
      if (!book) return null;
      if (p.spread > 0) return { chapter: p.chapter, spread: p.spread - 1 };
      if (p.chapter > 0) return { chapter: p.chapter - 1, spread: spreadsOf(p.chapter - 1) - 1 };
      return null;
    },
    [book, spreadsOf],
  );
  const render = useCallback(
    (p: Pos): Spread => {
      const ps = pagesOf(p.chapter);
      const l = ps[p.spread * 2];
      const r = ps[p.spread * 2 + 1];
      return {
        left: <Page items={l} number={p.spread * 2 + 1} side="left" />,
        right: r ? (
          <Page items={r} number={p.spread * 2 + 2} side="right" />
        ) : (
          <EndPage last={p.chapter === lastChapter} />
        ),
      };
    },
    [pagesOf, lastChapter],
  );

  // Remember the place.
  useEffect(() => {
    if (book && measured) savePosition(bookId, { ...pos, chapters: book.chapters.length });
  }, [book, bookId, pos, measured]);

  const goChapter = (i: number) => {
    audio.pageFlip();
    setPos({ chapter: i, spread: 0 });
    setContentsOpen(false);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (contentsOpen) {
        if (e.key === "Escape") setContentsOpen(false);
        return;
      }
      if (e.key === "ArrowRight" || e.key === " ") {
        e.preventDefault();
        flip.current?.turn(1);
      } else if (e.key === "ArrowLeft") flip.current?.turn(-1);
      else if (e.key === "Escape") setLocation("/library");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [contentsOpen, setLocation]);

  if (!Number.isInteger(bookId)) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center">
        <p className="font-serif text-xl mb-4">Book not found.</p>
        <Link href="/library">
          <Button>Back to library</Button>
        </Link>
      </div>
    );
  }

  const ready = !!book && measured;
  const ch = book?.chapters[pos.chapter];
  const pageCount = ready ? pagesOf(pos.chapter).length : 0;
  const atStart = !ready || prev(pos) === null;
  const atEnd = !ready || next(pos) === null;

  return (
    <div className="min-h-screen relative flex flex-col">
      <header className="relative z-20 flex items-center justify-between p-4 gap-3">
        <Link href="/library">
          <Button variant="ghost" size="sm" data-testid="button-back-book">
            <ArrowLeft className="w-4 h-4 mr-1" /> Library
          </Button>
        </Link>
        <div className="text-center min-w-0">
          <div className="font-serif text-lg text-primary leading-tight truncate">{book?.title ?? "Opening the book…"}</div>
          {book && <div className="text-xs text-muted-foreground italic">by {book.author}</div>}
        </div>
        <Button variant="ghost" size="sm" onClick={() => setContentsOpen(true)} disabled={!book} data-testid="button-contents">
          <List className="w-4 h-4 mr-1" /> Contents
        </Button>
      </header>

      <div className="relative z-10 flex-1 flex items-center justify-center px-4 pb-6">
        <motion.div
          initial={{ rotateX: -25, scale: 0.85, opacity: 0 }}
          animate={{ rotateX: opened ? 0 : -25, scale: opened ? 1 : 0.92, opacity: opened ? 1 : 0.6 }}
          transition={{ type: "spring", stiffness: 110, damping: 18 }}
          className="w-full max-w-5xl aspect-[7/4] relative"
          data-testid="book-spread"
        >
          <div
            className="absolute inset-0 rounded-lg shadow-2xl wood-grain"
            style={{ background: book?.spine ?? "hsl(28 60% 40%)", padding: 14 }}
          >
            <div className="absolute inset-0 rounded-lg book-pattern" style={{ opacity: 0.12 }} />
            <div
              className="relative h-full rounded shadow-inner"
              style={{ background: "linear-gradient(180deg, hsl(40 35% 88%) 0%, hsl(38 30% 80%) 100%)" }}
            >
              {/* Hidden page used to measure how much text fits */}
              <div aria-hidden className="absolute left-0 top-0 h-full w-1/2 overflow-hidden" style={{ visibility: "hidden", pointerEvents: "none" }}>
                <div className={PAGE_OUTER}>
                  <div ref={measureRef} className={PAGE_INNER} style={{ color: "hsl(25 40% 18%)" }} />
                </div>
              </div>

              {!ready ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-8 font-serif" style={{ color: "hsl(25 40% 25%)" }}>
                  {error ? (
                    <>
                      <p className="text-lg mb-3">{error}</p>
                      <Button onClick={() => setAttempt((a) => a + 1)} data-testid="button-retry-book">
                        Try again
                      </Button>
                    </>
                  ) : (
                    <>
                      <Loader2 className="w-7 h-7 animate-spin mb-3 opacity-70" />
                      <p className="italic">Fetching the book from the library…</p>
                      <p className="text-xs opacity-70 mt-1">The first opening of a book can take a little while.</p>
                    </>
                  )}
                </div>
              ) : (
                <FlipBook<Pos>
                  ref={flip}
                  position={pos}
                  next={next}
                  prev={prev}
                  render={render}
                  onTurnStart={() => audio.pageFlip()}
                  onTurned={setPos}
                />
              )}

            </div>
          </div>
        </motion.div>
      </div>

      <div className="relative z-20 flex items-center justify-center gap-3 pb-6">
        <Button variant="outline" onClick={() => flip.current?.turn(-1)} disabled={atStart} data-testid="button-book-prev">
          <ChevronLeft className="w-4 h-4 mr-1" /> Back
        </Button>
        <div className="text-xs text-muted-foreground text-center w-64 leading-tight" data-testid="book-place">
          {ready && ch ? (
            <>
              <div className="font-serif italic truncate">{ch.title}</div>
              <div className="font-mono">
                chapter {pos.chapter + 1}/{book!.chapters.length} · pages {pos.spread * 2 + 1}–{Math.min(pageCount, pos.spread * 2 + 2)} of {pageCount}
              </div>
            </>
          ) : (
            " "
          )}
        </div>
        <Button onClick={() => flip.current?.turn(1)} disabled={atEnd} data-testid="button-book-next">
          Next <ChevronRight className="w-4 h-4 ml-1" />
        </Button>
      </div>

      {/* Contents */}
      <AnimatePresence>
        {contentsOpen && book && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center p-6"
            style={{ background: "rgb(8 4 2 / .7)" }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setContentsOpen(false)}
            data-testid="book-contents"
          >
            <motion.div
              initial={{ scale: 0.95, y: 10 }}
              animate={{ scale: 1, y: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-md max-h-[calc(var(--app-h,100vh)*0.8)] flex flex-col rounded-lg border border-primary/40 bg-card shadow-2xl"
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-border">
                <div className="font-serif text-xl text-primary">Contents</div>
                <button onClick={() => setContentsOpen(false)} aria-label="Close" className="text-muted-foreground hover:text-foreground">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <ol className="overflow-y-auto py-2">
                {book.chapters.map((c, i) => (
                  <li key={i}>
                    <button
                      onClick={() => goChapter(i)}
                      className={`w-full text-left px-5 py-2 font-serif text-sm flex gap-3 hover:bg-primary/10 ${i === pos.chapter ? "text-primary" : "text-foreground/85"}`}
                    >
                      <span className="text-muted-foreground font-mono text-xs w-6 shrink-0 pt-0.5">{i + 1}</span>
                      <span>{c.title}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function EndPage({ last }: { last: boolean }) {
  return (
    <div className="relative h-full flex items-center justify-center italic font-serif text-sm select-none" style={{ color: "hsl(25 30% 35% / 0.7)" }}>
      <div className="text-center px-6">
        <div className="text-3xl mb-2">❦</div>
        {last ? "The End." : "End of chapter. Turn the page to read on."}
      </div>
    </div>
  );
}

export function Page({ items, number, side }: { items?: PageData; number: number; side: "left" | "right" }) {
  return (
    <div
      className={PAGE_OUTER}
      style={{ backgroundImage: "repeating-linear-gradient(0deg, transparent 0px, transparent 27px, hsl(35 25% 70% / 0.18) 28px)" }}
    >
      <div className={PAGE_INNER} style={{ color: "hsl(25 40% 18%)" }}>
        {items?.map((it, i) =>
          it.kind === "title" ? (
            <h2 key={i} className={itemClass(it)}>
              {it.text}
            </h2>
          ) : (
            <p key={i} className={itemClass(it)}>
              {it.text}
            </p>
          ),
        )}
      </div>
      <div
        className={`absolute bottom-3 ${side === "left" ? "left-4" : "right-4"} text-xs italic font-serif`}
        style={{ color: "hsl(25 30% 35% / 0.7)" }}
      >
        — {number} —
      </div>
    </div>
  );
}
