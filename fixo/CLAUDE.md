# allofix — prototype Expo Go

App de dépannage en visio (électricité, VMC, bornes de recharge) : un particulier est mis en visio avec un artisan (Alex, Bornes&Co), puis reçoit un compte rendu et, si besoin, un devis. Le cahier des charges complet est fourni par Alex (29 nov. 2026).

Cahier des charges : `docs/cahier-des-charges.md`. Voir aussi `AGENTS.md` (règles Expo SDK 58 : toujours `npx expo install`, vérifier la doc versionnée).

## État actuel

Nom de l'app : **allofix** (anciennement Fixo). Le dossier `fixo/` et le slug Expo `fixo` sont conservés : le slug est lié au projet EAS `@gato50/fixo`.

Prototype cliquable **sans back-end**, Expo SDK 58, TypeScript, compatible Expo Go.

- `App.tsx` : routeur maison (pile d'écrans en mémoire, bouton retour Android).
- `src/store.tsx` : état global (mode client/expert, pile de navigation, demandes, brouillon).
- `src/data.ts` : catégories, symptômes (dangereux → C4), types, données de démo.
- `src/mockReport.ts` : comptes rendus et devis simulés par symptôme.
- `src/VideoCall.tsx` : visio **simulée** (vraie caméra locale via expo-camera, interlocuteur factice).
- `src/screens/client.tsx` : C1 à C11 + `PrepCall` (« Préparez votre appel », entre paiement et salle d'attente). `src/screens/expert.tsx` : E0 (tableau de bord, écran d'arrivée du mode expert) puis E1 à E4.
- Profils (`src/screens/profile.tsx`) : `EP` expert (depuis E0 : nom, entreprise, qualifications, présentation, photo, catégories traitées, zone, tarif) et `CP` client (icône en haut à droite de C1 : nom, e-mail, téléphone, adresse, logement). Stockés dans le store (`expert`, `client`), valeurs initiales `EXPERT` / `CLIENT` dans `data.ts`. Utiliser `useExpert()` plutôt que `EXPERT` dans les écrans. Les demandes du client portent `mine: true` et une copie de ses coordonnées (`contact`).
- Bascule client / expert : appui long (800 ms) sur le titre du header.
- `expertAvailable` (store, défaut `EXPERT_AVAILABLE_DEFAULT` dans `data.ts`) : interrupteur sur le tableau de bord E0 ; à `false`, « Maintenant » est grisé en C6 et l'accueil affiche « De retour à … ».
- Thème (`src/ui.tsx`) : bleu `primary` pour les boutons ; orange `accent` réservé aux éléments humains (avatar, étoiles, étapes). Icônes : `@expo/vector-icons` (Ionicons, JS uniquement).

Paiement simulé (aucun Stripe). Les données sont perdues au redémarrage.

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
2. Supabase : schéma prêt et testé dans `supabase/` (voir `supabase/README.md`) ; reste à brancher l'app (supabase-js, Auth). Tables `profiles`, `requests`, `calls`, `reports`, `quotes`, `payments`, `ratings`, RLS par rôle, Storage pour les photos, Realtime pour la file expert.
3. Visio réelle (Daily / LiveKit / Agora) → development build EAS, plus Expo Go.
4. Stripe PaymentSheet (empreinte avant l'appel, débit après, remboursement si devis signé).
5. Expo Notifications (alerte expert à chaque nouvelle demande), export PDF du devis.

## Règles de sécurité à ne jamais casser

Symptôme dangereux → écran C4 (couper le courant, 18 / 112), aucun paiement ni visio. Acceptation explicite des règles de sécurité et renonciation au droit de rétractation avant chaque paiement (C7).
