import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Modal, ScrollView, Linking, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import {
  CATEGORIES,
  CategoryId,
  DETAILS,
  HOUSING,
  PREP_CHECKLIST,
  REVIEW,
  Capture,
  Request,
  SYMPTOMS,
  categoryLabel,
  isProOnly,
  slotTime,
  upcomingSlots,
  fmtRange,
} from '../data';
import * as api from '../lib/api';
import { attempt, useExpert, usePriceRange, useRequest, useRequestExpert, useStore } from '../store';
import { LegalLinks } from './legal';
import { GuestLoginCard, HeaderLoginButton, LoginSheet } from './auth';
import { shareReportPdf } from '../pdf';
import { COMPANY } from '../legal';
import { GOOGLE_REVIEW_ONLY_5_STARS, GOOGLE_REVIEW_URL } from '../config';
import { cancelNotification, ensureNotificationPermission, getPushToken, scheduleExpertReady } from '../notify';
import { canUseLiveKit } from '../video/env';
import { PaymentCancelled, canUseStripe, walletAvailable } from '../lib/payment';
import { Avatar, Badge, Btn, C, Card, CategoryIcon, Chip, Gap, H1, H2, Logo, P, Screen, Stars, ParticulierBadge, VerifiedBadge, ago, fmtTime } from '../ui';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { VideoCall } from '../VideoCall';
import { AfterCallCard, ReportIssueLink } from './issues';
import { useCaptures } from '../video/captures';
import { InvoicesCard } from './invoices';

/** Une demande « vivante » (avant ou pendant la visio) rouvre la salle d'attente ; sinon le compte rendu. */
export const isLive = (r: Request) => ['payée', 'en attente', 'acceptée', 'en visio'].includes(r.status);

export const statusTone = (st: Request['status']) =>
  st === 'devis signé' || st === 'terminée' ? 'ok' : st === 'annulée' || st === 'remboursée' ? 'muted' : st === 'devis demandé' ? 'warn' : 'info';

/* C1 — Accueil */
const HOW_IT_WORKS: { icon: React.ComponentProps<typeof Ionicons>['name']; text: string }[] = [
  { icon: 'create-outline', text: 'Je décris mon problème' },
  { icon: 'videocam-outline', text: 'Je filme en visio avec un pro' },
  { icon: 'checkmark-circle-outline', text: 'C’est réglé, ou je reçois un devis' },
];

export function C1Home() {
  const range = usePriceRange();
  const { push, reset, requests, clearDraft, setDraft, client, setActiveId } = useStore();
  const openRequest = (r: Request) => {
    if (isLive(r)) {
      setActiveId(r.id);
      push({ name: 'C8' });
    } else push({ name: 'C10', requestId: r.id });
  };
  const mine = requests.filter((r) => r.mine).slice(0, 3);
  const call18 = () => Linking.openURL('tel:18').catch(() => Alert.alert('Appel impossible', 'Composez le 18'));
  return (
    <Screen
      title="Dépanlive"
      titleNode={<Logo />}
      right={<HeaderLoginButton />}
    >
      <View style={st.hero}>
        <Text style={st.heroKicker}>Dépannage en visio</Text>
        {/* Retour à la ligne explicite pour deux lignes équilibrées ; réduit si l'écran est étroit. */}
        <Text style={st.heroTitle} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8}>
          {'Un pro en visio\nen 10 minutes.'}
        </Text>
        <Text style={st.heroSub}>Vous savez quoi faire, sans payer de déplacement inutile.</Text>
        <Gap h={16} />
        <Btn
          label="J’ai un problème"
          variant="light"
          onPress={() => {
            clearDraft();
            if (client.housing) setDraft({ housing: client.housing });
            push({ name: 'C2' });
          }}
        />
        <Text style={st.heroPrice}>{fmtRange(range)} la visio · débitée après l’appel</Text>
      </View>
      <Gap />

      <TeamCard />

      <H2>Comment ça marche</H2>
      <Card>
        {HOW_IT_WORKS.map((step, i) => (
          <View key={step.icon} style={[st.step, i < HOW_IT_WORKS.length - 1 && { marginBottom: 14 }]}>
            <View style={st.stepIcon}>
              <Ionicons name={step.icon} size={22} color={C.accent} />
            </View>
            <Text style={st.stepText}>
              <Text style={{ fontWeight: '800' }}>{i + 1}. </Text>
              {step.text}
            </Text>
          </View>
        ))}
      </Card>

      <Card>
        <Stars value={REVIEW.stars} />
        <Text style={st.quote}>« {REVIEW.quote} »</Text>
        <P muted>
          — {REVIEW.author}, {REVIEW.city}
        </P>
      </Card>

      {mine.length === 0 ? (
        <Card style={{ alignItems: 'center', paddingVertical: 24 }}>
          <Ionicons name="chatbubble-ellipses-outline" size={32} color={C.primary} />
          <Gap h={8} />
          <Text style={{ fontWeight: '700', fontSize: 16, color: C.text }}>Aucune demande pour l’instant</Text>
          <P muted>Votre première visio apparaîtra ici.</P>
        </Card>
      ) : (
        <>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
            <H2>Mes dernières demandes</H2>
            <Pressable onPress={() => reset({ name: 'C11' })}>
              <Text style={{ color: C.primary, fontWeight: '600' }}>Tout voir</Text>
            </Pressable>
          </View>
          {mine.map((r) => (
            <RequestRow key={r.id} r={r} onPress={() => openRequest(r)} />
          ))}
        </>
      )}

      <Pressable onPress={call18} style={st.safetyLine} accessibilityRole="link">
        <Ionicons name="warning-outline" size={16} color={C.muted} />
        <Text style={st.safetyText}>Fumée ou odeur de brûlé ? Coupez le courant et appelez le 18.</Text>
      </Pressable>

      <Pressable
        // Inscription directe (pitch + création de compte si besoin), même pour un client déjà connecté.
        onPress={() => push({ name: 'PRO_APPLY' })}
        style={st.expertLink}
        accessibilityRole="link"
        hitSlop={8}
      >
        <Ionicons name="construct-outline" size={16} color={C.primary} />
        <Text style={st.expertLinkText}>Vous êtes artisan ou bricoleur ? Rejoignez-nous</Text>
      </Pressable>
      <LegalLinks onOpen={(doc) => push({ name: 'LEGAL', doc })} />
    </Screen>
  );
}

/**
 * Accueil : un seul intervenant → sa fiche ; plusieurs → une carte compacte (avatars empilés,
 * nombre de disponibles, note moyenne) pour que l'accueil reste court quel que soit l'effectif.
 */
function TeamCard() {
  const expert = useExpert();
  const { providers, expertAvailable } = useStore();
  const nextSlot = upcomingSlots(1)[0];
  if (providers.length <= 1) {
    return (
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Avatar initial={expert.name[0]} size={50} uri={expert.photoUri} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={{ fontWeight: '700', fontSize: 16, color: C.text }}>
                {expert.name} · {expert.company}
              </Text>
              <P muted>{expert.title}</P>
              {expert.verified ? (
                <View style={{ marginVertical: 4 }}>
                  <VerifiedBadge compact />
                </View>
              ) : null}
              <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
                <Ionicons name="star" size={14} color={C.accent} />
                <Text style={{ color: C.accent, fontWeight: '700', marginLeft: 3 }}>{expert.rating != null ? expert.rating.toFixed(1) : 'Nouveau'}</Text>
                <Text style={{ color: C.muted, marginLeft: 6 }}>· Répond en ~5 min</Text>
              </View>
              <View style={{ marginTop: 8 }}>
                {expertAvailable ? (
                  <Badge label="Disponible maintenant" tone="ok" />
                ) : (
                  <Badge label={`De retour à ${slotTime(nextSlot.label)}`} tone="muted" />
                )}
              </View>
            </View>
          </View>
        </Card>
    );
  }
  const available = providers.filter((p) => p.available);
  const shown = (available.length ? available : providers).slice(0, 4);
  const extra = (available.length || providers.length) - shown.length;
  const rated = providers.filter((p) => p.rating != null && (p.reviews ?? 0) > 0);
  const avg = rated.length ? rated.reduce((n, p) => n + (p.rating ?? 0) * (p.reviews ?? 1), 0) / rated.reduce((n, p) => n + (p.reviews ?? 1), 0) : null;
  const verified = providers.filter((p) => p.verified).length;
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flexDirection: 'row' }}>
          {shown.map((p, i) => (
            <View key={p.id ?? i} style={[st.stackAvatar, i > 0 && { marginLeft: -14 }]}>
              <Avatar initial={p.name[0]} size={40} uri={p.photoUri} />
            </View>
          ))}
          {extra > 0 ? (
            <View style={[st.stackAvatar, st.stackMore, { marginLeft: -14 }]}>
              <Text style={{ fontWeight: '800', color: C.text, fontSize: 13 }}>+{extra}</Text>
            </View>
          ) : null}
        </View>
      </View>
      <Gap h={10} />
      <Text style={{ fontWeight: '800', fontSize: 16, color: C.text }}>
        {available.length > 0
          ? `${available.length} intervenant${available.length > 1 ? 's' : ''} disponible${available.length > 1 ? 's' : ''} maintenant`
          : `${providers.length} intervenants · de retour à ${slotTime(nextSlot.label)}`}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', marginTop: 4 }}>
        {avg != null ? (
          <>
            <Ionicons name="star" size={14} color={C.accent} />
            <Text style={{ color: C.accent, fontWeight: '700', marginLeft: 3 }}>{avg.toFixed(1)}</Text>
            <Text style={{ color: C.muted, marginLeft: 6 }}>· </Text>
          </>
        ) : null}
        <Text style={{ color: C.muted }}>
          {verified > 0 ? `${verified} pro${verified > 1 ? 's' : ''} vérifié${verified > 1 ? 's' : ''} · ` : ''}Répond en ~5 min
        </Text>
      </View>
      <View style={{ marginTop: 8, flexDirection: 'row' }}>
        <Badge label={available.length > 0 ? 'Disponible maintenant' : 'Visio sur rendez-vous'} tone={available.length > 0 ? 'ok' : 'muted'} />
      </View>
    </Card>
  );
}

/** Captures prises par l'expert pendant la visio (jointes au compte rendu et au PDF). */
export function CapturesCard({ captures }: { captures: Capture[] }) {
  return (
    <Card>
      <H2>Captures de la visio ({captures.length})</H2>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {captures.map((c, i) =>
          c.uri ? (
            <Image key={c.id} source={{ uri: c.uri }} style={st.capThumb} />
          ) : (
            <View key={c.id} style={[st.capThumb, { alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg }]}>
              <Ionicons name="image-outline" size={22} color={C.muted} />
              <Text style={{ color: C.muted, fontSize: 11, fontWeight: '700' }}>n° {i + 1}</Text>
            </View>
          ),
        )}
      </ScrollView>
      <P muted>Jointes automatiquement au compte rendu PDF.</P>
    </Card>
  );
}

/** Invitation à se connecter (visiteur sans compte). */
export function GuestCard({ text, onPress, label = 'Se connecter' }: { text: string; onPress: () => void; label?: string }) {
  return (
    <Card style={{ alignItems: 'center', paddingVertical: 22 }}>
      <Ionicons name="lock-closed-outline" size={28} color={C.primary} />
      <Gap h={8} />
      <P muted>{text}</P>
      <Gap h={12} />
      <Btn label={label} onPress={onPress} style={{ alignSelf: 'stretch' }} />
    </Card>
  );
}

export function RequestRow({ r, onPress }: { r: Request; onPress?: () => void }) {
  return (
    <Card onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center' }}>
      <CategoryIcon id={r.category} size={40} />
      <View style={{ flex: 1, marginLeft: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontWeight: '700', flex: 1, marginRight: 8, color: C.text }} numberOfLines={1}>
            {r.symptomLabel}
          </Text>
          <Badge label={r.status} tone={statusTone(r.status) as any} />
        </View>
        <P muted>
          {categoryLabel(r.category)} · {ago(r.createdAt)}
        </P>
        {r.rating ? <Stars value={r.rating.stars} size={14} /> : null}
      </View>
    </Card>
  );
}

/* C2 — Catégorie : seulement les catégories actives ; les prochaines sur une ligne « Me prévenir » */
const NOTIFY_KEY = 'depaneo.notifyCategories';

export function C2Category() {
  const { push, setDraft, expert, providers } = useStore();
  const [notifyOpen, setNotifyOpen] = useState(false);
  const [notifyFor, setNotifyFor] = useState<string[] | null>(null);
  const active = CATEGORIES.filter((c) => c.available);
  const soon = CATEGORIES.filter((c) => !c.available);
  // Ouverte si au moins un intervenant la traite ; sinon tuile grisée « Bientôt ».
  // Catégories à risque (électricité, VMC, borne, chauffage) : seulement par un pro qui a le badge
  // (verified === false : attestation expirée ; undefined : script SQL 6 absent).
  const pool = providers.length ? providers : [expert];
  const canHandle = (p: typeof expert, id: string) =>
    p.categories.includes(id as CategoryId) && (!isProOnly(id) || (p.kind !== 'particulier' && p.verified !== false));
  const handled = (id: string) => pool.some((p) => canHandle(p, id));
  const suspended = (id: string) => !handled(id) && pool.some((p) => p.categories.includes(id as CategoryId));
  return (
    <Screen title="Catégorie" priceBanner>
      <H1>Quel est le domaine ?</H1>
      <View style={st.grid}>
        {active.map((c) => (
          <Pressable
            key={c.id}
            onPress={() => {
              // Personne pour ce domaine pour l'instant : proposer d'être prévenu plutôt qu'un appui sans effet.
              if (!handled(c.id)) return setNotifyFor([c.label.toLowerCase()]);
              setDraft({ category: c.id as CategoryId });
              push({ name: 'C3' });
            }}
            style={({ pressed }) => [st.tile, !handled(c.id) && { opacity: 0.4 }, pressed && { opacity: 0.8 }]}
            accessibilityRole="button"
            accessibilityLabel={c.label}
          >
            <CategoryIcon id={c.id} size={48} />
            <Text style={st.tileLabel}>{c.label}</Text>
            {suspended(c.id) ? <Badge label="Indisponible" tone="muted" /> : !handled(c.id) ? <Badge label="Me prévenir" tone="muted" /> : null}
          </Pressable>
        ))}
      </View>
      {soon.length ? (
        <Pressable onPress={() => setNotifyOpen(true)} style={st.soonLine} accessibilityRole="button">
          <Text style={st.soonText}>
            Bientôt : {soon.map((c) => c.label.toLowerCase()).join(', ')} · <Text style={{ color: C.primary, fontWeight: '700' }}>Me prévenir</Text>
          </Text>
        </Pressable>
      ) : null}
      <NotifyModal
        visible={notifyOpen || !!notifyFor}
        labels={notifyFor ?? soon.map((c) => c.label.toLowerCase())}
        onClose={() => {
          setNotifyOpen(false);
          setNotifyFor(null);
        }}
      />
    </Screen>
  );
}

/** Petite modale « Me prévenir » : l'e-mail est gardé sur le téléphone (AsyncStorage) en attendant un vrai envoi. */
function NotifyModal({ visible, labels, onClose }: { visible: boolean; labels: string[]; onClose: () => void }) {
  const [email, setEmail] = useState('');
  const save = async () => {
    const mail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) return Alert.alert('E-mail invalide', 'Vérifiez votre adresse e-mail.');
    try {
      const prev = JSON.parse((await AsyncStorage.getItem(NOTIFY_KEY)) ?? '[]');
      await AsyncStorage.setItem(NOTIFY_KEY, JSON.stringify([...prev, { email: mail, categories: labels, at: new Date().toISOString() }]));
    } catch {
      // stockage indisponible : on confirme quand même, rien de bloquant
    }
    setEmail('');
    onClose();
    Alert.alert('C’est noté', `Nous vous préviendrons dès que ${labels.join(' et ')} ${labels.length > 1 ? 'seront disponibles' : 'sera disponible'}.`);
  };
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={st.modalBackdrop}>
        <View style={st.modalCard}>
          <Text style={st.modalTitle}>Me prévenir</Text>
          <P muted>Laissez votre e-mail : nous vous écrirons à l’ouverture de {labels.join(' et ')}.</P>
          <TextInput
            style={[st.inputSmall, { marginTop: 12 }]}
            value={email}
            onChangeText={setEmail}
            placeholder="vous@exemple.fr"
            placeholderTextColor={C.muted}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
          />
          <Gap />
          <Btn label="Me prévenir" onPress={save} />
          <Btn label="Annuler" variant="ghost" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

/* C3 — Symptôme */
export function C3Symptom() {
  const { push, draft, setDraft } = useStore();
  const list = SYMPTOMS[draft.category ?? 'elec'];
  return (
    <Screen title={categoryLabel(draft.category ?? 'elec')} priceBanner>
      <H1>Que se passe-t-il ?</H1>
      {list.map((sy) => (
        <Card
          key={sy.id}
          onPress={() => {
            setDraft({ symptomId: sy.id, symptomLabel: sy.label });
            push({ name: sy.dangerous ? 'C4' : 'C5' });
          }}
          style={sy.dangerous ? { borderColor: C.danger, borderWidth: 1 } : undefined}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ fontSize: 16, fontWeight: '600', flex: 1, color: sy.dangerous ? C.danger : C.text }}>
              {sy.dangerous ? '⚠️ ' : ''}
              {sy.label}
            </Text>
            <Text style={{ color: C.muted, fontSize: 20 }}>›</Text>
          </View>
        </Card>
      ))}
    </Screen>
  );
}

/* C4 — Alerte sécurité */
export function C4Safety() {
  const { reset } = useStore();
  const call = (n: string) => Linking.openURL(`tel:${n}`).catch(() => Alert.alert('Appel impossible', `Composez le ${n}`));
  return (
    <Screen
      title="Alerte sécurité"
      footer={<Btn label="Retour à l’accueil" variant="secondary" onPress={() => reset({ name: 'C1' })} />}
    >
      <View style={st.danger}>
        <Text style={{ fontSize: 48, textAlign: 'center' }}>🚨</Text>
        <Text style={st.dangerTitle}>Danger possible : agissez maintenant</Text>
        <Gap h={8} />
        <Text style={st.dangerStep}>1. Coupez le courant au disjoncteur général, sans toucher la zone concernée.</Text>
        <Text style={st.dangerStep}>2. Éloignez-vous et éloignez les personnes présentes.</Text>
        <Text style={st.dangerStep}>3. En cas de fumée, de flammes ou d’odeur persistante : appelez les secours.</Text>
      </View>
      <Gap />
      <Btn label="📞 Appeler le 18 (pompiers)" variant="danger" onPress={() => call('18')} />
      <Gap h={10} />
      <Btn label="📞 Appeler le 112 (urgences)" variant="danger" onPress={() => call('112')} />
      <Gap />
      <P muted>
        Pour votre sécurité, aucune visio n’est proposée pour ce symptôme. Une fois le danger écarté, Bornes&Co peut intervenir sur place.
      </P>
    </Screen>
  );
}

/* C5 — Description : tout est facultatif */
export function C5Description() {
  const { push, draft, setDraft, expertAvailable } = useStore();
  // « Maintenant » par défaut : on passe directement au paiement (l'écran Créneau seulement si on change).
  const later = draft.slot?.kind === 'later';
  const goNow = expertAvailable && !later;
  const photos = draft.photos ?? [];
  const details = draft.details ?? [];
  const [text, setText] = useState(draft.description ?? '');
  const housing = draft.housing;
  const options = DETAILS[draft.category ?? 'elec'];

  const toggleDetail = (d: string) =>
    setDraft({ details: details.includes(d) ? details.filter((x) => x !== d) : [...details, d] });

  const addPhoto = async (fromCamera: boolean) => {
    if (photos.length >= 3) return;
    try {
      const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.6 };
      let res: ImagePicker.ImagePickerResult;
      if (fromCamera) {
        const p = await ImagePicker.requestCameraPermissionsAsync();
        if (!p.granted) return Alert.alert('Caméra refusée', 'Autorisez la caméra dans les réglages.');
        res = await ImagePicker.launchCameraAsync(opts);
      } else {
        res = await ImagePicker.launchImageLibraryAsync({ ...opts, allowsMultipleSelection: true, selectionLimit: 3 - photos.length });
      }
      if (!res.canceled) setDraft({ photos: [...photos, ...res.assets.map((a) => a.uri)].slice(0, 3) });
    } catch (e) {
      Alert.alert('Erreur', String(e));
    }
  };

  return (
    <Screen
      title="Description"
      priceBanner
      footer={
        <Btn
          label={goNow || later ? 'Continuer vers le paiement' : 'Choisir un créneau'}
          onPress={() => {
            if (goNow) {
              setDraft({ description: text.trim(), slot: { kind: 'now' } });
              push({ name: 'C7' });
            } else {
              setDraft({ description: text.trim() });
              push({ name: later ? 'C7' : 'C6' });
            }
          }}
        />
      }
    >
      <Badge label={draft.symptomLabel ?? ''} />
      <Gap />
      <H2>Qu’est-ce qui correspond ?</H2>
      <P muted>Plusieurs réponses possibles.</P>
      <Gap h={8} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {options.map((d) => (
          <CheckChip key={d} label={d} checked={details.includes(d)} onPress={() => toggleDetail(d)} />
        ))}
      </View>
      <Gap />
      <H2>Photos (facultatif)</H2>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {photos.map((u, i) => (
          <Pressable key={u + i} onLongPress={() => setDraft({ photos: photos.filter((_, j) => j !== i) })}>
            <Image source={{ uri: u }} style={st.photo} />
          </Pressable>
        ))}
        {photos.length < 3 ? (
          <>
            <Pressable style={st.addPhoto} onPress={() => addPhoto(true)}>
              <Ionicons name="camera-outline" size={26} color={C.primary} />
              <Text style={st.addPhotoText}>Prendre</Text>
            </Pressable>
            <Pressable style={st.addPhoto} onPress={() => addPhoto(false)}>
              <Ionicons name="images-outline" size={26} color={C.primary} />
              <Text style={st.addPhotoText}>Galerie</Text>
            </Pressable>
          </>
        ) : null}
      </View>
      {photos.length ? <P muted>Appui long sur une photo pour la retirer.</P> : null}
      <Gap />
      <H2>Type de logement (facultatif)</H2>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {HOUSING.map((h) => (
          <Chip key={h} label={h} selected={housing === h} onPress={() => setDraft({ housing: housing === h ? undefined : h })} />
        ))}
      </View>
      <Gap />
      <H2>Autre précision (facultatif)</H2>
      <TextInput
        style={st.inputSmall}
        maxLength={200}
        placeholder="Ex : ça saute quand j’allume le four"
        placeholderTextColor={C.muted}
        value={text}
        onChangeText={setText}
        returnKeyType="done"
      />
      <Gap />
      <Card onPress={() => push({ name: 'C6' })} style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Ionicons name={goNow ? 'flash-outline' : 'calendar-outline'} size={22} color={C.primary} />
        <View style={{ flex: 1, marginLeft: 10 }}>
          <Text style={{ fontWeight: '700', fontSize: 15, color: C.text }}>
            {later && draft.slot?.kind === 'later' ? `Visio ${draft.slot.label}` : goNow ? 'Visio maintenant' : 'Visio sur créneau'}
          </Text>
          <P muted>{goNow ? 'Un intervenant vous rejoint en quelques minutes' : 'Choisissez l’heure qui vous arrange'}</P>
        </View>
        <Text style={{ color: C.primary, fontWeight: '700' }}>Changer</Text>
      </Card>
    </Screen>
  );
}

function CheckChip({ label, checked, onPress }: { label: string; checked: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={[st.checkChip, checked && { backgroundColor: C.primarySoft, borderColor: C.primary }]}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
    >
      <Ionicons name={checked ? 'checkbox' : 'square-outline'} size={18} color={checked ? C.primary : C.muted} />
      <Text style={[st.checkChipText, checked && { color: C.primary }]}>{label}</Text>
    </Pressable>
  );
}

/* C6 — Créneau */
export function C6Slot() {
  const { push, draft, setDraft, expertAvailable } = useStore();
  const [slots] = useState(() => upcomingSlots(5));
  const first = slots[0];
  const [kind, setKind] = useState<'now' | 'later'>(expertAvailable ? draft.slot?.kind ?? 'now' : 'later');
  const [later, setLater] = useState<{ label: string; at: string } | undefined>(
    draft.slot?.kind === 'later' ? draft.slot : expertAvailable ? undefined : first,
  );
  return (
    <Screen
      title="Créneau"
      priceBanner
      footer={
        <Btn
          label="Continuer vers le paiement"
          disabled={kind === 'later' && !later}
          onPress={() => {
            setDraft({ slot: kind === 'now' ? { kind: 'now' } : { kind: 'later', ...later! } });
            push({ name: 'C7' });
          }}
        />
      }
    >
      <H1>Quand voulez-vous la visio ?</H1>
      <Card
        onPress={expertAvailable ? () => setKind('now') : undefined}
        style={[kind === 'now' ? st.selected : undefined, !expertAvailable && { opacity: 0.5 }].filter(Boolean) as any}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Ionicons name="flash-outline" size={20} color={expertAvailable ? C.primary : C.muted} />
          <Text style={{ fontWeight: '700', fontSize: 17, marginLeft: 6, color: expertAvailable ? C.text : C.muted }}>Maintenant</Text>
        </View>
        <P muted>{expertAvailable ? 'Attente estimée : environ 6 minutes' : 'Aucun intervenant disponible pour l’instant'}</P>
      </Card>
      <Card onPress={() => setKind('later')} style={kind === 'later' ? st.selected : undefined}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Ionicons name="calendar-outline" size={20} color={C.primary} />
          <Text style={{ fontWeight: '700', fontSize: 17, marginLeft: 6 }}>Plus tard</Text>
        </View>
        <P muted>Choisissez un créneau de 15 minutes</P>
        {kind === 'later' ? (
          <>
            {!expertAvailable ? (
              <Pressable onPress={() => setLater(first)} style={[st.firstSlot, later?.at === first.at && st.selected]}>
                <Badge label="Premier créneau disponible" tone="ok" />
                <Text style={{ fontWeight: '800', fontSize: 18, marginTop: 6, color: C.text }}>{first.label}</Text>
              </Pressable>
            ) : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 }}>
              {(expertAvailable ? slots : slots.slice(1)).map((l) => (
                <Chip key={l.at} label={l.label} selected={later?.at === l.at} onPress={() => setLater(l)} />
              ))}
            </View>
          </>
        ) : null}
      </Card>
    </Screen>
  );
}

/** Règle de sécurité acceptée avant le paiement, adaptée au domaine. */
const safetyRule = (cat?: string) =>
  cat && ['elec', 'vmc', 'borne', 'chauffage', 'electromenager'].includes(cat)
    ? 'J’accepte les règles de sécurité : je n’ouvrirai pas de tableau électrique, je ne toucherai aucun conducteur et je couperai le courant si l’intervenant me le demande.'
    : cat === 'plomberie'
      ? 'J’accepte les règles de sécurité : je coupe l’arrivée d’eau en cas de fuite et je ne fais que les gestes indiqués par l’intervenant.'
      : 'J’accepte les règles de sécurité : je ne fais que les gestes indiqués par l’intervenant et je ne prends aucun risque (escabeau, outils électriques).';

/* C7 — Paiement (simulé) : un seul bouton principal (Apple Pay / Google Pay), carte repliée.
   La connexion n'est demandée qu'ici (feuille « Pour suivre votre demande »), la saisie est conservée. */
export function C7Payment() {
  const { push, draft, submitDraft, session } = useStore();
  const range = usePriceRange(draft.category);
  const fixed = range.min === range.max;
  const [safety, setSafety] = useState(false);
  const [waiver, setWaiver] = useState(false);
  const [loading, setLoading] = useState<null | 'wallet' | 'card'>(null);
  const [sheet, setSheet] = useState(false);
  const [payAfterLogin, setPayAfterLogin] = useState<null | 'wallet' | 'card'>(null);
  // Apple Pay / Google Pay : bouton principal si le portefeuille du téléphone est prêt ; sinon carte.
  // Dans Expo Go (pas de Stripe), on garde le bouton du portefeuille : paiement simulé (administrateur).
  const [hasWallet, setHasWallet] = useState(!canUseStripe);
  useEffect(() => {
    if (canUseStripe) walletAvailable().then(setHasWallet);
  }, []);
  const ok = safety && waiver;

  // La demande est créée en base (photos comprises), puis l'empreinte Stripe ; le débit a lieu après la visio.
  const pay = async (method: 'wallet' | 'card') => {
    if (!session) {
      setPayAfterLogin(method);
      setSheet(true);
      return;
    }
    setLoading(method);
    let cancelled = false;
    const done = await attempt(
      async () => {
        try {
          await submitDraft(method);
        } catch (e) {
          if (e instanceof PaymentCancelled) cancelled = true;
          else throw e;
        }
      },
      (m) => Alert.alert('Paiement impossible', m),
    );
    setLoading(null);
    if (done && !cancelled) push({ name: 'PREP' });
  };

  // Une fois connecté depuis la feuille, le paiement reprend tout seul.
  const [resume, setResume] = useState(false);
  useEffect(() => {
    if (resume && session && payAfterLogin) {
      setResume(false);
      const m = payAfterLogin;
      setPayAfterLogin(null);
      pay(m);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resume, session]);

  const wallet = Platform.OS === 'ios' ? 'Apple Pay' : 'Google Pay';
  const walletIcon = Platform.OS === 'ios' ? 'logo-apple' : 'logo-google';

  return (
    <Screen
      title="Paiement"
      priceBanner
      footer={
        hasWallet ? (
          <Pressable
            onPress={() => pay('wallet')}
            disabled={!ok || !!loading}
            style={({ pressed }) => [st.payBtn, (!ok || !!loading) && { opacity: 0.35 }, pressed && { opacity: 0.8 }]}
            accessibilityRole="button"
            accessibilityLabel={`Payer avec ${wallet}`}
          >
            {loading === 'wallet' ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Text style={st.payText}>Payer avec </Text>
                <Ionicons name={walletIcon} size={20} color="#fff" style={{ marginRight: 3, marginTop: -2 }} />
                <Text style={st.payText}>Pay</Text>
              </>
            )}
          </Pressable>
        ) : (
          <Btn
            label={loading ? 'Empreinte en cours…' : fixed ? `Payer ${range.max} € par carte` : 'Payer par carte'}
            disabled={!ok || !!loading}
            onPress={() => pay('card')}
          />
        )
      }
    >
      <Card>
        <H2>Récapitulatif</H2>
        <P>
          {categoryLabel(draft.category ?? '')} · {draft.symptomLabel}
        </P>
        {draft.details?.length ? <P muted>{draft.details.join(' · ')}</P> : null}
        <P muted>
          {[
            draft.slot?.kind === 'later' ? `Visio ${draft.slot.label}` : 'Visio maintenant',
            draft.housing,
            draft.photos?.length ? `${draft.photos.length} photo${draft.photos.length > 1 ? 's' : ''}` : '',
          ]
            .filter(Boolean)
            .join(' · ')}
        </P>
        <View style={st.sep} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <P>Visio de 15 min</P>
          <Text style={{ fontWeight: '800', fontSize: 16 }}>{fmtRange(range)} TTC</Text>
        </View>
      </Card>
      <View style={st.refundCard}>
        <RefundLine text="Remboursée si vous signez le devis de l’intervenant" />
        <RefundLine text="Rien n’est débité si aucun intervenant ne prend votre demande" />
        <RefundLine text="Problème pas réglé ? Signalez-le, remboursement possible" />
      </View>
      {fixed ? (
        <P muted>Empreinte bancaire seulement : vous n’êtes débité qu’après l’appel. Si personne ne vous répond, rien n’est débité.</P>
      ) : (
        <P muted>
          Chaque intervenant fixe son tarif. Empreinte de {range.max} € : vous ne payez que le tarif de l’intervenant qui prend votre demande, débité après l’appel. Si personne ne vous répond, rien n’est débité.
        </P>
      )}
      <Gap />
      <Check checked={safety} onPress={() => setSafety(!safety)}>
        {safetyRule(draft.category)}
      </Check>
      <Check checked={waiver} onPress={() => setWaiver(!waiver)}>
        Je demande l’exécution immédiate du service et renonce expressément à mon droit de rétractation.
      </Check>
      <Pressable onPress={() => push({ name: 'LEGAL', doc: 'terms' })} hitSlop={6} accessibilityRole="link">
        <Text style={{ color: C.muted, fontSize: 13, lineHeight: 19 }}>
          En validant, vous acceptez les <Text style={{ textDecorationLine: 'underline', color: C.primary }}>conditions générales de vente</Text>.
        </Text>
      </Pressable>
      <Gap />
      {hasWallet ? (
        <Pressable onPress={() => pay('card')} disabled={!ok || !!loading} style={[st.cardLink, (!ok || !!loading) && { opacity: 0.4 }]} accessibilityRole="button">
          {loading === 'card' ? <ActivityIndicator color={C.primary} /> : <Ionicons name="card-outline" size={18} color={C.primary} />}
          <Text style={{ color: C.primary, fontWeight: '600', marginLeft: 6 }}>Payer par carte bancaire</Text>
        </Pressable>
      ) : null}
      {!canUseStripe ? <Badge label="Expo Go : paiement simulé (administrateur)" tone="warn" /> : null}
      <View style={st.secureLine}>
        <Ionicons name="lock-closed" size={13} color={C.muted} />
        <Text style={st.secureText}>Paiement sécurisé par Stripe · vos données bancaires ne passent pas par Dépanlive</Text>
      </View>
      <LoginSheet
        visible={sheet}
        onClose={() => {
          setSheet(false);
          setPayAfterLogin(null);
        }}
        onSignedIn={() => {
          setSheet(false);
          setResume(true);
        }}
      />
    </Screen>
  );
}

function RefundLine({ text }: { text: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginVertical: 3 }}>
      <Ionicons name="checkmark-circle" size={18} color={C.ok} style={{ marginTop: 1 }} />
      <Text style={{ flex: 1, marginLeft: 8, color: '#14532D', fontSize: 14, lineHeight: 20, fontWeight: '600' }}>{text}</Text>
    </View>
  );
}

function Check({ checked, onPress, children }: { checked: boolean; onPress: () => void; children: React.ReactNode }) {
  return (
    <Pressable onPress={onPress} style={st.check}>
      <View style={[st.box, checked && { backgroundColor: C.primary, borderColor: C.primary }]}>
        {checked ? <Text style={{ color: '#fff', fontWeight: '900' }}>✓</Text> : null}
      </View>
      <Text style={{ flex: 1, fontSize: 14, lineHeight: 20, color: C.text }}>{children}</Text>
    </Pressable>
  );
}

/* Préparez votre appel — checklist avant la salle d'attente */
export function PrepCall() {
  const { push, draft } = useStore();
  const [done, setDone] = useState<string[]>([]);
  const toggle = (id: string) => setDone((d) => (d.includes(id) ? d.filter((x) => x !== id) : [...d, id]));
  // Conseils, pas une barrière : un seul appui pour continuer. Électricité : on garde la consigne « fils ».
  const electric = ['elec', 'vmc', 'borne', 'electromenager'].includes(draft.category ?? '');
  const items = PREP_CHECKLIST.filter((i) => electric || i.id !== 'wires').map((i) =>
    i.id === 'access' && !electric ? { ...i, label: 'L’équipement concerné est accessible', icon: 'construct-outline' as const } : i,
  );
  return (
    <Screen title="Préparez votre appel" hideBack footer={<Btn label="Je suis prêt" onPress={() => push({ name: 'C8' })} />}>
      <H1>Avant de commencer</H1>
      <P muted>
        {draft.slot?.kind === 'later'
          ? `Votre visio est prévue ${draft.slot.label}. Vérifiez ces points avant l’appel.`
          : 'Quelques conseils pour une visio efficace.'}
      </P>
      <Gap />
      {items.map((item) => {
        const checked = done.includes(item.id);
        return (
          <Card key={item.id} onPress={() => toggle(item.id)} style={checked ? st.selected : undefined}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }} accessibilityRole="checkbox" accessibilityState={{ checked }}>
              <View style={st.prepIcon}>
                <Ionicons name={item.icon} size={22} color={C.primary} />
              </View>
              <Text style={{ flex: 1, fontSize: 15, fontWeight: '600', color: C.text, marginHorizontal: 12 }}>{item.label}</Text>
              <Ionicons name={checked ? 'checkbox' : 'square-outline'} size={26} color={checked ? C.primary : C.border} />
            </View>
          </Card>
        );
      })}
    </Screen>
  );
}

/* C8 — Salle d'attente : estimation qui avance, puis « Alex est prêt » (+ notification locale). */
const ETA_SECONDS = 180;
/** Personne n'a pris la visio au bout de ce délai (depuis la demande) : on propose un créneau ou l'annulation. */
const FALLBACK_SECONDS = 300;
/** « Continuer d'attendre » : la proposition revient après ce délai. */
const SNOOZE_SECONDS = 300;
/** Notifications déjà programmées par demande (évite les doublons si on revient sur l'écran). */
const scheduledReady = new Map<string, string | null>();

/** Demandes dont la visio a déjà été ouverte automatiquement (évite de la rouvrir au retour sur C8). */
const autoJoined = new Set<string>();

export function C8Waiting() {
  const { push, activeId, reset, refresh } = useStore();
  const r = useRequest(activeId);
  const expert = useRequestExpert(r);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());
  const notified = useRef(false);

  // Estimation calée sur l'heure de la demande : elle continue d'avancer si on quitte l'écran.
  const startedAt = r?.createdAt ?? now;
  const remaining = Math.max(0, Math.round((startedAt + ETA_SECONDS * 1000 - now) / 1000));
  const instant = r?.slot.kind !== 'later';
  const realReady = r?.status === 'en visio';
  // Visio simulée (Expo Go) : l'expert est « prêt » à la fin du compte à rebours.
  // Vraie visio : seulement quand l'expert a réellement accepté (statut en visio).
  const simReady = !canUseLiveKit && instant && remaining === 0 && !!r && isLive(r);
  const ready = realReady || simReady;

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Autorisation + notification programmée à l'heure estimée (simulé), pour prévenir même app quittée.
  useEffect(() => {
    if (!r || !instant || !isLive(r) || scheduledReady.has(r.id)) return;
    scheduledReady.set(r.id, null);
    (async () => {
      if (!(await ensureNotificationPermission())) return;
      // Push serveur « X vous attend » : fonctionne même app fermée.
      const token = await getPushToken();
      if (token) api.registerPushToken(token, Platform.OS).catch(() => undefined);
      if (!canUseLiveKit) scheduledReady.set(r.id, await scheduleExpertReady(r.id, expert.name, remaining));
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r?.id]);

  // Vraie visio : l'expert vient d'accepter → notification immédiate (si l'app est encore active).
  useEffect(() => {
    if (realReady && r && !notified.current && canUseLiveKit) {
      notified.current = true;
      scheduleExpertReady(r.id, expert.name, 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [realReady]);

  const join = () => {
    if (r) cancelNotification(scheduledReady.get(r.id));
    push({ name: 'C9' });
  };

  // Filet de sécurité : le temps réel peut décrocher (veille, réseau). Tant que l'intervenant
  // n'a pas lancé la visio, on recharge toutes les 3 secondes.
  const waitingLive = !!r && instant && isLive(r) && !realReady;
  useEffect(() => {
    if (!waitingLive) return;
    const t = setInterval(() => refresh().catch(() => undefined), 3000);
    return () => clearInterval(t);
  }, [waitingLive, refresh]);

  // Repli : personne n'a pris la visio immédiate au bout de 5 minutes.
  const [snoozeUntil, setSnoozeUntil] = useState(0);
  const [slotPicker, setSlotPicker] = useState(false);
  const elapsed = (now - startedAt) / 1000;
  const unclaimed = !!r && instant && !r.expertId && ['payée', 'en attente'].includes(r.status);
  const fallback = unclaimed && !ready && elapsed >= FALLBACK_SECONDS && now >= snoozeUntil;
  const toSlot = async (at: string) => {
    if (!r) return;
    setSlotPicker(false);
    setBusy(true);
    const ok = await attempt(async () => {
      await api.rescheduleWaitingRequest(r.id, at);
      await refresh();
    }, (m) => Alert.alert('Créneau impossible', m));
    setBusy(false);
    if (ok) cancelNotification(scheduledReady.get(r.id));
  };
  const askCancel = () =>
    Alert.alert('Annuler la demande ?', 'Vous ne payez rien : l’empreinte bancaire est libérée.', [
      { text: 'Non', style: 'cancel' },
      {
        text: 'Annuler la demande',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          const ok = await attempt(() => api.cancelRequest(r!.id), (m) => Alert.alert('Erreur', m));
          if (ok) cancelNotification(scheduledReady.get(r!.id));
          setBusy(false);
          if (ok) reset({ name: 'C1' });
        },
      },
    ]);

  // L'intervenant a lancé la visio : on y entre tout de suite (une fois par demande).
  useEffect(() => {
    if (!realReady || !r || autoJoined.has(r.id)) return;
    autoJoined.add(r.id);
    join();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [realReady, r?.id]);

  const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
  const ss = String(remaining % 60).padStart(2, '0');
  const label = !r
    ? 'Chargement…'
    : ready
      ? `${expert.name} vous attend`
      : !instant
        ? `Visio prévue ${r.slot.kind === 'later' ? r.slot.label : ''}`
        : remaining > 0
          ? `${expert.name} arrive dans ~${Math.max(1, Math.ceil(remaining / 60))} min`
          : fallback
            ? 'Les intervenants sont tous occupés'
            : `${expert.name} arrive d’un instant à l’autre`;
  const cancellable = r && ['payée', 'en attente'].includes(r.status);
  const ended = r && !isLive(r);
  return (
    <Screen
      title="Salle d’attente"
      hideBack
      footer={
        <>
          <Btn
            label={ready ? `Rejoindre ${expert.name} en visio` : ended ? 'Voir le compte rendu' : 'En attente de l’intervenant…'}
            disabled={!ready && !ended}
            onPress={() => (ended && r ? reset({ name: 'C10', requestId: r.id }) : join())}
          />
          <Gap h={10} />
          <Btn label="Retour à l’accueil" variant="ghost" onPress={() => reset({ name: 'C1' })} />
        </>
      }
    >
      <View style={{ alignItems: 'center', paddingVertical: 16 }}>
        <Avatar initial={expert.name[0]} size={80} uri={expert.photoUri} />
        <Gap h={10} />
        <H2>
          {expert.name}
          {expert.company ? ` · ${expert.company}` : ''}
        </H2>
        {expert.verified ? (
          <View style={{ marginBottom: 6 }}>
            <VerifiedBadge compact />
          </View>
        ) : expert.kind === 'particulier' ? (
          <View style={{ marginBottom: 6 }}>
            <ParticulierBadge />
          </View>
        ) : null}
        <P muted>{expert.bio}</P>
        <Gap h={8} />
        <View style={[st.etaBox, ready && { backgroundColor: C.okSoft, borderColor: '#86EFAC' }]}>
          <Text style={[st.etaLabel, ready && { color: C.ok }]}>{label}</Text>
          {instant && !ready && !ended && remaining > 0 ? (
            <Text style={st.etaClock} accessibilityLabel={`${Math.ceil(remaining / 60)} minutes restantes`}>
              {mm}:{ss}
            </Text>
          ) : null}
          {!ready && !ended && (remaining === 0 || !instant) ? <ActivityIndicator size="small" color={C.primary} style={{ marginTop: 6 }} /> : null}
        </View>
        {!ready && !ended ? (
          <View style={st.leaveHint}>
            <Ionicons name="notifications-outline" size={16} color={C.muted} />
            <Text style={st.leaveText}>Vous pouvez quitter l’app, on vous prévient.</Text>
          </View>
        ) : null}
      </View>
      {fallback ? (
        <Card style={st.fallbackCard}>
          <H2>Personne n’a encore répondu</H2>
          <P muted>Vous ne payez rien tant que la visio n’a pas eu lieu. Que préférez-vous ?</P>
          <Gap h={10} />
          <Btn label="Choisir un créneau" disabled={busy} onPress={() => setSlotPicker(true)} />
          <Gap h={8} />
          <Btn label="Attendre encore 5 min" variant="secondary" disabled={busy} onPress={() => setSnoozeUntil(Date.now() + SNOOZE_SECONDS * 1000)} />
          <Gap h={8} />
          <Btn label="Annuler sans frais" variant="ghost" disabled={busy} onPress={askCancel} />
        </Card>
      ) : null}
      <SlotPickerModal visible={slotPicker} onPick={toSlot} onClose={() => setSlotPicker(false)} />
      <Card>
        <H2>Pour bien filmer</H2>
        <P>• La caméra arrière s’ouvre par défaut : montrez l’appareil, pas votre visage.</P>
        <P>• Allumez la lumière ou utilisez la lampe du téléphone.</P>
        <P>• Approchez-vous des étiquettes, voyants et codes d’erreur.</P>
        <P>• Ne touchez rien tant que l’intervenant ne vous l’a pas demandé.</P>
      </Card>
      {cancellable && !fallback ? (
        <Btn label={busy ? 'Annulation…' : 'Annuler ma demande'} variant="ghost" disabled={busy} onPress={askCancel} />
      ) : null}
    </Screen>
  );
}

/** Choix d'un créneau depuis la salle d'attente (repli quand personne n'a répondu). */
function SlotPickerModal({ visible, onPick, onClose }: { visible: boolean; onPick: (at: string) => void; onClose: () => void }) {
  const slots = useMemo(() => (visible ? upcomingSlots(6) : []), [visible]);
  const [sel, setSel] = useState<string>();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={st.modalBackdrop}>
        <View style={st.modalCard}>
          <Text style={st.modalTitle}>Choisir un créneau</Text>
          <P muted>Votre paiement est conservé. Un intervenant vous rejoindra en visio à l’heure choisie.</P>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 }}>
            {slots.map((l) => (
              <Chip key={l.at} label={l.label} selected={sel === l.at} onPress={() => setSel(l.at)} />
            ))}
          </View>
          <Gap />
          <Btn label="Valider ce créneau" disabled={!sel} onPress={() => sel && onPick(sel)} />
          <Btn label="Annuler" variant="ghost" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

/* C9 — Visio (simulée) : c'est l'expert qui clôt l'appel et rédige le compte rendu */
export function C9Video() {
  const { reset, activeId } = useStore();
  const expert = useRequestExpert(useRequest(activeId));
  return (
    <VideoCall
      remoteName={expert.name}
      remoteSubtitle={expert.company}
      remotePhoto={expert.photoUri}
      defaultFacing="back"
      side="client"
      requestId={activeId}
      fallbackPhone={COMPANY.phone}
      fallbackPhoneLabel={`Appeler ${COMPANY.brand}`}
      banner="Montrez-moi le tableau, sans l’ouvrir 👍"
      onHangUp={() => (activeId ? reset({ name: 'C10', requestId: activeId }) : reset({ name: 'C1' }))}
    />
  );
}

/* C10 — Compte rendu */
export function C10Report({ requestId }: { requestId: string }) {
  const expert = useRequestExpert(useRequest(requestId));
  const { push, reset, refresh, client, setActiveId, callShared } = useStore();
  const r = useRequest(requestId);
  const captures = useCaptures(useRequest(requestId));
  const [busy, setBusy] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  // Filet de sécurité : le temps réel peut décrocher (réseau, visio, mise en veille).
  // Tant que le compte rendu n'est pas là, on recharge toutes les 5 secondes.
  const waiting = !!r && !r.report && !['annulée', 'remboursée'].includes(r.status);
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => refresh().catch(() => undefined), 5000);
    return () => clearInterval(t);
  }, [waiting, refresh]);
  if (!r) return null;
  const rep = r.report;
  const downloadPdf = async () => {
    setPdfBusy(true);
    await attempt(() => shareReportPdf(r, expert, client, captures), (m) => Alert.alert('PDF impossible', m));
    setPdfBusy(false);
  };
  const tone = rep?.urgency === 'haute' ? 'danger' : rep?.urgency === 'moyenne' ? 'warn' : 'ok';
  const run = async (fn: () => Promise<unknown>, done?: () => void) => {
    setBusy(true);
    const ok = await attempt(async () => {
      await fn();
      await refresh();
    }, (m) => Alert.alert('Erreur', m));
    setBusy(false);
    if (ok) done?.();
  };
  const canRate = !r.rating && !!r.expertId && ['terminée', 'devis demandé', 'devis signé'].includes(r.status);
  return (
    <Screen
      title="Compte rendu"
      footer={
        <>
          {r.status === 'en visio' ? (
            <>
              <Text style={{ textAlign: 'center', color: C.ok, fontWeight: '700', marginBottom: 8 }}>{expert.name} vous rappelle</Text>
              <Btn
                label="Rejoindre l’appel"
                onPress={() => {
                  setActiveId(r.id);
                  push({ name: 'C9' });
                }}
              />
              <Gap h={10} />
            </>
          ) : null}
          {rep?.needsIntervention && r.status === 'terminée' && !r.quote && expert.kind !== 'particulier' ? (
            <>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}>
                <Ionicons name="checkmark-circle" size={16} color={C.ok} />
                <Text style={{ color: C.ok, fontWeight: '700', marginLeft: 6 }}>Votre visio de {expert.price} € vous sera remboursée</Text>
              </View>
              <Btn label={busy ? 'Envoi…' : 'Demander un devis en un clic'} disabled={busy} onPress={() => run(() => api.requestQuote(r.id))} />
              <Gap h={10} />
            </>
          ) : null}
          {r.quote?.status === 'envoye' && r.quote.id ? (
            <>
              <Btn label="Signer le devis" onPress={() => push({ name: 'SIGN', requestId: r.id })} />
              <Gap h={10} />
            </>
          ) : null}
          {canRate ? (
            <Btn label="Noter l’intervenant" variant="secondary" onPress={() => push({ name: 'C11', requestId: r.id })} />
          ) : (
            <Btn label="Retour à l’accueil" variant="secondary" onPress={() => reset({ name: 'C1' })} />
          )}
        </>
      }
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Badge label={r.status} tone={statusTone(r.status) as any} />
        {r.callSeconds != null ? <P muted>Durée : {fmtTime(r.callSeconds)}</P> : null}
      </View>
      <Gap />
      {rep || r.issue ? <AfterCallCard r={r} /> : null}
      {!rep ? (
        <Card style={{ alignItems: 'center' }}>
          {['annulée', 'remboursée'].includes(r.status) ? (
            <P muted>Cette demande a été {r.status}. Aucun compte rendu.</P>
          ) : (
            <>
              <ActivityIndicator color={C.primary} />
              <Gap h={8} />
              <P muted>{expert.name} rédige votre compte rendu. Il s’affichera ici automatiquement.</P>
            </>
          )}
        </Card>
      ) : (
        <>
          <Card>
            <H2>Diagnostic</H2>
            <P>{rep.diagnosis}</P>
          </Card>
          {rep.advice.length ? (
            <Card>
              <H2>Gestes conseillés</H2>
              {rep.advice.map((a, i) => (
                <P key={i}>✓ {a}</P>
              ))}
            </Card>
          ) : null}
          <Card>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <H2>Niveau d’urgence</H2>
              <Badge label={rep.urgency} tone={tone} />
            </View>
            <P muted>{rep.needsIntervention ? 'Une intervention sur place est recommandée.' : 'Pas d’intervention nécessaire pour le moment.'}</P>
          </Card>
        </>
      )}
      {r.status === 'devis demandé' && !r.quote ? (
        <Card>
          <P muted>Devis demandé : {expert.name} vous l’envoie ici dès qu’il est prêt.</P>
        </Card>
      ) : null}
      {r.quote ? (
        <Card style={{ borderColor: C.primary, borderWidth: 1 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <H2>Devis {expert.company}</H2>
            {r.quote.status === 'signe' ? <Badge label="Signé" tone="ok" /> : null}
          </View>
          <P>{r.quote.label}</P>
          <Text style={{ fontWeight: '800', fontSize: 20, marginTop: 6 }}>
            {r.quote.amountHT} € HT · {(r.quote.amountHT * 1.2).toFixed(0)} € TTC
          </Text>
          <P muted>La visio ({expert.price} €) est remboursée si vous signez.</P>
        </Card>
      ) : null}
      {captures.length ? <CapturesCard captures={captures} /> : null}
      <InvoicesCard r={r} />
      {rep ? (
        <Btn label={pdfBusy ? 'Préparation du PDF…' : 'Télécharger en PDF'} variant="secondary" disabled={pdfBusy} onPress={downloadPdf} />
      ) : null}
      {rep ? <ReportIssueLink r={r} /> : null}
    </Screen>
  );
}

/* SIGN — Confirmation avant signature du devis */
export function SignQuote({ requestId }: { requestId: string }) {
  const { back, refresh, push } = useStore();
  const r = useRequest(requestId);
  const expert = useRequestExpert(r);
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const q = r?.quote;
  if (!r || !q?.id) return null;

  // TODO(production) : la signature passera par Yousign (signature électronique avec valeur probante :
  // identité, horodatage, dossier de preuve). Ici, signature simple via la fonction sign_quote.
  const sign = async () => {
    setBusy(true);
    const ok = await attempt(async () => {
      await api.signQuote(q.id!);
      await refresh();
    }, (m) => Alert.alert('Signature impossible', m));
    setBusy(false);
    if (ok) {
      back();
      Alert.alert('Devis signé ✅', `Votre visio de ${expert.price} € vous sera remboursée. ${expert.name} vous recontacte pour fixer l’intervention.`);
    }
  };

  return (
    <Screen
      title="Signer le devis"
      footer={<Btn label={busy ? 'Signature…' : 'Signer'} disabled={!accepted || busy} onPress={sign} />}
    >
      <Card style={{ borderColor: C.primary, borderWidth: 1 }}>
        <Text style={{ color: C.muted, fontWeight: '600' }}>Devis {expert.company || expert.name}</Text>
        <Text style={{ fontSize: 17, fontWeight: '700', color: C.text, marginTop: 6 }}>{q.label}</Text>
        <View style={st.sep} />
        <View style={st.sumRow}>
          <P>Montant HT</P>
          <P>{q.amountHT.toFixed(2).replace('.', ',')} €</P>
        </View>
        <View style={st.sumRow}>
          <P muted>TVA 20 %</P>
          <P muted>{(q.amountHT * 0.2).toFixed(2).replace('.', ',')} €</P>
        </View>
        <View style={st.sumRow}>
          <Text style={{ fontWeight: '800', fontSize: 18, color: C.text }}>Total TTC</Text>
          <Text style={{ fontWeight: '800', fontSize: 18, color: C.text }}>{(q.amountHT * 1.2).toFixed(2).replace('.', ',')} €</Text>
        </View>
      </Card>
      <View style={st.refundCard}>
        <RefundLine text={`Votre visio de ${expert.price} € vous sera remboursée`} />
      </View>
      <P muted>
        Demande : {r.symptomLabel} · {categoryLabel(r.category)}. L’intervention sera planifiée avec {expert.name} après signature.
      </P>
      <Gap />
      <Check checked={accepted} onPress={() => setAccepted(!accepted)}>
        J’accepte le devis et les{' '}
        <Text style={{ color: C.primary, textDecorationLine: 'underline' }} onPress={() => push({ name: 'LEGAL', doc: 'terms' })}>
          conditions
        </Text>
        .
      </Check>
    </Screen>
  );
}

/* C11 — Note + historique */
export function C11Rating({ requestId }: { requestId?: string }) {
  const { requests, push, reset, me, refresh, setActiveId, session } = useStore();
  const [busy, setBusy] = useState(false);
  const r = requests.find((x) => x.id === requestId);
  const expert = useRequestExpert(r);
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  const [thanks, setThanks] = useState<null | 'google' | 'simple'>(null);
  const mine = requests.filter((x) => x.mine);
  const canRate = r && !r.rating;
  const low = stars > 0 && stars <= 4;

  // Après l'envoi : avis Google proposé (5 étoiles, ou à tous selon GOOGLE_REVIEW_ONLY_5_STARS).
  if (thanks) {
    return (
      <Screen title="Merci !" hideBack>
        <Card style={{ alignItems: 'center', paddingVertical: 26 }}>
          <Stars value={stars} size={26} />
          <Gap h={12} />
          {thanks === 'google' ? (
            <>
              <Text style={st.thanksTitle}>Merci ! Un petit avis Google aiderait beaucoup {expert.name}</Text>
              <P muted>30 secondes suffisent, et cela aide d’autres particuliers à trouver un pro de confiance.</P>
              <Gap h={16} />
              <Pressable
                style={st.googleBtn}
                onPress={() => Linking.openURL(GOOGLE_REVIEW_URL).catch(() => Alert.alert('Lien indisponible')).finally(() => reset({ name: 'C1' }))}
                accessibilityRole="link"
              >
                <Ionicons name="logo-google" size={20} color="#fff" />
                <Text style={st.googleText}>Laisser un avis Google</Text>
              </Pressable>
              <Pressable onPress={() => reset({ name: 'C1' })} style={{ padding: 14 }} hitSlop={6}>
                <Text style={{ color: C.muted, fontWeight: '600' }}>Plus tard</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Text style={st.thanksTitle}>Merci pour votre retour</Text>
              <P muted>Il est transmis à {expert.name} uniquement et nous aide à nous améliorer.</P>
              <Gap h={16} />
              <Btn label="Retour à l’accueil" onPress={() => reset({ name: 'C1' })} style={{ alignSelf: 'stretch' }} />
            </>
          )}
        </Card>
      </Screen>
    );
  }

  return (
    <Screen title={canRate ? 'Votre avis' : 'Mes demandes'} right={<HeaderLoginButton />}>
      {canRate ? (
        <Card>
          <H2>Comment s’est passée la visio avec {expert.name} ?</H2>
          <View style={{ flexDirection: 'row', justifyContent: 'center', marginVertical: 12 }}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Pressable key={n} onPress={() => setStars(n)} hitSlop={6} accessibilityRole="button" accessibilityLabel={`${n} étoile${n > 1 ? 's' : ''}`}>
                <Ionicons name={n <= stars ? 'star' : 'star-outline'} size={40} color={C.accent} style={{ marginHorizontal: 2 }} />
              </Pressable>
            ))}
          </View>
          {low ? <Text style={st.improveLabel}>Qu’aurait-on pu mieux faire ?</Text> : null}
          <TextInput
            style={st.input}
            multiline
            placeholder={low ? 'Dites-nous ce qui n’a pas été (retour interne, non publié)' : 'Un commentaire (facultatif)'}
            placeholderTextColor={C.muted}
            value={comment}
            onChangeText={setComment}
          />
          <Gap />
          <Btn
            label={busy ? 'Envoi…' : 'Envoyer'}
            disabled={!stars || busy}
            onPress={async () => {
              setBusy(true);
              const ok = await attempt(async () => {
                await api.rateExpert(r, me!, stars, comment.trim());
                await refresh();
              }, (m) => Alert.alert('Erreur', m));
              setBusy(false);
              if (ok) setThanks(stars === 5 || !GOOGLE_REVIEW_ONLY_5_STARS ? 'google' : 'simple');
            }}
          />
        </Card>
      ) : null}
      {canRate ? <H2>Mes demandes</H2> : null}
      {!session ? (
        <GuestLoginCard text="Retrouvez vos demandes, vos comptes rendus et vos devis." />
      ) : mine.length === 0 ? (
        <P muted>Aucune demande pour l’instant.</P>
      ) : null}
      {mine.map((x) => (
        <RequestRow
          key={x.id}
          r={x}
          onPress={() => {
            if (isLive(x)) {
              setActiveId(x.id);
              push({ name: 'C8' });
            } else push({ name: 'C10', requestId: x.id });
          }}
        />
      ))}
    </Screen>
  );
}

const st = StyleSheet.create({
  secureLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 14, paddingHorizontal: 8 },
  secureText: { color: C.muted, fontSize: 12, marginLeft: 5, textAlign: 'center', flexShrink: 1 },
  stackAvatar: { borderRadius: 999, borderWidth: 2, borderColor: C.card, backgroundColor: C.card },
  stackMore: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg },
  fallbackCard: { borderColor: '#FDBA74', borderWidth: 1, backgroundColor: '#FFF7ED' },
  hero: { backgroundColor: C.primary, borderRadius: 20, padding: 20 },
  heroKicker: { color: '#BFD3FF', fontWeight: '700', textTransform: 'uppercase', fontSize: 12, letterSpacing: 1 },
  heroTitle: { color: '#fff', fontSize: 24, fontWeight: '800', marginTop: 6, lineHeight: 30 },
  heroSub: { color: '#C7D7FF', marginTop: 6, fontSize: 15, lineHeight: 21 },
  heroPrice: { color: '#DCE6FF', fontSize: 12, textAlign: 'center', marginTop: 10 },
  step: { flexDirection: 'row', alignItems: 'center' },
  stepIcon: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.accentSoft, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  stepText: { flex: 1, fontSize: 15, color: C.text },
  quote: { fontSize: 16, lineHeight: 23, color: C.text, fontStyle: 'italic', marginTop: 8, marginBottom: 6 },
  safetyLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 12, paddingVertical: 8 },
  expertLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 10 },
  expertLinkText: { color: C.primary, fontWeight: '600', fontSize: 14, marginLeft: 6 },
  safetyText: { color: C.muted, fontSize: 13, marginLeft: 6, flexShrink: 1 },
  checkChip: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 9, borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: C.card, marginRight: 8, marginBottom: 8 },
  checkChipText: { fontSize: 14, fontWeight: '600', color: C.text, marginLeft: 6 },
  inputSmall: { height: 48, backgroundColor: C.card, borderRadius: 12, borderWidth: 1, borderColor: C.border, paddingHorizontal: 12, fontSize: 15, color: C.text },
  firstSlot: { marginTop: 10, padding: 12, borderRadius: 12, backgroundColor: C.okSoft, borderWidth: 1, borderColor: C.okSoft },
  refundCard: { backgroundColor: C.okSoft, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: '#86EFAC', marginBottom: 8 },
  prepIcon: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center' },
  etaBox: { alignSelf: 'stretch', alignItems: 'center', backgroundColor: C.primarySoft, borderRadius: 16, paddingVertical: 14, marginTop: 4, borderWidth: 1, borderColor: C.primarySoft },
  etaLabel: { fontSize: 17, fontWeight: '800', color: C.primary },
  etaClock: { fontSize: 34, fontWeight: '800', color: C.text, marginTop: 4, fontVariant: ['tabular-nums'] },
  leaveHint: { flexDirection: 'row', alignItems: 'center', marginTop: 10 },
  leaveText: { color: C.muted, fontSize: 13, marginLeft: 6 },
  capThumb: { width: 72, height: 96, borderRadius: 8, marginRight: 8, marginBottom: 8, borderWidth: StyleSheet.hairlineWidth, borderColor: C.border },
  thanksTitle: { fontSize: 19, fontWeight: '800', color: C.text, textAlign: 'center', marginBottom: 6 },
  improveLabel: { fontSize: 15, fontWeight: '700', color: C.text, marginBottom: 8 },
  googleBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch', height: 52, borderRadius: 14, backgroundColor: '#1A73E8' },
  googleText: { color: '#fff', fontSize: 16, fontWeight: '700', marginLeft: 10 },
  sumRow: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: 2 },
  payBtn: { height: 52, borderRadius: 12, backgroundColor: '#000', flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  payText: { color: '#fff', fontSize: 18, fontWeight: '600', letterSpacing: -0.2 },
  cardLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 10 },
  soonLine: { alignItems: 'center', paddingVertical: 14 },
  soonText: { color: C.muted, fontSize: 14, textAlign: 'center' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'center', padding: 24 },
  modalCard: { backgroundColor: C.card, borderRadius: 18, padding: 20 },
  modalTitle: { fontSize: 19, fontWeight: '800', color: C.text, marginBottom: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  tile: { width: '48%', minHeight: 118, paddingVertical: 14, backgroundColor: C.card, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: C.border, padding: 8 },
  tileLabel: { fontWeight: '700', fontSize: 15, marginTop: 8, marginBottom: 6, textAlign: 'center', color: C.text },
  danger: { backgroundColor: C.dangerSoft, borderRadius: 18, padding: 18, borderWidth: 1, borderColor: C.danger },
  dangerTitle: { color: C.danger, fontWeight: '800', fontSize: 20, textAlign: 'center', marginTop: 8 },
  dangerStep: { color: '#7F1D1D', fontSize: 15, lineHeight: 22, marginTop: 6 },
  photo: { width: 96, height: 96, borderRadius: 12, marginRight: 8, marginBottom: 8 },
  addPhoto: { width: 96, height: 96, borderRadius: 12, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.primary, alignItems: 'center', justifyContent: 'center', marginRight: 8, marginBottom: 8, backgroundColor: C.primarySoft },
  addPhotoText: { color: C.primary, fontWeight: '600', fontSize: 12, marginTop: 4 },
  input: { minHeight: 90, backgroundColor: C.card, borderRadius: 12, borderWidth: 1, borderColor: C.border, padding: 12, fontSize: 15, textAlignVertical: 'top', color: C.text },
  inputLine: { height: 46, backgroundColor: C.bg, borderRadius: 10, paddingHorizontal: 12, fontSize: 16, marginVertical: 6, color: C.text },
  selected: { borderColor: C.primary, borderWidth: 2 },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: C.border, marginVertical: 10 },
  check: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 14 },
  box: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: C.border, marginRight: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: C.card },
});
