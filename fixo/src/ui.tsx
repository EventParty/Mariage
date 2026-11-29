import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from './store';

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
};

export function Screen({
  title,
  children,
  footer,
  scroll = true,
  hideBack,
}: {
  title?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  scroll?: boolean;
  hideBack?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const { canGoBack, back, mode, setMode } = useStore();
  return (
    <View style={[s.root, { paddingTop: insets.top }]}>
      <View style={s.header}>
        <View style={{ width: 70 }}>
          {canGoBack && !hideBack ? (
            <Pressable onPress={back} hitSlop={12}>
              <Text style={s.back}>‹ Retour</Text>
            </Pressable>
          ) : null}
        </View>
        <Text style={s.headerTitle} numberOfLines={1}>
          {title ?? 'Fixo'}
        </Text>
        <Pressable
          style={[s.modePill, mode === 'expert' && { backgroundColor: C.dark }]}
          onPress={() => setMode(mode === 'client' ? 'expert' : 'client')}
          hitSlop={8}
        >
          <Text style={[s.modeText, mode === 'expert' && { color: '#fff' }]}>{mode === 'client' ? 'Client' : 'Expert'}</Text>
        </Pressable>
      </View>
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
    height: 52,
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
  modePill: { width: 70, alignItems: 'center', paddingVertical: 5, borderRadius: 999, backgroundColor: C.primarySoft },
  modeText: { fontSize: 12, fontWeight: '700', color: C.primary },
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
});
