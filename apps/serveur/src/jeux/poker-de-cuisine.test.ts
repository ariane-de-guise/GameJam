import { describe, expect, it } from 'vitest';
import type { Carte, Couleur } from './cartes.ts';
import { type Alea, lireReglages } from './jeu.ts';
import {
    type EtatPoker,
    JETONS_DEPART,
    blindes,
    comparer,
    evaluer,
    pokerDeCuisine as jeu,
} from './poker-de-cuisine.ts';

const ALEA_FIXE: Alea = { entier: () => 0 };

function c(code: string): Carte {
    return {
        id: code,
        valeur: Number(code.slice(0, -1)),
        couleur: code.slice(-1) as Couleur,
    };
}

function main(...codes: string[]): Carte[] {
    return codes.map(c);
}

const TABLEAU = main('3P', '8C', '9K', '4T', '11K');

function etatDe(surcharge: Partial<EtatPoker> = {}): EtatPoker {
    return {
        regles: lireReglages(jeu.options, null),
        ordre: ['a', 'b', 'c'],
        jetons: { a: 1000, b: 990, c: 980 },
        elimines: [],
        donneur: 'a',
        siege: 'b',
        grosse: 'c',
        main: 1,
        pioche: TABLEAU,
        communes: [],
        mains: {
            a: main('1P', '1C'),
            b: main('13P', '12C'),
            c: main('2K', '7T'),
        },
        mises: { a: 0, b: 10, c: 20 },
        engages: { a: 0, b: 10, c: 20 },
        couches: [],
        ontParle: [],
        faces: {},
        tour: 'a',
        phase: 'encheres',
        miseCourante: 20,
        relanceMin: 20,
        resultat: null,
        dernier: null,
        ...surcharge,
    };
}

function suite(etat: EtatPoker, joueur: string, coup: unknown): EtatPoker {
    const tour = jeu.jouer(etat, joueur, coup, ALEA_FIXE);
    if ('erreur' in tour) {
        throw new Error(`Refus inattendu : ${tour.erreur}`);
    }
    return tour.etat as EtatPoker;
}

function enchainer(etat: EtatPoker, coups: [string, string][]): EtatPoker {
    return coups.reduce(
        (courant, [joueur, type]) => suite(courant, joueur, { type }),
        etat,
    );
}

function refus(etat: EtatPoker, joueur: string, coup: unknown): string | null {
    const tour = jeu.jouer(etat, joueur, coup, ALEA_FIXE);
    return 'erreur' in tour ? tour.erreur : null;
}

const TOUR_DE_PAROLE: [string, string][] = [
    ['b', 'suivre'],
    ['c', 'suivre'],
    ['a', 'suivre'],
];

describe('évaluation des mains', () => {
    it('reconnaît chaque catégorie, de la quinte flush à la carte haute', () => {
        expect(
            evaluer(main('10P', '11P', '12P', '13P', '1P', '2C', '3K')),
        ).toEqual([8, 14]);
        expect(
            evaluer(main('1C', '2C', '3C', '4C', '5C', '13P', '13K')),
        ).toEqual([8, 5]);
        expect(
            evaluer(main('9P', '9C', '9K', '9T', '13P', '2C', '3K')),
        ).toEqual([7, 9, 13]);
        expect(evaluer(main('9P', '9C', '9K', '4T', '4P', '2C', '2K'))).toEqual(
            [6, 9, 4],
        );
        expect(
            evaluer(main('9P', '9C', '9K', '4T', '4P', '4C', '13K')),
        ).toEqual([6, 9, 4]);
        expect(
            evaluer(main('2C', '9C', '11C', '4C', '13C', '6C', '13P')),
        ).toEqual([5, 13, 11, 9, 6, 4]);
        expect(evaluer(main('5P', '6C', '7K', '8T', '9P', '9C', '1K'))).toEqual(
            [4, 9],
        );
        expect(
            evaluer(main('1P', '2C', '3K', '4T', '5P', '11C', '11K')),
        ).toEqual([4, 5]);
        expect(
            evaluer(main('9P', '9C', '9K', '4T', '13P', '2C', '6K')),
        ).toEqual([3, 9, 13, 6]);
        expect(evaluer(main('9P', '9C', '4K', '4T', '2P', '2C', '1K'))).toEqual(
            [2, 9, 4, 14],
        );
        expect(
            evaluer(main('9P', '9C', '4K', '13T', '2P', '7C', '1K')),
        ).toEqual([1, 9, 14, 13, 7]);
        expect(
            evaluer(main('9P', '11C', '4K', '13T', '2P', '7C', '1K')),
        ).toEqual([0, 14, 13, 11, 9, 7]);
    });

    it('compare deux mains, jusqu’aux cartes de départage', () => {
        expect(comparer([4, 9], [3, 14, 13, 12])).toBeGreaterThan(0);
        expect(comparer([1, 9, 14, 13, 7], [1, 9, 14, 13, 8])).toBeLessThan(0);
        expect(comparer([2, 9, 4, 14], [2, 9, 4, 14])).toBe(0);
    });
});

describe('blindes', () => {
    it('doublent toutes les cinq mains', () => {
        expect(blindes(1)).toEqual({ petite: 10, grosse: 20 });
        expect(blindes(5)).toEqual({ petite: 10, grosse: 20 });
        expect(blindes(6)).toEqual({ petite: 20, grosse: 40 });
        expect(blindes(11)).toEqual({ petite: 40, grosse: 80 });
    });
});

describe('donne', () => {
    it('distribue deux cartes, pose les blindes et donne la parole', () => {
        const etat = jeu.creer(['a', 'b', 'c'], ALEA_FIXE) as EtatPoker;
        expect(
            Object.values(etat.mains).map((cartes) => cartes.length),
        ).toEqual([2, 2, 2]);
        expect(etat.pioche).toHaveLength(46);
        expect(etat.jetons).toEqual({
            a: JETONS_DEPART,
            b: JETONS_DEPART - 10,
            c: JETONS_DEPART - 20,
        });
        expect(etat.mises).toEqual({ a: 0, b: 10, c: 20 });
        expect(etat.tour).toBe('a');
        expect(jeu.attendus(etat)).toEqual(['a']);
        expect(jeu.classement(etat)).toBeNull();
    });

    it('à deux, le donneur pose la petite blinde et parle en premier', () => {
        const etat = jeu.creer(['a', 'b'], ALEA_FIXE) as EtatPoker;
        expect(etat.mises).toEqual({ a: 10, b: 20 });
        expect(etat.tour).toBe('a');
    });
});

describe('enchères', () => {
    it('refuse de jouer hors tour ou un coup inconnu', () => {
        const etat = etatDe();
        expect(refus(etat, 'b', { type: 'suivre' })).toBe('pas_ton_tour');
        expect(refus(etat, 'a', { type: 'bluffer' })).toBe('coup_invalide');
        expect(refus(etat, 'a', null)).toBe('coup_invalide');
    });

    it('déroule les quatre tours jusqu’à l’abattage', () => {
        const preflop = enchainer(etatDe(), [
            ['a', 'suivre'],
            ['b', 'suivre'],
        ]);
        expect(preflop.dernier).toEqual({ joueur: 'b', action: 'suit' });
        expect(preflop.tour).toBe('c');
        expect(preflop.communes).toEqual([]);

        const flop = suite(preflop, 'c', { type: 'suivre' });
        expect(flop.dernier).toEqual({ joueur: 'c', action: 'parole' });
        expect(flop.communes).toEqual(TABLEAU.slice(0, 3));
        expect(flop.mises).toEqual({ a: 0, b: 0, c: 0 });
        expect(flop.miseCourante).toBe(0);
        expect(flop.tour).toBe('b');

        const tournant = enchainer(flop, TOUR_DE_PAROLE);
        expect(tournant.communes).toHaveLength(4);
        const riviere = enchainer(tournant, TOUR_DE_PAROLE);
        expect(riviere.communes).toEqual(TABLEAU);
        expect(riviere.phase).toBe('encheres');

        const fin = enchainer(riviere, TOUR_DE_PAROLE);
        expect(fin.phase).toBe('abattage');
        expect(fin.jetons).toEqual({ a: 1040, b: 980, c: 980 });
        expect(fin.resultat).toEqual({
            gains: { a: 40, b: -20, c: -20 },
            montrees: {
                a: { cartes: main('1P', '1C'), categorie: 1 },
                b: { cartes: main('13P', '12C'), categorie: 0 },
                c: { cartes: main('2K', '7T'), categorie: 0 },
            },
        });
        expect(jeu.attendus(fin)).toEqual(['a', 'b', 'c']);
    });

    it('donne le pot sans abattage quand tous les autres se couchent', () => {
        const etat = enchainer(etatDe(), [
            ['a', 'coucher'],
            ['b', 'coucher'],
        ]);
        expect(etat.phase).toBe('abattage');
        expect(etat.jetons).toEqual({ a: 1000, b: 990, c: 1010 });
        expect(etat.resultat).toEqual({
            gains: { a: 0, b: -10, c: 10 },
            montrees: {},
        });
        expect(etat.dernier).toEqual({ joueur: 'b', action: 'se_couche' });
    });

    it('encadre les relances', () => {
        const etat = etatDe();
        const relancer = (montant: unknown) =>
            refus(etat, 'a', { type: 'relancer', montant });
        expect(relancer('60')).toBe('relance_invalide');
        expect(relancer(40.5)).toBe('relance_invalide');
        expect(relancer(20)).toBe('relance_invalide');
        expect(relancer(30)).toBe('relance_invalide');
        expect(relancer(5000)).toBe('relance_invalide');

        const relance = suite(etat, 'a', { type: 'relancer', montant: 60 });
        expect(relance.miseCourante).toBe(60);
        expect(relance.relanceMin).toBe(40);
        expect(relance.jetons.a).toBe(940);
        expect(relance.tour).toBe('b');
        expect(relance.dernier).toEqual({ joueur: 'a', action: 'relance' });
        expect(jeu.vuePrivee(relance, 'b')).toEqual({
            main: main('13P', '12C'),
            aSuivre: 50,
            relanceMin: 100,
            relanceMax: 1000,
        });
    });

    it('permet le tapis sous la relance minimale', () => {
        const etat = suite(etatDe({ jetons: { a: 25, b: 990, c: 980 } }), 'a', {
            type: 'relancer',
            montant: 25,
        });
        expect(etat.dernier).toEqual({ joueur: 'a', action: 'tapis' });
        expect(etat.miseCourante).toBe(25);
        expect(etat.relanceMin).toBe(20);
        expect(etat.tour).toBe('b');
    });

    it('distribue toutes les cartes quand les tapis sont suivis', () => {
        const depart = etatDe({
            mains: {
                a: main('2K', '7T'),
                b: main('13P', '13C'),
                c: main('5K', '6T'),
            },
        });
        const tapis = enchainer(
            suite(suite(depart, 'a', { type: 'relancer', montant: 60 }), 'b', {
                type: 'relancer',
                montant: 1000,
            }),
            [['c', 'coucher']],
        );
        expect(tapis.tour).toBe('a');
        const fin = suite(tapis, 'a', { type: 'suivre' });
        expect(fin.dernier).toEqual({ joueur: 'a', action: 'tapis' });
        expect(fin.communes).toEqual(TABLEAU);
        expect(fin.phase).toBe('abattage');
        expect(fin.jetons).toEqual({ a: 0, b: 2020, c: 980 });
        expect(fin.elimines).toEqual(['a']);
        expect(fin.resultat?.gains).toEqual({ a: -1000, b: 1020, c: -20 });
        expect(jeu.attendus(fin)).toEqual(['b', 'c']);

        expect(refus(fin, 'a', { type: 'suite' })).toBe('pas_ton_tour');
        expect(refus(fin, 'b', { type: 'suivre' })).toBe('coup_invalide');
        const suivante = suite(fin, 'c', { type: 'suite' });
        expect(suivante.main).toBe(2);
        expect(suivante).toMatchObject({
            donneur: 'c',
            siege: 'c',
            grosse: 'b',
        });
        expect(suivante.mises).toEqual({ b: 20, c: 10 });
        expect(suivante.tour).toBe('c');
        expect(Object.keys(suivante.mains)).toEqual(['b', 'c']);
        expect(jeu.vuePrivee(suivante, 'a')).toEqual({
            main: [],
            aSuivre: 0,
            relanceMin: 40,
            relanceMax: 0,
        });
    });

    it('partage les pots annexes et donne le jeton restant au premier après le donneur', () => {
        const depart = etatDe({
            jetons: { a: 5, b: 990, c: 980 },
            mains: {
                a: main('1P', '13C'),
                b: main('1C', '13P'),
                c: main('2K', '7T'),
            },
            pioche: main('1K', '13T', '5P', '9C', '3K'),
        });
        const flop = enchainer(depart, [
            ['a', 'suivre'],
            ['b', 'suivre'],
            ['c', 'suivre'],
        ]);
        expect(flop.jetons.a).toBe(0);
        expect(flop.communes).toHaveLength(3);
        expect(flop.tour).toBe('b');
        const paroles: [string, string][] = [
            ['b', 'suivre'],
            ['c', 'suivre'],
        ];
        const fin = enchainer(flop, [...paroles, ...paroles, ...paroles]);
        expect(fin.phase).toBe('abattage');
        expect(fin.jetons).toEqual({ a: 7, b: 1018, c: 980 });
        expect(fin.resultat?.gains).toEqual({ a: 2, b: 18, c: -20 });
        expect(fin.elimines).toEqual([]);
    });

    it('ne redemande rien au seul joueur qui a encore des jetons', () => {
        const fin = enchainer(etatDe({ jetons: { a: 5, b: 990, c: 980 } }), [
            ['a', 'suivre'],
            ['b', 'coucher'],
        ]);
        expect(fin.phase).toBe('abattage');
        expect(fin.communes).toEqual(TABLEAU);
        expect(fin.jetons).toEqual({ a: 15, b: 990, c: 1000 });
    });

    it('pose une blinde réduite quand les jetons manquent', () => {
        const etat = suite(
            etatDe({
                phase: 'abattage',
                jetons: { a: 1000, b: 1995, c: 5 },
            }),
            'a',
            { type: 'suite' },
        );
        expect(etat.donneur).toBe('b');
        expect(etat.mises).toEqual({ a: 20, b: 0, c: 5 });
        expect(etat.jetons.c).toBe(0);
        expect(etat.tour).toBe('b');
    });
});

describe('fin de partie', () => {
    it('élimine les joueurs ruinés, le plus petit tapis d’abord, et classe', () => {
        const abattage = suite(
            etatDe({
                jetons: { a: 0, b: 900, c: 0 },
                mises: { a: 50, b: 100, c: 300 },
                engages: { a: 50, b: 100, c: 300 },
                miseCourante: 300,
                communes: TABLEAU,
                pioche: [],
                mains: {
                    a: main('2K', '7T'),
                    b: main('13P', '13C'),
                    c: main('5K', '6T'),
                },
                ontParle: ['a', 'c'],
                tour: 'b',
            }),
            'b',
            { type: 'suivre' },
        );
        expect(abattage.phase).toBe('abattage');
        expect(abattage.jetons).toEqual({ a: 0, b: 1350, c: 0 });
        expect(abattage.elimines).toEqual(['a', 'c']);
        expect(jeu.classement(abattage)).toBeNull();
        expect(jeu.attendus(abattage)).toEqual(['b']);
        const etat = suite(abattage, 'b', { type: 'suite' });
        expect(etat.phase).toBe('fini');
        expect(jeu.classement(etat)).toEqual(['b', 'c', 'a']);
        expect(jeu.attendus(etat)).toEqual([]);
        expect(refus(etat, 'b', { type: 'suite' })).toBe('partie_terminee');
    });
});

describe('vues et coup automatique', () => {
    it('montre la table à tous et ses cartes à chacun', () => {
        const etat = etatDe();
        expect(jeu.vuePublique(etat)).toEqual({
            phase: 'encheres',
            main: 1,
            blindes: { petite: 10, grosse: 20 },
            donneur: 'a',
            tour: 'a',
            communes: [],
            pot: 30,
            mises: { a: 0, b: 10, c: 20 },
            jetons: { a: 1000, b: 990, c: 980 },
            couches: [],
            elimines: [],
            miseCourante: 20,
            resultat: null,
            dernier: null,
        });
        expect(jeu.vuePrivee(etat, 'a')).toEqual({
            main: main('1P', '1C'),
            aSuivre: 20,
            relanceMin: 40,
            relanceMax: 1000,
        });
        expect(jeu.vuePrivee(etat, 'tele')).toEqual({
            main: [],
            aSuivre: 0,
            relanceMin: 40,
            relanceMax: 0,
        });
    });

    it('se couche devant une mise, sinon passe la parole ou la main', () => {
        const etat = etatDe();
        expect(jeu.coupAutomatique?.(etat, 'a')).toEqual({ type: 'coucher' });
        expect(jeu.coupAutomatique?.(etat, 'c')).toEqual({ type: 'suivre' });
        expect(
            jeu.coupAutomatique?.({ ...etat, phase: 'abattage' }, 'a'),
        ).toEqual({ type: 'suite' });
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
        const reglages = { jetons: 500, niveau: 3 };
        const etat = jeu.creer(
            ['a', 'b', 'c', 'd', 'e'].slice(0, jeu.joueursMin),
            { entier: () => 0 },
            reglages,
        ) as { regles: unknown };
        expect(etat.regles).toEqual(reglages);
    });
});

describe('tapis inférieur à une relance complète', () => {
    const court = () =>
        suite(
            etatDe({
                jetons: { a: 940, b: 940, c: 70 },
                mises: { a: 60, b: 60, c: 20 },
                miseCourante: 60,
                relanceMin: 40,
                ontParle: ['a', 'b'],
                faces: { a: 60, b: 60 },
                tour: 'c',
            }),
            'c',
            { type: 'relancer', montant: 90 },
        );

    it('ne rouvre pas les enchères à ceux qui ont déjà parlé', () => {
        const etat = court();
        expect(etat.tour).toBe('a');
        expect(etat.relanceMin).toBe(40);
        expect(refus(etat, 'a', { type: 'relancer', montant: 200 })).toBe(
            'relance_invalide',
        );
        expect(jeu.vuePrivee(etat, 'a')).toMatchObject({ relanceMax: 0 });
        expect(suite(etat, 'a', { type: 'suivre' }).mises.a).toBe(90);
    });

    it('les rouvre quand plusieurs tapis incomplets valent une relance complète', () => {
        const deuxTapis = suite(
            etatDe({
                ordre: ['a', 'b', 'c', 'd'],
                jetons: { a: 940, b: 20, c: 70, d: 900 },
                mises: { a: 60, b: 60, c: 20, d: 0 },
                engages: { a: 60, b: 60, c: 20, d: 0 },
                mains: { ...etatDe().mains, d: etatDe().mains.c ?? [] },
                miseCourante: 60,
                relanceMin: 40,
                ontParle: ['a'],
                faces: { a: 60 },
                tour: 'b',
            }),
            'b',
            { type: 'relancer', montant: 80 },
        );
        expect(jeu.vuePrivee(deuxTapis, 'a')).toMatchObject({ relanceMax: 0 });
        const cumul = suite(deuxTapis, 'c', { type: 'relancer', montant: 90 });
        expect(cumul.miseCourante).toBe(90);
        expect(jeu.vuePrivee(cumul, 'a')).toMatchObject({ relanceMax: 0 });
        const large = suite(
            { ...deuxTapis, jetons: { ...deuxTapis.jetons, c: 80 } },
            'c',
            { type: 'relancer', montant: 100 },
        );
        expect(large.miseCourante).toBe(100);
        expect(
            (jeu.vuePrivee(large, 'a') as { relanceMax: number }).relanceMax,
        ).toBe(1000);
    });
});

describe('bouton et blindes après une élimination', () => {
    it('fait toujours avancer la grosse blinde d’un siège, quitte à laisser un bouton mort', () => {
        const base = {
            regles: lireReglages(jeu.options, null),
            ordre: ['a', 'b', 'c', 'd'],
            main: 5,
        };
        const apres = (
            jetons: Record<string, number>,
            elimines: string[],
        ): EtatPoker => {
            const abattage = etatDe({
                ...base,
                jetons,
                elimines,
                donneur: 'a',
                siege: 'b',
                grosse: 'c',
                phase: 'abattage',
                mains: {},
                mises: {},
                engages: {},
            });
            const vivant = base.ordre.find(
                (joueur) => !elimines.includes(joueur),
            ) as string;
            return suite(abattage, vivant, { type: 'suite' });
        };
        const normale = apres({ a: 1000, b: 1000, c: 1000, d: 1000 }, []);
        expect(normale).toMatchObject({
            donneur: 'b',
            siege: 'c',
            grosse: 'd',
        });
        expect(normale.mises).toMatchObject({ c: 20, d: 40 });
        const grosseEliminee = apres({ a: 1000, b: 1000, c: 0, d: 1000 }, [
            'c',
        ]);
        expect(grosseEliminee).toMatchObject({
            donneur: 'b',
            siege: 'c',
            grosse: 'd',
        });
        expect(grosseEliminee.mises).toEqual({ a: 0, b: 0, d: 40 });
        const petiteEliminee = apres({ a: 1000, b: 0, c: 1000, d: 1000 }, [
            'b',
        ]);
        expect(petiteEliminee).toMatchObject({
            donneur: 'b',
            siege: 'c',
            grosse: 'd',
        });
    });
});
