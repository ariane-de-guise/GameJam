export type Categorie = 'ambiance' | 'mots' | 'cartes' | 'plateaux';

export interface Fiche {
    categorie: Categorie;
    duree: number;
    accroche: string;
    description: string;
    etapes: [string, string, string];
}

export const CATEGORIES: { id: Categorie; nom: string }[] = [
    { id: 'ambiance', nom: 'Ambiance' },
    { id: 'mots', nom: 'Jeux de mots' },
    { id: 'cartes', nom: 'Cartes' },
    { id: 'plateaux', nom: 'Plateaux' },
];

export const FICHES: Record<string, Fiche> = {
    gribouillis: {
        categorie: 'ambiance',
        duree: 15,
        accroche: 'Dessine, les autres devinent.',
        description:
            'Un joueur dessine un mot sur son cellulaire. Le dessin apparaît trait par trait au téléviseur, et tout le monde écrit ce qu’il croit reconnaître.',
        etapes: [
            'Le dessinateur choisit un mot parmi trois, puis dessine pendant 80 secondes.',
            'Les autres écrivent leurs réponses, autant de fois qu’ils veulent.',
            'Plus on trouve vite, plus on marque ; le dessinateur marque pour chaque joueur qui a trouvé.',
        ],
    },
    'fil-rouge': {
        categorie: 'ambiance',
        duree: 20,
        accroche: 'Deux équipes, un indice, un piège.',
        description:
            'Vingt-cinq mots sur la table. Dans chaque équipe, un guide sait lesquels sont les siens et les fait deviner par des indices d’un seul mot.',
        etapes: [
            'Le guide donne un indice d’un mot et le nombre de mots qu’il relie.',
            'Ses coéquipiers désignent des mots un à un, tant qu’ils tombent juste.',
            'La première équipe à trouver tous ses mots gagne. Toucher le piège fait perdre sur-le-champ.',
        ],
    },
    'entre-deux': {
        categorie: 'ambiance',
        duree: 20,
        accroche: 'Où se cache la cible, entre froid et chaud ?',
        description:
            'Une échelle entre deux extrêmes et une cible cachée. Le médium donne un indice pour que son équipe amène le curseur au bon endroit.',
        etapes: [
            'Le médium voit la cible et donne un indice qui évoque cet endroit de l’échelle.',
            'Son équipe déplace le curseur, puis l’autre équipe parie : plus à gauche ou plus à droite ?',
            'Plus le curseur est près, plus on marque. La première équipe à 10 points gagne. À 2 ou 3, on joue tous ensemble, sans équipes.',
        ],
    },
    nuancier: {
        categorie: 'ambiance',
        duree: 20,
        accroche: 'Décris une couleur sans la nommer.',
        description:
            'Un tableau de 480 nuances. Un joueur en fait deviner une avec un mot, puis deux, sans jamais dire un nom de couleur.',
        etapes: [
            'Le donneur choisit une nuance et la décrit en un seul mot.',
            'Chacun pose un pion sur le tableau ; un second indice permet un second pion.',
            'On marque selon la distance entre son pion et la nuance.',
        ],
    },
    'nuit-au-village': {
        categorie: 'ambiance',
        duree: 30,
        accroche: 'Des loups-garous parmi vous.',
        description:
            'Chaque nuit, les loups-garous dévorent un villageois. Chaque jour, le village débat et élimine un suspect. Le téléviseur fait le narrateur, chacun garde son rôle secret.',
        etapes: [
            'La nuit, les loups et les rôles à pouvoir agissent en secret sur leur cellulaire. Tu choisis les rôles en jeu dans les réglages.',
            'Le jour, on découvre les morts, on débat, puis on vote.',
            'Le village gagne si tous les loups meurent ; les loups gagnent dès qu’ils sont aussi nombreux que les autres.',
        ],
    },
    'songe-creux': {
        categorie: 'ambiance',
        duree: 30,
        accroche: 'Un titre, des images de rêve, un seul vrai.',
        description:
            'Le conteur donne un titre à l’une de ses images. Les autres glissent une des leurs pour brouiller les pistes, puis tout le monde cherche celle du conteur.',
        etapes: [
            'Le conteur choisit une image et lui donne un titre libre.',
            'Chaque autre joueur choisit dans sa main l’image qui va le mieux avec ce titre.',
            'On vote pour l’image du conteur. Trop évident ou trop obscur, le conteur ne marque rien.',
        ],
    },
    'geo-flair': {
        categorie: 'ambiance',
        duree: 10,
        accroche: 'Où sommes-nous dans le monde ?',
        description:
            'Un lieu à reconnaître, et une carte du monde sur chaque cellulaire : à chacun d’y planter son épingle le plus près possible.',
        etapes: [
            'Un lieu s’affiche : observe les indices.',
            'Place ton épingle sur la carte avant la fin du temps.',
            'Plus tu es près, plus tu marques. Cinq manches.',
        ],
    },
    'abece-choc': {
        categorie: 'mots',
        duree: 20,
        accroche: 'Une lettre, une liste, un mot, vite !',
        description:
            'Une liste est choisie, par exemple « choses qu’on trouve dans un chalet ». On se débarrasse de ses cartes en donnant des mots qui commencent par leurs lettres.',
        etapes: [
            'À ton tour, pose une carte lettre en écrivant un mot de la liste qui commence par elle.',
            'Les cartes Action changent le sens, font passer un tour, échangent des mains ou changent de liste.',
            'Le premier à poser sa dernière carte gagne la manche. Trois manches gagnées, et c’est la victoire.',
        ],
    },
    'mot-mystere': {
        categorie: 'mots',
        duree: 10,
        accroche: 'Six essais pour trouver le mot.',
        description:
            'Tout le monde cherche le même mot en même temps, chacun sur son cellulaire. Le téléviseur montre les couleurs de chacun, sans les lettres.',
        etapes: [
            'Propose un mot de la bonne longueur.',
            'Chaque lettre est marquée : bien placée, mal placée ou absente.',
            'Moins tu prends d’essais, plus tu marques.',
        ],
    },
    'secoue-lettres': {
        categorie: 'mots',
        duree: 12,
        accroche: 'Seize lettres, trois minutes.',
        description:
            'Seize dés à lettres secoués dans une grille. Chacun cherche des mots en reliant des lettres voisines, sans repasser par la même case.',
        etapes: [
            'Trace des mots de trois lettres ou plus, dans toutes les directions.',
            'Écris-les sur ton cellulaire avant la fin des trois minutes.',
            'Un mot trouvé par plusieurs joueurs ne rapporte rien ; les mots longs valent plus.',
        ],
    },
    'ptit-bac': {
        categorie: 'mots',
        duree: 15,
        accroche: 'Une lettre, douze catégories.',
        description:
            'Une lettre est tirée avec douze catégories. Trois minutes pour trouver une réponse par catégorie, sans donner la même que les autres.',
        etapes: [
            'Écris une réponse par catégorie, qui commence par la lettre tirée.',
            'Les réponses sont jugées par un arbitre, ou par le vote des joueurs.',
            'Une réponse que personne d’autre n’a donnée rapporte 1 point.',
        ],
    },
    'tuiles-et-lettres': {
        categorie: 'mots',
        duree: 45,
        accroche: 'Mots croisés à points.',
        description:
            'Sept tuiles sur ton chevalet, un plateau de quinze cases sur quinze, et des cases qui doublent ou triplent les lettres et les mots.',
        etapes: [
            'À ton tour, pose des tuiles sur une même rangée pour former un mot relié aux autres.',
            'Chaque mot formé rapporte la valeur de ses lettres, cases de prime comprises.',
            'La partie finit quand le sac est vide et qu’un joueur n’a plus de tuiles.',
        ],
    },
    'trou-de-cul': {
        categorie: 'cartes',
        duree: 15,
        accroche: 'Du président au trou d’cul.',
        description:
            'Le grand classique : se débarrasser de toutes ses cartes en posant toujours plus fort que le joueur précédent. Le premier devient président, le dernier trou d’cul.',
        etapes: [
            'Celui qui ouvre pose une carte, une paire, un trio ou un quatuor.',
            'On fait un seul tour de table : chacun pose le même nombre de cartes, plus fortes, ou passe. Le joker bat tout.',
            'À la manche suivante, le trou d’cul donne ses meilleures cartes au président.',
        ],
    },
    'sans-pitie': {
        categorie: 'cartes',
        duree: 15,
        accroche: 'Des +10, des éliminations, aucune pitié.',
        description:
            'On pose une carte de la même couleur ou du même symbole. Les pénalités s’empilent d’un joueur à l’autre, et à 25 cartes en main, on est éliminé.',
        etapes: [
            'Pose une carte de la couleur demandée, du même chiffre ou symbole, ou un joker.',
            'Réponds à une pénalité par une pénalité au moins aussi forte, sinon pioche tout.',
            'Le premier à poser sa dernière carte gagne.',
        ],
    },
    'rami-des-fous': {
        categorie: 'cartes',
        duree: 40,
        accroche: 'Un programme secret, sept à réussir.',
        description:
            'Un rami où chacun reçoit un programme secret : des suites et des pareilles à réunir. Les jokers et les 2 remplacent tout. Le premier à sept programmes gagne.',
        etapes: [
            'Pioche une carte, puis jette-en une : tu cherches les cartes de ton programme.',
            'Quand tu les as toutes, révèle ton programme et pose tes combinaisons.',
            'Ensuite, vide ta main sur la table. Programme réussi : tu en reçois un nouveau.',
        ],
    },
    'poker-de-cuisine': {
        categorie: 'cartes',
        duree: 30,
        accroche: 'Deux cartes, cinq au milieu, du bluff.',
        description:
            'Un tournoi de poker avec des jetons qui ne valent rien. Chacun commence avec 1000 jetons, et les blindes montent toutes les cinq mains.',
        etapes: [
            'Chacun reçoit deux cartes ; cinq cartes communes sont dévoilées peu à peu.',
            'À ton tour : te coucher, suivre ou relancer.',
            'La meilleure main de cinq cartes remporte le pot. Le dernier joueur avec des jetons gagne.',
        ],
    },
    'serpents-echelles': {
        categorie: 'plateaux',
        duree: 10,
        accroche: 'Grimpe les échelles, évite les serpents.',
        description:
            'Le jeu de parcours de toujours : cent cases, un dé, des échelles qui font grimper et des serpents qui font glisser.',
        etapes: [
            'Lance le dé et avance d’autant. Un 6 fait rejouer.',
            'Au pied d’une échelle, tu grimpes ; sur la tête d’un serpent, tu glisses.',
            'Le premier à la case 100, par le compte exact, gagne.',
        ],
    },
    courtepointe: {
        categorie: 'plateaux',
        duree: 15,
        accroche: 'Assemble ton royaume, pièce par pièce.',
        description:
            'Des dominos de terrains à assembler autour de son château, dans un carré de cinq cases sur cinq.',
        etapes: [
            'Choisis un domino : les meilleurs font choisir plus tard au tour suivant.',
            'Pose-le contre ton château ou contre un terrain du même type.',
            'Chaque domaine rapporte sa taille multipliée par ses couronnes.',
        ],
    },
    'panique-au-chalet': {
        categorie: 'plateaux',
        duree: 30,
        accroche: 'Qui, avec quoi, dans quelle pièce ?',
        description:
            'Un drame au chalet. Trois cartes sont mises de côté : le coupable, l’objet et la pièce. Par recoupements, il faut les retrouver avant les autres.',
        etapes: [
            'Déplace-toi dans le chalet et entre dans une pièce.',
            'Formule une hypothèse : le premier joueur qui peut la contredire te montre une carte, à toi seul.',
            'Quand tu es sûr, accuse. Une erreur t’élimine.',
        ],
    },
    'magnats-du-quartier': {
        categorie: 'plateaux',
        duree: 90,
        accroche: 'Achète, bâtis, ruine les autres.',
        description:
            'Achète les rues du quartier, bâtis des maisons et des hôtels, et encaisse les loyers jusqu’à ce que les autres fassent faillite.',
        etapes: [
            'Lance les dés et achète les rues libres, ou laisse-les partir aux enchères.',
            'Un groupe de couleur complet permet de bâtir : les loyers s’envolent.',
            'Qui ne peut plus payer fait faillite. Le dernier joueur solvable gagne.',
        ],
    },
    havre: {
        categorie: 'plateaux',
        duree: 60,
        accroche: 'Colonise l’île, une route à la fois.',
        description:
            'Une île aux terrains tirés au hasard. Récolte des ressources aux dés, bâtis des routes, des colonies et des villes, et commerce avec les autres.',
        etapes: [
            'Les dés font produire les terrains voisins de tes colonies.',
            'Dépense tes ressources pour bâtir, ou échange-les avec la banque et les autres joueurs.',
            'Le premier à 10 points gagne.',
        ],
    },
};
