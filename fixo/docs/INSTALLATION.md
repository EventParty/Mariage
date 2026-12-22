# Dépanlive — tout installer, depuis le début

Ordre conseillé. Les étapes 1 à 4 suffisent pour tester dans **Expo Go**. Les étapes 5 à 7 servent à la **vraie visio** et à l'app installée sur l'iPhone. L'étape 8 rassemble ce qu'il reste à compléter avant le lancement.

---

## 1. Sur le téléphone (2 min)

- Installer **Expo Go** depuis l'App Store ou le Play Store.
- Ouvrir le lien de la dernière version, ou scanner le QR code (`docs/expo-go-qr.png`).
- Autoriser l'**appareil photo**, le **micro**, les **photos** et les **notifications** quand l'app le demande.

## 2. Sur le PC (10 min, une seule fois)

1. Installer **Node.js 22** ou plus récent (nodejs.org) et **Git** (git-scm.com).
2. Récupérer le projet :
   ```bash
   git clone https://github.com/EventParty/Mariage.git
   cd Mariage
   git checkout claude/fixo-expo-go-testing-0rpcs2
   cd fixo
   npm install
   ```
3. Lancer en local (facultatif) : `npx expo start`, puis scanner le QR code avec Expo Go. Si le téléphone n'est pas sur le même Wi-Fi : `npx expo start --tunnel`.

Les paquets de l'app sont installés par `npm install` : il n'y a rien d'autre à installer à la main.

## 3. Supabase : la base de données (20 min)

Projet existant : `qyzkknmmzbceoglugyck`, nommé « AlloFix » dans le dashboard. Pour un nouveau projet, créer sur supabase.com un projet en **région Paris (eu-west-3)**, puis reporter son URL et sa clé publishable dans `src/lib/supabase.ts`.

### 3a. Les 8 scripts SQL, **dans l'ordre**

Dans **SQL Editor**, cliquer sur **New query**, coller le fichier, puis cliquer sur **Run**. Chaque script doit répondre « Success ».

| # | Fichier (`supabase/migrations/`) | Rôle | Obligatoire |
|---|---|---|---|
| 1 | `20261130000000_init.sql` | Tables, sécurité RLS, photos, temps réel | oui |
| 2 | `20261130010000_prototype.sql` | Paiement simulé, devis en un clic, photos de profil | oui |
| 3 | `20261201000000_rgpd.sql` | Consentement, suppression de compte | oui |
| 4 | `20261203000000_public_expert.sql` | Artisan visible sans connexion (accueil) | oui |
| 5 | `20261204000000_call_outcome.sql` | Issue de l'appel (coupé, rappel, remboursement) | conseillé |
| 6 | `20261205000000_pro_verification.sql` | Vérification des artisans (SIRET, attestation RC Pro, badge « Pro vérifié ») | oui |
| 7 | `20261206000000_issues.sql` | « Problème réglé ? » et « Signaler un problème » après la visio | conseillé |
| 8 | `20261207000000_providers.sql` | Nouveaux métiers, particuliers bricoleurs, une demande = un intervenant, coordonnées client protégées. **Puis redéployer la fonction `livekit-token`.** | oui |
| 9 | `20261208000000_push.sql` | Notifications push : nouvelle demande → intervenants de la catégorie ; visio lancée → client. **Puis créer la fonction `notify` (« Verify JWT » désactivé).** | oui |
| 10 | `20261209000000_waiting_fallback.sql` | Salle d'attente : passage en créneau quand personne n'a répondu au bout de 5 min. | oui |
| 11 | `20261210000000_rc_pro_later.sql` | Inscription d'artisan sans attestation RC Pro (envoyée plus tard). | oui |
| 12 | `20261216000000_rename.sql` | Nouveau nom Dépanlive : titre de la notification « X vous attend ». | facultatif |
| 13 | `20261219000000_stripe.sql` | Vrai paiement Stripe (empreinte, débit après la visio, remboursements). Guide : `docs/PAIEMENT.md`. | oui |
| 14 | `20261220000000_invoices.sql` | Factures et avoirs automatiques envoyés par e-mail. Guide : `docs/FACTURES.md`. | oui |
| 15 | `20261221000000_invoices_claim.sql` | Une facture n'est envoyée qu'une fois (deux synchronisations simultanées). | oui |
| 16 | `20261222000000_provider_billing.sql` | Facturation des intervenants (statut TVA, adresse, mandat) et relevé mensuel. | oui |
| 17 | `20261223000000_admin_panel.sql` | Panel administrateur web (statistiques, à traiter, recherche, export). | oui |
| 18 | `20261224000000_admin_push.sql` | Notifications push à l'administrateur (candidatures, signalements). | oui |

### 3b. Réglages d'authentification

- Ouvrir **Authentication**, puis **Sign In / Providers**, puis **Email**, et **désactiver « Confirm email »**. C'est indispensable aux connexions simulées (Apple, Google, e-mail) du prototype. Ce réglage sera à réactiver avec la vraie connexion, avant le lancement.

### 3c. Compte expert (Alex)

1. Ouvrir **Authentication**, puis **Users**, puis **Add user**, puis **Create new user**. Saisir l'e-mail et le mot de passe, et cocher « Auto Confirm User ».
2. Dans **SQL Editor**, exécuter la requête suivante :
   ```sql
   insert into public.profiles (id, email)
   select id, email from auth.users where email = 'contact@bornesandco.fr'
   on conflict (id) do nothing;

   update public.profiles
   set role = 'expert', full_name = 'Alex', company = 'Bornes&Co',
       title = 'Électricien IRVE Q1/Q2', categories = '{elec,vmc,borne}',
       zone = 'Nantes et alentours (30 km)', available = true,
       is_admin = true, verified_at = now(), rc_pro_expires_on = current_date + 30  -- script 6 : badge provisoire 30 jours
   where email = 'contact@bornesandco.fr';
   ```

**À ce stade, l'app fonctionne entièrement dans Expo Go**, avec la visio simulée.

## 4. Supabase : les tâches automatiques RGPD (10 min)

1. Ouvrir **Edge Functions**, puis **Deploy a new function**, puis **Via Editor**.
2. Nommer la fonction **`purge-data`** et coller le contenu de `supabase/functions/purge-data/index.ts`, puis cliquer sur **Deploy**.
3. Dans les réglages de la fonction, **désactiver « Verify JWT »**.
4. Ouvrir **Edge Functions**, puis **Secrets**, et ajouter `PURGE_SECRET` : une longue chaîne aléatoire.
5. Ouvrir **Database**, puis **Extensions**, et activer **`pg_cron`** et **`pg_net`**.
6. Dans **SQL Editor**, exécuter la requête suivante, en remplaçant `TON_SECRET` :
   ```sql
   select cron.schedule('depaneo-purge-data', '17 3 * * *',
     $$ select net.http_post(
          url := 'https://qyzkknmmzbceoglugyck.supabase.co/functions/v1/purge-data',
          headers := '{"Content-Type": "application/json", "x-purge-secret": "TON_SECRET"}'::jsonb,
          body := '{}'::jsonb) $$);
   ```

## 5. LiveKit : la vraie visio (10 min)

1. Sur **cloud.livekit.io**, créer un compte gratuit, puis un projet `depaneo`.
2. Ouvrir **Settings**, puis **API Keys**, puis **Create key**. Noter l'**URL** (`wss://…livekit.cloud`), l'**API Key** et l'**API Secret**.
3. Dans Supabase, ouvrir **Edge Functions**, puis **Deploy a new function**, puis **Via Editor**. Nommer la fonction **`livekit-token`** et coller `supabase/functions/livekit-token/index.ts`. Ici, laisser **« Verify JWT » activé**.
4. Dans **Edge Functions**, puis **Secrets**, ajouter `LIVEKIT_URL`, `LIVEKIT_API_KEY` et `LIVEKIT_API_SECRET`.

## 6. L'app installée sur l'iPhone (30 min + 20 min de fabrication)

Prérequis : un compte **Apple Developer** (99 €/an) et le compte Expo **gato50**.

```bash
cd Mariage/fixo
npx eas-cli@latest login                 # compte Expo gato50
npx eas-cli@latest device:create         # choisir « Website », ouvrir le lien SUR l'iPhone
npx eas-cli@latest build --platform ios --profile preview
```

1. **Enregistrer l'iPhone** : sur l'iPhone, installer le profil proposé (**Réglages**, puis **Profil téléchargé**, puis **Installer**). Enregistrer **tous les iPhone de test avant** la fabrication.
2. **Activer le mode développeur sur l'iPhone** : **Réglages**, puis **Confidentialité et sécurité**, puis **Mode développeur**, puis redémarrer.
3. **Fabriquer l'app** : pendant le `build`, se connecter avec l'identifiant Apple et répondre **Yes** pour la création des certificats.
4. **Installer** : ouvrir le lien de fin de fabrication sur l'iPhone.

Les mises à jour arrivent ensuite automatiquement : il suffit de fermer et rouvrir l'app. Il faut refaire une fabrication seulement quand un module natif est ajouté.

Pour Android, la commande est `npx eas-cli@latest build --platform android --profile preview`. Elle ne demande aucun compte payant : on obtient un fichier APK à installer.

## 7. Tester une vraie visio

Il faut deux appareils équipés de l'app de l'étape 6 : l'un connecté en client, l'autre en expert (`contact@bornesandco.fr`).

1. Le client fait une demande, puis paie.
2. L'expert accepte la demande, puis lance la visio.
3. Le client rejoint la visio.
4. Pour tester le mode dégradé, couper le Wi-Fi d'un des deux appareils pendant l'appel.

## 8. À compléter avant le lancement (pas d'installation)

| Où | Quoi |
|---|---|
| `src/legal.ts` (`COMPANY`) | Téléphone, assureur RC Pro et numéro de contrat, médiateur de la consommation |
| `src/config.ts` | `GOOGLE_REVIEW_URL` (lien d'avis Google de Bornes&Co), `GOOGLE_REVIEW_ONLY_5_STARS` (passer à `false` conseillé), prix des formules `PRO_PLANS` |
| Juriste | Relecture des mentions légales, de la politique de confidentialité et des CGU/CGV |
| Fournisseurs | Accepter les DPA (contrats de traitement des données) de Supabase, LiveKit et Expo |
| Accueil | Retirer le faux avis « Sophie, Lyon » |
| Web | Mettre la politique de confidentialité en ligne (page publique, exigée par Apple et Google) |
| Supabase | Supprimer régulièrement les comptes `@depaneo-demo.fr` et `@allofix-test.fr` (Authentication, puis Users) |

Restent à développer plus tard : Stripe (vrai paiement), la vraie connexion Apple / Google / lien e-mail, les notifications envoyées par le serveur, la signature Yousign et la gestion des comptes Pro. Voir `CLAUDE.md`.
