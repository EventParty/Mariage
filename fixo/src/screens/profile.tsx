import React, { useState } from 'react';
import { Alert, KeyboardTypeOptions, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { CATEGORIES, CategoryId, ClientProfile, ExpertProfile, HOUSING } from '../data';
import { attempt, useStore } from '../store';
import { Avatar, Btn, C, Card, Chip, Gap, H2, P, Screen } from '../ui';

// Profils modifiables. Prototype : les changements vivent en mémoire et sont perdus au redémarrage.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/* EP — Profil expert */
export function ExpertProfileScreen() {
  const { expert, setExpert, back, signOut } = useStore();
  const [form, setForm] = useState<ExpertProfile>(expert);
  const [busy, setBusy] = useState(false);
  const [price, setPrice] = useState(String(expert.price));
  const set = (p: Partial<ExpertProfile>) => setForm((f) => ({ ...f, ...p }));
  const open = CATEGORIES.filter((c) => c.available);

  const pickPhoto = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.6 });
      if (!res.canceled) set({ photoUri: res.assets[0].uri });
    } catch (e) {
      Alert.alert('Erreur', String(e));
    }
  };

  const toggleCat = (id: CategoryId) =>
    set({ categories: form.categories.includes(id) ? form.categories.filter((c) => c !== id) : [...form.categories, id] });

  const save = async () => {
    const p = Number(price.replace(',', '.'));
    if (!form.name.trim()) return Alert.alert('Nom manquant', 'Indiquez votre prénom ou nom.');
    if (!form.categories.length) return Alert.alert('Aucune catégorie', 'Choisissez au moins une catégorie traitée.');
    if (!Number.isFinite(p) || p < 5 || p > 200) return Alert.alert('Tarif invalide', 'Le tarif de la visio doit être entre 5 et 200 €.');
    setBusy(true);
    const ok = await attempt(
      () => setExpert({ ...form, name: form.name.trim(), company: form.company.trim(), title: form.title.trim(), zone: form.zone.trim(), bio: form.bio.trim(), price: Math.round(p) }),
      (m) => Alert.alert('Enregistrement impossible', m),
    );
    setBusy(false);
    if (ok) back();
  };

  return (
    <Screen title="Mon profil expert" footer={<Btn label={busy ? 'Enregistrement…' : 'Enregistrer'} onPress={save} disabled={busy} />}>
      <View style={{ alignItems: 'center', marginBottom: 16 }}>
        <Pressable onPress={pickPhoto} accessibilityLabel="Changer la photo">
          <Avatar initial={form.name[0] ?? '?'} size={96} uri={form.photoUri} />
          <View style={st.camBadge}>
            <Ionicons name="camera" size={16} color="#fff" />
          </View>
        </Pressable>
        {form.photoUri ? (
          <Pressable onPress={() => set({ photoUri: undefined })} hitSlop={8}>
            <Text style={st.link}>Retirer la photo</Text>
          </Pressable>
        ) : (
          <P muted>Touchez pour ajouter une photo</P>
        )}
      </View>

      <Field label="Prénom ou nom" value={form.name} onChangeText={(v) => set({ name: v })} />
      <Field label="Entreprise" value={form.company} onChangeText={(v) => set({ company: v })} />
      <Field label="Métier et qualifications" value={form.title} onChangeText={(v) => set({ title: v })} placeholder="Ex : Électricien IRVE Q1/Q2" />
      <Field label="Présentation" value={form.bio} onChangeText={(v) => set({ bio: v })} multiline hint="Affichée au client dans la salle d’attente." />

      <H2>Catégories traitées</H2>
      <P muted>Les autres apparaissent « Bientôt » côté client.</P>
      <Gap h={8} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {open.map((c) => (
          <Chip key={c.id} label={`${c.emoji} ${c.label}`} selected={form.categories.includes(c.id as CategoryId)} onPress={() => toggleCat(c.id as CategoryId)} />
        ))}
      </View>
      <Gap />

      <Field label="Zone d’intervention" value={form.zone} onChangeText={(v) => set({ zone: v })} placeholder="Ex : Lyon et alentours (30 km)" />
      <Field label="Tarif de la visio (€ TTC)" value={price} onChangeText={setPrice} keyboardType="number-pad" hint="Affiché partout dans le parcours client." />
      <SignOut onPress={signOut} />
    </Screen>
  );
}

/* CP — Profil client */
export function ClientProfileScreen() {
  const { client, setClient, back, signOut, session } = useStore();
  const [form, setForm] = useState<ClientProfile>({ ...client, email: client.email || session?.user.email || '' });
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<ClientProfile>) => setForm((f) => ({ ...f, ...p }));

  const save = async () => {
    const email = form.email.trim();
    if (email && !EMAIL_RE.test(email)) return Alert.alert('E-mail invalide', 'Vérifiez votre adresse e-mail.');
    setBusy(true);
    const ok = await attempt(
      () => setClient({ name: form.name.trim(), email, phone: form.phone.trim(), address: form.address.trim(), housing: form.housing }),
      (m) => Alert.alert('Enregistrement impossible', m),
    );
    setBusy(false);
    if (ok) back();
  };

  return (
    <Screen title="Mon profil" footer={<Btn label={busy ? 'Enregistrement…' : 'Enregistrer'} onPress={save} disabled={busy} />}>
      <View style={{ alignItems: 'center', marginBottom: 16 }}>
        {form.name ? <Avatar initial={form.name[0]} size={80} color={C.primary} /> : <Ionicons name="person-circle-outline" size={84} color={C.primary} />}
      </View>
      <Card style={{ backgroundColor: C.primarySoft, borderColor: C.primarySoft }}>
        <P>Ces informations sont transmises à l’expert avec votre demande, pour préparer la visio et un éventuel déplacement.</P>
      </Card>
      <Field label="Prénom et nom" value={form.name} onChangeText={(v) => set({ name: v })} autoCapitalize="words" />
      <Field label="E-mail" value={form.email} onChangeText={(v) => set({ email: v })} keyboardType="email-address" autoCapitalize="none" />
      <Field label="Téléphone" value={form.phone} onChangeText={(v) => set({ phone: v })} keyboardType="phone-pad" />
      <Field label="Adresse" value={form.address} onChangeText={(v) => set({ address: v })} multiline hint="Utilisée seulement si une intervention est nécessaire." />
      <H2>Type de logement</H2>
      <P muted>Prérempli dans vos prochaines demandes.</P>
      <Gap h={8} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {HOUSING.map((h) => (
          <Chip key={h} label={h} selected={form.housing === h} onPress={() => set({ housing: form.housing === h ? undefined : h })} />
        ))}
      </View>
      <SignOut onPress={signOut} />
    </Screen>
  );
}

function SignOut({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      onPress={() =>
        Alert.alert('Se déconnecter ?', undefined, [
          { text: 'Annuler', style: 'cancel' },
          { text: 'Se déconnecter', style: 'destructive', onPress },
        ])
      }
      style={st.signOut}
      hitSlop={8}
    >
      <Ionicons name="log-out-outline" size={18} color={C.danger} />
      <Text style={{ color: C.danger, fontWeight: '700', marginLeft: 6 }}>Se déconnecter</Text>
    </Pressable>
  );
}

function Field({
  label,
  hint,
  multiline,
  ...input
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  hint?: string;
  placeholder?: string;
  multiline?: boolean;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: 'none' | 'words' | 'sentences';
}) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={st.label}>{label}</Text>
      <TextInput {...input} multiline={multiline} placeholderTextColor={C.muted} style={[st.input, multiline && { minHeight: 80, textAlignVertical: 'top', paddingTop: 12 }]} />
      {hint ? <Text style={st.hint}>{hint}</Text> : null}
    </View>
  );
}

const st = StyleSheet.create({
  label: { fontSize: 14, fontWeight: '700', color: C.text, marginBottom: 6 },
  hint: { fontSize: 12, color: C.muted, marginTop: 4 },
  input: { minHeight: 48, backgroundColor: C.card, borderRadius: 12, borderWidth: 1, borderColor: C.border, paddingHorizontal: 12, fontSize: 15, color: C.text },
  camBadge: { position: 'absolute', right: 0, bottom: 0, width: 30, height: 30, borderRadius: 15, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#fff' },
  signOut: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 14, marginTop: 8 },
  link: { color: C.primary, fontWeight: '600', marginTop: 8 },
});
