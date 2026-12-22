# Panel administrateur — depanlive.fr/admin

Page web réservée au compte administrateur (`profiles.is_admin`). Source : `admin/index.html`, copiée dans
`site/admin/` (avec `supabase.js`, même version que l'app, hébergée sur le site) par `scripts/make-site.mjs`.
Données : script SQL 17 (`20261223000000_admin_panel.sql`, appliqué le 22 déc. 2026). Un compte non admin
est refusé par le serveur (rien n'est renvoyé), quelle que soit la page.

## Se connecter
https://depanlive.fr/admin/ → e-mail + mot de passe du compte Dépanlive admin (le même que dans l'app).

## Onglets
- **Tableau de bord** : période (7 j, 30 j, mois, mois dernier, année, dates) ; demandes, visios, durée,
  chiffre d'affaires TTC, commission provisoire, délai avant la visio, demandes sans intervenant, note moyenne,
  « problème réglé », devis, remboursements, inscriptions ; courbes par jour ; domaines et villes ;
  couverture des domaines (où recruter).
- **À traiter** : candidatures (attestation, valider / refuser), signalements (clore / rembourser, réponse
  au client obligatoire), demandes sans intervenant, comptes rendus en retard, factures non envoyées,
  attestations qui expirent.
- **Intervenants** : statut, badge, domaines, tarif, visios, note, chiffre d'affaires, dernière demande.
- **Recherche** : par nom, e-mail, téléphone, ville, intervenant ou numéro de facture ; bouton Rembourser.
- **Factures** : factures et avoirs de la période, totaux TTC / HT / TVA, PDF, renvoi, **export CSV** pour le comptable.

## Mettre en ligne
`node --experimental-strip-types scripts/make-site.mjs`, puis envoyer le contenu de `site/` (ou le zip
`docs/site/depanlive-site.zip`) dans `public_html` sur Hostinger. `robots.txt` et l'en-tête `X-Robots-Tag`
empêchent Google d'indexer /admin.

## À venir (idées)
Alertes e-mail (nouvelle candidature, signalement, demande sans réponse), liste « Me prévenir » côté serveur,
message push aux intervenants, suspension d'un intervenant, réglages (commission, tarifs), visites du site et
parcours dans l'app (comptage anonyme).
