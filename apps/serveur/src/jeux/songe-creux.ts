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

export const IMAGES = 84;
export const MAIN_SONGE = 6;
export const POINTS_SONGE = 30;
export const RECIT_MAX = 80;
export const DELAIS_SONGE = {
    recit: 120_000,
    choix: 90_000,
    vote: 60_000,
};

export const REGLAGES: OptionJeu[] = [
    {
        id: 'points',
        nom: 'Points pour gagner',
        choix: [
            { valeur: 20, nom: '20' },
            { valeur: 30, nom: '30' },
            { valeur: 40, nom: '40' },
        ],
        defaut: POINTS_SONGE,
    },
    {
        id: 'main',
        nom: 'Images en main',
        choix: [
            { valeur: 5, nom: '5' },
            { valeur: 6, nom: '6' },
            { valeur: 7, nom: '7' },
        ],
        defaut: MAIN_SONGE,
    },
];

export const PREREGLAGES: Prereglage[] = [
    {
        id: 'classique',
        nom: 'Classique',
        description: '30 points pour gagner, six images en main.',
        reglages: { points: 30, main: 6 },
    },
    {
        id: 'eclair',
        nom: 'Éclair',
        description: '20 points pour gagner.',
        reglages: { points: 20, main: 6 },
    },
    {
        id: 'marathon',
        nom: 'Marathon',
        description: '40 points et sept images en main.',
        reglages: { points: 40, main: 7 },
    },
];

export interface EtatSonge {
    regles: Reglages;
    ordre: string[];
    phase: 'recit' | 'choix' | 'vote' | 'bilan' | 'fini';
    tour: number;
    conteur: string;
    mains: Record<string, number[]>;
    pioche: number[];
    defausse: number[];
    recit: string;
    image: number | null;
    choix: Record<string, number>;
    table: number[];
    seconds: Record<string, number>;
    votes: Record<string, number>;
    points: Record<string, number>;
    gains: Record<string, number>;
}

function aTrois(etat: Pick<EtatSonge, 'ordre'>): boolean {
    return etat.ordre.length === 3;
}

function tailleDeMain(etat: EtatSonge): number {
    return (etat.regles.main as number) + (aTrois(etat) ? 1 : 0);
}

function aFini(etat: EtatSonge, joueur: string): boolean {
    return joueur in (aTrois(etat) ? etat.seconds : etat.choix);
}

function estDe(etat: EtatSonge, joueur: string, image: number): boolean {
    return etat.choix[joueur] === image || etat.seconds[joueur] === image;
}

function mainDe(etat: EtatSonge, joueur: string): number[] {
    return etat.mains[joueur] as number[];
}

function autres(etat: EtatSonge): string[] {
    return etat.ordre.filter((joueur) => joueur !== etat.conteur);
}

function suivantDe(etat: EtatSonge): string {
    const rang = etat.ordre.indexOf(etat.conteur);
    return etat.ordre[(rang + 1) % etat.ordre.length] as string;
}

function nouveauTour(etat: EtatSonge, conteur: string): EtatSonge {
    return {
        ...etat,
        phase: 'recit',
        tour: etat.tour + 1,
        conteur,
        recit: '',
        image: null,
        choix: {},
        seconds: {},
        table: [],
        votes: {},
        gains: {},
    };
}

function retirer(etat: EtatSonge, joueur: string, image: number): EtatSonge {
    return {
        ...etat,
        mains: {
            ...etat.mains,
            [joueur]: mainDe(etat, joueur).filter((autre) => autre !== image),
        },
    };
}

function devoiler(etat: EtatSonge, alea: Alea): EtatSonge {
    return {
        ...etat,
        phase: 'vote',
        table: melanger(
            [
                etat.image as number,
                ...Object.values(etat.choix),
                ...Object.values(etat.seconds),
            ],
            alea,
        ),
    };
}

function proposer(
    etat: EtatSonge,
    joueur: string,
    image: number,
    alea: Alea,
): EtatSonge {
    const retire = retirer(etat, joueur, image);
    const propose =
        joueur in etat.choix
            ? { ...retire, seconds: { ...etat.seconds, [joueur]: image } }
            : { ...retire, choix: { ...etat.choix, [joueur]: image } };
    return autres(propose).every((autre) => aFini(propose, autre))
        ? devoiler(propose, alea)
        : propose;
}

function compter(etat: EtatSonge): EtatSonge {
    const devineurs = autres(etat);
    const trouveurs = devineurs.filter(
        (joueur) => etat.votes[joueur] === etat.image,
    );
    const partage = trouveurs.length > 0 && trouveurs.length < devineurs.length;
    const gains = Object.fromEntries(
        devineurs.map((joueur) => {
            const voix = Object.values(etat.votes).filter((image) =>
                estDe(etat, joueur, image),
            ).length;
            const base = partage ? (trouveurs.includes(joueur) ? 3 : 0) : 2;
            return [joueur, base + voix];
        }),
    );
    gains[etat.conteur] = partage ? 3 : 0;
    if (Object.keys(etat.votes).length === 0) {
        return { ...etat, phase: 'bilan', gains: {} };
    }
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

function continuer(etat: EtatSonge, alea: Alea): EtatSonge {
    const gagne = etat.ordre.some(
        (joueur) =>
            (etat.points[joueur] as number) >= (etat.regles.points as number),
    );
    const manques = etat.ordre.map(
        (joueur) => tailleDeMain(etat) - mainDe(etat, joueur).length,
    );
    const besoin = manques.reduce((total, manque) => total + manque, 0);
    if (gagne) {
        return { ...etat, phase: 'fini' };
    }
    const jouees = [...etat.defausse, ...etat.table];
    const assez = etat.pioche.length >= besoin;
    const pioche = assez
        ? etat.pioche
        : [...etat.pioche, ...melanger(jouees, alea)];
    let pris = 0;
    const mains = Object.fromEntries(
        etat.ordre.map((joueur, rang) => {
            const debut = pris;
            pris += manques[rang] as number;
            return [
                joueur,
                [...mainDe(etat, joueur), ...pioche.slice(debut, pris)],
            ];
        }),
    );
    return nouveauTour(
        {
            ...etat,
            pioche: pioche.slice(besoin),
            defausse: assez ? jouees : [],
            mains,
        },
        suivantDe(etat),
    );
}

function jouerEnArbitre(
    etat: EtatSonge,
    coup: unknown,
    alea: Alea,
): Tour<EtatSonge> {
    if (lireChamp(coup, 'type') !== 'temps') {
        return { erreur: 'coup_invalide' };
    }
    if (etat.phase === 'recit') {
        return { etat: nouveauTour(etat, suivantDe(etat)) };
    }
    if (etat.phase === 'choix') {
        return {
            etat: [...attendus(etat), ...attendus(etat)].reduce(
                (courant, joueur) =>
                    courant.phase === 'choix' && !aFini(courant, joueur)
                        ? proposer(
                              courant,
                              joueur,
                              mainDe(courant, joueur)[0] as number,
                              alea,
                          )
                        : courant,
                etat,
            ),
        };
    }
    return {
        etat: etat.phase === 'vote' ? compter(etat) : continuer(etat, alea),
    };
}

function jouer(
    etat: EtatSonge,
    joueur: string,
    coup: unknown,
    alea: Alea,
): Tour<EtatSonge> {
    const type = lireChamp(coup, 'type');
    const image = lireChamp(coup, 'image');
    if (etat.phase === 'fini') {
        return { erreur: 'partie_terminee' };
    }
    if (joueur === ARBITRE) {
        return jouerEnArbitre(etat, coup, alea);
    }
    if (!attendus(etat).includes(joueur)) {
        return { erreur: 'pas_ton_tour' };
    }
    if (etat.phase === 'bilan') {
        return type === 'suite'
            ? { etat: continuer(etat, alea) }
            : { erreur: 'coup_invalide' };
    }
    if (etat.phase === 'vote') {
        if (
            type !== 'voter' ||
            !etat.table.includes(image as number) ||
            estDe(etat, joueur, image as number)
        ) {
            return { erreur: 'coup_invalide' };
        }
        const votes = { ...etat.votes, [joueur]: image as number };
        const vote = { ...etat, votes };
        return {
            etat:
                Object.keys(votes).length === etat.ordre.length - 1
                    ? compter(vote)
                    : vote,
        };
    }
    if (!mainDe(etat, joueur).includes(image as number)) {
        return { erreur: 'coup_invalide' };
    }
    if (etat.phase === 'choix') {
        return type === 'proposer'
            ? { etat: proposer(etat, joueur, image as number, alea) }
            : { erreur: 'coup_invalide' };
    }
    const saisie = lireChamp(coup, 'recit');
    const recit =
        typeof saisie === 'string' ? saisie.replace(/\s+/g, ' ').trim() : '';
    if (type !== 'raconter' || recit === '' || recit.length > RECIT_MAX) {
        return { erreur: 'coup_invalide' };
    }
    return {
        etat: {
            ...retirer(etat, joueur, image as number),
            phase: 'choix',
            recit,
            image: image as number,
        },
    };
}

function attendus(etat: EtatSonge): string[] {
    if (etat.phase === 'recit') {
        return [etat.conteur];
    }
    if (etat.phase === 'choix') {
        return autres(etat).filter((joueur) => !aFini(etat, joueur));
    }
    if (etat.phase === 'vote') {
        return autres(etat).filter((joueur) => !(joueur in etat.votes));
    }
    return etat.phase === 'bilan' ? etat.ordre : [];
}

function echeance(etat: EtatSonge): Echeance | null {
    if (etat.phase === 'bilan' || etat.phase === 'fini') {
        return null;
    }
    return {
        cle: `${etat.phase}-${String(etat.tour)}`,
        delaiMs: DELAIS_SONGE[etat.phase],
        joueur: ARBITRE,
        coup: { type: 'temps' },
    };
}

export const songeCreux = definirJeu<EtatSonge>({
    id: 'songe-creux',
    nom: 'Songe-Creux',
    joueursMin: 3,
    joueursMax: 8,
    options: REGLAGES,
    prereglages: PREREGLAGES,
    creer: (joueurs, alea, reglages = lireReglages(REGLAGES, null)) => {
        const main = (reglages.main as number) + (joueurs.length === 3 ? 1 : 0);
        const paquet = melanger(
            Array.from({ length: IMAGES }, (_, image) => image),
            alea,
        );
        return nouveauTour(
            {
                regles: reglages,
                ordre: joueurs,
                phase: 'recit',
                tour: 0,
                conteur: '',
                mains: Object.fromEntries(
                    joueurs.map((joueur, rang) => [
                        joueur,
                        paquet.slice(rang * main, (rang + 1) * main),
                    ]),
                ),
                pioche: paquet.slice(joueurs.length * main),
                defausse: [],
                recit: '',
                image: null,
                choix: {},
                seconds: {},
                table: [],
                votes: {},
                points: Object.fromEntries(
                    joueurs.map((joueur) => [joueur, 0]),
                ),
                gains: {},
            },
            joueurs[0] as string,
        );
    },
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
            conteur: etat.conteur,
            recit: etat.recit,
            table: etat.table,
            proposes: autres(etat).filter((joueur) => aFini(etat, joueur)),
            votants: Object.keys(etat.votes),
            image: revele ? etat.image : null,
            auteurs: revele ? etat.choix : null,
            seconds: revele ? etat.seconds : null,
            votes: revele ? etat.votes : null,
            points: etat.points,
            gains: etat.gains,
            objectif: etat.regles.points as number,
            pioche: etat.pioche.length,
        };
    },
    vuePrivee: (etat, joueur) => ({
        main: etat.mains[joueur] ?? [],
        mienne:
            joueur === etat.conteur ? etat.image : (etat.choix[joueur] ?? null),
        seconde: etat.seconds[joueur] ?? null,
    }),
    echeance,
    bilan: (etat) => bilanDePoints(etat.ordre, etat.points),
});
