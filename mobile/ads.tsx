/**
 * AdMob ads for the game (Google Mobile Ads).
 *
 * The game asks for an ad with postMessage({ type: "ad-show", id, kind })
 * and gets back { id, ad: "rewarded" | "shown" | "closed" | "unavailable" }:
 *  - rewarded:    the player watched a rewarded ad to the end (give the reward)
 *  - closed:      they closed a rewarded ad early (no reward)
 *  - shown:       a full-screen (interstitial) ad was shown and closed
 *  - unavailable: no ad could be shown (no consent, no fill, offline …)
 * The game decides when ads appear (artifacts/book-stacker/src/lib/ads.ts).
 *
 * Ad unit ids come from app.json extra.admob; until they're set, in development
 * and in "preview" test builds (eas.json), Google's test ads are used. The AdMob app id is in the
 * react-native-google-mobile-ads plugin entry in app.json.
 * Needs a real build (not Expo Go).
 */
import { useEffect, useState } from "react";
import { Image, Text, View } from "react-native";
import Constants from "expo-constants";

type AdsModule = typeof import("react-native-google-mobile-ads");
const ADS: AdsModule | null = (() => {
  try {
    // Fails in Expo Go, which doesn't include this native module.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("react-native-google-mobile-ads") as AdsModule;
  } catch {
    return null;
  }
})();

export const ADS_READY = !!ADS;

export type AdKind = "rewarded" | "interstitial";
type UnitKind = AdKind | "native";
export type AdResult = "rewarded" | "shown" | "closed" | "unavailable";

const CONFIG = (Constants.expoConfig?.extra?.admob ?? {}) as Partial<Record<UnitKind, string>>;

function unitId(kind: UnitKind): string {
  const real = CONFIG[kind] ?? "";
  // Test builds (EAS "preview" profile sets EXPO_PUBLIC_TEST_ADS=1) never show
  // real ads: tapping your own real ads can get the AdMob account banned.
  if (!__DEV__ && process.env.EXPO_PUBLIC_TEST_ADS !== "1" && real.startsWith("ca-app-pub-")) return real;
  return kind === "rewarded" ? ADS!.TestIds.REWARDED : kind === "native" ? ADS!.TestIds.NATIVE : ADS!.TestIds.INTERSTITIAL;
}

/* ───────────── Start-up: consent, then the SDK ───────────── */

let started: Promise<boolean> | null = null;
/** Why ads last failed to start (for the Ad Inspector button in Settings › Testing). */
let startProblem = "";

/**
 * Asks for consent where the law needs it (EEA, UK, Switzerland: Google's
 * form), then starts the SDK. Resolves to whether ads may be requested.
 */
export function startAds(): Promise<boolean> {
  if (!ADS) return Promise.resolve(false);
  started ??= (async () => {
    const { default: mobileAds, AdsConsent, MaxAdContentRating } = ADS;
    try {
      await AdsConsent.gatherConsent();
    } catch (e) {
      // Google says to still try ads when consent gathering fails.
      if (__DEV__) console.warn("[ads] consent", e);
    }
    let canRequest = true;
    try {
      canRequest = (await AdsConsent.getConsentInfo()).canRequestAds;
    } catch {
      /* keep trying ads */
    }
    if (!canRequest) {
      startProblem = "Google's consent check says ads may not be requested on this device (ad privacy choices).";
      return false;
    }
    await mobileAds().setRequestConfiguration({
      // Play Store audience is 13+ (no in-game age question), so Teen-rated, not child-directed.
      maxAdContentRating: MaxAdContentRating.T,
      tagForChildDirectedTreatment: false,
      tagForUnderAgeOfConsent: false,
    });
    await mobileAds().initialize();
    load("rewarded");
    load("interstitial");
    startProblem = "";
    return true;
  })().catch((e) => {
    if (__DEV__) console.warn("[ads] start", e);
    startProblem = `The ads system failed to start: ${e instanceof Error ? e.message : String(e)}`;
    return false;
  });
  const mine = started;
  // Try again next time if ads couldn't start (no consent yet, offline …).
  void mine.then((ok) => {
    if (!ok && started === mine) started = null;
  });
  return mine;
}

/* ───────────── Loading and showing ───────────── */

type AnyAd = {
  load(): void;
  show(): Promise<void>;
  addAdEventListener(type: string, listener: (payload?: unknown) => void): () => void;
};
type Slot = { ad: AnyAd; state: "loading" | "ready" | "failed"; ready: Promise<boolean> };

const slots: Partial<Record<AdKind, Slot>> = {};

function load(kind: AdKind): Slot {
  const { RewardedAd, InterstitialAd, RewardedAdEventType, AdEventType } = ADS!;
  const ad = (
    kind === "rewarded"
      ? RewardedAd.createForAdRequest(unitId(kind))
      : InterstitialAd.createForAdRequest(unitId(kind))
  ) as unknown as AnyAd;
  const slot: Slot = { ad, state: "loading", ready: Promise.resolve(false) };
  slot.ready = new Promise<boolean>((resolve) => {
    const offs = [
      ad.addAdEventListener(kind === "rewarded" ? RewardedAdEventType.LOADED : AdEventType.LOADED, () => {
        offs.forEach((off) => off());
        slot.state = "ready";
        resolve(true);
      }),
      ad.addAdEventListener(AdEventType.ERROR, (e) => {
        offs.forEach((off) => off());
        slot.state = "failed";
        if (__DEV__) console.warn("[ads] load", kind, e);
        resolve(false);
      }),
    ];
  });
  ad.load();
  slots[kind] = slot;
  return slot;
}

const within = <T,>(p: Promise<T>, ms: number, fallback: T) =>
  Promise.race([p, new Promise<T>((r) => setTimeout(() => r(fallback), ms))]);

/**
 * Shows an ad. A rewarded ad may wait a few seconds to load (the game shows
 * "Loading ad…"); a full-screen ad only shows if it's already loaded, so it
 * never holds the player up.
 */
export async function showAd(kind: AdKind): Promise<AdResult> {
  if (!ADS || !(await startAds())) return "unavailable";
  let slot = slots[kind];
  if (!slot || slot.state === "failed") slot = load(kind);
  const ok = slot.state === "ready" || (kind === "rewarded" && (await within(slot.ready, 8000, false)));
  if (!ok) return "unavailable";

  const { RewardedAdEventType, AdEventType } = ADS;
  const ad = slot.ad;
  delete slots[kind];
  return new Promise<AdResult>((resolve) => {
    let earned = false;
    let finished = false;
    const offs: (() => void)[] = [];
    const done = (r: AdResult) => {
      if (finished) return;
      finished = true;
      offs.forEach((off) => off());
      load(kind); // the next one, ready for later
      resolve(r);
    };
    if (kind === "rewarded") {
      offs.push(ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => (earned = true)));
    }
    offs.push(
      ad.addAdEventListener(AdEventType.CLOSED, () =>
        done(kind === "rewarded" ? (earned ? "rewarded" : "closed") : "shown"),
      ),
      ad.addAdEventListener(AdEventType.ERROR, () => done(earned ? "rewarded" : "unavailable")),
    );
    ad.show().catch(() => done(earned ? "rewarded" : "unavailable"));
  });
}

/* ───────────── Ad Inspector (Settings › Testing) ───────────── */

/**
 * Opens Google's Ad Inspector (works on test devices only), or says why it
 * can't: the answer is shown to the tester as is.
 */
export async function openAdInspector(): Promise<string> {
  if (!ADS) return "This build has no ads module (Expo Go or a web build).";
  if (!(await startAds())) return startProblem || "Ads didn't start on this device.";
  try {
    await ADS.default().openAdInspector();
    return "opened";
  } catch (e) {
    const why = e instanceof Error ? e.message : String(e);
    return `Ads started, but the Ad Inspector didn't open: ${why}. It only opens on a test device: check this phone's advertising ID matches the one in AdMob › Settings › Test devices.`;
  }
}

/* ───────────── Privacy choices (Settings) ───────────── */

export type PrivacyResult = "shown" | "not-needed" | "unavailable";

/** Opens Google's form to change ad consent, where the player's region has one. */
export async function showAdPrivacyOptions(): Promise<PrivacyResult> {
  if (!ADS) return "unavailable";
  const { AdsConsent, AdsConsentPrivacyOptionsRequirementStatus } = ADS;
  try {
    const info = await AdsConsent.requestInfoUpdate();
    if (info.privacyOptionsRequirementStatus !== AdsConsentPrivacyOptionsRequirementStatus.REQUIRED) {
      return "not-needed";
    }
    await AdsConsent.showPrivacyOptionsForm();
    // Their answer may allow or stop ads from now on.
    started = null;
    return "shown";
  } catch (e) {
    if (__DEV__) console.warn("[ads] privacy", e);
    return "unavailable";
  }
}

/* ───────────── The ad book (home room) ───────────── */

/** Where the game wants the ad: the book's blank pages in page pixels, and the page size. */
export type AdBookRect = { x: number; y: number; w: number; h: number; vw: number; vh: number };

const INKC = "#3b2414";

/**
 * A native ad laid out on the open book's pages in the home room. The game
 * sends { type: "ad-book", rect, room } — room: on the home room (keep the
 * ad loaded); rect: where to draw it now (null while a popup covers it).
 */
export function GameAdBook({
  rect,
  room,
  skew,
  width,
  height,
}: {
  rect: AdBookRect | null;
  room: boolean;
  /** Tilt in degrees to lie on the book's slanted pages (skewY, then skewX, around the centre). */
  skew: { x: number; y: number };
  width: number;
  height: number;
}) {
  const [allowed, setAllowed] = useState(false);
  const [ad, setAd] = useState<import("react-native-google-mobile-ads").NativeAd | null>(null);
  useEffect(() => {
    if (!room) return;
    let live = true;
    void startAds().then((ok) => live && setAllowed(ok));
    return () => {
      live = false;
    };
  }, [room]);
  useEffect(() => {
    if (!ADS || !allowed || !room) return;
    const { NativeAd, NativeMediaAspectRatio, NativeAdChoicesPlacement } = ADS;
    let live = true;
    let loaded: import("react-native-google-mobile-ads").NativeAd | null = null;
    NativeAd.createForAdRequest(unitId("native"), {
      aspectRatio: NativeMediaAspectRatio.LANDSCAPE,
      adChoicesPlacement: NativeAdChoicesPlacement.TOP_RIGHT,
      startVideoMuted: true,
    })
      .then((a) => {
        if (!live) return a.destroy();
        loaded = a;
        setAd(a);
      })
      .catch((e) => {
        if (__DEV__) console.warn("[ads] native", e);
      });
    return () => {
      live = false;
      loaded?.destroy();
      setAd(null);
    };
  }, [allowed, room]);

  if (!ADS || !ad || !rect || !width || !rect.vw) return null;
  const { NativeAdView, NativeAsset, NativeAssetType, NativeMediaView } = ADS;
  // Page pixels to screen points.
  const sx = width / rect.vw;
  const sy = height / rect.vh;
  const w = rect.w * sx;
  const h = rect.h * sy;
  // Phones: the pages are small and wide, so a row (picture | title, button).
  // Tablets: picture on top, title and button below.
  const roomy = w >= 170 && h >= 120;
  // Google: a picture/video area (MediaView) under 120x120dp gets no video ads,
  // and the main picture is optional. Too small for that (phones): show the
  // advertiser's icon instead, with the required badge, headline and button.
  const MEDIA_MIN = 120;
  const media = roomy && w >= MEDIA_MIN && h - 40 >= MEDIA_MIN;
  // The ad's own picture is turned back upright so it isn't distorted.
  const upright = [{ skewX: `${-skew.x}deg` }, { skewY: `${-skew.y}deg` }];
  const fs = roomy ? 12 : 10;
  const badge = (
    <Text style={{ alignSelf: "flex-start", backgroundColor: "#c98a2b", color: "#fff", fontSize: 9, fontWeight: "700", paddingHorizontal: 3, borderRadius: 2 }}>Ad</Text>
  );
  const headline = (
    <NativeAsset assetType={NativeAssetType.HEADLINE}>
      <Text numberOfLines={2} style={{ color: INKC, fontSize: fs, lineHeight: fs + 2, fontWeight: "700" }}>
        {ad.headline}
      </Text>
    </NativeAsset>
  );
  const cta = !!ad.callToAction && (
    <NativeAsset assetType={NativeAssetType.CALL_TO_ACTION}>
      <Text
        numberOfLines={1}
        style={{ textAlign: "center", backgroundColor: "#7a4a1e", color: "#fdf3dc", fontSize: fs, fontWeight: "700", paddingVertical: roomy ? 4 : 2, paddingHorizontal: 4, borderRadius: 4, overflow: "hidden" }}
      >
        {ad.callToAction}
      </Text>
    </NativeAsset>
  );
  const icon = !!ad.icon?.url && (
    <NativeAsset assetType={NativeAssetType.ICON}>
      <Image source={{ uri: ad.icon.url }} resizeMode="contain" style={{ height: "100%", aspectRatio: 1, borderRadius: 3, transform: upright }} />
    </NativeAsset>
  );
  return (
    <NativeAdView
      nativeAd={ad}
      style={{
        position: "absolute",
        left: rect.x * sx,
        top: rect.y * sy,
        width: w,
        height: h,
        // No background or border: the book's own page is the ad's outline.
        backgroundColor: "transparent",
        padding: 1,
        gap: 3,
        flexDirection: roomy ? "column" : "row",
        transform: [{ skewY: `${skew.y}deg` }, { skewX: `${skew.x}deg` }],
      }}
    >
      {media ? (
        <>
          <View style={{ flexDirection: "row", gap: 4, paddingRight: 16 }}>
            {badge}
            <View style={{ flex: 1 }}>{headline}</View>
          </View>
          <NativeMediaView resizeMode="cover" style={{ flex: 1, width: "100%", borderRadius: 2, transform: upright }} />
          {cta}
        </>
      ) : (
        <>
          {icon}
          <View style={{ flex: 1, justifyContent: "space-between", paddingRight: 12 }}>
            <View style={{ flexDirection: "row", gap: roomy ? 4 : 3 }}>
              {badge}
              <View style={{ flex: 1 }}>{headline}</View>
            </View>
            {cta}
          </View>
        </>
      )}
    </NativeAdView>
  );
}
