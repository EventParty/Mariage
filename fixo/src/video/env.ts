import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';

/**
 * Vrai dans Expo Go : les modules natifs de LiveKit n'y existent pas, on garde la visio simulée.
 * Faux dans l'app de test (build EAS) : vraie visio LiveKit.
 */
export const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

/** Vraie visio possible : app native hors Expo Go (le web sert seulement aux aperçus). */
export const canUseLiveKit = !isExpoGo && Platform.OS !== 'web';
