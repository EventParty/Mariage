import React, { useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { EXPERT, Urgency, categoryLabel } from '../data';
import { mockQuote, mockReport } from '../mockReport';
import { useRequest, useStore } from '../store';
import { Avatar, Badge, Btn, C, Card, Chip, Gap, H1, H2, P, Screen, ago } from '../ui';
import { VideoCall } from '../VideoCall';
import { statusTone } from './client';

/* E1 — File expert */
export function E1Queue() {
  const { requests, push, expertAvailable, setExpertAvailable } = useStore();
  const pending = requests.filter((r) => ['payée', 'en attente', 'acceptée'].includes(r.status));
  const done = requests.filter((r) => !['payée', 'en attente', 'acceptée', 'brouillon'].includes(r.status));
  return (
    <Screen title="File des demandes">
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
        <Avatar initial={EXPERT.name[0]} size={44} />
        <View style={{ flex: 1, marginLeft: 10 }}>
          <Text style={{ fontWeight: '800', fontSize: 17 }}>Bonjour {EXPERT.name}</Text>
          <P muted>{pending.length} demande(s) en attente</P>
        </View>
        <Badge label={expertAvailable ? 'En ligne' : 'Indisponible'} tone={expertAvailable ? 'ok' : 'muted'} />
      </View>
      {pending.length === 0 ? <P muted>Aucune demande pour le moment.</P> : null}
      {pending.map((r) => (
        <Card key={r.id} onPress={() => push({ name: 'E2', requestId: r.id })}>
          <View style={{ flexDirection: 'row' }}>
            {r.photos[0] ? (
              <Image source={{ uri: r.photos[0] }} style={s.thumb} />
            ) : (
              <View style={[s.thumb, { alignItems: 'center', justifyContent: 'center', backgroundColor: C.primarySoft }]}>
                <Text style={{ fontSize: 24 }}>{r.category === 'borne' ? '🔌' : r.category === 'vmc' ? '🌀' : '⚡'}</Text>
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '700' }}>{r.symptomLabel}</Text>
              <P muted>
                {r.clientName} · {categoryLabel(r.category)} · {r.housing}
              </P>
              <View style={{ flexDirection: 'row', marginTop: 4 }}>
                <Badge label={r.slot.kind === 'now' ? 'Maintenant' : r.slot.label} tone={r.slot.kind === 'now' ? 'warn' : 'info'} />
                <Text style={{ color: C.muted, fontSize: 12, marginLeft: 8, alignSelf: 'center' }}>{ago(r.createdAt)}</Text>
              </View>
            </View>
          </View>
        </Card>
      ))}
      {done.length ? (
        <>
          <Gap />
          <H2>Traitées</H2>
          {done.map((r) => (
            <Card key={r.id} onPress={() => push({ name: 'E4', requestId: r.id })}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontWeight: '700', flex: 1 }}>{r.symptomLabel}</Text>
                <Badge label={r.status} tone={statusTone(r.status) as any} />
              </View>
              <P muted>
                {r.clientName} · {ago(r.createdAt)}
              </P>
            </Card>
          ))}
        </>
      ) : null}
      <Gap h={24} />
      {/* Réglage de démo discret : simule l'indisponibilité de l'expert (plan B côté client). */}
      <View style={s.demoRow}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 13, fontWeight: '600', color: C.muted }}>Disponible pour les visios « maintenant »</Text>
          <Text style={{ fontSize: 12, color: C.muted }}>Appui long sur le titre pour revenir en mode client.</Text>
        </View>
        <Switch value={expertAvailable} onValueChange={setExpertAvailable} />
      </View>
    </Screen>
  );
}

/* E2 — Fiche demande */
export function E2Detail({ requestId }: { requestId: string }) {
  const { patch, push, back } = useStore();
  const r = useRequest(requestId);
  if (!r) return null;
  return (
    <Screen
      title="Fiche demande"
      footer={
        <View style={{ flexDirection: 'row' }}>
          <Btn
            label="Refuser"
            variant="secondary"
            style={{ flex: 1, marginRight: 8 }}
            onPress={() =>
              Alert.alert('Refuser la demande ?', 'Le client sera remboursé.', [
                { text: 'Annuler', style: 'cancel' },
                {
                  text: 'Refuser',
                  style: 'destructive',
                  onPress: () => {
                    patch(r.id, { status: 'remboursée' });
                    back();
                  },
                },
              ])
            }
          />
          <Btn
            label="Accepter et lancer la visio"
            style={{ flex: 2 }}
            onPress={() => {
              patch(r.id, { status: 'en visio' });
              push({ name: 'E3', requestId: r.id });
            }}
          />
        </View>
      }
    >
      <H1>{r.symptomLabel}</H1>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        <Badge label={categoryLabel(r.category)} />
        <View style={{ width: 6 }} />
        <Badge label={r.status} tone={statusTone(r.status) as any} />
      </View>
      <Gap />
      <Card>
        <H2>Client</H2>
        <P>
          {r.clientName} · {r.housing}
        </P>
        <P muted>Créneau : {r.slot.kind === 'now' ? 'maintenant' : r.slot.label}</P>
      </Card>
      <Card>
        <H2>Description</H2>
        {r.details?.length ? <P>{r.details.map((d) => `✓ ${d}`).join('\n')}</P> : null}
        <P muted={!r.description}>{r.description || 'Pas de précision écrite.'}</P>
      </Card>
      <Card>
        <H2>Photos</H2>
        {r.photos.length ? (
          <View style={{ flexDirection: 'row' }}>
            {r.photos.map((u) => (
              <Image key={u} source={{ uri: u }} style={s.photo} />
            ))}
          </View>
        ) : (
          <P muted>Aucune photo.</P>
        )}
      </Card>
      <Card style={{ backgroundColor: C.warnSoft, borderColor: C.warn }}>
        <H2>Rappel des règles</H2>
        <P>Jamais d’ouverture de tableau ou de boîte de dérivation, jamais de contact avec un conducteur. Borne : réarmement et lecture d’affichage uniquement.</P>
      </Card>
    </Screen>
  );
}

/* E3 — Visio expert (simulée) */
export function E3Video({ requestId }: { requestId: string }) {
  const { patch, reset, push } = useStore();
  const r = useRequest(requestId);
  return (
    <VideoCall
      remoteName={r?.clientName ?? 'Client'}
      remoteSubtitle={r?.symptomLabel ?? ''}
      defaultFacing="front"
      remoteColor={C.primary}
      banner="Vue client (caméra arrière) — simulée"
      onHangUp={(sec) => {
        patch(requestId, { status: 'terminée', callSeconds: sec });
        reset({ name: 'E1' });
        push({ name: 'E4', requestId });
      }}
    />
  );
}

/* E4 — Compte rendu + devis */
export function E4Report({ requestId }: { requestId: string }) {
  const { patch, back } = useStore();
  const r = useRequest(requestId);
  const pre = r?.report ?? (r ? mockReport(r.category, r.symptomId) : undefined);
  const preQuote = r?.quote ?? (r ? mockQuote(r.category) : undefined);
  const [diagnosis, setDiagnosis] = useState(pre?.diagnosis ?? '');
  const [advice, setAdvice] = useState((pre?.advice ?? []).join('\n'));
  const [urgency, setUrgency] = useState<Urgency>(pre?.urgency ?? 'moyenne');
  const [needs, setNeeds] = useState(pre?.needsIntervention ?? false);
  const [qLabel, setQLabel] = useState(preQuote?.label ?? '');
  const [qAmount, setQAmount] = useState(String(preQuote?.amountHT ?? ''));
  if (!r) return null;

  const save = () => {
    const amount = Number(qAmount.replace(',', '.')) || 0;
    patch(r.id, {
      report: { diagnosis, advice: advice.split('\n').map((x) => x.trim()).filter(Boolean), urgency, needsIntervention: needs },
      quote: needs && qLabel ? { label: qLabel, amountHT: amount } : undefined,
      status: needs && qLabel ? 'devis demandé' : r.status === 'en visio' ? 'terminée' : r.status,
    });
    Alert.alert('Envoyé ✅', needs ? 'Compte rendu et devis envoyés au client.' : 'Compte rendu envoyé au client.');
    back();
  };

  return (
    <Screen title="Compte rendu" footer={<Btn label={needs ? 'Envoyer compte rendu + devis' : 'Envoyer le compte rendu'} onPress={save} disabled={!diagnosis} />}>
      <P muted>
        {r.clientName} · {r.symptomLabel}
      </P>
      <Gap />
      <H2>Diagnostic</H2>
      <TextInput style={s.input} multiline value={diagnosis} onChangeText={setDiagnosis} />
      <Gap />
      <H2>Gestes conseillés (un par ligne)</H2>
      <TextInput style={s.input} multiline value={advice} onChangeText={setAdvice} />
      <Gap />
      <H2>Urgence</H2>
      <View style={{ flexDirection: 'row' }}>
        {(['faible', 'moyenne', 'haute'] as Urgency[]).map((u) => (
          <Chip key={u} label={u} selected={urgency === u} onPress={() => setUrgency(u)} />
        ))}
      </View>
      <Gap />
      <Pressable onPress={() => setNeeds(!needs)} style={s.toggleRow}>
        <Text style={{ fontWeight: '700', fontSize: 16, flex: 1 }}>Intervention nécessaire</Text>
        <View style={[s.toggle, needs && { backgroundColor: C.primary }]}>
          <View style={[s.knob, needs && { alignSelf: 'flex-end' }]} />
        </View>
      </Pressable>
      {needs ? (
        <Card>
          <H2>Devis</H2>
          <TextInput style={s.inputLine} value={qLabel} onChangeText={setQLabel} placeholder="Libellé" placeholderTextColor={C.muted} />
          <TextInput style={s.inputLine} value={qAmount} onChangeText={setQAmount} keyboardType="decimal-pad" placeholder="Montant HT (€)" placeholderTextColor={C.muted} />
          <P muted>TTC : {((Number(qAmount.replace(',', '.')) || 0) * 1.2).toFixed(2)} € · export PDF au MVP</P>
        </Card>
      ) : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  thumb: { width: 56, height: 56, borderRadius: 10, marginRight: 12 },
  photo: { width: 96, height: 96, borderRadius: 10, marginRight: 8 },
  input: { minHeight: 80, backgroundColor: C.card, borderRadius: 12, borderWidth: 1, borderColor: C.border, padding: 12, fontSize: 15, textAlignVertical: 'top', color: C.text },
  inputLine: { height: 46, backgroundColor: C.bg, borderRadius: 10, paddingHorizontal: 12, fontSize: 16, marginVertical: 6, color: C.text },
  demoRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.border },
  toggleRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, padding: 14, borderRadius: 14, marginBottom: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: C.border },
  toggle: { width: 50, height: 30, borderRadius: 15, backgroundColor: C.border, padding: 3, justifyContent: 'center' },
  knob: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#fff' },
});
