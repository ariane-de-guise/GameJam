export interface Section {
    titre: string;
    points: string[];
}

const ECRANS =
    'Le téléviseur montre ce que tout le monde doit voir. Ton cellulaire montre ce qui est à toi seul et te sert à jouer.';

export const REGLES: Record<string, Section[]> = {
    'serpents-echelles': [
        {
            titre: 'Le but',
            points: [
                'Être le premier à amener son pion sur la case 100, tout en haut du plateau.',
                'C’est un jeu de pur hasard : il n’y a aucune décision à prendre, il suffit de lancer le dé. Parfait pour se mettre en train.',
            ],
        },
        {
            titre: 'Le plateau',
            points: [
                'Le plateau compte 100 cases numérotées. Les pions attendent au pied du plateau : un premier 3 mène à la case 3. On monte en serpentin depuis le coin en bas à gauche : une rangée vers la droite, la suivante vers la gauche.',
                'Les échelles sont des raccourcis : leur pied est sur une petite case, leur sommet sur une case plus haute.',
                'Les serpents sont des pièges : leur tête est sur une grande case, leur queue sur une case plus basse.',
                'Le plateau change d’une partie à l’autre : il y en a quatre, chacun avec 8 échelles et 8 serpents.',
            ],
        },
        {
            titre: 'À ton tour',
            points: [
                'Appuie sur « Lancer le dé » sur ton cellulaire. Ton pion avance tout seul du nombre de cases indiqué.',
                'Si tu t’arrêtes au pied d’une échelle, tu grimpes jusqu’à son sommet.',
                'Si tu t’arrêtes sur la tête d’un serpent, tu glisses jusqu’à sa queue.',
                'Si tu fais un 6, tu rejoues tout de suite.',
            ],
        },
        {
            titre: 'Finir la partie',
            points: [
                'Il faut tomber pile sur la case 100. Si ton dé est trop grand, ton pion ne bouge pas et tu réessaies au tour suivant.',
                'Le premier arrivé gagne. Les autres sont classés selon la case où ils se trouvent.',
            ],
        },
    ],
    'trou-de-cul': [
        {
            titre: 'Le but',
            points: [
                'Te débarrasser de toutes tes cartes avant les autres. On joue à 3, 4 ou 5.',
                'Le premier à vider sa main devient président, le dernier devient trou d’cul. On joue trois manches, et ces titres comptent pour la manche suivante.',
            ],
        },
        {
            titre: 'La force des cartes',
            points: [
                'On joue avec un paquet classique et ses deux jokers.',
                'La carte la plus faible est le 3. Viennent ensuite 4, 5, 6, 7, 8, 9, 10, valet, dame, roi, puis l’as.',
                'Le 2 est plus fort que l’as. En plus, un 2 seul vaut une paire, deux 2 valent un trio et trois 2 valent un quatuor : ils battent alors n’importe quelle paire, n’importe quel trio ou n’importe quel quatuor.',
                'Le joker bat tout, seul, quel que soit le nombre de cartes sur la table.',
                'Les couleurs (cœur, pique, etc.) ne comptent pas.',
            ],
        },
        {
            titre: 'Un tour de table, pas à pas',
            points: [
                'Tout le paquet est distribué. Les titres sont tirés au sort avant la première manche.',
                'On joue dans l’ordre des titres : trou d’cul, secrétaire, député, vice-président, président, puis on recommence.',
                'Le trou d’cul ouvre la manche avec ce qu’il veut : une seule carte, une paire, un trio ou un quatuor.',
                'Chacun à son tour doit poser le même nombre de cartes, d’une valeur strictement plus forte, ou passer. Sur une paire, il faut une paire plus forte ; même chose pour un trio ou un quatuor.',
                'On ne fait qu’un seul tour de table : chacun joue ou passe une fois.',
                'Le dernier à avoir posé des cartes ouvre le tour de table suivant, et l’ordre reprend à partir de lui.',
                'Un joker clôt le tour de table aussitôt : celui qui l’a posé rouvre.',
            ],
        },
        {
            titre: 'Les titres et l’échange de cartes',
            points: [
                'À quatre : président, vice-président, secrétaire, trou d’cul. À trois, pas de vice-président. À cinq, un député s’ajoute au milieu.',
                'Au début de chaque manche, le trou d’cul donne ses 2 cartes les plus fortes au président, et le secrétaire sa plus forte au vice-président. Le jeu le fait tout seul.',
                'Le président rend ensuite 2 cartes de son choix au trou d’cul, et le vice-président 1 carte de son choix au secrétaire.',
                'À trois, le secrétaire ne donne rien à personne. À cinq, le député non plus.',
            ],
        },
        {
            titre: 'Les points',
            points: [
                'Chaque manche te rapporte un point par joueur que tu as battu.',
                'Après trois manches, le plus grand total gagne. En cas d’égalité, la dernière manche départage.',
            ],
        },
        {
            titre: 'Conseils pour débuter',
            points: [
                'Range ta main comme tu veux : garde le doigt sur une carte et glisse-la à sa nouvelle place.',
                'Débarrasse-toi d’abord de tes petites cartes : ce sont elles qui restent coincées en fin de manche.',
                'Garde un 2 pour reprendre la main au bon moment.',
                'Les paires et les brelans sont précieux : peu de joueurs peuvent y répondre.',
            ],
        },
    ],
    'sans-pitie': [
        {
            titre: 'Le but',
            points: [
                'Être le premier à poser sa dernière carte.',
                'Attention : dans cette version, les cartes qui font piocher s’accumulent, et un joueur qui se retrouve avec 25 cartes ou plus est éliminé.',
            ],
        },
        {
            titre: 'Les cartes',
            points: [
                'Quatre couleurs : azur, menthe, lavande et pêche. Dans chacune : des chiffres de 0 à 9 et des cartes spéciales.',
                'Il y a aussi des jokers, qui se posent sur n’importe quoi.',
                'Chacun commence avec 7 cartes. Une carte chiffre est retournée au milieu pour commencer.',
                'Quand tu poses ton avant-dernière carte, coche « Dernière carte ! » avant de poser. Si tu oublies et qu’un adversaire le signale avant le coup suivant, tu pioches 2 cartes.',
            ],
        },
        {
            titre: 'À ton tour',
            points: [
                'Pose une carte de la couleur demandée, ou une carte qui porte le même chiffre ou le même symbole que celle du dessus, ou un joker.',
                'Quand tu poses un joker, tu choisis la couleur que le joueur suivant devra jouer.',
                'Si tu ne peux rien poser, tu pioches jusqu’à tirer une carte jouable, et tu la joues. Tu ne peux pas piocher par choix si tu as une carte jouable.',
            ],
        },
        {
            titre: 'Les cartes spéciales',
            points: [
                'Passe : le joueur suivant saute son tour.',
                'Inverse : le sens du jeu change. À deux joueurs, tu rejoues.',
                'Passe tous : tout le monde saute son tour, donc tu rejoues.',
                'Jette tout : tu jettes aussi toutes tes autres cartes de cette couleur.',
                'Le 7 : tu échanges ta main avec le joueur de ton choix.',
                'Le 0 : toutes les mains passent au voisin, dans le sens du jeu.',
                'Roulette : le joueur suivant choisit une couleur et pioche jusqu’à en tirer une carte, puis perd son tour.',
            ],
        },
        {
            titre: 'Les pénalités, qui s’empilent',
            points: [
                'Les cartes +2, +4, Inverse +4, +6 et +10 font piocher le joueur suivant.',
                'À deux joueurs, l’Inverse +4 se retourne contre toi : c’est toi qui dois répondre ou piocher 4 cartes.',
                'Si tu es visé, tu peux répondre en posant une carte de pioche au moins aussi forte que la dernière : le total s’additionne et passe au joueur d’après.',
                'Si tu ne réponds pas, tu pioches tout le total et tu perds ton tour.',
                'Si tu as 25 cartes ou plus après avoir pioché, tu es éliminé.',
            ],
        },
        {
            titre: 'Finir la partie',
            points: [
                'Le premier à poser sa dernière carte gagne. Si tous les autres sont éliminés, le dernier joueur en lice gagne.',
                'Les autres sont classés par nombre de cartes en main ; les éliminés sont derniers.',
            ],
        },
        {
            titre: 'Conseils pour débuter',
            points: [
                'Range ta main comme tu veux : garde le doigt sur une carte et glisse-la à sa nouvelle place.',
                'Garde une carte de pioche en réserve : c’est ton seul bouclier contre une pénalité.',
                'Surveille le nombre de cartes des autres, affiché au téléviseur : un 7 bien placé te donne la plus petite main.',
            ],
        },
    ],
    'rami-des-fous': [
        {
            titre: 'Le but',
            points: [
                'Être le premier à réaliser 7 programmes. Un programme, c’est une carte secrète qui te dit quelles combinaisons réunir.',
                'Chaque manche, tu essaies de réaliser ton programme du moment. Réussi : tu en reçois un nouveau à la manche suivante. Raté : tu gardes le même.',
            ],
        },
        {
            titre: 'Le matériel',
            points: [
                'Deux jeux de 52 cartes et quatre jokers : 108 cartes. Chacun reçoit 13 cartes ; le reste forme la pioche, avec une carte retournée à côté.',
                'Les fous : les quatre jokers et les huit 2 remplacent n’importe quelle carte. Un 2 ne sert jamais de vrai 2.',
                'Ton programme s’affiche sur ton cellulaire. Personne d’autre ne le voit tant que tu ne l’as pas révélé.',
            ],
        },
        {
            titre: 'Lire un programme',
            points: [
                'Une suite : des cartes qui se suivent, toutes de la même couleur. L’as se place avant le 3 (as, fou, 3) ou après le roi.',
                'Des pareilles : des cartes de même valeur, peu importe la couleur.',
                'Le nombre de cartes est un minimum : « suite de 5 » demande au moins cinq cartes. « 2 × » veut dire qu’il faut la combinaison deux fois.',
                'Certains programmes imposent une valeur (des rois), un point de départ (à partir du 8), une couleur (en ♣), ou interdisent les fous. D’autres permettent une suite aux couleurs mêlées.',
                'Une combinaison ne peut jamais être faite seulement de fous : il faut au moins une vraie carte.',
            ],
        },
        {
            titre: 'À ton tour',
            points: [
                'Pioche d’abord : la carte cachée de la pioche, ou la carte visible. Avec une seule carte en main, tu dois prendre la carte cachée.',
                'Si tu as tout ce que demande ton programme, révèle-le : touche tes cartes, range-les dans chaque ligne du programme, puis appuie sur « Révéler ». Tes combinaisons se posent sur la table.',
                'Termine ton tour en jetant une carte : touche-la, puis « Jeter ».',
            ],
        },
        {
            titre: 'Après avoir révélé',
            points: [
                'Tu peux te débarrasser de tes autres cartes : poser de nouveaux groupes de 3 pareilles ou plus, et compléter les combinaisons de la table, les tiennes comme celles des autres.',
                'Tu ne peux pas poser de nouvelle suite, seulement allonger celles qui existent.',
                'Un fou posé garde la valeur qu’on lui a donnée jusqu’à la fin de la manche.',
                'Tant que tu n’as pas révélé ton programme, tu ne peux rien poser sur la table.',
            ],
        },
        {
            titre: 'Fin de manche et victoire',
            points: [
                'La manche s’arrête quand un joueur n’a plus de cartes, ou quand tout le monde a révélé son programme.',
                'Tout le monde reçoit 13 nouvelles cartes. Ceux qui ont réussi reçoivent un nouveau programme ; les autres gardent le leur.',
                'Les deux cartes Soleil sont des cadeaux : celui qui en reçoit une compte aussitôt un programme réussi et en tire un autre.',
                'Le premier à 7 programmes gagne tout de suite, même s’il lui reste des cartes.',
            ],
        },
        {
            titre: 'Conseils',
            points: [
                'Range ta main comme tu veux : garde le doigt sur une carte et glisse-la à sa nouvelle place.',
                'Garde tes fous pour ton programme : c’est lui qui fait avancer, pas le nombre de cartes posées.',
                'Regarde la carte visible avant de piocher : elle complète peut-être ta suite.',
                'Si ton programme est dur, pense à ce que tu jettes : la carte visible sert au joueur suivant.',
            ],
        },
    ],
    'poker-de-cuisine': [
        {
            titre: 'Le but',
            points: [
                'Gagner tous les jetons. Chacun commence avec 1000 jetons, qui ne valent rien en dehors du jeu.',
                'À chaque main, on mise sur ses cartes. On gagne le pot en ayant la meilleure main, ou en faisant abandonner tous les autres.',
            ],
        },
        {
            titre: 'Une main, pas à pas',
            points: [
                'Deux joueurs posent des mises obligatoires, les blindes (10 et 20 au début, doublées toutes les cinq mains).',
                'Chacun reçoit deux cartes, visibles sur son cellulaire seulement.',
                'Premier tour de mises. Puis trois cartes communes sont retournées au milieu, visibles de tous.',
                'Deuxième tour de mises, puis une quatrième carte commune. Troisième tour, puis une cinquième. Dernier tour de mises.',
                'Ceux qui restent montrent leurs cartes : la meilleure main de cinq cartes, parmi tes deux cartes et les cinq du milieu, remporte le pot.',
            ],
        },
        {
            titre: 'À ton tour de parler',
            points: [
                'Te coucher : tu abandonnes la main et ce que tu y as déjà misé.',
                'Suivre : tu mets autant que la mise la plus haute. S’il n’y a rien à suivre, tu dis « parole » et tu restes en jeu sans payer.',
                'Relancer : tu augmentes la mise ; les autres devront suivre pour rester.',
                'Faire tapis : tu mises tous tes jetons. C’est toujours permis.',
            ],
        },
        {
            titre: 'Les mains, de la plus forte à la plus faible',
            points: [
                'Quinte flush : cinq cartes qui se suivent, de la même couleur.',
                'Carré : quatre cartes de même valeur.',
                'Main pleine : un brelan et une paire.',
                'Couleur : cinq cartes de la même couleur.',
                'Suite : cinq cartes qui se suivent. L’as peut être tout en haut, ou tout en bas (as, 2, 3, 4, 5).',
                'Brelan : trois cartes de même valeur. Deux paires. Une paire. Sinon, la carte la plus haute.',
            ],
        },
        {
            titre: 'Finir la partie',
            points: [
                'Un joueur sans jetons est éliminé. Le dernier joueur avec des jetons gagne.',
                'Si deux mains sont égales, le pot est partagé.',
            ],
        },
        {
            titre: 'Conseils pour débuter',
            points: [
                'Range ta main comme tu veux : garde le doigt sur une carte et glisse-la à sa nouvelle place.',
                'Tu n’es pas obligé de jouer toutes les mains : te coucher avec de mauvaises cartes est une bonne décision.',
                'Deux cartes hautes ou une paire en main sont un bon départ.',
            ],
        },
    ],
    'abece-choc': [
        {
            titre: 'Le but',
            points: [
                'Te débarrasser de toutes tes cartes. Presque toutes portent une lettre : pour en poser une, il faut donner un mot qui commence par cette lettre et qui entre dans la liste du moment.',
                'Le premier à gagner 3 manches gagne la partie.',
            ],
        },
        {
            titre: 'Avant de commencer',
            points: [
                'Chacun reçoit 8 cartes.',
                'Un joueur choisit une liste parmi trois, par exemple « Choses qu’on trouve dans un chalet ». Elle s’affiche au téléviseur.',
            ],
        },
        {
            titre: 'À ton tour',
            points: [
                'Choisis une carte lettre et écris un mot de la liste qui commence par cette lettre. Les accents, les majuscules et l’article ne comptent pas.',
                'Un arbitre juge ton mot. S’il est accepté, ta carte est posée.',
                'S’il est refusé, ou s’il a déjà été dit pour cette liste, tu gardes ta carte, tu en pioches une et tu passes.',
                'Tu peux aussi poser une carte Action, ou piocher une carte et passer.',
                'Si tout le monde pioche à la suite sans répondre, la liste est abandonnée : celui qui l’avait choisie en choisit une autre.',
                'Tu as 20 secondes par tour (10 quand il ne te reste qu’une carte). Temps écoulé : tu pioches et tu passes.',
            ],
        },
        {
            titre: 'Les lettres difficiles et les cartes Action',
            points: [
                'Poser E, H, I, J, O ou U fait piocher 1 carte à un adversaire. K, W, Y ou Z en font piocher 2. Q ou X en font piocher 3, que tu répartis comme tu veux.',
                'Avec le réglage « Jokers », deux cartes ★ s’ajoutent : ton mot commence alors par la lettre que tu veux.',
                'Demi-tour : le sens du jeu change. Halte : le joueur suivant passe son tour.',
                'Troc : tu échanges ta main avec le joueur de ton choix.',
                'Nouvelle liste : tu choisis une nouvelle liste parmi trois.',
                'Ta dernière carte doit être une lettre : on ne finit pas sur une carte Action.',
            ],
        },
        {
            titre: 'L’arbitre',
            points: [
                'Les mots sont jugés automatiquement. Si l’arbitre ne répond pas, les autres joueurs votent pendant 20 secondes : le mot n’est refusé que si la majorité le refuse.',
            ],
        },
        {
            titre: 'Conseils pour débuter',
            points: [
                'Range ta main comme tu veux : garde le doigt sur une carte et glisse-la à sa nouvelle place.',
                'Débarrasse-toi tôt des lettres difficiles : elles font piocher les autres et sont dures à placer.',
                'Si la liste ne t’inspire pas, une carte Nouvelle liste vaut de l’or.',
            ],
        },
    ],
    'mot-mystere': [
        {
            titre: 'Le but',
            points: [
                'Trouver un mot caché en six essais au plus. Tout le monde cherche le même mot en même temps, chacun sur son cellulaire.',
                'Moins tu prends d’essais, plus tu marques.',
            ],
        },
        {
            titre: 'Avant de commencer',
            points: [
                'La partie classique compte trois mots de 5 lettres. Dans les réglages, le téléviseur peut choisir des mots de 6 ou 7 lettres et 5 ou 10 manches.',
            ],
        },
        {
            titre: 'Un essai, pas à pas',
            points: [
                'Écris un vrai mot de la bonne longueur. Les accents ne comptent pas.',
                'Chaque lettre de ton essai prend une couleur.',
                'Une couleur dit que la lettre est dans le mot, à la bonne place.',
                'Une autre dit que la lettre est dans le mot, mais ailleurs.',
                'La dernière dit que la lettre n’est pas dans le mot.',
                'Sers-toi de ces indices pour ton essai suivant.',
            ],
        },
        {
            titre: 'Au téléviseur',
            points: [
                'On y voit la grille de couleurs de chaque joueur, sans les lettres : tu sais qui approche, sans pouvoir copier.',
                'Le mot est révélé à la fin de la manche, quand tout le monde a trouvé, épuisé ses essais ou abandonné, ou après 3 minutes.',
            ],
        },
        {
            titre: 'Les points',
            points: [
                'Trouver au premier essai rapporte 6 points, au deuxième 5, et ainsi de suite jusqu’à 1 point au sixième.',
                'Le plus de points après la dernière manche gagne.',
            ],
        },
        {
            titre: 'Conseils pour débuter',
            points: [
                'Commence par un mot avec des lettres courantes et différentes : E, A, R, S, T, I.',
                'Une lettre absente ne revient plus : ne la réutilise pas.',
            ],
        },
    ],
    'secoue-lettres': [
        {
            titre: 'Le but',
            points: [
                'Trouver le plus de mots possible dans une grille de 16 lettres, en trois minutes.',
                'On joue trois manches. Les mots longs rapportent plus, et un mot trouvé par plusieurs joueurs ne rapporte rien.',
            ],
        },
        {
            titre: 'Comment se forme un mot',
            points: [
                'La grille, quatre lettres sur quatre, s’affiche au téléviseur.',
                'Un mot se trace de lettre en lettre voisine : à côté, au-dessus, en dessous ou en diagonale.',
                'Tu ne peux pas passer deux fois par la même case dans un même mot.',
                'Un mot compte au moins 3 lettres et doit être un vrai mot. Les accents ne comptent pas.',
            ],
        },
        {
            titre: 'Pendant la manche',
            points: [
                'Écris tes mots sur ton cellulaire, un par un. Le jeu te dit tout de suite s’il est accepté.',
                'Le téléviseur montre combien de mots chacun a trouvés, sans les montrer.',
            ],
        },
        {
            titre: 'Les points',
            points: [
                'À la fin de la manche, tous les mots s’affichent. Un mot trouvé par plusieurs joueurs est annulé pour tout le monde.',
                'Les autres valent 1 point pour 3 ou 4 lettres, 2 points pour 5, 3 pour 6, 5 pour 7, et 11 pour 8 lettres ou plus.',
                'Le plus de points après trois manches gagne.',
            ],
        },
        {
            titre: 'Conseils pour débuter',
            points: [
                'Cherche les pluriels et les verbes conjugués : un mot trouvé donne souvent ses cousins.',
                'Les petits mots évidents seront trouvés par tous : vise un peu plus long.',
            ],
        },
    ],
    'ptit-bac': [
        {
            titre: 'Le but',
            points: [
                'Une lettre est tirée, avec douze catégories. Trouve pour chaque catégorie une réponse qui commence par cette lettre.',
                'Une réponse ne rapporte un point que si personne d’autre n’a donné la même.',
            ],
        },
        {
            titre: 'Une manche, pas à pas',
            points: [
                'Le téléviseur affiche la lettre et les douze catégories, par exemple « Choses qu’on met dans une valise ».',
                'Écris tes réponses sur ton cellulaire. Elles sont gardées au fur et à mesure.',
                'La manche dure 3 minutes, ou s’arrête quand tout le monde a fini.',
                'Une réponse doit commencer par la lettre. Les accents et les majuscules ne comptent pas, et l’article ne tient jamais lieu de lettre : « la tuque » compte pour T, pas pour L.',
                'Tu ne peux pas donner deux fois la même réponse dans une manche : la seconde ne rapporte rien.',
            ],
        },
        {
            titre: 'Le jugement',
            points: [
                'Un arbitre sévère juge toutes les réponses d’un coup : dans le doute, il refuse.',
                'S’il ne répond pas, chaque joueur marque les réponses des autres qu’il refuse : une réponse est refusée si plus de la moitié des autres la refusent.',
                'Le téléviseur montre ensuite le tableau de toutes les réponses.',
                'Pas d’accord avec un verdict ? Conteste-le sur ton cellulaire. Si plus de la moitié des joueurs le contestent, il s’inverse.',
                'La manche suivante ne commence que lorsqu’un joueur touche le bouton.',
            ],
        },
        {
            titre: 'Les points',
            points: [
                'Une réponse acceptée que tu es seul à avoir donnée dans sa catégorie rapporte 1 point.',
                'Deux réponses identiques s’annulent, même si l’une est au pluriel : « fourmi » et « fourmis » comptent pour la même.',
                'On joue trois manches, avec une lettre et des catégories différentes. Le plus de points gagne.',
            ],
        },
        {
            titre: 'Conseils pour débuter',
            points: [
                'Évite la première idée qui te vient : c’est aussi celle des autres.',
                'Mieux vaut une réponse originale dans huit catégories qu’une réponse banale dans douze.',
            ],
        },
    ],
    'tuiles-et-lettres': [
        {
            titre: 'Le but',
            points: [
                'Marquer le plus de points en formant des mots sur un plateau, façon mots croisés, avec des tuiles qui portent chacune une lettre et une valeur.',
            ],
        },
        {
            titre: 'Le matériel',
            points: [
                'Tu as toujours sept tuiles sur ton chevalet, visibles sur ton cellulaire seulement.',
                'Les lettres courantes valent peu (le E vaut 1 point), les lettres rares valent beaucoup (K, W, X, Y, Z valent 10).',
                'Deux jokers remplacent la lettre de ton choix, mais valent zéro.',
                'Le plateau fait quinze cases sur quinze. Certaines cases comptent double ou triple, pour la lettre ou pour le mot entier.',
            ],
        },
        {
            titre: 'À ton tour',
            points: [
                'Pose une ou plusieurs tuiles sur une même rangée ou une même colonne, sans trou, pour former un mot.',
                'Le tout premier mot passe par la case centrale. Les suivants doivent toucher une tuile déjà posée.',
                'Tous les mots formés, y compris ceux qui se croisent, doivent être de vrais mots.',
                'Tu repioches ensuite pour revenir à sept tuiles.',
                'Au lieu de poser, tu peux échanger des tuiles (tant qu’il en reste au moins sept dans le sac) ou passer.',
                'Un mot refusé par le dictionnaire te fait perdre ton tour : tu reprends tes tuiles. Un placement interdit, lui, ne coûte rien : tu réessaies.',
            ],
        },
        {
            titre: 'Les points',
            points: [
                'Chaque mot formé rapporte la somme de ses lettres.',
                'Les cases de prime ne comptent que pour les tuiles que tu viens de poser.',
                'Poser tes sept tuiles d’un coup rapporte 50 points de plus.',
            ],
        },
        {
            titre: 'Finir la partie',
            points: [
                'La partie s’arrête quand un joueur vide son chevalet alors que le sac est vide : il gagne la valeur des tuiles des autres, qui la perdent.',
                'Elle s’arrête aussi quand tout le monde a passé trois fois de suite : chacun perd alors la valeur de ses tuiles.',
            ],
        },
        {
            titre: 'Conseils pour débuter',
            points: [
                'Un petit mot sur une case « mot triple » vaut souvent plus qu’un long mot ailleurs.',
                'Ajouter une lettre à un mot existant te fait marquer tout le mot.',
            ],
        },
    ],
    gribouillis: [
        {
            titre: 'Le but',
            points: [
                'Un joueur dessine un mot sur son cellulaire. Le dessin apparaît au téléviseur, trait par trait, et les autres doivent deviner ce que c’est.',
                'On marque en devinant vite, et en dessinant assez bien pour être deviné.',
            ],
        },
        {
            titre: 'Quand tu dessines',
            points: [
                'Tu choisis ton mot parmi trois, en 20 secondes.',
                'Tu as 80 secondes pour dessiner avec ton doigt : plusieurs couleurs, une gomme, trois épaisseurs, un bouton pour annuler et un pour tout effacer.',
                'Ni lettres ni chiffres : seulement du dessin.',
            ],
        },
        {
            titre: 'Quand tu devines',
            points: [
                'Le téléviseur montre le dessin et la forme du mot : un tiret par lettre. Une lettre se dévoile à la moitié du temps, une autre aux trois quarts. Si le dessinateur tarde à choisir, un des mots proposés est pris au hasard.',
                'Écris ta réponse sur ton cellulaire, autant de fois que tu veux. Les accents et les majuscules ne comptent pas.',
                'Les mauvaises réponses s’affichent pour tout le monde : elles peuvent mettre les autres sur la piste.',
            ],
        },
        {
            titre: 'Les points',
            points: [
                'Le premier à trouver marque 100 points, le deuxième 80, le troisième 60, puis 40 pour tous les suivants.',
                'Le dessinateur marque 30 points par joueur qui a trouvé.',
                'Chacun dessine à son tour : deux fois par partie jusqu’à quatre joueurs, une fois au-delà.',
            ],
        },
        {
            titre: 'Conseils pour débuter',
            points: [
                'Dessine d’abord l’idée générale, puis les détails : les autres devinent pendant que tu dessines.',
                'Une flèche pour montrer la partie importante du dessin aide beaucoup.',
            ],
        },
    ],
    'fil-rouge': [
        {
            titre: 'Le but',
            points: [
                'Deux équipes, Corail et Azur. Vingt-cinq mots sont affichés. Certains appartiennent à ton équipe, mais seul ton guide sait lesquels.',
                'Le guide fait deviner les mots de son équipe avec des indices d’un seul mot. La première équipe à trouver tous ses mots gagne.',
            ],
        },
        {
            titre: 'Avant de commencer',
            points: [
                'Les joueurs sont répartis au hasard en deux équipes, avec un guide chacune. L’hôte peut remélanger.',
                'Les deux guides voient la clé secrète sur leur cellulaire : 9 mots pour l’équipe qui commence, 8 pour l’autre, 7 mots neutres et 1 piège.',
            ],
        },
        {
            titre: 'Le tour du guide',
            points: [
                'Le guide donne un indice : un seul mot, et un nombre. Le nombre dit combien de mots de la grille cet indice relie.',
                'Exemple : « océan, 2 » pour faire trouver « baleine » et « vague ».',
                'L’indice ne peut pas être un mot de la grille, ni en contenir un.',
                'Le guide ne dit rien d’autre : ni geste, ni grimace.',
            ],
        },
        {
            titre: 'Le tour des coéquipiers',
            points: [
                'Ils se concertent à voix haute, puis désignent un mot sur leur cellulaire.',
                'Si c’est un mot de leur équipe, ils peuvent continuer, jusqu’à un essai de plus que le nombre annoncé.',
                'Si c’est un mot neutre, leur tour s’arrête.',
                'Si c’est un mot de l’autre équipe, leur tour s’arrête et le mot compte pour l’adversaire.',
                'Si c’est le piège, leur équipe perd la partie sur-le-champ.',
                'Après au moins un essai, ils peuvent choisir de s’arrêter.',
            ],
        },
        {
            titre: 'Conseils pour débuter',
            points: [
                'Guide : avant de donner ton indice, vérifie qu’il ne mène pas au piège.',
                'Un indice sûr pour deux mots vaut mieux qu’un indice risqué pour quatre.',
            ],
        },
    ],
    'entre-deux': [
        {
            titre: 'Le but',
            points: [
                'Deux équipes. À chaque manche, une échelle entre deux extrêmes s’affiche, par exemple « Froid — Chaud », avec une cible cachée quelque part dessus.',
                'Un joueur, le médium, voit la cible et donne un indice. Son équipe doit placer un curseur le plus près possible de la cible.',
                'La première équipe à 10 points gagne.',
            ],
        },
        {
            titre: 'Une manche, pas à pas',
            points: [
                'Le médium voit la cible sur son cellulaire. Il écrit un indice libre qui évoque cet endroit de l’échelle.',
                'Exemple : sur « Froid — Chaud », une cible un peu à droite du milieu pourrait donner « un bain tiède ».',
                'Ses coéquipiers discutent, déplacent le curseur commun, puis valident.',
                'L’autre équipe parie ensuite : la vraie cible est-elle plus à gauche ou plus à droite du curseur ?',
                'La cible est révélée.',
            ],
        },
        {
            titre: 'Les points',
            points: [
                'Curseur à 2 crans ou moins de la cible : 4 points. À 7 crans ou moins : 3 points. À 12 ou moins : 2 points. Au-delà : rien.',
                'L’autre équipe marque 1 point si son pari est bon, sauf quand l’équipe au curseur marque 4 points.',
                'Rattrapage : une équipe qui marque 4 points mais reste derrière rejoue aussitôt.',
            ],
        },
        {
            titre: 'À 2 ou 3 joueurs : tous ensemble',
            points: [
                'Pas d’équipes ni de pari : le médium change à chaque carte, et les autres placent le curseur ensemble.',
                'La partie dure 7 cartes. Curseur à 7 crans ou moins : 3 points. À 12 ou moins : 2 points.',
                'En plein centre (2 crans ou moins) : 3 points, et la carte ne compte pas, vous en jouez une de plus.',
                'À la fin, votre total dit à quel point vous êtes sur la même longueur d’onde : 16 points, c’est déjà très bien.',
            ],
        },
        {
            titre: 'Le temps',
            points: [
                '2 minutes pour l’indice, 2 minutes pour placer le curseur, 30 secondes pour le pari.',
                'Le rôle de médium tourne dans chaque équipe.',
            ],
        },
        {
            titre: 'Conseils pour débuter',
            points: [
                'Médium : pense à ce que ton équipe connaît, pas à ce qui est vrai en général.',
                'Équipe : demandez-vous « où mettrait-il cet indice ? », pas « où est-ce vraiment ? ».',
            ],
        },
    ],
    nuancier: [
        {
            titre: 'Le but',
            points: [
                'Un grand tableau de 480 nuances de couleurs. Un joueur doit en faire deviner une précise avec seulement un mot, puis deux.',
                'Les autres posent des pions sur le tableau : plus un pion est près de la bonne nuance, plus il rapporte.',
            ],
        },
        {
            titre: 'Quand tu donnes les indices',
            points: [
                'Tu reçois quatre nuances au hasard et tu en choisis une.',
                'Premier indice : un seul mot, en 90 secondes. Exemple : « menthe » ou « brique ».',
                'Les noms de couleurs sont interdits : pas de « bleu », « rouge » ou « turquoise ». C’est la tablée qui y veille.',
                'Après les premiers pions, tu peux préciser en deux mots au plus, ou passer.',
            ],
        },
        {
            titre: 'Quand tu devines',
            points: [
                'Après le premier indice, tout le monde pose son pion en même temps, sur la case qu’il croit être la bonne. Deux pions ne peuvent pas partager une case : le plus rapide la garde.',
                'Si le donneur précise, chacun pose un second pion, encore tous en même temps.',
            ],
        },
        {
            titre: 'Les points',
            points: [
                'Un pion pile sur la nuance : 3 points. Sur une case voisine, diagonales comprises : 2 points. À deux cases : 1 point.',
                'Les deux bords du tableau se touchent : un rose tout à droite est voisin d’un rouge tout à gauche.',
                'Le donneur marque 1 point par pion posé sur la nuance ou juste à côté.',
                'Chacun donne les indices à son tour. Le plus de points à la fin gagne.',
            ],
        },
        {
            titre: 'Conseils pour débuter',
            points: [
                'Pense à des objets que tout le monde voit de la même couleur : une tomate, un jean, du sable.',
                'Ton second indice sert à corriger : « plus pâle », « presque gris ».',
            ],
        },
    ],
    'nuit-au-village': [
        {
            titre: 'Le but',
            points: [
                'Un jeu de rôles cachés. Quelques joueurs sont des loups-garous, les autres sont des villageois.',
                'Chaque nuit, les loups dévorent un villageois. Chaque jour, tout le village débat et élimine un suspect par vote.',
                'Le village gagne si tous les loups-garous sont éliminés. Les loups gagnent quand ils ont dévoré tous les autres. S’il ne reste personne, aucun camp ne gagne.',
            ],
        },
        {
            titre: 'Les rôles',
            points: [
                'Ton rôle s’affiche sur ton cellulaire. Ne le montre à personne.',
                'Loup-garou : la nuit, tu choisis une proie avec les autres loups. Le jour, tu fais semblant d’être un villageois.',
                'Voyante : chaque nuit, tu découvres le vrai rôle d’un joueur.',
                'Loups : 1 jusqu’à 7 joueurs, 2 de 8 à 11, 3 à 12.',
                'Sorcière (à partir de 6 joueurs) : tu apprends qui est attaqué. Tu as une potion pour le sauver et une potion pour tuer quelqu’un, une seule fois chacune dans la partie.',
                'Chasseur (à partir de 7 joueurs) : si tu meurs, tu désignes un joueur qui meurt avec toi.',
                'Villageois : pas de pouvoir, mais ta voix compte au vote.',
            ],
        },
        {
            titre: 'Les rôles à ajouter',
            points: [
                'Dans les réglages, le téléviseur choisit le nombre de loups et les rôles en jeu. La formule « Grand jeu » les met tous.',
                'Cupidon : la première nuit, tu unis deux joueurs. Si l’un meurt, l’autre meurt de chagrin. Un loup et un villageois amoureux gagnent ensemble s’ils restent les deux derniers en vie.',
                'Garde : chaque nuit, tu protèges un joueur des loups, toi compris, mais jamais le même deux nuits de suite.',
                'Ancien : tu survis à la première attaque des loups. Mais si le village, la sorcière ou le chasseur te tuent, tous les villageois perdent leurs pouvoirs jusqu’à la fin.',
                'Un amoureux ne peut jamais voter contre son aimé, ni le dévorer, l’empoisonner ou lui tirer dessus.',
            ],
        },
        {
            titre: 'Voleur, petite fille, capitaine',
            points: [
                'Voleur : deux cartes de plus sont mêlées au paquet et restent hors du jeu. La première nuit, tu les regardes et tu peux échanger ta carte contre l’une d’elles. Si ce sont deux loups-garous, tu dois en prendre une.',
                'Petite fille : pendant que les loups choisissent, ton cellulaire te montre qui ils visent, sans dire qui ils sont.',
                'Capitaine (réglage) : le premier matin, le village élit un capitaine. Sa voix compte double et départage les égalités. En mourant, il désigne son successeur.',
                'On peut aussi garder secret le rôle des morts, et tirer au sort quand le vote finit à égalité.',
            ],
        },
        {
            titre: 'La nuit',
            points: [
                'Le téléviseur fait le narrateur. Chaque rôle agit à son tour, en secret, sur son cellulaire.',
                'Les autres attendent : regarde ton écran pour ne rien trahir.',
            ],
        },
        {
            titre: 'Le jour',
            points: [
                'Le téléviseur annonce les morts de la nuit et leur rôle.',
                'Tout le monde débat à voix haute, pendant 3 minutes au plus. Les loups mentent, la voyante hésite à se dévoiler.',
                'Chaque joueur vivant vote ensuite contre un autre joueur. Le plus désigné est éliminé et son rôle est révélé. En cas d’égalité, on revote entre les ex æquo ; si l’égalité persiste, personne ne meurt.',
                'Les morts ne parlent plus et ne votent plus.',
            ],
        },
        {
            titre: 'Conseils pour débuter',
            points: [
                'Villageois : observe qui accuse qui, et qui change d’avis au dernier moment.',
                'Loup : ne défends pas trop un autre loup, ça se voit.',
                'Voyante : si tu te dévoiles trop tôt, tu seras la prochaine proie.',
            ],
        },
    ],
    'songe-creux': [
        {
            titre: 'Le but',
            points: [
                'Chacun a en main des images étranges, comme sorties d’un rêve. À chaque tour, un joueur est le conteur.',
                'Le conteur donne un titre à l’une de ses images. Les autres doivent retrouver cette image parmi d’autres.',
                'L’astuce : le titre ne doit être ni trop évident, ni trop obscur.',
            ],
        },
        {
            titre: 'Un tour, pas à pas',
            points: [
                'Le conteur choisit une de ses six images et lui donne un titre : un mot, une phrase, une chanson, ce qu’il veut.',
                'Chaque autre joueur choisit dans sa main l’image qui va le mieux avec ce titre, pour brouiller les pistes.',
                'Toutes ces images sont mélangées et montrées au téléviseur.',
                'Chacun, sauf le conteur, vote sur son cellulaire pour l’image qu’il croit être celle du conteur. On ne peut pas voter pour la sienne.',
            ],
        },
        {
            titre: 'Les points',
            points: [
                'Si tout le monde trouve l’image du conteur, ou si personne ne la trouve : le conteur ne marque rien et les autres marquent 2 points.',
                'Sinon, le conteur et ceux qui ont trouvé marquent 3 points.',
                'En plus, chaque joueur marque 1 point par vote reçu sur son image.',
                'Chacun repioche une image ; quand la pioche est vide, les images déjà jouées sont remélangées. La partie s’arrête quand un joueur atteint 30 points.',
            ],
        },
        {
            titre: 'Conseils pour débuter',
            points: [
                'Conteur : vise un titre que la moitié des joueurs comprendra.',
                'Une blague entre amis ou un souvenir commun fait un excellent titre : seuls certains le saisiront.',
            ],
        },
    ],
    'geo-flair': [
        {
            titre: 'Le but',
            points: [
                'Reconnaître où l’on se trouve dans le monde, puis planter son épingle sur une carte, le plus près possible du bon endroit.',
                'On joue cinq manches. Plus ton épingle est près, plus tu marques.',
            ],
        },
        {
            titre: 'Une manche, pas à pas',
            points: [
                'Un lieu s’affiche : une vue de la rue que tu peux explorer, ou une photo.',
                'Sur ton cellulaire, glisse le doigt pour regarder autour de toi, et touche les flèches au sol pour avancer.',
                'Cherche des indices : la langue des panneaux, le côté de la route où roulent les voitures, la végétation, l’architecture, les plaques des voitures.',
                'Quand tu as une idée, touche « Placer mon épingle » : une carte du monde apparaît.',
                'Touche la carte à l’endroit voulu. Chaque touche rapproche la vue, pour être plus précis.',
                'Touche « C’est ici » pour valider. Tu ne peux plus changer ensuite.',
            ],
        },
        {
            titre: 'Les points',
            points: [
                'La distance se mesure en ligne droite entre ton épingle et le vrai lieu.',
                'Une réponse parfaite vaut 5000 points. Les points fondent avec la distance : environ 1300 points à 2000 km, presque rien au-delà de 10 000 km.',
                'Pas de réponse avant la fin du temps : pas de point.',
                'À la fin de la manche, le téléviseur montre le lieu et les épingles de tout le monde.',
            ],
        },
        {
            titre: 'Conseils pour débuter',
            points: [
                'Trouve d’abord le continent, puis le pays : même une épingle approximative rapporte.',
                'Une réponse imprécise vaut mieux que pas de réponse : surveille le temps.',
            ],
        },
    ],
    courtepointe: [
        {
            titre: 'Le but',
            points: [
                'Chacun construit son domaine autour de son château, en y ajoutant des dominos de terrains.',
                'À la fin, les grands territoires d’un même terrain rapportent des points, à condition de contenir des couronnes.',
            ],
        },
        {
            titre: 'Le matériel',
            points: [
                'Un domino est fait de deux carrés. Chaque carré montre un terrain : champ, forêt, lac, pré, marais ou mine.',
                'Certains carrés portent une ou plusieurs couronnes.',
                'Chaque domino a un numéro : les petits numéros sont modestes, les grands sont riches en couronnes.',
                'Ton domaine tient dans un carré de cinq cases sur cinq, château compris.',
            ],
        },
        {
            titre: 'Une manche, pas à pas',
            points: [
                'Des dominos sont tirés et rangés du plus petit numéro au plus grand.',
                'Chacun à son tour réserve un domino de cette ligne.',
                'Au tour suivant, on joue dans l’ordre des dominos réservés : celui qui a pris le plus petit numéro joue en premier.',
                'À ton tour, tu poses le domino que tu avais réservé, puis tu en réserves un dans la nouvelle ligne.',
                'C’est le dilemme du jeu : un beau domino te fait choisir plus tard au tour suivant.',
            ],
        },
        {
            titre: 'Poser un domino',
            points: [
                'Un domino se pose à côté du château, ou de façon qu’un de ses carrés touche par un côté un carré du même terrain.',
                'Ton domaine ne peut jamais dépasser cinq cases sur cinq.',
                'Un domino qui ne rentre nulle part est défaussé : il est perdu.',
            ],
        },
        {
            titre: 'Les points',
            points: [
                'Un territoire, c’est un groupe de carrés du même terrain qui se touchent par un côté.',
                'Chaque territoire vaut sa taille multipliée par son nombre de couronnes.',
                'Exemple : une forêt de 5 carrés avec 2 couronnes vaut 10 points. Sans couronne, elle ne vaut rien.',
                'Le plus de points gagne. Les points s’affichent en continu.',
            ],
        },
        {
            titre: 'Conseils pour débuter',
            points: [
                'Regroupe les mêmes terrains, et cherche les couronnes pour tes plus grands territoires.',
                'Pense à la forme de ton carré dès le début : un château dans un coin laisse moins de possibilités.',
            ],
        },
    ],
    'panique-au-chalet': [
        {
            titre: 'Le but',
            points: [
                'Un drame a eu lieu au chalet. Il faut découvrir trois choses : qui est le coupable, avec quel objet, et dans quelle pièce.',
                'Le premier à porter la bonne accusation gagne.',
            ],
        },
        {
            titre: 'Le principe',
            points: [
                'Il y a 6 suspects, 6 objets et 9 pièces, chacun sur une carte.',
                'Au début, une carte suspect, une carte objet et une carte pièce sont mises de côté, sans que personne les voie : c’est la solution.',
                'Toutes les autres cartes sont distribuées aux joueurs. Une carte que tu as en main ne peut donc pas faire partie de la solution.',
                'Tout le jeu consiste à découvrir quelles cartes ont les autres, pour trouver par élimination les trois cartes manquantes.',
            ],
        },
        {
            titre: 'À ton tour',
            points: [
                'Lance les dés sur ton cellulaire.',
                'Sur le plan de ton cellulaire, les cases à ta portée s’allument : touche celle où tu veux aller, ou entre dans une pièce assez proche. On avance case par case, sans diagonale.',
                'Un pion bloque la case où il se tient : on ne la traverse pas, et un pion posé devant une porte la ferme.',
                'Deux passages secrets relient des pièces d’angle : cuisine et cellier, véranda et atelier. Les emprunter remplace le lancer.',
                'Tu ne peux pas rentrer dans la pièce d’où tu viens de sortir.',
            ],
        },
        {
            titre: 'L’hypothèse',
            points: [
                'Chaque joueur incarne un suspect : ton pion, c’est lui. Les six suspects sont sur le plateau, même ceux que personne n’incarne.',
                'Quand tu entres dans une pièce, tu dois formuler une hypothèse : un suspect et un objet, dans cette pièce. Le pion du suspect nommé et l’objet y sont amenés.',
                'Le joueur suivant regarde sa main. S’il a une de ces trois cartes, il doit t’en montrer une, à toi seul.',
                'S’il n’en a aucune, c’est au joueur d’après, et ainsi de suite.',
                'Tout le monde voit qui a montré une carte, ou que personne n’a pu, mais pas quelle carte.',
                'Si personne ne peut contredire ton hypothèse, tu tiens peut-être la solution… ou tu as les cartes toi-même.',
            ],
        },
        {
            titre: 'Le carnet',
            points: [
                'Ton cellulaire tient un carnet : tes cartes, celles qu’on t’a montrées, et celles que tu écartes toi-même.',
                'Note aussi dans ta tête ce que les autres demandent, et qui leur répond.',
            ],
        },
        {
            titre: 'L’accusation',
            points: [
                'Au début ou à la fin de ton tour, tu peux accuser : un suspect, un objet et une pièce.',
                'Si tu as raison, tu gagnes.',
                'Si tu as tort, tu es éliminé : tu ne joues plus, mais tu continues de montrer tes cartes aux autres.',
                'N’accuse que lorsque tu es sûr.',
            ],
        },
        {
            titre: 'Conseils pour débuter',
            points: [
                'Mets dans tes hypothèses une carte que tu as en main : tu sauras mieux ce que les autres cachent.',
                'Une hypothèse que personne ne contredit est une information énorme, pour toi comme pour les autres.',
            ],
        },
    ],
    'magnats-du-quartier': [
        {
            titre: 'Le but',
            points: [
                'Devenir le joueur le plus riche du quartier, et ruiner tous les autres.',
                'On achète des rues, on y bâtit, et on fait payer un loyer à ceux qui s’y arrêtent. Le dernier joueur qui n’a pas fait faillite gagne.',
            ],
        },
        {
            titre: 'Le plateau',
            points: [
                'Quarante cases en boucle. Chacun commence avec 1500 et reçoit 200 chaque fois qu’il repasse par le Départ.',
                '22 rues, réparties en 8 groupes de couleur. 4 stations et 2 services, qui s’achètent aussi.',
                'Des cases Coup du sort et Cagnotte font tirer une carte : un gain, une dépense, un déplacement, parfois la prison.',
                'Deux cases de taxe, une case Prison, une case qui y envoie, et une case de repos.',
            ],
        },
        {
            titre: 'À ton tour',
            points: [
                'Lance les deux dés et avance d’autant.',
                'Un double te fait rejouer. Trois doubles de suite t’envoient en prison.',
                'Ce qui se passe ensuite dépend de la case où tu t’arrêtes.',
            ],
        },
        {
            titre: 'Acheter',
            points: [
                'Si tu t’arrêtes sur une rue, une station ou un service libre, tu peux l’acheter à son prix.',
                'Si tu ne l’achètes pas, il part aux enchères, à la criée : chacun peut miser plus haut à son tour, même après avoir passé. Le bien est adjugé quand tous les autres passent à la suite.',
            ],
        },
        {
            titre: 'Payer un loyer',
            points: [
                'Si tu t’arrêtes chez un autre joueur, tu lui paies un loyer.',
                'Une rue nue rapporte peu. Si son propriétaire a toutes les rues du groupe, le loyer est doublé.',
                'Avec des maisons, puis un hôtel, le loyer devient énorme.',
                'Une station rapporte 25, 50, 100 ou 200 selon le nombre de stations de son propriétaire.',
                'Un service rapporte 4 fois tes dés, ou 10 fois si son propriétaire a les deux.',
            ],
        },
        {
            titre: 'Bâtir',
            points: [
                'Quand tu possèdes toutes les rues d’un groupe de couleur, tu peux y bâtir des maisons.',
                'Il faut bâtir également : pas de deuxième maison sur une rue tant que les autres rues du groupe n’en ont pas une.',
                'Après quatre maisons, la cinquième construction est un hôtel.',
                'Tu peux bâtir à tout moment, même hors de ton tour.',
            ],
        },
        {
            titre: 'Manquer d’argent',
            points: [
                'Si tu ne peux pas payer, tu dois trouver l’argent : démolir des maisons (à moitié prix) ou hypothéquer des biens.',
                'Hypothéquer te rapporte la moitié du prix d’achat, mais le bien ne rapporte plus de loyer. Lever l’hypothèque coûte 10 % de plus.',
                'Pour trouver l’argent, tu peux aussi vendre un bien sans bâtiment à un autre joueur, au prix dont vous convenez.',
                'Si tu ne peux vraiment pas payer, même en liquidant tout, tu fais faillite : tes biens vont à celui que tu devais payer, ou aux enchères si c’est la banque.',
            ],
        },
        {
            titre: 'La prison et les échanges',
            points: [
                'En prison, tu peux payer 50, utiliser un laissez-passer, ou tenter un double. Au troisième échec, tu paies 50 et tu sors.',
                'En prison, tu touches quand même tes loyers.',
                'À tout moment, même hors de ton tour, tu peux proposer un échange à un autre joueur : des biens, de l’argent et des cartes de sortie de prison, dans un sens ou l’autre. Il accepte ou refuse.',
                'Un hôtel se revend toujours à la banque, même quand elle n’a plus assez de maisons à te rendre : tu reçois alors de l’argent à la place des maisons manquantes.',
            ],
        },
        {
            titre: 'Conseils pour débuter',
            points: [
                'Achète presque tout au début : les rues ne rapportent qu’à ceux qui les ont.',
                'Un groupe complet avec trois maisons par rue est la meilleure affaire du jeu.',
                'Les échanges font gagner : cède une rue pour compléter ton groupe.',
            ],
        },
    ],
    havre: [
        {
            titre: 'Le but',
            points: [
                'Chacun colonise une île. On récolte des ressources, on bâtit des routes, des colonies et des villes.',
                'Le premier joueur à atteindre 10 points gagne.',
            ],
        },
        {
            titre: 'L’île',
            points: [
                'L’île est faite de 19 terrains en forme d’hexagone. Chaque terrain produit une ressource : la forêt donne du bois, la carrière de l’argile, le pré de la laine, le champ du blé, la mine du minerai. Le désert ne donne rien.',
                'Chaque terrain porte un numéro, de 2 à 12. Les numéros en rouge, 6 et 8, sortent le plus souvent aux dés.',
                'On bâtit sur les intersections, là où les terrains se touchent, et sur les chemins entre deux intersections.',
            ],
        },
        {
            titre: 'La fondation',
            points: [
                'Avant de commencer, chacun pose une colonie et une route, à tour de rôle.',
                'Puis chacun en pose une seconde, dans l’ordre inverse. Cette seconde colonie rapporte tout de suite une ressource par terrain voisin.',
                'Sur ton cellulaire, touche un rond blanc pour la colonie, puis un chemin blanc pour la route.',
                'Deux colonies ne peuvent jamais être voisines : il faut au moins deux chemins entre elles.',
            ],
        },
        {
            titre: 'À ton tour',
            points: [
                'Lance les deux dés. Tous les terrains qui portent ce numéro produisent, pour tous les joueurs.',
                'Chaque colonie au bord d’un terrain qui produit rapporte 1 ressource à son propriétaire, chaque ville 2.',
                'Ensuite, tu peux commercer et bâtir, autant que tu veux, dans l’ordre que tu veux.',
                'Quand tu as fini, touche « Finir mon tour ».',
            ],
        },
        {
            titre: 'Bâtir',
            points: [
                'Une route coûte 1 bois et 1 argile. Elle doit toucher une de tes routes ou de tes colonies.',
                'Une colonie coûte 1 bois, 1 argile, 1 laine et 1 blé. Elle se pose au bout d’une de tes routes, à deux chemins des autres. Elle vaut 1 point.',
                'Une ville coûte 2 blé et 3 minerai. Elle remplace une de tes colonies, vaut 2 points et produit le double.',
                'Une carte de progrès coûte 1 laine, 1 blé et 1 minerai.',
            ],
        },
        {
            titre: 'Commercer',
            points: [
                'Avec la banque : 4 ressources identiques contre 1 de ton choix.',
                'Une colonie sur un port améliore ce taux : 3 contre 1, ou 2 contre 1 pour une ressource précise.',
                'Avec les autres : fais une offre à tous. Chacun accepte, refuse ou te fait une contre-offre, et tu choisis avec qui conclure.',
            ],
        },
        {
            titre: 'Le 7 et le goéland',
            points: [
                'Quand les dés font 7, aucun terrain ne produit.',
                'Tous les joueurs qui ont plus de 7 cartes en défaussent la moitié.',
                'Puis tu déplaces le goéland sur le terrain de ton choix : ce terrain ne produit plus tant qu’il y reste.',
                'Tu chipes une carte au hasard à un joueur qui a une colonie ou une ville au bord de ce terrain.',
            ],
        },
        {
            titre: 'Les cartes de progrès',
            points: [
                'Garde-côte : déplace le goéland, comme pour un 7, sans la défausse.',
                'Merveille : vaut 1 point, gardé secret jusqu’à la fin.',
                'Chantier : pose 2 routes gratuites. Trouvaille : prends 2 ressources à la banque.',
                'Monopole : nomme une ressource, tous les autres te donnent toutes les leurs.',
                'Une seule carte par tour, et jamais celle que tu viens d’acheter.',
            ],
        },
        {
            titre: 'Les points',
            points: [
                'Colonie : 1 point. Ville : 2 points. Merveille : 1 point.',
                'Plus longue route : 2 points à celui qui a le plus long tracé continu, d’au moins 5 chemins.',
                'Plus grande garde : 2 points à celui qui a joué le plus de garde-côtes, au moins 3.',
                'Ces deux bonus changent de mains quand quelqu’un fait mieux.',
            ],
        },
        {
            titre: 'Conseils pour débuter',
            points: [
                'Pose tes premières colonies près des numéros 6 et 8, et sur des ressources variées.',
                'Le bois et l’argile comptent au début, pour les routes et les colonies. Le blé et le minerai comptent ensuite, pour les villes.',
                'Ne garde pas plus de 7 cartes en main : un 7 t’en ferait perdre la moitié.',
            ],
        },
    ],
};

const DEPART = 'Le premier joueur est tiré au sort au lancement de la partie.';

const REGLAGES =
    'Sur la fiche du jeu, le téléviseur choisit une formule toute faite (Classique, Éclair, Marathon…) ou ouvre « Réglages » pour tout régler à la main. Ces règles décrivent la partie classique.';

const FIN =
    'À la fin, le téléviseur montre le podium et le pointage de chacun. « Rejouer » relance aussitôt le même jeu avec les mêmes réglages, et chaque victoire ajoute une étoile au pseudo du gagnant pour la soirée.';

const PRECISIONS: Record<string, string[]> = {
    'panique-au-chalet': [
        'Si l’hypothèse d’un autre t’a amené dans une pièce, tu peux, à ton tour, y formuler la tienne sans lancer les dés.',
    ],
    'fil-rouge': [
        'Un indice suivi de 0 ou de ∞ laisse ton équipe toucher autant de mots qu’elle veut. Le 0 veut dire « aucun de nos mots n’a de rapport avec cet indice ».',
    ],
    'entre-deux': [
        'L’équipe qui joue en second commence avec 1 point d’avance, pour compenser.',
        'Si les deux équipes finissent à égalité, chacune joue un tour de plus : celle qui est devant après ces deux tours gagne, sinon on recommence.',
        'Le réglage « Tous ensemble » fait jouer toute la tablée en coopération, quel que soit le nombre de joueurs.',
    ],
    'ptit-bac': [
        'Une réponse en plusieurs mots rapporte 1 point par mot qui commence par la lettre : « Petit pois » vaut 2 points pour P.',
    ],
    'songe-creux': [
        'À trois joueurs, chacun a 7 images en main et les deux joueurs qui ne content pas posent chacun deux images au lieu d’une.',
    ],
    'secoue-lettres': [
        'La grille 4 × 4 utilise seize dés à lettres, chacun une seule fois.',
        'La face « Qu » compte pour deux lettres : QUAI fait quatre lettres en trois cases.',
        'On peut jouer jusqu’à un score (50 ou 100 points) plutôt qu’un nombre de manches : c’est un réglage.',
    ],
    'sans-pitie': [
        'Pointage officiel : le gagnant d’une manche marque les cartes restées chez les autres (un chiffre vaut sa valeur, une carte Action 20, un joker 50) et 250 points par joueur éliminé. En plusieurs manches (réglage), le gagnant commence la suivante et le total fait le classement.',
        'La main d’un joueur éliminé est mise de côté ; elle revient en jeu au prochain remélange.',
    ],
    courtepointe: [
        'En cas d’égalité, le plus grand territoire l’emporte ; s’il y a encore égalité, le plus grand nombre de couronnes.',
        'Variantes officielles dans les réglages : Dynastie (trois manches, total des points), Grand duel à deux joueurs (domaine de 7 × 7 et les 48 dominos), et deux primes au choix (château au centre, domaine complet).',
    ],
    'poker-de-cuisine': [
        'Un tapis trop petit pour valoir une relance complète ne rouvre pas les enchères : ceux qui ont déjà parlé peuvent seulement suivre ou se coucher. Plusieurs petits tapis qui, ensemble, valent une relance complète les rouvrent.',
        'Après une élimination, la grosse blinde avance toujours d’un siège : il peut ne pas y avoir de petite blinde pour une main.',
    ],
    nuancier: [
        'À égalité de points, le joueur qui a donné les indices le plus récemment l’emporte.',
    ],
    'magnats-du-quartier': [
        'La partie peut être limitée à 10, 20 ou 30 tours de table (réglage) : à la fin, la plus grosse fortune gagne, en comptant l’argent, les biens à leur prix (moitié prix s’ils sont hypothéqués) et les bâtiments.',
    ],
    'serpents-echelles': [
        'Variantes au choix dans les réglages : gagner en dépassant la case 100, rebondir sur la case 100, un 6 qui ne fait pas rejouer, ou un 6 obligatoire pour entrer sur le plateau.',
    ],
    gribouillis: [
        'Les réglages fixent le nombre de dessins par joueur et permettent de retirer les lettres dévoilées en cours de route.',
    ],
};

export function reglesDe(jeu: string): Section[] {
    const precisions = PRECISIONS[jeu];
    return [
        ...(REGLES[jeu] ?? []),
        ...(precisions ? [{ titre: 'Précisions', points: precisions }] : []),
        { titre: 'Avant de lancer', points: [DEPART, REGLAGES] },
        { titre: 'À la fin', points: [FIN] },
        { titre: 'Les deux écrans', points: [ECRANS] },
    ];
}
