import { describe, expect, it } from 'vitest';
import {
    DELAI_DEVINE_GEO_MS,
    DELAI_DEVINE_RUES_MS,
    type EtatGeo,
    MANCHES_GEO,
    POINTS_MAX,
    distanceKm,
    geoFlair as jeu,
    geoFlairRues,
    pointsPour,
} from './geo-flair.ts';
import { ARBITRE, type Alea, lireReglages } from './jeu.ts';
import { LIEUX } from './lieux.ts';
import { RUES } from './rues.ts';

const ALEA_FIXE: Alea = { entier: () => 0 };
const TEMPS = { type: 'temps' };
const PREMIER = LIEUX[0] as (typeof LIEUX)[number];

function etatDe(surcharge: Partial<EtatGeo> = {}): EtatGeo {
    return {
        regles: lireReglages(jeu.options, null),
        mode: 'photos',
        ordre: ['a', 'b'],
        phase: 'devine',
        manche: 1,
        lieu: 0,
        dejaVus: [0],
        reponses: {},
        points: { a: 0, b: 0 },
        gains: {},
        ...surcharge,
    };
}

function suite(etat: EtatGeo, joueur: string, coup: unknown): EtatGeo {
    const tour = jeu.jouer(etat, joueur, coup, ALEA_FIXE);
    if ('erreur' in tour) {
        throw new Error(`Refus inattendu : ${tour.erreur}`);
    }
    return tour.etat as EtatGeo;
}

function refus(etat: EtatGeo, joueur: string, coup: unknown): string | null {
    const tour = jeu.jouer(etat, joueur, coup, ALEA_FIXE);
    return 'erreur' in tour ? tour.erreur : null;
}

const deviner = (lat: unknown, lon: unknown) => ({ type: 'deviner', lat, lon });

describe('lieux', () => {
    it('ont tous des coordonnées, un auteur, une licence libre et une source', () => {
        expect(LIEUX.length).toBeGreaterThanOrEqual(30);
        expect(new Set(LIEUX.map((lieu) => lieu.id)).size).toBe(LIEUX.length);
        for (const lieu of LIEUX) {
            expect(Math.abs(lieu.lat)).toBeLessThanOrEqual(90);
            expect(Math.abs(lieu.lon)).toBeLessThanOrEqual(180);
            expect(lieu.auteur).not.toBe('');
            expect(lieu.licence).toMatch(/^(CC0|Public domain|CC BY)/);
            expect(lieu.source).toMatch(/^https:\/\/commons\.wikimedia\.org\//);
        }
    });
});

describe('distances et points', () => {
    it('mesure la distance à vol d’oiseau', () => {
        const paris = { lat: 48.858, lon: 2.294 };
        const montreal = { lat: 45.5, lon: -73.57 };
        expect(distanceKm(paris, paris)).toBe(0);
        expect(Math.round(distanceKm(paris, montreal) / 10)).toBe(550);
        expect(
            Math.round(distanceKm({ lat: 0, lon: 0 }, { lat: 0, lon: 180 })),
        ).toBe(20015);
    });

    it('donne d’autant plus de points que la réponse est proche', () => {
        expect(pointsPour(0)).toBe(POINTS_MAX);
        expect(pointsPour(2000)).toBe(1309);
        expect(pointsPour(20000)).toBe(0);
    });
});

describe('manche', () => {
    it('montre une photo sans dire où elle a été prise', () => {
        const etat = jeu.creer(['a', 'b'], ALEA_FIXE) as EtatGeo;
        expect(etat).toMatchObject({
            phase: 'devine',
            manche: 1,
            lieu: 0,
            dejaVus: [0],
        });
        expect(jeu.attendus(etat)).toEqual(['a', 'b']);
        expect(jeu.classement(etat)).toBeNull();
        expect(jeu.coupAutomatique).toBeUndefined();
        expect(jeu.echeance?.(etat)).toEqual({
            cle: 'devine-1',
            delaiMs: DELAI_DEVINE_GEO_MS,
            joueur: ARBITRE,
            coup: TEMPS,
        });
        expect(jeu.vuePublique(etat)).toEqual({
            phase: 'devine',
            manche: 1,
            manches: MANCHES_GEO,
            mode: 'photos',
            photo: 0,
            rue: null,
            repondu: [],
            lieu: null,
            reponses: null,
            points: { a: 0, b: 0 },
            gains: {},
        });
    });

    it('refuse les réponses mal formées', () => {
        const etat = etatDe();
        expect(refus(etat, 'intrus', deviner(0, 0))).toBe('pas_ton_tour');
        expect(refus(etat, 'a', { type: 'crier', lat: 0, lon: 0 })).toBe(
            'coup_invalide',
        );
        expect(refus(etat, 'a', deviner('0', 0))).toBe('coup_invalide');
        expect(refus(etat, 'a', deviner(0, '0'))).toBe('coup_invalide');
        expect(refus(etat, 'a', deviner(91, 0))).toBe('coup_invalide');
        expect(refus(etat, 'a', deviner(0, -181))).toBe('coup_invalide');
        expect(refus(etat, 'a', deviner(Number.NaN, 0))).toBe('coup_invalide');
        expect(refus(etat, ARBITRE, { type: 'suite' })).toBe('coup_invalide');
    });

    it('révèle le lieu quand tout le monde a répondu', () => {
        const un = suite(etatDe(), 'a', deviner(PREMIER.lat, PREMIER.lon));
        expect(un.phase).toBe('devine');
        expect(jeu.attendus(un)).toEqual(['b']);
        expect(refus(un, 'a', deviner(0, 0))).toBe('pas_ton_tour');
        expect(jeu.vuePrivee(un, 'a')).toEqual({
            reponse: { lat: PREMIER.lat, lon: PREMIER.lon },
        });
        expect(jeu.vuePrivee(un, 'tele')).toEqual({ reponse: null });
        const deux = suite(un, 'b', deviner(-PREMIER.lat, PREMIER.lon + 90));
        expect(deux.phase).toBe('revelation');
        expect(deux.gains.a).toBe(POINTS_MAX);
        expect(deux.gains.b).toBeLessThan(600);
        expect(deux.points).toEqual(deux.gains);
        expect(jeu.vuePublique(deux)).toMatchObject({
            phase: 'revelation',
            lieu: PREMIER,
            reponses: { a: { lat: PREMIER.lat, lon: PREMIER.lon, km: 0 } },
        });
        expect(jeu.echeance?.(deux)).toBeNull();
    });

    it('ne donne rien aux retardataires', () => {
        const etat = suite(
            suite(etatDe(), 'a', deviner(PREMIER.lat, PREMIER.lon)),
            ARBITRE,
            TEMPS,
        );
        expect(etat.phase).toBe('revelation');
        expect(etat.gains).toEqual({ a: POINTS_MAX, b: 0 });
    });
});

describe('suite et fin', () => {
    it('tire un autre lieu à chaque manche', () => {
        const etat = etatDe({ phase: 'revelation' });
        expect(jeu.attendus(etat)).toEqual(['a', 'b']);
        expect(refus(etat, 'a', deviner(0, 0))).toBe('coup_invalide');
        const suivante = suite(etat, 'b', { type: 'suite' });
        expect(suivante).toMatchObject({
            phase: 'devine',
            manche: 2,
            lieu: 1,
            dejaVus: [0, 1],
            reponses: {},
        });
        expect(suite(etat, ARBITRE, TEMPS).manche).toBe(2);
    });

    it('classe les joueurs aux points après la dernière manche', () => {
        const etat = suite(
            etatDe({
                phase: 'revelation',
                manche: MANCHES_GEO,
                points: { a: 3000, b: 9000 },
            }),
            'a',
            { type: 'suite' },
        );
        expect(etat.phase).toBe('fini');
        expect(jeu.classement(etat)).toEqual(['b', 'a']);
        expect(jeu.attendus(etat)).toEqual([]);
        expect(jeu.echeance?.(etat)).toBeNull();
        expect(refus(etat, 'a', { type: 'suite' })).toBe('partie_terminee');
        expect(jeu.vuePublique(etat)).toMatchObject({ lieu: PREMIER });
    });
});

describe('mode rues', () => {
    it('a des lieux distincts, aux coordonnées plausibles', () => {
        expect(RUES.length).toBeGreaterThanOrEqual(100);
        expect(new Set(RUES.map((rue) => rue.nom)).size).toBe(RUES.length);
        expect(
            RUES.every(
                (rue) => Math.abs(rue.lat) <= 90 && Math.abs(rue.lon) <= 180,
            ),
        ).toBe(true);
    });

    it('donne aux écrans le point à explorer, sans son nom', () => {
        const etat = geoFlairRues.creer(['a', 'b'], ALEA_FIXE) as EtatGeo;
        const rue = RUES[0] as (typeof RUES)[number];
        expect(etat.mode).toBe('rues');
        expect(geoFlairRues.vuePublique(etat)).toMatchObject({
            mode: 'rues',
            photo: null,
            rue: { lat: rue.lat, lon: rue.lon },
            lieu: null,
        });
        expect(geoFlairRues.echeance?.(etat)?.delaiMs).toBe(
            DELAI_DEVINE_RUES_MS,
        );
        const tour = geoFlairRues.jouer(etat, ARBITRE, TEMPS, ALEA_FIXE);
        expect(
            geoFlairRues.vuePublique((tour as { etat: EtatGeo }).etat),
        ).toMatchObject({ lieu: rue });
    });

    it('compte les points depuis le point de départ', () => {
        const rue = RUES[0] as (typeof RUES)[number];
        const etat = geoFlairRues.creer(['a'], ALEA_FIXE) as EtatGeo;
        const tour = geoFlairRues.jouer(
            etat,
            'a',
            { type: 'deviner', lat: rue.lat, lon: rue.lon },
            ALEA_FIXE,
        );
        expect((tour as { etat: EtatGeo }).etat.points.a).toBe(POINTS_MAX);
    });
});

describe('réglages de la partie', () => {
    it('propose des choix dont celui par défaut', () => {
        for (const option of jeu.options ?? []) {
            expect(option.choix.map((choix) => choix.valeur)).toContain(
                option.defaut,
            );
        }
        expect(lireReglages(jeu.options, null)).toEqual(
            Object.fromEntries(
                (jeu.options ?? []).map((option) => [option.id, option.defaut]),
            ),
        );
    });

    it('retient les réglages choisis au lancement', () => {
        const reglages = { manches: 3 };
        const etat = jeu.creer(
            ['a', 'b', 'c', 'd', 'e'].slice(0, jeu.joueursMin),
            { entier: () => 0 },
            reglages,
        ) as { regles: unknown };
        expect(etat.regles).toEqual(reglages);
    });
});
