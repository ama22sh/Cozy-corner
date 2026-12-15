import { Link } from "wouter";
import { useState } from "react";
import { ArrowLeft, Volume2, VolumeX, Music, Music2, Trash2, PanelLeft, PanelRight, PanelBottom, ArrowUpDown, Wrench, Cloud, CloudOff, UserRound, ShieldCheck, Trophy, Pencil, LogOut, BookOpen, Puzzle, Star, Crown, Bell, BellOff, Clock } from "lucide-react";
import { playSeconds, formatPlayTime } from "@/lib/playTime";
import { resetWelcome } from "@/lib/welcome";
import { resetTutorial } from "@/lib/tutorial";
import { clearSavedGame } from "@/lib/savedGame";
import { AVATARS, saveAvatar, useAvatar } from "@/lib/profile";
import { readState } from "@/lib/cloud";
import { adPrivacyAvailable, openAdInspector, openAdPrivacyOptions } from "@/lib/ads";
import { notifyAvailable, setNotify, useNotifyOn } from "@/lib/notify";
import { useCloudStatus } from "@/lib/cloud";
import { applySkin, usePageSkin } from "@/lib/skin";
import { panelCard, panelClass } from "@/lib/panelLook";

import { perfMeterOn, setPerfMeter } from "@/components/PerfMeter";
import { playerTitle, resetClaimedRewards, setDevUnlockAll, SHOW_TEST_TOOLS, useUnlocks } from "@/lib/unlocks";

import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { loadProgress, resetProgress, updateSettings } from "@/lib/storage";
import { levels } from "@/game/levels";
import { signOut } from "@/lib/account";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { audio, MUSIC_TRACKS, type MusicTrack } from "@/lib/audio";
import { addCoins, loadEconomy } from "@/lib/economy";

export default function Settings() {
  const [state, setState] = useState(() => loadProgress());
  // The chosen colour theme also styles this page (Ocean Blue: navy and sky blue; Forest Green: deep emerald).
  usePageSkin();
  const { devUnlockAll } = useUnlocks();
  // Testing: coins on hand, and a key that refreshes the Magical Book card after adding some.
  const [coins, setCoins] = useState(() => loadEconomy().coins);
  const [coinsKey, setCoinsKey] = useState(0);
  // Testing tools: shown while SHOW_TEST_TOOLS is on (lib/unlocks.ts); with it
  // off they stay hidden until the "Settings" title is tapped 5 times.
  const [titleTaps, setTitleTaps] = useState(0);
  const showDev = SHOW_TEST_TOOLS || titleTaps >= 5 || devUnlockAll;
  const [meter, setMeter] = useState(perfMeterOn);

  /** Save audio settings and hear the change straight away. */
  const setAudio = (s: Parameters<typeof updateSettings>[0]) => {
    const next = updateSettings(s);
    setState(next);
    audio.applySettings(next.settings);
    return next;
  };
  const toggleSound = (on: boolean) => {
    setAudio({ sound: on });
    if (on) audio.perfect();
  };
  const toggleMusic = (on: boolean) => {
    setAudio({ music: on });
    audio.click();
  };
  const chooseTrack = (musicTrack: MusicTrack) => {
    setAudio({ musicTrack, music: true });
    audio.click();
  };

  const pick = (s: Parameters<typeof updateSettings>[0]) => {
    setState(updateSettings(s));
    audio.click();
  };

  // Reset asks first, inside the page: the browser's confirm() pop-up never
  // shows in the Android app's WebView (it just answers "no").
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetDone, setResetDone] = useState(false);
  const reset = () => {
    const fresh = resetProgress();
    setState(fresh);
    applySkin(fresh.settings.skin); // a theme the reset locked again falls back to Classic
    setConfirmReset(false);
    setResetDone(true);
    audio.click();
  };

  return (
    <div className="ocean-page min-h-screen">
    <div className="min-h-screen px-4 py-8 max-w-xl mx-auto">
      <div className="flex items-center gap-3 mb-8">
        <Link href="/">
          <Button variant="ghost" size="sm" data-testid="button-home">
            <ArrowLeft className="w-4 h-4 mr-1" />
            Home
          </Button>
        </Link>
        <h1 className="font-serif font-bold text-3xl select-none" onClick={() => setTitleTaps((n) => n + 1)}>
          Settings
        </h1>
      </div>

      <div className="space-y-6">
        <AccountSection />

        <section className={`rounded-2xl border-2 p-5 ${panelClass()}`} style={panelCard()} data-testid="profile-section">
          <h2 className="font-serif text-lg mb-4 text-primary flex items-center gap-2">
            <UserRound className="w-4 h-4" /> Profile
          </h2>
          <ProfileCard />
          <ProfileStats />
        </section>

        {showDev && (
          <section className="bg-card border-2 border-dashed border-amber-400/60 rounded-md p-5" data-testid="dev-section">
            <h2 className="font-serif text-lg mb-4 text-primary flex items-center gap-2">
              <Wrench className="w-4 h-4" /> Testing
            </h2>
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="font-serif text-[1.1rem]">Smoothness meter</div>
                  <div className="text-xs text-muted-foreground">
                    Shows frames per second in the corner, and how smooth each cupboard scroll was.
                  </div>
                </div>
                <Switch checked={meter} onCheckedChange={(v) => { setPerfMeter(v); setMeter(v); }} data-testid="switch-perf-meter" />
              </div>
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="font-serif text-[1.1rem]">Unlock everything</div>
                  <div className="text-xs text-muted-foreground">
                    Opens the Library with all classic books, all three themes, and every bookcase style and desk prop, without
                    finishing levels. Turn it off to go back to normal progress.
                  </div>
                </div>
                <Switch
                  checked={devUnlockAll}
                  onCheckedChange={(v) => {
                    setDevUnlockAll(v);
                    applySkin(state.settings.skin); // the saved theme may have just opened or closed
                  }}
                  data-testid="switch-dev-unlock"
                />
              </div>
              <div>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => {
                    // The welcome screen (when not signed in), the "Tap Play" pointer, then the lesson.
                    resetWelcome();
                    resetTutorial();
                    clearSavedGame();
                    window.location.href = import.meta.env.BASE_URL;
                  }}
                  data-testid="button-replay-first-time"
                >
                  Start again as a new player
                </Button>
                <div className="text-xs text-muted-foreground mt-1">
                  Shows the first-time welcome screen (only when not signed in to an account), the "Tap Play" pointer and the
                  level 1 lesson. Progress and coins are kept.
                </div>
              </div>
              <AdInspectorRow />
              <Button
                variant="outline"
                className="w-full"
                onClick={() => {
                  resetClaimedRewards();
                  audio.click();
                }}
                data-testid="button-reset-rewards"
              >
                Let level rewards be earned again
              </Button>
              <div className="flex items-center gap-3">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => {
                    setCoins(addCoins(1000).coins);
                    setCoinsKey((k) => k + 1);
                    audio.perfect();
                  }}
                  data-testid="button-add-coins"
                >
                  + 1,000 coins
                </Button>
                <span className="text-sm tabular-nums text-muted-foreground" data-testid="dev-coins">
                  {coins.toLocaleString()} coins
                </span>
              </div>
            </div>
          </section>
        )}

        <section className={`rounded-2xl border-2 p-5 ${panelClass()}`} style={panelCard()}>
          <h2 className="font-serif text-lg mb-4 text-primary">Audio</h2>
          <div className="space-y-6">
            {/* Music */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Music className={`w-5 h-5 ${state.settings.music ? "" : "opacity-40"}`} />
                  <span className="font-serif text-[1.1rem]">Background music</span>
                </div>
                <Switch checked={state.settings.music} onCheckedChange={toggleMusic} data-testid="switch-music" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(Object.keys(MUSIC_TRACKS) as MusicTrack[]).map((t) => {
                  const active = state.settings.musicTrack === t;
                  return (
                    <Button
                      key={t}
                      variant={active ? "default" : "outline"}
                      size="sm"
                      className={`justify-start ${state.settings.music ? "" : "opacity-60"}`}
                      onClick={() => chooseTrack(t)}
                      aria-pressed={active}
                      data-testid={`button-track-${t}`}
                    >
                      <Music2 className="w-4 h-4 mr-1.5 shrink-0" />
                      <span className="truncate">{MUSIC_TRACKS[t].label}</span>
                    </Button>
                  );
                })}
              </div>
              <VolumeRow
                label="Music volume"
                value={state.settings.musicVolume}
                disabled={!state.settings.music}
                onChange={(v) => setAudio({ musicVolume: v })}
                testId="slider-music-volume"
              />
            </div>

            <div className="border-t border-border" />

            {/* Sound effects */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {state.settings.sound ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5 opacity-40" />}
                  <span className="font-serif text-[1.1rem]">Sound effects</span>
                </div>
                <Switch checked={state.settings.sound} onCheckedChange={toggleSound} data-testid="switch-sound" />
              </div>
              <VolumeRow
                label="Effects volume"
                value={state.settings.sfxVolume}
                disabled={!state.settings.sound}
                onChange={(v) => setAudio({ sfxVolume: v })}
                onCommit={() => audio.place()}
                testId="slider-sfx-volume"
              />
            </div>
          </div>
        </section>

        <NotifySection />

        <section className={`rounded-2xl border-2 p-5 ${panelClass()}`} style={panelCard()}>
          <h2 className="font-serif text-lg mb-4 text-primary">Gameplay</h2>
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                {state.settings.traySide === "left" ? (
                  <PanelLeft className="w-5 h-5 shrink-0" />
                ) : state.settings.traySide === "bottom" ? (
                  <PanelBottom className="w-5 h-5 shrink-0" />
                ) : (
                  <PanelRight className="w-5 h-5 shrink-0" />
                )}
                <div>
                  <div className="font-serif text-[1.1rem]">Remaining books place</div>
                  <div className="text-xs text-muted-foreground">Set the position you are comfortable with</div>
                </div>
              </div>
              <div className="flex gap-2 shrink-0">
                <Button
                  variant={state.settings.traySide === "left" ? "default" : "outline"}
                  size="sm"
                  onClick={() => pick({ traySide: "left" })}
                  data-testid="button-tray-left"
                >
                  <PanelLeft className="w-4 h-4 mr-1" />
                  Left
                </Button>
                <Button
                  variant={state.settings.traySide === "right" ? "default" : "outline"}
                  size="sm"
                  onClick={() => pick({ traySide: "right" })}
                  data-testid="button-tray-right"
                >
                  <PanelRight className="w-4 h-4 mr-1" />
                  Right
                </Button>
                <Button
                  variant={state.settings.traySide === "bottom" ? "default" : "outline"}
                  size="sm"
                  onClick={() => pick({ traySide: "bottom" })}
                  data-testid="button-tray-bottom"
                >
                  <PanelBottom className="w-4 h-4 mr-1" />
                  Bottom
                </Button>
              </div>
            </div>
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <ArrowUpDown className="w-5 h-5 shrink-0" />
                <div>
                  <div className="font-serif text-[1.1rem]">Books scrollbar side</div>
                  <div className="text-xs text-muted-foreground">Set the side you are comfortable with</div>
                </div>
              </div>
              <div className="flex gap-2 shrink-0">
                <Button
                  variant={state.settings.trayRailSide === "left" ? "default" : "outline"}
                  size="sm"
                  onClick={() => pick({ trayRailSide: "left" })}
                  data-testid="button-rail-left"
                >
                  <PanelLeft className="w-4 h-4 mr-1" />
                  Left
                </Button>
                <Button
                  variant={state.settings.trayRailSide === "right" ? "default" : "outline"}
                  size="sm"
                  onClick={() => pick({ trayRailSide: "right" })}
                  data-testid="button-rail-right"
                >
                  <PanelRight className="w-4 h-4 mr-1" />
                  Right
                </Button>
              </div>
            </div>
          </div>
        </section>

        <section className={`rounded-2xl border-2 p-5 ${panelClass()}`} style={panelCard()}>
          <h2 className="font-serif text-lg mb-4 text-primary">Progress</h2>
          <Button
            variant="destructive"
            onClick={() => {
              setResetDone(false);
              setConfirmReset(true);
            }}
            className="w-full"
            data-testid="button-reset"
          >
            <Trash2 className="w-4 h-4 mr-2" />
            Reset all progress
          </Button>
          {confirmReset && (
            <div className="mt-3 rounded-md border border-destructive/60 p-3" data-testid="reset-confirm">
              <p className="text-sm mb-3">
                Reset all progress? This clears your stars and finished levels, and locks the Library and themes again
                until you reach them.
              </p>
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={() => setConfirmReset(false)} data-testid="button-reset-cancel">
                  Cancel
                </Button>
                <Button variant="destructive" className="flex-1" onClick={reset} data-testid="button-reset-yes">
                  Yes, reset
                </Button>
              </div>
            </div>
          )}
          {resetDone && (
            <p className="mt-3 text-sm text-muted-foreground" data-testid="reset-done">
              Progress reset. Start again from level 1.
            </p>
          )}
        </section>

        <AdPrivacySection />
      </div>
    </div>
    </div>
  );
}

/** Google's ad consent form, to change the choice made at first launch (Android app only). */
/**
 * The player's profile: picture, name and title. Tapping the picture opens a
 * choice of cozy characters.
 */
function ProfileCard() {
  const avatar = useAvatar();
  const [picking, setPicking] = useState(false);
  const account = readState()?.account ?? null;
  const name = account?.displayName ?? account?.email ?? "Guest";
  const rank = playerTitle();
  return (
    <div className="relative" data-testid="profile">
      {/* Picture and name, in the same colour as the "Profile" heading (no band). */}
      <div className="relative flex items-center min-h-[104px]">
        <button
          type="button"
          onClick={() => setPicking((v) => !v)}
          className="relative z-10 w-24 h-24 shrink-0 grid place-items-center text-6xl transition hover:scale-105"
          style={{ filter: "drop-shadow(0 3px 4px rgba(0,0,0,.35))" }}
          aria-label={`Profile picture: ${avatar.name}. Tap to change.`}
          aria-expanded={picking}
          data-testid="profile-avatar"
        >
          {avatar.emoji}
          <span className="absolute bottom-0.5 right-0.5 w-7 h-7 rounded-full grid place-items-center shadow" style={{ background: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" }}>
            <Pencil className="w-3.5 h-3.5" />
          </span>
        </button>
        <div className="relative z-10 min-w-0 flex-1 pl-4 pr-2">
          {/* Name on the left, rank on the far side of the same row. */}
          <div className="flex items-center gap-3 text-primary">
            {/* Same font as the Account cards' titles. */}
            <div className="font-serif text-3xl truncate min-w-0" data-testid="profile-name">
              {name}
            </div>
            <span className="ml-auto shrink-0 inline-flex items-center gap-1.5 text-lg" data-testid="profile-title">
              <Trophy className="w-5 h-5" /> {rank.title}
            </span>
          </div>
          {!account && <div className="text-base text-primary opacity-75">Not signed in</div>}
        </div>
      </div>
      {picking && (
        <div className="mt-4" data-testid="avatar-picker">
          <div className="text-xs text-muted-foreground mb-2">Choose your picture</div>
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-3">
            {AVATARS.map((a) => (
              <button
                key={a.id}
                type="button"
                title={a.name}
                aria-label={a.name}
                aria-pressed={a.id === avatar.id}
                onClick={() => {
                  saveAvatar(a.id);
                  setPicking(false);
                }}
                className="aspect-square rounded-full grid place-items-center text-3xl transition hover:scale-105"
                style={{ border: a.id === avatar.id ? "2px solid hsl(var(--primary))" : "2px solid transparent", background: a.id === avatar.id ? "hsl(var(--primary) / .12)" : undefined }}
                data-testid={`avatar-${a.id}`}
              >
                {a.emoji}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** One switch for every reminder (Android app; shown in a development browser too). */
function NotifySection() {
  const on = useNotifyOn();
  const [note, setNote] = useState<string | null>(null);
  if (!notifyAvailable() && !import.meta.env.DEV) return null;
  const toggle = async (v: boolean) => {
    setNote(null);
    audio.click();
    const r = await setNotify(v);
    if (r === "denied") {
      setNote("Notifications are turned off for Cozy Corner on this phone. Turn them on in your phone's Settings › Apps › Cozy Corner › Notifications.");
    }
  };
  return (
    <section className={`rounded-2xl border-2 p-5 ${panelClass()}`} style={panelCard()} data-testid="notify-section">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {on ? <Bell className="w-5 h-5 shrink-0" /> : <BellOff className="w-5 h-5 shrink-0 opacity-40" />}
          <div>
            <h2 className="font-serif text-lg text-primary">Notifications</h2>
            <div className="text-xs text-muted-foreground">
              Reminders to keep you connected with us
            </div>
          </div>
        </div>
        <Switch checked={on} onCheckedChange={(v) => void toggle(v)} data-testid="switch-notify" />
      </div>
      {note && <p className="mt-3 text-sm text-muted-foreground" data-testid="notify-note">{note}</p>}
    </section>
  );
}

/** Testing: opens Google's Ad Inspector, or says why ads aren't working on this phone. */
function AdInspectorRow() {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const open = async () => {
    setBusy(true);
    setNote(null);
    const r = await openAdInspector();
    setBusy(false);
    setNote(r === "opened" ? null : r);
  };
  return (
    <div>
      <Button variant="outline" className="w-full" disabled={busy} onClick={() => void open()} data-testid="button-ad-inspector">
        {busy ? "Opening Ad Inspector…" : "Open Ad Inspector"}
      </Button>
      <div className="text-xs text-muted-foreground mt-1" data-testid="ad-inspector-note">
        {note ?? "Google's tool showing whether each ad loaded, and why not. Opens only on a test device added in AdMob."}
      </div>
    </div>
  );
}

function AdPrivacySection() {
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!adPrivacyAvailable()) return null;
  const open = async () => {
    setBusy(true);
    setNote(null);
    const r = await openAdPrivacyOptions();
    setBusy(false);
    if (r === "not-needed") setNote("There are no ad privacy choices to make in your region.");
    else if (r === "unavailable") setNote("The ad privacy choices couldn't open. Please check your connection and try again.");
  };
  return (
    <section className={`rounded-2xl border-2 p-5 ${panelClass()}`} style={panelCard()} data-testid="ad-privacy-section">
      <h2 className="font-serif text-lg mb-2 text-primary flex items-center gap-2">
        <ShieldCheck className="w-5 h-5" />
        Ads &amp; privacy
      </h2>
      <p className="text-sm text-muted-foreground mb-3">Change how ads may use your data.</p>
      <Button variant="outline" className="w-full" disabled={busy} onClick={() => void open()} data-testid="button-ad-privacy">
        Ad privacy choices
      </Button>
      {note && <p className="mt-2 text-sm text-muted-foreground" data-testid="ad-privacy-note">{note}</p>}
    </section>
  );
}

/** Cloud save status, and the player ID to quote when asking for help. */
/**
 * Account, at the top of Settings: who is signed in (or "guest"), the cloud
 * backup when the game has a server, and Log out.
 *  - Signed in: signs out (after a last backup); this device starts fresh as a
 *    guest, the progress stays in the account.
 *  - Guest: back to the welcome screen; the guest progress stays on this device.
 */
function AccountSection() {
  const cloud = useCloudStatus();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const account = cloud.account ?? readState()?.account ?? null;
  const when = cloud.lastSyncedAt ? new Date(cloud.lastSyncedAt).toLocaleString() : null;
  const logOut = async () => {
    setBusy(true);
    if (account) {
      try {
        await signOut(); // reloads the app
        return;
      } catch {
        setBusy(false);
        return;
      }
    }
    resetWelcome();
    // Reload at the home screen (the app uses #/ routes).
    if (import.meta.env.VITE_HASH_ROUTER === "1") {
      window.location.hash = "#/";
      window.location.reload();
    } else window.location.assign(import.meta.env.BASE_URL);
  };
  return (
    <section className={`rounded-2xl border-2 p-5 ${panelClass()}`} style={panelCard()} data-testid="account-section">
      <h2 className="font-serif text-lg mb-4 text-primary flex items-center gap-2">
        {cloud.enabled && cloud.error ? <CloudOff className="w-5 h-5" /> : <Cloud className="w-5 h-5" />}
        Account
      </h2>
      <div className="flex items-center gap-3 mb-4">
        <UserRound className="w-8 h-8 shrink-0 text-primary" />
        <div className="min-w-0 flex-1 text-sm" data-testid="account-summary">
          {account ? (
            <>
              <p className="font-medium truncate">{account.displayName ?? "Signed in"}</p>
              <p className="text-muted-foreground truncate">{account.email}</p>
            </>
          ) : (
            <>
              <p className="font-medium text-lg">Playing as a guest</p>
              <p className="text-muted-foreground text-base">Create an account to keep your progress safe.</p>
            </>
          )}
        </div>
        <Link href="/account">
          <Button size="sm" data-testid="button-account">
            {account ? "Manage" : "Sign in"}
          </Button>
        </Link>
      </div>
      {cloud.enabled && (
        <>
          <p className="text-sm" data-testid="cloud-state">
            {cloud.error
              ? "Can't reach the cloud right now. Your progress is safe on this device and will back up when you're online."
              : when
                ? `Backed up ${when}.`
                : "Backing up your progress…"}
          </p>
        </>
      )}
      <Button variant="outline" className="w-full mt-3" onClick={() => setAsking(true)} disabled={busy} data-testid="button-log-out">
        <LogOut className="w-4 h-4 mr-2" />
        {busy ? "Logging out…" : "Log out"}
      </Button>
      {cloud.enabled && cloud.playerId && (
        <p className="mt-3 text-xs text-muted-foreground break-all select-all" data-testid="cloud-player-id">
          Player ID: {cloud.playerId}
        </p>
      )}
      <AlertDialog open={asking} onOpenChange={setAsking}>
        <AlertDialogContent data-testid="log-out-confirm">
          <AlertDialogHeader>
            <AlertDialogTitle>Log out?</AlertDialogTitle>
            <AlertDialogDescription>
              {account
                ? "Your progress is saved in your account. This device will start fresh as a guest until you sign in again."
                : "You'll go back to the welcome screen, where you can sign in or create an account. Your guest progress stays on this device."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="log-out-cancel">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => void logOut()} data-testid="log-out-confirm-button">
              Log out
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

/** Your numbers so far, under the profile card: from the levels finished on this device. */
function ProfileStats() {
  const finished = Object.entries(loadProgress().levels).filter(([, r]) => r.completed);
  const byId = new Map(levels.map((l) => [l.id, l]));
  const books = finished.reduce((a, [id]) => a + (byId.get(Number(id))?.books.length ?? 0), 0);
  const stars = finished.reduce((a, [, r]) => a + (r.stars ?? 0), 0);
  const perfect = finished.filter(([, r]) => r.stars >= 3).length;
  const tiles: { icon: React.ReactNode; label: string; value: string; id: string }[] = [
    { id: "puzzles", icon: <Puzzle className="w-4 h-4" />, label: "Puzzles solved", value: `${finished.length} / ${levels.length}` },
    { id: "books", icon: <BookOpen className="w-4 h-4" />, label: "Books shelved", value: books.toLocaleString() },
    { id: "time", icon: <Clock className="w-4 h-4" />, label: "Time played", value: formatPlayTime(playSeconds()) },
    { id: "stars", icon: <Star className="w-4 h-4" />, label: "Stars earned", value: `${stars} / ${levels.length * 3}` },
    { id: "perfect", icon: <Crown className="w-4 h-4" />, label: "Perfect (3 stars)", value: String(perfect) },
  ];
  return (
    <div className="mt-4" data-testid="profile-stats">
      <div className="text-xs uppercase tracking-wider text-muted-foreground mb-2">Statistics</div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {tiles.map((t) => (
          <div key={t.id} className="rounded-md border border-border bg-black/15 px-3 py-2" data-testid={`stat-${t.id}`}>
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="text-primary">{t.icon}</span>
              {t.label}
            </div>
            <div className="font-serif text-xl tabular-nums mt-0.5">{t.value}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** A labelled 0–100 % volume slider. */
function VolumeRow({
  label,
  value,
  disabled,
  onChange,
  onCommit,
  testId,
}: {
  label: string;
  value: number;
  disabled?: boolean;
  onChange: (v: number) => void;
  onCommit?: () => void;
  testId: string;
}) {
  const pct = Math.round(value * 100);
  return (
    <div className={`flex items-center gap-3 ${disabled ? "opacity-50" : ""}`}>
      <span className="text-xs text-muted-foreground w-32 shrink-0">{label}</span>
      <Slider
        value={[pct]}
        min={0}
        max={100}
        step={5}
        disabled={disabled}
        onValueChange={([v]) => onChange(v / 100)}
        onValueCommit={() => onCommit?.()}
        className="flex-1"
        aria-label={label}
        data-testid={testId}
      />
      <span className="text-xs tabular-nums w-9 text-right">{pct}%</span>
    </div>
  );
}
