import { registerRootComponent } from 'expo';
import { canUseLiveKit } from './src/video/env';

// LiveKit (WebRTC natif) n'est disponible que dans l'app de test EAS, pas dans Expo Go.
if (canUseLiveKit) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@livekit/react-native').registerGlobals();
}

// eslint-disable-next-line @typescript-eslint/no-require-imports
const App = require('./App').default;

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
registerRootComponent(App);
