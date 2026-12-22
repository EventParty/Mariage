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
  ];
}
