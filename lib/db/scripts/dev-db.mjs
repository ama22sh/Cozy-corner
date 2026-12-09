// Local development database: a real Postgres (PGlite, embedded) on port 5433,
// so you can work without a cloud database. Data is kept in lib/db/.pglite/.
//   pnpm --filter @workspace/db run dev-db
// then use DATABASE_URL=postgres://postgres@127.0.0.1:5433/postgres
// Not for production: use Neon there.
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", ".pglite");
const port = Number(process.env.DEV_DB_PORT ?? 5433);

const db = await PGlite.create(dir);
const server = new PGLiteSocketServer({ db, port, host: "127.0.0.1", maxConnections: 20 });
await server.start();
console.log(`dev database ready: postgres://postgres@127.0.0.1:${port}/postgres`);

const stop = async () => {
  await server.stop();
  await db.close();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
