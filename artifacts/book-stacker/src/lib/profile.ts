/**
 * The player's profile picture: one of a few cozy reading-room things (no animals).
 * A saved picture that is no longer in the list falls back to the first one.
 * Saved under a book-stacker-* key, so it travels with the cloud save.
 */
import { useEffect, useState } from "react";

export type Avatar = { id: string; emoji: string; name: string; bg: string };

/** A plain soft colour behind each picture (the first value; the second is unused). */
const glow = (light: string, _deep: string) => light;

export const AVATARS: Avatar[] = [
  { id: "books", emoji: "📚", name: "Book Stack", bg: glow("#d9e8cc", "#7fa36c") },
  { id: "open-book", emoji: "📖", name: "Open Book", bg: glow("#f6e2b8", "#c8914a") },
  { id: "tea", emoji: "🍵", name: "Cup of Tea", bg: glow("#dcebd0", "#86a872") },
  { id: "coffee", emoji: "☕", name: "Morning Coffee", bg: glow("#f0d6bd", "#a8714a") },
  { id: "candle", emoji: "🕯️", name: "Candle", bg: glow("#fbe9bd", "#d9a441") },
  { id: "quill", emoji: "🪶", name: "Quill", bg: glow("#e6ddf2", "#9a86c0") },
  { id: "key", emoji: "🗝️", name: "Old Key", bg: glow("#f3e0bf", "#b98a4e") },
  { id: "clock", emoji: "🕰️", name: "Mantel Clock", bg: glow("#efdcc7", "#9c7654") },
  { id: "plant", emoji: "🪴", name: "House Plant", bg: glow("#d4e9d5", "#6f9d74") },
  { id: "mushroom", emoji: "🍄", name: "Forest Friend", bg: glow("#f6d9cf", "#c47b68") },
  { id: "moon", emoji: "🌙", name: "Night Reader", bg: glow("#d6dbf0", "#6f7bb0") },
  { id: "star", emoji: "🌟", name: "Wishing Star", bg: glow("#fdf0bf", "#e0b23f") },
  { id: "blossom", emoji: "🌸", name: "Blossom", bg: glow("#fbe0e6", "#d58ea0") },
  { id: "crystal", emoji: "🔮", name: "Crystal Ball", bg: glow("#e7dcf5", "#8a6fc0") },
  { id: "lantern", emoji: "🏮", name: "Paper Lantern", bg: glow("#fadccb", "#d06a4a") },
  { id: "scroll", emoji: "📜", name: "Old Scroll", bg: glow("#f5e7c6", "#bf9a5c") },
];

const KEY = "book-stacker-avatar";
const EVENT = "cozy-avatar";

export function loadAvatar(): Avatar {
  const id = localStorage.getItem(KEY);
  return AVATARS.find((a) => a.id === id) ?? AVATARS[0];
}

export function saveAvatar(id: string) {
  localStorage.setItem(KEY, id);
  window.dispatchEvent(new Event(EVENT));
}

export function useAvatar(): Avatar {
  const [a, setA] = useState(loadAvatar);
  useEffect(() => {
    const on = () => setA(loadAvatar());
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  return a;
}
