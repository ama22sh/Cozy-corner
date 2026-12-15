/**
 * Three round tool buttons on the left wall, between the hanging sign and
 * the potted plant: Hint, Move and Remove block. Each shows how many uses
 * are left this level. Positions follow the same scale as GameBackground,
 * so the buttons stay in that gap on any screen.
 */
import { useEffect, useState } from "react";
import { Clapperboard, Hammer, Lightbulb, Move } from "lucide-react";
import { viewHeight, viewWidth } from "@/lib/viewport";
import { isOcean, PORCELAIN, tint } from "@/lib/skin";

export type Tool = "move" | "remove";
export type Charges = { hint: number; move: number; remove: number };

type Props = {
  charges: Charges;
  tool: Tool | null;
  disabled?: boolean;
  /** True while the hint search runs. */
  thinking?: boolean;
  /** No wooden blocks on this level: the hammer has nothing to clear. */
  noBlocks?: boolean;
  onHint: () => void;
  onTool: (tool: Tool) => void;
  /** A small "Watch ad" button under each power-up that has none left: one more of it. */
  onAd?: (kind: "hint" | Tool) => void;
};

/** Scale used by the background props (see GameBackground: p = 1.35u). */
function useP() {
  const calc = () => 1.35 * Math.min(viewHeight() / 100, viewWidth() * 0.0065);
  const [p, setP] = useState(calc);
  useEffect(() => {
    const on = () => setP(calc());
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return p;
}

export function PowerUps({ charges, tool, disabled, thinking, noBlocks, onHint, onTool, onAd }: Props) {
  const p = useP();
  // Sign: 11.73p from the top, (20 + 6) × 0.65p tall, 17 × 0.65p wide, 2.12p from the left.
  const signBottom = (11.73 + 26 * 0.65) * p;
  const centerX = (2.12 + (17 * 0.65) / 2) * p;
  // Plant: 15.02p from the bottom, 18p tall.
  const plantTop = (15.02 + 18) * p;
  // On very wide screens (phones in landscape) the props grow with the height
  // and squeeze the room between sign and plant: shrink the three buttons
  // (3 × size + 2 gaps, plus a little air for the count badges) to fit it.
  const room = viewHeight() - signBottom - plantTop - 16;
  const fit = room / (3 + 2 * 0.32);
  // Phones: big, easy-to-tap buttons that may run down over the plant.
  // One gameplay layout on every device (the phone one).
  const touch = true;
  const size = touch
    ? Math.round(Math.max(72, 7 * p))
    : Math.round(Math.max(28, Math.min(54, Math.max(40, 4.2 * p), fit)));
  const badge = touch ? Math.round(size * 0.34) : 18;
  const ocean = isOcean();

  const items = [
    { id: "hint" as const, label: "Hint", Icon: Lightbulb, left: charges.hint, active: thinking, title: "Hint: shows where the next few books go" },
    { id: "move" as const, label: "Move", Icon: Move, left: charges.move, active: tool === "move", title: "Move: pick up one shelved book and place it again" },
    { id: "remove" as const, label: "Remove block", Icon: Hammer, left: charges.remove, active: tool === "remove", title: "Remove block: clear one blocked space to make room" },
  ];

  return (
    <div
      className={`absolute z-20 flex flex-col items-center ${touch ? "justify-start" : "justify-center"}`}
      style={
        touch
          ? { left: Math.max(4, centerX - size / 2 - 8), top: signBottom + 12, width: size + 16, gap: Math.round(size * 0.22) }
          : { left: centerX - size / 2 - 8, top: signBottom, bottom: plantTop, width: size + 16, gap: Math.max(10, size * 0.32) }
      }
      data-testid="power-ups"
    >
      {items.map(({ id, label, Icon, left, active, title }) => {
        const noTarget = id === "remove" && noBlocks;
        // An empty one stays pressable: it says where to get more (the Shop).
        const empty = left <= 0;
        const off = disabled || noTarget;
        return (
          <div key={id} className="flex flex-col items-center" style={{ gap: Math.round(size * 0.08) }}>
          <button
            type="button"
            title={noTarget ? "Remove block: no wooden blocks here" : left <= 0 ? `${label}: none left` : title}
            aria-label={`${label} (${left} left)`}
            aria-pressed={id === "hint" ? undefined : !!active}
            data-testid={`power-${id}`}
            disabled={off}
            onClick={(e) => {
              e.stopPropagation();
              if (id === "hint") onHint();
              else onTool(id);
            }}
            className={`relative shrink-0 rounded-full flex items-center justify-center transition-all duration-200 ${
              off ? "opacity-45 cursor-not-allowed" : empty ? "opacity-45 cursor-pointer" : "hover:scale-110 active:scale-95 cursor-pointer"
            } ${active ? "power-active" : ""}`}
            style={ocean ? {
              // Ocean Blue: porcelain disc; the active tool glows sky blue
              width: size,
              height: size,
              color: active ? PORCELAIN.inkActive : PORCELAIN.ink,
              background: active ? PORCELAIN.faceActive : PORCELAIN.face,
              border: `2px solid ${PORCELAIN.rim}`,
              boxShadow: active ? PORCELAIN.shadowActive : PORCELAIN.shadow,
            } : {
              width: size,
              height: size,
              color: active ? "hsl(25 60% 12%)" : "hsl(40 85% 72%)",
              background: active
                ? "radial-gradient(circle at 35% 30%, hsl(45 95% 72%), hsl(34 80% 46%))"
                : "radial-gradient(circle at 35% 30%, hsl(28 45% 32%), hsl(20 45% 14%))",
              border: "2px solid hsl(38 60% 52%)",
              boxShadow: active
                ? "0 0 0 3px hsl(42 90% 60% / .35), 0 0 18px hsl(42 95% 60% / .7), inset 0 1px 0 hsl(48 95% 85% / .8)"
                : tint("0 4px 10px rgba(0,0,0,.6), inset 0 1px 0 hsl(38 75% 62% / .45), inset 0 -2px 4px rgba(0,0,0,.5)"),
            }}
          >
            <Icon className={thinking && id === "hint" ? "animate-pulse" : ""} style={{ width: size * 0.46, height: size * 0.46 }} strokeWidth={2.2} />
            <span
              className="absolute -top-1 -right-1 rounded-full font-sans font-bold flex items-center justify-center tabular-nums"
              style={{
                minWidth: badge,
                height: badge,
                padding: "0 4px",
                fontSize: Math.round(badge * 0.6),
                background: ocean ? (left > 0 ? tint("#0f4c82") : tint("#3f5a76")) : left > 0 ? "hsl(38 80% 55%)" : "hsl(20 15% 35%)",
                color: ocean ? tint("#eef6fd") : "hsl(20 50% 10%)",
                border: ocean ? tint("1.5px solid #dcebfa") : "1.5px solid hsl(20 40% 12%)",
              }}
            >
              {left}
            </span>
          </button>
          {/* Only an empty power-up offers an ad, for one more of that one. */}
          {onAd && empty && !noTarget && (
            <button
              type="button"
              title={`Watch an ad for one more ${label}`}
              aria-label={`Watch an ad for one more ${label}`}
              data-testid={`power-ad-${id}`}
              disabled={disabled}
              onClick={(e) => {
                e.stopPropagation();
                onAd(id);
              }}
              className={`shrink-0 rounded-full flex items-center justify-center gap-1 font-sans font-bold transition-all duration-200 ${
                disabled ? "opacity-45 cursor-not-allowed" : "hover:scale-105 active:scale-95 cursor-pointer"
              }`}
              style={{
                width: size + 8,
                height: Math.round(size * 0.36),
                fontSize: Math.round(size * 0.16),
                color: ocean ? PORCELAIN.ink : "hsl(25 60% 12%)",
                background: ocean ? PORCELAIN.face : "linear-gradient(180deg, hsl(45 95% 70%), hsl(34 80% 48%))",
                border: ocean ? `2px solid ${PORCELAIN.rim}` : "2px solid hsl(30 60% 30%)",
                boxShadow: tint("0 3px 8px rgba(0,0,0,.55), inset 0 1px 0 hsl(48 95% 85% / .7)"),
              }}
            >
              <Clapperboard style={{ width: size * 0.2, height: size * 0.2 }} strokeWidth={2.4} />
              Watch ad
            </button>
          )}
          </div>
        );
      })}
    </div>
  );
}
