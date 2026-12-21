// Fabrique 3 PDF de présentation de Dépanlive dans docs/guides/ :
//   depanlive-fonctionnalites.pdf (tout ce qui est en place, usage interne / partenaires),
//   depanlive-guide-artisans.pdf, depanlive-guide-clients.pdf.
// Lancer : node scripts/make-guides.cjs   (Playwright + Chromium préinstallés)
// Règles : pas de faux avis ni de chiffres inventés, prix comparatifs prudents, sécurité électrique d'abord.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const OUT = path.join(__dirname, '..', 'docs', 'guides');
const TODAY = '21 décembre 2026';

const css = `
@page { size: A4; margin: 16mm 15mm 18mm; }
* { box-sizing: border-box; }
body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #0F172A; font-size: 10.5pt; line-height: 1.5; margin: 0; }
.cover { height: 255mm; display: flex; flex-direction: column; justify-content: space-between; page-break-after: always;
  background: linear-gradient(160deg, #0A5BFF 0%, #0846C4 100%); color: #fff; border-radius: 6mm; padding: 22mm 18mm; }
.logo { font-size: 30pt; font-weight: 800; letter-spacing: -0.5pt; }
.logo b { color: #fff; } .logo i { color: #FFB27A; font-style: normal; }
.cover h1 { font-size: 30pt; line-height: 1.15; margin: 0 0 6mm; }
.cover p { font-size: 13pt; opacity: .92; max-width: 140mm; margin: 0; }
.cover .meta { font-size: 10pt; opacity: .8; }
.pill { display: inline-block; background: rgba(255,255,255,.18); border-radius: 20px; padding: 3px 12px; font-size: 10pt; margin-bottom: 8mm; }
h2 { color: #0A5BFF; font-size: 16pt; margin: 9mm 0 3mm; padding-bottom: 2mm; border-bottom: 2px solid #E6EEFF; page-break-after: avoid; }
h3 { font-size: 11.5pt; margin: 5mm 0 1.5mm; page-break-after: avoid; }
ul { margin: 1mm 0 3mm; padding-left: 5mm; } li { margin: 1mm 0; }
li::marker { color: #F97316; }
.steps { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4mm; margin: 4mm 0; }
.step { background: #F5F7FA; border-radius: 4mm; padding: 4mm; page-break-inside: avoid; }
.step .n { width: 8mm; height: 8mm; border-radius: 50%; background: #F97316; color: #fff; font-weight: 800; display: flex; align-items: center; justify-content: center; margin-bottom: 2mm; }
.step b { display: block; margin-bottom: 1mm; }
.box { border-radius: 4mm; padding: 4mm 5mm; margin: 4mm 0; page-break-inside: avoid; }
.info { background: #E6EEFF; } .warn { background: #FEF3C7; } .danger { background: #FEE2E2; } .ok { background: #DCFCE7; }
.box b.t { display: block; margin-bottom: 1mm; }
table { width: 100%; border-collapse: collapse; margin: 3mm 0; font-size: 10pt; page-break-inside: avoid; }
th, td { text-align: left; padding: 2mm 3mm; border-bottom: 1px solid #E2E8F0; vertical-align: top; }
th { background: #F5F7FA; }
.tag { display: inline-block; font-size: 8.5pt; font-weight: 700; padding: 1px 7px; border-radius: 10px; }
.t-ok { background: #DCFCE7; color: #166534; } .t-wip { background: #FEF3C7; color: #92400E; } .t-todo { background: #F1F5F9; color: #475569; }
.small { font-size: 9pt; color: #64748B; }
.cols { display: grid; grid-template-columns: 1fr 1fr; gap: 6mm; }
.section { page-break-inside: avoid; }
`;

const logo = '<div class="logo"><b>dépan</b><i>live</i></div>';
const cover = (pill, title, sub) => `<div class="cover"><div>${logo}</div><div><span class="pill">${pill}</span><h1>${title}</h1><p>${sub}</p></div><div class="meta">depanlive.fr · Version du ${TODAY}</div></div>`;
const ul = (items) => `<ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul>`;
const steps = (list) => `<div class="steps">${list.map(([t, d], i) => `<div class="step"><div class="n">${i + 1}</div><b>${t}</b>${d}</div>`).join('')}</div>`;
const box = (kind, title, body) => `<div class="box ${kind}"><b class="t">${title}</b>${body}</div>`;
const page = (title, body) => `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${title}</title><style>${css}</style></head><body>${body}</body></html>`;
const CATS = 'électricité, VMC, borne de recharge, plomberie, menuiserie / serrurerie, bricolage / montage, électroménager (chauffage bientôt)';

/* ---------------------------------------------------------------- 1. Toutes les fonctionnalités */
const tag = { ok: '<span class="tag t-ok">En place</span>', wip: '<span class="tag t-wip">Provisoire</span>', todo: '<span class="tag t-todo">À venir</span>' };
const features = page('Dépanlive — fonctionnalités', `
${cover('Dossier complet', 'Toutes les fonctionnalités de l’application', 'Ce qui est en place dans Dépanlive : parcours client, espace intervenant, paiement, factures, administration, sécurité et données personnelles.')}

<h2>En bref</h2>
<p>Dépanlive met un particulier en <b>visio</b> avec un artisan ou un bricoleur vérifié pour diagnostiquer et, souvent, régler une panne à distance. Après l’appel, le client reçoit un <b>compte rendu</b>, peut demander un <b>devis</b> pour une intervention sur place, et reçoit automatiquement sa <b>facture</b>.</p>
<table><tr><th>Domaines</th><td>${CATS}</td></tr>
<tr><th>Tarif</th><td>Fixé par chaque intervenant, entre 15 € et 60 € TTC la visio. Le client voit la fourchette du domaine et ne paie que le tarif de l’intervenant qui prend sa demande.</td></tr>
<tr><th>Plateformes</th><td>iPhone (app de test 1.2.0, Expo / EAS) ; Android prévu. Mises à jour sans réinstallation.</td></tr>
<tr><th>Éditeur</th><td>EVENT PARTY (SARL), marque Dépanlive.</td></tr></table>

<h2>1. Parcours client</h2>
<table>
<tr><th style="width:32%">Fonction</th><th>Détail</th><th style="width:14%">État</th></tr>
<tr><td>Accueil sans compte</td><td>On découvre l’app et on décrit sa panne sans s’inscrire ; la connexion n’est demandée qu’au paiement.</td><td>${tag.ok}</td></tr>
<tr><td>Choix du domaine</td><td>Tuiles par domaine ; un domaine sans intervenant en ligne est grisé avec « Me prévenir ».</td><td>${tag.ok}</td></tr>
<tr><td>Symptômes et sécurité</td><td>Liste de symptômes par domaine. Un symptôme dangereux (odeur de brûlé, fumée…) ouvre un écran de sécurité : couper le courant, appeler le 18 / 112. Ni paiement ni visio dans ce cas.</td><td>${tag.ok}</td></tr>
<tr><td>Description + photos</td><td>Texte libre et jusqu’à 3 photos.</td><td>${tag.ok}</td></tr>
<tr><td>Visio maintenant ou créneau</td><td>Par défaut « maintenant » ; possibilité de choisir un créneau.</td><td>${tag.ok}</td></tr>
<tr><td>Connexion</td><td>Apple, Google ou e-mail + mot de passe (mot de passe oublié par e-mail).</td><td>${tag.ok}</td></tr>
<tr><td>Paiement</td><td>Apple Pay / Google Pay ou carte (Stripe). Simple empreinte bancaire, débitée seulement après la visio, au tarif de l’intervenant. Acceptation des règles de sécurité et renonciation au délai de rétractation avant de payer.</td><td>${tag.ok} <span class="small">(mode test)</span></td></tr>
<tr><td>Salle d’attente</td><td>Estimation du délai, ouverture automatique de la visio, notification « votre intervenant est prêt ». Au bout de 5 min sans réponse : choisir un créneau, attendre encore ou annuler sans frais.</td><td>${tag.ok}</td></tr>
<tr><td>Compte rendu</td><td>Diagnostic, conseils, urgence, photos prises pendant l’appel ; téléchargement en PDF.</td><td>${tag.ok}</td></tr>
<tr><td>Devis et signature</td><td>Demande de devis, signature dans l’app (signature électronique certifiée prévue).</td><td>${tag.ok}</td></tr>
<tr><td>Facture</td><td>Envoyée automatiquement par e-mail après le débit et disponible dans l’app (« Ma facture »). Avoir automatique en cas de remboursement.</td><td>${tag.ok}</td></tr>
<tr><td>« Votre problème est-il réglé ? »</td><td>Retour du client après la visio, puis notation 1 à 5 étoiles ; invitation à laisser un avis Google après 5 étoiles, commentaire interne sinon.</td><td>${tag.ok}</td></tr>
<tr><td>Signaler un problème</td><td>Pendant 7 jours après la visio : motif + message, traité par Dépanlive (clôture ou remboursement, avec réponse au client).</td><td>${tag.ok}</td></tr>
<tr><td>Espace pros (agences, syndics)</td><td>Page de présentation et formulaire de contact.</td><td>${tag.wip}</td></tr>
</table>

<h2>2. La visio</h2>
${ul([
  'Vraie visio vidéo et audio (LiveKit), testée entre deux iPhone.',
  'Outils de l’intervenant : <b>annoter</b> l’image du client (flèches, cercles visibles en direct chez le client), <b>demander une photo</b> en haute qualité, micro / caméra avant-arrière.',
  'Connexion instable : bandeau de reconnexion ; si l’autre personne est déconnectée, attente de 2 minutes puis proposition d’appel téléphonique.',
  'Après l’appel, l’intervenant indique si l’appel a abouti ; il peut <b>rappeler</b> le client pendant 30 minutes, proposer un autre créneau ou rembourser.',
])}

<h2>3. Espace intervenant</h2>
<table>
<tr><th style="width:32%">Fonction</th><th>Détail</th><th style="width:14%">État</th></tr>
<tr><td>Inscription en étapes</td><td>Artisan : identité, entreprise (SIRET vérifié automatiquement dans l’annuaire officiel des entreprises), domaines, attestation d’assurance RC Pro. Particulier bricoleur : compétences, domaines, engagement.</td><td>${tag.ok}</td></tr>
<tr><td>Validation par Dépanlive</td><td>L’administrateur valide chaque candidature dans l’app. Badge « Pro vérifié » tant que l’attestation est à jour ; rappels 30 jours avant l’échéance.</td><td>${tag.ok}</td></tr>
<tr><td>Domaines à risque</td><td>Électricité, VMC, borne, chauffage : réservés aux artisans vérifiés (contrôlé par le serveur).</td><td>${tag.ok}</td></tr>
<tr><td>Tableau de bord</td><td>Disponibilité, demandes à traiter, statistiques du mois.</td><td>${tag.ok}</td></tr>
<tr><td>Demandes en temps réel</td><td>Notification push à chaque nouvelle demande de ses domaines ; le premier qui accepte la prend.</td><td>${tag.ok}</td></tr>
<tr><td>Tarif libre</td><td>Entre 15 € et 60 € TTC, modifiable dans le profil ; figé dès que la demande est prise.</td><td>${tag.ok}</td></tr>
<tr><td>Compte rendu et devis</td><td>Rédaction après l’appel ; devis réservé aux artisans (pas aux particuliers).</td><td>${tag.ok}</td></tr>
<tr><td>Profil public</td><td>Photo, présentation, métier, zone d’intervention (texte libre), badge.</td><td>${tag.ok}</td></tr>
<tr><td>Informations de facturation</td><td>Raison sociale, adresse, statut TVA (franchise / assujetti, numéro vérifié), acceptation du mandat de facturation.</td><td>${tag.ok} <span class="small">(mandat à valider par le comptable)</span></td></tr>
<tr><td>Relevé mensuel</td><td>Visios facturées du mois, commission, net ; export CSV pour Excel.</td><td>${tag.wip} <span class="small">(commission provisoire 12 %)</span></td></tr>
<tr><td>Reversement automatique</td><td>Paiement des intervenants par Stripe Connect.</td><td>${tag.todo}</td></tr>
</table>

<h2>4. Administration (Dépanlive)</h2>
${ul([
  'Validation des candidatures d’artisans et de bricoleurs (pièces, SIRET, assurance).',
  'Traitement des signalements clients : clôturer ou rembourser, avec réponse obligatoire.',
  'Vue sur toutes les demandes ; remboursement possible.',
  'Relance de l’envoi d’une facture.',
])}

<h2>5. Paiement et factures</h2>
${ul([
  'Stripe : empreinte au tarif le plus haut du domaine, débit partiel au tarif réel de l’intervenant. Débit après le compte rendu, la confirmation « réglé » du client ou 24 h après l’appel.',
  'Annulation avant la visio : empreinte libérée, rien n’est débité.',
  'Factures numérotées sans trou (F-2026-00001…), avoirs (AV-…), PDF envoyé par e-mail depuis support@depanlive.fr, conservées 10 ans.',
  '<b>Mode test</b> aujourd’hui ; passage en paiement réel après les essais.',
])}

<h2>6. Sécurité et données personnelles</h2>
${ul([
  'Chaque accès aux données est contrôlé par le serveur (règles par rôle : client, intervenant, administrateur), vérifié par plus de 260 tests automatiques.',
  'Avant acceptation, l’intervenant ne voit que « Prénom I. · Ville » ; les coordonnées complètes ensuite (nécessaires pour un devis).',
  'Aucune clé secrète dans l’application ; paiements gérés par Stripe (aucune donnée de carte chez Dépanlive).',
  'RGPD : consentement daté, export et suppression du compte depuis l’app, purge automatique des photos après 90 jours, registre des traitements.',
  'Pages légales : mentions légales, confidentialité, CGU / CGV, sur l’app et sur depanlive.fr.',
])}

<h2>7. Site et communication</h2>
${ul([
  'Site depanlive.fr : accueil, pages légales, articles « Conseils » (premier : « Mon disjoncteur saute : que faire ? »), plan du site pour Google.',
  'Vidéos courtes (format TikTok / Reels) : version clients et version recrutement d’artisans ; argumentaire pour les artisans.',
])}

<h2>8. Prochaines étapes</h2>
<table>
<tr><th>Sujet</th><th>État</th></tr>
<tr><td>Captcha invisible à l’inscription et bouton « Signaler » pendant la visio</td><td>${tag.todo}</td></tr>
<tr><td>Zone d’intervention en kilomètres et intervenants proches en priorité</td><td>${tag.todo}</td></tr>
<tr><td>Coordonnées du client montrées seulement après accord (devis, déplacement)</td><td>${tag.todo}</td></tr>
<tr><td>Factures au nom de l’artisan (mandat) et reversement Stripe Connect</td><td>${tag.todo} <span class="small">après avis du comptable</span></td></tr>
<tr><td>Paiement réel, médiateur de la consommation, version Android</td><td>${tag.todo}</td></tr>
</table>
`);

/* ---------------------------------------------------------------- 2. Artisans */
const artisans = page('Dépanlive — guide artisans', `
${cover('Guide artisans et bricoleurs', 'Dépannez en visio, gagnez de nouveaux clients', 'Comment fonctionne Dépanlive pour les intervenants : inscription, demandes, visio, compte rendu, devis et facturation.')}

<h2>Le principe</h2>
<p>Un particulier a une panne. Plutôt que d’attendre un déplacement, il vous appelle en <b>visio</b> depuis l’app. Vous l’aidez à diagnostiquer et souvent à régler le problème à distance. S’il faut intervenir sur place, vous lui envoyez un <b>devis</b> : la visio devient le premier contact d’un futur chantier.</p>
${steps([
  ['Une demande arrive', 'Notification sur votre téléphone : domaine, symptôme, photos. Vous acceptez si vous êtes disponible.'],
  ['Vous dépannez en visio', 'Vous voyez l’installation par la caméra du client, vous annotez l’image, vous demandez des photos.'],
  ['Compte rendu et devis', 'Diagnostic et conseils envoyés au client ; devis si une intervention est nécessaire.'],
])}

<h2>Pourquoi rejoindre Dépanlive</h2>
${ul([
  '<b>De nouveaux clients</b> près de chez vous, qui vous connaissent déjà après la visio quand il faut un devis.',
  '<b>Zéro déplacement inutile</b> : vous ne vous déplacez que pour un chantier réel, avec un diagnostic déjà fait.',
  '<b>Votre tarif</b> : vous fixez le prix de la visio entre 15 € et 60 € TTC.',
  '<b>Paiement garanti</b> : la carte du client est enregistrée avant l’appel.',
  '<b>Vous choisissez</b> vos domaines et vos disponibilités ; vous ne prenez que les demandes qui vous conviennent.',
])}

<h2>S’inscrire</h2>
<h3>Vous êtes artisan (entreprise)</h3>
${ul([
  'Dans l’app : Profil › « Vous êtes artisan ou bricoleur ? ».',
  'Étape 1 : vous. Étape 2 : votre entreprise : le SIRET est vérifié automatiquement dans l’annuaire officiel et le nom se remplit tout seul.',
  'Étape 3 : vos domaines. Étape 4 : photo de votre attestation RC Pro et sa date de fin (vous pouvez l’envoyer plus tard).',
  'Dépanlive vérifie votre dossier. Une fois validé, vous obtenez le badge <b>« Pro vérifié »</b>.',
])}
${box('info', 'Le badge « Pro vérifié »', 'Il est affiché aux clients tant que votre attestation d’assurance est à jour. Il est obligatoire pour l’électricité, la VMC, les bornes de recharge et le chauffage. Vous recevez un rappel 30 jours avant l’échéance pour envoyer la nouvelle attestation.')}
<h3>Vous êtes un particulier bricoleur</h3>
${ul([
  'Même entrée, choix « particulier » : vos compétences, vos domaines et un engagement.',
  'Domaines ouverts : plomberie, menuiserie / serrurerie, bricolage / montage, électroménager.',
  'Les clients voient la mention « Particulier ». Pas de devis : vous aidez à distance uniquement.',
])}

<h2>Recevoir et prendre une demande</h2>
${ul([
  'Activez votre <b>disponibilité</b> sur le tableau de bord pour recevoir les demandes « maintenant ». Les demandes sur créneau vous sont envoyées même si vous êtes indisponible.',
  'Autorisez les notifications : une alerte arrive à chaque nouvelle demande de vos domaines.',
  'Avant d’accepter, vous voyez le domaine, le symptôme, la description, les photos et « Prénom I. · Ville ».',
  'Le premier intervenant qui accepte prend la demande ; vous pouvez aussi « passer ».',
  'Après acceptation, vous avez les coordonnées du client et la visio se lance.',
])}

<h2>Pendant la visio</h2>
${ul([
  '<b>Annoter</b> : flèches et cercles sur l’image du client, visibles en direct chez lui.',
  '<b>Photo</b> : vous demandez au client une photo nette d’un détail (plaque, disjoncteur, référence) ; elle est jointe au compte rendu.',
  'Si la connexion coupe : reconnexion automatique, puis proposition d’appel téléphonique.',
  'Après avoir raccroché, indiquez si l’appel a abouti. Vous pouvez <b>rappeler</b> le client pendant 30 minutes.',
])}
${box('danger', 'Sécurité avant tout', 'En électricité, ne faites faire au client que des gestes sans risque (réarmer, débrancher, couper au tableau). En cas de danger (odeur de brûlé, fumée, fil dénudé), demandez-lui de couper le courant et d’appeler le 18 ou le 112. L’app bloque déjà ces cas avant le paiement.')}

<h2>Compte rendu et devis</h2>
${ul([
  'Après l’appel, rédigez le diagnostic, les conseils et le niveau d’urgence ; les photos de la visio sont ajoutées.',
  'Si une intervention est nécessaire, indiquez-le : le client peut demander un devis, que vous rédigez dans l’app ; il le signe dans l’app.',
])}

<h2>Paiement et facturation</h2>
${ul([
  'Le client enregistre sa carte avant la visio ; il est débité de <b>votre tarif</b> après la visio (compte rendu envoyé, client « réglé » ou 24 h après l’appel).',
  'La facture est envoyée automatiquement au client par e-mail.',
  'Profil › Facturation › <b>Mes informations de facturation</b> : raison sociale, adresse, statut TVA, acceptation du mandat de facturation.',
  'Profil › Facturation › <b>Mes relevés mensuels</b> : vos visios facturées du mois, la commission Dépanlive et votre net, avec export pour Excel.',
])}
${box('warn', 'En cours de mise en place', 'Les conditions de rémunération (commission de la plateforme, reversement automatique sur votre compte bancaire) vous seront communiquées avant votre première visio payée. Les montants affichés dans le relevé sont pour l’instant indicatifs.')}

<h2>Vos engagements</h2>
${ul([
  'Être honnête sur ce qui peut se régler à distance ; ne jamais faire prendre de risque au client.',
  'Garder votre attestation d’assurance à jour (artisans).',
  'Respecter les données du client : ses coordonnées servent uniquement à sa demande.',
  'Passer par Dépanlive pour les demandes reçues via l’app.',
])}
<p class="small">Questions : support@depanlive.fr · depanlive.fr</p>
`);

/* ---------------------------------------------------------------- 3. Clients */
const clients = page('Dépanlive — guide clients', `
${cover('Guide clients', 'Une panne ? Un pro vous aide en visio, tout de suite', 'Électricité, VMC, borne de recharge, plomberie, serrurerie, montage, électroménager : un artisan vérifié vous guide par vidéo depuis votre téléphone.')}

<h2>Comment ça marche</h2>
${steps([
  ['Décrivez la panne', 'Choisissez le domaine, le symptôme, ajoutez une description et jusqu’à 3 photos.'],
  ['Visio avec un pro', 'Un intervenant accepte votre demande et vous appelle en vidéo. Il vous guide pas à pas.'],
  ['Compte rendu', 'Vous recevez le diagnostic, les conseils et, si besoin, un devis pour une intervention.'],
])}

<h2>Combien ça coûte ?</h2>
${ul([
  'Chaque intervenant fixe son tarif, <b>entre 15 € et 60 € TTC la visio</b>. L’app vous affiche la fourchette du domaine avant de payer.',
  'Vous ne payez que le tarif de l’intervenant qui prend votre demande, <b>sans frais de déplacement</b>.',
  'Votre carte est simplement <b>enregistrée</b> au moment de la demande (empreinte bancaire). Le débit a lieu <b>après la visio</b>.',
  'Si personne ne prend votre demande, ou si vous annulez avant la visio : <b>rien n’est débité</b>.',
])}
${box('info', 'À titre de comparaison', 'Un dépannage à domicile comprend en général des frais de déplacement et une heure de main-d’œuvre, souvent plusieurs dizaines d’euros chacun, variables selon la ville et le métier. La visio permet souvent de régler un problème simple sans déplacement, ou de préparer l’intervention.')}

<h2>Votre sécurité d’abord</h2>
${box('danger', 'Odeur de brûlé, fumée, étincelles, fil dénudé, eau près d’une installation électrique ?', 'Ne touchez à rien. Coupez le courant au disjoncteur général si vous pouvez le faire sans risque, éloignez-vous et appelez le <b>18</b> (pompiers) ou le <b>112</b>. Dans ces cas, l’app vous affiche les consignes de sécurité et ne lance pas de visio.')}

<h2>Étape par étape</h2>
<h3>1. Faire une demande</h3>
${ul([
  'Pas besoin de compte pour commencer : ouvrez l’app et choisissez le domaine.',
  'Choisissez « Visio maintenant » ou un créneau qui vous arrange.',
  'Connectez-vous au moment de payer : Apple, Google ou e-mail.',
  'Payez avec Apple Pay, Google Pay ou votre carte bancaire.',
])}
<h3>2. Attendre l’intervenant</h3>
${ul([
  'La salle d’attente affiche une estimation ; la visio s’ouvre automatiquement quand l’intervenant est prêt, et une notification vous prévient.',
  'Personne au bout de 5 minutes ? Choisissez un créneau, attendez encore, ou annulez sans frais.',
])}
<h3>3. Pendant la visio</h3>
${ul([
  'Montrez l’installation avec la caméra arrière. L’intervenant peut dessiner sur votre image pour vous montrer où agir.',
  'Il peut vous demander une photo nette d’un détail (une étiquette, un tableau électrique).',
  'Si la connexion coupe, l’app se reconnecte et propose un appel téléphonique si besoin.',
])}
<h3>4. Après la visio</h3>
${ul([
  '<b>Compte rendu</b> dans « Mes demandes », téléchargeable en PDF.',
  '<b>Devis</b> : si une intervention sur place est nécessaire, demandez-le et signez-le dans l’app.',
  '<b>Facture</b> : envoyée par e-mail et disponible dans l’app (« Ma facture »).',
  'Dites-nous si votre problème est réglé et notez votre intervenant.',
])}

<h2>Un souci ?</h2>
${ul([
  'Pendant 7 jours après la visio, touchez <b>« Signaler un problème »</b> en bas du compte rendu. Dépanlive étudie chaque cas et vous répond dans l’app ; un remboursement est possible.',
  'En cas de remboursement, vous recevez automatiquement un avoir.',
])}

<h2>Les intervenants</h2>
${ul([
  '<b>Artisans « Pro vérifié »</b> : entreprise vérifiée (SIRET) et attestation d’assurance à jour, contrôlées par Dépanlive. Seuls eux interviennent en électricité, VMC et bornes de recharge.',
  '<b>Particuliers bricoleurs</b> : signalés par la mention « Particulier », pour la plomberie, la serrurerie, le montage et l’électroménager.',
  'Avant acceptation, l’intervenant ne voit que votre prénom, l’initiale de votre nom et votre ville.',
])}

<h2>Vos données</h2>
${ul([
  'Paiement sécurisé par Stripe : Dépanlive ne voit jamais votre numéro de carte.',
  'Photos supprimées automatiquement après 90 jours.',
  'Dans Profil : téléchargez vos données ou supprimez votre compte à tout moment.',
])}
<p class="small">Questions : support@depanlive.fr · depanlive.fr · Conditions générales et politique de confidentialité dans l’app (Profil › Informations).</p>
`);

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const pg = await browser.newPage();
  const footer = (name) => `<div style="font-size:8px;color:#64748B;width:100%;padding:0 15mm;display:flex;justify-content:space-between;font-family:Arial"><span>Dépanlive · ${name}</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`;
  for (const [file, html, name] of [
    ['depanlive-fonctionnalites', features, 'Fonctionnalités'],
    ['depanlive-guide-artisans', artisans, 'Guide artisans'],
    ['depanlive-guide-clients', clients, 'Guide clients'],
  ]) {
    await pg.setContent(html, { waitUntil: 'load' });
    await pg.pdf({ path: path.join(OUT, `${file}.pdf`), format: 'A4', printBackground: true, displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: footer(name), margin: { top: '16mm', bottom: '18mm', left: '15mm', right: '15mm' } });
    console.log('OK', file);
  }
  await browser.close();
})();
