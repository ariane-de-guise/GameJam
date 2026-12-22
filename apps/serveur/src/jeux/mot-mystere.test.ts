import { describe, expect, it } from 'vitest';
import { motsCourants } from '../dictionnaire.ts';
import { ARBITRE, type Alea, lireReglages } from './jeu.ts';
import {
    DELAI_MANCHE_MS,
    ESSAIS_MAX,
    type EtatMot,
    comparer,
    motMystere as jeu,
} from './mot-mystere.ts';

const ALEA_FIXE: Alea = { entier: () => 0 };

function etatDe(surcharge: Partial<EtatMot> = {}): EtatMot {
    return {
        regles: lireReglages(jeu.options, null),
        ordre: ['a', 'b'],
        phase: 'devine',
        longueur: 5,
        manches: 3,
        manche: 1,
        secret: 'POMME',
        dejaTires: ['POMME'],
        essais: { a: [], b: [] },
        abandons: [],
        points: { a: 0, b: 0 },
        gains: {},
        ...surcharge,
    };
}

function suite(etat: EtatMot, joueur: string, coup: unknown): EtatMot {
    const tour = jeu.jouer(etat, joueur, coup, ALEA_FIXE);
    if ('erreur' in tour) {
        throw new Error(`Refus inattendu : ${tour.erreur}`);
    }
    return tour.etat as EtatMot;
}

function refus(etat: EtatMot, joueur: string, coup: unknown): string | null {
    const tour = jeu.jouer(etat, joueur, coup, ALEA_FIXE);
    return 'erreur' in tour ? tour.erreur : null;
}

const essayer = (mot: unknown) => ({ type: 'essayer', mot });

function enchainer(etat: EtatMot, joueur: string, mots: string[]): EtatMot {
    return mots.reduce(
        (courant, mot) => suite(courant, joueur, essayer(mot)),
        etat,
    );
}

describe('indices', () => {
    it('marque les lettres bien placées, mal placées et absentes', () => {
        expect(comparer('POMME', 'POMME')).toEqual([
            'place',
            'place',
            'place',
            'place',
            'place',
        ]);
        expect(comparer('POMME', 'MOTTE')).toEqual([
            'present',
            'place',
            'absent',
            'absent',
            'place',
        ]);
    });

    it('ne compte une lettre répétée que si le mot la contient autant de fois', () => {
        expect(comparer('POMME', 'MEMES')).toEqual([
            'present',
            'present',
            'place',
            'absent',
            'absent',
        ]);
        expect(comparer('ARBRE', 'RARES')).toEqual([
            'present',
            'present',
            'present',
            'present',
            'absent',
        ]);
    });
});

describe('lancement', () => {
    it('commence tout de suite, avec la longueur et les manches réglées', () => {
        const depart = jeu.creer(['a', 'b'], ALEA_FIXE) as EtatMot;
        expect(depart).toMatchObject({
            phase: 'devine',
            longueur: 5,
            manches: 3,
            manche: 1,
        });
        expect(jeu.classement(depart)).toBeNull();
        expect(jeu.vuePublique(depart)).toMatchObject({
            phase: 'devine',
            longueur: 5,
            manches: 3,
            trouves: [],
            finis: [],
            secret: null,
        });
    });

    it('tire un mot courant de la bonne longueur pour chaque manche', () => {
        const etat = jeu.creer(['a', 'b'], ALEA_FIXE, {
            ...lireReglages(jeu.options, null),
            longueur: 6,
            manches: 10,
        }) as EtatMot;
        expect(etat.phase).toBe('devine');
        expect(etat.manche).toBe(1);
        expect(etat.manches).toBe(10);
        expect(etat.secret).toBe(motsCourants(6)[0]);
        expect(etat.essais).toEqual({ a: [], b: [] });
        expect(jeu.attendus(etat)).toEqual(['a', 'b']);
        expect(jeu.echeance?.(etat)).toEqual({
            cle: 'manche-1',
            delaiMs: DELAI_MANCHE_MS,
            joueur: ARBITRE,
            coup: { type: 'temps' },
        });
    });
});

describe('deviner', () => {
    it('refuse les essais invalides sans les compter', () => {
        const etat = etatDe();
        expect(refus(etat, 'intrus', essayer('MOTTE'))).toBe('pas_ton_tour');
        expect(refus(etat, 'a', { type: 'crier', mot: 'MOTTE' })).toBe(
            'coup_invalide',
        );
        expect(refus(etat, 'a', essayer(42))).toBe('coup_invalide');
        expect(refus(etat, 'a', essayer('CHAT'))).toBe('longueur_invalide');
        expect(refus(etat, 'a', essayer('XQZTV'))).toBe('mot_inconnu');
        expect(refus(etat, ARBITRE, { type: 'suite' })).toBe('coup_invalide');
        const apres = suite(etat, 'a', essayer(' élève '));
        expect(apres.essais.a).toEqual([
            {
                mot: 'ELEVE',
                indices: ['absent', 'absent', 'absent', 'absent', 'place'],
            },
        ]);
        expect(refus(apres, 'a', essayer('eleve'))).toBe('deja_essaye');
    });

    it('arrête un joueur qui a trouvé, abandonné ou épuisé ses essais', () => {
        const trouve = suite(etatDe(), 'a', essayer('pomme'));
        expect(jeu.attendus(trouve)).toEqual(['b']);
        expect(refus(trouve, 'a', essayer('MOTTE'))).toBe('pas_ton_tour');

        const abandon = suite(etatDe(), 'b', { type: 'abandonner' });
        expect(jeu.attendus(abandon)).toEqual(['a']);
        expect(abandon.phase).toBe('devine');

        const epuise = enchainer(etatDe(), 'a', [
            'MOTTE',
            'LITRE',
            'CHIEN',
            'FLEUR',
            'ROUTE',
            'PLAGE',
        ]);
        expect(epuise.essais.a).toHaveLength(ESSAIS_MAX);
        expect(jeu.attendus(epuise)).toEqual(['b']);
    });

    it('cache le mot et les lettres des autres pendant la manche', () => {
        const etat = suite(etatDe(), 'a', essayer('MOTTE'));
        expect(jeu.vuePublique(etat)).toMatchObject({
            phase: 'devine',
            essaisMax: ESSAIS_MAX,
            grilles: {
                a: [['present', 'place', 'absent', 'absent', 'place']],
                b: [],
            },
            trouves: [],
            finis: [],
            secret: null,
        });
        expect(jeu.vuePrivee(etat, 'a')).toEqual({ essais: etat.essais.a });
        expect(jeu.vuePrivee(etat, 'tele')).toEqual({ essais: [] });
    });
});

describe('fin de manche', () => {
    it('donne plus de points à qui trouve en moins d’essais', () => {
        const etat = suite(
            enchainer(etatDe({ points: { a: 2, b: 1 } }), 'a', [
                'MOTTE',
                'POMME',
            ]),
            'b',
            { type: 'abandonner' },
        );
        expect(etat.phase).toBe('revelation');
        expect(etat.gains).toEqual({ a: 5, b: 0 });
        expect(etat.points).toEqual({ a: 7, b: 1 });
        expect(jeu.vuePublique(etat)).toMatchObject({
            secret: 'POMME',
            trouves: ['a'],
            finis: ['a', 'b'],
        });
        expect(jeu.attendus(etat)).toEqual(['a', 'b']);
        expect(jeu.echeance?.(etat)).toBeNull();
    });

    it('se termine aussi quand le temps est écoulé', () => {
        const etat = suite(suite(etatDe(), 'a', essayer('POMME')), ARBITRE, {
            type: 'temps',
        });
        expect(etat.phase).toBe('revelation');
        expect(etat.gains).toEqual({ a: 6, b: 0 });
    });

    it('passe à la manche suivante avec un mot neuf', () => {
        const fin = suite(etatDe(), ARBITRE, { type: 'temps' });
        expect(refus(fin, 'a', essayer('POMME'))).toBe('coup_invalide');
        expect(refus(fin, 'intrus', { type: 'suite' })).toBe('pas_ton_tour');
        const etat = suite(
            { ...fin, dejaTires: [motsCourants(5)[0] as string] },
            'b',
            { type: 'suite' },
        );
        expect(etat).toMatchObject({ phase: 'devine', manche: 2, gains: {} });
        expect(etat.secret).toBe(motsCourants(5)[1]);
        expect(etat.dejaTires).toHaveLength(2);
    });

    it('classe les joueurs aux points après la dernière manche', () => {
        const fin = suite(
            etatDe({ manche: 3, points: { a: 1, b: 4 } }),
            ARBITRE,
            { type: 'temps' },
        );
        const etat = suite(fin, ARBITRE, { type: 'suite' });
        expect(etat.phase).toBe('fini');
        expect(jeu.classement(etat)).toEqual(['b', 'a']);
        expect(jeu.attendus(etat)).toEqual([]);
        expect(jeu.echeance?.(etat)).toBeNull();
        expect(refus(etat, 'a', { type: 'suite' })).toBe('partie_terminee');
    });
});

describe('coup automatique', () => {
    it('abandonne le mot, mais ne quitte jamais la révélation', () => {
        expect(jeu.coupAutomatique?.(etatDe(), 'a')).toEqual({
            type: 'abandonner',
        });
        expect(
            jeu.coupAutomatique?.(etatDe({ phase: 'revelation' }), 'a'),
        ).toBeNull();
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
        const reglages = { essais: 5, duree: 120000, longueur: 5, manches: 3 };
        const etat = jeu.creer(
            ['a', 'b', 'c', 'd', 'e'].slice(0, jeu.joueursMin),
            { entier: () => 0 },
            reglages,
        ) as { regles: unknown };
        expect(etat.regles).toEqual(reglages);
    });
});
