import { defineConfig } from "drizzle-kit";
import { existsSync } from "node:fs";

// Locally, Neon's connection strings live in the repo's .env.local (written by
// `neon init`, never committed). On Railway they come from its variables.
const localEnv = "../../.env.local";
if (!process.env.DATABASE_URL && existsSync(localEnv)) process.loadEnvFile(localEnv);

// Migrations use the direct (unpooled) connection, as Neon recommends for schema changes.
const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) {
  throw new Error("DATABASE_URL, ensure the database is provisioned");
}

// Schema changes: edit src/schema, run `generate` (writes a SQL file to
// migrations/, which is committed), then `migrate` applies it. Never `push`
// against the real database.
export default defineConfig({
  schema: "./src/schema/index.ts",
  out: "./migrations",
  dialect: "postgresql",
  dbCredentials: { url },
});
