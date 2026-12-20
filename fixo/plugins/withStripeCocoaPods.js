// Stripe iOS par CocoaPods au lieu de Swift Package Manager.
// @stripe/stripe-react-native 0.81 résout le SDK Stripe iOS par SPM, ce qui exige des frameworks
// dynamiques (`useFrameworks: "dynamic"`) ; l'app est en bibliothèques statiques (LiveKit / WebRTC),
// donc `pod install` échoue sur EAS. `$StripeDisableSPM = true` en tête du Podfile = repli CocoaPods
// prévu par Stripe (signalé comme déprécié : à revoir lors d'une future mise à jour de Stripe).
const { withPodfile } = require('expo/config-plugins');

const LINE = '$StripeDisableSPM = true';

module.exports = function withStripeCocoaPods(config) {
  return withPodfile(config, (cfg) => {
    if (!cfg.modResults.contents.includes(LINE)) {
      cfg.modResults.contents = `${LINE} # plugins/withStripeCocoaPods.js\n${cfg.modResults.contents}`;
    }
    return cfg;
  });
};
