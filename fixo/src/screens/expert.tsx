import React, { useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CONVERSION_TARGET, Request, Urgency, categoryLabel } from '../data';
import * as api from '../lib/api';
import { mockQuote, mockReport } from '../mockReport';
import { attempt, useExpert, useRequest, useStore } from '../store';
import { Avatar, Badge, Btn, C, Card, Chip, Gap, H1, H2, P, Screen, Stars, ago } from '../ui';
import { VideoCall } from '../VideoCall';
import { statusTone } from './client';

/* E0 — Tableau de bord expert */
const isToday = (t: number) => new Date(t).toDateString() === new Date().toDateString();
// Séparateur de milliers fait main : Intl n'est pas homogène entre Hermes (iOS/Android) et le web.
const euros = (n: number) => `${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0')}\u00A0€`;

export function E0Dashboard() {
  const expert = useExpert();
  const { requests, push, reset, expertAvailable, setExpertAvailable } = useStore();

  // Statistiques calculées sur les demandes réelles (Supabase).
  const now = new Date();
  const inMonth = (t: number) => {
    const d = new Date(t);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  };
  const withCall = requests.filter((r) => r.callSeconds != null);
  const today = withCall.filter((r) => isToday(r.createdAt));
  const todayVisios = today.length;
  const todayMinutes = Math.round(today.reduce((a, r) => a + (r.callSeconds ?? 0), 0) / 60);

  const month = requests.filter((r) => inMonth(r.createdAt));
  const monthVisios = month.filter((r) => r.callSeconds != null).length;
  const monthQuotes = month.filter((r) => r.quote).length;
  const signed = month.filter((r) => r.quote?.status === 'signe');
  const monthSigned = signed.length;
  const conversion = monthVisios ? monthQuotes / monthVisios : 0;
  const visioRevenue = monthVisios * expert.price;
  const worksRevenue = signed.reduce((a, r) => a + (r.quote?.amountHT ?? 0), 0);

  const pending = requests.filter((r) => ['payée', 'en attente', 'acceptée'].includes(r.status));
  const upcoming = pending.filter((r) => r.slot.kind === 'later').sort((a, b) => ((a.slot as any).at < (b.slot as any).at ? -1 : 1));

  const reviews = requests
    .filter((r) => r.rating)
    .slice(0, 3)
    .map((r) => ({ stars: r.rating!.stars, comment: r.rating!.comment || 'Sans commentaire', author: r.clientName, ago: ago(r.createdAt) }));
  const rating = expert.rating;

  return (
    <Screen title="Tableau de bord">
      <Pressable onPress={() => reset({ name: 'EP' })} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 14 }} accessibilityLabel="Mon profil">
        <Avatar initial={expert.name[0]} size={48} uri={expert.photoUri} />
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={{ fontWeight: '800', fontSize: 18, color: C.text }}>Bonjour {expert.name}</Text>
          <P muted>{expert.company} · {expert.title}</P>
        </View>
        <View style={s.profileBtn}>
          <Ionicons name="create-outline" size={16} color={C.primary} />
          <Text style={{ color: C.primary, fontWeight: '700', marginLeft: 4, fontSize: 13 }}>Profil</Text>
        </View>
      </Pressable>

      {/* Raccourcis */}
      <Card onPress={() => reset({ name: 'E1' })} style={{ backgroundColor: C.primary, borderColor: C.primary }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Ionicons name="list-outline" size={24} color="#fff" />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>File des demandes</Text>
            <Text style={{ color: '#DCE6FF' }}>{pending.length} demande(s) en attente</Text>
          </View>
          <Ionicons name="chevron-forward" size={22} color="#fff" />
        </View>
      </Card>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Ionicons name={expertAvailable ? 'radio-button-on' : 'radio-button-off'} size={22} color={expertAvailable ? C.ok : C.muted} />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={{ fontWeight: '700', fontSize: 15, color: C.text }}>Disponible pour les visios « maintenant »</Text>
            <P muted>{expertAvailable ? 'Les clients peuvent vous appeler tout de suite.' : 'Les clients ne voient que les créneaux.'}</P>
          </View>
          <Switch value={expertAvailable} onValueChange={setExpertAvailable} />
        </View>
      </Card>

      {/* Aujourd'hui */}
      <H2>Aujourd’hui</H2>
      <View style={s.kpiRow}>
        <Kpi icon="videocam-outline" value={String(todayVisios)} label="visios" />
        <Kpi icon="time-outline" value={`${todayMinutes} min`} label="en visio" />
        <Kpi icon="calendar-outline" value={String(upcoming.length)} label="planifiées" />
      </View>

      {/* Agenda */}
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
          <Ionicons name="calendar-outline" size={18} color={C.primary} />
          <Text style={{ fontWeight: '700', fontSize: 16, marginLeft: 6, color: C.text }}>Prochaines visios</Text>
        </View>
        {upcoming.length === 0 ? <P muted>Aucun créneau réservé.</P> : null}
        {upcoming.map((r) => (
          <Pressable key={r.id} onPress={() => push({ name: 'E2', requestId: r.id })} style={s.agendaRow}>
            <Text style={s.agendaTime}>{r.slot.kind === 'later' ? r.slot.label : ''}</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '600', color: C.text }}>{r.symptomLabel}</Text>
              <P muted>{r.clientName} · {categoryLabel(r.category)}</P>
            </View>
            <Ionicons name="chevron-forward" size={18} color={C.muted} />
          </Pressable>
        ))}
      </Card>

      {/* Ce mois-ci */}
      <H2>Ce mois-ci</H2>
      <View style={s.kpiRow}>
        <Kpi icon="videocam-outline" value={String(monthVisios)} label="visios réalisées" />
        <Kpi icon="document-text-outline" value={String(monthQuotes)} label="devis envoyés" />
        <Kpi icon="checkmark-done-outline" value={String(monthSigned)} label="devis signés" />
      </View>
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <Text style={{ fontWeight: '700', fontSize: 15, color: C.text }}>Conversion visio → devis</Text>
          <Text style={{ fontWeight: '800', fontSize: 20, color: conversion >= CONVERSION_TARGET ? C.ok : C.warn }}>
            {Math.round(conversion * 100)} %
          </Text>
        </View>
        <View style={s.progressTrack}>
          <View style={[s.progressFill, { width: `${Math.min(100, conversion * 100)}%`, backgroundColor: conversion >= CONVERSION_TARGET ? C.ok : C.warn }]} />
          <View style={[s.progressTarget, { left: `${CONVERSION_TARGET * 100}%` }]} />
        </View>
        <P muted>Objectif : {Math.round(CONVERSION_TARGET * 100)} % · {conversion >= CONVERSION_TARGET ? 'atteint' : 'pas encore atteint'}</P>
      </Card>
      <Card>
        <Text style={{ fontWeight: '700', fontSize: 15, color: C.text, marginBottom: 8 }}>Chiffre d’affaires</Text>
        <View style={s.revRow}>
          <P>Visios ({monthVisios} × {expert.price} € TTC)</P>
          <Text style={s.revValue}>{euros(visioRevenue)}</Text>
        </View>
        <View style={s.revRow}>
          <P>Chantiers signés (HT)</P>
          <Text style={s.revValue}>{euros(worksRevenue)}</Text>
        </View>
        <P muted>Estimation : hors frais Stripe et visios remboursées.</P>
      </Card>

      {/* Qualité */}
      <H2>Qualité</H2>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
          <Text style={{ fontSize: 28, fontWeight: '800', color: C.text, marginRight: 10 }}>{rating != null ? rating.toFixed(1) : '—'}</Text>
          {rating != null ? <Stars value={rating} size={18} /> : <P muted>Pas encore d’avis</P>}
        </View>
        {reviews.map((r, i) => (
          <View key={i} style={[s.review, i === 0 && { borderTopWidth: 0 }]}>
            <Stars value={r.stars} size={12} />
            <Text style={{ fontSize: 14, color: C.text, marginTop: 4, fontStyle: 'italic' }}>« {r.comment} »</Text>
            <P muted>{r.author} · {r.ago}</P>
          </View>
        ))}
      </Card>
      <SignOutLink />
    </Screen>
  );
}

function SignOutLink() {
  const { signOut } = useStore();
  return (
    <Pressable onPress={() => signOut()} style={{ alignSelf: 'center', padding: 12 }} hitSlop={8}>
      <Text style={{ color: C.muted, fontWeight: '600' }}>Se déconnecter</Text>
    </Pressable>
  );
}

function Kpi({ icon, value, label }: { icon: React.ComponentProps<typeof Ionicons>['name']; value: string; label: string }) {
  return (
    <View style={s.kpi}>
      <Ionicons name={icon} size={18} color={C.primary} />
      <Text style={s.kpiValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={s.kpiLabel}>{label}</Text>
    </View>
  );
}

/* E1 — File expert (temps réel) */
const ICON = (r: Request) => (r.category === 'borne' ? '🔌' : r.category === 'vmc' ? '🌀' : '⚡');

export function E1Queue() {
  const { requests, push, expertAvailable, loading, refresh } = useStore();
  const pending = requests.filter((r) => ['payée', 'en attente', 'acceptée'].includes(r.status));
  const live = requests.filter((r) => r.status === 'en visio');
  const todo = requests.filter((r) => (r.status === 'terminée' && !r.report) || (r.status === 'devis demandé' && !r.quote));
  const done = requests.filter((r) => !pending.includes(r) && !live.includes(r) && !todo.includes(r) && r.status !== 'brouillon');
  return (
    <Screen title="File des demandes">
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <P muted>{pending.length} demande(s) en attente</P>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {loading ? <ActivityIndicator size="small" color={C.primary} style={{ marginRight: 8 }} /> : null}
          <Pressable onPress={() => refresh().catch(() => undefined)} hitSlop={8} style={{ marginRight: 10 }} accessibilityLabel="Actualiser">
            <Ionicons name="refresh" size={20} color={C.primary} />
          </Pressable>
          <Badge label={expertAvailable ? 'En ligne' : 'Indisponible'} tone={expertAvailable ? 'ok' : 'muted'} />
        </View>
      </View>
      {live.map((r) => (
        <Card key={r.id} onPress={() => push({ name: 'E3', requestId: r.id })} style={{ borderColor: C.ok, borderWidth: 1 }}>
          <Text style={{ fontWeight: '700' }}>🎥 Visio en cours · {r.symptomLabel}</Text>
          <P muted>{r.clientName} · touchez pour reprendre</P>
        </Card>
      ))}
      {todo.length ? (
        <>
          <H2>À faire</H2>
          {todo.map((r) => (
            <Card key={r.id} onPress={() => push({ name: 'E4', requestId: r.id })} style={{ borderColor: C.warn, borderWidth: 1 }}>
              <Text style={{ fontWeight: '700' }}>{r.status === 'devis demandé' ? '📝 Devis demandé' : '📝 Compte rendu à rédiger'} · {r.symptomLabel}</Text>
              <P muted>{r.clientName} · {ago(r.createdAt)}</P>
            </Card>
          ))}
          <Gap h={6} />
        </>
      ) : null}
      {pending.length === 0 ? <P muted>Aucune demande en attente. Les nouvelles demandes apparaissent ici automatiquement.</P> : null}
      {pending.map((r) => (
        <Card key={r.id} onPress={() => push({ name: 'E2', requestId: r.id })}>
          <View style={{ flexDirection: 'row' }}>
            {r.photos[0] ? (
              <Image source={{ uri: r.photos[0] }} style={s.thumb} />
            ) : (
              <View style={[s.thumb, { alignItems: 'center', justifyContent: 'center', backgroundColor: C.primarySoft }]}>
                <Text style={{ fontSize: 24 }}>{ICON(r)}</Text>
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
    </Screen>
  );
}

/* E2 — Fiche demande */
export function E2Detail({ requestId }: { requestId: string }) {
  const { push, back, me, refresh } = useStore();
  const r = useRequest(requestId);
  const [busy, setBusy] = useState(false);
  if (!r) return null;
  const open = ['payée', 'en attente', 'acceptée'].includes(r.status);
  const run = async (fn: () => Promise<unknown>, done: () => void) => {
    setBusy(true);
    const ok = await attempt(async () => {
      await fn();
      await refresh();
    }, (m) => Alert.alert('Erreur', m));
    setBusy(false);
    if (ok) done();
  };
  return (
    <Screen
      title="Fiche demande"
      footer={
        !open ? (
          r.status === 'en visio' ? (
            <Btn label="Reprendre la visio" onPress={() => push({ name: 'E3', requestId: r.id })} />
          ) : (
            <Btn label="Compte rendu" onPress={() => push({ name: 'E4', requestId: r.id })} />
          )
        ) : (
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
                  onPress: () => run(() => api.refuseRequest(r.id), back),
                },
              ])
            }
          />
          <Btn
            label={busy ? 'Patientez…' : 'Accepter et lancer la visio'}
            style={{ flex: 2 }}
            disabled={busy}
            onPress={() => run(() => api.acceptAndStartVisio(r.id, me!), () => push({ name: 'E3', requestId: r.id }))}
          />
        </View>
        )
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
        {r.contact?.address ? <P muted>📍 {r.contact.address}</P> : null}
        {r.contact?.phone ? <P muted>📞 {r.contact.phone}</P> : null}
        {r.contact?.email ? <P muted>✉️ {r.contact.email}</P> : null}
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
  const { reset, push, refresh } = useStore();
  const r = useRequest(requestId);
  return (
    <VideoCall
      remoteName={r?.clientName ?? 'Client'}
      remoteSubtitle={r?.symptomLabel ?? ''}
      defaultFacing="front"
      side="expert"
      requestId={requestId}
      remoteColor={C.primary}
      banner="Vue client (caméra arrière)"
      onHangUp={async (sec) => {
        const ok = await attempt(async () => {
          await api.endCall(requestId, sec);
          await refresh();
        }, (m) => Alert.alert('Erreur', m));
        if (ok) {
          reset({ name: 'E0' });
          push({ name: 'E4', requestId });
        }
      }}
    />
  );
}

/* E4 — Compte rendu + devis */
export function E4Report({ requestId }: { requestId: string }) {
  const { back, me, refresh } = useStore();
  const r = useRequest(requestId);
  // Suggestions (texte d'exemple) selon le symptôme, jamais pré-remplies : l'expert rédige.
  const hint = r ? mockReport(r.category, r.symptomId) : undefined;
  const hintQuote = r ? mockQuote(r.category) : undefined;
  const [diagnosis, setDiagnosis] = useState(r?.report?.diagnosis ?? '');
  const [advice, setAdvice] = useState((r?.report?.advice ?? []).join('\n'));
  const [urgency, setUrgency] = useState<Urgency>(r?.report?.urgency ?? 'moyenne');
  const [needs, setNeeds] = useState(r?.report?.needsIntervention ?? r?.status === 'devis demandé');
  const [qLabel, setQLabel] = useState('');
  const [qAmount, setQAmount] = useState('');
  const [busy, setBusy] = useState(false);
  if (!r) return null;
  const hasQuote = !!r.quote;

  const save = async () => {
    const amount = Number(qAmount.replace(',', '.'));
    const withQuote = needs && !hasQuote && qLabel.trim().length > 0;
    if (withQuote && !(amount > 0)) return Alert.alert('Montant manquant', 'Indiquez le montant HT du devis.');
    setBusy(true);
    const ok = await attempt(async () => {
      await api.saveReport(
        r,
        me!,
        { diagnosis: diagnosis.trim(), advice: advice.split('\n').map((x) => x.trim()).filter(Boolean), urgency, needsIntervention: needs },
        withQuote ? { label: qLabel.trim(), amountHT: amount } : undefined,
      );
      await refresh();
    }, (m) => Alert.alert('Erreur', m));
    setBusy(false);
    if (ok) {
      Alert.alert('Envoyé ✅', withQuote ? 'Compte rendu et devis envoyés au client.' : 'Compte rendu envoyé au client.');
      back();
    }
  };

  return (
    <Screen
      title="Compte rendu"
      footer={<Btn label={busy ? 'Envoi…' : needs && !hasQuote && qLabel ? 'Envoyer compte rendu + devis' : 'Envoyer le compte rendu'} onPress={save} disabled={!diagnosis.trim() || busy} />}
    >
      <P muted>
        {r.clientName} · {r.symptomLabel}
      </P>
      <Gap />
      <H2>Diagnostic</H2>
      <TextInput style={s.input} multiline value={diagnosis} onChangeText={setDiagnosis} placeholder={hint ? `Ex : ${hint.diagnosis}` : undefined} placeholderTextColor={C.muted} />
      <Gap />
      <H2>Gestes conseillés (un par ligne)</H2>
      <TextInput style={s.input} multiline value={advice} onChangeText={setAdvice} placeholder={hint ? `Ex : ${hint.advice[0]}` : undefined} placeholderTextColor={C.muted} />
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
      {hasQuote ? (
        <Card>
          <H2>Devis envoyé</H2>
          <P>{r.quote!.label}</P>
          <P muted>
            {r.quote!.amountHT} € HT · {r.quote!.status === 'signe' ? 'signé par le client' : 'en attente de signature'}
          </P>
        </Card>
      ) : needs ? (
        <Card>
          <H2>Devis (facultatif)</H2>
          <TextInput style={s.inputLine} value={qLabel} onChangeText={setQLabel} placeholder={hintQuote ? `Ex : ${hintQuote.label}` : 'Libellé'} placeholderTextColor={C.muted} />
          <TextInput style={s.inputLine} value={qAmount} onChangeText={setQAmount} keyboardType="decimal-pad" placeholder="Montant HT (€)" placeholderTextColor={C.muted} />
          <P muted>TTC : {((Number(qAmount.replace(',', '.')) || 0) * 1.2).toFixed(2)} € · export PDF au MVP</P>
          <P muted>Sans devis, le client pourra en demander un en un clic.</P>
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
  profileBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.primarySoft, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  kpiRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  kpi: { flex: 1, backgroundColor: C.card, borderRadius: 16, padding: 12, marginHorizontal: 4, borderWidth: StyleSheet.hairlineWidth, borderColor: C.border },
  kpiValue: { fontSize: 22, fontWeight: '800', color: C.text, marginTop: 6 },
  kpiLabel: { fontSize: 12, color: C.muted, marginTop: 2 },
  agendaRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.border },
  agendaTime: { width: 92, fontWeight: '700', color: C.primary, fontSize: 13 },
  progressTrack: { height: 10, borderRadius: 5, backgroundColor: C.bg, marginVertical: 10, overflow: 'visible' },
  progressFill: { height: 10, borderRadius: 5 },
  progressTarget: { position: 'absolute', top: -4, width: 2, height: 18, backgroundColor: C.text },
  revRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  revValue: { fontWeight: '800', fontSize: 16, color: C.text },
  review: { paddingTop: 10, marginTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.border },
  demoRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.border },
  toggleRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, padding: 14, borderRadius: 14, marginBottom: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: C.border },
  toggle: { width: 50, height: 30, borderRadius: 15, backgroundColor: C.border, padding: 3, justifyContent: 'center' },
  knob: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#fff' },
});
