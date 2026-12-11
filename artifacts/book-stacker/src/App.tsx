import { useCallback, useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { Switch, Route, Redirect, Router as WouterRouter, useLocation } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import LevelSelect from "@/pages/LevelSelect";
import Game from "@/pages/Game";
import HowToPlay from "@/pages/HowToPlay";
import Settings from "@/pages/Settings";
import Account from "@/pages/Account";
import StoryLibrary from "@/pages/StoryLibrary";
import Decorations from "@/pages/Decorations";
import StoryReader from "@/pages/StoryReader";
import BookReader from "@/pages/BookReader";
import ModeSelect from "@/pages/ModeSelect";
import Shop from "@/pages/Shop";
import RoomMenu from "@/pages/RoomMenu";
import Welcome from "@/pages/Welcome";
import { LoadingScreen } from "@/components/LoadingScreen";
import { PageCover, afterPaint, covered, useCoveredLocation } from "@/components/PageCover";
import { finishWelcome, needsWelcome } from "@/lib/welcome";
import { loadProgress } from "@/lib/storage";
import { audio } from "@/lib/audio";
import { TimeProvider } from "@/lib/TimeContext";
import { ServerNotices } from "@/components/ServerNotices";
import { GAME_DESIGN, MENU_DESIGN, installAppScale, setDesignSize } from "@/lib/appScale";
import { RotatePrompt, useLandscapeLock } from "@/components/RotatePrompt";

installAppScale();

/** Inside the Android app the game is opened from a file, so pages use #/routes. */
const HASH_ROUTING = import.meta.env.VITE_HASH_ROUTER === "1";

/** The puzzle board needs a bigger design window than the menus. */
function ScaleForRoute() {
  const [location] = useLocation();
  useLayoutEffect(() => {
    // Decorations shows the game room, so it gets the game's layout too (same prop and shelf positions).
    const size = location.startsWith("/play/") || location.startsWith("/decorations") ? GAME_DESIGN : MENU_DESIGN;
    // Pages opened behind the loading cover switch size once the cover is on
    // screen: switching straight away re-laid out the page being left and
    // froze the tap on slow phones before the cover could show.
    if (!covered(location)) {
      setDesignSize(size);
      return;
    }
    let alive = true;
    afterPaint(() => alive && setDesignSize(size));
    return () => {
      alive = false;
    };
  }, [location]);
  return null;
}

/** Home: the painted room menu. */
function Home() {
  return <RoomMenu />;
}

/**
 * First the welcome screen (until signed in or playing as a guest; the Account
 * page stays reachable for signing in), then the loading screen, then the game.
 */
function Gate({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const [stage, setStage] = useState<"welcome" | "loading" | "ready">(() => (needsWelcome() ? "welcome" : "loading"));
  useEffect(() => {
    if (stage === "welcome" && !needsWelcome()) setStage("loading");
  }, [location, stage]);
  const ready = useCallback(() => setStage("ready"), []);
  if (stage === "welcome") {
    if (location === "/account") return <>{children}</>;
    return (
      <Welcome
        onGuest={() => {
          finishWelcome();
          setStage("loading");
        }}
      />
    );
  }
  if (stage === "loading") return <LoadingScreen onDone={ready} />;
  return <>{children}</>;
}

const queryClient = new QueryClient();

function Router() {
  // Opening a level or Decorations shows a short loading cover while the
  // page is built underneath (components/PageCover.tsx).
  const [shown, cover] = useCoveredLocation();
  return (
    <>
    <PageCover cover={cover} />
    <Switch location={shown}>
      <Route path="/" component={Home} />
      <Route path="/modes" component={ModeSelect} />
      <Route path="/levels" component={LevelSelect} />
      {/* Discovery and Puzzle modes are coming soon: their pages stay closed. */}
      <Route path="/find-items-levels">{() => <Redirect to="/modes" />}</Route>
      <Route path="/puzzle-levels">{() => <Redirect to="/modes" />}</Route>
      <Route path="/play/:id">
        {(params) => <Game levelId={params.id} />}
      </Route>
      <Route path="/how" component={HowToPlay} />
      <Route path="/shop" component={Shop} />
      <Route path="/settings" component={Settings} />
      <Route path="/account" component={Account} />
      <Route path="/library" component={StoryLibrary} />
      <Route path="/decorations" component={Decorations} />
      <Route path="/read/:id">
        {(params) => <StoryReader id={params.id} />}
      </Route>
      <Route path="/book/:id">
        {(params) => <BookReader id={params.id} />}
      </Route>
      <Route component={NotFound} />
    </Switch>
    </>
  );
}

function App() {
  useLandscapeLock();
  useEffect(() => {
    const { settings } = loadProgress();
    audio.applySettings(settings);

    // Browsers block audio until the user has interacted with the page.
    // Bootstrap music + the audio context on the very first interaction
    // anywhere in the app — works regardless of which page the user lands on.
    const boot = () => {
      const { settings: s } = loadProgress();
      audio.applySettings(s);
      audio.startMusic();
      window.removeEventListener("pointerdown", boot);
      window.removeEventListener("keydown", boot);
      window.removeEventListener("touchstart", boot);
    };
    window.addEventListener("pointerdown", boot);
    window.addEventListener("keydown", boot);
    window.addEventListener("touchstart", boot);

    // Global button-click sound. Fires on any <button>, link styled as
    // a button, or shadcn switch/checkbox interactions.
    let lastClickAt = 0;
    const onPointerDownGlobal = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const interactive = target.closest(
        'button, [role="button"], [role="switch"], [role="checkbox"], a[href]',
      );
      if (!interactive) return;
      // Skip clicks that originate inside the gameplay area (books / cells)
      // — those have their own dedicated sounds.
      if (
        target.closest('[data-cell="1"]') ||
        target.closest("[data-book]") ||
        target.closest("[data-tray-item]") ||
        target.closest("[data-game-root] [data-testid^=\"book-\"]") ||
        target.closest("[data-no-click-sound]")
      ) {
        return;
      }
      const now = Date.now();
      if (now - lastClickAt < 60) return;
      lastClickAt = now;
      audio.click();
    };
    window.addEventListener("pointerdown", onPointerDownGlobal, true);

    return () => {
      window.removeEventListener("pointerdown", boot);
      window.removeEventListener("keydown", boot);
      window.removeEventListener("touchstart", boot);
      window.removeEventListener("pointerdown", onPointerDownGlobal, true);
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <TimeProvider>
          <WouterRouter
            {...(HASH_ROUTING ? { hook: useHashLocation } : { base: import.meta.env.BASE_URL.replace(/\/$/, "") })}
          >
            <ScaleForRoute />
            <Gate>
              <Router />
            </Gate>
          </WouterRouter>
          <Toaster />
          <ServerNotices />
          <RotatePrompt />
        </TimeProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
