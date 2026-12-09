import { Link } from "wouter";
import { ArrowLeft, Gift, MousePointer2, Star } from "lucide-react";
import { RewardPreview } from "@/components/RewardPreview";
import type { Reward } from "@/lib/unlocks";

/** What each reward picture on a level cover means (drawn with the same pictures). */
const REWARD_GUIDE: { title: string; text: string; example: Reward[] }[] = [
  { title: "Coins", text: "the gold coin shows how many you get. Spend them in the Shop.", example: [{ kind: "coins", amount: 100 }] },
  { title: "Hint", text: "shows where the next few books go. The number is how many uses.", example: [{ kind: "powerups", give: { hint: 3 } }] },
  { title: "Move", text: "pick up a book already on a shelf and place it again.", example: [{ kind: "powerups", give: { move: 2 } }] },
  { title: "Remove block", text: "clears one blocked space in a cupboard to make room.", example: [{ kind: "powerups", give: { remove: 1 } }] },
  { title: "Desk decoration", text: "a new ornament (teapot, globe, cat…) to set out in Decorations.", example: [{ kind: "feature", feature: "prop-teapot" }] },
  { title: "Bookcase style", text: "a new wood or colour for your cupboards, picked in Decorations.", example: [{ kind: "feature", feature: "wood-oak" }] },
  { title: "Colour theme", text: "a whole new look for the game, picked in Settings.", example: [{ kind: "feature", feature: "skin-ocean" }] },
  { title: "Books", text: "opens the Library, or adds more classic books to read there.", example: [{ kind: "feature", feature: "library" }] },
];
import { Button } from "@/components/ui/button";

export default function HowToPlay() {
  return (
    <div className="min-h-screen px-4 py-8 max-w-2xl mx-auto">
      <div className="flex items-center gap-3 mb-8">
        <Link href="/">
          <Button variant="ghost" size="sm" data-testid="button-home">
            <ArrowLeft className="w-4 h-4 mr-1" />
            Home
          </Button>
        </Link>
        <h1 className="font-display text-3xl text-primary">How to Play</h1>
      </div>

      <div className="prose prose-stone prose-invert max-w-none font-serif space-y-6">
        <section className="bg-card border border-border rounded-md p-5">
          <h2 className="font-serif text-xl flex items-center gap-2 mt-0 mb-3 text-primary">
            <MousePointer2 className="w-5 h-5" />
            The Basics
          </h2>
          <p className="text-foreground/90 leading-relaxed">
            Each level gives you a stack of books and one or more shelves. Click a
            book in the tray to pick it up, then click an empty cell on a shelf to
            set it down. Books cannot overlap each other or covered cells.
          </p>
          <p className="text-foreground/90 leading-relaxed">
            Click a placed book to lift it again. The level is complete when every
            book has found a home.
          </p>
          <p className="text-foreground/90 leading-relaxed">
            The cabinet is split into cubbies of different sizes. A book must fit
            entirely inside one cubby — it can never cross a wooden wall. Cubbies
            holding a vase or plant are taken.
          </p>
        </section>

        <section className="bg-card border border-border rounded-md p-5">
          <h2 className="font-serif text-xl flex items-center gap-2 mt-0 mb-3 text-primary">
            <Star className="w-5 h-5 fill-amber-400 text-amber-400" />
            Stars
          </h2>
          <p className="text-foreground/90 leading-relaxed">
            Earn up to three stars per level by finishing quickly — the clock in
            the top bar shows how long you've taken (it stops while paused). Some
            levels add a move limit — keep an eye on the moves counter.
          </p>
        </section>

        <section className="bg-card border border-border rounded-md p-5" data-testid="how-rewards">
          <h2 className="font-serif text-xl flex items-center gap-2 mt-0 mb-3 text-primary">
            <Gift className="w-5 h-5 text-amber-400" />
            Level rewards
          </h2>
          <p className="text-foreground/90 leading-relaxed mt-0">
            Some levels give a reward the first time you finish them. You can see it on the level's
            cover in the level list, just above the stars. Once collected it turns faded.
          </p>
          <ul className="list-none pl-0 space-y-3 mt-3">
            {REWARD_GUIDE.map((r) => (
              <li key={r.title} className="flex items-center gap-3 my-0">
                <div className="w-20 shrink-0 flex justify-center">
                  <RewardPreview rewards={r.example} />
                </div>
                <span className="text-foreground/90">
                  <strong>{r.title}</strong> — {r.text}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-foreground/90 leading-relaxed">
            There is also a gift every day you come back: open the treasure chest on the home screen.
            Days 10 and 20 hold big chests, and day 30 gives a Magical Book.
          </p>
        </section>
      </div>
    </div>
  );
}
