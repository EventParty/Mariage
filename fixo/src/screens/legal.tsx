import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LEGAL_DOCS, LegalDocId } from '../legal';
import { C, Screen } from '../ui';

/** Contenu d'un document juridique (réutilisé dans l'écran et dans la fenêtre de l'inscription). */
export function LegalBody({ doc }: { doc: LegalDocId }) {
  const d = LEGAL_DOCS[doc];
  return (
    <View>
      {d.sections.map((sec) => (
        <View key={sec.title} style={st.section}>
          <Text style={st.h}>{sec.title}</Text>
          {sec.body.map((p, i) => (
            <Text key={i} style={st.p}>
              {p}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}

/* Écran LEGAL (navigation interne, utilisateur connecté). */
export function LegalScreen({ doc }: { doc: LegalDocId }) {
  return (
    <Screen title={LEGAL_DOCS[doc].title}>
      <LegalBody doc={doc} />
    </Screen>
  );
}

/** Fenêtre plein écran pour lire un document hors navigation (écran de connexion). */
export function LegalModal({ doc, onClose }: { doc: LegalDocId | null; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={!!doc} animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      {doc ? (
        <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top > 20 ? 8 : insets.top }}>
          <View style={st.bar}>
            <Text style={st.barTitle} numberOfLines={1}>
              {LEGAL_DOCS[doc].title}
            </Text>
            <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Fermer">
              <Ionicons name="close" size={26} color={C.text} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24 }}>
            <LegalBody doc={doc} />
          </ScrollView>
        </View>
      ) : null}
    </Modal>
  );
}

/** Ligne de liens discrets : Mentions légales · Confidentialité · CGU. */
export function LegalLinks({ onOpen }: { onOpen: (d: LegalDocId) => void }) {
  const items: [LegalDocId, string][] = [
    ['mentions', 'Mentions légales'],
    ['privacy', 'Confidentialité'],
    ['terms', 'CGU / CGV'],
  ];
  return (
    <View style={st.links}>
      {items.map(([id, label], i) => (
        <React.Fragment key={id}>
          {i > 0 ? <Text style={st.dot}> · </Text> : null}
          <Pressable onPress={() => onOpen(id)} hitSlop={6} accessibilityRole="link">
            <Text style={st.link}>{label}</Text>
          </Pressable>
        </React.Fragment>
      ))}
    </View>
  );
}

const st = StyleSheet.create({
  section: { backgroundColor: C.card, borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: StyleSheet.hairlineWidth, borderColor: C.border },
  h: { fontSize: 16, fontWeight: '800', color: C.text, marginBottom: 6 },
  p: { fontSize: 14, lineHeight: 21, color: C.text, marginBottom: 6 },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.border, backgroundColor: C.card },
  barTitle: { fontSize: 17, fontWeight: '700', color: C.text, flex: 1 },
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', paddingVertical: 8 },
  link: { color: C.muted, fontSize: 12, textDecorationLine: 'underline' },
  dot: { color: C.muted, fontSize: 12 },
});
