import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

// Clé « publishable » : publique par conception, les données sont protégées par la RLS.
// Ne jamais mettre la clé service_role dans l'app.
export const SUPABASE_URL = 'https://qyzkknmmzbceoglugyck.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_ysBgbrNRMchsxV-E6da0Yg_zgRYGG69';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    flowType: 'pkce', // connexion Google : code échangé dans l'app (src/lib/socialAuth.ts)
  },
});

// Rafraîchit la session seulement quand l'app est au premier plan (recommandation Supabase pour React Native).
AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});
