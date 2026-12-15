import { type ComponentType, type Ref, useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, BackHandler, Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import Constants from "expo-constants";
import * as ScreenOrientation from "expo-screen-orientation";
import { NavigationBar } from "expo-navigation-bar";
import { WebView } from "react-native-webview";
import { askNotify, NOTIFY_READY, scheduleNotify } from "./notify";
import { BILLING_READY, billingBuy, billingDone, billingHello } from "./billing";
import { ADS_READY, GameAdBook, openAdInspector, showAd, showAdPrivacyOptions, startAds, type AdBookRect } from "./ads";
import type {
  AndroidWebViewProps,
  IOSWebViewProps,
  WebViewNavigation,
} from "react-native-webview/lib/WebViewTypes";

/** The commands we use on the native WebView. */
type WebViewHandle = { goBack(): void; injectJavaScript(script: string): void };
/**
 * The package's top-level type is a plain component without `ref` and with
 * either-platform props; the real component takes both (each platform ignores
 * the other's props) and forwards a ref.
 */
const GameWebView = WebView as unknown as ComponentType<
  IOSWebViewProps & AndroidWebViewProps & { ref?: Ref<WebViewHandle> }
>;

/**
 * Cozy Corner on a phone: the web game (artifacts/book-stacker) running full
 * screen in a WebView, locked to landscape.
 *
 * - Installed APK (release build): the game is packed inside the app
 *   (`npm run sync-game` + plugins/withGameAssets.js) and opened from its
 *   files — no computer or internet needed.
 * - Expo Go / development: the game is served by your computer (port 5173),
 *   reached on the same machine that serves this Expo app, so edits show up
 *   without rebuilding.
 * To point somewhere else (e.g. a deployed build), set EXPO_PUBLIC_GAME_URL.
 */
const GAME_PORT = 5173;
const PACKED_GAME = "file:///android_asset/web/index.html";
/** True when the game is opened from the files packed in the APK. */
const USE_PACKED = !__DEV__ && Platform.OS === "android" && !process.env.EXPO_PUBLIC_GAME_URL;

function gameUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_GAME_URL;
  if (fromEnv) return fromEnv;
  if (USE_PACKED) return PACKED_GAME;
  // e.g. "192.168.1.12:8081" — the computer running `expo start`.
  const hostUri = Constants.expoConfig?.hostUri ?? "";
  const host = hostUri.split(":")[0];
  return `http://${host || "localhost"}:${GAME_PORT}/`;
}

/* ───────────── Sign in with Google (native) ─────────────
 * The game asks for it with postMessage({ type: "google-signin", id }); we open
 * Google's account picker and answer with the ID token, which the game sends
 * to our server (artifacts/api-server/src/lib/google.ts checks it).
 * Needs a real build (not Expo Go) and extra.googleWebClientId in app.json:
 * the Web OAuth client's id. Without either, the game hides the button.
 */
type GoogleModule = typeof import("@react-native-google-signin/google-signin");
const GOOGLE: GoogleModule | null = (() => {
  try {
    // Fails in Expo Go, which doesn't include this native module.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("@react-native-google-signin/google-signin") as GoogleModule;
  } catch {
    return null;
  }
})();
const WEB_CLIENT_ID = (Constants.expoConfig?.extra?.googleWebClientId as string | undefined) ?? "";
const GOOGLE_READY = !!GOOGLE && WEB_CLIENT_ID.endsWith(".apps.googleusercontent.com");
let googleConfigured = false;

/**
 * Test builds (eas.json "preview" sets EXPO_PUBLIC_TEST_ADS): the game's WebView
 * can be inspected from a computer (chrome://inspect over USB), and the steps
 * below are written to its console, since some phones (Honor) hide app logs.
 */
const TEST_BUILD = __DEV__ || process.env.EXPO_PUBLIC_TEST_ADS === "1";
let traceTo: ((line: string) => void) | null = null;
const trace = (line: string) => {
  if (TEST_BUILD) traceTo?.(line);
};

type GoogleAnswer = { id: string; idToken?: string; cancelled?: boolean; error?: string; ack?: boolean };

/** Rejects with `step` in the message if `p` hasn't settled after `ms`. */
class StepTimeout extends Error {}
function withTimeout<T>(p: Promise<T>, ms: number, step: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new StepTimeout(step)), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });
}

async function googleSignIn(id: string): Promise<GoogleAnswer> {
  if (!GOOGLE || !GOOGLE_READY) return { id, error: "Google sign-in isn't available in this version." };
  const { GoogleSignin, isErrorWithCode, isSuccessResponse, statusCodes } = GOOGLE;
  try {
    if (!googleConfigured) {
      trace("google: configure");
      GoogleSignin.configure({ webClientId: WEB_CLIENT_ID });
      googleConfigured = true;
    }
    trace("google: checking Play services");
    await withTimeout(GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true }), 15_000, "checking Google Play services");
    trace("google: opening the account picker");
    // Generous: the player may take a while to pick an account.
    const r = await withTimeout(GoogleSignin.signIn(), 90_000, "opening the Google account picker");
    trace(`google: picker closed (${r.type})`);
    if (!isSuccessResponse(r)) return { id, cancelled: true };
    if (!r.data.idToken) return { id, error: "Google didn't send a sign-in token. Please try again." };
    return { id, idToken: r.data.idToken };
  } catch (e) {
    if (e instanceof StepTimeout) {
      trace(`google: timed out while ${e.message}`);
      return { id, error: `Google sign-in got stuck while ${e.message}. Please try again.` };
    }
    const code = isErrorWithCode(e) ? String(e.code) : "";
    if (__DEV__) console.warn("[google]", code, e);
    trace(`google: failed, code ${code || "none"}: ${e instanceof Error ? e.message : String(e)}`);
    if (code === statusCodes.IN_PROGRESS) return { id, error: "Google sign-in is already open." };
    if (code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) return { id, error: "This phone needs Google Play services for Google sign-in." };
    // DEVELOPER_ERROR: this build's signing key (SHA-1) isn't registered in Google Cloud.
    if (code === "DEVELOPER_ERROR" || code === "10") return { id, error: "Google sign-in isn't set up for this version of the app yet." };
    return { id, error: "Google sign-in didn't work. Please try again." };
  }
}

/** Store links the game may open (update prompts). Anything else is ignored. */
const OPENABLE = /^(https:\/\/play\.google\.com\/|market:\/\/)/;

const BG = "#1c120c";
const INK = "#f5e6c8";

export default function App() {
  const [url] = useState(gameUrl);
  const web = useRef<WebViewHandle>(null);
  useEffect(() => {
    traceTo = (line) => web.current?.injectJavaScript(`console.info(${JSON.stringify(`[native] ${line}`)});true;`);
    return () => {
      traceTo = null;
    };
  }, []);
  const canGoBack = useRef(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  /** The home room's ad book: on the room or not, its pages' spot (null: hidden), and the screen size to place it. */
  const [adBook, setAdBook] = useState<{ room: boolean; rect: AdBookRect | null; skew: { x: number; y: number } }>({
    room: false,
    rect: null,
    skew: { x: 0, y: 0 },
  });
  const [size, setSize] = useState({ width: 0, height: 0 });

  // Ads: Google's consent form (where needed) and the SDK, once at launch.
  useEffect(() => {
    void startAds();
  }, []);

  // Landscape only (app.json says so too; this also covers Expo Go).
  useEffect(() => {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(() => {});
  }, []);

  // Android back button walks back through the game's pages first.
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (canGoBack.current) {
        web.current?.goBack();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, []);

  /** Requests from the game; only from our own game page. */
  const onMessage = useCallback(
    (e: { nativeEvent: { data: string; url: string } }) => {
      const { data, url: from } = e.nativeEvent;
      let msg: { type?: string; id?: string; url?: string; kind?: string; rect?: AdBookRect | null; room?: boolean; skew?: { x?: unknown; y?: unknown } } | null = null;
      try {
        msg = JSON.parse(data);
      } catch {
        // Testing aid: the game posts a short performance summary every few
        // seconds; print it so it shows up in the `expo start` terminal.
        if (__DEV__) console.log("[game]", data);
        return;
      }
      if (!msg || typeof msg.type !== "string") return;
      // Testing aid: the game's performance summary, printed in the `expo start` terminal.
      if (msg.type === "perf") {
        if (__DEV__) console.log("[perf]", data);
        return;
      }
      if (msg.type !== "ad-book") trace(`message "${msg.type}" from ${from}`);
      // The packed game (file:///android_asset/…) has no web origin, so the
      // WebView reports where its messages come from as "null". Only our own
      // packed pages can load in it (onNav), so that's ours too.
      const fromPacked = USE_PACKED && (from === "null" || from.startsWith("file:///android_asset/web/"));
      if (!fromPacked && !from.startsWith(url.replace(/index\.html$/, "").replace(/#.*$/, ""))) {
        trace(`ignored: not from ${url}`);
        return;
      }
      const answer = (detail: unknown) =>
        web.current?.injectJavaScript(
          `window.dispatchEvent(new CustomEvent("cozy-native",{detail:${JSON.stringify(detail)}}));true;`,
        );
      if (msg.type === "google-signin" && typeof msg.id === "string") {
        // Tell the game straight away that the request arrived.
        answer({ id: msg.id, ack: true });
        void googleSignIn(msg.id).then(answer);
      } else if (msg.type === "google-signout") {
        if (GOOGLE && googleConfigured) void GOOGLE.GoogleSignin.signOut().catch(() => {});
      } else if (msg.type === "ad-show" && typeof msg.id === "string" && (msg.kind === "rewarded" || msg.kind === "interstitial")) {
        const id = msg.id;
        void showAd(msg.kind).then((ad) => answer({ id, ad }));
      } else if (msg.type === "ad-book") {
        const r = msg.rect;
        const ok = !!r && [r.x, r.y, r.w, r.h, r.vw, r.vh].every((n) => typeof n === "number" && Number.isFinite(n));
        const deg = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= 45 ? v : 0);
        setAdBook({ room: msg.room === true, rect: ok ? r! : null, skew: { x: deg(msg.skew?.x), y: deg(msg.skew?.y) } });
      } else if (msg.type === "ad-privacy" && typeof msg.id === "string") {
        const id = msg.id;
        void showAdPrivacyOptions().then((privacy) => answer({ id, privacy }));
      } else if (msg.type === "billing-hello") {
        void billingHello((e) => answer(e));
      } else if (msg.type === "billing-buy" && typeof msg.id === "string" && typeof (msg as { productId?: unknown }).productId === "string") {
        const id = msg.id;
        void billingBuy((msg as { productId: string }).productId).then((buy) => answer({ id, buy }));
      } else if (msg.type === "billing-done" && typeof (msg as { token?: unknown }).token === "string") {
        void billingDone((msg as { token: string }).token);
      } else if (msg.type === "notify-schedule") {
        void scheduleNotify((msg as { items?: unknown }).items);
      } else if (msg.type === "notify-ask" && typeof msg.id === "string") {
        const id = msg.id;
        void askNotify().then((notify) => answer({ id, notify }));
      } else if (msg.type === "ad-inspector" && typeof msg.id === "string") {
        const id = msg.id;
        void openAdInspector().then((inspector) => answer({ id, inspector }));
      } else if (msg.type === "open-url" && typeof msg.url === "string" && OPENABLE.test(msg.url)) {
        void Linking.openURL(msg.url).catch(() => {});
      }
    },
    [url],
  );

  /**
   * The packed app shows only its own game files. Any other page (a link the
   * game didn't route through "open-url") stays out of the WebView, so a
   * message reported as coming from "null" can only be the game (onMessage).
   */
  const onShouldStart = useCallback(
    (req: { url: string }) => !USE_PACKED || req.url.startsWith("file:///android_asset/web/") || req.url === "about:blank",
    [],
  );

  const onNav = useCallback((nav: WebViewNavigation) => {
    canGoBack.current = nav.canGoBack;
  }, []);

  const retry = () => {
    setFailed(null);
    setLoading(true);
    setAttempt((n) => n + 1);
  };

  return (
    <View style={styles.root} onLayout={(e) => setSize(e.nativeEvent.layout)}>
      <StatusBar hidden />
      <NavigationBar hidden />
      {failed ? (
        <View style={styles.center}>
          <Text style={styles.title}>Can’t reach the game</Text>
          <Text style={styles.body}>
            Make sure the game’s dev server is running on your computer and your phone is on the same
            Wi-Fi.
          </Text>
          <Text style={styles.mono}>{url}</Text>
          <Text style={styles.small}>{failed}</Text>
          <Pressable style={styles.button} onPress={retry}>
            <Text style={styles.buttonText}>Try again</Text>
          </Pressable>
        </View>
      ) : (
        <GameWebView
          key={attempt}
          ref={web}
          source={{ uri: url }}
          style={styles.web}
          containerStyle={styles.web}
          // Honour the page's <meta name="viewport"> so it can scale itself
          // to fit the screen (see book-stacker/src/lib/appScale.ts).
          scalesPageToFit
          setBuiltInZoomControls={false}
          setDisplayZoomControls={false}
          textZoom={100}
          bounces={false}
          overScrollMode="never"
          scrollEnabled
          javaScriptEnabled
          domStorageEnabled
          // The packed game is opened from file:///android_asset/… and loads
          // its pictures from files next to it.
          originWhitelist={["*"]}
          allowFileAccess={USE_PACKED}
          allowFileAccessFromFileURLs={USE_PACKED}
          mediaPlaybackRequiresUserAction={false}
          allowsInlineMediaPlayback
          allowsBackForwardNavigationGestures={false}
          pullToRefreshEnabled={false}
          setSupportMultipleWindows={false}
          webviewDebuggingEnabled={TEST_BUILD}
          onNavigationStateChange={onNav}
          onShouldStartLoadWithRequest={onShouldStart}
          // Tells the game what this app can do before its code runs.
          injectedJavaScriptBeforeContentLoaded={`window.__cozyNative=${JSON.stringify({ google: GOOGLE_READY, ads: ADS_READY, notify: NOTIFY_READY, billing: BILLING_READY })};true;`}
          onMessage={onMessage}
          onLoadEnd={() => setLoading(false)}
          onError={(e) => setFailed(e.nativeEvent.description || "Network error")}
          onHttpError={(e) => setFailed(`HTTP ${e.nativeEvent.statusCode}`)}
        />
      )}
      {loading && !failed && (
        <View style={[StyleSheet.absoluteFill, styles.center]} pointerEvents="none">
          <ActivityIndicator color={INK} size="large" />
          <Text style={[styles.small, { marginTop: 12 }]}>Opening Cozy Corner…</Text>
        </View>
      )}
      {!failed && <GameAdBook rect={adBook.rect} room={adBook.room} skew={adBook.skew} width={size.width} height={size.height} />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  web: { flex: 1, backgroundColor: BG },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, backgroundColor: BG },
  title: { color: INK, fontSize: 22, fontWeight: "600", marginBottom: 8 },
  body: { color: INK, opacity: 0.85, fontSize: 14, textAlign: "center", maxWidth: 520 },
  mono: { color: "#e2a65a", fontSize: 14, marginTop: 10, fontFamily: "monospace" },
  small: { color: INK, opacity: 0.6, fontSize: 12, marginTop: 6 },
  button: { marginTop: 16, backgroundColor: "#7a3b1d", paddingHorizontal: 22, paddingVertical: 10, borderRadius: 8 },
  buttonText: { color: INK, fontSize: 15, fontWeight: "600" },
});
