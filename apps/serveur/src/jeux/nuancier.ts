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

export const COLONNES = 30;
export const RANGEES = 16;
export const NUANCES = COLONNES * RANGEES;
export const OPTIONS = 4;
export const INDICE_NUANCIER_MAX = 30;
export const DELAI_INDICE_NUANCIER_MS = 90_000;
export const DELAI_POSE_MS = 60_000;

export const REGLAGES: OptionJeu[] = [
    {
        id: 'pose',
        nom: 'Temps pour poser un pion',
        choix: [
            { valeur: 30000, nom: '30 s' },
            { valeur: 60000, nom: '60 s' },
            { valeur: 90000, nom: '90 s' },
        ],
        defaut: DELAI_POSE_MS,
    },
    {
        id: 'choix',
        nom: 'Nuances proposées au donneur',
        choix: [
            { valeur: 2, nom: '2' },
            { valeur: 4, nom: '4' },
            { valeur: 6, nom: '6' },
        ],
        defaut: OPTIONS,
    },
    {
        id: 'tours',
        nom: 'Tours par joueur',
        choix: [
            { valeur: 0, nom: 'Selon la tablée' },
            { valeur: 1, nom: '1' },
            { valeur: 2, nom: '2' },
            { valeur: 3, nom: '3' },
        ],
        defaut: 0,
    },
];

export const PREREGLAGES: Prereglage[] = [
    {
        id: 'classique',
        nom: 'Classique',
        description: 'Quatre nuances au choix, une minute pour poser.',
        reglages: { pose: 60000, choix: 4, tours: 0 },
    },
    {
        id: 'eclair',
        nom: 'Éclair',
        description: 'Un tour chacun, 30 secondes pour poser.',
        reglages: { pose: 30000, choix: 4, tours: 1 },
    },
    {
        id: 'coloristes',
        nom: 'Coloristes',
        description:
            'Deux nuances seulement au choix du donneur : ça se corse.',
        reglages: { pose: 60000, choix: 2, tours: 2 },
    },
    {
        id: 'marathon',
        nom: 'Marathon',
        description: 'Trois tours chacun, six nuances au choix.',
        reglages: { pose: 90000, choix: 6, tours: 3 },
    },
];

export interface EtatNuancier {
    regles: Reglages;
    ordre: string[];
    phase: 'indice' | 'pose' | 'revelation' | 'fini';
    tour: number;
    tours: number;
    etape: number;
    poses: string[];
    donneur: string;
    options: number[];
    cible: number;
    indices: string[];
    pions: Record<string, number[]>;
    points: Record<string, number>;
    gains: Record<string, number>;
}

export function ecart(a: number, b: number): number {
    const colonnes = Math.abs((a % COLONNES) - (b % COLONNES));
    return Math.max(
        Math.min(colonnes, COLONNES - colonnes),
        Math.abs(Math.floor(a / COLONNES) - Math.floor(b / COLONNES)),
    );
}

function anciennete(etat: EtatNuancier, joueur: string): number {
    const nombre = etat.ordre.length;
    return (
        (etat.ordre.indexOf(etat.donneur) -
            etat.ordre.indexOf(joueur) +
            nombre) %
        nombre
    );
}

export function pointsDuPion(distance: number): number {
    return Math.max(0, 3 - distance);
}

function autres(etat: EtatNuancier): string[] {
    return etat.ordre.filter((joueur) => joueur !== etat.donneur);
}

function pionsDe(etat: EtatNuancier, joueur: string): number[] {
    return etat.pions[joueur] as number[];
}

function nouveauTour(etat: EtatNuancier, alea: Alea): EtatNuancier {
    const options = melanger(
        Array.from({ length: NUANCES }, (_, rang) => rang),
        alea,
    ).slice(0, etat.regles.choix as number);
    return {
        ...etat,
        phase: 'indice',
        tour: etat.tour + 1,
        etape: 1,
        poses: [],
        donneur: etat.ordre[etat.tour % etat.ordre.length] as string,
        options,
        cible: options[0] as number,
        indices: [],
        pions: Object.fromEntries(etat.ordre.map((joueur) => [joueur, []])),
        gains: {},
    };
}

function reveler(etat: EtatNuancier): EtatNuancier {
    const gains = Object.fromEntries(etat.ordre.map((joueur) => [joueur, 0]));
    for (const joueur of autres(etat)) {
        for (const pion of pionsDe(etat, joueur)) {
            const distance = ecart(pion, etat.cible);
            gains[joueur] = (gains[joueur] as number) + pointsDuPion(distance);
            if (distance <= 1) {
                gains[etat.donneur] = (gains[etat.donneur] as number) + 1;
            }
        }
    }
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

function finDeLaPose(etat: EtatNuancier): EtatNuancier {
    return etat.etape === 1
        ? { ...etat, phase: 'indice', etape: 2, poses: [] }
        : reveler({ ...etat, poses: [] });
}

function apresLaPose(etat: EtatNuancier, joueur: string): EtatNuancier {
    const poses = [...etat.poses, joueur];
    return poses.length === etat.ordre.length - 1
        ? finDeLaPose(etat)
        : { ...etat, poses };
}

function donnerIndice(etat: EtatNuancier, coup: unknown): Tour<EtatNuancier> {
    const type = lireChamp(coup, 'type');
    const saisie = lireChamp(coup, 'mot');
    const option = lireChamp(coup, 'option');
    if (type === 'passer' && etat.etape === 2) {
        return { etat: reveler(etat) };
    }
    const mot =
        typeof saisie === 'string' ? saisie.replace(/\s+/g, ' ').trim() : '';
    if (
        type !== 'indice' ||
        mot === '' ||
        mot.length > INDICE_NUANCIER_MAX ||
        mot.split(' ').length > etat.etape
    ) {
        return { erreur: 'indice_refuse' };
    }
    if (etat.etape === 2) {
        return {
            etat: {
                ...etat,
                phase: 'pose',
                poses: [],
                indices: [...etat.indices, mot],
            },
        };
    }
    const cible = typeof option === 'number' ? etat.options[option] : undefined;
    if (cible === undefined) {
        return { erreur: 'coup_invalide' };
    }
    return {
        etat: { ...etat, phase: 'pose', poses: [], cible, indices: [mot] },
    };
}

function poser(
    etat: EtatNuancier,
    joueur: string,
    coup: unknown,
): Tour<EtatNuancier> {
    const position = lireChamp(coup, 'case');
    const type = lireChamp(coup, 'type');
    if (type === 'passer') {
        return { etat: apresLaPose(etat, joueur) };
    }
    if (
        type !== 'poser' ||
        !Number.isInteger(position) ||
        (position as number) < 0 ||
        (position as number) >= NUANCES
    ) {
        return { erreur: 'coup_invalide' };
    }
    if (
        Object.values(etat.pions)
            .flat()
            .includes(position as number)
    ) {
        return { erreur: 'case_prise' };
    }
    return {
        etat: apresLaPose(
            {
                ...etat,
                pions: {
                    ...etat.pions,
                    [joueur]: [...pionsDe(etat, joueur), position as number],
                },
            },
            joueur,
        ),
    };
}

function jouer(
    etat: EtatNuancier,
    joueur: string,
    coup: unknown,
    alea: Alea,
): Tour<EtatNuancier> {
    const type = lireChamp(coup, 'type');
    if (etat.phase === 'fini') {
        return { erreur: 'partie_terminee' };
    }
    const suivant = () =>
        etat.tour === etat.tours
            ? { ...etat, phase: 'fini' as const }
            : nouveauTour(etat, alea);
    if (joueur === ARBITRE) {
        if (type !== 'temps' || etat.phase === 'revelation') {
            return { erreur: 'coup_invalide' };
        }
        if (etat.phase === 'pose') {
            return { etat: finDeLaPose(etat) };
        }
        return { etat: etat.etape === 2 ? reveler(etat) : suivant() };
    }
    if (!attendus(etat).includes(joueur)) {
        return { erreur: 'pas_ton_tour' };
    }
    if (etat.phase === 'revelation') {
        return type === 'suite'
            ? { etat: suivant() }
            : { erreur: 'coup_invalide' };
    }
    return etat.phase === 'indice'
        ? donnerIndice(etat, coup)
        : poser(etat, joueur, coup);
}

function attendus(etat: EtatNuancier): string[] {
    if (etat.phase === 'indice') {
        return [etat.donneur];
    }
    if (etat.phase === 'pose') {
        return autres(etat).filter((joueur) => !etat.poses.includes(joueur));
    }
    return etat.phase === 'revelation' ? etat.ordre : [];
}

function echeance(etat: EtatNuancier): Echeance | null {
    if (etat.phase !== 'indice' && etat.phase !== 'pose') {
        return null;
    }
    return {
        cle: `${etat.phase}-${String(etat.tour)}-${String(etat.etape)}`,
        delaiMs:
            etat.phase === 'indice'
                ? DELAI_INDICE_NUANCIER_MS
                : (etat.regles.pose as number),
        joueur: ARBITRE,
        coup: { type: 'temps' },
    };
}

export const nuancier = definirJeu<EtatNuancier>({
    id: 'nuancier',
    nom: 'Nuancier',
    joueursMin: 3,
    joueursMax: 10,
    options: REGLAGES,
    prereglages: PREREGLAGES,
    creer: (joueurs, alea, reglages = lireReglages(REGLAGES, null)) =>
        nouveauTour(
            {
                regles: reglages,
                ordre: joueurs,
                phase: 'indice',
                tour: 0,
                tours:
                    joueurs.length *
                    (reglages.tours || (joueurs.length > 6 ? 1 : 2)),
                etape: 1,
                poses: [],
                donneur: '',
                options: [],
                cible: 0,
                indices: [],
                pions: {},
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
                      (etat.points[b] as number) - (etat.points[a] as number) ||
                      anciennete(etat, a) - anciennete(etat, b),
              )
            : null,
    vuePublique: (etat) => {
        const revele = etat.phase === 'revelation' || etat.phase === 'fini';
        return {
            phase: etat.phase,
            tour: etat.tour,
            tours: etat.tours,
            etape: etat.etape,
            donneur: etat.donneur,
            poses: etat.poses,
            indices: etat.indices,
            pions: etat.pions,
            cible: revele ? etat.cible : null,
            points: etat.points,
            gains: etat.gains,
        };
    },
    vuePrivee: (etat, joueur) =>
        joueur === etat.donneur
            ? {
                  options: etat.options,
                  cible: etat.indices.length > 0 ? etat.cible : null,
              }
            : { options: [], cible: null },
    coupAutomatique: (etat) => {
        return etat.phase === 'pose' ||
            (etat.phase === 'indice' && etat.etape === 2)
            ? { type: 'passer' }
            : null;
    },
    echeance,
    bilan: (etat) => ({
        ...bilanDePoints(etat.ordre, etat.points),
        departage: true,
    }),
});
