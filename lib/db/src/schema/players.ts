import { index, integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

/**
 * A player. Starts as a guest (no sign-in method); email, Google or Facebook
 * logins are attached to this same row later, so progress is never moved.
 */
export const playersTable = pgTable("players", {
  id: uuid("id").primaryKey().defaultRandom(),
  displayName: text("display_name"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
  /** When the player confirmed they are 13 or older (asked when an account is created). */
  ageConfirmedAt: timestamp("age_confirmed_at", { withTimezone: true }),
});

/**
 * Login tokens. Only a SHA-256 hash of each token is stored, so a copy of the
 * database does not contain working logins. A token is revoked by setting
 * revoked_at; deleting the player deletes its tokens.
 */
export const authTokensTable = pgTable(
  "auth_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    playerId: uuid("player_id")
      .notNull()
      .references(() => playersTable.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }).notNull().defaultNow(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (t) => [index("auth_tokens_player_idx").on(t.playerId)],
);

/**
 * One cloud save per player: the game's saved keys as a JSON object.
 * `version` goes up by one on every write; a write must name the version it
 * was based on, so two devices can never silently overwrite each other.
 */
export const savesTable = pgTable("saves", {
  playerId: uuid("player_id")
    .primaryKey()
    .references(() => playersTable.id, { onDelete: "cascade" }),
  data: jsonb("data").$type<Record<string, string>>().notNull(),
  version: integer("version").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Player = typeof playersTable.$inferSelect;
export type Save = typeof savesTable.$inferSelect;
