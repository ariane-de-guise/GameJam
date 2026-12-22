import { melanger } from './cartes.ts';
import {
    type Alea,
    type Tour,
    accorder,
    definirJeu,
    lireChamp,
    type OptionJeu,
    type Prereglage,
    type Reglages,
    lireReglages,
} from './jeu.ts';

export type Ressource = 'bois' | 'argile' | 'laine' | 'ble' | 'minerai';
export type Terrain = Ressource | 'desert';
export type TypePort = Ressource | 'tout';
export type CarteProgres =
    'chevalier' | 'point' | 'routes' | 'invention' | 'monopole';
export type Main = Record<Ressource, number>;

export const RESSOURCES: Ressource[] = [
    'bois',
    'argile',
    'laine',
    'ble',
    'minerai',
];
export const OBJECTIF = 10;
export const TAILLE_JOURNAL = 10;
export const PIECES = { route: 15, colonie: 5, ville: 4 };
export const JETONS = [
    5, 2, 6, 3, 8, 10, 9, 12, 11, 4, 8, 10, 9, 4, 5, 6, 3, 11,
];

const fois = <Element>(element: Element, nombre: number): Element[] =>
    Array.from({ length: nombre }, () => element);

export const TERRAINS: Terrain[] = [
    ...fois<Terrain>('bois', 4),
    ...fois<Terrain>('laine', 4),
    ...fois<Terrain>('ble', 4),
    ...fois<Terrain>('argile', 3),
    ...fois<Terrain>('minerai', 3),
    'desert',
];
export const TYPES_PORTS: TypePort[] = [
    ...fois<TypePort>('tout', 4),
    ...RESSOURCES,
];
export const PIOCHE: CarteProgres[] = [
    ...fois<CarteProgres>('chevalier', 14),
    ...fois<CarteProgres>('point', 5),
    ...fois<CarteProgres>('routes', 2),
    ...fois<CarteProgres>('invention', 2),
    ...fois<CarteProgres>('monopole', 2),
];

const main = (partielle: Partial<Main> = {}): Main => ({
    bois: 0,
    argile: 0,
    laine: 0,
    ble: 0,
    minerai: 0,
    ...partielle,
});

export const COUTS = {
    route: main({ bois: 1, argile: 1 }),
    colonie: main({ bois: 1, argile: 1, laine: 1, ble: 1 }),
    ville: main({ ble: 2, minerai: 3 }),
    carte: main({ laine: 1, ble: 1, minerai: 1 }),
};

export interface Sommet {
    x: number;
    y: number;
    aretes: number[];
    voisins: number[];
    hexes: number[];
}

export interface Hex {
    x: number;
    y: number;
    sommets: number[];
}

const DIRECTIONS = [
    [1, 0],
    [0, 1],
    [-1, 1],
    [-1, 0],
    [0, -1],
    [1, -1],
] as const;
const COINS = [
    [0, -2],
    [1, -1],
    [1, 1],
    [0, 2],
    [-1, 1],
    [-1, -1],
] as const;

function anneau(rayon: number): [number, number][] {
    const cases: [number, number][] = [];
    let q = 0;
    let r = -rayon;
    for (const [dq, dr] of DIRECTIONS) {
        for (let pas = 0; pas < rayon; pas++) {
            cases.push([q, r]);
            q += dq;
            r += dr;
        }
    }
    return cases;
}

export const SOMMETS: Sommet[] = [];
export const ARETES: [number, number][] = [];
const rangsDesSommets = new Map<string, number>();
const rangsDesAretes = new Map<string, number>();
const hexesParArete: number[] = [];

function sommetEn(x: number, y: number): number {
    const cle = `${String(x)},${String(y)}`;
    const connu = rangsDesSommets.get(cle);
    if (connu !== undefined) {
        return connu;
    }
    rangsDesSommets.set(cle, SOMMETS.length);
    SOMMETS.push({ x, y, aretes: [], voisins: [], hexes: [] });
    return SOMMETS.length - 1;
}

function areteEntre(a: number, b: number): void {
    const cle = `${String(Math.min(a, b))}-${String(Math.max(a, b))}`;
    const connue = rangsDesAretes.get(cle);
    if (connue !== undefined) {
        hexesParArete[connue] = 2;
        return;
    }
    rangsDesAretes.set(cle, ARETES.length);
    hexesParArete.push(1);
    (SOMMETS[a] as Sommet).aretes.push(ARETES.length);
    (SOMMETS[b] as Sommet).aretes.push(ARETES.length);
    (SOMMETS[a] as Sommet).voisins.push(b);
    (SOMMETS[b] as Sommet).voisins.push(a);
    ARETES.push([a, b]);
}

export const HEXES: Hex[] = [...anneau(2), ...anneau(1), [0, 0] as const].map(
    ([q, r], rang) => {
        const x = 2 * q + r;
        const y = 3 * r;
        const sommets = COINS.map(([dx, dy]) => sommetEn(x + dx, y + dy));
        sommets.forEach((sommet, coin) => {
            (SOMMETS[sommet] as Sommet).hexes.push(rang);
            areteEntre(sommet, sommets[(coin + 1) % 6] as number);
        });
        return { x, y, sommets };
    },
);

const sommetDe = (rang: number) => SOMMETS[rang] as Sommet;
const areteDe = (rang: number) => ARETES[rang] as [number, number];

function angle(arete: number): number {
    const [a, b] = areteDe(arete).map(sommetDe) as [Sommet, Sommet];
    return Math.atan2(a.y + b.y, a.x + b.x);
}

const COTE = ARETES.map((_, rang) => rang)
    .filter((rang) => hexesParArete[rang] === 1)
    .sort((a, b) => angle(a) - angle(b));

export const PORTS = [0, 3, 6, 10, 13, 16, 20, 23, 26].map(
    (rang) => COTE[rang] as number,
);

export interface Evenement {
    type: string;
    joueur: string;
    autre?: string;
    des?: number[];
    quoi?: string;
    montant?: number;
}

export interface Termes {
    donne: Main;
    recoit: Main;
}

export type Reponse = 'accepte' | 'refuse' | Termes;

export interface Offre extends Termes {
    reponses: Record<string, Reponse>;
}

export const REGLAGES: OptionJeu[] = [
    {
        id: 'objectif',
        nom: 'Points pour gagner',
        choix: [
            { valeur: 8, nom: '8' },
            { valeur: 10, nom: '10' },
            { valeur: 12, nom: '12' },
        ],
        defaut: OBJECTIF,
    },
];

export const PREREGLAGES: Prereglage[] = [
    {
        id: 'classique',
        nom: 'Classique',
        description: 'Le premier à 10 points gagne.',
        reglages: { objectif: 10 },
    },
    {
        id: 'eclair',
        nom: 'Éclair',
        description: 'Le premier à 8 points gagne.',
        reglages: { objectif: 8 },
    },
    {
        id: 'marathon',
        nom: 'Marathon',
        description: 'Le premier à 12 points gagne.',
        reglages: { objectif: 12 },
    },
];

export interface EtatHavre {
    regles: Reglages;
    ordre: string[];
    terrains: Terrain[];
    numeros: number[];
    ports: TypePort[];
    voleur: number;
    batiments: Record<number, string>;
    villes: number[];
    routes: Record<number, string>;
    mains: Record<string, Main>;
    banque: Main;
    cartes: Record<string, CarteProgres[]>;
    nouvelles: CarteProgres[];
    pioche: CarteProgres[];
    chevaliers: Record<string, number>;
    armee: string | null;
    routeLongue: string | null;
    tour: string;
    phase:
        | 'fondation'
        | 'lancer'
        | 'defausse'
        | 'voleur'
        | 'vol'
        | 'actions'
        | 'echange'
        | 'fini';
    retour: 'lancer' | 'actions';
    des: number[];
    fondation: { etape: number; colonie: number | null };
    aDefausser: Record<string, number>;
    carteJouee: boolean;
    routesGratuites: number;
    offre: Offre | null;
    journal: Evenement[];
    gagnant: string | null;
}

const mainDe = (etat: EtatHavre, joueur: string) => etat.mains[joueur] as Main;
const total = (cartes: Main) =>
    RESSOURCES.reduce((somme, ressource) => somme + cartes[ressource], 0);
const contient = (cartes: Main, cout: Main) =>
    RESSOURCES.every((ressource) => cartes[ressource] >= cout[ressource]);
const somme = (a: Main, b: Main, signe: number): Main =>
    main(
        Object.fromEntries(
            RESSOURCES.map((ressource) => [
                ressource,
                a[ressource] + signe * b[ressource],
            ]),
        ),
    );

function noter(etat: EtatHavre, evenement: Evenement): EtatHavre {
    return {
        ...etat,
        journal: [...etat.journal, evenement].slice(-TAILLE_JOURNAL),
    };
}

function donner(
    etat: EtatHavre,
    de: string | null,
    a: string | null,
    cartes: Main,
): EtatHavre {
    const mains = { ...etat.mains };
    let { banque } = etat;
    if (de === null) {
        banque = somme(banque, cartes, -1);
    } else {
        mains[de] = somme(mainDe(etat, de), cartes, -1);
    }
    if (a === null) {
        banque = somme(banque, cartes, 1);
    } else {
        mains[a] = somme(mains[a] as Main, cartes, 1);
    }
    return { ...etat, mains, banque };
}

function possessions(registre: Record<number, string>, joueur: string) {
    return Object.keys(registre)
        .map(Number)
        .filter((rang) => registre[rang] === joueur);
}

export function plusLongueRoute(etat: EtatHavre, joueur: string): number {
    const miennes = possessions(etat.routes, joueur);
    const explorer = (sommet: number, vues: number[]): number => {
        const occupant = etat.batiments[sommet];
        if (vues.length > 0 && occupant !== undefined && occupant !== joueur) {
            return 0;
        }
        return Math.max(
            0,
            ...sommetDe(sommet)
                .aretes.filter(
                    (arete) => miennes.includes(arete) && !vues.includes(arete),
                )
                .map((arete) => {
                    const [a, b] = areteDe(arete);
                    return 1 + explorer(a === sommet ? b : a, [...vues, arete]);
                }),
        );
    };
    return Math.max(...SOMMETS.map((_, sommet) => explorer(sommet, [])));
}

function majRoute(etat: EtatHavre): EtatHavre {
    const longueurs = etat.ordre.map((joueur) => plusLongueRoute(etat, joueur));
    const record = Math.max(...longueurs);
    const meneurs = etat.ordre.filter((_, rang) => longueurs[rang] === record);
    if (record < 5) {
        return { ...etat, routeLongue: null };
    }
    if (etat.routeLongue !== null && meneurs.includes(etat.routeLongue)) {
        return etat;
    }
    return {
        ...etat,
        routeLongue: meneurs.length === 1 ? (meneurs[0] as string) : null,
    };
}

export function points(etat: EtatHavre, joueur: string, caches = true) {
    const secrets = [
        ...(etat.cartes[joueur] as CarteProgres[]),
        ...(joueur === etat.tour ? etat.nouvelles : []),
    ];
    return (
        possessions(etat.batiments, joueur).length +
        possessions(etat.batiments, joueur).filter((sommet) =>
            etat.villes.includes(sommet),
        ).length +
        (etat.armee === joueur ? 2 : 0) +
        (etat.routeLongue === joueur ? 2 : 0) +
        (caches ? secrets.filter((carte) => carte === 'point').length : 0)
    );
}

function sommetLibre(etat: EtatHavre, sommet: number): boolean {
    return [sommet, ...sommetDe(sommet).voisins].every(
        (autre) => etat.batiments[autre] === undefined,
    );
}

function reliee(etat: EtatHavre, joueur: string, sommet: number): boolean {
    return sommetDe(sommet).aretes.some(
        (arete) => etat.routes[arete] === joueur,
    );
}

export function coloniesPossibles(etat: EtatHavre, joueur: string): number[] {
    return SOMMETS.map((_, sommet) => sommet).filter(
        (sommet) =>
            sommetLibre(etat, sommet) &&
            (etat.phase === 'fondation' || reliee(etat, joueur, sommet)),
    );
}

export function routesPossibles(etat: EtatHavre, joueur: string): number[] {
    const depart = (sommet: number) =>
        etat.phase === 'fondation'
            ? sommet === etat.fondation.colonie
            : etat.batiments[sommet] === joueur ||
              (etat.batiments[sommet] === undefined &&
                  reliee(etat, joueur, sommet));
    return ARETES.map((_, arete) => arete).filter(
        (arete) =>
            etat.routes[arete] === undefined && areteDe(arete).some(depart),
    );
}

function villesPossibles(etat: EtatHavre, joueur: string): number[] {
    return possessions(etat.batiments, joueur).filter(
        (sommet) => !etat.villes.includes(sommet),
    );
}

function restantes(etat: EtatHavre, joueur: string) {
    const villes =
        possessions(etat.batiments, joueur).length -
        villesPossibles(etat, joueur).length;
    return {
        route: PIECES.route - possessions(etat.routes, joueur).length,
        colonie: PIECES.colonie - villesPossibles(etat, joueur).length,
        ville: PIECES.ville - villes,
    };
}

export function taux(etat: EtatHavre, joueur: string): Main {
    const acces = PORTS.flatMap((arete, rang) =>
        areteDe(arete).some((sommet) => etat.batiments[sommet] === joueur)
            ? [etat.ports[rang] as TypePort]
            : [],
    );
    const general = acces.includes('tout') ? 3 : 4;
    return main(
        Object.fromEntries(
            RESSOURCES.map((ressource) => [
                ressource,
                acces.includes(ressource) ? 2 : general,
            ]),
        ),
    );
}

function produire(etat: EtatHavre, numero: number): EtatHavre {
    const gains = Object.fromEntries(
        etat.ordre.map((joueur) => [joueur, main()]),
    );
    HEXES.forEach((hex, rang) => {
        const terrain = etat.terrains[rang] as Ressource;
        if (etat.numeros[rang] !== numero || rang === etat.voleur) {
            return;
        }
        for (const sommet of hex.sommets) {
            const joueur = etat.batiments[sommet];
            if (joueur !== undefined) {
                (gains[joueur] as Main)[terrain] += etat.villes.includes(sommet)
                    ? 2
                    : 1;
            }
        }
    });
    let suite = etat;
    for (const ressource of RESSOURCES) {
        const preneurs = etat.ordre.filter(
            (joueur) => (gains[joueur] as Main)[ressource] > 0,
        );
        const demande = preneurs.reduce(
            (cumul, joueur) => cumul + (gains[joueur] as Main)[ressource],
            0,
        );
        const stock = etat.banque[ressource];
        if (demande <= stock || preneurs.length === 1) {
            for (const joueur of preneurs) {
                suite = donner(
                    suite,
                    null,
                    joueur,
                    main({
                        [ressource]: Math.min(
                            stock,
                            (gains[joueur] as Main)[ressource],
                        ),
                    }),
                );
            }
        }
    }
    return suite;
}

function joueurDeFondation(etat: EtatHavre, etape: number): string {
    const nombre = etat.ordre.length;
    return etat.ordre[
        etape < nombre ? etape : 2 * nombre - 1 - etape
    ] as string;
}

function fonder(etat: EtatHavre, coup: unknown): Tour<EtatHavre> {
    const joueur = etat.tour;
    const type = lireChamp(coup, 'type');
    const { etape, colonie } = etat.fondation;
    if (colonie === null) {
        const sommet = lireChamp(coup, 'sommet') as number;
        if (type !== 'colonie') {
            return { erreur: 'coup_invalide' };
        }
        if (!coloniesPossibles(etat, joueur).includes(sommet)) {
            return { erreur: 'emplacement_invalide' };
        }
        let suite: EtatHavre = {
            ...etat,
            batiments: { ...etat.batiments, [sommet]: joueur },
            fondation: { etape, colonie: sommet },
        };
        if (etape >= etat.ordre.length) {
            for (const hex of sommetDe(sommet).hexes) {
                const terrain = etat.terrains[hex] as Terrain;
                if (terrain !== 'desert') {
                    suite = donner(suite, null, joueur, main({ [terrain]: 1 }));
                }
            }
        }
        return { etat: suite };
    }
    const arete = lireChamp(coup, 'arete') as number;
    if (type !== 'route') {
        return { erreur: 'coup_invalide' };
    }
    if (!routesPossibles(etat, joueur).includes(arete)) {
        return { erreur: 'emplacement_invalide' };
    }
    const fin = etape + 1 === 2 * etat.ordre.length;
    return {
        etat: {
            ...etat,
            routes: { ...etat.routes, [arete]: joueur },
            fondation: { etape: etape + 1, colonie: null },
            tour: fin
                ? (etat.ordre[0] as string)
                : joueurDeFondation(etat, etape + 1),
            phase: fin ? 'lancer' : 'fondation',
        },
    };
}

function lancer(etat: EtatHavre, alea: Alea): EtatHavre {
    const des = [alea.entier(6) + 1, alea.entier(6) + 1];
    const numero = (des[0] as number) + (des[1] as number);
    const lance = noter(
        { ...etat, des, retour: 'actions' },
        { type: 'des', joueur: etat.tour, des },
    );
    if (numero !== 7) {
        return { ...produire(lance, numero), phase: 'actions' };
    }
    const aDefausser = Object.fromEntries(
        etat.ordre
            .map((joueur) => [joueur, total(mainDe(etat, joueur))] as const)
            .filter(([, cartes]) => cartes > 7)
            .map(([joueur, cartes]) => [joueur, Math.floor(cartes / 2)]),
    );
    return {
        ...lance,
        aDefausser,
        phase: Object.keys(aDefausser).length > 0 ? 'defausse' : 'voleur',
    };
}

function lireMain(valeur: unknown): Main | null {
    if (typeof valeur !== 'object' || valeur === null) {
        return null;
    }
    const lue = main(valeur as Partial<Main>);
    return Object.keys(lue).length === RESSOURCES.length &&
        RESSOURCES.every(
            (ressource) =>
                Number.isInteger(lue[ressource]) && lue[ressource] >= 0,
        )
        ? lue
        : null;
}

function defausser(
    etat: EtatHavre,
    joueur: string,
    coup: unknown,
): Tour<EtatHavre> {
    const du = etat.aDefausser[joueur];
    const cartes = lireMain(lireChamp(coup, 'cartes'));
    if (du === undefined) {
        return { erreur: 'pas_ton_tour' };
    }
    if (
        lireChamp(coup, 'type') !== 'defausser' ||
        cartes === null ||
        total(cartes) !== du ||
        !contient(mainDe(etat, joueur), cartes)
    ) {
        return { erreur: 'defausse_invalide' };
    }
    const aDefausser = Object.fromEntries(
        Object.entries(etat.aDefausser).filter(([autre]) => autre !== joueur),
    );
    return {
        etat: noter(
            {
                ...donner(etat, joueur, null, cartes),
                aDefausser,
                phase:
                    Object.keys(aDefausser).length > 0 ? 'defausse' : 'voleur',
            },
            { type: 'defausse', joueur, montant: du },
        ),
    };
}

export function victimes(etat: EtatHavre): string[] {
    const voisins = (HEXES[etat.voleur] as Hex).sommets.map(
        (sommet) => etat.batiments[sommet],
    );
    return etat.ordre.filter(
        (joueur) =>
            joueur !== etat.tour &&
            voisins.includes(joueur) &&
            total(mainDe(etat, joueur)) > 0,
    );
}

function voler(etat: EtatHavre, cible: string, alea: Alea): EtatHavre {
    const cartes = mainDe(etat, cible);
    let rang = alea.entier(total(cartes));
    const prise = RESSOURCES.find((ressource) => {
        rang -= cartes[ressource];
        return rang < 0;
    }) as Ressource;
    return noter(
        {
            ...donner(etat, cible, etat.tour, main({ [prise]: 1 })),
            phase: etat.retour,
        },
        { type: 'vol', joueur: etat.tour, autre: cible },
    );
}

function deplacerVoleur(
    etat: EtatHavre,
    coup: unknown,
    alea: Alea,
): Tour<EtatHavre> {
    const hex = lireChamp(coup, 'hex') as number;
    if (lireChamp(coup, 'type') !== 'voleur') {
        return { erreur: 'coup_invalide' };
    }
    if (
        !Number.isInteger(hex) ||
        HEXES[hex] === undefined ||
        hex === etat.voleur
    ) {
        return { erreur: 'emplacement_invalide' };
    }
    const pose: EtatHavre = { ...etat, voleur: hex };
    const cibles = victimes(pose);
    if (cibles.length === 0) {
        return { etat: { ...pose, phase: etat.retour } };
    }
    return {
        etat:
            cibles.length === 1
                ? voler(pose, cibles[0] as string, alea)
                : { ...pose, phase: 'vol' },
    };
}

const JOUABLES: CarteProgres[] = [
    'chevalier',
    'routes',
    'invention',
    'monopole',
];

function retirerCarte(etat: EtatHavre, carte: CarteProgres): EtatHavre {
    const cartes = etat.cartes[etat.tour] as CarteProgres[];
    const rang = cartes.indexOf(carte);
    return noter(
        {
            ...etat,
            carteJouee: true,
            cartes: {
                ...etat.cartes,
                [etat.tour]: cartes.filter((_, autre) => autre !== rang),
            },
        },
        { type: 'carte', joueur: etat.tour, quoi: carte },
    );
}

function jouerChevalier(etat: EtatHavre): EtatHavre {
    const joueur = etat.tour;
    const joues = (etat.chevaliers[joueur] as number) + 1;
    const tenant =
        etat.armee === null ? 2 : (etat.chevaliers[etat.armee] as number);
    return {
        ...retirerCarte(etat, 'chevalier'),
        chevaliers: { ...etat.chevaliers, [joueur]: joues },
        armee: joues > tenant ? joueur : etat.armee,
        retour: etat.phase as 'lancer' | 'actions',
        phase: 'voleur',
    };
}

function construire(
    etat: EtatHavre,
    quoi: 'route' | 'colonie' | 'ville',
    rang: number,
): Tour<EtatHavre> {
    const joueur = etat.tour;
    const gratuit = quoi === 'route' && etat.routesGratuites > 0;
    const possibles = {
        route: routesPossibles,
        colonie: coloniesPossibles,
        ville: villesPossibles,
    }[quoi](etat, joueur);
    if (restantes(etat, joueur)[quoi] === 0) {
        return { erreur: 'plus_de_pieces' };
    }
    if (!possibles.includes(rang)) {
        return { erreur: 'emplacement_invalide' };
    }
    if (!gratuit && !contient(mainDe(etat, joueur), COUTS[quoi])) {
        return { erreur: 'ressources_insuffisantes' };
    }
    const paye = gratuit ? etat : donner(etat, joueur, null, COUTS[quoi]);
    const note = noter(paye, { type: 'construit', joueur, quoi });
    if (quoi === 'ville') {
        return { etat: { ...note, villes: [...etat.villes, rang] } };
    }
    if (quoi === 'colonie') {
        return {
            etat: majRoute({
                ...note,
                batiments: { ...etat.batiments, [rang]: joueur },
            }),
        };
    }
    const tracee = majRoute({
        ...note,
        routes: { ...etat.routes, [rang]: joueur },
    });
    const encore =
        restantes(tracee, joueur).route > 0 &&
        routesPossibles(tracee, joueur).length > 0;
    return {
        etat: {
            ...tracee,
            routesGratuites: encore ? Math.max(0, etat.routesGratuites - 1) : 0,
        },
    };
}

function jouerCarte(etat: EtatHavre, coup: unknown): Tour<EtatHavre> {
    const joueur = etat.tour;
    const type = lireChamp(coup, 'type') as CarteProgres;
    if (
        etat.carteJouee ||
        !(etat.cartes[joueur] as CarteProgres[]).includes(type)
    ) {
        return { erreur: 'carte_indisponible' };
    }
    if (type === 'chevalier') {
        return { etat: jouerChevalier(etat) };
    }
    if (type === 'routes') {
        const possible =
            restantes(etat, joueur).route > 0 &&
            routesPossibles(etat, joueur).length > 0;
        return possible
            ? { etat: { ...retirerCarte(etat, type), routesGratuites: 2 } }
            : { erreur: 'emplacement_invalide' };
    }
    if (type === 'invention') {
        const voulues = lireChamp(coup, 'ressources');
        const choix = main();
        if (
            !Array.isArray(voulues) ||
            voulues.length !== 2 ||
            voulues.some(
                (ressource) => !RESSOURCES.includes(ressource as Ressource),
            )
        ) {
            return { erreur: 'coup_invalide' };
        }
        for (const ressource of voulues as Ressource[]) {
            choix[ressource] += 1;
        }
        return contient(etat.banque, choix)
            ? { etat: donner(retirerCarte(etat, type), null, joueur, choix) }
            : { erreur: 'banque_vide' };
    }
    const ressource = lireChamp(coup, 'ressource') as Ressource;
    if (!RESSOURCES.includes(ressource)) {
        return { erreur: 'coup_invalide' };
    }
    let suite = retirerCarte(etat, type);
    for (const autre of etat.ordre.filter((nom) => nom !== joueur)) {
        suite = donner(
            suite,
            autre,
            joueur,
            main({ [ressource]: mainDe(etat, autre)[ressource] }),
        );
    }
    return { etat: suite };
}

function commercer(etat: EtatHavre, coup: unknown): Tour<EtatHavre> {
    const joueur = etat.tour;
    const donne = lireChamp(coup, 'donne') as Ressource;
    const recoit = lireChamp(coup, 'recoit') as Ressource;
    if (
        !RESSOURCES.includes(donne) ||
        !RESSOURCES.includes(recoit) ||
        donne === recoit
    ) {
        return { erreur: 'coup_invalide' };
    }
    const prix = taux(etat, joueur)[donne];
    if (mainDe(etat, joueur)[donne] < prix) {
        return { erreur: 'ressources_insuffisantes' };
    }
    if (etat.banque[recoit] === 0) {
        return { erreur: 'banque_vide' };
    }
    const paye = donner(etat, joueur, null, main({ [donne]: prix }));
    return {
        etat: noter(donner(paye, null, joueur, main({ [recoit]: 1 })), {
            type: 'echange',
            joueur,
            autre: 'banque',
        }),
    };
}

function lireTermes(coup: unknown): Termes | null {
    const donne = lireMain(lireChamp(coup, 'donne'));
    const recoit = lireMain(lireChamp(coup, 'recoit'));
    return donne === null ||
        recoit === null ||
        total(donne) === 0 ||
        total(recoit) === 0 ||
        RESSOURCES.some(
            (ressource) => donne[ressource] > 0 && recoit[ressource] > 0,
        )
        ? null
        : { donne, recoit };
}

function proposer(etat: EtatHavre, coup: unknown): Tour<EtatHavre> {
    const termes = lireTermes(coup);
    if (termes === null) {
        return { erreur: 'coup_invalide' };
    }
    return contient(mainDe(etat, etat.tour), termes.donne)
        ? {
              etat: {
                  ...etat,
                  phase: 'echange',
                  offre: { ...termes, reponses: {} },
              },
          }
        : { erreur: 'ressources_insuffisantes' };
}

function termesAvec(etat: EtatHavre, joueur: string): Termes | null {
    const offre = etat.offre as Offre;
    const reponse = etat.ordre.includes(joueur)
        ? offre.reponses[joueur]
        : undefined;
    if (reponse === undefined || reponse === 'refuse') {
        return null;
    }
    return reponse === 'accepte' ? offre : reponse;
}

function conclureEchange(etat: EtatHavre, coup: unknown): Tour<EtatHavre> {
    const joueur = etat.tour;
    const avec = lireChamp(coup, 'avec') as string;
    const termes = termesAvec(etat, avec);
    if (lireChamp(coup, 'type') !== 'conclure' || termes === null) {
        return { erreur: 'coup_invalide' };
    }
    if (
        !contient(mainDe(etat, joueur), termes.donne) ||
        !contient(mainDe(etat, avec), termes.recoit)
    ) {
        return { erreur: 'ressources_insuffisantes' };
    }
    const fermee: EtatHavre = { ...etat, offre: null, phase: 'actions' };
    const aller = donner(fermee, joueur, avec, termes.donne);
    return {
        etat: noter(donner(aller, avec, joueur, termes.recoit), {
            type: 'echange',
            joueur,
            autre: avec,
        }),
    };
}

function repondre(
    etat: EtatHavre,
    joueur: string,
    coup: unknown,
): Tour<EtatHavre> {
    const type = lireChamp(coup, 'type');
    const offre = etat.offre as Offre;
    const fermee: EtatHavre = { ...etat, offre: null, phase: 'actions' };
    if (joueur === etat.tour) {
        return type === 'annuler'
            ? { etat: fermee }
            : conclureEchange(etat, coup);
    }
    if (!etat.ordre.includes(joueur)) {
        return { erreur: 'pas_ton_tour' };
    }
    const contre = lireTermes(coup);
    const voulus = { accepter: offre.recoit, contrer: contre?.recoit };
    if (type !== 'refuser') {
        const demande = voulus[type as 'accepter' | 'contrer'];
        if (demande === undefined) {
            return { erreur: 'coup_invalide' };
        }
        if (!contient(mainDe(etat, joueur), demande)) {
            return { erreur: 'ressources_insuffisantes' };
        }
    }
    const reponses: Record<string, Reponse> = {
        ...offre.reponses,
        [joueur]: { refuser: 'refuse', accepter: 'accepte', contrer: contre }[
            type as 'refuser' | 'accepter' | 'contrer'
        ] as Reponse,
    };
    const tousRefusent = etat.ordre.every(
        (autre) => autre === etat.tour || reponses[autre] === 'refuse',
    );
    return {
        etat: tousRefusent
            ? fermee
            : { ...etat, offre: { ...offre, reponses } },
    };
}

function agir(etat: EtatHavre, coup: unknown): Tour<EtatHavre> {
    const joueur = etat.tour;
    const type = lireChamp(coup, 'type');
    if (type === 'route') {
        return construire(etat, 'route', lireChamp(coup, 'arete') as number);
    }
    if (etat.routesGratuites > 0) {
        return { erreur: 'coup_invalide' };
    }
    if (type === 'colonie' || type === 'ville') {
        return construire(etat, type, lireChamp(coup, 'sommet') as number);
    }
    if (type === 'acheter') {
        const [carte, ...pioche] = etat.pioche;
        if (carte === undefined) {
            return { erreur: 'carte_indisponible' };
        }
        return contient(mainDe(etat, joueur), COUTS.carte)
            ? {
                  etat: noter(
                      {
                          ...donner(etat, joueur, null, COUTS.carte),
                          pioche,
                          nouvelles: [...etat.nouvelles, carte],
                      },
                      { type: 'achat', joueur },
                  ),
              }
            : { erreur: 'ressources_insuffisantes' };
    }
    if (JOUABLES.includes(type as CarteProgres)) {
        return jouerCarte(etat, coup);
    }
    if (type === 'banque') {
        return commercer(etat, coup);
    }
    if (type === 'proposer') {
        return proposer(etat, coup);
    }
    if (type !== 'finir') {
        return { erreur: 'coup_invalide' };
    }
    const rang = etat.ordre.indexOf(joueur);
    return {
        etat: {
            ...etat,
            cartes: {
                ...etat.cartes,
                [joueur]: [
                    ...(etat.cartes[joueur] as CarteProgres[]),
                    ...etat.nouvelles,
                ],
            },
            nouvelles: [],
            carteJouee: false,
            tour: etat.ordre[(rang + 1) % etat.ordre.length] as string,
            phase: 'lancer',
        },
    };
}

function conclure(tour: Tour<EtatHavre>): Tour<EtatHavre> {
    if (
        'erreur' in tour ||
        points(tour.etat, tour.etat.tour) <
            (tour.etat.regles.objectif as number)
    ) {
        return tour;
    }
    return { etat: { ...tour.etat, phase: 'fini', gagnant: tour.etat.tour } };
}

function jouer(
    etat: EtatHavre,
    joueur: string,
    coup: unknown,
    alea: Alea,
): Tour<EtatHavre> {
    const type = lireChamp(coup, 'type');
    if (etat.phase === 'fini') {
        return { erreur: 'partie_terminee' };
    }
    if (etat.phase === 'defausse') {
        return defausser(etat, joueur, coup);
    }
    if (etat.phase === 'echange') {
        return repondre(etat, joueur, coup);
    }
    if (joueur !== etat.tour) {
        return { erreur: 'pas_ton_tour' };
    }
    if (etat.phase === 'fondation') {
        return fonder(etat, coup);
    }
    if (etat.phase === 'voleur') {
        return deplacerVoleur(etat, coup, alea);
    }
    if (etat.phase === 'vol') {
        const cible = lireChamp(coup, 'cible') as string;
        return type === 'voler' && victimes(etat).includes(cible)
            ? { etat: voler(etat, cible, alea) }
            : { erreur: 'coup_invalide' };
    }
    if (etat.phase === 'actions') {
        return conclure(agir(etat, coup));
    }
    if (etat.routesGratuites > 0) {
        return type === 'route'
            ? conclure(
                  construire(etat, 'route', lireChamp(coup, 'arete') as number),
              )
            : { erreur: 'coup_invalide' };
    }
    if (type === 'lancer') {
        return conclure({ etat: lancer(etat, alea) });
    }
    return JOUABLES.includes(type as CarteProgres)
        ? conclure(jouerCarte(etat, coup))
        : { erreur: 'coup_invalide' };
}

function attendus(etat: EtatHavre): string[] {
    if (etat.phase === 'fini') {
        return [];
    }
    if (etat.phase === 'defausse') {
        return Object.keys(etat.aDefausser);
    }
    if (etat.phase !== 'echange') {
        return [etat.tour];
    }
    const { reponses } = etat.offre as Offre;
    const muets = etat.ordre.filter(
        (joueur) => joueur !== etat.tour && reponses[joueur] === undefined,
    );
    return muets.length > 0 ? muets : [etat.tour];
}

function coupsPossibles(etat: EtatHavre, joueur: string) {
    const rien = { routes: [], colonies: [], villes: [] };
    if (joueur !== etat.tour) {
        return rien;
    }
    if (etat.phase === 'fondation') {
        return etat.fondation.colonie === null
            ? { ...rien, colonies: coloniesPossibles(etat, joueur) }
            : { ...rien, routes: routesPossibles(etat, joueur) };
    }
    const avantLancer = etat.phase === 'lancer' && etat.routesGratuites > 0;
    if (etat.phase !== 'actions' && !avantLancer) {
        return rien;
    }
    const cartes = mainDe(etat, joueur);
    const pieces = restantes(etat, joueur);
    const routes =
        pieces.route > 0 &&
        (etat.routesGratuites > 0 || contient(cartes, COUTS.route))
            ? routesPossibles(etat, joueur)
            : [];
    if (etat.routesGratuites > 0) {
        return { ...rien, routes };
    }
    return {
        routes,
        colonies:
            pieces.colonie > 0 && contient(cartes, COUTS.colonie)
                ? coloniesPossibles(etat, joueur)
                : [],
        villes:
            pieces.ville > 0 && contient(cartes, COUTS.ville)
                ? villesPossibles(etat, joueur)
                : [],
    };
}

export const havre = definirJeu<EtatHavre>({
    id: 'havre',
    nom: 'Havre',
    joueursMin: 3,
    joueursMax: 4,
    options: REGLAGES,
    prereglages: PREREGLAGES,
    creer: (joueurs, alea, reglages = lireReglages(REGLAGES, null)) => {
        const terrains = melanger(TERRAINS, alea);
        const jetons = [...JETONS];
        const partout = <Valeur>(valeur: () => Valeur) =>
            Object.fromEntries(joueurs.map((joueur) => [joueur, valeur()]));
        return {
            regles: reglages,
            ordre: joueurs,
            terrains,
            numeros: terrains.map((terrain) =>
                terrain === 'desert' ? 0 : (jetons.shift() as number),
            ),
            ports: melanger(TYPES_PORTS, alea),
            voleur: terrains.indexOf('desert'),
            batiments: {},
            villes: [],
            routes: {},
            mains: partout(main),
            banque: main({
                bois: 19,
                argile: 19,
                laine: 19,
                ble: 19,
                minerai: 19,
            }),
            cartes: partout<CarteProgres[]>(() => []),
            nouvelles: [],
            pioche: melanger(PIOCHE, alea),
            chevaliers: partout(() => 0),
            armee: null,
            routeLongue: null,
            tour: joueurs[0] as string,
            phase: 'fondation',
            retour: 'actions',
            des: [0, 0],
            fondation: { etape: 0, colonie: null },
            aDefausser: {},
            carteJouee: false,
            routesGratuites: 0,
            offre: null,
            journal: [],
            gagnant: null,
        };
    },
    jouer,
    attendus,
    classement: (etat) =>
        etat.phase === 'fini'
            ? [...etat.ordre].sort(
                  (a, b) =>
                      Number(b === etat.gagnant) - Number(a === etat.gagnant) ||
                      points(etat, b) - points(etat, a),
              )
            : null,
    vuePublique: (etat) => ({
        hexes: HEXES.map((hex, rang) => ({
            x: hex.x,
            y: hex.y,
            terrain: etat.terrains[rang],
            numero: etat.numeros[rang],
        })),
        sommets: SOMMETS.map(({ x, y }) => ({ x, y })),
        aretes: ARETES,
        ports: PORTS.map((arete, rang) => ({ arete, type: etat.ports[rang] })),
        voleur: etat.voleur,
        batiments: etat.batiments,
        villes: etat.villes,
        routes: etat.routes,
        banque: etat.banque,
        pioche: etat.pioche.length,
        joueurs: Object.fromEntries(
            etat.ordre.map((joueur) => [
                joueur,
                {
                    ressources: total(mainDe(etat, joueur)),
                    cartes:
                        (etat.cartes[joueur] as CarteProgres[]).length +
                        (joueur === etat.tour ? etat.nouvelles.length : 0),
                    chevaliers: etat.chevaliers[joueur],
                    route: plusLongueRoute(etat, joueur),
                    points: points(etat, joueur, etat.phase === 'fini'),
                },
            ]),
        ),
        armee: etat.armee,
        routeLongue: etat.routeLongue,
        tour: etat.tour,
        phase: etat.phase,
        des: etat.des,
        pose: etat.fondation.colonie !== null,
        aDefausser: etat.aDefausser,
        victimes: etat.phase === 'vol' ? victimes(etat) : [],
        routesGratuites: etat.routesGratuites,
        offre: etat.offre,
        journal: etat.journal,
        gagnant: etat.gagnant,
    }),
    vuePrivee: (etat, joueur) =>
        etat.ordre.includes(joueur)
            ? {
                  main: mainDe(etat, joueur),
                  cartes: etat.cartes[joueur],
                  nouvelles: joueur === etat.tour ? etat.nouvelles : [],
                  carteJouee: etat.carteJouee,
                  points: points(etat, joueur),
                  taux: taux(etat, joueur),
                  coups: coupsPossibles(etat, joueur),
              }
            : {},
    coupAutomatique: (etat, joueur) => {
        const coups = coupsPossibles(etat, joueur);
        if (etat.phase === 'defausse') {
            const cartes = main();
            let reste = etat.aDefausser[joueur] as number;
            for (const ressource of RESSOURCES) {
                cartes[ressource] = Math.min(
                    reste,
                    mainDe(etat, joueur)[ressource],
                );
                reste -= cartes[ressource];
            }
            return { type: 'defausser', cartes };
        }
        if (etat.phase === 'echange') {
            return { type: joueur === etat.tour ? 'annuler' : 'refuser' };
        }
        if (etat.phase === 'fondation') {
            return etat.fondation.colonie === null
                ? { type: 'colonie', sommet: coups.colonies[0] }
                : { type: 'route', arete: coups.routes[0] };
        }
        if (etat.phase === 'voleur') {
            return { type: 'voleur', hex: etat.voleur === 0 ? 1 : 0 };
        }
        if (etat.phase === 'vol') {
            return { type: 'voler', cible: victimes(etat)[0] };
        }
        if (etat.routesGratuites > 0) {
            return { type: 'route', arete: coups.routes[0] };
        }
        return { type: etat.phase === 'lancer' ? 'lancer' : 'finir' };
    },
    bilan: (etat) => ({
        lignes: Object.fromEntries(
            etat.ordre.map((joueur) => {
                const total = points(etat, joueur);
                const colonies = possessions(etat.batiments, joueur);
                const villes = colonies.filter((sommet) =>
                    etat.villes.includes(sommet),
                ).length;
                return [
                    joueur,
                    {
                        points: total,
                        texte: accorder(total, 'pt'),
                        detail: [
                            accorder(colonies.length - villes, 'colonie'),
                            accorder(villes, 'ville'),
                            ...(etat.routeLongue === joueur
                                ? ['plus longue route']
                                : []),
                            ...(etat.armee === joueur
                                ? ['plus grande garde']
                                : []),
                        ].join(' · '),
                    },
                ];
            }),
        ),
    }),
});
