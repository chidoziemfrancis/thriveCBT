const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('expo/config-plugins');


const RULES = `
-keep class org.webrtc.** { *; }
-dontwarn org.webrtc.**
-keep class com.daily.** { *; }
-dontwarn com.daily.**
`;

module.exports = function withWebrtcProguard(config) {
  return withDangerousMod(config, [
    'android',
    async (cfg) => {
      const file = path.join(cfg.modRequest.platformProjectRoot, 'app', 'proguard-rules.pro');
      const current = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
      if (!current.includes('-keep class org.webrtc.**')) fs.writeFileSync(file, current + RULES);
      return cfg;
    },
  ]);
};
