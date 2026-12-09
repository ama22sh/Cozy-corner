// Local development: build the API server, then start it on port 8080
// (the port the game's dev server forwards /api to). Works on any OS.
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const dir = path.dirname(fileURLToPath(import.meta.url));
process.env.PORT ??= "8080";
process.env.NODE_ENV ??= "development";
// The local dev database (pnpm --filter @workspace/db run dev-db), unless you point elsewhere.
process.env.DATABASE_URL ??= "postgres://postgres@127.0.0.1:5433/postgres";
execFileSync(process.execPath, [path.join(dir, "build.mjs")], { stdio: "inherit" });
await import(pathToFileURL(path.join(dir, "dist", "index.mjs")).href);
