// Nom affiché sous l'icône Android (avec accents), indépendant du nom technique `expo.name`
// qui doit rester en ASCII (« Depanvisio ») : les accents cassent la fabrication iOS sur EAS
// (cible Xcode « Dpano » introuvable).
const { withStringsXml, AndroidConfig } = require('expo/config-plugins');

module.exports = function withAndroidAppLabel(config, { label }) {
  return withStringsXml(config, (cfg) => {
    cfg.modResults = AndroidConfig.Strings.setStringItem(
      [AndroidConfig.Resources.buildResourceItem({ name: 'app_name', value: label })],
      cfg.modResults,
    );
    return cfg;
  });
};
