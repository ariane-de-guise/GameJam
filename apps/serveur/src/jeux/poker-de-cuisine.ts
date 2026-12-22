import { type Carte, COULEURS, creerPaquet, melanger } from './cartes.ts';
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

export const JETONS_DEPART = 1000;
export const PETITE_BLINDE = 10;
export const MAINS_PAR_NIVEAU = 5;

export interface EvenementPoker {
    joueur: string;
    action: 'se_couche' | 'parole' | 'suit' | 'relance' | 'tapis';
}

export interface ResultatMain {
    gains: Record<string, number>;
    montrees: Record<string, { cartes: Carte[]; categorie: number }>;
}

export const REGLAGES: OptionJeu[] = [
    {
        id: 'jetons',
        nom: 'Jetons au départ',
        choix: [
            { valeur: 500, nom: '500' },
            { valeur: 1000, nom: '1000' },
            { valeur: 2000, nom: '2000' },
        ],
        defaut: JETONS_DEPART,
    },
    {
        id: 'niveau',
        nom: 'Les blindes doublent toutes les',
        choix: [
            { valeur: 3, nom: '3 mains' },
            { valeur: 5, nom: '5 mains' },
            { valeur: 10, nom: '10 mains' },
        ],
        defaut: MAINS_PAR_NIVEAU,
    },
];

export const PREREGLAGES: Prereglage[] = [
    {
        id: 'classique',
        nom: 'Classique',
        description: '1000 jetons, blindes doublées toutes les 5 mains.',
        reglages: { jetons: 1000, niveau: 5 },
    },
    {
        id: 'turbo',
        nom: 'Turbo',
        description:
            '500 jetons et des blindes qui doublent toutes les 3 mains.',
        reglages: { jetons: 500, niveau: 3 },
    },
    {
        id: 'marathon',
        nom: 'Marathon',
        description: '2000 jetons, blindes doublées toutes les 10 mains.',
        reglages: { jetons: 2000, niveau: 10 },
    },
];

export interface EtatPoker {
    regles: Reglages;
    ordre: string[];
    jetons: Record<string, number>;
    elimines: string[];
    donneur: string;
    siege: string;
    grosse: string | null;
    main: number;
    pioche: Carte[];
    communes: Carte[];
    mains: Record<string, Carte[]>;
    mises: Record<string, number>;
    engages: Record<string, number>;
    couches: string[];
    ontParle: string[];
    faces: Record<string, number>;
    tour: string;
    phase: 'encheres' | 'abattage' | 'fini';
    miseCourante: number;
    relanceMin: number;
    resultat: ResultatMain | null;
    dernier: EvenementPoker | null;
}

function hauteur(carte: Carte): number {
    return carte.valeur === 1 ? 14 : carte.valeur;
}

function sommetDeSuite(hauteurs: number[]): number {
    const presentes = new Set(hauteurs);
    if (presentes.has(14)) {
        presentes.add(1);
    }
    for (let sommet = 14; sommet >= 5; sommet--) {
        if ([0, 1, 2, 3, 4].every((ecart) => presentes.has(sommet - ecart))) {
            return sommet;
        }
    }
    return 0;
}

export function evaluer(cartes: Carte[]): number[] {
    const hauteurs = cartes.map(hauteur).sort((a, b) => b - a);
    const couleur = COULEURS.find(
        (candidate) =>
            cartes.filter((carte) => carte.couleur === candidate).length >= 5,
    );
    const assorties = cartes
        .filter((carte) => carte.couleur === couleur)
        .map(hauteur)
        .sort((a, b) => b - a);
    const quinte = sommetDeSuite(assorties);
    if (quinte) {
        return [8, quinte];
    }
    const distinctes = [...new Set(hauteurs)];
    const parNombre = (nombre: number) =>
        distinctes.filter(
            (valeur) =>
                hauteurs.filter((autre) => autre === valeur).length === nombre,
        );
    const restes = (exclues: number[], nombre: number) =>
        hauteurs.filter((valeur) => !exclues.includes(valeur)).slice(0, nombre);
    const [carre] = parNombre(4);
    const [brelan, ...autresBrelans] = parNombre(3);
    const paires = parNombre(2);
    if (carre) {
        return [7, carre, ...restes([carre], 1)];
    }
    const [complement] = [...autresBrelans, ...paires].sort((a, b) => b - a);
    if (brelan && complement) {
        return [6, brelan, complement];
    }
    if (assorties.length > 0) {
        return [5, ...assorties.slice(0, 5)];
    }
    const suite = sommetDeSuite(hauteurs);
    if (suite) {
        return [4, suite];
    }
    if (brelan) {
        return [3, brelan, ...restes([brelan], 2)];
    }
    const [haute, basse] = paires;
    if (haute && basse) {
        return [2, haute, basse, ...restes([haute, basse], 1)];
    }
    if (haute) {
        return [1, haute, ...restes([haute], 3)];
    }
    return [0, ...hauteurs.slice(0, 5)];
}

export function comparer(a: number[], b: number[]): number {
    for (let rang = 0; rang < a.length; rang++) {
        const ecart = (a[rang] as number) - (b[rang] as number);
        if (ecart !== 0) {
            return ecart;
        }
    }
    return 0;
}

export function blindes(
    main: number,
    niveau = MAINS_PAR_NIVEAU,
): { petite: number; grosse: number } {
    const petite = PETITE_BLINDE * 2 ** Math.floor((main - 1) / niveau);
    return { petite, grosse: petite * 2 };
}

function de(table: Record<string, number>, joueur: string): number {
    return table[joueur] as number;
}

function enLice(
    etat: Pick<EtatPoker, 'regles' | 'ordre' | 'elimines'>,
): string[] {
    return etat.ordre.filter((joueur) => !etat.elimines.includes(joueur));
}

function actifs(etat: EtatPoker): string[] {
    return enLice(etat).filter((joueur) => !etat.couches.includes(joueur));
}

function suivant(ordre: string[], parmi: string[], depuis: string): string {
    const rang = ordre.indexOf(depuis);
    return [...ordre.slice(rang + 1), ...ordre.slice(0, rang + 1)].find(
        (joueur) => parmi.includes(joueur),
    ) as string;
}

function conclure(etat: EtatPoker): EtatPoker {
    const vivants = enLice(etat);
    const restants = actifs(etat);
    const forces = Object.fromEntries(
        restants.map((joueur) => [
            joueur,
            evaluer([...(etat.mains[joueur] as Carte[]), ...etat.communes]),
        ]),
    );
    const recus = Object.fromEntries(vivants.map((joueur) => [joueur, 0]));
    const paliers = [
        ...new Set(vivants.map((joueur) => de(etat.engages, joueur))),
    ]
        .filter((palier) => palier > 0)
        .sort((a, b) => a - b);
    let precedent = 0;
    for (const palier of paliers) {
        const atteint = (joueur: string) => de(etat.engages, joueur) >= palier;
        const montant = (palier - precedent) * vivants.filter(atteint).length;
        const eligibles = restants.filter(atteint);
        const meilleurs = eligibles.filter((joueur) =>
            eligibles.every(
                (autre) =>
                    comparer(
                        forces[joueur] as number[],
                        forces[autre] as number[],
                    ) >= 0,
            ),
        );
        const part = Math.floor(montant / meilleurs.length);
        for (const joueur of meilleurs) {
            recus[joueur] = de(recus, joueur) + part;
        }
        const premier = suivant(etat.ordre, meilleurs, etat.donneur);
        recus[premier] = de(recus, premier) + montant - part * meilleurs.length;
        precedent = palier;
    }
    const jetons = { ...etat.jetons };
    const gains: Record<string, number> = {};
    for (const joueur of vivants) {
        jetons[joueur] = de(jetons, joueur) + de(recus, joueur);
        gains[joueur] = de(recus, joueur) - de(etat.engages, joueur);
    }
    const sortis = vivants
        .filter((joueur) => jetons[joueur] === 0)
        .sort((a, b) => de(etat.engages, a) - de(etat.engages, b));
    const elimines = [...etat.elimines, ...sortis];
    const zeros = Object.fromEntries(vivants.map((joueur) => [joueur, 0]));
    return {
        ...etat,
        jetons,
        elimines,
        mises: zeros,
        engages: zeros,
        miseCourante: 0,
        phase: 'abattage',
        resultat: {
            gains,
            montrees:
                restants.length > 1
                    ? Object.fromEntries(
                          restants.map((joueur) => [
                              joueur,
                              {
                                  cartes: etat.mains[joueur] as Carte[],
                                  categorie: (
                                      forces[joueur] as number[]
                                  )[0] as number,
                              },
                          ]),
                      )
                    : {},
        },
    };
}

function poursuivre(etat: EtatPoker, depuis: string): EtatPoker {
    const restants = actifs(etat);
    if (restants.length === 1) {
        return conclure(etat);
    }
    const capables = restants.filter((joueur) => de(etat.jetons, joueur) > 0);
    const aParler = capables.filter(
        (joueur) =>
            de(etat.mises, joueur) < etat.miseCourante ||
            (capables.length > 1 && !etat.ontParle.includes(joueur)),
    );
    if (aParler.length > 0) {
        return { ...etat, tour: suivant(etat.ordre, aParler, depuis) };
    }
    if (etat.communes.length === 5) {
        return conclure(etat);
    }
    const nombre = etat.communes.length === 0 ? 3 : 1;
    return poursuivre(
        {
            ...etat,
            communes: [...etat.communes, ...etat.pioche.slice(0, nombre)],
            pioche: etat.pioche.slice(nombre),
            mises: Object.fromEntries(
                enLice(etat).map((joueur) => [joueur, 0]),
            ),
            miseCourante: 0,
            relanceMin: blindes(etat.main, etat.regles.niveau as number).grosse,
            ontParle: [],
            faces: {},
        },
        etat.donneur,
    );
}

function placer(
    base: Pick<EtatPoker, 'ordre' | 'donneur' | 'siege' | 'grosse'>,
    vivants: string[],
): { donneur: string; siege: string; gros: string } {
    if (base.grosse === null) {
        const siege =
            vivants.length === 2
                ? base.donneur
                : suivant(base.ordre, vivants, base.donneur);
        return {
            donneur: base.donneur,
            siege,
            gros: suivant(base.ordre, vivants, siege),
        };
    }
    const gros = suivant(base.ordre, vivants, base.grosse);
    if (vivants.length === 2) {
        const siege = suivant(base.ordre, vivants, gros);
        return { donneur: siege, siege, gros };
    }
    return { donneur: base.siege, siege: base.grosse, gros };
}

function donner(
    base: Pick<
        EtatPoker,
        | 'regles'
        | 'ordre'
        | 'jetons'
        | 'elimines'
        | 'donneur'
        | 'siege'
        | 'grosse'
        | 'main'
    >,
    alea: Alea,
): EtatPoker {
    const vivants = enLice(base);
    const paquet = melanger(creerPaquet(), alea);
    const { petite, grosse } = blindes(base.main, base.regles.niveau as number);
    const { donneur, siege, gros } = placer(base, vivants);
    const jetons = { ...base.jetons };
    const mises = Object.fromEntries(vivants.map((joueur) => [joueur, 0]));
    for (const [joueur, blinde] of [
        ...(vivants.includes(siege) ? ([[siege, petite]] as const) : []),
        [gros, grosse],
    ] as const) {
        const mise = Math.min(blinde, de(jetons, joueur));
        mises[joueur] = mise;
        jetons[joueur] = de(jetons, joueur) - mise;
    }
    return poursuivre(
        {
            ...base,
            donneur,
            siege,
            grosse: gros,
            jetons,
            pioche: paquet.slice(vivants.length * 2),
            communes: [],
            mains: Object.fromEntries(
                vivants.map((joueur, rang) => [
                    joueur,
                    paquet.slice(rang * 2, rang * 2 + 2),
                ]),
            ),
            mises,
            engages: { ...mises },
            couches: [],
            ontParle: [],
            faces: {},
            tour: gros,
            phase: 'encheres',
            miseCourante: grosse,
            relanceMin: grosse,
            resultat: null,
            dernier: null,
        },
        gros,
    );
}

function payer(
    etat: EtatPoker,
    joueur: string,
    montant: number,
    action: EvenementPoker['action'],
): EtatPoker {
    return {
        ...etat,
        jetons: { ...etat.jetons, [joueur]: de(etat.jetons, joueur) - montant },
        mises: { ...etat.mises, [joueur]: de(etat.mises, joueur) + montant },
        engages: {
            ...etat.engages,
            [joueur]: de(etat.engages, joueur) + montant,
        },
        ontParle: [...etat.ontParle, joueur],
        faces: { ...etat.faces, [joueur]: etat.miseCourante },
        dernier: { joueur, action },
    };
}

function estFerme(etat: EtatPoker, joueur: string): boolean {
    const vue = etat.faces[joueur];
    return vue !== undefined && etat.miseCourante - vue < etat.relanceMin;
}

function encherir(
    etat: EtatPoker,
    joueur: string,
    coup: unknown,
): Tour<EtatPoker> {
    const type = lireChamp(coup, 'type');
    const pile = de(etat.jetons, joueur);
    const mise = de(etat.mises, joueur);
    const aSuivre = etat.miseCourante - mise;
    if (type === 'coucher') {
        return {
            etat: poursuivre(
                {
                    ...etat,
                    couches: [...etat.couches, joueur],
                    dernier: { joueur, action: 'se_couche' },
                },
                joueur,
            ),
        };
    }
    if (type === 'suivre') {
        const montant = Math.min(aSuivre, pile);
        let action: EvenementPoker['action'] = 'suit';
        if (aSuivre === 0) {
            action = 'parole';
        } else if (montant === pile) {
            action = 'tapis';
        }
        return {
            etat: poursuivre(payer(etat, joueur, montant, action), joueur),
        };
    }
    if (type !== 'relancer') {
        return { erreur: 'coup_invalide' };
    }
    const total = lireChamp(coup, 'montant');
    const maximum = mise + pile;
    if (
        typeof total !== 'number' ||
        !Number.isInteger(total) ||
        total > maximum ||
        total <= etat.miseCourante ||
        estFerme(etat, joueur) ||
        (total < etat.miseCourante + etat.relanceMin && total !== maximum)
    ) {
        return { erreur: 'relance_invalide' };
    }
    const paye = payer(
        etat,
        joueur,
        total - mise,
        total === maximum ? 'tapis' : 'relance',
    );
    return {
        etat: poursuivre(
            {
                ...paye,
                relanceMin: Math.max(
                    etat.relanceMin,
                    total - etat.miseCourante,
                ),
                miseCourante: total,
                ontParle: [joueur],
                faces: { ...paye.faces, [joueur]: total },
            },
            joueur,
        ),
    };
}

function jouer(
    etat: EtatPoker,
    joueur: string,
    coup: unknown,
    alea: Alea,
): Tour<EtatPoker> {
    if (etat.phase === 'fini') {
        return { erreur: 'partie_terminee' };
    }
    if (etat.phase === 'abattage') {
        const vivants = enLice(etat);
        if (!vivants.includes(joueur)) {
            return { erreur: 'pas_ton_tour' };
        }
        if (lireChamp(coup, 'type') !== 'suite') {
            return { erreur: 'coup_invalide' };
        }
        if (vivants.length === 1) {
            return { etat: { ...etat, phase: 'fini' } };
        }
        return {
            etat: donner(
                {
                    regles: etat.regles,
                    ordre: etat.ordre,
                    jetons: etat.jetons,
                    elimines: etat.elimines,
                    donneur: etat.donneur,
                    siege: etat.siege,
                    grosse: etat.grosse,
                    main: etat.main + 1,
                },
                alea,
            ),
        };
    }
    if (etat.tour !== joueur) {
        return { erreur: 'pas_ton_tour' };
    }
    return encherir(etat, joueur, coup);
}

function attendus(etat: EtatPoker): string[] {
    if (etat.phase === 'fini') {
        return [];
    }
    return etat.phase === 'abattage' ? enLice(etat) : [etat.tour];
}

export const pokerDeCuisine = definirJeu<EtatPoker>({
    id: 'poker-de-cuisine',
    nom: 'Poker de Cuisine',
    joueursMin: 2,
    joueursMax: 8,
    options: REGLAGES,
    prereglages: PREREGLAGES,
    creer: (joueurs, alea, reglages = lireReglages(REGLAGES, null)) =>
        donner(
            {
                regles: reglages,
                ordre: joueurs,
                jetons: Object.fromEntries(
                    joueurs.map((joueur) => [
                        joueur,
                        reglages.jetons as number,
                    ]),
                ),
                elimines: [],
                donneur: joueurs[0] as string,
                siege: joueurs[0] as string,
                grosse: null,
                main: 1,
            },
            alea,
        ),
    jouer,
    attendus,
    classement: (etat) =>
        etat.phase === 'fini'
            ? [...enLice(etat), ...[...etat.elimines].reverse()]
            : null,
    vuePublique: (etat) => ({
        phase: etat.phase,
        main: etat.main,
        blindes: blindes(etat.main, etat.regles.niveau as number),
        donneur: etat.donneur,
        tour: etat.tour,
        communes: etat.communes,
        pot: Object.values(etat.engages).reduce(
            (somme, mise) => somme + mise,
            0,
        ),
        mises: etat.mises,
        jetons: etat.jetons,
        couches: etat.couches,
        elimines: etat.elimines,
        miseCourante: etat.miseCourante,
        resultat: etat.resultat,
        dernier: etat.dernier,
    }),
    vuePrivee: (etat, joueur) => {
        const mise = etat.mises[joueur] ?? 0;
        return {
            main: etat.mains[joueur] ?? [],
            aSuivre: Math.min(
                etat.miseCourante - mise,
                etat.jetons[joueur] ?? 0,
            ),
            relanceMin: etat.miseCourante + etat.relanceMin,
            relanceMax: estFerme(etat, joueur)
                ? 0
                : mise + (etat.jetons[joueur] ?? 0),
        };
    },
    coupAutomatique: (etat, joueur) => {
        if (etat.phase === 'abattage') {
            return { type: 'suite' };
        }
        return {
            type:
                etat.miseCourante > de(etat.mises, joueur)
                    ? 'coucher'
                    : 'suivre',
        };
    },
    bilan: (etat) => ({
        ...bilanDePoints(etat.ordre, etat.jetons, 'jeton', 'jetons'),
        departage: true,
    }),
});
