// Notifications : locales (expo-notifications, fonctionne dans Expo Go) et push serveur (script SQL 9 +
// fonction Edge « notify ») : « Nouvelle demande » aux intervenants, « X vous attend » au client, app fermée.
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

const isPush = (n: Notifications.Notification) => (n.request.trigger as { type?: string } | null)?.type === 'push';

// Bannière même au premier plan, sauf le push « X vous attend » : l'app ouvert affiche déjà la visio
// (et envoie sa notification locale), on évite le doublon.
Notifications.setNotificationHandler({
  handleNotification: async (n) => {
    const type = (n.request.content.data as { type?: string } | undefined)?.type;
    const show = !(isPush(n) && type === 'expert-ready');
    return { shouldShowBanner: show, shouldShowList: show, shouldPlaySound: show, shouldSetBadge: false };
  },
});

// Android : canal utilisé par les push serveur (channelId « default »).
if (Platform.OS === 'android') {
  Notifications.setNotificationChannelAsync('default', {
    name: 'Demandes et visios',
    importance: Notifications.AndroidImportance.HIGH,
    sound: 'default',
  }).catch(() => undefined);
}

const PUSH_TOKEN_KEY = 'depaneo.pushToken';

/**
 * Jeton push Expo de ce téléphone (autorisation déjà accordée), ou null : web, simulateur,
 * Expo Go Android, autorisation refusée.
 */
export async function getPushToken(): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  try {
    const perm = await Notifications.getPermissionsAsync();
    if (!perm.granted) return null;
    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    const { data } = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    await AsyncStorage.setItem(PUSH_TOKEN_KEY, data).catch(() => undefined);
    return data;
  } catch {
    return null;
  }
}

/** Dernier jeton enregistré (pour le retirer à la déconnexion). */
export async function storedPushToken(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(PUSH_TOKEN_KEY);
  } catch {
    return null;
  }
}

/** Demande l'autorisation (une seule fois, l'OS mémorise la réponse). Renvoie true si autorisé. */
export async function ensureNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain) return false;
    const asked = await Notifications.requestPermissionsAsync();
    return asked.granted;
  } catch {
    return false;
  }
}

/**
 * Programme « {expert} est prêt, rejoignez la visio » dans `seconds` secondes (0 = tout de suite).
 * Renvoie l'identifiant de la notification (pour l'annuler), ou null si impossible.
 */
export async function scheduleExpertReady(requestId: string, expertName: string, seconds: number, body?: string): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  try {
    return await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Dépanlive',
        body: body ?? `${expertName} vous attend, rejoignez la visio`,
        data: { type: 'expert-ready', requestId },
        sound: true,
      },
      trigger:
        seconds > 0
          ? { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: Math.max(1, Math.round(seconds)) }
          : null,
    });
  } catch {
    return null;
  }
}

export async function cancelNotification(id: string | null | undefined) {
  if (!id || Platform.OS === 'web') return;
  try {
    await Notifications.cancelScheduledNotificationAsync(id);
  } catch {
    // déjà partie ou inexistante
  }
}

/**
 * Écoute les appuis sur les notifications (y compris celle qui a ouvert l'app) :
 * « X vous attend » → onExpertReady(requestId) ; « Nouvelle demande » → onNewRequest(requestId).
 */
export function listenNotificationTaps(h: {
  onExpertReady: (requestId: string) => void;
  onNewRequest: (requestId: string) => void;
  onAdmin?: (what: 'application' | 'issue') => void;
}): () => void {
  if (Platform.OS === 'web') return () => undefined;
  const seen = new Set<string>();
  const handle = (r: Notifications.NotificationResponse | null) => {
    if (!r || seen.has(r.notification.request.identifier)) return;
    seen.add(r.notification.request.identifier);
    const data = r.notification.request.content.data as { type?: string; requestId?: string } | undefined;
    if (data?.type === 'admin-application') return h.onAdmin?.('application');
    if (data?.type === 'admin-issue') return h.onAdmin?.('issue');
    if (!data?.requestId) return;
    if (data.type === 'expert-ready') h.onExpertReady(data.requestId);
    else if (data.type === 'new-request') h.onNewRequest(data.requestId);
  };
  Notifications.getLastNotificationResponseAsync().then(handle).catch(() => undefined);
  const sub = Notifications.addNotificationResponseReceivedListener(handle);
  return () => sub.remove();
}

const RC_PRO_IDS = ['rc-pro-30j', 'rc-pro-j0'];

/**
 * Rappels de fin d'attestation RC Pro : 30 jours avant et le jour même, à 9 h.
 * Reprogrammés à chaque chargement du profil (identifiants fixes : pas de doublon).
 */
export async function scheduleRcProReminder(expiresOn: string) {
  if (Platform.OS === 'web') return;
  try {
    const perm = await Notifications.getPermissionsAsync();
    if (!perm.granted) return;
    const [y, m, d] = expiresOn.split('-').map(Number);
    const end = new Date(y, m - 1, d, 9, 0, 0);
    const plan = [
      { id: RC_PRO_IDS[0], at: new Date(end.getTime() - 30 * 86_400_000), body: 'Votre attestation RC Pro expire dans 30 jours : envoyez la nouvelle pour garder votre badge « Pro vérifié ».' },
      { id: RC_PRO_IDS[1], at: end, body: 'Votre attestation RC Pro expire aujourd’hui : envoyez la nouvelle depuis Mon profil.' },
    ];
    for (const p of plan) {
      await Notifications.cancelScheduledNotificationAsync(p.id).catch(() => undefined);
      if (p.at.getTime() <= Date.now()) continue;
      await Notifications.scheduleNotificationAsync({
        identifier: p.id,
        content: { title: 'Dépanlive Pro', body: p.body, data: { type: 'rc-pro' } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: p.at },
      });
    }
  } catch {
    // rappel facultatif
  }
}
