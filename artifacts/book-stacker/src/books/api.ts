/**
 * Real books for the library: public-domain classics served by our API
 * server (/api/books), which gets them from Project Gutenberg.
 */
export type BookCategory = "romance" | "growingup" | "fantasy" | "mystery" | "adventure" | "horror" | "scifi" | "philosophy";

export const BOOK_CATEGORIES: { id: BookCategory; label: string }[] = [
  { id: "romance", label: "Romance" },
  { id: "growingup", label: "Coming of Age" },
  { id: "fantasy", label: "Fantasy" },
  { id: "mystery", label: "Mystery" },
  { id: "adventure", label: "Adventure" },
  { id: "horror", label: "Horror" },
  { id: "scifi", label: "Science Fiction" },
  { id: "philosophy", label: "Philosophy" },
];

export type BookMeta = {
  id: number;
  title: string;
  author: string;
  year: number;
  category: BookCategory;
  spine: string;
  summary: string | null;
  cover: string | null;
  subjects: string[];
  downloads: number | null;
};

export type Chapter = { title: string; paragraphs: string[] };
export type Book = BookMeta & { chapters: Chapter[]; words: number };

const API = `${import.meta.env.BASE_URL.replace(/\/$/, "")}/api`;

/**
 * Inside the Android app the game runs from files packed in the APK, with no
 * server. mobile/scripts/sync-game.mjs then also packs the library as files:
 * library/books.json, library/book-<id>.json and library/cover-<id>.jpg.
 */
const PACKED = import.meta.env.VITE_HASH_ROUTER === "1";
const paths = {
  list: () => (PACKED ? "./library/books.json" : `${API}/books`),
  book: (id: number) => (PACKED ? `./library/book-${id}.json` : `${API}/books/${id}`),
};

/** Packed files: fetch() can not read file:// pages, XMLHttpRequest can (the app's WebView allows it). */
function getPacked<T>(path: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const missing = () => reject(new Error("This book is not packed in the app yet."));
    xhr.open("GET", path);
    xhr.onload = () => {
      // file:// answers with status 0 on success.
      if ((xhr.status === 0 || xhr.status === 200) && xhr.responseText) {
        try {
          resolve(JSON.parse(xhr.responseText) as T);
        } catch {
          reject(new Error("This book's file is damaged."));
        }
      } else missing();
    };
    xhr.onerror = missing;
    xhr.send();
  });
}

async function getJson<T>(url: string): Promise<T> {
  if (PACKED) return getPacked<T>(url);
  const res = await fetch(url);
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.error ?? `The library could not be reached (${res.status}).`);
  }
  return res.json() as Promise<T>;
}

export const listBooks = () => getJson<{ books: BookMeta[] }>(paths.list()).then((r) => r.books);

/** Books already downloaded this visit (they are large, so they stay in memory only). */
const loaded = new Map<number, Promise<Book>>();
export function getBook(id: number): Promise<Book> {
  let p = loaded.get(id);
  if (!p) {
    p = getJson<Book>(paths.book(id));
    loaded.set(id, p);
    p.catch(() => loaded.delete(id));
  }
  return p;
}

/** Reading time at about 230 words a minute, e.g. "2 h 10 min". */
export function readingTime(words: number): string {
  const min = Math.round(words / 230);
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`;
}

/* ───────────── Where the reader left off (per book, in this browser) ───────────── */
export type BookPosition = { chapter: number; spread: number; chapters?: number };
const posKey = (id: number) => `book-pos-${id}`;

export function loadPosition(id: number): BookPosition | null {
  try {
    const raw = localStorage.getItem(posKey(id));
    return raw ? (JSON.parse(raw) as BookPosition) : null;
  } catch {
    return null;
  }
}
export function savePosition(id: number, pos: BookPosition) {
  try {
    localStorage.setItem(posKey(id), JSON.stringify(pos));
  } catch {
    /* storage unavailable: the place just isn't remembered */
  }
}
