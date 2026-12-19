# Paiement Stripe : mise en place

Le prix des visios est encaissé par Stripe sur le compte de Bornes&Co.

**Chaque intervenant fixe son tarif**, entre **15 € et 60 €** TTC, dans son profil (champ « Tarif de la visio »). Le client paie avant de savoir quel intervenant prendra sa demande. Il voit donc la fourchette des tarifs du domaine, par exemple « 20 à 35 € ». L'empreinte est faite sur le tarif le plus haut, puis seul le tarif de l'intervenant qui prend la demande est débité. Ce tarif est figé au moment où l'intervenant accepte la demande.

Pour changer les limites, il y a 3 endroits à modifier ensemble :
- la contrainte `profiles_visio_price_cents_check` du script 13 ;
- `PRICE_MIN` et `PRICE_MAX` dans `src/data.ts` ;
- les mêmes constantes dans `src/legal.ts`.

1. **Au paiement**, une empreinte bancaire est faite sur le tarif le plus haut du domaine (carte, Apple Pay ou Google Pay). Rien n'est encore débité.
2. **Après la visio**, le serveur débite le tarif de l'intervenant, sans jamais dépasser l'empreinte. Le reste est libéré. Il le fait dès que l'une de ces conditions est remplie :
   - l'intervenant répond « L'appel a abouti » ;
   - le compte rendu est écrit ;
   - le client confirme que son problème est réglé ;
   - au plus tard 24 h après l'appel.
3. **Si la visio n'a pas lieu** (demande annulée, personne n'a répondu, demande remboursée), l'empreinte est libérée. Il n'y a ni frais ni ligne sur le relevé du client.
4. **Après un débit**, si la visio est remboursée (par l'administrateur ou l'intervenant) ou si le client signe le devis, Stripe rembourse automatiquement.
5. **Devis demandé** : le serveur attend jusqu'à 6 jours avant de débiter. Si le devis est signé entre-temps, l'empreinte est simplement libérée. Une empreinte expire au bout de 7 jours.

C'est la base qui décide, avec `claim_payment_actions()` du script SQL 13. La fonction `stripe` exécute chez Stripe :
- dès qu'une demande change de statut ;
- dès qu'un compte rendu est écrit ;
- toutes les 30 min.

On commence en **mode test** : de fausses cartes, aucun vrai argent.

## 1. Créer le compte Stripe (10 min)

1. https://dashboard.stripe.com/register : e-mail, nom, mot de passe, pays **France**.
2. Le tableau de bord s'ouvre en **mode test**. Le bouton « Mode test » doit être activé en haut à droite.
3. L'activation du compte vient plus tard, pour encaisser pour de vrai : SIRET de Bornes&Co, IBAN et pièce d'identité. Elle n'est pas nécessaire pour les tests.

## 2. Clés de test

Allez dans **Développeurs**, puis **Clés API**, toujours en mode test :
- **Clé publiable** : `pk_test_…`. Elle est publique, vous pouvez me l'envoyer.
- **Clé secrète** : `sk_test_…`, révélée par « Révéler la clé ». **Ne l'envoyez jamais**, ni dans une conversation ni dans une capture d'écran.

## 3. Supabase

1. Allez dans **Database**, puis **Extensions**, et activez **pg_cron** et **pg_net** s'ils ne le sont pas déjà.
2. Ouvrez le **SQL Editor** et collez `docs/supabase-a-coller/script-13-20261219000000_stripe.sql`, puis cliquez sur **Run**.
3. Allez dans **Edge Functions**, puis **Deploy a new function**, puis **Via Editor**.
   - Nom exact : `stripe`.
   - Collez `docs/supabase-a-coller/fonction-stripe.ts`, puis cliquez sur **Deploy**.
   - Dans les réglages de la fonction, **désactivez « Verify JWT »**. Stripe et la base l'appellent sans session. Les actions de l'app vérifient la session elles-mêmes.
4. Allez dans **Edge Functions**, puis **Secrets**, et ajoutez :
   - `STRIPE_SECRET_KEY` = la clé `sk_test_…` ;
   - `STRIPE_PUBLISHABLE_KEY` = la clé `pk_test_…`.

## 4. Webhook Stripe

Le webhook sert de filet si l'app est fermée juste après le paiement.

1. Dans Stripe, allez dans **Développeurs**, puis **Webhooks** (ou **Destinations d'événements**), puis **Ajouter une destination**.
2. URL : `https://qyzkknmmzbceoglugyck.supabase.co/functions/v1/stripe`
3. Choisissez ces 4 événements :
   - `payment_intent.amount_capturable_updated`
   - `payment_intent.succeeded`
   - `payment_intent.canceled`
   - `charge.refunded`
4. Enregistrez, puis copiez la **clé secrète de signature** `whsec_…`. Dans Supabase, ajoutez le secret `STRIPE_WEBHOOK_SECRET` avec cette valeur.

## 5. Apple Pay (15 min)

1. **Apple** : allez sur https://developer.apple.com/account, puis **Certificates, Identifiers & Profiles**, puis **Identifiers**, puis **+**.
   - Choisissez **Merchant IDs**.
   - Description : `Depanlive`.
   - Identifier : `merchant.com.bornesandco.depanlive`.
   - Cliquez sur **Register**.
2. **Stripe** : allez dans **Paramètres**, puis **Moyens de paiement**, puis **Apple Pay**.
   - Ouvrez l'onglet **Certificats iOS** et cliquez sur **Ajouter une application**.
   - **Téléchargez le fichier CSR** proposé par Stripe.
3. **Apple** : ouvrez **Identifiers**, filtrez sur **Merchant IDs**, puis cliquez sur `merchant.com.bornesandco.depanlive`.
   - Dans **Apple Pay Payment Processing Certificate**, cliquez sur **Create Certificate**.
   - Si Apple demande si le traitement se fait en Chine, répondez « No ».
   - Envoyez le fichier CSR de Stripe, puis **téléchargez** `apple_pay.cer`.
4. **Stripe** : envoyez `apple_pay.cer` dans la fenêtre restée ouverte.

## 6. Nouvelle app de test (version 1.2.0)

Le module de paiement est natif, il faut donc refabriquer l'app. Dans PowerShell :

```
cd C:\Users\Alex\Documents\Mariage-depanlive\fixo
git pull
npm install
npx eas-cli@latest build --profile preview --platform ios
```

- Quand EAS demande de mettre à jour les capacités, acceptez : Apple Pay est ajouté avec l'identifiant marchand.
- Installez l'app depuis le lien EAS.
- Les mises à jour « preview » de la version 1.2.0 ne vont qu'à cette nouvelle app.

## 7. Tester (mode test)

- **Carte qui marche** : `4242 4242 4242 4242`, n'importe quelle date future, n'importe quel CVC.
- **Carte avec validation 3D Secure** : `4000 0027 6000 3184`.
- **Carte refusée** : `4000 0000 0000 0002`.
- **Apple Pay** : en mode test, votre vraie carte du Wallet peut servir. Stripe la remplace par une carte de test et **rien n'est débité**.

Ce que vous devez voir dans Stripe, menu **Paiements** :
- **Non capturé** après le paiement dans l'app ;
- **Réussi** une fois le compte rendu écrit ;
- **Annulé** si la demande est annulée avant la visio ;
- **Remboursé** si vous remboursez la visio.

## 8. Passer en réel (plus tard)

1. Activez le compte Stripe : SIRET, IBAN de Bornes&Co, pièce d'identité.
2. Refaites les étapes 2, 4 et 5 en **mode production**. Les clés deviennent `pk_live_…` et `sk_live_…`, avec un nouveau webhook.
3. Remplacez les 3 secrets dans Supabase. Aucune nouvelle app n'est nécessaire : l'app reçoit la clé publiable du serveur.
4. Prérequis avant d'encaisser :
   - désigner le médiateur de la consommation ;
   - faire relire les CGV ;
   - pour payer d'autres intervenants, passer à Stripe Connect et faire valider le montage par le comptable, notamment pour les particuliers et les obligations DAC7.

## À savoir

- Le paiement simulé ne marche plus que pour l'administrateur, dans Expo Go. Pour un client, il est refusé par la base.
- Les montants sont calculés par le serveur et l'app ne peut pas les modifier : `max_visio_price_cents(domaine)` pour l'empreinte, et `requests.price_cents` (figé à l'acceptation) pour le débit.
- Les erreurs Stripe sont enregistrées dans `payments.stripe_error`, et la synchronisation réessaie toutes les 30 min.
- Frais Stripe en France : environ 1,5 % + 0,25 € par carte européenne, soit environ 0,63 € sur 25 €. Une empreinte libérée ne coûte rien.
