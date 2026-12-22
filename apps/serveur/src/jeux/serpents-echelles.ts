import {
    type OptionJeu,
    type Prereglage,
    type Reglages,
    definirJeu,
    lireChamp,
    lireReglages,
} from './jeu.ts';

export const ARRIVEE = 100;

export const PLATEAUX: Record<number, number>[] = [
    {
        4: 25,
        13: 46,
        33: 49,
        42: 63,
        50: 69,
        62: 81,
        74: 92,
        8: 30,
        27: 5,
        40: 3,
        43: 18,
        54: 31,
        66: 45,
        76: 58,
        89: 53,
        99: 41,
    },
    {
        2: 23,
        7: 29,
        22: 41,
        28: 55,
        44: 77,
        57: 83,
        72: 91,
        15: 36,
        19: 6,
        34: 12,
        48: 26,
        60: 39,
        67: 51,
        79: 61,
        93: 70,
        98: 64,
    },
    {
        3: 21,
        9: 31,
        17: 38,
        26: 47,
        37: 58,
        51: 73,
        64: 85,
        78: 96,
        24: 11,
        35: 14,
        49: 30,
        56: 42,
        68: 46,
        82: 59,
        91: 71,
        97: 76,
    },
    {
        6: 27,
        11: 32,
        20: 43,
        36: 55,
        41: 62,
        53: 74,
        65: 86,
        75: 94,
        18: 5,
        29: 10,
        45: 24,
        52: 33,
        63: 40,
        77: 57,
        88: 67,
        95: 72,
    },
];

export interface Lancer {
    joueur: string;
    de: number;
    depart: number;
    cible: number;
    arrivee: number;
    saut: 'echelle' | 'serpent' | null;
}

export const REGLAGES: OptionJeu[] = [
    {
        id: 'exacte',
        nom: 'Arrivée',
        choix: [
            { valeur: 1, nom: 'Lancer exact' },
            { valeur: 0, nom: 'Dépassement permis' },
            { valeur: 2, nom: 'Rebond' },
        ],
        defaut: 1,
    },
    {
        id: 'six',
        nom: 'Un 6',
        choix: [
            { valeur: 1, nom: 'Fait rejouer' },
            { valeur: 0, nom: 'Ne fait pas rejouer' },
        ],
        defaut: 1,
    },
    {
        id: 'depart',
        nom: 'Pour entrer sur le plateau',
        choix: [
            { valeur: 0, nom: 'Aucune condition' },
            { valeur: 1, nom: 'Il faut un 6' },
        ],
        defaut: 0,
    },
];

export const PREREGLAGES: Prereglage[] = [
    {
        id: 'classique',
        nom: 'Classique',
        description: 'Lancer exact pour finir, le 6 fait rejouer.',
        reglages: { exacte: 1, six: 1, depart: 0 },
    },
    {
        id: 'express',
        nom: 'Express',
        description: 'On gagne en dépassant la case 100.',
        reglages: { exacte: 0, six: 1, depart: 0 },
    },
    {
        id: 'coriace',
        nom: 'Coriace',
        description: 'Un 6 pour partir, et on rebondit sur la case 100.',
        reglages: { exacte: 2, six: 1, depart: 1 },
    },
];

export interface EtatSerpents {
    regles: Reglages;
    sauts: Record<number, number>;
    ordre: string[];
    positions: Record<string, number>;
    tour: number;
    dernier: Lancer | null;
    gagnant: string | null;
}

function typeDeSaut(cible: number, arrivee: number): Lancer['saut'] {
    if (arrivee > cible) {
        return 'echelle';
    }
    return arrivee < cible ? 'serpent' : null;
}

export const serpentsEchelles = definirJeu<EtatSerpents>({
    id: 'serpents-echelles',
    nom: 'Serpents et Échelles',
    joueursMin: 2,
    joueursMax: 6,

    options: REGLAGES,
    prereglages: PREREGLAGES,
    creer: (joueurs, alea, reglages = lireReglages(REGLAGES, null)) => ({
        regles: reglages,
        sauts: PLATEAUX[alea.entier(PLATEAUX.length)] as Record<number, number>,
        ordre: joueurs,
        positions: Object.fromEntries(joueurs.map((joueur) => [joueur, 0])),
        tour: 0,
        dernier: null,
        gagnant: null,
    }),

    jouer: (etat, joueurId, coup, alea) => {
        if (etat.gagnant !== null) {
            return { erreur: 'partie_terminee' };
        }
        if (etat.ordre[etat.tour] !== joueurId) {
            return { erreur: 'pas_ton_tour' };
        }
        if (lireChamp(coup, 'type') !== 'lancer') {
            return { erreur: 'coup_invalide' };
        }
        const de = 1 + alea.entier(6);
        const depart = etat.positions[joueurId] as number;
        const bloque = etat.regles.depart === 1 && depart === 0 && de !== 6;
        const visee = bloque ? depart : depart + de;
        const cible =
            etat.regles.exacte === 0
                ? Math.min(visee, ARRIVEE)
                : etat.regles.exacte === 2 && visee > ARRIVEE
                  ? 2 * ARRIVEE - visee
                  : visee;
        const arrivee = cible > ARRIVEE ? depart : (etat.sauts[cible] ?? cible);
        const gagne = arrivee === ARRIVEE;
        return {
            etat: {
                ...etat,
                positions: { ...etat.positions, [joueurId]: arrivee },
                tour:
                    gagne || (de === 6 && etat.regles.six !== 0)
                        ? etat.tour
                        : (etat.tour + 1) % etat.ordre.length,
                dernier: {
                    joueur: joueurId,
                    de,
                    depart,
                    cible,
                    arrivee,
                    saut: cible > ARRIVEE ? null : typeDeSaut(cible, arrivee),
                },
                gagnant: gagne ? joueurId : null,
            },
        };
    },

    attendus: (etat) =>
        etat.gagnant === null ? [etat.ordre[etat.tour] as string] : [],

    classement: (etat) =>
        etat.gagnant === null
            ? null
            : [...etat.ordre].sort(
                  (a, b) =>
                      (etat.positions[b] as number) -
                      (etat.positions[a] as number),
              ),

    vuePublique: (etat) => ({
        sauts: etat.sauts,
        positions: etat.positions,
        dernier: etat.dernier,
        gagnant: etat.gagnant,
    }),

    vuePrivee: (etat, joueurId) => ({
        position: etat.positions[joueurId] ?? null,
    }),

    coupAutomatique: () => ({ type: 'lancer' }),

    bilan: (etat) => ({
        lignes: Object.fromEntries(
            etat.ordre.map((joueur) => {
                const position = etat.positions[joueur] as number;
                return [
                    joueur,
                    { points: position, texte: `case ${String(position)}` },
                ];
            }),
        ),
    }),
});
