import React, { useState } from 'react';
import { ActivityIndicator, Alert, Image, Linking, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CONVERSION_TARGET, Request, Urgency, categoryLabel, upcomingSlots } from '../data';
import * as api from '../lib/api';
import { mockQuote, mockReport } from '../mockReport';
import { attempt, useExpert, useRequest, useStore } from '../store';
import { Avatar, Badge, Btn, C, Card, CategoryIcon, Chip, Gap, H1, H2, P, Screen, Stars, ago } from '../ui';
import { ProDashboardAlerts } from './verification';
import { useCaptures } from '../video/captures';
import { VideoCall } from '../VideoCall';
import { CapturesCard, statusTone } from './client';

/* E0 — Tableau de bord expert */
/* Confidentialité : avant acceptation, l'expert ne voit que « Karim B. · Rezé ».
   Les coordonnées complètes n'apparaissent qu'après « Accepter et lancer la visio » (expert_id posé).
   NB : masquage à l'affichage ; un masquage côté serveur (vue dédiée) est prévu avant la mise en production. */
const isAccepted = (r: Request) => !!r.expertId && !['payée', 'en attente', 'acceptée'].includes(r.status);
const cityOf = (address?: string) => {
  if (!address) return undefined;
  const m = address.match(/\b\d{5}\s+([^,\n]+)/);
  if (m) return m[1].trim();
  const parts = address.split(',').map((x) => x.trim()).filter(Boolean);
  return parts.length > 1 ? parts[parts.length - 1] : undefined;
};
const shortName = (full: string) => {
  const parts = full.trim().split(/\s+/);
  if (parts.length < 2) return parts[0] || 'Client';
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
};
/** Nom affiché à l'expert : complet après acceptation, sinon prénom + initiale + ville. */
export const clientLabel = (r: Request) =>
  isAccepted(r) && r.clientName !== 'Client'
    ? r.clientName
    : r.clientLabel || [shortName(r.clientName), cityOf(r.contact?.address)].filter(Boolean).join(' · ');

const isToday = (t: number) => new Date(t).toDateString() === new Date().toDateString();
// Séparateur de milliers fait main : Intl n'est pas homogène entre Hermes (iOS/Android) et le web.
const euros = (n: number) => `${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0')}\u00A0€`;

export function E0Dashboard() {
  const expert = useExpert();
  const { requests, push, reset, expertAvailable, setExpertAvailable } = useStore();
  const firstName = expert.name.split(' ')[0] || expert.name;

  // À traiter = exactement ce que compte la pastille de l'onglet « Demandes ».
  const live = requests.filter((r) => r.status === 'en visio');
  const todo = requests.filter((r) => (r.status === 'terminée' && !r.report) || (r.status === 'devis demandé' && !r.quote));
  const pending = requests.filter((r) => ['payée', 'en attente', 'acceptée'].includes(r.status));
  const queue = [...live, ...todo, ...pending];

  // Mois en cours, sur les données réelles.
  const now = new Date();
  const month = requests.filter((r) => {
    const d = new Date(r.createdAt);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  });
  const visios = month.filter((r) => r.callSeconds != null).length;
  const quotes = month.filter((r) => r.quote).length;
  const signed = month.filter((r) => r.quote?.status === 'signe');
  const conversion = visios ? quotes / visios : 0;
  const works = signed.reduce((a, r) => a + (r.quote?.amountHT ?? 0), 0);

  const open = (r: Request) => {
    if (r.status === 'en visio') push({ name: 'E3', requestId: r.id });
    else if (todo.includes(r)) push({ name: 'E4', requestId: r.id });
    else push({ name: 'E2', requestId: r.id });
  };
  const label = (r: Request) =>
    r.status === 'en visio'
      ? { tag: 'Visio en cours', tone: 'ok' as const }
      : r.status === 'devis demandé'
        ? { tag: 'Devis à faire', tone: 'warn' as const }
        : r.status === 'terminée'
          ? { tag: 'Compte rendu', tone: 'warn' as const }
          : r.slot.kind === 'later'
            ? { tag: r.slot.label, tone: 'info' as const }
            : { tag: 'Maintenant', tone: 'warn' as const };

  return (
    <Screen title={`Bonjour ${firstName}`}>
      <ProDashboardAlerts />
      {/* 1. Disponibilité */}
      <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Avatar initial={expert.name[0]} size={44} uri={expert.photoUri} />
        <View style={{ flex: 1, marginHorizontal: 12 }}>
          <Text style={{ fontWeight: '700', fontSize: 16, color: expertAvailable ? C.ok : C.muted }}>
            {expertAvailable ? 'Disponible' : 'Indisponible'}
          </Text>
          <P muted>{expertAvailable ? 'Vous êtes prévenu de chaque nouvelle demande de vos domaines.' : 'Vous êtes prévenu seulement des demandes sur créneau.'}</P>
        </View>
        <Switch value={expertAvailable} onValueChange={setExpertAvailable} accessibilityLabel="Disponible pour les visios immédiates" />
      </Card>

      {/* 2. À traiter */}
      <View style={s.sectionHead}>
        <H2>À traiter{queue.length ? ` (${queue.length})` : ''}</H2>
        {queue.length > 3 ? (
          <Pressable onPress={() => reset({ name: 'E1' })} hitSlop={8}>
            <Text style={{ color: C.primary, fontWeight: '600' }}>Tout voir</Text>
          </Pressable>
        ) : null}
      </View>
      {queue.length === 0 ? (
        <Card style={{ alignItems: 'center', paddingVertical: 22 }}>
          <Ionicons name="checkmark-circle-outline" size={30} color={C.ok} />
          <Text style={{ fontWeight: '700', fontSize: 15, color: C.text, marginTop: 6 }}>Rien à traiter pour le moment</Text>
          <P muted>Les nouvelles demandes s’afficheront ici.</P>
        </Card>
      ) : (
        <Card style={{ paddingVertical: 4 }}>
          {queue.slice(0, 3).map((r, i) => {
            const l = label(r);
            return (
              <Pressable key={r.id} onPress={() => open(r)} style={[s.queueRow, i > 0 && s.queueSep]}>
                <View style={{ marginRight: 10 }}>
                  <CategoryIcon id={r.category} size={38} />
                </View>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Text style={{ fontWeight: '600', color: C.text }} numberOfLines={1}>
                    {r.symptomLabel}
                  </Text>
                  <Text style={{ color: C.muted, fontSize: 13 }} numberOfLines={1}>
                    {clientLabel(r)} · {ago(r.createdAt)}
                  </Text>
                </View>
                <Badge label={l.tag} tone={l.tone} />
              </Pressable>
            );
          })}
        </Card>
      )}

      {/* 3. Ce mois-ci */}
      <H2>Ce mois-ci</H2>
      <Card>
        <View style={{ flexDirection: 'row' }}>
          <Stat value={String(visios)} label="visios" />
          <View style={s.statSep} />
          <Stat value={String(signed.length)} label="devis signés" />
          <View style={s.statSep} />
          <Stat value={expert.rating != null ? `★ ${expert.rating.toFixed(1)}` : '—'} label={expert.reviews ? `${expert.reviews} avis` : 'note'} accent />
        </View>
        <View style={s.sep} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={{ color: C.text, fontWeight: '600' }}>Conversion en devis</Text>
          <Text style={{ color: conversion >= CONVERSION_TARGET ? C.ok : C.muted, fontWeight: '700' }}>
            {Math.round(conversion * 100)} % <Text style={{ color: C.muted, fontWeight: '400' }}>/ objectif {Math.round(CONVERSION_TARGET * 100)} %</Text>
          </Text>
        </View>
        <View style={s.progressTrack}>
          <View style={[s.progressFill, { width: `${Math.min(100, conversion * 100)}%`, backgroundColor: conversion >= CONVERSION_TARGET ? C.ok : C.primary }]} />
        </View>
        <P muted>
          {euros(visios * expert.price)} de visios · {euros(works)} HT de chantiers signés
        </P>
      </Card>
    </Screen>
  );
}

function Stat({ value, label, accent }: { value: string; label: string; accent?: boolean }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Text style={[s.statValue, accent && { color: C.accent }]} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.3}>
        {value}
      </Text>
      <Text style={s.statLabel} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/* E1 — File expert (temps réel) */

export function E1Queue() {
  const { requests, push, expertAvailable, loading, refresh } = useStore();
  const pending = requests.filter((r) => ['payée', 'en attente', 'acceptée'].includes(r.status));
  const live = requests.filter((r) => r.status === 'en visio');
  const todo = requests.filter((r) => (r.status === 'terminée' && !r.report) || (r.status === 'devis demandé' && !r.quote));
  const done = requests.filter((r) => !pending.includes(r) && !live.includes(r) && !todo.includes(r) && r.status !== 'brouillon');
  return (
    <Screen title="Demandes">
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <P muted>{pending.length ? `${pending.length} demande${pending.length > 1 ? 's' : ''} en attente` : 'Aucune demande en attente'}</P>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {loading ? <ActivityIndicator size="small" color={C.primary} style={{ marginRight: 8 }} /> : null}
          <Pressable onPress={() => refresh().catch(() => undefined)} hitSlop={8} style={{ marginRight: 10 }} accessibilityLabel="Actualiser">
            <Ionicons name="refresh" size={20} color={C.primary} />
          </Pressable>
          <Badge label={expertAvailable ? 'En ligne' : 'Indisponible'} tone={expertAvailable ? 'ok' : 'muted'} />
        </View>
      </View>
      {live.map((r) => (
        <Card key={r.id} onPress={() => push({ name: 'E2', requestId: r.id })} style={{ borderColor: C.ok, borderWidth: 1 }}>
          <Text style={{ fontWeight: '700' }}>🎥 Visio en cours · {r.symptomLabel}</Text>
          <P muted>{r.clientName} · touchez pour la fiche et reprendre la visio</P>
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
              <View style={{ marginRight: 12 }}>
                <CategoryIcon id={r.category} size={56} />
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '700' }}>{r.symptomLabel}</Text>
              <P muted>
                {clientLabel(r)} · {r.housing}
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
                {clientLabel(r)} · {ago(r.createdAt)}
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
  const { push, back, me, refresh, pro, skipRequest, loading } = useStore();
  const r = useRequest(requestId);
  const [busy, setBusy] = useState(false);
  if (!r) {
    // Ouverte depuis une notification : en cours de chargement, ou déjà prise par un autre intervenant.
    return (
      <Screen title="Fiche demande" footer={<Btn label="Voir les demandes" variant="ghost" onPress={back} />}>
        <Card style={{ alignItems: 'center' }}>
          {loading ? (
            <ActivityIndicator color={C.primary} />
          ) : (
            <>
              <Ionicons name="checkmark-done-outline" size={28} color={C.muted} />
              <Gap h={8} />
              <P muted>Cette demande a déjà été prise par un autre intervenant.</P>
            </>
          )}
        </Card>
      </Screen>
    );
  }
  const open = ['payée', 'en attente', 'acceptée'].includes(r.status);
  // Seul l'administrateur rembourse une demande libre ; un intervenant la passe (elle reste aux autres).
  const canRefund = pro.isAdmin || r.expertId === me;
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
          ) : api.canRecall(r) ? (
            <View style={{ flexDirection: 'row' }}>
              <Btn label="Compte rendu" variant="secondary" style={{ flex: 1, marginRight: 8 }} onPress={() => push({ name: 'E4', requestId: r.id })} />
              <Btn
                label={busy ? 'Patientez…' : 'Rappeler le client'}
                style={{ flex: 1.4 }}
                disabled={busy}
                onPress={() => run(() => api.recallClient(r.id), () => push({ name: 'E3', requestId: r.id }))}
              />
            </View>
          ) : (
            <Btn label="Compte rendu" onPress={() => push({ name: 'E4', requestId: r.id })} />
          )
        ) : (
        <View style={{ flexDirection: 'row' }}>
          <Btn
            label={canRefund ? 'Refuser' : 'Passer'}
            variant="secondary"
            style={{ flex: 1, marginRight: 8 }}
            onPress={() =>
              !canRefund
                ? Alert.alert('Passer cette demande ?', 'Elle disparaît de votre liste et reste proposée aux autres intervenants.', [
                    { text: 'Annuler', style: 'cancel' },
                    {
                      text: 'Passer',
                      onPress: () => {
                        skipRequest(r.id);
                        back();
                      },
                    },
                  ])
                : Alert.alert('Refuser la demande ?', 'Le client sera remboursé.', [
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
            onPress={async () => {
              setBusy(true);
              const ok = await attempt(
                () => api.acceptAndStartVisio(r.id, me!),
                (m) => Alert.alert('Demande indisponible', m, [{ text: 'OK', onPress: () => { refresh().catch(() => undefined); back(); } }]),
              );
              setBusy(false);
              if (ok) {
                await refresh().catch(() => undefined);
                push({ name: 'E3', requestId: r.id });
              }
            }}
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
          {clientLabel(r)} · {r.housing}
        </P>
        <P muted>Créneau : {r.slot.kind === 'now' ? 'maintenant' : r.slot.label}</P>
        {isAccepted(r) ? (
          <>
            {r.contact?.address ? <ContactLine icon="location-outline" text={r.contact.address} /> : null}
            {r.contact?.phone ? <ContactLine icon="call-outline" text={r.contact.phone} onPress={() => Linking.openURL(`tel:${r.contact!.phone.replace(/[^\d+]/g, '')}`)} /> : null}
            {r.contact?.email ? <ContactLine icon="mail-outline" text={r.contact.email} /> : null}
            <View style={s.privacyNote}>
              <Ionicons name="shield-checkmark-outline" size={14} color={C.muted} />
              <Text style={s.privacyText}>Coordonnées visibles car vous avez accepté la demande.</Text>
            </View>
          </>
        ) : (
          <View style={s.privacyNote}>
            <Ionicons name="lock-closed-outline" size={14} color={C.muted} />
            <Text style={s.privacyText}>Adresse et téléphone visibles après « Accepter et lancer la visio ».</Text>
          </View>
        )}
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

/* E3 — Visio expert. Après le raccrochage : « L'appel a-t-il abouti ? » (mode dégradé). */
export function E3Video({ requestId }: { requestId: string }) {
  const { reset, push, refresh } = useStore();
  const r = useRequest(requestId);
  const [ended, setEnded] = useState(false);
  const [round, setRound] = useState(0); // nouvelle salle à chaque rappel

  if (ended) {
    return (
      <View style={{ flex: 1, backgroundColor: C.dark }}>
        <OutcomeSheet
          request={r}
          onDone={(next) => {
            if (next === 'recall') {
              setEnded(false);
              setRound((x) => x + 1);
            } else if (next === 'report') {
              reset({ name: 'E0' });
              push({ name: 'E4', requestId });
            } else reset({ name: 'E0' });
          }}
        />
      </View>
    );
  }
  return (
    <VideoCall
      key={round}
      remoteName={r?.clientName ?? 'Client'}
      remoteSubtitle={r?.symptomLabel ?? ''}
      defaultFacing="front"
      side="expert"
      requestId={requestId}
      remoteColor={C.primary}
      banner="Vue client (caméra arrière)"
      fallbackPhone={r?.contact?.phone}
      fallbackPhoneLabel="Appeler le client par téléphone"
      onHangUp={async (sec) => {
        const ok = await attempt(async () => {
          await api.endCall(requestId, sec);
          await refresh();
        }, (m) => Alert.alert('Erreur', m));
        if (ok) setEnded(true);
      }}
    />
  );
}

/** Après raccrochage : l'appel a-t-il abouti ? Sinon rappeler, proposer un créneau ou rembourser. */
function OutcomeSheet({ request: r, onDone }: { request?: Request; onDone: (next: 'report' | 'recall' | 'home') => void }) {
  const { refresh } = useStore();
  const [busy, setBusy] = useState<string | null>(null);
  const [slots, setSlots] = useState<{ label: string; at: string }[] | null>(null);
  if (!r) return null;

  const run = async (key: string, fn: () => Promise<unknown>, next: 'report' | 'recall' | 'home', msg?: string) => {
    setBusy(key);
    const ok = await attempt(async () => {
      await fn();
      await refresh();
    }, (m) => Alert.alert('Erreur', m));
    setBusy(null);
    if (ok) {
      if (msg) Alert.alert(msg);
      onDone(next);
    }
  };

  return (
    <View style={s.outcomeWrap}>
      <View style={s.outcomeCard}>
        <Text style={s.outcomeTitle}>L’appel a-t-il abouti ?</Text>
        <P muted>{clientLabel(r)} · {r.symptomLabel}</P>
        <Gap />
        <Btn label={busy === 'ok' ? 'Patientez…' : 'Oui, rédiger le compte rendu'} disabled={!!busy} onPress={() => run('ok', () => api.markCallOk(r.id), 'report')} />
        <Gap h={14} />
        <Text style={s.outcomeSub}>L’appel a été coupé</Text>
        <OutcomeRow icon="call-outline" label="Rappeler le client maintenant" busy={busy === 'recall'} disabled={!!busy}
          onPress={() => run('recall', () => api.recallClient(r.id), 'recall')} />
        <OutcomeRow icon="calendar-outline" label="Proposer un autre créneau" disabled={!!busy} onPress={() => setSlots(upcomingSlots(4))} />
        {slots ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 4, marginBottom: 6 }}>
            {slots.map((sl) => (
              <Chip key={sl.at} label={busy === sl.at ? 'Envoi…' : sl.label}
                onPress={() => run(sl.at, () => api.proposeNewSlot(r.id, sl.at), 'home', `Nouveau créneau proposé : ${sl.label}. Le client le voit dans « Mes demandes ».`)} />
            ))}
          </View>
        ) : null}
        <OutcomeRow icon="cash-outline" label="Rembourser le client" danger busy={busy === 'refund'} disabled={!!busy}
          onPress={() =>
            Alert.alert('Rembourser le client ?', 'La demande passe en « remboursée ». Le remboursement réel sera automatique avec Stripe.', [
              { text: 'Annuler', style: 'cancel' },
              { text: 'Rembourser', style: 'destructive', onPress: () => run('refund', () => api.refundAfterDrop(r.id), 'home') },
            ])
          } />
        {r.contact?.phone ? (
          <OutcomeRow icon="phone-portrait-outline" label={`Appeler par téléphone (${r.contact.phone})`} disabled={!!busy}
            onPress={() => Linking.openURL(`tel:${r.contact!.phone.replace(/[^\d+]/g, '')}`)} />
        ) : null}
        <Text style={s.outcomeHint}>Vous pourrez aussi rappeler pendant {api.RECALL_MINUTES} min depuis la fiche de la demande.</Text>
      </View>
    </View>
  );
}

function OutcomeRow({ icon, label, onPress, danger, busy, disabled }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string; onPress: () => void; danger?: boolean; busy?: boolean; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={({ pressed }) => [s.outcomeRow, (pressed || (disabled && !busy)) && { opacity: 0.6 }]}>
      <Ionicons name={icon} size={20} color={danger ? C.danger : C.primary} />
      <Text style={[s.outcomeRowText, danger && { color: C.danger }]}>{label}</Text>
      {busy ? <ActivityIndicator size="small" color={C.primary} /> : <Ionicons name="chevron-forward" size={18} color={C.muted} />}
    </Pressable>
  );
}

/* E4 — Compte rendu + devis */
export function E4Report({ requestId }: { requestId: string }) {
  const { back, me, refresh, push, callShared, pro } = useStore();
  const particulier = pro.kind === 'particulier';
  const [recalling, setRecalling] = useState(false);
  const captures = useCaptures(useRequest(requestId));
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
    const withQuote = !particulier && needs && !hasQuote && qLabel.trim().length > 0;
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
        {clientLabel(r)} · {r.symptomLabel}
      </P>
      {api.canRecall(r) ? (
        <Card style={{ marginTop: 10, backgroundColor: C.warnSoft, borderColor: '#FCD34D' }}>
          <Text style={{ fontWeight: '700', color: C.text, marginBottom: 4 }}>L’appel a été coupé ?</Text>
          <P muted>
            Vous pouvez rappeler le client encore {Math.max(1, Math.ceil((api.RECALL_MINUTES * 60_000 - (Date.now() - (r.lastCallEndedAt ?? 0))) / 60_000))} min.
          </P>
          <Gap h={8} />
          <Btn
            label={recalling ? 'Patientez…' : 'Rappeler le client'}
            variant="secondary"
            disabled={recalling}
            onPress={async () => {
              setRecalling(true);
              const ok = await attempt(async () => {
                await api.recallClient(r.id);
                await refresh();
              }, (m) => Alert.alert('Erreur', m));
              setRecalling(false);
              if (ok) push({ name: 'E3', requestId: r.id });
            }}
          />
        </Card>
      ) : null}
      {isAccepted(r) && (r.contact?.address || r.contact?.phone || r.contact?.email) ? (
        <Card style={{ marginTop: 10 }}>
          <H2>Coordonnées du client</H2>
          {r.contact?.address ? <ContactLine icon="location-outline" text={r.contact.address} /> : null}
          {r.contact?.phone ? <ContactLine icon="call-outline" text={r.contact.phone} onPress={() => Linking.openURL(`tel:${r.contact!.phone.replace(/[^\d+]/g, '')}`)} /> : null}
          {r.contact?.email ? <ContactLine icon="mail-outline" text={r.contact.email} /> : null}
          <View style={s.privacyNote}>
            <Ionicons name="shield-checkmark-outline" size={14} color={C.muted} />
            <Text style={s.privacyText}>Coordonnées visibles car vous avez accepté la demande.</Text>
          </View>
        </Card>
      ) : null}
      <Gap />
      {captures.length ? <CapturesCard captures={captures} /> : null}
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
      ) : needs && particulier ? (
        <Card>
          <P muted>En tant que particulier, vous n’envoyez pas de devis. Indiquez dans les gestes conseillés le type d’artisan à contacter.</P>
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

function ContactLine({ icon, text, onPress }: { icon: React.ComponentProps<typeof Ionicons>['name']; text: string; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={{ flexDirection: 'row', alignItems: 'flex-start', marginTop: 4 }} accessibilityRole={onPress ? 'link' : undefined}>
      <Ionicons name={icon} size={16} color={C.primary} style={{ marginTop: 3 }} />
      <Text style={{ flex: 1, marginLeft: 8, fontSize: 15, lineHeight: 22, color: onPress ? C.primary : C.text, fontWeight: onPress ? '600' : '400' }}>{text}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  thumb: { width: 56, height: 56, borderRadius: 10, marginRight: 12 },
  photo: { width: 96, height: 96, borderRadius: 10, marginRight: 8 },
  input: { minHeight: 80, backgroundColor: C.card, borderRadius: 12, borderWidth: 1, borderColor: C.border, padding: 12, fontSize: 15, textAlignVertical: 'top', color: C.text },
  inputLine: { height: 46, backgroundColor: C.bg, borderRadius: 10, paddingHorizontal: 12, fontSize: 16, marginVertical: 6, color: C.text },
  profileBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.primarySoft, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  outcomeWrap: { flex: 1, justifyContent: 'flex-end' },
  outcomeCard: { backgroundColor: C.card, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, paddingBottom: 36 },
  outcomeTitle: { fontSize: 21, fontWeight: '800', color: C.text, marginBottom: 4 },
  outcomeSub: { fontSize: 13, fontWeight: '700', color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 },
  outcomeRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.bg, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13, marginBottom: 8 },
  outcomeRowText: { flex: 1, marginLeft: 10, fontSize: 15, fontWeight: '600', color: C.text },
  outcomeHint: { fontSize: 12, color: C.muted, marginTop: 6, textAlign: 'center' },
  privacyNote: { flexDirection: 'row', alignItems: 'center', marginTop: 10 },
  privacyText: { flex: 1, marginLeft: 6, fontSize: 12, color: C.muted },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 },
  queueRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  queueSep: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.border },
  queueIcon: { width: 38, height: 38, borderRadius: 10, backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  statValue: { fontSize: 24, fontWeight: '800', color: C.text },
  statLabel: { fontSize: 12, color: C.muted, marginTop: 2 },
  statSep: { width: StyleSheet.hairlineWidth, backgroundColor: C.border, marginVertical: 4 },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: C.border, marginVertical: 12 },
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
