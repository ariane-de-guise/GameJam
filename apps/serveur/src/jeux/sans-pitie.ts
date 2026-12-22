import { melanger } from './cartes.ts';
import {
    type Alea,
    type Tour,
    bilanDePoints,
    definirJeu,
    lireChamp,
    type OptionJeu,
    type Prereglage,
    type Reglages,
    lireReglages,
} from './jeu.ts';

export const COULEURS_SP = ['azur', 'menthe', 'lavande', 'peche'] as const;
export const MAIN_DE_DEPART = 7;
export const LIMITE_DE_CARTES = 25;

export type CouleurSP = (typeof COULEURS_SP)[number];

export type Genre =
    | 'nombre'
    | 'passe'
    | 'inverse'
    | 'plus2'
    | 'plus4'
    | 'defausse'
    | 'passe_tous'
    | 'joker_inverse4'
    | 'joker6'
    | 'joker10'
    | 'joker_roulette';

export interface CarteSP {
    id: string;
    couleur: CouleurSP | null;
    genre: Genre;
    valeur: number;
}

export interface EvenementSP {
    joueur: string;
    action: 'joue' | 'pioche' | 'elimine' | 'roulette' | 'oubli';
    carte: CarteSP | null;
    nombre: number;
}

export const REGLAGES: OptionJeu[] = [
    {
        id: 'main',
        nom: 'Cartes au départ',
        choix: [
            { valeur: 5, nom: '5' },
            { valeur: 7, nom: '7' },
            { valeur: 10, nom: '10' },
        ],
        defaut: MAIN_DE_DEPART,
    },
    {
        id: 'limite',
        nom: 'Éliminé à',
        choix: [
            { valeur: 15, nom: '15 cartes' },
            { valeur: 25, nom: '25 cartes' },
            { valeur: 40, nom: '40 cartes' },
        ],
        defaut: LIMITE_DE_CARTES,
    },
    {
        id: 'manches',
        nom: 'Manches',
        choix: [
            { valeur: 1, nom: '1' },
            { valeur: 3, nom: '3' },
            { valeur: 5, nom: '5' },
        ],
        defaut: 1,
    },
];

export const PREREGLAGES: Prereglage[] = [
    {
        id: 'classique',
        nom: 'Classique',
        description: 'Une manche, 7 cartes, éliminé à 25.',
        reglages: { main: 7, limite: 25, manches: 1 },
    },
    {
        id: 'eclair',
        nom: 'Éclair',
        description: '5 cartes et la porte dès 15 cartes en main.',
        reglages: { main: 5, limite: 15, manches: 1 },
    },
    {
        id: 'tournoi',
        nom: 'Tournoi',
        description: 'Trois manches : le gagnant marque les cartes des autres.',
        reglages: { main: 7, limite: 25, manches: 3 },
    },
    {
        id: 'marathon',
        nom: 'Marathon',
        description: 'Cinq manches, 10 cartes, éliminé à 40.',
        reglages: { main: 10, limite: 40, manches: 5 },
    },
];

export interface EtatSP {
    regles: Reglages;
    ordre: string[];
    actifs: string[];
    mains: Record<string, CarteSP[]>;
    pioche: CarteSP[];
    defausse: CarteSP[];
    couleur: CouleurSP;
    sens: 1 | -1;
    tour: string;
    penalite: number;
    penaliteMin: number;
    roulette: string | null;
    oubli: string | null;
    elimines: string[];
    gagnant: string | null;
    ecartees: CarteSP[];
    manche: number;
    points: Record<string, number>;
    dernier: EvenementSP | null;
}

const PIOCHES: Partial<Record<Genre, number>> = {
    plus2: 2,
    plus4: 4,
    joker_inverse4: 4,
    joker6: 6,
    joker10: 10,
};

export function creerPaquetSP(): CarteSP[] {
    const cartes: CarteSP[] = [];
    const ajouter = (
        couleur: CouleurSP | null,
        genre: Genre,
        valeur: number,
        copies: number,
    ) => {
        for (let copie = 0; copie < copies; copie++) {
            cartes.push({
                id: `${couleur ?? 'joker'}-${genre}-${String(valeur)}-${String(copie)}`,
                couleur,
                genre,
                valeur,
            });
        }
    };
    for (const couleur of COULEURS_SP) {
        for (let valeur = 0; valeur <= 9; valeur++) {
            ajouter(couleur, 'nombre', valeur, 2);
        }
        ajouter(couleur, 'passe', 0, 3);
        ajouter(couleur, 'inverse', 0, 3);
        ajouter(couleur, 'plus2', 2, 3);
        ajouter(couleur, 'plus4', 4, 2);
        ajouter(couleur, 'defausse', 0, 3);
        ajouter(couleur, 'passe_tous', 0, 2);
    }
    ajouter(null, 'joker_inverse4', 4, 8);
    ajouter(null, 'joker6', 6, 4);
    ajouter(null, 'joker10', 10, 4);
    ajouter(null, 'joker_roulette', 0, 8);
    return cartes;
}

function mainDe(etat: EtatSP, joueur: string): CarteSP[] {
    return etat.mains[joueur] as CarteSP[];
}

function sommet(etat: EtatSP): CarteSP {
    return etat.defausse[etat.defausse.length - 1] as CarteSP;
}

export function estJouable(etat: EtatSP, carte: CarteSP): boolean {
    if (etat.penalite > 0) {
        return (PIOCHES[carte.genre] ?? 0) >= etat.penaliteMin;
    }
    const dessus = sommet(etat);
    return (
        carte.couleur === null ||
        carte.couleur === etat.couleur ||
        (carte.genre === dessus.genre &&
            (carte.genre !== 'nombre' || carte.valeur === dessus.valeur))
    );
}

function suivant(etat: EtatSP, depuis: string, pas = 1): string {
    const total = etat.ordre.length;
    let rang = etat.ordre.indexOf(depuis);
    let reste = pas;
    while (reste > 0) {
        rang = (rang + etat.sens + total) % total;
        if (etat.actifs.includes(etat.ordre[rang] as string)) {
            reste -= 1;
        }
    }
    return etat.ordre[rang] as string;
}

function couleurPreferee(main: CarteSP[]): CouleurSP {
    const compte = (couleur: CouleurSP) =>
        main.filter((carte) => carte.couleur === couleur).length;
    return [...COULEURS_SP].sort(
        (a, b) => compte(b) - compte(a),
    )[0] as CouleurSP;
}

function tirer(
    etat: EtatSP,
    joueur: string,
    alea: Alea,
    assez: (tirees: CarteSP[]) => boolean,
): { etat: EtatSP; tirees: CarteSP[] } {
    let pioche = etat.pioche;
    let defausse = etat.defausse;
    let ecartees = etat.ecartees;
    const tirees: CarteSP[] = [];
    while (!assez(tirees)) {
        if (pioche.length === 0) {
            if (defausse.length + ecartees.length <= 1) {
                break;
            }
            pioche = melanger([...defausse.slice(0, -1), ...ecartees], alea);
            defausse = defausse.slice(-1);
            ecartees = [];
        }
        tirees.push(pioche[0] as CarteSP);
        pioche = pioche.slice(1);
    }
    return {
        etat: {
            ...etat,
            pioche,
            defausse,
            ecartees,
            mains: {
                ...etat.mains,
                [joueur]: [...mainDe(etat, joueur), ...tirees],
            },
        },
        tirees,
    };
}

function rangsDeManche(etat: EtatSP): string[] {
    return [
        etat.gagnant as string,
        ...etat.actifs
            .filter((joueur) => joueur !== etat.gagnant)
            .sort((a, b) => mainDe(etat, a).length - mainDe(etat, b).length),
        ...[...etat.elimines].reverse(),
    ];
}

export const PRIME_PAR_ELIMINE = 250;

export function valeurDeCarte(carte: CarteSP): number {
    if (carte.genre === 'nombre') {
        return carte.valeur;
    }
    return carte.couleur === null ? 50 : 20;
}

function couronner(etat: EtatSP, gagnant: string): EtatSP {
    const butin =
        etat.actifs
            .filter((joueur) => joueur !== gagnant)
            .flatMap((joueur) => mainDe(etat, joueur))
            .reduce((somme, carte) => somme + valeurDeCarte(carte), 0) +
        etat.elimines.length * PRIME_PAR_ELIMINE;
    return {
        ...etat,
        gagnant,
        points: {
            ...etat.points,
            [gagnant]: (etat.points[gagnant] as number) + butin,
        },
    };
}

function estFinie(etat: EtatSP): boolean {
    return (
        etat.gagnant !== null && etat.manche >= (etat.regles.manches as number)
    );
}

function distribuer(
    joueurs: string[],
    premier: string,
    alea: Alea,
    reglages: Reglages,
): Omit<EtatSP, 'manche' | 'points'> {
    const paquet = melanger(creerPaquetSP(), alea);
    const mains: Record<string, CarteSP[]> = {};
    joueurs.forEach((joueur, rang) => {
        mains[joueur] = paquet.slice(
            rang * (reglages.main as number),
            (rang + 1) * (reglages.main as number),
        );
    });
    const reste = paquet.slice(joueurs.length * (reglages.main as number));
    const premiere = reste.find((carte) => carte.genre === 'nombre') as CarteSP;
    return {
        regles: reglages,
        ordre: joueurs,
        actifs: joueurs,
        mains,
        pioche: reste.filter((carte) => carte !== premiere),
        defausse: [premiere],
        couleur: premiere.couleur as CouleurSP,
        sens: 1,
        tour: premier,
        penalite: 0,
        penaliteMin: 0,
        roulette: null,
        oubli: null,
        elimines: [],
        gagnant: null,
        ecartees: [],
        dernier: null,
    };
}

function appliquerLimite(etat: EtatSP, joueur: string): EtatSP {
    const main = mainDe(etat, joueur);
    if (main.length < (etat.regles.limite as number)) {
        return etat;
    }
    const actifs = etat.actifs.filter((autre) => autre !== joueur);
    const elimine: EtatSP = {
        ...etat,
        actifs,
        elimines: [...etat.elimines, joueur],
        mains: { ...etat.mains, [joueur]: [] },
        ecartees: [...etat.ecartees, ...main],
        dernier: {
            joueur,
            action: 'elimine',
            carte: null,
            nombre: main.length,
        },
    };
    return actifs.length === 1
        ? couronner(elimine, actifs[0] as string)
        : elimine;
}

function choisirRoulette(
    etat: EtatSP,
    joueur: string,
    coup: unknown,
    alea: Alea,
): Tour<EtatSP> {
    if (etat.roulette !== joueur) {
        return { erreur: 'pas_ton_tour' };
    }
    const couleur = COULEURS_SP.find(
        (candidate) => candidate === lireChamp(coup, 'couleur'),
    );
    if (lireChamp(coup, 'type') !== 'couleur' || !couleur) {
        return { erreur: 'coup_invalide' };
    }
    const tirage = tirer(etat, joueur, alea, (tirees) =>
        tirees.some((carte) => carte.couleur === couleur),
    );
    const apres = appliquerLimite(
        {
            ...tirage.etat,
            couleur,
            roulette: null,
            dernier: {
                joueur,
                action: 'roulette',
                carte: null,
                nombre: tirage.tirees.length,
            },
        },
        joueur,
    );
    return { etat: { ...apres, tour: suivant(apres, joueur) } };
}

function piocher(etat: EtatSP, joueur: string, alea: Alea): Tour<EtatSP> {
    const penalite = etat.penalite;
    if (
        penalite === 0 &&
        mainDe(etat, joueur).some((carte) => estJouable(etat, carte))
    ) {
        return { erreur: 'coup_invalide' };
    }
    const tirage = tirer(etat, joueur, alea, (tirees) =>
        penalite > 0
            ? tirees.length >= penalite
            : tirees.some((carte) => estJouable(etat, carte)),
    );
    const apres = appliquerLimite(
        {
            ...tirage.etat,
            penalite: 0,
            penaliteMin: 0,
            dernier: {
                joueur,
                action: 'pioche',
                carte: null,
                nombre: tirage.tirees.length,
            },
        },
        joueur,
    );
    const peutJouer =
        penalite === 0 &&
        apres.actifs.includes(joueur) &&
        tirage.tirees.some((carte) => estJouable(etat, carte));
    return {
        etat: peutJouer ? apres : { ...apres, tour: suivant(apres, joueur) },
    };
}

function poser(etat: EtatSP, joueur: string, coup: unknown): Tour<EtatSP> {
    const main = mainDe(etat, joueur);
    const carte = main.find(
        (candidate) => candidate.id === lireChamp(coup, 'carte'),
    );
    if (!carte || !estJouable(etat, carte)) {
        return { erreur: 'coup_invalide' };
    }
    const choisie = COULEURS_SP.find(
        (candidate) => candidate === lireChamp(coup, 'couleur'),
    );
    const demandeCouleur =
        carte.couleur === null && carte.genre !== 'joker_roulette';
    if (demandeCouleur && !choisie) {
        return { erreur: 'coup_invalide' };
    }
    let reste = main.filter((autre) => autre !== carte);
    const cible = lireChamp(coup, 'cible');
    const echange =
        carte.genre === 'nombre' && carte.valeur === 7 && reste.length > 0;
    if (
        echange &&
        (typeof cible !== 'string' ||
            cible === joueur ||
            !etat.actifs.includes(cible))
    ) {
        return { erreur: 'coup_invalide' };
    }
    let defausse = [...etat.defausse, carte];
    if (carte.genre === 'defausse') {
        const jetees = reste.filter((autre) => autre.couleur === carte.couleur);
        reste = reste.filter((autre) => autre.couleur !== carte.couleur);
        defausse = [...etat.defausse, ...jetees, carte];
    }
    const sens: 1 | -1 =
        carte.genre === 'inverse' || carte.genre === 'joker_inverse4'
            ? etat.sens === 1
                ? -1
                : 1
            : etat.sens;
    const ajout = PIOCHES[carte.genre] ?? 0;
    let pose: EtatSP = {
        ...etat,
        mains: { ...etat.mains, [joueur]: reste },
        defausse,
        couleur:
            carte.couleur ??
            (demandeCouleur ? (choisie as CouleurSP) : etat.couleur),
        sens,
        penalite: etat.penalite + ajout,
        penaliteMin: ajout > 0 ? ajout : etat.penaliteMin,
        dernier: { joueur, action: 'joue', carte, nombre: 1 },
    };
    if (reste.length === 0) {
        return { etat: couronner(pose, joueur) };
    }
    if (echange) {
        pose = {
            ...pose,
            mains: {
                ...pose.mains,
                [joueur]: mainDe(pose, cible as string),
                [cible as string]: reste,
            },
        };
    }
    if (carte.genre === 'nombre' && carte.valeur === 0) {
        pose = {
            ...pose,
            mains: {
                ...pose.mains,
                ...Object.fromEntries(
                    pose.actifs.map((actif) => [
                        suivant(pose, actif),
                        mainDe(pose, actif),
                    ]),
                ),
            },
        };
    }
    if (carte.genre === 'joker_roulette') {
        const vise = suivant(pose, joueur);
        return { etat: { ...pose, roulette: vise, tour: vise } };
    }
    if (carte.genre === 'passe_tous') {
        return { etat: pose };
    }
    const pas =
        carte.genre === 'passe' ||
        ((carte.genre === 'inverse' || carte.genre === 'joker_inverse4') &&
            pose.actifs.length === 2)
            ? 2
            : 1;
    return { etat: { ...pose, tour: suivant(pose, joueur, pas) } };
}

function denoncer(
    etat: EtatSP,
    joueur: string,
    coup: unknown,
    alea: Alea,
): Tour<EtatSP> {
    const cible = etat.oubli;
    if (
        cible === null ||
        cible === joueur ||
        cible !== lireChamp(coup, 'cible') ||
        !etat.actifs.includes(joueur)
    ) {
        return { erreur: 'coup_invalide' };
    }
    const tirage = tirer(etat, cible, alea, (tirees) => tirees.length >= 2);
    const apres = appliquerLimite(
        {
            ...tirage.etat,
            oubli: null,
            dernier: {
                joueur: cible,
                action: 'oubli',
                carte: null,
                nombre: tirage.tirees.length,
            },
        },
        cible,
    );
    return {
        etat: apres.actifs.includes(apres.tour)
            ? apres
            : { ...apres, tour: suivant(apres, cible) },
    };
}

export const sansPitie = definirJeu<EtatSP>({
    id: 'sans-pitie',
    nom: 'Sans Pitié',
    joueursMin: 2,
    joueursMax: 6,
    options: REGLAGES,

    prereglages: PREREGLAGES,

    creer: (joueurs, alea, reglages = lireReglages(REGLAGES, null)) => ({
        ...distribuer(joueurs, joueurs[0] as string, alea, reglages),
        manche: 1,
        points: Object.fromEntries(joueurs.map((joueur) => [joueur, 0])),
    }),

    jouer: (etat, joueur, coup, alea) => {
        const type = lireChamp(coup, 'type');
        if (estFinie(etat)) {
            return { erreur: 'partie_terminee' };
        }
        if (etat.gagnant !== null) {
            return type === 'suite'
                ? {
                      etat: {
                          ...distribuer(
                              etat.ordre,
                              etat.gagnant,
                              alea,
                              etat.regles,
                          ),
                          manche: etat.manche + 1,
                          points: etat.points,
                      },
                  }
                : { erreur: 'coup_invalide' };
        }
        if (type === 'denoncer') {
            return denoncer(etat, joueur, coup, alea);
        }
        const sansOubli: EtatSP = { ...etat, oubli: null };
        if (etat.roulette !== null) {
            return choisirRoulette(sansOubli, joueur, coup, alea);
        }
        if (etat.tour !== joueur) {
            return { erreur: 'pas_ton_tour' };
        }
        if (type === 'piocher') {
            return piocher(sansOubli, joueur, alea);
        }
        if (type !== 'jouer') {
            return { erreur: 'coup_invalide' };
        }
        const tour = poser(sansOubli, joueur, coup);
        return 'erreur' in tour ||
            lireChamp(coup, 'annonce') === true ||
            mainDe(tour.etat, joueur).length !== 1
            ? tour
            : { etat: { ...tour.etat, oubli: joueur } };
    },

    attendus: (etat) => {
        if (etat.gagnant === null) {
            return [etat.tour];
        }
        return estFinie(etat) ? [] : etat.ordre;
    },

    classement: (etat) => {
        if (!estFinie(etat)) {
            return null;
        }
        const rangs = rangsDeManche(etat);
        return [...etat.ordre].sort(
            (a, b) =>
                (etat.points[b] as number) - (etat.points[a] as number) ||
                rangs.indexOf(a) - rangs.indexOf(b),
        );
    },

    vuePublique: (etat) => ({
        sommet: sommet(etat),
        couleur: etat.couleur,
        sens: etat.sens,
        tour: etat.tour,
        penalite: etat.penalite,
        roulette: etat.roulette,
        pioche: etat.pioche.length,
        tailles: Object.fromEntries(
            etat.ordre.map((joueur) => [joueur, mainDe(etat, joueur).length]),
        ),
        elimines: etat.elimines,
        limite: etat.regles.limite as number,
        manche: etat.manche,
        manches: etat.regles.manches as number,
        points: etat.points,
        gagnant: etat.gagnant,
        rangs: etat.gagnant === null ? null : rangsDeManche(etat),
        dernier: etat.dernier,
    }),

    vuePrivee: (etat, joueur) => {
        const main = etat.mains[joueur] ?? [];
        return {
            main,
            jouables:
                etat.roulette === null && etat.tour === joueur
                    ? main
                          .filter((carte) => estJouable(etat, carte))
                          .map((carte) => carte.id)
                    : [],
        };
    },

    coupAutomatique: (etat, joueur) => {
        if (etat.gagnant !== null) {
            return null;
        }
        const main = mainDe(etat, joueur);
        const couleur = couleurPreferee(main);
        if (etat.roulette !== null) {
            return { type: 'couleur', couleur };
        }
        const carte =
            etat.penalite > 0
                ? undefined
                : main.find((candidate) => estJouable(etat, candidate));
        return carte
            ? {
                  type: 'jouer',
                  carte: carte.id,
                  couleur,
                  cible: suivant(etat, joueur),
                  annonce: true,
              }
            : { type: 'piocher' };
    },

    bilan: (etat) => ({
        ...bilanDePoints(etat.ordre, etat.points),
        departage: true,
    }),
});
