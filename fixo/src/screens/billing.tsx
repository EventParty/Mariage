import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as api from '../lib/api';
import { BILLING_MANDATE, BILLING_MANDATE_VERSION } from '../legal';
import { useStore } from '../store';
import { Badge, Btn, C, Card, Chip, Gap, H2, P, Screen } from '../ui';
import { Field } from './profile';

// Facturation des intervenants (script SQL 16) : informations de facturation + mandat (artisans),
// relevé mensuel (tous les intervenants). Rien n'est stocké pour le relevé : la base le recalcule.

const euros = (cents: number) => `${cents < 0 ? '−' : ''}${(Math.abs(cents) / 100).toFixed(2).replace('.', ',')} €`;
const frDay = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });

/** Écran « Mes informations de facturation » (artisans). */
export function BillingInfoScreen() {
  const { expert, back, canGoBack } = useStore();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<api.BillingInfo | null>(null);
  const [legalName, setLegalName] = useState('');
  const [address, setAddress] = useState('');
  const [vatStatus, setVatStatus] = useState<'franchise' | 'assujetti' | null>(null);
  const [vatNumber, setVatNumber] = useState('');
  const [accept, setAccept] = useState(false);

  useEffect(() => {
    api
      .fetchBillingInfo()
      .then((b) => {
        setSaved(b);
        setLegalName(b?.legalName || expert.company || '');
        setAddress(b?.address ?? '');
        setVatStatus(b?.vatStatus ?? null);
        setVatNumber(b?.vatNumber ?? '');
      })
      .catch((e) => Alert.alert('Erreur', (e as Error).message))
      .finally(() => setLoading(false));
  }, [expert.company]);

  const mandateOk = saved?.mandateVersion === BILLING_MANDATE_VERSION;

  const save = async () => {
    if (!address.trim()) return Alert.alert('Adresse manquante', 'Indiquez votre adresse de facturation (celle de votre entreprise).');
    if (!vatStatus) return Alert.alert('Statut TVA', 'Indiquez si vous facturez la TVA.');
    if (vatStatus === 'assujetti' && !api.isValidFrVat(vatNumber))
      return Alert.alert('Numéro de TVA invalide', 'Format attendu : FR + 2 chiffres + votre SIREN (9 chiffres), ex. FR12 345678901.');
    if (!mandateOk && !accept) return Alert.alert('Mandat de facturation', 'Cochez la case pour accepter le mandat de facturation.');
    setBusy(true);
    try {
      await api.saveBillingInfo({
        legalName,
        address,
        vatStatus,
        vatNumber,
        mandateVersion: mandateOk ? null : BILLING_MANDATE_VERSION,
      });
      if (canGoBack) back();
      else Alert.alert('Enregistré');
    } catch (e) {
      Alert.alert('Enregistrement impossible', (e as Error).message);
    }
    setBusy(false);
  };

  if (loading)
    return (
      <Screen title="Facturation">
        <ActivityIndicator color={C.primary} style={{ marginTop: 40 }} />
      </Screen>
    );

  return (
    <Screen title="Facturation" footer={<Btn label={busy ? 'Enregistrement…' : 'Enregistrer'} onPress={save} disabled={busy} />}>
      <P muted>Ces informations figurent sur les factures de vos visios. Elles ne sont jamais visibles par les clients dans l’application.</P>
      <Gap />
      <Field label="Nom ou raison sociale" value={legalName} onChangeText={setLegalName} placeholder="Ex : Dupont Électricité" />
      <Field label="Adresse de facturation" value={address} onChangeText={setAddress} multiline placeholder="Rue, code postal, ville" />

      <H2>TVA</H2>
      <Choice
        selected={vatStatus === 'franchise'}
        onPress={() => setVatStatus('franchise')}
        title="Je ne facture pas la TVA"
        text="Franchise en base (micro-entreprise le plus souvent) : « TVA non applicable, art. 293 B du CGI »."
      />
      <Choice
        selected={vatStatus === 'assujetti'}
        onPress={() => setVatStatus('assujetti')}
        title="Je facture la TVA"
        text="Votre numéro de TVA intracommunautaire est demandé."
      />
      {vatStatus === 'assujetti' ? (
        <Field label="Numéro de TVA" value={vatNumber} onChangeText={setVatNumber} autoCapitalize="none" placeholder="FR12 345678901" maxLength={17} />
      ) : null}

      <H2>Mandat de facturation</H2>
      <Card>
        {BILLING_MANDATE.map((t, i) => (
          <Text key={i} style={{ color: C.text, lineHeight: 20, marginBottom: 8 }}>
            {t}
          </Text>
        ))}
        {mandateOk ? (
          <Badge label={`Accepté le ${frDay(saved!.mandateAcceptedAt!)}`} tone="ok" />
        ) : (
          <Pressable onPress={() => setAccept((a) => !a)} style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }} accessibilityRole="checkbox" accessibilityState={{ checked: accept }}>
            <Ionicons name={accept ? 'checkbox' : 'square-outline'} size={24} color={C.primary} />
            <Text style={{ flex: 1, marginLeft: 8, color: C.text, fontWeight: '600' }}>
              {saved?.mandateVersion ? 'Le mandat a changé : j’accepte la nouvelle version' : 'J’accepte le mandat de facturation'}
            </Text>
          </Pressable>
        )}
      </Card>
      <Gap h={24} />
    </Screen>
  );
}

function Choice({ selected, onPress, title, text }: { selected: boolean; onPress: () => void; title: string; text: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={{
        flexDirection: 'row',
        borderWidth: 1.5,
        borderColor: selected ? C.primary : C.border,
        borderRadius: 12,
        padding: 12,
        marginBottom: 10,
        backgroundColor: C.card,
      }}
    >
      <Ionicons name={selected ? 'radio-button-on' : 'radio-button-off'} size={22} color={C.primary} />
      <View style={{ flex: 1, marginLeft: 10 }}>
        <Text style={{ fontWeight: '700', color: C.text }}>{title}</Text>
        <Text style={{ color: C.muted, marginTop: 2 }}>{text}</Text>
      </View>
    </Pressable>
  );
}

/** 12 derniers mois, du plus récent au plus ancien, au format « AAAA-MM ». */
function lastMonths(n = 12) {
  const d = new Date();
  return Array.from({ length: n }, (_, i) => {
    const m = new Date(d.getFullYear(), d.getMonth() - i, 1);
    return `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`;
  });
}
const monthLabel = (m: string) => {
  const [y, mo] = m.split('-').map(Number);
  return new Date(y, mo - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
};
const monthShort = (m: string) => {
  const [y, mo] = m.split('-').map(Number);
  return new Date(y, mo - 1, 1).toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' });
};

/** CSV pour Excel / tableur français : séparateur « ; », décimales à virgule, BOM UTF-8. */
function toCsv(lines: api.StatementLine[]) {
  const n = (c: number) => (c / 100).toFixed(2).replace('.', ',');
  const q = (s: string) => `"${(s ?? '').replace(/"/g, '""')}"`;
  const head = ['Date', 'Numéro', 'Type', 'Client', 'Prestation', 'Montant TTC', 'Montant HT', 'TVA', 'Commission HT', 'TVA commission', 'Net intervenant'];
  const rows = lines.map((l) =>
    [frDay(l.issuedAt), l.number, l.kind === 'avoir' ? 'Avoir' : 'Facture', q(l.clientName), q(l.description), n(l.ttc), n(l.ht), n(l.vat), n(l.commissionHt), n(l.commissionVat), n(l.net)].join(';'),
  );
  return '\ufeff' + [head.join(';'), ...rows].join('\r\n') + '\r\n';
}

async function shareCsv(month: string, lines: api.StatementLine[]) {
  const { File, Paths } = await import('expo-file-system');
  const Sharing = await import('expo-sharing');
  if (!(await Sharing.isAvailableAsync())) throw new Error('Partage indisponible sur cet appareil.');
  const file = new File(Paths.cache, `releve-${month}.csv`);
  if (file.exists) file.delete();
  file.create();
  file.write(toCsv(lines));
  await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', UTI: 'public.comma-separated-values-text', dialogTitle: `Relevé ${monthLabel(month)}` });
}

/** Écran « Mes relevés » (tous les intervenants). */
export function StatementScreen() {
  const months = useMemo(() => lastMonths(), []);
  const [month, setMonth] = useState(months[0]);
  const [lines, setLines] = useState<api.StatementLine[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);

  const load = useCallback(() => {
    setLines(null);
    setError(null);
    api.fetchStatement(month).then(setLines).catch((e) => setError((e as Error).message));
  }, [month]);
  useEffect(load, [load]);

  const sum = (k: keyof Pick<api.StatementLine, 'ttc' | 'ht' | 'vat' | 'commissionHt' | 'commissionVat' | 'net'>) => (lines ?? []).reduce((a, l) => a + l[k], 0);
  const status = lines?.[0]?.vatStatus;

  const exportCsv = async () => {
    if (!lines?.length) return;
    setSharing(true);
    try {
      await shareCsv(month, lines);
    } catch (e) {
      Alert.alert('Export impossible', (e as Error).message);
    }
    setSharing(false);
  };

  return (
    <Screen title="Mes relevés" footer={lines?.length ? <Btn label={sharing ? 'Préparation…' : 'Exporter en CSV (Excel)'} onPress={exportCsv} disabled={sharing} /> : undefined}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
        {months.map((m) => (
          <Chip key={m} label={monthShort(m)} selected={m === month} onPress={() => setMonth(m)} />
        ))}
      </ScrollView>
      <H2>{monthLabel(month).replace(/^./, (c) => c.toUpperCase())}</H2>

      {error ? (
        <Card>
          <P>{error}</P>
          <Gap h={8} />
          <Btn label="Réessayer" variant="secondary" onPress={load} />
        </Card>
      ) : !lines ? (
        <ActivityIndicator color={C.primary} style={{ marginTop: 24 }} />
      ) : !lines.length ? (
        <Card>
          <P muted>Aucune visio facturée ce mois-ci.</P>
        </Card>
      ) : (
        <>
          <Card>
            <Total label={`Visios facturées (${lines.filter((l) => l.kind === 'facture').length})`} value={euros(sum('ttc'))} note="TTC payé par les clients" />
            {status === 'assujetti' ? <Total label="Dont TVA collectée" value={euros(sum('vat'))} /> : null}
            <Total label="Commission Dépanlive" value={`− ${euros(sum('commissionHt') + sum('commissionVat'))}`} note={`${euros(sum('commissionHt'))} HT + TVA 20 %`} />
            <View style={{ height: 1, backgroundColor: C.border, marginVertical: 8 }} />
            <Total label="Net pour vous" value={euros(sum('net'))} strong />
          </Card>
          {status === 'inconnu' ? (
            <P muted>Statut TVA non renseigné : montants calculés sans TVA. Renseignez-le dans « Mes informations de facturation ».</P>
          ) : null}
          <P muted>Commission provisoire de 12 % du montant payé, à titre indicatif : le reversement aux intervenants n’est pas encore en place.</P>
          <Gap />
          <H2>Détail</H2>
          {lines.map((l) => (
            <View key={l.id} style={{ flexDirection: 'row', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.border }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '700', color: C.text }}>
                  {l.kind === 'avoir' ? 'Avoir ' : ''}
                  {l.number} · {frDay(l.issuedAt)}
                </Text>
                <Text style={{ color: C.muted, marginTop: 2 }} numberOfLines={2}>
                  {l.clientName} · {l.description}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end', marginLeft: 8 }}>
                <Text style={{ fontWeight: '700', color: l.net < 0 ? C.danger : C.text }}>{euros(l.net)}</Text>
                <Text style={{ color: C.muted, marginTop: 2, fontSize: 12 }}>sur {euros(l.ttc)}</Text>
              </View>
            </View>
          ))}
        </>
      )}
      <Gap h={24} />
    </Screen>
  );
}

function Total({ label, value, note, strong }: { label: string; value: string; note?: string; strong?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingVertical: 4 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: C.text, fontWeight: strong ? '800' : '500', fontSize: strong ? 17 : 15 }}>{label}</Text>
        {note ? <Text style={{ color: C.muted, fontSize: 12 }}>{note}</Text> : null}
      </View>
      <Text style={{ color: C.text, fontWeight: strong ? '800' : '700', fontSize: strong ? 17 : 15 }}>{value}</Text>
    </View>
  );
}
