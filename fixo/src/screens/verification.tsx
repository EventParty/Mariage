// Vérification des artisans : candidature (SIRET + attestation RC Pro), validation par l'administrateur,
// badge « Pro vérifié » et rappels d'expiration. Règles d'accès garanties en base (script SQL 6).
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Linking, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { CATEGORIES, CategoryId, ProApplication, categoryLabel, isProOnly } from '../data';
import * as api from '../lib/api';
import { attempt, useStore } from '../store';
import { Badge, Btn, C, Card, Chip, Gap, H1, H2, P, Screen, VerifiedBadge } from '../ui';
import { GuestCard } from './client';

/* ---------- Dates ---------- */

/** « 31/12/2027 » → « 2027-12-31 » (ou null si la date n'existe pas). */
export function parseFrDate(v: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(v.trim());
  if (!m) return null;
  const [, d, mo, y] = m.map(Number) as unknown as number[];
  const date = new Date(y, mo - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return null;
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** « 2027-12-31 » → « 31/12/2027 ». */
export const frDate = (iso?: string) => (iso ? iso.split('-').reverse().join('/') : '');

/** Saisie JJ/MM/AAAA : les barres s'ajoutent toutes seules. */
const maskDate = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 8);
  return [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join('/');
};

/** Jours restants avant la fin de l'attestation (négatif si expirée). */
export const daysLeft = (iso?: string) => {
  if (!iso) return undefined;
  const [y, m, d] = iso.split('-').map(Number);
  const end = new Date(y, m - 1, d).getTime();
  const t = new Date();
  const today = new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime();
  return Math.round((end - today) / 86_400_000);
};

/* ---------- PRO_APPLY : candidature artisan ou renouvellement ---------- */

export function ProApplyScreen({ renewal }: { renewal?: boolean }) {
  const { session, me, push, pro } = useStore();
  const [apps, setApps] = useState<ProApplication[] | null>(null);
  const [sent, setSent] = useState(false);

  const load = useCallback(() => {
    if (me) api.fetchMyApplications(me).then(setApps);
  }, [me]);
  useEffect(load, [load]);

  const title = renewal ? 'Mon attestation' : 'Devenir artisan';
  if (!session) {
    return (
      <Screen title={title}>
        <ArtisanPitch />
        <GuestCard text="Créez votre compte en 30 secondes : vous revenez ici pour terminer votre inscription." onPress={() => push({ name: 'AUTH', signup: true, thenBack: true })} label="Créer mon compte" />
      </Screen>
    );
  }
  if (!apps) {
    return (
      <Screen title={title}>
        <ActivityIndicator color={C.primary} style={{ marginTop: 40 }} />
      </Screen>
    );
  }
  const pending = apps.find((a) => a.status === 'en_attente');
  if (sent || pending) return <PendingScreen title={title} app={pending} justSent={sent} onReload={load} />;
  // (Un particulier déjà validé qui veut devenir artisan voit le formulaire.)
  const upgrading = pro.kind === 'particulier' && apps[0]?.applicant === 'particulier';
  if (!renewal && apps[0]?.status === 'validee' && !upgrading) return <ApprovedScreen title={title} particulier={apps[0].applicant === 'particulier'} />;
  const refused = apps[0]?.status === 'refusee' ? apps[0] : undefined;
  return (
    <ApplyForm
      renewal={renewal}
      title={title}
      refused={refused}
      onSent={() => {
        setSent(true);
        load();
      }}
    />
  );
}

/** Candidature validée : le compte devient artisan (rechargement du rôle puis tableau de bord). */
function ApprovedScreen({ title, particulier }: { title: string; particulier?: boolean }) {
  const { refresh, reset } = useStore();
  const [busy, setBusy] = useState(false);
  return (
    <Screen
      title={title}
      footer={
        <Btn
          label={busy ? 'Ouverture…' : 'Accéder à mon espace artisan'}
          disabled={busy}
          onPress={async () => {
            setBusy(true);
            await refresh().catch(() => undefined);
            setBusy(false);
            reset({ name: 'E0' });
          }}
        />
      }
    >
      <View style={{ alignItems: 'center', paddingVertical: 24 }}>
        <View style={[st.bigIcon, { backgroundColor: C.okSoft }]}>
          <Ionicons name="shield-checkmark" size={36} color={C.ok} />
        </View>
        <Gap />
        <H2>Bienvenue chez Dépanéo !</H2>
        <Text style={st.center}>
          {particulier
            ? 'Votre profil d’intervenant particulier est validé. Vous recevrez les demandes de vos domaines. Complétez votre présentation dans Mon profil.'
            : 'Votre profil est validé : vous avez le badge « Pro vérifié ». Complétez votre présentation et votre tarif dans Mon profil.'}
        </Text>
      </View>
    </Screen>
  );
}

function ArtisanPitch() {
  return (
    <>
      <H1>Rejoignez Dépanéo</H1>
      <P muted>Dépannez des particuliers en visio depuis votre téléphone, et décrochez des chantiers près de chez vous.</P>
      <Gap />
      <Card>
        <Step icon="business-outline" text="Votre SIRET, contrôlé automatiquement dans l’annuaire officiel des entreprises" />
        <Step icon="document-text-outline" text="Une photo de votre attestation d’assurance RC Pro en cours de validité" />
        <Step icon="shield-checkmark-outline" text="Dépanéo valide votre profil sous 48 h : vous recevez le badge « Pro vérifié »" />
      </Card>
      <P muted>Pas d’entreprise ? Choisissez « Particulier bricoleur » ci-dessous et déclarez simplement vos compétences.</P>
    </>
  );
}

function Step({ icon, text }: { icon: React.ComponentProps<typeof Ionicons>['name']; text: string }) {
  return (
    <View style={st.step}>
      <Ionicons name={icon} size={20} color={C.primary} />
      <Text style={st.stepText}>{text}</Text>
    </View>
  );
}

function PendingScreen({ title, app, justSent, onReload }: { title: string; app?: ProApplication; justSent: boolean; onReload: () => void }) {
  const { back, canGoBack } = useStore();
  return (
    <Screen title={title} footer={canGoBack ? <Btn label="Retour" variant="secondary" onPress={back} /> : undefined}>
      <View style={{ alignItems: 'center', paddingVertical: 24 }}>
        <View style={st.bigIcon}>
          <Ionicons name="hourglass-outline" size={36} color={C.primary} />
        </View>
        <Gap />
        <H2>{justSent ? 'Candidature envoyée' : 'Candidature en cours d’examen'}</H2>
        <Text style={st.center}>Dépanéo vérifie vos documents et vous répond sous 48 h. La décision s’affichera sur cet écran.</Text>
        <Pressable onPress={onReload} hitSlop={8} style={{ marginTop: 10 }}>
          <Text style={st.link}>Actualiser</Text>
        </Pressable>
      </View>
      {app ? (
        <Card>
          <InfoLine label="SIRET" value={api.formatSiret(app.siret)} />
          <InfoLine label="Entreprise" value={app.company || '—'} />
          <InfoLine label="Assurance RC Pro" value={`${app.insurer || '—'} · jusqu’au ${frDate(app.expiresOn)}`} />
        </Card>
      ) : null}
    </Screen>
  );
}

function ApplyForm({ renewal, title, refused, onSent }: { renewal?: boolean; title: string; refused?: ProApplication; onSent: () => void }) {
  const { me, client, pro, expert, role } = useStore();
  const isRenewal = !!renewal && role === 'expert';
  // SIRET demandé à l'inscription, et au renouvellement s'il n'a jamais été enregistré (artisan créé avant le script 6).
  const needSiret = !isRenewal || !pro.siret;
  const [name, setName] = useState(isRenewal ? expert.name : client.name);
  const [phone, setPhone] = useState(client.phone);
  const [siret, setSiret] = useState(api.formatSiret(pro.siret ?? refused?.siret ?? ''));
  const [check, setCheck] = useState<api.SiretCheck | 'loading' | null>(null);
  const [company, setCompany] = useState(refused?.company ?? (isRenewal ? expert.company : ''));
  const [trade, setTrade] = useState(refused?.trade ?? '');
  const [cats, setCats] = useState<CategoryId[]>(refused?.categories?.length ? refused.categories : []);
  const [insurer, setInsurer] = useState(pro.insurer ?? refused?.insurer ?? '');
  const [expires, setExpires] = useState('');
  const [doc, setDoc] = useState<string | undefined>();
  const [certify, setCertify] = useState(false);
  const [busy, setBusy] = useState(false);
  // Inscription : artisan (SIRET + RC Pro) ou particulier bricoleur (compétences sans danger).
  const [applicant, setApplicant] = useState<'pro' | 'particulier'>(refused?.applicant ?? 'pro');
  const isParticulier = !isRenewal && applicant === 'particulier';
  const offered = CATEGORIES.filter((c) => c.available && (!isParticulier || !isProOnly(c.id)));
  const digits = siret.replace(/\D/g, '');

  // SIRET complet et valide → vérification automatique dans l'annuaire des entreprises.
  useEffect(() => {
    if (!needSiret || isParticulier) return;
    if (digits.length !== 14 || !api.isValidSiret(digits)) {
      setCheck(null);
      return;
    }
    let alive = true;
    setCheck('loading');
    api.lookupSiret(digits).then((r) => {
      if (!alive) return;
      setCheck(r);
      if ((r.status === 'ok' || r.status === 'closed') && r.company) setCompany((c) => c || r.company);
    });
    return () => {
      alive = false;
    };
  }, [digits, needSiret, isParticulier]);

  const pickDoc = () =>
    Alert.alert('Attestation RC Pro', 'Photographiez l’attestation à plat, bien éclairée, en entier.', [
      {
        text: 'Prendre une photo',
        onPress: async () => {
          const perm = await ImagePicker.requestCameraPermissionsAsync();
          if (!perm.granted) return Alert.alert('Appareil photo refusé', 'Autorisez l’appareil photo dans les réglages, ou choisissez une image.');
          const r = await ImagePicker.launchCameraAsync({ quality: 0.7 });
          if (!r.canceled) setDoc(r.assets[0].uri);
        },
      },
      {
        text: 'Choisir une image',
        onPress: async () => {
          const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
          if (!r.canceled) setDoc(r.assets[0].uri);
        },
      },
      { text: 'Annuler', style: 'cancel' },
    ]);

  const submitParticulier = async () => {
    if (!me) return;
    if (!name.trim()) return Alert.alert('Nom manquant', 'Indiquez votre prénom et nom.');
    if (!phone.trim()) return Alert.alert('Téléphone manquant', 'Indiquez un numéro où Dépanéo peut vous joindre.');
    const chosen = cats.filter((c) => !isProOnly(c));
    if (!chosen.length) return Alert.alert('Aucune compétence', 'Choisissez au moins un domaine.');
    if (trade.trim().length < 10) return Alert.alert('Expérience', 'Décrivez en quelques mots ce que vous savez faire (10 caractères minimum).');
    if (!certify) return Alert.alert('Engagement requis', 'Cochez la case pour confirmer vos engagements.');
    setBusy(true);
    const ok = await attempt(
      () => api.submitParticulierApplication(me, { fullName: name.trim(), phone: phone.trim(), trade: trade.trim(), categories: chosen }),
      (m) => Alert.alert('Envoi impossible', m),
    );
    setBusy(false);
    if (ok) onSent();
  };

  const submit = async () => {
    if (!me) return;
    if (isParticulier) return submitParticulier();
    const iso = parseFrDate(expires);
    if (!isRenewal && !name.trim()) return Alert.alert('Nom manquant', 'Indiquez votre prénom et nom.');
    if (needSiret) {
      if (!api.isValidSiret(digits)) return Alert.alert('SIRET invalide', 'Le SIRET comporte 14 chiffres (sur votre Kbis ou avis de situation INSEE).');
      if (check && check !== 'loading' && check.status === 'closed') return Alert.alert('Établissement fermé', 'Ce SIRET correspond à un établissement fermé. Indiquez celui de votre activité actuelle.');
      if (check && check !== 'loading' && check.status === 'not_found') return Alert.alert('SIRET introuvable', 'Ce SIRET n’existe pas dans l’annuaire des entreprises. Vérifiez-le.');
    }
    if (!isRenewal) {
      if (!company.trim()) return Alert.alert('Entreprise manquante', 'Indiquez le nom de votre entreprise.');
      if (!trade.trim()) return Alert.alert('Métier manquant', 'Indiquez votre métier et vos qualifications.');
      if (!cats.length) return Alert.alert('Aucune catégorie', 'Choisissez au moins une catégorie.');
    }
    if (!doc) return Alert.alert('Attestation manquante', 'Ajoutez une photo de votre attestation RC Pro.');
    if (!insurer.trim()) return Alert.alert('Assureur manquant', 'Indiquez le nom de votre assureur.');
    if (!iso) return Alert.alert('Date invalide', 'Indiquez la date de fin de validité au format JJ/MM/AAAA.');
    const left = daysLeft(iso) ?? 0;
    if (left <= 0) return Alert.alert('Attestation expirée', 'Cette attestation n’est plus valable : envoyez la plus récente.');
    if (left > 3 * 366) return Alert.alert('Date à vérifier', 'Une attestation RC Pro est en général valable un an. Vérifiez la date de fin.');
    if (!certify) return Alert.alert('Certification requise', 'Cochez la case pour certifier l’authenticité de vos documents.');
    setBusy(true);
    const ok = await attempt(
      () =>
        api.submitProApplication(me, {
          kind: isRenewal ? 'renouvellement' : 'inscription',
          fullName: name.trim(),
          phone: phone.trim(),
          siret: needSiret ? digits : pro.siret!,
          company: company.trim(),
          naf: check && check !== 'loading' && check.status === 'ok' ? check.naf : undefined,
          siretChecked: !!check && check !== 'loading' && check.status === 'ok',
          trade: trade.trim(),
          categories: cats,
          insurer: insurer.trim(),
          expiresOn: iso,
          documentUri: doc,
        }),
      (m) => Alert.alert('Envoi impossible', m),
    );
    setBusy(false);
    if (ok) onSent();
  };

  return (
    <Screen title={title} footer={<Btn label={busy ? 'Envoi…' : 'Envoyer à Dépanéo'} onPress={submit} disabled={busy} />}>
      {isRenewal ? (
        <>
          <H1>Nouvelle attestation</H1>
          <P muted>Envoyez votre attestation RC Pro à jour pour garder le badge « Pro vérifié » et l’accès aux demandes en électricité, VMC, borne et chauffage.</P>
          <Gap />
        </>
      ) : (
        <>
          <ArtisanPitch />
          {pro.kind === 'particulier' ? null : (
            <>
              <Text style={st.label}>Vous êtes</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 }}>
                <Chip label="Artisan (SIRET)" selected={applicant === 'pro'} onPress={() => setApplicant('pro')} />
                <Chip label="Particulier bricoleur" selected={applicant === 'particulier'} onPress={() => setApplicant('particulier')} />
              </View>
            </>
          )}
          {isParticulier ? (
            <P muted>
              Sans entreprise, vous pouvez aider en plomberie, menuiserie, bricolage et électroménager. L’électricité, le gaz, la VMC et les bornes restent réservés aux artisans vérifiés. Le client voit la mention « Particulier ».
            </P>
          ) : null}
          <Gap h={4} />
        </>
      )}

      {isRenewal && needSiret ? (
        <>
          <H2>Votre entreprise</H2>
          <Field
            label="SIRET (14 chiffres)"
            value={siret}
            onChangeText={(v) => setSiret(api.formatSiret(v))}
            keyboardType="number-pad"
            placeholder="934 415 621 00010"
            hint={digits.length === 14 && !api.isValidSiret(digits) ? 'Ce numéro n’est pas un SIRET valide : vérifiez les chiffres.' : 'Pas encore enregistré : il sera vérifié dans l’annuaire officiel des entreprises.'}
          />
          <SiretResult check={check} />
        </>
      ) : null}

      {refused ? (
        <Card style={{ backgroundColor: C.dangerSoft, borderColor: C.dangerSoft }}>
          <Text style={{ fontWeight: '700', color: C.danger }}>Candidature précédente refusée</Text>
          <P>{refused.reviewNote}</P>
        </Card>
      ) : null}

      {!isRenewal ? (
        <>
          <H2>Vous</H2>
          <Field label="Prénom et nom" value={name} onChangeText={setName} autoCapitalize="words" />
          <Field label={isParticulier ? 'Téléphone' : 'Téléphone professionnel'} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
        </>
      ) : null}

      {isParticulier ? (
        <>
          <H2>Vos compétences</H2>
          <Field
            label="Ce que vous savez faire"
            value={trade}
            onChangeText={setTrade}
            placeholder="Ex : 10 ans de bricolage, montage de meubles, petite plomberie (joints, siphons)"
          />
          <Text style={st.label}>Domaines</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 }}>
            {offered.map((c) => (
              <Chip
                key={c.id}
                label={c.label}
                selected={cats.includes(c.id as CategoryId)}
                onPress={() => setCats((l) => (l.includes(c.id as CategoryId) ? l.filter((x) => x !== c.id) : [...l, c.id as CategoryId]))}
              />
            ))}
          </View>
          <Pressable onPress={() => setCertify((v) => !v)} style={st.checkRow} accessibilityRole="checkbox" accessibilityState={{ checked: certify }}>
            <Ionicons name={certify ? 'checkbox' : 'square-outline'} size={24} color={certify ? C.primary : C.muted} />
            <Text style={st.checkText}>
              Je n’interviens que dans mes compétences, je n’indique que des gestes sans danger et je n’oriente jamais un client vers des travaux dangereux (électricité, gaz). Je réponds seul de mes conseils (voir « Engagements des intervenants » dans les conditions générales). Si cette activité devient régulière, je me déclare (micro-entreprise) et je déclare mes revenus.
            </Text>
          </Pressable>
        </>
      ) : null}

      {!isRenewal && !isParticulier ? (
        <>
          <H2>Votre entreprise</H2>
          <Field
            label="SIRET (14 chiffres)"
            value={siret}
            onChangeText={(v) => setSiret(api.formatSiret(v))}
            keyboardType="number-pad"
            placeholder="934 415 621 00010"
            hint={digits.length === 14 && !api.isValidSiret(digits) ? 'Ce numéro n’est pas un SIRET valide : vérifiez les chiffres.' : 'Sur votre Kbis, votre avis de situation INSEE ou vos factures.'}
          />
          <SiretResult check={check} />
          <Field label="Nom de l’entreprise" value={company} onChangeText={setCompany} />
          <Field label="Métier et qualifications" value={trade} onChangeText={setTrade} placeholder="Ex : Électricien IRVE Q1/Q2, Qualifelec" />
          <Text style={st.label}>Catégories que vous traitez</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 }}>
            {offered.map((c) => (
              <Chip
                key={c.id}
                label={c.label}
                selected={cats.includes(c.id as CategoryId)}
                onPress={() => setCats((l) => (l.includes(c.id as CategoryId) ? l.filter((x) => x !== c.id) : [...l, c.id as CategoryId]))}
              />
            ))}
          </View>
        </>
      ) : null}

      {isParticulier ? null : (
      <>
      <H2>Assurance RC Pro</H2>
      <Pressable onPress={pickDoc} style={({ pressed }) => [st.docBox, pressed && { opacity: 0.8 }]} accessibilityRole="button" accessibilityLabel="Ajouter l’attestation">
        {doc ? (
          <Image source={{ uri: doc }} style={st.docImg} resizeMode="cover" />
        ) : (
          <>
            <Ionicons name="camera-outline" size={28} color={C.primary} />
            <Text style={{ color: C.primary, fontWeight: '700', marginTop: 6 }}>Photographier l’attestation</Text>
            <Text style={{ color: C.muted, fontSize: 12, marginTop: 2 }}>ou choisir une image (capture d’écran du PDF)</Text>
          </>
        )}
      </Pressable>
      {doc ? (
        <Pressable onPress={pickDoc} hitSlop={8} style={{ alignSelf: 'center', marginBottom: 12 }}>
          <Text style={{ color: C.primary, fontWeight: '600' }}>Changer la photo</Text>
        </Pressable>
      ) : null}
      <Field label="Assureur" value={insurer} onChangeText={setInsurer} placeholder="Ex : AXA, MAAF, SMABTP…" />
      <Field
        label="Valable jusqu’au"
        value={expires}
        onChangeText={(v) => setExpires(maskDate(v))}
        keyboardType="number-pad"
        placeholder="JJ/MM/AAAA"
        hint="Date de fin indiquée sur l’attestation. Vous serez prévenu un mois avant."
      />

      <Pressable onPress={() => setCertify((v) => !v)} style={st.checkRow} accessibilityRole="checkbox" accessibilityState={{ checked: certify }}>
        <Ionicons name={certify ? 'checkbox' : 'square-outline'} size={24} color={certify ? C.primary : C.muted} />
        <Text style={st.checkText}>
          Je certifie que ces documents sont authentiques et à jour, et j’accepte les « Engagements des intervenants » des conditions générales (je réponds seul de mes conseils, devis et travaux). Un document faux ou périmé entraîne la suppression de mon compte artisan.
        </Text>
      </Pressable>
      </>
      )}
    </Screen>
  );
}

function SiretResult({ check }: { check: api.SiretCheck | 'loading' | null }) {
  if (!check) return null;
  if (check === 'loading')
    return (
      <View style={st.siretBox}>
        <ActivityIndicator size="small" color={C.primary} />
        <Text style={[st.siretText, { color: C.muted }]}>Vérification dans l’annuaire des entreprises…</Text>
      </View>
    );
  const map = {
    ok: { icon: 'checkmark-circle' as const, color: C.ok, bg: C.okSoft, text: check.status === 'ok' ? `${check.company} · ${check.city}\nEntreprise en activité${check.building ? '' : ' (activité principale hors bâtiment : Dépanéo vérifiera)'}` : '' },
    closed: { icon: 'close-circle' as const, color: C.danger, bg: C.dangerSoft, text: `${check.status === 'closed' ? check.company : ''}\nÉtablissement fermé` },
    not_found: { icon: 'alert-circle' as const, color: C.danger, bg: C.dangerSoft, text: 'SIRET introuvable dans l’annuaire des entreprises' },
    unavailable: { icon: 'cloud-offline-outline' as const, color: C.warn, bg: C.warnSoft, text: 'Vérification automatique indisponible : Dépanéo contrôlera votre SIRET à la main.' },
  }[check.status];
  return (
    <View style={[st.siretBox, { backgroundColor: map.bg }]}>
      <Ionicons name={map.icon} size={20} color={map.color} />
      <Text style={[st.siretText, { color: C.text }]}>{map.text}</Text>
    </View>
  );
}

/* ---------- Statut Pro dans « Mon profil » (expert) ---------- */

export function ProStatusCard() {
  const { pro, push } = useStore();
  const left = daysLeft(pro.expiresOn);
  const pendingCount = usePendingCount(pro.isAdmin);
  const issuesCount = useOpenIssuesCount(pro.isAdmin);
  if (pro.kind === 'particulier')
    return (
      <>
        <H2>Votre statut</H2>
        <Card>
          <Badge label="Intervenant particulier" tone="muted" />
          <Gap h={8} />
          <P muted>Vous intervenez en plomberie, menuiserie, bricolage et électroménager. Le client voit la mention « Particulier ». Vous avez créé votre entreprise ? Passez artisan pour obtenir le badge et accéder à toutes les catégories.</P>
          <Gap h={8} />
          <Btn label="Devenir artisan vérifié" variant="secondary" onPress={() => push({ name: 'PRO_APPLY' })} />
        </Card>
        {pro.isAdmin ? <AdminEntry count={pendingCount} /> : null}
        {pro.isAdmin ? <AdminEntry count={issuesCount} issues /> : null}
      </>
    );
  const tone = !pro.verified ? 'danger' : left != null && left <= 30 ? 'warn' : 'ok';
  return (
    <>
      <H2>Vérification Pro</H2>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          {pro.verified ? <VerifiedBadge /> : <Badge label="Badge suspendu" tone="danger" />}
          {tone === 'warn' ? <Badge label={`Expire dans ${left} j`} tone="warn" /> : null}
        </View>
        <InfoLine label="SIRET" value={pro.siret ? api.formatSiret(pro.siret) : 'À envoyer'} />
        <InfoLine label="Assurance RC Pro" value={pro.expiresOn ? `${pro.insurer ?? 'Attestation'} · jusqu’au ${frDate(pro.expiresOn)}` : 'À envoyer'} />
        {!pro.verified ? <P muted>Sans attestation à jour, vous ne pouvez plus accepter les demandes en électricité, VMC, borne ou chauffage.</P> : null}
        <Gap h={8} />
        <Btn label="Envoyer une nouvelle attestation" variant={tone === 'ok' ? 'secondary' : 'primary'} onPress={() => push({ name: 'PRO_APPLY', renewal: true })} />
      </Card>
      {pro.isAdmin ? <AdminEntry count={pendingCount} /> : null}
      {pro.isAdmin ? <AdminEntry count={issuesCount} issues /> : null}
    </>
  );
}

/** Bandeau du tableau de bord : attestation bientôt expirée / badge suspendu, et artisans à valider. */
export function ProDashboardAlerts() {
  const { pro, push, role } = useStore();
  const pendingCount = usePendingCount(pro.isAdmin);
  const issuesCount = useOpenIssuesCount(pro.isAdmin);
  if (role !== 'expert') return null;
  const left = daysLeft(pro.expiresOn);
  const alert = pro.kind === 'particulier'
    ? null
    : !pro.verified
    ? { tone: C.danger, bg: C.dangerSoft, icon: 'alert-circle' as const, text: 'Badge « Pro vérifié » suspendu : envoyez votre attestation RC Pro à jour pour accepter les demandes.' }
    : left != null && left <= 30
      ? { tone: C.warn, bg: C.warnSoft, icon: 'time-outline' as const, text: `Votre attestation RC Pro expire le ${frDate(pro.expiresOn)} (dans ${left} j). Envoyez la nouvelle.` }
      : null;
  return (
    <>
      {alert ? (
        <Pressable onPress={() => push({ name: 'PRO_APPLY', renewal: true })} style={[st.alert, { backgroundColor: alert.bg }]} accessibilityRole="button">
          <Ionicons name={alert.icon} size={20} color={alert.tone} />
          <Text style={[st.alertText, { color: C.text }]}>{alert.text}</Text>
          <Ionicons name="chevron-forward" size={18} color={C.muted} />
        </Pressable>
      ) : null}
      {pro.isAdmin && pendingCount > 0 ? <AdminEntry count={pendingCount} /> : null}
      {pro.isAdmin && issuesCount > 0 ? <AdminEntry count={issuesCount} issues /> : null}
    </>
  );
}

function AdminEntry({ count, issues }: { count: number; issues?: boolean }) {
  const { push } = useStore();
  return (
    <Pressable onPress={() => push({ name: issues ? 'ADMIN_ISSUES' : 'ADMIN_VERIF' })} style={({ pressed }) => [st.adminRow, pressed && { opacity: 0.8 }]} accessibilityRole="button">
      <Ionicons name={issues ? 'flag-outline' : 'people-outline'} size={20} color={C.primary} />
      <Text style={st.adminText}>{issues ? 'Signalements clients' : 'Artisans à valider'}</Text>
      {count > 0 ? <Badge label={String(count)} tone="warn" /> : null}
      <Ionicons name="chevron-forward" size={18} color={C.muted} style={{ marginLeft: 6 }} />
    </Pressable>
  );
}

function usePendingCount(isAdmin: boolean) {
  const { route } = useStore();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (isAdmin) api.fetchPendingApplications().then((l) => setN(l.length));
  }, [isAdmin, route]);
  return n;
}

function useOpenIssuesCount(isAdmin: boolean) {
  const { route, requests } = useStore();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (isAdmin) api.fetchOpenIssues().then((l) => setN(l.length));
  }, [isAdmin, route, requests]);
  return n;
}

/** Entrée « Vous êtes artisan ? » dans le profil client. */
export function ArtisanEntry() {
  const { push } = useStore();
  return (
    <Pressable onPress={() => push({ name: 'PRO_APPLY' })} style={({ pressed }) => [st.adminRow, { marginTop: 0 }, pressed && { opacity: 0.8 }]} accessibilityRole="button">
      <Ionicons name="construct-outline" size={20} color={C.primary} />
      <View style={{ flex: 1, marginLeft: 10 }}>
        <Text style={{ fontWeight: '700', fontSize: 15, color: C.text }}>Vous êtes artisan ou bricoleur ?</Text>
        <Text style={{ color: C.muted, fontSize: 13, marginTop: 2 }}>Rejoignez Dépanéo et dépannez en visio, avec ou sans entreprise</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={C.muted} />
    </Pressable>
  );
}

/* ---------- ADMIN_VERIF : validation des artisans ---------- */

export function AdminVerifScreen() {
  const { pro, refresh } = useStore();
  const [list, setList] = useState<ProApplication[] | null>(null);
  const [zoom, setZoom] = useState<string | undefined>();
  const load = useCallback(() => {
    api.fetchPendingApplications().then(setList);
  }, []);
  useEffect(load, [load]);

  if (!pro.isAdmin) {
    return (
      <Screen title="Artisans à valider">
        <P muted>Réservé aux administrateurs Dépanéo.</P>
      </Screen>
    );
  }
  return (
    <Screen title="Artisans à valider">
      {!list ? (
        <ActivityIndicator color={C.primary} style={{ marginTop: 40 }} />
      ) : list.length === 0 ? (
        <Card style={{ alignItems: 'center', paddingVertical: 24 }}>
          <Ionicons name="checkmark-circle-outline" size={30} color={C.ok} />
          <Text style={{ fontWeight: '700', fontSize: 15, color: C.text, marginTop: 6 }}>Aucune candidature en attente</Text>
        </Card>
      ) : (
        list.map((a) => (
          <ApplicationCard
            key={a.id}
            a={a}
            onZoom={setZoom}
            onDone={() => {
              load();
              refresh().catch(() => undefined);
            }}
          />
        ))
      )}
      <Modal visible={!!zoom} transparent animationType="fade" onRequestClose={() => setZoom(undefined)}>
        <Pressable style={st.zoomBg} onPress={() => setZoom(undefined)} accessibilityLabel="Fermer">
          {zoom ? <Image source={{ uri: zoom }} style={{ width: '100%', height: '85%' }} resizeMode="contain" /> : null}
          <Text style={{ color: '#fff', marginTop: 12 }}>Touchez pour fermer</Text>
        </Pressable>
      </Modal>
    </Screen>
  );
}

function ApplicationCard({ a, onZoom, onDone }: { a: ProApplication; onZoom: (u: string) => void; onDone: () => void }) {
  const [refusing, setRefusing] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const left = daysLeft(a.expiresOn) ?? 0;

  const decide = async (approve: boolean) => {
    setBusy(true);
    const ok = await attempt(() => api.reviewApplication(a.id, approve, approve ? undefined : note.trim()), (m) => Alert.alert('Action impossible', m));
    setBusy(false);
    if (ok) onDone();
  };

  const approve = () =>
    Alert.alert(
      a.kind === 'renouvellement' ? 'Valider la nouvelle attestation ?' : `Valider ${a.fullName || 'cet artisan'} ?`,
      a.kind === 'renouvellement'
        ? `Le badge sera prolongé jusqu’au ${frDate(a.expiresOn)}.`
        : a.applicant === 'particulier'
          ? 'Il deviendra intervenant particulier : il verra les demandes libres de ses domaines (jamais électricité, gaz, VMC ni bornes), sans badge.'
          : 'Il deviendra artisan Dépanéo avec le badge « Pro vérifié » et verra les demandes libres de ses catégories.',
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Valider', onPress: () => decide(true) },
      ],
    );

  return (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
        <Text style={{ fontWeight: '800', fontSize: 16, color: C.text, flex: 1 }} numberOfLines={1}>
          {a.fullName || a.company || 'Artisan'}
        </Text>
        <Badge label={a.kind === 'renouvellement' ? 'Renouvellement' : a.applicant === 'particulier' ? 'Particulier' : 'Inscription'} tone="info" />
      </View>
      {a.applicant === 'particulier' ? (
        <>
          <InfoLine label="Compétences" value={a.trade || '—'} />
          <InfoLine label="Domaines" value={a.categories.map(categoryLabel).join(', ') || '—'} />
          {a.phone ? <InfoLine label="Téléphone" value={a.phone} /> : null}
          <P muted>Particulier sans SIRET ni assurance pro. Appelez-le pour vérifier ses compétences avant de valider.</P>
        </>
      ) : (
      <>
      <InfoLine label="Entreprise" value={a.company || '—'} />
      <View style={st.info}>
        <Text style={st.infoLabel}>SIRET</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text style={st.infoValue}>{api.formatSiret(a.siret)}</Text>
          {a.kind === 'inscription' || a.siretChecked ? <Badge label={a.siretChecked ? 'actif ✓' : 'à contrôler'} tone={a.siretChecked ? 'ok' : 'warn'} /> : null}
        </View>
      </View>
      <Pressable onPress={() => Linking.openURL(`https://annuaire-entreprises.data.gouv.fr/etablissement/${a.siret}`)} hitSlop={6}>
        <Text style={st.link}>Voir dans l’annuaire des entreprises ›</Text>
      </Pressable>
      {a.naf ? <InfoLine label="Code d’activité (NAF)" value={a.naf} /> : null}
      {a.kind === 'inscription' ? (
        <>
          <InfoLine label="Métier" value={a.trade || '—'} />
          <InfoLine label="Catégories" value={a.categories.map(categoryLabel).join(', ') || '—'} />
          {a.phone ? <InfoLine label="Téléphone" value={a.phone} /> : null}
        </>
      ) : null}
      <InfoLine label="Assureur" value={a.insurer || '—'} />
      <InfoLine label="Valable jusqu’au" value={`${frDate(a.expiresOn)} (${left} j)`} />
      <Gap h={8} />
      {a.documentUrl ? (
        <Pressable onPress={() => onZoom(a.documentUrl!)} accessibilityLabel="Agrandir l’attestation">
          <Image source={{ uri: a.documentUrl }} style={st.docThumb} resizeMode="cover" />
          <Text style={[st.link, { textAlign: 'center' }]}>Agrandir l’attestation</Text>
        </Pressable>
      ) : (
        <P muted>Attestation indisponible.</P>
      )}
      <P muted>Vérifiez : nom et SIRET identiques, activité couverte, dates de validité. En cas de doute, appelez l’assureur.</P>
      </>
      )}
      <Gap h={8} />
      {refusing ? (
        <>
          <TextInput
            style={st.input}
            value={note}
            onChangeText={setNote}
            placeholder="Motif du refus (visible par l’artisan)"
            placeholderTextColor={C.muted}
            multiline
          />
          <Gap h={8} />
          <Btn label="Confirmer le refus" variant="danger" onPress={() => decide(false)} disabled={busy || !note.trim()} />
          <Btn label="Annuler" variant="ghost" onPress={() => setRefusing(false)} />
        </>
      ) : (
        <View style={{ flexDirection: 'row' }}>
          <Btn label="Refuser" variant="secondary" onPress={() => setRefusing(true)} disabled={busy} style={{ flex: 1, marginRight: 8 }} />
          <Btn label="Valider" onPress={approve} disabled={busy} style={{ flex: 1 }} />
        </View>
      )}
    </Card>
  );
}

/* ---------- Petits éléments ---------- */

function InfoLine({ label, value }: { label: string; value: string }) {
  return (
    <View style={st.info}>
      <Text style={st.infoLabel}>{label}</Text>
      <Text style={st.infoValue}>{value}</Text>
    </View>
  );
}

function Field({
  label,
  hint,
  ...input
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  hint?: string;
  placeholder?: string;
  keyboardType?: 'default' | 'number-pad' | 'phone-pad';
  autoCapitalize?: 'none' | 'words' | 'sentences';
}) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={st.label}>{label}</Text>
      <TextInput {...input} placeholderTextColor={C.muted} style={st.input} />
      {hint ? <Text style={st.hint}>{hint}</Text> : null}
    </View>
  );
}

const st = StyleSheet.create({
  step: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 6 },
  stepText: { flex: 1, marginLeft: 10, fontSize: 14, lineHeight: 20, color: C.text },
  bigIcon: { width: 72, height: 72, borderRadius: 36, backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center', color: C.muted, fontSize: 15, lineHeight: 22, marginTop: 4, paddingHorizontal: 12 },
  label: { fontSize: 14, fontWeight: '700', color: C.text, marginBottom: 6 },
  hint: { fontSize: 12, color: C.muted, marginTop: 4 },
  input: { minHeight: 48, backgroundColor: C.card, borderRadius: 12, borderWidth: 1, borderColor: C.border, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: C.text },
  siretBox: { flexDirection: 'row', alignItems: 'center', borderRadius: 12, padding: 12, marginTop: -6, marginBottom: 14, backgroundColor: C.primarySoft },
  siretText: { flex: 1, marginLeft: 10, fontSize: 14, lineHeight: 20 },
  docBox: { height: 170, borderRadius: 14, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.primary, backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 8, overflow: 'hidden' },
  docImg: { width: '100%', height: '100%' },
  docThumb: { width: '100%', height: 180, borderRadius: 12, backgroundColor: C.border },
  checkRow: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 8 },
  checkText: { flex: 1, marginLeft: 10, fontSize: 14, lineHeight: 20, color: C.text },
  info: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 5 },
  infoLabel: { color: C.muted, fontSize: 14, marginRight: 12 },
  infoValue: { color: C.text, fontSize: 14, fontWeight: '600', flexShrink: 1, textAlign: 'right', marginRight: 6 },
  link: { color: C.primary, fontWeight: '600', fontSize: 14, paddingVertical: 4 },
  alert: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, padding: 12, marginBottom: 12 },
  alertText: { flex: 1, marginHorizontal: 10, fontSize: 14, lineHeight: 20, fontWeight: '600' },
  adminRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 14, padding: 14, marginTop: 4, marginBottom: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: C.border },
  adminText: { flex: 1, marginLeft: 10, fontSize: 15, fontWeight: '700', color: C.text },
  zoomBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', alignItems: 'center', justifyContent: 'center', padding: 12 },
});
