// Offre Dépanvisio Pro (agences, syndics, gestionnaires) : présentation, formules, demande de rappel.
import React, { useState } from 'react';
import { Alert, StyleSheet, Text, TextInput, View, KeyboardTypeOptions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { PRO_PLANS } from '../config';
import { ProLead } from '../data';
import { useStore } from '../store';
import { Badge, Btn, C, Card, Gap, H2, P, Screen } from '../ui';

const LEADS_KEY = 'depaneo.proLeads';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const BENEFITS: { icon: React.ComponentProps<typeof Ionicons>['name']; title: string; text: string }[] = [
  { icon: 'videocam-outline', title: 'Visios illimitées pour vos locataires', text: 'Un artisan qualifié répond en quelques minutes, sans que vous ayez à vous déplacer.' },
  { icon: 'document-text-outline', title: 'Un compte rendu PDF à chaque intervention', text: 'Diagnostic, gestes conseillés, captures et devis : tout est tracé, logement par logement.' },
  { icon: 'receipt-outline', title: 'Un seul interlocuteur, une facture mensuelle', text: 'Plus de petites factures éparpillées : un récapitulatif clair chaque mois.' },
];

const price = (p: number | null) => `${p == null ? '[PRIX]' : String(p).replace('.', ',')} € / mois`;

/* PRO — présentation de l'offre */
export function ProScreen() {
  const { push } = useStore();
  return (
    <Screen title="Dépanvisio Pro" footer={<Btn label="Être recontacté" onPress={() => push({ name: 'PRO_CONTACT' })} />}>
      <View style={st.hero}>
        <Text style={st.kicker}>Agences · Syndics · Gestionnaires</Text>
        <Text style={st.heroTitle}>Vos locataires dépannés en visio, sans déplacement inutile</Text>
      </View>
      <Gap />
      {BENEFITS.map((b) => (
        <View key={b.title} style={st.benefit}>
          <View style={st.benefitIcon}>
            <Ionicons name={b.icon} size={22} color="#1D4ED8" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={st.benefitTitle}>{b.title}</Text>
            <P muted>{b.text}</P>
          </View>
        </View>
      ))}
      <H2>Nos formules</H2>
      <View style={st.plans}>
        {PRO_PLANS.map((p) => (
          <View key={p.id} style={[st.plan, p.highlight && { borderColor: C.primary, borderWidth: 2 }]}>
            {p.highlight ? <Badge label="Le plus complet" /> : <View style={{ height: 22 }} />}
            <Text style={st.planName}>{p.name}</Text>
            <Text style={st.planScope}>{p.scope}</Text>
            <Text style={st.planPrice}>{price(p.price)}</Text>
            <Text style={st.planHt}>HT, sans engagement</Text>
          </View>
        ))}
      </View>
      <P muted>Les deux formules incluent les visios illimitées, les comptes rendus PDF et la facture mensuelle. Les interventions sur place font l’objet d’un devis.</P>
    </Screen>
  );
}

/* PRO_CONTACT — formulaire « Être recontacté » (envoi simulé : gardé sur le téléphone) */
export function ProContactScreen() {
  const { back, reset } = useStore();
  const [f, setF] = useState({ structure: '', name: '', email: '', phone: '', dwellings: '' });
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));

  const send = async () => {
    if (!f.structure.trim() || !f.name.trim()) return Alert.alert('Champs manquants', 'Indiquez votre structure et votre nom.');
    if (!EMAIL_RE.test(f.email.trim())) return Alert.alert('E-mail invalide', 'Vérifiez votre adresse e-mail.');
    if (f.phone.replace(/\D/g, '').length < 10) return Alert.alert('Téléphone invalide', 'Indiquez un numéro à 10 chiffres.');
    setBusy(true);
    // PROTOTYPE : envoi simulé. TODO : enregistrer la demande (table Supabase ou e-mail commercial).
    const lead: ProLead = { ...f, structure: f.structure.trim(), name: f.name.trim(), email: f.email.trim(), at: new Date().toISOString() };
    try {
      const prev = JSON.parse((await AsyncStorage.getItem(LEADS_KEY)) ?? '[]');
      await AsyncStorage.setItem(LEADS_KEY, JSON.stringify([...prev, lead]));
    } catch {
      // stockage indisponible : la confirmation reste affichée
    }
    await new Promise((r) => setTimeout(r, 600));
    setBusy(false);
    setSent(true);
  };

  if (sent) {
    return (
      <Screen title="Dépanvisio Pro" hideBack>
        <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
          <Ionicons name="checkmark-circle" size={48} color={C.ok} />
          <Gap h={10} />
          <Text style={st.doneTitle}>On vous rappelle sous 24 h</Text>
          <P muted>Merci {f.name.split(' ')[0]} ! Un conseiller vous contacte au {f.phone} pour adapter l’offre à {f.dwellings ? `vos ${f.dwellings} logements` : 'votre parc'}.</P>
          <Gap />
          <Btn label="Retour" onPress={() => reset({ name: 'CP' })} style={{ alignSelf: 'stretch' }} />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen title="Être recontacté" footer={<Btn label={busy ? 'Envoi…' : 'Envoyer'} onPress={send} disabled={busy} />}>
      <P muted>Laissez vos coordonnées : un conseiller vous rappelle pour vous présenter Dépanvisio Pro.</P>
      <Gap />
      <Field label="Structure" value={f.structure} onChangeText={(v) => set({ structure: v })} placeholder="Agence, syndic, gestionnaire…" />
      <Field label="Nom" value={f.name} onChangeText={(v) => set({ name: v })} autoCapitalize="words" />
      <Field label="E-mail" value={f.email} onChangeText={(v) => set({ email: v })} keyboardType="email-address" autoCapitalize="none" />
      <Field label="Téléphone" value={f.phone} onChangeText={(v) => set({ phone: v })} keyboardType="phone-pad" />
      <Field label="Nombre de logements" value={f.dwellings} onChangeText={(v) => set({ dwellings: v.replace(/\D/g, '') })} keyboardType="number-pad" placeholder="Ex : 120" />
      <Text style={st.legal}>Vos coordonnées servent uniquement à vous recontacter au sujet de Dépanvisio Pro.</Text>
    </Screen>
  );
}

function Field({ label, ...input }: { label: string; value: string; onChangeText: (v: string) => void; placeholder?: string; keyboardType?: KeyboardTypeOptions; autoCapitalize?: 'none' | 'words' | 'sentences' }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={st.label}>{label}</Text>
      <TextInput {...input} placeholderTextColor={C.muted} style={st.input} />
    </View>
  );
}

const st = StyleSheet.create({
  hero: { backgroundColor: C.primary, borderRadius: 20, padding: 20 },
  kicker: { color: '#BFD3FF', fontWeight: '700', textTransform: 'uppercase', fontSize: 12, letterSpacing: 1 },
  heroTitle: { color: '#fff', fontSize: 23, fontWeight: '800', marginTop: 8, lineHeight: 29 },
  benefit: { flexDirection: 'row', backgroundColor: C.card, borderRadius: 16, padding: 14, marginBottom: 10, borderWidth: StyleSheet.hairlineWidth, borderColor: C.border },
  benefitIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  benefitTitle: { fontSize: 15, fontWeight: '700', color: C.text, marginBottom: 2 },
  plans: { flexDirection: 'row', marginBottom: 10 },
  plan: { flex: 1, backgroundColor: C.card, borderRadius: 16, padding: 14, marginHorizontal: 4, borderWidth: 1, borderColor: C.border },
  planName: { fontSize: 18, fontWeight: '800', color: C.text, marginTop: 8 },
  planScope: { fontSize: 13, color: C.muted, marginTop: 2, minHeight: 34 },
  planPrice: { fontSize: 18, fontWeight: '800', color: C.primary, marginTop: 8 },
  planHt: { fontSize: 11, color: C.muted, marginTop: 2 },
  doneTitle: { fontSize: 20, fontWeight: '800', color: C.text, marginBottom: 6, textAlign: 'center' },
  label: { fontSize: 14, fontWeight: '700', color: C.text, marginBottom: 6 },
  input: { height: 48, backgroundColor: C.card, borderRadius: 12, borderWidth: 1, borderColor: C.border, paddingHorizontal: 12, fontSize: 15, color: C.text },
  legal: { fontSize: 12, color: C.muted, marginTop: 4 },
});
