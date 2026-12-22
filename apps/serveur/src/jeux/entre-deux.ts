import { melanger } from './cartes.ts';
import {
    ARBITRE,
    type Alea,
    type Echeance,
    type Tour,
    accorder,
    definirJeu,
    lireChamp,
    type OptionJeu,
    type Prereglage,
    type Reglages,
    lireReglages,
} from './jeu.ts';
import { SPECTRES } from './spectres.ts';

export const POINTS_POUR_GAGNER = 10;
export const JOUEURS_PAR_EQUIPES = 4;
export const CARTES_ENSEMBLE = 7;
export const CADRAN = 100;
export const INDICE_ENTRE_DEUX_MAX = 60;
export const DELAI_INDICE_ED_MS = 120_000;
export const DELAI_REGLAGE_MS = 120_000;
export const DELAI_PARI_MS = 30_000;

export type Cote = 'gauche' | 'droite';

export const REGLAGES: OptionJeu[] = [
    {
        id: 'points',
        nom: 'Points pour gagner',
        choix: [
            { valeur: 7, nom: '7' },
            { valeur: 10, nom: '10' },
            { valeur: 15, nom: '15' },
        ],
        defaut: POINTS_POUR_GAGNER,
    },
    {
        id: 'reglage',
        nom: 'Temps pour le curseur',
        choix: [
            { valeur: 60000, nom: '1 min' },
            { valeur: 120000, nom: '2 min' },
            { valeur: 180000, nom: '3 min' },
        ],
        defaut: DELAI_REGLAGE_MS,
    },
    {
        id: 'mode',
        nom: 'Façon de jouer',
        choix: [
            { valeur: 0, nom: 'Équipes dès 4 joueurs' },
            { valeur: 1, nom: 'Tous ensemble' },
        ],
        defaut: 0,
    },
];

export const PREREGLAGES: Prereglage[] = [
    {
        id: 'classique',
        nom: 'Classique',
        description: 'Première équipe à 10 points.',
        reglages: { points: 10, reglage: 120000, mode: 0 },
    },
    {
        id: 'eclair',
        nom: 'Éclair',
        description: '7 points et une minute pour le curseur.',
        reglages: { points: 7, reglage: 60000, mode: 0 },
    },
    {
        id: 'marathon',
        nom: 'Marathon',
        description: '15 points, trois minutes pour débattre.',
        reglages: { points: 15, reglage: 180000, mode: 0 },
    },
];

export interface EtatEntreDeux {
    regles: Reglages;
    ordre: string[];
    phase: 'equipes' | 'indice' | 'reglage' | 'pari' | 'revelation' | 'fini';
    equipes: Record<string, number>;
    scores: number[];
    tour: number;
    manche: number;
    mediums: number[];
    medium: string;
    spectre: [string, string];
    dejaVus: string[];
    cible: number;
    indice: string;
    position: number;
    pari: Cote | null;
    gains: number[];
    cartes: number;
    prolongation: number;
}

const NOMS_EQUIPES = ['Corail', 'Azur'];

function ensemble(etat: Pick<EtatEntreDeux, 'ordre' | 'regles'>): boolean {
    return etat.ordre.length < JOUEURS_PAR_EQUIPES || etat.regles.mode === 1;
}

export function pointsDeLEcart(ecart: number): number {
    if (ecart <= 2) {
        return 4;
    }
    if (ecart <= 7) {
        return 3;
    }
    return ecart <= 12 ? 2 : 0;
}

function repartir(ordre: string[], alea: Alea): Record<string, number> {
    return Object.fromEntries(
        melanger(ordre, alea).map((joueur, rang) => [joueur, rang % 2]),
    );
}

function membres(etat: EtatEntreDeux, equipe: number): string[] {
    return etat.ordre.filter((joueur) => etat.equipes[joueur] === equipe);
}

function equipiers(etat: EtatEntreDeux): string[] {
    return membres(etat, etat.tour).filter((joueur) => joueur !== etat.medium);
}

function nouvelleManche(
    etat: EtatEntreDeux,
    equipe: number,
    alea: Alea,
): EtatEntreDeux {
    const equipage = membres(etat, equipe);
    const rang = etat.mediums[equipe] as number;
    const neufs = SPECTRES.filter(([gauche]) => !etat.dejaVus.includes(gauche));
    const reserve = neufs.length > 0 ? neufs : SPECTRES;
    const spectre = reserve[alea.entier(reserve.length)] as [string, string];
    return {
        ...etat,
        phase: 'indice',
        tour: equipe,
        manche: etat.manche + 1,
        mediums: etat.mediums.map((autre, lequel) =>
            lequel === equipe ? autre + 1 : autre,
        ),
        medium: equipage[rang % equipage.length] as string,
        spectre,
        dejaVus:
            reserve === neufs ? [...etat.dejaVus, spectre[0]] : [spectre[0]],
        cible: alea.entier(CADRAN + 1),
        indice: '',
        position: CADRAN / 2,
        pari: null,
        gains: [0, 0],
    };
}

function reveler(etat: EtatEntreDeux): EtatEntreDeux {
    const points = pointsDeLEcart(Math.abs(etat.position - etat.cible));
    if (ensemble(etat)) {
        const gains = [Math.min(points, 3)];
        return {
            ...etat,
            phase: 'revelation',
            gains,
            cartes: etat.cartes - (points === 4 ? 0 : 1),
            scores: [(etat.scores[0] as number) + (gains[0] as number)],
        };
    }
    const bonCote: Cote | null =
        etat.cible === etat.position
            ? null
            : etat.cible < etat.position
              ? 'gauche'
              : 'droite';
    const gains = [0, 0];
    gains[etat.tour] = points;
    gains[1 - etat.tour] = points < 4 && etat.pari === bonCote ? 1 : 0;
    return {
        ...etat,
        phase: 'revelation',
        gains,
        scores: etat.scores.map(
            (score, equipe) => score + (gains[equipe] as number),
        ),
    };
}

function abandonner(etat: EtatEntreDeux, alea: Alea): EtatEntreDeux {
    if (!ensemble(etat)) {
        return nouvelleManche(etat, 1 - etat.tour, alea);
    }
    return continuer({ ...etat, cartes: etat.cartes - 1 }, alea);
}

function continuer(etat: EtatEntreDeux, alea: Alea): EtatEntreDeux {
    if (ensemble(etat)) {
        return etat.cartes > 0
            ? nouvelleManche(etat, 0, alea)
            : { ...etat, phase: 'fini' };
    }
    const [corail, azur] = etat.scores as [number, number];
    const objectif = etat.regles.points as number;
    if (etat.prolongation > 1) {
        return nouvelleManche(
            { ...etat, prolongation: etat.prolongation - 1 },
            1 - etat.tour,
            alea,
        );
    }
    if (corail === azur && corail >= objectif) {
        return nouvelleManche(
            { ...etat, prolongation: 2 },
            1 - etat.tour,
            alea,
        );
    }
    if (Math.max(corail, azur) >= objectif && corail !== azur) {
        return { ...etat, phase: 'fini' };
    }
    const rattrapage =
        etat.gains[etat.tour] === 4 &&
        (etat.scores[etat.tour] as number) <
            (etat.scores[1 - etat.tour] as number);
    return nouvelleManche(etat, rattrapage ? etat.tour : 1 - etat.tour, alea);
}

function valider(etat: EtatEntreDeux): EtatEntreDeux {
    return ensemble(etat) ? reveler(etat) : { ...etat, phase: 'pari' };
}

function jouerEnArbitre(
    etat: EtatEntreDeux,
    coup: unknown,
    alea: Alea,
): Tour<EtatEntreDeux> {
    if (lireChamp(coup, 'type') !== 'temps') {
        return { erreur: 'coup_invalide' };
    }
    if (etat.phase === 'indice') {
        return { etat: abandonner(etat, alea) };
    }
    if (etat.phase === 'reglage') {
        return { etat: valider(etat) };
    }
    return {
        etat: etat.phase === 'pari' ? reveler(etat) : continuer(etat, alea),
    };
}

function jouer(
    etat: EtatEntreDeux,
    joueur: string,
    coup: unknown,
    alea: Alea,
): Tour<EtatEntreDeux> {
    const type = lireChamp(coup, 'type');
    if (etat.phase === 'fini') {
        return { erreur: 'partie_terminee' };
    }
    if (etat.phase === 'equipes') {
        if (joueur !== etat.ordre[0]) {
            return { erreur: 'reserve_a_l_hote' };
        }
        if (type === 'melanger') {
            return {
                etat: { ...etat, equipes: repartir(etat.ordre, alea) },
            };
        }
        if (type !== 'commencer') {
            return { erreur: 'coup_invalide' };
        }
        const premiere = alea.entier(2);
        return {
            etat: nouvelleManche(
                {
                    ...etat,
                    scores: ensemble(etat)
                        ? etat.scores
                        : [premiere, 1 - premiere],
                },
                premiere,
                alea,
            ),
        };
    }
    if (joueur === ARBITRE) {
        return jouerEnArbitre(etat, coup, alea);
    }
    if (!attendus(etat).includes(joueur)) {
        return { erreur: 'pas_ton_tour' };
    }
    if (etat.phase === 'revelation') {
        return type === 'suite'
            ? { etat: continuer(etat, alea) }
            : { erreur: 'coup_invalide' };
    }
    if (etat.phase === 'indice') {
        const saisie = lireChamp(coup, 'texte');
        const texte =
            typeof saisie === 'string'
                ? saisie.replace(/\s+/g, ' ').trim()
                : '';
        if (type === 'passer') {
            return { etat: abandonner(etat, alea) };
        }
        if (
            type !== 'indice' ||
            texte === '' ||
            texte.length > INDICE_ENTRE_DEUX_MAX
        ) {
            return { erreur: 'coup_invalide' };
        }
        return { etat: { ...etat, phase: 'reglage', indice: texte } };
    }
    if (etat.phase === 'reglage') {
        const position = lireChamp(coup, 'position');
        if (type === 'valider') {
            return { etat: valider(etat) };
        }
        if (
            type !== 'regler' ||
            !Number.isInteger(position) ||
            (position as number) < 0 ||
            (position as number) > CADRAN
        ) {
            return { erreur: 'coup_invalide' };
        }
        return { etat: { ...etat, position: position as number } };
    }
    const cote = lireChamp(coup, 'cote');
    if (type !== 'parier' || (cote !== 'gauche' && cote !== 'droite')) {
        return { erreur: 'coup_invalide' };
    }
    return { etat: reveler({ ...etat, pari: cote }) };
}

function attendus(etat: EtatEntreDeux): string[] {
    if (etat.phase === 'equipes') {
        return [etat.ordre[0] as string];
    }
    if (etat.phase === 'indice') {
        return [etat.medium];
    }
    if (etat.phase === 'reglage') {
        return equipiers(etat);
    }
    if (etat.phase === 'pari') {
        return membres(etat, 1 - etat.tour);
    }
    return etat.phase === 'revelation' ? etat.ordre : [];
}

function echeance(etat: EtatEntreDeux): Echeance | null {
    const delais = {
        indice: DELAI_INDICE_ED_MS,
        reglage: etat.regles.reglage as number,
        pari: DELAI_PARI_MS,
    };
    if (
        etat.phase === 'equipes' ||
        etat.phase === 'revelation' ||
        etat.phase === 'fini'
    ) {
        return null;
    }
    return {
        cle: `${etat.phase}-${String(etat.manche)}`,
        delaiMs: delais[etat.phase],
        joueur: ARBITRE,
        coup: { type: 'temps' },
    };
}

export const entreDeux = definirJeu<EtatEntreDeux>({
    id: 'entre-deux',
    nom: 'Entre Deux',
    joueursMin: 2,
    joueursMax: 12,
    options: REGLAGES,
    prereglages: PREREGLAGES,
    creer: (joueurs, alea, reglages = lireReglages(REGLAGES, null)) => {
        const depart: EtatEntreDeux = {
            regles: reglages,
            ordre: joueurs,
            phase: 'equipes',
            equipes: repartir(joueurs, alea),
            scores: [0, 1],
            tour: 0,
            manche: 0,
            mediums: [0, 0],
            medium: '',
            spectre: ['', ''],
            dejaVus: [],
            cible: 0,
            indice: '',
            position: CADRAN / 2,
            pari: null,
            gains: [0, 0],
            cartes: 0,
            prolongation: 0,
        };
        if (!ensemble(depart)) {
            return depart;
        }
        return nouvelleManche(
            {
                ...depart,
                equipes: Object.fromEntries(
                    joueurs.map((joueur) => [joueur, 0]),
                ),
                scores: [0],
                mediums: [alea.entier(joueurs.length)],
                cartes: CARTES_ENSEMBLE,
            },
            0,
            alea,
        );
    },
    jouer,
    attendus,
    classement: (etat) => {
        if (etat.phase !== 'fini') {
            return null;
        }
        if (ensemble(etat)) {
            return etat.ordre;
        }
        const gagnante =
            (etat.scores[0] as number) > (etat.scores[1] as number) ? 0 : 1;
        return [...membres(etat, gagnante), ...membres(etat, 1 - gagnante)];
    },
    vuePublique: (etat) => {
        const revele = etat.phase === 'revelation' || etat.phase === 'fini';
        return {
            phase: etat.phase,
            hote: etat.ordre[0],
            equipes: etat.equipes,
            scores: etat.scores,
            objectif: etat.regles.points as number,
            tour: etat.tour,
            medium: etat.medium,
            spectre: etat.spectre,
            indice: etat.indice,
            position: etat.position,
            pari: etat.pari,
            cible: revele ? etat.cible : null,
            gains: etat.gains,
            cartes: ensemble(etat) ? etat.cartes : null,
        };
    },
    vuePrivee: (etat, joueur) => ({
        cible:
            joueur === etat.medium && etat.phase !== 'equipes'
                ? etat.cible
                : null,
    }),
    coupAutomatique: (etat) => {
        if (etat.phase === 'equipes') {
            return { type: 'commencer' };
        }
        return etat.phase === 'indice' ? { type: 'passer' } : null;
    },
    echeance,
    bilan: (etat) => {
        const seuls = ensemble(etat);
        const gagnante =
            (etat.scores[0] as number) > (etat.scores[1] as number) ? 0 : 1;
        const pointsDe = (equipe: number) => etat.scores[equipe] as number;
        return {
            lignes: Object.fromEntries(
                etat.ordre.map((joueur) => {
                    const equipe = seuls ? 0 : (etat.equipes[joueur] as number);
                    return [
                        joueur,
                        {
                            points: pointsDe(equipe),
                            texte: accorder(pointsDe(equipe), 'pt'),
                            ...(seuls
                                ? {}
                                : { detail: NOMS_EQUIPES[equipe] as string }),
                        },
                    ];
                }),
            ),
            ...(seuls
                ? { gagnants: [] }
                : {
                      equipes: [0, 1].map((equipe) => ({
                          nom: NOMS_EQUIPES[equipe] as string,
                          joueurs: membres(etat, equipe),
                          texte: accorder(pointsDe(equipe), 'pt'),
                          gagnante: gagnante === equipe,
                      })),
                      gagnants: membres(etat, gagnante),
                  }),
        };
    },
});
