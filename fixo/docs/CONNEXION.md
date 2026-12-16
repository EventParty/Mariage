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

1. Ouvrez https://console.cloud.google.com et créez un projet « Dépanvisio ».
2. **API et services**, puis **Écran de consentement OAuth** (« Google Auth Platform ») :
   - type **Externe** ; nom de l'app **Dépanvisio** ; e-mail d'assistance support@bornesandco.fr ;
   - domaine autorisé : `supabase.co` ;
   - publiez l'app (« Publier l'application ») pour que tout le monde puisse se connecter.
3. **Identifiants**, puis **Créer des identifiants**, puis **ID client OAuth** :
   - type **Application Web**, nom « Dépanvisio Supabase » ;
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

## Site public (liens pour Google, Apple et Google Play)

- Accueil : https://depaneo.expo.app
- Confidentialité : https://depaneo.expo.app/confidentialite.html
- CGU : https://depaneo.expo.app/cgu.html
- Mentions légales : https://depaneo.expo.app/mentions-legales.html
- Suppression de compte (Google Play) : https://depaneo.expo.app/suppression-compte.html

Google Auth Platform › Branding : page d'accueil, règles de confidentialité et conditions d'utilisation = les 3 premiers liens ; domaine autorisé `depaneo.expo.app` en plus de `qyzkknmmzbceoglugyck.supabase.co`. Le site est généré depuis `src/legal.ts` (`scripts/make-site.mjs`).

## À savoir

- Le nom n'est transmis par Apple qu'à la toute première connexion ; l'app l'enregistre dans le profil.
- Apple peut donner une adresse relais (`…@privaterelay.appleid.com`) : les e-mails y sont bien transmis.
- Avant la publication sur l'App Store : la suppression de compte devra aussi révoquer le jeton Apple
  (exigence Apple pour les comptes « Sign in with Apple »). À faire avec la mise en production.
- Les anciens comptes de démonstration `demo-…@depaneo-demo.fr` peuvent être supprimés
  (Authentication, puis Users, rechercher « depaneo-demo »).
