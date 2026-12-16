# Mettre en place la vraie visio (LiveKit)

La visio passe par **LiveKit Cloud**. Une fonction Supabase (`livekit-token`) donne à chaque participant un jeton pour la salle de sa demande. Seuls le client de la demande et l'expert peuvent l'obtenir, et seulement quand la demande est en statut « en visio ».

- **Dans Expo Go**, la visio reste **simulée**.
- **Dans l'app de test** installée sur l'iPhone, c'est la **vraie visio**.

## 1. Créer le projet LiveKit (5 min)

1. Va sur https://cloud.livekit.io et crée un compte (offre gratuite).
2. Crée un projet `depaneo`.
3. Ouvre **Settings**, puis **API Keys**, puis **Create key**. Note les trois valeurs suivantes :
   - **URL** du projet, du type `wss://depaneo-xxxx.livekit.cloud` ;
   - **API Key** ;
   - **API Secret**. Ne l'envoie à personne, pas même dans le chat.

## 2. Installer la fonction sur Supabase (5 min)

1. Dans le dashboard Supabase, ouvre **Edge Functions**, puis **Deploy a new function**, puis **Via Editor**.
2. Nomme-la exactement `livekit-token`.
3. Remplace tout le code par le contenu de `supabase/functions/livekit-token/index.ts`, puis clique sur **Deploy function**.
4. Ouvre **Edge Functions**, puis **Secrets**, et ajoute ces trois secrets :

   | Nom | Valeur |
   |---|---|
   | `LIVEKIT_URL` | l'URL `wss://…` |
   | `LIVEKIT_API_KEY` | l'API Key |
   | `LIVEKIT_API_SECRET` | l'API Secret |

## 3. Fabriquer l'app de test iOS (une seule fois, depuis ton PC)

Prérequis :
- Node.js 22 ou plus récent et Git installés sur le PC ;
- ton compte **Apple Developer** ;
- ton compte Expo (`gato50`).

```bash
git clone https://github.com/EventParty/Mariage.git
cd Mariage
git checkout claude/fixo-expo-go-testing-0rpcs2
cd fixo
npm install

npx eas-cli@latest login                 # compte Expo gato50
npx eas-cli@latest device:create         # enregistre ton iPhone (choisis « Website »)
```

- **Enregistrer l'iPhone**
  - `device:create` affiche un QR code. Ouvre-le **sur l'iPhone** et installe le profil proposé : **Réglages**, puis **Profil téléchargé**, puis **Installer**.
  - Pour tester à deux téléphones, enregistre **aussi le second iPhone** avant de lancer la fabrication.
- **Activer le mode développeur sur l'iPhone** : **Réglages**, puis **Confidentialité et sécurité**, puis **Mode développeur**. Active-le, puis redémarre l'iPhone.
- **Lancer la fabrication** :

```bash
npx eas-cli@latest build --platform ios --profile preview
```

  - Connecte-toi avec ton **identifiant Apple** quand on te le demande.
  - Réponds **Yes** pour laisser EAS créer le certificat et le profil de provisionnement.
  - La fabrication prend environ 15 à 30 minutes sur les serveurs Expo.
  - À la fin, ouvre le lien ou le QR code **sur l'iPhone** pour installer **Dépanvisio**.

Ensuite, les mises à jour publiées sur la branche `preview` arrivent **automatiquement** dans cette app : ferme-la puis rouvre-la, deux fois si besoin. Il faut refabriquer l'app uniquement quand on ajoute du code natif, par exemple Stripe ou les notifications.

## 4. Tester

Une visio se fait **à deux appareils qui ont l'app de test** : un en client, l'autre en expert (`contact@bornesandco.fr`).

1. **Client** : fais une demande, choisis « Maintenant », paie, puis va en salle d'attente.
2. **Expert** : ouvre la **File des demandes** et appuie sur la demande, puis sur **Accepter et lancer la visio**.
3. **Client** : appuie sur **Rejoindre en visio**.
4. Pendant l'appel :
   - le client voit sa caméra arrière en grand, et l'expert en vignette ;
   - l'expert voit la caméra du client en grand ;
   - les boutons permettent de couper le micro ou la caméra et de retourner la caméra ;
   - le chronomètre démarre quand les deux sont connectés.
5. **Expert** : raccroche, puis rédige le compte rendu.

## En cas d'erreur dans l'app

| Message | Cause |
|---|---|
| « Le service de visio n'est pas encore installé… » | Étape 2 non faite, ou fonction mal nommée. |
| « Visio non configurée : secrets LiveKit manquants » | Il manque un secret à l'étape 2. |
| « La visio n'est pas ouverte pour cette demande » | L'expert n'a pas encore accepté. |
