import { melanger } from './cartes.ts';
import {
    type Alea,
    type OptionJeu,
    type Prereglage,
    type Reglages,
    type Tour,
    accorder,
    definirJeu,
    lireChamp,
    lireReglages,
} from './jeu.ts';

export const LARGEUR_PLAN = 23;
export const PLAN = [
    'AAAAAA..BBBBBBB..CCCCCC',
    'AAAAAA..BBBBBBB..CCCCCC',
    'AAAAAAa.BBBBBBB.cCCCCCC',
    'AAAAAA..BBBBBBB..CCCCCC',
    'AAAAAA..BBBBBBB..CCCCCC',
    '....a....b...b....c....',
    '..d........e........f..',
    'DDDDDD..EEEEEEE..FFFFFF',
    'DDDDDD..EEEEEEE..FFFFFF',
    'DDDDDDdeEEEEEEEefFFFFFF',
    'DDDDDD..EEEEEEE..FFFFFF',
    'DDDDDD..EEEEEEE..FFFFFF',
    '...........e...........',
    '....g....h...h....i....',
    'GGGGGG..HHHHHHH..IIIIII',
    'GGGGGG..HHHHHHH..IIIIII',
    'GGGGGGg.HHHHHHH.iIIIIII',
    'GGGGGG..HHHHHHH..IIIIII',
    'GGGGGG..HHHHHHH..IIIIII',
].join('');

export const PIECES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'];
export const SUSPECTS = ['s0', 's1', 's2', 's3', 's4', 's5'];
export const ARMES = ['a0', 'a1', 'a2', 'a3', 'a4', 'a5'];

const COULOIR = /^[.a-i]$/;

export const PORTES: Record<string, number[]> = Object.fromEntries(
    PIECES.map((piece) => [
        piece,
        [...PLAN].flatMap((lettre, cellule) =>
            lettre === piece.toLowerCase() ? [cellule] : [],
        ),
    ]),
);

export const PASSAGES: Record<string, string> = {
    A: 'I',
    I: 'A',
    C: 'G',
    G: 'C',
};
export const DEPARTS = [7, 15, 138, 160, 421, 429];

export type Position = string | number;

export interface Hypothese {
    suspect: string;
    arme: string;
    piece: string;
}

export interface Entree extends Hypothese {
    joueur: string;
    par: string | null;
}

export interface Destination {
    piece: string;
    arrivee: Position;
    reste: number;
}

export const REGLAGES: OptionJeu[] = [
    {
        id: 'des',
        nom: 'Dés de déplacement',
        choix: [
            { valeur: 1, nom: 'Un dé' },
            { valeur: 2, nom: 'Deux dés' },
            { valeur: 3, nom: 'Trois dés' },
        ],
        defaut: 2,
    },
];

export const PREREGLAGES: Prereglage[] = [
    {
        id: 'classique',
        nom: 'Classique',
        description: 'Deux dés pour se déplacer.',
        reglages: { des: 2 },
    },
    {
        id: 'a-pas-de-loup',
        nom: 'À pas de loup',
        description: 'Un seul dé : chaque pièce se mérite.',
        reglages: { des: 1 },
    },
    {
        id: 'au-pas-de-course',
        nom: 'Au pas de course',
        description: 'Trois dés : on traverse le chalet d’un trait.',
        reglages: { des: 3 },
    },
];

export interface EtatChalet {
    regles: Reglages;
    ordre: string[];
    mains: Record<string, string[]>;
    solution: Hypothese;
    incarnes: Record<string, string>;
    positions: Record<string, Position>;
    objets: Record<string, string>;
    amenes: string[];
    tour: string;
    phase:
        'deplacement' | 'trajet' | 'hypothese' | 'refutation' | 'fin' | 'fini';
    de: number;
    des: number[];
    hypothese: Hypothese | null;
    refutateur: string | null;
    elimines: string[];
    journal: Entree[];
    vues: Record<string, { carte: string; par: string }[]>;
    gagnant: string | null;
}

function voisines(cellule: number): number[] {
    const colonne = cellule % LARGEUR_PLAN;
    return [
        cellule - LARGEUR_PLAN,
        cellule + LARGEUR_PLAN,
        ...(colonne > 0 ? [cellule - 1] : []),
        ...(colonne < LARGEUR_PLAN - 1 ? [cellule + 1] : []),
    ].filter((autre) => COULOIR.test(PLAN[autre] ?? ''));
}

export function distances(
    depart: Position,
    bloquees: ReadonlySet<number> = new Set(),
): Map<number, number> {
    const couts = new Map<number, number>();
    const file: number[] = [];
    const visiter = (cellule: number, cout: number) => {
        if (!couts.has(cellule) && !bloquees.has(cellule)) {
            couts.set(cellule, cout);
            file.push(cellule);
        }
    };
    if (typeof depart === 'number') {
        visiter(depart, 0);
    } else {
        for (const porte of PORTES[depart] as number[]) {
            visiter(porte, 1);
        }
    }
    for (const cellule of file) {
        for (const voisine of voisines(cellule)) {
            visiter(voisine, (couts.get(cellule) as number) + 1);
        }
    }
    return couts;
}

function versLaPiece(couts: Map<number, number>, piece: string): number {
    return Math.min(
        ...(PORTES[piece] as number[]).map(
            (porte) => (couts.get(porte) ?? Infinity) + 1,
        ),
    );
}

export function atteignables(
    depart: Position,
    de: number,
    bloquees: ReadonlySet<number> = new Set(),
): number[] {
    return [...distances(depart, bloquees).entries()]
        .filter(([, cout]) => cout > 0 && cout <= de)
        .map(([cellule]) => cellule);
}

export function destinations(
    depart: Position,
    de: number,
    bloquees: ReadonlySet<number> = new Set(),
): Destination[] {
    const couts = distances(depart, bloquees);
    const cases = atteignables(depart, de, bloquees);
    return PIECES.filter((piece) => piece !== depart).flatMap<Destination>(
        (piece) => {
            if (versLaPiece(couts, piece) <= de) {
                return [{ piece, arrivee: piece, reste: 0 }];
            }
            const depuisLaPiece = distances(piece);
            const [proche] = cases
                .map(
                    (cellule) =>
                        [
                            cellule,
                            depuisLaPiece.get(cellule) as number,
                        ] as const,
                )
                .sort((x, y) => x[1] - y[1] || x[0] - y[0]);
            return proche
                ? [{ piece, arrivee: proche[0], reste: proche[1] }]
                : [];
        },
    );
}

function obstacles(etat: EtatChalet, pion: string): Set<number> {
    return new Set(
        Object.entries(etat.positions).flatMap(([autre, position]) =>
            autre !== pion && typeof position === 'number' ? [position] : [],
        ),
    );
}

export function positionDe(etat: EtatChalet, joueur: string): Position {
    return etat.positions[etat.incarnes[joueur] as string] as Position;
}

function sansAmene(etat: EtatChalet, joueur: string): EtatChalet {
    return {
        ...etat,
        amenes: etat.amenes.filter((autre) => autre !== joueur),
    };
}

function lancer(etat: EtatChalet, alea: Alea): EtatChalet {
    const des = Array.from(
        { length: etat.regles.des as number },
        () => alea.entier(6) + 1,
    );
    return {
        ...etat,
        phase: 'trajet',
        des,
        de: des.reduce((somme, valeur) => somme + valeur, 0),
    };
}

function suivant(etat: EtatChalet): string {
    const rang = etat.ordre.indexOf(etat.tour);
    return [
        ...etat.ordre.slice(rang + 1),
        ...etat.ordre.slice(0, rang + 1),
    ].find((joueur) => !etat.elimines.includes(joueur)) as string;
}

function passerLaMain(etat: EtatChalet): EtatChalet {
    return {
        ...sansAmene(etat, etat.tour),
        tour: suivant(etat),
        phase: 'deplacement',
        de: 0,
        hypothese: null,
        refutateur: null,
    };
}

function correspondantes(etat: EtatChalet, joueur: string): string[] {
    const { suspect, arme, piece } = etat.hypothese as Hypothese;
    return (etat.mains[joueur] as string[]).filter((carte) =>
        [suspect, arme, piece].includes(carte),
    );
}

function montrer(etat: EtatChalet, par: string, carte: string): EtatChalet {
    return {
        ...etat,
        phase: 'fin',
        refutateur: null,
        journal: [
            ...etat.journal,
            { ...(etat.hypothese as Hypothese), joueur: etat.tour, par },
        ],
        vues: {
            ...etat.vues,
            [etat.tour]: [
                ...(etat.vues[etat.tour] as { carte: string; par: string }[]),
                { carte, par },
            ],
        },
    };
}

function supposer(etat: EtatChalet, coup: unknown): Tour<EtatChalet> {
    const suspect = lireChamp(coup, 'suspect');
    const arme = lireChamp(coup, 'arme');
    if (
        lireChamp(coup, 'type') !== 'supposer' ||
        !SUSPECTS.includes(suspect as string) ||
        !ARMES.includes(arme as string)
    ) {
        return { erreur: 'coup_invalide' };
    }
    const piece = positionDe(etat, etat.tour) as string;
    const pose: EtatChalet = {
        ...etat,
        hypothese: {
            suspect: suspect as string,
            arme: arme as string,
            piece,
        },
        positions: { ...etat.positions, [suspect as string]: piece },
        objets: { ...etat.objets, [arme as string]: piece },
        amenes: [
            ...etat.amenes,
            ...etat.ordre.filter(
                (joueur) =>
                    joueur !== etat.tour &&
                    etat.incarnes[joueur] === suspect &&
                    etat.positions[suspect as string] !== piece &&
                    !etat.amenes.includes(joueur),
            ),
        ],
    };
    const rang = etat.ordre.indexOf(etat.tour);
    const refutateur = [
        ...etat.ordre.slice(rang + 1),
        ...etat.ordre.slice(0, rang),
    ].find((joueur) => correspondantes(pose, joueur).length > 0);
    if (!refutateur) {
        return {
            etat: {
                ...pose,
                phase: 'fin',
                journal: [
                    ...etat.journal,
                    {
                        ...(pose.hypothese as Hypothese),
                        joueur: etat.tour,
                        par: null,
                    },
                ],
            },
        };
    }
    const cartes = correspondantes(pose, refutateur);
    return {
        etat:
            cartes.length === 1
                ? montrer(pose, refutateur, cartes[0] as string)
                : { ...pose, phase: 'refutation', refutateur },
    };
}

function accuser(etat: EtatChalet, coup: unknown): Tour<EtatChalet> {
    const accusation = {
        suspect: lireChamp(coup, 'suspect'),
        arme: lireChamp(coup, 'arme'),
        piece: lireChamp(coup, 'piece'),
    };
    if (
        !SUSPECTS.includes(accusation.suspect as string) ||
        !ARMES.includes(accusation.arme as string) ||
        !PIECES.includes(accusation.piece as string)
    ) {
        return { erreur: 'coup_invalide' };
    }
    const juste =
        accusation.suspect === etat.solution.suspect &&
        accusation.arme === etat.solution.arme &&
        accusation.piece === etat.solution.piece;
    if (juste) {
        return { etat: { ...etat, phase: 'fini', gagnant: etat.tour } };
    }
    const elimines = [...etat.elimines, etat.tour];
    return {
        etat:
            elimines.length === etat.ordre.length
                ? { ...etat, elimines, phase: 'fini' }
                : passerLaMain({ ...etat, elimines }),
    };
}

function jouer(
    etat: EtatChalet,
    joueur: string,
    coup: unknown,
    alea: Alea,
): Tour<EtatChalet> {
    const type = lireChamp(coup, 'type');
    if (etat.phase === 'fini') {
        return { erreur: 'partie_terminee' };
    }
    if (etat.phase === 'refutation') {
        const carte = lireChamp(coup, 'carte');
        if (joueur !== etat.refutateur) {
            return { erreur: 'pas_ton_tour' };
        }
        if (
            type !== 'montrer' ||
            !correspondantes(etat, joueur).includes(carte as string)
        ) {
            return { erreur: 'coup_invalide' };
        }
        return { etat: montrer(etat, joueur, carte as string) };
    }
    if (joueur !== etat.tour) {
        return { erreur: 'pas_ton_tour' };
    }
    if (type === 'accuser' && etat.phase !== 'trajet') {
        return accuser(etat, coup);
    }
    const position = positionDe(etat, joueur);
    const pion = etat.incarnes[joueur] as string;
    if (etat.phase === 'deplacement') {
        const libre = sansAmene(etat, joueur);
        const passage = PASSAGES[position];
        if (type === 'passage' && passage) {
            return {
                etat: {
                    ...libre,
                    phase: 'hypothese',
                    positions: { ...etat.positions, [pion]: passage },
                },
            };
        }
        if (type === 'rester' && etat.amenes.includes(joueur)) {
            return { etat: { ...libre, phase: 'hypothese' } };
        }
        return type === 'lancer'
            ? { etat: lancer(libre, alea) }
            : { erreur: 'coup_invalide' };
    }
    if (etat.phase === 'trajet') {
        const bloquees = obstacles(etat, pion);
        const cases = atteignables(position, etat.de, bloquees);
        const cible = lireChamp(coup, 'case');
        if (type === 'finir' && cases.length === 0) {
            return { etat: { ...etat, phase: 'fin' } };
        }
        if (type === 'aller' && cases.includes(cible as number)) {
            return {
                etat: {
                    ...etat,
                    phase: 'fin',
                    positions: { ...etat.positions, [pion]: cible as number },
                },
            };
        }
        const choisie = destinations(position, etat.de, bloquees).find(
            (destination) => destination.piece === lireChamp(coup, 'piece'),
        );
        if (type !== 'aller' || !choisie) {
            return { erreur: 'coup_invalide' };
        }
        return {
            etat: {
                ...etat,
                phase: choisie.reste === 0 ? 'hypothese' : 'fin',
                positions: { ...etat.positions, [pion]: choisie.arrivee },
            },
        };
    }
    if (etat.phase === 'hypothese') {
        return type === 'finir'
            ? { erreur: 'hypothese_obligatoire' }
            : supposer(etat, coup);
    }
    return type === 'finir'
        ? { etat: passerLaMain(etat) }
        : { erreur: 'coup_invalide' };
}

export const paniqueAuChalet = definirJeu<EtatChalet>({
    id: 'panique-au-chalet',
    nom: 'Panique au Chalet',
    joueursMin: 3,
    joueursMax: 6,
    options: REGLAGES,
    prereglages: PREREGLAGES,
    creer: (joueurs, alea, reglages = lireReglages(REGLAGES, null)) => {
        const [suspect, ...suspects] = melanger(SUSPECTS, alea);
        const [arme, ...armes] = melanger(ARMES, alea);
        const [piece, ...pieces] = melanger(PIECES, alea);
        const paquet = melanger([...suspects, ...armes, ...pieces], alea);
        return {
            regles: reglages,
            ordre: joueurs,
            mains: Object.fromEntries(
                joueurs.map((joueur, rang) => [
                    joueur,
                    paquet.filter(
                        (_carte, numero) => numero % joueurs.length === rang,
                    ),
                ]),
            ),
            solution: {
                suspect: suspect as string,
                arme: arme as string,
                piece: piece as string,
            },
            incarnes: Object.fromEntries(
                melanger(SUSPECTS, alea)
                    .slice(0, joueurs.length)
                    .map((pion, rang) => [joueurs[rang] as string, pion]),
            ),
            objets: Object.fromEntries(
                melanger(PIECES, alea)
                    .slice(0, ARMES.length)
                    .map((piece, rang) => [ARMES[rang] as string, piece]),
            ),
            positions: Object.fromEntries(
                SUSPECTS.map((pion, rang) => [pion, DEPARTS[rang] as number]),
            ),
            amenes: [],
            tour: joueurs[0] as string,
            phase: 'deplacement',
            de: 0,
            des: [0, 0],
            hypothese: null,
            refutateur: null,
            elimines: [],
            journal: [],
            vues: Object.fromEntries(joueurs.map((joueur) => [joueur, []])),
            gagnant: null,
        };
    },
    jouer,
    attendus: (etat) => {
        if (etat.phase === 'fini') {
            return [];
        }
        return [
            etat.phase === 'refutation'
                ? (etat.refutateur as string)
                : etat.tour,
        ];
    },
    classement: (etat) => {
        if (etat.phase !== 'fini') {
            return null;
        }
        const rang = (joueur: string) => {
            if (joueur === etat.gagnant) {
                return 0;
            }
            return etat.elimines.includes(joueur) ? 2 : 1;
        };
        return [...etat.ordre].sort((a, b) => rang(a) - rang(b));
    },
    vuePublique: (etat) => ({
        phase: etat.phase,
        tour: etat.tour,
        incarnes: etat.incarnes,
        positions: etat.positions,
        surPlace:
            etat.phase === 'deplacement' && etat.amenes.includes(etat.tour),
        de: etat.de,
        des: etat.des,
        destinations:
            etat.phase === 'trajet'
                ? destinations(
                      positionDe(etat, etat.tour),
                      etat.de,
                      obstacles(etat, etat.incarnes[etat.tour] as string),
                  )
                : [],
        atteignables:
            etat.phase === 'trajet'
                ? atteignables(
                      positionDe(etat, etat.tour),
                      etat.de,
                      obstacles(etat, etat.incarnes[etat.tour] as string),
                  )
                : [],
        objets: etat.objets,
        passage:
            etat.phase === 'deplacement'
                ? (PASSAGES[positionDe(etat, etat.tour)] ?? null)
                : null,
        hypothese: etat.hypothese,
        refutateur: etat.refutateur,
        elimines: etat.elimines,
        journal: etat.journal,
        tailles: Object.fromEntries(
            etat.ordre.map((joueur) => [
                joueur,
                (etat.mains[joueur] as string[]).length,
            ]),
        ),
        solution: etat.phase === 'fini' ? etat.solution : null,
        gagnant: etat.gagnant,
    }),
    vuePrivee: (etat, joueur) => ({
        main: etat.mains[joueur] ?? [],
        vues: etat.vues[joueur] ?? [],
        aMontrer:
            etat.phase === 'refutation' && joueur === etat.refutateur
                ? correspondantes(etat, joueur)
                : [],
    }),
    coupAutomatique: (etat, joueur) => {
        if (etat.phase === 'refutation') {
            return { type: 'montrer', carte: correspondantes(etat, joueur)[0] };
        }
        if (etat.phase === 'deplacement') {
            return { type: 'lancer' };
        }
        if (etat.phase === 'trajet') {
            const [premiere] = destinations(
                positionDe(etat, joueur),
                etat.de,
                obstacles(etat, etat.incarnes[joueur] as string),
            );
            return premiere
                ? { type: 'aller', piece: premiere.piece }
                : { type: 'finir' };
        }
        return etat.phase === 'hypothese'
            ? { type: 'supposer', suspect: SUSPECTS[0], arme: ARMES[0] }
            : { type: 'finir' };
    },
    bilan: (etat) => ({
        titre:
            etat.gagnant === null
                ? 'Personne n’a trouvé : le coupable court toujours'
                : 'L’énigme est résolue',
        lignes: Object.fromEntries(
            etat.ordre.map((joueur) => {
                const indices = (etat.vues[joueur] as unknown[]).length;
                let texte = 'N’a pas accusé';
                if (joueur === etat.gagnant) {
                    texte = 'A trouvé la solution';
                } else if (etat.elimines.includes(joueur)) {
                    texte = 'Fausse accusation';
                }
                return [
                    joueur,
                    {
                        points: null,
                        texte,
                        detail: `${accorder(indices, 'carte vue', 'cartes vues')} chez les autres`,
                    },
                ];
            }),
        ),
        gagnants: etat.gagnant === null ? [] : [etat.gagnant],
    }),
});
