import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { errorMessage } from '../lib/api';
import { supabase } from '../lib/supabase';
import { Btn, C, Gap, Logo, P } from '../ui';

/* Connexion / inscription par e-mail (Supabase Auth). */
export function AuthScreen() {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<'in' | 'up'>('in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async () => {
    const mail = email.trim().toLowerCase();
    if (!mail || !password) return Alert.alert('Champs manquants', 'Indiquez votre e-mail et un mot de passe.');
    setBusy(true);
    try {
      if (tab === 'in') {
        const { error } = await supabase.auth.signInWithPassword({ email: mail, password });
        if (error) throw error;
      } else {
        if (!name.trim()) throw new Error('Indiquez votre prénom et nom.');
        const { data, error } = await supabase.auth.signUp({ email: mail, password, options: { data: { full_name: name.trim() } } });
        if (error) throw error;
        // Si la confirmation d'e-mail est activée dans Supabase, aucune session n'est ouverte tout de suite.
        if (!data.session) setSent(true);
      }
    } catch (e) {
      Alert.alert(tab === 'in' ? 'Connexion impossible' : 'Inscription impossible', errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={[st.root, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24 }]} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: 'center' }}>
          <View style={{ transform: [{ scale: 1.6 }] }}>
            <Logo />
          </View>
          <Gap h={18} />
          <Text style={st.tagline}>Un pro en visio en 10 minutes.</Text>
        </View>
        <Gap h={28} />

        {sent ? (
          <View style={st.card}>
            <Ionicons name="mail-unread-outline" size={36} color={C.primary} style={{ alignSelf: 'center' }} />
            <Gap h={8} />
            <Text style={st.title}>Vérifiez vos e-mails</Text>
            <P muted>Un lien de confirmation a été envoyé à {email.trim()}. Ouvrez-le, puis revenez vous connecter ici.</P>
            <Gap />
            <Btn
              label="J’ai confirmé, me connecter"
              onPress={() => {
                setSent(false);
                setTab('in');
              }}
            />
          </View>
        ) : (
          <View style={st.card}>
            <View style={st.tabs}>
              {(['in', 'up'] as const).map((t) => (
                <Pressable key={t} onPress={() => setTab(t)} style={[st.tab, tab === t && st.tabOn]}>
                  <Text style={[st.tabText, tab === t && { color: C.primary }]}>{t === 'in' ? 'Se connecter' : 'Créer un compte'}</Text>
                </Pressable>
              ))}
            </View>
            {tab === 'up' ? <Field label="Prénom et nom" value={name} onChangeText={setName} autoCapitalize="words" /> : null}
            <Field label="E-mail" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
            <Field label="Mot de passe" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" hint={tab === 'up' ? '6 caractères minimum.' : undefined} />
            <Gap h={4} />
            <Btn label={busy ? 'Patientez…' : tab === 'in' ? 'Se connecter' : 'Créer mon compte'} onPress={submit} disabled={busy} />
          </View>
        )}

        <Gap />
        <View style={st.expertNote}>
          <Ionicons name="construct-outline" size={16} color={C.muted} />
          <Text style={st.expertText}>Vous êtes artisan ? Connectez-vous avec le compte expert créé par Dépanéo.</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({ label, hint, ...input }: React.ComponentProps<typeof TextInput> & { label: string; hint?: string }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={st.label}>{label}</Text>
      <TextInput {...input} placeholderTextColor={C.muted} style={st.input} />
      {hint ? <Text style={st.hint}>{hint}</Text> : null}
    </View>
  );
}

const st = StyleSheet.create({
  root: { paddingHorizontal: 20, flexGrow: 1 },
  tagline: { fontSize: 16, color: C.muted, fontWeight: '600' },
  card: { backgroundColor: C.card, borderRadius: 18, padding: 18, borderWidth: StyleSheet.hairlineWidth, borderColor: C.border },
  title: { fontSize: 18, fontWeight: '800', color: C.text, textAlign: 'center', marginBottom: 6 },
  tabs: { flexDirection: 'row', backgroundColor: C.bg, borderRadius: 12, padding: 4, marginBottom: 16 },
  tab: { flex: 1, paddingVertical: 10, borderRadius: 9, alignItems: 'center' },
  tabOn: { backgroundColor: C.card },
  tabText: { fontWeight: '700', color: C.muted },
  label: { fontSize: 14, fontWeight: '700', color: C.text, marginBottom: 6 },
  hint: { fontSize: 12, color: C.muted, marginTop: 4 },
  input: { height: 48, backgroundColor: C.card, borderRadius: 12, borderWidth: 1, borderColor: C.border, paddingHorizontal: 12, fontSize: 15, color: C.text },
  expertNote: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  expertText: { color: C.muted, fontSize: 13, marginLeft: 6, flexShrink: 1, textAlign: 'center' },
});
