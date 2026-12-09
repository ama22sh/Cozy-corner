/**
 * Level lists for Discovery Mode (find hidden items in a scene) and
 * Puzzle Mode (jigsaw pictures). Pictures live in public/levels-art.
 * Add a new level by dropping its picture there and adding an entry here.
 */
const art = (name: string) => `${import.meta.env.BASE_URL}levels-art/${name}`;

export type DiscoveryLevel = {
  id: string;
  title: string;
  picture: string;
  /** Hidden items to find. */
  items: number;
  /** Time allowed, in seconds. */
  timeLimit: number;
};

export type PuzzleLevel = {
  id: string;
  title: string;
  picture: string;
  pieces: number;
};

export const discoveryLevels: DiscoveryLevel[] = [
  { id: "reading-lounge", title: "The Reading Lounge", picture: art("reading-lounge.jpg"), items: 6, timeLimit: 150 },
  { id: "scholars-desk", title: "The Scholar's Desk", picture: art("scholars-desk.jpg"), items: 6, timeLimit: 150 },
  { id: "artists-nook", title: "The Artist's Nook", picture: art("artists-nook.jpg"), items: 6, timeLimit: 150 },
  { id: "attic-collection", title: "The Attic Collection", picture: art("attic-collection.jpg"), items: 6, timeLimit: 150 },
];

export const puzzleLevels: PuzzleLevel[] = [
  { id: "library-bookshelf", title: "Library Bookshelf Puzzle", picture: art("library-bookshelf.jpg"), pieces: 1000 },
  { id: "antique-globe", title: "Antique Globe Puzzle", picture: art("antique-globe.jpg"), pieces: 500 },
  { id: "classic-books", title: "Classic Books Puzzle", picture: art("classic-books.jpg"), pieces: 750 },
  { id: "cozy-fireplace", title: "Cozy Fireplace Puzzle", picture: art("cozy-fireplace.jpg"), pieces: 1000 },
];
