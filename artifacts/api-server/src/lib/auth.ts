/**
 * Guest sign-in tokens.
 *
 * A token is 32 random bytes, sent by the game as `Authorization: Bearer <token>`.
 * Only its SHA-256 hash is stored, so the database never holds a working login.
 * Header tokens (not cookies) are used because the Android app runs the game
 * from file://, where cookies do not work.
 */
import { createHash, randomBytes } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { and, eq, isNull, ne } from "drizzle-orm";
import { authTokensTable, db, playersTable } from "@workspace/db";

const TOKEN_PREFIX = "cc_";
/** last_used_at / last_seen_at are refreshed at most this often, to avoid a write per request. */
const TOUCH_EVERY_MS = 60 * 60 * 1000;

export function newToken(): string {
  return TOKEN_PREFIX + randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** A new login token for an existing player (after signing in). */
export async function issueToken(playerId: string): Promise<string> {
  const token = newToken();
  await db.insert(authTokensTable).values({ playerId, tokenHash: hashToken(token) });
  return token;
}

/** Signs the player out everywhere (after a password change or reset), optionally keeping one token. */
export async function revokeTokens(playerId: string, keepTokenId?: string): Promise<void> {
  await db
    .update(authTokensTable)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(authTokensTable.playerId, playerId),
        isNull(authTokensTable.revokedAt),
        ...(keepTokenId ? [ne(authTokensTable.id, keepTokenId)] : []),
      ),
    );
}

/** Creates a guest player and its first token. */
export async function createGuest(): Promise<{ playerId: string; token: string }> {
  const token = newToken();
  const playerId = await db.transaction(async (tx) => {
    const [player] = await tx.insert(playersTable).values({}).returning({ id: playersTable.id });
    await tx.insert(authTokensTable).values({ playerId: player!.id, tokenHash: hashToken(token) });
    return player!.id;
  });
  return { playerId, token };
}

function bearer(req: Request): string | null {
  const h = req.headers.authorization;
  if (!h?.startsWith("Bearer ")) return null;
  const token = h.slice(7).trim();
  // Reject anything that is not shaped like one of our tokens before touching the database.
  return token.startsWith(TOKEN_PREFIX) && token.length < 100 ? token : null;
}

/**
 * A rate-limit key for the request's token (its hash), or null without one.
 * Lets limits count per player instead of per IP: many phones on a mobile
 * network share one IP address.
 */
export function tokenKey(req: Request): string | null {
  const token = bearer(req);
  return token ? `t:${hashToken(token)}` : null;
}

/** Sets res.locals.playerId and res.locals.tokenId, or answers 401. */
export async function requirePlayer(req: Request, res: Response, next: NextFunction) {
  const token = bearer(req);
  if (!token) {
    res.status(401).json({ error: "Sign-in required." });
    return;
  }
  const [row] = await db
    .select({ id: authTokensTable.id, playerId: authTokensTable.playerId, lastUsedAt: authTokensTable.lastUsedAt })
    .from(authTokensTable)
    .where(and(eq(authTokensTable.tokenHash, hashToken(token)), isNull(authTokensTable.revokedAt)))
    .limit(1);
  if (!row) {
    res.status(401).json({ error: "Your sign-in has expired. Please sign in again." });
    return;
  }
  res.locals.playerId = row.playerId;
  res.locals.tokenId = row.id;

  if (Date.now() - row.lastUsedAt.getTime() > TOUCH_EVERY_MS) {
    const now = new Date();
    // Not awaited: bookkeeping must never slow down or fail the request.
    Promise.all([
      db.update(authTokensTable).set({ lastUsedAt: now }).where(eq(authTokensTable.id, row.id)),
      db.update(playersTable).set({ lastSeenAt: now }).where(eq(playersTable.id, row.playerId)),
    ]).catch((err) => req.log.warn({ err }, "could not update last-seen"));
  }
  next();
}
