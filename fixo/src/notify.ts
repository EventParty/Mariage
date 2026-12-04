// Notifications locales (expo-notifications, fonctionne dans Expo Go).
// Prototype : « Alex est prêt » est programmée localement. En production, la notification viendra
// du serveur (push Expo envoyé quand l'expert accepte), pour fonctionner même app fermée.
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

// Afficher la bannière même quand l'app est au premier plan.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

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
        title: 'Dépanéo',
        body: body ?? `${expertName} est prêt, rejoignez la visio`,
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

/** Écoute les appuis sur « {expert} est prêt » (y compris au démarrage de l'app) et appelle onOpen(requestId). */
export function listenExpertReady(onOpen: (requestId: string) => void): () => void {
  if (Platform.OS === 'web') return () => undefined;
  const handle = (r: Notifications.NotificationResponse | null) => {
    const data = r?.notification.request.content.data as { type?: string; requestId?: string } | undefined;
    if (data?.type === 'expert-ready' && data.requestId) onOpen(data.requestId);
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
        content: { title: 'Dépanéo Pro', body: p.body, data: { type: 'rc-pro' } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: p.at },
      });
    }
  } catch {
    // rappel facultatif
  }
}
