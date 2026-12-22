import { describe, expect, it } from 'vitest';
import type { Alea } from './jeu.ts';
import {
    AS_HAUT,
    type CarteRami,
    type Combinaison,
    type EtatRami,
    type Exigence,
    MAIN_RAMI,
    OBJECTIF_RAMI,
    PROGRAMMES,
    type Pose,
    composerPareilles,
    composerSuite,
    creerPaquetRami,
    detailler,
    estFou,
    programmeDe,
    ramiDesFous as jeu,
    satisfaire,
} from './rami-des-fous.ts';

const ALEA_FIXE: Alea = { entier: () => 0 };
const PAQUET = creerPaquetRami();

function c(nom: string, copie = 0): CarteRami {
    const id = nom.startsWith('F') ? nom : `${nom}-${String(copie)}`;
    const carte = PAQUET.find((autre) => autre.id === id);
    if (!carte) {
        throw new Error(`Carte inconnue : ${id}`);
    }
    return carte;
}

const ids = (cartes: CarteRami[]) => cartes.map((carte) => carte.id);
const valeurs = (poses: Pose[] | null) => poses?.map((pose) => pose.valeur);

function etatDe(surcharge: Partial<EtatRami> = {}): EtatRami {
    return {
        regles: { objectif: OBJECTIF_RAMI },
        ordre: ['a', 'b'],
        mains: {
            a: [
                c('3C'),
                c('3K'),
                c('3P'),
                c('8C'),
                c('8K'),
                c('8P'),
                c('5C'),
                c('6C'),
                c('7C'),
                c('13C'),
                c('13K'),
                c('13P'),
                c('F-0a'),
                c('2T'),
            ],
            b: [c('4C', 1), c('5C', 1), c('6C', 1), c('7C', 1), c('9P')],
        },
        pioche: [c('9T'), c('10T')],
        defausse: [c('4P')],
        table: [],
        programmes: { a: 'p01', b: 'p13' },
        reserve: ['p14', 'p15', 'p16'],
        reussis: { a: 0, b: 0 },
        reveles: [],
        tour: 'a',
        phase: 'jeu',
        manche: 1,
        gagnant: null,
        dernier: null,
        ...surcharge,
    };
}

function suite(etat: EtatRami, joueur: string, coup: unknown): EtatRami {
    const tour = jeu.jouer(etat, joueur, coup, ALEA_FIXE);
    if ('erreur' in tour) {
        throw new Error(`Refus inattendu : ${tour.erreur}`);
    }
    return tour.etat as EtatRami;
}

function refus(etat: EtatRami, joueur: string, coup: unknown): string | null {
    const tour = jeu.jouer(etat, joueur, coup, ALEA_FIXE);
    return 'erreur' in tour ? tour.erreur : null;
}

const DEUX_BRELANS = {
    type: 'reveler',
    combinaisons: [
        ['3C-0', '3K-0', '3P-0'],
        ['8C-0', '8K-0', '8P-0'],
    ],
};
const revele = () => suite(etatDe(), 'a', DEUX_BRELANS);

describe('matériel', () => {
    it('compte 108 cartes dont douze fous : quatre jokers et huit 2', () => {
        expect(PAQUET).toHaveLength(108);
        expect(new Set(ids(PAQUET)).size).toBe(108);
        expect(PAQUET.filter(estFou)).toHaveLength(12);
        expect(estFou(c('2T'))).toBe(true);
        expect(estFou(c('F-1b'))).toBe(true);
        expect(estFou(c('3T'))).toBe(false);
    });

    it('propose des programmes réalisables avec treize cartes, et deux soleils', () => {
        expect(new Set(PROGRAMMES.map((programme) => programme.id)).size).toBe(
            PROGRAMMES.length,
        );
        for (const programme of PROGRAMMES) {
            const total = detailler(programme).reduce(
                (somme, exigence) => somme + exigence.taille,
                0,
            );
            expect(total).toBeLessThanOrEqual(MAIN_RAMI);
        }
        expect(
            PROGRAMMES.filter((programme) => programme.exigences.length === 0),
        ).toHaveLength(2);
        expect(detailler(programmeDe('p02'))).toHaveLength(3);
    });
});

describe('pareilles', () => {
    it('réunit des cartes de même valeur, fous compris', () => {
        expect(
            valeurs(composerPareilles([], [c('7C'), c('7P'), c('F-0a')])),
        ).toEqual([7, 7, 7]);
        expect(composerPareilles([], [c('7C'), c('8P'), c('7K')])).toBeNull();
        expect(composerPareilles([], [c('F-0a'), c('2T'), c('2C')])).toBeNull();
        expect(
            composerPareilles([], [c('F-0a'), c('2T'), c('2C')], 7),
        ).toBeNull();
        expect(
            composerPareilles([], [c('9C'), c('9P'), c('9K')], 7),
        ).toBeNull();
    });

    it('se complète avec la même valeur ou un fou', () => {
        const depart = composerPareilles(
            [],
            [c('7C'), c('7P'), c('7K')],
        ) as Pose[];
        expect(valeurs(composerPareilles(depart, [c('2T')]))).toEqual([
            7, 7, 7, 7,
        ]);
        expect(composerPareilles(depart, [c('8T')])).toBeNull();
    });
});

describe('suites', () => {
    it('ordonne les cartes d’une couleur et comble les trous avec les fous', () => {
        expect(
            valeurs(composerSuite([], [c('7C'), c('5C'), c('F-0a')], false)),
        ).toEqual([5, 6, 7]);
        expect(
            valeurs(composerSuite([], [c('5C'), c('6C'), c('2T')], false)),
        ).toEqual([5, 6, 7]);
        expect(
            valeurs(composerSuite([], [c('5C'), c('6C'), c('2T')], false, 4)),
        ).toEqual([4, 5, 6]);
        expect(
            valeurs(composerSuite([], [c('1C'), c('2C'), c('3C')], false)),
        ).toEqual([1, 2, 3]);
        expect(
            valeurs(composerSuite([], [c('12C'), c('13C'), c('1C')], false)),
        ).toEqual([12, 13, AS_HAUT]);
        expect(
            valeurs(
                composerSuite(
                    [],
                    [c('13C'), c('1C'), c('F-0a'), c('2T')],
                    false,
                ),
            ),
        ).toEqual([11, 12, 13, AS_HAUT]);
    });

    it('refuse les suites impossibles', () => {
        expect(
            composerSuite([], [c('5C'), c('6P'), c('7C')], false),
        ).toBeNull();
        expect(
            composerSuite([], [c('5C'), c('5C', 1), c('6C')], false),
        ).toBeNull();
        expect(composerSuite([], [c('F-0a'), c('2T')], false)).toBeNull();
        expect(
            composerSuite([], [c('5C'), c('9C'), c('2T')], false),
        ).toBeNull();
        expect(
            composerSuite([], [c('5C'), c('6C'), c('2T')], false, 4.5),
        ).toBeNull();
        expect(
            composerSuite([], [c('5C'), c('6C'), c('2T')], false, 6),
        ).toBeNull();
        expect(
            composerSuite([], [c('9C'), c('10C'), c('11C')], false, 1),
        ).toBeNull();
        expect(
            composerSuite(
                [],
                [c('12C'), c('13C'), c('1C'), c('F-0a'), c('2T')],
                false,
                12,
            ),
        ).toBeNull();
        expect(
            composerSuite([], [c('5C'), c('6C'), c('2T')], false, 0),
        ).toBeNull();
    });

    it('accepte des couleurs mêlées quand le programme le permet', () => {
        const poses = composerSuite(
            [],
            [c('5C'), c('6P'), c('F-0a'), c('8K')],
            true,
        ) as Pose[];
        expect(valeurs(poses)).toEqual([5, 6, 7, 8]);
        expect(poses[2]?.couleur).toBeNull();
    });

    it('se prolonge sans déplacer les cartes déjà posées', () => {
        const depart = composerSuite(
            [],
            [c('5C'), c('6C'), c('7C')],
            false,
        ) as Pose[];
        expect(valeurs(composerSuite(depart, [c('8C')], false))).toEqual([
            5, 6, 7, 8,
        ]);
        expect(valeurs(composerSuite(depart, [c('4C')], false))).toEqual([
            4, 5, 6, 7,
        ]);
        expect(valeurs(composerSuite(depart, [c('2T')], false, 4))).toEqual([
            4, 5, 6, 7,
        ]);
        expect(composerSuite(depart, [c('8P')], false)).toBeNull();
        expect(composerSuite(depart, [c('6C', 1)], false)).toBeNull();
        const fous = composerSuite(depart, [c('F-0a')], false) as Pose[];
        expect(fous[3]?.couleur).toBe('C');
    });
});

describe('exigences d’un programme', () => {
    it('vérifie la taille, les fous, les couleurs et les valeurs imposées', () => {
        const trois = { genre: 'pareilles', taille: 3, fois: 1 } as const;
        expect(
            satisfaire(trois, [c('7C'), c('7P'), c('7K')], 'a'),
        ).toMatchObject({ genre: 'pareilles', de: 'a', mixte: false });
        expect(satisfaire(trois, [c('7C'), c('7P')], 'a')).toBeNull();
        expect(
            satisfaire(trois, [c('7C'), c('7P'), c('7K'), c('7T')], 'a')?.poses,
        ).toHaveLength(4);
        expect(
            satisfaire(
                { ...trois, sansFou: true },
                [c('7C'), c('7P'), c('2T')],
                'a',
            ),
        ).toBeNull();
        expect(
            satisfaire(
                { ...trois, valeur: 13 },
                [c('7C'), c('7P'), c('7K')],
                'a',
            ),
        ).toBeNull();
        const trefle: Exigence = {
            genre: 'suite',
            taille: 4,
            fois: 1,
            valeur: 8,
            couleurs: ['T'],
        };
        expect(
            valeurs(
                satisfaire(trefle, [c('8T'), c('9T'), c('F-0a'), c('11T')], 'a')
                    ?.poses ?? null,
            ),
        ).toEqual([8, 9, 10, 11]);
        expect(
            satisfaire(trefle, [c('8C'), c('9C'), c('10C'), c('11C')], 'a'),
        ).toBeNull();
        expect(
            satisfaire(trefle, [c('7T'), c('8T'), c('9T'), c('10T')], 'a'),
        ).toBeNull();
        expect(
            satisfaire(
                { genre: 'suite', taille: 3, fois: 1, mixte: true },
                [c('5C'), c('6P'), c('7K')],
                'a',
            ),
        ).toMatchObject({ mixte: true });
    });
});

describe('mise en place', () => {
    it('donne treize cartes et un programme à chacun', () => {
        const etat = jeu.creer(['a', 'b', 'c'], ALEA_FIXE) as EtatRami;
        expect(etat.mains.a).toHaveLength(MAIN_RAMI);
        expect(etat.mains.c).toHaveLength(MAIN_RAMI);
        expect(etat.defausse).toHaveLength(1);
        expect(etat.pioche).toHaveLength(108 - 39 - 1);
        expect(etat.tour).toBe('b');
        expect(etat.phase).toBe('pioche');
        expect(etat.regles).toEqual({ objectif: OBJECTIF_RAMI });
        for (const joueur of etat.ordre) {
            expect(
                programmeDe(etat.programmes[joueur] as string).exigences.length,
            ).toBeGreaterThan(0);
        }
        expect(jeu.attendus(etat)).toEqual(['b']);
        expect(jeu.classement(etat)).toBeNull();
        expect(
            (jeu.creer(['a', 'b'], ALEA_FIXE, { objectif: 3 }) as EtatRami)
                .regles,
        ).toEqual({ objectif: 3 });
    });
});

describe('piocher', () => {
    const enPioche = (surcharge: Partial<EtatRami> = {}) =>
        etatDe({ phase: 'pioche', ...surcharge });

    it('refuse les coups mal formés ou hors tour', () => {
        expect(refus(enPioche(), 'b', { type: 'piocher' })).toBe(
            'pas_ton_tour',
        );
        expect(refus(enPioche(), 'a', { type: 'jeter' })).toBe('coup_invalide');
        expect(refus(enPioche(), 'a', { type: 'piocher', source: 'sac' })).toBe(
            'coup_invalide',
        );
        expect(refus(etatDe({ phase: 'fini' }), 'a', { type: 'piocher' })).toBe(
            'partie_terminee',
        );
    });

    it('prend la carte du dessus de la pioche', () => {
        const etat = suite(enPioche(), 'a', {
            type: 'piocher',
            source: 'pioche',
        });
        expect(etat.phase).toBe('jeu');
        expect(ids(etat.mains.a as CarteRami[])).toContain('9T-0');
        expect(etat.pioche).toHaveLength(1);
        expect(etat.dernier).toEqual({ joueur: 'a', action: 'pioche' });
    });

    it('prend la carte visible, sauf avec une seule carte en main', () => {
        const etat = suite(enPioche(), 'a', {
            type: 'piocher',
            source: 'defausse',
        });
        expect(ids(etat.mains.a as CarteRami[])).toContain('4P-0');
        expect(etat.defausse).toEqual([]);
        expect(etat.dernier?.action).toBe('reprend');
        const defausse = { type: 'piocher', source: 'defausse' };
        expect(refus(enPioche({ defausse: [] }), 'a', defausse)).toBe(
            'pioche_obligatoire',
        );
        expect(
            refus(
                enPioche({ mains: { a: [c('9P')], b: [c('9C')] } }),
                'a',
                defausse,
            ),
        ).toBe('pioche_obligatoire');
    });

    it('remélange la défausse quand la pioche est vide', () => {
        const pioche = { type: 'piocher', source: 'pioche' };
        const etat = suite(
            enPioche({ pioche: [], defausse: [c('9K'), c('10K'), c('4P')] }),
            'a',
            pioche,
        );
        expect(etat.defausse).toEqual([c('4P')]);
        expect(etat.pioche).toHaveLength(1);
        const epuisee = suite(enPioche({ pioche: [] }), 'a', pioche);
        expect(epuisee.manche).toBe(2);
        expect(epuisee.programmes).toEqual({ a: 'p01', b: 'p13' });
    });
});

describe('révéler son programme', () => {
    it('refuse un programme mal présenté ou incomplet', () => {
        const etat = etatDe();
        expect(refus(etat, 'a', { type: 'danser' })).toBe('coup_invalide');
        expect(refus(etat, 'a', { type: 'reveler' })).toBe('coup_invalide');
        expect(
            refus(etat, 'a', {
                type: 'reveler',
                combinaisons: [['3C-0', '3K-0', '3P-0']],
            }),
        ).toBe('coup_invalide');
        expect(
            refus(etat, 'a', {
                type: 'reveler',
                combinaisons: [
                    ['3C-0', '3K-0', '3P-0'],
                    ['9P-0', '8K-0', '8P-0'],
                ],
            }),
        ).toBe('coup_invalide');
        expect(
            refus(etat, 'a', {
                type: 'reveler',
                combinaisons: [
                    ['3C-0', '3K-0', '3P-0'],
                    ['3C-0', '8K-0', '8P-0'],
                ],
            }),
        ).toBe('coup_invalide');
        expect(
            refus(etat, 'a', {
                type: 'reveler',
                combinaisons: [
                    ['3C-0', '3K-0', '3P-0'],
                    ['8C-0', '8K-0', '13P-0'],
                ],
            }),
        ).toBe('programme_incomplet');
        expect(refus(revele(), 'a', DEUX_BRELANS)).toBe('coup_invalide');
    });

    it('étale les combinaisons et compte le programme', () => {
        const etat = revele();
        expect(etat.table).toHaveLength(2);
        expect(etat.reveles).toEqual(['a']);
        expect(etat.reussis).toEqual({ a: 1, b: 0 });
        expect(etat.mains.a).toHaveLength(8);
        expect(etat.phase).toBe('jeu');
        expect(jeu.vuePublique(etat)).toMatchObject({
            phase: 'jeu',
            tour: 'a',
            objectif: OBJECTIF_RAMI,
            defausse: c('4P'),
            pioche: 2,
            tailles: { a: 8, b: 5 },
            reveles: ['a'],
            programmes: { a: programmeDe('p01') },
            gagnant: null,
        });
        expect(jeu.vuePrivee(etat, 'b')).toEqual({
            main: etat.mains.b,
            programme: programmeDe('p13'),
        });
        expect(jeu.vuePrivee(etat, 'tele')).toEqual({
            main: [],
            programme: null,
        });
    });

    it('fait gagner dès le dernier programme réussi', () => {
        const etat = suite(
            etatDe({ reussis: { a: OBJECTIF_RAMI - 1, b: 2 } }),
            'a',
            DEUX_BRELANS,
        );
        expect(etat).toMatchObject({ phase: 'fini', gagnant: 'a' });
        expect(jeu.classement(etat)).toEqual(['a', 'b']);
        expect(jeu.attendus(etat)).toEqual([]);
        expect(jeu.vuePublique(etat)).toMatchObject({ tour: null });
        expect(jeu.classement({ ...etat, reussis: { a: 5, b: 5 } })).toEqual([
            'b',
            'a',
        ]);
    });

    it('termine la manche quand tout le monde a révélé', () => {
        const etat = suite(etatDe({ reveles: ['b'] }), 'a', DEUX_BRELANS);
        expect(etat.manche).toBe(2);
        expect(etat.reveles).toEqual([]);
        expect(etat.table).toEqual([]);
        expect(etat.programmes).toEqual({ a: 'p15', b: 'p14' });
        expect(etat.reserve).toEqual(['p16']);
        expect(etat.mains.a).toHaveLength(MAIN_RAMI);
        expect(etat.tour).toBe('a');
        expect(etat.phase).toBe('pioche');
    });

    it('termine la manche quand la main est vide', () => {
        const etat = suite(
            etatDe({
                mains: {
                    a: [c('3C'), c('3K'), c('3P'), c('8C'), c('8K'), c('8P')],
                    b: [c('9P')],
                },
            }),
            'a',
            DEUX_BRELANS,
        );
        expect(etat.manche).toBe(2);
        expect(etat.programmes).toEqual({ a: 'p14', b: 'p13' });
    });
});

describe('après avoir révélé', () => {
    it('réserve les poses à ceux qui ont révélé', () => {
        expect(
            refus(etatDe(), 'a', {
                type: 'grouper',
                cartes: ['13C-0', '13K-0', '13P-0'],
            }),
        ).toBe('programme_non_revele');
        const etat = revele();
        expect(refus(etat, 'a', { type: 'grouper', cartes: ['9P-0'] })).toBe(
            'coup_invalide',
        );
        expect(refus(etat, 'a', { type: 'grouper', cartes: [] })).toBe(
            'coup_invalide',
        );
        expect(
            refus(etat, 'a', { type: 'ajouter', cartes: ['2T-0'], cible: 9 }),
        ).toBe('coup_invalide');
        expect(
            refus(etat, 'a', {
                type: 'ajouter',
                cartes: ['2T-0'],
                cible: 'length',
            }),
        ).toBe('coup_invalide');
        expect(
            refus(etat, 'a', { type: 'ajouter', cartes: ['2T-0'], cible: '0' }),
        ).toBe('coup_invalide');
        expect(
            refus(etat, 'a', { type: 'grouper', cartes: ['13C-0', '13K-0'] }),
        ).toBe('combinaison_invalide');
    });

    it('pose un nouveau groupe de pareilles', () => {
        const etat = suite(revele(), 'a', {
            type: 'grouper',
            cartes: ['13C-0', '13K-0', '13P-0'],
        });
        expect(etat.table).toHaveLength(3);
        expect(etat.table[2]).toMatchObject({ genre: 'pareilles', de: 'a' });
        expect(etat.dernier?.action).toBe('groupe');
        expect(etat.mains.a).toHaveLength(5);
    });

    it('complète les combinaisons de la table', () => {
        const plus = suite(revele(), 'a', {
            type: 'ajouter',
            cartes: ['2T-0'],
            cible: 0,
        });
        expect(plus.table[0]?.poses).toHaveLength(4);
        expect(plus.table[1]?.poses).toHaveLength(3);
        expect(plus.dernier?.action).toBe('ajoute');
        const posee: Combinaison = {
            genre: 'suite',
            de: 'b',
            mixte: false,
            poses: composerSuite(
                [],
                [c('8C', 1), c('9C', 1), c('10C', 1)],
                false,
            ) as Pose[],
        };
        const avecSuite = { ...revele(), table: [posee] };
        const allongee = suite(avecSuite, 'a', {
            type: 'ajouter',
            cartes: ['7C-0', 'F-0a'],
            cible: 0,
            debut: 6,
        });
        expect(valeurs(allongee.table[0]?.poses ?? null)).toEqual([
            6, 7, 8, 9, 10,
        ]);
        expect(
            refus(avecSuite, 'a', {
                type: 'ajouter',
                cartes: ['13C-0'],
                cible: 0,
            }),
        ).toBe('combinaison_invalide');
    });

    it('termine la manche en posant sa dernière carte', () => {
        const depart = revele();
        const etat = suite(
            { ...depart, mains: { ...depart.mains, a: [c('2T')] } },
            'a',
            { type: 'ajouter', cartes: ['2T-0'], cible: 1 },
        );
        expect(etat.manche).toBe(2);
        expect(etat.programmes).toEqual({ a: 'p14', b: 'p13' });
    });
});

describe('jeter', () => {
    it('passe la main au joueur suivant', () => {
        expect(refus(etatDe(), 'a', { type: 'jeter', carte: '9P-0' })).toBe(
            'coup_invalide',
        );
        const etat = suite(etatDe(), 'a', { type: 'jeter', carte: '2T-0' });
        expect(etat).toMatchObject({ tour: 'b', phase: 'pioche' });
        expect(etat.defausse).toEqual([c('4P'), c('2T')]);
        expect(etat.dernier).toEqual({ joueur: 'a', action: 'jette' });
        const retour = suite({ ...etat, phase: 'jeu' }, 'b', {
            type: 'jeter',
            carte: '9P-0',
        });
        expect(retour.tour).toBe('a');
    });

    it('termine la manche avec la dernière carte', () => {
        const etat = suite(
            etatDe({ mains: { a: [c('9K')], b: [c('9P')] } }),
            'a',
            { type: 'jeter', carte: '9K-0' },
        );
        expect(etat.manche).toBe(2);
        expect(etat.programmes).toEqual({ a: 'p01', b: 'p13' });
    });
});

describe('soleils', () => {
    it('comptent comme un programme réussi et en donnent un autre', () => {
        const etat = suite(
            etatDe({ reveles: ['b'], reserve: ['soleil-1', 'p20', 'p21'] }),
            'a',
            DEUX_BRELANS,
        );
        expect(etat.reussis).toEqual({ a: 1, b: 1 });
        expect(etat.programmes).toEqual({ a: 'p21', b: 'p20' });
    });

    it('font gagner quand ils complètent le dernier programme', () => {
        const etat = suite(
            etatDe({
                reveles: ['b'],
                reussis: { a: 0, b: OBJECTIF_RAMI - 1 },
                reserve: ['soleil-2'],
            }),
            'a',
            DEUX_BRELANS,
        );
        expect(etat).toMatchObject({ phase: 'fini', gagnant: 'b' });
        expect(etat.reussis.b).toBe(OBJECTIF_RAMI);
        expect(etat.programmes.b).toBe('soleil-2');
        expect(etat.reserve.length).toBeGreaterThan(0);
    });
});

describe('coup automatique', () => {
    it('pioche, puis jette sa dernière carte', () => {
        expect(jeu.coupAutomatique?.(etatDe({ phase: 'pioche' }), 'a')).toEqual(
            { type: 'piocher', source: 'pioche' },
        );
        expect(jeu.coupAutomatique?.(etatDe(), 'a')).toEqual({
            type: 'jeter',
            carte: '2T-0',
        });
    });
});

describe('détails', () => {
    it('range côte à côte deux cartes identiques et montre une défausse vide', () => {
        const etat = suite(
            etatDe({
                phase: 'pioche',
                mains: { a: [c('9T', 1), c('5C')], b: [c('9P')] },
            }),
            'a',
            { type: 'piocher', source: 'pioche' },
        );
        expect(ids(etat.mains.a as CarteRami[])).toEqual([
            '5C-0',
            '9T-0',
            '9T-1',
        ]);
        expect(jeu.vuePublique({ ...etat, defausse: [] })).toMatchObject({
            defausse: null,
        });
    });
});

describe('paquets', () => {
    it('ajoute un troisième jeu de cartes à six joueurs', () => {
        expect(creerPaquetRami()).toHaveLength(108);
        expect(creerPaquetRami(3)).toHaveLength(162);
        const total = (joueurs: string[]) => {
            const etat = jeu.creer(joueurs, ALEA_FIXE) as EtatRami;
            return (
                etat.pioche.length +
                etat.defausse.length +
                Object.values(etat.mains).flat().length
            );
        };
        expect(total(['a', 'b', 'c', 'd', 'e'])).toBe(108);
        expect(total(['a', 'b', 'c', 'd', 'e', 'f'])).toBe(162);
    });
});
