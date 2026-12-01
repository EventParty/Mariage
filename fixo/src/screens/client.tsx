import React, { useState } from 'react';
import { ActivityIndicator, Alert, Image, Linking, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import {
  CATEGORIES,
  CategoryId,
  DETAILS,
  HOUSING,
  PREP_CHECKLIST,
  REVIEW,
  Request,
  SYMPTOMS,
  categoryLabel,
  slotTime,
  upcomingSlots,
} from '../data';
import * as api from '../lib/api';
import { attempt, useExpert, useRequest, useStore } from '../store';
import { LegalLinks } from './legal';
import { Avatar, Badge, Btn, C, Card, Chip, Gap, H1, H2, Logo, P, Screen, Stars, ago, fmtTime } from '../ui';
import { VideoCall } from '../VideoCall';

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
  const expert = useExpert();
  const { push, requests, clearDraft, setDraft, expertAvailable, client, signOut, setActiveId } = useStore();
  const nextSlot = upcomingSlots(1)[0];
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
      title="Dépanéo"
      titleNode={<Logo />}
      right={
        <Pressable onPress={() => push({ name: 'CP' })} hitSlop={10} accessibilityLabel="Mon profil">
          {client.name ? (
            <Avatar initial={client.name[0]} size={32} color={C.primary} />
          ) : (
            <Ionicons name="person-circle-outline" size={30} color={C.primary} />
          )}
        </Pressable>
      }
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
        <Text style={st.heroPrice}>{expert.price} € la visio · remboursée si le problème n’est pas réglé</Text>
      </View>
      <Gap />

      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Avatar initial={expert.name[0]} size={50} uri={expert.photoUri} />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={{ fontWeight: '700', fontSize: 16, color: C.text }}>
              {expert.name} · {expert.company}
            </Text>
            <P muted>{expert.title}</P>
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
            <Pressable onPress={() => push({ name: 'C11' })}>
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
        onPress={() =>
          Alert.alert('Espace expert', 'L’espace expert s’ouvre avec un compte expert. Déconnectez-vous, puis connectez-vous avec le compte expert.', [
            { text: 'Annuler', style: 'cancel' },
            { text: 'Se déconnecter', onPress: () => signOut() },
          ])
        }
        style={st.expertLink}
        accessibilityRole="link"
        hitSlop={8}
      >
        <Ionicons name="construct-outline" size={16} color={C.primary} />
        <Text style={st.expertLinkText}>Je suis un expert</Text>
      </Pressable>
      <LegalLinks onOpen={(doc) => push({ name: 'LEGAL', doc })} />
    </Screen>
  );
}

export function RequestRow({ r, onPress }: { r: Request; onPress?: () => void }) {
  return (
    <Card onPress={onPress}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ fontWeight: '700', flex: 1 }}>{r.symptomLabel}</Text>
        <Badge label={r.status} tone={statusTone(r.status) as any} />
      </View>
      <P muted>
        {categoryLabel(r.category)} · {ago(r.createdAt)}
      </P>
    </Card>
  );
}

/* C2 — Catégorie */
export function C2Category() {
  const { push, setDraft, expert } = useStore();
  // Une catégorie est ouverte si elle existe ET si l'expert la traite (profil expert).
  const isOpen = (id: string) => CATEGORIES.some((c) => c.id === id && c.available) && expert.categories.includes(id as CategoryId);
  return (
    <Screen title="Catégorie" priceBanner>
      <H1>Quel est le domaine ?</H1>
      <View style={st.grid}>
        {CATEGORIES.map((c) => (
          <Pressable
            key={c.id}
            disabled={!isOpen(c.id)}
            onPress={() => {
              setDraft({ category: c.id as CategoryId });
              push({ name: 'C3' });
            }}
            style={({ pressed }) => [st.tile, !isOpen(c.id) && { opacity: 0.4 }, pressed && { opacity: 0.8 }]}
          >
            <Text style={{ fontSize: 36 }}>{c.emoji}</Text>
            <Text style={st.tileLabel}>{c.label}</Text>
            {!isOpen(c.id) ? <Badge label="Bientôt" tone="muted" /> : null}
          </Pressable>
        ))}
      </View>
    </Screen>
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
  const { push, draft, setDraft } = useStore();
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
          label="Continuer"
          onPress={() => {
            setDraft({ description: text.trim() });
            push({ name: 'C6' });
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
        <P muted>{expertAvailable ? 'Attente estimée : environ 6 minutes' : 'Aucun expert disponible pour l’instant'}</P>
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

/* C7 — Paiement (simulé) */
export function C7Payment() {
  const expert = useExpert();
  const { push, draft, submitDraft } = useStore();
  const [card, setCard] = useState('4242 4242 4242 4242');
  const [safety, setSafety] = useState(false);
  const [waiver, setWaiver] = useState(false);
  const [loading, setLoading] = useState(false);
  const ok = safety && waiver;

  // Prototype : la demande est créée en base, les photos envoyées, puis l'empreinte est simulée côté serveur.
  const pay = async () => {
    setLoading(true);
    const ok = await attempt(submitDraft, (m) => Alert.alert('Paiement impossible', m));
    setLoading(false);
    if (ok) push({ name: 'PREP' });
  };

  return (
    <Screen
      title="Paiement"
      priceBanner
      footer={
        <>
          <Btn label={Platform.OS === 'ios' ? 'Payer avec Apple Pay' : 'Payer avec Google Pay'} variant="primary" style={{ backgroundColor: '#000' }} disabled={!ok || loading} onPress={pay} />
          <Gap h={10} />
          <Btn label={loading ? 'Empreinte en cours…' : `Valider l’empreinte de ${expert.price} €`} disabled={!ok || loading} onPress={pay} />
        </>
      }
    >
      <Card>
        <H2>Récapitulatif</H2>
        <P>
          {categoryLabel(draft.category ?? '')} · {draft.symptomLabel}
        </P>
        {draft.details?.length ? <P muted>{draft.details.join(' · ')}</P> : null}
        <P muted>
          {draft.housing ?? 'Logement non précisé'} · {draft.slot?.kind === 'later' ? draft.slot.label : 'Visio maintenant'} · {(draft.photos ?? []).length} photo(s)
        </P>
        <View style={st.sep} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <P>Visio 15 min avec {expert.name}</P>
          <Text style={{ fontWeight: '800', fontSize: 16 }}>{expert.price},00 € TTC</Text>
        </View>
      </Card>
      <View style={st.refundCard}>
        <RefundLine text="Remboursée si le problème n’est pas réglé ou s’il faut un déplacement" />
        <RefundLine text="Remboursée aussi si vous signez le devis" />
      </View>
      <P muted>Vous n’êtes débité qu’après l’appel.</P>
      <Gap />
      <Card>
        <H2>Carte bancaire</H2>
        <TextInput style={st.inputLine} value={card} onChangeText={setCard} keyboardType="number-pad" />
        <View style={{ flexDirection: 'row' }}>
          <TextInput style={[st.inputLine, { flex: 1, minWidth: 0, marginRight: 8 }]} defaultValue="12/28" />
          <TextInput style={[st.inputLine, { flex: 1, minWidth: 0 }]} defaultValue="123" secureTextEntry />
        </View>
        <Badge label="Paiement simulé — aucun débit" tone="warn" />
      </Card>
      <Check checked={safety} onPress={() => setSafety(!safety)}>
        J’accepte les règles de sécurité : je n’ouvrirai pas de tableau électrique, je ne toucherai aucun conducteur et je couperai le courant si l’expert me le demande.
      </Check>
      <Check checked={waiver} onPress={() => setWaiver(!waiver)}>
        Je demande l’exécution immédiate du service et renonce expressément à mon droit de rétractation.
      </Check>
      <Pressable onPress={() => push({ name: 'LEGAL', doc: 'terms' })} hitSlop={6} accessibilityRole="link">
        <Text style={{ color: C.muted, fontSize: 13, lineHeight: 19 }}>
          En validant, vous acceptez les <Text style={{ textDecorationLine: 'underline', color: C.primary }}>conditions générales de vente</Text>.
        </Text>
      </Pressable>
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
  const all = done.length === PREP_CHECKLIST.length;
  const toggle = (id: string) => setDone((d) => (d.includes(id) ? d.filter((x) => x !== id) : [...d, id]));
  return (
    <Screen title="Préparez votre appel" hideBack footer={<Btn label="Je suis prêt" disabled={!all} onPress={() => push({ name: 'C8' })} />}>
      <H1>Avant de commencer</H1>
      <P muted>
        {draft.slot?.kind === 'later'
          ? `Votre visio est prévue ${draft.slot.label}. Vérifiez ces points avant l’appel.`
          : 'Quelques secondes pour que la visio soit efficace.'}
      </P>
      <Gap />
      {PREP_CHECKLIST.map((item) => {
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

/* C8 — Salle d'attente : suit le statut de la demande en temps réel */
export function C8Waiting() {
  const expert = useExpert();
  const { push, activeId, reset } = useStore();
  const r = useRequest(activeId);
  const [busy, setBusy] = useState(false);
  const ready = r?.status === 'en visio';
  const label = !r
    ? 'Chargement…'
    : ready
      ? `${expert.name} vous attend en visio`
      : r.status === 'acceptée'
        ? 'Demande acceptée'
        : r.slot.kind === 'later'
          ? `Visio prévue ${r.slot.label}`
          : `${expert.name} lit votre demande…`;
  const cancellable = r && ['payée', 'en attente'].includes(r.status);
  const ended = r && !isLive(r);
  return (
    <Screen
      title="Salle d’attente"
      hideBack
      footer={
        <>
          <Btn
            label={ready ? `Rejoindre ${expert.name} en visio` : ended ? 'Voir le compte rendu' : 'En attente de l’expert…'}
            disabled={!ready && !ended}
            onPress={() => (ended && r ? reset({ name: 'C10', requestId: r.id }) : push({ name: 'C9' }))}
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
          {expert.name} · {expert.company}
        </H2>
        <P muted>{expert.bio}</P>
        <Gap h={8} />
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {!ready && !ended ? <ActivityIndicator size="small" color={C.primary} style={{ marginRight: 8 }} /> : null}
          <Badge label={label} tone={ready ? 'ok' : 'info'} />
        </View>
        {r?.slot.kind === 'later' && !ready ? (
          <P muted>Vous pouvez quitter cet écran : votre demande reste dans « Mes demandes ».</P>
        ) : null}
      </View>
      <Card>
        <H2>Pour bien filmer</H2>
        <P>• La caméra arrière s’ouvre par défaut : montrez l’appareil, pas votre visage.</P>
        <P>• Allumez la lumière ou utilisez la lampe du téléphone.</P>
        <P>• Approchez-vous des étiquettes, voyants et codes d’erreur.</P>
        <P>• Ne touchez rien tant que l’expert ne vous l’a pas demandé.</P>
      </Card>
      {cancellable ? (
        <Btn
          label={busy ? 'Annulation…' : 'Annuler ma demande'}
          variant="ghost"
          disabled={busy}
          onPress={() =>
            Alert.alert('Annuler la demande ?', 'L’empreinte bancaire sera libérée.', [
              { text: 'Non', style: 'cancel' },
              {
                text: 'Annuler la demande',
                style: 'destructive',
                onPress: async () => {
                  setBusy(true);
                  const ok = await attempt(() => api.cancelRequest(r!.id), (m) => Alert.alert('Erreur', m));
                  setBusy(false);
                  if (ok) reset({ name: 'C1' });
                },
              },
            ])
          }
        />
      ) : null}
    </Screen>
  );
}

/* C9 — Visio (simulée) : c'est l'expert qui clôt l'appel et rédige le compte rendu */
export function C9Video() {
  const expert = useExpert();
  const { reset, activeId } = useStore();
  return (
    <VideoCall
      remoteName={expert.name}
      remoteSubtitle={expert.company}
      remotePhoto={expert.photoUri}
      defaultFacing="back"
      side="client"
      requestId={activeId}
      banner="Montrez-moi le tableau, sans l’ouvrir 👍"
      onHangUp={() => (activeId ? reset({ name: 'C10', requestId: activeId }) : reset({ name: 'C1' }))}
    />
  );
}

/* C10 — Compte rendu */
export function C10Report({ requestId }: { requestId: string }) {
  const expert = useExpert();
  const { push, reset, refresh } = useStore();
  const r = useRequest(requestId);
  const [busy, setBusy] = useState(false);
  if (!r) return null;
  const rep = r.report;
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
          {rep?.needsIntervention && r.status === 'terminée' && !r.quote ? (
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
              <Btn
                label={busy ? 'Signature…' : 'Signer le devis'}
                disabled={busy}
                onPress={() =>
                  run(
                    () => api.signQuote(r.quote!.id!),
                    () => Alert.alert('Devis signé ✅', `Votre visio de ${expert.price} € vous sera remboursée.`),
                  )
                }
              />
              <Gap h={10} />
            </>
          ) : null}
          {canRate ? (
            <Btn label="Noter l’expert" variant="secondary" onPress={() => push({ name: 'C11', requestId: r.id })} />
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
    </Screen>
  );
}

/* C11 — Note + historique */
export function C11Rating({ requestId }: { requestId?: string }) {
  const expert = useExpert();
  const { requests, push, reset, me, refresh, setActiveId } = useStore();
  const [busy, setBusy] = useState(false);
  const r = requests.find((x) => x.id === requestId);
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  const mine = requests.filter((x) => x.mine);
  const canRate = r && !r.rating;
  return (
    <Screen title={canRate ? 'Votre avis' : 'Historique'}>
      {canRate ? (
        <Card>
          <H2>Comment s’est passée la visio avec {expert.name} ?</H2>
          <View style={{ flexDirection: 'row', justifyContent: 'center', marginVertical: 12 }}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Pressable key={n} onPress={() => setStars(n)} hitSlop={6}>
                <Ionicons name={n <= stars ? 'star' : 'star-outline'} size={40} color={C.accent} style={{ marginHorizontal: 2 }} />
              </Pressable>
            ))}
          </View>
          <TextInput style={st.input} multiline placeholder="Un commentaire (facultatif)" placeholderTextColor={C.muted} value={comment} onChangeText={setComment} />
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
              if (ok) {
                Alert.alert('Merci !', 'Votre avis aide les autres clients.');
                reset({ name: 'C1' });
              }
            }}
          />
        </Card>
      ) : null}
      <H2>Mes demandes</H2>
      {mine.length === 0 ? <P muted>Aucune demande pour l’instant.</P> : null}
      {mine.map((x) => (
        <Card
          key={x.id}
          onPress={() => {
            if (isLive(x)) {
              setActiveId(x.id);
              push({ name: 'C8' });
            } else push({ name: 'C10', requestId: x.id });
          }}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ fontWeight: '700', flex: 1 }}>{x.symptomLabel}</Text>
            <Badge label={x.status} tone={statusTone(x.status) as any} />
          </View>
          <P muted>
            {categoryLabel(x.category)} · {ago(x.createdAt)}
          </P>
          {x.rating ? <Stars value={x.rating.stars} size={14} /> : null}
        </Card>
      ))}
    </Screen>
  );
}

const st = StyleSheet.create({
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
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  tile: { width: '48%', aspectRatio: 1, backgroundColor: C.card, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: C.border, padding: 8 },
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
