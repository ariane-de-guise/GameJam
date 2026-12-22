import { estUnMot, normaliserMot } from '../dictionnaire.ts';
import { melanger } from './cartes.ts';
import {
    ARBITRE,
    type Alea,
    type Echeance,
    type Tour,
    bilanDePoints,
    definirJeu,
    lireChamp,
    type OptionJeu,
    type Prereglage,
    type Reglages,
    lireReglages,
} from './jeu.ts';

export const COTE = 4;
export const MANCHES_SECOUE = 3;
export const LETTRES_MIN = 3;
export const DELAI_RECHERCHE_MS = 180_000;

export const DES = [
    'ETUKNO',
    'EVGTIN',
    'DECAMP',
    'IELRUW',
    'EHIFSE',
    'RECALS',
    'ENTDOS',
    'OFXRIA',
    'NAVEDZ',
    'EIOATA',
    'GLENYU',
    'BMAQJO',
    'TLIBRA',
    'SPULTE',
    'AIMSOR',
    'ENHRIS',
];

export const REGLAGES: OptionJeu[] = [
    {
        id: 'grille',
        nom: 'Grille',
        choix: [
            { valeur: 4, nom: '4 × 4' },
            { valeur: 5, nom: '5 × 5' },
        ],
        defaut: COTE,
    },
    {
        id: 'manches',
        nom: 'Manches',
        choix: [
            { valeur: 1, nom: '1' },
            { valeur: 3, nom: '3' },
            { valeur: 5, nom: '5' },
        ],
        defaut: MANCHES_SECOUE,
    },
    {
        id: 'duree',
        nom: 'Temps de recherche',
        choix: [
            { valeur: 120000, nom: '2 min' },
            { valeur: 180000, nom: '3 min' },
            { valeur: 300000, nom: '5 min' },
        ],
        defaut: DELAI_RECHERCHE_MS,
    },
    {
        id: 'lettres',
        nom: 'Mots d’au moins',
        choix: [
            { valeur: 3, nom: '3 lettres' },
            { valeur: 4, nom: '4 lettres' },
        ],
        defaut: LETTRES_MIN,
    },
    {
        id: 'objectif',
        nom: 'Fin de la partie',
        choix: [
            { valeur: 0, nom: 'Après les manches' },
            { valeur: 50, nom: 'Premier à 50 points' },
            { valeur: 100, nom: 'Premier à 100 points' },
        ],
        defaut: 0,
    },
];

export const PREREGLAGES: Prereglage[] = [
    {
        id: 'classique',
        nom: 'Classique',
        description: 'Grille 4 × 4, trois manches de 3 minutes.',
        reglages: {
            grille: 4,
            manches: 3,
            duree: 180000,
            lettres: 3,
            objectif: 0,
        },
    },
    {
        id: 'eclair',
        nom: 'Éclair',
        description: 'Une manche de 2 minutes.',
        reglages: {
            grille: 4,
            manches: 1,
            duree: 120000,
            lettres: 3,
            objectif: 0,
        },
    },
    {
        id: 'grande-grille',
        nom: 'Grande grille',
        description: 'Grille 5 × 5, mots de 4 lettres au moins.',
        reglages: {
            grille: 5,
            manches: 3,
            duree: 180000,
            lettres: 4,
            objectif: 0,
        },
    },
    {
        id: 'marathon',
        nom: 'Marathon',
        description: 'Cinq manches de 5 minutes sur la grande grille.',
        reglages: {
            grille: 5,
            manches: 5,
            duree: 300000,
            lettres: 4,
            objectif: 0,
        },
    },
];

export interface EtatSecoue {
    regles: Reglages;
    ordre: string[];
    phase: 'recherche' | 'resultats' | 'fini';
    manche: number;
    grille: string[];
    trouves: Record<string, string[]>;
    prets: string[];
    points: Record<string, number>;
    gains: Record<string, number>;
}

export function pointsDuMot(mot: string): number {
    if (mot.length <= 4) {
        return 1;
    }
    if (mot.length <= 6) {
        return mot.length - 3;
    }
    return mot.length === 7 ? 5 : 11;
}

function voisines(cote: number, a: number, b: number): boolean {
    return (
        a !== b &&
        Math.abs((a % cote) - (b % cote)) <= 1 &&
        Math.abs(Math.floor(a / cote) - Math.floor(b / cote)) <= 1
    );
}

export function estSurLaGrille(grille: string[], mot: string): boolean {
    const cote = Math.round(Math.sqrt(grille.length));
    const chercher = (rang: number, chemin: number[]): boolean =>
        rang === mot.length ||
        grille.some(
            (face, position) =>
                mot.startsWith(face, rang) &&
                !chemin.includes(position) &&
                (chemin.length === 0 ||
                    voisines(cote, chemin.at(-1) as number, position)) &&
                chercher(rang + face.length, [...chemin, position]),
        );
    return chercher(0, []);
}

function secouer(alea: Alea, cote: number): string[] {
    const cases = cote * cote;
    return melanger(cases > DES.length ? [...DES, ...DES] : DES, alea)
        .slice(0, cases)
        .map((de) => de[alea.entier(de.length)] as string)
        .map((face) => (face === 'Q' ? 'QU' : face));
}

function nouvelleManche(etat: EtatSecoue, alea: Alea): EtatSecoue {
    return {
        ...etat,
        phase: 'recherche',
        manche: etat.manche + 1,
        grille: secouer(alea, etat.regles.grille as number),
        trouves: Object.fromEntries(etat.ordre.map((joueur) => [joueur, []])),
        prets: [],
        gains: {},
    };
}

function estCommun(etat: EtatSecoue, mot: string): boolean {
    return (
        etat.ordre.filter((joueur) =>
            (etat.trouves[joueur] as string[]).includes(mot),
        ).length > 1
    );
}

function conclure(etat: EtatSecoue): EtatSecoue {
    const gains = Object.fromEntries(
        etat.ordre.map((joueur) => [
            joueur,
            (etat.trouves[joueur] as string[])
                .filter((mot) => !estCommun(etat, mot))
                .reduce((somme, mot) => somme + pointsDuMot(mot), 0),
        ]),
    );
    return {
        ...etat,
        phase: 'resultats',
        gains,
        points: Object.fromEntries(
            etat.ordre.map((joueur) => [
                joueur,
                (etat.points[joueur] as number) + (gains[joueur] as number),
            ]),
        ),
    };
}

function chercher(
    etat: EtatSecoue,
    joueur: string,
    coup: unknown,
): Tour<EtatSecoue> {
    const type = lireChamp(coup, 'type');
    if (type === 'terminer') {
        const prets = [...etat.prets, joueur];
        return {
            etat:
                prets.length === etat.ordre.length
                    ? conclure({ ...etat, prets })
                    : { ...etat, prets },
        };
    }
    const saisie = lireChamp(coup, 'mot');
    if (type !== 'proposer' || typeof saisie !== 'string') {
        return { erreur: 'coup_invalide' };
    }
    const mot = normaliserMot(saisie);
    const trouves = etat.trouves[joueur] as string[];
    if (mot.length < (etat.regles.lettres as number)) {
        return { erreur: 'mot_trop_court' };
    }
    if (trouves.includes(mot)) {
        return { erreur: 'deja_trouve' };
    }
    if (!estUnMot(mot)) {
        return { erreur: 'mot_inconnu' };
    }
    if (!estSurLaGrille(etat.grille, mot)) {
        return { erreur: 'pas_sur_la_grille' };
    }
    return {
        etat: {
            ...etat,
            trouves: { ...etat.trouves, [joueur]: [...trouves, mot] },
        },
    };
}

function jouer(
    etat: EtatSecoue,
    joueur: string,
    coup: unknown,
    alea: Alea,
): Tour<EtatSecoue> {
    const type = lireChamp(coup, 'type');
    if (etat.phase === 'fini') {
        return { erreur: 'partie_terminee' };
    }
    if (etat.phase === 'recherche' && joueur === ARBITRE) {
        return type === 'temps'
            ? { etat: conclure(etat) }
            : { erreur: 'coup_invalide' };
    }
    if (joueur !== ARBITRE && !etat.ordre.includes(joueur)) {
        return { erreur: 'pas_ton_tour' };
    }
    if (etat.phase === 'recherche') {
        return etat.prets.includes(joueur)
            ? { erreur: 'pas_ton_tour' }
            : chercher(etat, joueur, coup);
    }
    if (type !== 'suite') {
        return { erreur: 'coup_invalide' };
    }
    return {
        etat: estTerminee(etat)
            ? { ...etat, phase: 'fini' }
            : nouvelleManche(etat, alea),
    };
}

function estTerminee(etat: EtatSecoue): boolean {
    const objectif = etat.regles.objectif as number;
    return objectif > 0
        ? Math.max(...Object.values(etat.points)) >= objectif
        : etat.manche === (etat.regles.manches as number);
}

function attendus(etat: EtatSecoue): string[] {
    if (etat.phase === 'recherche') {
        return etat.ordre.filter((joueur) => !etat.prets.includes(joueur));
    }
    return etat.phase === 'resultats' ? etat.ordre : [];
}

function echeance(etat: EtatSecoue): Echeance | null {
    if (etat.phase === 'recherche') {
        return {
            cle: `recherche-${String(etat.manche)}`,
            delaiMs: etat.regles.duree as number,
            joueur: ARBITRE,
            coup: { type: 'temps' },
        };
    }
    return null;
}

export const secoueLettres = definirJeu<EtatSecoue>({
    id: 'secoue-lettres',
    nom: 'Secoue-Lettres',
    joueursMin: 1,
    joueursMax: 8,
    options: REGLAGES,
    prereglages: PREREGLAGES,
    creer: (joueurs, alea, reglages = lireReglages(REGLAGES, null)) =>
        nouvelleManche(
            {
                regles: reglages,
                ordre: joueurs,
                phase: 'recherche',
                manche: 0,
                grille: [],
                trouves: {},
                prets: [],
                points: Object.fromEntries(
                    joueurs.map((joueur) => [joueur, 0]),
                ),
                gains: {},
            },
            alea,
        ),
    jouer,
    attendus,
    classement: (etat) =>
        etat.phase === 'fini'
            ? [...etat.ordre].sort(
                  (a, b) =>
                      (etat.points[b] as number) - (etat.points[a] as number),
              )
            : null,
    vuePublique: (etat) => ({
        phase: etat.phase,
        manche: etat.manche,
        manches: etat.regles.manches as number,
        objectif: etat.regles.objectif as number,
        grille: etat.grille,
        prets: etat.prets,
        nombres: Object.fromEntries(
            etat.ordre.map((joueur) => [
                joueur,
                (etat.trouves[joueur] as string[]).length,
            ]),
        ),
        points: etat.points,
        gains: etat.gains,
        mots:
            etat.phase === 'recherche'
                ? null
                : Object.fromEntries(
                      etat.ordre.map((joueur) => [
                          joueur,
                          (etat.trouves[joueur] as string[]).map((mot) => ({
                              mot,
                              points: estCommun(etat, mot)
                                  ? 0
                                  : pointsDuMot(mot),
                          })),
                      ]),
                  ),
    }),
    vuePrivee: (etat, joueur) => ({ mots: etat.trouves[joueur] ?? [] }),
    coupAutomatique: (etat) =>
        etat.phase === 'recherche' ? { type: 'terminer' } : null,
    echeance,
    bilan: (etat) => bilanDePoints(etat.ordre, etat.points),
});
