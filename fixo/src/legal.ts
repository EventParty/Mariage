// Textes juridiques de Dépanéo — BROUILLONS à faire valider par un juriste avant publication.
// Les informations marquées [À COMPLÉTER] sont à renseigner dans COMPANY ci-dessous (une seule fois).
// Toute modification de fond des CGU ou de la politique : changer LEGAL_VERSION (les utilisateurs
// acceptent une version datée, enregistrée dans profiles.terms_version).

export const LEGAL_VERSION = '2026-12-08';

// Éditeur : EVENT PARTY (mêmes informations que mariageparty.com, Mariage Party étant aussi une marque d'Event Party).
// Source : mentions légales de mariageparty.com + annuaire officiel des entreprises (6 déc. 2026) :
// SARL (nature juridique 5499), siège à Saint-Jean-de-Boiseau, gérants Alexandre Lemerle et Marion Coden.
// TVA FR76 914 026 430 (clé vérifiée). Les champs vides ('') ne sont pas affichés.
export const COMPANY = {
  brand: 'Dépanéo',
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
  insurer: '[assureur RC professionnelle + n° de contrat À COMPLÉTER]',
  mediator: '[médiateur de la consommation : nom, site, adresse À COMPLÉTER]',
  dpoEmail: 'support@bornesandco.fr',
};

/** Délais de conservation affichés dans la politique (et appliqués par la purge automatique des photos). */
export const RETENTION = {
  photosDays: 90,
  inactiveAccountYears: 3,
  accountingYears: 10,
};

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
          'Données et comptes : Supabase Inc., 970 Toa Payoh North #07-04, Singapour 318992 — données hébergées dans l’Union européenne [région du projet À VÉRIFIER dans le dashboard Supabase].',
          'Visioconférence : LiveKit Inc., 2261 Market Street #4925, San Francisco, CA 94114, États-Unis.',
          'Mises à jour de l’application et envoi des notifications : 650 Industries Inc. (Expo), Palo Alto, Californie, États-Unis.',
        ],
      },
      {
        title: 'Activité',
        body: [
          `${c.brand} met en relation des particuliers avec un artisan qualifié pour un diagnostic en visioconférence. Assurance responsabilité civile professionnelle : ${c.insurer}.`,
        ],
      },
      {
        title: 'Propriété intellectuelle',
        body: [`La marque ${c.brand}, son logo et les contenus de l’application sont protégés. Toute reproduction sans autorisation est interdite.`],
      },
      {
        title: 'Médiation de la consommation',
        body: [
          `Conformément aux articles L.611-1 et suivants du Code de la consommation, en cas de litige non résolu avec notre service client, vous pouvez recourir gratuitement au médiateur : ${c.mediator}.`,
          'Plateforme européenne de règlement en ligne des litiges : https://ec.europa.eu/consumers/odr.',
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
          'Coordonnées (facultatives) : téléphone, adresse, type de logement.',
          'Demandes : catégorie, symptôme, précisions, texte libre, jusqu’à 3 photos, créneau choisi.',
          'Visio : horaires et durée de l’appel. Le son et l’image transitent en direct et ne sont jamais enregistrés.',
          'Suite de la visio : compte rendu, devis, note et commentaire.',
          'Notifications (si vous les autorisez) : identifiant technique de votre téléphone, supprimé à la déconnexion. Les messages ne contiennent ni nom ni adresse : seulement le domaine, le problème et le créneau.',
          'Paiement : statut et montant de l’empreinte bancaire. Les numéros de carte sont traités uniquement par notre prestataire de paiement, jamais par Dépanéo.',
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
          'Nos sous-traitants techniques : Supabase (hébergement des données), LiveKit (transport de la visio), Expo (mises à jour de l’application, notifications), prestataire de paiement. Ils agissent sur nos instructions et sont liés par un accord de traitement des données.',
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
          `Les présentes conditions régissent l’utilisation de l’application ${c.brand} et la vente de diagnostics en visioconférence par ${c.legalName}. Créer un compte implique de les accepter.`,
        ],
      },
      {
        title: 'Le service',
        body: [
          'Le client décrit une panne (électricité, VMC, borne de recharge, plomberie, menuiserie, bricolage, électroménager), paie une visio de 15 minutes, puis échange en vidéo avec un intervenant qui donne un diagnostic, des gestes simples et, si nécessaire, un devis d’intervention.',
          `Les intervenants sont soit des artisans vérifiés (SIRET contrôlé et assurance responsabilité civile professionnelle à jour, badge « Pro vérifié »), soit des particuliers bricoleurs ayant déclaré leurs compétences (mention « Particulier »). L’électricité, le gaz, la VMC et les bornes de recharge sont réservés aux artisans vérifiés. Un particulier n’émet pas de devis professionnel et n’intervient pas à domicile par l’intermédiaire de ${c.brand}.`,
          `${c.brand} agit comme intermédiaire : la demande est proposée aux intervenants compétents et le premier qui accepte réalise la visio.`,
          'Le diagnostic à distance est une aide à la décision : il ne remplace pas une intervention sur place quand celle-ci est nécessaire.',
        ],
      },
      {
        title: 'Règles de sécurité (obligatoires)',
        body: [
          'Pendant la visio, le client ne doit jamais ouvrir un tableau électrique ou une boîte de dérivation, ni toucher un conducteur, ni intervenir sans avoir coupé le disjoncteur général à la demande de l’expert.',
          'Sur une borne de recharge, seuls le réarmement et la lecture de l’affichage sont autorisés.',
          'En cas d’odeur de brûlé, de fumée ou d’étincelles : coupez le courant et appelez le 18 ou le 112. Aucune visio n’est proposée dans ce cas.',
          'Le client accepte expressément ces règles avant chaque paiement.',
        ],
      },
      {
        title: 'Prix et paiement',
        body: [
          'Le prix de la visio est affiché TTC avant le paiement. Une empreinte bancaire est réalisée avant l’appel, le débit intervient après l’appel.',
          'La visio est remboursée si le problème n’est pas réglé, s’il faut un déplacement, ou si le client signe le devis proposé.',
        ],
      },
      {
        title: 'Droit de rétractation',
        body: [
          'Conformément à l’article L.221-28 du Code de la consommation, le client qui demande l’exécution immédiate de la visio et renonce expressément à son droit de rétractation ne peut plus l’exercer une fois la visio pleinement exécutée. Cette renonciation est recueillie avant chaque paiement.',
          'Pour un créneau réservé plus tard, le client peut annuler sans frais tant que l’expert n’a pas lancé la visio.',
        ],
      },
      {
        title: 'Devis et intervention',
        body: ['Le devis éventuel est émis par l’artisan. Il n’engage le client qu’après sa signature. L’intervention fait l’objet d’un contrat distinct.'],
      },
      {
        title: 'Responsabilité',
        body: [
          `${c.legalName} est assurée en responsabilité civile professionnelle (${c.insurer}). Elle ne saurait être tenue responsable des conséquences d’un geste réalisé par le client en violation des règles de sécurité ci-dessus.`,
        ],
      },
      {
        title: 'Compte',
        body: ['Le client peut supprimer son compte à tout moment depuis « Mon profil ». Les données sont alors effacées, sauf celles que la loi oblige à conserver (pièces comptables).'],
      },
      {
        title: 'Litiges et médiation',
        body: [
          `Réclamations : ${c.email}. À défaut d’accord, le client peut saisir gratuitement le médiateur de la consommation : ${c.mediator}.`,
          'Droit applicable : droit français.',
        ],
      },
      { title: 'Version', body: [`Conditions en vigueur au ${LEGAL_VERSION}.`] },
    ],
  },
};
