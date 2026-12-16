/**
 * Layout tool for the cozy backdrop. Players use it from the Decorations
 * page (pages/Decorations.tsx) to drag, resize and layer the room's props;
 * their arrangement is saved and shown in every level. On the dev server it
 * can also be opened in a level, and "Copy layout" exports the offsets so
 * they can be baked into GameBackground as the default layout.
 * Offsets are stored in prop units (p) relative to each prop's default
 * spot, so they scale with the screen like everything else.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Check, Copy, Minus, Paintbrush, Plus, RotateCcw, X } from "lucide-react";
import { panelChip, panelClass } from "@/lib/panelLook";
import { overlapWithAll, trayZone, type Zone } from "@/lib/shelfZone";

/** dx/dy in p (+ is right/down on screen), s = scale, z = layer (higher is in front). */
export type Offset = { dx: number; dy: number; s: number; z?: number };
export type Layout = Record<string, Offset>;

// Offsets are relative to the layout baked into GameBackground's PLACES.
// Bump the version whenever new offsets are baked in, so moves saved for the
// previous defaults are ignored instead of being applied twice.
const KEY = "cozy-layout-v4";
const NONE: Offset = { dx: 0, dy: 0, s: 1 };
export const DECORATE_ENABLED = import.meta.env.DEV;

function load(): Layout {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Layout;
  } catch {
    return {};
  }
}

export function useLayout() {
  // Every player's own arrangement (made in Decorations) applies everywhere.
  const [layout, setLayout] = useState<Layout>(load);
  const get = useCallback((id: string): Offset => layout[id] ?? NONE, [layout]);
  const set = useCallback((id: string, off: Offset) => {
    setLayout((l) => {
      const next = { ...l, [id]: off };
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        /* not saved; still applies for this session */
      }
      return next;
    });
  }, []);
  const reset = useCallback(() => {
    setLayout({});
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
  }, []);
  return { layout, get, set, reset };
}

/** transform for a prop: move by its offset and scale around its anchor corner. */
export function placed(off: Offset, p: number, origin: string, z?: number): React.CSSProperties {
  return {
    transform: `translate(${off.dx * p}px, ${off.dy * p}px) scale(${off.s})`,
    transformOrigin: origin,
    ...(z !== undefined ? { zIndex: z } : {}),
  };
}

/** Layer of a prop: its saved layer, or its place in the default drawing order. */
export function layerOf(layout: Layout, order: string[], id: string) {
  return layout[id]?.z ?? order.indexOf(id) + 1;
}

type Item = { id: string; label: string };

export function DecorateOverlay({
  items,
  elements,
  get,
  set,
  reset,
  layout,
  p,
  layerOrder,
  open,
  onDone,
  zone: pageZone,
  onRemove,
}: {
  /** Take a prop out of the room (it is listed under Desk props to place back). */
  onRemove?: (id: string) => void;
  items: Item[];
  /** ids that can be layered against each other (bottom first by default) */
  layerOrder: string[];
  elements: React.MutableRefObject<Map<string, HTMLElement>>;
  get: (id: string) => Offset;
  set: (id: string, off: Offset) => void;
  reset: () => void;
  layout: Layout;
  p: number;
  /** Decorations page: the tool is open (controlled), and Done calls onDone. */
  open?: boolean;
  onDone?: () => void;
  /** Every bookcase shape the levels draw (page coordinates): shown while arranging, and props may never move further into them. */
  zone?: Zone[];
}) {
  // The tool draws over the window, so page coordinates shift by the page's scroll.
  const toWindow = (z: Zone): Zone => ({ left: z.left - window.scrollX, right: z.right - window.scrollX, top: z.top - window.scrollY, bottom: z.bottom - window.scrollY });
  const zones = pageZone?.map(toWindow);
  // Where the remaining books sit in levels (left, right or bottom, from Settings):
  // off limits too, so no prop ends up hidden behind them.
  const tray = zones ? toWindow(trayZone()) : null;
  const keepOut = zones && tray ? [...zones, tray] : undefined;
  const controlled = open !== undefined;
  const [activeState, setActive] = useState(false);
  const active = controlled ? open : activeState;
  const [rects, setRects] = useState<Record<string, DOMRect>>({});
  const [copied, setCopied] = useState<"" | "ok" | "manual">("");
  const drag = useRef<{ id: string; x: number; y: number; start: Offset } | null>(null);

  // Keep the handles on top of the props while the tool is open.
  useEffect(() => {
    if (!active) return;
    let raf = 0;
    const tick = () => {
      const next: Record<string, DOMRect> = {};
      for (const { id } of items) {
        const el = elements.current.get(id);
        if (el) next[id] = el.getBoundingClientRect();
      }
      setRects((prev) => {
        const same = items.every(({ id }) => {
          const a = prev[id], b = next[id];
          return a && b && Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5 && Math.abs(a.width - b.width) < 0.5 && Math.abs(a.height - b.height) < 0.5;
        });
        return same ? prev : next;
      });
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [active, items, elements]);

  // Swap a prop with its neighbour in the layer order, then renumber all layers 1..n.
  const restack = (id: string, dir: 1 | -1) => {
    const order = [...layerOrder].sort((a, b) => layerOf(layout, layerOrder, a) - layerOf(layout, layerOrder, b));
    const i = order.indexOf(id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= order.length) return;
    [order[i], order[j]] = [order[j], order[i]];
    order.forEach((k, n) => set(k, { ...get(k), z: n + 1 }));
  };

  /**
   * The shelf area and the remaining-books area are off limits: a move or
   * resize is taken only if it doesn't push the prop further into them (so a
   * prop that starts there can still be dragged out).
   */
  const allowed = (id: string, from: Offset, to: Offset) => {
    const el = elements.current.get(id);
    if (!keepOut || !el) return true;
    const r = el.getBoundingClientRect();
    // Where the prop would be: shift by the change in offset, scale about its anchor corner.
    const k = to.s / from.s;
    const w = r.width * k;
    const h = r.height * k;
    const anchorRight = el.style.right !== "";
    const anchorTop = el.style.top !== "";
    const dx = (to.dx - from.dx) * p;
    const dy = (to.dy - from.dy) * p;
    const left = (anchorRight ? r.right - w : r.left) + dx;
    const top = (anchorTop ? r.top : r.bottom - h) + dy;
    const next = { left, top, right: left + w, bottom: top + h };
    return overlapWithAll(keepOut, next) <= overlapWithAll(keepOut, r) + 1;
  };
  const tryMove = (id: string, to: Offset) => {
    const from = get(id);
    if (allowed(id, from, to)) return set(id, to);
    // Slide along the edge: keep just the horizontal, or just the vertical, part.
    if (allowed(id, from, { ...to, dy: from.dy })) return set(id, { ...to, dy: from.dy });
    if (allowed(id, from, { ...to, dx: from.dx })) return set(id, { ...to, dx: from.dx });
  };

  const resize = (id: string, factor: number) => {
    const o = get(id);
    tryMove(id, { ...o, s: Math.min(2.5, Math.max(0.4, +(o.s * factor).toFixed(3))) });
  };

  const layoutText = () =>
    JSON.stringify(
      Object.fromEntries(
        Object.entries(layout).map(([k, v]) => [k, { dx: +v.dx.toFixed(2), dy: +v.dy.toFixed(2), s: +v.s.toFixed(3), ...(v.z !== undefined ? { z: v.z } : {}) }]),
      ),
      null,
      2,
    );

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(layoutText());
      setCopied("ok");
    } catch {
      setCopied("manual");
    }
  };

  if (!DECORATE_ENABLED && !controlled) return null;

  const btn =
    "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-sans border border-primary/50 bg-white/10 text-foreground hover:bg-white/20 shadow";

  if (!active) {
    if (controlled) return null;
    return (
      <button type="button" className={`fixed left-3 bottom-3 z-40 ${btn}`} onClick={() => setActive(true)} data-testid="decorate-open">
        <Paintbrush className="w-4 h-4" /> Decorate
      </button>
    );
  }

  return (
    // Same colours as the pause card (lib/panelLook.ts), following the theme. The
    // overlay itself stays see-through: Forest's page class paints a solid page
    // background, which would hide the whole room while arranging.
    <div className={`fixed inset-0 z-40 pointer-events-none select-none ${panelClass()}`} style={{ background: "transparent" }}>
      {/* toolbar */}
      <div className="absolute left-1/2 -translate-x-1/2 top-16 flex flex-wrap items-center justify-center gap-2 pointer-events-auto rounded-xl border-2 px-3 py-2 max-w-[calc(var(--app-w,100vw)*0.95)]" style={panelChip()}>
        <span className="text-xs text-foreground/80 font-sans mr-1 mb-10">Drag items · scroll or ± to resize · ▲▼ to layer</span>
        <button type="button" className={btn} onClick={() => { reset(); setCopied(""); }}>
          <RotateCcw className="w-4 h-4" /> Reset
        </button>
        {DECORATE_ENABLED && (
          <button type="button" className={btn} onClick={copy} data-testid="decorate-copy">
            <Copy className="w-4 h-4" /> {copied === "ok" ? "Copied!" : "Copy layout"}
          </button>
        )}
        <button type="button" className={btn} onClick={() => { setActive(false); setCopied(""); onDone?.(); }} data-testid="decorate-done">
          <Check className="w-4 h-4" /> Done
        </button>
        {copied === "manual" && (
          <textarea
            readOnly
            className="basis-full h-32 text-xs font-mono bg-black/30 text-foreground p-2 rounded"
            value={layoutText()}
            onFocus={(e) => e.currentTarget.select()}
            autoFocus
          />
        )}
      </div>

      {/* Every bookcase shape the levels draw (lib/shelfZone.ts): decorations stay out of them */}
      {zones?.map((zone, i) => (
        <div
          key={i}
          className="absolute rounded-lg border-2 border-dashed border-red-300/80 bg-red-400/10 flex items-start justify-center"
          style={{ left: zone.left, top: zone.top, width: zone.right - zone.left, height: zone.bottom - zone.top }}
          data-testid="decorate-shelf-zone"
        >
          {i === 0 && <span className="mt-2 rounded-md border px-2 py-0.5 text-xs font-sans text-foreground" style={panelChip()}>
            Cupboard area
          </span>}
        </div>
      ))}

      {/* The remaining books (on the side chosen in Settings): decorations stay out of it too */}
      {tray && (
        <div
          className="absolute rounded-lg border-2 border-dashed border-red-300/80 bg-red-400/10 flex items-end justify-center"
          style={{ left: tray.left, top: tray.top, width: tray.right - tray.left, height: tray.bottom - tray.top }}
          data-testid="decorate-tray-zone"
        >
          <span className="mb-2 mx-2 rounded-md border px-2 py-0.5 text-xs font-sans text-foreground text-center" style={panelChip()}>
            Remaining books area
          </span>
        </div>
      )}

      {/* one handle per prop */}
      {items.map(({ id, label }) => {
        const r = rects[id];
        if (!r) return null;
        const o = get(id);
        const layered = layerOrder.includes(id);
        const z = layered ? layerOf(layout, layerOrder, id) : layerOrder.length + 1;
        return (
          <div
            key={id}
            data-testid={`decorate-${id}`}
            className="absolute pointer-events-auto cursor-move rounded border-2 border-dashed border-amber-300/80 bg-amber-200/5 hover:bg-amber-200/15"
            style={{ left: r.left, top: r.top, width: r.width, height: r.height, touchAction: "none", zIndex: z }}
            onPointerDown={(e) => {
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = { id, x: e.clientX, y: e.clientY, start: o };
            }}
            onPointerMove={(e) => {
              const d = drag.current;
              if (!d || d.id !== id) return;
              tryMove(id, { ...d.start, dx: d.start.dx + (e.clientX - d.x) / p, dy: d.start.dy + (e.clientY - d.y) / p });
            }}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
            onWheel={(e) => resize(id, e.deltaY < 0 ? 1.05 : 1 / 1.05)}
          >
            <div className="absolute -top-7 left-0 flex items-center gap-1 whitespace-nowrap rounded-md border px-1.5 py-0.5 text-[11px] font-sans text-foreground" style={panelChip()}>
              {label}
              <span className="opacity-60">{Math.round(o.s * 100)}%</span>
              {layered && <span className="opacity-60">· L{z}</span>}
              <button type="button" className="ml-1 rounded bg-white/15 p-0.5 hover:bg-white/25" onPointerDown={(e) => e.stopPropagation()} onClick={() => resize(id, 1 / 1.1)} aria-label={`Shrink ${label}`}>
                <Minus className="w-3 h-3" />
              </button>
              <button type="button" className="rounded bg-white/15 p-0.5 hover:bg-white/25" onPointerDown={(e) => e.stopPropagation()} onClick={() => resize(id, 1.1)} aria-label={`Enlarge ${label}`}>
                <Plus className="w-3 h-3" />
              </button>
              {layered && (
                <>
                  <button type="button" className="ml-1 rounded bg-white/15 p-0.5 hover:bg-white/25" onPointerDown={(e) => e.stopPropagation()} onClick={() => restack(id, 1)} aria-label={`Bring ${label} forward`} title="Bring forward">
                    <ChevronUp className="w-3 h-3" />
                  </button>
                  <button type="button" className="rounded bg-white/15 p-0.5 hover:bg-white/25" onPointerDown={(e) => e.stopPropagation()} onClick={() => restack(id, -1)} aria-label={`Send ${label} backward`} title="Send backward">
                    <ChevronDown className="w-3 h-3" />
                  </button>
                </>
              )}
              {onRemove && (
                <button
                  type="button"
                  className="ml-1 rounded bg-red-900/80 p-0.5 hover:bg-red-700"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => onRemove(id)}
                  aria-label={`Remove ${label}`}
                  title="Remove (place it back from Desk props)"
                  data-testid={`remove-${id}`}
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
