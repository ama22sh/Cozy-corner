import { index, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { playersTable } from "./players";

/**
 * Email + password sign-in, attached to an existing player (a guest becomes
 * an account without moving any data). One per player; emails are stored
 * lower-cased so each address can be used only once.
 */
export const passwordLoginsTable = pgTable("password_logins", {
  playerId: uuid("player_id")
    .primaryKey()
    .references(() => playersTable.id, { onDelete: "cascade" }),
  email: text("email").notNull().unique(),
  /** scrypt hash with its own salt and settings: "scrypt$N$r$p$salt$hash". Never the password. */
  passwordHash: text("password_hash").notNull(),
  emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  passwordChangedAt: timestamp("password_changed_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Six-digit codes sent by email (verify the address, reset the password).
 * Codes rather than links, because the Android app runs the game from its
 * own files and can't be opened by a link. Stored hashed; each expires, works
 * once, and stops working after a few wrong tries.
 */
export const emailCodesTable = pgTable(
  "email_codes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    playerId: uuid("player_id")
      .notNull()
      .references(() => playersTable.id, { onDelete: "cascade" }),
    purpose: text("purpose").$type<"verify" | "reset">().notNull(),
    codeHash: text("code_hash").notNull(),
    attempts: integer("attempts").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("email_codes_player_purpose_idx").on(t.playerId, t.purpose)],
);

/**
 * Sign in with Google: one Google account per player. `googleSub` is Google's
 * permanent id for the person (the token's "sub"); the email is kept only to
 * show it in the game, since people can change it at Google.
 */
export const googleLoginsTable = pgTable("google_logins", {
  playerId: uuid("player_id")
    .primaryKey()
    .references(() => playersTable.id, { onDelete: "cascade" }),
  googleSub: text("google_sub").notNull().unique(),
  email: text("email"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
