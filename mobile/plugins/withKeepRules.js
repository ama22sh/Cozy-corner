// Extra R8 / ProGuard keep rules for release builds.
//
// Release builds shrink the Java code. The AdMob SDK pulls in WorkManager,
// whose database (androidx.work.impl.WorkDatabase_Impl) is a Room class that
// is created by reflection. The shrinker removed its constructor, and the app
// crashed the moment Android started it:
//   "Failed to create an instance of androidx.work.impl.WorkDatabase"
// Expo Go doesn't shrink code, so it never showed there.
const { withDangerousMod } = require("expo/config-plugins");
const fs = require("fs");
const path = require("path");

const MARK = "# cozy-corner keep rules";
const RULES = `
${MARK}
# Room databases (WorkManager's included) are created by reflection.
-keep class * extends androidx.room.RoomDatabase { <init>(); }
-keep class androidx.work.impl.WorkDatabase_Impl { *; }
-keep class androidx.work.impl.** { *; }
-dontwarn androidx.room.paging.**
`;

module.exports = function withKeepRules(config) {
  return withDangerousMod(config, [
    "android",
    async (cfg) => {
      const file = path.join(cfg.modRequest.platformProjectRoot, "app/proguard-rules.pro");
      const now = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
      if (!now.includes(MARK)) fs.writeFileSync(file, now + RULES);
      return cfg;
    },
  ]);
};
