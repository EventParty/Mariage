# Factures automatiques

Après chaque visio **débitée**, le client reçoit par e-mail une facture PDF au nom d'EVENT PARTY.
Si une visio est **remboursée** après le débit, il reçoit un **avoir** qui annule la facture.
Une demande annulée avant la visio (empreinte libérée, rien débité) ne donne lieu à aucune facture.

## Fonctionnement

| Étape | Qui |
|---|---|
| Débit Stripe (tarif de l'intervenant) | fonction `stripe` (script 13) |
| Création de la facture, numéro `F-2026-00001` (continu, sans trou, par année) | base : `issue_pending_invoices()` (script 14) |
| Remboursement après débit → avoir `AV-2026-00001` | base : `issue_pending_invoices()` |
| PDF (A4, mentions légales, TVA 20 % incluse) dans le bucket privé `invoices` | fonction `stripe` (`invoice.ts`, pdf-lib) |
| E-mail au client depuis `support@depanlive.fr`, PDF joint, copie cachée à `support@depanlive.fr` | fonction `stripe` (SMTP Hostinger) |

C'est lancé juste après chaque synchronisation Stripe (débit, remboursement, webhook) et toutes les 30 min.
Un envoi raté est retenté 5 fois. Les factures restent 10 ans en base (obligation comptable),
même si le client supprime son compte.

## Mise en place

1. Scripts SQL 14 (`20261220000000_invoices.sql`) et 15 (`20261221000000_invoices_claim.sql`, une facture n'est envoyée qu'une fois). **Appliqués le 20 et le 21 déc. 2026.**
2. Fonction `stripe` avec `index.ts` et `invoice.ts`. **Déjà déployée le 20 déc. 2026.**
3. **Mot de passe de la boîte d'envoi** (fait le 20 déc. 2026, première facture reçue le 21 déc.) :
   - Ouvrez Supabase, puis **Edge Functions**, puis **Secrets**, puis **Add new secret**.
   - Name : `SMTP_PASSWORD`.
   - Value : le mot de passe de la boîte `support@depanlive.fr`. Pour le changer : hPanel, puis E-mails, puis Changer le mot de passe.
   - Cliquez sur **Save**.

   Sans ce secret, les factures sont quand même créées et rangées dans le bucket `invoices`.
   Elles partent automatiquement dès que le secret est ajouté.

Réglages facultatifs, avec leur valeur par défaut :
- `SMTP_HOST` : `smtp.hostinger.com`
- `SMTP_PORT` : `465`
- `SMTP_USER` : `support@depanlive.fr`
- `INVOICE_BCC` : copie cachée, par défaut `SMTP_USER`. Par exemple, l'adresse de votre comptable.

## Dans l'app

Écran du compte rendu (C10) : carte « Ma facture » (et l'avoir éventuel). Un appui ouvre le PDF ;
le client peut l'enregistrer, le partager ou l'imprimer depuis le navigateur intégré.

## Côté intervenants (script 16, appliqué le 21 déc. 2026)

- **Mon profil › Facturation › Mes informations de facturation** (artisans) : raison sociale, adresse, statut TVA
  (franchise en base / assujetti + numéro de TVA vérifié par sa clé), acceptation du **mandat de facturation**
  (texte et version dans `src/legal.ts`, `BILLING_MANDATE` / `BILLING_MANDATE_VERSION` ; date d'acceptation posée par le serveur ;
  changer la version = nouvelle acceptation demandée). Table `provider_billing`, jamais lisible par les clients.
- **Mes relevés mensuels** (tous les intervenants) : factures et avoirs du mois (heure de Paris), TTC, HT / TVA selon le
  statut TVA, commission Dépanlive **provisoire 12 %** (`platform_commission_bps()`, 1200) + TVA 20 %, net. Export CSV
  (Excel : `;`, virgule décimale). Calculé à la volée par `my_statement(mois)` : rien n'est stocké.
- `invoices.expert_id` : l'intervenant de chaque facture, gardé même si le client supprime son compte.
- **Pas encore fait** (en attente de la réponse du comptable) : factures émises au nom de l'artisan sous mandat,
  facture de commission à l'artisan, reversement Stripe Connect. Les factures restent émises par EVENT PARTY.

## Suivi

Dans le SQL Editor :

```sql
select number, kind, issued_at, client_name, client_email, amount_ttc_cents / 100.0 as ttc,
       emailed_at, email_error
from invoices order by issued_at desc;
```

- **Renvoyer une facture**, éventuellement à une autre adresse : `select resend_invoice('<id>', 'nouvelle@adresse.fr');`.
  Cette commande doit être lancée depuis l'app, avec le compte administrateur. Dans le SQL Editor, mettez plutôt `emailed_at = null, email_attempts = 0` à la main.
- **Télécharger un PDF** : ouvrez Supabase, puis **Storage**, puis le bucket `invoices`, puis l'année.

## À valider avec le comptable

- **TVA à 20 %** sur la visio, prix affichés TTC. Le taux est défini dans `issue_pending_invoices()`.
- **Mentions** : numéro, date, émetteur (SIRET, RCS, TVA), client, désignation, HT / TVA / TTC, « acquittée », nature de l'opération (prestation de services).
- **Facturation électronique** (réforme 2026-2027) : les ventes aux particuliers ne sont pas concernées par la facture électronique, mais par l'**e-reporting** des recettes. Vérifiez la date et la plateforme agréée qui s'appliquent à EVENT PARTY.
- **Factures au nom d'EVENT PARTY** pour les visios faites par d'autres intervenants : à revoir si Stripe Connect est mis en place.
