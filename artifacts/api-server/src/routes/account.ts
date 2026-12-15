/**
 * Email + password accounts.
 *
 * A player always exists first (as a guest); creating an account attaches an
 * email and password to that same player, so nothing is moved. Signing in on
 * another device issues a new token for the account's player.
 *
 * Security: passwords hashed with scrypt; wrong email and wrong password give
 * the same answer in the same time; per-IP and per-email limits on guessing;
 * reset codes expire, work once and die after 5 wrong tries; a password
 * change or reset signs out other devices.
 */
import { Router, type IRouter, type Request, type Response } from "express";
import rateLimit from "express-rate-limit";
import { eq } from "drizzle-orm";
import { z } from "zod/v4";
import { db, googleLoginsTable, passwordLoginsTable, playersTable } from "@workspace/db";
import { issueToken, requirePlayer, revokeTokens } from "../lib/auth";
import { burnPasswordCheck, hashPassword, needsRehash, verifyPassword } from "../lib/password";
import { checkCode, issueCode, type CodePurpose } from "../lib/emailCodes";
import { codeEmail, emailEnabled, sendMail } from "../lib/mailer";
import { googleEnabled, verifyGoogleIdToken } from "../lib/google";

const router: IRouter = Router();

/* ───────────── Input rules ───────────── */
const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email({ message: "Enter a valid email address." }));
const password = z
  .string()
  .min(8, { message: "Passwords need at least 8 characters." })
  .max(128, { message: "Passwords can be at most 128 characters." });
const displayName = z
  .string()
  .trim()
  .min(2, { message: "Names need at least 2 characters." })
  .max(24, { message: "Names can be at most 24 characters." })
  .regex(/^[\p{L}\p{N} _.'-]+$/u, { message: "Names can use letters, numbers, spaces and . _ ' -" });
const code = z.string().trim().regex(/^\d{6}$/, { message: "Codes are 6 digits." });

/** Parses the body or answers 400 with the first problem in plain words. */
function parse<T>(schema: z.ZodType<T>, req: Request): { ok: true; data: T } | { ok: false; error: string } {
  const r = schema.safeParse(req.body ?? {});
  return r.success ? { ok: true, data: r.data } : { ok: false, error: r.error.issues[0]?.message ?? "Invalid request." };
}

/* ───────────── Limits on guessing ───────────── */
type KeyFn = (req: Request, res: Response) => string;
const limit = (windowMin: number, max: number, message: string, key?: KeyFn, skipOk = false) =>
  rateLimit({
    windowMs: windowMin * 60 * 1000,
    limit: max,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skipSuccessfulRequests: skipOk,
    message: { error: message },
    ...(key ? { keyGenerator: key } : {}),
  });
const emailKey = (prefix: string) => (req: Request) =>
  `${prefix}:${String((req.body as { email?: unknown })?.email ?? "").trim().toLowerCase()}`;

/** Per signed-in player; use after requirePlayer. */
const playerKey = (prefix: string): KeyFn => (_req, res) => `${prefix}:${String(res.locals.playerId)}`;

/*
 * Per-IP limits are loose: a mobile network can put hundreds of phones behind
 * one address. The tight limits count per player or per email instead.
 */
const tooMany = "Too many tries. Please wait a few minutes and try again.";
const registerIpLimit = limit(60, 150, "Too many new accounts from this network. Please try again later.");
const registerPlayerLimit = limit(60, 10, tooMany, playerKey("register"));
const loginIpLimit = limit(15, 150, tooMany, undefined, true);
const loginEmailLimit = limit(15, 10, tooMany, emailKey("login"), true);
const passwordChangePlayerLimit = limit(15, 10, tooMany, playerKey("pwchange"), true);
const codeSendIpLimit = limit(15, 60, tooMany);
const codeSendPlayerLimit = limit(15, 5, tooMany, playerKey("codesend"));
const forgotEmailLimit = limit(60, 3, tooMany, emailKey("forgot"));
const codeCheckIpLimit = limit(15, 150, tooMany);
const resetEmailLimit = limit(15, 20, tooMany, emailKey("reset"));
const googleIpLimit = limit(15, 200, tooMany);
const googlePlayerLimit = limit(15, 30, tooMany, playerKey("google"));

/* ───────────── Helpers ───────────── */
async function accountOf(playerId: string) {
  const [row] = await db
    .select({
      playerId: playersTable.id,
      displayName: playersTable.displayName,
      createdAt: playersTable.createdAt,
      email: passwordLoginsTable.email,
      emailVerifiedAt: passwordLoginsTable.emailVerifiedAt,
      googleSub: googleLoginsTable.googleSub,
      googleEmail: googleLoginsTable.email,
    })
    .from(playersTable)
    .leftJoin(passwordLoginsTable, eq(passwordLoginsTable.playerId, playersTable.id))
    .leftJoin(googleLoginsTable, eq(googleLoginsTable.playerId, playersTable.id))
    .where(eq(playersTable.id, playerId));
  if (!row) return null;
  return {
    playerId: row.playerId,
    displayName: row.displayName,
    createdAt: row.createdAt,
    isGuest: row.email === null && row.googleSub === null,
    /** The password login's email, or else the Google account's. */
    email: row.email ?? row.googleEmail,
    /** Google addresses are confirmed by Google. */
    emailVerified: row.email !== null ? row.emailVerifiedAt !== null : row.googleEmail !== null,
    hasPassword: row.email !== null,
    google: row.googleSub !== null ? { email: row.googleEmail } : null,
  };
}

async function loginByEmail(addr: string) {
  const [row] = await db.select().from(passwordLoginsTable).where(eq(passwordLoginsTable.email, addr));
  return row ?? null;
}

/** Sends a fresh code. Failures are logged, never shown in detail. */
async function sendCode(req: Request, playerId: string, to: string, purpose: CodePurpose): Promise<boolean> {
  try {
    const c = await issueCode(playerId, purpose);
    await sendMail({ to, ...codeEmail(purpose, c) });
    return true;
  } catch (err) {
    req.log.error({ err, purpose }, "could not send email code");
    return false;
  }
}

const isUniqueViolation = (e: unknown) => {
  const err = e as { code?: string; cause?: { code?: string } };
  return err?.code === "23505" || err?.cause?.code === "23505";
};

/* ───────────── Who am I ───────────── */

/** GET /api/me — the signed-in player, guest or account. */
router.get("/me", requirePlayer, async (_req, res) => {
  const account = await accountOf(res.locals.playerId as string);
  if (!account) {
    res.status(404).json({ error: "Player not found." });
    return;
  }
  res.json(account);
});

/** PATCH /api/me — { displayName }. */
router.patch("/me", requirePlayer, async (req, res) => {
  const p = parse(z.object({ displayName }), req);
  if (!p.ok) return void res.status(400).json({ error: p.error });
  await db
    .update(playersTable)
    .set({ displayName: p.data.displayName })
    .where(eq(playersTable.id, res.locals.playerId as string));
  res.json(await accountOf(res.locals.playerId as string));
});

/* ───────────── Create account / sign in ───────────── */

/**
 * POST /api/auth/register — { email, password, displayName? }. Turns the
 * signed-in guest into an account (same player, so all progress stays).
 */
router.post("/auth/register", registerIpLimit, requirePlayer, registerPlayerLimit, async (req, res) => {
  const p = parse(z.object({ email, password, displayName: displayName.optional() }), req);
  if (!p.ok) return void res.status(400).json({ error: p.error });
  const playerId = res.locals.playerId as string;

  const [existing] = await db.select().from(passwordLoginsTable).where(eq(passwordLoginsTable.playerId, playerId));
  if (existing) return void res.status(409).json({ error: "You already have an account on this device." });

  try {
    await db.insert(passwordLoginsTable).values({
      playerId,
      email: p.data.email,
      passwordHash: await hashPassword(p.data.password),
    });
  } catch (e) {
    if (isUniqueViolation(e)) {
      return void res.status(409).json({ error: "That email already has an account. Sign in instead." });
    }
    throw e;
  }
  if (p.data.displayName) {
    await db.update(playersTable).set({ displayName: p.data.displayName }).where(eq(playersTable.id, playerId));
  }
  const emailSent = emailEnabled() ? await sendCode(req, playerId, p.data.email, "verify") : false;
  res.status(201).json({ account: await accountOf(playerId), emailSent });
});

/**
 * POST /api/auth/login — { email, password } → { playerId, token, account }.
 * The game then decides which progress to keep (this device's or the account's).
 */
router.post("/auth/login", loginIpLimit, loginEmailLimit, async (req, res) => {
  const p = parse(z.object({ email, password: z.string().max(128) }), req);
  const wrong = { error: "That email or password is wrong." };
  if (!p.ok) return void res.status(401).json(wrong);

  const login = await loginByEmail(p.data.email);
  if (!login) {
    await burnPasswordCheck(p.data.password);
    return void res.status(401).json(wrong);
  }
  if (!(await verifyPassword(p.data.password, login.passwordHash))) return void res.status(401).json(wrong);

  if (needsRehash(login.passwordHash)) {
    await db
      .update(passwordLoginsTable)
      .set({ passwordHash: await hashPassword(p.data.password) })
      .where(eq(passwordLoginsTable.playerId, login.playerId));
  }
  const token = await issueToken(login.playerId);
  res.json({ playerId: login.playerId, token, account: await accountOf(login.playerId) });
});

/* ───────────── Sign in with Google ───────────── */

/**
 * POST /api/auth/google — { idToken } from the Android app's
 * Google sign-in.
 *  - A Google account we know: signs in to its player (new token). The game
 *    then decides which progress to keep, as with an email sign-in.
 *  - A new Google account: attached to the signed-in player (guest or email
 *    account), so all progress stays. There is no age limit.
 * Answers { playerId, token (null when it stays the same player), account, created }.
 */
router.post("/auth/google", googleIpLimit, requirePlayer, googlePlayerLimit, async (req, res) => {
  if (!googleEnabled()) return void res.status(503).json({ error: "Google sign-in isn't available yet." });
  const p = parse(z.object({ idToken: z.string().min(10).max(8192) }), req);
  if (!p.ok) return void res.status(400).json({ error: p.error });
  const who = await verifyGoogleIdToken(p.data.idToken);
  if (!who) return void res.status(401).json({ error: "Google sign-in didn't work. Please try again." });
  const caller = res.locals.playerId as string;

  const [known] = await db.select().from(googleLoginsTable).where(eq(googleLoginsTable.googleSub, who.sub));
  if (known) {
    if (known.playerId === caller) {
      return void res.json({ playerId: caller, token: null, account: await accountOf(caller), created: false });
    }
    const token = await issueToken(known.playerId);
    return void res.json({ playerId: known.playerId, token, account: await accountOf(known.playerId), created: false });
  }

  // A new Google account: attach it to this player.
  const current = await accountOf(caller);
  if (!current) return void res.status(404).json({ error: "Player not found." });
  if (current.google) {
    return void res.status(409).json({ error: "This device is signed in with another Google account. Sign out first." });
  }
  try {
    await db.insert(googleLoginsTable).values({ playerId: caller, googleSub: who.sub, email: who.email });
  } catch (e) {
    // The same Google account was attached a moment ago (two taps): sign in to it.
    if (isUniqueViolation(e)) return void res.status(409).json({ error: "Please try again." });
    throw e;
  }
  const name = who.name?.trim().slice(0, 24);
  const goodName = name && name.length >= 2 && /^[\p{L}\p{N} _.'-]+$/u.test(name) ? name : null;
  if (!current.displayName && goodName) {
    await db.update(playersTable).set({ displayName: goodName }).where(eq(playersTable.id, caller));
  }
  res.status(201).json({ playerId: caller, token: null, account: await accountOf(caller), created: true });
});

/* ───────────── Verify email ───────────── */

/** POST /api/auth/verify-email/send — emails a new 6-digit code to the signed-in account. */
router.post("/auth/verify-email/send", codeSendIpLimit, requirePlayer, codeSendPlayerLimit, async (req, res) => {
  const playerId = res.locals.playerId as string;
  const [login] = await db.select().from(passwordLoginsTable).where(eq(passwordLoginsTable.playerId, playerId));
  if (!login) return void res.status(400).json({ error: "Create an account first." });
  if (login.emailVerifiedAt) return void res.json({ alreadyVerified: true });
  if (!emailEnabled()) return void res.status(503).json({ error: "Email isn't available yet. Please try again later." });
  if (!(await sendCode(req, playerId, login.email, "verify"))) {
    return void res.status(502).json({ error: "We couldn't send the email. Please try again in a moment." });
  }
  res.status(202).json({ sent: true });
});

/** POST /api/auth/verify-email — { code }. */
router.post("/auth/verify-email", codeCheckIpLimit, requirePlayer, async (req, res) => {
  const p = parse(z.object({ code }), req);
  if (!p.ok) return void res.status(400).json({ error: p.error });
  const playerId = res.locals.playerId as string;
  if (!(await checkCode(playerId, "verify", p.data.code))) {
    return void res.status(400).json({ error: "That code is wrong or has expired." });
  }
  await db.update(passwordLoginsTable).set({ emailVerifiedAt: new Date() }).where(eq(passwordLoginsTable.playerId, playerId));
  res.json(await accountOf(playerId));
});

/* ───────────── Forgotten / changed password ───────────── */

/**
 * POST /api/auth/password/forgot — { email }. Always answers the same way,
 * so it can't be used to find out which emails have accounts.
 */
router.post("/auth/password/forgot", codeSendIpLimit, forgotEmailLimit, async (req, res) => {
  const p = parse(z.object({ email }), req);
  if (!p.ok) return void res.status(400).json({ error: p.error });
  if (!emailEnabled()) return void res.status(503).json({ error: "Password reset isn't available yet. Please try again later." });
  const login = await loginByEmail(p.data.email);
  if (login) await sendCode(req, login.playerId, login.email, "reset");
  res.status(202).json({ message: "If that email has an account, a code is on its way." });
});

/** POST /api/auth/password/reset — { email, code, newPassword }. Signs out every device. */
router.post("/auth/password/reset", codeCheckIpLimit, resetEmailLimit, async (req, res) => {
  const p = parse(z.object({ email, code, newPassword: password }), req);
  if (!p.ok) return void res.status(400).json({ error: p.error });
  const bad = { error: "That code is wrong or has expired." };
  const login = await loginByEmail(p.data.email);
  if (!login || !(await checkCode(login.playerId, "reset", p.data.code))) return void res.status(400).json(bad);

  const now = new Date();
  await db
    .update(passwordLoginsTable)
    .set({
      passwordHash: await hashPassword(p.data.newPassword),
      passwordChangedAt: now,
      // The code reached their inbox, which proves the address.
      emailVerifiedAt: login.emailVerifiedAt ?? now,
    })
    .where(eq(passwordLoginsTable.playerId, login.playerId));
  await revokeTokens(login.playerId);
  res.status(204).end();
});

/** POST /api/auth/password/change — { currentPassword, newPassword }. Signs out other devices. */
router.post("/auth/password/change", loginIpLimit, requirePlayer, passwordChangePlayerLimit, async (req, res) => {
  const p = parse(z.object({ currentPassword: z.string().max(128), newPassword: password }), req);
  if (!p.ok) return void res.status(400).json({ error: p.error });
  const playerId = res.locals.playerId as string;
  const [login] = await db.select().from(passwordLoginsTable).where(eq(passwordLoginsTable.playerId, playerId));
  if (!login) return void res.status(400).json({ error: "Create an account first." });
  if (!(await verifyPassword(p.data.currentPassword, login.passwordHash))) {
    return void res.status(401).json({ error: "Your current password is wrong." });
  }
  await db
    .update(passwordLoginsTable)
    .set({ passwordHash: await hashPassword(p.data.newPassword), passwordChangedAt: new Date() })
    .where(eq(passwordLoginsTable.playerId, playerId));
  await revokeTokens(playerId, res.locals.tokenId as string);
  res.status(204).end();
});

export default router;
