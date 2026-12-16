/**
 * Game-screen backdrop, built in layers so themes can swap any of them:
 *
 *   wall    – full-screen papered plaster (theme colours + damask pattern)
 *   lights  – warm glow on the wall from the lamp, lantern and candle
 *   desk    – dark wooden desk top the props stand on
 *   props   – hand-drawn cozy props
 *   dark    – darkens the room when the wall lamp is switched off
 *   lamp    – the wall lamp, a button above the game UI: click/tap toggles it
 *
 * Everything is sized in `u` (pixels), the scale unit, so the scene keeps its
 * proportions on any screen: 1u = 1% of the screen height, capped by width.
 */
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BookStack, Candle, HangingSign, Lantern, OpenBook, PottedPlant, SteamingMug, WallLamp, WALL_LAMP } from "./CozyProps";
import { audio } from "@/lib/audio";
import { DecorateOverlay, layerOf, placed, useLayout } from "./DecorateMode";
import { viewHeight, viewWidth } from "@/lib/viewport";
import type { Quote } from "@/game/quotes";
import { QuoteOverlay } from "./QuoteOverlay";
import { isForest, isOcean, isPink } from "@/lib/skin";
import { BirdNest, ConchShell, DeskGlobe, Hedgehog, Lighthouse, ShipInBottle, SleepingCat, SleepyOwl, Teapot } from "./DeskProps";
import { DESK_PROPS, roomPropsFor, setPropShown, useDecor, type PropSlot } from "@/lib/decor";
import { shelfZones } from "@/lib/shelfZone";
import { FOREST_LEATHER as FL, FallenLeaves, FernPlant, Fireflies, FireflyJar, ForestWall, QuotePage, Terrarium, Toadstools, WoodenMug } from "./ForestDecor";
import { BLUE_LEATHER as BL, BlueCandle, BlueLantern, BlueMug, BluePottedPlant, LeafVase, OceanWall, PorcelainPlate } from "./OceanDecor";
import { PINK_LEATHER as PL, TeddyBear, BlossomFallen, BlossomBonsai, BlossomWall, BunnyPlush, FallingPetals, HeartCandle, HeartMirror, MacaronTower, MusicBox, PaperLantern, RoseVase, Teacup } from "./BlossomDecor";

/** Phones: fewer falling petals. */
const TOUCH = typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;

/** Props the (temporary) decorate tool can move, in drawing order. */
/**
 * Where each prop sits, in prop units (p) from the screen edge it belongs to.
 * Each prop is tied to its nearest edge so it keeps its neighbours on any
 * screen width; heights are measured from the bottom (or top) and the desk
 * scales with p, so props stay on the desk at any height.
 * Arranged with the decorate tool at 1872×837.
 */
/** Wall lamp distance from the right edge (p) on phones: nudged in, just past the books column. */
export const LAMP_RIGHT = 1.5;
type Place = { left?: number; right?: number; bottom?: number; top?: number; w?: number };
/** Default spots of the unlockable desk props, clear of the bookshelf area (lib/shelfZone.ts). */
function slotPlace(slot: PropSlot): Place {
  // a: front-right corner of the desk; b: front-left corner; c: right column, just behind a.
  return slot === "a" ? { right: 0.3, bottom: 0.3 } : slot === "b" ? { left: 0.3, bottom: 0.3 } : { right: 0.3, bottom: 9 };
}
/** Drawings of the unlockable desk props (components/DeskProps.tsx). */
const PROP_ART: Record<string, (props: { u: number }) => React.ReactElement> = {
  teapot: Teapot,
  globe: DeskGlobe,
  cat: SleepingCat,
  ship: ShipInBottle,
  shell: ConchShell,
  lighthouse: Lighthouse,
  owl: SleepyOwl,
  hedgehog: Hedgehog,
  nest: BirdNest,
  musicbox: MusicBox,
  bunny: BunnyPlush,
  macarons: MacaronTower,
};
const PLACES: Record<string, Place> = {
  sign: { left: 2.12, top: 11.73 },
  mythsStack: { left: -0.17, bottom: 11.17 },
  plant: { left: 1.4, bottom: 15.02 },
  openBook: { left: -0.17, bottom: 3.61 },
  // Beside the pot on the stack (left of it), clear of the books column when it sits on the left.
  candle: { left: 0, bottom: 15.1, w: 5 },
  lantern: { right: 1.11, bottom: 15.01, w: 7 },
  tallStack: { right: -19.1, bottom: 9.34 },
  frontStack: { right: -0.08, bottom: 3.36 },
  mug: { right: 3.75, bottom: 9.36 },
  lamp: { right: -0.98, top: 6 },
  // Ocean Blue skin only (OceanDecor.tsx)
  plateBig: { right: 23, top: 3.5 },
  plateSmall: { right: 35.5, top: 6.5 },
  vase: { right: 11, bottom: 9 },
  // Blossom Pink only (BlossomDecor.tsx)
  roseVase: { right: 11, bottom: 9 },
  // Sits against the wainscot right of the cupboard, behind the teacup and lantern.
  teddy: { right: 2.5, bottom: 10.5, w: 23 },
  heartFrame: { right: 23, top: 3.5 },
  // Desk props unlocked in Decorations (lib/decor.ts): each theme's three take these spots.
  ...Object.fromEntries(DESK_PROPS.map((d) => [d.id, slotPlace(d.slot)])),
};
/** Forest Green: the terrarium stands in the open book's slot, nudged right and down (decorate tool: dx 2.16, dy 1.41). */
const FOREST_PLACES: Record<string, Place> = {
  openBook: { left: 1.99, bottom: 2.2 },
};
/** Default layers, back to front (the lamp always stays on top: it is a button above the game). */
const LAYER_ORDER = ["teddy", "sign", "plant", "candle", "lantern", "mythsStack", "openBook", "tallStack", "frontStack", "mug", ...DESK_PROPS.map((d) => d.id)];
/** Darkness and flame glows sit above every prop layer. */
const TOP_LAYER = 100;

/* ── Theme colours: dark damask wall lit by the lamp; values come from the colour skin (skins.css) ── */
const THEME = {
  wallFar: "hsl(16 38% 10%)", // left edge, furthest from the lamp
  wallMid: "hsl(18 40% 15%)",
  wallNear: "hsl(21 42% 19%)", // right side, near the lamp
  pattern: "#d9a85c",
  lampCore: "var(--g-lamp-core)", // light right at the shade (rgb triplet, see skins.css)
  lampWarm: "var(--g-lamp-warm)", // lamp spill on the wall paper
  flame: "var(--g-flame)", // candle / lantern light
  deskTop: "rgb(var(--g-desk-top))",
  deskFront: "rgb(var(--g-desk-front))",
};

/**
 * Outline of the lamp inside its 150×250 drawing (see WallLamp), in percent:
 * shade from its top rim down, then the arm and the wall plate. The finial
 * above the shade is left out so the lamp never takes clicks near the top bar.
 */
const LAMP_HIT =
  "polygon(30.7% 7.2%, 69.3% 7.2%, 85.3% 41.6%, 68% 48%, 68% 75.2%, 61.3% 80.8%, 38.7% 80.8%, 32% 75.2%, 32% 48%, 14.7% 41.6%)";

const LAMP_KEY = "cozy-lamp-on";
function readLamp() {
  try {
    return localStorage.getItem(LAMP_KEY) !== "off";
  } catch {
    return true;
  }
}

// Small damask-style motif, tiled across the wall.
const DAMASK = encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" width="56" height="72" viewBox="0 0 56 72">
  <g fill="none" stroke="${THEME.pattern}" stroke-width="1" stroke-linecap="round">
    <path d="M28 6 C22 16 22 24 28 30 C34 24 34 16 28 6 Z"/>
    <path d="M28 30 C20 30 14 26 12 20 M28 30 C36 30 42 26 44 20"/>
    <path d="M28 30 V44"/>
    <path d="M28 44 C24 48 24 54 28 58 C32 54 32 48 28 44 Z"/>
    <circle cx="12" cy="20" r="1.6" fill="${THEME.pattern}" stroke="none"/>
    <circle cx="44" cy="20" r="1.6" fill="${THEME.pattern}" stroke="none"/>
  </g>
  <g fill="${THEME.pattern}" stroke="none">
    <path d="M0 64 L3 68 L0 72 L-3 68 Z"/>
    <path d="M56 64 L59 68 L56 72 L53 68 Z"/>
    <circle cx="0" cy="36" r="1.2"/>
    <circle cx="56" cy="36" r="1.2"/>
  </g>
</svg>`);

/* Shadows the side items cast on the wall: a wide soft one and a tight
 * dark one at the edges, both pushed left (away from the lamp).       */
const SHADOW_FAR = "drop-shadow(-10px 12px 14px rgb(var(--g-shadow) / .55))";
const SHADOW_NEAR = "drop-shadow(-2px 3px 3px rgb(var(--g-shadow) / .5))";


/** Scale unit in px: 1% of the screen height, capped so props stay at the edges on narrow screens. */
function useScaleUnit() {
  const calc = () => Math.min(viewHeight() / 100, viewWidth() * 0.0065);
  const [u, setU] = useState(calc);
  useEffect(() => {
    const on = () => setU(calc());
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return u;
}

/**
 * Right edge (px) of the "Remaining books" tray when it sits on the left of
 * the screen, or null (tray on the right, or not found). Re-measured on resize.
 */
function useTrayEdge(enabled: boolean) {
  const [edge, setEdge] = useState<number | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const measure = () => {
      const r = document.querySelector('[data-testid="book-tray"]')?.getBoundingClientRect();
      setEdge(r && r.width > 0 && r.left < viewWidth() / 2 ? r.right : null);
    };
    measure();
    const t = setTimeout(measure, 600); // after the level's entry animation
    window.addEventListener("resize", measure);
    return () => {
      clearTimeout(t);
      window.removeEventListener("resize", measure);
    };
  }, [enabled]);
  return edge;
}

/** A soft circle of light, blended onto whatever is beneath it. */
function Glow({ x, y, size, color, alpha, flicker = false, fromRight = false, on = true, z }: {
  x: number; y: number; size: number; color: string; alpha: number; flicker?: boolean; fromRight?: boolean; on?: boolean; z?: number;
}) {
  return (
    <div className="absolute inset-0" style={{ opacity: on ? 1 : 0, transition: "opacity 700ms ease", zIndex: z }}>
    <div
      className={`room-glow absolute rounded-full ${flicker ? "cozy-glow" : ""}`}
      style={{
        [fromRight ? "right" : "left"]: x - size / 2,
        bottom: y - size / 2,
        width: size,
        height: size,
        background: `radial-gradient(circle, rgb(${color} / ${alpha}) 0%, rgb(${color} / ${alpha * 0.45}) 18%, rgb(${color} / ${alpha * 0.12}) 42%, transparent 68%)`,
        mixBlendMode: "screen",
      }}
    />
    </div>
  );
}

/**
 * `decorating` (Decorations page): the room is shown on its own with the
 * decorate tool open, so players can arrange it; `onDoneDecorating` closes it.
 */
function GameBackgroundImpl({ quote, decorating, onDoneDecorating }: { quote?: Quote; decorating?: boolean; onDoneDecorating?: () => void } = {}) {
  // Desk props the player has unlocked and set out (Decorations).
  const decor = useDecor();
  const deskProps = decor.props;
  // Room props removed in Decorations → Arrange room aren't drawn (nor their glow).
  const has = (id: string) => !decor.hidden.includes(id);
  // The sign on the wall opens its quote large, over the game.
  const [reading, setReading] = useState(false);
  const u = useScaleUnit();
  const [lampOn, setLampOn] = useState(readLamp);
  const toggleLamp = () => {
    setLampOn((on) => {
      const next = !on;
      try {
        localStorage.setItem(LAMP_KEY, next ? "on" : "off");
      } catch {
        /* storage unavailable: the choice just isn't remembered */
      }
      return next;
    });
    audio.click();
  };
  const vh = typeof window !== "undefined" ? viewHeight() : 800;
  // Phones: the lamp moves in a little, next to the books column.
  // One gameplay layout on every device (the phone one).
  const touch = true;
  const places = useMemo(
    () => (touch ? { ...PLACES, lamp: { ...PLACES.lamp, right: LAMP_RIGHT } } : PLACES),
    [touch],
  );

  // Decorate tool: per-prop offsets + a registry of prop elements to measure.
  const { layout, get, set, reset } = useLayout();
  const elements = useRef(new Map<string, HTMLElement>());
  const reg = useCallback(
    (id: string) => (el: HTMLElement | null) => {
      if (el) elements.current.set(id, el);
      else elements.current.delete(id);
    },
    [],
  );

  // Desk: its back edge sits `desk` px above the bottom of the screen.
  const desk = 26 * u;
  // Ocean Blue: new wall and blue decorations instead of the brown damask.
  // Ocean Blue and Forest Green each swap in their own wall and decorations (OceanDecor, ForestDecor).
  const forest = isForest();
  const pink = isPink();
  const ocean = isOcean() && !forest && !pink;
  // Forest Green has no wall lamp (nothing hangs in a forest): the firefly jar on the desk is the light switch instead.
  const lit = lampOn;
  const trayEdge = useTrayEdge(forest);

  const p = 1.35 * u; // props are drawn a little larger than the base unit

  // Style that puts a prop at its place, plus any decorate-tool offset, scale and layer.
  const pos = (id: string): React.CSSProperties => {
    const pl = (forest && FOREST_PLACES[id]) || places[id];
    const origin = `${pl.top !== undefined ? "top" : "bottom"} ${pl.right !== undefined ? "right" : "left"}`;
    return {
      ...(pl.left !== undefined ? { left: pl.left * p } : { right: (pl.right ?? 0) * p }),
      ...(pl.top !== undefined ? { top: pl.top * p } : { bottom: (pl.bottom ?? 0) * p }),
      ...placed(get(id), p, origin, LAYER_ORDER.includes(id) ? layerOf(layout, LAYER_ORDER, id) : undefined),
    };
  };
  /** Screen position of a point drawn at (ox, oy) p from a bottom-anchored prop's bottom-left corner. */
  const pointOn = (id: string, ox: number, oy: number) => {
    const pl = places[id];
    const o = get(id);
    const y = ((pl.bottom ?? 0) - o.dy + o.s * oy) * p;
    if (pl.left !== undefined) return { x: (pl.left + o.dx + o.s * ox) * p, y, fromRight: false };
    return { x: ((pl.right ?? 0) - o.dx + o.s * ((pl.w ?? 0) - ox)) * p, y, fromRight: true };
  };

  // Wall lamp: box and the centre of its shade, from the top-right corner.
  const lampH = WALL_LAMP.h * p;
  const lampW = WALL_LAMP.w * p;
  const lampOff = get("lamp");
  const shadeX = (places.lamp.right ?? 0) * p - lampOff.dx * p + lampOff.s * lampW * (1 - WALL_LAMP.shade.x);
  const shadeY = vh - ((places.lamp.top ?? 0) * p + lampOff.dy * p + lampOff.s * lampH * WALL_LAMP.shade.y);

  // Flames of the lantern and candle, wherever they are placed.
  const lanternFlame = pointOn("lantern", 3.5, 6.5);
  const candleFlame = pointOn("candle", 2.5, 7.1);
  const lanternFlameLeft = lanternFlame.fromRight ? `calc(100% - ${lanternFlame.x}px)` : `${lanternFlame.x}px`;

  return (
    <>
    <div aria-hidden data-game-bg className="absolute inset-0 z-0 overflow-hidden pointer-events-none select-none">
      {forest ? (
        <ForestWall u={u} desk={desk} />
      ) : pink ? (
        <>
          <BlossomWall u={u} desk={desk} />
          <FallingPetals u={u} z={0} few={TOUCH} />
        </>
      ) : ocean ? (
        <OceanWall u={u} desk={desk} />
      ) : (
        <>
      {/* Wall: dark paper getting a touch lighter towards the lamp, with damask */}
      <div
        className="absolute inset-0"
        style={{
          backgroundColor: THEME.wallMid,
          backgroundImage: [
            "linear-gradient(180deg, rgba(0,0,0,.35), transparent 30%)", // shade under the ceiling
            `url("data:image/svg+xml,${DAMASK}")`,
            `linear-gradient(90deg, ${THEME.wallFar}, ${THEME.wallMid} 45%, ${THEME.wallNear})`,
          ].join(", "),
          backgroundSize: "auto, 56px 72px, auto",
          backgroundBlendMode: "normal, soft-light, normal",
        }}
      />
        </>
      )}

      {/* Lights on the wall */}
      <Glow fromRight on={lit && !forest} x={shadeX} y={shadeY} size={80 * p} color={THEME.lampWarm} alpha={0.42} />
      <Glow fromRight on={lit && !forest} x={shadeX} y={shadeY} size={24 * p} color={THEME.lampCore} alpha={0.55} />

      {/* Corners fall off into shadow */}
      <div
        className="absolute inset-0"
        style={{ background: "radial-gradient(ellipse 120% 100% at 60% 45%, transparent 55%, rgba(0,0,0,.45) 100%)" }}
      />

      {/* Desk top */}
      <div
        className="absolute left-0 right-0 bottom-0"
        style={{
          height: desk,
          background: [
            ...(ocean || (forest && !lit) || !has("lantern") ? [] : [`radial-gradient(ellipse 18% 60% at ${lanternFlameLeft} 10%, rgb(${THEME.flame} / .20), transparent 70%)`]),
            `linear-gradient(180deg, ${THEME.deskTop}, ${THEME.deskFront})`,
          ].join(", "),
          boxShadow: "inset 0 1px 0 rgb(255 215 160 / .18), 0 -6px 14px rgba(0,0,0,.25)",
        }}
      />

      {/* Forest: a desk strewn with leaves (no lamp light: the forest is lit evenly) */}
      {forest && <FallenLeaves u={p} desk={desk} />}
      {pink && <BlossomFallen u={p} desk={desk} />}

      {/* Lamp light reflected on the desk */}
      <div
        className="absolute left-0 right-0 bottom-0"
        style={{
          height: desk,
          background: `radial-gradient(ellipse 30% 70% at calc(100% - ${shadeX}px) 0%, rgb(${THEME.lampWarm} / .22), transparent 70%)`,
          opacity: lit && !forest ? 1 : 0,
          transition: "opacity 700ms ease",
        }}
      />

      {/* ── Props ── */}
      {!forest && (
        <div ref={reg("sign")} className="absolute" style={pos("sign")}>
          {/* Kept small so it never crowds the cabinet. */}
          {/* Swings very gently from its hook (index.css .cozy-swing). */}
          <div className="cozy-swing">
            <HangingSign u={p * 0.65} quote={quote} />
          </div>
        </div>
      )}
      {pink && has("teddy") && <div ref={reg("teddy")} className="absolute" style={{ ...pos("teddy"), filter: SHADOW_FAR }}>
        <TeddyBear u={p * 1.15} />
      </div>}
      {has("mythsStack") && <div ref={reg("mythsStack")} className="absolute" style={pos("mythsStack")}>
        <BookStack
          u={p}
          books={forest ? [
            { title: "Woodland I", color: "bg-emerald-900", pattern: "lines", len: 16, thick: 3.3, leather: FL.pine },
            { title: "Woodland II", color: "bg-emerald-900", pattern: "dots", len: 15.5, thick: 3.3, shift: 0.4, leather: FL.moss },
          ] : pink ? [
            { title: "Poems I", color: "bg-pink-900", pattern: "dots", len: 16, thick: 3.3, leather: PL.rose },
            { title: "Poems II", color: "bg-pink-900", pattern: "lines", len: 15.5, thick: 3.3, shift: 0.4, leather: PL.blush },
          ] : ocean ? [
            { title: "Tides I", color: "bg-blue-900", pattern: "lines", len: 16, thick: 3.3, leather: BL.navy },
            { title: "Tides II", color: "bg-blue-900", pattern: "dots", len: 15.5, thick: 3.3, shift: 0.4, leather: BL.sky },
          ] : [
            { title: "Myths I", color: "bg-amber-900", pattern: "dots", len: 16, thick: 3.3 },
            { title: "Myths II", color: "bg-amber-900", pattern: "dots", len: 15.5, thick: 3.3, shift: 0.4 },
          ]}
        />
      </div>}
      {has("plant") && <div ref={reg("plant")} className="absolute" style={pos("plant")}>
        {/* Leaves sway slowly, as if in a soft draught (index.css .cozy-sway). */}
        <div className="cozy-sway">
          {forest ? <FernPlant u={p} /> : pink ? <BlossomBonsai u={p} /> : ocean ? <BluePottedPlant u={p} /> : <PottedPlant u={p} />}
        </div>
      </div>}
      {has("openBook") && <div ref={reg("openBook")} className="absolute" style={forest ? { ...pos("openBook"), filter: SHADOW_NEAR } : pos("openBook")}>
        {/* Forest: the glass terrarium stands where the open book lies */}
        {forest ? <Terrarium u={p * 0.75} /> : pink ? <OpenBook u={p} cover="#a8325f" glow="#ffd6e5" /> : ocean ? <OpenBook u={p} cover="#0b3560" glow="#cfe5fa" paper="blue" /> : <OpenBook u={p} />}
      </div>}
      {has("candle") && <div ref={reg("candle")} className="absolute" style={pos("candle")}>
        {forest ? <Toadstools u={p} /> : pink ? <HeartCandle u={p} /> : ocean ? <BlueCandle u={p} /> : <Candle u={p} />}
      </div>}
      {has("lantern") && <div ref={reg("lantern")} className="absolute" style={pos("lantern")}>
        {forest ? <FireflyJar u={p} on={lit} /> : pink ? <PaperLantern u={p} /> : ocean ? <BlueLantern u={p} /> : <Lantern u={p} />}
      </div>}
      {has("tallStack") && <div ref={reg("tallStack")} className="absolute" style={pos("tallStack")}>
        <BookStack
          u={p}
          align="right"
          books={forest ? [
            { title: "Atlas", color: "bg-emerald-900", pattern: "stars", len: 23, thick: 3.6, leather: FL.emerald },
            { title: "Trees III", color: "bg-emerald-900", pattern: "diamonds", len: 22, thick: 3.5, shift: -0.6, leather: FL.bark },
            { title: "Trees IV", color: "bg-emerald-900", pattern: "diamonds", len: 21.5, thick: 3.4, shift: 0.3, leather: FL.sage },
            { title: "Tales I", color: "bg-emerald-900", pattern: "lines", len: 20.5, thick: 3.3, shift: -0.4, leather: FL.fern },
          ] : pink ? [
            { title: "Atlas", color: "bg-pink-900", pattern: "stars", len: 23, thick: 3.6, leather: PL.wine },
            { title: "Romance I", color: "bg-pink-900", pattern: "diamonds", len: 22, thick: 3.5, shift: -0.6, leather: PL.pink },
            { title: "Romance II", color: "bg-pink-900", pattern: "diamonds", len: 21.5, thick: 3.4, shift: 0.3, leather: PL.mauve },
            { title: "Tales I", color: "bg-pink-900", pattern: "lines", len: 20.5, thick: 3.3, shift: -0.4, leather: PL.plum },
          ] : ocean ? [
            { title: "Atlas", color: "bg-blue-900", pattern: "stars", len: 23, thick: 3.6, leather: BL.classic },
            { title: "Oceans III", color: "bg-blue-900", pattern: "diamonds", len: 22, thick: 3.5, shift: -0.6, leather: BL.steel },
            { title: "Oceans IV", color: "bg-blue-900", pattern: "diamonds", len: 21.5, thick: 3.4, shift: 0.3, leather: BL.powder },
            { title: "Tales I", color: "bg-blue-900", pattern: "lines", len: 20.5, thick: 3.3, shift: -0.4, leather: BL.cobalt },
          ] : [
            { title: "Atlas", color: "bg-emerald-900", pattern: "stars", len: 23, thick: 3.6 },
            { title: "Geology III", color: "bg-amber-800", pattern: "diamonds", len: 22, thick: 3.5, shift: -0.6 },
            { title: "Geology IV", color: "bg-amber-800", pattern: "diamonds", len: 21.5, thick: 3.4, shift: 0.3 },
            { title: "Tales I", color: "bg-blue-900", pattern: "lines", len: 20.5, thick: 3.3, shift: -0.4 },
          ]}
        />
      </div>}
      {has("frontStack") && <div ref={reg("frontStack")} className="absolute" style={pos("frontStack")}>
        <BookStack
          u={p}
          align="right"
          books={forest ? [
            { title: "Fables", color: "bg-emerald-900", pattern: "none", len: 17, thick: 3, leather: FL.moss },
            { title: "Herbology", color: "bg-emerald-900", pattern: "lines", len: 16, thick: 3, shift: -0.5, leather: FL.pine },
          ] : pink ? [
            { title: "Fables", color: "bg-pink-900", pattern: "none", len: 17, thick: 3, leather: PL.blush },
            { title: "Gardens", color: "bg-pink-900", pattern: "lines", len: 16, thick: 3, shift: -0.5, leather: PL.rose },
          ] : ocean ? [
            { title: "Fables", color: "bg-blue-900", pattern: "none", len: 17, thick: 3, leather: BL.sky },
            { title: "Herbology", color: "bg-blue-900", pattern: "lines", len: 16, thick: 3, shift: -0.5, leather: BL.navy },
          ] : [
            { title: "Fables", color: "bg-stone-600", pattern: "none", len: 17, thick: 3 },
            { title: "Herbology", color: "bg-emerald-800", pattern: "lines", len: 16, thick: 3, shift: -0.5 },
          ]}
        />
      </div>}
      {has("mug") && <div ref={reg("mug")} className="absolute" style={pos("mug")}>
        {forest ? <WoodenMug u={p} /> : pink ? <Teacup u={p} /> : ocean ? <BlueMug u={p} /> : <SteamingMug u={p} />}
      </div>}
      {/* Unlockable desk props (Decorations) */}
      {deskProps.map((d) => {
        const Art = PROP_ART[d.id];
        return (
          <div key={d.id} ref={reg(d.id)} className="absolute" style={{ ...pos(d.id), filter: SHADOW_NEAR }}>
            <Art u={p * 0.7} />
          </div>
        );
      })}
      {pink && (
        <>
          {has("heartFrame") && <div ref={reg("heartFrame")} className="absolute" style={{ ...pos("heartFrame"), filter: SHADOW_NEAR }}>
            <HeartMirror u={p} />
          </div>}
          {has("roseVase") && <div ref={reg("roseVase")} className="absolute" style={{ ...pos("roseVase"), filter: SHADOW_NEAR }}>
            <RoseVase u={p * 0.75} />
          </div>}
        </>
      )}
      {ocean && (
        <>
          {has("plateBig") && <div ref={reg("plateBig")} className="absolute" style={{ ...pos("plateBig"), filter: SHADOW_NEAR }}>
            <PorcelainPlate u={p} size={11} />
          </div>}
          {has("plateSmall") && <div ref={reg("plateSmall")} className="absolute" style={{ ...pos("plateSmall"), filter: SHADOW_NEAR }}>
            <PorcelainPlate u={p} size={7.5} />
          </div>}
          {has("vase") && <div ref={reg("vase")} className="absolute" style={{ ...pos("vase"), filter: SHADOW_NEAR }}>
            <LeafVase u={p * 0.75} />
          </div>}
        </>
      )}

      {/* Lamp off: the room sinks into darkness... */}
      <div
        className="absolute inset-0"
        style={{ background: "rgb(var(--g-shadow) / .66)", opacity: lit ? 0 : 1, transition: "opacity 700ms ease", zIndex: TOP_LAYER }}
      />
      {/* ...but the lantern and candle keep glowing (classic; Forest: the firefly jar and the fireflies) */}
      {forest && <Fireflies u={u} z={TOP_LAYER + 1} />}
      {!ocean && has("lantern") && <Glow z={TOP_LAYER + 1} on={!forest || lit} fromRight={lanternFlame.fromRight} x={lanternFlame.x} y={lanternFlame.y} size={46 * p} color={THEME.flame} alpha={lit ? 0.55 : 0.75} flicker />}
      {!ocean && !forest && has("candle") && <Glow z={TOP_LAYER + 1} fromRight={candleFlame.fromRight} x={candleFlame.x} y={candleFlame.y} size={40 * p} color={THEME.flame} alpha={lit ? 0.5 : 0.7} flicker />}
    </div>

    {/* Lamp off also dims the game a little (never blocks it) */}
    <div
      aria-hidden
      className="absolute inset-0 z-[15] pointer-events-none"
      style={{ background: "rgb(var(--g-shadow) / .22)", opacity: lit ? 0 : 1, transition: "opacity 700ms ease" }}
    />

    {/* The wall lamp: click or tap to switch it (no lamp or sign in the forest) */}
    <div className="absolute inset-0 z-20 pointer-events-none">
      {!forest && <button
        type="button"
        onClick={toggleLamp}
        aria-pressed={lampOn}
        aria-label={lampOn ? "Turn the lamp off" : "Turn the lamp on"}
        title={lampOn ? "Turn the lamp off" : "Turn the lamp on"}
        data-no-click-sound="1"
        data-testid="wall-lamp"
        ref={reg("lamp")}
        className="absolute pointer-events-none cursor-pointer rounded-lg bg-transparent border-0 p-0 transition-[filter] duration-700 hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300 focus-visible:outline-offset-4"
        style={{ ...pos("lamp"), width: lampW, height: lampH, filter: lampOn ? undefined : "brightness(.6)" }}
      >
        <WallLamp u={p} on={lampOn} />
        {/* Only the lamp itself (shade, arm and wall plate) takes clicks, not the box around it */}
        <span aria-hidden className="absolute inset-0 pointer-events-auto" style={{ clipPath: LAMP_HIT }} data-testid="wall-lamp-hit" />
      </button>}
      {/* The hanging sign: click or tap to read its quote up close */}
      {/* Forest: the quote is a page lying on the table, just past the books tray; tap to read it large */}
      {forest && quote && (
        <button
          type="button"
          onClick={() => {
            setReading(true);
            audio.click();
          }}
          aria-label={`Read the quote by ${quote.author}`}
          title="Read the quote"
          data-no-click-sound="1"
          data-testid="quote-page"
          className="absolute pointer-events-auto cursor-pointer bg-transparent border-0 p-0 transition-[filter] duration-300 hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-lime-200 focus-visible:outline-offset-4"
          style={{ left: (trayEdge ?? 0) + 2 * p, bottom: 1.2 * p, filter: lit ? undefined : "brightness(.45)", transition: "filter 700ms ease" }}
        >
          <QuotePage u={p} text={quote.text} author={quote.author} />
        </button>
      )}
      {/* Forest: tap the firefly jar to switch the light on or off */}
      {forest && has("lantern") && (
        <button
          type="button"
          onClick={toggleLamp}
          aria-pressed={lampOn}
          aria-label={lampOn ? "Turn the firefly jar off" : "Turn the firefly jar on"}
          title={lampOn ? "Turn the firefly jar off" : "Turn the firefly jar on"}
          data-no-click-sound="1"
          data-testid="firefly-jar"
          className="absolute pointer-events-auto cursor-pointer rounded-xl bg-transparent border-0 p-0 transition-[filter] duration-300 hover:drop-shadow-[0_0_12px_rgba(214,255,140,.55)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-lime-200 focus-visible:outline-offset-4"
          style={{ ...pos("lantern"), width: 7 * p, height: 13 * p, zIndex: undefined }}
        />
      )}
      {quote && !forest && (
        <button
          type="button"
          onClick={() => {
            setReading(true);
            audio.click();
          }}
          aria-label={`Read the quote by ${quote.author}`}
          title="Read the quote"
          data-no-click-sound="1"
          data-testid="wall-sign"
          className="absolute pointer-events-auto cursor-pointer rounded-md bg-transparent border-0 p-0 transition-[filter] duration-300 hover:brightness-125 hover:drop-shadow-[0_0_10px_rgba(255,200,120,.35)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300 focus-visible:outline-offset-4"
          style={{ ...pos("sign"), width: 17 * 0.65 * p, height: 26 * 0.65 * p, zIndex: undefined }}
        />
      )}
    </div>

    {reading && quote && <QuoteOverlay quote={quote} onClose={() => setReading(false)} />}

    {/* Decorate tool: always open on the Decorations page; in levels only on the dev server */}
    <DecorateOverlay
      items={[
        // The quote board and the wall lamp stay where they are; everything else can be moved.
        ...roomPropsFor(decor.theme).filter((i) => has(i.id)),
        ...deskProps.map((d) => ({ id: d.id, label: d.label })),
      ]}
      onRemove={(id) => setPropShown(id, false)}
      zone={decorating ? shelfZones() : undefined}
      elements={elements}
      get={get}
      set={set}
      reset={reset}
      layout={layout}
      p={p}
      layerOrder={LAYER_ORDER}
      open={decorating}
      onDone={onDoneDecorating}
    />
    </>
  );
}

/** The wall behind a level: never changes while you play, so placing a book
 *  doesn't rebuild it (that was part of the pause on slow phones). */
export const GameBackground = memo(GameBackgroundImpl);
