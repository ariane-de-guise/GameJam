import { estUnMot } from '../dictionnaire.ts';
import { melanger } from './cartes.ts';
import {
    type Alea,
    type OptionJeu,
    type Prereglage,
    type Reglages,
    type Tour,
    bilanDePoints,
    definirJeu,
    lireChamp,
    lireReglages,
} from './jeu.ts';

export const COTE_PLATEAU = 15;
export const CENTRE = 112;
export const CHEVALET = 7;
export const PRIME_CHEVALET = 50;
export const PASSES_POUR_FINIR = 3;
export const JOKER = '?';

export interface Tuile {
    id: string;
    lettre: string;
    valeur: number;
}

export interface CasePosee {
    lettre: string;
    valeur: number;
    joker: boolean;
}

export interface EvenementTuiles {
    joueur: string;
    action: 'pose' | 'echange' | 'passe' | 'refuse';
    mots: string[];
    points: number;
}

export const REGLAGES: OptionJeu[] = [
    {
        id: 'refus',
        nom: 'Mot refusé par le dictionnaire',
        choix: [
            { valeur: 1, nom: 'Tour perdu' },
            { valeur: 0, nom: 'On réessaie' },
        ],
        defaut: 1,
    },
];

export const PREREGLAGES: Prereglage[] = [
    {
        id: 'classique',
        nom: 'Classique',
        description: 'Un mot refusé fait perdre son tour.',
        reglages: { refus: 1 },
    },
    {
        id: 'indulgent',
        nom: 'Indulgent',
        description: 'Un mot refusé ne coûte rien : on réessaie.',
        reglages: { refus: 0 },
    },
];

export interface EtatTuiles {
    regles: Reglages;
    ordre: string[];
    plateau: (CasePosee | null)[];
    sac: Tuile[];
    chevalets: Record<string, Tuile[]>;
    scores: Record<string, number>;
    tour: string;
    blancs: number;
    phase: 'jeu' | 'fini';
    posees: number[];
    dernier: EvenementTuiles | null;
}

interface Pose {
    tuile: Tuile;
    position: number;
    lettre: string;
}

const REPARTITION: Record<string, [number, number]> = {
    A: [9, 1],
    B: [2, 3],
    C: [2, 3],
    D: [3, 2],
    E: [15, 1],
    F: [2, 4],
    G: [2, 2],
    H: [2, 4],
    I: [8, 1],
    J: [1, 8],
    K: [1, 10],
    L: [5, 1],
    M: [3, 2],
    N: [6, 1],
    O: [6, 1],
    P: [2, 3],
    Q: [1, 8],
    R: [6, 1],
    S: [6, 1],
    T: [6, 1],
    U: [6, 1],
    V: [2, 4],
    W: [1, 10],
    X: [1, 10],
    Y: [1, 10],
    Z: [1, 10],
    [JOKER]: [2, 0],
};

const MOT_TRIPLE = [0, 7, 14, 105, 119, 210, 217, 224];
const MOT_DOUBLE = [
    16, 32, 48, 64, 28, 42, 56, 70, 112, 154, 168, 182, 196, 160, 176, 192, 208,
];
const LETTRE_TRIPLE = [20, 24, 76, 80, 84, 88, 136, 140, 144, 148, 200, 204];
const LETTRE_DOUBLE = [
    3, 11, 36, 38, 45, 52, 59, 92, 96, 98, 102, 108, 116, 122, 126, 128, 132,
    165, 172, 179, 186, 188, 213, 221,
];

export type Prime = 'MT' | 'MD' | 'LT' | 'LD' | null;

export function primeDe(position: number): Prime {
    if (MOT_TRIPLE.includes(position)) {
        return 'MT';
    }
    if (MOT_DOUBLE.includes(position)) {
        return 'MD';
    }
    if (LETTRE_TRIPLE.includes(position)) {
        return 'LT';
    }
    return LETTRE_DOUBLE.includes(position) ? 'LD' : null;
}

export function creerSac(): Tuile[] {
    return Object.entries(REPARTITION).flatMap(([lettre, [nombre, valeur]]) =>
        Array.from({ length: nombre }, (_, copie) => ({
            id: `${lettre}${String(copie)}`,
            lettre,
            valeur,
        })),
    );
}

function chevaletDe(etat: EtatTuiles, joueur: string): Tuile[] {
    return etat.chevalets[joueur] as Tuile[];
}

function suivant(etat: EtatTuiles): string {
    const rang = etat.ordre.indexOf(etat.tour);
    return etat.ordre[(rang + 1) % etat.ordre.length] as string;
}

function lirePoses(etat: EtatTuiles, coup: unknown): Pose[] | null {
    const demandes = lireChamp(coup, 'tuiles');
    if (!Array.isArray(demandes) || demandes.length === 0) {
        return null;
    }
    const chevalet = chevaletDe(etat, etat.tour);
    const poses: Pose[] = [];
    for (const demande of demandes as unknown[]) {
        const tuile = chevalet.find(
            (autre) => autre.id === lireChamp(demande, 'id'),
        );
        const position = lireChamp(demande, 'position');
        const choisie = lireChamp(demande, 'lettre');
        if (
            !tuile ||
            typeof position !== 'number' ||
            etat.plateau[position] !== null ||
            poses.some(
                (pose) => pose.tuile === tuile || pose.position === position,
            )
        ) {
            return null;
        }
        if (tuile.lettre !== JOKER) {
            poses.push({ tuile, position, lettre: tuile.lettre });
        } else if (typeof choisie === 'string' && /^[A-Z]$/.test(choisie)) {
            poses.push({ tuile, position, lettre: choisie });
        } else {
            return null;
        }
    }
    return poses;
}

function ligneDe(position: number): number {
    return Math.floor(position / COTE_PLATEAU);
}

function motPar(
    plateau: (CasePosee | null)[],
    depart: number,
    pas: number,
): number[] {
    const dansLaLigne = (a: number, b: number) =>
        pas !== 1 || ligneDe(a) === ligneDe(b);
    const occupee = (position: number) =>
        position >= 0 &&
        position < plateau.length &&
        plateau[position] !== null;
    let debut = depart;
    while (occupee(debut - pas) && dansLaLigne(debut, debut - pas)) {
        debut -= pas;
    }
    const cases = [debut];
    let fin = debut;
    while (occupee(fin + pas) && dansLaLigne(fin, fin + pas)) {
        fin += pas;
        cases.push(fin);
    }
    return cases;
}

function compter(
    plateau: (CasePosee | null)[],
    cases: number[],
    nouvelles: number[],
): number {
    let somme = 0;
    let multiplicateur = 1;
    for (const position of cases) {
        const { valeur } = plateau[position] as CasePosee;
        const prime = nouvelles.includes(position) ? primeDe(position) : null;
        somme += valeur * ({ LD: 2, LT: 3 }[prime as 'LD' | 'LT'] ?? 1);
        multiplicateur *= { MD: 2, MT: 3 }[prime as 'MD' | 'MT'] ?? 1;
    }
    return somme * multiplicateur;
}

function piocher(etat: EtatTuiles, joueur: string): EtatTuiles {
    const manque = CHEVALET - chevaletDe(etat, joueur).length;
    return {
        ...etat,
        sac: etat.sac.slice(manque),
        chevalets: {
            ...etat.chevalets,
            [joueur]: [
                ...chevaletDe(etat, joueur),
                ...etat.sac.slice(0, manque),
            ],
        },
    };
}

function valeurDuChevalet(etat: EtatTuiles, joueur: string): number {
    return chevaletDe(etat, joueur).reduce(
        (somme, tuile) => somme + tuile.valeur,
        0,
    );
}

function finir(etat: EtatTuiles, sorti: string | null): EtatTuiles {
    const restes = Object.fromEntries(
        etat.ordre.map((joueur) => [joueur, valeurDuChevalet(etat, joueur)]),
    );
    const total = Object.values(restes).reduce(
        (somme, reste) => somme + reste,
        0,
    );
    return {
        ...etat,
        phase: 'fini',
        scores: Object.fromEntries(
            etat.ordre.map((joueur) => [
                joueur,
                (etat.scores[joueur] as number) +
                    (joueur === sorti ? total : -(restes[joueur] as number)),
            ]),
        ),
    };
}

function poser(etat: EtatTuiles, coup: unknown): Tour<EtatTuiles> {
    const joueur = etat.tour;
    const poses = lirePoses(etat, coup);
    if (!poses) {
        return { erreur: 'coup_invalide' };
    }
    const positions = poses.map((pose) => pose.position);
    const enLigne = positions.every(
        (position) => ligneDe(position) === ligneDe(positions[0] as number),
    );
    const enColonne = positions.every(
        (position) =>
            position % COTE_PLATEAU === (positions[0] as number) % COTE_PLATEAU,
    );
    const plateau = [...etat.plateau];
    for (const pose of poses) {
        plateau[pose.position] = {
            lettre: pose.lettre,
            valeur: pose.tuile.valeur,
            joker: pose.tuile.lettre === JOKER,
        };
    }
    const pas = enLigne ? 1 : COTE_PLATEAU;
    const principal = motPar(plateau, positions[0] as number, pas);
    const premierCoup = etat.plateau[CENTRE] === null;
    const touche = premierCoup
        ? positions.includes(CENTRE)
        : [1, COTE_PLATEAU].some((direction) =>
              positions.some((position) =>
                  motPar(plateau, position, direction).some(
                      (voisine) => !positions.includes(voisine),
                  ),
              ),
          );
    if (
        (!enLigne && !enColonne) ||
        !positions.every((position) => principal.includes(position)) ||
        !touche
    ) {
        return { erreur: 'placement_invalide' };
    }
    const croises = positions.map((position) =>
        motPar(plateau, position, pas === 1 ? COTE_PLATEAU : 1),
    );
    const formes = [principal, ...croises].filter((cases) => cases.length > 1);
    const mots = formes.map((cases) =>
        cases
            .map((position) => (plateau[position] as CasePosee).lettre)
            .join(''),
    );
    if (mots.length === 0) {
        return { erreur: 'placement_invalide' };
    }
    if (!mots.every(estUnMot)) {
        return etat.regles.refus === 1
            ? { etat: tourBlanc(etat, 'refuse', mots) }
            : { erreur: 'mot_inconnu' };
    }
    const points =
        formes.reduce(
            (somme, cases) => somme + compter(plateau, cases, positions),
            0,
        ) + (poses.length === CHEVALET ? PRIME_CHEVALET : 0);
    const pose = piocher(
        {
            ...etat,
            plateau,
            chevalets: {
                ...etat.chevalets,
                [joueur]: chevaletDe(etat, joueur).filter(
                    (tuile) => !poses.some((autre) => autre.tuile === tuile),
                ),
            },
            scores: {
                ...etat.scores,
                [joueur]: (etat.scores[joueur] as number) + points,
            },
            blancs: 0,
            posees: positions,
            dernier: { joueur, action: 'pose', mots, points },
        },
        joueur,
    );
    return {
        etat:
            chevaletDe(pose, joueur).length === 0
                ? finir(pose, joueur)
                : { ...pose, tour: suivant(etat) },
    };
}

function tourBlanc(
    etat: EtatTuiles,
    action: 'echange' | 'passe' | 'refuse',
    mots: string[] = [],
): EtatTuiles {
    const blancs = action === 'echange' ? 0 : etat.blancs + 1;
    const passe: EtatTuiles = {
        ...etat,
        blancs,
        posees: [],
        dernier: { joueur: etat.tour, action, mots, points: 0 },
    };
    return blancs === etat.ordre.length * PASSES_POUR_FINIR
        ? finir(passe, null)
        : { ...passe, tour: suivant(etat) };
}

function echanger(
    etat: EtatTuiles,
    coup: unknown,
    alea: Alea,
): Tour<EtatTuiles> {
    const joueur = etat.tour;
    const ids = lireChamp(coup, 'tuiles');
    const chevalet = chevaletDe(etat, joueur);
    if (
        !Array.isArray(ids) ||
        ids.length === 0 ||
        new Set(ids).size !== ids.length ||
        !ids.every((id) => chevalet.some((tuile) => tuile.id === id))
    ) {
        return { erreur: 'coup_invalide' };
    }
    if (etat.sac.length < CHEVALET) {
        return { erreur: 'sac_trop_vide' };
    }
    const rendues = chevalet.filter((tuile) => ids.includes(tuile.id));
    const pioche = piocher(
        {
            ...etat,
            chevalets: {
                ...etat.chevalets,
                [joueur]: chevalet.filter((tuile) => !ids.includes(tuile.id)),
            },
        },
        joueur,
    );
    return {
        etat: tourBlanc(
            { ...pioche, sac: melanger([...pioche.sac, ...rendues], alea) },
            'echange',
        ),
    };
}

function jouer(
    etat: EtatTuiles,
    joueur: string,
    coup: unknown,
    alea: Alea,
): Tour<EtatTuiles> {
    if (etat.phase === 'fini') {
        return { erreur: 'partie_terminee' };
    }
    if (joueur !== etat.tour) {
        return { erreur: 'pas_ton_tour' };
    }
    const type = lireChamp(coup, 'type');
    if (type === 'poser') {
        return poser(etat, coup);
    }
    if (type === 'echanger') {
        return echanger(etat, coup, alea);
    }
    return type === 'passer'
        ? { etat: tourBlanc(etat, 'passe') }
        : { erreur: 'coup_invalide' };
}

export const tuilesEtLettres = definirJeu<EtatTuiles>({
    id: 'tuiles-et-lettres',
    nom: 'Tuiles et Lettres',
    joueursMin: 2,
    joueursMax: 4,
    options: REGLAGES,
    prereglages: PREREGLAGES,
    creer: (joueurs, alea, reglages = lireReglages(REGLAGES, null)) => {
        const sac = melanger(creerSac(), alea);
        return {
            regles: reglages,
            ordre: joueurs,
            plateau: Array.from(
                { length: COTE_PLATEAU * COTE_PLATEAU },
                () => null,
            ),
            sac: sac.slice(joueurs.length * CHEVALET),
            chevalets: Object.fromEntries(
                joueurs.map((joueur, rang) => [
                    joueur,
                    sac.slice(rang * CHEVALET, (rang + 1) * CHEVALET),
                ]),
            ),
            scores: Object.fromEntries(joueurs.map((joueur) => [joueur, 0])),
            tour: joueurs[0] as string,
            blancs: 0,
            phase: 'jeu',
            posees: [],
            dernier: null,
        };
    },
    jouer,
    attendus: (etat) => (etat.phase === 'fini' ? [] : [etat.tour]),
    classement: (etat) =>
        etat.phase === 'fini'
            ? [...etat.ordre].sort(
                  (a, b) =>
                      (etat.scores[b] as number) - (etat.scores[a] as number),
              )
            : null,
    vuePublique: (etat) => ({
        phase: etat.phase,
        plateau: etat.plateau,
        sac: etat.sac.length,
        scores: etat.scores,
        tour: etat.tour,
        tailles: Object.fromEntries(
            etat.ordre.map((joueur) => [
                joueur,
                chevaletDe(etat, joueur).length,
            ]),
        ),
        posees: etat.posees,
        dernier: etat.dernier,
    }),
    vuePrivee: (etat, joueur) => ({ chevalet: etat.chevalets[joueur] ?? [] }),
    coupAutomatique: () => ({ type: 'passer' }),
    bilan: (etat) => bilanDePoints(etat.ordre, etat.scores),
});
