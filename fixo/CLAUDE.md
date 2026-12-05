# Dépanéo — app de dépannage en visio

App de dépannage en visio (électricité, VMC, bornes de recharge) : un particulier est mis en visio avec un artisan (Alex, Bornes&Co), puis reçoit un compte rendu et, si besoin, un devis. Le cahier des charges complet est fourni par Alex (29 nov. 2026).

Cahier des charges : `docs/cahier-des-charges.md`. Voir aussi `AGENTS.md` (règles Expo SDK 58 : toujours `npx expo install`, vérifier la doc versionnée).

## État actuel

Nom de l'app : **Dépanéo** (anciennement Fixo puis allofix). `expo.name` = « Depaneo » **sans accents** (les accents cassent la fabrication iOS sur EAS : cible Xcode « Dpano » introuvable) ; nom affiché « Dépanéo » via `ios.infoPlist.CFBundleDisplayName` et le plugin `plugins/withAndroidAppLabel.js`. Slug Expo `depaneo` (projet EAS `@gato50/depaneo`), bundle id `com.bornesandco.depaneo`. Le dossier `fixo/`, la branche git et l'identifiant SQL interne `allofix.trusted` gardent l'ancien nom (internes, ne pas renommer `allofix.trusted` : utilisé en base).

App **branchée sur Supabase** (projet `qyzkknmmzbceoglugyck`), Expo SDK 58, TypeScript. Paiement encore **simulé**. Visio : **LiveKit** dans l'app de test EAS (profil `preview`), **simulée** dans Expo Go (`src/video/env.ts` → `canUseLiveKit`). Mise en place : `docs/VISIO.md`.

- `App.tsx` : routeur maison (pile d'écrans en mémoire, bouton retour Android). **Pas de connexion obligatoire** : le visiteur arrive sur l'accueil ; la connexion est demandée au paiement (feuille `LoginSheet` « Pour suivre votre demande », Apple iOS / Google / lien e-mail **simulés** → `api.demoSignIn` crée un compte client fictif `demo-…@depaneo-demo.fr`). Écran de connexion e-mail = route `AUTH` (Profil, « Vous êtes artisan ? »). Le store ne réinitialise pas la navigation à la connexion d'un client (saisie conservée) ; seul l'expert est renvoyé vers E0.
- `src/lib/supabase.ts` : client Supabase (URL + clé publishable, session dans AsyncStorage). `src/lib/api.ts` : conversion base ⇄ app (statuts `en_attente` ⇄ `en attente`…) et toutes les actions (créer une demande + photos + paiement simulé, accepter, raccrocher, compte rendu, devis, signature, note).
- `src/store.tsx` : session, rôle (le **mode client / expert vient du rôle du compte** dans `profiles`), demandes rechargées à chaque changement temps réel sur `requests`, profils. `attempt()` pour les actions réseau avec alerte d'erreur.
- `src/data.ts` : catégories, symptômes (dangereux → C4), types, créneaux calculés (`upcomingSlots`).
- `src/mockReport.ts` : exemples de diagnostic / devis, affichés seulement en placeholder dans E4.
- `src/VideoCall.tsx` : choisit `LiveCall` (`src/video/LiveCall.tsx`, LiveKit, chargé à la demande) ou la visio simulée (expo-camera). `registerGlobals()` LiveKit appelé dans `index.ts` hors Expo Go. Jeton via l'Edge Function `supabase/functions/livekit-token` (salle `request-<id>`, statut `en_visio` requis).
- Natif : plugins `@livekit/react-native-expo-plugin` + `@config-plugins/react-native-webrtc` ; `eas.json` (`development`, `preview` → canal `preview`, `production`) ; bundle id `com.bornesandco.depaneo`. Toute nouvelle dépendance native impose de refabriquer l'app de test (et d'augmenter `version` pour changer de runtime).
- `src/screens/auth.tsx` : connexion / inscription e-mail. `client.tsx` : C1 à C11 + `PrepCall`. `expert.tsx` : E0 (tableau de bord, statistiques réelles) puis E1 à E4. `profile.tsx` : `EP` / `CP` (+ déconnexion).
- Cycle : le client paie (simulé, RPC `simulate_payment`) → l'expert voit la demande en temps réel (E1) → accepte (statut `en visio`) → la salle d'attente du client s'ouvre → l'expert raccroche (`calls` + `terminée`) → rédige le compte rendu (+ devis) → le client le voit, demande un devis (`request_quote`), signe (`sign_quote`), note.
- Artisan visible sans compte : vue SQL `public_experts` (script 4), champs publics uniquement. Côté expert, identité client réduite (« Karim B. · Rezé », `clientLabel`) tant que la demande n'est pas acceptée ; coordonnées complètes ensuite (E2, E4). Masquage à l'affichage seulement : une vue serveur est à prévoir avant production.
- Paiement C7 : un seul bouton principal (noir « Payer avec Apple Pay » iOS / « Google Pay » Android), carte repliée derrière « Payer par carte bancaire ». Catégories C2 : 3 tuiles actives + ligne « Bientôt … · Me prévenir » (e-mail en AsyncStorage `depaneo.notifyCategories`). Icônes de catégorie : `CategoryIcon` (Ionicons) dans `src/ui.tsx`, plus d'emojis.
- Salle d'attente C8 : estimation ~3 min calée sur l'heure de la demande ; notification locale « Alex est prêt » (`src/notify.ts`, expo-notifications) programmée à l'échéance en visio simulée, envoyée au passage réel en `en visio` avec LiveKit ; appui → visio. En production : push serveur.
- Compte rendu C10 : « Télécharger en PDF » (`src/pdf.ts`, expo-print + expo-sharing) ; « Signer le devis » ouvre l'écran `SIGN` (récapitulatif + case d'acceptation ; TODO Yousign en production).
- Mode dégradé de la visio : bandeau « Connexion instable, reconnexion… » et « X s'est déconnecté… » avec 2 min d'attente puis « Appeler par téléphone » (`LiveCall`, LiveKit seulement) ; après raccrochage, l'expert répond à « L'appel a-t-il abouti ? » (`OutcomeSheet` dans E3 : compte rendu / rappeler / autre créneau / rembourser / téléphone) ; « Rappeler » possible 30 min (`api.canRecall`, depuis `calls.ended_at`) en E2 et E4 ; le client reçoit « Alex vous rappelle » (notification locale + bouton « Rejoindre l'appel » en C10). Issue stockée dans `requests.call_outcome` (script SQL 5, facultatif : ignorée sans lui).
- Visio simulée enrichie (`src/VideoCall.tsx`) : barre d'outils micro / caméra avant-arrière / lampe / raccrocher ; expert : « Photo » (flash + bande Captures, image réelle via `takePictureAsync` sinon vignette simulée) et « Annoter » (flèche / cercle orange, `src/video/Annotations.tsx`, react-native-svg + PanResponder, « Effacer ») ; client : annotations en lecture seule. État partagé **localement** dans le store (`callShared`, `addAnnotation`, `addCapture`) : même téléphone uniquement, perdu au redémarrage. Captures affichées dans E4 / C10 (`CapturesCard`) et intégrées au PDF. TODO dev build : canal de données LiveKit + envoi des captures dans le stockage.
- Config (`src/config.ts`) : `GOOGLE_REVIEW_URL` (exemple à remplacer), `GOOGLE_REVIEW_ONLY_5_STARS` (true = avis Google seulement après 5 étoiles ; contraire aux règles Google, voir commentaire), `PRO_PLANS` (prix null → « [PRIX] € / mois »). Notation C11 : 5 étoiles → écran « avis Google » ; ≤ 4 → champ interne « Qu'aurait-on pu mieux faire ? » (commentaire visible par l'expert seulement).
- Offre Pro : entrée « Vous êtes une agence ou un syndic ? » dans Profil → `PRO` (`src/screens/pro.tsx`) → `PRO_CONTACT` (envoi simulé, AsyncStorage `depaneo.proLeads`). Modèle `AccountType`, `ProAccount`, `Dwelling`, `ProLead` dans `data.ts` (TODO : tables SQL + écrans de gestion).
- Vérification des artisans (script SQL 6, `src/screens/verification.tsx`) : candidature `PRO_APPLY` (Profil client, « Vous êtes artisan ? ») avec SIRET (clé de Luhn + annuaire officiel `recherche-entreprises.api.gouv.fr`, sans clé, `api.lookupSiret`), métier, catégories, photo de l'attestation RC Pro (bucket privé `pro-documents`) et date de fin ; table `pro_applications` ; l'administrateur (`profiles.is_admin`, Alex) valide dans `ADMIN_VERIF` (RPC `review_pro_application` → rôle expert, SIRET, assureur, `rc_pro_expires_on`, `verified_at`). Badge « Pro vérifié » (`VerifiedBadge`, vue `public_experts.verified`) = validé et attestation non expirée. Catégories à risque (`PRO_ONLY_CATEGORIES` = elec, vmc, borne, chauffage ; SQL `is_pro_only`) : un expert sans badge ne peut pas les accepter (trigger `require_verified_pro`) et elles s'affichent « Indisponible » côté client. Renouvellement `PRO_APPLY renewal` depuis EP (`ProStatusCard`) ou le bandeau E0 (`ProDashboardAlerts`, ≤ 30 j) ; rappels locaux J-30 et J0 (`scheduleRcProReminder`). Sans le script 6, l'app garde le comportement d'avant. ⚠ Tant que Dépanéo n'a qu'un artisan, tout expert voit toutes les demandes (RLS) : ne pas valider un 2ᵉ artisan avant l'attribution des demandes par artisan.
- Après la visio (script SQL 7, `src/screens/issues.tsx`) : en C10, carte « Votre problème est-il réglé ? » (RPC `confirm_resolution` → `requests.client_resolved` / `client_resolved_at`) et lien discret « Signaler un problème » (`REPORT_ISSUE`, 7 jours après la dernière visio, `api.canReportIssue`) : motif + message, table `request_issues` (un seul ouvert par demande), lu par l'administrateur seulement (pas l'artisan). **Pas de contestation automatique** (choix d'Alex : ne pas décourager les artisans) : l'artisan est payé normalement ; l'administrateur traite dans `ADMIN_ISSUES` (RPC `handle_issue` : « Clore » ou « Rembourser » → demande `remboursee` + paiement `rembourse`, réponse obligatoire affichée au client). L'admin voit si le client avait confirmé « réglé ». Sans le script 7 : rien ne s'affiche (`clientResolved` undefined).
- Adresse client (CP) : 3 champs rue / code postal / ville (`src/lib/address.ts`), stockés dans `profiles.address` au format « rue, CP ville » (pas de migration). Ville proposée via l'API publique geo.api.gouv.fr (repli : saisie manuelle).
- Thème (`src/ui.tsx`) : bleu `primary` pour les boutons ; orange `accent` réservé aux éléments humains (avatar, étoiles, étapes). Icônes : `@expo/vector-icons`.
- Écrans à onglets : header de marque (logo « dépanéo » à gauche, étiquette « PRO » côté expert) et grand titre en tête du contenu (géré par `Screen` via `isTabRoot`). E0 = 3 blocs : disponibilité, « À traiter » (= pastille de l'onglet Demandes : visios en cours + comptes rendus/devis à faire + demandes en attente), « Ce mois-ci ». Textes d'en-tête plafonnés (`maxFontSizeMultiplier`) pour les grandes tailles de texte iOS.
- Barre d'onglets (`src/TabBar.tsx`, style Facebook) : client Accueil (C1) · Mes demandes (C11) · Profil (CP) ; expert Tableau de bord (E0) · Demandes (E1) · Profil (EP). Visible seulement sur ces écrans racine (`isTabRoot` dans le store) ; changer d'onglet = `reset(route)`. Pastilles : actions client (visio à rejoindre, devis à signer), demandes en attente + à faire côté expert.
- Icône (« dé » bleu + orange sur blanc) et écran de démarrage (logo « dépanéo » sur blanc ; « dé » sur Android 12+ qui découpe en cercle) : générés par `scripts/make-icons.py` dans `assets/`, configurés dans `app.json` (plugin `expo-splash-screen`). Natif : pris en compte seulement à la prochaine fabrication EAS, pas par mise à jour OTA ni dans Expo Go.
- RGPD : textes juridiques dans `src/legal.ts` (brouillons, `COMPANY` à compléter, `LEGAL_VERSION` à changer à chaque évolution → réacceptation via `TermsGate`), écrans `src/screens/legal.tsx`, export / suppression de compte dans « Mon profil », purge nocturne `supabase/functions/purge-data`. Détails et registre des traitements : `docs/RGPD.md`.
- Base : `supabase/migrations/*.sql` (à exécuter dans l'ordre dans le SQL Editor), tests RLS locaux `supabase/tests/`. Voir `supabase/README.md`.

## Lancer

```bash
npm install
npx expo start            # même Wi-Fi que le téléphone
npx expo start --tunnel   # sinon
```

Publier une version testable dans Expo Go sans serveur local :

```bash
npx eas-cli@latest update --branch preview --message "..."
```
puis ouvrir `exp://u.expo.dev/<projectId>/group/<updateGroupId>` dans Expo Go (ou scanner le QR de la page de l'update sur expo.dev).

## Prochaines étapes (dans l'ordre)

1. Expo Router (`src/app/`) à la place du routeur maison.
2. Supabase : fait (schéma, RLS, Auth e-mail, photos, temps réel). Reste : vraie connexion Apple / Google / lien magique (remplacer `demoSignIn`), masquage serveur des coordonnées client avant acceptation.
3. Visio réelle : LiveKit intégré et **validée sur deux iPhone** (5 déc. 2026, build EAS `preview`). Reste : annotations et captures partagées en direct (canal de données LiveKit + stockage).
4. Stripe PaymentSheet (empreinte avant l'appel, débit après, remboursement si devis signé).
5. Notifications push serveur (alerte expert à chaque nouvelle demande, « expert prêt » app fermée) ; signature Yousign ; export PDF fait.

## Règles de sécurité à ne jamais casser

Symptôme dangereux → écran C4 (couper le courant, 18 / 112), aucun paiement ni visio. Acceptation explicite des règles de sécurité et renonciation au droit de rétractation avant chaque paiement (C7).
