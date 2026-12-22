import { estUnMot, motsCourants, normaliserMot } from '../dictionnaire.ts';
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

export const ESSAIS_MAX = 6;
export const DELAI_MANCHE_MS = 180_000;

export type Indice = 'place' | 'present' | 'absent';

export interface Essai {
    mot: string;
    indices: Indice[];
}

export const REGLAGES: OptionJeu[] = [
    {
        id: 'essais',
        nom: 'Essais',
        choix: [
            { valeur: 5, nom: '5' },
            { valeur: 6, nom: '6' },
            { valeur: 8, nom: '8' },
        ],
        defaut: ESSAIS_MAX,
    },
    {
        id: 'duree',
        nom: 'Temps par manche',
        choix: [
            { valeur: 120000, nom: '2 min' },
            { valeur: 180000, nom: '3 min' },
            { valeur: 300000, nom: '5 min' },
        ],
        defaut: DELAI_MANCHE_MS,
    },
    {
        id: 'longueur',
        nom: 'Longueur du mot',
        choix: [
            { valeur: 5, nom: '5 lettres' },
            { valeur: 6, nom: '6 lettres' },
            { valeur: 7, nom: '7 lettres' },
        ],
        defaut: 5,
    },
    {
        id: 'manches',
        nom: 'Manches',
        choix: [
            { valeur: 3, nom: '3' },
            { valeur: 5, nom: '5' },
            { valeur: 10, nom: '10' },
        ],
        defaut: 3,
    },
];

export const PREREGLAGES: Prereglage[] = [
    {
        id: 'classique',
        nom: 'Classique',
        description: 'Trois mots de 5 lettres, six essais.',
        reglages: { essais: 6, duree: 180000, longueur: 5, manches: 3 },
    },
    {
        id: 'eclair',
        nom: 'Éclair',
        description: 'Trois mots de 5 lettres en 2 minutes chacun.',
        reglages: { essais: 6, duree: 120000, longueur: 5, manches: 3 },
    },
    {
        id: 'expert',
        nom: 'Expert',
        description: 'Cinq mots de 7 lettres, cinq essais seulement.',
        reglages: { essais: 5, duree: 180000, longueur: 7, manches: 5 },
    },
    {
        id: 'marathon',
        nom: 'Marathon',
        description: 'Dix mots de 6 lettres, huit essais.',
        reglages: { essais: 8, duree: 180000, longueur: 6, manches: 10 },
    },
];

export interface EtatMot {
    regles: Reglages;
    ordre: string[];
    phase: 'devine' | 'revelation' | 'fini';
    longueur: number;
    manches: number;
    manche: number;
    secret: string;
    dejaTires: string[];
    essais: Record<string, Essai[]>;
    abandons: string[];
    points: Record<string, number>;
    gains: Record<string, number>;
}

export function comparer(secret: string, essai: string): Indice[] {
    const indices: Indice[] = [...essai].map((lettre, rang) =>
        secret[rang] === lettre ? 'place' : 'absent',
    );
    const restantes = [...secret].filter(
        (_lettre, rang) => indices[rang] !== 'place',
    );
    [...essai].forEach((lettre, rang) => {
        const trouvee = restantes.indexOf(lettre);
        if (indices[rang] !== 'place' && trouvee >= 0) {
            indices[rang] = 'present';
            restantes.splice(trouvee, 1);
        }
    });
    return indices;
}

function essaisDe(etat: EtatMot, joueur: string): Essai[] {
    return etat.essais[joueur] as Essai[];
}

function aTrouve(etat: EtatMot, joueur: string): boolean {
    return essaisDe(etat, joueur).at(-1)?.mot === etat.secret;
}

function aFini(etat: EtatMot, joueur: string): boolean {
    return (
        etat.abandons.includes(joueur) ||
        aTrouve(etat, joueur) ||
        essaisDe(etat, joueur).length === (etat.regles.essais as number)
    );
}

function nouvelleManche(etat: EtatMot, alea: Alea): EtatMot {
    const tous = motsCourants(etat.longueur);
    const neufs = tous.filter((mot) => !etat.dejaTires.includes(mot));
    const secret = neufs[alea.entier(neufs.length)] as string;
    return {
        ...etat,
        phase: 'devine',
        manche: etat.manche + 1,
        secret,
        dejaTires: [...etat.dejaTires, secret],
        essais: Object.fromEntries(etat.ordre.map((joueur) => [joueur, []])),
        abandons: [],
        gains: {},
    };
}

function conclure(etat: EtatMot): EtatMot {
    const gains = Object.fromEntries(
        etat.ordre.map((joueur) => [
            joueur,
            aTrouve(etat, joueur)
                ? (etat.regles.essais as number) +
                  1 -
                  essaisDe(etat, joueur).length
                : 0,
        ]),
    );
    return {
        ...etat,
        phase: 'revelation',
        gains,
        points: Object.fromEntries(
            etat.ordre.map((joueur) => [
                joueur,
                (etat.points[joueur] as number) + (gains[joueur] as number),
            ]),
        ),
    };
}

function siToutLeMondeAFini(etat: EtatMot): EtatMot {
    return etat.ordre.every((joueur) => aFini(etat, joueur))
        ? conclure(etat)
        : etat;
}

function deviner(etat: EtatMot, joueur: string, coup: unknown): Tour<EtatMot> {
    const type = lireChamp(coup, 'type');
    if (type === 'abandonner') {
        return {
            etat: siToutLeMondeAFini({
                ...etat,
                abandons: [...etat.abandons, joueur],
            }),
        };
    }
    const saisie = lireChamp(coup, 'mot');
    if (type !== 'essayer' || typeof saisie !== 'string') {
        return { erreur: 'coup_invalide' };
    }
    const mot = normaliserMot(saisie);
    if (mot.length !== etat.longueur) {
        return { erreur: 'longueur_invalide' };
    }
    if (!estUnMot(mot)) {
        return { erreur: 'mot_inconnu' };
    }
    const essais = essaisDe(etat, joueur);
    if (essais.some((essai) => essai.mot === mot)) {
        return { erreur: 'deja_essaye' };
    }
    return {
        etat: siToutLeMondeAFini({
            ...etat,
            essais: {
                ...etat.essais,
                [joueur]: [
                    ...essais,
                    { mot, indices: comparer(etat.secret, mot) },
                ],
            },
        }),
    };
}

function jouer(
    etat: EtatMot,
    joueur: string,
    coup: unknown,
    alea: Alea,
): Tour<EtatMot> {
    const type = lireChamp(coup, 'type');
    if (etat.phase === 'fini') {
        return { erreur: 'partie_terminee' };
    }
    if (etat.phase === 'devine' && joueur === ARBITRE) {
        return type === 'temps'
            ? { etat: conclure(etat) }
            : { erreur: 'coup_invalide' };
    }
    if (joueur !== ARBITRE && !etat.ordre.includes(joueur)) {
        return { erreur: 'pas_ton_tour' };
    }
    if (etat.phase === 'devine') {
        return aFini(etat, joueur)
            ? { erreur: 'pas_ton_tour' }
            : deviner(etat, joueur, coup);
    }
    if (type !== 'suite') {
        return { erreur: 'coup_invalide' };
    }
    return {
        etat:
            etat.manche === etat.manches
                ? { ...etat, phase: 'fini' }
                : nouvelleManche(etat, alea),
    };
}

function attendus(etat: EtatMot): string[] {
    if (etat.phase === 'devine') {
        return etat.ordre.filter((joueur) => !aFini(etat, joueur));
    }
    return etat.phase === 'revelation' ? etat.ordre : [];
}

function echeance(etat: EtatMot): Echeance | null {
    if (etat.phase === 'devine') {
        return {
            cle: `manche-${String(etat.manche)}`,
            delaiMs: etat.regles.duree as number,
            joueur: ARBITRE,
            coup: { type: 'temps' },
        };
    }
    return null;
}

export const motMystere = definirJeu<EtatMot>({
    id: 'mot-mystere',
    nom: 'Mot Mystère',
    joueursMin: 1,
    joueursMax: 8,
    options: REGLAGES,
    prereglages: PREREGLAGES,
    creer: (joueurs, alea, reglages = lireReglages(REGLAGES, null)) =>
        nouvelleManche(
            {
                regles: reglages,
                ordre: joueurs,
                phase: 'devine',
                longueur: reglages.longueur as number,
                manches: reglages.manches as number,
                manche: 0,
                secret: '',
                dejaTires: [],
                essais: {},
                abandons: [],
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
    vuePublique: (etat) => {
        const cache = etat.phase === 'devine';
        return {
            phase: etat.phase,
            longueur: etat.longueur,
            manches: etat.manches,
            manche: etat.manche,
            essaisMax: etat.regles.essais as number,
            grilles: Object.fromEntries(
                Object.entries(etat.essais).map(([joueur, essais]) => [
                    joueur,
                    essais.map((essai) => essai.indices),
                ]),
            ),
            trouves: etat.ordre.filter((joueur) => aTrouve(etat, joueur)),
            finis: etat.ordre.filter((joueur) => aFini(etat, joueur)),
            points: etat.points,
            gains: etat.gains,
            secret: cache ? null : etat.secret,
        };
    },
    vuePrivee: (etat, joueur) => ({ essais: etat.essais[joueur] ?? [] }),
    coupAutomatique: (etat) =>
        etat.phase === 'devine' ? { type: 'abandonner' } : null,
    echeance,
    bilan: (etat) => bilanDePoints(etat.ordre, etat.points),
});
