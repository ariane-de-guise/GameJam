import { melanger } from './cartes.ts';
import {
    ARBITRE,
    type Alea,
    type DemandeArbitrage,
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
import { LISTES } from './listes.ts';

export const MAIN_ABECE = 8;
export const MANCHES_A_GAGNER = 3;
export const DELAI_TOUR_MS = 20_000;
export const DELAI_DERNIERE_CARTE_MS = 10_000;
export const DELAI_VOTE_MS = 20_000;
export const MOT_MAX = 40;
export const REPONSE = 'reponse';

export type Action = 'inverse' | 'stop' | 'echange' | 'liste';

export interface CarteAbece {
    id: string;
    lettre: string | null;
    bonus: number;
    action: Action | null;
}

export interface EvenementAbece {
    joueur: string;
    action:
        | 'pose'
        | 'refuse'
        | 'deja_dit'
        | 'pioche'
        | 'temps'
        | 'donne'
        | 'gagne'
        | Action;
    mot?: string;
    cible?: string;
}

export const REGLAGES: OptionJeu[] = [
    {
        id: 'main',
        nom: 'Cartes au départ',
        choix: [
            { valeur: 5, nom: '5' },
            { valeur: 7, nom: '7' },
            { valeur: 8, nom: '8' },
        ],
        defaut: MAIN_ABECE,
    },
    {
        id: 'manches',
        nom: 'Manches à gagner',
        choix: [
            { valeur: 1, nom: '1' },
            { valeur: 2, nom: '2' },
            { valeur: 3, nom: '3' },
        ],
        defaut: MANCHES_A_GAGNER,
    },
    {
        id: 'duree',
        nom: 'Temps par tour',
        choix: [
            { valeur: 20000, nom: '20 s' },
            { valeur: 30000, nom: '30 s' },
            { valeur: 45000, nom: '45 s' },
        ],
        defaut: DELAI_TOUR_MS,
    },
    {
        id: 'jokers',
        nom: 'Jokers (lettre au choix)',
        choix: [
            { valeur: 0, nom: 'Aucun' },
            { valeur: 2, nom: '2' },
        ],
        defaut: 0,
    },
];

export const PREREGLAGES: Prereglage[] = [
    {
        id: 'classique',
        nom: 'Classique',
        description: '8 cartes, 3 manches à gagner, 20 secondes par tour.',
        reglages: { main: 8, manches: 3, duree: 20000, jokers: 0 },
    },
    {
        id: 'eclair',
        nom: 'Éclair',
        description: 'Une seule manche de 5 cartes.',
        reglages: { main: 5, manches: 1, duree: 20000, jokers: 0 },
    },
    {
        id: 'tranquille',
        nom: 'Tranquille',
        description: '45 secondes pour trouver son mot, et deux jokers.',
        reglages: { main: 7, manches: 2, duree: 45000, jokers: 2 },
    },
];

export interface EtatAbece {
    regles: Reglages;
    ordre: string[];
    mains: Record<string, CarteAbece[]>;
    pioche: CarteAbece[];
    defausse: CarteAbece[];
    sens: 1 | -1;
    tour: string;
    phase: 'choix' | 'tour' | 'jugement' | 'vote' | 'don' | 'fini';
    liste: string | null;
    propositions: string[];
    vues: string[];
    dits: string[];
    acceptes: { joueur: string; mot: string }[];
    enAttente: { carte: CarteAbece; mot: string } | null;
    votes: Record<string, boolean>;
    aDonner: number;
    choisi: string;
    passes: number;
    manche: number;
    gagnees: Record<string, number>;
    compteur: number;
    dernier: EvenementAbece | null;
}

const EXEMPLAIRES: Record<string, number> = {
    A: 4,
    B: 3,
    C: 4,
    D: 3,
    E: 2,
    F: 2,
    G: 3,
    H: 2,
    I: 2,
    J: 2,
    K: 1,
    L: 3,
    M: 4,
    N: 2,
    O: 2,
    P: 4,
    Q: 1,
    R: 3,
    S: 4,
    T: 3,
    U: 2,
    V: 2,
    W: 1,
    X: 1,
    Y: 1,
    Z: 1,
};

const BONUS: Record<string, number> = {
    E: 1,
    H: 1,
    I: 1,
    J: 1,
    O: 1,
    U: 1,
    K: 2,
    W: 2,
    Y: 2,
    Z: 2,
    Q: 3,
    X: 3,
};

export const JOKER = '*';

const ACTIONS: Action[] = ['inverse', 'stop', 'echange', 'liste'];
const ARTICLES = /^(?:les |le |la |l'|l’|un |une |des |du |de la |d'|d’)/;

export function creerPaquetAbece(nombreDeJokers = 0): CarteAbece[] {
    const lettres = Object.entries(EXEMPLAIRES).flatMap(([lettre, nombre]) =>
        Array.from({ length: nombre }, (_, copie) => ({
            id: `${lettre}${String(copie)}`,
            lettre,
            bonus: BONUS[lettre] ?? 0,
            action: null,
        })),
    );
    const actions = ACTIONS.flatMap((action) =>
        Array.from({ length: 4 }, (_, copie) => ({
            id: `${action}${String(copie)}`,
            lettre: null,
            bonus: 0,
            action,
        })),
    );
    const jokers = Array.from({ length: nombreDeJokers }, (_, copie) => ({
        id: `joker${String(copie)}`,
        lettre: JOKER,
        bonus: 0,
        action: null,
    }));
    return [...lettres, ...jokers, ...actions];
}

export function normaliser(mot: string): string {
    return mot
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .toLowerCase()
        .replaceAll('œ', 'oe')
        .replaceAll('æ', 'ae')
        .replace(/\s+/g, ' ')
        .trim();
}

export function sansArticle(mot: string): string {
    return normaliser(mot).replace(ARTICLES, '');
}

export function cleDeMot(mot: string): string {
    return sansArticle(mot)
        .replace(/[^\p{L}\p{N}]+/gu, ' ')
        .trim();
}

export function commencePar(mot: string, lettre: string): boolean {
    const initiale = lettre.toLowerCase();
    return (
        normaliser(mot).startsWith(initiale) ||
        sansArticle(mot).startsWith(initiale)
    );
}

function mainDe(etat: EtatAbece, joueur: string): CarteAbece[] {
    return etat.mains[joueur] as CarteAbece[];
}

function suivant(etat: EtatAbece, depuis: string, pas = 1): string {
    const nombre = etat.ordre.length;
    const rang = etat.ordre.indexOf(depuis) + etat.sens * pas;
    return etat.ordre[((rang % nombre) + nombre) % nombre] as string;
}

function passer(etat: EtatAbece, pas = 1): EtatAbece {
    return {
        ...etat,
        tour: suivant(etat, etat.tour, pas),
        phase: 'tour',
        enAttente: null,
        votes: {},
        aDonner: 0,
        compteur: etat.compteur + 1,
    };
}

function donner(
    etat: EtatAbece,
    joueur: string,
    nombre: number,
    alea: Alea,
): EtatAbece {
    let { pioche, defausse } = etat;
    if (pioche.length < nombre) {
        pioche = [...pioche, ...melanger(defausse, alea)];
        defausse = [];
    }
    return {
        ...etat,
        pioche: pioche.slice(nombre),
        defausse,
        mains: {
            ...etat.mains,
            [joueur]: [...mainDe(etat, joueur), ...pioche.slice(0, nombre)],
        },
    };
}

function proposer(etat: EtatAbece, alea: Alea): EtatAbece {
    const neuves = LISTES.filter((liste) => !etat.vues.includes(liste));
    const reserve = neuves.length >= 3 ? neuves : LISTES;
    const propositions = melanger(reserve, alea).slice(0, 3);
    return {
        ...etat,
        phase: 'choix',
        propositions,
        vues:
            reserve === neuves ? [...etat.vues, ...propositions] : propositions,
        enAttente: null,
        votes: {},
        aDonner: 0,
        compteur: etat.compteur + 1,
    };
}

function distribuer(
    base: Pick<EtatAbece, 'regles' | 'ordre' | 'gagnees' | 'vues' | 'compteur'>,
    manche: number,
    premier: string,
    dernier: EvenementAbece | null,
    alea: Alea,
): EtatAbece {
    const paquet = melanger(
        creerPaquetAbece(base.regles.jokers as number),
        alea,
    );
    return proposer(
        {
            ...base,
            mains: Object.fromEntries(
                base.ordre.map((joueur, rang) => [
                    joueur,
                    paquet.slice(
                        rang * (base.regles.main as number),
                        (rang + 1) * (base.regles.main as number),
                    ),
                ]),
            ),
            pioche: paquet.slice(
                base.ordre.length * (base.regles.main as number),
            ),
            defausse: [],
            sens: 1,
            tour: premier,
            phase: 'choix',
            liste: null,
            propositions: [],
            dits: [],
            acceptes: [],
            enAttente: null,
            votes: {},
            aDonner: 0,
            choisi: premier,
            passes: 0,
            manche,
            dernier,
        },
        alea,
    );
}

function penaliser(
    etat: EtatAbece,
    dernier: EvenementAbece,
    alea: Alea,
): EtatAbece {
    const servi = { ...donner(etat, etat.tour, 1, alea), dernier };
    const passes =
        dernier.action === 'pioche' || dernier.action === 'temps'
            ? etat.passes + 1
            : 0;
    if (passes >= etat.ordre.length) {
        return proposer(
            { ...servi, tour: etat.choisi, liste: null, dits: [], passes: 0 },
            alea,
        );
    }
    return { ...passer(servi), passes };
}

function retirer(etat: EtatAbece, carte: CarteAbece): EtatAbece {
    return {
        ...etat,
        mains: {
            ...etat.mains,
            [etat.tour]: mainDe(etat, etat.tour).filter(
                (autre) => autre.id !== carte.id,
            ),
        },
        defausse: [...etat.defausse, carte],
    };
}

function accepter(etat: EtatAbece, alea: Alea): EtatAbece {
    const { carte, mot } = etat.enAttente as { carte: CarteAbece; mot: string };
    const joueur = etat.tour;
    const pose: EtatAbece = {
        ...retirer(etat, carte),
        dits: [...etat.dits, cleDeMot(mot)],
        passes: 0,
        acceptes: [...etat.acceptes, { joueur, mot }],
        dernier: { joueur, action: 'pose', mot },
    };
    if (mainDe(pose, joueur).length === 0) {
        const gagnees = {
            ...etat.gagnees,
            [joueur]: (etat.gagnees[joueur] as number) + 1,
        };
        if (gagnees[joueur] === (etat.regles.manches as number)) {
            return {
                ...pose,
                gagnees,
                phase: 'fini',
                enAttente: null,
                dernier: { joueur, action: 'gagne', mot },
            };
        }
        return distribuer(
            { ...pose, gagnees },
            etat.manche + 1,
            joueur,
            { joueur, action: 'gagne', mot },
            alea,
        );
    }
    if (carte.bonus > 0) {
        return {
            ...pose,
            phase: 'don',
            enAttente: null,
            aDonner: carte.bonus,
            compteur: etat.compteur + 1,
        };
    }
    return passer(pose);
}

function refuser(etat: EtatAbece, alea: Alea): EtatAbece {
    const { mot } = etat.enAttente as { mot: string };
    return penaliser(etat, { joueur: etat.tour, action: 'refuse', mot }, alea);
}

function trancher(etat: EtatAbece, alea: Alea): EtatAbece {
    const voix = Object.values(etat.votes);
    const contre = voix.filter((pour) => !pour).length;
    return contre * 2 > voix.length
        ? refuser(etat, alea)
        : accepter(etat, alea);
}

function poser(
    etat: EtatAbece,
    carte: CarteAbece,
    coup: unknown,
    alea: Alea,
): Tour<EtatAbece> {
    const brut = lireChamp(coup, 'mot');
    const mot =
        typeof brut === 'string' ? brut.replace(/\s+/g, ' ').trim() : '';
    if (mot.length === 0 || mot.length > MOT_MAX) {
        return { erreur: 'mot_invalide' };
    }
    if (carte.lettre !== JOKER && !commencePar(mot, carte.lettre as string)) {
        return { erreur: 'mauvaise_lettre' };
    }
    if (etat.dits.includes(cleDeMot(mot))) {
        return {
            etat: penaliser(
                etat,
                { joueur: etat.tour, action: 'deja_dit', mot },
                alea,
            ),
        };
    }
    return {
        etat: {
            ...etat,
            phase: 'jugement',
            enAttente: { carte, mot },
            compteur: etat.compteur + 1,
        },
    };
}

function agir(
    etat: EtatAbece,
    carte: CarteAbece,
    coup: unknown,
    alea: Alea,
): Tour<EtatAbece> {
    const joueur = etat.tour;
    const main = mainDe(etat, joueur);
    if (main.length === 1) {
        return { erreur: 'derniere_carte_action' };
    }
    const action = carte.action as Action;
    const cible = lireChamp(coup, 'cible');
    const joue: EtatAbece = {
        ...retirer(etat, carte),
        passes: 0,
        dernier: { joueur, action },
    };
    if (action === 'inverse') {
        return { etat: passer({ ...joue, sens: etat.sens === 1 ? -1 : 1 }) };
    }
    if (action === 'stop') {
        return { etat: passer(joue, 2) };
    }
    if (action === 'liste') {
        return {
            etat: proposer({ ...joue, liste: null, dits: [], sens: 1 }, alea),
        };
    }
    if (
        typeof cible !== 'string' ||
        cible === joueur ||
        !etat.ordre.includes(cible)
    ) {
        return { erreur: 'cible_invalide' };
    }
    return {
        etat: passer({
            ...joue,
            mains: {
                ...joue.mains,
                [joueur]: mainDe(joue, cible),
                [cible]: mainDe(joue, joueur),
            },
            dernier: { joueur, action, cible },
        }),
    };
}

function jouerSonTour(
    etat: EtatAbece,
    coup: unknown,
    alea: Alea,
): Tour<EtatAbece> {
    const type = lireChamp(coup, 'type');
    if (type === 'piocher') {
        return {
            etat: penaliser(
                etat,
                { joueur: etat.tour, action: 'pioche' },
                alea,
            ),
        };
    }
    if (type !== 'poser') {
        return { erreur: 'coup_invalide' };
    }
    const carte = mainDe(etat, etat.tour).find(
        (autre) => autre.id === lireChamp(coup, 'carte'),
    );
    if (!carte) {
        return { erreur: 'coup_invalide' };
    }
    return carte.action
        ? agir(etat, carte, coup, alea)
        : poser(etat, carte, coup, alea);
}

function distribuerLeBonus(
    etat: EtatAbece,
    coup: unknown,
    alea: Alea,
): Tour<EtatAbece> {
    const cibles = lireChamp(coup, 'cibles');
    if (
        lireChamp(coup, 'type') !== 'donner' ||
        !Array.isArray(cibles) ||
        cibles.length !== etat.aDonner ||
        cibles.some(
            (cible) => cible === etat.tour || !etat.ordre.includes(cible),
        )
    ) {
        return { erreur: 'coup_invalide' };
    }
    const servi = (cibles as string[]).reduce(
        (courant, cible) => donner(courant, cible, 1, alea),
        etat,
    );
    return {
        etat: passer({
            ...servi,
            dernier: { joueur: etat.tour, action: 'donne' },
        }),
    };
}

function jouer(
    etat: EtatAbece,
    joueur: string,
    coup: unknown,
    alea: Alea,
): Tour<EtatAbece> {
    const type = lireChamp(coup, 'type');
    if (etat.phase === 'fini') {
        return { erreur: 'partie_terminee' };
    }
    if (joueur === ARBITRE) {
        if (etat.phase === 'tour' && type === 'temps') {
            return {
                etat: penaliser(
                    etat,
                    { joueur: etat.tour, action: 'temps' },
                    alea,
                ),
            };
        }
        if (etat.phase === 'vote' && type === 'depouiller') {
            return { etat: trancher(etat, alea) };
        }
        if (etat.phase === 'jugement' && type === 'verdicts') {
            const verdicts = lireChamp(coup, 'verdicts');
            if (verdicts === null || verdicts === undefined) {
                return {
                    etat: {
                        ...etat,
                        phase: 'vote',
                        votes: {},
                        compteur: etat.compteur + 1,
                    },
                };
            }
            return {
                etat:
                    lireChamp(verdicts, REPONSE) === true
                        ? accepter(etat, alea)
                        : refuser(etat, alea),
            };
        }
        return { erreur: 'coup_invalide' };
    }
    if (etat.phase === 'vote') {
        const pour = lireChamp(coup, 'pour');
        if (
            joueur === etat.tour ||
            !etat.ordre.includes(joueur) ||
            joueur in etat.votes
        ) {
            return { erreur: 'pas_ton_tour' };
        }
        if (type !== 'voter' || typeof pour !== 'boolean') {
            return { erreur: 'coup_invalide' };
        }
        const votes = { ...etat.votes, [joueur]: pour };
        const compte = { ...etat, votes };
        return {
            etat:
                Object.keys(votes).length === etat.ordre.length - 1
                    ? trancher(compte, alea)
                    : compte,
        };
    }
    if (joueur !== etat.tour || etat.phase === 'jugement') {
        return { erreur: 'pas_ton_tour' };
    }
    if (etat.phase === 'don') {
        return distribuerLeBonus(etat, coup, alea);
    }
    if (etat.phase === 'tour') {
        return jouerSonTour(etat, coup, alea);
    }
    const rang = lireChamp(coup, 'liste');
    const liste =
        typeof rang === 'number' ? etat.propositions[rang] : undefined;
    if (type !== 'choisir' || liste === undefined) {
        return { erreur: 'coup_invalide' };
    }
    return {
        etat: passer({
            ...etat,
            liste,
            propositions: [],
            dits: [],
            choisi: joueur,
            passes: 0,
        }),
    };
}

function attendus(etat: EtatAbece): string[] {
    if (etat.phase === 'fini' || etat.phase === 'jugement') {
        return [];
    }
    if (etat.phase === 'vote') {
        return etat.ordre.filter(
            (joueur) => joueur !== etat.tour && !(joueur in etat.votes),
        );
    }
    return [etat.tour];
}

function coupAutomatique(etat: EtatAbece, joueur: string): unknown {
    if (etat.phase === 'vote') {
        return { type: 'voter', pour: true };
    }
    if (etat.phase === 'choix') {
        return { type: 'choisir', liste: 0 };
    }
    if (etat.phase === 'don') {
        return {
            type: 'donner',
            cibles: Array.from({ length: etat.aDonner }, () =>
                suivant(etat, joueur),
            ),
        };
    }
    return { type: 'piocher' };
}

function echeance(etat: EtatAbece): Echeance | null {
    const cle = `${etat.phase}-${String(etat.compteur)}`;
    if (etat.phase === 'tour') {
        return {
            cle,
            delaiMs:
                mainDe(etat, etat.tour).length === 1
                    ? DELAI_DERNIERE_CARTE_MS
                    : (etat.regles.duree as number),
            joueur: ARBITRE,
            coup: { type: 'temps' },
        };
    }
    if (etat.phase === 'vote') {
        return {
            cle,
            delaiMs: DELAI_VOTE_MS,
            joueur: ARBITRE,
            coup: { type: 'depouiller' },
        };
    }
    if (etat.phase === 'choix' || etat.phase === 'don') {
        return {
            cle,
            delaiMs: etat.regles.duree as number,
            joueur: etat.tour,
            coup: coupAutomatique(etat, etat.tour),
        };
    }
    return null;
}

function arbitrage(etat: EtatAbece): DemandeArbitrage | null {
    const attente = etat.phase === 'jugement' ? etat.enAttente : null;
    if (!attente) {
        return null;
    }
    return {
        cle: `jugement-${String(etat.compteur)}`,
        questions: [
            {
                id: REPONSE,
                categorie: etat.liste as string,
                lettre:
                    attente.carte.lettre === JOKER
                        ? sansArticle(attente.mot).charAt(0).toUpperCase()
                        : (attente.carte.lettre as string),
                reponse: attente.mot,
            },
        ],
    };
}

function classement(etat: EtatAbece): string[] | null {
    if (etat.phase !== 'fini') {
        return null;
    }
    return [...etat.ordre].sort(
        (a, b) =>
            (etat.gagnees[b] as number) - (etat.gagnees[a] as number) ||
            mainDe(etat, a).length - mainDe(etat, b).length,
    );
}

export const abeceChoc = definirJeu<EtatAbece>({
    id: 'abece-choc',
    nom: 'Abécé-Choc',
    joueursMin: 2,
    joueursMax: 8,
    options: REGLAGES,
    prereglages: PREREGLAGES,
    creer: (joueurs, alea, reglages = lireReglages(REGLAGES, null)) =>
        distribuer(
            {
                regles: reglages,
                ordre: joueurs,
                gagnees: Object.fromEntries(
                    joueurs.map((joueur) => [joueur, 0]),
                ),
                vues: [],
                compteur: 0,
            },
            1,
            joueurs[0] as string,
            null,
            alea,
        ),
    jouer,
    attendus,
    classement,
    vuePublique: (etat) => ({
        phase: etat.phase,
        manche: etat.manche,
        objectif: etat.regles.manches as number,
        liste: etat.liste,
        propositions: etat.propositions,
        tour: etat.tour,
        sens: etat.sens,
        tailles: Object.fromEntries(
            etat.ordre.map((joueur) => [joueur, mainDe(etat, joueur).length]),
        ),
        pioche: etat.pioche.length,
        gagnees: etat.gagnees,
        acceptes: etat.acceptes,
        enAttente: etat.enAttente && {
            lettre: etat.enAttente.carte.lettre,
            mot: etat.enAttente.mot,
        },
        votes: Object.keys(etat.votes),
        aDonner: etat.aDonner,
        dernier: etat.dernier,
    }),
    vuePrivee: (etat, joueur) => ({ main: etat.mains[joueur] ?? [] }),
    coupAutomatique,
    echeance,
    arbitrage,
    bilan: (etat) =>
        bilanDePoints(etat.ordre, etat.gagnees, 'manche', 'manches'),
});
