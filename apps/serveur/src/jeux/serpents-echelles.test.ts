import { describe, expect, it } from 'vitest';
import { ALEA_REEL, type Alea, lireChamp } from './jeu.ts';
import {
    ARRIVEE,
    type EtatSerpents,
    PLATEAUX,
    serpentsEchelles as jeu,
} from './serpents-echelles.ts';

function aleaScripte(valeurs: number[]): Alea {
    return { entier: () => valeurs.shift() ?? 0 };
}

function etatDe(surcharge: Partial<EtatSerpents> = {}): EtatSerpents {
    return {
        regles: { exacte: 1 },
        sauts: { 4: 25, 27: 5 },
        ordre: ['a', 'b'],
        positions: { a: 1, b: 1 },
        tour: 0,
        dernier: null,
        gagnant: null,
        ...surcharge,
    };
}

function lancer(etat: EtatSerpents, joueur: string, de: number) {
    const tour = jeu.jouer(
        etat,
        joueur,
        { type: 'lancer' },
        aleaScripte([de - 1]),
    );
    if ('erreur' in tour) {
        throw new Error(tour.erreur);
    }
    return tour.etat as EtatSerpents;
}

describe('aides communes', () => {
    it('tire des entiers dans la plage demandée', () => {
        for (let n = 0; n < 50; n++) {
            const tire = ALEA_REEL.entier(6);
            expect(tire).toBeGreaterThanOrEqual(0);
            expect(tire).toBeLessThan(6);
        }
    });

    it("lit un champ d'un coup sans se fier à sa forme", () => {
        expect(lireChamp({ type: 'lancer' }, 'type')).toBe('lancer');
        expect(lireChamp(null, 'type')).toBeUndefined();
        expect(lireChamp('lancer', 'type')).toBeUndefined();
    });
});

describe('plateaux', () => {
    it.each(PLATEAUX.map((plateau, rang) => [rang, plateau] as const))(
        'le plateau %i a 8 échelles et 8 serpents sans enchaînement',
        (_rang, plateau) => {
            const departs = Object.keys(plateau).map(Number);
            const arrivees = Object.values(plateau);
            const echelles = departs.filter(
                (depart) => (plateau[depart] as number) > depart,
            );
            expect(departs).toHaveLength(16);
            expect(echelles).toHaveLength(8);
            expect(new Set([...departs, ...arrivees]).size).toBe(32);
            for (const numero of [...departs, ...arrivees]) {
                expect(numero).toBeGreaterThan(1);
                expect(numero).toBeLessThan(ARRIVEE);
            }
        },
    );
});

describe('partie', () => {
    it('place tout le monde au pied du plateau et choisit un plateau', () => {
        const etat = jeu.creer(
            ['a', 'b', 'c'],
            aleaScripte([2]),
        ) as EtatSerpents;
        expect(etat.sauts).toBe(PLATEAUX[2]);
        expect(etat.positions).toEqual({ a: 0, b: 0, c: 0 });
        expect(jeu.attendus(etat)).toEqual(['a']);
        expect(jeu.classement(etat)).toBeNull();
        expect(jeu.vuePrivee(etat, 'b')).toEqual({ position: 0 });
        expect(jeu.vuePrivee(etat, 'inconnu')).toEqual({ position: null });
        expect(jeu.coupAutomatique?.(etat, 'a')).toEqual({ type: 'lancer' });
    });

    it('avance du dé et passe la main', () => {
        const etat = lancer(etatDe(), 'a', 2);
        expect(etat.positions).toEqual({ a: 3, b: 1 });
        expect(etat.dernier).toEqual({
            joueur: 'a',
            de: 2,
            depart: 1,
            cible: 3,
            arrivee: 3,
            saut: null,
        });
        expect(jeu.attendus(etat)).toEqual(['b']);
        expect(jeu.attendus(lancer(etat, 'b', 1))).toEqual(['a']);
    });

    it('grimpe les échelles et glisse sur les serpents', () => {
        const monte = lancer(etatDe(), 'a', 3);
        expect(monte.positions.a).toBe(25);
        expect(monte.dernier).toMatchObject({ cible: 4, saut: 'echelle' });

        const descend = lancer(etatDe({ positions: { a: 25, b: 1 } }), 'a', 2);
        expect(descend.positions.a).toBe(5);
        expect(descend.dernier).toMatchObject({ cible: 27, saut: 'serpent' });
    });

    it('fait rejouer sur un 6', () => {
        const etat = lancer(etatDe(), 'a', 6);
        expect(etat.positions.a).toBe(7);
        expect(jeu.attendus(etat)).toEqual(['a']);
    });

    it('exige le compte exact pour finir : sinon le pion ne bouge pas', () => {
        const etat = lancer(etatDe({ positions: { a: 98, b: 1 } }), 'a', 5);
        expect(etat.positions.a).toBe(98);
        expect(etat.dernier).toMatchObject({ cible: 103, saut: null });
        expect(etat.gagnant).toBeNull();
        expect(jeu.attendus(etat)).toEqual(['b']);
    });

    it("s'arrête au premier arrivé et classe les autres par avancement", () => {
        const depart = etatDe({
            ordre: ['a', 'b', 'c'],
            positions: { a: 40, b: 97, c: 60 },
            tour: 1,
        });
        const etat = lancer(depart, 'b', 3);
        expect(etat.gagnant).toBe('b');
        expect(jeu.attendus(etat)).toEqual([]);
        expect(jeu.classement(etat)).toEqual(['b', 'c', 'a']);
        expect(jeu.vuePublique(etat)).toEqual({
            sauts: etat.sauts,
            positions: { a: 40, b: 100, c: 60 },
            dernier: etat.dernier,
            gagnant: 'b',
        });
        expect(
            jeu.jouer(etat, 'c', { type: 'lancer' }, aleaScripte([0])),
        ).toEqual({ erreur: 'partie_terminee' });
    });

    it('refuse un joueur hors tour ou un coup inconnu', () => {
        const alea = aleaScripte([0]);
        expect(jeu.jouer(etatDe(), 'b', { type: 'lancer' }, alea)).toEqual({
            erreur: 'pas_ton_tour',
        });
        expect(jeu.jouer(etatDe(), 'a', { type: 'tricher' }, alea)).toEqual({
            erreur: 'coup_invalide',
        });
        expect(jeu.jouer(etatDe(), 'a', null, alea)).toEqual({
            erreur: 'coup_invalide',
        });
    });
});

describe('réglages', () => {
    it('retient le réglage choisi au lancement', () => {
        expect(
            (jeu.creer(['a', 'b'], ALEA_REEL, { exacte: 0 }) as EtatSerpents)
                .regles,
        ).toEqual({
            exacte: 0,
        });
        expect(
            (jeu.creer(['a', 'b'], ALEA_REEL) as EtatSerpents).regles,
        ).toEqual({ exacte: 1, six: 1, depart: 0 });
    });

    it('laisse gagner en dépassant quand le lancer exact n’est pas exigé', () => {
        const pres = { a: ARRIVEE - 2, b: 1 };
        const six = { entier: () => 5 };
        const exact = jeu.jouer(
            etatDe({ positions: pres }),
            'a',
            { type: 'lancer' },
            six,
        );
        const libre = jeu.jouer(
            etatDe({ positions: pres, regles: { exacte: 0 } }),
            'a',
            { type: 'lancer' },
            six,
        );
        expect('etat' in exact && (exact.etat as EtatSerpents).gagnant).toBe(
            null,
        );
        expect('etat' in libre && (libre.etat as EtatSerpents).gagnant).toBe(
            'a',
        );
    });
});

describe('variantes', () => {
    it('rebondit sur la dernière case', () => {
        const etat = lancer(
            etatDe({
                positions: { a: ARRIVEE - 2, b: 1 },
                regles: { exacte: 2 },
                sauts: {},
            }),
            'a',
            5,
        );
        expect(etat.positions.a).toBe(ARRIVEE - 3);
        expect(
            lancer(
                etatDe({
                    positions: { a: ARRIVEE - 2, b: 1 },
                    regles: { exacte: 2 },
                }),
                'a',
                2,
            ).gagnant,
        ).toBe('a');
    });

    it('ne fait pas rejouer sur un 6 quand la règle est retirée', () => {
        expect(
            lancer(etatDe({ regles: { six: 0 }, sauts: {} }), 'a', 6).tour,
        ).toBe(1);
    });

    it('exige un 6 pour entrer sur le plateau', () => {
        const regles = { depart: 1 };
        const dehors = { a: 0, b: 0 };
        expect(
            lancer(etatDe({ regles, sauts: {}, positions: dehors }), 'a', 3)
                .positions.a,
        ).toBe(0);
        expect(
            lancer(etatDe({ regles, sauts: {}, positions: dehors }), 'a', 6)
                .positions.a,
        ).toBe(6);
        expect(
            lancer(
                etatDe({ regles, sauts: {}, positions: { a: 5, b: 0 } }),
                'a',
                3,
            ).positions.a,
        ).toBe(8);
    });

    it('part du pied du plateau : un premier 3 mène à la case 3', () => {
        expect(
            lancer(etatDe({ sauts: {}, positions: { a: 0, b: 0 } }), 'a', 3)
                .positions.a,
        ).toBe(3);
    });

    it('propose des préréglages valides', () => {
        for (const prereglage of jeu.prereglages ?? []) {
            expect(
                (
                    jeu.creer(
                        ['a', 'b'],
                        ALEA_REEL,
                        prereglage.reglages,
                    ) as EtatSerpents
                ).regles,
            ).toEqual(prereglage.reglages);
        }
    });
});

describe('bilan', () => {
    it('donne la case atteinte par chacun', () => {
        expect(
            jeu.bilan(etatDe({ positions: { a: 100, b: 42 }, gagnant: 'a' })),
        ).toEqual({
            lignes: {
                a: { points: 100, texte: 'case 100' },
                b: { points: 42, texte: 'case 42' },
            },
        });
    });
});
