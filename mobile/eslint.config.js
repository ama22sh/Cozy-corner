// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    // game-web: the built web game copied in by `npm run sync-game`.
    ignores: ['dist/*', 'game-web/*'],
  },
]);
