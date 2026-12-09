/**
 * Library section with real books: public-domain classics fetched from
 * /api/books, filtered by category. Each card shows the cover (or a drawn
 * one when there is none), the author and year, a short description and,
 * once started, how far the reader has got.
 */
import { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { motion } from "framer-motion";
import { BookOpen, Loader2, Lock } from "lucide-react";
import { BOOK_CATEGORIES, listBooks, loadPosition, type BookCategory, type BookMeta } from "@/books/api";
import { classicLevel, classicsOpen, useUnlocks } from "@/lib/unlocks";

type Filter = "all" | BookCategory;

export function ClassicShelf() {
  const [, setLocation] = useLocation();
  const [books, setBooks] = useState<BookMeta[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  // More classics open as levels are finished (lib/unlocks.ts): the first ones in the list open first.
  useUnlocks();
  const openCount = classicsOpen();
  const lockLevel = (b: BookMeta) => {
    const i = (books ?? []).indexOf(b);
    return i >= openCount ? classicLevel(i) : null;
  };

  useEffect(() => {
    let live = true;
    listBooks()
      .then((b) => live && setBooks(b))
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, []);

  const shown = useMemo(() => (books ?? []).filter((b) => filter === "all" || b.category === filter), [books, filter]);
  // Only offer categories that have books.
  const cats = BOOK_CATEGORIES.filter((c) => books?.some((b) => b.category === c.id));

  return (
    <section className="mb-10" data-testid="classic-shelf">
      <div className="flex items-end justify-between gap-3 mb-3">
        <div>
          <h2 className="font-serif text-2xl text-primary">Classic Books</h2>
          <p className="text-xs text-muted-foreground italic font-serif">Full novels and tales, free to read.</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        <Pill label="All" active={filter === "all"} onClick={() => setFilter("all")} />
        {cats.map((c) => (
          <Pill key={c.id} label={c.label} active={filter === c.id} onClick={() => setFilter(c.id)} />
        ))}
      </div>

      {!books && !error && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground font-serif italic py-6">
          <Loader2 className="w-4 h-4 animate-spin" /> Gathering the classics…
        </div>
      )}
      {error && (
        <div className="text-sm text-muted-foreground font-serif italic py-6">
          The classics shelf can't be reached right now ({error})
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {shown.map((b, idx) => (
          lockLevel(b) !== null ? (
            <LockedBookCard key={b.id} book={b} index={idx} level={lockLevel(b)!} />
          ) : (
            <BookCard key={b.id} book={b} index={idx} onOpen={() => setLocation(`/book/${b.id}`)} />
          )
        ))}
      </div>
    </section>
  );
}

function BookCard({ book, index, onOpen }: { book: BookMeta; index: number; onOpen: () => void }) {
  const [coverOk, setCoverOk] = useState(!!book.cover);
  const pos = loadPosition(book.id);
  const progress = pos?.chapters ? Math.round(((pos.chapter + 1) / pos.chapters) * 100) : null;
  const label = BOOK_CATEGORIES.find((c) => c.id === book.category)?.label;
  return (
    <motion.button
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.04 * index }}
      whileHover={{ y: -3 }}
      onClick={onOpen}
      className="text-left rounded-lg border border-border bg-card/85 backdrop-blur overflow-hidden hover:border-primary/60 transition-colors flex"
      data-testid={`book-card-${book.id}`}
    >
      {/* Cover */}
      <div
        className="relative shrink-0 w-24 sm:w-28 wood-grain overflow-hidden"
        style={{ background: `linear-gradient(160deg, ${book.spine}, hsl(20 30% 14%))`, minHeight: 150 }}
      >
        {coverOk && book.cover ? (
          <img
            src={book.cover}
            alt=""
            loading="lazy"
            onError={() => setCoverOk(false)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-2 text-center">
            <div className="absolute inset-0 book-pattern opacity-25" />
            <div className="relative font-serif text-white/95 text-sm leading-tight drop-shadow">{book.title}</div>
            <div className="relative mt-1 text-[10px] uppercase tracking-wider text-amber-200/80">{book.author}</div>
          </div>
        )}
      </div>
      {/* Details */}
      <div className="p-3 min-w-0 flex flex-col">
        <div className="text-[10px] uppercase tracking-wider text-amber-400/90 mb-1">
          {label} · {book.year}
        </div>
        <div className="font-serif text-lg leading-tight text-primary">{book.title}</div>
        <div className="text-xs text-muted-foreground italic mb-1.5">{book.author}</div>
        {book.summary && <p className="font-serif text-[13px] text-foreground/80 line-clamp-3">{book.summary}</p>}
        <div className="mt-auto pt-2 flex items-center gap-2 text-xs text-muted-foreground">
          <BookOpen className="w-3.5 h-3.5" />
          {progress !== null ? (
            <>
              <div className="flex-1 h-1.5 rounded-full bg-black/40 overflow-hidden">
                <div className="h-full bg-amber-400/80" style={{ width: `${progress}%` }} />
              </div>
              <span>{progress}%</span>
            </>
          ) : (
            <span>Start reading</span>
          )}
        </div>
      </div>
    </motion.button>
  );
}

function Pill({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 rounded-full text-xs uppercase tracking-wider font-sans border transition-colors ${
        active ? "bg-primary text-primary-foreground border-primary" : "bg-card/60 border-border text-muted-foreground hover:text-foreground"
      }`}
      data-testid={`book-filter-${label.toLowerCase().replace(/\s+/g, "-")}`}
    >
      {label}
    </button>
  );
}

/** A classic not open yet: dimmed cover, title, and the level that opens it. */
function LockedBookCard({ book, index, level }: { book: BookMeta; index: number; level: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.04 * index }}
      className="rounded-lg border border-border bg-card/60 overflow-hidden flex opacity-80"
      data-testid={`book-locked-${book.id}`}
    >
      <div
        className="relative shrink-0 w-24 sm:w-28 flex items-center justify-center"
        style={{ background: `linear-gradient(160deg, ${book.spine}, hsl(20 30% 14%))`, minHeight: 150, filter: "grayscale(.7) brightness(.55)" }}
      >
        <Lock className="w-8 h-8 text-amber-100" />
      </div>
      <div className="p-3 min-w-0 flex flex-col">
        <div className="font-serif text-lg leading-tight text-primary/80">{book.title}</div>
        <div className="text-xs text-muted-foreground italic mb-1.5">{book.author}</div>
        <div className="mt-auto flex items-center gap-1.5 text-xs text-amber-300/90">
          <Lock className="w-3.5 h-3.5" /> Finish level {level} to open this book
        </div>
      </div>
    </motion.div>
  );
}
