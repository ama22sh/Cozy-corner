/**
 * What a cloud save may contain: the game's own saved keys (exactly as the
 * game stores them on the device), nothing else. Anything outside these
 * names or limits is refused.
 */
import { z } from "zod/v4";

/** Player data the game keeps: progress, coins, lives, rewards, decorations, reading places… */
export const SAVE_KEY = /^(book-stacker-[a-z0-9-]{1,48}|book-pos-\d{1,9}|cozy-lamp-on)$/;
/** Developer-only keys that look like player data but must stay on the device. */
const DEVICE_ONLY = new Set(["book-stacker-shelf-zone-v2", "book-stacker-show-zones"]);

export const MAX_KEYS = 400;
export const MAX_VALUE_CHARS = 200_000;
/** Matches express.json's limit for this route, with room for the envelope. */
export const MAX_SAVE_BYTES = 900_000;

export const saveDataSchema = z
  .record(z.string(), z.string().max(MAX_VALUE_CHARS))
  .refine((d) => Object.keys(d).length <= MAX_KEYS, { message: `At most ${MAX_KEYS} keys.` })
  .refine((d) => Object.keys(d).every((k) => SAVE_KEY.test(k) && !DEVICE_ONLY.has(k)), {
    message: "The save contains a key the game does not use.",
  });

export const putSaveSchema = z.object({
  data: saveDataSchema,
  /** The version this save was based on (0 when the player has no cloud save yet). */
  baseVersion: z.number().int().min(0),
});
