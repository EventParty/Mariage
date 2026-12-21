// Articles « Conseils » du site public (référencement Google : une page par panne courante).
// Utilisé par scripts/make-site.mjs. Règles : gestes simples et sans risque uniquement, jamais d'ouverture
// du tableau ni de démontage ; signes de danger en premier (18 / 112) ; aucun chiffre ni avis inventé.
// Pour ajouter un article : une entrée de plus dans ARTICLES (le pied de page, l'index et sitemap.xml suivent).

export function articles({ B, icon, PRICE_MIN, PRICE_MAX }) {
  return [
    {
      file: 'disjoncteur-qui-saute.html',
      title: 'Mon disjoncteur saute : que faire ?',
      menu: 'Disjoncteur qui saute',
      description:
        'Votre disjoncteur saute ou refuse de se réarmer ? Les gestes simples et sans risque pour trouver l’appareil en cause, et quand appeler un électricien.',
      kicker: 'Électricité',
      published: '2026-12-21',
      readMinutes: 5,
      faq: [
        [
          'Pourquoi mon disjoncteur saute-t-il sans raison ?',
          'Il y a presque toujours une raison : un appareil en défaut (lave-linge, chauffe-eau, radiateur, appareil d’extérieur), de l’humidité dans une prise ou un luminaire, ou trop d’appareils puissants sur le même circuit. En débranchant tout puis en rebranchant un par un, on trouve la cause dans la plupart des cas.',
        ],
        [
          'Mon disjoncteur saute dès que je le remonte, même tout débranché : que faire ?',
          'Ne forcez pas et n’insistez pas. Le défaut se trouve alors dans l’installation elle-même (câble, prise, boîte de dérivation). Laissez ce circuit coupé et faites appel à un électricien.',
        ],
        [
          'Est-ce dangereux de réarmer un disjoncteur ?',
          'Réarmer une seule fois, après avoir débranché les appareils, est un geste simple et prévu pour ça. Ce qui est dangereux : maintenir la manette levée, réarmer en boucle, ou remplacer le disjoncteur par un plus gros calibre. En cas d’odeur de brûlé, de fumée ou de prise noircie, ne réarmez pas.',
        ],
        [
          'Qui contacter si tout le logement est coupé ?',
          'Si le disjoncteur général (souvent près du compteur, réglé par le fournisseur) a sauté, réarmez-le une fois après avoir éteint les gros appareils. S’il ressaute ou si tout le quartier est coupé, contactez le dépannage de votre gestionnaire de réseau (Enedis pour la plupart des logements).',
        ],
      ],
      body: `
<div class="safety" style="margin-top:0">${icon('alert')}<div><b>D’abord : y a-t-il un danger ?</b><p>Odeur de brûlé, fumée, étincelles, prise ou interrupteur noirci, chaud ou qui grésille, eau sur un appareil électrique : ne touchez à rien, ne réarmez pas. Coupez le courant au disjoncteur général seulement si vous pouvez le faire sans risque, éloignez-vous et appelez le 18 ou le 112.</p></div></div>

<p>Pas de signe de danger ? Bonne nouvelle : un disjoncteur qui saute, c’est le plus souvent un appareil en défaut ou un circuit trop chargé. Dans beaucoup de cas, vous pouvez trouver la cause vous-même en quelques minutes, sans outil et sans ouvrir le tableau.</p>

<h2 id="role">Un disjoncteur qui saute vous protège</h2>
<p>Le disjoncteur coupe le courant quand il détecte un problème : trop de courant sur une ligne (surcharge), un court-circuit, ou une fuite de courant vers la terre. Le réarmer sans chercher la cause, c’est retirer cette protection. L’objectif est donc de comprendre <b>pourquoi</b> il a sauté.</p>

<h2 id="lequel">Repérez lequel a sauté</h2>
<p>Ouvrez la porte du tableau électrique (sans démonter le capot) et cherchez la manette tournée vers le bas.</p>
<ul class="list">
<li><b>Un petit disjoncteur seul</b> (un circuit : les prises de la cuisine, l’éclairage d’une chambre…) : souvent une surcharge ou un appareil de ce circuit.</li>
<li><b>Un interrupteur différentiel</b> (plus large, avec un bouton « test », il protège une rangée entière) : souvent une fuite de courant, par exemple un appareil humide ou abîmé.</li>
<li><b>Le disjoncteur général</b> (près du compteur, il coupe tout le logement) : souvent trop d’appareils puissants allumés en même temps.</li>
</ul>

<h2 id="etapes">Les 5 gestes pour trouver la cause</h2>
<ol class="list">
<li><b>Débranchez tout</b> ce qui est branché sur la zone concernée : prises, multiprises, rallonges. Éteignez les gros appareils (four, plaques, chauffe-eau, radiateurs).</li>
<li><b>Réarmez une seule fois</b> : remontez franchement la manette. Si c’est un différentiel, remontez-le, puis le petit disjoncteur s’il est aussi descendu.</li>
<li><b>Ça tient ?</b> Rebranchez les appareils <b>un par un</b>, en attendant quelques secondes entre chaque.</li>
<li><b>Ça ressaute au moment d’un appareil précis ?</b> Vous tenez le coupable. Laissez-le débranché et faites-le vérifier ou réparer.</li>
<li><b>Ça ressaute immédiatement, même tout débranché ?</b> Le défaut vient de l’installation (prise, câble, luminaire). N’insistez pas : laissez ce circuit coupé et appelez un électricien.</li>
</ol>

<div class="callout">${icon('shield')}<div><b>Ce qu’il ne faut jamais faire</b><p>Maintenir la manette levée avec la main ou un objet. Réarmer en boucle. Remplacer un disjoncteur par un calibre plus élevé « pour qu’il arrête de sauter ». Ouvrir le capot du tableau ou une prise. Ces gestes suppriment la protection et peuvent provoquer un incendie.</p></div></div>

<h2 id="causes">Les causes les plus fréquentes</h2>
<p><b>La surcharge.</b> Four, plaques, lave-linge et radiateur d’appoint en même temps sur le même circuit : le disjoncteur fait son travail. Étalez l’utilisation des gros appareils, et évitez les multiprises en cascade.</p>
<p><b>Un appareil en défaut.</b> Lave-linge, lave-vaisselle, chauffe-eau, réfrigérateur ou radiateur ancien : une résistance abîmée suffit à faire sauter le différentiel, parfois seulement à un moment précis du cycle (chauffe, essorage).</p>
<p><b>L’humidité.</b> Ça saute quand il pleut ? Pensez aux prises et luminaires extérieurs, à la cave, au garage, à la salle de bain. Ne touchez pas un appareil mouillé.</p>
<p><b>Une prise ou une rallonge abîmée.</b> Câble pincé, fiche tordue, multiprise bon marché qui chauffe : remplacez-la.</p>

<h2 id="visio">Besoin d’un avis ? Montrez-le en visio</h2>
<p>Vous hésitez sur le disjoncteur concerné, ou ça ressaute sans que vous compreniez pourquoi ? Avec ${B}, un électricien vérifié (SIRET et assurance responsabilité civile professionnelle contrôlés) vous rejoint en visio : vous filmez votre tableau avec votre téléphone, il vous dit exactement quoi faire, et vous recevez un compte rendu écrit.</p>
<ul class="list">
<li>Visio de 15 minutes, tout de suite si un électricien est disponible, ou sur créneau.</li>
<li>Entre ${PRICE_MIN} et ${PRICE_MAX} € TTC selon l’intervenant, prix affiché avant de payer.</li>
<li>Remboursée si le problème n’est pas réglé ou s’il faut un déplacement. Dans ce cas, l’artisan peut vous proposer un devis.</li>
</ul>
<p>L’électricien ne vous fera faire que des gestes simples et sans risque, comme ceux de cette page.</p>
<div class="cta" style="margin-top:22px"><a class="btn btn-primary" href="index.html#telecharger">Télécharger ${B} ${icon('arrow')}</a><a class="btn btn-ghost" href="index.html#comment">Comment ça marche</a></div>
`,
    },
  ];
}
