# Base de données Supabase — Dépanlive

Le schéma complet est dans `migrations/20261130000000_init.sql` :

- 7 tables : `profiles`, `requests`, `calls`, `reports`, `quotes`, `payments`, `ratings`, plus la vue `expert_ratings` (note moyenne) ;
- sécurité RLS par rôle client / expert ;
- bucket privé `request-photos` pour les photos ;
- temps réel sur `requests`.

## Installer (10 minutes, depuis ton PC)

1. **Créer le projet**
   - Va sur https://supabase.com/dashboard, puis **New project**.
   - Nom : `depaneo` (ton projet existant s'appelle AlloFix : inutile de le recréer). Région : **Paris (eu-west-3)**, pour le RGPD.
   - Choisis un mot de passe de base de données et garde-le de côté.
2. **Lancer le script**
   - Ouvre **SQL Editor**, puis **New query**.
   - Colle tout le contenu de `migrations/20261130000000_init.sql` et clique sur **Run**.
   - Le résultat attendu est « Success. No rows returned ».
3. **Lancer le 2ᵉ script**
   - Dans **SQL Editor**, ouvre une nouvelle requête.
   - Colle `migrations/20261130010000_prototype.sql`, puis clique sur **Run**.
   - Il ajoute le paiement simulé (`simulate_payment`), le devis en un clic (`request_quote`) et le bucket public `avatars`.
4. **Lancer le 3ᵉ script (RGPD)** : `migrations/20261201000000_rgpd.sql` (consentement, suppression de compte). Voir aussi `docs/RGPD.md` pour la purge automatique.
5. **Lancer le 4ᵉ script** : `migrations/20261203000000_public_expert.sql` (profil public de l'artisan, lisible sans connexion : sans lui, un visiteur ne voit pas la carte de l'artisan sur l'accueil).
6. **Lancer le 5ᵉ script** : `migrations/20261204000000_call_outcome.sql` (issue de l'appel : abouti / coupé → rappel, créneau, remboursement). Facultatif : sans lui, l'app fonctionne mais n'enregistre pas l'issue.
7. **Lancer le 6ᵉ script** : `migrations/20261205000000_pro_verification.sql` (vérification des artisans : candidature avec SIRET et attestation RC Pro, validation par un administrateur, badge « Pro vérifié »). Les experts déjà en place deviennent administrateurs et ont 30 jours pour envoyer leur attestation depuis l'app.
8. **Lancer le 7ᵉ script** : `migrations/20261206000000_issues.sql` (après la visio : « Votre problème est-il réglé ? » et « Signaler un problème », traités par l'administrateur). Sans lui, ces deux éléments n'apparaissent pas.
9. **Lancer le 8ᵉ script** : `migrations/20261207000000_providers.sql` (plomberie, menuiserie, bricolage, électroménager ; inscription des particuliers bricoleurs ; chaque intervenant ne voit que les demandes libres de ses compétences, puis celles qu'il a prises ; téléphone, e-mail et adresse du client dans `request_contacts`, lisibles seulement après acceptation). **Ensuite, redéployer la fonction `livekit-token`** (`docs/supabase-a-coller/fonction-livekit-token.ts`) : seul l'intervenant de la demande entre dans la visio.
10. **Lancer le 9ᵉ script** : `migrations/20261208000000_push.sql` (notifications push : jetons des téléphones, file d'envoi, déclencheur sur `requests` qui réveille la fonction `notify` via pg_net ; intervenant validé = disponible d'office). **Ensuite, créer la fonction `notify`** (`docs/supabase-a-coller/fonction-notify.ts`) avec **« Verify JWT » désactivé** (elle ne fait que vider la file : aucun secret). pg_net doit être activé (Database > Extensions).
11. **Lancer le 10ᵉ script** : `migrations/20261209000000_waiting_fallback.sql` (salle d'attente : personne n'a répondu au bout de 5 min → le client transforme sa demande en créneau sans repayer, RPC `reschedule_waiting_request`).
12. **Lancer le 11ᵉ script** : `migrations/20261210000000_rc_pro_later.sql` (un artisan peut s'inscrire sans attestation RC Pro : validé sans badge, domaines sans risque ; badge après envoi de l'attestation).
13. **Lancer le 12ᵉ script** (facultatif) : `migrations/20261216000000_rename.sql` (nouveau nom Dépanlive : titre de la notification « X vous attend » = « Votre visio est prête »).
14. **Lancer le 13ᵉ script** : `migrations/20261219000000_stripe.sql` (vrai paiement Stripe : empreinte, débit après la visio, remboursements ; le paiement simulé devient réservé à l'administrateur). Activer d'abord **pg_cron** et **pg_net** (Database > Extensions). Ensuite, créer la fonction `stripe` (`docs/supabase-a-coller/fonction-stripe.ts`, « Verify JWT » désactivé). Guide complet : `docs/PAIEMENT.md`.
15. **Lancer le 14ᵉ script** : `migrations/20261220000000_invoices.sql` (factures et avoirs automatiques après le débit ou le remboursement, PDF dans le bucket privé `invoices`, envoi par e-mail depuis la fonction `stripe`, secret `SMTP_PASSWORD`). Guide : `docs/FACTURES.md`.
   Puis le **15ᵉ script** : `migrations/20261221000000_invoices_claim.sql` (une facture n'est envoyée qu'une fois, même si deux synchronisations tournent en même temps).
   Puis le **16ᵉ script** : `migrations/20261222000000_provider_billing.sql` (informations de facturation des intervenants, mandat de facturation, relevé mensuel `my_statement`).
   Puis le **17ᵉ script** : `migrations/20261223000000_admin_panel.sql` (fonctions du panel administrateur web, `docs/ADMIN.md`).
   Puis le **18ᵉ script** : `migrations/20261224000000_admin_push.sql` (notifications push à l'administrateur : nouvelle candidature, nouveau signalement).
16. **Créer le compte expert** (pour un nouvel artisan, préférer la candidature dans l'app : Profil, « Vous êtes artisan ? », puis validation par l'administrateur)
   - Dans **Authentication**, puis **Users**, clique sur **Add user**.
   - Saisis l'e-mail d'Alex et un mot de passe, et coche « Auto Confirm User ».
   - De retour dans le **SQL Editor**, exécute la requête suivante :
     ```sql
     update public.profiles
     set role = 'expert', full_name = 'Alex', company = 'Bornes&Co',
         title = 'Électricien IRVE Q1/Q2', categories = '{elec,vmc,borne}',
         zone = 'Lyon et alentours (30 km)', available = true,
         is_admin = true, verified_at = now(), rc_pro_expires_on = current_date + 30  -- script 6 : badge provisoire 30 jours
     where email = 'EMAIL_D_ALEX';
     ```
17. **Récupérer les clés pour l'app**
   - Ouvre **Project Settings**, puis **API**.
   - Copie le **Project URL** et la clé **anon / publishable**. Elles ne sont pas secrètes : la RLS protège les données.
   - Ne mets **jamais** la clé `service_role` dans l'app.

## Règles appliquées (vérifiées par `tests/rls_test.sh`, 79 tests)

| Qui | Peut | Ne peut pas |
|---|---|---|
| Client | Créer et modifier ses demandes tant qu'elles sont en brouillon, les annuler avant la visio, lire ses comptes rendus, devis et paiements, signer un devis (`sign_quote`), noter une visio terminée, déposer des photos dans son dossier | Voir les données d'un autre client, changer son rôle, faire avancer le statut, modifier un devis, écrire un paiement |
| Expert | Voir et traiter toutes les demandes (MVP : un seul expert), lire le profil de ses clients et leurs photos, écrire appels, comptes rendus et devis | Écrire un paiement |
| Serveur (`service_role`, Edge Functions / webhooks Stripe) | Tout : passer une demande en `payee` / `en_attente` après l'empreinte, écrire les paiements, rembourser | — |

**Statuts d'une demande** :
- parcours normal : `brouillon` → `payee` → `en_attente` → `acceptee` → `en_visio` → `terminee` → `devis_demande` → `devis_signe` ;
- issues possibles en cours de route : `annulee` ou `remboursee`.

## Relancer les tests en local

Il faut un PostgreSQL 15 ou plus récent, avec une base vide nommée `depaneo` :

```bash
psql -d depaneo -f tests/supabase_stub.sql           # imite auth, storage et les rôles Supabase
psql -d depaneo -f migrations/20261130000000_init.sql
psql -d depaneo -f migrations/20261130010000_prototype.sql
psql -d depaneo -f migrations/20261201000000_rgpd.sql
psql -d depaneo -f migrations/20261203000000_public_expert.sql
psql -d depaneo -f migrations/20261204000000_call_outcome.sql
psql -d depaneo -f migrations/20261205000000_pro_verification.sql
psql -d depaneo -f migrations/20261206000000_issues.sql
psql -d depaneo -f migrations/20261207000000_providers.sql
PGHOST_DIR=/chemin/du/socket ./tests/rls_test.sh
```

## Reste à faire

- Supprimer `simulate_payment` quand Stripe sera branché.
- Edge Function Stripe : empreinte, débit et remboursement, qui écrivent `payments` et les statuts.
- RGPD : supprimer les photos après un délai défini (tâche planifiée `pg_cron`).
