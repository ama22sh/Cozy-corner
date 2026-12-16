// Builds the web game for the app (vite --mode app) and copies it into
// mobile/game-web, which plugins/withGameAssets.js packs into the APK.
//
// The installed app has no server, so the library's classic books are packed
// too: their list, full texts and covers are saved from the API server into
// game-web/library/ (the game reads them from there when it runs in the app).
// If the API server isn't running on http://localhost:8080 (or API_URL), this
// script starts it for the export and stops it afterwards. Packing the books
// needs internet the first time (the server fetches them from Project
// Gutenberg and caches them).
//
// Run: npm run sync-game              (testing: all levels open, test tools on)
//      npm run sync-game -- --release  (Play Store: testing tools off; needs
//      VITE_API_URL set to the live server, the app can't use localhost)
import { Buffer } from "node:buffer";
import { execFileSync, spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const game = resolve(here, "../../artifacts/book-stacker");
const apiServer = resolve(here, "../../artifacts/api-server/dev-local.mjs");
const out = join(game, "dist/app");
const dest = resolve(here, "../game-web");
const API = (process.env.API_URL ?? "http://localhost:8080").replace(/\/$/, "");
const RELEASE = process.argv.includes("--release");
if (RELEASE && !process.env.VITE_API_URL?.startsWith("https://")) {
  throw new Error("--release needs VITE_API_URL set to the live server (https://…)");
}
console.log(RELEASE ? "Release build: testing tools off." : "Testing build: all levels open, test tools on.");

execFileSync(
  process.execPath,
  [join(game, "node_modules/vite/bin/vite.js"), "build", "--config", join(game, "vite.config.ts"), "--mode", "app"],
  { cwd: game, stdio: "inherit", env: { ...process.env, VITE_RELEASE: RELEASE ? "1" : "" } },
);
if (!existsSync(join(out, "index.html"))) throw new Error("game build missing index.html");
rmSync(dest, { recursive: true, force: true });
cpSync(out, dest, { recursive: true });
console.log(`Copied game build to ${dest}`);

await packLibrary();

async function apiUp() {
  try {
    const res = await fetch(`${API}/api/books`, { signal: AbortSignal.timeout(3000) });
    return res.ok;
  } catch {
    return false;
  }
}

async function packLibrary() {
  let server = null;
  if (!(await apiUp())) {
    console.log("Starting the API server to pack the library…");
    server = spawn(process.execPath, [apiServer], { stdio: "inherit" });
    for (let i = 0; i < 60 && !(await apiUp()); i++) await new Promise((r) => setTimeout(r, 1000));
  }
  try {
    if (!(await apiUp())) {
      console.warn("! API server not reachable: the app's library will be empty. Start it and run sync-game again.");
      return;
    }
    const lib = join(dest, "library");
    mkdirSync(lib, { recursive: true });
    const { books } = await (await fetch(`${API}/api/books`)).json();
    const packed = [];
    for (const meta of books) {
      // Cover: saved next to the book; the page draws its own cover if there is none.
      let cover = null;
      try {
        const res = await fetch(`${API}/api/books/${meta.id}/cover`, { signal: AbortSignal.timeout(60000) });
        if (res.ok) {
          writeFileSync(join(lib, `cover-${meta.id}.jpg`), Buffer.from(await res.arrayBuffer()));
          cover = `library/cover-${meta.id}.jpg`;
        }
      } catch {
        /* no cover */
      }
      // Full text.
      try {
        const res = await fetch(`${API}/api/books/${meta.id}`, { signal: AbortSignal.timeout(180000) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const book = await res.json();
        writeFileSync(join(lib, `book-${meta.id}.json`), JSON.stringify({ ...book, cover }));
        packed.push({ ...meta, cover });
        console.log(`  packed ${meta.title}`);
      } catch (e) {
        console.warn(`! skipped ${meta.title}: ${e.message}`);
      }
    }
    writeFileSync(join(lib, "books.json"), JSON.stringify({ books: packed }));
    console.log(`Packed ${packed.length} of ${books.length} library books into ${lib}`);
  } finally {
    server?.kill();
  }
}
