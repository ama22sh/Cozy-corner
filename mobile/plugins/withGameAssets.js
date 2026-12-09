// Packs mobile/game-web (the built web game, see scripts/sync-game.mjs) into
// the Android app's assets, so release builds open it from
// file:///android_asset/web/index.html with no server.
const { withDangerousMod } = require("expo/config-plugins");
const fs = require("fs");
const path = require("path");

module.exports = function withGameAssets(config) {
  return withDangerousMod(config, [
    "android",
    async (cfg) => {
      const src = path.join(cfg.modRequest.projectRoot, "game-web");
      const dest = path.join(cfg.modRequest.platformProjectRoot, "app/src/main/assets/web");
      if (!fs.existsSync(path.join(src, "index.html"))) {
        throw new Error("game-web/index.html not found — run `npm run sync-game` first.");
      }
      fs.rmSync(dest, { recursive: true, force: true });
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.cpSync(src, dest, { recursive: true });
      return cfg;
    },
  ]);
};
