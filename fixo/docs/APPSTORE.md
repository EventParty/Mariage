# Publier Dépanlive sur l'App Store

Ordre : **A → B → C** (toi, ~30 min au total), puis je fabrique et j'envoie (D), puis tu remplis la fiche avec les textes ci-dessous (E) et tu cliques « Soumettre ».

Identifiants : bundle `com.bornesandco.depaneo` · nom affiché « Dépanlive » · version 1.2.0 · équipe Apple EVENT PARTY.

---

## A. Créer la fiche de l'app (toi, 5 min)

1. https://appstoreconnect.apple.com → **Apps** → bouton **+** → **Nouvelle app**.
2. Plateforme : **iOS**.
3. Nom : **Dépanlive** (si Apple refuse le nom, essaie « Dépanlive : dépannage visio »).
4. Langue principale : **Français (France)**.
5. Identifiant de lot (bundle ID) : choisis **com.bornesandco.depaneo** dans la liste.
6. SKU : `depanlive-ios` (référence interne, invisible).
7. Accès utilisateur : **Accès complet**.
8. Une fois créée : page de l'app → **Informations sur l'app** → note le numéro **Apple ID** (10 chiffres, ex. 6741234567) et **envoie-le-moi** (ce n'est pas un secret).

## B. Clé API App Store Connect (toi, 5 min) — ne jamais l'envoyer dans le chat

Elle permet à Expo d'envoyer l'app sans ton mot de passe Apple.

1. App Store Connect → **Utilisateurs et accès** → onglet **Intégrations** → **App Store Connect API** → **Clés d'équipe** → **+**.
2. Nom : `Expo EAS` · Accès : **Gestionnaire d'apps** (App Manager) → **Générer**.
3. **Télécharge** le fichier `AuthKey_XXXX.p8` (téléchargeable **une seule fois**, garde-le en lieu sûr). Note l'**ID de la clé** et l'**ID de l'émetteur** (Issuer ID, en haut de la page).
4. https://expo.dev → ton compte → projet **depaneo** → **Credentials** → **iOS** → `com.bornesandco.depaneo` → **App Store Connect API Key** → **Add** : dépose le `.p8`, colle l'ID de la clé et l'Issuer ID.
5. Dis-moi « clé ajoutée ».

## C. Captures d'écran (toi, 10 min)

Apple exige des captures d'iPhone grand écran (6,9" ou 6,5"). Le plus simple : prends-les **sur ton iPhone** avec l'app de test (bouton latéral + volume haut), mode clair, batterie pleine si possible, puis envoie-les par mail à support@depanlive.fr. Je les mets en page au bon format avec un titre au-dessus.

Les 6 écrans à capturer :
1. **Accueil** (« Quel est le problème ? » avec les catégories).
2. **Choix du problème** (une catégorie ouverte, ex. Électricité, avec les symptômes).
3. **Paiement** (récapitulatif avec la fourchette de prix, avant de payer — n'appuie pas sur Payer).
4. **Visio** en cours (sur tes 2 iPhone, avec une annotation orange si possible).
5. **Compte rendu** reçu par le client (diagnostic + bouton PDF).
6. **Côté artisan** : tableau de bord ou nouvelle demande.

Titres que je mettrai au-dessus :
1. Une panne ? Un artisan en visio
2. Décrivez votre problème en 3 touches
3. Prix affiché avant de payer
4. Il vous guide en direct, geste par geste
5. Compte rendu et facture dans l'app
6. Artisans : dépannez à distance

## D. Fabrication et envoi (moi)

Dès que j'ai l'Apple ID (A) et la clé (B) :
1. `eas build --platform ios --profile production` (version App Store, ~20 min).
2. `eas submit --platform ios` → l'app arrive dans **TestFlight** (traitement Apple ~15-30 min).
3. Tu peux l'installer depuis TestFlight sur tes iPhone pour une dernière vérification.

Mises à jour ensuite : les correctifs JavaScript passent toujours par mise à jour OTA (canal `production`, sans repasser par Apple) ; une nouvelle version native repasse par D.

## E. Textes de la fiche (à copier-coller)

**Sous-titre** (30 car.) :
> Un artisan vous guide en visio

**Texte promotionnel** (modifiable sans validation) :
> Une panne à la maison ? Un artisan vérifié vous guide en visio en quelques minutes, sans déplacement. Prix affiché avant de payer.

**Description** :
> Une panne d'électricité, une fuite, la chaudière qui se met en sécurité, le lave-linge qui ne vidange plus ? Avec Dépanlive, un artisan vérifié vous guide en visio, depuis votre téléphone, sans attendre qu'il se déplace.
>
> COMMENT ÇA MARCHE
> 1. Vous choisissez votre panne et ajoutez une photo si vous voulez.
> 2. Vous voyez le prix de la visio avant de payer.
> 3. Un artisan accepte votre demande et vous appelle en visio : il voit ce que vous filmez et vous montre quoi faire, en entourant directement sur votre écran.
> 4. Vous recevez un compte rendu dans l'app et votre facture par e-mail.
>
> Beaucoup de pannes se règlent en quelques minutes : un disjoncteur à remettre, un appareil à débrancher, une chaudière à remettre en pression. Si une intervention sur place est nécessaire, l'artisan peut vous envoyer un devis ; si vous le signez, la visio vous est remboursée.
>
> DES ARTISANS VÉRIFIÉS
> Électriciens, plombiers, chauffagistes, serruriers, dépanneurs : les professionnels sont contrôlés (SIRET et assurance responsabilité civile professionnelle) et portent le badge « Pro vérifié ». Des particuliers bricoleurs peuvent aussi vous aider pour les petits travaux, et sont clairement signalés. Les domaines à risque (électricité, chauffage, VMC, bornes de recharge) sont réservés aux pros vérifiés.
>
> UN PRIX CLAIR
> Chaque artisan fixe le prix de sa visio, affiché avant de payer. Votre carte est autorisée au moment de la demande, mais vous n'êtes débité qu'après l'appel. Rien n'est débité si aucun artisan ne prend votre demande. Paiement sécurisé par carte ou Apple Pay.
>
> VOTRE SÉCURITÉ D'ABORD
> Odeur de brûlé, fumée, odeur de gaz : l'app vous indique les bons réflexes et les numéros d'urgence, sans visio ni paiement.
>
> VOUS ÊTES ARTISAN ?
> Inscrivez-vous dans l'app, recevez des demandes de votre secteur, dépannez à distance au tarif que vous fixez et envoyez vos devis en un clic.
>
> Domaines : électricité, plomberie, chauffage, électroménager, VMC, bornes de recharge, serrurerie, bricolage.

**Mots-clés** (100 car. max, sans espaces après les virgules ; « artisan » et « visio » sont déjà dans le sous-titre) :
> dépannage,électricien,plombier,panne,disjoncteur,fuite,chaudière,serrurier,VMC,borne,devis

**URL d'assistance** : https://depanlive.fr
**URL marketing** : https://depanlive.fr
**URL de la politique de confidentialité** : https://depanlive.fr/confidentialite.html
**Copyright** : 2026 EVENT PARTY
**Catégorie** : principale **Style de vie**, secondaire **Utilitaires**
**Classification par âge** : répondre « Non / Aucun » partout → 4+ (pas de contenu sensible ; la visio est un échange privé entre un client et un professionnel).
**Prix** : Gratuit (le paiement de la visio passe par Stripe : service réalisé par une personne en temps réel, autorisé hors achat intégré par la règle 3.1.3(d) d'Apple).

### Confidentialité de l'app (questionnaire « App Privacy »)

« Collectez-vous des données ? » → **Oui**. Pour chaque type : **lié à l'identité de l'utilisateur : oui**, **utilisé pour le suivi (tracking) : non**, finalité **Fonctionnalité de l'app**.

| Type Apple | Ce que c'est chez nous |
|---|---|
| Coordonnées → Nom | nom du compte |
| Coordonnées → Adresse e-mail | connexion, factures |
| Coordonnées → Numéro de téléphone | rappel par l'artisan si la visio coupe |
| Coordonnées → Adresse physique | adresse du logement (devis, facture) |
| Informations financières → Infos de paiement | **Non** (la carte est saisie chez Stripe, jamais chez nous) |
| Contenu utilisateur → Photos ou vidéos | photos de la panne, captures pendant la visio (purgées après 90 jours) |
| Contenu utilisateur → Autre contenu | description de la panne, signalements, avis |
| Identifiants → ID utilisateur | identifiant du compte |
| Identifiants → ID de l'appareil | jeton de notification push |
| Achats → Historique d'achats | demandes payées et factures |

Pas de localisation GPS, pas de contacts, pas de données de santé, pas d'analyse publicitaire, pas de suivi.

### Informations pour la vérification d'Apple (App Review)

Comptes de démonstration : je les crée avant l'envoi (un compte client, un compte artisan), et je te donne les identifiants à coller dans « Informations de connexion ».

Notes pour le vérificateur (en anglais, Apple lit l'anglais) :
> Dépanlive connects a customer with a verified tradesperson (electrician, plumber…) for a live video call to troubleshoot a home problem.
>
> Demo customer account: [e-mail] / [mot de passe]. Demo tradesperson account: [e-mail] / [mot de passe].
> Full flow: with the customer account, pick a category and a problem, pay, and wait for a tradesperson. On a second device, sign in with the tradesperson account and accept the request to start the video call. A screen recording of the full flow is available here: [lien vidéo].
>
> Payment: the video call is a real-time, person-to-person service provided by an independent professional, so it is paid with Stripe (guideline 3.1.3(d)), not In-App Purchase. The card is only authorized when the request is created and charged after the call.
>
> Account deletion: Profile → "Supprimer mon compte". Sign in with Apple is offered next to Google and e-mail.
> Camera and microphone are used only during the video call; photos are used to describe the problem.

## Avant de cliquer « Soumettre pour vérification »

- [ ] Paiement Stripe passé **en mode réel** (côté serveur seulement, pas besoin de refabriquer l'app) — ou décider de soumettre en mode test et basculer avant la sortie publique (choisir « Publier manuellement » dans la fiche).
- [ ] **Médiateur de la consommation** désigné (obligation légale avant de vendre à des particuliers) → mettre à jour les CGU.
- [ ] Au moins un artisan vérifié disponible pour le jour de la sortie.
- [ ] Vidéo de démonstration (enregistrement d'écran de tes 2 iPhone pendant une visio) pour les notes d'Apple.
