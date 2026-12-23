# Téléviseur, salles et temps réel

Le téléviseur affiche la salle ; chaque cellulaire la rejoint avec un code. Tout passe par un WebSocket, et le serveur fait autorité sur l'état de la salle.

## Connecter un téléviseur

Personne ne tape de mot de passe à la télécommande. Le téléviseur obtient une session par jumelage :

1. `/tele` demande un jumelage (`POST /api/tele/jumelages`) et affiche un code de 6 caractères, avec un code QR vers `/jumeler#<code>`. Le serveur lui remet aussi un secret, qu'il garde pour lui.
2. Sur son cellulaire, une personne connectée ouvre `/jumeler` et approuve le code (`POST /api/tele/jumelages/approuver`).
3. Le téléviseur, qui interroge `POST /api/tele/jumelages/etat` toutes les 2 secondes avec son secret, reçoit alors un témoin de session.

- Un jumelage expire après 10 minutes et ne sert qu'une fois. La base ne garde que l'empreinte du secret.
- La session obtenue porte `appareil = 'tele'`. Elle ne peut ni gérer les invitations ni approuver un autre téléviseur, même si le compte est administrateur : un téléviseur reste allumé dans un salon, sa session vaut moins que celle d'un cellulaire.
- Approuver un code, c'est prêter son compte à un écran. La page `/jumeler` le dit, et les essais de code sont limités à 5 échecs par compte en 15 minutes. Les demandes de jumelage sont limitées à 20 par adresse en 15 minutes.
- Ouvrir `/tele` avec une session de cellulaire affiche quand même le jumelage : seul un téléviseur jumelé ouvre une salle. Le jumelage remplace alors la session de ce navigateur par celle du téléviseur : ne pas approuver un code depuis le navigateur qui l'affiche.
- La consommation du jumelage et la création de la session se font dans une même transaction.

## Salles

- Un téléviseur jumelé crée une salle à l'ouverture de `/tele`. Elle porte un code de 4 consonnes, affiché en grand avec un code QR vers `/manette#<code>`.
- Un joueur la rejoint depuis `/manette` avec ce code et un **pseudo de partie** : celui de son compte est proposé par défaut, et il peut en changer tant que la salle est au salon. Le pseudo est unique dans la salle, sans tenir compte de la casse.
- L'hôte est le premier joueur connecté, dans l'ordre d'arrivée. S'il part ou se déconnecte, le suivant le devient. L'hôte peut retirer un joueur ; le téléviseur aussi. Seul le téléviseur lance une partie.
- Le téléviseur et le compte qui l'a jumelé sont deux participants distincts : la propriétaire du téléviseur joue dans sa propre salle avec son cellulaire.
- 16 joueurs au plus. Un compte ne joue que dans une salle à la fois : en rejoindre une autre fait quitter la première.
- Un joueur déconnecté garde sa place et la retrouve en revenant. Si le téléviseur se déconnecte, la salle ferme après 60 secondes sans lui ; s'il la quitte, elle ferme tout de suite.
- Les essais de code de salle sont limités à 10 échecs par participant en 15 minutes : le code n'a que 160 000 combinaisons.
- Les salles vivent en mémoire : un redémarrage du serveur les ferme. C'est accepté tant qu'il n'y a qu'un processus.

## Catalogue du téléviseur

Le jeu se choisit au téléviseur, à la télécommande, comme sur une console : à la demande d'Ariane, le cellulaire ne lance plus de partie (`reserve_au_televiseur`).

- Le salon du téléviseur (`apps/web/src/pages/catalogue.tsx`) range les jeux par rangées : les favoris, puis les catégories de `apps/web/src/jeux/catalogue.ts`. Choisir un jeu ouvre sa fiche : image, courte vidéo, description, trois étapes, puis Jouer, Mettre en favori et Retour.
- Règles détaillées : `apps/web/src/jeux/regles.ts` explique chaque jeu à quelqu'un qui n'y a jamais joué, section par section (but, matériel, tour pas à pas, points, conseils). Le téléviseur les feuillette depuis la fiche (`ReglesTele`) ; le cellulaire les garde sous la main pendant la partie (`ReglesCellulaire`). Ces textes décrivent les règles telles que le serveur les applique : les tenir à jour avec `docs/jeux.md`. Chaque jeu a aussi une vidéo des règles, `apps/web/public/jeux/<jeu>-regles.webm` : une vidéo narrée des mêmes textes, fabriqué image par image par un script hors du dépôt à partir de `regles.ts` (de 2 à 5 minutes, quelques centaines de Ko). Après un changement de `regles.ts`, refaire la vidéo du jeu.
- Vidéo des règles : `apps/web/public/jeux/<jeu>-regles.webm` reprend ces mêmes textes, lus par une voix de synthèse, après un court extrait d'une vraie partie. La voix est une voix neuronale québécoise de Google Cloud Text-to-Speech (`fr-CA-Chirp3-HD-Leda`), à la demande d'Ariane ; la synthèse se fait hors dépôt, avec une clé qui ne quitte pas son poste. Les vidéos sont produites hors dépôt ; quand `regles.ts` change, il faut les refaire.
- Navigation : les flèches de la télécommande arrivent comme des touches fléchées. `deplacer` cherche l'élément `data-nav` le plus proche dans la direction demandée, à l'intérieur du dernier élément `data-portee` (une fiche ou un dialogue ouverts gardent donc le focus). Le bouton central vaut Entrée.
- Bouton Retour : la coquille Android recule dans l'historique tant qu'elle le peut, sinon elle quitte l'application. Le téléviseur garde donc une entrée d'historique en réserve tant qu'une fiche, un dialogue ou une partie est à l'écran (`useTelecommande`), et la retire dès qu'il n'y en a plus : Retour ferme la fiche, ou demande « Arrêter la partie ? » pendant une partie. Au salon, Retour quitte l'application. Échap fait de même dans un navigateur.
- Favoris : `GET /api/favoris`, `PUT` et `DELETE /api/favoris/<jeu>`, par compte (table `favoris`). Le téléviseur partage ceux du compte qui l'a jumelé.
- Médias : `apps/web/public/jeux/<jeu>.jpg` et `<jeu>.webm` (environ 4 Mo en tout, VP9, sans son), plus les vidéos des règles (environ 8 Mo). Ce sont des captures de vraies parties entre joueurs simulés sur un serveur local, à 960 × 540, enregistrées avec Playwright ; le script vit hors du dépôt, avec les joueurs simulés. Une vignette sans image garde la couleur de sa catégorie, une fiche sans vidéo garde son image. Après un changement visible d'un écran de jeu, refaire ses deux fichiers.

## Son

La musique vient d'enregistrements de piano sous licence libre ; les effets sont fabriqués par le navigateur (`apps/web/src/son.ts`, API Web Audio).

- **Musique** : un morceau de piano par piste, lu en boucle (`apps/web/public/musique/<piste>.webm`, Opus, environ 36 Mo en tout). `menu` accompagne le catalogue, et chaque jeu a le sien, choisi pour son style (ragtime pour les jeux de cartes, sombre pour Nuit au Village, rêveur pour Nuancier et Songe-Creux, etc.). À la demande d'Ariane : rien de généré, ni par le navigateur ni par une IA. Auteurs et licences dans `docs/credits-musique.md`, `MUSIQUES` (`son.ts`), sur la fiche de chaque jeu et dans le menu du téléviseur ; ne jamais ajouter un morceau sans auteur ni licence vérifiés (CC BY, CC0 ou domaine public seulement). Les fichiers sont recompressés hors dépôt depuis les originaux, à volume égal. La musique se tait pendant la vidéo des règles.
- **Effets** (`effet`) : déplacement et validation dans le catalogue ; pendant une partie, `useEffetsDePartie` écoute l'état public et joue des dés quand ils changent, sinon un son propre à la catégorie du jeu (carte, pion, bulle), un tic dans les dix dernières secondes d'un compte à rebours et une fanfare au classement.
- Le son ne joue qu'au téléviseur. Le cellulaire vibre brièvement quand c'est au joueur d'agir. Sauf à Nuit au Village, à la demande d’Ariane : une vibration, ou le signal « À toi ! » de la barre du haut, trahirait le rôle de celui qui agit la nuit (JEUX_SANS_SIGNAL dans manette.tsx).
- Musique et effets se coupent séparément dans le menu « Téléviseur de … » ; le choix est gardé dans le navigateur.
- Un navigateur d'ordinateur ne laisse démarrer le son qu'après une première touche ou un premier clic ; la coquille du téléviseur l'autorise d'emblée.

## Manette en partie

Pendant une partie, la manette occupe toute la hauteur de l'écran (`h-dvh`) : une barre compacte (plein écran, nom du jeu, code de la salle, bouton Menu), puis le jeu. Le Menu regroupe les règles et, pour l'hôte, « Arrêter la partie ».

À la demande d'Ariane, l'écran d'un jeu tient sans défilement, à toutes les phases d'une partie, du plus petit téléphone (320 × 568) au plus grand. La zone de jeu ne défile qu'en dernier recours. Les moyens employés :

- **Grilles et plateaux réglés sur la hauteur** : leur taille est bornée par `100dvh` moins la place des commandes (Mot Mystère, Secoue-Lettres, Tuiles et Lettres, Courtepointe, Havre, Gribouillis, Songe-Creux, Géo-Flair).
- **Mains de cartes en grille** : les cartes rapetissent quand la main grossit (Sans Pitié, Abécé-Choc, Rami des Fous).
- **Main rangée à son goût** : dans les jeux de cartes (Trou de Cul, Sans Pitié, Rami des Fous, Poker de Cuisine, Abécé-Choc), on glisse une carte sur une autre pour la déplacer (`MainLibre` dans `apps/web/src/jeux/main-libre.tsx`). L'ordre est propre à l'appareil et gardé pour l'onglet (`sessionStorage`) ; les cartes piochées arrivent à la fin. Un toucher sans glissement choisit la carte comme avant.
- **Onglets** : Panique au Chalet (Jeu, Carnet, Journal) et Magnats du Quartier (Jeu, Biens, Journal). La manette revient d'elle-même sur « Jeu » quand c'est au joueur d'agir.
- **Étapes** : l'échange de Magnats du Quartier se compose en trois écrans, Le P'tit Bac montre une catégorie à la fois.
- **Panneaux** : dans Havre, la banque, l'échange, la défausse et les cartes remplacent la carte de l'île le temps de s'en servir.
- **Clavier à l'écran** : Mot Mystère a son propre clavier, coloré par les indices, pour que le clavier du téléphone ne couvre pas la grille.
- **Erreurs en surimpression** : un refus du serveur s’affiche quelques secondes par-dessus le jeu, sans le décaler.

Gestes : Secoue-Lettres se joue en glissant le doigt de lettre en lettre, Tuiles et Lettres en glissant une tuile du chevalet vers une case (le toucher simple reste possible).

## Plein écran

Le cellulaire sert de manette et l'ordinateur peut servir de téléviseur (diffusé ou branché sur un écran) : rien ne doit distraire de la partie.

- **Dans un navigateur** : chaque page offre un bouton « Plein écran » (`PleinEcran` dans `apps/web/src/ui.tsx`), qui masque la barre d'adresse et les boutons du système. En plein écran, il devient un bouton rond « × » qui en sort. Il est en haut à droite des pages du site, dans le coin supérieur droit du téléviseur (`/tele`, souris) et à gauche de la barre de la manette pendant une partie. Il disparaît là où le navigateur ne permet pas le plein écran (iPhone).
- **D'une page à l'autre** : un navigateur quitte le plein écran à chaque changement de page. Le souhait est gardé pour l'onglet (`sessionStorage`) et le plein écran reprend au premier toucher sur la page suivante ; « × » ou la touche Échap l'annulent.
- **Installé sur l'écran d'accueil** : `manifest.webmanifest` déclare le site en `display: fullscreen`, avec ses icônes (`apps/web/public/icones/`). Ouvert depuis son icône, le site n'a plus de barre du tout, et le bouton n'est plus proposé.
- **Dans les applications Android et Fire TV** : la coquille est déjà immersive (`docs/android.md`) et le bouton n'apparaît pas.
- L'écran reste allumé tant que le joueur est dans une salle (`useEcranAllume`, API Wake Lock), là où le navigateur le permet.

## WebSocket

`GET /api/ws`, avec le témoin de session. La connexion est refusée sans session (401) ou si l'en-tête `Origin` n'est pas celui du site (403) : un autre site ne peut pas ouvrir de WebSocket au nom d'un visiteur connecté. Une nouvelle connexion du même participant ferme la précédente (code 4000). Un message de plus de 2 Ko coupe la connexion. La session n'est vérifiée qu'à l'ouverture : une connexion déjà ouverte survit à la déconnexion du compte jusqu'à sa fermeture ; le client, lui, recharge la page quand le serveur refuse sa reconnexion.

Messages du client, en JSON :

| Message                                 | Qui              | Effet                                     |
| --------------------------------------- | ---------------- | ----------------------------------------- |
| `{ "type": "creer" }`                   | téléviseur       | Ouvre une salle                           |
| `{ "type": "rejoindre", code, pseudo }` | joueur           | Entre dans la salle                       |
| `{ "type": "renommer", pseudo }`        | joueur           | Change de pseudo de partie                |
| `{ "type": "expulser", joueur }`        | hôte, téléviseur | Retire un joueur                          |
| `{ "type": "lancer", jeu }`             | téléviseur       | Lance une partie du jeu choisi            |
| `{ "type": "coup", coup }`              | joueur           | Joue un coup, dont la forme dépend du jeu |
| `{ "type": "rejouer" }`                 | hôte, téléviseur | Relance le même jeu, mêmes réglages       |
| `{ "type": "terminer" }`                | hôte, téléviseur | Ramène la salle au salon                  |
| `{ "type": "quitter" }`                 | tous             | Quitte la salle, ou la ferme (téléviseur) |
| `{ "type": "ping" }`                    | tous             | Garde la connexion ouverte                |

Messages du serveur :

- `{ "type": "salle", salle, moi }` après chaque changement, à tous les participants. `salle` vaut `null` hors salle, avec `raison` (`fermee` ou `expulse`) quand le serveur en a sorti le participant.
- `{ "type": "erreur", erreur }` pour un refus (`salle_introuvable`, `pseudo_pris`, `message_invalide`, etc.).
- `{ "type": "pong" }`, et `{ "type": "remplace" }` avant de fermer une connexion remplacée.

Le message `salle` porte aussi `jeux`, le catalogue des jeux offerts, et `salle.partie` pendant une partie (voir [`jeux.md`](jeux.md)).

Le serveur envoie un ping WebSocket toutes les 30 secondes et coupe une connexion qui n'y a pas répondu avant le suivant : un appareil éteint ou sorti du réseau est ainsi vu comme déconnecté en une minute au plus.

Le client envoie un `ping` toutes les 30 secondes : Cloudflare coupe un WebSocket muet après 100 secondes. Il se reconnecte seul après une coupure.

## Code

- `apps/serveur/src/salles.ts` : toute la logique des salles, sans réseau ni horloge réelle, testée seule.
- `apps/serveur/src/temps-reel.ts` : le WebSocket, qui traduit les messages en appels à `Salles` et diffuse l'état.
- `apps/serveur/src/jumelage.ts` : les jumelages en base.
- `apps/web/src/temps-reel.ts` : le crochet `useSalle` des écrans.
- `apps/web/src/typographie.ts` : la typographie des textes affichés, appliquée à tous les écrans au démarrage du client (`soignerLesTextes`).

## Textes à l’écran

- **Espaces insécables posées à l’affichage** : `soignerLesTextes` passe sur chaque texte rendu et lie « ? », « ! », « : », « ; » et les guillemets au mot voisin, ainsi qu’un nombre à son unité (« 20 s », « 5 pts », « 12 km », « 200 $ »). Les textes du code s’écrivent donc avec des espaces ordinaires ; ne pas y coller d’espace insécable à la main.
- **Apostrophe typographique** (’) dans tous les textes affichés.
- **Accord après un nombre** : `compter(1, 'carte')` donne « 1 carte », `compter(3, 'carte')` « 3 cartes ». Ne pas écrire un pluriel en dur après un nombre qui peut valoir 0 ou 1.
- **Point final** : `finir(texte)` ajoute un point seulement si la phrase ne finit pas déjà par « . », « ? », « ! » ou « … ».
- **Pseudos longs** : un pseudo peut compter 20 caractères sans espace. Sur la manette, les mots trop longs passent à la ligne (`break-words` sur la page) ; au téléviseur, les tuiles de joueur coupent le pseudo, les titres le laissent passer à la ligne.
- **Classement final au téléviseur** (`apps/web/src/jeux/classement.tsx`) : au-delà de cinq joueurs, le podium se resserre, et au-delà de sept la liste passe sur trois colonnes, pour que douze joueurs tiennent au-dessus des boutons.
