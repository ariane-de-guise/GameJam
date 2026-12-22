import {
    type Couleur,
    creerPaquet,
    lireIdentifiants,
    melanger,
} from './cartes.ts';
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

export const MANCHES = 3;
export const FORCE_DU_DEUX = 15;
export const FORCE_DU_JOKER = 16;
export const JOKERS = 2;

export interface CarteTrou {
    id: string;
    valeur: number;
    couleur: Couleur | null;
}

export interface Pose {
    force: number;
    taille: number;
}

export interface Pli extends Pose {
    cartes: CarteTrou[];
    par: string;
}

export interface Don {
    de: string;
    vers: string;
    nombre: number;
}

export interface Evenement {
    joueur: string;
    action: 'joue' | 'passe' | 'donne';
}

export const REGLAGES: OptionJeu[] = [
    {
        id: 'manches',
        nom: 'Manches',
        choix: [
            { valeur: 1, nom: '1' },
            { valeur: 3, nom: '3' },
            { valeur: 5, nom: '5' },
        ],
        defaut: MANCHES,
    },
];

export const PREREGLAGES: Prereglage[] = [
    {
        id: 'classique',
        nom: 'Classique',
        description: 'Trois manches, un point par joueur battu.',
        reglages: { manches: 3 },
    },
    {
        id: 'eclair',
        nom: 'Éclair',
        description: 'Une seule manche : président ou rien.',
        reglages: { manches: 1 },
    },
    {
        id: 'mandat',
        nom: 'Long mandat',
        description: 'Cinq manches pour renverser le président.',
        reglages: { manches: 5 },
    },
];

export interface EtatTrou {
    regles: Reglages;
    ordre: string[];
    table: string[];
    mains: Record<string, CarteTrou[]>;
    manche: number;
    phase: 'echange' | 'jeu' | 'fini';
    pli: Pli | null;
    passes: string[];
    aJouer: string[];
    tour: string;
    sortis: string[];
    rangs: string[];
    points: Record<string, number>;
    dons: Don[];
    dernier: Evenement | null;
}

export function creerPaquetTrou(): CarteTrou[] {
    return [
        ...creerPaquet(),
        ...Array.from({ length: JOKERS }, (_, rang) => ({
            id: `J${String(rang + 1)}`,
            valeur: 0,
            couleur: null,
        })),
    ];
}

export function force(carte: CarteTrou): number {
    if (carte.couleur === null) {
        return FORCE_DU_JOKER;
    }
    if (carte.valeur === 2) {
        return FORCE_DU_DEUX;
    }
    return carte.valeur === 1 ? 14 : carte.valeur;
}

export function lirePose(cartes: CarteTrou[], voulue?: number): Pose | null {
    const premiere = cartes[0];
    if (!premiere) {
        return null;
    }
    const puissance = force(premiere);
    if (cartes.some((carte) => force(carte) !== puissance)) {
        return null;
    }
    if (puissance === FORCE_DU_JOKER) {
        return cartes.length === 1 ? { force: puissance, taille: 1 } : null;
    }
    return {
        force: puissance,
        taille:
            puissance === FORCE_DU_DEUX && cartes.length + 1 === voulue
                ? voulue
                : cartes.length,
    };
}

function trier(main: CarteTrou[]): CarteTrou[] {
    return [...main].sort(
        (a, b) => force(a) - force(b) || a.id.localeCompare(b.id),
    );
}

function mainDe(etat: EtatTrou, joueur: string): CarteTrou[] {
    return etat.mains[joueur] as CarteTrou[];
}

function apres(table: string[], joueur: string): string[] {
    const rang = table.indexOf(joueur);
    return [...table.slice(rang + 1), ...table.slice(0, rang)];
}

function actifsApres(etat: EtatTrou, joueur: string): string[] {
    return apres(etat.table, joueur).filter(
        (autre) => mainDe(etat, autre).length > 0,
    );
}

function tributs(rangs: string[]): Don[] {
    const dernier = rangs.length - 1;
    const tribut = (de: number, vers: number, nombre: number): Don => ({
        de: rangs[de] as string,
        vers: rangs[vers] as string,
        nombre,
    });
    if (rangs.length < 2) {
        return [];
    }
    return rangs.length < 4
        ? [tribut(dernier, 0, 2)]
        : [tribut(dernier, 0, 2), tribut(dernier - 1, 1, 1)];
}

function debuterManche(
    base: Pick<EtatTrou, 'regles' | 'ordre' | 'manche' | 'rangs' | 'points'>,
    alea: Alea,
): EtatTrou {
    const paquet = melanger(creerPaquetTrou(), alea);
    const mains: Record<string, CarteTrou[]> = Object.fromEntries(
        base.ordre.map((joueur) => [joueur, [] as CarteTrou[]]),
    );
    paquet.forEach((carte, rang) => {
        const joueur = base.ordre[rang % base.ordre.length] as string;
        (mains[joueur] as CarteTrou[]).push(carte);
    });
    const dons: Don[] = [];
    for (const tribut of tributs(base.rangs)) {
        const donneur = trier(mains[tribut.de] as CarteTrou[]);
        const offertes = donneur.splice(-tribut.nombre);
        mains[tribut.de] = donneur;
        mains[tribut.vers] = [
            ...(mains[tribut.vers] as CarteTrou[]),
            ...offertes,
        ];
        dons.push({ de: tribut.vers, vers: tribut.de, nombre: tribut.nombre });
    }
    for (const joueur of base.ordre) {
        mains[joueur] = trier(mains[joueur] as CarteTrou[]);
    }
    const table = [...base.rangs].reverse();
    return {
        ...base,
        table,
        mains,
        phase: dons.length > 0 ? 'echange' : 'jeu',
        pli: null,
        passes: [],
        aJouer: [],
        tour: table[0] as string,
        sortis: [],
        dons,
        dernier: null,
    };
}

function finirManche(etat: EtatTrou, alea: Alea): EtatTrou {
    const restant = etat.ordre.filter(
        (joueur) => mainDe(etat, joueur).length > 0,
    );
    if (restant.length > 1) {
        return etat;
    }
    const rangs = [...etat.sortis, ...restant];
    const points = Object.fromEntries(
        etat.ordre.map((joueur) => [
            joueur,
            (etat.points[joueur] as number) +
                rangs.length -
                1 -
                rangs.indexOf(joueur),
        ]),
    );
    if (etat.manche === (etat.regles.manches as number)) {
        return {
            ...etat,
            phase: 'fini',
            rangs,
            points,
            pli: null,
            passes: [],
            aJouer: [],
        };
    }
    return {
        ...debuterManche(
            {
                regles: etat.regles,
                ordre: etat.ordre,
                manche: etat.manche + 1,
                rangs,
                points,
            },
            alea,
        ),
        dernier: etat.dernier,
    };
}

function cloreLeTour(etat: EtatTrou): EtatTrou {
    const { par } = etat.pli as Pli;
    return {
        ...etat,
        pli: null,
        passes: [],
        aJouer: [],
        tour:
            mainDe(etat, par).length > 0
                ? par
                : (actifsApres(etat, par)[0] as string),
    };
}

function avancer(etat: EtatTrou): EtatTrou {
    const [suivant, ...aJouer] = etat.aJouer;
    return suivant === undefined
        ? cloreLeTour(etat)
        : { ...etat, tour: suivant, aJouer };
}

function donner(etat: EtatTrou, joueur: string, coup: unknown): Tour<EtatTrou> {
    const don = etat.dons.find((candidat) => candidat.de === joueur);
    if (!don) {
        return { erreur: 'pas_ton_tour' };
    }
    const choisies = lireIdentifiants(lireChamp(coup, 'cartes'));
    const main = mainDe(etat, joueur);
    if (
        lireChamp(coup, 'type') !== 'donner' ||
        choisies?.length !== don.nombre ||
        !choisies.every((id) => main.some((carte) => carte.id === id))
    ) {
        return { erreur: 'coup_invalide' };
    }
    const offertes = main.filter((carte) => choisies.includes(carte.id));
    const dons = etat.dons.filter((autre) => autre !== don);
    return {
        etat: {
            ...etat,
            mains: {
                ...etat.mains,
                [joueur]: main.filter((carte) => !choisies.includes(carte.id)),
                [don.vers]: trier([...mainDe(etat, don.vers), ...offertes]),
            },
            dons,
            phase: dons.length > 0 ? 'echange' : 'jeu',
            dernier: { joueur, action: 'donne' },
        },
    };
}

function poser(
    etat: EtatTrou,
    joueur: string,
    coup: unknown,
    alea: Alea,
): Tour<EtatTrou> {
    const choisies = lireIdentifiants(lireChamp(coup, 'cartes')) ?? [];
    const main = mainDe(etat, joueur);
    const cartes = main.filter((carte) => choisies.includes(carte.id));
    const pose =
        cartes.length === choisies.length
            ? lirePose(cartes, etat.pli?.taille)
            : null;
    if (!pose) {
        return { erreur: 'coup_invalide' };
    }
    const joker = pose.force === FORCE_DU_JOKER;
    if (
        etat.pli !== null &&
        !joker &&
        (pose.taille !== etat.pli.taille || pose.force <= etat.pli.force)
    ) {
        return { erreur: 'coup_invalide' };
    }
    const reste = main.filter((carte) => !choisies.includes(carte.id));
    const pose_: EtatTrou = {
        ...etat,
        mains: { ...etat.mains, [joueur]: reste },
        pli: { cartes, ...pose, par: joueur },
        aJouer: etat.pli === null ? actifsApres(etat, joueur) : etat.aJouer,
        sortis: reste.length === 0 ? [...etat.sortis, joueur] : etat.sortis,
        dernier: { joueur, action: 'joue' },
    };
    return {
        etat: finirManche(joker ? cloreLeTour(pose_) : avancer(pose_), alea),
    };
}

export const trouDeCul = definirJeu<EtatTrou>({
    id: 'trou-de-cul',
    nom: "Le Trou d'cul",
    joueursMin: 3,
    joueursMax: 5,
    options: REGLAGES,
    prereglages: PREREGLAGES,

    creer: (joueurs, alea, reglages = lireReglages(REGLAGES, null)) =>
        debuterManche(
            {
                regles: reglages,
                ordre: joueurs,
                manche: 1,
                rangs: melanger(joueurs, alea),
                points: Object.fromEntries(
                    joueurs.map((joueur) => [joueur, 0]),
                ),
            },
            alea,
        ),

    jouer: (etat, joueur, coup, alea) => {
        if (etat.phase === 'fini') {
            return { erreur: 'partie_terminee' };
        }
        if (etat.phase === 'echange') {
            return donner(etat, joueur, coup);
        }
        if (etat.tour !== joueur) {
            return { erreur: 'pas_ton_tour' };
        }
        const type = lireChamp(coup, 'type');
        if (type === 'jouer') {
            return poser(etat, joueur, coup, alea);
        }
        if (type !== 'passer' || etat.pli === null) {
            return { erreur: 'coup_invalide' };
        }
        return {
            etat: avancer({
                ...etat,
                passes: [...etat.passes, joueur],
                dernier: { joueur, action: 'passe' },
            }),
        };
    },

    attendus: (etat) => {
        if (etat.phase === 'fini') {
            return [];
        }
        return etat.phase === 'echange'
            ? etat.dons.map((don) => don.de)
            : [etat.tour];
    },

    classement: (etat) =>
        etat.phase === 'fini'
            ? [...etat.ordre].sort(
                  (a, b) =>
                      (etat.points[b] as number) - (etat.points[a] as number) ||
                      etat.rangs.indexOf(a) - etat.rangs.indexOf(b),
              )
            : null,

    vuePublique: (etat) => ({
        manche: etat.manche,
        manches: etat.regles.manches as number,
        phase: etat.phase,
        table: etat.table,
        pli: etat.pli,
        passes: etat.passes,
        aJouer: etat.aJouer,
        tour: etat.tour,
        sortis: etat.sortis,
        rangs: etat.rangs,
        points: etat.points,
        tailles: Object.fromEntries(
            etat.ordre.map((joueur) => [joueur, mainDe(etat, joueur).length]),
        ),
        dons: etat.dons,
        dernier: etat.dernier,
    }),

    vuePrivee: (etat, joueur) => ({
        main: etat.mains[joueur] ?? [],
    }),

    coupAutomatique: (etat, joueur) => {
        const main = mainDe(etat, joueur);
        const don = etat.dons.find((candidat) => candidat.de === joueur);
        if (etat.phase === 'echange') {
            return {
                type: 'donner',
                cartes: main.slice(0, don?.nombre).map((carte) => carte.id),
            };
        }
        return etat.pli === null
            ? { type: 'jouer', cartes: [main[0]?.id] }
            : { type: 'passer' };
    },
    bilan: (etat) => ({
        ...bilanDePoints(etat.ordre, etat.points),
        departage: true,
    }),
});
