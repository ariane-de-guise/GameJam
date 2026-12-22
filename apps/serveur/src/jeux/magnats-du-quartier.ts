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

export const CAPITAL = 1500;
export const SALAIRE = 200;
export const CAUTION = 50;
export const CASE_PRISON = 10;
export const MAISONS = 32;
export const HOTELS = 12;
export const TAILLE_JOURNAL = 12;

export type TypeCase =
    | 'depart'
    | 'terrain'
    | 'gare'
    | 'service'
    | 'chance'
    | 'caisse'
    | 'impot'
    | 'prison'
    | 'parc'
    | 'allerPrison';

export interface Case {
    type: TypeCase;
    prix: number;
    groupe: number;
    loyers: number[];
    maison: number;
}

const simple = (type: TypeCase, prix = 0): Case => ({
    type,
    prix,
    groupe: -1,
    loyers: [],
    maison: 0,
});

const terrain = (
    groupe: number,
    prix: number,
    maison: number,
    loyers: number[],
): Case => ({ type: 'terrain', prix, groupe, loyers, maison });

export const CASES: Case[] = [
    simple('depart'),
    terrain(0, 60, 50, [2, 10, 30, 90, 160, 250]),
    simple('caisse'),
    terrain(0, 60, 50, [4, 20, 60, 180, 320, 450]),
    simple('impot', 200),
    simple('gare', 200),
    terrain(1, 100, 50, [6, 30, 90, 270, 400, 550]),
    simple('chance'),
    terrain(1, 100, 50, [6, 30, 90, 270, 400, 550]),
    terrain(1, 120, 50, [8, 40, 100, 300, 450, 600]),
    simple('prison'),
    terrain(2, 140, 100, [10, 50, 150, 450, 625, 750]),
    simple('service', 150),
    terrain(2, 140, 100, [10, 50, 150, 450, 625, 750]),
    terrain(2, 160, 100, [12, 60, 180, 500, 700, 900]),
    simple('gare', 200),
    terrain(3, 180, 100, [14, 70, 200, 550, 750, 950]),
    simple('caisse'),
    terrain(3, 180, 100, [14, 70, 200, 550, 750, 950]),
    terrain(3, 200, 100, [16, 80, 220, 600, 800, 1000]),
    simple('parc'),
    terrain(4, 220, 150, [18, 90, 250, 700, 875, 1050]),
    simple('chance'),
    terrain(4, 220, 150, [18, 90, 250, 700, 875, 1050]),
    terrain(4, 240, 150, [20, 100, 300, 750, 925, 1100]),
    simple('gare', 200),
    terrain(5, 260, 150, [22, 110, 330, 800, 975, 1150]),
    terrain(5, 260, 150, [22, 110, 330, 800, 975, 1150]),
    simple('service', 150),
    terrain(5, 280, 150, [24, 120, 360, 850, 1025, 1200]),
    simple('allerPrison'),
    terrain(6, 300, 200, [26, 130, 390, 900, 1100, 1275]),
    terrain(6, 300, 200, [26, 130, 390, 900, 1100, 1275]),
    simple('caisse'),
    terrain(6, 320, 200, [28, 150, 450, 1000, 1200, 1400]),
    simple('gare', 200),
    simple('chance'),
    terrain(7, 350, 200, [35, 175, 500, 1100, 1300, 1500]),
    simple('impot', 100),
    terrain(7, 400, 200, [50, 200, 600, 1400, 1700, 2000]),
];

const indicesDe = (type: TypeCase): number[] =>
    CASES.flatMap((element, indice) => (element.type === type ? [indice] : []));

export const GARES = indicesDe('gare');
export const SERVICES = indicesDe('service');

export type Paquet = 'chance' | 'caisse';

export type TypeEffet =
    | 'aller'
    | 'gare'
    | 'service'
    | 'recevoir'
    | 'payer'
    | 'sortie'
    | 'reculer'
    | 'prison'
    | 'reparations'
    | 'payerChacun'
    | 'recevoirChacun';

export interface Effet {
    type: TypeEffet;
    valeur: number;
    hotel: number;
}

const effet = (type: TypeEffet, valeur = 0, hotel = 0): Effet => ({
    type,
    valeur,
    hotel,
});

export const EFFETS: Record<Paquet, Effet[]> = {
    chance: [
        effet('aller', 0),
        effet('aller', 24),
        effet('aller', 11),
        effet('gare'),
        effet('gare'),
        effet('service'),
        effet('recevoir', 50),
        effet('sortie'),
        effet('reculer', 3),
        effet('prison'),
        effet('reparations', 25, 100),
        effet('payer', 15),
        effet('aller', 5),
        effet('aller', 39),
        effet('payerChacun', 50),
        effet('recevoir', 150),
    ],
    caisse: [
        effet('aller', 0),
        effet('recevoir', 200),
        effet('payer', 50),
        effet('recevoir', 50),
        effet('sortie'),
        effet('prison'),
        effet('recevoir', 100),
        effet('recevoir', 100),
        effet('recevoir', 20),
        effet('recevoirChacun', 10),
        effet('recevoir', 100),
        effet('payer', 100),
        effet('payer', 50),
        effet('recevoir', 25),
        effet('reparations', 40, 115),
        effet('recevoir', 10),
    ],
};

export interface Evenement {
    type: string;
    joueur: string;
    autre?: string;
    case?: number;
    montant?: number;
    des?: number[];
    paquet?: Paquet;
    carte?: number;
}

export interface Dette {
    debiteur: string;
    montant: number;
    beneficiaires: string[];
    puis: boolean;
}

export interface Enchere {
    case: number;
    mise: number;
    meneur: string | null;
    actifs: string[];
    tourDe: string;
    passes: number;
}

export type Retour = 'lancer' | 'fin';

export interface Offre {
    de: string;
    a: string;
    donne: number[];
    recoit: number[];
    argent: number;
    sortiesDonnees: number;
    sortiesRecues: number;
    reprise: Retour | 'achat' | 'dette';
}

export const REGLAGES: OptionJeu[] = [
    {
        id: 'capital',
        nom: 'Argent au départ',
        choix: [
            { valeur: 1000, nom: '1000' },
            { valeur: 1500, nom: '1500' },
            { valeur: 2000, nom: '2000' },
        ],
        defaut: CAPITAL,
    },
    {
        id: 'salaire',
        nom: 'Salaire au Départ',
        choix: [
            { valeur: 100, nom: '100' },
            { valeur: 200, nom: '200' },
            { valeur: 400, nom: '400' },
        ],
        defaut: SALAIRE,
    },
    {
        id: 'duree',
        nom: 'Durée de la partie',
        choix: [
            { valeur: 0, nom: 'Jusqu’à la ruine' },
            { valeur: 10, nom: '10 tours de table' },
            { valeur: 20, nom: '20 tours de table' },
            { valeur: 30, nom: '30 tours de table' },
        ],
        defaut: 0,
    },
];

export const PREREGLAGES: Prereglage[] = [
    {
        id: 'classique',
        nom: 'Classique',
        description: '1500 au départ, jusqu’à ce qu’il n’en reste qu’un.',
        reglages: { capital: 1500, salaire: 200, duree: 0 },
    },
    {
        id: 'soiree',
        nom: 'Soirée',
        description: '20 tours de table, puis la plus grosse fortune gagne.',
        reglages: { capital: 1500, salaire: 200, duree: 20 },
    },
    {
        id: 'eclair',
        nom: 'Éclair',
        description: '10 tours de table, 1000 au départ : ça saigne vite.',
        reglages: { capital: 1000, salaire: 100, duree: 10 },
    },
    {
        id: 'opulence',
        nom: 'Opulence',
        description: '2000 au départ et 400 de salaire : tout le monde bâtit.',
        reglages: { capital: 2000, salaire: 400, duree: 30 },
    },
];

export interface EtatMagnats {
    regles: Reglages;
    ordre: string[];
    argent: Record<string, number>;
    positions: Record<string, number>;
    proprietaires: Record<number, string>;
    niveaux: Record<number, number>;
    hypotheques: number[];
    prison: Record<string, number>;
    sorties: Record<string, Paquet[]>;
    paquets: Record<Paquet, number[]>;
    tour: string;
    phase: Retour | 'achat' | 'encheres' | 'dette' | 'echange' | 'fini';
    retour: Retour;
    doubles: number;
    des: number[];
    enchere: Enchere | null;
    dette: Dette | null;
    enAttente: Dette[];
    offre: Offre | null;
    faillis: string[];
    exemptes: number[];
    aVendre: number[];
    passes: number;
    journal: Evenement[];
}

const caseDe = (indice: number) => CASES[indice] as Case;
const argentDe = (etat: EtatMagnats, joueur: string) =>
    etat.argent[joueur] as number;
const niveauDe = (etat: EtatMagnats, indice: number) =>
    etat.niveaux[indice] ?? 0;

function enJeu(etat: EtatMagnats): string[] {
    return etat.ordre.filter((joueur) => !etat.faillis.includes(joueur));
}

function biensDe(etat: EtatMagnats, joueur: string): number[] {
    return CASES.flatMap((_, indice) =>
        etat.proprietaires[indice] === joueur ? [indice] : [],
    );
}

function groupeDe(indice: number): number[] {
    const { groupe } = caseDe(indice);
    return CASES.flatMap((element, autre) =>
        element.type === 'terrain' && element.groupe === groupe ? [autre] : [],
    );
}

function batiments(etat: EtatMagnats, indices: number[]): number[] {
    const niveaux = indices.map((indice) => niveauDe(etat, indice));
    return [
        niveaux.reduce((somme, niveau) => somme + (niveau % 5), 0),
        niveaux.filter((niveau) => niveau === 5).length,
    ];
}

const toutLePlateau = CASES.map((_, indice) => indice);

function noter(etat: EtatMagnats, evenement: Evenement): EtatMagnats {
    return {
        ...etat,
        journal: [...etat.journal, evenement].slice(-TAILLE_JOURNAL),
    };
}

function crediter(
    etat: EtatMagnats,
    joueur: string,
    montant: number,
): EtatMagnats {
    return {
        ...etat,
        argent: { ...etat.argent, [joueur]: argentDe(etat, joueur) + montant },
    };
}

export function loyer(etat: EtatMagnats, indice: number, carte = false) {
    const visee = caseDe(indice);
    const proprietaire = etat.proprietaires[indice];
    const aussiA = (autres: number[]) =>
        autres.filter((autre) => etat.proprietaires[autre] === proprietaire);
    if (visee.type === 'service') {
        const facteur = carte || aussiA(SERVICES).length === 2 ? 10 : 4;
        return facteur * ((etat.des[0] as number) + (etat.des[1] as number));
    }
    if (visee.type === 'gare') {
        return 25 * 2 ** (aussiA(GARES).length - 1) * (carte ? 2 : 1);
    }
    const niveau = niveauDe(etat, indice);
    const groupe = groupeDe(indice);
    const complet = aussiA(groupe).length === groupe.length;
    return (visee.loyers[niveau] as number) * (niveau === 0 && complet ? 2 : 1);
}

function deplacer(etat: EtatMagnats, vers: number): EtatMagnats {
    const joueur = etat.tour;
    const place = {
        ...etat,
        positions: { ...etat.positions, [joueur]: vers },
    };
    return vers < (etat.positions[joueur] as number)
        ? crediter(
              noter(place, { type: 'salaire', joueur }),
              joueur,
              etat.regles.salaire as number,
          )
        : place;
}

function emprisonner(etat: EtatMagnats): EtatMagnats {
    const joueur = etat.tour;
    return noter(
        {
            ...etat,
            positions: { ...etat.positions, [joueur]: CASE_PRISON },
            prison: { ...etat.prison, [joueur]: 0 },
            doubles: 0,
            phase: 'fin',
            retour: 'fin',
        },
        { type: 'prison', joueur },
    );
}

function liberer(etat: EtatMagnats, joueur = etat.tour): EtatMagnats {
    return {
        ...etat,
        prison: Object.fromEntries(
            Object.entries(etat.prison).filter(([autre]) => autre !== joueur),
        ),
    };
}

function payer(etat: EtatMagnats, dette: Dette, alea: Alea): EtatMagnats {
    const { debiteur, montant, beneficiaires, puis } = dette;
    if (argentDe(etat, debiteur) < montant) {
        return { ...etat, phase: 'dette', dette };
    }
    let suite = crediter({ ...etat, dette: null }, debiteur, -montant);
    for (const beneficiaire of beneficiaires) {
        suite = crediter(suite, beneficiaire, montant / beneficiaires.length);
    }
    return puis ? avancer(suite, 'fin', alea) : apresDette(suite, alea);
}

function apresDette(etat: EtatMagnats, alea: Alea): EtatMagnats {
    const [suivante, ...enAttente] = etat.enAttente;
    return suivante === undefined
        ? { ...etat, dette: null, phase: etat.retour }
        : payer({ ...etat, enAttente }, suivante, alea);
}

function doit(
    etat: EtatMagnats,
    montant: number,
    beneficiaires: string[],
    puis = false,
): Dette {
    return { debiteur: etat.tour, montant, beneficiaires, puis };
}

function tirer(etat: EtatMagnats, paquet: Paquet, alea: Alea): EtatMagnats {
    const joueur = etat.tour;
    const [carte, ...reste] = etat.paquets[paquet] as [number, ...number[]];
    const { type, valeur, hotel } = EFFETS[paquet][carte] as Effet;
    const position = etat.positions[joueur] as number;
    const pioche = noter(
        {
            ...etat,
            paquets: {
                ...etat.paquets,
                [paquet]: type === 'sortie' ? reste : [...reste, carte],
            },
        },
        { type: 'carte', joueur, paquet, carte },
    );
    const prochaine = (indices: number[]) =>
        indices.find((indice) => indice > position) ?? (indices[0] as number);
    if (type === 'aller') {
        return arriver(deplacer(pioche, valeur), alea);
    }
    if (type === 'gare') {
        return arriver(deplacer(pioche, prochaine(GARES)), alea, true);
    }
    if (type === 'service') {
        const vers = prochaine(SERVICES);
        const deplace = deplacer(pioche, vers);
        const proprietaire = etat.proprietaires[vers];
        if (
            proprietaire === undefined ||
            proprietaire === joueur ||
            etat.hypotheques.includes(vers)
        ) {
            return arriver(deplace, alea);
        }
        const des = [alea.entier(6) + 1, alea.entier(6) + 1];
        return arriver(
            noter({ ...deplace, des }, { type: 'des', joueur, des }),
            alea,
            true,
        );
    }
    if (type === 'reculer') {
        return arriver(
            {
                ...pioche,
                positions: { ...pioche.positions, [joueur]: position - valeur },
            },
            alea,
        );
    }
    if (type === 'prison') {
        return emprisonner(pioche);
    }
    if (type === 'recevoir') {
        return { ...crediter(pioche, joueur, valeur), phase: etat.retour };
    }
    if (type === 'sortie') {
        return {
            ...pioche,
            phase: etat.retour,
            sorties: {
                ...etat.sorties,
                [joueur]: [...(etat.sorties[joueur] as Paquet[]), paquet],
            },
        };
    }
    if (type === 'payer') {
        return payer(pioche, doit(pioche, valeur, []), alea);
    }
    if (type === 'reparations') {
        const [maisons, hotels] = batiments(etat, biensDe(etat, joueur)) as [
            number,
            number,
        ];
        return payer(
            pioche,
            doit(pioche, maisons * valeur + hotels * hotel, []),
            alea,
        );
    }
    const autres = enJeu(etat).filter((autre) => autre !== joueur);
    if (type === 'payerChacun') {
        return payer(
            pioche,
            doit(pioche, valeur * autres.length, autres),
            alea,
        );
    }
    return apresDette(
        {
            ...pioche,
            enAttente: autres.map((autre) => ({
                debiteur: autre,
                montant: valeur,
                beneficiaires: [joueur],
                puis: false,
            })),
        },
        alea,
    );
}

function arriver(etat: EtatMagnats, alea: Alea, carte = false): EtatMagnats {
    const joueur = etat.tour;
    const indice = etat.positions[joueur] as number;
    const visee = caseDe(indice);
    if (visee.type === 'allerPrison') {
        return emprisonner(etat);
    }
    if (visee.type === 'chance' || visee.type === 'caisse') {
        return tirer(etat, visee.type, alea);
    }
    if (visee.type === 'impot') {
        const note = noter(etat, {
            type: 'impot',
            joueur,
            montant: visee.prix,
        });
        return payer(note, doit(note, visee.prix, []), alea);
    }
    const proprietaire = etat.proprietaires[indice];
    if (visee.prix > 0 && proprietaire === undefined) {
        return { ...etat, phase: 'achat' };
    }
    if (
        proprietaire === undefined ||
        proprietaire === joueur ||
        etat.hypotheques.includes(indice)
    ) {
        return { ...etat, phase: etat.retour };
    }
    const montant = loyer(etat, indice, carte);
    const note = noter(etat, {
        type: 'loyer',
        joueur,
        autre: proprietaire,
        case: indice,
        montant,
    });
    return payer(note, doit(note, montant, [proprietaire]), alea);
}

function avancer(etat: EtatMagnats, retour: Retour, alea: Alea): EtatMagnats {
    const vers =
        ((etat.positions[etat.tour] as number) +
            (etat.des[0] as number) +
            (etat.des[1] as number)) %
        CASES.length;
    return arriver(deplacer({ ...etat, retour }, vers), alea);
}

function lancer(etat: EtatMagnats, alea: Alea): EtatMagnats {
    const joueur = etat.tour;
    const des = [alea.entier(6) + 1, alea.entier(6) + 1];
    const double = des[0] === des[1];
    const lance = noter({ ...etat, des }, { type: 'des', joueur, des });
    const essais = etat.prison[joueur];
    if (essais !== undefined) {
        if (double) {
            return avancer(liberer(lance), 'fin', alea);
        }
        const libre: EtatMagnats = { ...liberer(lance), retour: 'fin' };
        return essais < 2
            ? {
                  ...lance,
                  prison: { ...etat.prison, [joueur]: essais + 1 },
                  phase: 'fin',
              }
            : payer(libre, doit(libre, CAUTION, [], true), alea);
    }
    const doubles = double ? etat.doubles + 1 : 0;
    return doubles === 3
        ? emprisonner(lance)
        : avancer({ ...lance, doubles }, double ? 'lancer' : 'fin', alea);
}

function passerLaMain(etat: EtatMagnats): EtatMagnats {
    const rang = etat.ordre.indexOf(etat.tour);
    const suivant = [
        ...etat.ordre.slice(rang + 1),
        ...etat.ordre.slice(0, rang),
    ].find((joueur) => !etat.faillis.includes(joueur)) as string;
    const passes = etat.passes + etat.ordre.length / enJeu(etat).length;
    const limite = (etat.regles.duree as number) * etat.ordre.length - 1e-6;
    return {
        ...etat,
        tour: suivant,
        phase: etat.regles.duree !== 0 && passes >= limite ? 'fini' : 'lancer',
        retour: 'fin',
        doubles: 0,
        dette: null,
        exemptes: [],
        passes,
    };
}

export function liquidites(etat: EtatMagnats, joueur: string): number {
    return Object.entries(etat.proprietaires)
        .filter(([, proprietaire]) => proprietaire === joueur)
        .reduce(
            (somme, [cle]) => {
                const indice = Number(cle);
                const bien = caseDe(indice);
                return (
                    somme +
                    (etat.hypotheques.includes(indice) ? 0 : bien.prix / 2) +
                    (niveauDe(etat, indice) * bien.maison) / 2
                );
            },
            argentDe(etat, joueur),
        );
}

export function fortune(etat: EtatMagnats, joueur: string): number {
    return Object.entries(etat.proprietaires)
        .filter(([, proprietaire]) => proprietaire === joueur)
        .reduce(
            (somme, [cle]) => {
                const indice = Number(cle);
                const bien = caseDe(indice);
                return (
                    somme +
                    (etat.hypotheques.includes(indice)
                        ? bien.prix / 2
                        : bien.prix) +
                    niveauDe(etat, indice) * bien.maison
                );
            },
            argentDe(etat, joueur),
        );
}

function attribuer(
    etat: EtatMagnats,
    joueur: string,
    indice: number,
    prix: number,
): EtatMagnats {
    return noter(
        {
            ...crediter(etat, joueur, -prix),
            proprietaires: { ...etat.proprietaires, [indice]: joueur },
            phase: etat.retour,
            enchere: null,
        },
        { type: 'achat', joueur, case: indice, montant: prix },
    );
}

function ouvrirEnchere(
    etat: EtatMagnats,
    indice: number,
    premier: string,
): EtatMagnats {
    const rang = etat.ordre.indexOf(premier);
    const actifs = [
        ...etat.ordre.slice(rang),
        ...etat.ordre.slice(0, rang),
    ].filter((autre) => !etat.faillis.includes(autre));
    return {
        ...etat,
        phase: 'encheres',
        enchere: {
            case: indice,
            mise: 0,
            meneur: null,
            actifs,
            tourDe: premier,
            passes: 0,
        },
    };
}

function apresEnchere(etat: EtatMagnats): EtatMagnats {
    const [suivante, ...reste] = etat.aVendre;
    return suivante === undefined
        ? { ...etat, enchere: null, phase: etat.retour }
        : ouvrirEnchere({ ...etat, aVendre: reste }, suivante, etat.tour);
}

function encherir(etat: EtatMagnats, coup: unknown): Tour<EtatMagnats> {
    const enchere = etat.enchere as Enchere;
    const joueur = enchere.tourDe;
    const type = lireChamp(coup, 'type');
    const montant = lireChamp(coup, 'montant');
    const nombre = enchere.actifs.length;
    const prochain = enchere.actifs[
        (enchere.actifs.indexOf(joueur) + 1) % nombre
    ] as string;
    if (type === 'miser') {
        if (
            !Number.isInteger(montant) ||
            (montant as number) <= enchere.mise ||
            (montant as number) > argentDe(etat, joueur)
        ) {
            return { erreur: 'mise_invalide' };
        }
        if (nombre === 1) {
            return {
                etat: apresEnchere(
                    attribuer(etat, joueur, enchere.case, montant as number),
                ),
            };
        }
        return {
            etat: {
                ...etat,
                enchere: {
                    ...enchere,
                    mise: montant as number,
                    meneur: joueur,
                    tourDe: prochain,
                    passes: 0,
                },
            },
        };
    }
    if (type !== 'passer') {
        return { erreur: 'coup_invalide' };
    }
    const passes = enchere.passes + 1;
    if (enchere.meneur === null) {
        return passes >= nombre
            ? { etat: apresEnchere(etat) }
            : {
                  etat: {
                      ...etat,
                      enchere: { ...enchere, passes, tourDe: prochain },
                  },
              };
    }
    return passes >= nombre - 1
        ? {
              etat: apresEnchere(
                  attribuer(etat, enchere.meneur, enchere.case, enchere.mise),
              ),
          }
        : {
              etat: {
                  ...etat,
                  enchere: { ...enchere, passes, tourDe: prochain },
              },
          };
}

type Gestion = 'construire' | 'vendre' | 'hypothequer' | 'lever';

function disponible(etat: EtatMagnats, joueur: string): number {
    const engage = etat.enchere?.meneur === joueur ? etat.enchere.mise : 0;
    return argentDe(etat, joueur) - engage;
}

export function coutDeLevee(etat: EtatMagnats, indice: number): number {
    const taux = etat.exemptes.includes(indice) ? 0.5 : 0.55;
    return Math.round(caseDe(indice).prix * taux);
}

const REFUS: Record<
    Gestion,
    (etat: EtatMagnats, joueur: string, indice: number) => string | null
> = {
    construire: (etat, joueur, indice) => {
        const groupe = groupeDe(indice);
        const niveau = niveauDe(etat, indice);
        const [maisons, hotels] = batiments(etat, toutLePlateau) as [
            number,
            number,
        ];
        if (
            groupe.length === 0 ||
            groupe.some((autre) => etat.proprietaires[autre] !== joueur)
        ) {
            return 'groupe_incomplet';
        }
        if (groupe.some((autre) => etat.hypotheques.includes(autre))) {
            return 'groupe_hypotheque';
        }
        if (
            niveau === 5 ||
            niveau > Math.min(...groupe.map((autre) => niveauDe(etat, autre)))
        ) {
            return 'construction_inegale';
        }
        if (disponible(etat, joueur) < caseDe(indice).maison) {
            return 'argent_insuffisant';
        }
        return (niveau === 4 ? hotels >= HOTELS : maisons >= MAISONS)
            ? 'stock_epuise'
            : null;
    },
    vendre: (etat, joueur, indice) => {
        const niveau = niveauDe(etat, indice);
        if (etat.proprietaires[indice] !== joueur || niveau === 0) {
            return 'coup_invalide';
        }
        return niveau <
            Math.max(...groupeDe(indice).map((autre) => niveauDe(etat, autre)))
            ? 'construction_inegale'
            : null;
    },
    hypothequer: (etat, joueur, indice) => {
        if (
            etat.proprietaires[indice] !== joueur ||
            etat.hypotheques.includes(indice)
        ) {
            return 'coup_invalide';
        }
        return groupeDe(indice).some((autre) => niveauDe(etat, autre) > 0)
            ? 'batiments_presents'
            : null;
    },
    lever: (etat, joueur, indice) => {
        if (
            etat.proprietaires[indice] !== joueur ||
            !etat.hypotheques.includes(indice)
        ) {
            return 'coup_invalide';
        }
        return disponible(etat, joueur) < coutDeLevee(etat, indice)
            ? 'argent_insuffisant'
            : null;
    },
};

const GESTIONS = Object.keys(REFUS) as Gestion[];
const RESERVEES: Gestion[] = ['construire', 'lever'];

function endette(etat: EtatMagnats, joueur: string): boolean {
    return etat.dette?.debiteur === joueur;
}

function possibles(etat: EtatMagnats, joueur: string, type: Gestion) {
    if (
        !enJeu(etat).includes(joueur) ||
        (endette(etat, joueur) && RESERVEES.includes(type))
    ) {
        return [];
    }
    return toutLePlateau.filter(
        (indice) => REFUS[type](etat, joueur, indice) === null,
    );
}

export function apresVente(
    etat: EtatMagnats,
    indice: number,
): Record<number, number> {
    const groupe = groupeDe(indice);
    const niveau = niveauDe(etat, indice);
    const [maisons] = batiments(etat, toutLePlateau) as [number, number];
    const libres = MAISONS - maisons;
    if (niveau < 5 || libres >= 4) {
        return { [indice]: niveau - 1 };
    }
    const [auGroupe] = batiments(etat, groupe) as [number, number];
    const reserve = libres + auGroupe;
    const base = Math.floor(reserve / groupe.length);
    const favorises = groupe
        .filter((autre) => autre !== indice)
        .reverse()
        .slice(0, reserve % groupe.length);
    return Object.fromEntries(
        groupe.map((autre) => [
            autre,
            base + (favorises.includes(autre) ? 1 : 0),
        ]),
    );
}

function gerer(
    etat: EtatMagnats,
    joueur: string,
    type: Gestion,
    indice: number,
): Tour<EtatMagnats> {
    if (endette(etat, joueur) && RESERVEES.includes(type)) {
        return { erreur: 'coup_invalide' };
    }
    const refus = REFUS[type](etat, joueur, indice);
    if (refus !== null) {
        return { erreur: refus };
    }
    const visee = caseDe(indice);
    const niveau = niveauDe(etat, indice);
    if (type === 'construire') {
        return {
            etat: {
                ...crediter(etat, joueur, -visee.maison),
                niveaux: { ...etat.niveaux, [indice]: niveau + 1 },
            },
        };
    }
    if (type === 'vendre') {
        const niveaux = apresVente(etat, indice);
        const rendus = Object.entries(niveaux).reduce(
            (somme, [autre, reste]) =>
                somme + niveauDe(etat, Number(autre)) - reste,
            0,
        );
        return {
            etat: {
                ...crediter(etat, joueur, (rendus * visee.maison) / 2),
                niveaux: { ...etat.niveaux, ...niveaux },
            },
        };
    }
    if (type === 'hypothequer') {
        return {
            etat: {
                ...crediter(etat, joueur, visee.prix / 2),
                hypotheques: [...etat.hypotheques, indice],
            },
        };
    }
    return {
        etat: {
            ...crediter(etat, joueur, -coutDeLevee(etat, indice)),
            hypotheques: etat.hypotheques.filter((autre) => autre !== indice),
            exemptes: etat.exemptes.filter((autre) => autre !== indice),
        },
    };
}

export function interets(etat: EtatMagnats, indices: number[]): number {
    return indices
        .filter((indice) => etat.hypotheques.includes(indice))
        .reduce(
            (somme, indice) => somme + Math.round(caseDe(indice).prix * 0.05),
            0,
        );
}

function lireCases(valeur: unknown): number[] | null {
    if (
        !Array.isArray(valeur) ||
        valeur.some((element) => !toutLePlateau.includes(element as number)) ||
        new Set(valeur).size !== valeur.length
    ) {
        return null;
    }
    return valeur as number[];
}

function lireNombre(valeur: unknown): number | null {
    const nombre = valeur ?? 0;
    return Number.isInteger(nombre) && (nombre as number) >= 0
        ? (nombre as number)
        : null;
}

function offreValable(etat: EtatMagnats, offre: Offre): boolean {
    const { de, a } = offre;
    const cessible = (joueur: string) => (indice: number) =>
        etat.proprietaires[indice] === joueur &&
        groupeDe(indice).every((autre) => niveauDe(etat, autre) === 0);
    return (
        a !== de &&
        enJeu(etat).includes(a) &&
        offre.donne.length +
            offre.recoit.length +
            offre.sortiesDonnees +
            offre.sortiesRecues >
            0 &&
        offre.donne.every(cessible(de)) &&
        offre.recoit.every(cessible(a)) &&
        offre.sortiesDonnees <= (etat.sorties[de] as Paquet[]).length &&
        offre.sortiesRecues <= (etat.sorties[a] as Paquet[]).length &&
        offre.argent + interets(etat, offre.recoit) <= argentDe(etat, de) &&
        interets(etat, offre.donne) - offre.argent <= argentDe(etat, a)
    );
}

function proposer(
    etat: EtatMagnats,
    de: string,
    coup: unknown,
): Tour<EtatMagnats> {
    const a = lireChamp(coup, 'a');
    const donne = lireCases(lireChamp(coup, 'donne'));
    const recoit = lireCases(lireChamp(coup, 'recoit'));
    const argent = lireChamp(coup, 'argent');
    const sortiesDonnees = lireNombre(lireChamp(coup, 'sortiesDonnees'));
    const sortiesRecues = lireNombre(lireChamp(coup, 'sortiesRecues'));
    if (
        typeof a !== 'string' ||
        donne === null ||
        recoit === null ||
        sortiesDonnees === null ||
        sortiesRecues === null ||
        !Number.isInteger(argent)
    ) {
        return { erreur: 'coup_invalide' };
    }
    const offre: Offre = {
        de,
        a,
        donne,
        recoit,
        argent: argent as number,
        sortiesDonnees,
        sortiesRecues,
        reprise: etat.phase as Offre['reprise'],
    };
    if (!offreValable(etat, offre)) {
        return { erreur: 'echange_invalide' };
    }
    return { etat: { ...etat, offre, phase: 'echange' } };
}

function echanger(etat: EtatMagnats): EtatMagnats {
    const { de, a, donne, recoit, argent, sortiesDonnees, sortiesRecues } =
        etat.offre as Offre;
    const proprietaires = { ...etat.proprietaires };
    for (const indice of donne) {
        proprietaires[indice] = a;
    }
    for (const indice of recoit) {
        proprietaires[indice] = de;
    }
    const cartesDe = etat.sorties[de] as Paquet[];
    const cartesA = etat.sorties[a] as Paquet[];
    const paye = crediter(
        crediter(etat, de, -argent - interets(etat, recoit)),
        a,
        argent - interets(etat, donne),
    );
    return noter(
        {
            ...paye,
            proprietaires,
            sorties: {
                ...etat.sorties,
                [de]: [
                    ...cartesDe.slice(sortiesDonnees),
                    ...cartesA.slice(0, sortiesRecues),
                ],
                [a]: [
                    ...cartesA.slice(sortiesRecues),
                    ...cartesDe.slice(0, sortiesDonnees),
                ],
            },
            offre: null,
            phase: (etat.offre as Offre).reprise,
            exemptes: [
                ...etat.exemptes,
                ...[...donne, ...recoit].filter((indice) =>
                    etat.hypotheques.includes(indice),
                ),
            ],
        },
        { type: 'echange', joueur: de, autre: a },
    );
}

function faillite(etat: EtatMagnats, alea: Alea): EtatMagnats {
    const { debiteur: joueur, beneficiaires } = etat.dette as Dette;
    const biens = biensDe(etat, joueur);
    const heritier = beneficiaires.length === 1 ? beneficiaires[0] : undefined;
    const avoir =
        argentDe(etat, joueur) +
        biens.reduce(
            (somme, indice) =>
                somme + (niveauDe(etat, indice) * caseDe(indice).maison) / 2,
            0,
        );
    const sorties = etat.sorties[joueur] as Paquet[];
    let suite: EtatMagnats = {
        ...etat,
        argent: { ...etat.argent, [joueur]: 0 },
        niveaux: Object.fromEntries(
            Object.entries(etat.niveaux).filter(
                ([indice]) => !biens.includes(Number(indice)),
            ),
        ),
        proprietaires: Object.fromEntries(
            Object.entries(etat.proprietaires)
                .filter(
                    ([, autre]) => autre !== joueur || heritier !== undefined,
                )
                .map(([indice, autre]) => [
                    indice,
                    autre === joueur ? (heritier as string) : autre,
                ]),
        ),
        hypotheques: etat.hypotheques.filter(
            (indice) => heritier !== undefined || !biens.includes(indice),
        ),
        sorties: {
            ...etat.sorties,
            [joueur]: [],
            ...(heritier === undefined
                ? {}
                : {
                      [heritier]: [
                          ...(etat.sorties[heritier] as Paquet[]),
                          ...sorties,
                      ],
                  }),
        },
        paquets:
            heritier === undefined
                ? {
                      chance: [
                          ...etat.paquets.chance,
                          ...sorties
                              .filter((paquet) => paquet === 'chance')
                              .map(() => 7),
                      ],
                      caisse: [
                          ...etat.paquets.caisse,
                          ...sorties
                              .filter((paquet) => paquet === 'caisse')
                              .map(() => 4),
                      ],
                  }
                : etat.paquets,
        prison: liberer(etat, joueur).prison,
        exemptes:
            heritier === undefined
                ? etat.exemptes.filter((indice) => !biens.includes(indice))
                : [
                      ...etat.exemptes,
                      ...biens.filter((indice) =>
                          etat.hypotheques.includes(indice),
                      ),
                  ],
        faillis: [...etat.faillis, joueur],
    };
    for (const beneficiaire of beneficiaires) {
        suite = crediter(
            suite,
            beneficiaire,
            Math.floor(avoir / beneficiaires.length),
        );
    }
    if (heritier !== undefined) {
        suite = crediter(
            suite,
            heritier,
            -Math.min(argentDe(suite, heritier), interets(etat, biens)),
        );
    }
    suite = noter(suite, { type: 'faillite', joueur });
    if (enJeu(suite).length === 1) {
        return { ...suite, phase: 'fini', dette: null, enAttente: [] };
    }
    if (joueur !== etat.tour) {
        return apresDette(suite, alea);
    }
    const passe = passerLaMain(suite);
    return heritier === undefined
        ? apresEnchere({ ...passe, retour: 'lancer', aVendre: biens })
        : passe;
}

function jouer(
    etat: EtatMagnats,
    joueur: string,
    coup: unknown,
    alea: Alea,
): Tour<EtatMagnats> {
    const type = lireChamp(coup, 'type');
    if (etat.phase === 'fini') {
        return { erreur: 'partie_terminee' };
    }
    if (GESTIONS.includes(type as Gestion)) {
        const indice = lireChamp(coup, 'case');
        if (!enJeu(etat).includes(joueur)) {
            return { erreur: 'pas_ton_tour' };
        }
        return toutLePlateau.includes(indice as number)
            ? gerer(etat, joueur, type as Gestion, indice as number)
            : { erreur: 'coup_invalide' };
    }
    if (etat.phase === 'encheres') {
        return joueur === (etat.enchere as Enchere).tourDe
            ? encherir(etat, coup)
            : { erreur: 'pas_ton_tour' };
    }
    if (etat.phase === 'echange') {
        if (joueur !== (etat.offre as Offre).a) {
            return { erreur: 'pas_ton_tour' };
        }
        if (type === 'accepter') {
            return offreValable(etat, etat.offre as Offre)
                ? { etat: echanger(etat) }
                : { erreur: 'echange_invalide' };
        }
        return type === 'refuser'
            ? {
                  etat: {
                      ...etat,
                      offre: null,
                      phase: (etat.offre as Offre).reprise,
                  },
              }
            : { erreur: 'coup_invalide' };
    }
    if (etat.phase === 'dette') {
        const dette = etat.dette as Dette;
        if (joueur !== dette.debiteur) {
            return { erreur: 'pas_ton_tour' };
        }
        if (type === 'proposer') {
            return proposer(etat, joueur, coup);
        }
        if (type === 'faillite') {
            return liquidites(etat, joueur) >= dette.montant
                ? { erreur: 'peut_payer' }
                : { etat: faillite(etat, alea) };
        }
        if (type !== 'payer') {
            return { erreur: 'coup_invalide' };
        }
        return argentDe(etat, joueur) < dette.montant
            ? { erreur: 'argent_insuffisant' }
            : { etat: payer(etat, dette, alea) };
    }
    if (type === 'proposer') {
        return enJeu(etat).includes(joueur)
            ? proposer(etat, joueur, coup)
            : { erreur: 'pas_ton_tour' };
    }
    if (joueur !== etat.tour) {
        return { erreur: 'pas_ton_tour' };
    }
    if (etat.phase === 'achat') {
        const visee = etat.positions[joueur] as number;
        const { prix } = caseDe(visee);
        if (type === 'acheter') {
            return argentDe(etat, joueur) < prix
                ? { erreur: 'argent_insuffisant' }
                : { etat: attribuer(etat, joueur, visee, prix) };
        }
        if (type !== 'encherir') {
            return { erreur: 'coup_invalide' };
        }
        return { etat: ouvrirEnchere(etat, visee, joueur) };
    }
    if (etat.phase === 'fin') {
        return type === 'finir'
            ? { etat: passerLaMain(etat) }
            : { erreur: 'coup_invalide' };
    }
    if (type === 'lancer') {
        return { etat: lancer(etat, alea) };
    }
    if (etat.prison[joueur] === undefined) {
        return { erreur: 'coup_invalide' };
    }
    if (type === 'caution') {
        if (etat.prison[joueur] === 2) {
            return { erreur: 'coup_invalide' };
        }
        return argentDe(etat, joueur) < CAUTION
            ? { erreur: 'argent_insuffisant' }
            : { etat: crediter(liberer(etat), joueur, -CAUTION) };
    }
    const [paquet, ...reste] = etat.sorties[joueur] as Paquet[];
    if (type !== 'sortie' || paquet === undefined) {
        return { erreur: 'coup_invalide' };
    }
    return {
        etat: {
            ...liberer(etat),
            sorties: { ...etat.sorties, [joueur]: reste },
            paquets: {
                ...etat.paquets,
                [paquet]: [
                    ...etat.paquets[paquet],
                    paquet === 'chance' ? 7 : 4,
                ],
            },
        },
    };
}

function quiJoue(etat: EtatMagnats): string {
    if (etat.phase === 'encheres') {
        return (etat.enchere as Enchere).tourDe;
    }
    if (etat.phase === 'dette') {
        return (etat.dette as Dette).debiteur;
    }
    return etat.phase === 'echange' ? (etat.offre as Offre).a : etat.tour;
}

export const magnatsDuQuartier = definirJeu<EtatMagnats>({
    id: 'magnats-du-quartier',
    nom: 'Magnats du Quartier',
    joueursMin: 2,
    joueursMax: 6,
    options: REGLAGES,
    prereglages: PREREGLAGES,
    creer: (joueurs, alea, reglages = lireReglages(REGLAGES, null)) => {
        const partout = <Valeur>(valeur: Valeur) =>
            Object.fromEntries(joueurs.map((joueur) => [joueur, valeur]));
        const rangs = EFFETS.chance.map((_, rang) => rang);
        return {
            regles: reglages,
            ordre: joueurs,
            argent: partout(reglages.capital as number),
            positions: partout(0),
            proprietaires: {},
            niveaux: {},
            hypotheques: [],
            prison: {},
            sorties: partout<Paquet[]>([]),
            paquets: {
                chance: melanger(rangs, alea),
                caisse: melanger(rangs, alea),
            },
            tour: joueurs[0] as string,
            phase: 'lancer',
            retour: 'fin',
            doubles: 0,
            des: [0, 0],
            enchere: null,
            dette: null,
            enAttente: [],
            offre: null,
            faillis: [],
            exemptes: [],
            aVendre: [],
            passes: 0,
            journal: [],
        };
    },
    jouer,
    attendus: (etat) => (etat.phase === 'fini' ? [] : [quiJoue(etat)]),
    classement: (etat) =>
        etat.phase === 'fini'
            ? [
                  ...enJeu(etat).sort(
                      (a, b) => fortune(etat, b) - fortune(etat, a),
                  ),
                  ...[...etat.faillis].reverse(),
              ]
            : null,
    vuePublique: (etat) => ({
        phase: etat.phase,
        tour: etat.tour,
        argent: etat.argent,
        positions: etat.positions,
        proprietaires: etat.proprietaires,
        niveaux: etat.niveaux,
        hypotheques: etat.hypotheques,
        prison: Object.keys(etat.prison),
        sorties: Object.fromEntries(
            etat.ordre.map((joueur) => [
                joueur,
                (etat.sorties[joueur] as Paquet[]).length,
            ]),
        ),
        doubles: etat.doubles,
        des: etat.des,
        enchere: etat.enchere,
        dette: etat.dette,
        offre: etat.offre,
        faillis: etat.faillis,
        exemptes: etat.exemptes,
        aVendre: etat.aVendre,
        journal: etat.journal,
    }),
    vuePrivee: (etat, joueur) =>
        Object.fromEntries(
            GESTIONS.map((type) => [type, possibles(etat, joueur, type)]),
        ),
    coupAutomatique: (etat, joueur) => {
        if (etat.phase === 'encheres') {
            return { type: 'passer' };
        }
        if (etat.phase === 'echange') {
            return { type: 'refuser' };
        }
        if (etat.phase === 'achat') {
            return argentDe(etat, joueur) <
                caseDe(etat.positions[joueur] as number).prix
                ? { type: 'encherir' }
                : { type: 'acheter' };
        }
        if (etat.phase === 'dette') {
            if (argentDe(etat, joueur) >= (etat.dette as Dette).montant) {
                return { type: 'payer' };
            }
            const [aVendre] = possibles(etat, joueur, 'vendre');
            const [aHypothequer] = possibles(etat, joueur, 'hypothequer');
            if (aVendre !== undefined) {
                return { type: 'vendre', case: aVendre };
            }
            return aHypothequer === undefined
                ? { type: 'faillite' }
                : { type: 'hypothequer', case: aHypothequer };
        }
        return { type: etat.phase === 'fin' ? 'finir' : 'lancer' };
    },
    bilan: (etat) => ({
        lignes: Object.fromEntries(
            etat.ordre.map((joueur) => {
                const ruine = etat.faillis.includes(joueur);
                const total = ruine ? 0 : fortune(etat, joueur);
                const biens = Object.values(etat.proprietaires).filter(
                    (proprietaire) => proprietaire === joueur,
                ).length;
                return [
                    joueur,
                    {
                        points: total,
                        texte: `${String(total)} $`,
                        detail: ruine
                            ? 'en faillite'
                            : `${String(argentDe(etat, joueur))} $ en poche · ${accorder(biens, 'bien')}`,
                    },
                ];
            }),
        ),
    }),
});
