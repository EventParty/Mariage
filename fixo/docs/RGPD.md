# RGPD et obligations légales — Dépanvisio

> Ce document et les textes de l'app (`src/legal.ts`) sont des **brouillons**. Ils doivent être validés par un juriste avant le lancement auprès de vrais clients, comme le prévoit le cahier des charges (section 8).

## 1. Ce que fait l'app

| Exigence | Où |
|---|---|
| Mentions légales, politique de confidentialité, CGU/CGV | `src/legal.ts`, affichées par `src/screens/legal.tsx` : liens en bas de l'accueil et de l'écran de connexion, dans « Mon profil » et sur l'écran de paiement (CGV). |
| Consentement explicite à l'inscription (case non cochée par défaut) | `src/screens/auth.tsx`. La version et la date sont enregistrées **côté serveur** (`profiles.terms_version`, `terms_accepted_at`) et ne peuvent pas être modifiées par l'utilisateur. |
| Nouvelle version des conditions | Changer `LEGAL_VERSION` dans `src/legal.ts` : chaque utilisateur devra accepter à nouveau au lancement de l'app (`TermsGate`). |
| Acceptation des règles de sécurité et renonciation au droit de rétractation | Écran de paiement (C7), à chaque demande. |
| Droit d'accès et de portabilité | « Mon profil », puis « Télécharger mes données » : export JSON partagé avec la feuille de partage du téléphone. |
| Droit de rectification | « Mon profil », puis « Enregistrer ». |
| Droit à l'effacement | « Mon profil », puis « Supprimer mon compte » : photos effacées, puis compte supprimé avec toutes ses données (RPC `delete_my_account`). Le compte expert est exclu. Apple exige aussi cette suppression depuis l'app. |
| Durées de conservation | Edge Function `purge-data`, chaque nuit : photos effacées après **90 jours**, comptes clients inactifs depuis **3 ans** supprimés. |
| Pas d'enregistrement vidéo | LiveKit : aucun enregistrement activé, le flux passe en direct. |
| Pas de traceurs | Aucun cookie, aucune publicité, aucune mesure d'audience : **pas de bandeau de consentement nécessaire**. |
| Sécurité | HTTPS, mots de passe chiffrés (Supabase Auth), RLS testée (203 tests, `supabase/tests/`), photos dans un bucket privé avec liens temporaires d'une heure. |

## 2. Mise en place côté Supabase

1. **SQL Editor** : exécute `supabase/migrations/20261201000000_rgpd.sql` (consentement et suppression de compte).
2. **Edge Functions**, puis **Deploy a new function**, puis **Via Editor** :
   - nomme-la `purge-data` et colle `supabase/functions/purge-data/index.ts` ;
   - dans les réglages de la fonction, **désactive « Verify JWT »** : elle est protégée par son propre secret ;
   - dans **Edge Functions**, puis **Secrets**, ajoute `PURGE_SECRET` : une longue chaîne aléatoire, par exemple un mot de passe de 40 caractères généré par ton gestionnaire.
3. **Planifier la purge chaque nuit à 3 h 17** :
   - Dans **Database**, puis **Extensions**, active `pg_cron` et `pg_net`.
   - Dans **SQL Editor**, exécute la requête suivante en remplaçant `TON_SECRET` :

   ```sql
   select cron.schedule(
     'depaneo-purge-data',
     '17 3 * * *',
     $$ select net.http_post(
          url := 'https://qyzkknmmzbceoglugyck.supabase.co/functions/v1/purge-data',
          headers := '{"Content-Type": "application/json", "x-purge-secret": "TON_SECRET"}'::jsonb,
          body := '{}'::jsonb
        ) $$
   );
   ```

4. **Vérifier la région** du projet dans **Project Settings**, puis **General**. Elle doit être dans l'UE, idéalement Paris (eu-west-3). Ce qui est écrit dans les mentions légales doit correspondre.

## 3. Registre des traitements (art. 30 RGPD) — brouillon

| Traitement | Finalité | Base légale | Personnes | Données | Destinataires | Durée | Transferts hors UE |
|---|---|---|---|---|---|---|---|
| Comptes | Accès au service | Contrat | Clients, expert | Nom, e-mail (ou adresse relais Apple), mot de passe chiffré ou connexion Apple / Google, téléphone, adresse, type de logement | Bornes&Co, Supabase | Durée du compte, puis suppression après 3 ans d'inactivité | Supabase Inc. (siège à Singapour/États-Unis) : données hébergées dans l'UE, accès support encadré par des clauses contractuelles types |
| Demandes de dépannage | Diagnostic | Contrat | Clients | Catégorie, symptôme, précisions, texte, photos (jusqu'à 3), photos prises pendant la visio à la demande de l'artisan, créneau | Expert, Supabase | Photos 90 jours ; demande : durée du compte | Idem |
| Visioconférence | Diagnostic à distance | Contrat | Clients, expert | Flux audio et vidéo **non enregistré**, horaires, durée | LiveKit | Flux : aucune conservation ; horaires : durée du compte | LiveKit Inc. (États-Unis) : Data Privacy Framework ou clauses contractuelles types, à vérifier dans son DPA |
| Comptes rendus et devis | Suite du diagnostic | Contrat ; obligation légale pour les devis signés | Clients | Diagnostic, conseils, urgence, devis | Client, expert | Durée du compte ; devis signés 10 ans (comptabilité) | — |
| Paiements | Encaissement et remboursement | Contrat et obligation légale | Clients | Montant, statut, identifiant de paiement (jamais la carte) | Prestataire de paiement (Stripe, à venir) | 10 ans | Stripe : Data Privacy Framework |
| Vérification des artisans | Sécurité des clients (catégories à risque réservées aux pros assurés) | Contrat ; intérêt légitime | Artisans candidats | Nom, téléphone, SIRET, entreprise, code d'activité, métier, assureur, date de fin et photo de l'attestation RC Pro | Administrateur Dépanvisio, Supabase ; SIRET vérifié via l'API publique de l'État (recherche-entreprises.api.gouv.fr) | Durée du compte artisan ; candidature refusée : à purger après 6 mois (à automatiser) | Idem Supabase |
| Signalements après la visio | Traitement des réclamations, qualité du service | Contrat ; intérêt légitime | Clients | Réponse « problème réglé », motif, message, réponse de Dépanvisio, décision (remboursement) | Administrateur Dépanvisio, Supabase (pas l'artisan) | Durée du compte ; preuve d'un remboursement : 10 ans avec le paiement | Idem Supabase |
| Avis | Qualité du service | Intérêt légitime | Clients | Note, commentaire | Expert | Durée du compte | — |
| Notifications push | Prévenir l'intervenant d'une nouvelle demande, le client du début de la visio | Contrat (autorisation du téléphone requise) | Clients, intervenants | Jeton technique du téléphone, plateforme ; messages sans nom ni adresse du client | Expo (service push), Apple / Google | Jusqu'à la déconnexion ou la désinstallation ; file d'envoi 30 jours | États-Unis : Data Privacy Framework |
| Mises à jour de l'app | Fonctionnement technique | Intérêt légitime | Tous | Données techniques de l'appareil (aucune donnée de compte) | Expo (650 Industries) | Selon Expo | États-Unis : Data Privacy Framework |

Responsable du traitement : EVENT PARTY (marques Mariage Party et Dépanvisio), SARL au capital de 1 €, RCS Nantes 914 026 430 (SIRET 914 026 430 00019, TVA FR76 914 026 430), 27 rue de la Rigaudière, 44640 Saint-Jean-de-Boiseau, responsable de la publication Alexandre Lemerle, contact support@bornesandco.fr. Infos dans `src/legal.ts` (`COMPANY`).

## 4. À faire avant le lancement (non technique)

- [ ] **Compléter `COMPANY`** dans `src/legal.ts` : éditeur repris de mariageparty.com (EVENT PARTY, SARL, SIRET, RCS, TVA, adresse, responsable de la publication). Reste à renseigner le **médiateur**. Assureur RC Pro d'EVENT PARTY : facultatif (`COMPANY.insurer = null` → pas de mention) mais conseillé.
- [ ] **Faire relire** les clauses de responsabilité (« Rôle de Dépanvisio », « Responsabilité », « Engagements des intervenants ») : opposables aux intervenants, limitées face aux consommateurs (clauses abusives, art. R.212-1). Le modèle « Dépanvisio encaisse pour le compte de l'intervenant » devra être aligné avec Stripe Connect.
- [ ] **Faire relire** les mentions légales, la politique de confidentialité et les CGU/CGV par un juriste, en particulier la renonciation au droit de rétractation (art. L.221-28) et les remboursements.
- [ ] **Adhérer à un médiateur de la consommation** (obligatoire pour la vente aux particuliers) et l'indiquer.
- [ ] **Accepter les accords de traitement (DPA)** des sous-traitants : Supabase (dashboard, puis Legal Documents), LiveKit, Expo et, plus tard, Stripe.
- [ ] **Remplacer le faux avis** de la page d'accueil (« Sophie, Lyon ») par de vrais avis, ou le retirer. Un avis fictif présenté comme réel est une pratique commerciale trompeuse.
- [ ] **Pièces comptables** : avec Stripe, conserver paiements et devis signés pendant 10 ans dans une archive, **avant** la suppression d'un compte. Aujourd'hui, la suppression les efface aussi, ce qui ne pose pas de problème tant qu'il n'y a pas de vrais paiements.
- [ ] **Formulaires des stores** : renseigner les « App Privacy » d'Apple et la « Data safety » de Google Play à partir du registre ci-dessus. Il faut aussi une **URL publique** de la politique de confidentialité, par exemple sur bornesandco.fr.
- [ ] **Comptes de démonstration** : la connexion simulée est remplacée par la vraie (Apple / Google, v1.1.0). Supprimer les anciens comptes `demo-…@depaneo-demo.fr` (Authentication > Users, filtrer « depaneo-demo »).
- [ ] **Sign in with Apple** : révoquer le jeton Apple à la suppression du compte (exigence App Store).
- [ ] **« Me prévenir » (plomberie, chauffage)** : l'e-mail est seulement gardé sur le téléphone (AsyncStorage). Avant d'en faire une vraie liste d'attente, ajouter la finalité au registre et à la politique de confidentialité.
- [ ] **Coordonnées client** : masquées à l'affichage avant acceptation ; ajouter un masquage côté serveur (vue dédiée) avant le lancement.
- [ ] **Demandes « Dépanvisio Pro »** (structure, nom, e-mail, téléphone) : aujourd'hui gardées sur le téléphone. Avant de les envoyer à un outil commercial, ajouter le traitement « prospection B2B » au registre et à la politique de confidentialité.
- [ ] **Avis Google** : ne pas réserver la sollicitation aux clients satisfaits (règles Google sur le « review gating » ; réglage `GOOGLE_REVIEW_ONLY_5_STARS` dans `src/config.ts`).
- [ ] **Procédure en cas de violation de données** : notification à la CNIL sous 72 h, et information des personnes si le risque est élevé.
