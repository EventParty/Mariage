// Après la visio : « Votre problème est-il réglé ? », « Signaler un problème » et traitement par
// l'administrateur. Pas de contestation automatique : l'artisan est payé normalement, sauf si
// l'administrateur décide de rembourser (script SQL 7).
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AdminIssue, ISSUE_REASONS, ISSUE_WINDOW_DAYS, IssueReason, Request, categoryLabel, issueReasonLabel } from '../data';
import * as api from '../lib/api';
import { attempt, useExpert, useRequest, useRequestExpert, useStore } from '../store';
import { Badge, Btn, C, Card, Gap, H1, H2, P, Screen, ago } from '../ui';

const dateFr = (t: number) => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });

/* ---------- Dans le compte rendu (C10), côté client ---------- */

/** « Votre problème est-il réglé ? » puis, le cas échéant, l'état du signalement. */
export function AfterCallCard({ r }: { r: Request }) {
  const expert = useRequestExpert(r);
  const { push, refresh } = useStore();
  const [busy, setBusy] = useState(false);
  if (!r.mine || r.clientResolved === undefined) return null;

  if (r.issue) return <IssueStatusCard r={r} />;

  const answer = async (resolved: boolean) => {
    setBusy(true);
    await attempt(async () => {
      await api.confirmResolution(r.id, resolved);
      await refresh();
    }, (m) => Alert.alert('Erreur', m));
    setBusy(false);
  };

  if (r.clientResolved === null && ['terminée', 'devis demandé', 'devis signé'].includes(r.status)) {
    return (
      <Card style={{ borderColor: C.primary, borderWidth: 1 }}>
        <H2>Votre problème est-il réglé ?</H2>
        <P muted>Votre réponse aide {expert.name} et Dépanvisio à s’améliorer.</P>
        <Gap h={10} />
        <View style={{ flexDirection: 'row' }}>
          <Btn label="Pas tout à fait" variant="secondary" disabled={busy} onPress={() => answer(false)} style={{ flex: 1, marginRight: 8 }} />
          <Btn label="Oui, c’est réglé" disabled={busy} onPress={() => answer(true)} style={{ flex: 1 }} />
        </View>
      </Card>
    );
  }
  if (r.clientResolved === false) {
    return (
      <Card style={{ backgroundColor: C.warnSoft, borderColor: C.warnSoft }}>
        <Text style={{ fontWeight: '700', color: C.text, marginBottom: 4 }}>Désolé que tout ne soit pas réglé</Text>
        <P>
          {r.report?.needsIntervention
            ? 'Une intervention sur place est recommandée : demandez un devis, la visio vous sera remboursée si vous le signez. '
            : ''}
          Si quelque chose ne s’est pas bien passé, dites-le à Dépanvisio : nous regardons chaque cas.
        </P>
        {api.canReportIssue(r) ? (
          <>
            <Gap h={10} />
            <Btn label="Signaler un problème" variant="light" onPress={() => push({ name: 'REPORT_ISSUE', requestId: r.id })} />
          </>
        ) : null}
      </Card>
    );
  }
  if (r.clientResolved === true) {
    return (
      <View style={st.thanks}>
        <Ionicons name="checkmark-circle" size={18} color={C.ok} />
        <Text style={st.thanksText}>Merci ! Content de vous avoir dépanné.</Text>
      </View>
    );
  }
  return null;
}

/** Lien discret en bas du compte rendu (7 jours après la visio). */
export function ReportIssueLink({ r }: { r: Request }) {
  const { push } = useStore();
  if (!api.canReportIssue(r) || r.clientResolved === false) return null;
  return (
    <Pressable onPress={() => push({ name: 'REPORT_ISSUE', requestId: r.id })} hitSlop={8} style={st.link} accessibilityRole="button">
      <Ionicons name="flag-outline" size={15} color={C.muted} />
      <Text style={st.linkText}>Signaler un problème</Text>
    </Pressable>
  );
}

function IssueStatusCard({ r }: { r: Request }) {
  const i = r.issue!;
  const open = i.status === 'ouvert';
  return (
    <Card style={{ backgroundColor: open ? C.primarySoft : '#F1F5F9', borderColor: open ? C.primarySoft : C.border }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
        <Text style={{ fontWeight: '700', color: C.text }}>Votre signalement</Text>
        <Badge label={open ? 'En cours' : i.status === 'rembourse' ? 'Remboursé' : 'Traité'} tone={open ? 'info' : i.status === 'rembourse' ? 'ok' : 'muted'} />
      </View>
      <P muted>
        {issueReasonLabel(i.reason)} · envoyé le {dateFr(i.createdAt)}
      </P>
      {open ? (
        <P>Dépanvisio étudie votre message et vous répond ici sous 48 h.</P>
      ) : (
        <>
          <Gap h={6} />
          <Text style={{ fontWeight: '700', color: C.text }}>Réponse de Dépanvisio</Text>
          <P>{i.resolutionNote}</P>
        </>
      )}
    </Card>
  );
}

/* ---------- REPORT_ISSUE : signaler un problème ---------- */

export function ReportIssueScreen({ requestId }: { requestId: string }) {
  const { me, back, refresh } = useStore();
  const r = useRequest(requestId);
  const [reason, setReason] = useState<IssueReason | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  if (!r) return null;

  const send = async () => {
    if (!me) return;
    if (!reason) return Alert.alert('Motif manquant', 'Choisissez ce qui ne va pas.');
    if (message.trim().length < 10) return Alert.alert('Message trop court', 'Expliquez en quelques mots ce qui s’est passé.');
    setBusy(true);
    const ok = await attempt(async () => {
      await api.reportIssue(r, me, reason, message);
      await refresh();
    }, (m) => Alert.alert('Envoi impossible', m));
    setBusy(false);
    if (ok) {
      Alert.alert('Message envoyé', 'Merci. Dépanvisio étudie votre signalement et vous répond dans le compte rendu sous 48 h.');
      back();
    }
  };

  return (
    <Screen title="Signaler un problème" footer={<Btn label={busy ? 'Envoi…' : 'Envoyer à Dépanvisio'} onPress={send} disabled={busy} />}>
      <H1>Que s’est-il passé ?</H1>
      <P muted>
        Votre message est lu par l’équipe Dépanvisio, pas directement par l’artisan. Nous regardons chaque cas et vous répondons sous 48 h. Possible jusqu’à{' '}
        {ISSUE_WINDOW_DAYS} jours après la visio.
      </P>
      <Gap />
      <Card style={{ paddingVertical: 4 }}>
        {ISSUE_REASONS.map((x, i) => (
          <Pressable
            key={x.id}
            onPress={() => setReason(x.id)}
            style={[st.reason, i > 0 && st.sep]}
            accessibilityRole="radio"
            accessibilityState={{ selected: reason === x.id }}
          >
            <Ionicons name={reason === x.id ? 'radio-button-on' : 'radio-button-off'} size={22} color={reason === x.id ? C.primary : C.muted} />
            <Text style={st.reasonText}>{x.label}</Text>
          </Pressable>
        ))}
      </Card>
      <Text style={st.label}>Expliquez-nous</Text>
      <TextInput
        style={st.input}
        value={message}
        onChangeText={setMessage}
        placeholder="Ex : le disjoncteur saute de nouveau depuis ce matin."
        placeholderTextColor={C.muted}
        multiline
        maxLength={1000}
      />
      <Text style={st.hint}>{message.length} / 1000</Text>
    </Screen>
  );
}

/* ---------- ADMIN_ISSUES : signalements des clients ---------- */

export function AdminIssuesScreen() {
  const { pro } = useStore();
  const [list, setList] = useState<AdminIssue[] | null>(null);
  const load = useCallback(() => {
    api.fetchOpenIssues().then(setList);
  }, []);
  useEffect(load, [load]);

  if (!pro.isAdmin) {
    return (
      <Screen title="Signalements">
        <P muted>Réservé aux administrateurs Dépanvisio.</P>
      </Screen>
    );
  }
  return (
    <Screen title="Signalements">
      {!list ? (
        <ActivityIndicator color={C.primary} style={{ marginTop: 40 }} />
      ) : list.length === 0 ? (
        <Card style={{ alignItems: 'center', paddingVertical: 24 }}>
          <Ionicons name="happy-outline" size={30} color={C.ok} />
          <Text style={{ fontWeight: '700', fontSize: 15, color: C.text, marginTop: 6 }}>Aucun signalement en cours</Text>
        </Card>
      ) : (
        list.map((i) => <IssueCard key={i.id} i={i} onDone={load} />)
      )}
    </Screen>
  );
}

function IssueCard({ i, onDone }: { i: AdminIssue; onDone: () => void }) {
  const { refresh } = useStore();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const decide = (refund: boolean) => {
    if (!note.trim()) return Alert.alert('Réponse manquante', 'Écrivez la réponse qui sera affichée au client.');
    Alert.alert(
      refund ? 'Rembourser le client ?' : 'Clore le signalement ?',
      refund ? 'La visio sera remboursée au client et l’artisan ne sera pas payé pour cette demande.' : 'L’artisan est payé normalement. Le client verra votre réponse.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: refund ? 'Rembourser' : 'Clore',
          style: refund ? 'destructive' : 'default',
          onPress: async () => {
            setBusy(true);
            const ok = await attempt(() => api.handleIssue(i.id, refund, note), (m) => Alert.alert('Action impossible', m));
            setBusy(false);
            if (ok) {
              onDone();
              refresh().catch(() => undefined);
            }
          },
        },
      ],
    );
  };

  const resolved =
    i.clientResolved === true
      ? { label: 'Avait confirmé : réglé', tone: 'ok' as const }
      : i.clientResolved === false
        ? { label: 'Avait répondu : pas tout à fait', tone: 'warn' as const }
        : { label: 'Pas de réponse sur la résolution', tone: 'muted' as const };

  return (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={{ fontWeight: '800', fontSize: 16, color: C.text, flex: 1 }} numberOfLines={1}>
          {i.clientName}
        </Text>
        <Text style={{ color: C.muted, fontSize: 13 }}>{ago(i.createdAt)}</Text>
      </View>
      <P muted>
        {i.symptomLabel} · {categoryLabel(i.category)}
        {i.callSeconds != null ? ` · visio de ${Math.max(1, Math.round(i.callSeconds / 60))} min` : ''}
      </P>
      <View style={{ marginTop: 6 }}>
        <Badge label={resolved.label} tone={resolved.tone} />
      </View>
      <Gap h={10} />
      <Text style={{ fontWeight: '700', color: C.text }}>{issueReasonLabel(i.reason)}</Text>
      <View style={st.quote}>
        <Text style={{ color: C.text, fontSize: 15, lineHeight: 21 }}>{i.message}</Text>
      </View>
      <TextInput
        style={[st.input, { minHeight: 70 }]}
        value={note}
        onChangeText={setNote}
        placeholder="Votre réponse au client (affichée dans son compte rendu)"
        placeholderTextColor={C.muted}
        multiline
      />
      <Gap h={10} />
      <View style={{ flexDirection: 'row' }}>
        <Btn label="Rembourser" variant="secondary" disabled={busy} onPress={() => decide(true)} style={{ flex: 1, marginRight: 8 }} />
        <Btn label="Clore" disabled={busy} onPress={() => decide(false)} style={{ flex: 1 }} />
      </View>
      <P muted>« Clore » : l’artisan est payé normalement. « Rembourser » : la visio est rendue au client.</P>
    </Card>
  );
}

const st = StyleSheet.create({
  thanks: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 8, marginBottom: 8 },
  thanksText: { color: C.ok, fontWeight: '700', marginLeft: 6 },
  link: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 14 },
  linkText: { color: C.muted, fontWeight: '600', marginLeft: 6, textDecorationLine: 'underline' },
  reason: { flexDirection: 'row', alignItems: 'center', paddingVertical: 13 },
  sep: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.border },
  reasonText: { flex: 1, marginLeft: 10, fontSize: 15, color: C.text },
  label: { fontSize: 14, fontWeight: '700', color: C.text, marginBottom: 6, marginTop: 4 },
  hint: { fontSize: 12, color: C.muted, marginTop: 4, textAlign: 'right' },
  input: { minHeight: 110, backgroundColor: C.card, borderRadius: 12, borderWidth: 1, borderColor: C.border, paddingHorizontal: 12, paddingTop: 12, paddingBottom: 12, fontSize: 15, color: C.text, textAlignVertical: 'top' },
  quote: { backgroundColor: '#F1F5F9', borderRadius: 12, padding: 12, marginTop: 6, marginBottom: 12 },
});
