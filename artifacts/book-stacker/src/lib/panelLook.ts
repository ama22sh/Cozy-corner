/**
 * The look of the pause / unfinished-level card (pages/Game.tsx GameDialog),
 * shared so other panels (the Decorations panel and its Arrange tools) match it:
 * warm wood for Classic, navy porcelain for Ocean Blue, the same recoloured to
 * emerald by tint() for Forest Green. Add `panelClass()` too, so the title,
 * text and buttons pick up the theme's colours (skins.css).
 */
import type { CSSProperties } from "react";
import { isOcean, tint } from "@/lib/skin";

/** The full card: border, background and shadow. */
export function panelCard(): CSSProperties {
  return isOcean()
    ? {
        borderColor: tint("#9cc8f0"),
        background: tint("linear-gradient(180deg, rgba(220,235,250,.10), rgba(220,235,250,0) 18%), linear-gradient(180deg, #1f5d96, #0f3f6e 45%, #071d3a)"),
        boxShadow: tint("0 20px 50px rgba(0,8,24,.75), inset 0 0 0 3px #0b3560, inset 0 0 0 4px #5a8cc4, inset 0 1px 0 rgba(238,246,253,.45)"),
      }
    : {
        borderColor: "hsl(38 60% 52%)",
        background: "linear-gradient(180deg, hsl(24 40% 20%), hsl(20 40% 12%))",
        boxShadow: "0 20px 50px rgba(0,0,0,.7), inset 0 1px 0 hsl(38 75% 62% / .4)",
      };
}

/** A small label or toolbar in the same colours (lighter shadow, no inner rings). */
export function panelChip(): CSSProperties {
  return isOcean()
    ? { borderColor: tint("#9cc8f0"), background: tint("linear-gradient(180deg, #1f5d96, #0b3560)"), boxShadow: "0 4px 12px rgba(0,0,0,.45)" }
    : { borderColor: "hsl(38 60% 52%)", background: "linear-gradient(180deg, hsl(24 40% 22%), hsl(20 40% 13%))", boxShadow: "0 4px 12px rgba(0,0,0,.5)" };
}

/** Theme colour variables for the panel's text and buttons (Ocean Blue / Forest Green). */
export function panelClass(): string {
  return isOcean() ? "ocean-page" : "";
}
