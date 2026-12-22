import { melanger } from './cartes.ts';
import {
    ARBITRE,
    type Alea,
    type Bilan,
    type Echeance,
    type OptionJeu,
    type Prereglage,
    type Reglages,
    type Tour,
    definirJeu,
    lireChamp,
    lireReglages,
} from './jeu.ts';

export type Role =
    | 'loup'
    | 'villageois'
    | 'voyante'
    | 'sorciere'
    | 'chasseur'
    | 'cupidon'
    | 'garde'
    | 'ancien'
    | 'voleur'
    | 'fillette';
export type Cause = 'loups' | 'poison' | 'vote' | 'chasseur' | 'chagrin';
type PhaseNuit =
    'voleur' | 'cupidon' | 'voyante' | 'garde' | 'loups' | 'sorciere';
export type PhaseVillage =
    | 'roles'
    | PhaseNuit
    | 'aube'
    | 'chasseur'
    | 'succession'
    | 'election'
    | 'debat'
    | 'vote'
    | 'verdict'
    | 'fini';
export type Camp = 'village' | 'loups' | 'amoureux' | 'personne';

export const DELAIS_VILLAGE: Record<Exclude<PhaseVillage, 'fini'>, number> = {
    roles: 30_000,
    voleur: 40_000,
    cupidon: 40_000,
    voyante: 40_000,
    garde: 30_000,
    loups: 45_000,
    sorciere: 40_000,
    aube: 12_000,
    chasseur: 30_000,
    succession: 30_000,
    election: 60_000,
    debat: 180_000,
    vote: 60_000,
    verdict: 12_000,
};
export const DELAI_ROLE_ABSENT_MS = 7_000;

const AUTO = 2;
const SECOND_VOTE = 2;
const NUIT: PhaseNuit[] = [
    'voleur',
    'cupidon',
    'voyante',
    'garde',
    'loups',
    'sorciere',
];
const GARDER = -1;
const ORDRE_ROLES: Role[] = [
    'loup',
    'voyante',
    'sorciere',
    'chasseur',
    'cupidon',
    'garde',
    'ancien',
    'fillette',
    'voleur',
    'villageois',
];
const NOMS_ROLES: Record<Role, string> = {
    loup: 'Loup-garou',
    villageois: 'Villageois',
    voyante: 'Voyante',
    sorciere: 'Sorcière',
    chasseur: 'Chasseur',
    cupidon: 'Cupidon',
    garde: 'Garde',
    ancien: 'Ancien',
    voleur: 'Voleur',
    fillette: 'Petite fille',
};
const TITRES: Record<Camp, string> = {
    village: 'Le village a chassé les loups-garous',
    loups: 'Les loups-garous ont dévoré le village',
    amoureux: 'Les amoureux ont survécu à tout le monde',
    personne: 'Plus personne n’est en vie : aucun camp ne gagne',
};
const FATALES_A_L_ANCIEN: Cause[] = ['vote', 'poison', 'chasseur'];

export interface Mort {
    joueur: string;
    role: Role;
    cause: Cause;
}

const OUI_NON = [
    { valeur: 1, nom: 'Oui' },
    { valeur: 0, nom: 'Non' },
];
const SELON_LA_TABLEE = [{ valeur: AUTO, nom: 'Selon la tablée' }, ...OUI_NON];

export const REGLAGES: OptionJeu[] = [
    {
        id: 'loups',
        nom: 'Loups-garous',
        choix: [
            { valeur: 0, nom: 'Selon la tablée' },
            { valeur: 1, nom: '1' },
            { valeur: 2, nom: '2' },
            { valeur: 3, nom: '3' },
            { valeur: 4, nom: '4' },
        ],
        defaut: 0,
    },
    { id: 'voyante', nom: 'Voyante', choix: OUI_NON, defaut: 1 },
    { id: 'sorciere', nom: 'Sorcière', choix: SELON_LA_TABLEE, defaut: AUTO },
    { id: 'chasseur', nom: 'Chasseur', choix: SELON_LA_TABLEE, defaut: AUTO },
    { id: 'cupidon', nom: 'Cupidon', choix: OUI_NON, defaut: 0 },
    { id: 'garde', nom: 'Garde', choix: OUI_NON, defaut: 0 },
    { id: 'ancien', nom: 'Ancien', choix: OUI_NON, defaut: 0 },
    { id: 'fillette', nom: 'Petite fille', choix: OUI_NON, defaut: 0 },
    { id: 'voleur', nom: 'Voleur', choix: OUI_NON, defaut: 0 },
    { id: 'capitaine', nom: 'Capitaine', choix: OUI_NON, defaut: 0 },
    {
        id: 'revelation',
        nom: 'Rôle des morts',
        choix: [
            { valeur: 1, nom: 'Révélé' },
            { valeur: 0, nom: 'Gardé secret' },
        ],
        defaut: 1,
    },
    {
        id: 'egalite',
        nom: 'Égalité au vote',
        choix: [
            { valeur: SECOND_VOTE, nom: 'Second vote, puis personne' },
            { valeur: 0, nom: 'Personne ne meurt' },
            { valeur: 1, nom: 'Tirage au sort' },
        ],
        defaut: SECOND_VOTE,
    },
    {
        id: 'debat',
        nom: 'Durée du débat',
        choix: [
            { valeur: 120_000, nom: '2 min' },
            { valeur: 180_000, nom: '3 min' },
            { valeur: 300_000, nom: '5 min' },
        ],
        defaut: DELAIS_VILLAGE.debat,
    },
    {
        id: 'rythme',
        nom: 'Rythme des autres moments',
        choix: [
            { valeur: 50, nom: 'Court' },
            { valeur: 100, nom: 'Normal' },
            { valeur: 200, nom: 'Long' },
        ],
        defaut: 100,
    },
];

const DEFAUTS = lireReglages(REGLAGES, null);

export const PREREGLAGES: Prereglage[] = [
    {
        id: 'classique',
        nom: 'Classique',
        description:
            'Voyante, puis sorcière et chasseur quand la tablée grandit.',
        reglages: DEFAUTS,
    },
    {
        id: 'decouverte',
        nom: 'Découverte',
        description: 'Des loups, une voyante et des villageois : rien d’autre.',
        reglages: { ...DEFAUTS, sorciere: 0, chasseur: 0 },
    },
    {
        id: 'grand-jeu',
        nom: 'Grand jeu',
        description:
            'Tous les rôles, voleur et petite fille compris, et un capitaine élu.',
        reglages: {
            ...DEFAUTS,
            sorciere: 1,
            chasseur: 1,
            cupidon: 1,
            garde: 1,
            ancien: 1,
            fillette: 1,
            voleur: 1,
            capitaine: 1,
        },
    },
    {
        id: 'brouillard',
        nom: 'Brouillard',
        description:
            'Le rôle des morts reste secret et une égalité se tire au sort.',
        reglages: { ...DEFAUTS, revelation: 0, egalite: 1, garde: 1 },
    },
    {
        id: 'eclair',
        nom: 'Éclair',
        description: 'Débat de deux minutes et nuits rapides.',
        reglages: { ...DEFAUTS, debat: 120_000, rythme: 50 },
    },
];

export interface EtatVillage {
    regles: Reglages;
    ordre: string[];
    roles: Record<string, Role>;
    cartes: Role[];
    reserve: Role[];
    capitaine: string | null;
    vivants: string[];
    phase: PhaseVillage;
    nuit: number;
    prets: string[];
    votesLoups: Record<string, string>;
    victime: string | null;
    potions: { vie: boolean; mort: boolean };
    visions: { cible: string; role: Role }[];
    amoureux: string[];
    protege: string | null;
    dernierProtege: string | null;
    ancienBlesse: boolean;
    pouvoirsPerdus: boolean;
    morts: Mort[];
    annonce: string[];
    votes: Record<string, string>;
    candidats: string[];
    tireur: string | null;
    retour: 'debat' | 'nuit';
    gagnants: Camp | null;
}

function loupsSelon(nombre: number): number {
    if (nombre >= 12) {
        return 3;
    }
    return nombre >= 8 ? 2 : 1;
}

export function composer(nombre: number, regles: Reglages = DEFAUTS): Role[] {
    const voulus = regles.loups === 0 ? loupsSelon(nombre) : regles.loups;
    const meute = Math.max(
        1,
        Math.min(voulus as number, Math.ceil(nombre / 2) - 1),
    );
    const demande = (role: string, seuil: number) =>
        regles[role] === 1 || (regles[role] === AUTO && nombre >= seuil);
    const speciaux = (
        [
            ['voyante', demande('voyante', 0)],
            ['sorciere', demande('sorciere', 6)],
            ['chasseur', demande('chasseur', 7)],
            ['cupidon', demande('cupidon', 0)],
            ['garde', demande('garde', 0)],
            ['ancien', demande('ancien', 0)],
            ['fillette', demande('fillette', 0)],
            ['voleur', demande('voleur', 0)],
        ] as [Role, boolean][]
    )
        .filter(([, voulu]) => voulu)
        .map(([role]) => role)
        .slice(0, Math.max(0, nombre - meute));
    return [
        ...Array.from({ length: meute }, () => 'loup' as const),
        ...speciaux,
        ...Array.from(
            {
                length:
                    Math.max(0, nombre - meute - speciaux.length) +
                    (speciaux.includes('voleur') ? 2 : 0),
            },
            () => 'villageois' as const,
        ),
    ];
}

function vivant(etat: EtatVillage, role: Role): string | undefined {
    return etat.vivants.find((joueur) => etat.roles[joueur] === role);
}

function loups(etat: EtatVillage): string[] {
    return etat.vivants.filter((joueur) => etat.roles[joueur] === 'loup');
}

function sAiment(etat: EtatVillage, a: string, b: string): boolean {
    return a !== b && etat.amoureux.includes(a) && etat.amoureux.includes(b);
}

function plusVote(
    votes: Record<string, string>,
    ordre: string[],
    double: string | null = null,
): string[] {
    const comptes = ordre.map((joueur) =>
        Object.entries(votes)
            .filter(([, cible]) => cible === joueur)
            .reduce(
                (somme, [votant]) => somme + (votant === double ? 2 : 1),
                0,
            ),
    );
    const maximum = Math.max(...comptes);
    return maximum === 0
        ? []
        : ordre.filter((_joueur, rang) => comptes[rang] === maximum);
}

function tuer(etat: EtatVillage, joueurs: string[], cause: Cause): EtatVillage {
    const endeuilles = joueurs.some((joueur) => etat.amoureux.includes(joueur))
        ? etat.amoureux.filter(
              (joueur) =>
                  !joueurs.includes(joueur) && etat.vivants.includes(joueur),
          )
        : [];
    const partis = [...joueurs, ...endeuilles];
    const acte = (joueur: string, raison: Cause): Mort => ({
        joueur,
        role: etat.roles[joueur] as Role,
        cause: raison,
    });
    return {
        ...etat,
        vivants: etat.vivants.filter((joueur) => !partis.includes(joueur)),
        pouvoirsPerdus:
            etat.pouvoirsPerdus ||
            (FATALES_A_L_ANCIEN.includes(cause) &&
                joueurs.some((joueur) => etat.roles[joueur] === 'ancien')),
        morts: [
            ...etat.morts,
            ...joueurs.map((joueur) => acte(joueur, cause)),
            ...endeuilles.map((joueur) => acte(joueur, 'chagrin')),
        ],
        annonce: partis,
    };
}

function phaseJouee(etat: EtatVillage, phase: PhaseNuit): boolean {
    if (phase === 'loups') {
        return true;
    }
    return (
        Object.values(etat.roles).includes(phase) &&
        ((phase !== 'cupidon' && phase !== 'voleur') || etat.nuit === 1)
    );
}

function leverLeJour(
    etat: EtatVillage,
    sauvee: boolean,
    empoisonnee: string | null,
): EtatVillage {
    const attaquee = sauvee ? null : etat.victime;
    const resiste =
        attaquee !== null &&
        etat.roles[attaquee] === 'ancien' &&
        !etat.ancienBlesse;
    const devores =
        attaquee !== null && !resiste && attaquee !== empoisonnee
            ? [attaquee]
            : [];
    const parLesLoups = tuer(
        { ...etat, ancienBlesse: etat.ancienBlesse || resiste },
        devores,
        'loups',
    );
    const empoisonnes =
        empoisonnee !== null && parLesLoups.vivants.includes(empoisonnee)
            ? [empoisonnee]
            : [];
    const mortsDeLaNuit = tuer(parLesLoups, empoisonnes, 'poison');
    return {
        ...mortsDeLaNuit,
        phase: 'aube',
        annonce: [...parLesLoups.annonce, ...mortsDeLaNuit.annonce],
    };
}

function suiteDeNuit(etat: EtatVillage, depuis: PhaseNuit | null): EtatVillage {
    const prochaine = NUIT.slice(
        depuis === null ? 0 : NUIT.indexOf(depuis) + 1,
    ).find((phase) => phaseJouee(etat, phase));
    return prochaine
        ? { ...etat, phase: prochaine }
        : leverLeJour(etat, false, null);
}

function commencerNuit(etat: EtatVillage): EtatVillage {
    return suiteDeNuit(
        {
            ...etat,
            nuit: etat.nuit + 1,
            prets: [],
            votesLoups: {},
            victime: null,
            votes: {},
            candidats: [],
            tireur: null,
            protege: null,
            dernierProtege: etat.protege,
        },
        null,
    );
}

function coupleMixte(etat: EtatVillage): boolean {
    const camps = etat.amoureux.map((joueur) => etat.roles[joueur] === 'loup');
    return camps.length === 2 && camps[0] !== camps[1];
}

function campGagnant(etat: EtatVillage): Camp | null {
    const meute = loups(etat).length;
    if (etat.vivants.length === 0) {
        return 'personne';
    }
    if (
        etat.vivants.length === 2 &&
        coupleMixte(etat) &&
        etat.amoureux.every((joueur) => etat.vivants.includes(joueur))
    ) {
        return 'amoureux';
    }
    if (meute === 0) {
        return 'village';
    }
    return meute === etat.vivants.length ? 'loups' : null;
}

function poursuivre(etat: EtatVillage, retour: 'debat' | 'nuit'): EtatVillage {
    const gagnants = campGagnant(etat);
    if (gagnants !== null) {
        return { ...etat, phase: 'fini', gagnants };
    }
    if (etat.capitaine !== null && !etat.vivants.includes(etat.capitaine)) {
        return { ...etat, phase: 'succession', retour, tireur: null };
    }
    if (
        etat.regles.capitaine === 1 &&
        etat.capitaine === null &&
        retour === 'debat'
    ) {
        return {
            ...etat,
            phase: 'election',
            retour,
            prets: [],
            votes: {},
            candidats: [],
            tireur: null,
        };
    }
    return retour === 'debat'
        ? {
              ...etat,
              phase: 'debat',
              prets: [],
              votes: {},
              candidats: [],
              tireur: null,
          }
        : commencerNuit(etat);
}

function apresLAnnonce(etat: EtatVillage): EtatVillage {
    const retour = etat.phase === 'aube' ? 'debat' : 'nuit';
    const tireur = etat.pouvoirsPerdus
        ? undefined
        : etat.annonce.find((joueur) => etat.roles[joueur] === 'chasseur');
    return tireur
        ? { ...etat, phase: 'chasseur', tireur, retour }
        : poursuivre(etat, retour);
}

function devorer(etat: EtatVillage, alea: Alea): EtatVillage {
    const designees = plusVote(etat.votesLoups, etat.ordre);
    const designee =
        designees.length > 1
            ? designees[alea.entier(designees.length)]
            : designees[0];
    return suiteDeNuit(
        {
            ...etat,
            victime:
                designee === undefined || designee === etat.protege
                    ? null
                    : designee,
        },
        'loups',
    );
}

function elire(etat: EtatVillage, alea: Alea): EtatVillage {
    const elus = plusVote(etat.votes, etat.vivants);
    const choix = elus.length > 0 ? elus : etat.vivants;
    return poursuivre(
        {
            ...etat,
            capitaine: choix[alea.entier(choix.length)] as string,
            votes: {},
        },
        'debat',
    );
}

function cartesPermises(etat: EtatVillage): number[] {
    const meute = etat.reserve.flatMap((role, rang) =>
        role === 'loup' ? [rang] : [],
    );
    const oblige =
        meute.length === etat.reserve.length ||
        (meute.length > 0 && !Object.values(etat.roles).includes('loup'));
    return oblige
        ? meute
        : [GARDER, ...etat.reserve.map((_role, rang) => rang)];
}

function voler(etat: EtatVillage, carte: number): EtatVillage {
    const voleur = vivant(etat, 'voleur') as string;
    return suiteDeNuit(
        carte === GARDER
            ? etat
            : {
                  ...etat,
                  roles: {
                      ...etat.roles,
                      [voleur]: etat.reserve[carte] as Role,
                  },
                  reserve: etat.reserve.map((role, rang) =>
                      rang === carte ? 'voleur' : role,
                  ),
              },
        'voleur',
    );
}

function depouiller(etat: EtatVillage, alea: Alea): EtatVillage {
    const plusVotes = plusVote(etat.votes, etat.ordre, etat.capitaine);
    const voixDuCapitaine = etat.votes[etat.capitaine ?? ''];
    const designes =
        voixDuCapitaine !== undefined && plusVotes.includes(voixDuCapitaine)
            ? [voixDuCapitaine]
            : plusVotes;
    const egalite = designes.length > 1;
    if (
        egalite &&
        etat.regles.egalite === SECOND_VOTE &&
        etat.candidats.length === 0
    ) {
        return { ...etat, votes: {}, candidats: designes };
    }
    const condamnes =
        egalite && etat.regles.egalite === 1
            ? [designes[alea.entier(designes.length)] as string]
            : designes;
    return {
        ...tuer(etat, condamnes.length === 1 ? condamnes : [], 'vote'),
        phase: 'verdict',
        candidats: [],
    };
}

function cibleVivante(etat: EtatVillage, coup: unknown): string | null {
    const cible = lireChamp(coup, 'cible');
    return typeof cible === 'string' && etat.vivants.includes(cible)
        ? cible
        : null;
}

function tirerAuHasard(etat: EtatVillage, alea: Alea): EtatVillage {
    const tireur = etat.tireur as string;
    const cibles = etat.vivants.filter(
        (joueur) => !sAiment(etat, tireur, joueur),
    );
    return poursuivre(
        {
            ...(cibles.length === 0
                ? etat
                : tuer(
                      etat,
                      [cibles[alea.entier(cibles.length)] as string],
                      'chasseur',
                  )),
            tireur: null,
        },
        etat.retour,
    );
}

function jouerEnArbitre(
    etat: EtatVillage,
    coup: unknown,
    alea: Alea,
): Tour<EtatVillage> {
    if (lireChamp(coup, 'type') !== 'temps') {
        return { erreur: 'coup_invalide' };
    }
    const suites: Record<Exclude<PhaseVillage, 'fini'>, () => EtatVillage> = {
        roles: () => commencerNuit(etat),
        voleur: () => voler(etat, cartesPermises(etat)[0] as number),
        succession: () =>
            poursuivre(
                {
                    ...etat,
                    capitaine: etat.vivants[
                        alea.entier(etat.vivants.length)
                    ] as string,
                },
                etat.retour,
            ),
        election: () => elire(etat, alea),
        cupidon: () => suiteDeNuit(etat, 'cupidon'),
        voyante: () => suiteDeNuit(etat, 'voyante'),
        garde: () => suiteDeNuit(etat, 'garde'),
        loups: () => devorer(etat, alea),
        sorciere: () => leverLeJour(etat, false, null),
        aube: () => apresLAnnonce(etat),
        verdict: () => apresLAnnonce(etat),
        chasseur: () => tirerAuHasard(etat, alea),
        debat: () => ({ ...etat, phase: 'vote', votes: {}, candidats: [] }),
        vote: () => depouiller(etat, alea),
    };
    return { etat: suites[etat.phase as Exclude<PhaseVillage, 'fini'>]() };
}

function unir(etat: EtatVillage, coup: unknown): Tour<EtatVillage> {
    const cibles = lireChamp(coup, 'cibles');
    if (
        lireChamp(coup, 'type') !== 'unir' ||
        !Array.isArray(cibles) ||
        cibles.length !== 2 ||
        cibles[0] === cibles[1] ||
        !cibles.every((cible) => etat.vivants.includes(cible as string))
    ) {
        return { erreur: 'coup_invalide' };
    }
    return {
        etat: suiteDeNuit({ ...etat, amoureux: cibles as string[] }, 'cupidon'),
    };
}

function empoisonner(
    etat: EtatVillage,
    joueur: string,
    coup: unknown,
): Tour<EtatVillage> {
    const sauver = lireChamp(coup, 'sauver') === true;
    const poison = lireChamp(coup, 'poison');
    const empoisonnee =
        typeof poison === 'string' &&
        etat.vivants.includes(poison) &&
        poison !== joueur &&
        !sAiment(etat, joueur, poison)
            ? poison
            : null;
    if (
        lireChamp(coup, 'type') !== 'potion' ||
        (sauver && (!etat.potions.vie || etat.victime === null)) ||
        (poison !== null && poison !== undefined && !empoisonnee) ||
        (empoisonnee !== null && !etat.potions.mort)
    ) {
        return { erreur: 'coup_invalide' };
    }
    return {
        etat: leverLeJour(
            {
                ...etat,
                potions: {
                    vie: etat.potions.vie && !sauver,
                    mort: etat.potions.mort && empoisonnee === null,
                },
            },
            sauver,
            empoisonnee,
        ),
    };
}

function jouerDeNuit(
    etat: EtatVillage,
    joueur: string,
    coup: unknown,
    alea: Alea,
): Tour<EtatVillage> {
    const type = lireChamp(coup, 'type');
    const cible = cibleVivante(etat, coup);
    if (etat.phase === 'voleur') {
        const carte = lireChamp(coup, 'carte');
        return type === 'voler' &&
            cartesPermises(etat).includes(carte as number)
            ? { etat: voler(etat, carte as number) }
            : { erreur: 'coup_invalide' };
    }
    if (etat.phase === 'cupidon') {
        return unir(etat, coup);
    }
    if (etat.phase === 'voyante') {
        if (type !== 'sonder' || !cible || cible === joueur) {
            return { erreur: 'coup_invalide' };
        }
        return {
            etat: suiteDeNuit(
                {
                    ...etat,
                    visions: [
                        ...etat.visions,
                        { cible, role: etat.roles[cible] as Role },
                    ],
                },
                'voyante',
            ),
        };
    }
    if (etat.phase === 'garde') {
        if (type !== 'proteger' || !cible || cible === etat.dernierProtege) {
            return { erreur: 'coup_invalide' };
        }
        return { etat: suiteDeNuit({ ...etat, protege: cible }, 'garde') };
    }
    if (etat.phase === 'loups') {
        if (
            type !== 'devorer' ||
            !cible ||
            etat.roles[cible] === 'loup' ||
            sAiment(etat, joueur, cible)
        ) {
            return { erreur: 'coup_invalide' };
        }
        const votesLoups = { ...etat.votesLoups, [joueur]: cible };
        const vote = { ...etat, votesLoups };
        return {
            etat:
                Object.keys(votesLoups).length === loups(etat).length
                    ? devorer(vote, alea)
                    : vote,
        };
    }
    return empoisonner(etat, joueur, coup);
}

function jouerDeJour(
    etat: EtatVillage,
    joueur: string,
    coup: unknown,
    alea: Alea,
): Tour<EtatVillage> {
    const type = lireChamp(coup, 'type');
    const cible = cibleVivante(etat, coup);
    if (etat.phase === 'chasseur') {
        if (type !== 'tirer' || !cible || sAiment(etat, joueur, cible)) {
            return { erreur: 'coup_invalide' };
        }
        return {
            etat: poursuivre(
                { ...tuer(etat, [cible], 'chasseur'), tireur: null },
                etat.retour,
            ),
        };
    }
    if (etat.phase === 'succession') {
        return type === 'nommer' && cible
            ? { etat: poursuivre({ ...etat, capitaine: cible }, etat.retour) }
            : { erreur: 'coup_invalide' };
    }
    if (etat.phase === 'election') {
        if (type !== 'elire' || !cible) {
            return { erreur: 'coup_invalide' };
        }
        const elu = { ...etat, votes: { ...etat.votes, [joueur]: cible } };
        return {
            etat:
                Object.keys(elu.votes).length === etat.vivants.length
                    ? elire(elu, alea)
                    : elu,
        };
    }
    if (etat.phase === 'debat') {
        if (type !== 'pret') {
            return { erreur: 'coup_invalide' };
        }
        const prets = [...etat.prets, joueur];
        return {
            etat:
                prets.length * 2 > etat.vivants.length
                    ? {
                          ...etat,
                          phase: 'vote',
                          prets,
                          votes: {},
                          candidats: [],
                      }
                    : { ...etat, prets },
        };
    }
    if (
        type !== 'voter' ||
        !cible ||
        cible === joueur ||
        sAiment(etat, joueur, cible) ||
        (etat.candidats.length > 0 && !etat.candidats.includes(cible))
    ) {
        return { erreur: 'coup_invalide' };
    }
    const votes = { ...etat.votes, [joueur]: cible };
    const vote = { ...etat, votes };
    return {
        etat: attendus(vote).length === 0 ? depouiller(vote, alea) : vote,
    };
}

function jouer(
    etat: EtatVillage,
    joueur: string,
    coup: unknown,
    alea: Alea,
): Tour<EtatVillage> {
    const type = lireChamp(coup, 'type');
    if (etat.phase === 'fini') {
        return { erreur: 'partie_terminee' };
    }
    if (joueur === ARBITRE) {
        return jouerEnArbitre(etat, coup, alea);
    }
    if (!attendus(etat).includes(joueur)) {
        return { erreur: 'pas_ton_tour' };
    }
    if (etat.phase === 'roles') {
        if (type !== 'pret') {
            return { erreur: 'coup_invalide' };
        }
        const prets = [...etat.prets, joueur];
        return {
            etat:
                prets.length === etat.ordre.length
                    ? commencerNuit(etat)
                    : { ...etat, prets },
        };
    }
    if (etat.phase === 'aube' || etat.phase === 'verdict') {
        return type === 'suite'
            ? { etat: apresLAnnonce(etat) }
            : { erreur: 'coup_invalide' };
    }
    return (NUIT as string[]).includes(etat.phase)
        ? jouerDeNuit(etat, joueur, coup, alea)
        : jouerDeJour(etat, joueur, coup, alea);
}

function attendus(etat: EtatVillage): string[] {
    const pouvoir = (role: Role) => {
        const joueur = etat.pouvoirsPerdus ? undefined : vivant(etat, role);
        return joueur ? [joueur] : [];
    };
    const listes: Record<PhaseVillage, () => string[]> = {
        roles: () =>
            etat.ordre.filter((joueur) => !etat.prets.includes(joueur)),
        voleur: () => pouvoir('voleur'),
        cupidon: () => pouvoir('cupidon'),
        voyante: () => pouvoir('voyante'),
        garde: () => pouvoir('garde'),
        loups: () => loups(etat).filter((loup) => !(loup in etat.votesLoups)),
        succession: () => [etat.capitaine as string],
        election: () =>
            etat.vivants.filter((joueur) => !(joueur in etat.votes)),
        sorciere: () => pouvoir('sorciere'),
        aube: () => etat.ordre,
        verdict: () => etat.ordre,
        chasseur: () => [etat.tireur as string],
        debat: () =>
            etat.vivants.filter((joueur) => !etat.prets.includes(joueur)),
        vote: () =>
            etat.vivants.filter(
                (joueur) =>
                    !(joueur in etat.votes) &&
                    (etat.candidats.length > 0
                        ? etat.candidats
                        : etat.vivants
                    ).some(
                        (cible) =>
                            cible !== joueur && !sAiment(etat, joueur, cible),
                    ),
            ),
        fini: () => [],
    };
    return listes[etat.phase]();
}

function echeance(etat: EtatVillage): Echeance | null {
    if (etat.phase === 'fini') {
        return null;
    }
    const sansActeur =
        (NUIT as string[]).includes(etat.phase) && attendus(etat).length === 0;
    const rythme = (etat.regles.rythme as number) / 100;
    let delaiMs = DELAIS_VILLAGE[etat.phase] * rythme;
    if (sansActeur) {
        delaiMs = DELAI_ROLE_ABSENT_MS;
    } else if (etat.phase === 'debat') {
        delaiMs = etat.regles.debat as number;
    }
    return {
        cle: `${etat.phase}-${String(etat.nuit)}-${String(etat.morts.length)}-${String(etat.candidats.length)}`,
        delaiMs,
        joueur: ARBITRE,
        coup: { type: 'temps' },
    };
}

function gagne(etat: EtatVillage, joueur: string): boolean {
    if (etat.gagnants === 'personne') {
        return false;
    }
    return etat.gagnants === 'amoureux'
        ? etat.amoureux.includes(joueur)
        : (etat.roles[joueur] === 'loup') === (etat.gagnants === 'loups');
}

function classement(etat: EtatVillage): string[] | null {
    if (etat.phase !== 'fini') {
        return null;
    }
    const rang = (joueur: string) =>
        (gagne(etat, joueur) ? 0 : 2) + (etat.vivants.includes(joueur) ? 0 : 1);
    return [...etat.ordre].sort((a, b) => rang(a) - rang(b));
}

function bilan(etat: EtatVillage): Bilan {
    const camp = etat.gagnants as Camp;
    const meute = etat.ordre.filter((joueur) => etat.roles[joueur] === 'loup');
    const village = etat.ordre.filter((joueur) => !meute.includes(joueur));
    const survivants = (joueurs: string[]) =>
        joueurs.filter((joueur) => etat.vivants.includes(joueur)).length;
    return {
        titre: TITRES[camp],
        lignes: Object.fromEntries(
            etat.ordre.map((joueur) => [
                joueur,
                {
                    points: null,
                    texte: NOMS_ROLES[etat.roles[joueur] as Role],
                    detail: [
                        etat.vivants.includes(joueur) ? 'en vie' : 'mort',
                        ...(etat.amoureux.includes(joueur) ? ['amoureux'] : []),
                        ...(etat.capitaine === joueur ? ['capitaine'] : []),
                    ].join(' · '),
                },
            ]),
        ),
        equipes: [
            {
                nom: 'Village',
                joueurs: village,
                texte: `${String(survivants(village))} en vie sur ${String(village.length)}`,
                gagnante: camp === 'village',
            },
            {
                nom: 'Loups-garous',
                joueurs: meute,
                texte: `${String(survivants(meute))} en vie sur ${String(meute.length)}`,
                gagnante: camp === 'loups',
            },
        ],
        gagnants: etat.ordre.filter((joueur) => gagne(etat, joueur)),
    };
}

export const nuitAuVillage = definirJeu<EtatVillage>({
    id: 'nuit-au-village',
    nom: 'Nuit au Village',
    joueursMin: 5,
    joueursMax: 12,
    options: REGLAGES,
    prereglages: PREREGLAGES,
    discret: true,
    creer: (joueurs, alea, reglages = DEFAUTS) => {
        const melangees = melanger(composer(joueurs.length, reglages), alea);
        const hors = melangees.indexOf('voleur', joueurs.length);
        const place = hors < 0 ? hors : alea.entier(joueurs.length);
        const roles = melangees.map((carte, rang) => {
            if (rang === place) {
                return 'voleur';
            }
            return rang === hors ? (melangees[place] as Role) : carte;
        });
        return {
            regles: reglages,
            ordre: joueurs,
            roles: Object.fromEntries(
                joueurs.map((joueur, rang) => [joueur, roles[rang] as Role]),
            ),
            cartes: roles,
            reserve: roles.slice(joueurs.length),
            capitaine: null,
            vivants: joueurs,
            phase: 'roles',
            nuit: 0,
            prets: [],
            votesLoups: {},
            victime: null,
            potions: { vie: true, mort: true },
            visions: [],
            amoureux: [],
            protege: null,
            dernierProtege: null,
            ancienBlesse: false,
            pouvoirsPerdus: false,
            morts: [],
            annonce: [],
            votes: {},
            candidats: [],
            tireur: null,
            retour: 'debat',
            gagnants: null,
        };
    },
    jouer,
    attendus,
    classement,
    vuePublique: (etat) => {
        const fini = etat.phase === 'fini';
        const secret = etat.regles.revelation === 0 && !fini;
        return {
            phase: etat.phase,
            nuit: etat.nuit,
            vivants: etat.vivants,
            morts: etat.morts.map((mort) => ({
                ...mort,
                role: secret ? null : mort.role,
            })),
            annonce: etat.annonce,
            prets: etat.prets,
            votants: Object.keys(etat.votes),
            votes: etat.phase === 'verdict' || fini ? etat.votes : null,
            candidats: etat.candidats,
            tireur: etat.tireur,
            gagnants: etat.gagnants,
            pouvoirsPerdus: etat.pouvoirsPerdus,
            capitaine: etat.capitaine,
            composition: ORDRE_ROLES.flatMap((role) =>
                etat.cartes.filter((autre) => autre === role),
            ),
            roles: fini ? etat.roles : null,
            amoureux: fini ? etat.amoureux : [],
        };
    },
    vuePrivee: (etat, joueur) => {
        const role = etat.roles[joueur] ?? null;
        return {
            role,
            meute:
                role === 'loup'
                    ? etat.ordre.filter((autre) => etat.roles[autre] === 'loup')
                    : [],
            votesLoups: role === 'loup' ? etat.votesLoups : {},
            visions: role === 'voyante' ? etat.visions : [],
            potions: role === 'sorciere' ? etat.potions : null,
            victime:
                role === 'sorciere' && etat.phase === 'sorciere'
                    ? etat.victime
                    : null,
            amour:
                etat.amoureux.find((autre) => sAiment(etat, joueur, autre)) ??
                null,
            couple: role === 'cupidon' ? etat.amoureux : [],
            interdit: role === 'garde' ? etat.dernierProtege : null,
            reserve:
                role === 'voleur' && etat.phase === 'voleur'
                    ? etat.reserve
                    : [],
            permises:
                role === 'voleur' && etat.phase === 'voleur'
                    ? cartesPermises(etat)
                    : [],
            espionnage:
                role === 'fillette' &&
                etat.vivants.includes(joueur) &&
                etat.phase === 'loups' &&
                !etat.pouvoirsPerdus
                    ? Object.values(etat.votesLoups)
                    : [],
        };
    },
    coupAutomatique: (etat) => {
        if (etat.phase === 'roles') {
            return { type: 'pret' };
        }
        return etat.phase === 'aube' || etat.phase === 'verdict'
            ? { type: 'suite' }
            : null;
    },
    echeance,
    bilan,
});
