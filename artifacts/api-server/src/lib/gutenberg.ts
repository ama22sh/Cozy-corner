/**
 * Real books for the library: public-domain classics from Project Gutenberg.
 *
 * Book details (title, author, summary, cover) come from the Gutendex API;
 * the full text comes from Gutenberg's plain-text files, with mirrors to
 * fall back on. The text is cleaned (licence header and footer, line
 * wrapping, illustration notes and _italic_ marks removed) and split into
 * chapters. Results are kept in memory and on disk, so each book is only
 * downloaded once.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

export type BookCategory = "romance" | "growingup" | "fantasy" | "mystery" | "adventure" | "horror" | "scifi" | "philosophy";

/** The books on offer, with what is known even when the API is down. */
export const CATALOG: {
  id: number;
  title: string;
  author: string;
  year: number;
  category: BookCategory;
  spine: string;
  /** Our own short description, shown on the library card. */
  blurb?: string;
  /** Gutenberg only has a plain generated cover for it: the game draws its own instead. */
  drawnCover?: boolean;
}[] = [
  { id: 1342, title: "Pride and Prejudice", author: "Jane Austen", year: 1813, category: "romance", spine: "hsl(345 45% 38%)", blurb: "Quick-witted Elizabeth Bennet and the proud Mr Darcy misjudge each other at every turn, in the most loved comedy of manners in English." },
  { id: 158, title: "Emma", author: "Jane Austen", year: 1815, category: "romance", spine: "hsl(280 30% 40%)", blurb: "Clever, kind and a little too sure of herself, Emma Woodhouse plays matchmaker for her friends, with very mixed results." },
  { id: 11, title: "Alice's Adventures in Wonderland", author: "Lewis Carroll", year: 1865, category: "fantasy", spine: "hsl(200 55% 40%)", blurb: "A bored afternoon turns strange when Alice follows a hurrying White Rabbit down a hole into a land where nothing makes sense." },
  { id: 45, title: "Anne of Green Gables", author: "L. M. Montgomery", year: 1908, category: "growingup", spine: "hsl(12 55% 42%)", blurb: "A talkative, red-haired orphan arrives by mistake at a quiet farm on Prince Edward Island, and slowly wins over everyone she meets." },
  { id: 113, title: "The Secret Garden", author: "Frances Hodgson Burnett", year: 1911, category: "growingup", spine: "hsl(120 30% 34%)", blurb: "Lonely Mary Lennox finds the key to a locked, forgotten garden, and as she brings it back to life, it changes her and everyone around her." },
  { id: 47, title: "Anne of Avonlea", author: "L. M. Montgomery", year: 1909, category: "growingup", spine: "hsl(25 50% 40%)", blurb: "Anne, now sixteen, becomes the village schoolteacher, with new pupils, new neighbours and a pair of lively twins to look after." },
  { id: 514, title: "Little Women", author: "Louisa May Alcott", year: 1868, category: "growingup", spine: "hsl(330 35% 40%)", blurb: "Meg, Jo, Beth and Amy March grow up together, sharing plays, letters, quarrels and big dreams in their small, loving home." },
  // (Heidi was here, but every English text of it on Gutenberg is a translation
  // whose translator's rights can't be confirmed outside the US, so it was swapped out.)
  { id: 146, title: "A Little Princess", author: "Frances Hodgson Burnett", year: 1905, category: "growingup", spine: "hsl(268 35% 42%)", blurb: "Sara Crewe goes from pampered pupil to penniless servant overnight, but her kindness and imagination keep her a princess at heart.", drawnCover: true },
  { id: 1450, title: "Pollyanna", author: "Eleanor H. Porter", year: 1913, category: "growingup", spine: "hsl(48 60% 40%)", blurb: "An orphan girl plays her \"glad game\", finding something to be glad about in everything, and slowly brightens a whole town." , drawnCover: true },
  { id: 2680, title: "Meditations", author: "Marcus Aurelius", year: 180, category: "philosophy", spine: "hsl(42 45% 35%)", blurb: "A Roman emperor's private notes on duty, calm and how to live well: the founding book of Stoic thought." },
];

export type BookMeta = (typeof CATALOG)[number] & {
  summary: string | null;
  cover: string | null;
  subjects: string[];
  downloads: number | null;
};

export type Chapter = { title: string; paragraphs: string[] };
export type BookText = { id: number; chapters: Chapter[]; words: number };

const UA = { "User-Agent": "BookStacker/1.0 (reading room)" };

async function fetchWithTimeout(url: string, ms: number): Promise<Response> {
  return fetch(url, { headers: UA, signal: AbortSignal.timeout(ms), redirect: "follow" });
}

/* ───────────── Disk cache (temp folder: survives restarts, safe to delete) ───────────── */
const CACHE_DIR = path.join(tmpdir(), "book-stacker-books");

async function readCache<T>(name: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(path.join(CACHE_DIR, name), "utf8")) as T;
  } catch {
    return null;
  }
}
async function writeCache(name: string, data: unknown) {
  try {
    await mkdir(CACHE_DIR, { recursive: true });
    await writeFile(path.join(CACHE_DIR, name), JSON.stringify(data));
  } catch {
    /* caching is best effort */
  }
}

/* ───────────── Details ───────────── */
type GutendexBook = {
  id: number;
  summaries?: string[];
  subjects?: string[];
  download_count?: number;
  formats?: Record<string, string>;
};

const metaMemo = new Map<number, BookMeta>();

/**
 * Every book's details right away: looked-up details where known, the
 * catalog's own otherwise. Missing ones are looked up in the background,
 * one at a time, for the next request.
 */
let refreshing = false;
/** One book's details without waiting: known details, or the catalog's while they are looked up. */
export function peekMeta(id: number): BookMeta | null {
  return listMeta().find((b) => b.id === id) ?? null;
}

export function listMeta(): BookMeta[] {
  const missing = CATALOG.filter((b) => !metaMemo.has(b.id));
  if (missing.length && !refreshing) {
    refreshing = true;
    void (async () => {
      for (const b of missing) await getMeta(b.id).catch(() => null);
      refreshing = false;
    })();
  }
  return CATALOG.map(
    (b) => metaMemo.get(b.id) ?? { ...b, summary: b.blurb ?? null, cover: `/api/books/${b.id}/cover`, subjects: [], downloads: null },
  );
}

/** Details for one book; falls back to the catalog entry when the API is unreachable. */
export async function getMeta(id: number): Promise<BookMeta | null> {
  const base = CATALOG.find((b) => b.id === id);
  if (!base) return null;
  const memo = metaMemo.get(id);
  if (memo) return memo;
  const cached = await readCache<BookMeta>(`meta-${id}.json`);
  if (cached) {
    metaMemo.set(id, cached);
    return cached;
  }
  let meta: BookMeta = { ...base, summary: base.blurb ?? null, cover: `/api/books/${id}/cover`, subjects: [], downloads: null };
  try {
    const res = await fetchWithTimeout(`https://gutendex.com/books/${id}/`, 30000);
    if (res.ok) {
      const g = (await res.json()) as GutendexBook;
      meta = {
        ...base,
        // Gutendex summaries end with an "(This is an automatically generated summary.)" note.
        summary: base.blurb ?? g.summaries?.[0]?.replace(/\s*\(This is an automatically generated summary\.\)\s*$/, "").trim() ?? null,
        // Served through our own /api/books/:id/cover (mirrors, cached): browsers can't always reach Gutenberg.
        cover: `/api/books/${id}/cover`,
        subjects: (g.subjects ?? []).slice(0, 4),
        downloads: g.download_count ?? null,
      };
      // Only remember full answers, so a failed lookup is retried later.
      metaMemo.set(id, meta);
      await writeCache(`meta-${id}.json`, meta);
    }
  } catch {
    /* API down: serve what the catalog knows */
  }
  return meta;
}

/* ───────────── Text ───────────── */
const textSources = (id: number) => [
  `https://www.gutenberg.org/cache/epub/${id}/pg${id}.txt`,
  `https://gutenberg.pglaf.org/cache/epub/${id}/pg${id}.txt`,
  `https://aleph.gutenberg.org/cache/epub/${id}/pg${id}.txt`,
];

async function downloadText(id: number): Promise<string> {
  let last = "no source answered";
  for (const url of textSources(id)) {
    try {
      const res = await fetchWithTimeout(url, 75000);
      const body = await res.text();
      // A maintenance page comes back as HTML; only real ebooks have the START marker.
      if (res.ok && /\*\*\* ?START OF (THE|THIS) PROJECT GUTENBERG/i.test(body)) return body;
      last = `${url}: ${res.status}`;
    } catch (e) {
      last = `${url}: ${(e as Error).message}`;
    }
  }
  throw new Error(`Could not download book ${id} (${last})`);
}

/** Numbers written as words, "one" to "ninety-nine" ("Chapter Twenty-One"). */
const NUMBER_WORD =
  "(?:(?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?:-(?:one|two|three|four|five|six|seven|eight|nine))?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen)";
/** "CHAPTER I", "Chapter 12.", "LETTER 1", "Stave One", "CHAPTER TWENTY-ONE"… (any case), with an optional title after. */
const NAMED_HEADING = new RegExp(
  `^(?:chapter|book|part|letter|stave|section)\\s+(?:[ivxlcdm]+|\\d+|${NUMBER_WORD})\\b[.:]?(?:\\s+.*)?$`,
  "i",
);
/**
 * "I.", "12", "XII", "I. A SCANDAL IN BOHEMIA", "I The Old Sea-dog at the Admiral Benbow",
 * "IV. MR. BADGER", "XI. “LIKE SUMMER TEMPESTS CAME HIS TEARS”", "THE FIRST BOOK",
 * "INTRODUCTION"… A title after a Roman numeral starts with a capital (or an opening
 * quote) and does not end like a sentence (so "I said so." is not a heading).
 */
const NUMBERED_HEADING =
  /^(?:\d{1,3}\.?|[IVXLC]+\.?(?:\s+[“"]?[A-Z][\w'’,.\-! ]{1,60}[\w!?’”"])?|THE\s+[A-Z]+\s+BOOK\.?|INTRODUCTION|PREFACE|APPENDIX|NOTES|GLOSSARY|INDEX)$/;
/** A short line in capitals with no sentence end, e.g. "STORY OF THE DOOR" (books whose chapters have only titles). */
const CAPS_HEADING = /^[A-Z][A-Z'’,.\-! ]{2,48}[A-Z!]\.?$/;

/** How headings are spotted: the usual patterns, titles in capitals, or the book's own contents list. */
type HeadingMode = { caps?: boolean; contents?: Set<string> };

const norm = (s: string) => s.replace(/[“”"’'.,!?\-—]/g, "").replace(/\s+/g, " ").trim().toLowerCase();

function isHeading(p: string, mode: HeadingMode): boolean {
  const s = p.replace(/[\][]/g, "").trim();
  if (s.length > 80) return false;
  if (mode.contents) return mode.contents.has(norm(s));
  return NAMED_HEADING.test(s) || NUMBERED_HEADING.test(s) || (!!mode.caps && CAPS_HEADING.test(s) && s.split(" ").length <= 8);
}

/**
 * The entries of a "Contents" list near the start of the book, one per line,
 * up to the first gap of two blank lines. Returns null when there is none.
 */
function contentsEntries(text: string): Set<string> | null {
  const lines = text.split("\n");
  const at = lines.findIndex((l, i) => i < lines.length * 0.1 && /^\s*(table of )?contents\.?\s*$/i.test(l));
  if (at < 0) return null;
  const entries = new Set<string>();
  let blanks = 0;
  for (let i = at + 1; i < lines.length && i < at + 200; i++) {
    const l = lines[i].trim();
    if (!l) {
      if (++blanks >= 2 && entries.size) break;
      continue;
    }
    blanks = 0;
    // Drop page numbers at the end of an entry ("The White Seal ..... 45").
    const entry = norm(l.replace(/[.\s]*\d+$/, ""));
    if (entry && entry.length <= 70) entries.add(entry);
  }
  return entries.size >= 3 ? entries : null;
}

const GUTENBERG_MENTION = /gutenberg|pglaf|pgdp\.net|distributed proofread/i;
const CREDIT_LINE = /^(?:produced by|e-?text (?:prepared|produced) by|transcribed (?:from|by)|transcriber'?s? note|html version by|this (?:file|e-?book) was produced)/i;

/** Strip the licence, unwrap lines into paragraphs and split into chapters. */
export function parseBook(id: number, raw: string): BookText {
  let text = raw.replace(/\r\n?/g, "\n");
  const start = text.search(/\*\*\* ?START OF (THE|THIS) PROJECT GUTENBERG[^\n]*\n/i);
  if (start >= 0) text = text.slice(text.indexOf("\n", start) + 1);
  const end = text.search(/\*\*\* ?END OF (THE|THIS) PROJECT GUTENBERG/i);
  if (end >= 0) text = text.slice(0, end);

  const paragraphs = text
    .split(/\n\s*\n/)
    .map((block) =>
      block
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean)
        .join(" ")
        .replace(/\[(?:Illustration|Picture)[^\]]*\]/gi, "")
        .replace(/_([^_]+)_/g, "$1")
        .replace(/\s{2,}/g, " ")
        .trim(),
    )
    .filter((p) => p && !/^[*\s.]+$/.test(p))
    // Nothing that names Project Gutenberg (its name is a trademark: with every
    // mention removed, the text is free to use), nor volunteers' credit lines.
    .filter((p) => !GUTENBERG_MENTION.test(p) && !CREDIT_LINE.test(p));

  // The story ends at "THE END" (anything after is a printer's note or an ad).
  const theEnd = paragraphs.findIndex((p, i) => i > paragraphs.length * 0.8 && /^(THE END|FINIS)\.?$/i.test(p));
  if (theEnd >= 0) paragraphs.length = theEnd + 1;

  // Group into chapters at each heading.
  type Draft = { title: string; paragraphs: string[] };
  const size = (d: Draft) => d.paragraphs.reduce((a, p) => a + p.length, 0);
  const group = (mode: HeadingMode) => {
    const out: Draft[] = [{ title: "Opening", paragraphs: [] }];
    for (const p of paragraphs) {
      const cur = out[out.length - 1];
      if (isHeading(p, mode)) out.push({ title: tidyTitle(p), paragraphs: [] });
      // A bare number ("I.") followed by a short title line: join them ("I. A Scandal in Bohemia").
      else if (
        out.length > 1 &&
        cur.paragraphs.length === 0 &&
        /^[IVXLC\d]+\.?$/.test(cur.title) &&
        p.length <= 70 &&
        !/[a-z][.!?]["”’]?$/.test(p)
      )
        cur.title = `${cur.title.replace(/\.$/, "")}. ${tidyTitle(p)}`;
      else cur.paragraphs.push(p);
    }
    // Books with titled chapters that have numbered parts inside ("I. A SCANDAL IN
    // BOHEMIA", then "I.", "II.", "III."): the bare numbers are parts, not chapters.
    const bare = (d: Draft) => /^[IVXLC\d]+$/.test(d.title);
    if (out.some((d, i) => i > 0 && !bare(d)) && out.some((d, i) => i > 0 && bare(d)))
      return out.reduce<Draft[]>((acc, d, i) => {
        if (i > 0 && bare(d)) acc[acc.length - 1].paragraphs.push(...d.paragraphs);
        else acc.push(d);
        return acc;
      }, []);
    return out;
  };
  // Table-of-contents lines become headings with no text: those are merged away below.
  const realOf = (d: Draft[]) => d.filter((x, i) => i > 0 && size(x) >= 600);
  // Usual headings first; then the book's own contents list; then titles in capitals.
  const contents = contentsEntries(text);
  const tries: HeadingMode[] = [{}, ...(contents ? [{ contents }] : []), { caps: true }];
  let drafts: Draft[] = [];
  let real: Draft[] = [];
  for (const mode of tries) {
    drafts = group(mode);
    real = realOf(drafts);
    if (real.length >= 2) break;
  }
  let chapters: Chapter[];
  if (real.length >= 2) {
    const firstReal = drafts.indexOf(real[0]);
    // A long opening (a preface, an introduction) is kept; a title page is not.
    const opening = drafts.slice(0, firstReal).flatMap((d) => d.paragraphs);
    const openingSize = opening.reduce((a, p) => a + p.length, 0);
    chapters = [
      ...(openingSize >= 2500 ? [{ title: "Introduction", paragraphs: opening }] : []),
      // Tiny chapters after the first real one (a stray heading) join the one before.
      ...drafts.slice(firstReal).reduce<Chapter[]>((acc, d) => {
        if (size(d) < 600 && acc.length) acc[acc.length - 1].paragraphs.push(...d.paragraphs);
        else acc.push({ title: d.title, paragraphs: d.paragraphs });
        return acc;
      }, []),
    ];
  } else {
    // No chapter headings found: cut into parts of about 12,000 characters.
    chapters = [];
    let cur: Chapter | null = null;
    let n = 0;
    for (const p of paragraphs) {
      if (!cur || n > 12000) {
        cur = { title: `Part ${chapters.length + 1}`, paragraphs: [] };
        chapters.push(cur);
        n = 0;
      }
      cur.paragraphs.push(p);
      n += p.length;
    }
  }
  const words = chapters.reduce((a, c) => a + c.paragraphs.reduce((b, p) => b + p.split(/\s+/).length, 0), 0);
  return { id, chapters, words };
}

/** "CHAPTER I." → "Chapter I"; "I. A SCANDAL IN BOHEMIA" → "I. A Scandal in Bohemia". */
function tidyTitle(t: string): string {
  const s = t.replace(/[\][]/g, "").replace(/[.:]+$/, "").trim();
  // "CHAPTER I. Down the Rabbit-Hole" → "Chapter I. Down the Rabbit-Hole"
  if (s !== s.toUpperCase()) return s.replace(/^(CHAPTER|LETTER|BOOK|PART|STAVE|SECTION)\b/, (w) => w.charAt(0) + w.slice(1).toLowerCase());
  const small = new Set(["a", "an", "and", "the", "of", "in", "on", "to", "for", "at", "by", "with"]);
  const isNumber = new RegExp(`^(?:[ivxlcdm\\d]+|${NUMBER_WORD})\\.?$`, "i");
  return (
    s
      .toLowerCase()
      .split(" ")
      .map((w, i, all) =>
        /^[ivxlcdm]+\.?$/.test(w) || /^(?:\p{L}\.)+\p{L}?$/u.test(w)
          ? // Roman numerals and initials ("P.C.") in capitals.
            w.toUpperCase()
          : // Small words stay lowercase, except first or right after a number ("XII. The …").
            i > 0 && small.has(w) && !isNumber.test(all[i - 1])
            ? w
            : // Capitalise the first letter, after any opening quote ("“like" → "“Like").
              w.replace(/^([“"‘']?)(\p{L})/u, (_, q: string, c: string) => q + c.toUpperCase()),
      )
      .join(" ")
      // "Chapter One Playing Pilgrims" → "Chapter One: Playing Pilgrims".
      .replace(new RegExp(`^((?:Chapter|Book|Part|Letter|Stave|Section) ${NUMBER_WORD}) (?=\\S)`, "i"), "$1: ")
      // "Twenty-one" → "Twenty-One".
      .replace(/(ty)-(\p{Ll})/gu, (_, a: string, b: string) => `${a}-${b.toUpperCase()}`)
  );
}

const textMemo = new Map<number, Promise<BookText>>();

/** The cleaned text of a book, split into chapters. */
export function getText(id: number): Promise<BookText> {
  const memo = textMemo.get(id);
  if (memo) return memo;
  const job = (async () => {
    const cached = await readCache<BookText>(`text-v2-${id}.json`);
    if (cached) return cached;
    const book = parseBook(id, await downloadText(id));
    await writeCache(`text-v2-${id}.json`, book);
    return book;
  })();
  textMemo.set(id, job);
  // A failed download is forgotten so the next request tries again.
  job.catch(() => textMemo.delete(id));
  return job;
}

/* ───────────── Covers ───────────── */
const coverMemo = new Map<number, Promise<Buffer | null>>();

/** A book's cover image (JPEG) from Gutenberg or a mirror, cached on disk; null when none answers. */
export function getCover(id: number): Promise<Buffer | null> {
  if (CATALOG.find((b) => b.id === id)?.drawnCover) return Promise.resolve(null);
  const memo = coverMemo.get(id);
  if (memo) return memo;
  const job = (async () => {
    const file = path.join(CACHE_DIR, `cover-${id}.jpg`);
    try {
      return await readFile(file);
    } catch {
      /* not cached yet */
    }
    for (const src of textSources(id)) {
      try {
        const res = await fetchWithTimeout(src.replace(/\.txt$/, ".cover.medium.jpg"), 30000);
        if (!res.ok || !res.headers.get("content-type")?.startsWith("image/")) continue;
        const buf = Buffer.from(await res.arrayBuffer());
        try {
          await mkdir(CACHE_DIR, { recursive: true });
          await writeFile(file, buf);
        } catch {
          /* best effort */
        }
        return buf;
      } catch {
        /* try the next mirror */
      }
    }
    return null;
  })();
  coverMemo.set(id, job);
  // Forget a miss so a later request tries again.
  void job.then((b) => {
    if (!b) coverMemo.delete(id);
  });
  return job;
}
