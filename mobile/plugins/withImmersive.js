// Full-screen ("immersive") game: hides the phone's status bar and navigation
// bar, and hides them again every time the game comes back to the front.
//
// <StatusBar hidden /> in App.tsx only hides them once. An ad, Google's
// account picker or the notification shade brings the bars back, and the
// status bar then sits over the game's top row and takes its taps. Android
// calls onWindowFocusChanged(true) whenever the game is in front again, so the
// bars are hidden there. A swipe from the edge still shows them for a moment.
const { withMainActivity } = require("expo/config-plugins");

const MARK = "cozy-corner immersive";
const IMPORTS = [
  "import androidx.core.view.WindowCompat",
  "import androidx.core.view.WindowInsetsCompat",
  "import androidx.core.view.WindowInsetsControllerCompat",
];
const CODE = `
  // ${MARK}: hide the system bars whenever the game is in front.
  override fun onWindowFocusChanged(hasFocus: Boolean) {
    super.onWindowFocusChanged(hasFocus)
    if (hasFocus) hideSystemBars()
  }

  override fun onResume() {
    super.onResume()
    hideSystemBars()
  }

  private fun hideSystemBars() {
    val controller = WindowCompat.getInsetsController(window, window.decorView)
    controller.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
    controller.hide(WindowInsetsCompat.Type.systemBars())
  }
`;

module.exports = function withImmersive(config) {
  return withMainActivity(config, (cfg) => {
    let src = cfg.modResults.contents;
    if (cfg.modResults.language !== "kt") throw new Error("withImmersive: expected a Kotlin MainActivity");
    if (src.includes(MARK)) return cfg;
    const missing = IMPORTS.filter((i) => !src.includes(i));
    src = src.replace(/^(package [^\n]+\n)/, `$1\n${missing.join("\n")}\n`);
    // Before the class's closing brace.
    const end = src.lastIndexOf("}");
    src = src.slice(0, end) + CODE + src.slice(end);
    cfg.modResults.contents = src;
    return cfg;
  });
};
