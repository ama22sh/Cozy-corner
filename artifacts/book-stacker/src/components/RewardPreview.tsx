/**
 * The actual reward a level gives, drawn small: a gold coin with the amount,
 * the power-up tokens (as they look in a level) with their count, the real
 * desk prop, a bookcase style's wood, a colour theme's swatches, or a book
 * for Library unlocks. Used on the level cards (pages/LevelSelect.tsx).
 */
import { useLayoutEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { Hammer, Lightbulb, Move } from "lucide-react";
import type { Feature, Reward } from "@/lib/unlocks";
import { rewardLabel } from "@/lib/unlocks";
import { CABINET_STYLES } from "@/lib/decor";
import { SKINS } from "@/lib/skin";
import {
  BirdNest,
  ConchShell,
  DeskGlobe,
  Hedgehog,
  Lighthouse,
  ShipInBottle,
  SleepingCat,
  SleepyOwl,
  Teapot,
} from "@/components/DeskProps";
import { BunnyPlush, MacaronTower, MusicBox } from "@/components/BlossomDecor";

const PROP_ART: Partial<Record<Feature, ComponentType<{ u: number }>>> = {
  "prop-teapot": Teapot,
  "prop-globe": DeskGlobe,
  "prop-cat": SleepingCat,
  "prop-ship": ShipInBottle,
  "prop-shell": ConchShell,
  "prop-lighthouse": Lighthouse,
  "prop-owl": SleepyOwl,
  "prop-hedgehog": Hedgehog,
  "prop-nest": BirdNest,
  "prop-musicbox": MusicBox,
  "prop-bunny": BunnyPlush,
  "prop-macarons": MacaronTower,
};

const POWERUP_ICON = { hint: Lightbulb, move: Move, remove: Hammer } as const;

/** Count tag in the corner of an item. */
function Count({ n }: { n: number | string }) {
  return (
    <span
      className="absolute -bottom-1 -right-1.5 rounded-full px-1 text-[9px] font-bold leading-[13px] font-sans"
      style={{ background: "hsl(20 45% 12%)", color: "hsl(45 95% 72%)", border: "1px solid hsl(42 70% 55%)" }}
    >
      {n}
    </span>
  );
}

function Coin({ amount }: { amount: number }) {
  return (
    <div className="relative" style={{ width: 22, height: 22 }}>
      <svg viewBox="0 0 40 40" width={22} height={22}>
        <defs>
          <radialGradient id="rp-coin" cx=".35" cy=".3" r=".8">
            <stop offset="0" stopColor="#fff3c4" />
            <stop offset=".45" stopColor="#f2c14e" />
            <stop offset="1" stopColor="#a8701e" />
          </radialGradient>
        </defs>
        <circle cx="20" cy="20" r="18" fill="url(#rp-coin)" stroke="#7a4f12" strokeWidth="2" />
        <circle cx="20" cy="20" r="12.5" fill="none" stroke="#b9822a" strokeWidth="1.6" />
        <path d="M20 12 l2.4 5 5.4.6 -4 3.7 1.1 5.3 -4.9 -2.7 -4.9 2.7 1.1 -5.3 -4 -3.7 5.4 -.6z" fill="#fff0b8" opacity=".9" />
      </svg>
      <Count n={amount} />
    </div>
  );
}

function PowerToken({ kind, n }: { kind: keyof typeof POWERUP_ICON; n: number }) {
  const Icon = POWERUP_ICON[kind];
  return (
    <div
      className="relative flex items-center justify-center rounded-full"
      style={{
        width: 22,
        height: 22,
        background: "radial-gradient(circle at 35% 30%, hsl(40 80% 62%), hsl(28 65% 34%))",
        color: "hsl(25 60% 12%)",
        boxShadow: "0 2px 4px rgba(0,0,0,.5), inset 0 1px 0 hsl(45 90% 75% / .7)",
      }}
    >
      <Icon className="w-3 h-3" strokeWidth={2.6} />
      <Count n={n} />
    </div>
  );
}

/**
 * Scales a drawing so what is actually drawn (not its empty canvas) fills a
 * w×h box, standing on the bottom and centred. Props differ a lot in size.
 */
function FitBox({ w, h, children }: { w: number; h: number; children: ReactNode }) {
  const inner = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<{ s: number; x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    const svg = inner.current?.querySelector("svg");
    if (!svg) return;
    try {
      const vb = svg.viewBox.baseVal;
      const k = svg.width.baseVal.value / (vb.width || 1); // px per viewBox unit
      const bb = svg.getBBox();
      const cw = bb.width * k;
      const ch = bb.height * k;
      if (cw <= 0 || ch <= 0) return;
      const sc = Math.min(w / cw, h / ch);
      const left = (bb.x - vb.x) * k;
      const top = (bb.y - vb.y) * k;
      setFit({ s: sc, x: (w - cw * sc) / 2 - left * sc, y: h - (top + ch) * sc });
    } catch {
      /* not measurable: leave as is */
    }
  }, [w, h]);
  return (
    <div className="relative overflow-visible" style={{ width: w, height: h }}>
      <div
        ref={inner}
        className="absolute left-0 top-0"
        style={{
          transform: fit ? `translate(${fit.x}px, ${fit.y}px) scale(${fit.s})` : undefined,
          transformOrigin: "0 0",
          opacity: fit ? 1 : 0,
        }}
      >
        {children}
      </div>
    </div>
  );
}

function FeatureArt({ f }: { f: Feature }) {
  const Prop = PROP_ART[f];
  if (Prop) {
    return (
      // Props are drawn at their room size in `u`; this box shrinks them to fit.
      <FitBox w={34} h={30}>
        <Prop u={4} />
      </FitBox>
    );
  }
  if (f === "skin-ocean" || f === "skin-forest" || f === "skin-pink") {
    const skin = SKINS.find((s) => s.id === f.slice(5))!;
    return (
      <div className="flex overflow-hidden rounded-sm" style={{ width: 24, height: 20, boxShadow: "0 0 0 1px rgba(255,230,170,.5)" }}>
        {skin.swatches.map((c) => (
          <span key={c} className="flex-1" style={{ background: c }} />
        ))}
      </div>
    );
  }
  const style = Object.values(CABINET_STYLES)
    .flat()
    .find((s) => s.feature === f);
  if (style) {
    // A tiny bookcase in that wood: frame, two shelves, a few spines.
    return (
      <div
        className="relative rounded-[2px]"
        style={{
          width: 20,
          height: 24,
          background: `linear-gradient(180deg, ${style.swatch[0]}, ${style.swatch[1]} 55%, ${style.swatch[2]})`,
          boxShadow: "0 1px 3px rgba(0,0,0,.6), inset 0 0 0 1px rgba(0,0,0,.35)",
        }}
      >
        {[5, 14].map((top) => (
          <div key={top} className="absolute left-[3px] right-[3px] flex items-end gap-[1px]" style={{ top, height: 7 }}>
            {["#9b2f2f", "#2f5d8a", "#c9a227", "#3d7a4a"].map((c, i) => (
              <span key={c} style={{ width: 3, height: 5 + (i % 2) * 2, background: c }} />
            ))}
          </div>
        ))}
      </div>
    );
  }
  // Library and new classic books: a small book with a gold-edged cover.
  return (
    <svg viewBox="0 0 30 30" width={24} height={24}>
      <path d="M4 7 Q15 3 15 8 Q15 3 26 7 V24 Q15 20 15 25 Q15 20 4 24 Z" fill="#fbf1dc" stroke="#8a5a20" strokeWidth="1.2" />
      <path d="M15 8 V25" stroke="#b9822a" strokeWidth="1" />
      <path d="M7 11 h5 M7 14 h5 M18 11 h5 M18 14 h5" stroke="#c9a46a" strokeWidth="1" />
    </svg>
  );
}

/** One level's rewards in a row. `collected` dims them once the level is done. */
export function RewardPreview({ rewards, collected = false }: { rewards: Reward[]; collected?: boolean }) {
  const items = rewards.flatMap((r, i) => {
    if (r.kind === "coins") return [<Coin key={`c${i}`} amount={r.amount} />];
    if (r.kind === "powerups") {
      return (Object.entries(r.give) as [keyof typeof POWERUP_ICON, number][])
        .filter(([, n]) => n > 0)
        .map(([k, n]) => <PowerToken key={`p${i}${k}`} kind={k} n={n} />);
    }
    return [<FeatureArt key={`f${i}`} f={r.feature} />];
  });
  return (
    <div
      className="flex items-end justify-center gap-x-1 gap-y-1 flex-wrap max-w-full"
      style={{ opacity: collected ? 0.45 : 1, filter: collected ? "grayscale(.5)" : undefined }}
      title={`Reward: ${rewards.map(rewardLabel).join(", ")}${collected ? " (collected)" : ""}`}
    >
      {items}
    </div>
  );
}
