import { cleDeMot } from './abece-choc.ts';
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
import { MOTS_A_DESSINER } from './mots-a-dessiner.ts';

export const DELAI_CHOIX_MS = 20_000;
export const DELAI_DESSIN_MS = 80_000;
export const TAILLE_TOILE = 1000;
export const POINTS_PAR_TRAIT = 200;
export const TRAITS_MAX = 250;
export const COULEURS = 8;
export const EPAISSEURS = 3;
export const POINTS_DU_DESSINATEUR = 30;
export const ESSAIS_AFFICHES = 6;
export const LETTRES_SANS_INDICE = 3;
export const ETAPES_AVEC_INDICES = [0, 0.5, 0.75, 1];
export const ETAPES_SANS_INDICE = [0, 1];

const LETTRE = /[\p{L}\p{N}]/gu;

export interface Trait {
    points: number[];
    couleur: number;
    epaisseur: number;
}

export const REGLAGES: OptionJeu[] = [
    {
        id: 'duree',
        nom: 'Temps pour dessiner',
        choix: [
            { valeur: 60000, nom: '60 s' },
            { valeur: 80000, nom: '80 s' },
            { valeur: 120000, nom: '120 s' },
        ],
        defaut: DELAI_DESSIN_MS,
    },
    {
        id: 'tours',
        nom: 'Dessins par joueur',
        choix: [
            { valeur: 0, nom: 'Selon la tablée' },
            { valeur: 1, nom: '1' },
            { valeur: 2, nom: '2' },
            { valeur: 3, nom: '3' },
        ],
        defaut: 0,
    },
    {
        id: 'indices',
        nom: 'Lettres dévoilées en cours de route',
        choix: [
            { valeur: 1, nom: 'Oui' },
            { valeur: 0, nom: 'Non' },
        ],
        defaut: 1,
    },
];

export const PREREGLAGES: Prereglage[] = [
    {
        id: 'classique',
        nom: 'Classique',
        description: '80 secondes par dessin, des lettres en indice.',
        reglages: { duree: 80000, tours: 0, indices: 1 },
    },
    {
        id: 'eclair',
        nom: 'Éclair',
        description: 'Un dessin chacun, une minute, pas une de plus.',
        reglages: { duree: 60000, tours: 1, indices: 1 },
    },
    {
        id: 'artistes',
        nom: 'Artistes',
        description: 'Deux minutes par dessin et aucun indice.',
        reglages: { duree: 120000, tours: 2, indices: 0 },
    },
    {
        id: 'marathon',
        nom: 'Marathon',
        description: 'Trois dessins chacun.',
        reglages: { duree: 80000, tours: 3, indices: 1 },
    },
];

export interface EtatGribouillis {
    regles: Reglages;
    ordre: string[];
    phase: 'choix' | 'dessin' | 'bilan' | 'fini';
    tour: number;
    tours: number;
    dessinateur: string;
    propositions: string[];
    dejaVus: string[];
    mot: string;
    devoilees: number[];
    traits: Trait[];
    trouves: string[];
    abandons: string[];
    essais: { joueur: string; mot: string }[];
    points: Record<string, number>;
    gains: Record<string, number>;
}

export function pointsDuRang(rang: number): number {
    return Math.max(40, 100 - rang * 20);
}

export function masquer(mot: string, devoilees: number[] = []): string {
    return mot.replace(LETTRE, (lettre, rang: number) =>
        devoilees.includes(rang) ? lettre : '_',
    );
}

function rangsDesLettres(mot: string): number[] {
    return [...mot.matchAll(LETTRE)].map((lettre) => lettre.index);
}

export function etapesDuDessin(mot: string): number[] {
    return rangsDesLettres(mot).length > LETTRES_SANS_INDICE
        ? ETAPES_AVEC_INDICES
        : ETAPES_SANS_INDICE;
}

function etapes(etat: EtatGribouillis): number[] {
    return etat.regles.indices === 0
        ? ETAPES_SANS_INDICE
        : etapesDuDessin(etat.mot);
}

function partDuTemps(etat: EtatGribouillis, etape: number): number {
    return (etat.regles.duree as number) * (etapes(etat)[etape] as number);
}

function resteApresMs(etat: EtatGribouillis): number {
    return etat.phase === 'dessin'
        ? (etat.regles.duree as number) -
              partDuTemps(etat, etat.devoilees.length + 1)
        : 0;
}

function devoiler(etat: EtatGribouillis, alea: Alea): EtatGribouillis {
    const cachees = rangsDesLettres(etat.mot).filter(
        (rang) => !etat.devoilees.includes(rang),
    );
    return {
        ...etat,
        devoilees: [
            ...etat.devoilees,
            cachees[alea.entier(cachees.length)] as number,
        ],
    };
}

function devineurs(etat: EtatGribouillis): string[] {
    return etat.ordre.filter((joueur) => joueur !== etat.dessinateur);
}

function proposer(etat: EtatGribouillis, alea: Alea): EtatGribouillis {
    const neufs = MOTS_A_DESSINER.filter((mot) => !etat.dejaVus.includes(mot));
    const propositions = melanger(neufs, alea).slice(0, 3);
    return {
        ...etat,
        phase: 'choix',
        tour: etat.tour + 1,
        dessinateur: etat.ordre[etat.tour % etat.ordre.length] as string,
        propositions,
        dejaVus: [...etat.dejaVus, ...propositions],
        mot: '',
        devoilees: [],
        traits: [],
        trouves: [],
        abandons: [],
        essais: [],
        gains: {},
    };
}

function conclure(etat: EtatGribouillis): EtatGribouillis {
    const gains = Object.fromEntries(etat.ordre.map((joueur) => [joueur, 0]));
    etat.trouves.forEach((joueur, rang) => {
        gains[joueur] = pointsDuRang(rang);
    });
    gains[etat.dessinateur] = etat.trouves.length * POINTS_DU_DESSINATEUR;
    return {
        ...etat,
        phase: 'bilan',
        gains,
        points: Object.fromEntries(
            etat.ordre.map((joueur) => [
                joueur,
                (etat.points[joueur] as number) + (gains[joueur] as number),
            ]),
        ),
    };
}

function siToutEstTrouve(etat: EtatGribouillis): EtatGribouillis {
    return devineurs(etat).every(
        (joueur) =>
            etat.trouves.includes(joueur) || etat.abandons.includes(joueur),
    )
        ? conclure(etat)
        : etat;
}

function lireTrait(coup: unknown): Trait | null {
    const points = lireChamp(coup, 'points');
    const couleur = lireChamp(coup, 'couleur');
    const epaisseur = lireChamp(coup, 'epaisseur');
    const entier = (valeur: unknown, max: number) =>
        Number.isInteger(valeur) &&
        (valeur as number) >= 0 &&
        (valeur as number) <= max;
    if (
        !Array.isArray(points) ||
        points.length < 2 ||
        points.length > POINTS_PAR_TRAIT ||
        points.length % 2 !== 0 ||
        !points.every((point) => entier(point, TAILLE_TOILE)) ||
        !entier(couleur, COULEURS - 1) ||
        !entier(epaisseur, EPAISSEURS - 1)
    ) {
        return null;
    }
    return {
        points: points as number[],
        couleur: couleur as number,
        epaisseur: epaisseur as number,
    };
}

function dessiner(etat: EtatGribouillis, coup: unknown): Tour<EtatGribouillis> {
    const type = lireChamp(coup, 'type');
    if (type === 'effacer') {
        return { etat: { ...etat, traits: [] } };
    }
    if (type === 'annuler') {
        return { etat: { ...etat, traits: etat.traits.slice(0, -1) } };
    }
    const trait = lireTrait(coup);
    if (type !== 'trait' || !trait) {
        return { erreur: 'coup_invalide' };
    }
    if (etat.traits.length === TRAITS_MAX) {
        return { erreur: 'dessin_plein' };
    }
    return { etat: { ...etat, traits: [...etat.traits, trait] } };
}

function deviner(
    etat: EtatGribouillis,
    joueur: string,
    coup: unknown,
): Tour<EtatGribouillis> {
    const type = lireChamp(coup, 'type');
    if (etat.trouves.includes(joueur) || etat.abandons.includes(joueur)) {
        return { erreur: 'pas_ton_tour' };
    }
    if (type === 'abandonner') {
        return {
            etat: siToutEstTrouve({
                ...etat,
                abandons: [...etat.abandons, joueur],
            }),
        };
    }
    const saisie = lireChamp(coup, 'mot');
    if (type !== 'deviner' || typeof saisie !== 'string') {
        return { erreur: 'coup_invalide' };
    }
    const mot = saisie.replace(/\s+/g, ' ').trim().slice(0, 40);
    if (mot === '') {
        return { erreur: 'coup_invalide' };
    }
    if (cleDeMot(mot) !== cleDeMot(etat.mot)) {
        return {
            etat: {
                ...etat,
                essais: [...etat.essais, { joueur, mot }].slice(
                    -ESSAIS_AFFICHES,
                ),
            },
        };
    }
    return {
        etat: siToutEstTrouve({
            ...etat,
            trouves: [...etat.trouves, joueur],
        }),
    };
}

function jouer(
    etat: EtatGribouillis,
    joueur: string,
    coup: unknown,
    alea: Alea,
): Tour<EtatGribouillis> {
    const type = lireChamp(coup, 'type');
    if (etat.phase === 'fini') {
        return { erreur: 'partie_terminee' };
    }
    if (joueur !== ARBITRE && !etat.ordre.includes(joueur)) {
        return { erreur: 'pas_ton_tour' };
    }
    if (etat.phase === 'bilan') {
        if (type !== 'suite') {
            return { erreur: 'coup_invalide' };
        }
        return {
            etat:
                etat.tour === etat.tours
                    ? { ...etat, phase: 'fini' }
                    : proposer(etat, alea),
        };
    }
    if (etat.phase === 'choix') {
        const rang =
            type === 'hasard'
                ? alea.entier(etat.propositions.length)
                : lireChamp(coup, 'mot');
        const mot =
            typeof rang === 'number' ? etat.propositions[rang] : undefined;
        if (joueur !== etat.dessinateur) {
            return { erreur: 'pas_ton_tour' };
        }
        if ((type !== 'choisir' && type !== 'hasard') || mot === undefined) {
            return { erreur: 'coup_invalide' };
        }
        return { etat: { ...etat, phase: 'dessin', mot } };
    }
    if (joueur === ARBITRE) {
        if (type !== 'temps') {
            return { erreur: 'coup_invalide' };
        }
        return {
            etat:
                etat.devoilees.length < etapes(etat).length - 2
                    ? devoiler(etat, alea)
                    : conclure(etat),
        };
    }
    return joueur === etat.dessinateur
        ? dessiner(etat, coup)
        : deviner(etat, joueur, coup);
}

function attendus(etat: EtatGribouillis): string[] {
    if (etat.phase === 'choix') {
        return [etat.dessinateur];
    }
    if (etat.phase === 'dessin') {
        return devineurs(etat).filter(
            (joueur) =>
                !etat.trouves.includes(joueur) &&
                !etat.abandons.includes(joueur),
        );
    }
    return etat.phase === 'bilan' ? etat.ordre : [];
}

function echeance(etat: EtatGribouillis): Echeance | null {
    const cle = `${etat.phase}-${String(etat.tour)}`;
    if (etat.phase === 'choix') {
        return {
            cle,
            delaiMs: DELAI_CHOIX_MS,
            joueur: etat.dessinateur,
            coup: { type: 'hasard' },
        };
    }
    if (etat.phase === 'dessin') {
        const etape = etat.devoilees.length;
        return {
            cle: `${cle}-${String(etape)}`,
            delaiMs: partDuTemps(etat, etape + 1) - partDuTemps(etat, etape),
            joueur: ARBITRE,
            coup: { type: 'temps' },
        };
    }
    return null;
}

export const gribouillis = definirJeu<EtatGribouillis>({
    id: 'gribouillis',
    nom: 'Gribouillis',
    joueursMin: 3,
    joueursMax: 8,
    options: REGLAGES,
    prereglages: PREREGLAGES,
    creer: (joueurs, alea, reglages = lireReglages(REGLAGES, null)) =>
        proposer(
            {
                regles: reglages,
                ordre: joueurs,
                phase: 'choix',
                tour: 0,
                tours:
                    joueurs.length *
                    (reglages.tours || (joueurs.length > 4 ? 1 : 2)),
                dessinateur: '',
                propositions: [],
                dejaVus: [],
                mot: '',
                devoilees: [],
                traits: [],
                trouves: [],
                abandons: [],
                essais: [],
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
        const revele = etat.phase === 'bilan' || etat.phase === 'fini';
        return {
            phase: etat.phase,
            tour: etat.tour,
            tours: etat.tours,
            dessinateur: etat.dessinateur,
            indice: masquer(etat.mot, etat.devoilees),
            resteApresMs: resteApresMs(etat),
            mot: revele ? etat.mot : null,
            traits: etat.traits,
            trouves: etat.trouves,
            essais: etat.essais,
            points: etat.points,
            gains: etat.gains,
        };
    },
    vuePrivee: (etat, joueur) =>
        joueur === etat.dessinateur
            ? { mot: etat.mot, propositions: etat.propositions }
            : { mot: null, propositions: [] },
    coupAutomatique: (etat) => {
        if (etat.phase === 'choix') {
            return { type: 'hasard' };
        }
        return etat.phase === 'dessin' ? { type: 'abandonner' } : null;
    },
    echeance,
    bilan: (etat) => bilanDePoints(etat.ordre, etat.points),
});
