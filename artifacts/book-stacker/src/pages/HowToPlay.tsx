import { SlowSpinner } from "@/components/SlowSpinner";
import { Link, useLocation } from "wouter";
import { menuTour, resetTutorial, TUTORIAL_LEVEL } from "@/lib/tutorial";
import { FEATURE_LEVEL } from "@/lib/unlocks";
import { MENU_MAP } from "@/pages/RoomMenu";
import { clearSavedGame, loadSavedGame } from "@/lib/savedGame";
import { ArrowLeft, GraduationCap, Gift, Home, MousePointer2 } from "lucide-react";
import { RewardPreview } from "@/components/RewardPreview";
import type { Reward } from "@/lib/unlocks";

/** What each reward picture on a level cover means (drawn with the same pictures). */
const REWARD_GUIDE: { title: string; text: string; example: Reward[] }[] = [
  { title: "Coins", text: "the gold coin shows how many you get. Spend them in the Shop.", example: [{ kind: "coins", amount: 100 }] },
  { title: "Hint", text: "shows where the next few books go.", example: [{ kind: "powerups", give: { hint: 3 } }] },
  { title: "Move", text: "pick up a book already on a shelf and place it again.", example: [{ kind: "powerups", give: { move: 2 } }] },
  { title: "Remove block", text: "clears one blocked space in a cupboard to make room.", example: [{ kind: "powerups", give: { remove: 1 } }] },
  { title: "Desk decoration", text: "a new ornament (teapot, globe, cat…) to set out in Decorations.", example: [{ kind: "feature", feature: "prop-teapot" }] },
  { title: "Bookcase style", text: "a new wood or colour for your cupboards", example: [{ kind: "feature", feature: "wood-oak" }] },
  { title: "Colour theme", text: "a whole new look for the game", example: [{ kind: "feature", feature: "skin-ocean" }] },
  { title: "Books", text: "opens the Library section", example: [{ kind: "feature", feature: "library" }] },
];
import { Button } from "@/components/ui/button";

/**
 * Each part of the game screen, explained with a screenshot from the level 1
 * lesson (public/tutorial, taken on a tablet-shaped screen).
 */
const SCREEN_PARTS = [
  {
    src: "2-cupboard.jpg",
    title: "Your cupboard",
    text: "Wooden walls divide the cupboard into cubbies. A book must sit fully inside one cubby.",
  },
  {
    src: "part-tray.jpg",
    title: "Remaining books",
    text: "These books are waiting for a home. The number at the top shows how many are left, you can place this list on the left, the right or along the bottom in Settings.",
  },
  {
    src: "3-first-book.jpg",
    title: "Shelving a book",
    text: "Drag a book onto the cupboard, or tap it and then tap a spot. While you hold it, the book shows where it would land: green means it fits, red means it doesn't.",
  },
  {
    src: "part-powerups.jpg",
    title: "Power-ups",
    text: "Stuck? Hint shows where the next books go. Move lifts a shelved book so you can place it again. Remove block clears a wooden block from a cubby.",
  },
  {
    src: "part-clock.jpg",
    title: "Clock and moves",
    text: "Finish quickly for up to 3 stars; using a power-up takes 1 star off. Every book you shelve is a move. Higher levels have a move limit or a time limit.",
  },
  {
    src: "part-playbooks.jpg",
    title: "Play books",
    text: "Losing a level, or leaving one unfinished to play another, costs one play book. They refill over time.",
  },
];

/**
 * The main menu, area by area: the same words as the menu tour (lib/tutorial.ts),
 * ending with Play. Areas of the room are numbered on a map of the painting;
 * the counters top right are listed first.
 */
const MENU_PARTS = [
  ...menuTour(FEATURE_LEVEL.library).flatMap((s) => (s.kind === "info" && s.target ? [{ id: s.target.slice(5), title: s.title, text: s.text }] : [])),
  { id: "continue", title: "Play", text: "The tablet on the table starts your next level. At first it says Play; once you have started it says Continue." },
];
const ON_MAP = new Set<string>(MENU_MAP.areas.map((a) => a.id));

function MenuMap() {
  const numbered = MENU_PARTS.map((p, i) => ({ ...p, n: i + 1 })).filter((p) => ON_MAP.has(p.id));
  return (
    <div className="relative" data-testid="how-menu-map">
      <img
        src={`${import.meta.env.BASE_URL}${MENU_MAP.src}`}
        alt="The main menu room"
        loading="lazy"
        width={MENU_MAP.w}
        height={MENU_MAP.h}
        className="w-full h-auto rounded-md border border-border shadow-md"
      />
      <svg viewBox={`0 0 ${MENU_MAP.w} ${MENU_MAP.h}`} className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden>
        {numbered.map((p) => {
          const a = MENU_MAP.areas.find((x) => x.id === p.id)!;
          return (
            <g key={p.id} transform={`translate(${a.at[0]} ${a.at[1]})`}>
              <rect x={-92} y={-26} width={184} height={52} rx={26} fill="rgba(26,12,3,.72)" stroke="#f2c66b" strokeWidth={2.5} />
              <circle cx={-64} cy={0} r={19} fill="#f2c66b" />
              <text x={-64} y={1} textAnchor="middle" dominantBaseline="middle" fontSize={24} fontWeight={700} fill="#2a1606">
                {p.n}
              </text>
              <text x={14} y={1} textAnchor="middle" dominantBaseline="middle" fontSize={a.name.length > 9 ? 21 : 26} fill="#fff1c9" className="font-serif">
                {a.name}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function HowToPlay() {
  const [, setLocation] = useLocation();
  const replay = () => {
    resetTutorial();
    // The lesson starts from an empty cupboard.
    if (loadSavedGame()?.levelId === TUTORIAL_LEVEL) clearSavedGame(TUTORIAL_LEVEL);
    // It begins with the tour of the main menu, which ends at Play (level 1).
    setLocation("/");
  };
  return (
    <div className="min-h-screen px-4 py-8 max-w-2xl mx-auto">
      <div className="flex items-center gap-3 mb-8">
        <Link href="/">
          <Button variant="ghost" size="sm" data-testid="button-home">
            <ArrowLeft className="w-4 h-4 mr-1" />
            Home
          </Button>
        </Link>
        <h1 className="font-serif font-bold text-3xl text-primary">How to Play</h1>
      </div>

      <div className="prose prose-stone prose-invert max-w-none font-serif space-y-6">
        <Button size="lg" className="w-full h-12 text-base not-prose" onClick={replay} data-testid="button-replay-tutorial">
          <GraduationCap className="w-5 h-5 mr-2" />
          Replay the tutorial (main menu, then level 1)
        </Button>

        <section className="bg-card border border-border rounded-md p-5 not-prose" data-testid="how-menu">
          <h2 className="font-serif text-xl flex items-center gap-2 mt-0 mb-1 text-primary">
            <Home className="w-5 h-5" />
            The main menu, area by area
          </h2>
          <p className="text-sm text-muted-foreground mb-4">Your room is the menu: tap an object to open that part of the game.</p>
          <MenuMap />
          <ol className="space-y-3 mt-4">
            {MENU_PARTS.map((p, i) => (
              <li key={p.id} className="flex gap-3" data-testid={`how-menu-${p.id}`}>
                <span className="shrink-0 w-7 h-7 rounded-full bg-primary text-primary-foreground font-bold text-sm flex items-center justify-center">{i + 1}</span>
                <span className="text-[15px] leading-relaxed text-foreground/90">
                  <strong className="text-primary">{p.title}</strong>
                  {ON_MAP.has(p.id) ? "" : " (top right)"} — {p.text}
                </span>
              </li>
            ))}
          </ol>
        </section>

        <section className="bg-card border border-border rounded-md p-5 not-prose" data-testid="how-screen">
          <h2 className="font-serif text-xl flex items-center gap-2 mt-0 mb-1 text-primary">
            <MousePointer2 className="w-5 h-5" />
            The game screen, part by part
          </h2>
          <p className="text-sm text-muted-foreground mb-4">The same things the tutorial points out, explained here.</p>
          <ol className="space-y-6">
            {SCREEN_PARTS.map((g, i) => (
              <li key={g.src} data-testid={`how-part-${i + 1}`}>
                <h3 className="font-serif text-lg text-primary mb-2">
                  {i + 1}. {g.title}
                </h3>
                <div className="relative">
                  <SlowSpinner />
                  <img
                    src={`${import.meta.env.BASE_URL}tutorial/${g.src}`}
                    alt={g.title}
                    loading="lazy"
                    width={800}
                    height={500}
                    className="relative w-full h-auto rounded-md border border-border shadow-md"
                  />
                </div>
                <p className="mt-2 text-[15px] leading-relaxed text-foreground/90">{g.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="bg-card border border-border rounded-md p-5" data-testid="how-rewards">
          <h2 className="font-serif text-xl flex items-center gap-2 mt-0 mb-3 text-primary">
            <Gift className="w-5 h-5 text-amber-400" />
            Level rewards
          </h2>
          <p className="text-foreground/90 leading-relaxed mt-0">
            Rewards earned through completing levels. Here are there discriptions:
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
        </section>
      </div>
    </div>
  );
}
