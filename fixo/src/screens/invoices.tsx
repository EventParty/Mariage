import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as api from '../lib/api';
import type { Request } from '../data';
import { C, Card, H2, P } from '../ui';

const euros = (cents: number) => `${(cents / 100).toFixed(2).replace('.', ',')} €`;
const day = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

// La facture est créée par le serveur quelques secondes après le débit : on relit la liste à chaque
// changement de la demande, puis encore deux fois si elle est terminée et qu'aucune facture n'est là.
const FINISHED = ['terminée', 'devis demandé', 'devis signé', 'remboursée'];

function useInvoices(r: Request | undefined) {
  const [list, setList] = useState<api.InvoiceLink[]>([]);
  const id = r?.id;
  const status = r?.status;
  const load = useCallback(() => (id ? api.fetchInvoices(id).then(setList).catch(() => undefined) : undefined), [id]);
  useEffect(() => {
    load();
  }, [load, status, r?.report]);
  const empty = !list.length || list.some((i) => !i.pdfPath);
  useEffect(() => {
    if (!empty || !status || !FINISHED.includes(status)) return;
    const a = setTimeout(load, 15000);
    const b = setTimeout(load, 60000);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [empty, status, load]);
  return list;
}

async function openPdf(path: string) {
  const url = await api.invoicePdfUrl(path);
  try {
    const WebBrowser = await import('expo-web-browser');
    await WebBrowser.openBrowserAsync(url);
  } catch {
    await Linking.openURL(url);
  }
}

/** C10 : « Ma facture » (et l'avoir éventuel), PDF ouvert dans le navigateur intégré (enregistrer, partager, imprimer). */
export function InvoicesCard({ r }: { r: Request | undefined }) {
  const list = useInvoices(r);
  const [opening, setOpening] = useState<string | null>(null);
  if (!list.length) return null;
  const open = async (inv: api.InvoiceLink) => {
    if (!inv.pdfPath) return Alert.alert('Facture en préparation', 'Elle sera disponible dans quelques instants.');
    setOpening(inv.id);
    try {
      await openPdf(inv.pdfPath);
    } catch (e) {
      Alert.alert('Facture indisponible', (e as Error).message);
    }
    setOpening(null);
  };
  return (
    <Card>
      <H2>{list.length > 1 ? 'Mes factures' : 'Ma facture'}</H2>
      {list.map((inv) => (
        <Pressable
          key={inv.id}
          onPress={() => open(inv)}
          accessibilityRole="button"
          accessibilityLabel={`Ouvrir ${inv.kind === 'avoir' ? 'l’avoir' : 'la facture'} ${inv.number}`}
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            paddingVertical: 10,
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <Ionicons name={inv.kind === 'avoir' ? 'return-down-back-outline' : 'document-text-outline'} size={22} color={C.primary} />
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Text style={{ fontWeight: '700', color: C.text }}>
              {inv.kind === 'avoir' ? 'Avoir' : 'Facture'} {inv.number}
            </Text>
            <Text style={{ color: C.muted, marginTop: 2 }}>
              {inv.kind === 'avoir' ? 'Remboursement' : 'Payée'} · {euros(inv.amountTtcCents)} TTC · {day(inv.issuedAt)}
            </Text>
          </View>
          {opening === inv.id ? <ActivityIndicator color={C.primary} /> : <Ionicons name="chevron-forward" size={18} color={C.muted} />}
        </Pressable>
      ))}
      <P muted>Également envoyée par e-mail. Pensez à la conserver.</P>
    </Card>
  );
}
