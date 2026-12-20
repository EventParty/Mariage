# Connexion Apple et Google : mise en place

L'app (version 1.1.0) contient la vraie connexion. Trois réglages côté serveur, puis une nouvelle app de test.
Ne collez jamais un secret (clé, mot de passe) dans une discussion : seulement dans les écrans indiqués.

## 1. Apple (5 minutes)

1. Supabase : **Authentication**, puis **Sign In / Providers**, puis **Apple**.
2. Activez **Enable Sign in with Apple**.
3. Dans **Client IDs**, saisissez : `com.bornesandco.depaneo`
4. Laissez « Secret Key (for OAuth) » vide (inutile pour la connexion dans l'app iPhone), puis **Save**.

Côté Apple, rien à faire à la main : la fabrication EAS (étape 4) active « Sign in with Apple » sur l'identifiant de l'app.

## 2. Google (15 minutes)

1. Ouvrez https://console.cloud.google.com et créez un projet « Dépanlive ».
2. **API et services**, puis **Écran de consentement OAuth** (« Google Auth Platform ») :
   - type **Externe** ; nom de l'app **Dépanlive** ; e-mail d'assistance support@bornesandco.fr ;
   - domaine autorisé : `supabase.co` ;
   - publiez l'app (« Publier l'application ») pour que tout le monde puisse se connecter.
3. **Identifiants**, puis **Créer des identifiants**, puis **ID client OAuth** :
   - type **Application Web**, nom « Dépanlive Supabase » ;
   - **URI de redirection autorisés** : `https://qyzkknmmzbceoglugyck.supabase.co/auth/v1/callback`
   - Créer : Google affiche un **ID client** et un **code secret du client**.
4. Supabase : **Authentication**, puis **Sign In / Providers**, puis **Google** : activez, collez l'ID client et le code secret, **Save**.

## 3. Adresse de retour dans l'app

Supabase : **Authentication**, puis **URL Configuration**, puis **Redirect URLs**, **Add URL** : `depaneo://**`

## 4. Nouvelle app de test (module natif ajouté)

Sur votre ordinateur, dans le dossier `fixo` :

```bash
git pull
npm install
npx eas-cli@latest build --profile preview --platform ios
```

EAS demande de vous connecter à votre compte Apple Developer (saisie dans votre terminal, jamais ailleurs) :
acceptez qu'il mette à jour l'identifiant de l'app et le profil d'installation. Installez ensuite la nouvelle app
depuis le lien EAS. Les mises à jour « preview » de la version 1.1.0 ne vont qu'à cette nouvelle app.

## 5. Révocation Apple à la suppression de compte (exigence App Store)

Quand un client connecté avec Apple supprime son compte, Apple lui demande une dernière confirmation,
puis la fonction `apple-revoke` retire Dépanlive de « Réglages › Identifiant Apple › Se connecter avec Apple ».
Si la fonction n'est pas encore installée, les données sont quand même effacées (seule la révocation manque).

1. **Clé Apple** : https://developer.apple.com/account › Certificates, Identifiers & Profiles › **Keys** › **+**.
   Nom `Dépanlive Sign in`, cochez **Sign in with Apple** › **Configure** › Primary App ID
   `com.bornesandco.depaneo` › Save › Continue › Register › **Download**. Le fichier `AuthKey_XXXXXXXXXX.p8`
   ne se télécharge **qu'une seule fois** : rangez-le en lieu sûr. Notez le **Key ID** (10 caractères).
2. **Fonction** : Supabase › Edge Functions › Deploy a new function › Via Editor, nom exact `apple-revoke`,
   collez le contenu de `supabase/functions/apple-revoke/index.ts`, Deploy (laisser « Verify JWT » activé).
3. **Secrets** (Edge Functions › Secrets) :
   - `APPLE_TEAM_ID` = `SVNLAA29LX`
   - `APPLE_KEY_ID` = le Key ID de l'étape 1
   - `APPLE_CLIENT_ID` = `com.bornesandco.depaneo`
   - `APPLE_PRIVATE_KEY` = tout le contenu du fichier .p8 (ouvrez-le avec le Bloc-notes, copiez tout,
     lignes `-----BEGIN PRIVATE KEY-----` et `-----END PRIVATE KEY-----` comprises).
   Ne jamais envoyer ce fichier ni son contenu par e-mail ou dans une conversation.
4. **Test** : créez un compte avec Apple sur l'iPhone, puis Profil › Supprimer mon compte. Après la
   confirmation Apple, l'app disparaît de Réglages › [votre nom] › Connexion et sécurité › Se connecter avec Apple.

## 6. Mot de passe oublié (connexion par e-mail)

Sur l'écran de connexion par e-mail, le client saisit son adresse et touche « Mot de passe oublié ? ». Il reçoit alors un e-mail avec un lien. Ouvert depuis le même téléphone, ce lien rouvre l'app sur l'écran « Nouveau mot de passe ».

1. **Adresse de retour** : `depaneo://**` doit être dans Supabase › Authentication › URL Configuration › Redirect URLs. C'est déjà fait pour Google.
2. **Texte de l'e-mail en français** : Supabase › Authentication › Email Templates › **Reset Password**.
   - Sujet : `Dépanlive : choisissez un nouveau mot de passe`
   - Corps :
     ```html
     <h2>Nouveau mot de passe</h2>
     <p>Vous avez demandé à changer le mot de passe de votre compte Dépanlive.</p>
     <p><a href="{{ .ConfirmationURL }}">Choisir un nouveau mot de passe</a></p>
     <p>Ouvrez ce lien depuis le téléphone où l'app Dépanlive est installée. Il est valable 1 heure.</p>
     <p>Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail.</p>
     ```
3. **Limite d'envoi** : le service d'e-mail intégré à Supabase n'envoie que quelques e-mails par heure. Avant la sortie publique, branchez un vrai serveur d'envoi : Supabase › Authentication › **SMTP Settings**, par exemple la messagerie Hostinger de depanlive.fr ou Resend. Ce même serveur enverra aussi les e-mails de confirmation d'inscription.

Disponible à partir de l'app 1.2.0.

## Site public (liens pour Google, Apple et Google Play)

- Accueil : https://depanlive.fr
- Confidentialité : https://depanlive.fr/confidentialite.html
- CGU : https://depanlive.fr/cgu.html
- Mentions légales : https://depanlive.fr/mentions-legales.html
- Suppression de compte (Google Play) : https://depanlive.fr/suppression-compte.html

Google Auth Platform › Branding : page d'accueil, règles de confidentialité et conditions d'utilisation = les 3 premiers liens ; domaine autorisé `depanlive.fr` en plus de `qyzkknmmzbceoglugyck.supabase.co`. Le site est généré depuis `src/legal.ts` (`scripts/make-site.mjs`).

## À savoir

- Le nom n'est transmis par Apple qu'à la toute première connexion ; l'app l'enregistre dans le profil.
- Apple peut donner une adresse relais (`…@privaterelay.appleid.com`) : les e-mails y sont bien transmis.
- Les anciens comptes de démonstration `demo-…@depaneo-demo.fr` peuvent être supprimés
  (Authentication, puis Users, rechercher « depaneo-demo »).
