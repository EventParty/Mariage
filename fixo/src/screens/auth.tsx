import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LEGAL_VERSION, LegalDocId } from '../legal';
import { errorMessage } from '../lib/api';
import { AuthCancelled, appleAvailable, requestPasswordReset } from '../lib/socialAuth';
import { supabase } from '../lib/supabase';
import { useStore } from '../store';
import { Btn, C, Gap, Logo, P } from '../ui';
import { LegalLinks, LegalModal } from './legal';

/* Connexion / inscription par e-mail (Supabase Auth). */
/* Connexion / inscription e-mail. Ouvert depuis Profil ou « Vous êtes artisan ? » (route AUTH). */
export function AuthScreen({ onClose, onDone, signup }: { onClose?: () => void; onDone?: () => void; signup?: boolean }) {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<'in' | 'up'>(signup ? 'up' : 'in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [doc, setDoc] = useState<LegalDocId | null>(null);

  const submit = async () => {
    const mail = email.trim().toLowerCase();
    if (!mail || !password) return Alert.alert('Champs manquants', 'Indiquez votre e-mail et un mot de passe.');
    setBusy(true);
    try {
      if (tab === 'in') {
        const { error } = await supabase.auth.signInWithPassword({ email: mail, password });
        if (error) throw error;
        onDone?.();
      } else {
        if (!name.trim()) throw new Error('Indiquez votre prénom et nom.');
        if (!accepted) throw new Error('Acceptez les conditions générales et la politique de confidentialité pour créer votre compte.');
        // La version acceptée est enregistrée côté serveur avec la date (preuve du consentement).
        const { data, error } = await supabase.auth.signUp({
          email: mail,
          password,
          options: { data: { full_name: name.trim(), terms_version: LEGAL_VERSION } },
        });
        if (error) throw error;
        // Si la confirmation d'e-mail est activée dans Supabase, aucune session n'est ouverte tout de suite.
        if (!data.session) setSent(true);
        else onDone?.();
      }
    } catch (e) {
      Alert.alert(tab === 'in' ? 'Connexion impossible' : 'Inscription impossible', errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const forgot = async () => {
    const mail = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) {
      return Alert.alert('Mot de passe oublié', 'Indiquez d’abord votre adresse e-mail dans le champ « E-mail », puis touchez à nouveau « Mot de passe oublié ? ».');
    }
    setBusy(true);
    try {
      await requestPasswordReset(mail);
      Alert.alert(
        'E-mail envoyé',
        `Si un compte existe pour ${mail}, vous allez recevoir un lien pour choisir un nouveau mot de passe. Ouvrez-le depuis ce téléphone. Pensez à regarder dans les indésirables.`,
      );
    } catch (e) {
      Alert.alert('Envoi impossible', errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={[st.root, { paddingTop: insets.top + (onClose ? 8 : 40), paddingBottom: insets.bottom + 24 }]} keyboardShouldPersistTaps="handled">
        {onClose ? (
          <Pressable onPress={onClose} hitSlop={12} style={{ alignSelf: 'flex-start', paddingVertical: 8, marginBottom: 16 }} accessibilityLabel="Retour">
            <Text style={{ color: C.primary, fontSize: 16, fontWeight: '600' }}>‹ Retour</Text>
          </Pressable>
        ) : null}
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
          <>
          <SocialButtons onDone={() => onDone?.()} />
          <Text style={st.orText}>ou avec votre e-mail</Text>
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
            {tab === 'in' ? (
              <Pressable onPress={forgot} disabled={busy} hitSlop={8} style={{ alignSelf: 'flex-end', marginTop: -6, marginBottom: 12 }} accessibilityRole="button">
                <Text style={st.inlineLink}>Mot de passe oublié ?</Text>
              </Pressable>
            ) : null}
            {tab === 'up' ? <Consent checked={accepted} onToggle={() => setAccepted(!accepted)} onOpen={setDoc} /> : null}
            <Gap h={4} />
            <Btn
              label={busy ? 'Patientez…' : tab === 'in' ? 'Se connecter' : 'Créer mon compte'}
              onPress={submit}
              disabled={busy || (tab === 'up' && !accepted)}
            />
          </View>
          <Text style={st.sheetLegal}>Avec Apple ou Google, vous acceptez les conditions générales et la politique de confidentialité.</Text>
          </>
        )}

        <Gap />
        {!signup && (
          <>
            <View style={st.expertNote}>
              <Ionicons name="construct-outline" size={16} color={C.muted} />
              <Text style={st.expertText}>Vous êtes artisan ou bricoleur ? Créez votre compte, puis touchez « Vous êtes artisan ? » dans Mon profil.</Text>
            </View>
            <Gap />
          </>
        )}
        <LegalLinks onOpen={setDoc} />
      </ScrollView>
      <LegalModal doc={doc} onClose={() => setDoc(null)} />
    </KeyboardAvoidingView>
  );
}

/** Nouveau mot de passe, après le lien « Mot de passe oublié » (session de récupération ouverte par App.tsx). */
export function NewPasswordScreen({ onDone }: { onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (pw.length < 6) return Alert.alert('Mot de passe trop court', 'Le mot de passe doit contenir au moins 6 caractères.');
    if (pw !== pw2) return Alert.alert('Mots de passe différents', 'Saisissez deux fois le même mot de passe.');
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) {
      const m = /different from the old/i.test(error.message) ? 'Choisissez un mot de passe différent de l’ancien.' : errorMessage(error);
      return Alert.alert('Changement impossible', m);
    }
    Alert.alert('Mot de passe changé', 'Vous êtes connecté. Utilisez ce nouveau mot de passe à la prochaine connexion.');
    onDone();
  };
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={[st.root, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24 }]} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: 'center' }}>
          <View style={{ transform: [{ scale: 1.6 }] }}>
            <Logo />
          </View>
        </View>
        <Gap h={28} />
        <View style={st.card}>
          <Text style={st.title}>Nouveau mot de passe</Text>
          <Gap h={10} />
          <Field label="Nouveau mot de passe" value={pw} onChangeText={setPw} secureTextEntry autoCapitalize="none" autoComplete="new-password" hint="6 caractères minimum." />
          <Field label="Confirmer le mot de passe" value={pw2} onChangeText={setPw2} secureTextEntry autoCapitalize="none" autoComplete="new-password" />
          <Btn label={busy ? 'Patientez…' : 'Enregistrer'} onPress={save} disabled={busy} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** Case de consentement avec liens vers les documents. */
function Consent({ checked, onToggle, onOpen }: { checked: boolean; onToggle: () => void; onOpen: (d: LegalDocId) => void }) {
  return (
    <Pressable onPress={onToggle} style={st.consent} accessibilityRole="checkbox" accessibilityState={{ checked }}>
      <Ionicons name={checked ? 'checkbox' : 'square-outline'} size={24} color={checked ? C.primary : C.muted} />
      <Text style={st.consentText}>
        J’accepte les{' '}
        <Text style={st.inlineLink} onPress={() => onOpen('terms')}>
          conditions générales
        </Text>{' '}
        et j’ai lu la{' '}
        <Text style={st.inlineLink} onPress={() => onOpen('privacy')}>
          politique de confidentialité
        </Text>
        .
      </Text>
    </Pressable>
  );
}

/* Conditions mises à jour : affiché aux comptes qui n'ont pas accepté la version en vigueur. */
export function TermsGate() {
  const insets = useSafeAreaInsets();
  const { acceptTerms, signOut } = useStore();
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [doc, setDoc] = useState<LegalDocId | null>(null);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={[st.root, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24 }]}>
        <View style={{ alignItems: 'center' }}>
          <Logo />
        </View>
        <Gap h={24} />
        <View style={st.card}>
          <Text style={st.title}>Nos conditions ont évolué</Text>
          <P muted>Pour continuer à utiliser Dépanlive, merci de prendre connaissance de nos conditions générales et de notre politique de confidentialité (version du {LEGAL_VERSION}).</P>
          <Gap />
          <Consent checked={accepted} onToggle={() => setAccepted(!accepted)} onOpen={setDoc} />
          <Btn
            label={busy ? 'Patientez…' : 'Continuer'}
            disabled={!accepted || busy}
            onPress={async () => {
              setBusy(true);
              try {
                await acceptTerms();
              } catch (e) {
                Alert.alert('Erreur', errorMessage(e));
              } finally {
                setBusy(false);
              }
            }}
          />
          <Pressable onPress={() => signOut()} style={{ alignSelf: 'center', padding: 14 }}>
            <Text style={{ color: C.muted, fontWeight: '600' }}>Se déconnecter</Text>
          </Pressable>
        </View>
        <LegalLinks onOpen={setDoc} />
      </ScrollView>
      <LegalModal doc={doc} onClose={() => setDoc(null)} />
    </View>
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
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)' },
  sheet: { backgroundColor: C.card, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 20, paddingTop: 10 },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: C.border, marginBottom: 14 },
  sheetTitle: { fontSize: 21, fontWeight: '800', color: C.text, textAlign: 'center' },
  sheetText: { fontSize: 14, lineHeight: 20, color: C.muted, textAlign: 'center', marginTop: 6, marginBottom: 18 },
  sheetBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: 52, borderRadius: 14, borderWidth: 1, borderColor: C.border, backgroundColor: C.card, marginBottom: 10 },
  sheetBtnText: { fontSize: 16, fontWeight: '700', color: C.text, marginLeft: 10 },
  headerLogin: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.primary, borderRadius: 999, paddingHorizontal: 12, height: 34 },
  headerLoginText: { color: '#fff', fontWeight: '700', fontSize: 14, marginLeft: 5 },
  guestCard: { backgroundColor: C.card, borderRadius: 16, borderWidth: 1, borderColor: C.border, padding: 16, paddingBottom: 6, marginBottom: 12 },
  guestTitle: { fontSize: 18, fontWeight: '800', color: C.text },
  guestText: { fontSize: 14, lineHeight: 20, color: C.muted, marginTop: 4, marginBottom: 14 },
  sheetLegal: { fontSize: 12, lineHeight: 17, color: C.muted, textAlign: 'center', marginTop: 6 },
  consent: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 12 },
  consentText: { flex: 1, marginLeft: 10, fontSize: 14, lineHeight: 20, color: C.text },
  inlineLink: { color: C.primary, textDecorationLine: 'underline', fontWeight: '600' },
  expertNote: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  orText: { textAlign: 'center', color: C.muted, fontSize: 13, marginVertical: 12 },
  expertText: { color: C.muted, fontSize: 13, marginLeft: 6, flexShrink: 1, textAlign: 'center' },
});

/* ---------- Feuille « Pour suivre votre demande » (au paiement) ---------- */

/** Boutons « Continuer avec Apple » (iPhone) et « Continuer avec Google » : vraie connexion. */
export function SocialButtons({ onDone }: { onDone: () => void }) {
  const { socialSignIn } = useStore();
  const [busy, setBusy] = useState<'apple' | 'google' | null>(null);
  const [apple, setApple] = useState(false);
  useEffect(() => {
    appleAvailable().then(setApple);
  }, []);
  const go = async (p: 'apple' | 'google') => {
    setBusy(p);
    try {
      await socialSignIn(p);
      onDone();
    } catch (e) {
      if (!(e instanceof AuthCancelled)) Alert.alert('Connexion impossible', errorMessage(e));
    } finally {
      setBusy(null);
    }
  };
  return (
    <>
      {apple ? <SheetBtn label="Continuer avec Apple" icon="logo-apple" dark busy={busy === 'apple'} disabled={!!busy} onPress={() => go('apple')} /> : null}
      <SheetBtn label="Continuer avec Google" icon="logo-google" busy={busy === 'google'} disabled={!!busy} onPress={() => go('google')} />
    </>
  );
}

/**
 * Connexion demandée seulement au moment du paiement : Apple, Google, ou e-mail (écran AUTH, puis retour ici).
 * La saisie du parcours (brouillon dans le store) n'est pas touchée.
 */
export function LoginSheet({
  visible,
  onClose,
  onSignedIn,
  title = 'Pour suivre votre demande',
  text = 'Créez votre accès en un geste : vous serez prévenu quand l’intervenant vous attend et retrouverez votre compte rendu.',
  emailSignup = true,
}: {
  visible: boolean;
  onClose: () => void;
  onSignedIn: () => void;
  title?: string;
  text?: string;
  /** true : l'écran e-mail s'ouvre sur « Créer un compte » (parcours de paiement). */
  emailSignup?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const { push } = useStore();
  const [doc, setDoc] = useState<LegalDocId | null>(null);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={st.backdrop} onPress={onClose} accessibilityLabel="Fermer" />
      <View style={[st.sheet, { paddingBottom: insets.bottom + 16 }]}>
        <View style={st.grabber} />
        <Text style={st.sheetTitle}>{title}</Text>
        <Text style={st.sheetText}>{text}</Text>
        <SocialButtons onDone={onSignedIn} />
        <SheetBtn
          label="Continuer avec mon e-mail"
          icon="mail-outline"
          onPress={() => {
            onClose();
            push({ name: 'AUTH', signup: emailSignup, thenBack: true });
          }}
        />
        <Text style={st.sheetLegal}>
          En continuant, vous acceptez les{' '}
          <Text style={st.inlineLink} onPress={() => setDoc('terms')}>
            conditions générales
          </Text>{' '}
          et la{' '}
          <Text style={st.inlineLink} onPress={() => setDoc('privacy')}>
            politique de confidentialité
          </Text>
          .
        </Text>
      </View>
      <LegalModal doc={doc} onClose={() => setDoc(null)} />
    </Modal>
  );
}

/** Bouton « Se connecter » du header (écrans à onglets du client, visiteur sans compte). */
export function HeaderLoginButton() {
  const { session, mode } = useStore();
  const [open, setOpen] = useState(false);
  if (session || mode === 'expert') return null;
  return (
    <>
      <Pressable onPress={() => setOpen(true)} hitSlop={8} style={({ pressed }) => [st.headerLogin, pressed && { opacity: 0.7 }]} accessibilityRole="button">
        <Ionicons name="person-circle-outline" size={18} color="#fff" />
        <Text style={st.headerLoginText} maxFontSizeMultiplier={1.2}>
          Se connecter
        </Text>
      </Pressable>
      <LoginSheet
        visible={open}
        onClose={() => setOpen(false)}
        onSignedIn={() => setOpen(false)}
        title="Connexion"
        text="Retrouvez vos demandes, vos comptes rendus et vos devis. Pas encore de compte ? Il est créé automatiquement."
        emailSignup={false}
      />
    </>
  );
}

/** Carte de connexion intégrée (Mes demandes, Profil) : Apple / Google directement, e-mail ensuite. */
export function GuestLoginCard({ text }: { text: string }) {
  const { push } = useStore();
  const [doc, setDoc] = useState<LegalDocId | null>(null);
  return (
    <View style={st.guestCard}>
      <Text style={st.guestTitle}>Connectez-vous</Text>
      <Text style={st.guestText}>{text}</Text>
      <SocialButtons onDone={() => {}} />
      <SheetBtn label="Continuer avec mon e-mail" icon="mail-outline" onPress={() => push({ name: 'AUTH', thenBack: true })} />
      <Text style={[st.sheetLegal, { marginTop: 0, marginBottom: 10 }]}>
        En continuant, vous acceptez les{' '}
        <Text style={st.inlineLink} onPress={() => setDoc('terms')}>
          conditions générales
        </Text>{' '}
        et la{' '}
        <Text style={st.inlineLink} onPress={() => setDoc('privacy')}>
          politique de confidentialité
        </Text>
        .
      </Text>
      <LegalModal doc={doc} onClose={() => setDoc(null)} />
    </View>
  );
}

function SheetBtn({ label, icon, dark, busy, disabled, onPress }: { label: string; icon: React.ComponentProps<typeof Ionicons>['name']; dark?: boolean; busy?: boolean; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [st.sheetBtn, dark ? { backgroundColor: '#000', borderColor: '#000' } : null, (pressed || (disabled && !busy)) && { opacity: 0.6 }]}
      accessibilityRole="button"
    >
      {busy ? <ActivityIndicator color={dark ? '#fff' : C.text} /> : <Ionicons name={icon} size={20} color={dark ? '#fff' : C.text} />}
      <Text style={[st.sheetBtnText, dark && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}
