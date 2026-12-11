/**
 * Generates the cabinet levels and saves them for the game to ship with:
 *   pnpm --filter @workspace/book-stacker run levels
 * The output must not change for levels players already have, so only run it
 * after a deliberate change to src/game/cabinetLevels.ts.
 */
import { writeFileSync } from "fs";
import { fileURLToPath } from "url";
import { generateCabinetLevels } from "../src/game/cabinetLevels";

const out = fileURLToPath(new URL("../src/game/cabinetLevels.data.json", import.meta.url));
const levels = generateCabinetLevels();
writeFileSync(out, JSON.stringify(levels));
console.log(`Saved ${levels.length} levels to ${out}`);
