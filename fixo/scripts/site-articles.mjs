// Articles « Conseils » du site public (référencement Google : une page par panne courante).
// Utilisé par scripts/make-site.mjs. Règles : gestes simples et sans risque uniquement, jamais d'ouverture
// du tableau ni de démontage ; signes de danger en premier (18 / 112) ; aucun chiffre ni avis inventé.
// Pour ajouter un article : une entrée de plus dans ARTICLES (le pied de page, l'index et sitemap.xml suivent).

export function articles({ B, icon, PRICE_MIN, PRICE_MAX }) {
  // Bloc commun de fin d'article : la visio Dépanlive, sans promesse de remboursement automatique.
  const visio = (who, show, pro = false) => `
<h2 id="visio">Besoin d’un avis ? Montrez-le en visio</h2>
<p>Vous hésitez, ou ça ne s’arrange pas ? Avec ${B}, ${who} vous rejoint en visio : vous filmez ${show} avec votre téléphone, il vous dit quoi faire, et vous recevez un compte rendu écrit.${pro ? ' Dans ce domaine, seuls des artisans vérifiés interviennent (SIRET et assurance responsabilité civile professionnelle contrôlés).' : ''}</p>
<ul class="list">
<li>Visio de 15 minutes, tout de suite si un intervenant est disponible, ou sur créneau.</li>
<li>Entre ${PRICE_MIN} et ${PRICE_MAX} € TTC selon l’intervenant, prix affiché avant de payer, débité après l’appel.</li>
<li>S’il faut un déplacement, un artisan peut vous proposer un devis ; si vous le signez, la visio vous est remboursée.</li>
</ul>
<p>L’intervenant ne vous fera faire que des gestes simples et sans risque, comme ceux de cette page.</p>
<div class="cta" style="margin-top:22px"><a class="btn btn-primary" href="index.html#telecharger">Télécharger ${B} ${icon('arrow')}</a><a class="btn btn-ghost" href="index.html#comment">Comment ça marche</a></div>
`;
  const danger = (title, text) => `<div class="safety" style="margin-top:0">${icon('alert')}<div><b>${title}</b><p>${text}</p></div></div>`;
  const never = (text) => `<div class="callout">${icon('shield')}<div><b>Ce qu’il ne faut pas faire</b><p>${text}</p></div></div>`;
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
<li>S’il faut un déplacement, l’artisan peut vous proposer un devis ; si vous le signez, la visio vous est remboursée.</li>
</ul>
<p>L’électricien ne vous fera faire que des gestes simples et sans risque, comme ceux de cette page.</p>
<div class="cta" style="margin-top:22px"><a class="btn btn-primary" href="index.html#telecharger">Télécharger ${B} ${icon('arrow')}</a><a class="btn btn-ghost" href="index.html#comment">Comment ça marche</a></div>
`,
    },
    {
      file: 'fuite-sous-evier.html',
      title: 'Fuite d’eau sous l’évier : que faire ?',
      menu: 'Fuite sous l’évier',
      description:
        'De l’eau sous l’évier ? Comment couper l’eau, trouver d’où vient la fuite (siphon, flexible, robinet) et les gestes simples pour limiter les dégâts.',
      kicker: 'Plomberie',
      published: '2026-12-22',
      readMinutes: 5,
      faq: [
        [
          'Comment savoir d’où vient une fuite sous l’évier ?',
          'Séchez tout avec un chiffon, posez du papier absorbant sous chaque raccord, puis faites couler l’eau chaude, ensuite l’eau froide, puis videz un évier plein. Le papier qui se mouille en premier indique la zone : arrivée d’eau (flexibles, robinets), robinet de l’évier, ou évacuation (bonde, siphon).',
        ],
        [
          'Une fuite au siphon est-elle grave ?',
          'Rarement. Elle ne coule que lorsque l’eau s’évacue, donc elle ne provoque pas d’inondation quand rien ne coule. Souvent, il suffit de resserrer l’écrou à la main ou de remettre le joint en place. Une fuite sur l’arrivée d’eau, elle, coule en permanence : coupez l’eau.',
        ],
        [
          'Où se trouve le robinet d’arrêt ?',
          'Il y a souvent un petit robinet sous l’évier, sur chaque tuyau d’arrivée (eau chaude et eau froide). Sinon, le robinet d’arrêt général est en général près du compteur d’eau : dans la cuisine, un placard technique, la cave, ou un regard à l’extérieur.',
        ],
        [
          'Qui paie une fuite d’eau dans un appartement en location ?',
          'Les petites réparations courantes (joints, flexibles) sont en général à la charge du locataire, les réparations plus lourdes à celle du propriétaire. En cas de dégât chez un voisin, prévenez votre assurance habitation rapidement. En cas de doute, regardez votre bail ou demandez à votre propriétaire.',
        ],
      ],
      body: `
${danger('D’abord : protégez-vous et protégez le logement', 'Si l’eau s’approche d’une prise, d’une multiprise ou d’un appareil électrique, ne marchez pas dans l’eau et ne touchez pas l’appareil : coupez le courant au tableau si vous pouvez le faire au sec. Si la fuite est importante, coupez l’eau tout de suite au robinet d’arrêt général.')}

<p>Une fuite sous l’évier, c’est très courant, et dans beaucoup de cas la cause est simple : un écrou desserré, un joint qui a bougé, un flexible fatigué. Voici comment limiter les dégâts et trouver d’où vient l’eau, sans outil ni démontage.</p>

<h2 id="couper">1. Coupez l’eau et videz le meuble</h2>
<ul class="list">
<li>Fermez les <b>petits robinets d’arrêt</b> sous l’évier (en tournant dans le sens des aiguilles d’une montre). S’il n’y en a pas, fermez le <b>robinet général</b> près du compteur.</li>
<li>Sortez tout ce qui est rangé sous l’évier, épongez, et posez une bassine ou un torchon sous la zone qui goutte.</li>
<li>Prenez une ou deux <b>photos</b> : utiles pour l’assurance, et pour montrer la situation à un professionnel.</li>
</ul>

<h2 id="trouver">2. Trouvez d’où vient la fuite</h2>
<p>Séchez tous les tuyaux, glissez du papier absorbant sous chaque raccord, rouvrez l’eau, puis testez une chose à la fois :</p>
<ol class="list">
<li><b>Sans rien faire couler</b>, ça goutte ? La fuite est sur l’<b>arrivée d’eau</b> : flexibles, raccords des robinets d’arrêt. Elle coule en permanence.</li>
<li><b>Seulement quand le robinet est ouvert</b> ? Regardez le pied du robinet de l’évier : l’eau peut couler le long du mitigeur et passer sous l’évier.</li>
<li><b>Seulement quand l’eau s’évacue</b> (évier qui se vide) ? La fuite est sur l’<b>évacuation</b> : bonde, siphon, tuyau vers le mur. C’est le cas le plus fréquent, et le moins grave.</li>
</ol>

<h2 id="gestes">3. Les gestes simples selon le cas</h2>
<p><b>Siphon ou bonde.</b> Les écrous en plastique se resserrent <b>à la main</b>, sans outil et sans forcer. S’il s’est desserré ou si le joint a glissé, dévissez, remettez le joint bien à plat, revissez à la main. Profitez-en pour vider le siphon dans une bassine : un siphon bouché déborde par les raccords.</p>
<p><b>Flexible d’arrivée.</b> Un flexible qui suinte, gonflé ou rouillé, ne se répare pas : il se remplace. En attendant, laissez son robinet d’arrêt fermé.</p>
<p><b>Robinet de l’évier.</b> Une fuite au pied du mitigeur vient souvent d’un joint ou d’une cartouche usée. Fermez l’eau sous l’évier quand vous ne vous en servez pas, et faites-le vérifier.</p>

${never('Serrer fort avec une pince un raccord en plastique (il se fend). Mettre du ruban adhésif ou de la colle sur un raccord sous pression. Laisser un flexible qui suinte sous pression pendant la nuit ou une absence. Toucher un appareil électrique les pieds dans l’eau.')}

<h2 id="pro">Quand appeler un plombier ?</h2>
<ul class="list">
<li>La fuite vient du mur, du sol, ou d’un tuyau encastré.</li>
<li>Le robinet d’arrêt est bloqué ou fuit lui-même.</li>
<li>L’eau a déjà coulé chez un voisin ou dans le plafond du dessous (prévenez aussi votre assurance).</li>
<li>Vous ne trouvez pas l’origine de la fuite.</li>
</ul>
${visio('un plombier ou un intervenant', 'le dessous de votre évier')}
`,
    },
    {
      file: 'chasse-eau-qui-coule.html',
      title: 'Chasse d’eau qui coule en continu : que faire ?',
      menu: 'Chasse d’eau qui coule',
      description:
        'Votre chasse d’eau coule sans arrêt ou se remplit toute seule ? Les causes (flotteur, joint, mécanisme) et les gestes simples pour l’arrêter.',
      kicker: 'Plomberie',
      published: '2026-12-22',
      readMinutes: 4,
      faq: [
        [
          'Une chasse d’eau qui coule consomme-t-elle beaucoup ?',
          'Oui, une chasse d’eau qui fuit en continu peut gaspiller beaucoup d’eau sans qu’on s’en rende compte, et faire grimper la facture. Mieux vaut la régler rapidement, et en attendant fermer le petit robinet d’arrivée des toilettes.',
        ],
        [
          'Comment savoir si ma chasse d’eau fuit ?',
          'Écoutez si le réservoir se remplit tout seul de temps en temps, regardez si un filet d’eau coule dans la cuvette. Une astuce : versez quelques gouttes de colorant alimentaire dans le réservoir, sans tirer la chasse. Si la couleur arrive dans la cuvette après quelques minutes, le joint du mécanisme fuit.',
        ],
        [
          'Peut-on soulever le couvercle du réservoir sans risque ?',
          'Oui. Le couvercle se soulève simplement (parfois après avoir dévissé le bouton poussoir). Posez-le à plat sur une serviette : il est en céramique et casse facilement. L’eau du réservoir est de l’eau propre du réseau.',
        ],
        [
          'Faut-il changer tout le mécanisme ?',
          'Pas forcément. Souvent, un flotteur mal réglé ou un joint encrassé suffit. Si le mécanisme est ancien ou cassé, il se remplace ; un plombier peut vous dire lequel convient à votre modèle.',
        ],
      ],
      body: `
<p>Une chasse d’eau qui coule sans arrêt, ou qui se remplit toute seule toutes les quelques minutes, c’est agaçant et ça gaspille de l’eau. Bonne nouvelle : la cause est presque toujours dans le réservoir, et elle se voit à l’œil nu.</p>

<h2 id="couper">1. Fermez l’arrivée d’eau des toilettes</h2>
<p>Un petit robinet se trouve en général sur le tuyau qui arrive au réservoir, près du mur ou du sol. Tournez-le dans le sens des aiguilles d’une montre. Tirez la chasse une fois : le réservoir se vide et ne se remplit plus.</p>

<h2 id="regarder">2. Ouvrez le réservoir et regardez</h2>
<p>Soulevez le couvercle (dévissez d’abord le bouton poussoir s’il traverse le couvercle) et posez-le à plat sur une serviette. Rouvrez légèrement l’arrivée d’eau et observez pendant que le réservoir se remplit :</p>
<ul class="list">
<li><b>L’eau monte jusqu’au tuyau de trop-plein et s’y déverse</b> (le tube vertical au milieu) : le <b>flotteur</b> est réglé trop haut ou coincé.</li>
<li><b>Le niveau reste bas, mais l’eau file dans la cuvette</b> : le <b>clapet ou le joint</b> au fond du réservoir ne ferme plus bien.</li>
<li><b>Le remplissage ne s’arrête jamais</b> même quand le flotteur est en haut : c’est le <b>robinet flotteur</b> qui est usé.</li>
</ul>

<h2 id="gestes">3. Les gestes simples</h2>
<p><b>Flotteur coincé.</b> Vérifiez qu’il monte et descend librement, sans frotter contre la paroi ou un autre élément. Repositionnez-le à la main.</p>
<p><b>Flotteur trop haut.</b> Beaucoup de mécanismes ont une petite vis ou une tige crantée pour baisser le niveau. Réglez-le pour que l’eau s’arrête environ 2 cm sous le haut du trop-plein.</p>
<p><b>Joint encrassé.</b> Videz le réservoir (arrivée fermée, chasse tirée), puis passez doucement une éponge sur le joint du clapet et son siège : un dépôt de calcaire suffit à le faire fuir. S’il est déformé ou fendu, il doit être remplacé.</p>
<p><b>Chaînette ou tige accrochée.</b> Sur les vieux modèles, une chaînette trop courte maintient le clapet ouvert : redonnez-lui un peu de mou.</p>

${never('Forcer sur les pièces en plastique du mécanisme. Poser le couvercle en céramique en équilibre (il casse). Utiliser un produit agressif (acide, javel pure) sur les joints. Dévisser les raccords d’arrivée sans avoir fermé l’eau.')}

<h2 id="pro">Quand faire appel à un pro ?</h2>
<ul class="list">
<li>Le robinet d’arrivée des toilettes ne ferme pas ou fuit.</li>
<li>Le mécanisme est cassé ou vous ne savez pas quelle pièce racheter.</li>
<li>L’eau fuit sous la cuvette ou au pied des toilettes.</li>
<li>Il s’agit d’un WC suspendu avec bâti dans le mur.</li>
</ul>
${visio('un plombier ou un intervenant', 'l’intérieur de votre réservoir')}
`,
    },
    {
      file: 'lave-linge-ne-vidange-pas.html',
      title: 'Lave-linge qui ne vidange plus : que faire ?',
      menu: 'Lave-linge qui ne vidange plus',
      description:
        'Votre machine à laver reste pleine d’eau ou affiche un code erreur de vidange ? Les vérifications simples (filtre, tuyau) avant d’appeler un réparateur.',
      kicker: 'Électroménager',
      published: '2026-12-22',
      readMinutes: 5,
      faq: [
        [
          'Comment ouvrir la porte d’un lave-linge plein d’eau ?',
          'Ne forcez jamais la porte : elle reste verrouillée tant qu’il y a de l’eau. Débranchez la machine, attendez que l’eau refroidisse, puis videz-la par le petit tuyau de vidange d’urgence ou le filtre (souvent derrière une trappe en bas, à l’avant), dans une bassine basse et avec des serpillières. La porte se déverrouille ensuite, parfois après quelques minutes.',
        ],
        [
          'Que veut dire le code erreur affiché par ma machine ?',
          'Chaque marque a ses propres codes : le même code ne veut pas dire la même chose d’une marque à l’autre. La notice ou le site du fabricant donne la signification exacte. Beaucoup de codes de vidange indiquent simplement un filtre bouché ou un tuyau plié.',
        ],
        [
          'À quelle fréquence nettoyer le filtre du lave-linge ?',
          'La plupart des fabricants conseillent de le vérifier régulièrement, par exemple tous les quelques mois, et dès que la machine vidange mal. On y retrouve souvent des pièces, des boutons, des élastiques ou des chaussettes de bébé.',
        ],
        [
          'Ma machine fait sauter le disjoncteur, que faire ?',
          'Débranchez-la et ne la rebranchez pas : un défaut électrique (résistance, moteur, fuite d’eau interne) est probable. Faites-la vérifier par un réparateur. Notre article sur le disjoncteur qui saute explique comment le confirmer sans risque.',
        ],
      ],
      body: `
${danger('D’abord : sécurité', 'Débranchez toujours la machine avant toute vérification. Si de l’eau a coulé sous ou autour de la machine, ne touchez pas la prise les pieds dans l’eau : coupez le courant au tableau. Si l’eau est chaude (lavage à 60 ou 90 °C), attendez qu’elle refroidisse avant de vider.')}

<p>Le linge baigne dans l’eau, la machine affiche un code, ou elle n’essore plus ? Dans beaucoup de cas, la vidange est simplement bloquée par le filtre ou par un tuyau plié. Voici les vérifications à faire vous-même, sans démonter la machine.</p>

<h2 id="simple">1. Les vérifications de 30 secondes</h2>
<ul class="list">
<li><b>Le programme est-il terminé ?</b> Certains programmes (laine, délicat, « arrêt cuve pleine ») s’arrêtent volontairement avec de l’eau. Lancez un programme « vidange » ou « essorage » seul.</li>
<li><b>Le tuyau de vidange</b> (à l’arrière) est-il plié, écrasé contre le mur ou coincé derrière la machine ? Redressez-le.</li>
<li><b>L’évacuation</b> (siphon ou évier où arrive le tuyau) est-elle bouchée ? Si l’eau remonte dans l’évier voisin, c’est l’évacuation du logement, pas la machine.</li>
<li><b>Le code erreur</b> : notez-le et cherchez-le dans la notice ou sur le site du fabricant, car il dépend de la marque.</li>
</ul>

<h2 id="filtre">2. Nettoyez le filtre de vidange</h2>
<p>C’est la cause la plus fréquente. Sur la plupart des lave-linge à hublot, le filtre est en bas à l’avant, derrière une petite trappe.</p>
<ol class="list">
<li>Machine <b>débranchée</b>, eau froide. Posez des serpillières et une bassine basse (un plat à four fait l’affaire).</li>
<li>S’il y a un petit tuyau de vidange d’urgence à côté du filtre, sortez-le et videz l’eau doucement dans la bassine, en plusieurs fois.</li>
<li>Dévissez ensuite le filtre lentement (il reste toujours un peu d’eau), retirez ce qui le bloque, rincez-le sous le robinet.</li>
<li>Revissez-le bien à fond, refermez la trappe, rebranchez et lancez une vidange.</li>
</ol>

${never('Forcer la porte d’une machine pleine. Ouvrir le capot ou l’arrière de la machine. Vider de l’eau brûlante. Relancer en boucle une machine qui affiche toujours la même erreur. Laisser tourner une machine qui fuit ou qui fait sauter le disjoncteur.')}

<h2 id="pro">Quand faire appel à un réparateur ?</h2>
<ul class="list">
<li>Le filtre est propre, le tuyau est droit, et l’erreur revient : la pompe de vidange peut être en cause.</li>
<li>La machine fait un bruit anormal, sent le brûlé ou fait sauter le disjoncteur.</li>
<li>De l’eau fuit sous la machine pendant le lavage.</li>
</ul>
<p>Avant de faire déplacer un réparateur, une visio permet souvent de savoir si la panne vaut la peine d’être réparée, et de venir avec la bonne pièce.</p>
${visio('un intervenant', 'votre machine et son affichage')}
`,
    },
    {
      file: 'chaudiere-en-panne.html',
      title: 'Chaudière en panne : les vérifications avant d’appeler',
      menu: 'Chaudière en panne',
      description:
        'Plus de chauffage ni d’eau chaude ? Les vérifications simples et sans risque (pression, thermostat, réarmement) avant d’appeler un chauffagiste, et les signes de danger.',
      kicker: 'Chauffage',
      published: '2026-12-22',
      readMinutes: 5,
      faq: [
        [
          'Quelle pression doit afficher ma chaudière ?',
          'Pour la plupart des chaudières murales, l’aiguille ou l’écran indique en général entre 1 et 2 bars chauffage froid. Si la pression est trop basse, la chaudière se met souvent en sécurité. La valeur exacte et la façon de remettre de l’eau sont indiquées dans la notice de votre modèle.',
        ],
        [
          'Puis-je réarmer ma chaudière moi-même ?',
          'Oui, une fois, avec le bouton prévu (souvent « reset » ou une flamme barrée), si la notice le prévoit et qu’il n’y a aucune odeur de gaz. Si elle se remet en défaut aussitôt ou plusieurs fois, n’insistez pas et faites appel à un chauffagiste.',
        ],
        [
          'L’entretien de la chaudière est-il obligatoire ?',
          'Oui : en France, les chaudières (gaz, fioul, bois) d’une certaine puissance doivent être entretenues chaque année par un professionnel, qui remet une attestation. Un entretien régulier limite aussi les pannes en plein hiver.',
        ],
        [
          'Que faire en cas d’odeur de gaz ?',
          'N’allumez ni n’éteignez aucun appareil électrique ou interrupteur, ne faites pas de flamme, ouvrez les fenêtres, fermez le robinet de gaz si vous pouvez le faire sans risque, sortez du logement, puis appelez depuis l’extérieur le numéro d’urgence sécurité gaz de votre distributeur (indiqué sur votre facture ; pour GRDF : 0 800 47 33 33) ou le 112.',
        ],
      ],
      body: `
${danger('D’abord : odeur de gaz ou de fumée ?', 'Odeur de gaz, de brûlé, fumée, ou maux de tête et nausées chez plusieurs personnes (signe possible de monoxyde de carbone) : ne touchez à aucun interrupteur, n’allumez rien, ouvrez les fenêtres, sortez du logement et appelez depuis l’extérieur le 112, le 18, ou le numéro d’urgence gaz de votre distributeur (indiqué sur votre facture). Aucune vérification ci-dessous dans ce cas.')}

<p>Plus de chauffage, plus d’eau chaude, un voyant rouge ou un code qui clignote ? Avant d’appeler, quelques vérifications simples permettent souvent de relancer la chaudière, ou au moins de donner les bonnes informations au chauffagiste. Rien ici ne demande d’ouvrir la chaudière.</p>

<h2 id="simple">1. Les vérifications évidentes (mais fréquentes)</h2>
<ul class="list">
<li><b>Le courant</b> : la chaudière a-t-elle un écran ou un voyant allumé ? Sinon, vérifiez la prise ou le disjoncteur de la chaudière au tableau.</li>
<li><b>Le thermostat</b> : est-il réglé assez haut, en mode chauffage (et pas « été » ou « hors gel ») ? Ses piles sont-elles à plat ?</li>
<li><b>Le gaz</b> : les plaques de cuisson au gaz fonctionnent-elles ? Le robinet de gaz de la chaudière est-il ouvert ? Une coupure ou des travaux ont-ils été annoncés dans le quartier ?</li>
<li><b>Le code erreur</b> : notez-le, avec la marque et le modèle (sur une étiquette de la chaudière). La notice explique ce qu’il signifie.</li>
</ul>

<h2 id="pression">2. Regardez la pression</h2>
<p>Sur la façade, un manomètre (aiguille ou chiffre en « bar ») indique la pression du circuit de chauffage. Sur la plupart des chaudières murales, elle se situe en général entre 1 et 2 bars, chauffage froid.</p>
<ul class="list">
<li><b>Pression trop basse</b> : c’est une cause fréquente de mise en sécurité. La remise à niveau se fait avec un petit robinet de remplissage, <b>en suivant la notice de votre modèle</b>. Si la pression rebaisse rapidement, il y a probablement une fuite : faites intervenir un chauffagiste.</li>
<li><b>Pression trop haute</b> : n’intervenez pas vous-même, appelez un professionnel.</li>
</ul>

<h2 id="reset">3. Réarmez une seule fois</h2>
<p>Si la notice le prévoit, appuyez <b>une fois</b> sur le bouton de réarmement (« reset », flamme barrée…). Si la chaudière repart, surveillez-la. Si elle se remet en défaut aussitôt, n’insistez pas.</p>

${never('Ouvrir le capot de la chaudière. Toucher aux raccords de gaz. Réarmer en boucle. Boucher une grille d’aération ou la ventouse. Utiliser un chauffage d’appoint à combustion (pétrole, gaz) dans une pièce fermée en attendant la réparation.')}

<h2 id="pro">Quand appeler un chauffagiste ?</h2>
<ul class="list">
<li>La chaudière se remet en défaut après un réarmement.</li>
<li>La pression baisse régulièrement, ou de l’eau coule sous la chaudière.</li>
<li>La flamme est jaune ou orange au lieu de bleue, ou des traces noires apparaissent.</li>
<li>L’entretien annuel n’a pas été fait depuis plus d’un an.</li>
</ul>
${visio('un chauffagiste vérifié', 'votre chaudière, son écran et son manomètre', true)}
`,
    },
    {
      file: 'vmc-bruyante-ou-en-panne.html',
      title: 'VMC bruyante ou qui ne fonctionne plus : que faire ?',
      menu: 'VMC bruyante ou en panne',
      description:
        'Votre VMC fait du bruit, n’aspire plus ou s’est arrêtée ? Les vérifications simples (bouches, interrupteur, entretien) et quand faire appel à un pro.',
      kicker: 'VMC',
      published: '2026-12-22',
      readMinutes: 4,
      faq: [
        [
          'Comment savoir si ma VMC fonctionne ?',
          'Approchez une feuille de papier toilette d’une bouche d’extraction (cuisine, salle de bain, WC) : elle doit être légèrement aspirée et rester collée. Si elle tombe, la VMC est arrêtée, très encrassée, ou un conduit est bouché ou débranché.',
        ],
        [
          'Peut-on arrêter la VMC pour éviter le bruit ?',
          'Non, c’est déconseillé : sans ventilation, l’humidité s’accumule, ce qui favorise les moisissures, la condensation sur les fenêtres et la dégradation de la qualité de l’air. Mieux vaut trouver la cause du bruit.',
        ],
        [
          'À quelle fréquence nettoyer les bouches de VMC ?',
          'On conseille souvent un nettoyage des bouches plusieurs fois par an, et plus souvent dans la cuisine où les graisses s’accumulent. L’entretien du caisson et des conduits est à confier à un professionnel, en général tous les quelques années selon l’installation.',
        ],
        [
          'Ma VMC fait un bruit de sifflement, est-ce grave ?',
          'Un sifflement vient souvent d’une bouche encrassée, mal fixée, ou de la mauvaise bouche (débit inadapté à la pièce). Commencez par nettoyer et remettre les bouches bien en place. Un claquement ou un grincement venant du caisson peut indiquer un moteur fatigué : faites-le vérifier.',
        ],
      ],
      body: `
${danger('D’abord : sécurité', 'Odeur de brûlé ou de chaud venant d’une bouche ou du caisson, fumée, VMC qui fait sauter le disjoncteur : coupez la VMC à son interrupteur ou au tableau si vous pouvez le faire sans risque, et faites appel à un professionnel. En cas de fumée, appelez le 18 ou le 112.')}

<p>La VMC (ventilation mécanique contrôlée) renouvelle l’air et évacue l’humidité. Quand elle devient bruyante ou s’arrête, les fenêtres se couvrent de buée, les odeurs restent, et les moisissures peuvent apparaître. Voici quoi vérifier avant d’appeler.</p>

<h2 id="test">1. Vérifiez qu’elle tourne</h2>
<ul class="list">
<li><b>Le test du papier</b> : approchez une feuille de papier toilette d’une bouche dans la salle de bain ou les WC. Elle doit être aspirée.</li>
<li><b>L’interrupteur</b> : beaucoup de VMC ont un interrupteur dédié (souvent marqué « VMC », parfois avec une position « petite » et « grande vitesse ») ou un disjoncteur à part au tableau. Vérifiez qu’il est en marche.</li>
<li><b>Plusieurs bouches</b> : si une seule bouche n’aspire plus, le problème est local (bouche ou conduit). Si aucune n’aspire, c’est le moteur ou l’alimentation.</li>
</ul>

<h2 id="bouches">2. Nettoyez les bouches</h2>
<p>Des bouches encrassées réduisent le débit et font siffler la ventilation. C’est le geste d’entretien le plus utile, et il est sans risque.</p>
<ol class="list">
<li>Retirez la bouche en tirant doucement ou en la tournant (elle est en général clipsée). Ne tirez pas sur le conduit.</li>
<li>Lavez-la à l’eau chaude savonneuse, rincez, laissez sécher complètement.</li>
<li>Remettez-la <b>à sa place d’origine</b> : chaque bouche a un débit adapté à sa pièce, ne les intervertissez pas.</li>
</ol>

<h2 id="bruit">3. D’où vient le bruit ?</h2>
<p><b>Sifflement aux bouches</b> : bouche sale, mal fixée ou déformée. Nettoyez et repositionnez.</p>
<p><b>Ronronnement fort, vibrations</b> venant des combles ou d’un placard : le caisson ou ses fixations. <b>Claquement ou grincement</b> : souvent le moteur ou ses roulements. Dans ces cas, faites appel à un pro.</p>

${never('Boucher une bouche ou une entrée d’air (au-dessus des fenêtres) pour faire moins de bruit. Débrancher ou couper durablement la VMC. Monter dans des combles non aménagés ou ouvrir le caisson sous tension. Raccorder une hotte ou un sèche-linge sur la VMC.')}

<h2 id="pro">Quand appeler un professionnel ?</h2>
<ul class="list">
<li>Aucune bouche n’aspire alors que l’interrupteur et le disjoncteur sont en marche.</li>
<li>Le bruit vient du caisson, ou la VMC chauffe ou sent le chaud.</li>
<li>Un conduit semble débranché, écrasé ou percé.</li>
<li>L’humidité et les moisissures persistent malgré une VMC qui tourne.</li>
</ul>
${visio('un artisan vérifié', 'vos bouches, votre interrupteur ou votre caisson', true)}
`,
    },
    {
      file: 'prise-qui-ne-marche-plus.html',
      title: 'Une prise électrique ne marche plus : que faire ?',
      menu: 'Prise qui ne marche plus',
      description:
        'Une prise ne fonctionne plus, ou toute une rangée ? Les vérifications simples et sans risque (appareil, interrupteur, disjoncteur) et quand appeler un électricien.',
      kicker: 'Électricité',
      published: '2026-12-23',
      readMinutes: 4,
      faq: [
        [
          'Pourquoi une seule prise ne marche plus ?',
          'Souvent, ce n’est pas la prise : c’est l’appareil, la multiprise ou la rallonge. Sinon, la prise peut être commandée par un interrupteur mural (fréquent dans les salons et chambres), ou un fil s’est desserré à l’intérieur : dans ce dernier cas, c’est un travail d’électricien.',
        ],
        [
          'Plusieurs prises d’une même pièce ne marchent plus, pourquoi ?',
          'Les prises d’une pièce sont souvent sur le même circuit. Si elles sont toutes coupées, le disjoncteur de ce circuit a probablement sauté : regardez le tableau électrique et suivez notre article sur le disjoncteur qui saute.',
        ],
        [
          'Puis-je changer une prise moi-même ?',
          'C’est un travail électrique qui demande de couper le bon circuit, de vérifier l’absence de tension et de respecter les règles de raccordement. En cas de doute, faites-le faire par un électricien. Une prise noircie, qui chauffe ou qui grésille doit être remplacée rapidement.',
        ],
        [
          'Une prise chaude est-elle dangereuse ?',
          'Oui. Une prise ou une fiche chaude, noircie ou qui sent le brûlé signale un mauvais contact ou une surcharge, qui peut provoquer un incendie. Débranchez si vous pouvez le faire sans risque, coupez le circuit au tableau et faites intervenir un électricien.',
        ],
      ],
      body: `
${danger('D’abord : y a-t-il un danger ?', 'Prise noircie, fondue, chaude, qui grésille ou sent le brûlé, étincelles : ne la touchez plus, ne branchez rien dessus. Coupez le circuit au tableau si vous pouvez le faire sans risque. En cas de fumée ou de flamme, éloignez-vous et appelez le 18 ou le 112.')}

<p>Une prise qui ne donne plus de courant, c’est fréquent, et la cause est souvent ailleurs que dans la prise elle-même. Voici comment trouver d’où vient le problème, sans outil et sans démonter quoi que ce soit.</p>

<h2 id="appareil">1. Est-ce bien la prise ?</h2>
<ul class="list">
<li><b>Testez avec un autre appareil</b> qui marche à coup sûr (une lampe, un chargeur de téléphone).</li>
<li><b>Branchez l’appareil en direct</b>, sans multiprise ni rallonge : un interrupteur de multiprise éteint ou une rallonge abîmée trompe souvent.</li>
<li><b>Essayez la prise d’à côté</b> : si elle marche, le problème est limité à une prise.</li>
</ul>

<h2 id="interrupteur">2. La prise est-elle commandée par un interrupteur ?</h2>
<p>Dans beaucoup de salons et de chambres, une prise (souvent celle d’une lampe) s’allume avec un interrupteur mural, parfois près de la porte. Basculez les interrupteurs de la pièce et réessayez.</p>

<h2 id="tableau">3. Regardez le tableau électrique</h2>
<p>Ouvrez la porte du tableau (sans démonter le capot) et cherchez une manette tournée vers le bas. Si toutes les prises d’une pièce sont coupées, c’est très probablement le disjoncteur de ce circuit : suivez notre article <a href="disjoncteur-qui-saute.html">Mon disjoncteur saute : que faire ?</a></p>

${never('Ouvrir la prise ou retirer sa plaque. Glisser un objet dans les alvéoles. Brancher une multiprise sur une autre multiprise pour contourner une prise morte. Utiliser une prise qui chauffe ou qui est fendue. Remplacer un disjoncteur par un calibre supérieur.')}

<h2 id="pro">Quand appeler un électricien ?</h2>
<ul class="list">
<li>Une seule prise est morte alors que l’appareil, l’interrupteur et le disjoncteur sont bons.</li>
<li>La prise bouge dans le mur, est fendue, noircie ou chauffe.</li>
<li>Le disjoncteur ressaute dès que vous branchez quelque chose sur cette prise.</li>
</ul>
${visio('un électricien vérifié', 'la prise et votre tableau électrique', true)}
`,
    },
    {
      file: 'borne-recharge-ne-charge-pas.html',
      title: 'Borne de recharge qui ne charge pas : que vérifier ?',
      menu: 'Borne qui ne charge pas',
      description:
        'Votre borne de recharge à domicile ne lance pas la charge ou s’arrête ? Les vérifications simples (câble, voiture, programmation, disjoncteur) avant d’appeler un installateur.',
      kicker: 'Borne de recharge',
      published: '2026-12-23',
      readMinutes: 5,
      faq: [
        [
          'Pourquoi ma voiture électrique ne charge pas sur ma borne ?',
          'Les causes les plus fréquentes sont simples : câble mal enclenché d’un côté, charge programmée en heures creuses (dans la voiture ou l’application de la borne), limite de charge déjà atteinte, badge ou application non validé, ou disjoncteur de la borne coupé.',
        ],
        [
          'Que signifie le voyant rouge de ma borne ?',
          'Chaque fabricant a ses propres codes de voyants et de couleurs. La notice ou l’application de la borne indique leur signification. Un voyant de défaut signale souvent un problème de câble, de communication avec la voiture, ou un déclenchement de protection.',
        ],
        [
          'Puis-je réarmer le disjoncteur de ma borne ?',
          'Oui, une fois, comme pour n’importe quel disjoncteur, après avoir débranché le câble de la voiture. S’il ressaute, n’insistez pas : une borne et sa ligne dédiée doivent être contrôlées par un installateur qualifié pour la recharge des véhicules électriques (qualification IRVE).',
        ],
        [
          'Puis-je charger sur une prise classique en attendant ?',
          'Seulement avec le câble fourni avec la voiture, sur une prise en bon état et adaptée, sans rallonge ni multiprise. Une prise domestique classique n’est pas faite pour des charges longues et répétées : en cas de prise qui chauffe, arrêtez.',
        ],
      ],
      body: `
${danger('D’abord : sécurité', 'Câble ou prise de la borne abîmé, fondu, chaud ou qui sent le brûlé, borne qui grésille ou fume : ne branchez pas, ne touchez pas. Coupez la borne à son disjoncteur au tableau si vous pouvez le faire sans risque. En cas de fumée, éloignez-vous et appelez le 18 ou le 112.')}

<p>La voiture est branchée, mais rien ne se passe, ou la charge s’arrête au bout de quelques minutes ? Dans beaucoup de cas, ce n’est pas une panne de la borne : un réglage, un câble mal enclenché ou une protection déclenchée suffit. Voici quoi vérifier, sans ouvrir la borne.</p>

<h2 id="cable">1. Le câble et la prise</h2>
<ul class="list">
<li><b>Débranchez et rebranchez</b> le câble côté voiture <b>et</b> côté borne (si le câble n’est pas attaché), en enfonçant franchement jusqu’au clic.</li>
<li>Vérifiez que la trappe de charge est bien ouverte et que la voiture est déverrouillée si elle l’exige pour démarrer la charge.</li>
<li>Regardez l’état du câble et des fiches : pas de broche tordue, pas de saleté ni d’humidité.</li>
</ul>

<h2 id="voiture">2. Les réglages de la voiture et de la borne</h2>
<ul class="list">
<li><b>Charge programmée</b> : beaucoup de voitures et de bornes attendent les heures creuses. Vérifiez la programmation dans la voiture et dans l’application de la borne.</li>
<li><b>Limite de charge</b> : si la batterie a déjà atteint la limite réglée (par exemple 80 %), la charge ne démarre pas.</li>
<li><b>Authentification</b> : certaines bornes demandent un badge ou une validation dans l’application.</li>
<li><b>Mises à jour</b> : une mise à jour de la voiture ou de la borne en cours peut bloquer la charge pendant quelques minutes.</li>
</ul>

<h2 id="tableau">3. Le disjoncteur de la borne</h2>
<p>Une borne a en général sa propre protection au tableau électrique (disjoncteur et différentiel dédiés). Si la borne est éteinte (aucun voyant), regardez si une de ces manettes est tombée. Câble débranché de la voiture, réarmez <b>une seule fois</b>. Si elle ressaute, n’insistez pas.</p>
<p>La charge s’arrête quand le four ou le chauffage tourne ? Certaines installations limitent ou coupent la charge pour ne pas dépasser la puissance de l’abonnement : c’est un réglage à voir avec votre installateur.</p>

${never('Ouvrir le boîtier de la borne. Utiliser un câble abîmé ou une rallonge. Réarmer en boucle un disjoncteur qui saute. Brancher la voiture sur une multiprise. Faire installer ou modifier une borne par une personne non qualifiée IRVE.')}

<h2 id="pro">Quand appeler l’installateur ?</h2>
<ul class="list">
<li>La borne reste éteinte alors que ses disjoncteurs sont levés.</li>
<li>Le disjoncteur ou le différentiel de la borne saute à chaque charge.</li>
<li>Un voyant de défaut reste allumé après avoir rebranché et redémarré la charge.</li>
<li>La charge est beaucoup plus lente qu’avant sans raison.</li>
</ul>
${visio('un électricien vérifié', 'votre borne, ses voyants et le câble', true)}
`,
    },
    {
      file: 'serrure-bloquee.html',
      title: 'Serrure bloquée ou clé qui ne tourne plus : que faire ?',
      menu: 'Serrure bloquée',
      description:
        'La clé ne tourne plus, la serrure force ou la porte ne ferme plus ? Les gestes simples pour débloquer sans abîmer, et les conseils pour éviter les arnaques au dépannage.',
      kicker: 'Serrurerie',
      published: '2026-12-23',
      readMinutes: 4,
      faq: [
        [
          'Pourquoi ma clé ne tourne plus dans la serrure ?',
          'Souvent parce que la porte a bougé : le pêne (la partie qui sort de la serrure) frotte contre la gâche du cadre. Cela arrive avec les variations de température et d’humidité. Une serrure encrassée, une clé usée ou une copie mal taillée sont les autres causes fréquentes.',
        ],
        [
          'Quel produit mettre dans une serrure qui force ?',
          'Un lubrifiant prévu pour les serrures (en spray, souvent à base de graphite ou de PTFE). Évitez l’huile de cuisine ou la graisse épaisse, qui attirent la poussière et finissent par coller le mécanisme.',
        ],
        [
          'Je suis enfermé dehors : que faire ?',
          'Vérifiez d’abord les autres accès (porte de service, fenêtre accessible sans danger), un double chez un proche, votre propriétaire ou le gardien. Si vous appelez un serrurier, demandez un prix ou un devis avant l’intervention, méfiez-vous des numéros trouvés sur des prospectus anonymes, et vérifiez s’il existe une assistance dans votre contrat d’assurance habitation.',
        ],
        [
          'Ma clé s’est cassée dans la serrure, que faire ?',
          'Ne forcez pas avec un autre objet : vous risquez de l’enfoncer davantage. Si un morceau dépasse, on peut parfois le saisir doucement avec une pince fine. Sinon, faites appel à un serrurier, en demandant le prix avant l’intervention.',
        ],
      ],
      body: `
<p>La clé entre mais ne tourne pas, la porte ne se verrouille plus, ou il faut soulever la poignée pour fermer à clé ? Dans beaucoup de cas, la serrure n’est pas cassée : la porte a simplement bougé, ou le mécanisme est encrassé. Voici les gestes simples, sans démonter la serrure.</p>

<h2 id="porte">1. Vérifiez si c’est la porte qui frotte</h2>
<ul class="list">
<li><b>Porte ouverte</b>, tournez la clé : si elle tourne normalement, la serrure va bien, c’est l’alignement de la porte qui coince.</li>
<li><b>Porte fermée</b>, essayez en <b>poussant</b> ou en <b>tirant</b> légèrement la porte, ou en soulevant un peu la poignée, pendant que vous tournez la clé. Si ça passe, le pêne frotte contre la gâche.</li>
<li>Une porte qui a bougé se règle (gonds, gâche) : c’est simple pour un professionnel, et ça évite de casser la serrure à force de forcer.</li>
</ul>

<h2 id="cle">2. La clé et la serrure</h2>
<ul class="list">
<li><b>Essayez un double</b> : une clé usée ou une copie mal taillée est une cause fréquente.</li>
<li><b>Lubrifiez</b> avec un produit prévu pour les serrures (graphite ou PTFE) : une courte pulvérisation dans le cylindre, puis quelques allers-retours de clé, sans forcer.</li>
<li><b>Par grand froid</b>, une serrure extérieure peut geler : un dégivrant pour serrure fait l’affaire. Ne versez jamais d’eau chaude.</li>
</ul>

${never('Forcer la clé avec une pince ou un levier (elle casse dans la serrure). Mettre de l’huile de cuisine, de la colle ou de l’eau. Démonter le cylindre sans savoir le remonter. Appeler un numéro de dépannage anonyme sans demander de prix avant l’intervention.')}

<h2 id="arnaques">Bien choisir un serrurier en urgence</h2>
<p>Les dépannages de serrurerie font partie des secteurs où les abus sont fréquents. Quelques réflexes :</p>
<ul class="list">
<li>Demandez <b>le prix ou un devis avant</b> toute intervention, y compris le déplacement.</li>
<li>Méfiez-vous des prospectus qui imitent un document officiel ou de votre mairie.</li>
<li>Vérifiez si votre <b>assurance habitation</b> ou votre carte bancaire inclut une assistance.</li>
<li>Exigez une <b>facture détaillée</b>.</li>
</ul>

<h2 id="pro">Quand faire appel à un pro ?</h2>
<ul class="list">
<li>La porte frotte et doit être réglée.</li>
<li>La clé est cassée dans la serrure, ou la serrure tourne dans le vide.</li>
<li>Après une tentative d’effraction : prévenez aussi la police et votre assurance.</li>
</ul>
${visio('un artisan ou un intervenant', 'votre porte et votre serrure')}
`,
    },
    {
      file: 'lave-vaisselle-lave-mal.html',
      title: 'Lave-vaisselle qui lave mal : que faire ?',
      menu: 'Lave-vaisselle qui lave mal',
      description:
        'Vaisselle encore sale, traces blanches ou dépôts ? Les vérifications simples (filtre, bras de lavage, sel, chargement) pour un lave-vaisselle qui lave de nouveau bien.',
      kicker: 'Électroménager',
      published: '2026-12-23',
      readMinutes: 4,
      faq: [
        [
          'Pourquoi ma vaisselle ressort sale du lave-vaisselle ?',
          'Les causes les plus fréquentes sont un filtre encrassé au fond de la cuve, des trous bouchés sur les bras de lavage, un chargement qui empêche les bras de tourner, ou un programme trop court pour le niveau de saleté.',
        ],
        [
          'D’où viennent les traces blanches sur les verres ?',
          'Souvent du calcaire : il manque du sel régénérant, ou le réglage de dureté de l’eau est trop bas. Le liquide de rinçage aide aussi à éviter les traces. La notice explique comment régler la dureté de l’eau selon votre commune.',
        ],
        [
          'À quelle fréquence nettoyer le filtre du lave-vaisselle ?',
          'Beaucoup de fabricants conseillent de le vérifier régulièrement, par exemple une fois par semaine à une fois par mois selon l’utilisation. Un filtre propre améliore le lavage et évite les mauvaises odeurs.',
        ],
        [
          'Mon lave-vaisselle reste plein d’eau, que faire ?',
          'Débranchez-le, puis vérifiez le filtre au fond de la cuve et le tuyau de vidange à l’arrière (plié ou écrasé). Si l’eau reste après ça, la pompe de vidange peut être en cause : faites appel à un réparateur.',
        ],
      ],
      body: `
${danger('D’abord : sécurité', 'Débranchez le lave-vaisselle (ou coupez son disjoncteur) avant de mettre les mains dans la cuve. Attention aux couteaux posés pointe en haut. Si de l’eau a coulé sous le meuble ou si l’appareil fait sauter le disjoncteur, ne le relancez pas et faites-le vérifier.')}

<p>Des restes collés, un film gras, des verres ternes ? Un lave-vaisselle qui lave mal n’est souvent pas en panne : il a surtout besoin d’un peu d’entretien. Voici les vérifications à faire, sans démonter l’appareil.</p>

<h2 id="filtre">1. Nettoyez le filtre</h2>
<p>Au fond de la cuve, sous le bras de lavage du bas, se trouve un filtre (souvent un cylindre qui se dévisse d’un quart de tour).</p>
<ol class="list">
<li>Machine débranchée, retirez le panier du bas.</li>
<li>Dévissez et sortez le filtre, rincez-le sous l’eau chaude avec une brosse douce.</li>
<li>Retirez les débris visibles dans son logement (morceaux de verre, noyaux, étiquettes).</li>
<li>Remettez-le bien en place et verrouillé : un filtre mal remis peut abîmer la pompe.</li>
</ol>

<h2 id="bras">2. Vérifiez les bras de lavage</h2>
<ul class="list">
<li>Faites-les tourner à la main : ils doivent tourner librement, sans toucher la vaisselle ni les paniers.</li>
<li>Regardez leurs petits trous : s’ils sont bouchés (calcaire, pépins), débouchez-les avec un cure-dent. La plupart des bras se retirent facilement pour être rincés (voir la notice).</li>
</ul>

<h2 id="produits">3. Sel, rinçage et chargement</h2>
<ul class="list">
<li><b>Sel régénérant</b> : remplissez le réservoir (au fond de la cuve) si le voyant est allumé, et vérifiez le réglage de dureté de l’eau.</li>
<li><b>Liquide de rinçage</b> : un réservoir vide laisse des traces et des gouttes.</li>
<li><b>Chargement</b> : pas de plats qui bloquent le bras ou le distributeur de pastille, rien de trop serré, côté sale tourné vers le centre.</li>
<li><b>Programme</b> : les programmes « éco » sont longs et à température modérée ; pour une vaisselle très sale, choisissez un programme plus intensif.</li>
</ul>

${never('Démonter le panneau ou l’arrière de l’appareil. Utiliser du liquide vaisselle à main (la mousse déborde). Mettre du sel de cuisine à la place du sel régénérant. Relancer un appareil qui fuit ou fait sauter le disjoncteur.')}

<h2 id="pro">Quand faire appel à un réparateur ?</h2>
<ul class="list">
<li>L’eau ne chauffe plus (vaisselle froide en fin de cycle).</li>
<li>L’appareil reste plein d’eau malgré un filtre propre et un tuyau droit.</li>
<li>Un code erreur revient malgré l’entretien.</li>
<li>Il fuit ou fait du bruit anormal.</li>
</ul>
${visio('un intervenant', 'l’intérieur de votre lave-vaisselle et son affichage')}
`,
    },
    {
      file: 'radiateur-froid-en-haut.html',
      title: 'Radiateur froid en haut et chaud en bas : que faire ?',
      menu: 'Radiateur froid en haut',
      description:
        'Votre radiateur à eau est froid en haut, ou froid en bas, ou glougloute ? Comment le purger sans risque, vérifier la pression de la chaudière, et quand appeler un chauffagiste.',
      kicker: 'Chauffage',
      published: '2026-12-23',
      readMinutes: 4,
      faq: [
        [
          'Pourquoi mon radiateur est froid en haut ?',
          'Presque toujours à cause de l’air dans le radiateur : l’air remonte en haut et empêche l’eau chaude d’y circuler. On le retire en purgeant le radiateur, avec la petite vis située en haut, sur un côté.',
        ],
        [
          'Et s’il est froid en bas mais chaud en haut ?',
          'C’est souvent le signe de boues (dépôts) accumulées au fond du radiateur ou dans le circuit. La purge ne suffit pas : un désembouage par un chauffagiste est en général nécessaire.',
        ],
        [
          'Avec quoi purger un radiateur ?',
          'Avec une clé de purge (petite clé carrée vendue en magasin de bricolage) ou, selon les modèles, un tournevis plat. Prévoyez un chiffon et un petit récipient pour recueillir l’eau.',
        ],
        [
          'Faut-il remettre de l’eau après une purge ?',
          'Purger fait baisser un peu la pression du circuit. Regardez le manomètre de la chaudière : si la pression est passée sous la valeur conseillée par la notice (souvent autour de 1 bar chauffage froid), remettez à niveau en suivant la notice de votre chaudière.',
        ],
      ],
      body: `
${danger('D’abord : sécurité', 'L’eau d’un radiateur peut être très chaude. Odeur de gaz près de la chaudière : n’allumez rien, ouvrez les fenêtres, sortez et appelez depuis l’extérieur le 112 ou le numéro d’urgence gaz indiqué sur votre facture. Ces conseils concernent les radiateurs à eau chaude, pas les radiateurs électriques.')}

<p>Le radiateur chauffe en bas mais reste froid en haut, ou il fait des glouglous ? C’est très courant en début d’hiver : de l’air s’est accumulé dans le circuit. La purge est un geste simple, prévu pour être fait par l’occupant.</p>

<h2 id="diagnostic">1. Repérez le problème</h2>
<ul class="list">
<li><b>Froid en haut, chaud en bas</b> : de l’air. Une purge règle souvent le problème.</li>
<li><b>Froid en bas, chaud en haut</b> : probablement des boues. Un désembouage par un pro est nécessaire.</li>
<li><b>Complètement froid</b> : vérifiez que le robinet ou la tête thermostatique du radiateur est ouvert, puis que la chaudière fonctionne (voir <a href="chaudiere-en-panne.html">Chaudière en panne</a>).</li>
</ul>

<h2 id="purge">2. Purgez le radiateur</h2>
<ol class="list">
<li><b>Arrêtez le chauffage</b> et laissez les radiateurs refroidir un peu : l’eau sera moins chaude et l’air plus facile à évacuer.</li>
<li>Trouvez la <b>vis de purge</b> : en haut du radiateur, sur un côté, opposé à l’arrivée d’eau.</li>
<li>Placez un chiffon et un petit récipient dessous, puis tournez doucement la vis d’un quart de tour à un demi-tour avec la clé de purge.</li>
<li>Vous entendez l’air s’échapper. <b>Dès que de l’eau sort de façon continue</b>, refermez sans serrer trop fort.</li>
<li>Faites de même sur les autres radiateurs qui en ont besoin, en commençant souvent par ceux du bas du logement.</li>
</ol>

<h2 id="pression">3. Vérifiez la pression de la chaudière</h2>
<p>Après une purge, la pression du circuit baisse un peu. Regardez le manomètre de la chaudière : si elle est passée sous la valeur conseillée dans la notice, remettez de l’eau en suivant les instructions de votre modèle. Relancez ensuite le chauffage.</p>

${never('Dévisser complètement la vis de purge (elle peut tomber et l’eau jaillir). Purger un radiateur brûlant sans protection. Forcer sur une vis grippée. Ouvrir la chaudière pour remettre de la pression autrement que comme le prévoit la notice.')}

<h2 id="pro">Quand appeler un chauffagiste ?</h2>
<ul class="list">
<li>Le radiateur est froid en bas (boues) ou reste froid après la purge.</li>
<li>Vous devez purger très souvent, ou la pression de la chaudière baisse régulièrement (fuite possible).</li>
<li>La vis de purge est grippée, cassée ou fuit.</li>
</ul>
${visio('un chauffagiste vérifié', 'votre radiateur et le manomètre de votre chaudière', true)}
`,
    },
  ];
}
