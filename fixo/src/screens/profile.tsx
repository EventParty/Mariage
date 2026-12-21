import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardTypeOptions, Pressable, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { CATEGORIES, CategoryId, ClientProfile, ExpertProfile, HOUSING, PRICE_MAX, PRICE_MIN, isProOnly } from '../data';
import { exportMyData } from '../lib/api';
import { AuthCancelled } from '../lib/socialAuth';
import { AddressParts, citiesForPostalCode, isPostalCode, joinAddress, splitAddress } from '../lib/address';
import { GuestLoginCard, HeaderLoginButton } from './auth';
import { ArtisanEntry, ProStatusCard } from './verification';
import { attempt, useStore } from '../store';
import { Avatar, Btn, C, Card, Chip, Gap, H2, P, Screen } from '../ui';

// Profils modifiables. Prototype : les changements vivent en mémoire et sont perdus au redémarrage.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/* EP — Profil expert */
export function ExpertProfileScreen() {
  const { expert, setExpert, back, signOut, canGoBack, push } = useStore();
  const [form, setForm] = useState<ExpertProfile>(expert);
  const [busy, setBusy] = useState(false);
  const [price, setPrice] = useState(String(expert.price));
  const set = (p: Partial<ExpertProfile>) => setForm((f) => ({ ...f, ...p }));
  const { pro } = useStore();
  // Particulier : jamais électricité, VMC, borne ni chauffage (refusé aussi par la base).
  const open = CATEGORIES.filter((c) => c.available && (pro.kind !== 'particulier' || !isProOnly(c.id)));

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
    if (!Number.isFinite(p) || p < PRICE_MIN || p > PRICE_MAX) return Alert.alert('Tarif invalide', `Le tarif de la visio doit être entre ${PRICE_MIN} et ${PRICE_MAX} €.`);
    setBusy(true);
    const ok = await attempt(
      () => setExpert({ ...form, name: form.name.trim(), company: form.company.trim(), title: form.title.trim(), zone: form.zone.trim(), bio: form.bio.trim(), price: Math.round(p) }),
      (m) => Alert.alert('Enregistrement impossible', m),
    );
    setBusy(false);
    if (ok) {
      if (canGoBack) back();
      else Alert.alert('Profil enregistré');
    }
  };

  return (
    <Screen title="Mon profil" footer={<Btn label={busy ? 'Enregistrement…' : 'Enregistrer'} onPress={save} disabled={busy} />}>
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
      {pro.kind === 'particulier' ? null : <Field label="Entreprise" value={form.company} onChangeText={(v) => set({ company: v })} />}
      <Field label="Métier et qualifications" value={form.title} onChangeText={(v) => set({ title: v })} placeholder="Ex : Électricien IRVE Q1/Q2" />
      <Field label="Présentation" value={form.bio} onChangeText={(v) => set({ bio: v })} multiline hint="Affichée au client dans la salle d’attente." />

      <H2>Catégories traitées</H2>
      <P muted>Vous recevez les demandes de ces catégories.{pro.kind === 'particulier' ? ' Électricité, VMC, bornes et chauffage sont réservés aux artisans vérifiés.' : ''}</P>
      <Gap h={8} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {open.map((c) => (
          <Chip key={c.id} label={c.label} selected={form.categories.includes(c.id as CategoryId)} onPress={() => toggleCat(c.id as CategoryId)} />
        ))}
      </View>
      <Gap />

      <Field label="Zone d’intervention" value={form.zone} onChangeText={(v) => set({ zone: v })} placeholder="Ex : Lyon et alentours (30 km)" />
      <Field label="Tarif de la visio (€ TTC)" value={price} onChangeText={setPrice} keyboardType="number-pad" hint={`Entre ${PRICE_MIN} et ${PRICE_MAX} €. Le client voit la fourchette des tarifs du domaine et ne paie que le vôtre si vous prenez sa demande.`} />
      <ProStatusCard />
      <H2>Facturation</H2>
      {pro.kind === 'particulier' ? null : <Row icon="business-outline" label="Mes informations de facturation" onPress={() => push({ name: 'BILLING' })} />}
      <Row icon="bar-chart-outline" label="Mes relevés mensuels" onPress={() => push({ name: 'STATEMENT' })} />
      <MyData expert />
      <SignOut onPress={signOut} />
    </Screen>
  );
}

/* CP — Profil client */
export function ClientProfileScreen() {
  const { session } = useStore();
  if (!session) return <GuestProfile />;
  return <ClientProfileForm />;
}

/* Visiteur sans compte : invitation à se connecter + documents juridiques. */
function GuestProfile() {
  const { push } = useStore();
  return (
    <Screen title="Mon profil" right={<HeaderLoginButton />}>
      <GuestLoginCard text="Pour enregistrer vos coordonnées et suivre vos demandes. Pas encore de compte ? Il est créé automatiquement." />
      <ProEntry />
      <ArtisanEntry />
      <H2>Informations</H2>
      <Row icon="document-text-outline" label="Politique de confidentialité" onPress={() => push({ name: 'LEGAL', doc: 'privacy' })} />
      <Row icon="reader-outline" label="Conditions générales (CGU / CGV)" onPress={() => push({ name: 'LEGAL', doc: 'terms' })} />
      <Row icon="information-circle-outline" label="Mentions légales" onPress={() => push({ name: 'LEGAL', doc: 'mentions' })} />
    </Screen>
  );
}

function ClientProfileForm() {
  const { client, setClient, back, signOut, session, canGoBack } = useStore();
  const [form, setForm] = useState<ClientProfile>({ ...client, email: client.email || session?.user.email || '' });
  const [addr, setAddr] = useState<AddressParts>(() => splitAddress(client.address));
  const [cities, setCities] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<ClientProfile>) => setForm((f) => ({ ...f, ...p }));

  // Code postal complet → communes correspondantes (une seule : ville remplie automatiquement).
  useEffect(() => {
    let alive = true;
    if (!isPostalCode(addr.postalCode)) {
      setCities([]);
      return;
    }
    citiesForPostalCode(addr.postalCode).then((list) => {
      if (!alive) return;
      setCities(list);
      if (list.length === 1) setAddr((a) => ({ ...a, city: list[0] }));
      // Plusieurs communes : on garde la ville si elle en fait partie (casse ignorée), sinon on laisse choisir.
      else if (list.length > 1)
        setAddr((a) => {
          const match = list.find((c) => c.toLowerCase() === a.city.trim().toLowerCase());
          return { ...a, city: match ?? '' };
        });
    });
    return () => {
      alive = false;
    };
  }, [addr.postalCode]);

  const save = async () => {
    const email = form.email.trim();
    if (email && !EMAIL_RE.test(email)) return Alert.alert('E-mail invalide', 'Vérifiez votre adresse e-mail.');
    if (addr.postalCode.trim() && !isPostalCode(addr.postalCode)) return Alert.alert('Code postal invalide', 'Le code postal doit comporter 5 chiffres.');
    if ((addr.street.trim() || addr.postalCode.trim()) && !addr.city.trim()) return Alert.alert('Ville manquante', 'Indiquez la ville.');
    setBusy(true);
    const ok = await attempt(
      () => setClient({ name: form.name.trim(), email, phone: form.phone.trim(), address: joinAddress(addr), housing: form.housing }),
      (m) => Alert.alert('Enregistrement impossible', m),
    );
    setBusy(false);
    if (ok) {
      if (canGoBack) back();
      else Alert.alert('Profil enregistré');
    }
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
      <Field label="Adresse" value={addr.street} onChangeText={(v) => setAddr((a) => ({ ...a, street: v }))} placeholder="N° et rue" autoComplete="street-address" />
      <View style={{ flexDirection: 'row' }}>
        <View style={{ width: '38%', marginRight: 10 }}>
          <Field
            label="Code postal"
            value={addr.postalCode}
            onChangeText={(v) => setAddr((a) => ({ ...a, postalCode: v.replace(/\D/g, '').slice(0, 5) }))}
            keyboardType="number-pad"
            maxLength={5}
            autoComplete="postal-code"
          />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Ville" value={addr.city} onChangeText={(v) => setAddr((a) => ({ ...a, city: v }))} autoCapitalize="words" />
        </View>
      </View>
      {cities.length > 1 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: -6, marginBottom: 8 }}>
          {cities.map((c) => (
            <Chip key={c} label={c} selected={addr.city === c} onPress={() => setAddr((a) => ({ ...a, city: c }))} />
          ))}
        </View>
      ) : null}
      <Text style={[st.hint, { marginTop: -8, marginBottom: 14 }]}>Utilisée seulement si une intervention est nécessaire.</Text>
      <H2>Type de logement</H2>
      <P muted>Prérempli dans vos prochaines demandes.</P>
      <Gap h={8} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {HOUSING.map((h) => (
          <Chip key={h} label={h} selected={form.housing === h} onPress={() => set({ housing: form.housing === h ? undefined : h })} />
        ))}
      </View>
      <ProEntry />
      <ArtisanEntry />
      <MyData />
      <SignOut onPress={signOut} />
    </Screen>
  );
}

/* « Mes données » : documents juridiques, export (accès / portabilité) et suppression du compte (effacement). */
function MyData({ expert }: { expert?: boolean }) {
  const { me, push, deleteAccount } = useStore();
  const [busy, setBusy] = useState<'export' | 'delete' | null>(null);

  const doExport = async () => {
    if (!me) return;
    setBusy('export');
    const ok = await attempt(async () => {
      const data = await exportMyData(me);
      await Share.share({ title: 'Mes données Dépanlive', message: JSON.stringify(data, null, 2) });
    }, (m) => Alert.alert('Export impossible', m));
    setBusy(null);
    return ok;
  };

  const confirmDelete = () =>
    Alert.alert(
      'Supprimer mon compte ?',
      'Votre profil, vos demandes, photos, comptes rendus, devis et avis seront définitivement effacés. Cette action est irréversible. Si vous utilisez « Se connecter avec Apple », Apple vous demandera une dernière confirmation.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer définitivement',
          style: 'destructive',
          onPress: async () => {
            setBusy('delete');
            let cancelled = false;
            const ok = await attempt(
              async () => {
                try {
                  await deleteAccount();
                } catch (e) {
                  // Confirmation Apple annulée : rien n'est supprimé, pas de message d'erreur.
                  if (e instanceof AuthCancelled) cancelled = true;
                  else throw e;
                }
              },
              (m) => Alert.alert('Suppression impossible', m),
            );
            setBusy(null);
            if (ok && !cancelled) Alert.alert('Compte supprimé', 'Vos données ont été effacées.');
          },
        },
      ],
    );

  return (
    <View style={st.data}>
      <H2>Mes données</H2>
      <Row icon="document-text-outline" label="Politique de confidentialité" onPress={() => push({ name: 'LEGAL', doc: 'privacy' })} />
      <Row icon="reader-outline" label="Conditions générales (CGU / CGV)" onPress={() => push({ name: 'LEGAL', doc: 'terms' })} />
      <Row icon="information-circle-outline" label="Mentions légales" onPress={() => push({ name: 'LEGAL', doc: 'mentions' })} />
      <Row icon="download-outline" label="Télécharger mes données" onPress={doExport} busy={busy === 'export'} />
      {expert ? (
        <P muted>Le compte expert ne peut pas être supprimé depuis l’app : il porte l’historique des clients. Contactez le support.</P>
      ) : (
        <Row icon="trash-outline" label="Supprimer mon compte" danger onPress={confirmDelete} busy={busy === 'delete'} />
      )}
    </View>
  );
}

/** Accès à l'offre Dépanlive Pro (agences, syndics, gestionnaires). */
function ProEntry() {
  const { push } = useStore();
  return (
    <Pressable onPress={() => push({ name: 'PRO' })} style={({ pressed }) => [st.proEntry, pressed && { opacity: 0.8 }]} accessibilityRole="button">
      <View style={st.proIcon}>
        <Ionicons name="business-outline" size={22} color="#1D4ED8" />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontWeight: '700', fontSize: 15, color: C.text }}>Vous êtes une agence ou un syndic ?</Text>
        <Text style={{ color: C.muted, fontSize: 13, marginTop: 2 }}>Découvrez Dépanlive Pro pour vos locataires</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={C.muted} />
    </Pressable>
  );
}

export function Row({ icon, label, onPress, danger, busy }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string; onPress: () => void; danger?: boolean; busy?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={busy} style={({ pressed }) => [st.row, pressed && { opacity: 0.7 }]}>
      <Ionicons name={icon} size={20} color={danger ? C.danger : C.primary} />
      <Text style={[st.rowText, danger && { color: C.danger }]}>{label}</Text>
      {busy ? <ActivityIndicator size="small" color={C.primary} /> : <Ionicons name="chevron-forward" size={18} color={C.muted} />}
    </Pressable>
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

export function Field({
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
  maxLength?: number;
  autoComplete?: React.ComponentProps<typeof TextInput>['autoComplete'];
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
  data: { marginTop: 8 },
  proEntry: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 16, padding: 14, marginTop: 8, marginBottom: 14, borderWidth: 1, borderColor: C.primarySoft },
  proIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13, marginBottom: 8, borderWidth: StyleSheet.hairlineWidth, borderColor: C.border },
  rowText: { flex: 1, marginLeft: 10, fontSize: 15, fontWeight: '600', color: C.text },
  signOut: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 14, marginTop: 8 },
  link: { color: C.primary, fontWeight: '600', marginTop: 8 },
});
