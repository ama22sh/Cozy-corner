import { Level } from "./types";
import data from "./cabinetLevels.data.json";

/**
 * Levels as played: the 80 generated cabinet levels, made once ahead of time
 * by `pnpm run levels` (see cabinetLevels.ts) rather than on each device:
 * building them on the phone froze the first launch for several seconds.
 * The old hand-made levels 81–100 were retired.
 */
export const levels: Level[] = data as unknown as Level[];

// Devices used to keep their own generated copy (about 600 KB); free it.
try {
  globalThis.localStorage?.removeItem("cabinetLevels:layers-v4");
} catch {
  /* storage blocked */
}
