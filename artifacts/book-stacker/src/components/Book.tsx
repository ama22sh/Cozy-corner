import { useMemo } from "react";
import type { BookData } from "@/game/types";
import { getBookDims, LAYERS } from "@/game/gameLogic";
import {
  Anchor,
  Atom,
  Award,
  BookOpen,
  Brain,
  Castle,
  ChartColumn,
  Compass,
  Crown,
  Feather,
  Flame,
  Gem,
  Globe,
  Heart,
  Hourglass,
  KeyRound,
  Landmark,
  Leaf,
  Map,
  Moon,
  Mountain,
  Music,
  Palette,
  PenLine,
  Scale,
  ScrollText,
  Search,
  Shell,
  Sigma,
  Skull,
  Snowflake,
  Sparkles,
  Star,
  Stethoscope,
  Sun,
  Sword,
  TreeDeciduous,
  User,
  UtensilsCrossed,
  Waves,
  type LucideIcon,
} from "lucide-react";

/* ───────────────────────── Leather palette ─────────────────────────
 * Each level colour maps to a family of leathers; the book id picks one
 * so a shelf of "blue" books still mixes navy, teal and indigo like a
 * real antique collection.                                            */
export type Leather = { main: string; dark: string; light: string; cream?: boolean };

const L = (h: number, s: number, l: number): Leather => ({
  main: `hsl(${h} ${s}% ${l}%)`,
  dark: `hsl(${h} ${s}% ${Math.max(6, l - 12)}%)`,
  light: `hsl(${h} ${s}% ${l + 10}%)`,
});

const CRIMSON = L(2, 58, 32);
const BURGUNDY = L(350, 50, 26);
const FOREST = L(148, 38, 24);
const PINE = L(160, 35, 18);
const NAVY = L(222, 48, 28);
const INDIGO = L(230, 42, 22);
const TEAL = L(186, 45, 26);
const PURPLE = L(275, 32, 30);
const TAN = L(28, 55, 36);
const CHESTNUT = L(20, 50, 27);
const COCOA = L(18, 38, 20);
const CHARCOAL = L(25, 8, 14);
const CREAM: Leather = { main: "hsl(40 45% 80%)", dark: "hsl(36 35% 66%)", light: "hsl(42 55% 88%)", cream: true };

const FAMILIES: Record<string, Leather[]> = {
  red: [CRIMSON, BURGUNDY, PURPLE],
  emerald: [FOREST, PINE, TEAL],
  blue: [NAVY, INDIGO, TEAL],
  amber: [TAN, CHESTNUT, COCOA],
  stone: [CHARCOAL, COCOA, CREAM],
};

function hash(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** Pieces split from one book share its look. */
const seriesKey = (book: BookData) => (book.series?.id ?? book.id) + book.title;

export function leatherFor(book: BookData): Leather {
  const family = book.color.match(/bg-(\w+)-/)?.[1] ?? "amber";
  const options = FAMILIES[family] ?? FAMILIES.amber;
  return options[hash(seriesKey(book)) % options.length];
}

/* ───────────────────────── Genre icons ─────────────────────────────
 * Titles are matched by keyword first; anything else gets a stable
 * icon from the general set based on its title.                       */
const KEYWORD_ICONS: [RegExp, LucideIcon][] = [
  [/atlas|meridian|survey|geograph|map|parallel|world|globe/i, Globe],
  [/theorem|proof|lemma|postulate|corollar|conjecture|vertex|math|equation|omega|sigma|number|geometr/i, Sigma],
  [/cosmos|galax|nebula|quasar|pulsar|void|star|astro|comet|orbit/i, Sparkles],
  [/moon|lunar|night|dusk|eclipse/i, Moon],
  [/sun|solar|dawn|zenith|equinox|solstice/i, Sun],
  [/rune|glyph|symbol|seal|tablet|scroll|manuscript|folio|pamphlet|errata|index|codex|philosoph/i, ScrollText],
  [/fantasy|magic|spell|potion|enchant/i, Sparkles],
  [/literature|folklore|tale/i, BookOpen],
  [/gospel|scripture|genesis|proverb|psalm|wisdom|dictionar|lexicon|volume|tome/i, BookOpen],
  [/justice|edict|law|decree|verdict|court/i, Scale],
  [/minotaur|daedalus|myth|epic|saga|legend|relic|remnant|monolith|lintel|ruin|ancient|temple|era|epoch|histor/i, Landmark],
  [/fable|poem|poetr|verse|sonnet|ballad|ode/i, Feather],
  [/journal|note|ledger|margin|diary|letter|memoir|imprint|mark|draft/i, PenLine],
  [/peak|summit|ridge|spire|pinnacle|mountain|cliff|crag/i, Mountain],
  [/key|vault|lock|cipher|secret/i, KeyRound],
  [/flame|fire|ember|ash|forge/i, Flame],
  [/crown|crest|king|queen|throne|royal/i, Crown],
  [/sleet|hail|frost|snow|ice|winter|glacier/i, Snowflake],
  [/corridor|dead end|crossroad|junction|threshold|passage|path|journey|explor|voyage|adventur|compass/i, Compass],
  [/eternit|hour|time|clock|age|echo/i, Hourglass],
  [/recipe|kitchen|feast|cook/i, UtensilsCrossed],
  [/leaf|leaves|botan|garden|flower|herb|thread|root/i, Leaf],
  [/tree|forest|grove|encyclop/i, TreeDeciduous],
  [/ocean|sea|tide|wave|river|harbor|harbour/i, Waves],
  [/shadow|horror|dread|ghost|skull|bone|crypt/i, Skull],
  [/sword|blade|war|battle|thrill|knight/i, Sword],
  [/heart|love|romance|rose/i, Heart],
  [/mind|psych|dream|thought|brain/i, Brain],
  [/science|atom|alchem|element|chemist|physic/i, Atom],
  [/art|paint|sketch|colou?r|canvas/i, Palette],
  [/music|song|hymn|melod/i, Music],
  [/medic|heal|cure|remed/i, Stethoscope],
  [/econom|trade|market|coin|ledger/i, ChartColumn],
  [/detect|myster|clue|riddle|search/i, Search],
  [/biograph|life|portrait|person/i, User],
  [/classic|laurel|honou?r|prize/i, Award],
  [/castle|fort|keep|tower|citadel/i, Castle],
  [/gem|jewel|crystal|diamond/i, Gem],
  [/shell|coast|shore/i, Shell],
  [/anchor|ship|sail|naval/i, Anchor],
  [/chart|chronicle|region|land/i, Map],
];

const FALLBACK_ICONS: LucideIcon[] = [
  BookOpen, Feather, Landmark, Compass, Leaf, Star, Globe, ScrollText,
  Sparkles, Crown, Atom, Palette, Moon, Scale, Brain, Award, Gem, TreeDeciduous,
];

export function iconFor(title: string): LucideIcon {
  for (const [re, Icon] of KEYWORD_ICONS) if (re.test(title)) return Icon;
  return FALLBACK_ICONS[hash(title) % FALLBACK_ICONS.length];
}

/* ───────────────────────── Small gold ornaments ─────────────────── */
function Ornament({ kind, size, color }: { kind: BookData["pattern"]; size: number; color: string }) {
  const s = size;
  const common = { width: s, height: s, viewBox: "0 0 20 20", fill: "none", stroke: color, strokeWidth: 1.6 };
  switch (kind) {
    case "lines":
    case "double-lines":
      return (
        <svg {...common}>
          <rect x="6" y="3" width="8" height="14" rx="0.5" />
          <rect x="8.3" y="5.5" width="3.4" height="9" fill={color} stroke="none" opacity="0.55" />
        </svg>
      );
    case "stars":
    case "dots":
      return (
        <svg {...common} fill={color} stroke="none">
          <path d="M10 1.5 L11.6 8.4 L18.5 10 L11.6 11.6 L10 18.5 L8.4 11.6 L1.5 10 L8.4 8.4 Z" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <path d="M10 2 L17 10 L10 18 L3 10 Z" />
          <path d="M10 6.5 L13.2 10 L10 13.5 L6.8 10 Z" fill={color} stroke="none" />
        </svg>
      );
  }
}

/** Width of a spine title in ems (font size 1), measured with the spine's
 *  font and 0.05em letter spacing; cached per text. */
const emCache: Record<string, number> = {};
let measureCtx: CanvasRenderingContext2D | null | undefined;
function emWidth(text: string, upper: boolean): number {
  const t = upper ? text.toUpperCase() : text;
  const key = (upper ? "U:" : "n:") + t;
  const cached = emCache[key];
  if (cached !== undefined) return cached;
  if (measureCtx === undefined && typeof document !== "undefined") {
    measureCtx = document.createElement("canvas").getContext("2d");
  }
  let width = t.length * (upper ? 0.8 : 0.62); // fallback estimate
  if (measureCtx) {
    measureCtx.font = "600 100px Lora, Georgia, serif";
    width = measureCtx.measureText(t).width / 100 + t.length * 0.05;
  }
  // Leave a little slack for font hinting.
  emCache[key] = width * 1.04;
  return emCache[key];
}

/* ───────────────────────── One physical book ────────────────────── */

type SpineProps = {
  w: number;
  h: number;
  leather: Leather;
  Icon: LucideIcon;
  title: string;
  /** Shorter titles to fall back on, in order, when the full one can't be read. */
  altTitles?: string[];
  pattern: BookData["pattern"];
  tone?: number; // small lightness shift so volumes in a set don't look cloned
};

export function Spine({ w, h, leather, Icon, title, altTitles = [], pattern, tone = 0 }: SpineProps) {
  const flat = w >= h; // lying flat (title reads left→right) vs upright
  const thick = Math.min(w, h);
  const long = Math.max(w, h);

  const gold = leather.cream ? "hsl(36 70% 34%)" : "hsl(42 72% 62%)";
  const goldSoft = leather.cream ? "hsl(36 60% 38% / 0.85)" : "hsl(42 72% 62% / 0.85)";
  const bandGap = Math.max(2, Math.round(thick * 0.07));
  // Short spines get tighter margins so longer names still fit.
  const short = Math.max(w, h) < 60;
  const padStart = bandGap + (short ? 1 : 3);
  const padEnd = bandGap + (short ? 5 : 8); // the gilded bands sit at this end
  const gap = Math.max(2, Math.round(thick * 0.08));
  const iconSize = Math.round(Math.max(7, Math.min(thick * 0.32, 14)));
  const ornSize = Math.round(iconSize * 0.7);

  // Fit the name, trying in order: emblem + title + ornament, emblem +
  // title, title alone, then the same in normal case (narrower than
  // capitals), then the bare name without its volume numeral. Text widths
  // are measured, not guessed, so the full name shows whenever it can.
  const maxFont = Math.min(thick * 0.55, 12);
  const readable = Math.min(maxFont, 7);
  const room = long - padStart - padEnd;
  const name = altTitles[0] ?? title; // title without the volume numeral
  const fitFor = (t: string, upper: boolean, r: number) => Math.min(maxFont, r / emWidth(t, upper));
  type Option = { text: string; upper: boolean; icon: boolean; orn: boolean };
  const options: Option[] = [
    { text: title, upper: true, icon: true, orn: true },
    { text: title, upper: true, icon: true, orn: false },
    { text: title, upper: true, icon: false, orn: false },
    { text: title, upper: false, icon: false, orn: false },
    ...(name !== title
      ? [
          { text: name, upper: true, icon: false, orn: false },
          { text: name, upper: false, icon: false, orn: false },
        ]
      : []),
  ];
  const sizeOf = (o: Option) =>
    fitFor(o.text, o.upper, room - (o.icon ? iconSize + gap : 0) - (o.orn ? ornSize + gap : 0));
  // First option that reads comfortably; otherwise the largest the name
  // itself can be; only if even that is too small fall back to the numeral.
  let choice = options.find((o) => sizeOf(o) >= readable);
  if (!choice) {
    choice = options.slice(2).reduce((best, o) => (sizeOf(o) > sizeOf(best) ? o : best), options[2]);
    if (sizeOf(choice) < 4.6 && altTitles[1]) choice = { text: altTitles[1], upper: true, icon: false, orn: false };
  }
  const text = choice.text;
  const upper = choice.upper;
  const fontSize = sizeOf(choice);
  let showIcon = choice.icon;
  const showOrnament = choice.orn;
  const showTitle = thick >= 7 && fontSize >= 4.6;
  if (!showTitle) showIcon = true;

  // Two gilded lines near one end only: the right end of a flat book, the top of an upright one.
  const band = `linear-gradient(${goldSoft}, ${goldSoft})`;
  const bands: React.CSSProperties = flat
    ? {
        backgroundImage: `${band}, ${band}`,
        backgroundSize: "1.5px 100%, 1.5px 100%",
        backgroundPosition: `calc(100% - ${bandGap}px) 0, calc(100% - ${bandGap + 4}px) 0`,
      }
    : {
        backgroundImage: `${band}, ${band}`,
        backgroundSize: "100% 1.5px, 100% 1.5px",
        backgroundPosition: `0 ${bandGap}px, 0 ${bandGap + 4}px`,
      };

  return (
    <div
      className="relative book-spine"
      style={{
        width: w,
        height: h,
        background: `linear-gradient(${flat ? "180deg" : "90deg"},
          ${leather.dark} 0%, ${leather.light} 22%, ${leather.main} 50%, ${leather.main} 70%, ${leather.dark} 100%)`,
        filter: tone ? `brightness(${1 + tone})` : undefined,
        borderRadius: 3,
        overflow: "hidden",
        flexShrink: 0,
      }}
    >
      {/* Leather grain (left out on phones — see .book-grain in index.css) */}
      <div
        aria-hidden
        className="book-grain absolute inset-0 pointer-events-none"
        style={{
          backgroundImage:
            "radial-gradient(rgba(0,0,0,.18) 0.6px, transparent 1px), radial-gradient(rgba(255,255,255,.06) 0.6px, transparent 1px)",
          backgroundSize: "3px 3px, 5px 5px",
          backgroundPosition: "0 0, 1px 2px",
          mixBlendMode: "multiply",
        }}
      />
      {/* Gilded bands (one end) */}
      <div aria-hidden className="absolute inset-0 pointer-events-none" style={{ ...bands, backgroundRepeat: "no-repeat" }} />

      {/* Emblem · title · ornament, all stamped straight onto the leather */}
      <div
        className="absolute inset-0 flex items-center justify-center"
        style={{
          flexDirection: flat ? "row" : "column",
          padding: flat ? `0 ${padEnd}px 0 ${padStart}px` : `${padEnd}px 0 ${padStart}px`,
          gap,
        }}
      >
        {showIcon && (
          <Icon aria-hidden style={{ width: iconSize, height: iconSize, color: gold, flexShrink: 0 }} strokeWidth={1.8} />
        )}
        {showTitle && (
          <span
            className="font-book text-center min-w-0 min-h-0"
            style={{
              color: gold,
              fontSize,
              lineHeight: 1,
              fontWeight: 600,
              letterSpacing: "0.05em",
              textTransform: upper ? "uppercase" : "none",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textShadow: leather.cream
                ? "0 1px 0 rgba(255,255,255,.5)"
                : "0 1px 0 rgba(0,0,0,.7), 0 0 6px rgba(255,200,90,.18)",
              ...(flat ? {} : { writingMode: "vertical-rl", transform: "rotate(180deg)" }),
            }}
          >
            {text}
          </span>
        )}
        {showTitle && showOrnament && <Ornament kind={pattern} size={ornSize} color={gold} />}
      </div>
    </div>
  );
}

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

/* ───────────────────────── Book piece ──────────────────────────────
 * A game piece covers W×H cells and holds a fixed number of volumes.
 * Lying flat (wider than tall) the volumes are stacked; standing up
 * (taller than wide) the same volumes stand side by side.
 * All books in a piece are volumes of the same title (I, II, III…).     */

/**
 * Space kept clear above and below the books of each shelf row (px), for
 * the boards. The rest of the row is shared equally by its LAYERS layers,
 * so every normal book lying flat is exactly as thick as any other.
 */
const ROW_PAD = 5;

/**
 * How far (px) a flat book's drawing moves down when it sits on `rowLayer`
 * instead of its default layer (see layerTop below). The drop preview draws
 * its book once at the default layer and adds this to its position, so moving
 * between layers slides the preview instead of redrawing the book.
 */
export function rowLayerShift(book: BookData, rotated: boolean, cellSize: number, rowLayer: number): number {
  const { h: layersTall } = getBookDims(book, rotated);
  if (layersTall > LAYERS) return 0; // standing books don't use it
  const bookThick = (cellSize - 2 * ROW_PAD) / LAYERS;
  const layerPx = cellSize / LAYERS;
  return (rowLayer - (LAYERS - layersTall)) * (bookThick - layerPx);
}

/**
 * How many volumes a piece holds. Lying flat: one book per layer, so a pile
 * of 1, 2 or 3 books is 1, 2 or 3 layers tall. Standing upright: the three
 * books of a full pile. A big book is a single large volume covering its
 * whole piece. It depends only on the book, never on how it is turned, so
 * turning a full pile stands the same three books up.
 */
function volumesFor(book: BookData): number {
  if (book.big) return 1;
  if (book.width === 1 && book.height > LAYERS) return LAYERS;
  return Math.min(LAYERS, book.height);
}

/**
 * Each volume in a piece has its own length, so stacks look like a real
 * mix of books instead of identical bricks.
 */
function volumeShape(book: BookData, i: number) {
  const h = hash(`${seriesKey(book)}#${i}`);
  return {
    weight: 0.85 + ((h % 61) / 60) * 0.35, // relative thickness 0.85–1.2
    length: i === 0 ? 1 : 0.8 + (((h >> 6) % 41) / 40) * 0.2, // 80–100% of the room
    offset: ((h >> 12) % 11) / 10, // where a shorter volume sits in the spare room
  };
}

/** Space kept clear at each edge of a piece (px). */
export type BookInsets = { l: number; r: number; t: number; b: number };

type Props = {
  book: BookData;
  rotated?: boolean;
  cellSize: number;
  /**
   * Layer of its row the piece's top sits on (0 = top of the row). Defaults
   * to resting on the bottom of a row, as in the tray.
   */
  rowLayer?: number;
  selected?: boolean;
  ghost?: boolean;
  invalid?: boolean;
  justPlaced?: boolean;
  onPointerDown?: (e: React.PointerEvent) => void;
  onClick?: (e: React.MouseEvent) => void;
  className?: string;
  style?: React.CSSProperties;
  /** Clear space at each side, e.g. to keep books off cubby walls (l and r are used). */
  insets?: BookInsets;
};

export function Book({
  book,
  rotated = false,
  cellSize,
  rowLayer,
  selected,
  ghost,
  invalid,
  justPlaced = false,
  onPointerDown,
  onClick,
  className = "",
  style,
  insets,
}: Props) {
  // Grid size: cells wide, layers tall.
  const { w: cellsWide, h: layersTall } = getBookDims(book, rotated);
  const layerPx = cellSize / LAYERS;
  const w = cellsWide * cellSize;
  const h = layersTall * layerPx;
  const standing = layersTall > LAYERS;

  const volumes = volumesFor(book);
  // Split pieces continue their series' numbering (bottom piece = I, II…).
  const seriesOffset = (book.series?.index ?? 0) * volumes;
  const total = volumes * (book.series?.count ?? 1);

  const leather = useMemo(() => leatherFor(book), [book]);
  const Icon = useMemo(() => iconFor(book.title), [book.title]);

  const numeral = (i: number) => {
    const n = seriesOffset + i;
    return total > 1 ? ROMAN[n] ?? String(n + 1) : "";
  };
  const volTitle = (num: string) => (num ? `${book.title} ${num}` : book.title);
  const tone = (i: number) => (total > 1 ? (i % 2 === 0 ? -0.04 : 0.04) : 0);
  const spine = (i: number, sw: number, sh: number) => {
    const num = numeral(i);
    return (
      <Spine
        key={i}
        w={sw}
        h={sh}
        leather={leather}
        Icon={Icon}
        title={volTitle(num)}
        altTitles={num ? [book.title, num] : []}
        pattern={book.pattern}
        tone={tone(i)}
      />
    );
  };

  // Clear space at each side; on cabinet shelves the walls are kept clear.
  const ins = insets ?? { l: 1, r: 1, t: ROW_PAD, b: ROW_PAD };
  const bandW = w - ins.l - ins.r;
  const shapes = Array.from({ length: volumes }, (_, i) => volumeShape(book, i));
  const weightSum = shapes.reduce((acc, v) => acc + v.weight, 0);
  // Split `room` px of thickness between the volumes by their weights.
  const thickness = (room: number, i: number) => ((room - (volumes - 1)) * shapes[i].weight) / weightSum;
  // One book lying flat: the same thickness everywhere.
  const bookThick = (cellSize - 2 * ROW_PAD) / LAYERS;

  let rows: React.ReactNode;
  if (!standing) {
    // Lying flat: one book per layer, stacked, bottom volume first. Each
    // layer of a row is drawn at the same place whatever lies around it.
    const top = rowLayer ?? LAYERS - layersTall;
    const layerTop = (j: number) => ROW_PAD + (top + j) * bookThick - top * layerPx;
    if (book.big) {
      rows = (
        <div className="absolute" style={{ left: ins.l, top: layerTop(0) }}>
          {spine(0, bandW, layersTall * bookThick - 1)}
        </div>
      );
    } else {
      rows = Array.from({ length: layersTall }, (_, j) => {
        const i = layersTall - 1 - j;
        const len = bandW * shapes[i].length;
        return (
          <div key={i} className="absolute" style={{ left: ins.l + (bandW - len) * shapes[i].offset, top: layerTop(j) }}>
            {spine(i, len, bookThick - 1)}
          </div>
        );
      });
    }
  } else {
    // Standing up: the same volumes side by side, each as tall as the piece.
    const tallH = h - 2 * ROW_PAD;
    rows = (
      <div className="absolute flex items-end" style={{ left: ins.l, width: bandW, top: ROW_PAD, height: tallH, gap: 1 }}>
        {Array.from({ length: volumes }, (_, i) => spine(i, thickness(bandW, i), tallH * shapes[i].length))}
      </div>
    );
  }

  return (
    <div
      onPointerDown={onPointerDown}
      onClick={onClick}
      data-testid={`book-${book.id}`}
      title={book.title}
      className={`relative select-none ${
        selected ? "ring-4 ring-amber-300 ring-offset-2 ring-offset-transparent z-30 book-glow rounded" : ""
      } ${ghost ? "opacity-70 pointer-events-none" : ""} ${
        invalid ? "ring-4 ring-red-500 rounded" : ""
      } ${justPlaced ? "book-pop" : ""} ${
        onPointerDown || onClick ? "cursor-grab active:cursor-grabbing" : ""
      } ${className}`}
      style={{
        width: w,
        height: h,
        transition: "transform 200ms ease, box-shadow 200ms ease",
        // On touch screens a finger drag must move the book, not pan the page
        // (panning would cancel the drag).
        ...(onPointerDown ? { touchAction: "none", WebkitTouchCallout: "none" } : null),
        ...style,
      }}
    >
      {rows}

      {/* Trait badges */}
      {(book.fragile || book.heavy) && (
        <div className="absolute top-0.5 right-0.5 flex gap-0.5 z-10">
          {book.fragile && (
            <span
              className="rounded-full bg-amber-300/95 text-amber-900 p-0.5 shadow"
              title="Fragile — must sit on the floor of its cubby"
            >
              <Feather className="w-2.5 h-2.5" strokeWidth={2.5} />
            </span>
          )}
          {book.heavy && (
            <span
              className="rounded-full bg-stone-200/95 text-stone-800 p-0.5 shadow"
              title="Heavy — cannot rest on fragile"
            >
              <Anchor className="w-2.5 h-2.5" strokeWidth={2.5} />
            </span>
          )}
        </div>
      )}
    </div>
  );
}
