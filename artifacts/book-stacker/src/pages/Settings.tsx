import { Link } from "wouter";
import { useState } from "react";
import { ArrowLeft, Volume2, VolumeX, Music, Music2, Trash2, PanelLeft, PanelRight, ArrowUpDown, Palette, Check, Lock, Wrench, LayoutList, Cloud, CloudOff, RefreshCw, UserRound, ShieldCheck, Trophy, Pencil, LogIn } from "lucide-react";
import { resetWelcome } from "@/lib/welcome";
import { AVATARS, saveAvatar, useAvatar } from "@/lib/profile";
import { readState } from "@/lib/cloud";
import { adPrivacyAvailable, openAdPrivacyOptions } from "@/lib/ads";
import { syncNow, useCloudStatus } from "@/lib/cloud";
import { SKINS, applySkin, skinAvailable, usePageSkin, type Skin } from "@/lib/skin";
import { FEATURE_LEVEL, playerTitle, resetClaimedRewards, setDevUnlockAll, SHOW_TEST_TOOLS, useUnlocks } from "@/lib/unlocks";

/** Level that unlocks a theme (Classic is always open). */
const skinLevel = (skin: Skin) => (skin === "ocean" ? FEATURE_LEVEL["skin-ocean"] : FEATURE_LEVEL["skin-forest"]);
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { loadProgress, resetProgress, updateSettings } from "@/lib/storage";
import { audio, MUSIC_TRACKS, type MusicTrack } from "@/lib/audio";
import { addCoins, loadEconomy } from "@/lib/economy";

export default function Settings() {
  const [state, setState] = useState(() => loadProgress());
  // The chosen colour theme also styles this page (Ocean Blue: navy and sky blue; Forest Green: deep emerald).
  usePageSkin();
  const { devUnlockAll } = useUnlocks();
  const [notice, setNotice] = useState<string | null>(null);
  // Testing: coins on hand, and a key that refreshes the Magical Book card after adding some.
  const [coins, setCoins] = useState(() => loadEconomy().coins);
  const [coinsKey, setCoinsKey] = useState(0);
  // Testing tools: shown while SHOW_TEST_TOOLS is on (lib/unlocks.ts); with it
  // off they stay hidden until the "Settings" title is tapped 5 times.
  const [titleTaps, setTitleTaps] = useState(0);
  const showDev = SHOW_TEST_TOOLS || titleTaps >= 5 || devUnlockAll;

  const setSkin = (skin: Skin) => {
    audio.click();
    if (!skinAvailable(skin)) {
      setNotice(`Finish level ${skinLevel(skin)} to unlock this theme.`);
      return;
    }
    setNotice(null);
    setState(updateSettings({ skin }));
    applySkin(skin); // restyle this page right away
  };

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
        <h1 className="font-display text-3xl select-none" onClick={() => setTitleTaps((n) => n + 1)}>
          Settings
        </h1>
      </div>

      <div className="space-y-6">
        {showDev && (
          <section className="bg-card border-2 border-dashed border-amber-400/60 rounded-md p-5" data-testid="dev-section">
            <h2 className="font-serif text-lg mb-4 text-primary flex items-center gap-2">
              <Wrench className="w-4 h-4" /> Testing
            </h2>
            <div className="space-y-4">
              <ProfileCard />
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="font-serif">Unlock everything</div>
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

        <section className="bg-card border border-border rounded-md p-5">
          <h2 className="font-serif text-lg mb-4 text-primary">Appearance</h2>
          <div>
            <div className="flex items-center gap-3 mb-3">
              <Palette className="w-5 h-5" />
              <div>
                <div className="font-serif">Colour theme</div>
                <div className="text-xs text-muted-foreground">Level screen, level list and this settings page.</div>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {SKINS.map((s) => {
                const locked = !skinAvailable(s.id);
                const active = state.settings.skin === s.id && !locked;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSkin(s.id)}
                    aria-pressed={active}
                    aria-disabled={locked}
                    data-testid={`button-skin-${s.id}`}
                    className={`rounded-md border p-2 text-left transition-colors ${
                      active ? "border-primary ring-2 ring-primary/40" : "border-border hover:border-primary/60"
                    }`}
                  >
                    <div className="flex h-8 overflow-hidden rounded-sm" style={locked ? { filter: "grayscale(.85) brightness(.6)" } : undefined}>
                      {s.swatches.map((c) => (
                        <span key={c} className="flex-1" style={{ background: c }} />
                      ))}
                    </div>
                    <div className="mt-2 flex items-center justify-between font-serif text-sm">
                      {s.label}
                      {active && <Check className="w-4 h-4 text-primary" />}
                      {locked && (
                        <span className="flex items-center gap-1 text-xs text-muted-foreground font-sans">
                          <Lock className="w-3.5 h-3.5" /> Level {skinLevel(s.id)}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
            {notice && (
              <p className="mt-3 text-sm text-muted-foreground" data-testid="skin-locked-notice">
                {notice}
              </p>
            )}
          </div>
        </section>

        <section className="bg-card border border-border rounded-md p-5">
          <h2 className="font-serif text-lg mb-4 text-primary">Home screen</h2>
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <LayoutList className="w-5 h-5 shrink-0" />
              <div>
                <div className="font-serif">Classic menu</div>
                <div className="text-xs text-muted-foreground">
                  Use the old button menu instead of the cozy room, where you tap things in the room to go places.
                </div>
              </div>
            </div>
            <Switch
              checked={state.settings.classicMenu}
              onCheckedChange={(v) => pick({ classicMenu: v })}
              data-testid="switch-classic-menu"
            />
          </div>
        </section>

        <section className="bg-card border border-border rounded-md p-5">
          <h2 className="font-serif text-lg mb-4 text-primary">Audio</h2>
          <div className="space-y-6">
            {/* Music */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Music className={`w-5 h-5 ${state.settings.music ? "" : "opacity-40"}`} />
                  <span className="font-serif">Background music</span>
                </div>
                <Switch checked={state.settings.music} onCheckedChange={toggleMusic} data-testid="switch-music" />
              </div>
              <div className="grid grid-cols-2 gap-2">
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
                  <span className="font-serif">Sound effects</span>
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

        <section className="bg-card border border-border rounded-md p-5">
          <h2 className="font-serif text-lg mb-4 text-primary">Gameplay</h2>
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                {state.settings.traySide === "left" ? (
                  <PanelLeft className="w-5 h-5 shrink-0" />
                ) : (
                  <PanelRight className="w-5 h-5 shrink-0" />
                )}
                <div>
                  <div className="font-serif">Remaining books side</div>
                  <div className="text-xs text-muted-foreground">Put the books column where your hand reaches it easily.</div>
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
              </div>
            </div>
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <ArrowUpDown className="w-5 h-5 shrink-0" />
                <div>
                  <div className="font-serif">Books scrollbar side</div>
                  <div className="text-xs text-muted-foreground">Which side of the remaining books column its scrollbar sits on.</div>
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

        <section className="bg-card border border-border rounded-md p-5">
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

        <CloudSection />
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
    <div className="rounded-md border border-amber-300/40 bg-black/15 p-4" data-testid="profile">
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => setPicking((v) => !v)}
          className="relative w-16 h-16 shrink-0 rounded-full grid place-items-center text-4xl ring-2 ring-amber-300 shadow-lg transition hover:scale-105"
          style={{ background: avatar.bg }}
          aria-label={`Profile picture: ${avatar.name}. Tap to change.`}
          aria-expanded={picking}
          data-testid="profile-avatar"
        >
          {avatar.emoji}
          <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-amber-400 text-[#3b2414] grid place-items-center shadow">
            <Pencil className="w-3.5 h-3.5" />
          </span>
        </button>
        <div className="min-w-0">
          <div className="font-serif text-lg truncate" data-testid="profile-name">
            {name}
          </div>
          {!account && <div className="text-xs text-muted-foreground">Not signed in</div>}
          <div className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 border border-amber-300/40 px-2 py-0.5 text-sm text-amber-200" data-testid="profile-title">
            <Trophy className="w-3.5 h-3.5" /> {rank.title}
          </div>
        </div>
      </div>
      {/* Back to the first screen: guests go straight there; signed-in
          players sign out on the Account page first. */}
      {account ? (
        <Link href="/account">
          <Button variant="outline" size="sm" className="mt-3 w-full" data-testid="button-to-login">
            <LogIn className="w-4 h-4 mr-2" /> Sign out to the login screen
          </Button>
        </Link>
      ) : (
        <Button
          variant="outline"
          size="sm"
          className="mt-3 w-full"
          onClick={() => {
            resetWelcome();
            // Reload at the home screen (the app uses #/ routes).
            if (import.meta.env.VITE_HASH_ROUTER === "1") {
              window.location.hash = "#/";
              window.location.reload();
            } else window.location.assign(import.meta.env.BASE_URL);
          }}
          data-testid="button-to-login"
        >
          <LogIn className="w-4 h-4 mr-2" /> Go to the login screen
        </Button>
      )}
      {picking && (
        <div className="mt-4" data-testid="avatar-picker">
          <div className="text-xs text-muted-foreground mb-2">Choose your picture</div>
          <div className="grid grid-cols-6 gap-2">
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
                className={`aspect-square rounded-full grid place-items-center text-2xl transition ${a.id === avatar.id ? "ring-2 ring-amber-300 scale-105" : "opacity-80 hover:opacity-100"}`}
                style={{ background: a.bg }}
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
    <section className="bg-card border border-border rounded-md p-5" data-testid="ad-privacy-section">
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
function CloudSection() {
  const cloud = useCloudStatus();
  if (!cloud.enabled) return null;
  const when = cloud.lastSyncedAt ? new Date(cloud.lastSyncedAt).toLocaleString() : null;
  return (
    <section className="bg-card border border-border rounded-md p-5" data-testid="cloud-section">
      <h2 className="font-serif text-lg mb-4 text-primary flex items-center gap-2">
        {cloud.error ? <CloudOff className="w-5 h-5" /> : <Cloud className="w-5 h-5" />}
        Account &amp; cloud save
      </h2>
      <div className="flex items-center gap-3 mb-4">
        <UserRound className="w-8 h-8 shrink-0 text-primary" />
        <div className="min-w-0 flex-1 text-sm" data-testid="account-summary">
          {cloud.account ? (
            <>
              <p className="font-medium truncate">{cloud.account.displayName ?? "Signed in"}</p>
              <p className="text-muted-foreground truncate">{cloud.account.email}</p>
            </>
          ) : (
            <>
              <p className="font-medium">Playing as a guest</p>
              <p className="text-muted-foreground">Create an account to keep your progress safe.</p>
            </>
          )}
        </div>
        <Link href="/account">
          <Button size="sm" data-testid="button-account">
            {cloud.account ? "Manage" : "Sign in"}
          </Button>
        </Link>
      </div>
      <p className="text-sm" data-testid="cloud-state">
        {cloud.error
          ? "Can't reach the cloud right now. Your progress is safe on this device and will back up when you're online."
          : when
            ? `Backed up ${when}.`
            : "Backing up your progress…"}
      </p>
      <Button variant="outline" className="w-full mt-3" onClick={() => void syncNow()} data-testid="button-cloud-sync">
        <RefreshCw className="w-4 h-4 mr-2" />
        Back up now
      </Button>
      {cloud.playerId && (
        <p className="mt-3 text-xs text-muted-foreground break-all select-all" data-testid="cloud-player-id">
          Player ID: {cloud.playerId}
        </p>
      )}
    </section>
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
      <span className="text-xs text-muted-foreground w-24 shrink-0">{label}</span>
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
