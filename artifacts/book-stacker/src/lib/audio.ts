type Ctor = typeof AudioContext;
const AudioCtor: Ctor | undefined =
  typeof window !== "undefined"
    ? (window.AudioContext ??
        (window as unknown as { webkitAudioContext?: Ctor }).webkitAudioContext)
    : undefined;

/**
 * Cozy library audio engine.
 * - Music: two recorded cozy-jazz tracks (public/audio/music) played in turn
 *   on an <audio> element, with slow fades between them.
 * - SFX: soft recorded foley (public/audio/sfx, made with ElevenLabs) played
 *   through Web Audio. Until a sound has loaded — or if it fails to — a quiet
 *   synthesized stand-in plays instead, so nothing is ever silent.
 */
/** Phones / tablets: small speakers, and a WebView that can be busy drawing. */
const TOUCH =
  typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches === true;
/** Overall SFX volume (a bit lower on phone speakers, which distort when pushed). */
const MASTER_LEVEL = TOUCH ? 0.6 : 0.85;
/** Background music level (0–1 on the <audio> element): sits well under the effects. */
const MUSIC_LEVEL = TOUCH ? 0.32 : 0.28;
const MUSIC_FADE_IN = 3.5;
const MUSIC_FADE_OUT = 4;

const BASE = (import.meta.env.BASE_URL ?? "/").replace(/\/?$/, "/");

/**
 * A sound file's bytes, or null. XMLHttpRequest rather than fetch(): the
 * Android app opens the game from file:// (packed in the APK), which fetch()
 * refuses; file:// answers with status 0 on success.
 */
function loadBytes(url: string): Promise<ArrayBuffer | null> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("GET", url);
    xhr.responseType = "arraybuffer";
    xhr.onload = () => {
      const ok = xhr.status === 200 || (xhr.status === 0 && (xhr.response as ArrayBuffer | null)?.byteLength);
      resolve(ok ? (xhr.response as ArrayBuffer) : null);
    };
    xhr.onerror = () => resolve(null);
    xhr.send();
  });
}
/** The two background tracks the player chooses between in Settings. */
/** Background music: royalty-free tracks from Pixabay (Pixabay Content License). */
export const MUSIC_TRACKS = {
  coffee: { label: "Track 1", file: "audio/music/coffee-shop-jazz-pixabay.mp3" },
  cozy: { label: "Track 2", file: "audio/music/cozy-coffee.mp3" },
  fog: { label: "Track 3", file: "audio/music/jazz-piano-fog.mp3" },
} as const;
export type MusicTrack = keyof typeof MUSIC_TRACKS;
/** Volume sliders sit at this by default; it gives the levels above. */
const DEFAULT_VOLUME = 0.7;

export type AudioPrefs = {
  sound: boolean;
  music: boolean;
  musicTrack: MusicTrack;
  musicVolume: number;
  sfxVolume: number;
};

/**
 * Recorded effects. `files`: one is picked at random each time. `db`: target
 * loudness (RMS, dBFS) — every file is levelled to it when loaded, so no take
 * is ever louder than intended. `max`: longest it may ring, in seconds.
 * `maxGain`: the most a very quiet file may be boosted (default 12).
 */
const SFX = {
  pick: { files: ["pick-a", "pick-c", "pick-d"], db: -30, max: 0.55 },
  place: { files: ["place-a", "place-b"], db: -24, max: 0.6 },
  invalid: { files: ["invalid"], db: -33, max: 0.9 },
  // Win, lose and perfect (also the purchase sounds) a little louder: +3 dB.
  perfect: { files: ["perfect"], db: -26, max: 1.8 },
  win: { files: ["win"], db: -24, max: 2.6 },
  lose: { files: ["lose"], db: -27, max: 2.2 },
  bookOpen: { files: ["book-open"], db: -31, max: 1.2 },
  pageFlip: { files: ["page-flip"], db: -34, max: 1.0 },
  correct: { files: ["correct"], db: -29, max: 1.5 },
  wrong: { files: ["wrong"], db: -31, max: 1.3 },
  day: { files: ["day"], db: -33, max: 2.0 },
} as const satisfies Record<string, { files: readonly string[]; db: number; max: number; maxGain?: number }>;
type SfxName = keyof typeof SFX;

/** Where the sound actually is in a file, and how loud it is. */
type Clip = { buf: AudioBuffer; start: number; end: number; rms: number; peak: number };

function analyse(buf: AudioBuffer): Clip {
  const d = buf.getChannelData(0);
  const sr = buf.sampleRate;
  let peak = 0;
  for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
  let s = 0;
  while (s < d.length && Math.abs(d[s]) < peak * 0.05) s++;
  let e = d.length - 1;
  while (e > s && Math.abs(d[e]) < peak * 0.02) e--;
  let ss = 0;
  for (let i = s; i < e; i++) ss += d[i] * d[i];
  const rms = Math.sqrt(ss / Math.max(1, e - s)) || 1e-4;
  return {
    buf,
    start: Math.max(0, s / sr - 0.01),
    end: Math.min(buf.duration, e / sr + 0.08),
    rms,
    peak: peak || 1e-4,
  };
}

class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private sfxOn = true;
  private musicOn = true;
  private sfxVolume = DEFAULT_VOLUME;
  private musicVolume = DEFAULT_VOLUME;

  private buffers = new Map<string, Clip>();
  private loading = false;
  private lastPlayed = new Map<SfxName, number>();

  private music: HTMLAudioElement | null = null;
  private track: MusicTrack = "coffee";
  private musicWanted = false;
  private musicVol = 0;
  private musicTarget = 0;
  private duckFactor = 1;
  private fadeTimer: number | null = null;
  private fadeSpeed = 0;
  /** True while fading one track out to switch to another. */
  private switching = false;
  /** True while an ad covers the game: everything stays quiet. */
  private adPlaying = false;

  constructor() {
    if (typeof document !== "undefined") {
      // Pause the music while the app is in the background.
      document.addEventListener("visibilitychange", () => {
        if (!this.music) return;
        if (document.hidden) this.music.pause();
        else if (this.musicWanted && this.musicOn && !this.adPlaying) this.music.play().catch(() => {});
      });
    }
  }

  /** Apply the player’s audio settings: effects and music each on/off with their own volume. */
  applySettings(p: AudioPrefs) {
    this.sfxOn = p.sound;
    this.sfxVolume = clamp01(p.sfxVolume);
    this.rampMaster(this.sfxLevel());
    this.musicVolume = clamp01(p.musicVolume);
    const trackChanged = p.musicTrack !== this.track && p.musicTrack in MUSIC_TRACKS;
    if (trackChanged) this.track = p.musicTrack;
    this.musicOn = p.music;
    if (!p.music) {
      this.stopMusic();
    } else if (trackChanged && this.music && !this.music.paused) {
      // Fade the old track out, then bring the chosen one in.
      this.musicWanted = true;
      this.switching = true;
      this.fadeMusic(0, 0.6, () => {
        this.switching = false;
        this.loadTrack();
        this.music?.play().catch(() => {});
        this.fadeMusic(this.musicLevel(), MUSIC_FADE_IN);
      });
    } else if (trackChanged && this.music) {
      // Not playing right now: just load the chosen track for next time.
      this.loadTrack();
      if (this.musicWanted || this.ctx) this.startMusic();
    } else if (this.musicWanted || this.ctx) {
      this.startMusic();
      if (this.music && !this.music.paused && this.musicTarget > 0 && !this.switching) this.fadeMusic(this.musicLevel(), 0.25);
    }
  }

  private sfxLevel() {
    return this.sfxOn ? (MASTER_LEVEL / DEFAULT_VOLUME) * this.sfxVolume : 0;
  }

  private musicLevel() {
    return Math.min(1, (MUSIC_LEVEL / DEFAULT_VOLUME) * this.musicVolume);
  }

  /** Change the master volume smoothly — jumping it makes an audible pop. */
  private rampMaster(level: number) {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    const g = this.master.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(level, t + 0.08);
  }

  /** Quiet while an ad plays (ads have their own sound). */
  pauseForAd() {
    this.adPlaying = true;
    this.music?.pause();
    this.rampMaster(0);
  }

  resumeAfterAd() {
    this.adPlaying = false;
    this.rampMaster(this.sfxLevel());
    if (this.music && this.musicWanted && this.musicOn && !document.hidden) this.music.play().catch(() => {});
  }

  /** For the testing perf report: how the audio output is set up. */
  debugInfo() {
    const c = this.ctx;
    if (!c) return { state: "not started" };
    return {
      state: c.state,
      sampleRate: c.sampleRate,
      baseLatencyMs: Math.round((c.baseLatency ?? 0) * 1000),
      outputLatencyMs: Math.round(((c as AudioContext & { outputLatency?: number }).outputLatency ?? 0) * 1000),
      music: !!this.music && !this.music.paused,
      sfxLoaded: this.buffers.size,
    };
  }

  isEnabled() {
    return this.sfxOn;
  }

  /**
   * When a new sound should start. Phones run the audio with a large buffer, so
   * "now" on the audio clock can already be past by the time a sound is
   * scheduled: its fade-in is then skipped and it starts at full volume (heard
   * as a pop or burst). Starting a little ahead keeps every fade-in. Returns
   * null while the audio is still waking up (after a pause or on first touch):
   * sounds queued then would all play together on resume, so they are dropped.
   */
  private startTime(ctx: AudioContext): number | null {
    if (ctx.state !== "running") return null;
    return ctx.currentTime + 0.02;
  }

  /** Lazy-init on first user gesture. Always tries to resume. */
  private ensure(): AudioContext | null {
    if (!AudioCtor) return null;
    if (!this.ctx) {
      try {
        // A larger buffer on phones: if the page is busy for a moment the
        // sound keeps flowing instead of crackling.
        this.ctx = new AudioCtor({ latencyHint: TOUCH ? "playback" : "interactive" });
        this.master = this.ctx.createGain();
        this.master.gain.value = this.sfxLevel();
        // Limiter: when several sounds overlap their sum can go past full
        // scale and clip — heard as bursts/blasts. This keeps it under.
        const limiter = this.ctx.createDynamicsCompressor();
        limiter.threshold.value = -12;
        limiter.knee.value = 6;
        limiter.ratio.value = 12;
        limiter.attack.value = 0.003;
        limiter.release.value = 0.2;
        if (TOUCH) {
          // Phone speakers can't play deep notes; feeding them those makes
          // them buzz and distort. Cut everything below ~140 Hz.
          const hp = this.ctx.createBiquadFilter();
          hp.type = "highpass";
          hp.frequency.value = 140;
          hp.Q.value = 0.7;
          this.master.connect(hp).connect(limiter);
        } else {
          this.master.connect(limiter);
        }
        // Take the edge off any bright transient in the recordings.
        const soften = this.ctx.createBiquadFilter();
        soften.type = "lowpass";
        soften.frequency.value = 9000;
        limiter.connect(soften).connect(this.ctx.destination);

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = 0.95;
        this.sfxGain.connect(this.master);
      } catch {
        return null;
      }
      this.loadSfx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private loadSfx() {
    if (this.loading || !this.ctx) return;
    this.loading = true;
    const ctx = this.ctx;
    const files = new Set<string>();
    Object.values(SFX).forEach((s) => s.files.forEach((f) => files.add(f)));
    files.forEach(async (name) => {
      try {
        const data = await loadBytes(`${BASE}audio/sfx/${name}.mp3`);
        if (!data) return;
        const buf = await ctx.decodeAudioData(data);
        this.buffers.set(name, analyse(buf));
      } catch {
        /* falls back to the synthesized sound */
      }
    });
  }

  /**
   * Play a recorded effect. Returns false when it isn't available, so the
   * caller can use the synthesized stand-in.
   */
  private play(name: SfxName, opts: { minGapMs?: number } = {}): boolean {
    if (!this.sfxOn) return true;
    const ctx = this.ensure();
    if (!ctx || !this.sfxGain) return true;
    const def = SFX[name];
    const file = def.files[Math.floor(Math.random() * def.files.length)];
    const clip = this.buffers.get(file);
    if (!clip) return false;
    const t = this.startTime(ctx);
    if (t === null) return true; // still waking up: skip rather than pile up
    // Don't stack the same sound on itself when events fire in quick bursts.
    const nowMs = performance.now();
    const last = this.lastPlayed.get(name) ?? 0;
    if (nowMs - last < (opts.minGapMs ?? 70)) return true;
    this.lastPlayed.set(name, nowMs);

    const src = ctx.createBufferSource();
    src.buffer = clip.buf;
    // A tiny random pitch drift so repeated sounds don't feel mechanical.
    const rate = 1 + (Math.random() * 2 - 1) * 0.025;
    src.playbackRate.value = rate;
    // Level every take to the same target loudness, never letting a peak past 0.6.
    const maxGain = (def as { maxGain?: number }).maxGain ?? 12;
    const level = Math.min(Math.pow(10, def.db / 20) / clip.rms, 0.6 / clip.peak, maxGain);
    const dur = Math.min(clip.end - clip.start, def.max) / rate;
    const fadeOut = Math.min(0.25, dur * 0.35);
    const g = ctx.createGain();
    // Short fade-in so the start never clicks; a soft fade at the end.
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level, t + 0.01);
    g.gain.setValueAtTime(level, t + dur - fadeOut);
    g.gain.linearRampToValueAtTime(0, t + dur);
    src.connect(g).connect(this.sfxGain);
    src.start(t, clip.start, dur * rate + 0.02);
    return true;
  }

  private envBlip(opts: {
    type?: OscillatorType;
    freq: number;
    endFreq?: number;
    duration: number;
    peak?: number;
    attack?: number;
  }) {
    if (!this.sfxOn) return;
    const ctx = this.ensure();
    if (!ctx || !this.sfxGain) return;
    const now = this.startTime(ctx);
    if (now === null) return; // still waking up: skip rather than pile up
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = opts.type ?? "sine";
    osc.frequency.setValueAtTime(opts.freq, now);
    if (opts.endFreq) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, opts.endFreq),
        now + opts.duration,
      );
    }
    const peak = opts.peak ?? 0.14;
    // A few ms of fade-in at least: an instant start is heard as a click.
    const attack = Math.max(0.006, opts.attack ?? 0.008);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(peak, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);
    osc.connect(gain).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + opts.duration + 0.05);
  }

  private arp(freqs: number[], stepMs: number, dur: number, peak: number) {
    freqs.forEach((f, i) =>
      setTimeout(() => this.envBlip({ type: "sine", freq: f, duration: dur, peak }), i * stepMs),
    );
  }

  /* -------- Sound effects -------- */

  private lastClick = 0;
  /** Buttons and toggles: the first note of the day/night chime. */
  click() {
    const now = performance.now();
    if (now - this.lastClick < 90) return;
    this.lastClick = now;
    // Exactly the first note of the day/night chime (see timeToggle).
    this.envBlip({ type: "sine", freq: 523, duration: 0.5, peak: 0.14 });
  }

  private lastTap = 0;
  /**
   * Room menu areas: a soft, warm two-note chime (a quiet fifth with a faint
   * bell overtone), gentler than a button click.
   */
  tap() {
    const now = performance.now();
    if (now - this.lastTap < 120) return;
    this.lastTap = now;
    this.envBlip({ type: "sine", freq: 659, duration: 0.55, peak: 0.1 });
    setTimeout(() => this.envBlip({ type: "sine", freq: 988, duration: 0.7, peak: 0.065 }), 70);
    setTimeout(() => this.envBlip({ type: "sine", freq: 1976, duration: 0.5, peak: 0.018 }), 70);
  }

  /** Book cover opening — when a story book opens. */
  bookOpen() {
    this.duckMusic(1.2, 0.6);
    if (this.play("bookOpen", { minGapMs: 400 })) return;
    this.envBlip({ type: "sine", freq: 240, endFreq: 360, duration: 0.45, peak: 0.08 });
  }

  /** Paper page turning. */
  pageFlip() {
    if (this.play("pageFlip", { minGapMs: 150 })) return;
    this.envBlip({ type: "sine", freq: 600, endFreq: 420, duration: 0.12, peak: 0.05 });
  }

  /** Kids Mode — correct answer. */
  correct() {
    if (this.play("correct", { minGapMs: 300 })) return;
    this.arp([659, 784, 988], 80, 0.32, 0.12);
  }

  /** Kids Mode — gentle "try again". */
  wrong() {
    if (this.play("wrong", { minGapMs: 300 })) return;
    this.envBlip({ type: "sine", freq: 330, endFreq: 262, duration: 0.3, peak: 0.1 });
  }

  /** Day ↔ night window toggle: the same soft chime both ways. */
  timeToggle(_toNight: boolean) {
    if (this.play("day", { minGapMs: 400 })) return;
    this.arp([523, 659, 784, 1047], 120, 0.5, 0.1);
  }

  /** Lifting a book off the shelf. */
  pick() {
    if (this.play("pick")) return;
    this.envBlip({ type: "sine", freq: 480, endFreq: 360, duration: 0.09, peak: 0.085 });
  }

  /** Setting a book down on the shelf. */
  place() {
    if (this.play("place")) return;
    this.envBlip({ type: "sine", freq: 200, endFreq: 120, duration: 0.18, peak: 0.15 });
  }

  /** Book can't go there — a soft bump, never a buzzer. */
  invalid() {
    if (this.play("invalid", { minGapMs: 250 })) return;
    this.envBlip({ type: "sine", freq: 220, endFreq: 170, duration: 0.16, peak: 0.08 });
  }

  /** A shelf sorted just right. */
  perfect() {
    if (this.play("perfect", { minGapMs: 300 })) return;
    this.arp([880, 1175, 1568], 80, 0.45, 0.09);
  }

  /**
   * The gold outline show on a won level (components/WinShine.tsx): a soft bell
   * note as each book's outline starts, rising up a pentatonic scale from left
   * to right, then a light shimmer while the band of light sweeps across.
   * Scheduled on the audio clock so it stays in step with the animation.
   */
  winShine(books: number, stepMs: number, sweepAtMs: number, sweepMs: number) {
    if (!this.sfxOn) return;
    const ctx = this.ensure();
    if (!ctx || !this.sfxGain) return;
    const t0 = this.startTime(ctx);
    if (t0 === null) return;
    this.duckMusic(2.2, 0.5);
    const out = this.sfxGain;

    // One bell: a sine with a faint, quickly fading inharmonic overtone (2.76×)
    // and an octave shimmer, so it rings like a small glockenspiel bar.
    const bell = (at: number, f: number, peak: number) => {
      const parts: [number, number, number][] = [
        [1, 1, 0.9],
        [2.76, 0.22, 0.35],
        [2, 0.12, 0.6],
      ];
      for (const [mul, amp, decay] of parts) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(f * mul, at);
        g.gain.setValueAtTime(0, at);
        g.gain.linearRampToValueAtTime(peak * amp, at + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, at + decay);
        osc.connect(g).connect(out);
        osc.start(at);
        osc.stop(at + decay + 0.05);
      }
    };

    // C major pentatonic from C6 upward; long shelves use every note once, evenly spread.
    const scale = [1047, 1175, 1319, 1568, 1760, 2093, 2349, 2637, 3136, 3520];
    const notes = Math.max(1, Math.min(books, 12));
    for (let k = 0; k < notes; k++) {
      const i = notes === 1 ? 0 : Math.round((k * (books - 1)) / (notes - 1));
      const f = scale[Math.round((k * (scale.length - 1)) / Math.max(1, notes - 1))];
      bell(t0 + (i * stepMs) / 1000, f, 0.05);
    }

    // The sweep: airy noise through a band-pass gliding upwards, rising then fading.
    const len = sweepMs / 1000 + 0.3;
    const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * len), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let n = 0; n < data.length; n++) data[n] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 3;
    const ts = t0 + sweepAtMs / 1000;
    bp.frequency.setValueAtTime(2200, ts);
    bp.frequency.exponentialRampToValueAtTime(7500, ts + len);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0, ts);
    ng.gain.linearRampToValueAtTime(0.045, ts + len * 0.45);
    ng.gain.linearRampToValueAtTime(0, ts + len);
    noise.connect(bp).connect(ng).connect(out);
    noise.start(ts);
    noise.stop(ts + len + 0.05);
    // A quiet high sparkle as the light passes the middle.
    bell(ts + len * 0.4, 2093, 0.03);
    bell(ts + len * 0.4 + 0.07, 2637, 0.025);
    bell(ts + len * 0.4 + 0.14, 3136, 0.02);
  }

  /** Level complete. */
  win() {
    this.duckMusic(3.2, 0.35);
    if (this.play("win", { minGapMs: 1000 })) return;
    this.arp([392, 523, 659, 784, 988], 120, 0.6, 0.14);
  }

  /** Level failed — comforting, not harsh. */
  lose() {
    this.duckMusic(2.6, 0.35);
    if (this.play("lose", { minGapMs: 1000 })) return;
    this.arp([392, 330, 277, 220], 160, 0.55, 0.12);
  }

  /* -------- Background music -------- */

  /** Briefly lower the music so a cue can be heard, then bring it back. */
  private duckMusic(durationSec: number, to: number) {
    if (!this.music || this.music.paused) return;
    this.duckFactor = to;
    this.applyMusicVolume();
    window.setTimeout(() => {
      this.duckFactor = 1;
      this.applyMusicVolume();
    }, durationSec * 1000);
  }

  private applyMusicVolume() {
    if (this.music) this.music.volume = Math.max(0, Math.min(1, this.musicVol * this.duckFactor));
  }

  /** Move the music volume toward `target` over `seconds`, then call `done`. */
  private fadeMusic(target: number, seconds: number, done?: () => void) {
    if (this.fadeTimer != null) clearInterval(this.fadeTimer);
    this.musicTarget = target;
    const stepMs = 50;
    this.fadeSpeed = Math.max(0.001, (Math.abs(target - this.musicVol) * stepMs) / (seconds * 1000));
    this.fadeTimer = window.setInterval(() => {
      const d = this.musicTarget - this.musicVol;
      if (Math.abs(d) <= this.fadeSpeed) {
        this.musicVol = this.musicTarget;
        this.applyMusicVolume();
        if (this.fadeTimer != null) clearInterval(this.fadeTimer);
        this.fadeTimer = null;
        done?.();
        return;
      }
      this.musicVol += Math.sign(d) * this.fadeSpeed;
      this.applyMusicVolume();
    }, stepMs);
  }

  private loadTrack() {
    const el = this.music ?? new Audio();
    if (!this.music) {
      el.preload = "auto";
      // A new player starts at full volume; the fade-in only begins once it
      // plays, so on a phone the first tap gave a loud burst. Start silent.
      el.volume = 0;
      el.addEventListener("timeupdate", () => {
        // Fade out near the end, then start the track again.
        if (!el.duration || !isFinite(el.duration)) return;
        if (el.duration - el.currentTime < MUSIC_FADE_OUT && this.musicTarget > 0 && this.musicWanted) {
          this.fadeMusic(0, Math.max(0.5, el.duration - el.currentTime - 0.2));
        }
      });
      el.addEventListener("ended", () => {
        if (!this.musicWanted) return;
        el.currentTime = 0;
        el.play().catch(() => {});
        this.fadeMusic(this.musicLevel(), MUSIC_FADE_IN);
      });
      this.music = el;
    }
    el.src = BASE + MUSIC_TRACKS[this.track].file;
  }

  startMusic() {
    if (!this.musicOn) return;
    this.ensure();
    this.musicWanted = true;
    if (!this.music) this.loadTrack();
    const el = this.music!;
    if (this.switching || (!el.paused && this.musicTarget === this.musicLevel())) return;
    // Start from the current (faded) volume, never the player's own level.
    this.applyMusicVolume();
    el.play().then(
      () => {
        if (!this.switching) this.fadeMusic(this.musicLevel(), MUSIC_FADE_IN);
      },
      () => {
        /* not allowed yet — App retries on the first tap */
      },
    );
  }

  stopMusic() {
    this.musicWanted = false;
    this.switching = false;
    const el = this.music;
    if (!el || el.paused) return;
    this.fadeMusic(0, 0.8, () => {
      if (!this.musicWanted) el.pause();
    });
  }
}

export const audio = new AudioEngine();

function clamp01(v: number) {
  return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : DEFAULT_VOLUME;
}
