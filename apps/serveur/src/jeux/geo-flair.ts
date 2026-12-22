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
import { LIEUX } from './lieux.ts';
import { RUES, type Rue } from './rues.ts';

export const MANCHES_GEO = 5;
export const POINTS_MAX = 5000;
export const DEMI_PORTEE_KM = 2000;
export const RAYON_TERRE_KM = 6371;
export const DELAI_DEVINE_GEO_MS = 60_000;
export const DELAI_DEVINE_RUES_MS = 120_000;

export interface Position {
    lat: number;
    lon: number;
}

export type ModeGeo = 'photos' | 'rues';

const LISTES: Record<ModeGeo, Rue[]> = { photos: LIEUX, rues: RUES };

export const REGLAGES: OptionJeu[] = [
    {
        id: 'manches',
        nom: 'Manches',
        choix: [
            { valeur: 3, nom: '3' },
            { valeur: 5, nom: '5' },
            { valeur: 10, nom: '10' },
        ],
        defaut: MANCHES_GEO,
    },
    {
        id: 'rythme',
        nom: 'Temps pour deviner',
        choix: [
            { valeur: 50, nom: 'Court' },
            { valeur: 100, nom: 'Normal' },
            { valeur: 200, nom: 'Long' },
        ],
        defaut: 100,
    },
];

export const PREREGLAGES: Prereglage[] = [
    {
        id: 'classique',
        nom: 'Classique',
        description: 'Cinq lieux à trouver.',
        reglages: { manches: 5, rythme: 100 },
    },
    {
        id: 'eclair',
        nom: 'Éclair',
        description: 'Trois lieux, deux fois moins de temps.',
        reglages: { manches: 3, rythme: 50 },
    },
    {
        id: 'tour-du-monde',
        nom: 'Tour du monde',
        description: 'Dix lieux et le temps de bien chercher.',
        reglages: { manches: 10, rythme: 200 },
    },
];

export interface EtatGeo {
    regles: Reglages;
    mode: ModeGeo;
    ordre: string[];
    phase: 'devine' | 'revelation' | 'fini';
    manche: number;
    lieu: number;
    dejaVus: number[];
    reponses: Record<string, Position>;
    points: Record<string, number>;
    gains: Record<string, number>;
}

export function distanceKm(a: Position, b: Position): number {
    const radians = (degres: number) => (degres * Math.PI) / 180;
    const lat = radians(b.lat - a.lat);
    const lon = radians(b.lon - a.lon);
    const cote =
        Math.sin(lat / 2) ** 2 +
        Math.cos(radians(a.lat)) *
            Math.cos(radians(b.lat)) *
            Math.sin(lon / 2) ** 2;
    return 2 * RAYON_TERRE_KM * Math.asin(Math.min(1, Math.sqrt(cote)));
}

export function pointsPour(km: number): number {
    return Math.round(POINTS_MAX * Math.exp(-km / DEMI_PORTEE_KM));
}

function lieuDe(etat: EtatGeo): Rue {
    return LISTES[etat.mode][etat.lieu] as Rue;
}

function nouvelleManche(etat: EtatGeo, alea: Alea): EtatGeo {
    const libres = LISTES[etat.mode]
        .map((_lieu, rang) => rang)
        .filter((rang) => !etat.dejaVus.includes(rang));
    const lieu = libres[alea.entier(libres.length)] as number;
    return {
        ...etat,
        phase: 'devine',
        manche: etat.manche + 1,
        lieu,
        dejaVus: [...etat.dejaVus, lieu],
        reponses: {},
        gains: {},
    };
}

function reveler(etat: EtatGeo): EtatGeo {
    const gains = Object.fromEntries(
        etat.ordre.map((joueur) => {
            const reponse = etat.reponses[joueur];
            return [
                joueur,
                reponse ? pointsPour(distanceKm(reponse, lieuDe(etat))) : 0,
            ];
        }),
    );
    return {
        ...etat,
        phase: 'revelation',
        gains,
        points: Object.fromEntries(
            etat.ordre.map((joueur) => [
                joueur,
                (etat.points[joueur] as number) + (gains[joueur] as number),
            ]),
        ),
    };
}

function jouer(
    etat: EtatGeo,
    joueur: string,
    coup: unknown,
    alea: Alea,
): Tour<EtatGeo> {
    const type = lireChamp(coup, 'type');
    if (etat.phase === 'fini') {
        return { erreur: 'partie_terminee' };
    }
    const suivante = () =>
        etat.manche === (etat.regles.manches as number)
            ? { ...etat, phase: 'fini' as const }
            : nouvelleManche(etat, alea);
    if (joueur === ARBITRE) {
        if (type !== 'temps') {
            return { erreur: 'coup_invalide' };
        }
        return {
            etat: etat.phase === 'devine' ? reveler(etat) : suivante(),
        };
    }
    if (!attendus(etat).includes(joueur)) {
        return { erreur: 'pas_ton_tour' };
    }
    if (etat.phase === 'revelation') {
        return type === 'suite'
            ? { etat: suivante() }
            : { erreur: 'coup_invalide' };
    }
    const lat = lireChamp(coup, 'lat');
    const lon = lireChamp(coup, 'lon');
    if (
        type !== 'deviner' ||
        typeof lat !== 'number' ||
        typeof lon !== 'number' ||
        !(Math.abs(lat) <= 90) ||
        !(Math.abs(lon) <= 180)
    ) {
        return { erreur: 'coup_invalide' };
    }
    const reponses = { ...etat.reponses, [joueur]: { lat, lon } };
    const repondu = { ...etat, reponses };
    return {
        etat:
            Object.keys(reponses).length === etat.ordre.length
                ? reveler(repondu)
                : repondu,
    };
}

function attendus(etat: EtatGeo): string[] {
    if (etat.phase === 'devine') {
        return etat.ordre.filter((joueur) => !(joueur in etat.reponses));
    }
    return etat.phase === 'revelation' ? etat.ordre : [];
}

const DELAIS_DEVINE: Record<ModeGeo, number> = {
    photos: DELAI_DEVINE_GEO_MS,
    rues: DELAI_DEVINE_RUES_MS,
};

function echeance(etat: EtatGeo): Echeance | null {
    if (etat.phase !== 'devine') {
        return null;
    }
    return {
        cle: `devine-${String(etat.manche)}`,
        delaiMs:
            (DELAIS_DEVINE[etat.mode] * (etat.regles.rythme as number)) / 100,
        joueur: ARBITRE,
        coup: { type: 'temps' },
    };
}

const definir = (mode: ModeGeo) =>
    definirJeu<EtatGeo>({
        id: 'geo-flair',
        nom: 'Géo-Flair',
        joueursMin: 1,
        joueursMax: 8,
        options: REGLAGES,
        prereglages: PREREGLAGES,
        creer: (joueurs, alea, reglages = lireReglages(REGLAGES, null)) =>
            nouvelleManche(
                {
                    mode,
                    regles: reglages,
                    ordre: joueurs,
                    phase: 'devine',
                    manche: 0,
                    lieu: 0,
                    dejaVus: [],
                    reponses: {},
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
                          (etat.points[b] as number) -
                          (etat.points[a] as number),
                  )
                : null,
        vuePublique: (etat) => {
            const revele = etat.phase !== 'devine';
            const lieu = lieuDe(etat);
            return {
                phase: etat.phase,
                manche: etat.manche,
                manches: etat.regles.manches as number,
                mode: etat.mode,
                photo: etat.mode === 'photos' ? etat.lieu : null,
                rue:
                    etat.mode === 'rues'
                        ? { lat: lieu.lat, lon: lieu.lon }
                        : null,
                repondu: Object.keys(etat.reponses),
                lieu: revele ? lieu : null,
                reponses: revele
                    ? Object.fromEntries(
                          Object.entries(etat.reponses).map(
                              ([joueur, reponse]) => [
                                  joueur,
                                  {
                                      ...reponse,
                                      km: Math.round(distanceKm(reponse, lieu)),
                                  },
                              ],
                          ),
                      )
                    : null,
                points: etat.points,
                gains: etat.gains,
            };
        },
        vuePrivee: (etat, joueur) => ({
            reponse: etat.reponses[joueur] ?? null,
        }),
        echeance,
        bilan: (etat) => bilanDePoints(etat.ordre, etat.points),
    });

export const geoFlair = definir('photos');
export const geoFlairRues = definir('rues');
