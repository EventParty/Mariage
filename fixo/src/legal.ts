// Textes juridiques de Dépanlive — BROUILLONS à faire valider par un juriste avant publication.
// Les informations de l'éditeur sont dans COMPANY ci-dessous (une seule fois). Reste à désigner : le médiateur.
// Toute modification de fond des CGU ou de la politique : changer LEGAL_VERSION (les utilisateurs
// acceptent une version datée, enregistrée dans profiles.terms_version).

export const LEGAL_VERSION = '2026-12-22';

// Limites du tarif d'une visio : mêmes valeurs que PRICE_MIN / PRICE_MAX (src/data.ts) et que la contrainte
// SQL profiles_visio_price_cents_check (script 13). Recopiées ici : ce fichier est aussi lu par le générateur du site.
const PRICE_MIN = 15;
const PRICE_MAX = 60;

// Éditeur : EVENT PARTY (mêmes informations que mariageparty.com, Mariage Party étant aussi une marque d'Event Party).
// Source : mentions légales de mariageparty.com + annuaire officiel des entreprises (6 déc. 2026) :
// SARL (nature juridique 5499), siège à Saint-Jean-de-Boiseau, gérants Alexandre Lemerle et Marion Coden.
// TVA FR76 914 026 430 (clé vérifiée). Les champs vides ('') ne sont pas affichés.
export const COMPANY = {
  brand: 'Dépanlive',
  legalName: 'EVENT PARTY',
  form: 'SARL',
  capital: '1 €',
  address: '27 rue de la Rigaudière, 44640 Saint-Jean-de-Boiseau, France',
  rcs: 'au RCS de Nantes sous le n° 914 026 430',
  siret: '914 026 430 00019',
  vat: 'FR76 914 026 430',
  director: 'Alexandre Lemerle',
  email: 'support@bornesandco.fr',
  phone: '06 88 81 06 57',
  /** Assureur RC Pro d'EVENT PARTY (facultatif légalement pour cette activité) : null = pas de mention. */
  insurer: null as string | null,
  /** Médiateur de la consommation (obligatoire avant la sortie publique) : « nom, site, adresse ». null = en cours de désignation. */
  mediator: null as string | null,
  dpoEmail: 'support@bornesandco.fr',
};

/** Délais de conservation affichés dans la politique (et appliqués par la purge automatique des photos). */
export const RETENTION = {
  photosDays: 90,
  inactiveAccountYears: 3,
  accountingYears: 10,
};

/**
 * Mandat de facturation (art. 289 I-2 du CGI, BOI-TVA-DECLA-30-20-10-10) : l'intervenant autorise
 * EVENT PARTY à émettre en son nom et pour son compte les factures de ses visios. BROUILLON à faire
 * valider par le comptable (Indy) avant usage réel ; changer BILLING_MANDATE_VERSION à chaque
 * modification (nouvelle acceptation demandée). Tant qu'il n'est pas validé, les factures restent émises par EVENT PARTY.
 */
export const BILLING_MANDATE_VERSION = '2026-12-21';
export const BILLING_MANDATE: string[] = [
  `Je donne mandat à ${COMPANY.legalName} (${COMPANY.brand}), ${COMPANY.address}, d’établir et d’envoyer en mon nom et pour mon compte les factures des visios que je réalise pour les clients de ${COMPANY.brand}.`,
  'Les factures portent la mention « Facture établie par EVENT PARTY au nom et pour le compte de » suivie de mon nom, mon adresse et, si je suis assujetti, mon numéro de TVA. Elles sont numérotées dans une série continue propre à mon activité.',
  'Je m’engage à signaler sous 8 jours toute erreur sur une facture émise en mon nom. Sans contestation dans ce délai, la facture est réputée acceptée.',
  'Je reste seul responsable de la déclaration et du paiement de la TVA et des impôts sur mon chiffre d’affaires, et je m’engage à tenir à jour mon statut TVA et mon adresse dans l’application.',
  'Le mandat prend effet à son acceptation, pour une durée indéterminée. Il peut être résilié à tout moment par e-mail ; il prend fin automatiquement à la fermeture de mon compte intervenant.',
];

export type LegalDocId = 'mentions' | 'privacy' | 'terms';
export type LegalSection = { title: string; body: string[] };
export type LegalDoc = { id: LegalDocId; title: string; sections: LegalSection[] };

const c = COMPANY;

/** « EVENT PARTY, SARL au capital de …, siège …, RCS …, SIRET …, TVA … » sans les champs vides. */
const editorLine = [
  [c.legalName, c.form].filter(Boolean).join(', '),
  c.capital ? `au capital de ${c.capital}` : '',
  `dont le siège est situé ${c.address}`,
  c.rcs ? `immatriculée ${c.rcs}` : '',
  `SIRET ${c.siret}`,
  c.vat ? `TVA ${c.vat}` : '',
]
  .filter(Boolean)
  .join(', ');

const mediatorLine = c.mediator
  ? `Médiateur : ${c.mediator}.`
  : `Médiateur en cours de désignation : en attendant, adressez vos réclamations à ${c.email}.`;

export const LEGAL_DOCS: Record<LegalDocId, LegalDoc> = {
  mentions: {
    id: 'mentions',
    title: 'Mentions légales',
    sections: [
      {
        title: 'Éditeur',
        body: [
          `L’application ${c.brand} est éditée par ${editorLine}.`,
          `Contact : ${[c.email, c.phone].filter(Boolean).join(' · ')}.`,
          `Responsable de la publication : ${c.director}.`,
        ],
      },
      {
        title: 'Hébergement et prestataires techniques',
        body: [
          'Données et comptes : Supabase Inc., 970 Toa Payoh North #07-04, Singapour 318992 — données hébergées dans l’Union européenne (Irlande, région eu-west-1).',
          'Visioconférence : LiveKit Inc., 2261 Market Street #4925, San Francisco, CA 94114, États-Unis.',
          'Mises à jour de l’application et envoi des notifications : 650 Industries Inc. (Expo), Palo Alto, Californie, États-Unis.',
        ],
      },
      {
        title: 'Activité',
        body: [
          `${c.brand} est une plateforme en ligne qui met en relation des particuliers avec des intervenants (artisans vérifiés ou particuliers bricoleurs) pour un diagnostic en visioconférence.${c.insurer ? ` Assurance responsabilité civile professionnelle : ${c.insurer}.` : ''}`,
        ],
      },
      {
        title: 'Propriété intellectuelle',
        body: [`La marque ${c.brand}, son logo et les contenus de l’application sont protégés. Toute reproduction sans autorisation est interdite.`],
      },
      {
        title: 'Médiation de la consommation',
        body: [
          `Conformément aux articles L.611-1 et suivants du Code de la consommation, en cas de litige non résolu avec notre service client, vous pouvez recourir gratuitement à un médiateur de la consommation. ${mediatorLine}`,
        ],
      },
    ],
  },

  privacy: {
    id: 'privacy',
    title: 'Politique de confidentialité',
    sections: [
      {
        title: 'Responsable du traitement',
        body: [`${c.legalName}, ${c.address}. Pour toute question sur vos données : ${c.dpoEmail}.`],
      },
      {
        title: 'Données collectées',
        body: [
          'Compte : nom, adresse e-mail, mot de passe (chiffré, jamais lisible par nous).',
          'Connexion avec Apple ou Google (si vous la choisissez) : nous recevons seulement votre nom et votre adresse e-mail (avec Apple, éventuellement une adresse relais qui masque la vôtre). Aucun mot de passe ne nous est transmis.',
          'Coordonnées (facultatives) : téléphone, adresse, type de logement.',
          'Demandes : catégorie, symptôme, précisions, texte libre, jusqu’à 3 photos, créneau choisi.',
          'Visio : horaires et durée de l’appel. Le son et l’image transitent en direct et ne sont jamais enregistrés.',
          'Suite de la visio : compte rendu, devis, note et commentaire.',
          'Notifications (si vous les autorisez) : identifiant technique de votre téléphone, supprimé à la déconnexion. Les messages ne contiennent ni nom ni adresse : seulement le domaine, le problème et le créneau.',
          'Paiement : statut et montant de l’empreinte bancaire. Les numéros de carte sont traités uniquement par notre prestataire de paiement, jamais par Dépanlive.',
          'Aucun traceur publicitaire, aucun cookie, aucune mesure d’audience n’est utilisé dans l’application.',
        ],
      },
      {
        title: 'Finalités et bases légales',
        body: [
          'Fournir le service (compte, demande, visio, compte rendu, devis) : exécution du contrat (art. 6.1.b RGPD).',
          'Facturation et comptabilité : obligation légale (art. 6.1.c).',
          'Sécurité du service et prévention des abus : intérêt légitime (art. 6.1.f).',
          'Note et commentaire sur l’expert : intérêt légitime (qualité du service) ; ils sont visibles par l’expert uniquement.',
        ],
      },
      {
        title: 'Destinataires',
        body: [
          'L’expert qui traite votre demande (vos coordonnées lui servent à préparer la visio et un éventuel déplacement).',
          'Nos sous-traitants techniques : Supabase (hébergement des données), LiveKit (transport de la visio), Expo (mises à jour de l’application, notifications), Stripe (paiement, Stripe Payments Europe Ltd., Irlande). Ils agissent sur nos instructions et sont liés par un accord de traitement des données.',
          'Certains sous-traitants sont établis aux États-Unis : les transferts sont encadrés par le Data Privacy Framework UE–États-Unis ou par les clauses contractuelles types de la Commission européenne.',
          'Vos données ne sont jamais vendues ni utilisées à des fins publicitaires.',
        ],
      },
      {
        title: 'Durées de conservation',
        body: [
          `Photos des demandes : supprimées automatiquement ${RETENTION.photosDays} jours après la demande.`,
          `Compte et historique : tant que le compte est actif, puis supprimés après ${RETENTION.inactiveAccountYears} ans d’inactivité ou immédiatement si vous supprimez votre compte.`,
          `Pièces comptables (paiements, devis signés, factures) : ${RETENTION.accountingYears} ans (obligation légale), en archive à accès restreint.`,
          'Visio : aucun enregistrement.',
        ],
      },
      {
        title: 'Vos droits',
        body: [
          'Accès et portabilité : « Mon profil » > « Télécharger mes données ».',
          'Rectification : « Mon profil » > modifier puis enregistrer.',
          'Effacement : « Mon profil » > « Supprimer mon compte ».',
          `Opposition, limitation, directives post mortem : écrivez à ${c.dpoEmail}. Réponse sous un mois.`,
          'Vous pouvez introduire une réclamation auprès de la CNIL (www.cnil.fr, 3 place de Fontenoy, 75007 Paris).',
        ],
      },
      {
        title: 'Sécurité',
        body: [
          'Connexions chiffrées (HTTPS / TLS), mots de passe chiffrés, accès aux données cloisonné par compte (chaque client ne voit que ses demandes), photos dans un espace privé accessible uniquement par liens temporaires.',
        ],
      },
      { title: 'Mise à jour', body: [`Version du ${LEGAL_VERSION}. En cas de changement important, vous en serez informé dans l’application.`] },
    ],
  },

  terms: {
    id: 'terms',
    title: 'Conditions générales (CGU / CGV)',
    sections: [
      {
        title: 'Objet',
        body: [
          `Les présentes conditions régissent l’utilisation de l’application ${c.brand}, éditée par ${c.legalName}, qui met en relation des clients et des intervenants pour des diagnostics en visioconférence, et le paiement de ces visios. Créer un compte, comme client ou comme intervenant, implique de les accepter.`,
        ],
      },
      {
        title: 'Le service',
        body: [
          'Le client décrit une panne (électricité, VMC, borne de recharge, plomberie, menuiserie, bricolage, électroménager), paie une visio de 15 minutes, puis échange en vidéo avec un intervenant qui donne un diagnostic, des gestes simples et, si nécessaire, un devis d’intervention.',
          `Les intervenants sont soit des artisans vérifiés (SIRET contrôlé et assurance responsabilité civile professionnelle à jour, badge « Pro vérifié »), soit des particuliers bricoleurs ayant déclaré leurs compétences (mention « Particulier »). L’électricité, le gaz, la VMC et les bornes de recharge sont réservés aux artisans vérifiés. Un particulier n’émet pas de devis professionnel et n’intervient pas à domicile par l’intermédiaire de ${c.brand}.`,
          `${c.brand} agit comme intermédiaire : la demande est proposée aux intervenants compétents et le premier qui accepte réalise la visio.`,
        ],
      },
      {
        title: 'Rôle de Dépanlive',
        body: [
          `${c.legalName} exploite une plateforme de mise en relation au sens de l’article L.111-7 du Code de la consommation. Elle fournit l’application, la visio, la sélection des intervenants et l’encaissement du prix.`,
          'Le diagnostic, les conseils et les gestes indiqués pendant la visio sont donnés par l’intervenant, sous sa propre responsabilité. Les travaux éventuels font l’objet d’un contrat distinct entre le client et l’artisan : Dépanlive n’y est pas partie.',
          'Avant d’ouvrir un compte intervenant, Dépanlive contrôle le SIRET et l’attestation d’assurance des artisans, et recueille l’engagement des particuliers sur leurs compétences. Ces contrôles portent sur les documents fournis : ils ne garantissent pas la qualité de chaque conseil.',
          'Lorsque l’intervenant est un particulier, il n’agit pas en tant que professionnel : les règles du Code de la consommation qui s’appliquent entre un professionnel et un consommateur ne s’appliquent pas à votre relation avec lui (elles continuent de s’appliquer à votre relation avec Dépanlive).',
        ],
      },
      {
        title: 'Le diagnostic à distance',
        body: [
          'Le diagnostic repose uniquement sur ce que le client montre et décrit. C’est une aide à la décision, sans garantie de résultat : il ne remplace pas une intervention sur place quand celle-ci est nécessaire.',
          'Le client reste libre de réaliser ou non un geste indiqué. En cas de doute, il ne fait rien et fait appel à un professionnel sur place.',
          'L’intervenant peut refuser ou interrompre une visio s’il estime la situation dangereuse ou hors de ses compétences. Le client est alors remboursé.',
        ],
      },
      {
        title: 'Règles de sécurité (obligatoires)',
        body: [
          'Le client ne fait que les gestes indiqués par l’intervenant, sans prendre de risque : pas d’escabeau instable, pas d’outil électrique, pas de démontage.',
          'Électricité : ne jamais ouvrir un tableau électrique ou une boîte de dérivation, ni toucher un conducteur, ni intervenir sans avoir coupé le disjoncteur général à la demande de l’intervenant. Sur une borne de recharge, seuls le réarmement et la lecture de l’affichage sont autorisés.',
          'Eau : en cas de fuite, couper l’arrivée d’eau générale avant tout geste.',
          'En cas d’odeur de brûlé, de gaz, de fumée ou d’étincelles : quitter la pièce, couper le courant si c’est possible sans danger, et appeler le 18 ou le 112. Aucune visio n’est proposée dans ce cas.',
          'Le client accepte expressément ces règles avant chaque paiement.',
        ],
      },
      {
        title: 'Prix et paiement',
        body: [
          `Chaque intervenant fixe le prix de sa visio, entre ${PRICE_MIN} et ${PRICE_MAX} € TTC. Avant le paiement, le client voit le prix, ou la fourchette des prix des intervenants qui peuvent prendre sa demande. Le paiement est traité par Stripe (carte bancaire, Apple Pay, Google Pay) : une empreinte bancaire du prix le plus élevé de cette fourchette est réalisée avant l’appel ; après l’appel, seul le prix de l’intervenant qui a réalisé la visio est débité et le reste de l’empreinte est libéré. Si la visio n’a pas lieu (demande annulée, aucun intervenant disponible), l’empreinte est libérée sans débit.`,
          'La visio est remboursée automatiquement si le client signe le devis proposé par l’intervenant. Si le problème n’est pas réglé, le client peut le signaler dans l’application dans les 7 jours suivant la visio : Dépanlive étudie chaque signalement et peut décider d’un remboursement, avec une réponse motivée.',
        ],
      },
      {
        title: 'Droit de rétractation',
        body: [
          'Conformément à l’article L.221-28 du Code de la consommation, le client qui demande l’exécution immédiate de la visio et renonce expressément à son droit de rétractation ne peut plus l’exercer une fois la visio pleinement exécutée. Cette renonciation est recueillie avant chaque paiement.',
          'Pour un créneau réservé plus tard, le client peut annuler sans frais tant que l’intervenant n’a pas lancé la visio.',
        ],
      },
      {
        title: 'Devis et intervention',
        body: ['Le devis éventuel est émis par l’artisan, en son nom. Il n’engage le client qu’après sa signature. L’intervention fait l’objet d’un contrat distinct entre le client et l’artisan, qui en assume seul l’exécution et les garanties (dont la garantie décennale le cas échéant).'],
      },
      {
        title: 'Responsabilité',
        body: [
          `${c.legalName} est responsable du bon fonctionnement de la plateforme (mise en relation, visio, paiement, protection des données) et met en œuvre les moyens raisonnables pour l’assurer.${c.insurer ? ` Elle est assurée en responsabilité civile professionnelle (${c.insurer}).` : ''}`,
          `${c.legalName} n’est pas responsable : des conséquences d’un geste réalisé en violation des règles de sécurité ou au-delà des indications de l’intervenant ; du contenu des conseils donnés par l’intervenant, qui en répond ; des travaux réalisés après la visio ; d’une coupure due au réseau ou au matériel du client ; d’un cas de force majeure.`,
          'Ces limites ne privent pas le client des droits que lui accorde la loi : la responsabilité de Dépanlive reste entière en cas de dommage corporel causé par sa faute, de faute lourde ou intentionnelle, et pour les garanties légales dues au consommateur.',
        ],
      },
      {
        title: 'Engagements des intervenants',
        body: [
          'L’intervenant donne des informations exactes sur son identité, ses compétences et, pour un artisan, son entreprise et son assurance, qu’il maintient à jour.',
          'Il n’intervient que dans ses compétences, n’indique que des gestes sans danger pour un non-professionnel, rappelle les règles de sécurité et arrête la visio dès qu’une situation dépasse ce cadre.',
          'Il répond seul de ses conseils, de ses devis et de ses travaux, et garantit Dépanlive contre toute réclamation qui résulterait d’un manquement à ces engagements.',
          'Un particulier bricoleur n’exerce pas à titre professionnel par l’intermédiaire de Dépanlive ; il déclare lui-même ses revenus. Un manquement entraîne la suspension du compte intervenant.',
        ],
      },
      {
        title: 'Compte',
        body: ['Le client peut supprimer son compte à tout moment depuis « Mon profil ». Les données sont alors effacées, sauf celles que la loi oblige à conserver (pièces comptables).'],
      },
      {
        title: 'Litiges et médiation',
        body: [
          `Réclamations : ${c.email}. À défaut d’accord, le client peut saisir gratuitement un médiateur de la consommation. ${mediatorLine}`,
          'Droit applicable : droit français.',
        ],
      },
      { title: 'Version', body: [`Conditions en vigueur au ${LEGAL_VERSION}.`] },
    ],
  },
};
