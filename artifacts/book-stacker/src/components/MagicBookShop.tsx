/**
 * The legendary books in the Shop, three in a row, each just the floating
 * book with its prices (no card behind):
 *  - Magical Book: skips a level (one, or a bundle of three);
 *  - Book of Themes: opens every colour theme (once);
 *  - Book of Power: 5 Hints, 5 Moves and 5 Remove blocks.
 * They are paid with notes only. They are the most expensive things in
 * the game, so each purchase asks once more before paying.
 *
 * Every column has the same rows (name, description, status, prices) so the
 * price buttons line up across the three books.
 */
import { useState } from "react";
import { Check } from "lucide-react";
import { MagicBookArt, type BookVariant } from "@/components/MagicBookArt";
import { NoteIcon } from "@/components/Currency";
import { audio } from "@/lib/audio";
import { buyMagicBooks, MAGIC_BOOK_PRICE, MAGIC_BUNDLE, useMagicBookCount } from "@/lib/magicBook";
import { buyPowerBook, buyThemesBook, POWER_BOOK_GIVES, POWER_BOOK_PRICE, THEMES_BOOK_PRICE } from "@/lib/legendaryBooks";
import { allThemesOpen, useUnlocks } from "@/lib/unlocks";
import { useWallet } from "@/lib/wallet";

type OfferId = "one" | "bundle" | "themes" | "power";
/** Legendary books are paid in notes only; `price` is in notes. */
type Offer = { id: OfferId; price: number; tag?: string; what: string };

export function MagicBookShop({ onBought }: { onBought?: () => void; coinsNow?: number } = {}) {
  const owned = useMagicBookCount();
  useUnlocks(); // re-render when the themes open
  const themesOpen = allThemesOpen();
  const wallet = useWallet();
  const [confirm, setConfirm] = useState<Offer | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const books: { variant: BookVariant; name: string; desc: string; status: string; done?: boolean; offers: Offer[] }[] = [
    {
      variant: "magic",
      name: "Magical Book",
      desc: "Open it during any level to skip straight past it. The next level unlocks; the skipped one earns no stars.",
      status: `Owned ${owned}`,
      offers: [
        { id: "one", price: MAGIC_BOOK_PRICE, tag: "×1", what: "1 Magical Book" },
        { id: "bundle", price: MAGIC_BUNDLE.price, tag: `×${MAGIC_BUNDLE.count}`, what: `${MAGIC_BUNDLE.count} Magical Books` },
      ],
    },
    {
      variant: "themes",
      name: "Book of Themes",
      desc: "Opens every colour theme at once: Ocean Blue and Forest Green, without waiting for their levels.",
      status: themesOpen ? "All themes open" : "One-time purchase",
      done: themesOpen,
      offers: themesOpen ? [] : [{ id: "themes", price: THEMES_BOOK_PRICE, what: "the Book of Themes" }],
    },
    {
      variant: "power",
      name: "Book of Power",
      desc: `Fills your power-ups: +${POWER_BOOK_GIVES.hint} Hints, +${POWER_BOOK_GIVES.move} Moves and +${POWER_BOOK_GIVES.remove} Remove blocks.`,
      status: "Buy any time",
      offers: [{ id: "power", price: POWER_BOOK_PRICE, what: "the Book of Power" }],
    },
  ];

  const ask = (offer: Offer) => {
    setMessage(null);
    audio.click();
    if (wallet.notes < offer.price) {
      setConfirm(null);
      const need = offer.price - wallet.notes;
      setMessage(`You need ${need} more note${need === 1 ? "" : "s"}. Find them in the big daily chests, or get notes at the top of the Shop.`);
      return;
    }
    setConfirm(offer);
  };

  const buy = () => {
    if (!confirm) return;
    const offer = confirm;
    setConfirm(null);
    let done: string | null = null;
    if (offer.id === "one" || offer.id === "bundle") {
      const n = buyMagicBooks(offer.id);
      if (n !== null) done = `The Magical Book is yours. You now own ${n}.`;
    } else if (offer.id === "themes") {
      const r = buyThemesBook();
      if (r === "ok") done = "Every colour theme is open! Pick one in Settings.";
      else if (r === "owned") done = "You already have every theme.";
    } else if (buyPowerBook() === "ok") {
      done = `+${POWER_BOOK_GIVES.hint} Hints, +${POWER_BOOK_GIVES.move} Moves and +${POWER_BOOK_GIVES.remove} Remove blocks!`;
    }
    if (!done) {
      audio.click();
      setMessage("Not enough notes.");
      return;
    }
    audio.perfect();
    onBought?.();
    setMessage(done);
  };

  return (
    <section className="py-2" data-testid="magic-book-shop">
      <div className="grid grid-cols-3 gap-2 sm:gap-4 items-start">
        {books.map((b) => (
          <div key={b.variant} className="flex flex-col items-center text-center min-w-0" data-testid={`legendary-${b.variant}`}>
            <div className="mb-float w-full max-w-[140px]" title={`${b.name}: ${b.desc}`}>
              <MagicBookArt variant={b.variant} size={140} className="w-full h-auto" />
            </div>
            <div className="mt-1 font-display text-base sm:text-xl magic-gold-text leading-tight">{b.name}</div>
            <div className="mt-0.5 text-[11px] text-amber-100/75 leading-snug min-h-[4.2em] max-w-[180px] flex items-start justify-center" data-testid={`legendary-${b.variant}-desc`}>{b.desc}</div>
            <div
              className={`text-[11px] h-4 flex items-center gap-1 ${b.done ? "text-emerald-300" : "text-amber-200/80"}`}
              data-testid={`legendary-${b.variant}-status`}
            >
              {b.done && <Check className="w-3 h-3" />}
              {b.status}
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-2 w-full">
              {b.offers.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => ask(o)}
                  className="premium-btn price-shine rounded-full pl-3 pr-3.5 py-1 text-sm font-semibold flex items-center gap-1.5"
                  style={confirm?.id === o.id ? { borderColor: "#f3dc9e" } : undefined}
                  data-testid={`magic-buy-${o.id}`}
                  aria-label={`${o.what} for ${o.price} notes`}
                >
                  {o.tag && <span className="text-[11px] opacity-70">{o.tag}</span>}
                  <NoteIcon size={11} />
                  {o.price}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      {confirm && (
        <div className="mt-4 flex items-center justify-center gap-2 text-sm flex-wrap" data-testid="magic-confirm">
          <span className="premium-text flex items-center gap-1">
            Spend <b>{confirm.price}</b> <NoteIcon size={11} /> note{confirm.price === 1 ? "" : "s"} on {confirm.what}?
          </span>
          <button
            type="button"
            className="rounded-md border border-amber-200/40 px-3 py-1 text-amber-100"
            onClick={() => setConfirm(null)}
            data-testid="magic-confirm-cancel"
          >
            Cancel
          </button>
          <button type="button" className="premium-btn rounded-md px-3 py-1 font-semibold" onClick={buy} data-testid="magic-confirm-buy">
            Buy
          </button>
        </div>
      )}
      {message && (
        <p className="mt-2 text-sm text-amber-100/90 text-center" data-testid="magic-message">
          {message}
        </p>
      )}
    </section>
  );
}
