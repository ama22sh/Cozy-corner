import express, { Router, type IRouter } from "express";
import rateLimit from "express-rate-limit";
import { and, eq, sql } from "drizzle-orm";
import { authTokensTable, db, playersTable, savesTable } from "@workspace/db";
import { createGuest, requirePlayer } from "../lib/auth";
import { MAX_SAVE_BYTES, putSaveSchema } from "../lib/saveData";
import { checkSave } from "../lib/saveChecks";

const router: IRouter = Router();

/**
 * New guests per IP address. High because a mobile network can put hundreds of
 * phones behind one address, and every new install starts as a guest; it still
 * stops a bot creating players in bulk.
 */
const guestLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 300,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many new players from this network. Please try again later." },
});

/** POST /api/auth/guest — creates a guest player. The token is shown only this once. */
router.post("/auth/guest", guestLimit, async (_req, res) => {
  const guest = await createGuest();
  res.status(201).json(guest);
});

/** POST /api/auth/logout — this device's token stops working. */
router.post("/auth/logout", requirePlayer, async (_req, res) => {
  await db
    .update(authTokensTable)
    .set({ revokedAt: new Date() })
    .where(eq(authTokensTable.id, res.locals.tokenId as string));
  res.status(204).end();
});

/**
 * DELETE /api/me — deletes the player and everything stored for them
 * (tokens and cloud save). Google Play requires apps with accounts to offer this.
 */
router.delete("/me", requirePlayer, async (req, res) => {
  await db.delete(playersTable).where(eq(playersTable.id, res.locals.playerId as string));
  req.log.info({ playerId: res.locals.playerId }, "player deleted their account");
  res.status(204).end();
});

/** GET /api/save — the cloud save, or version 0 with no data when there is none yet. */
router.get("/save", requirePlayer, async (_req, res) => {
  const [s] = await db.select().from(savesTable).where(eq(savesTable.playerId, res.locals.playerId as string));
  res.set("Cache-Control", "no-store").json(
    s ? { data: s.data, version: s.version, updatedAt: s.updatedAt } : { data: null, version: 0, updatedAt: null },
  );
});

/**
 * PUT /api/save — { data, baseVersion }. Saves only if the cloud save is still
 * at baseVersion; otherwise answers 409 with the newer cloud save, so the game
 * can merge the two instead of one device overwriting the other.
 */
// Signed-in check first, so a stranger cannot make the server read a large body.
router.put("/save", requirePlayer, express.json({ limit: MAX_SAVE_BYTES }), async (req, res) => {
  const parsed = putSaveSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "The save is not valid.", issues: parsed.error.issues.map((i) => i.message) });
    return;
  }
  const { data, baseVersion } = parsed.data;
  const playerId = res.locals.playerId as string;

  // Refuse numbers the game can't produce (lib/saveChecks.ts). Growth is
  // measured against the save this one replaces.
  const [previous] =
    baseVersion === 0
      ? []
      : await db
          .select({ data: savesTable.data, updatedAt: savesTable.updatedAt })
          .from(savesTable)
          .where(and(eq(savesTable.playerId, playerId), eq(savesTable.version, baseVersion)));
  const check = checkSave(data, previous ?? null);
  if (!check.ok) {
    req.log.warn({ playerId, rule: check.rule }, "save refused by plausibility check");
    res.status(422).json({ error: check.message, rule: check.rule });
    return;
  }

  // One atomic statement each way, so two saves arriving at once cannot both win.
  const saved =
    baseVersion === 0
      ? await db
          .insert(savesTable)
          .values({ playerId, data, version: 1 })
          .onConflictDoNothing()
          .returning({ version: savesTable.version, updatedAt: savesTable.updatedAt })
      : await db
          .update(savesTable)
          .set({ data, version: sql`${savesTable.version} + 1`, updatedAt: new Date() })
          .where(and(eq(savesTable.playerId, playerId), eq(savesTable.version, baseVersion)))
          .returning({ version: savesTable.version, updatedAt: savesTable.updatedAt });

  if (saved[0]) {
    res.json(saved[0]);
    return;
  }
  const [current] = await db.select().from(savesTable).where(eq(savesTable.playerId, playerId));
  res.status(409).json({
    error: "The cloud save changed on another device.",
    current: current
      ? { data: current.data, version: current.version, updatedAt: current.updatedAt }
      : { data: null, version: 0, updatedAt: null },
  });
});

export default router;
