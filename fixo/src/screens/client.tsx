import React, { useEffect, useState } from 'react';
import { Alert, Image, Linking, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { CATEGORIES, CategoryId, EXPERT, HOUSING, LATER_SLOTS, PRICE_EUR, Request, SYMPTOMS, categoryLabel } from '../data';
import { mockQuote, mockReport } from '../mockReport';
import { useRequest, useStore } from '../store';
import { Badge, Btn, C, Card, Chip, Gap, H1, H2, P, Screen, ago, fmtTime } from '../ui';
import { VideoCall } from '../VideoCall';

export const statusTone = (st: Request['status']) =>
  st === 'devis signé' || st === 'terminée' ? 'ok' : st === 'annulée' || st === 'remboursée' ? 'muted' : st === 'devis demandé' ? 'warn' : 'info';

/* C1 — Accueil */
export function C1Home() {
  const { push, requests, clearDraft } = useStore();
  const mine = requests.filter((r) => r.clientName === 'Vous').slice(0, 3);
  return (
    <Screen title="Fixo">
      <View style={st.hero}>
        <Text style={st.heroKicker}>Dépannage en visio</Text>
        <Text style={st.heroTitle}>Un pro vous répond en visio, vous savez quoi faire en 10 minutes.</Text>
        <Text style={st.heroSub}>Électricité · VMC · Borne de recharge</Text>
        <Gap h={16} />
        <Btn
          label="J’ai un problème"
          onPress={() => {
            clearDraft();
            push({ name: 'C2' });
          }}
          variant="light"
        />
        <Text style={st.heroPrice}>{PRICE_EUR} € la visio · remboursée si vous signez le devis</Text>
      </View>
      <Gap />
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text style={{ fontSize: 34, marginRight: 12 }}>👷</Text>
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: '700', fontSize: 16 }}>
              {EXPERT.name} · {EXPERT.company}
            </Text>
            <P muted>
              {EXPERT.title} · ★ {EXPERT.rating}
            </P>
          </View>
          <Badge label="Disponible" tone="ok" />
        </View>
      </Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
        <H2>Mes dernières demandes</H2>
        <Pressable onPress={() => push({ name: 'C11' })}>
          <Text style={{ color: C.primary, fontWeight: '600' }}>Tout voir</Text>
        </Pressable>
      </View>
      {mine.length === 0 ? <P muted>Aucune demande pour le moment.</P> : null}
      {mine.map((r) => (
        <RequestRow key={r.id} r={r} onPress={() => (r.report ? push({ name: 'C10', requestId: r.id }) : undefined)} />
      ))}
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
  const { push, setDraft } = useStore();
  return (
    <Screen title="Catégorie">
      <H1>Quel est le domaine ?</H1>
      <View style={st.grid}>
        {CATEGORIES.map((c) => (
          <Pressable
            key={c.id}
            disabled={!c.available}
            onPress={() => {
              setDraft({ category: c.id as CategoryId });
              push({ name: 'C3' });
            }}
            style={({ pressed }) => [st.tile, !c.available && { opacity: 0.4 }, pressed && { opacity: 0.8 }]}
          >
            <Text style={{ fontSize: 36 }}>{c.emoji}</Text>
            <Text style={st.tileLabel}>{c.label}</Text>
            {!c.available ? <Badge label="Bientôt" tone="muted" /> : null}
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
    <Screen title={categoryLabel(draft.category ?? 'elec')}>
      <H1>Que se passe-t-il ?</H1>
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

/* C5 — Description */
export function C5Description() {
  const { push, draft, setDraft } = useStore();
  const photos = draft.photos ?? [];
  const [text, setText] = useState(draft.description ?? '');
  const housing = draft.housing;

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
      footer={
        <Btn
          label="Continuer"
          disabled={!housing}
          onPress={() => {
            setDraft({ description: text });
            push({ name: 'C6' });
          }}
        />
      }
    >
      <Badge label={draft.symptomLabel ?? ''} />
      <Gap />
      <H2>Photos (1 à 3)</H2>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {photos.map((u, i) => (
          <Pressable key={u + i} onLongPress={() => setDraft({ photos: photos.filter((_, j) => j !== i) })}>
            <Image source={{ uri: u }} style={st.photo} />
          </Pressable>
        ))}
        {photos.length < 3 ? (
          <>
            <Pressable style={st.addPhoto} onPress={() => addPhoto(true)}>
              <Text style={{ fontSize: 26 }}>📷</Text>
              <Text style={st.addPhotoText}>Prendre</Text>
            </Pressable>
            <Pressable style={st.addPhoto} onPress={() => addPhoto(false)}>
              <Text style={{ fontSize: 26 }}>🖼️</Text>
              <Text style={st.addPhotoText}>Galerie</Text>
            </Pressable>
          </>
        ) : null}
      </View>
      {photos.length ? <P muted>Appui long sur une photo pour la retirer.</P> : null}
      <Gap />
      <H2>En quelques mots</H2>
      <TextInput
        style={st.input}
        multiline
        maxLength={300}
        placeholder="Ex : ça a commencé hier, ça saute quand j’allume le four…"
        placeholderTextColor={C.muted}
        value={text}
        onChangeText={setText}
      />
      <Gap />
      <H2>Type de logement</H2>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {HOUSING.map((h) => (
          <Chip key={h} label={h} selected={housing === h} onPress={() => setDraft({ housing: h })} />
        ))}
      </View>
    </Screen>
  );
}

/* C6 — Créneau */
export function C6Slot() {
  const { push, draft, setDraft } = useStore();
  const [kind, setKind] = useState<'now' | 'later'>(draft.slot?.kind ?? 'now');
  const [later, setLater] = useState<string | undefined>(draft.slot?.kind === 'later' ? draft.slot.label : undefined);
  return (
    <Screen
      title="Créneau"
      footer={
        <Btn
          label="Continuer vers le paiement"
          disabled={kind === 'later' && !later}
          onPress={() => {
            setDraft({ slot: kind === 'now' ? { kind: 'now' } : { kind: 'later', label: later! } });
            push({ name: 'C7' });
          }}
        />
      }
    >
      <H1>Quand voulez-vous la visio ?</H1>
      <Card onPress={() => setKind('now')} style={kind === 'now' ? st.selected : undefined}>
        <Text style={{ fontWeight: '700', fontSize: 17 }}>⚡ Maintenant</Text>
        <P muted>Attente estimée : environ 6 minutes</P>
      </Card>
      <Card onPress={() => setKind('later')} style={kind === 'later' ? st.selected : undefined}>
        <Text style={{ fontWeight: '700', fontSize: 17 }}>📅 Plus tard</Text>
        <P muted>Choisissez un créneau de 15 minutes</P>
        {kind === 'later' ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 }}>
            {LATER_SLOTS.map((l) => (
              <Chip key={l} label={l} selected={later === l} onPress={() => setLater(l)} />
            ))}
          </View>
        ) : null}
      </Card>
    </Screen>
  );
}

/* C7 — Paiement (simulé) */
export function C7Payment() {
  const { push, draft, commitDraft, patch } = useStore();
  const [card, setCard] = useState('4242 4242 4242 4242');
  const [safety, setSafety] = useState(false);
  const [waiver, setWaiver] = useState(false);
  const [loading, setLoading] = useState(false);
  const ok = safety && waiver;

  const pay = () => {
    setLoading(true);
    setTimeout(() => {
      const r = commitDraft();
      patch(r.id, { status: 'en attente' });
      setLoading(false);
      push({ name: 'C8' });
    }, 1200);
  };

  return (
    <Screen
      title="Paiement"
      footer={
        <>
          <Btn label={Platform.OS === 'ios' ? 'Payer avec Apple Pay' : 'Payer avec Google Pay'} variant="primary" style={{ backgroundColor: '#000' }} disabled={!ok || loading} onPress={pay} />
          <Gap h={10} />
          <Btn label={loading ? 'Empreinte en cours…' : `Valider l’empreinte de ${PRICE_EUR} €`} disabled={!ok || loading} onPress={pay} />
        </>
      }
    >
      <Card>
        <H2>Récapitulatif</H2>
        <P>
          {categoryLabel(draft.category ?? '')} · {draft.symptomLabel}
        </P>
        <P muted>
          {draft.housing} · {draft.slot?.kind === 'later' ? draft.slot.label : 'Visio maintenant'} · {(draft.photos ?? []).length} photo(s)
        </P>
        <View style={st.sep} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <P>Visio 15 min avec {EXPERT.name}</P>
          <Text style={{ fontWeight: '800', fontSize: 16 }}>{PRICE_EUR},00 € TTC</Text>
        </View>
        <P muted>Débitée après l’appel. Remboursée si vous signez le devis.</P>
      </Card>
      <Card>
        <H2>Carte bancaire</H2>
        <TextInput style={st.inputLine} value={card} onChangeText={setCard} keyboardType="number-pad" />
        <View style={{ flexDirection: 'row' }}>
          <TextInput style={[st.inputLine, { flex: 1, marginRight: 8 }]} defaultValue="12/28" />
          <TextInput style={[st.inputLine, { flex: 1 }]} defaultValue="123" secureTextEntry />
        </View>
        <Badge label="Paiement simulé — aucun débit" tone="warn" />
      </Card>
      <Check checked={safety} onPress={() => setSafety(!safety)}>
        J’accepte les règles de sécurité : je n’ouvrirai pas de tableau électrique, je ne toucherai aucun conducteur et je couperai le courant si l’expert me le demande.
      </Check>
      <Check checked={waiver} onPress={() => setWaiver(!waiver)}>
        Je demande l’exécution immédiate du service et renonce expressément à mon droit de rétractation.
      </Check>
    </Screen>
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

/* C8 — Salle d'attente */
export function C8Waiting() {
  const { push, activeId, patch } = useStore();
  const r = useRequest(activeId);
  const [eta, setEta] = useState(8);
  useEffect(() => {
    const t = setInterval(() => setEta((x) => Math.max(0, x - 1)), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (eta === 3 && activeId) patch(activeId, { status: 'acceptée' });
  }, [eta]);
  const ready = eta === 0;
  return (
    <Screen
      title="Salle d’attente"
      hideBack
      footer={
        <Btn
          label={ready ? `Rejoindre ${EXPERT.name} en visio` : `${EXPERT.name} arrive… (${eta} s)`}
          disabled={!ready}
          onPress={() => {
            if (activeId) patch(activeId, { status: 'en visio' });
            push({ name: 'C9' });
          }}
        />
      }
    >
      <View style={{ alignItems: 'center', paddingVertical: 16 }}>
        <Text style={{ fontSize: 64 }}>👷</Text>
        <H2>
          {EXPERT.name} · {EXPERT.company}
        </H2>
        <Badge label={ready ? 'Prêt' : r?.status === 'acceptée' ? 'Demande acceptée' : 'Lecture de votre demande'} tone={ready ? 'ok' : 'info'} />
      </View>
      <Card>
        <H2>Pour bien filmer</H2>
        <P>• La caméra arrière s’ouvre par défaut : montrez l’appareil, pas votre visage.</P>
        <P>• Allumez la lumière ou utilisez la lampe du téléphone.</P>
        <P>• Approchez-vous des étiquettes, voyants et codes d’erreur.</P>
        <P>• Ne touchez rien tant que l’expert ne vous l’a pas demandé.</P>
      </Card>
    </Screen>
  );
}

/* C9 — Visio (simulée) */
export function C9Video() {
  const { reset, activeId, requests, patch } = useStore();
  const r = requests.find((x) => x.id === activeId);
  return (
    <VideoCall
      remoteName={EXPERT.name}
      remoteSubtitle={EXPERT.company}
      defaultFacing="back"
      banner="Montrez-moi le tableau, sans l’ouvrir 👍"
      onHangUp={(sec) => {
        if (r) {
          patch(r.id, { status: 'terminée', callSeconds: sec, report: mockReport(r.category, r.symptomId) });
          reset({ name: 'C10', requestId: r.id });
        } else reset({ name: 'C1' });
      }}
    />
  );
}

/* C10 — Compte rendu */
export function C10Report({ requestId }: { requestId: string }) {
  const { push, patch, reset } = useStore();
  const r = useRequest(requestId);
  if (!r) return null;
  const rep = r.report;
  const tone = rep?.urgency === 'haute' ? 'danger' : rep?.urgency === 'moyenne' ? 'warn' : 'ok';
  return (
    <Screen
      title="Compte rendu"
      footer={
        <>
          {rep?.needsIntervention && r.status === 'terminée' ? (
            <>
              <Btn label="Demander un devis en un clic" onPress={() => patch(r.id, { status: 'devis demandé', quote: r.quote ?? mockQuote(r.category) })} />
              <Gap h={10} />
            </>
          ) : null}
          {r.status === 'devis demandé' && r.quote ? (
            <>
              <Btn
                label="Signer le devis"
                onPress={() => {
                  patch(r.id, { status: 'devis signé' });
                  Alert.alert('Devis signé ✅', `Votre visio de ${PRICE_EUR} € vous sera remboursée.`);
                }}
              />
              <Gap h={10} />
            </>
          ) : null}
          {!r.rating ? (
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
        <Card>
          <P muted>Le compte rendu sera disponible après la visio.</P>
        </Card>
      ) : (
        <>
          <Card>
            <H2>Diagnostic</H2>
            <P>{rep.diagnosis}</P>
          </Card>
          <Card>
            <H2>Gestes conseillés</H2>
            {rep.advice.map((a, i) => (
              <P key={i}>✓ {a}</P>
            ))}
          </Card>
          <Card>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <H2>Niveau d’urgence</H2>
              <Badge label={rep.urgency} tone={tone} />
            </View>
            <P muted>{rep.needsIntervention ? 'Une intervention sur place est recommandée.' : 'Pas d’intervention nécessaire pour le moment.'}</P>
          </Card>
        </>
      )}
      {r.quote ? (
        <Card style={{ borderColor: C.primary, borderWidth: 1 }}>
          <H2>Devis Bornes&Co</H2>
          <P>{r.quote.label}</P>
          <Text style={{ fontWeight: '800', fontSize: 20, marginTop: 6 }}>
            {r.quote.amountHT} € HT · {(r.quote.amountHT * 1.2).toFixed(0)} € TTC
          </Text>
          <P muted>La visio ({PRICE_EUR} €) est remboursée si vous signez.</P>
        </Card>
      ) : null}
    </Screen>
  );
}

/* C11 — Note + historique */
export function C11Rating({ requestId }: { requestId?: string }) {
  const { patch, requests, push, reset } = useStore();
  const r = requests.find((x) => x.id === requestId);
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  const mine = requests.filter((x) => x.clientName === 'Vous');
  const canRate = r && !r.rating;
  return (
    <Screen title={canRate ? 'Votre avis' : 'Historique'}>
      {canRate ? (
        <Card>
          <H2>Comment s’est passée la visio avec {EXPERT.name} ?</H2>
          <View style={{ flexDirection: 'row', justifyContent: 'center', marginVertical: 12 }}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Pressable key={n} onPress={() => setStars(n)} hitSlop={6}>
                <Text style={{ fontSize: 40, color: n <= stars ? '#F59E0B' : '#CBD5E1' }}>★</Text>
              </Pressable>
            ))}
          </View>
          <TextInput style={st.input} multiline placeholder="Un commentaire (facultatif)" placeholderTextColor={C.muted} value={comment} onChangeText={setComment} />
          <Gap />
          <Btn
            label="Envoyer"
            disabled={!stars}
            onPress={() => {
              patch(r.id, { rating: { stars, comment } });
              Alert.alert('Merci !', 'Votre avis aide les autres clients.');
              reset({ name: 'C1' });
            }}
          />
        </Card>
      ) : null}
      <H2>Mes demandes</H2>
      {mine.map((x) => (
        <Card key={x.id} onPress={x.report ? () => push({ name: 'C10', requestId: x.id }) : undefined}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ fontWeight: '700', flex: 1 }}>{x.symptomLabel}</Text>
            <Badge label={x.status} tone={statusTone(x.status) as any} />
          </View>
          <P muted>
            {categoryLabel(x.category)} · {ago(x.createdAt)}
            {x.rating ? ` · ${'★'.repeat(x.rating.stars)}` : ''}
          </P>
        </Card>
      ))}
    </Screen>
  );
}

const st = StyleSheet.create({
  hero: { backgroundColor: C.primary, borderRadius: 20, padding: 20 },
  heroKicker: { color: '#BFD3FF', fontWeight: '700', textTransform: 'uppercase', fontSize: 12, letterSpacing: 1 },
  heroTitle: { color: '#fff', fontSize: 24, fontWeight: '800', marginTop: 6, lineHeight: 30 },
  heroSub: { color: '#DCE6FF', marginTop: 8 },
  heroPrice: { color: '#DCE6FF', fontSize: 12, textAlign: 'center', marginTop: 10 },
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
