/**
 * The player's profile picture: one of a few cozy characters and things.
 * Saved under a book-stacker-* key, so it travels with the cloud save.
 */
import { useEffect, useState } from "react";

export type Avatar = { id: string; emoji: string; name: string; bg: string };

export const AVATARS: Avatar[] = [
  { id: "cat", emoji: "🐱", name: "Reading Cat", bg: "#f6d9a8" },
  { id: "owl", emoji: "🦉", name: "Wise Owl", bg: "#dccaa5" },
  { id: "fox", emoji: "🦊", name: "Cozy Fox", bg: "#f3c08a" },
  { id: "bear", emoji: "🐻", name: "Tea Bear", bg: "#e2c29b" },
  { id: "bunny", emoji: "🐰", name: "Book Bunny", bg: "#f4dcd6" },
  { id: "hedgehog", emoji: "🦔", name: "Little Hedgehog", bg: "#e8d3b0" },
  { id: "books", emoji: "📚", name: "Book Stack", bg: "#cfe0c3" },
  { id: "tea", emoji: "🍵", name: "Cup of Tea", bg: "#d6e6c9" },
  { id: "candle", emoji: "🕯️", name: "Candle", bg: "#f7e3b5" },
  { id: "plant", emoji: "🪴", name: "House Plant", bg: "#cde3cf" },
  { id: "moon", emoji: "🌙", name: "Night Reader", bg: "#cbd0e6" },
  { id: "mushroom", emoji: "🍄", name: "Forest Friend", bg: "#f1d0c4" },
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
