import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { ArrowLeft, Ban, Check, Coins, Hammer, Lightbulb, Move } from "lucide-react";
import { POWERUP_PRICES, POWERUPS_PER_NOTE, buyPowerUp, usePowerUpStock, type PowerUpKind } from "@/lib/powerups";
import { Button } from "@/components/ui/button";
import { BooksMeter, LifeBooksArt } from "@/components/BooksMeter";
import { MagicBookShop } from "@/components/MagicBookShop";
import { NoteIcon, PriceButtons, WalletPill } from "@/components/Currency";
import { BOOK_PRICES, MAX_BOOKS, buyBooks, useLives } from "@/lib/lives";
import { NOTE_TRADES, tradeCoinsForNotes, useWallet, type Currency, type Price } from "@/lib/wallet";
import { PACKS, REMOVE_ADS, billingAvailable, purchaseMessage, purchasePack, purchaseRemoveAds, usePrice, type Pack } from "@/lib/billing";
import { adsAvailable, useAdsRemoved } from "@/lib/ads";
import { SHOW_TEST_TOOLS } from "@/lib/unlocks";
import { audio } from "@/lib/audio";
import { panelCard, panelClass } from "@/lib/panelLook";

/** What to say when the player is short of a currency. */
function shortMessage(price: Price, currency: Currency, have: number) {
  const need = price[currency] - have;
  return currency === "coins"
    ? `You need ${need} more coins. Earn them by clearing levels, reading stories or claiming the daily reward, or pay with notes.`
    : `You need ${need} more note${need === 1 ? "" : "s"}. Get notes below, or pay with coins.`;
}

export default function Shop() {
  const { books } = useLives();
  const wallet = useWallet();
  const [message, setMessage] = useState<string | null>(null);
  const full = books >= MAX_BOOKS;
  const [, setLocation] = useLocation();
  // Back returns to wherever the Shop was opened from.
  const goBack = () => {
    if (window.history.length > 1) window.history.back();
    else setLocation("/levels");
  };

  // Messages show as a toast at the bottom, so they're seen wherever you are on the page.
  useEffect(() => {
    if (!message) return undefined;
    const t = setTimeout(() => setMessage(null), 3500);
    return () => clearTimeout(t);
  }, [message]);

  const buy = (kind: "one" | "full", currency: Currency) => {
    if (full) return setMessage("Your books are already full.");
    const price = BOOK_PRICES[kind];
    if (wallet[currency] < price[currency]) {
      audio.click();
      return setMessage(shortMessage(price, currency, wallet[currency]));
    }
    if (buyBooks(kind, currency)) {
      audio.win();
      setMessage(kind === "one" ? "+1 book added!" : "Books refilled!");
    }
  };

  const stock = usePowerUpStock();
  const buyPU = (kind: PowerUpKind, currency: Currency) => {
    const price = POWERUP_PRICES[kind];
    if (wallet[currency] < price[currency]) {
      audio.click();
      return setMessage(shortMessage(price, currency, wallet[currency]));
    }
    if (buyPowerUp(kind, currency)) {
      audio.win();
      const name = { hint: "Hint", move: "Move", remove: "Remove block" }[kind];
      const n = currency === "notes" ? POWERUPS_PER_NOTE : 1;
      setMessage(`+${n} ${name}${n > 1 ? "s" : ""} added!`);
    }
  };

  const trade = (notes: number, coins: number) => {
    if (wallet.coins < coins) {
      audio.click();
      return setMessage(`You need ${coins - wallet.coins} more coins.`);
    }
    if (tradeCoinsForNotes(notes, coins)) {
      audio.perfect();
      setMessage(`+${notes} note${notes === 1 ? "" : "s"} added!`);
    }
  };

  const [buying, setBuying] = useState<string | null>(null);
  const buyPack = async (pack: Pack) => {
    if (buying) return;
    audio.click();
    setBuying(pack.id);
    const r = await purchasePack(pack);
    setBuying(null);
    const what = `${pack.amount.toLocaleString()} ${pack.currency}`;
    if (r.ok) {
      audio.perfect();
      setMessage(r.test ? `Test purchase: +${what} (no money taken).` : `+${what} added. Thank you!`);
    } else {
      const m = purchaseMessage(r.reason, `Your ${what}`);
      if (m) setMessage(m);
    }
  };

  const noAds = useAdsRemoved();
  const buyNoAds = async () => {
    if (buying) return;
    audio.click();
    setBuying("remove-ads");
    const r = await purchaseRemoveAds();
    setBuying(null);
    if (r.ok) {
      audio.perfect();
      setMessage(r.test ? "Test purchase: ads removed (no money taken)." : "Ads removed. Thank you!");
    } else {
      const m = purchaseMessage(r.reason, "Ads");
      if (m) setMessage(m);
    }
  };

  const powerUps = [
    { kind: "hint" as const, title: "Hint", desc: "Shows where the next few books go.", icon: <Lightbulb className="w-8 h-8" /> },
    { kind: "move" as const, title: "Move", desc: "Pick up a shelved book and place it again.", icon: <Move className="w-8 h-8" /> },
    { kind: "remove" as const, title: "Remove block", desc: "Clears one wooden block to make room.", icon: <Hammer className="w-8 h-8" /> },
  ];

  const items = [
    { kind: "one" as const, title: "One Book", desc: "Add 1 book to keep playing.", icon: <LifeBooksArt count={1} /> },
    { kind: "full" as const, title: "Full Shelf", desc: `Refill all ${MAX_BOOKS} books at once.`, icon: <LifeBooksArt count={MAX_BOOKS} /> },
  ];

  return (
    <div className="min-h-screen px-4 py-8 max-w-3xl mx-auto">
      <div className="flex items-center gap-3 mb-6 flex-wrap">
        <Button variant="ghost" size="sm" onClick={goBack} data-testid="button-shop-back">
          <ArrowLeft className="w-4 h-4 mr-1" />
          Back
        </Button>
        <h1 className="font-serif font-bold text-3xl text-primary">Shop</h1>
        <div className="flex-1" />
        <WalletPill />
        <BooksMeter />
      </div>

      {/* Remove ads: one-time purchase. Only where ads can show (or once bought). */}
      {(adsAvailable() || noAds) && (
        <div
          className={`rounded-2xl border-2 p-4 mb-8 flex flex-col sm:flex-row items-center gap-4 ${panelClass()}`}
          style={panelCard()}
          data-testid="remove-ads-card"
        >
          <div className="shrink-0 w-14 h-14 rounded-full grid place-items-center bg-primary/15 text-primary">
            <Ban className="w-8 h-8" />
          </div>
          <div className="flex-1 text-center sm:text-left">
            <div className="font-serif text-xl text-primary">Remove ads</div>
          </div>
          {noAds ? (
            <div className="shrink-0 flex items-center gap-1.5 rounded-md border border-primary/60 px-4 py-2 text-sm font-semibold text-primary" data-testid="ads-removed">
              <Check className="w-4 h-4" /> Ads removed
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void buyNoAds()}
              disabled={!!buying}
              className="price-shine shrink-0 min-w-[110px] rounded-md px-4 py-2 text-sm font-semibold bg-primary text-primary-foreground border border-primary disabled:opacity-60"
              data-testid="button-remove-ads"
            >
              {buying === "remove-ads" ? "…" : <StorePrice productId={REMOVE_ADS.productId} usd={REMOVE_ADS.usd} />}
            </button>
          )}
        </div>
      )}

      {/* Coins & Notes first: the currencies everything below is bought with. */}
      <h2 className="font-serif text-2xl text-primary mb-2" id="get-currency">
        Coins &amp; Notes
      </h2>
      <p className="text-muted-foreground font-serif italic mb-4">
        Purchase some for yourself
      </p>
      {(["coins", "notes"] as const).map((cur) => (
        <div key={cur} className="mb-5">
          <div className="text-primary flex items-center gap-2 mb-2 font-serif tracking-wide">
            {cur === "coins" ? <Coins className="w-5 h-5 text-amber-400" /> : <NoteIcon size={16} />}
            {cur === "coins" ? "Coins" : "Notes"}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {PACKS.filter((p) => p.currency === cur).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => buyPack(p)}
                disabled={!!buying}
                className={`relative rounded-2xl border-2 p-4 flex flex-col items-center gap-3 transition-transform hover:-translate-y-0.5 disabled:opacity-60 ${panelClass()}`} style={panelCard()}
                data-testid={`pack-${p.id}`}
              >
                {p.tag && (
                  <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-2 py-px bg-card border border-primary/60 text-primary text-[9px] font-bold uppercase tracking-[0.14em]">
                    {p.tag}
                  </span>
                )}
                <div className="flex items-center gap-1.5 font-serif text-2xl text-primary">
                  {cur === "coins" ? <Coins className="w-5 h-5 text-amber-400" /> : <NoteIcon size={17} />}
                  {p.amount.toLocaleString()}
                </div>
                <div className="price-shine w-full rounded-md py-2 text-sm font-semibold bg-primary text-primary-foreground border border-primary">
                  {buying === p.id ? "…" : <StorePrice productId={p.productId} usd={p.usd} />}
                </div>
              </button>
            ))}
          </div>
          {cur === "notes" && (
            <>
              <div className="text-sm text-muted-foreground font-serif italic mt-4 mb-2">…or trade your coins for notes</div>
              <div className="grid grid-cols-3 gap-3">
                {NOTE_TRADES.map((t) => (
                  <button
                    key={t.notes}
                    type="button"
                    onClick={() => trade(t.notes, t.coins)}
                    className={`rounded-2xl border-2 p-4 flex flex-col items-center gap-3 transition-transform hover:-translate-y-0.5 ${panelClass()}`} style={panelCard()}
                    data-testid={`trade-notes-${t.notes}`}
                  >
                    <div className="flex items-center gap-1.5 font-serif text-2xl text-primary">
                      <NoteIcon size={17} />
                      {t.notes}
                    </div>
                    <div className="price-shine w-full rounded-md py-2 text-sm font-semibold bg-primary text-primary-foreground border border-primary flex items-center justify-center gap-1">
                      <Coins className="w-3.5 h-3.5" />
                      {t.coins.toLocaleString()}
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      ))}
      {!billingAvailable() && (
        <p className="text-xs text-muted-foreground text-center mb-2" data-testid="billing-note">
          {SHOW_TEST_TOOLS
            ? "Test build without Google Play: purchases are added for free (no money taken)."
            : "Real-money purchases open in the store version of the game."}
        </p>
      )}

      <h2 className="font-serif text-2xl text-primary mt-10 mb-4">Books Lives</h2>

      <div className="grid sm:grid-cols-2 gap-4">
        {items.map((it) => (
          <div key={it.kind} className={`rounded-2xl border-2 p-6 flex flex-col items-center text-center gap-3 ${panelClass()}`} style={panelCard()}>
            <div className="h-16 flex items-end" data-testid={`shop-lives-art-${it.kind}`}>{it.icon}</div>
            <div className="font-serif text-2xl text-primary">{it.title}</div>
            {full ? (
              <Button className="w-full mt-2" disabled>
                Books full
              </Button>
            ) : (
              <div className="w-full mt-2">
                <PriceButtons price={BOOK_PRICES[it.kind]} onPick={(c) => buy(it.kind, c)} testId={`button-buy-${it.kind}`} />
              </div>
            )}
          </div>
        ))}
      </div>

      <h2 className="font-serif text-2xl text-primary mt-10 mb-2">Power-ups</h2>
      <p className="text-muted-foreground font-serif italic mb-6">Can be useful during tricky situations.</p>

      <div className="grid sm:grid-cols-3 gap-4">
        {powerUps.map((p) => (
          <div
            key={p.kind}
            className={`rounded-2xl border-2 p-5 flex flex-col items-center text-center gap-2 ${panelClass()}`} style={panelCard()}
            data-testid={`shop-powerup-${p.kind}`}
          >
            <div className="text-amber-400">{p.icon}</div>
            <div className="font-serif text-xl text-primary">{p.title}</div>
            <div className="text-xs font-sans text-amber-300" data-testid={`shop-owned-${p.kind}`}>
              You have {stock[p.kind]}
            </div>
            <div className="w-full mt-1">
              <PriceButtons price={POWERUP_PRICES[p.kind]} notesExtra={`×${POWERUPS_PER_NOTE}`} onPick={(c) => buyPU(p.kind, c)} testId={`button-buy-${p.kind}`} />
            </div>
          </div>
        ))}
      </div>

      <h2 className="font-serif font-bold text-2xl text-primary mt-10 mb-2">Legendary Books</h2>
      <MagicBookShop onBought={() => undefined} />


      {message && (
        <div
          className="premium-text fixed bottom-4 left-1/2 -translate-x-1/2 z-50 max-w-[90vw] rounded-full bg-black/85 border border-[rgba(214,186,120,.45)] px-4 py-2 text-center font-serif shadow-xl"
          data-testid="shop-message"
        >
          {message}
        </div>
      )}
    </div>
  );
}

/** Google Play's price in the player's currency (US dollars until Play has answered). */
function StorePrice({ productId, usd }: { productId: string; usd: number }) {
  return <>{usePrice(productId, usd)}</>;
}
