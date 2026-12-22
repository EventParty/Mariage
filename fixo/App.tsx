import React, { useEffect, useRef, useState } from 'react';
import { Alert, BackHandler, Linking } from 'react-native';
import { supabase } from './src/lib/supabase';
import { linkParams } from './src/lib/socialAuth';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';

// L'écran de démarrage reste affiché jusqu'au chargement de la police du logo (puis l'écran de chargement prend le relais).
SplashScreen.preventAutoHideAsync().catch(() => undefined);
import { PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans/800ExtraBold';
import { StoreProvider, useStore } from './src/store';
import {
  C10Report,
  C11Rating,
  C1Home,
  C2Category,
  C3Symptom,
  C4Safety,
  C5Description,
  C6Slot,
  C7Payment,
  C8Waiting,
  C9Video,
  PrepCall,
  SignQuote,
} from './src/screens/client';
import { ActivityIndicator, View } from 'react-native';
import { AuthScreen, NewPasswordScreen, TermsGate } from './src/screens/auth';
import { LegalScreen } from './src/screens/legal';
import { ProContactScreen, ProScreen } from './src/screens/pro';
import { AdminVerifScreen, ProApplyScreen } from './src/screens/verification';
import { AdminIssuesScreen, ReportIssueScreen } from './src/screens/issues';
import { BillingInfoScreen, StatementScreen } from './src/screens/billing';
import { Logo } from './src/ui';
import { listenNotificationTaps, scheduleExpertReady } from './src/notify';
import { TabBar, isTabRoot } from './src/TabBar';
import { ClientProfileScreen, ExpertProfileScreen } from './src/screens/profile';
import { E0Dashboard, E1Queue, E2Detail, E3Video, E4Report } from './src/screens/expert';

function Router() {
  const { route, canGoBack, back, reset, push, booting, session, role, needsTerms, setActiveId, requests, expert, mode, refresh } = useStore();

  // Mode dégradé : l'expert rappelle (terminée → en visio) → notification au client.
  const prevStatus = useRef(new Map<string, string>());
  useEffect(() => {
    if (mode !== 'client') return;
    for (const r of requests) {
      if (!r.mine) continue;
      const before = prevStatus.current.get(r.id);
      if (before === 'terminée' && r.status === 'en visio') scheduleExpertReady(r.id, expert.name, 0, `${expert.name} vous rappelle, rejoignez la visio`);
      prevStatus.current.set(r.id, r.status);
    }
  }, [requests, mode, expert.name]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (canGoBack) {
        back();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [canGoBack, back]);

  // Appui sur une notification : « X vous attend » ouvre la visio ; « Nouvelle demande » ouvre la demande.
  // App lancée par la notification : on attend que le compte soit chargé (sinon l'accueil du rôle passerait par-dessus).
  const [pendingTap, setPendingTap] = useState<{ kind: 'ready' | 'new' | 'application' | 'issue'; requestId?: string }>();
  useEffect(
    () =>
      listenNotificationTaps({
        onExpertReady: (requestId) => setPendingTap({ kind: 'ready', requestId }),
        onNewRequest: (requestId) => setPendingTap({ kind: 'new', requestId }),
        onAdmin: (kind) => setPendingTap({ kind }),
      }),
    [],
  );
  useEffect(() => {
    if (!pendingTap || booting || (session && !role)) return;
    setPendingTap(undefined);
    if (pendingTap.kind === 'application' || pendingTap.kind === 'issue') {
      // Notification administrateur : les écrans vérifient eux-mêmes le droit (RLS, is_admin).
      if (session) push({ name: pendingTap.kind === 'issue' ? 'ADMIN_ISSUES' : 'ADMIN_VERIF' });
    } else if (!pendingTap.requestId) {
      return;
    } else if (pendingTap.kind === 'ready') {
      setActiveId(pendingTap.requestId);
      reset({ name: 'C8' });
      push({ name: 'C9' });
    } else if (role === 'expert') {
      refresh().catch(() => undefined);
      reset({ name: 'E1' });
      push({ name: 'E2', requestId: pendingTap.requestId });
    }
  }, [pendingTap, booting, session, role, setActiveId, reset, push, refresh]);

  // Lien « Mot de passe oublié » reçu par e-mail : depaneo://reset-password?code=… → session de récupération
  // puis écran « Nouveau mot de passe » (une fois le compte chargé, comme pour les notifications).
  const [pendingReset, setPendingReset] = useState(false);
  useEffect(() => {
    const handle = async (url?: string | null) => {
      if (!url || !url.includes('reset-password')) return;
      const q = linkParams(url);
      if (q.error_description || q.error) {
        Alert.alert('Lien expiré', 'Ce lien n’est plus valable. Redemandez « Mot de passe oublié ? » depuis l’écran de connexion.');
        return;
      }
      if (!q.code) return;
      const { error } = await supabase.auth.exchangeCodeForSession(q.code);
      if (error) {
        Alert.alert('Lien non valable', 'Ouvrez le lien sur le téléphone où vous avez demandé le nouveau mot de passe, dans les 60 minutes. Sinon, redemandez-le depuis l’écran de connexion.');
        return;
      }
      setPendingReset(true);
    };
    Linking.getInitialURL().then(handle).catch(() => undefined);
    const sub = Linking.addEventListener('url', (e) => handle(e.url));
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (!pendingReset || booting || (session && !role)) return;
    setPendingReset(false);
    push({ name: 'NEW_PASSWORD' });
  }, [pendingReset, booting, session, role, push]);

  // Prend le relais de l'écran de démarrage natif (même fond blanc, même logo) pendant le chargement de la session.
  // Seulement au démarrage : une connexion en plein parcours (paiement) ne doit pas démonter l'écran en cours.
  if (booting || (session && !role && !canGoBack)) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' }}>
        <View style={{ transform: [{ scale: 1.6 }] }}>
          <Logo />
        </View>
        <ActivityIndicator size="small" color="#1D4ED8" style={{ marginTop: 36 }} />
      </View>
    );
  }
  // Pas de connexion obligatoire : le visiteur arrive sur l'accueil (connexion demandée au paiement).
  if (needsTerms) {
    return (
      <>
        <StatusBar style="dark" />
        <TermsGate />
      </>
    );
  }

  const video = route.name === 'C9' || route.name === 'E3';
  return (
    <View style={{ flex: 1 }}>
      <StatusBar style={video ? 'light' : 'dark'} />
      <View style={{ flex: 1 }}>
      {(() => {
        switch (route.name) {
          case 'C1': return <C1Home />;
          case 'C2': return <C2Category />;
          case 'C3': return <C3Symptom />;
          case 'C4': return <C4Safety />;
          case 'C5': return <C5Description />;
          case 'C6': return <C6Slot />;
          case 'C7': return <C7Payment />;
          case 'PREP': return <PrepCall />;
          case 'C8': return <C8Waiting />;
          case 'C9': return <C9Video />;
          case 'C10': return <C10Report key={route.requestId} requestId={route.requestId} />;
          case 'C11': return <C11Rating key={route.requestId ?? 'h'} requestId={route.requestId} />;
          case 'E0': return <E0Dashboard />;
          case 'EP': return <ExpertProfileScreen />;
          case 'CP': return <ClientProfileScreen />;
          case 'LEGAL': return <LegalScreen key={route.doc} doc={route.doc} />;
          case 'AUTH': return <AuthScreen signup={route.signup} onClose={back} onDone={() => (route.thenBack ? back() : reset({ name: 'C1' }))} />;
          case 'SIGN': return <SignQuote requestId={route.requestId} />;
          case 'PRO': return <ProScreen />;
          case 'PRO_CONTACT': return <ProContactScreen />;
          case 'PRO_APPLY': return <ProApplyScreen key={route.renewal ? 'r' : 'i'} renewal={route.renewal} />;
          case 'ADMIN_VERIF': return <AdminVerifScreen />;
          case 'REPORT_ISSUE': return <ReportIssueScreen requestId={route.requestId} />;
          case 'ADMIN_ISSUES': return <AdminIssuesScreen />;
          case 'BILLING': return <BillingInfoScreen />;
          case 'STATEMENT': return <StatementScreen />;
          case 'NEW_PASSWORD': return <NewPasswordScreen onDone={() => reset({ name: role === 'expert' ? 'E0' : 'C1' })} />;
          case 'E1': return <E1Queue />;
          case 'E2': return <E2Detail requestId={route.requestId} />;
          case 'E3': return <E3Video requestId={route.requestId} />;
          case 'E4': return <E4Report key={route.requestId} requestId={route.requestId} />;
        }
      })()}
      </View>
      {isTabRoot(route) ? <TabBar /> : null}
    </View>
  );
}

export default function App() {
  // Police du logo ; en cas d'erreur de chargement, on affiche l'app avec la police système.
  const [fontsLoaded, fontError] = useFonts({ PlusJakartaSans_800ExtraBold });
  const ready = fontsLoaded || !!fontError;
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);
  if (!ready) return null;
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <Router />
      </StoreProvider>
    </SafeAreaProvider>
  );
}
