import React from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { isTabRoot, useExpert, usePriceRange, useStore } from './store';
import { fmtRange } from './data';

export const C = {
  bg: '#F5F7FA',
  card: '#FFFFFF',
  text: '#0F172A',
  muted: '#64748B',
  border: '#E2E8F0',
  primary: '#0A5BFF',
  primarySoft: '#E6EEFF',
  danger: '#DC2626',
  dangerSoft: '#FEE2E2',
  ok: '#16A34A',
  okSoft: '#DCFCE7',
  warn: '#D97706',
  warnSoft: '#FEF3C7',
  dark: '#0B1220',
  /** Accent « humain » : avatar, étoiles, étapes. Ne pas l'utiliser pour les boutons. */
  accent: '#F97316',
  accentSoft: '#FFEDD5',
};

export function Screen({
  title,
  children,
  footer,
  scroll = true,
  hideBack,
  priceBanner,
  titleNode,
  right,
}: {
  title?: string;
  /** Remplace le titre texte (ex. logo de l'accueil). L'appui long reste actif. */
  titleNode?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  scroll?: boolean;
  hideBack?: boolean;
  /** Bandeau « Visio 20 à 35 € · débitée après l’appel » sous le header (parcours client). */
  priceBanner?: boolean;
  /** Élément à droite du header (ex. accès au profil). */
  right?: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { canGoBack, back, mode, route } = useStore();
  // La barre d'onglets gère déjà la marge du bas (encoche / barre d'accueil iPhone).
  const tabRoot = isTabRoot(route);
  // Écrans à onglets : header de marque (logo à gauche, « Pro » pour l'expert) et grand titre dans le contenu.
  if (tabRoot) {
    const large = title && route.name !== 'C1' ? <Text style={s.largeTitle} maxFontSizeMultiplier={1.3}>{title}</Text> : null;
    return (
      <View style={[s.root, { paddingTop: insets.top }]}>
        <View style={[s.header, { justifyContent: 'flex-start' }]}>
          <Logo align="left" />
          {mode === 'expert' ? (
            <Text style={s.proTag} allowFontScaling={false}>
              PRO
            </Text>
          ) : null}
          <View style={{ flex: 1 }} />
          {right}
        </View>
        {scroll ? (
          <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
            {large}
            {children}
          </ScrollView>
        ) : (
          <View style={[s.content, { flex: 1 }]}>
            {large}
            {children}
          </View>
        )}
        {footer ? <View style={[s.footer, { paddingBottom: 12 }]}>{footer}</View> : null}
      </View>
    );
  }

  return (
    <View style={[s.root, { paddingTop: insets.top }]}>
      <View style={s.header}>
        <View style={{ width: 70 }}>
          {canGoBack && !hideBack ? (
            <Pressable onPress={back} hitSlop={12}>
              <Text style={s.back} maxFontSizeMultiplier={1.2}>‹ Retour</Text>
            </Pressable>
          ) : null}
        </View>
        <View style={{ flex: 1 }}>
          {titleNode ?? (
            <Text style={s.headerTitle} numberOfLines={1} maxFontSizeMultiplier={1.2}>
              {title ?? 'Dépanlive'}
            </Text>
          )}
        </View>
        <View style={{ width: 70, alignItems: 'flex-end' }}>
          {right ?? null}
        </View>
      </View>
      {priceBanner ? <PriceBanner /> : null}
      {scroll ? (
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={[s.content, { flex: 1 }]}>{children}</View>
      )}
      {footer ? <View style={[s.footer, { paddingBottom: insets.bottom + 12 }]}>{footer}</View> : null}
    </View>
  );
}

export function Btn({
  label,
  onPress,
  variant = 'primary',
  disabled,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'light';
  disabled?: boolean;
  style?: ViewStyle;
}) {
  const bg = { primary: C.primary, secondary: C.primarySoft, danger: C.danger, ghost: 'transparent', light: '#FFFFFF' }[variant];
  const fg = { primary: '#fff', secondary: C.primary, danger: '#fff', ghost: C.primary, light: C.primary }[variant];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [s.btn, { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.8 : 1 }, style]}
    >
      <Text style={[s.btnText, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

export function Card({ children, style, onPress }: { children: React.ReactNode; style?: ViewStyle; onPress?: () => void }) {
  if (onPress)
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [s.card, style, pressed && { opacity: 0.85 }]}>
        {children}
      </Pressable>
    );
  return <View style={[s.card, style]}>{children}</View>;
}

export const H1 = ({ children }: { children: React.ReactNode }) => <Text style={s.h1}>{children}</Text>;
export const H2 = ({ children }: { children: React.ReactNode }) => <Text style={s.h2}>{children}</Text>;
export const P = ({ children, muted }: { children: React.ReactNode; muted?: boolean }) => (
  <Text style={[s.p, muted && { color: C.muted }]}>{children}</Text>
);

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[s.chip, selected && { backgroundColor: C.primary, borderColor: C.primary }]}>
      <Text style={[s.chipText, selected && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

export function Badge({ label, tone = 'info' }: { label: string; tone?: 'info' | 'ok' | 'warn' | 'danger' | 'muted' }) {
  const map = {
    info: [C.primarySoft, C.primary],
    ok: [C.okSoft, C.ok],
    warn: [C.warnSoft, C.warn],
    danger: [C.dangerSoft, C.danger],
    muted: ['#EEF2F6', C.muted],
  } as const;
  const [bg, fg] = map[tone];
  return (
    <View style={[s.badge, { backgroundColor: bg }]}>
      <Text style={[s.badgeText, { color: fg }]}>{label}</Text>
    </View>
  );
}

/** Logo texte « dépanlive » (Plus Jakarta Sans 800, chargée dans App.tsx). */
export function Logo({ align = 'center' }: { align?: 'center' | 'left' }) {
  return (
    <Text style={[s.logo, { textAlign: align }]} accessibilityRole="header" accessibilityLabel="Dépanlive" maxFontSizeMultiplier={1.15}>
      <Text style={{ color: '#1D4ED8' }}>dépan</Text>
      <Text style={{ color: '#EA580C' }}>live</Text>
    </Text>
  );
}

/** Icônes de catégorie (Ionicons, bleu #1D4ED8 sur carré bleu clair) : remplacent les emojis partout. */
export const CATEGORY_ICON: Record<string, React.ComponentProps<typeof Ionicons>['name']> = {
  elec: 'flash-outline',
  vmc: 'aperture-outline',
  borne: 'car-sport-outline',
  plomberie: 'water-outline',
  menuiserie: 'key-outline',
  bricolage: 'hammer-outline',
  electromenager: 'snow-outline',
  chauffage: 'flame-outline',
};

export function CategoryIcon({ id, size = 44 }: { id: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.26, backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={CATEGORY_ICON[id] ?? 'construct-outline'} size={Math.round(size * 0.55)} color="#1D4ED8" />
    </View>
  );
}

export function PriceBanner() {
  const { draft } = useStore();
  const range = usePriceRange(draft.category);
  return (
    <View style={s.priceBanner}>
      <Ionicons name="shield-checkmark-outline" size={14} color={C.primary} />
      <Text style={s.priceBannerText}>Visio {fmtRange(range)} · débitée après l’appel</Text>
    </View>
  );
}

/** Avatar rond : photo si fournie, sinon initiale sur fond orange (par défaut). */
export function Avatar({ initial, size = 48, color = C.accent, uri }: { initial: string; size?: number; color?: string; uri?: string }) {
  if (uri) return <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2 }} />;
  return (
    <View style={[s.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: color }]}>
      <Text style={[s.avatarText, { fontSize: size * 0.45 }]}>{(initial || '?').toUpperCase()}</Text>
    </View>
  );
}

/** Badge « Pro vérifié » (vert) : appui = explication pour le client. */
export function VerifiedBadge({ compact }: { compact?: boolean }) {
  const explain = () =>
    Alert.alert(
      'Pro vérifié',
      'Dépanlive a contrôlé que cet artisan est une entreprise en activité (SIRET) et que son assurance responsabilité civile professionnelle est à jour. Le badge disparaît automatiquement si l’attestation expire.',
    );
  return (
    <Pressable onPress={explain} hitSlop={8} style={s.verified} accessibilityRole="button" accessibilityLabel="Pro vérifié, en savoir plus">
      <Ionicons name="shield-checkmark" size={compact ? 13 : 15} color={C.ok} />
      <Text style={[s.verifiedText, compact && { fontSize: 12 }]} maxFontSizeMultiplier={1.3}>
        Pro vérifié
      </Text>
    </Pressable>
  );
}

/** Intervenant particulier (bricoleur sans SIRET) : mention claire pour le client. */
export function ParticulierBadge() {
  const explain = () =>
    Alert.alert(
      'Particulier',
      'Cet intervenant est un particulier bricoleur, pas une entreprise. Il a déclaré ses compétences à Dépanlive et n’intervient jamais en électricité, gaz, VMC ou borne de recharge.',
    );
  return (
    <Pressable onPress={explain} hitSlop={8} style={[s.verified, { backgroundColor: '#F1F5F9' }]} accessibilityRole="button" accessibilityLabel="Particulier, en savoir plus">
      <Ionicons name="person-outline" size={13} color={C.muted} />
      <Text style={[s.verifiedText, { fontSize: 12, color: C.muted }]} maxFontSizeMultiplier={1.3}>
        Particulier
      </Text>
    </Pressable>
  );
}

/** Étoiles de note, en orange. */
export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <View style={{ flexDirection: 'row' }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Ionicons key={n} name={n <= Math.round(value) ? 'star' : 'star-outline'} size={size} color={C.accent} style={{ marginRight: 2 }} />
      ))}
    </View>
  );
}

export const Gap = ({ h = 12 }: { h?: number }) => <View style={{ height: h }} />;

export const fmtTime = (sec: number) =>
  `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

export const ago = (t: number) => {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'à l’instant';
  if (m < 60) return `il y a ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `il y a ${h} h`;
  return `il y a ${Math.round(h / 24)} j`;
};

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  header: {
    minHeight: 52,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.border,
    backgroundColor: C.card,
  },
  back: { color: C.primary, fontSize: 16, fontWeight: '600' },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '700', color: C.text },
  logo: { fontFamily: 'PlusJakartaSans_800ExtraBold', fontSize: 26, lineHeight: 34, letterSpacing: -1, textAlign: 'center' },
  proTag: { marginLeft: 8, fontSize: 10, fontWeight: '800', letterSpacing: 0.5, color: C.primary, backgroundColor: C.primarySoft, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6, overflow: 'hidden' },
  largeTitle: { fontSize: 28, fontWeight: '800', color: C.text, marginBottom: 14, letterSpacing: -0.3 },
  expertTag: { fontSize: 11, fontWeight: '800', color: '#fff', backgroundColor: C.dark, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, overflow: 'hidden' },
  priceBanner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 6, backgroundColor: C.primarySoft },
  priceBannerText: { color: C.primary, fontSize: 13, fontWeight: '600', marginLeft: 6 },
  avatar: { backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontWeight: '800' },
  content: { padding: 16, paddingBottom: 32 },
  footer: { paddingHorizontal: 16, paddingTop: 12, backgroundColor: C.card, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.border },
  btn: { height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  btnText: { fontSize: 16, fontWeight: '700' },
  card: { backgroundColor: C.card, borderRadius: 16, padding: 16, borderWidth: StyleSheet.hairlineWidth, borderColor: C.border, marginBottom: 12 },
  h1: { fontSize: 26, fontWeight: '800', color: C.text, marginBottom: 8 },
  h2: { fontSize: 18, fontWeight: '700', color: C.text, marginBottom: 6 },
  p: { fontSize: 15, lineHeight: 22, color: C.text },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, borderWidth: 1, borderColor: C.border, backgroundColor: C.card, marginRight: 8, marginBottom: 8 },
  chipText: { fontSize: 14, fontWeight: '600', color: C.text },
  badge: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  badgeText: { fontSize: 12, fontWeight: '700' },
  verified: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', backgroundColor: C.okSoft, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  verifiedText: { color: C.ok, fontWeight: '700', fontSize: 13, marginLeft: 4 },
});
