/**
 * Local notifications (expo-notifications): set up on the phone, no server.
 *
 * The game decides what to send and when (artifacts/book-stacker/src/lib/notify.ts)
 * and gives the whole list each time the player leaves the app:
 *   postMessage({ type: "notify-schedule", items: [{ at, title, body }] })
 * Each list replaces the one before, and coming back to the game clears it
 * (items: []), so a notification only ever reaches someone who is away.
 *   postMessage({ type: "notify-ask", id }) asks Android's permission
 *   (Android 13+), answered with { id, notify: "granted" | "denied" }.
 */
import { Platform } from "react-native";

type NotifModule = typeof import("expo-notifications");
const N: NotifModule | null = (() => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("expo-notifications") as NotifModule;
  } catch {
    return null;
  }
})();

export const NOTIFY_READY = !!N;

const CHANNEL = "reminders";
let ready: Promise<void> | null = null;

function setUp(): Promise<void> {
  if (!N) return Promise.resolve();
  ready ??= (async () => {
    // A notification that arrives while the game is open isn't shown (the game is right there).
    N.setNotificationHandler({
      handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false }),
    });
    if (Platform.OS === "android") {
      await N.setNotificationChannelAsync(CHANNEL, {
        name: "Reminders",
        description: "Lives refilled, your unfinished level, and your daily streak",
        importance: N.AndroidImportance.DEFAULT,
      });
    }
  })().catch(() => {});
  return ready;
}

/** Asks for permission to notify (Android 13+ shows a prompt once). */
export async function askNotify(): Promise<"granted" | "denied"> {
  if (!N) return "denied";
  await setUp();
  try {
    const now = await N.getPermissionsAsync();
    if (now.granted) return "granted";
    if (!now.canAskAgain) return "denied";
    return (await N.requestPermissionsAsync()).granted ? "granted" : "denied";
  } catch {
    return "denied";
  }
}

export type NotifyItem = { at: number; title: string; body: string };

const MAX_ITEMS = 8;
const MAX_AHEAD_MS = 14 * 24 * 60 * 60 * 1000;

/** Replaces every scheduled notification with `items` (only future ones, within two weeks). */
export async function scheduleNotify(items: unknown): Promise<void> {
  if (!N) return;
  await setUp();
  try {
    await N.cancelAllScheduledNotificationsAsync();
    if (!Array.isArray(items) || !items.length) return;
    if (!(await N.getPermissionsAsync()).granted) return;
    const now = Date.now();
    const ok = items
      .filter(
        (i): i is NotifyItem =>
          !!i &&
          typeof i.at === "number" &&
          i.at > now + 30_000 &&
          i.at < now + MAX_AHEAD_MS &&
          typeof i.title === "string" &&
          typeof i.body === "string",
      )
      .slice(0, MAX_ITEMS);
    for (const i of ok) {
      await N.scheduleNotificationAsync({
        content: { title: i.title.slice(0, 80), body: i.body.slice(0, 200) },
        trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: new Date(i.at), channelId: CHANNEL },
      });
    }
  } catch (e) {
    if (__DEV__) console.warn("[notify]", e);
  }
}
