import { Level } from "./types";
import { cabinetLevels } from "./cabinetLevels";

/**
 * Levels as played: the 80 generated cabinet levels (see cabinetLevels.ts).
 * The old hand-made levels 81–100 were retired.
 */
export const levels: Level[] = cabinetLevels;
