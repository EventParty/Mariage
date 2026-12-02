// Barre d'onglets en bas de l'écran (style Facebook) : onglet actif en bleu avec un trait au-dessus,
// pastille rouge de compteur, avatar pour l'onglet Profil. Visible seulement sur les écrans racine des onglets.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Route, isTabRoot, useStore } from './store';
import { Avatar, C } from './ui';

type IconName = React.ComponentProps<typeof Ionicons>['name'];
type Tab = { route: Route; label: string; icon: IconName; iconActive: IconName; badge?: number; avatar?: boolean };

export { isTabRoot };

export function useTabs(): Tab[] {
  const { mode, requests } = useStore();
  if (mode === 'expert') {
    const pending = requests.filter((r) => ['payée', 'en attente', 'acceptée'].includes(r.status)).length;
    const live = requests.filter((r) => r.status === 'en visio').length;
    const todo = requests.filter((r) => (r.status === 'terminée' && !r.report) || (r.status === 'devis demandé' && !r.quote)).length;
    return [
      { route: { name: 'E0' }, label: 'Tableau de bord', icon: 'grid-outline', iconActive: 'grid' },
      { route: { name: 'E1' }, label: 'Demandes', icon: 'file-tray-full-outline', iconActive: 'file-tray-full', badge: pending + todo + live },
      { route: { name: 'EP' }, label: 'Profil', icon: 'person-circle-outline', iconActive: 'person-circle', avatar: true },
    ];
  }
  // Client : ce qui attend une action de sa part (visio ouverte à rejoindre, devis à signer).
  const action = requests.filter((r) => r.mine && (r.status === 'en visio' || r.quote?.status === 'envoye')).length;
  return [
    { route: { name: 'C1' }, label: 'Accueil', icon: 'home-outline', iconActive: 'home' },
    { route: { name: 'C11' }, label: 'Mes demandes', icon: 'document-text-outline', iconActive: 'document-text', badge: action },
    { route: { name: 'CP' }, label: 'Profil', icon: 'person-circle-outline', iconActive: 'person-circle', avatar: true },
  ];
}

export function TabBar() {
  const insets = useSafeAreaInsets();
  const { route, reset, mode, client, expert } = useStore();
  const tabs = useTabs();
  const name = mode === 'expert' ? expert.name : client.name;
  const photo = mode === 'expert' ? expert.photoUri : undefined;

  return (
    <View style={[st.bar, { paddingBottom: Math.max(insets.bottom, 8) }]} accessibilityRole="tablist">
      {tabs.map((t) => {
        const active = t.route.name === route.name;
        const color = active ? C.primary : C.text;
        return (
          <Pressable
            key={t.route.name}
            onPress={() => !active && reset(t.route)}
            style={st.tab}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={t.badge ? `${t.label}, ${t.badge} en attente` : t.label}
          >
            <View style={[st.indicator, active && { backgroundColor: C.primary }]} />
            <View>
              {t.avatar && name ? (
                <View style={[st.avatarRing, { borderColor: active ? C.primary : C.text }]}>
                  <Avatar initial={name[0]} size={26} color={mode === 'expert' ? C.accent : C.primary} uri={photo} />
                </View>
              ) : (
                <Ionicons name={active ? t.iconActive : t.icon} size={27} color={color} />
              )}
              {t.badge ? (
                <View style={st.badge}>
                  <Text style={st.badgeText}>{t.badge > 9 ? '9+' : t.badge}</Text>
                </View>
              ) : null}
            </View>
            <Text style={[st.label, { color }]} numberOfLines={1}>
              {t.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const st = StyleSheet.create({
  bar: { flexDirection: 'row', backgroundColor: C.card, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.border },
  tab: { flex: 1, alignItems: 'center', paddingTop: 0 },
  indicator: { alignSelf: 'stretch', height: 3, marginHorizontal: 18, borderBottomLeftRadius: 2, borderBottomRightRadius: 2, backgroundColor: 'transparent', marginBottom: 7 },
  label: { fontSize: 12, fontWeight: '600', marginTop: 3 },
  avatarRing: { borderWidth: 2, borderRadius: 16, padding: 1 },
  badge: { position: 'absolute', top: -5, right: -11, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: '#DC2626', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5, borderWidth: 2, borderColor: C.card },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '800' },
});
