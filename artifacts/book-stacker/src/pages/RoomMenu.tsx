/**
 * The painted room main menu. One cozy picture is the whole menu; each object
 * in it is a touch area (an SVG polygon in % of the painting) that opens its
 * page: the bookshelf for the Library, the shop stall for the Shop, and so on.
 *
 * Fitting: the painting is zoomed to fill the whole screen with no empty
 * edges. On phones wider than 16:9 a little of its top and bottom (ceiling and
 * floor) is cut; every touch area keeps sitting on its object.
 *
 * Each touch area follows its object's real outline. A soft gold glow fades
 * out from that edge (blurred strokes, no hard line) and slowly breathes;
 * hovering or touching an object makes its glow bright. Tapping plays a soft
 * chime.
 *
 * The old button menu (pages/Title.tsx) stays as the backup: Settings →
 * Home screen → Classic menu.
 *
 * Tip: run localStorage.setItem("book-stacker-show-zones", "1") and reload to
 * see every touch area outlined in blue while adjusting them.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { BooksMeter } from "@/components/BooksMeter";
import { DailyRewardModal } from "@/components/DailyReward";
import { WalletPill } from "@/components/Currency";
import { useDailyLogin } from "@/lib/dailyLogin";
import { loadProgress } from "@/lib/storage";
import { loadSavedGame } from "@/lib/savedGame";
import { levels } from "@/game/levels";
import { FEATURE_LEVEL, useUnlocks } from "@/lib/unlocks";
import { audio } from "@/lib/audio";
import { adBookStandIn, adsAvailable, useAdBookSlot, useAdsRemoved } from "@/lib/ads";
import { MENU_POINTER, TUTORIAL_LEVEL, menuTour, menuTourPending, setMenuTourSeen, setTutorialDone, tutorialPending } from "@/lib/tutorial";
import { MenuPointer, TutorialGuide } from "@/components/Tutorial";

/** The painting: public/menu_room_day.png, the original with softer lighting (made with ElevenLabs; the original bright one is menu_room_day_bright.png; the first version is menu_room_day_v1.png). */
const IMAGE = "menu_room_day.png";
const IMAGE_W = 1280;
const IMAGE_H = 720;
const RATIO = IMAGE_W / IMAGE_H;

type ZoneId =
  | "continue"
  | "modes"
  | "library"
  | "decorations"
  | "shop"
  | "settings"
  | "how"
  | "daily";

type Zone = {
  id: ZoneId;
  /** What it is, for screen readers. */
  label: string;
  /** The name shown on the object. */
  name: string;
  /** Where the name sits (painting pixels): the middle of the object. */
  at: [number, number];
  /** Name size in painting pixels, for small objects (default 30). */
  size?: number;
  /** The object's outline, traced on the painting in its own pixels (1280×720). */
  points: [number, number][];
  /**
   * The visible border when it differs from the touch area: the object's whole
   * outline, which may pass behind things standing in front of it.
   */
  outline?: [number, number][];
  /** Things in front of the object (sofa, flower pots): the border hides behind them. */
  behind?: [number, number][][];
};

/**
 * Touch areas: each traced along the real edge of its object in the painting
 * (the shop's awning, the tent's slope, the chest's lid, the table and its
 * legs…), so the glowing border hugs the object itself.
 */
const ZONES: Zone[] = [
  {
    id: "library",
    label: "Library — the tall bookshelf",
    name: "Library",
    size: 35,
    at: [150, 190],
    points: [[0, 0], [293, 0], [296, 410], [288, 399], [277, 383], [258, 374], [240, 369], [200, 364], [160, 368], [140, 374], [131, 382], [128, 366], [90, 368], [88, 305], [48, 305], [45, 370], [10, 378], [0, 378]],
    outline: [[0, 0], [296, 0], [296, 420], [0, 420]],
    behind: [
      // the armchair
      [[118, 392], [130, 380], [150, 371], [175, 366], [200, 364], [225, 366], [240, 369], [252, 374], [276, 382], [287, 396], [292, 420], [300, 520], [110, 520]],
      // the easel and its painting
      [[45, 370], [48, 305], [88, 305], [90, 368], [128, 366], [140, 470], [0, 470], [0, 378], [10, 378]],
    ],
  },
  {
    id: "settings",
    label: "Settings — the gear book",
    name: "Settings",
    at: [565, 196],
    size: 17,
    points: [[535, 155], [551, 148], [552, 138], [562, 133], [567, 124], [576, 117], [586, 124], [588, 140], [593, 148], [593, 157], [600, 162], [601, 172], [588, 175], [586, 200], [594, 202], [602, 210], [602, 222], [607, 229], [607, 237], [560, 238], [558, 262], [548, 267], [540, 262], [539, 238], [527, 237], [527, 229], [535, 226]],
  },
  {
    id: "modes",
    label: "Select mode — the display cabinet",
    name: "Select Mode",
    size: 35,
    at: [826, 214],
    points: [[613, 300], [613, 60], [603, 56], [603, 44], [755, 40], [757, 32], [790, 24], [823, 8], [842, 2], [880, 8], [910, 15], [940, 25], [945, 33], [1047, 33], [1047, 352], [1030, 356], [1012, 368], [1005, 395], [1002, 416], [668, 409], [665, 370], [660, 342], [650, 318], [628, 302]],
    outline: [[603, 44], [755, 40], [757, 32], [790, 24], [823, 8], [842, 2], [880, 8], [910, 15], [940, 25], [945, 33], [1047, 33], [1049, 418], [613, 408], [613, 60], [603, 56]],
    behind: [
      // the potted plant at the left
      [[615, 300], [622, 308], [630, 322], [632, 335], [645, 340], [660, 365], [660, 385], [640, 398], [631, 402], [630, 414], [626, 419], [596, 418], [592, 410], [592, 400], [578, 394], [566, 372], [567, 360], [580, 346], [600, 334], [605, 318], [610, 305]],
      // the potted plant at the right
      [[1062, 354], [1072, 358], [1080, 370], [1092, 385], [1090, 412], [1073, 423], [1070, 440], [1066, 447], [1033, 447], [1030, 438], [1028, 422], [1015, 421], [1006, 410], [1001, 392], [1010, 378], [1033, 359], [1050, 352]],
    ],
  },
  {
    id: "shop",
    label: "Shop — the striped stall",
    name: "Shop",
    at: [1160, 255],
    points: [[1043, 130], [1040, 100], [1062, 46], [1280, 8], [1280, 320], [1250, 322], [1236, 345], [1185, 420], [1165, 438], [1045, 438]],
    outline: [[1043, 130], [1040, 100], [1062, 46], [1280, 8], [1280, 472], [1170, 458], [1043, 443]],
    behind: [
      // the potted plant in front of the shop's corner
      [[1062, 354], [1072, 358], [1080, 370], [1092, 385], [1090, 412], [1073, 423], [1070, 440], [1066, 447], [1033, 447], [1030, 438], [1028, 422], [1015, 421], [1006, 410], [1001, 392], [1010, 378], [1033, 359], [1050, 352]],
      // the play tent
      [[1236, 318], [1270, 318], [1290, 330], [1290, 500], [1150, 500], [1157, 480], [1180, 447], [1203, 413], [1223, 380], [1238, 350]],
    ],
  },
  {
    id: "decorations",
    label: "Decorations — the easel and paints",
    name: "Decorations",
    at: [84, 452],
    size: 18,
    points: [[48, 305], [88, 305], [90, 368], [128, 366], [145, 512], [168, 468], [172, 540], [198, 560], [200, 588], [200, 720], [0, 720], [0, 378], [10, 378], [45, 370]],
  },
  {
    id: "continue",
    label: "Continue playing — the tablet on the table",
    name: "Continue",
    at: [617, 534],
    size: 20,
    points: [[434, 548], [452, 525], [467, 512], [468, 492], [532, 490], [547, 497], [683, 494], [712, 490], [740, 500], [744, 522], [762, 535], [772, 552], [764, 574], [750, 592], [748, 650], [722, 652], [720, 600], [622, 604], [620, 645], [628, 672], [622, 700], [578, 700], [572, 672], [579, 645], [577, 604], [492, 602], [490, 650], [462, 652], [460, 598], [440, 582]],
  },
  {
    id: "daily",
    label: "Daily reward — the treasure chest",
    name: "Daily Reward",
    at: [909, 555],
    size: 19,
    points: [[849, 480], [860, 470], [880, 466], [893, 469], [906, 475], [925, 480], [947, 480], [962, 485], [971, 495], [976, 513], [974, 527], [976, 570], [972, 583], [940, 598], [924, 601], [846, 582], [840, 572], [840, 522], [846, 516], [850, 492]],
  },
  {
    id: "how",
    label: "How to play — the open guidebook",
    name: "How to Play",
    at: [479, 375],
    size: 16,
    points: [[410, 350], [512, 347], [549, 403], [542, 408], [497, 412], [493, 420], [486, 440], [490, 460], [496, 475], [512, 480], [514, 492], [505, 497], [446, 497], [440, 490], [442, 480], [468, 474], [474, 460], [478, 440], [471, 420], [469, 413], [440, 417]],
  },
]

/** The outline as a smooth path: every corner rounded so the border flows. */
function roundedPath(pts: [number, number][], r = 9): string {
  const n = pts.length;
  let d = "";
  for (let i = 0; i < n; i++) {
    const [px, py] = pts[(i - 1 + n) % n];
    const [cx, cy] = pts[i];
    const [nx, ny] = pts[(i + 1) % n];
    const l1 = Math.hypot(cx - px, cy - py) || 1;
    const l2 = Math.hypot(nx - cx, ny - cy) || 1;
    const k1 = Math.min(r, l1 / 2) / l1;
    const k2 = Math.min(r, l2 / 2) / l2;
    const ax = cx + (px - cx) * k1;
    const ay = cy + (py - cy) * k1;
    const bx = cx + (nx - cx) * k2;
    const by = cy + (ny - cy) * k2;
    d += `${i === 0 ? "M" : "L"}${ax.toFixed(1)},${ay.toFixed(1)}Q${cx},${cy} ${bx.toFixed(1)},${by.toFixed(1)}`;
  }
  return d + "Z";
}

const PATHS = Object.fromEntries(ZONES.map((z) => [z.id, roundedPath(z.points)])) as Record<ZoneId, string>;
/** Middle of the window, where the game's name sits (painting px). */
const TITLE_X = 397;
/** Where the floating "Cozy Corner" title sits, in painting px (area names are kept off it). */
const TITLE_BOX = { x0: TITLE_X - 125, x1: TITLE_X + 125, y0: 128, y1: 262 };

/** The glowing borders (whole outlines, where they differ from the touch areas). */
const OUTLINES = Object.fromEntries(ZONES.map((z) => [z.id, roundedPath(z.outline ?? z.points)])) as Record<ZoneId, string>;
/** Mask for a zone whose border passes behind something, or undefined. */
const maskFor = (z: Zone) => (z.behind ? `url(#behind-${z.id})` : undefined);

/** Daily reward pops up by itself once per app launch. */
let dailyAutoShown = false;

/**
 * The open book on the reading stand (where the Kids Corner used to be), in
 * painting pixels. Its pages are tilted: corners about (1089,425) (1260,444)
 * (1216,545) (1037,515), so the sides lean ~25° (bottom to the left) and the
 * top and bottom slope ~8° (down to the right). The ad is a box centred on
 * the pages, tilted the same way (skewY, then skewX, around its centre) so it
 * lies on them. The Android app draws a native ad there with the same tilt.
 */
/** The tablet itself on the table (painting pixels): what the first-time "Tap Play" pointer outlines. */
const TABLET = { x: 548, y: 490, w: 142, h: 76 };

const AD_PAGES = { x: 1077.5, y: 434.5, w: 150, h: 85 };
const AD_SKEW = { x: -25.2, y: 8 };

function RoomAdBook({ hidden }: { hidden: boolean }) {
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  // Remove ads bought: no ad on the book (the app drops it when the slot goes).
  const removed = useAdsRemoved();
  useAdBookSlot(removed ? null : el, !hidden, AD_SKEW);
  if (!adsAvailable() || removed) return null;
  return (
    <div
      ref={setEl}
      className="absolute pointer-events-none"
      style={{
        left: `${(AD_PAGES.x / IMAGE_W) * 100}%`,
        top: `${(AD_PAGES.y / IMAGE_H) * 100}%`,
        width: `${(AD_PAGES.w / IMAGE_W) * 100}%`,
        height: `${(AD_PAGES.h / IMAGE_H) * 100}%`,
      }}
      data-testid="room-ad-book"
    >
      {adBookStandIn() && !hidden && (
        <div
          style={{ transform: `skewY(${AD_SKEW.y}deg) skewX(${AD_SKEW.x}deg)` }}
          className="w-full h-full flex items-center gap-1 text-[9px] leading-tight text-[#3b2414]">
          <div className="h-full aspect-square rounded-sm bg-[#c9a46a]/70" />
          <div className="flex-1 flex flex-col justify-between h-full">
            <span><b className="bg-[#c98a2b] text-white px-0.5 rounded-sm mr-0.5">Ad</b>Test ad (development only)</span>
            <span className="self-stretch text-center rounded bg-[#7a4a1e] text-[#fdf3dc]">Install</span>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * The painting fills the screen, so on screens of another shape than 16:9 its
 * edges are cut (left/right on taller screens such as tablets, top/bottom on
 * wider phones). Each area's name is measured and, if it would reach past the
 * visible part, moved back inside with a margin. Recomputed on every resize,
 * so it works for any landscape shape. Returns the shift per name (painting px).
 */
function useLabelsOnScreen(ready: boolean) {
  const refs = useRef<Partial<Record<ZoneId, SVGTextElement | null>>>({});
  const [shift, setShift] = useState<Partial<Record<ZoneId, [number, number]>>>({});

  useLayoutEffect(() => {
    if (!ready) return undefined;
    const place = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      // Same sizing as the painting box: the smallest 16:9 box covering the screen.
      const boxW = Math.max(vw, vh * RATIO);
      const scale = boxW / IMAGE_W; // screen px per painting px
      const halfW = vw / 2 / scale;
      const halfH = vh / 2 / scale;
      const view = { x0: IMAGE_W / 2 - halfW, x1: IMAGE_W / 2 + halfW, y0: IMAGE_H / 2 - halfH, y1: IMAGE_H / 2 + halfH };
      // Margin from the screen's edges: 16 screen px (at least 2% of the width).
      const m = Math.max(16, vw * 0.02) / scale;
      const next: Partial<Record<ZoneId, [number, number]>> = {};
      for (const z of ZONES) {
        const el = refs.current[z.id];
        if (!el) continue;
        let w = 0;
        let h = 0;
        try {
          const b = el.getBBox();
          w = b.width;
          h = b.height;
        } catch {
          continue;
        }
        const [x, y] = z.at;
        const clamp = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v)));
        const nx = clamp(x, view.x0 + m + w / 2, view.x1 - m - w / 2);
        let ny = clamp(y, view.y0 + m + h / 2, view.y1 - m - h / 2);
        // Pushed in from a cut-off edge onto the "Cozy Corner" title (narrow screens): drop below the title.
        const hitsTitle = nx + w / 2 > TITLE_BOX.x0 && nx - w / 2 < TITLE_BOX.x1 && ny + h / 2 > TITLE_BOX.y0 && ny - h / 2 < TITLE_BOX.y1;
        if (hitsTitle) ny = TITLE_BOX.y1 + h / 2 + 4;
        if (Math.abs(nx - x) > 0.5 || Math.abs(ny - y) > 0.5) next[z.id] = [nx - x, ny - y];
      }
      setShift((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
    };
    place();
    // Names are measured again once the menu font has loaded.
    void document.fonts?.ready.then(place);
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [ready]);

  return { refs, shift };
}

/**
 * The painting, alive: an 8-second loop of the same picture (clouds and a bird
 * outside the window, the chest sparkling), with a camera that never moves, so
 * every touch area still matches. It sits over the still painting and fades in
 * once it is really playing; until then (or if it can't play) the still shows.
 *
 * Kept cheap: the phone's video decoder does the work; it pauses whenever the
 * app is in the background; it is skipped with "reduce motion" on and on
 * low-memory phones. The video is a little wider than 16:9 (1888×1072), so it is
 * stretched by under 1% to the painting's box (invisible), keeping alignment.
 */
const VIDEO = "menu_room_day.mp4";
const videoAllowed = () => {
  try {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return false;
    const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
    return !(mem !== undefined && mem <= 2);
  } catch {
    return false;
  }
};

function RoomVideo() {
  const [allowed] = useState(videoAllowed);
  const [playing, setPlaying] = useState(false);
  const ref = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return undefined;
    const sync = () => {
      if (document.visibilityState === "hidden") v.pause();
      else void v.play().catch(() => {});
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, [allowed]);
  if (!allowed) return null;
  return (
    <video
      ref={ref}
      src={`${import.meta.env.BASE_URL}${VIDEO}`}
      muted
      loop
      playsInline
      autoPlay
      preload="auto"
      disablePictureInPicture
      aria-hidden
      onPlaying={() => setPlaying(true)}
      onError={() => setPlaying(false)}
      className="absolute inset-0 w-full h-full select-none pointer-events-none transition-opacity duration-700"
      style={{ objectFit: "fill", opacity: playing ? 1 : 0 }}
      data-testid="room-video"
    />
  );
}

/** The room painting and where each area's name sits on it (How to Play draws a map of the menu from this). */
export const MENU_MAP = {
  src: IMAGE,
  w: IMAGE_W,
  h: IMAGE_H,
  areas: ZONES.map((z) => ({ id: z.id, name: z.id === "continue" ? "Play" : z.name, at: z.at })),
};

export default function RoomMenu() {
  const [, setLocation] = useLocation();
  const { isUnlocked } = useUnlocks();
  const login = useDailyLogin();
  const [showDaily, setShowDaily] = useState(false);
  const [active, setActive] = useState<ZoneId | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [, setRefresh] = useState(0);
  const showZones = (() => {
    try {
      return localStorage.getItem("book-stacker-show-zones") === "1";
    } catch {
      return false;
    }
  })();

  useEffect(() => {
    // Not before the first-time lesson: a brand-new player goes there first.
    if (login.canClaim && !dailyAutoShown && !tutorialPending()) {
      dailyAutoShown = true;
      const t = setTimeout(() => setShowDaily(true), 700);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [login.canClaim]);

  useEffect(() => {
    if (!note) return undefined;
    const t = setTimeout(() => setNote(null), 3500);
    return () => clearTimeout(t);
  }, [note]);

  const open = (id: ZoneId) => {
    audio.tap();
    switch (id) {
      case "continue": {
        if (lesson) {
          setLocation(`/play/${TUTORIAL_LEVEL}`);
          return;
        }
        const saved = loadSavedGame();
        const next = Math.min(loadProgress().highestUnlocked, levels.length);
        setLocation(`/play/${saved ? saved.levelId : next}`);
        return;
      }
      case "library":
        if (!isUnlocked("library")) {
          setNote(`The Library opens when you finish level ${FEATURE_LEVEL.library}. Keep shelving!`);
          return;
        }
        setLocation("/library");
        return;
      case "daily":
        setShowDaily(true);
        return;
      case "modes":
        setLocation("/modes");
        return;
      default:
        setLocation(`/${id}`);
    }
  };

  const src = `${import.meta.env.BASE_URL}${IMAGE}`;
  // Everything (painting, glow, names, buttons) fades in together once the
  // painting has loaded, so the text never shows before the picture.
  const [ready, setReady] = useState(false);
  const labels = useLabelsOnScreen(ready);
  // The first-time lesson is still to come: a pointer at the tablet, which says "Play" and opens it.
  const [lesson, setLesson] = useState(tutorialPending);
  // Before the pointer: a tour of the room, one area at a time (null once it is over).
  const [tour] = useState(() => menuTour(FEATURE_LEVEL.library));
  const [tourIdx, setTourIdx] = useState<number | null>(() => (menuTourPending() ? 0 : null));
  const tourStep = tourIdx !== null ? (tour[tourIdx] ?? null) : null;
  useEffect(() => {
    if (tourIdx !== null && tourIdx >= tour.length) setMenuTourSeen();
  }, [tourIdx, tour.length]);
  const skipLesson = () => {
    audio.click();
    setTutorialDone();
    setLesson(false);
    setTourIdx(null);
  };
  // A new player (no level finished, nothing in progress) sees "Play" on the tablet, not "Continue".
  const [newPlayer] = useState(() => !loadSavedGame() && !Object.values(loadProgress().levels).some((l) => l.completed));
  const nameOf = (z: Zone) => (z.id === "continue" && (newPlayer || lesson) ? "Play" : z.name);
  const imgRef = useCallback((img: HTMLImageElement | null) => {
    if (img?.complete && img.naturalWidth > 0) setReady(true);
  }, []);
  useEffect(() => {
    const t = setTimeout(() => setReady(true), 4000); // never wait forever
    return () => clearTimeout(t);
  }, []);

  return (
    <div
      className="fixed inset-0 overflow-hidden bg-[#1a1009] transition-opacity duration-500 ease-out"
      style={{ opacity: ready ? 1 : 0 }}
      data-testid="room-menu"
      data-ready={ready ? "1" : "0"}
    >
      {/* The painting zoomed to fill the whole screen, centred; touch areas in % of it. */}
      <div
        className="absolute left-1/2 top-1/2"
        style={{
          // Smallest box with the painting's shape that covers the whole screen:
          // no empty edges; on wide phones a little of the top and bottom is cut.
          width: `max(var(--app-w, 100vw), calc(var(--app-h, 100vh) * ${RATIO}))`,
          aspectRatio: `${RATIO}`,
          transform: "translate(-50%, -50%)",
        }}
        data-testid="room-painting"
      >
        <img
          ref={imgRef}
          src={src}
          alt=""
          draggable={false}
          onLoad={() => setReady(true)}
          onError={() => setReady(true)}
          className="absolute inset-0 w-full h-full select-none pointer-events-none"
        />
        <RoomVideo />
        {/* The painting (and its video) has a small break in the tablet's dark top
            frame where the table shows through: closed with the frame's colour,
            under the glow so it is lit like the rest of the frame. */}
        <svg viewBox={`0 0 ${IMAGE_W} ${IMAGE_H}`} preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden>
          <filter id="tablet-seam" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation=".3" />
          </filter>
          <polygon points="598,500.4 616,497.9 616,501.9 598,503.8" fill="#031d3c" filter="url(#tablet-seam)" />
        </svg>

        {/* Glow: soft gold light inside each object, faint in the middle and
            growing brighter towards its edge (a wide blurred stroke clipped to
            the object, no crisp line). The whole layer breathes slowly. */}
        <svg viewBox={`0 0 ${IMAGE_W} ${IMAGE_H}`} preserveAspectRatio="none" className="room-glow absolute inset-0 w-full h-full pointer-events-none" aria-hidden>
          <defs>
            <filter id="glow-inner" filterUnits="userSpaceOnUse" x="-40" y="-40" width={IMAGE_W + 80} height={IMAGE_H + 80}>
              <feGaussianBlur stdDeviation="8" />
            </filter>
            {ZONES.map((z) => (
              <clipPath key={z.id} id={`clip-${z.id}`}>
                <path d={OUTLINES[z.id]} />
              </clipPath>
            ))}
            <filter id="glow-soft" filterUnits="userSpaceOnUse" x="-40" y="-40" width={IMAGE_W + 80} height={IMAGE_H + 80}>
              <feGaussianBlur stdDeviation="4" />
            </filter>
            {/* Borders that pass behind the sofa / flower pots are hidden there,
                with a slightly soft edge so the glow tucks in behind them. */}
            <filter id="behind-soft" filterUnits="userSpaceOnUse" x="-40" y="-40" width={IMAGE_W + 80} height={IMAGE_H + 80}>
              <feMorphology operator="dilate" radius="1.5" />
              <feGaussianBlur stdDeviation="1.6" />
            </filter>
            {ZONES.filter((z) => z.behind).map((z) => (
              <mask key={z.id} id={`behind-${z.id}`} maskUnits="userSpaceOnUse" x="-40" y="-40" width={IMAGE_W + 80} height={IMAGE_H + 80}>
                <rect x="-40" y="-40" width={IMAGE_W + 80} height={IMAGE_H + 80} fill="white" />
                <g filter="url(#behind-soft)">
                  {z.behind!.map((poly, i) => (
                    <polygon key={i} points={poly.map((p) => p.join(",")).join(" ")} fill="black" />
                  ))}
                </g>
              </mask>
            ))}
          </defs>
          <g fill="none" strokeLinejoin="round">
            {ZONES.map((z) => (
              <g key={z.id} mask={maskFor(z)}>
                <g clipPath={`url(#clip-z.id)`}>
                  <path d={OUTLINES[z.id]} stroke="rgba(255,200,110,.3)" strokeWidth={34} filter="url(#glow-inner)" />
                  <path d={OUTLINES[z.id]} stroke="rgba(255,225,160,.25)" strokeWidth={8} filter="url(#glow-soft)" />
                </g>
              </g>
            ))}
          </g>
        </svg>

        {/* The same bright glow as a touch, on every object, slowly fading in and
            out in a calm loop (only this layer's opacity animates). */}
        <svg viewBox={`0 0 ${IMAGE_W} ${IMAGE_H}`} preserveAspectRatio="none" className="room-glow-loop absolute inset-0 w-full h-full pointer-events-none" aria-hidden>
          <g fill="none" strokeLinejoin="round">
            {ZONES.map((z) => (
              <g key={z.id} mask={maskFor(z)}>
                <g clipPath={`url(#clip-z.id)`}>
                  <path d={OUTLINES[z.id]} stroke="rgba(255,200,110,.4)" strokeWidth={34} filter="url(#glow-inner)" />
                  <path d={OUTLINES[z.id]} stroke="rgba(255,225,160,.32)" strokeWidth={8} filter="url(#glow-soft)" />
                </g>
              </g>
            ))}
          </g>
        </svg>

        {/* The touched / hovered object: the same glow, much brighter, fading in. */}
        {active && (
          <svg
            key={active}
            viewBox={`0 0 ${IMAGE_W} ${IMAGE_H}`}
            preserveAspectRatio="none"
            className="room-glow-active absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden
          >
            <g fill="none" strokeLinejoin="round" mask={maskFor(ZONES.find((z) => z.id === active)!)}>
              <g clipPath={`url(#clip-active)`}>
                  <path d={OUTLINES[active]} stroke="rgba(255,200,110,.35)" strokeWidth={34} filter="url(#glow-inner)" />
                  <path d={OUTLINES[active]} stroke="rgba(255,225,160,.28)" strokeWidth={8} filter="url(#glow-soft)" />
                </g>
            </g>
          </svg>
        )}

        {/* The game's name, in its own layer: it floats (a cheap GPU move of
            this layer only) and a light sweeps across it, without redrawing
            the area names or the rest of the menu every frame. */}
        <svg viewBox={`0 0 ${IMAGE_W} ${IMAGE_H}`} preserveAspectRatio="none" className="room-title-float absolute inset-0 w-full h-full pointer-events-none" aria-hidden>
          <defs>
            <linearGradient id="label-gold-t" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fff1c9" />
              <stop offset="55%" stopColor="#f2c66b" />
              <stop offset="100%" stopColor="#d99a3c" />
            </linearGradient>
            {/* A bright band that sweeps across the title every few seconds. */}
            <linearGradient id="title-shine" gradientUnits="userSpaceOnUse" x1={TITLE_X - 260} y1="0" x2={TITLE_X - 140} y2="40">
              <stop offset="0%" stopColor="#fff" stopOpacity="0" />
              <stop offset="50%" stopColor="#fff" stopOpacity=".4" />
              <stop offset="100%" stopColor="#fff" stopOpacity="0" />
              <animateTransform attributeName="gradientTransform" type="translate" values="0 0; 0 0; 420 0" keyTimes="0; .6; 1" dur="4.5s" repeatCount="indefinite" />
            </linearGradient>
            <filter id="title-glow" filterUnits="userSpaceOnUse" x={TITLE_X - 230} y={100} width={460} height={190}>
              <feGaussianBlur stdDeviation="6" in="SourceAlpha" result="b" />
              <feFlood floodColor="#ffcf7a" floodOpacity=".55" />
              <feComposite in2="b" operator="in" result="g" />
              <feMerge>
                <feMergeNode in="g" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
        {/* The game's name, centred in the window: it floats gently and a
            light sweeps across it now and then. */}
        <g data-testid="room-title">
          <g className="room-title" filter="url(#title-glow)">
            <text x={TITLE_X} y={170} textAnchor="middle" dominantBaseline="middle">
              Cozy
            </text>
            <text x={TITLE_X} y={223} textAnchor="middle" dominantBaseline="middle">
              Corner
            </text>
          </g>
          <g className="room-title-shine" fill="url(#title-shine)">
            <text x={TITLE_X} y={170} textAnchor="middle" dominantBaseline="middle">
              Cozy
            </text>
            <text x={TITLE_X} y={223} textAnchor="middle" dominantBaseline="middle">
              Corner
            </text>
          </g>
        </g>
        </svg>

        {/* The game's name, on the window, and each area's name in its middle:
            warm gold lettering (the menu's colours) with a soft dark-brown edge. */}
        <svg viewBox={`0 0 ${IMAGE_W} ${IMAGE_H}`} preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden>
          <defs>
            <linearGradient id="label-gold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fff1c9" />
              <stop offset="55%" stopColor="#f2c66b" />
              <stop offset="100%" stopColor="#d99a3c" />
            </linearGradient>
            <linearGradient id="label-gold-hi" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fffaf0" />
              <stop offset="60%" stopColor="#ffe08f" />
              <stop offset="100%" stopColor="#f2b24d" />
            </linearGradient>
            {/* A soft shadow under the area names (no outline). */}
            <filter id="label-shadow" filterUnits="userSpaceOnUse" x="0" y="0" width={IMAGE_W} height={IMAGE_H}>
              <feDropShadow dx="0" dy="1.5" stdDeviation="2.5" floodColor="#1a0c03" floodOpacity=".85" />
            </filter>
          </defs>
        </svg>
          {/* Each name is its own layer (like the title), so its gentle drift is
              slid smoothly by the graphics chip instead of redrawn pixel by pixel. */}
          {ZONES.map((z, i) => {
            // The Library stays shut until its level: dimmed name with a padlock above it.
            const locked = z.id === "library" && !isUnlocked("library");
            const x = z.at[0] + (labels.shift[z.id]?.[0] ?? 0);
            const y = z.at[1] + (labels.shift[z.id]?.[1] ?? 0);
            const fs = Math.round((z.size ?? 36) * 1.2);
            return (
            <svg
              key={z.id}
              viewBox={`0 0 ${IMAGE_W} ${IMAGE_H}`}
              preserveAspectRatio="none"
              className="room-label-float absolute inset-0 w-full h-full pointer-events-none"
              style={{ animationDelay: `${-((i * 1.7) % 6).toFixed(1)}s` }}
              aria-hidden
            >
            {locked && (
              // Same lock as on locked levels (Levels screen): the plain outline in pale, see-through gold.
              <g transform={`translate(${x} ${y - fs * 1.05}) scale(${fs / 24}) translate(-12 -12)`} className="room-lock" data-testid="library-lock">
                {/* A dark edge under it so the pale lock reads on the bright wall. */}
                <g className="room-lock-edge">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </g>
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </g>
            )}
            <text
              ref={(el) => {
                labels.refs.current[z.id] = el;
              }}
              x={x}
              y={y}
              textAnchor="middle"
              dominantBaseline="middle"
              className={`room-label${active === z.id ? " is-active" : ""}${locked ? " is-locked" : ""}`}
              style={z.size ? { fontSize: Math.round(z.size * 1.2) } : undefined}
              data-testid={`label-${z.id}`}
            >
              {nameOf(z)}
            </text>
            </svg>
            );
          })}

        <RoomAdBook hidden={showDaily} />

        {/* Touch targets, on top. */}
        <svg viewBox={`0 0 ${IMAGE_W} ${IMAGE_H}`} preserveAspectRatio="none" className="absolute inset-0 w-full h-full" role="menu" aria-label="Main menu">
          {/* Where the tablet is (no touch of its own): the first-time pointer outlines it. */}
          <rect x={TABLET.x} y={TABLET.y} width={TABLET.w} height={TABLET.h} fill="none" pointerEvents="none" data-testid="menu-tablet" />
          {ZONES.map((z) => (
            <path
              key={z.id}
              d={PATHS[z.id]}
              role="menuitem"
              aria-label={z.id === "continue" && (newPlayer || lesson) ? "Play — the tablet on the table" : z.label}
              tabIndex={0}
              data-testid={`zone-${z.id}`}
              data-no-click-sound
              fill={showZones ? "rgba(80,200,255,0.18)" : "transparent"}
              stroke={showZones ? "rgba(80,200,255,0.9)" : "none"}
              strokeWidth={showZones ? 2 : 0}
              className="cursor-pointer outline-none"
              onPointerEnter={(e) => e.pointerType === "mouse" && setActive(z.id)}
              onPointerLeave={() => setActive((p) => (p === z.id ? null : p))}
              onPointerDown={() => setActive(z.id)}
              onPointerCancel={() => setActive(null)}
              onFocus={() => setActive(z.id)}
              onBlur={() => setActive((p) => (p === z.id ? null : p))}
              onClick={() => {
                setTimeout(() => setActive((p) => (p === z.id ? null : p)), 320);
                open(z.id);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") open(z.id);
              }}
            />
          ))}
        </svg>
      </div>

      {/* Coins, notes and play books stay visible, top right. */}
      <div className="absolute top-3 right-3 z-20 flex items-center gap-2">
        <WalletPill />
        <BooksMeter />
      </div>

      {note && (
        <div
          className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 px-4 py-2 rounded-full bg-black/70 border border-amber-300/50 text-amber-100 text-sm"
          data-testid="room-note"
        >
          {note}
        </div>
      )}

      {lesson && ready && tourStep && (
        <TutorialGuide
          step={tourStep}
          stepNo={tourIdx!}
          total={tour.length + 1}
          spot={null}
          note={null}
          onNext={() => {
            audio.click();
            setTourIdx((i) => (i === null ? null : i + 1));
          }}
          onSkip={skipLesson}
        />
      )}
      {lesson && ready && !tourStep && (
        <MenuPointer title={MENU_POINTER.title} text={MENU_POINTER.text} onSkip={skipLesson} step={`${tour.length + 1} / ${tour.length + 1}`} />
      )}

      <DailyRewardModal open={showDaily} onClose={() => setShowDaily(false)} onClaimed={() => setRefresh((n) => n + 1)} />
    </div>
  );
}
