import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";
import { readFileSync } from "fs";
import runtimeErrorOverlay from "@replit/vite-plugin-runtime-error-modal";

const rawPort = process.env.PORT ?? "5173";

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

const basePath = process.env.BASE_PATH ?? "/";

/** The app version players see and the server compares (MIN_CLIENT_VERSION): mobile/app.json. */
const APP_VERSION: string = JSON.parse(readFileSync(path.resolve(import.meta.dirname, "../../mobile/app.json"), "utf8")).expo.version;

/** The live API server (Railway). Set VITE_API_URL to build the app against another one. */
const PRODUCTION_API = "https://api-production-b645a4cf.up.railway.app";

/**
 * `vite build --mode app`: a copy of the game packed inside the Android app
 * (mobile/), opened from file:///android_asset/web/index.html with no server.
 * Files there can't load ES modules, so the code is one classic script, all
 * paths are relative, and pages use #/hash routes.
 */
function classicScript(): Plugin {
  return {
    name: "classic-script",
    apply: "build",
    enforce: "post",
    transformIndexHtml(html) {
      return html
        .replace(/<script type="module" crossorigin/g, "<script defer")
        .replace(/ crossorigin(?=[ >])/g, "");
    },
  };
}

export default defineConfig(async ({ mode }) => {
  const app = mode === "app";
  return {
  base: app ? "./" : basePath,
  define: {
    __APP_VERSION__: JSON.stringify(APP_VERSION),
    ...(app
      ? {
        "import.meta.env.VITE_HASH_ROUTER": JSON.stringify("1"),
        // The packed game has no server of its own: cloud save talks to this one.
        "import.meta.env.VITE_API_URL": JSON.stringify(process.env.VITE_API_URL ?? PRODUCTION_API),
        }
      : {}),
  },
  plugins: [
    react(),
    tailwindcss(),
    runtimeErrorOverlay(),
    ...(app ? [classicScript()] : []),
    ...(process.env.NODE_ENV !== "production" &&
    process.env.REPL_ID !== undefined
      ? [
          await import("@replit/vite-plugin-cartographer").then((m) =>
            m.cartographer({
              root: path.resolve(import.meta.dirname, ".."),
            }),
          ),
          await import("@replit/vite-plugin-dev-banner").then((m) =>
            m.devBanner(),
          ),
        ]
      : []),
  ],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      "@assets": path.resolve(import.meta.dirname, "..", "..", "attached_assets"),
    },
    dedupe: ["react", "react-dom"],
  },
  root: path.resolve(import.meta.dirname),
  build: app
    ? {
        outDir: path.resolve(import.meta.dirname, "dist/app"),
        emptyOutDir: true,
        modulePreload: false,
        rollupOptions: { output: { format: "iife", inlineDynamicImports: true } },
      }
    : {
        outDir: path.resolve(import.meta.dirname, "dist/public"),
        emptyOutDir: true,
      },
  server: {
    port,
    strictPort: true,
    host: "0.0.0.0",
    allowedHosts: true,
    fs: {
      strict: true,
    },
    // Locally, /api (the library's books) goes to the API server. On Replit
    // the workspace router sends /api there already.
    proxy: {
      "/api": { target: `http://localhost:${process.env.API_PORT ?? "8080"}`, changeOrigin: true },
    },
  },
  preview: {
    port,
    host: "0.0.0.0",
    allowedHosts: true,
    // Same as dev: the library's books come from the local API server.
    proxy: {
      "/api": { target: `http://localhost:${process.env.API_PORT ?? "8080"}`, changeOrigin: true },
    },
  },
};
});
