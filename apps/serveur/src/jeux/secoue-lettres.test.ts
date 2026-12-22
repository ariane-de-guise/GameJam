import { describe, expect, it } from 'vitest';
import { ARBITRE, type Alea, lireReglages } from './jeu.ts';
import {
    DELAI_RECHERCHE_MS,
    DES,
    type EtatSecoue,
    MANCHES_SECOUE,
    estSurLaGrille,
    secoueLettres as jeu,
    pointsDuMot,
} from './secoue-lettres.ts';

const ALEA_FIXE: Alea = { entier: () => 0 };

const GRILLE = [...'CHATIENSROUEMALX'];

function etatDe(surcharge: Partial<EtatSecoue> = {}): EtatSecoue {
    return {
        regles: lireReglages(jeu.options, null),
        ordre: ['a', 'b'],
        phase: 'recherche',
        manche: 1,
        grille: GRILLE,
        trouves: { a: [], b: [] },
        prets: [],
        points: { a: 0, b: 0 },
        gains: {},
        ...surcharge,
    };
}

function suite(etat: EtatSecoue, joueur: string, coup: unknown): EtatSecoue {
    const tour = jeu.jouer(etat, joueur, coup, ALEA_FIXE);
    if ('erreur' in tour) {
        throw new Error(`Refus inattendu : ${tour.erreur}`);
    }
    return tour.etat as EtatSecoue;
}

function refus(etat: EtatSecoue, joueur: string, coup: unknown): string | null {
    const tour = jeu.jouer(etat, joueur, coup, ALEA_FIXE);
    return 'erreur' in tour ? tour.erreur : null;
}

const proposer = (mot: unknown) => ({ type: 'proposer', mot });

describe('grille', () => {
    it('suit les lettres voisines sans repasser par la même case', () => {
        expect(estSurLaGrille(GRILLE, 'CHAT')).toBe(true);
        expect(estSurLaGrille(GRILLE, 'CHIEN')).toBe(true);
        expect(estSurLaGrille(GRILLE, 'ROUE')).toBe(true);
        expect(estSurLaGrille(GRILLE, 'TABLE')).toBe(false);
        expect(estSurLaGrille(GRILLE, 'ANA')).toBe(false);
        expect(estSurLaGrille(GRILLE, 'CAT')).toBe(false);
        expect(estSurLaGrille(GRILLE, 'TC')).toBe(false);
    });

    it('compte les points selon la longueur du mot', () => {
        expect(
            ['ANS', 'CHAT', 'CHIEN', 'CHIENS', 'CHATONS', 'CHATONNE'].map(
                pointsDuMot,
            ),
        ).toEqual([1, 1, 2, 3, 5, 11]);
        expect(pointsDuMot('CHATONNER')).toBe(11);
    });

    it('lance seize dés au début de chaque manche', () => {
        const etat = jeu.creer(['a', 'b'], ALEA_FIXE) as EtatSecoue;
        expect(etat.grille).toHaveLength(16);
        expect(etat.grille.every((lettre) => /^[A-Z]$/.test(lettre))).toBe(
            true,
        );
        expect(DES).toHaveLength(16);
        expect(etat).toMatchObject({
            phase: 'recherche',
            manche: 1,
            trouves: { a: [], b: [] },
        });
        expect(jeu.attendus(etat)).toEqual(['a', 'b']);
        expect(jeu.classement(etat)).toBeNull();
        expect(jeu.echeance?.(etat)).toEqual({
            cle: 'recherche-1',
            delaiMs: DELAI_RECHERCHE_MS,
            joueur: ARBITRE,
            coup: { type: 'temps' },
        });
    });
});

describe('recherche', () => {
    it('accepte un mot du dictionnaire tracé sur la grille', () => {
        const etat = suite(etatDe(), 'a', proposer(' chat '));
        expect(etat.trouves).toEqual({ a: ['CHAT'], b: [] });
        expect(refus(etat, 'a', proposer('CHAT'))).toBe('deja_trouve');
        expect(suite(etat, 'b', proposer('CHAT')).trouves.b).toEqual(['CHAT']);
    });

    it('refuse les autres propositions', () => {
        const etat = etatDe();
        expect(refus(etat, 'intrus', proposer('CHAT'))).toBe('pas_ton_tour');
        expect(refus(etat, 'a', { type: 'crier', mot: 'CHAT' })).toBe(
            'coup_invalide',
        );
        expect(refus(etat, 'a', proposer(12))).toBe('coup_invalide');
        expect(refus(etat, 'a', proposer('AN'))).toBe('mot_trop_court');
        expect(refus(etat, 'a', proposer('TABLE'))).toBe('pas_sur_la_grille');
        expect(refus(etat, 'a', proposer('HCE'))).toBe('mot_inconnu');
        expect(refus(etat, 'a', proposer('E'.repeat(400)))).toBe('mot_inconnu');
        expect(refus(etat, ARBITRE, { type: 'suite' })).toBe('coup_invalide');
    });

    it('cache les mots trouvés jusqu’à la fin de la manche', () => {
        const etat = suite(etatDe(), 'a', proposer('CHAT'));
        expect(jeu.vuePublique(etat)).toEqual({
            phase: 'recherche',
            manche: 1,
            manches: MANCHES_SECOUE,
            objectif: 0,
            grille: GRILLE,
            prets: [],
            nombres: { a: 1, b: 0 },
            points: { a: 0, b: 0 },
            gains: {},
            mots: null,
        });
        expect(jeu.vuePrivee(etat, 'a')).toEqual({ mots: ['CHAT'] });
        expect(jeu.vuePrivee(etat, 'tele')).toEqual({ mots: [] });
    });

    it('se termine quand tous les joueurs ont fini', () => {
        const pret = suite(etatDe(), 'a', { type: 'terminer' });
        expect(pret.phase).toBe('recherche');
        expect(jeu.attendus(pret)).toEqual(['b']);
        expect(refus(pret, 'a', proposer('CHAT'))).toBe('pas_ton_tour');
        expect(suite(pret, 'b', { type: 'terminer' }).phase).toBe('resultats');
    });
});

describe('résultats', () => {
    const fin = () =>
        suite(
            etatDe({
                trouves: { a: ['CHAT', 'CHIEN'], b: ['CHAT', 'ROUE'] },
                points: { a: 3, b: 5 },
            }),
            ARBITRE,
            { type: 'temps' },
        );

    it('annule les mots trouvés par plusieurs joueurs', () => {
        const etat = fin();
        expect(etat.phase).toBe('resultats');
        expect(etat.gains).toEqual({ a: 2, b: 1 });
        expect(etat.points).toEqual({ a: 5, b: 6 });
        expect(jeu.vuePublique(etat)).toMatchObject({
            mots: {
                a: [
                    { mot: 'CHAT', points: 0 },
                    { mot: 'CHIEN', points: 2 },
                ],
                b: [
                    { mot: 'CHAT', points: 0 },
                    { mot: 'ROUE', points: 1 },
                ],
            },
        });
        expect(jeu.attendus(etat)).toEqual(['a', 'b']);
        expect(jeu.echeance?.(etat)).toBeNull();
    });

    it('enchaîne sur une nouvelle grille', () => {
        const etat = fin();
        expect(refus(etat, 'a', proposer('CHAT'))).toBe('coup_invalide');
        expect(refus(etat, 'intrus', { type: 'suite' })).toBe('pas_ton_tour');
        const suivante = suite(etat, 'b', { type: 'suite' });
        expect(suivante).toMatchObject({
            phase: 'recherche',
            manche: 2,
            trouves: { a: [], b: [] },
            prets: [],
            gains: {},
            points: { a: 5, b: 6 },
        });
    });

    it('classe les joueurs aux points après la dernière manche', () => {
        const etat = suite(
            suite(
                etatDe({ manche: MANCHES_SECOUE, points: { a: 1, b: 4 } }),
                ARBITRE,
                { type: 'temps' },
            ),
            ARBITRE,
            { type: 'suite' },
        );
        expect(etat.phase).toBe('fini');
        expect(jeu.classement(etat)).toEqual(['b', 'a']);
        expect(jeu.attendus(etat)).toEqual([]);
        expect(jeu.echeance?.(etat)).toBeNull();
        expect(refus(etat, 'a', { type: 'suite' })).toBe('partie_terminee');
    });
});

describe('coup automatique', () => {
    it('termine la recherche, mais ne quitte jamais les résultats', () => {
        expect(jeu.coupAutomatique?.(etatDe(), 'a')).toEqual({
            type: 'terminer',
        });
        expect(
            jeu.coupAutomatique?.(etatDe({ phase: 'resultats' }), 'a'),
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
        const reglages = { manches: 1, duree: 120000, lettres: 3 };
        const etat = jeu.creer(
            ['a', 'b', 'c', 'd', 'e'].slice(0, jeu.joueursMin),
            { entier: () => 0 },
            reglages,
        ) as { regles: unknown };
        expect(etat.regles).toEqual(reglages);
    });
});

describe('grille de cinq sur cinq', () => {
    it('tire vingt-cinq lettres et suit les voisines sur cinq colonnes', () => {
        const etat = jeu.creer(['a', 'b'], ALEA_FIXE, {
            ...lireReglages(jeu.options, null),
            grille: 5,
        }) as EtatSecoue;
        expect(etat.grille).toHaveLength(25);
        const grille = 'ABCDEFGHIJKLMNOPQRSTUVWXY'.split('');
        expect(estSurLaGrille(grille, 'AGM')).toBe(true);
        expect(estSurLaGrille(grille, 'EF')).toBe(false);
        expect(estSurLaGrille(grille, 'DE')).toBe(true);
    });
});

describe('grille d’origine', () => {
    it('utilise chacun des seize dés une seule fois', () => {
        const premiereFace = { entier: () => 0 };
        const etat = jeu.creer(['a', 'b'], premiereFace) as EtatSecoue;
        expect([...etat.grille].sort()).toEqual(
            DES.map((de) => de[0] as string).sort(),
        );
    });
});

describe('face « Qu »', () => {
    it('compte la face pour deux lettres et ne laisse jamais un Q seul', () => {
        const grille = ['QU', 'A', 'I', 'S', ...Array<string>(12).fill('Z')];
        expect(estSurLaGrille(grille, 'QUAI')).toBe(true);
        expect(estSurLaGrille(grille, 'QAI')).toBe(false);
        expect(estSurLaGrille(grille, 'QUQUAI')).toBe(false);
        const tirage = jeu.creer(['a'], { entier: () => 3 }) as EtatSecoue;
        expect(tirage.grille).toContain('QU');
        expect(tirage.grille).not.toContain('Q');
    });
});

describe('score à atteindre', () => {
    it('continue au-delà des manches prévues tant que personne n’a le score', () => {
        const regles = { ...lireReglages(jeu.options, null), objectif: 50 };
        const resultats = (points: Record<string, number>) =>
            etatDe({ regles, phase: 'resultats', manche: 3, points });
        expect(
            suite(resultats({ a: 20, b: 49 }), 'a', { type: 'suite' }),
        ).toMatchObject({ phase: 'recherche', manche: 4 });
        expect(
            suite(resultats({ a: 20, b: 50 }), 'a', { type: 'suite' }).phase,
        ).toBe('fini');
        expect(jeu.vuePublique(resultats({ a: 0, b: 0 }))).toMatchObject({
            objectif: 50,
        });
    });
});
