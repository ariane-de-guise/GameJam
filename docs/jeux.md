# Jeux

Chaque jeu reprend les règles d'un jeu connu, jamais son nom, ses illustrations, ses textes ni son identité visuelle. Le serveur fait autorité : il applique les règles, garde l'état, et n'envoie à chaque écran que ce qu'il a le droit de voir.

## Déroulement d'une partie

1. Au salon, chaque joueur choisit son pseudo de partie. Le jeu se choisit au téléviseur, à la télécommande (`docs/salles.md`). Le nombre de joueurs connectés doit convenir au jeu.
2. Au lancement, les joueurs déconnectés sont retirés de la salle. Le salon est figé : plus de nouveau joueur ni de changement de pseudo. La liste des participants et leurs pseudos sont figés avec la partie : un joueur qui quitte la salle ou en est retiré en cours de route reste à l'écran comme absent, et le serveur joue pour lui.
3. Les joueurs jouent leurs coups ; le téléviseur montre l'état public, chaque cellulaire son état privé.
4. Quand le jeu donne un classement, la partie est finie : le téléviseur affiche le podium et le pointage de chacun (`bilan`), les cellulaires le classement. Le téléviseur (ou l'hôte, depuis son cellulaire) relance alors le même jeu avec les mêmes réglages (`rejouer`), ou ramène tout le monde au salon (`terminer`), où l'on peut changer de pseudo et choisir autre chose. L'un comme l'autre peut aussi arrêter une partie en cours.
5. Chaque partie finie ajoute une victoire à son gagnant (aux gagnants que désigne `bilan.gagnants`, sinon au premier du classement, et à tous les premiers à égalité de points quand le jeu ne les départage pas : `bilan.departage`). Ces victoires vivent avec la salle : elles s'affichent en étoiles à côté des pseudos, au salon, et disparaissent avec elle.

Un joueur qui se déconnecte garde sa place et la retrouve en revenant. Si c'est à lui de jouer et que le jeu le prévoit, le serveur joue un coup automatique à sa place après 15 secondes, pour ne pas bloquer la table.

## Contrat d'un jeu

Un jeu est un objet `DefinitionJeu<Etat>` (`apps/serveur/src/jeux/jeu.ts`), fait de fonctions pures : elles ne modifient jamais l'état reçu, elles en rendent un nouveau.

| Champ                             | Rôle                                                                                                                          |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `id`, `nom`                       | Identifiant technique et nom affiché                                                                                          |
| `joueursMin`, `joueursMax`        | Nombre de joueurs accepté                                                                                                     |
| `creer(joueurs, alea)`            | État de départ, pour les identifiants de joueurs dans l'ordre d'arrivée                                                       |
| `jouer(etat, joueur, coup, alea)` | Nouvel état, ou `{ erreur }` si le coup est refusé. Le coup vient du client : ne jamais se fier à sa forme                    |
| `attendus(etat)`                  | Joueurs dont on attend un coup                                                                                                |
| `classement(etat)`                | `null` tant que la partie dure, puis les joueurs du premier au dernier                                                        |
| `vuePublique(etat)`               | Ce que tout le monde voit, téléviseur compris                                                                                 |
| `vuePrivee(etat, joueur)`         | Ce que seul ce joueur voit (sa main, son rôle)                                                                                |
| `coupAutomatique(etat, joueur)`   | Facultatif : le coup joué pour un joueur absent, ou `null` s'il vaut mieux attendre les autres                                |
| `echeance(etat)`                  | Facultatif : un coup que le serveur jouera lui-même après un délai (temps de réponse écoulé)                                  |
| `arbitrage(etat)`                 | Facultatif : des réponses à faire juger par l'arbitre                                                                         |
| `bilan(etat)`                     | Le pointage de fin : une ligne par joueur (points, texte affiché, détail), et au besoin un titre, des équipes et les gagnants |
| `options`, `prereglages`          | Facultatifs : les réglages de la partie et des formules toutes faites (voir « Réglages d'une partie »)                        |

Le hasard passe toujours par `alea`, jamais par `Math.random` : les tests fournissent un hasard écrit d'avance et vérifient chaque règle.

## Échéances

Un jeu chronométré donne, par `echeance(etat)`, une clé, un délai, un joueur et un coup. Le serveur lance un compte à rebours et joue ce coup au nom de ce joueur quand il expire ; le joueur peut être `ARBITRE`, pour un coup qui n'appartient à personne. Tant que la clé ne change pas, le compte à rebours continue, même si l'état change : un jeu change donc de clé à chaque nouveau délai (un tour, une manche). Le coup d'une échéance doit toujours être accepté par `jouer`. Les écrans reçoivent le temps restant dans `partie.resteMs`.

## Arbitre

Les jeux où l'on tape des mots font juger les réponses par un modèle de langage (`apps/serveur/src/arbitre.ts`) : Claude Sonnet 5.5, par l'API d'Anthropic, avec la clé `ANTHROPIC_API_KEY`.

- Un jeu demande un jugement par `arbitrage(etat)` : une clé et des questions (catégorie, lettre, réponse). Le serveur interroge l'arbitre une fois par clé, puis joue au nom de `ARBITRE` le coup `{ type: 'verdicts', verdicts }`, où `verdicts` associe chaque question à vrai ou faux.
- Les questions partent par lots de 24, jugés en parallèle ; si un lot échoue, tout le jugement est abandonné.
- `verdicts` vaut `null` quand l'arbitre ne peut pas juger : pas de clé, erreur de l'API, réponse incomplète ou plus de 12 secondes d'attente. Chaque jeu prévoit ce cas, d'ordinaire par un vote des joueurs.
- Un jeu refuse le coup `verdicts` venant d'un autre joueur que `ARBITRE`.
- Les réponses des joueurs sont envoyées comme des données ; les consignes de l'arbitre lui disent d'ignorer toute instruction qu'elles contiendraient. Rien d'autre n'est envoyé : ni pseudo, ni compte.
- Sans clé (développement, tests), l'arbitre répond toujours `null` et aucune requête ne part.

## Ajouter un jeu

1. Écrire `apps/serveur/src/jeux/<jeu>.ts` et ses tests, couverts à 100 %.
2. L'ajouter à `JEUX` dans `apps/serveur/src/app.ts`.
3. Écrire ses deux écrans dans `apps/web/src/jeux/<jeu>.tsx` (téléviseur et cellulaire) et les déclarer dans `apps/web/src/jeux/index.tsx`.
4. Décrire ses règles ici.

## Serpents et Échelles

Jeu du domaine public : il garde son nom. 2 à 6 joueurs.

- Plateau de 100 cases, parcouru en serpentin depuis le coin inférieur gauche. Les pions partent hors du plateau (position 0) : un premier 3 mène à la case 3.
- À son tour, le joueur lance un dé et avance d'autant. Au pied d'une échelle, il grimpe ; sur la tête d'un serpent, il glisse.
- Un 6 fait rejouer.
- Il faut le compte exact pour atteindre la case 100 : sinon le pion ne bouge pas.
- Le premier arrivé gagne ; les autres sont classés selon leur avancement.
- Le plateau est tiré au sort parmi quatre, de 8 échelles et 8 serpents chacun. Aucune échelle ni aucun serpent ne commence là où un autre finit.
- Variantes au choix : gagner en dépassant la case 100, y rebondir (on recule du surplus), un 6 qui ne fait pas rejouer, un 6 obligatoire pour entrer sur le plateau.
- Coup automatique : le serveur lance le dé pour un joueur absent.

## Le Trou d'cul

Jeu de cartes traditionnel : il garde son nom. 3 à 5 joueurs, un paquet de 52 cartes et ses deux jokers. Les cartes communes aux jeux de cartes sont dans `apps/serveur/src/jeux/cartes.ts`. Les règles sont celles de la tablée d'Ariane, décrites par elle le 15 décembre 2026 : ne pas les ramener à une autre variante.

- Force des cartes : du 3, la plus faible, à l'as, puis le 2, puis le joker.
- Un 2 seul se joue comme une carte plus forte que l'as, ou comme une paire ; deux 2 valent une paire ou un trio, trois 2 un trio ou un quatuor. Posés sur un pli, ils prennent la taille du pli ; à l'ouverture, ils comptent pour leur nombre.
- Un joker, toujours seul, bat tout, quelle que soit la taille du pli, et clôt le tour de table : celui qui l'a posé rouvre.
- Tout le paquet est distribué. Les rôles sont tirés au sort avant la première manche : président, vice-président, secrétaire, trou d'cul à quatre ; pas de vice-président à trois ; un député au milieu à cinq.
- On joue dans l'ordre des rôles (`table`) : trou d'cul, secrétaire, député, vice-président, président. Le trou d'cul ouvre la manche.
- Celui qui ouvre pose une carte, une paire, un trio ou un quatuor. Chacun à son tour pose le même nombre de cartes d'une valeur strictement plus forte, ou passe.
- On ne fait qu'un tour de table : chacun joue ou passe une fois (`aJouer`). Le dernier à avoir posé ouvre le tour suivant ; s'il n'a plus de cartes, c'est le joueur suivant.
- Le premier à vider sa main est président, le dernier trou d'cul.
- Une partie compte 3 manches. Chaque manche rapporte un point par joueur battu ; le total fait le classement, la dernière manche départage les égalités.
- À chaque manche, après la distribution : le trou d'cul donne ses 2 cartes les plus fortes au président, et le secrétaire sa plus forte au vice-président (à trois, le secrétaire ne donne rien ; à cinq, le député non plus). Le serveur fait ce transfert lui-même. Le président et le vice-président rendent ensuite le même nombre de cartes, de leur choix.
- Coup automatique : ouvrir avec sa plus petite carte, sinon passer ; pendant l'échange, rendre ses plus petites cartes.

## Sans Pitié

Jeu de défausse par couleur ou par symbole, dans sa version féroce. 2 à 6 joueurs. Nos cartes : quatre couleurs (azur, menthe, lavande, pêche) et des jokers.

- Paquet de 168 cartes. Par couleur : chiffres de 0 à 9 en double, 3 Passe, 3 Inverse, 3 « +2 », 2 « +4 », 3 Jette tout, 2 Passe tous. Jokers : 8 Inverse +4, 4 « +6 », 4 « +10 », 8 Roulette.
- Chacun reçoit 7 cartes. Une carte chiffre est retournée pour commencer.
- À son tour, on pose une carte de la couleur demandée, ou du même chiffre ou symbole que la carte du dessus, ou un joker. Qui pose un joker (sauf la Roulette) annonce la couleur demandée.
- Qui ne peut rien poser pioche jusqu'à tirer une carte jouable, puis joue. On ne pioche pas si on peut jouer.
- **Passe** : le joueur suivant saute son tour. **Inverse** : le sens change (à deux, on rejoue). **Passe tous** : on rejoue. **Jette tout** : on jette aussi toutes ses cartes de cette couleur.
- **Pénalités** (+2, +4, Inverse +4, +6, +10) : le joueur visé peut répondre par une carte de pioche au moins aussi forte que la dernière posée, de n'importe quelle couleur ; le total s'additionne et passe au suivant. Sinon il pioche tout et perd son tour.
- **7** : on échange sa main avec le joueur de son choix. **0** : toutes les mains passent au voisin, dans le sens du jeu.
- **Roulette** : le joueur suivant choisit une couleur, pioche jusqu'à tirer une carte de cette couleur et perd son tour ; cette couleur devient la couleur demandée.
- **Sans pitié** : un joueur qui a 25 cartes ou plus après avoir pioché est éliminé ; ses cartes sont mises de côté et reviennent au prochain remélange.
- Le premier à poser sa dernière carte gagne la manche, ou le dernier joueur en lice. Les autres sont classés par nombre de cartes, les éliminés en dernier.
- Chaque manche rapporte un point par joueur battu, comme au Trou d'cul. La partie classique n'en compte qu'une ; en trois ou cinq manches, le gagnant d'une manche commence la suivante, qui ne part que lorsqu'un joueur la demande, et le total fait le classement (la dernière manche départage).
- Quand la pioche est vide, la défausse est remélangée, sauf la carte du dessus.
- Coup automatique : poser la première carte jouable (couleur la plus fréquente de la main pour un joker), sinon piocher ; sous une pénalité, piocher.

## Rami des Fous

Rami à programmes : chacun reçoit une carte-programme secrète qui décrit les combinaisons à réunir, et le premier à en réussir sept gagne (trois ou cinq au choix). 2 à 6 joueurs. Les programmes (`PROGRAMMES` dans `rami-des-fous.ts`) sont les nôtres : 36 contrats et 2 soleils.

- 108 cartes : deux jeux de 52 et quatre jokers. Douze fous : les jokers et les huit 2, qui ne servent jamais de vrais 2. 13 cartes chacun, une carte retournée à côté de la pioche.
- Un programme est une liste d'exigences : suite (cartes qui se suivent, même couleur) ou pareilles (même valeur), avec un nombre exact de cartes et un multiplicateur. Restrictions possibles : valeur imposée (ou point de départ d'une suite), couleurs permises, couleurs mêlées, fous interdits. Une combinaison contient toujours au moins une vraie carte. L'as se place en bas ou en haut d'une suite.
- À son tour : piocher (carte cachée, ou carte visible sauf avec une seule carte en main), puis jeter une carte. Entre les deux, on peut révéler son programme en posant toutes ses combinaisons d'un coup (`reveler`, un groupe de cartes par exigence).
- Après avoir révélé : nouveaux groupes de 3 pareilles ou plus (`grouper`), ajout aux combinaisons de la table, les siennes ou celles des autres (`ajouter` ; le champ `debut` place un fou en bas d'une suite, mais la manette ne le propose pas encore : le serveur met le fou en haut). Pas de nouvelle suite. Les cartes posées ne bougent plus, et un fou garde sa valeur.
- La manche finit quand un joueur n'a plus de cartes ou quand tous ont révélé. Ceux qui ont réussi tirent un nouveau programme ; les autres gardent le leur. Un soleil compte aussitôt comme un programme réussi et fait tirer une autre carte.
- Victoire dès le cinquième programme, même avec des cartes en main.
- Si la pioche et la défausse sont épuisées au moment de piocher, la manche se termine.
- Coup automatique : piocher la carte cachée, jeter la dernière carte de la main.
- À six joueurs, un troisième jeu de cartes s'ajoute (162 cartes), comme le recommande le livret au-delà de cinq joueurs.

## Poker de Cuisine

Poker à deux cartes fermées et cinq cartes communes, en tournoi, avec des jetons qui ne valent rien. 2 à 8 joueurs.

- Chacun commence avec 1000 jetons. Blindes de 10 et 20, doublées toutes les cinq mains.
- Le donneur change à chaque main. Le joueur suivant pose la petite blinde, le suivant la grosse. À deux, le donneur pose la petite blinde et parle en premier avant les cartes communes.
- Chacun reçoit deux cartes. Quatre tours d'enchères : avant les cartes communes, après les trois premières, après la quatrième, après la cinquième.
- À son tour : se coucher, suivre (ou dire parole s'il n'y a rien à suivre), ou relancer. Une relance augmente la mise d'au moins la dernière augmentation, ou de la grosse blinde ; faire tapis est toujours permis. Pas de plafond.
- Un joueur qui n'a pas assez de jetons pour suivre fait tapis et ne peut gagner de chaque adversaire que ce qu'il a misé lui-même : le reste forme des pots annexes.
- À l'abattage, la meilleure main de cinq cartes parmi les sept l'emporte : quinte flush, carré, main pleine, couleur, suite, brelan, deux paires, paire, carte haute. L'as vaut la plus haute carte, ou la plus basse dans la suite as-2-3-4-5. En cas d'égalité, le pot est partagé ; le jeton qui reste va au premier gagnant après le donneur.
- Tous les joueurs encore en jeu montrent leurs cartes à l'abattage. Si tous se couchent sauf un, il gagne sans rien montrer.
- Après chaque main, les cartes restent affichées jusqu'à ce qu'un joueur encore en lice lance la suivante ; après la dernière, le gagnant passe au classement.
- Un joueur sans jetons est éliminé. Le dernier en lice gagne ; les autres sont classés dans l'ordre inverse de leur élimination (à la même main, celui qui avait le plus de jetons passe devant).
- Coup automatique : parole si rien n'est à suivre, sinon se coucher.

## Abécé-Choc

Jeu de défausse où chaque carte posée demande un mot : une liste est choisie, et l'on se débarrasse de ses cartes en donnant des réponses qui commencent par leurs lettres. 2 à 8 joueurs. Les listes (`apps/serveur/src/jeux/listes.ts`) sont les nôtres.

- 78 cartes, comme le paquet de l'édition française : 62 lettres et 16 cartes Action (4 Demi-tour, 4 Halte, 4 Troc, 4 Nouvelle liste). Chacun reçoit 8 cartes. Le réglage « Jokers » en ajoute deux (★ : le mot commence par la lettre de son choix), comme dans l'édition anglaise.
- Le premier joueur choisit une liste parmi trois ; son voisin commence. Aux manches suivantes, c'est le gagnant de la manche précédente qui choisit.
- À son tour, on pose une carte lettre en écrivant un mot de la liste qui commence par cette lettre (accents, majuscules et article initial ignorés ; « œ » compte pour « oe »), ou une carte Action, ou l'on pioche une carte et l'on passe.
- Le mot est jugé par l'arbitre. Accepté, la carte est posée. Refusé, le joueur garde sa carte, pioche une carte et passe. Un mot déjà dit pour cette liste coûte aussi une carte.
- Si l'arbitre ne peut pas juger, les autres joueurs votent pendant 20 secondes : le mot est refusé seulement si la majorité des votants le refuse.
- 20 secondes par tour, 10 quand il ne reste qu'une carte en main. Temps écoulé : une carte piochée, tour passé.
- Lettres à bonus, selon le livret français de 2021 : E, H, I, J, O, U donnent 1 carte de la pioche à un adversaire ; K, W, Y, Z en donnent 2 ; Q, X en donnent 3, réparties au choix. Le livret cite I et J aux deux niveaux : on a retenu le premier.
- Si tous les joueurs piochent à la suite sans répondre (pioche volontaire ou temps écoulé), la liste est abandonnée : le joueur qui l'avait choisie en choisit une nouvelle parmi trois, et son voisin reprend.
- **Demi-tour** : le sens du jeu change. **Halte** : le joueur suivant passe son tour. **Troc** : on échange sa main avec le joueur de son choix. **Nouvelle liste** : on choisit une nouvelle liste parmi trois, et le voisin reprend.
- On ne finit pas sur une carte Action : la dernière carte posée est une lettre.
- Le premier à poser sa dernière carte gagne la manche. Le premier à gagner 3 manches gagne la partie ; les autres sont classés par manches gagnées, puis par nombre de cartes restantes.
- Quand la pioche est vide, la défausse est remélangée.
- Coup automatique : piocher et passer ; choisir la première liste ; accepter le mot au vote ; donner les cartes bonus au joueur suivant.

## Mot Mystère

Un mot à deviner en six essais, tous en même temps, chacun sur son cellulaire. 1 à 8 joueurs.

- La longueur du mot (5, 6 ou 7 lettres) et le nombre de manches (3, 5 ou 10) sont des réglages de la partie, choisis au téléviseur comme les autres : trois mots de 5 lettres par défaut.
- À chaque manche, le même mot est tiré pour tout le monde parmi les mots courants du dictionnaire. Chacun propose des mots du dictionnaire de la bonne longueur ; accents ignorés.
- Après chaque essai, chaque lettre est marquée : bien placée, présente mais mal placée, ou absente. Une lettre répétée n'est marquée qu'autant de fois que le mot la contient.
- Le téléviseur montre la grille de couleurs de chacun, sans les lettres. Le mot n'est révélé qu'à la fin de la manche.
- La manche se termine quand chacun a trouvé, épuisé ses six essais ou abandonné, ou après 3 minutes.
- Trouver au premier essai rapporte 6 points, au deuxième 5, et ainsi de suite jusqu'à 1 ; rien sinon. Le plus de points après la dernière manche gagne.
- Coup automatique : un joueur absent abandonne le mot ; la suite ne commence que lorsqu'un joueur la demande.

## Secoue-Lettres

Seize dés à lettres secoués dans une grille de quatre sur quatre : chacun cherche des mots en suivant des lettres voisines. 1 à 8 joueurs, trois manches.

- Un mot se trace de case en case, dans les huit directions, sans repasser par la même case. Il compte au moins 3 lettres et figure au dictionnaire ; accents ignorés.
- 3 minutes par manche. Chacun écrit ses mots sur son cellulaire ; le serveur dit tout de suite si le mot est accepté. La manche s'arrête plus tôt si tout le monde a fini.
- À la fin de la manche, un mot trouvé par plusieurs joueurs ne rapporte rien. Les autres valent 1 point pour 3 ou 4 lettres, 2 pour 5, 3 pour 6, 5 pour 7 et 11 pour 8 lettres ou plus.
- Le téléviseur montre la grille et le nombre de mots de chacun, puis tous les mots à la fin de la manche.
- Le plus de points après trois manches gagne.
- Coup automatique : un joueur absent a fini sa recherche ; la suite ne commence que lorsqu'un joueur la demande.

## Le P'tit Bac

Une lettre, douze catégories, et trois minutes pour trouver une réponse par catégorie. 2 à 8 joueurs, trois manches.

- À chaque manche, une lettre est tirée (les lettres trop rares sont écartées) avec douze catégories prises dans nos listes, jamais deux fois dans la partie.
- Chacun écrit ses réponses sur son cellulaire ; elles sont gardées au fil de la saisie. La manche s'arrête au bout de 3 minutes, ou quand tout le monde a fini.
- Une réponse doit commencer par la lettre (accents et majuscules ignorés). L'article initial est retiré avant de regarder la lettre et ne peut donc jamais en tenir lieu : « la tuque » vaut pour T, pas pour L. Une réponse qu'un joueur a déjà donnée plus haut dans la même manche ne rapporte rien (`repetee`). Les réponses recevables sont jugées par l'arbitre en une fois.
- L'arbitre du P'tit Bac reçoit des consignes plus sévères que celui d'Abécé-Choc (`severe` dans la demande d'arbitrage, `CONSIGNES_SEVERES` dans `arbitre.ts`), à la demande d'Ariane : dans le doute, il refuse.
- Les réponses identiques d'une même catégorie forment un groupe, au singulier comme au pluriel (« fourmi » et « fourmis ») : l'arbitre ne reçoit qu'une question par groupe, et le verdict vaut pour tous ses membres.
- Si l'arbitre ne peut pas juger, chaque joueur marque les réponses des autres qu'il refuse, pendant 90 secondes : une réponse est refusée si plus de la moitié des autres joueurs la refusent.
- Une réponse acceptée que personne d'autre n'a donnée dans la même catégorie rapporte 1 point. Deux réponses identiques s'annulent.
- Le téléviseur montre la lettre et les catégories, puis le tableau de toutes les réponses à la fin de la manche.
- Le plus de points après trois manches gagne.
- Contestation : devant les résultats, chaque joueur peut contester un verdict, accepté ou refusé, et retirer sa contestation. Quand plus de la moitié des joueurs contestent le même verdict, il s'inverse et les points sont recomptés aussitôt.
- Coup automatique : un joueur absent a fini d'écrire, vote sans rien refuser ; la suite ne commence que lorsqu'un joueur la demande.

## Tuiles et Lettres

Mots croisés à points sur un plateau de quinze cases sur quinze. 2 à 4 joueurs.

- 102 tuiles : la répartition et les valeurs du français (15 E à 1 point, un seul K, W, X, Y et Z à 10 points) et deux jokers sans valeur. Chacun garde sept tuiles sur son chevalet.
- À son tour, on pose une ou plusieurs tuiles sur une même rangée ou une même colonne, sans trou. Le premier mot passe par la case centrale ; les suivants touchent une tuile déjà posée. Tous les mots formés, croisements compris, doivent être au dictionnaire.
- Chaque mot formé rapporte la somme de ses lettres. Les cases de prime ne comptent que pour les tuiles posées ce tour-ci : lettre double ou triple, mot double ou triple (la case centrale double le premier mot). Poser ses sept tuiles d'un coup rapporte 50 points de plus.
- Un joker prend la lettre qu'on lui donne et la garde ; il vaut zéro.
- Au lieu de poser, on peut échanger des tuiles (tant qu'il en reste au moins sept dans le sac) ou passer.
- Un mot refusé par le dictionnaire fait perdre le tour, comme le veut le règlement de la FISF (réglage « on réessaie » pour une table plus indulgente). Un placement interdit ne coûte rien : on reprend ses tuiles et on rejoue.
- La partie s'arrête quand un joueur vide son chevalet alors que le sac est vide : il reçoit la valeur des tuiles des autres, qui la perdent. Elle s'arrête aussi quand chaque joueur a passé trois fois de suite (`PASSES_POUR_FINIR`) : chacun perd alors la valeur de ses tuiles. Un tour perdu sur un mot refusé compte comme une passe ; un échange remet le compte à zéro.
- Coup automatique : passer.

## Gribouillis

Un joueur dessine un mot sur son cellulaire, le dessin apparaît trait par trait au téléviseur, et les autres écrivent ce qu'ils croient reconnaître. 3 à 8 joueurs.

- Chacun dessine à son tour : deux fois par partie jusqu'à quatre joueurs, une fois au-delà.
- Le dessinateur choisit son mot parmi trois (20 secondes), tirés de notre liste (`apps/serveur/src/jeux/mots-a-dessiner.ts`), puis dessine pendant 80 secondes : huit couleurs dont une gomme, trois épaisseurs, annuler, tout effacer (250 traits au plus). Ni lettres ni chiffres.
- Le téléviseur montre la forme du mot : un tiret par lettre, espaces et traits d'union visibles.
- Les autres devinent par écrit, autant de fois qu'ils veulent ; accents, majuscules, article et ponctuation ignorés. Les mauvaises réponses s'affichent pour tout le monde.
- Le premier à trouver marque 100 points, le suivant 80, puis 60, puis 40 pour tous les autres. Le dessinateur marque 30 points par joueur qui a trouvé.
- Le tour s'arrête quand tout le monde a trouvé ou à la fin du temps ; le mot est alors révélé.
- Le plus de points à la fin gagne.
- Coup automatique : un dessinateur absent reçoit un mot au hasard ; un devineur absent abandonne le mot ; la suite ne commence que lorsqu'un joueur la demande.

## Fil Rouge

Deux équipes, vingt-cinq mots, et pour chaque équipe un guide qui seul sait quels mots sont les siens : il les fait deviner par des indices d'un seul mot. 4 à 10 joueurs. Les mots (`apps/serveur/src/jeux/mots-du-fil.ts`) sont les nôtres.

- Les joueurs sont répartis au hasard en deux équipes, Corail et Azur, avec un guide chacune. L'hôte peut remélanger avant de commencer.
- La clé secrète, visible des deux guides : 9 mots pour l'équipe qui commence, 8 pour l'autre, 7 mots neutres et 1 piège.
- À son tour, le guide donne un indice : un seul mot, et le nombre de mots de la grille qu'il relie (0 à 9). L'indice ne peut pas être un mot encore caché de la grille ; dès quatre lettres, il ne peut pas non plus en contenir un, ni y être contenu.
- Ses coéquipiers désignent des mots un à un. Un mot de leur équipe : ils peuvent continuer, jusqu'à un essai de plus que le nombre annoncé. Un mot neutre ou de l'autre équipe : la main passe (le mot adverse compte pour l'adversaire). Le piège : leur équipe perd sur-le-champ.
- Après au moins un essai, l'équipe peut s'arrêter d'elle-même.
- 3 minutes pour l'indice, 3 minutes pour deviner ; passé ce temps, la main passe.
- La première équipe dont tous les mots sont trouvés gagne, même si c'est l'adversaire qui a désigné le dernier.
- Coup automatique : l'hôte absent lance la partie ; un guide absent passe ; rien n'est joué à la place d'un coéquipier absent, ses partenaires décident.

## Entre Deux

Deux équipes et une échelle entre deux extrêmes : le médium sait où se cache la cible et donne un indice pour que son équipe y amène le curseur. 2 à 12 joueurs : en équipes à partir de 4, tous ensemble à 2 ou 3. Les échelles (`apps/serveur/src/jeux/spectres.ts`) sont les nôtres.

- Les joueurs sont répartis au hasard en deux équipes, Corail et Azur ; l'hôte peut remélanger. Dans chaque équipe, le rôle de médium tourne.
- À chaque manche, une échelle est tirée (« Froid — Chaud ») et une cible est placée au hasard, visible du seul médium. Il donne un indice libre (60 caractères au plus) qui évoque cet endroit de l'échelle.
- Ses coéquipiers déplacent un curseur commun, puis valident. L'autre équipe parie ensuite : la cible est-elle plus à gauche ou plus à droite du curseur ?
- La cible est révélée. À 2 crans ou moins : 4 points ; à 7 ou moins : 3 points ; à 12 ou moins : 2 points ; rien au-delà. L'autre équipe marque 1 point si son pari est bon, sauf quand l'équipe au curseur marque 4 points.
- La main passe à l'autre équipe. Rattrapage : une équipe qui marque 4 points et reste menée rejoue aussitôt.
- La première équipe à 10 points gagne, à condition de mener.
- 2 minutes pour l'indice (sinon la main passe), 2 minutes pour le curseur (sinon il reste où il est), 30 secondes pour le pari (sinon pas de pari).
- Coup automatique : l'hôte absent lance la partie ; un médium absent passe ; rien n'est joué à la place d'un coéquipier absent.
- **À 2 ou 3 joueurs**, à la demande d'Ariane : pas d'équipes ni de pari. Le médium change à chaque carte et tous les autres placent le curseur ensemble (un seul à deux joueurs). La partie dure 7 cartes : 3 points à 7 crans ou moins, 2 points à 12 ou moins ; en plein centre (2 crans ou moins), 3 points et la carte n'est pas comptée, comme dans le mode coopératif du jeu d'origine. Un médium qui passe ou tarde fait perdre la carte. Le total est commenté à la dernière carte (`VERDICTS` dans `entre-deux.tsx`), et le classement liste tous les joueurs ensemble.

## Nuancier

480 nuances sur un grand tableau, et un joueur qui en fait deviner une avec un mot, puis deux. 3 à 10 joueurs.

- Le tableau compte 30 colonnes sur 16 rangées ; ses couleurs sont calculées par le client (teinte par colonne, clarté par rangée).
- Chacun donne les indices à son tour : deux fois par partie jusqu'à six joueurs, une fois au-delà.
- Le donneur reçoit quatre nuances au hasard, en choisit une et la décrit en un seul mot (90 secondes, sinon son tour saute). Les noms de couleurs sont interdits : la tablée y veille.
- Les autres joueurs posent leur pion tous en même temps (60 secondes en tout), à la demande d'Ariane : c'est un écart voulu avec le jeu d'origine, où l'on pose chacun son tour. Deux pions ne partagent jamais une case : la première pose l'emporte.
- Le donneur précise alors en deux mots au plus, ou passe. S'il précise, chacun pose un second pion.
- Les teintes font le tour du cercle : la première et la dernière colonne se touchent, et l'écart se mesure par le plus court chemin (un pion rose au bord droit est voisin d'une nuance rouge au bord gauche).
- La nuance est révélée. Un pion pile dessus rapporte 3 points, un pion sur une case voisine (diagonales comprises) 2 points, un pion à deux cases 1 point. Le donneur marque 1 point par pion posé sur la nuance ou à côté.
- Le plus de points à la fin gagne.
- Coup automatique : un donneur absent ne donne pas de second indice ; un joueur absent passe son tour de pose ; la suite ne commence que lorsqu'un joueur la demande.

## Nuit au Village

Des loups-garous se cachent parmi les villageois : ils dévorent un joueur chaque nuit, et le village en élimine un chaque jour. 5 à 12 joueurs. Le téléviseur fait le narrateur ; chacun garde son rôle secret sur son cellulaire.

- Rôles de la partie classique : 1 loup-garou jusqu'à 7 joueurs, 2 de 8 à 11, 3 à 12 (en réglage manuel, toujours moins de la moitié de la tablée) ; une voyante ; une sorcière à partir de 6 joueurs ; un chasseur à partir de 7 ; les autres sont villageois.
- **Rôles au choix**, à la demande d'Ariane : les réglages fixent le nombre de loups (1 à 4, ou selon la tablée) et, rôle par rôle, la voyante, la sorcière, le chasseur, Cupidon, le garde et l'ancien. `composer` ne donne jamais aux loups la moitié de la tablée, et laisse tomber les derniers rôles demandés quand il n'y a pas assez de joueurs.
- **Cupidon** unit deux joueurs la première nuit (lui compris s'il veut). Quand l'un meurt, l'autre meurt de chagrin. Un loup et un villageois amoureux gagnent ensemble s'ils sont les deux derniers en vie.
- **Garde** : chaque nuit, il protège un joueur des loups, lui compris, jamais le même deux nuits de suite. La sorcière apprend alors que les loups n'ont fait aucune victime.
- **Ancien** : il survit à la première attaque des loups.
- Ordre de la nuit : Cupidon (première nuit), voyante, garde, loups, sorcière. Un rôle qui n'est pas dans la partie ne prend aucun temps.
- Autres réglages : rôle des morts révélé ou gardé secret jusqu'à la fin, égalité au vote (second vote par défaut, sinon personne ou tirage au sort), durée du débat, rythme des autres moments.
- **Nuit.** La voyante découvre le rôle d'un joueur. Les loups désignent chacun une proie : la plus désignée est attaquée (à égalité, tirage au sort entre les ex æquo). La sorcière apprend qui est attaqué ; elle peut le sauver avec sa potion de vie et tuer un joueur avec sa potion de mort, une seule fois chacune dans la partie.
- Quand un rôle de la partie est mort, son moment de la nuit dure quand même quelques secondes, pour ne rien trahir.
- **Jour.** Le téléviseur annonce les morts de la nuit et leur rôle. Le village débat (3 minutes, ou moins si la majorité des vivants demande le vote), puis chaque vivant vote contre un autre joueur. Le plus désigné est éliminé et son rôle révélé ; à égalité, un second vote oppose les seuls ex æquo (`candidats`), et si l'égalité persiste personne n'est éliminé.
- **Chasseur.** S'il meurt, de nuit comme de jour, il désigne un joueur qui meurt avec lui (30 secondes, puis une cible au hasard : le tir n'est pas facultatif).
- **Ancien, suite.** S'il est tué par le vote, le poison ou le chasseur, tous les villageois perdent leurs pouvoirs jusqu'à la fin (`pouvoirsPerdus`) : voyante, garde et sorcière gardent leur moment de nuit sans pouvoir agir, et le chasseur ne tire plus.
- **Amoureux.** Un amoureux ne peut ni voter contre son aimé, ni le dévorer, l'empoisonner ou lui tirer dessus.
- Le village gagne quand tous les loups-garous sont morts. Les loups gagnent quand il ne reste qu'eux. S'il ne reste personne (un chasseur peut tout emporter), aucun camp ne gagne.
- Les morts ne parlent plus et ne votent plus.
- Coup automatique : un joueur absent est tenu pour prêt au début et laisse passer les annonces ; aucun choix n'est fait à sa place, et chaque moment a sa limite de temps, après laquelle la partie avance sans lui.

## Songe-Creux

Des images de rêve, un conteur qui en décrit une en quelques mots, et des joueurs qui glissent les leurs pour brouiller les pistes. 3 à 8 joueurs.

- 84 images, toutes dessinées par le programme (`apps/web/src/jeux/songes.tsx`) : le numéro de l'image décide du ciel, de l'astre, du sol et des motifs. Aucune illustration n'est reprise d'ailleurs.
- Chacun a six images en main. Le conteur change à chaque tour.
- Le conteur choisit une de ses images et lui donne un titre libre (80 caractères au plus ; 2 minutes, sinon son tour passe). Chaque autre joueur choisit dans sa main l'image qui va le mieux avec ce titre (90 secondes, sinon sa première image est prise).
- Les images sont mélangées et montrées au téléviseur. Chacun, sauf le conteur, vote pour celle qu'il croit être celle du conteur ; on ne vote pas pour la sienne.
- Si tout le monde ou personne ne trouve l'image du conteur : il ne marque rien, les autres marquent 2 points. Sinon, le conteur et ceux qui ont trouvé marquent 3 points.
- En plus, chaque joueur marque 1 point par vote reçu sur son image, sans plafond. Si personne n'a voté à la fin du temps, personne ne marque.
- Chacun repioche une image ; quand la pioche ne suffit plus, les images déjà jouées (`defausse`) sont remélangées. La partie s'arrête quand un joueur atteint 30 points.
- Coup automatique : rien n'est choisi à la place d'un joueur absent avant la fin du temps ; la suite ne commence que lorsqu'un joueur la demande.

## Géo-Flair

Un lieu à reconnaître, et une carte du monde sur chaque cellulaire : à chacun d'y planter son épingle le plus près possible. 1 à 8 joueurs, cinq manches. Le jeu a deux modes, choisis par le serveur au démarrage (`jeuxOfferts` dans `apps/serveur/src/app.ts`) :

- **Rues** (`geoFlairRues`), quand `GOOGLE_MAPS_CLE` est définie : à la demande d'Ariane, on explore le lieu en Street View. Le téléviseur montre le panorama, qui tourne lentement ; chaque cellulaire a le sien, où l'on regarde autour et où l'on avance de proche en proche, puis passe à la carte pour répondre. 120 secondes par manche. Les points de départ sont dans `apps/serveur/src/jeux/rues.ts` (133 lieux) : l'écran cherche le panorama officiel de Google le plus proche, à 3 km au plus, sans noms de rues ni adresse. Les 133 points ont été vérifiés un à un le 2026-12-11 ; en ajouter demande la même vérification. Les points sont comptés depuis le point de départ. Dans ce mode, l'épingle se plante sur une vraie carte Google, qu'on déplace et qu'on agrandit avec les doigts (`CarteGoogle`), et le résultat s'affiche sur la même carte ; si Google ne répond pas, la carte dessinée du mode photos prend le relais. Chaque carte affichée compte, comme chaque panorama, dans la facturation de Google.
- **Photos** (`geoFlair`), sans clé : une photo d'un lieu célèbre au téléviseur. 60 secondes par manche.

En mode rues, les écrans reçoivent les coordonnées du point de départ pour charger le panorama : un joueur qui lit le trafic de son navigateur peut donc tricher. C'est accepté pour un jeu entre amis.

Si Google ne répond pas (réseau, clé refusée, quota), l'écran l'indique et réessaie à la manche suivante ; la partie ne bascule pas vers les photos en cours de route.

- À chaque manche, un lieu est tiré, jamais deux fois dans la partie. Chacun place son épingle avant la fin du temps (60 secondes en mode photos, 120 en mode rues) ; chaque touche sur la carte rapproche la vue.
- La distance se mesure à vol d'oiseau. Une réponse parfaite vaut 5000 points ; les points fondent avec la distance (environ 1300 à 2000 km, presque rien au-delà de 8 000 km ; `5000 × e^(−km / 1492)`, la formule que la communauté prête au jeu d'origine). Pas de réponse, pas de point.
- Le lieu, les épingles de tous et le crédit de la photo s'affichent à la fin de la manche. Le plus de points après cinq manches gagne.
- **Photos** : `apps/web/public/geo/`, tirées de Wikimedia Commons sous licences libres (domaine public, CC0, CC BY, CC BY-SA). L'auteur, la licence et la source de chacune sont dans `apps/serveur/src/jeux/lieux.ts` et dans `docs/credits-photos.md`, et le crédit s'affiche en jeu à la fin de chaque manche. Les fichiers sont numérotés et la liste des crédits n'est pas servie par le site ; qui va lire le dépôt peut tout de même retrouver un lieu d'après son numéro, ce qui reste acceptable entre amis.
- **Carte** : le contour des terres vient de Natural Earth (domaine public), converti par le même script en un tracé SVG (`apps/web/src/jeux/monde.ts`).
- Pour refaire ces fichiers : `node outils/geo-flair.mjs photos apps/web/public/geo apps/serveur/src/jeux/lieux.ts docs/credits-photos.md` et `node outils/geo-flair.mjs monde apps/web/src/jeux/monde.ts`. Le script prend, pour chaque lieu, la première photo de la recherche qui a une licence libre, un auteur et un format paysage : regarder chaque photo avant de commiter, et retirer du script les lieux dont la photo ne convient pas.
- Coup automatique : rien n'est joué à la place d'un joueur absent ; la suite ne commence que lorsqu'un joueur la demande.

## Courtepointe

Chacun assemble un domaine de cinq cases sur cinq autour de son château, domino après domino. 2 à 4 joueurs.

- 48 dominos de deux carrés, numérotés du plus modeste au plus riche. Six terrains : champ, forêt, lac, pré, marais, mine ; certains carrés portent des couronnes. On en garde 24 à deux joueurs, 36 à trois, 48 à quatre.
- À chaque manche, autant de dominos que de rois sont tirés et rangés par numéro (quatre à deux joueurs, où chacun a deux rois). Au premier tour, les rois choisissent dans un ordre tiré au sort.
- Ensuite, dans l'ordre des dominos réservés à la manche précédente : on pose son domino dans son domaine, puis on en réserve un dans la nouvelle ligne. Prendre un petit numéro, c'est jouer plus tôt au tour suivant.
- Un domino se pose à côté du château, ou de façon qu'un de ses carrés touche par un côté un carré du même terrain. Le domaine ne dépasse jamais cinq cases sur cinq, château compris. Un domino qui ne rentre nulle part est défaussé.
- À la fin, chaque territoire (carrés du même terrain qui se touchent) vaut sa taille multipliée par ses couronnes ; sans couronne, il ne vaut rien. Le plus de points gagne. Les points s'affichent en continu.
- Coup automatique : réserver le premier domino libre ; poser à la première place permise, sinon défausser.

## Panique au Chalet

Un drame au chalet : il faut trouver qui, avec quoi et dans quelle pièce. 3 à 6 joueurs. Les six suspects, les six objets et les neuf pièces sont les nôtres, comme le plan.

- Une carte suspect, une carte objet et une carte pièce sont mises de côté : c'est la solution. Les dix-huit autres sont distribuées.
- Le plan (`PLAN` dans `apps/serveur/src/jeux/panique-au-chalet.ts`) : 23 cases sur 19, neuf pièces reliées par des couloirs larges de deux cases, des portes (les minuscules du plan) et deux passages secrets entre pièces d'angle opposées (cuisine et cellier, véranda et atelier).
- À son tour, on lance deux dés, puis on choisit une pièce : on y entre si elle est à portée, sinon on s'en approche d'autant de cases. On ne rentre pas dans la pièce d'où l'on sort. Un passage secret remplace le lancer.
- Chaque joueur incarne un suspect, et les six pions sont sur le plateau. En entrant dans une pièce, on peut formuler une hypothèse : un suspect et un objet, dans cette pièce ; le pion du suspect nommé y est amené, et son joueur pourra y formuler la sienne sans lancer les dés. Les joueurs suivants, dans l'ordre, cherchent dans leur main : le premier qui a une des trois cartes en montre une, à l'auteur de l'hypothèse seulement. S'il en a plusieurs, il choisit laquelle. Tout le monde voit qui a montré, ou que personne n'a pu.
- Au début ou à la fin de son tour, on peut accuser : suspect, objet et pièce. Si c'est juste, on gagne. Sinon on est éliminé : on ne joue plus, mais on continue de montrer ses cartes. Si tout le monde se trompe, personne ne gagne.
- Chaque cellulaire tient un carnet : ses propres cartes, celles qu'on lui a montrées, et celles qu'il écarte à la main.
- Coup automatique : lancer les dés, aller vers la première pièce proposée, proposer la première hypothèse, montrer sa première carte possible, finir son tour. Un joueur absent n'accuse jamais.

## Magnats du Quartier

Acheter, bâtir et ruiner les autres. 2 à 6 joueurs. Le plateau de 40 cases, les noms des rues et les textes des cartes sont les nôtres ; les prix, les loyers et les règles sont ceux du jeu dont on s'inspire.

- Chacun part avec 1500 et touche 200 en repassant par le Départ. On lance deux dés ; un double fait rejouer, trois doubles de suite envoient en prison.
- Sur un bien libre (22 terrains en 8 groupes de couleur, 4 stations, 2 services), on l'achète à son prix ou on le met aux enchères : chacun, à son tour, mise plus haut ou passe, et le dernier enchérisseur l'emporte. Si personne ne mise, le bien reste à la banque.
- Sur le bien d'un autre, on paie le loyer : doublé sur un terrain nu si son propriétaire a tout le groupe, selon les maisons sinon ; 25, 50, 100 ou 200 selon le nombre de stations ; 4 ou 10 fois les dés pour un service. Un bien hypothéqué ne rapporte rien.
- Avec un groupe complet et sans hypothèque, on bâtit des maisons puis un hôtel, également sur tout le groupe. On démolit à moitié prix, également aussi. La banque n'a que 32 maisons et 12 hôtels.
- Une hypothèque rapporte la moitié du prix ; la lever coûte 10 % de plus. On ne peut hypothéquer un terrain que si son groupe n'a aucun bâtiment.
- Les cartes Coup du sort et Cagnotte (16 chacune, `EFFETS`) déplacent, paient, font payer, envoient en prison ou donnent un laissez-passer, qui retourne sous le paquet une fois utilisé.
- En prison, on paie 50 ou on utilise un laissez-passer avant de lancer, ou on tente un double. Au troisième échec, on paie 50 et on avance.
- Tout joueur en jeu peut proposer un échange à un autre, même hors de son tour, tant qu'aucune enchère, dette ou offre n'est en cours : des biens sans bâtiment dans leur groupe, de l'argent et des laissez-passer dans un sens ou l'autre. L'autre accepte ou refuse.
- Qui ne peut pas payer doit démolir et hypothéquer, puis payer ou déclarer faillite. Ses biens vont à son créancier ; si c'est la banque ou plusieurs joueurs, la banque lève les hypothèques et les met aux enchères un à un, entre les joueurs restants. Le dernier joueur solvable gagne.
- Chacun gère ses biens à tout moment, même hors de son tour ou pendant des enchères : bâtir, démolir, hypothéquer, lever une hypothèque. Seul un joueur en dette ne peut ni bâtir ni lever.
- Une dette peut tomber hors de son tour : la carte qui fait recevoir de chaque joueur met en dette celui qui ne peut pas payer sa part, et il peut y faire faillite au profit du joueur du tour, dont le tour continue ensuite.
- Le service atteint par une carte se paie dix fois de nouveaux dés, lancés pour l'occasion, s'il appartient à un autre joueur.
- Un bien hypothéqué qui change de mains, par échange ou par faillite, coûte tout de suite à celui qui le reçoit 10 % de l'hypothèque. Un échange que l'un des deux ne peut pas payer, intérêts compris, est refusé ; l'héritier d'un failli paie ce qu'il peut.
- Celui qui vient de recevoir un bien hypothéqué peut lever l'hypothèque sans second intérêt, pour la moitié du prix, jusqu'à la fin du tour en cours (`exemptes`) ; plus tard, la levée coûte de nouveau 10 % de plus.
- Partie à durée limitée (réglage) : après 10, 20 ou 30 tours de table, la partie s'arrête et la plus grosse fortune gagne (`fortune` : argent, biens à leur prix, moitié prix s'ils sont hypothéqués, bâtiments à leur prix).
- Coup automatique : lancer, acheter si l'argent suffit (sinon enchères), passer aux enchères, refuser un échange, payer une dette en démolissant puis en hypothéquant (faillite en dernier recours), finir son tour.

## Havre

Coloniser une île en récoltant, en bâtissant et en commerçant. 3 ou 4 joueurs. Le premier à 10 points gagne. Les noms, le dessin de l'île et les cartes sont les nôtres.

- L'île (`HEXES`, `SOMMETS`, `ARETES` dans `apps/serveur/src/jeux/havre.ts`) : 19 terrains tirés au hasard (4 forêts, 4 prés, 4 champs, 3 carrières d'argile, 3 mines, 1 désert), 54 intersections, 72 chemins. Les 18 jetons numérotés sont posés en spirale, dans l'ordre fixe `JETONS`, en sautant le désert : un 6 et un 8 ne sont donc jamais voisins. Neuf ports sur la côte, dont le type est tiré au hasard. Le serveur envoie cette géométrie aux écrans, qui la dessinent.
- Fondation : chacun pose une colonie et une route, puis une seconde colonie et une route dans l'ordre inverse. La seconde colonie rapporte une ressource par terrain voisin. Deux colonies ne sont jamais à un seul chemin l'une de l'autre.
- À son tour : lancer deux dés. Chaque terrain qui porte ce numéro donne une ressource par colonie voisine, deux par ville. La banque a 19 cartes de chaque ressource : si elle ne peut pas servir tout le monde, personne ne reçoit cette ressource, sauf s'il n'y a qu'un seul preneur.
- Sur un 7, qui a plus de 7 cartes en défausse la moitié, puis le joueur déplace le goéland : le terrain choisi ne produit plus, et il chipe une carte au hasard à un joueur qui y a un bâtiment.
- Coûts : route (bois, argile), colonie (bois, argile, laine, blé), ville (2 blé, 3 minerai), carte de progrès (laine, blé, minerai). Chacun a 15 routes, 5 colonies et 4 villes.
- Commerce : 4 contre 1 avec la banque, 3 contre 1 ou 2 contre 1 depuis un port. Entre joueurs, le joueur du tour fait une offre à tous ; chacun accepte, refuse ou répond par une contre-offre, et peut changer d'avis tant que l'offre est ouverte. Le joueur du tour conclut avec celui qu'il choisit, ou retire son offre. On ne commerce qu'avec le joueur du tour.
- Cartes de progrès (25) : 14 garde-côtes (déplacer le goéland), 5 merveilles (1 point caché), 2 chantiers (2 routes offertes), 2 trouvailles (2 ressources de la banque), 2 monopoles. Une seule carte par tour, avant ou après les dés, jamais celle qu'on vient d'acheter.
- Points : 1 par colonie, 2 par ville, 2 pour la plus longue route (5 chemins au moins, coupée par la colonie d'un autre), 2 pour la plus grande garde (3 garde-côtes au moins), 1 par merveille. Il faut les dépasser pour les prendre ; à égalité après une coupure, plus personne ne les a.
- Coup automatique : fonder au premier emplacement libre, lancer les dés, défausser les premières cartes, déplacer le goéland, refuser un échange (ou retirer le sien), finir son tour.

## Dictionnaire

`apps/serveur/src/dictionnaire.ts` charge deux listes au démarrage (`apps/serveur/donnees/`) : tous les mots acceptés, formes conjuguées et accordées comprises, et les mots courants parmi lesquels les jeux tirent leurs mots à deviner. Elles viennent de Lexique 3.83, sous licence CC BY-SA 4.0 ; leur provenance et la commande qui les régénère sont dans `apps/serveur/donnees/LISEZMOI.md`. Les mots y sont en majuscules et sans accents : les jeux normalisent la saisie avec `normaliserMot`.

## Réglages d'une partie

Un jeu déclare ses réglages (`options` dans sa définition, type `OptionJeu`) : un identifiant, un nom, une liste de choix et la valeur par défaut, qui est toujours la règle d'origine. Il peut aussi proposer des formules toutes faites (`prereglages`, type `Prereglage`) : un nom, une phrase de description et les valeurs qu'elles imposent ; la première est toujours « Classique », égale aux valeurs par défaut (vérifié par `bilans.test.ts` pour tous les jeux).

Sur la fiche du jeu, le téléviseur montre les formules en pastilles : en choisir une règle tout d'un coup. Le bouton « Réglages » ouvre un panneau où chaque réglage se change à la touche OK ; une combinaison qui ne correspond à aucune formule s'affiche « Sur mesure ». Le dernier choix fait pour un jeu est gardé par le téléviseur (`localStorage`). « Jouer » envoie les valeurs avec `lancer` ; le serveur ne garde que les valeurs proposées (`lireReglages`), remplace tout le reste par la valeur par défaut, et les passe à `creer`, qui les range dans `etat.regles`. La salle les garde aussi (`partie.reglages`) pour « Rejouer ».

| Jeu                  | Réglages                                                                                                 |
| -------------------- | -------------------------------------------------------------------------------------------------------- |
| Secoue-Lettres       | grille 4 × 4 ou 5 × 5, manches, temps de recherche, longueur minimale des mots                           |
| Le P'tit Bac         | manches, temps d'écriture, nombre de catégories                                                          |
| Mot Mystère          | longueur du mot, manches, essais, temps par manche                                                       |
| Gribouillis          | temps pour dessiner, dessins par joueur, lettres dévoilées ou non                                        |
| Abécé-Choc           | cartes au départ, manches à gagner, temps par tour                                                       |
| Fil Rouge            | temps pour l'indice, temps pour deviner, nombre de pièges (1 à 3, pris sur les mots neutres)             |
| Entre Deux           | points pour gagner, temps pour le curseur                                                                |
| Nuancier             | temps pour poser, nuances proposées au donneur, tours par joueur                                         |
| Nuit au Village      | nombre de loups, chaque rôle un à un, capitaine, rôle des morts, égalité au vote, durée du débat, rythme |
| Songe-Creux          | points pour gagner, images en main                                                                       |
| Géo-Flair            | manches, temps pour deviner                                                                              |
| Sans Pitié           | cartes au départ, seuil d'élimination, manches                                                           |
| Rami des Fous        | programmes pour gagner                                                                                   |
| Trou de Cul          | manches                                                                                                  |
| Poker de Cuisine     | jetons au départ, rythme des blindes                                                                     |
| Magnats du Quartier  | argent au départ, salaire, durée de la partie                                                            |
| Havre                | points pour gagner                                                                                       |
| Serpents et Échelles | arrivée (lancer exact, dépassement ou rebond), effet du 6, 6 obligatoire pour partir                     |
| Tuiles et Lettres    | mot refusé : on réessaie ou tour perdu                                                                   |
| Courtepointe         | primes de fin de partie                                                                                  |
| Panique au Chalet    | un, deux ou trois dés                                                                                    |

Pour en ajouter un : déclarer l'option, lire `etat.regles.<id>` là où la règle s'applique, couvrir une valeur autre que celle par défaut dans les tests, et compléter les formules qui doivent la fixer.

## Pointage de fin de partie

Chaque jeu donne un `bilan(etat)` : le serveur le joint à la vue de la partie dès qu'il y a un classement, et les écrans l'affichent tel quel (`apps/web/src/jeux/classement.tsx`), sans rien recalculer. Une ligne par joueur : `points` (un nombre, ou `null` quand le jeu ne compte pas de points), `texte` (ce qui s'affiche à côté du pseudo) et un `detail` facultatif.

| Ce que le jeu compte                | Jeux                                                                                                                                                  |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Des points                          | P'tit Bac, Secoue-Lettres, Mot Mystère, Gribouillis, Nuancier, Songe-Creux, Géo-Flair, Tuiles et Lettres, Courtepointe, Havre, Trou d'cul, Sans Pitié |
| Autre chose, dit avec son unité     | Serpents et Échelles (case atteinte), Rami des Fous (programmes), Abécé-Choc (manches), Poker de Cuisine (jetons), Magnats du Quartier (fortune)      |
| Des équipes (`equipes`, `gagnants`) | Fil Rouge (mots trouvés), Entre Deux (points ; en coopératif, le total commun et aucun gagnant), Nuit au Village (camp, rôle et sort de chacun)       |
| Un dénouement (`titre`)             | Panique au Chalet (qui a trouvé, qui s'est trompé, cartes vues)                                                                                       |

Deux joueurs à égalité de points partagent le même rang à l'écran.

## Relecture de fidélité (décembre 2026)

Les 21 jeux ont été relus contre les règles des jeux dont ils reprennent le fonctionnement. Corrigé à cette occasion :

- **Courtepointe** : une égalité se départage par le plus grand territoire, puis par le nombre de couronnes.
- **Entre Deux** : l’équipe qui joue en second commence avec un point.
- **Fil Rouge** : un indice « 0 » ou « ∞ » laisse deviner autant de mots que l’équipe le veut.
- **Le P’tit Bac** : une réponse de plusieurs mots rapporte un point par mot qui commence par la lettre.
- **Songe-Creux** : à trois joueurs, la main est de sept images et chacun en pose deux.
- **Secoue-Lettres** : la grille 4 × 4 utilise chacun des seize dés une seule fois.

Deuxième lot :

- **Panique au Chalet** : chaque joueur incarne un suspect, le pion du suspect nommé est amené dans la pièce, l'hypothèse est facultative.
- **Magnats du Quartier** : un hôtel se vend même quand la banque manque de maisons (argent à la place des maisons manquantes) ; échanges ouverts à tous, laissez-passer compris ; cartes Cagnotte de l'édition actuelle.
- **Poker de Cuisine** : un tapis inférieur à une relance complète ne rouvre pas les enchères à ceux qui ont déjà parlé.
- **Sans Pitié** : annonce à l'avant-dernière carte, deux cartes de pénalité si un adversaire relève l'oubli.
- **Rami des Fous** : refait en rami à programmes (cartes-programmes secrètes, jokers et 2 comme fous, soleils), à la demande d'Ariane.
- **Nuancier** : pose des pions chacun son tour, puis en sens inverse (remplacé depuis par la pose simultanée, voir plus bas).
- **Gribouillis** : une lettre dévoilée à la moitié du temps, une autre aux trois quarts ; mot au hasard si le dessinateur tarde.
- Le premier joueur est tiré au sort au lancement (`salles.ts`), pour tous les jeux.

Troisième lot (règle de l'éditeur relue le 12 décembre 2026) :

- **Abécé-Choc** : lettres à bonus (table corrigée depuis d'après le livret français, voir plus bas), liste abandonnée quand tous piochent à la suite.
- **Rami des Fous** : sept programmes pour gagner par défaut.

Abécé-Choc : le Troc de la main entière et l'interdiction de finir sur une carte Action sont bien les règles du livret français ; seule l'édition anglaise diffère.

Retours de partie (15 décembre 2026), à la demande d'Ariane après une soirée de jeu :

- Aucune manche ne commence d'elle-même après un écran de résultats (P'tit Bac, Nuancier, Secoue-Lettres, Mot Mystère, Gribouillis, Géo-Flair, Entre Deux, Songe-Creux) : ni échéance ni coup automatique dans ces phases, il faut qu'un joueur touche le bouton.
- **Le P'tit Bac** : contestation des verdicts, pluriels comptés comme doublons, réponses identiques jugées ensemble, arbitre plus sévère.
- **Nuancier** : pose simultanée, bords du tableau qui se touchent.
- Le classement final affiche les points de chacun quand le jeu en compte (`bilan` de chaque jeu, affiché par `apps/web/src/jeux/classement.tsx`).
- **Tuiles et Lettres** : la lettre choisie pour un joueur ne peut plus s'appliquer à une autre tuile.
- **Le Trou d'cul** : règles de la tablée d'Ariane (jokers, 2 qui vaut une paire, un seul tour de table, le trou d'cul ouvre, 3 à 5 joueurs).

Grand chantier (21 décembre 2026), à la demande d'Ariane :

- Pointage de fin pour les 21 jeux (`bilan`), podium au téléviseur, bouton « Rejouer », victoires de la soirée en étoiles.
- Formules toutes faites pour les 21 jeux et panneau de réglages au téléviseur.
- **Nuit au Village** : rôles au choix, Cupidon, garde, ancien, rôle des morts secret, égalité tirée au sort, durée du débat.
- **Sans Pitié** : parties en plusieurs manches, un point par joueur battu.
- **Magnats du Quartier** : partie limitée en tours de table, gagnée à la fortune.
- **Mot Mystère** : la longueur et les manches se règlent au téléviseur, il n'y a plus d'écran de réglage sur le cellulaire de l'hôte.
- **Serpents et Échelles**, **Gribouillis**, **Nuancier**, **Fil Rouge** : nouveaux réglages (voir le tableau).

## Relecture contre les règles officielles (21 décembre 2026)

À la demande d'Ariane, chaque jeu a été comparé ligne à ligne à la règle de son éditeur (livrets lus : Crack List 2021, UNO Show 'Em No Mercy, Jok-R-ummy, Big Boggle, règlement FISF 2025-2026, Codenames, Wavelength, Hues and Cues, Loups-garous « Best Of », Dixit 2021, Kingdomino, Clue 2011, Monopoly 2007, Catan 2020).

Corrigé :

- **Secoue-Lettres** : la face « Qu » (une case, deux lettres) ; plus de Q seul.
- **Tuiles et Lettres** : mot refusé = tour perdu ; fin après trois passes de chacun.
- **Le P'tit Bac** : l'article ne tient pas lieu de lettre, les petits mots (de, du, la…) ne comptent pas dans le bonus, une réponse répétée ne rapporte rien.
- **Abécé-Choc** : lettres à bonus du livret français, paquet de 78 cartes sans joker, sens horaire rétabli après Nouvelle liste.
- **Sans Pitié** : à deux joueurs, l'Inverse +4 retombe sur celui qui le pose.
- **Rami des Fous** : troisième jeu de cartes à six joueurs.
- **Serpents et Échelles** : départ hors du plateau.
- **Magnats du Quartier** : plus de caution payable au troisième tour de prison (il faut lancer).
- **Courtepointe** : les deux primes se choisissent séparément.
- **Géo-Flair** : décroissance des points alignée sur celle du jeu d'origine.
- **Entre Deux** : le point d'avance va à l'équipe qui joue en second (il allait toujours à Azur) ; palier « 25 et plus » du mode coopératif.
- **Songe-Creux** : la défausse est remélangée au lieu de finir la partie ; bonus de votes sans plafond.
- **Nuit au Village** : victoire des loups quand il ne reste qu'eux, aucun gagnant sans survivant, nombre de loups, second vote, tir obligatoire du chasseur, Ancien complet, amoureux qui ne se nuisent pas, proie tirée au sort en cas de désaccord.

Conformes sans retouche : Havre, Poker de Cuisine (aux deux points ci-dessous près), Fil Rouge, Nuancier, Mot Mystère.

Second passage, le même jour, à la demande d'Ariane (« fix tous les écarts ») :

- **Panique au Chalet** : déplacement case par case. Les cases à portée (`atteignables`) sont envoyées à l'écran, qui les allume sur un mini-plan tactile ; `aller` accepte une case ou une pièce. Un pion bloque sa case : on ne la traverse pas, et un pion sur une case de porte ferme cette porte. Un joueur enfermé reste sur place (`finir` pendant le trajet). L'hypothèse est obligatoire en entrant dans une pièce. L'objet nommé est amené dans la pièce (`objets`). Les suspects sont attribués au hasard.
- **Magnats du Quartier** : un joueur endetté peut proposer un échange pour vendre un bien (`reprise: 'dette'`) ; la faillite est refusée tant que la liquidation couvrirait la dette (`liquidites`, erreur `peut_payer`) ; enchères à la criée : passer n'exclut plus, le bien est adjugé quand tous les autres passent à la suite (`passes`).
- **Sans Pitié** : 168 cartes (trois « +2 » par couleur, seule composition publiée qui atteint le total de la boîte) ; la main d'un éliminé est mise de côté et revient au prochain remélange (`ecartees`) ; 2 à 6 joueurs ; pointage officiel (cartes des adversaires : chiffre à sa valeur, Action 20, joker 50 ; 250 par éliminé).
- **Poker de Cuisine** : bouton mort (la grosse blinde avance toujours d'un siège, `siege` et `grosse` dans l'état) ; les tapis incomplets qui valent ensemble une relance complète rouvrent les enchères (`faces`).
- **Rami des Fous** : le nombre de cartes d'une combinaison est un minimum.
- **Secoue-Lettres** : fin possible à un score (50 ou 100 points), en réglage.
- **Entre Deux** : mort subite à égalité (un tour de plus chacune, `prolongation`) ; mode « tous ensemble » ouvert à toute tablée, en réglage.
- **Nuancier** : à égalité, le donneur le plus récent l'emporte.
- **Fil Rouge** : le guide ne peut plus passer ; seul le temps écoulé lui fait perdre la main.
- **Mot Mystère** : un mot déjà essayé peut être rejoué.
- **Nuit au Village** : voleur (deux cartes de plus, `reserve`, phase `voleur` la première nuit), petite fille (`espionnage` dans la vue privée) et capitaine en réglage (phases `election` le premier matin et `succession` à sa mort, voix double, départage des égalités).
- **Courtepointe** : variantes officielles Dynastie (trois manches, `cumul`) et Grand Duel (deux joueurs, 7 × 7, 48 dominos, `cote`).

Ce qui reste différent du jeu d'origine, et pourquoi :

- **Panique au Chalet** : le plan est le nôtre (neuf pièces égales) : reprendre celui du jeu reviendrait à copier son plateau. On avance d'autant de cases qu'on veut jusqu'au total des dés, sans obligation de l'épuiser.
- **Magnats du Quartier** : pas d'enchères de bâtiments en cas de pénurie. La règle suppose que plusieurs joueurs réclament au même instant plus que la banque n'a ; ici chacun bâtit quand il veut, et le premier servi l'est.
- **Rami des Fous** : nos programmes (36 contrats et 2 soleils) ne sont pas ceux du jeu : la liste des 63 cartes n'est publiée nulle part.
- **Secoue-Lettres** : la grille 5 × 5 tire 25 dés parmi les 16 doublés : les dés français du grand jeu ne sont publiés nulle part.
- **Sans Pitié** : la composition exacte des 168 cartes n'est pas donnée par l'éditeur ; la nôtre suit la seule liste publiée qui tombe juste.
- **Le P'tit Bac** : jugement par l'arbitre puis contestation à la majorité de la tablée, et pluriels comptés comme doublons : règles voulues par Ariane.
- **Nuancier** : pose simultanée et bords qui se touchent : règles voulues par Ariane.
- **Le Trou d'cul** : règles de la tablée d'Ariane.
- **Serpents et Échelles** : le 6 fait rejouer, selon la tradition du jeu au dé (la version à roue de Hasbro n'a pas de dé).
- **Nuit au Village** : la petite fille ne risque pas d'être surprise par les loups (autour d'une table, c'est un jeu de regards) : son cellulaire lui montre les proies visées, jamais les loups. Le voleur reçoit toujours sa carte : elle ne reste jamais hors du jeu, et il doit prendre un loup si aucun autre n'est en jeu.
- **Fil Rouge** : la validité d'un indice est jugée par le programme, pas par le guide adverse.
- **Nuit au Village**, rôles des morts gardés secrets : le tir du chasseur et la perte des pouvoirs à la mort de l'ancien restent annoncés, donc ces deux rôles se devinent. La liste `attendus` envoyée aux cellulaires nomme aussi qui agit la nuit : rien ne s'affiche ni ne vibre, mais un joueur qui fouille les outils de son navigateur pourrait le lire.
