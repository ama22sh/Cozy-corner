/**
 * Currency pieces shared by the Shop and the menus: the Note icon, a wallet
 * pill showing coins and notes, and a pair of price buttons (pay with coins,
 * or with notes).
 */
import { Coins } from "lucide-react";
import type { Currency, Price } from "@/lib/wallet";
import { useWallet } from "@/lib/wallet";

/** A Note: a small ivory banknote with an engraved frame and a gold seal. */
export function NoteIcon({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 28 20" width={size * 1.4} height={size} className={className} aria-hidden>
      <defs>
        <linearGradient id="note-paper" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f3ead2" />
          <stop offset=".55" stopColor="#d2c39c" />
          <stop offset="1" stopColor="#a8966a" />
        </linearGradient>
        <radialGradient id="note-seal" cx=".35" cy=".3" r=".8">
          <stop offset="0" stopColor="#fff3c4" />
          <stop offset=".5" stopColor="#f2c14e" />
          <stop offset="1" stopColor="#a8701e" />
        </radialGradient>
      </defs>
      <rect x="1" y="2" width="26" height="16" rx="2.5" fill="url(#note-paper)" stroke="#5a4a2a" strokeWidth="1" />
      <rect x="3.5" y="4.5" width="21" height="11" rx="1.5" fill="none" stroke="#6b5a36" strokeWidth=".6" opacity=".55" />
      <circle cx="14" cy="10" r="4" fill="url(#note-seal)" stroke="#7a4f12" strokeWidth=".7" />
      <path d="M12.6 8.2 v3.6 M12.6 8.2 l2.8 3.6 M15.4 8.2 v3.6" stroke="#7a4f12" strokeWidth=".9" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/** Coins and notes on hand, as one pill (top bars). */
export function WalletPill({ className = "" }: { className?: string }) {
  const { coins, notes } = useWallet();
  return (
    <div
      className={`premium-text flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-black/60 backdrop-blur border border-[rgba(214,186,120,.35)] text-sm ${className}`}
      data-testid="wallet"
    >
      <span className="flex items-center gap-1">
        <Coins className="w-4 h-4 text-[#d9b86a]" />
        <span data-testid="wallet-coins">{coins.toLocaleString()}</span>
      </span>
      <span className="w-px h-4 bg-amber-200/25" />
      <span className="flex items-center gap-1">
        <NoteIcon size={13} />
        <span data-testid="wallet-notes">{notes.toLocaleString()}</span>
      </span>
    </div>
  );
}

/**
 * Two buttons, one per currency. `look` "gold" is for the legendary books,
 * "plain" for the regular Shop cards.
 */
export function PriceButtons({
  price,
  onPick,
  disabled,
  selected,
  look = "plain",
  testId,
  notesExtra,
}: {
  price: Price;
  onPick: (c: Currency) => void;
  disabled?: boolean;
  selected?: Currency | null;
  look?: "plain" | "gold";
  testId?: string;
  /** Shown after the note price, e.g. "×2" when a note buys two. */
  notesExtra?: string;
}) {
  const base =
    look === "gold"
      ? "magic-btn rounded-full px-2.5 py-1 text-sm font-bold"
      : "flex-1 rounded-md px-3 py-2 text-sm font-semibold border";
  const goldNote = { background: "linear-gradient(180deg, #9af0c4, #2fae72 50%, #167a4c)", color: "#062a18", borderColor: "#d9ffe9" };
  return (
    <div className="flex items-center justify-center gap-2 w-full">
      {(["coins", "notes"] as const).map((c) => {
        const plainCls =
          look === "plain"
            ? c === "coins"
              ? "bg-primary text-primary-foreground border-primary"
              : "bg-emerald-700/80 text-emerald-50 border-emerald-400/60"
            : "";
        const ring = selected === c ? { outline: "2px solid #fff3c4", outlineOffset: 2 } : {};
        return (
          <button
            key={c}
            type="button"
            disabled={disabled}
            onClick={() => onPick(c)}
            className={`${base} ${plainCls} price-shine flex items-center justify-center gap-1 whitespace-nowrap transition-transform hover:scale-[1.03] active:scale-[.97] disabled:opacity-50 disabled:pointer-events-none`}
            style={{ ...(look === "gold" && c === "notes" ? goldNote : {}), ...ring }}
            data-testid={testId ? `${testId}-${c}` : undefined}
            aria-label={`${price[c]} ${c}`}
          >
            {c === "coins" ? <Coins className="w-3.5 h-3.5" /> : <NoteIcon size={11} />}
            {price[c].toLocaleString()}
            {c === "notes" && notesExtra && <span className="opacity-80 font-normal">· {notesExtra}</span>}
          </button>
        );
      })}
    </div>
  );
}
