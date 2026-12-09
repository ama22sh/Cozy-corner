/**
 * Six-digit email codes for verifying an address and resetting a password.
 * Stored as an HMAC (keyed with CODE_SECRET), valid 15 minutes, used once,
 * and dead after 5 wrong tries. Sending a new code cancels the older ones.
 */
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { and, desc, eq, gt, isNull } from "drizzle-orm";
import { db, emailCodesTable } from "@workspace/db";

export type CodePurpose = "verify" | "reset";

const TTL_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;

function secret(): string {
  const s = process.env.CODE_SECRET;
  if (s && s.length >= 32) return s;
  if (process.env.NODE_ENV === "production") throw new Error("CODE_SECRET must be set (32+ characters) in production");
  return "development-only-code-secret-not-for-production!!";
}

const hashCode = (code: string) => createHmac("sha256", secret()).update(code).digest("hex");

/** Makes a new code for this player and purpose, cancelling earlier ones. Returns the code to email. */
export async function issueCode(playerId: string, purpose: CodePurpose): Promise<string> {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const now = new Date();
  await db.transaction(async (tx) => {
    await tx
      .update(emailCodesTable)
      .set({ usedAt: now })
      .where(and(eq(emailCodesTable.playerId, playerId), eq(emailCodesTable.purpose, purpose), isNull(emailCodesTable.usedAt)));
    await tx.insert(emailCodesTable).values({
      playerId,
      purpose,
      codeHash: hashCode(code),
      expiresAt: new Date(now.getTime() + TTL_MS),
    });
  });
  return code;
}

/** True (and the code is used up) when the code is right; a wrong guess counts against the code. */
export async function checkCode(playerId: string, purpose: CodePurpose, code: string): Promise<boolean> {
  const [row] = await db
    .select()
    .from(emailCodesTable)
    .where(
      and(
        eq(emailCodesTable.playerId, playerId),
        eq(emailCodesTable.purpose, purpose),
        isNull(emailCodesTable.usedAt),
        gt(emailCodesTable.expiresAt, new Date()),
      ),
    )
    .orderBy(desc(emailCodesTable.createdAt))
    .limit(1);
  if (!row || row.attempts >= MAX_ATTEMPTS) return false;

  const a = Buffer.from(hashCode(code), "hex");
  const b = Buffer.from(row.codeHash, "hex");
  if (a.length === b.length && timingSafeEqual(a, b)) {
    // Only the first of two simultaneous correct submissions wins.
    const used = await db
      .update(emailCodesTable)
      .set({ usedAt: new Date() })
      .where(and(eq(emailCodesTable.id, row.id), isNull(emailCodesTable.usedAt)))
      .returning({ id: emailCodesTable.id });
    return used.length === 1;
  }
  await db
    .update(emailCodesTable)
    .set({ attempts: row.attempts + 1 })
    .where(eq(emailCodesTable.id, row.id));
  return false;
}
