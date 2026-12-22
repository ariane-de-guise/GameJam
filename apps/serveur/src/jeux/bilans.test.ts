import { describe, expect, it } from 'vitest';
import { JEUX } from '../app.ts';
import { ALEA_REEL, bilanDePoints, lireReglages } from './jeu.ts';

describe('bilan de points', () => {
    it('accorde l’unité avec le nombre', () => {
        expect(bilanDePoints(['a'], { a: -3 }).lignes.a?.texte).toBe('-3 pts');
        expect(bilanDePoints(['a', 'b', 'c'], { a: 0, b: 1, c: 12 })).toEqual({
            lignes: {
                a: { points: 0, texte: '0 pt' },
                b: { points: 1, texte: '1 pt' },
                c: { points: 12, texte: '12 pts' },
            },
        });
        expect(
            bilanDePoints(['a', 'b'], { a: 1, b: 3 }, 'manche', 'manches')
                .lignes,
        ).toEqual({
            a: { points: 1, texte: '1 manche' },
            b: { points: 3, texte: '3 manches' },
        });
    });
});

describe.each(JEUX.map((jeu) => [jeu.nom, jeu] as const))('%s', (_nom, jeu) => {
    const joueurs = ['a', 'b', 'c', 'd', 'e', 'f'].slice(
        0,
        Math.min(jeu.joueursMax, Math.max(jeu.joueursMin, 4)),
    );

    it('donne une ligne de bilan à chaque joueur', () => {
        const etat = jeu.creer(joueurs, ALEA_REEL);
        const bilan = jeu.bilan(etat);
        expect(Object.keys(bilan.lignes).sort()).toEqual([...joueurs].sort());
        for (const ligne of Object.values(bilan.lignes)) {
            expect(ligne.texte).not.toBe('');
        }
    });

    it('propose des préréglages faits de valeurs permises', () => {
        const ids = new Set<string>();
        for (const prereglage of jeu.prereglages ?? []) {
            expect(ids.has(prereglage.id)).toBe(false);
            ids.add(prereglage.id);
            expect(prereglage.nom).not.toBe('');
            expect(prereglage.description).not.toBe('');
            expect(lireReglages(jeu.options, prereglage.reglages)).toEqual({
                ...lireReglages(jeu.options, null),
                ...prereglage.reglages,
            });
            expect(() =>
                jeu.creer(
                    joueurs,
                    ALEA_REEL,
                    lireReglages(jeu.options, prereglage.reglages),
                ),
            ).not.toThrow();
        }
    });

    it('a un premier préréglage égal aux règles d’origine', () => {
        const [premier] = jeu.prereglages ?? [];
        expect(premier?.reglages).toEqual(lireReglages(jeu.options, null));
    });
});
