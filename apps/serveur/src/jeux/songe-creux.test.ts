import { describe, expect, it } from 'vitest';
import { ARBITRE, type Alea, lireReglages } from './jeu.ts';
import {
    DELAIS_SONGE,
    type EtatSonge,
    IMAGES,
    MAIN_SONGE,
    POINTS_SONGE,
    songeCreux as jeu,
} from './songe-creux.ts';

const ALEA_FIXE: Alea = { entier: () => 0 };
const TEMPS = { type: 'temps' };

function etatDe(surcharge: Partial<EtatSonge> = {}): EtatSonge {
    return {
        regles: lireReglages(jeu.options, null),
        ordre: ['a', 'b', 'c', 'd'],
        phase: 'recit',
        tour: 1,
        conteur: 'a',
        mains: {
            a: [0, 1, 2, 3, 4, 5],
            b: [10, 11, 12, 13, 14, 15],
            c: [20, 21, 22, 23, 24, 25],
            d: [30, 31, 32, 33, 34, 35],
        },
        pioche: [40, 41, 42, 43, 44, 45, 46, 47],
        defausse: [],
        recit: '',
        image: null,
        choix: {},
        seconds: {},
        table: [],
        votes: {},
        points: { a: 0, b: 0, c: 0, d: 0 },
        gains: {},
        ...surcharge,
    };
}

function suite(etat: EtatSonge, joueur: string, coup: unknown): EtatSonge {
    const tour = jeu.jouer(etat, joueur, coup, ALEA_FIXE);
    if ('erreur' in tour) {
        throw new Error(`Refus inattendu : ${tour.erreur}`);
    }
    return tour.etat as EtatSonge;
}

function refus(etat: EtatSonge, joueur: string, coup: unknown): string | null {
    const tour = jeu.jouer(etat, joueur, coup, ALEA_FIXE);
    return 'erreur' in tour ? tour.erreur : null;
}

const proposer = (image: unknown) => ({ type: 'proposer', image });
const voter = (image: unknown) => ({ type: 'voter', image });

const enChoix = () =>
    etatDe({
        phase: 'choix',
        recit: 'le voyage',
        image: 3,
        mains: { ...etatDe().mains, a: [0, 1, 2, 4, 5] },
    });

const enVote = (surcharge: Partial<EtatSonge> = {}) =>
    etatDe({
        phase: 'vote',
        recit: 'le voyage',
        image: 3,
        choix: { b: 11, c: 21, d: 31 },
        table: [31, 3, 21, 11],
        ...surcharge,
    });

function voterTous(etat: EtatSonge, votes: Record<string, number>): EtatSonge {
    return Object.entries(votes).reduce(
        (courant, [joueur, image]) => suite(courant, joueur, voter(image)),
        etat,
    );
}

describe('récit', () => {
    it('distribue six images et désigne le premier conteur', () => {
        const etat = jeu.creer(['a', 'b', 'c', 'd'], ALEA_FIXE) as EtatSonge;
        const distribuees = Object.values(etat.mains).flat();
        expect(distribuees).toHaveLength(4 * MAIN_SONGE);
        expect(new Set([...distribuees, ...etat.pioche]).size).toBe(IMAGES);
        expect(etat).toMatchObject({ phase: 'recit', tour: 1, conteur: 'a' });
        expect(jeu.attendus(etat)).toEqual(['a']);
        expect(jeu.classement(etat)).toBeNull();
        expect(jeu.coupAutomatique).toBeUndefined();
        expect(jeu.echeance?.(etat)).toEqual({
            cle: 'recit-1',
            delaiMs: DELAIS_SONGE.recit,
            joueur: ARBITRE,
            coup: TEMPS,
        });
    });

    it('associe une image du conteur à quelques mots', () => {
        const etat = etatDe();
        const raconter = (image: unknown, recit: unknown, type = 'raconter') =>
            refus(etat, 'a', { type, image, recit });
        expect(
            refus(etat, 'b', { type: 'raconter', image: 10, recit: 'x' }),
        ).toBe('pas_ton_tour');
        expect(raconter(99, 'le voyage')).toBe('coup_invalide');
        expect(raconter(3, 'le voyage', 'chanter')).toBe('coup_invalide');
        expect(raconter(3, '  ')).toBe('coup_invalide');
        expect(raconter(3, 7)).toBe('coup_invalide');
        expect(raconter(3, 'a'.repeat(81))).toBe('coup_invalide');
        expect(refus(etat, ARBITRE, { type: 'suite' })).toBe('coup_invalide');

        const raconte = suite(etat, 'a', {
            type: 'raconter',
            image: 3,
            recit: '  le   voyage ',
        });
        expect(raconte).toMatchObject({
            phase: 'choix',
            recit: 'le voyage',
            image: 3,
        });
        expect(raconte.mains.a).toEqual([0, 1, 2, 4, 5]);
        expect(jeu.attendus(raconte)).toEqual(['b', 'c', 'd']);
        expect(jeu.vuePrivee(raconte, 'a')).toEqual({
            main: [0, 1, 2, 4, 5],
            mienne: 3,
            seconde: null,
        });
        expect(jeu.vuePrivee(raconte, 'b')).toMatchObject({ mienne: null });
        expect(jeu.vuePrivee(raconte, 'tele')).toEqual({
            main: [],
            mienne: null,
            seconde: null,
        });
    });

    it('passe au conteur suivant si le récit tarde', () => {
        expect(suite(etatDe(), ARBITRE, TEMPS)).toMatchObject({
            phase: 'recit',
            tour: 2,
            conteur: 'b',
        });
    });
});

describe('choix des images', () => {
    it('recueille une image par joueur, puis les mélange sur la table', () => {
        const etat = enChoix();
        expect(refus(etat, 'a', proposer(0))).toBe('pas_ton_tour');
        expect(refus(etat, 'b', proposer(20))).toBe('coup_invalide');
        expect(refus(etat, 'b', { type: 'jeter', image: 11 })).toBe(
            'coup_invalide',
        );
        const un = suite(etat, 'b', proposer(11));
        expect(un.choix).toEqual({ b: 11 });
        expect(un.mains.b).toHaveLength(5);
        expect(refus(un, 'b', proposer(12))).toBe('pas_ton_tour');
        expect(jeu.vuePrivee(un, 'b')).toMatchObject({ mienne: 11 });
        const vote = suite(suite(un, 'c', proposer(21)), 'd', proposer(31));
        expect(vote.phase).toBe('vote');
        expect([...vote.table].sort((x, y) => x - y)).toEqual([3, 11, 21, 31]);
        expect(jeu.vuePublique(vote)).toMatchObject({
            phase: 'vote',
            conteur: 'a',
            recit: 'le voyage',
            table: vote.table,
            proposes: ['b', 'c', 'd'],
            votants: [],
            image: null,
            auteurs: null,
            votes: null,
            objectif: POINTS_SONGE,
            pioche: 8,
        });
    });

    it('choisit pour les retardataires à la fin du temps', () => {
        const etat = suite(suite(enChoix(), 'b', proposer(11)), ARBITRE, TEMPS);
        expect(etat.phase).toBe('vote');
        expect(etat.choix).toEqual({ b: 11, c: 20, d: 30 });
    });
});

describe('vote et points', () => {
    it('refuse de voter pour sa propre image ou hors de la table', () => {
        const etat = enVote();
        expect(refus(etat, 'a', voter(11))).toBe('pas_ton_tour');
        expect(refus(etat, 'b', voter(11))).toBe('coup_invalide');
        expect(refus(etat, 'b', voter(50))).toBe('coup_invalide');
        expect(refus(etat, 'b', { type: 'crier', image: 3 })).toBe(
            'coup_invalide',
        );
        const un = suite(etat, 'b', voter(3));
        expect(jeu.attendus(un)).toEqual(['c', 'd']);
        expect(refus(un, 'b', voter(21))).toBe('pas_ton_tour');
    });

    it('récompense le conteur et ceux qui trouvent quand les avis sont partagés', () => {
        const etat = voterTous(enVote(), { b: 3, c: 11, d: 11 });
        expect(etat.phase).toBe('bilan');
        expect(etat.gains).toEqual({ a: 3, b: 5, c: 0, d: 0 });
        expect(etat.points).toEqual({ a: 3, b: 5, c: 0, d: 0 });
        expect(jeu.vuePublique(etat)).toMatchObject({
            image: 3,
            auteurs: { b: 11, c: 21, d: 31 },
            votes: { b: 3, c: 11, d: 11 },
        });
    });

    it('ne donne rien au conteur trop évident ou trop obscur', () => {
        expect(voterTous(enVote(), { b: 3, c: 3, d: 3 }).gains).toEqual({
            a: 0,
            b: 2,
            c: 2,
            d: 2,
        });
        expect(voterTous(enVote(), { b: 21, c: 11, d: 11 }).gains).toEqual({
            a: 0,
            b: 4,
            c: 3,
            d: 2,
        });
    });

    it('compte un point par voix reçue, sans plafond, et compte au temps écoulé', () => {
        const six = enVote({
            ordre: ['a', 'b', 'c', 'd', 'e', 'f'],
            choix: { b: 11, c: 21, d: 31, e: 41, f: 51 },
            table: [31, 3, 21, 11, 41, 51],
            points: { a: 0, b: 0, c: 0, d: 0, e: 0, f: 0 },
        });
        expect(
            voterTous(six, { b: 21, c: 11, d: 11, e: 11, f: 11 }).gains,
        ).toEqual({ a: 0, b: 6, c: 3, d: 2, e: 2, f: 2 });
        const partiel = suite(suite(enVote(), 'b', voter(3)), ARBITRE, TEMPS);
        expect(partiel.phase).toBe('bilan');
        expect(partiel.gains).toEqual({ a: 3, b: 3, c: 0, d: 0 });
        const muet = suite(enVote(), ARBITRE, TEMPS);
        expect(muet).toMatchObject({
            phase: 'bilan',
            gains: {},
            points: { a: 0, b: 0, c: 0, d: 0 },
        });
    });
});

describe('suite et fin', () => {
    const bilan = (surcharge: Partial<EtatSonge> = {}) =>
        etatDe({
            phase: 'bilan',
            image: 3,
            mains: {
                a: [0, 1, 2, 4, 5],
                b: [10, 12, 13, 14, 15],
                c: [20, 22, 23, 24, 25],
                d: [30, 32, 33, 34, 35],
            },
            ...surcharge,
        });

    it('complète les mains et passe au conteur suivant', () => {
        const etat = bilan();
        expect(jeu.attendus(etat)).toEqual(['a', 'b', 'c', 'd']);
        expect(jeu.echeance?.(etat)).toBeNull();
        expect(refus(etat, 'intrus', { type: 'suite' })).toBe('pas_ton_tour');
        expect(refus(etat, 'a', voter(3))).toBe('coup_invalide');
        const suivant = suite(etat, 'c', { type: 'suite' });
        expect(suivant).toMatchObject({
            phase: 'recit',
            tour: 2,
            conteur: 'b',
            image: null,
            recit: '',
            pioche: [44, 45, 46, 47],
        });
        expect(suivant.mains.a).toEqual([0, 1, 2, 4, 5, 40]);
        expect(suivant.mains.d).toEqual([30, 32, 33, 34, 35, 43]);
        expect(suite(etat, ARBITRE, TEMPS).tour).toBe(2);
        expect(
            suite(bilan({ conteur: 'd' }), 'a', { type: 'suite' }).conteur,
        ).toBe('a');
    });

    it('s’arrête à trente points, et remélange la défausse quand la pioche est vide', () => {
        const gagne = suite(
            bilan({ points: { a: 12, b: POINTS_SONGE, c: 20, d: 3 } }),
            'a',
            { type: 'suite' },
        );
        expect(gagne.phase).toBe('fini');
        expect(jeu.classement(gagne)).toEqual(['b', 'c', 'a', 'd']);
        expect(jeu.attendus(gagne)).toEqual([]);
        expect(jeu.echeance?.(gagne)).toBeNull();
        expect(refus(gagne, 'a', { type: 'suite' })).toBe('partie_terminee');
        expect(jeu.vuePublique(gagne)).toMatchObject({ image: 3 });
        const avant = bilan({ pioche: [40, 41, 42], defausse: [60, 61, 62] });
        const apres = suite(avant, 'a', { type: 'suite' });
        expect(apres.phase).toBe('recit');
        expect(apres.defausse).toEqual([]);
        const jouees = [...avant.defausse, ...avant.table];
        expect(
            [...apres.pioche, ...Object.values(apres.mains).flat()].filter(
                (image) => jouees.includes(image),
            ),
        ).toHaveLength(jouees.length);
        const large = suite(bilan({ defausse: [60] }), 'a', { type: 'suite' });
        expect(large.defausse).toEqual([60, ...bilan().table]);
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
        const reglages = { points: 20, main: 5 };
        const etat = jeu.creer(
            ['a', 'b', 'c', 'd', 'e'].slice(0, jeu.joueursMin),
            { entier: () => 0 },
            reglages,
        ) as { regles: unknown };
        expect(etat.regles).toEqual(reglages);
    });
});

describe('partie à trois', () => {
    const aTrois = (surcharge: Partial<EtatSonge> = {}) =>
        etatDe({
            ordre: ['a', 'b', 'c'],
            mains: {
                a: [0, 1, 2, 3, 4, 5],
                b: [10, 11, 12, 13, 14, 15, 16],
                c: [20, 21, 22, 23, 24, 25, 26],
            },
            points: { a: 0, b: 0, c: 0 },
            phase: 'choix',
            recit: 'un rêve',
            image: 6,
            ...surcharge,
        });

    it('distribue sept images à chacun', () => {
        const etat = jeu.creer(['a', 'b', 'c'], ALEA_FIXE) as EtatSonge;
        expect(etat.mains.a).toHaveLength(7);
        expect(etat.pioche).toHaveLength(84 - 21);
    });

    it('fait poser deux images à chacun, puis compte les voix des deux', () => {
        const un = suite(aTrois(), 'b', proposer(10));
        expect(jeu.attendus(un)).toEqual(['b', 'c']);
        expect(jeu.vuePublique(un)).toMatchObject({ proposes: [] });
        const deux = suite(un, 'b', proposer(11));
        expect(jeu.attendus(deux)).toEqual(['c']);
        expect(jeu.vuePublique(deux)).toMatchObject({ proposes: ['b'] });
        const vote = suite(suite(deux, 'c', proposer(20)), 'c', proposer(21));
        expect(vote.phase).toBe('vote');
        expect([...vote.table].sort((x, y) => x - y)).toEqual([
            6, 10, 11, 20, 21,
        ]);
        expect(jeu.vuePrivee(vote, 'b')).toMatchObject({
            mienne: 10,
            seconde: 11,
        });
        expect(refus(vote, 'b', voter(11))).toBe('coup_invalide');
        const bilan = suite(suite(vote, 'b', voter(6)), 'c', voter(11));
        expect(bilan.gains).toEqual({ a: 3, b: 4, c: 0 });
        expect(jeu.vuePublique(bilan)).toMatchObject({
            seconds: { b: 11, c: 21 },
        });
        const suivant = suite(bilan, 'a', { type: 'suite' });
        expect(suivant.phase).toBe('recit');
        expect(suivant.mains.a).toHaveLength(7);
        expect(suivant.mains.b).toHaveLength(7);
        expect(suivant.pioche).toHaveLength(8 - 5);
        expect(suivant.seconds).toEqual({});
    });

    it('complète les deux images de chacun quand le temps est écoulé', () => {
        const un = suite(aTrois(), 'b', proposer(10));
        const vote = suite(un, ARBITRE, TEMPS);
        expect(vote.phase).toBe('vote');
        expect(vote.table).toHaveLength(5);
        expect(vote.seconds).toEqual({ b: 11, c: 21 });
    });
});
