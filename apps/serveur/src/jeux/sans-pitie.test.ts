import { describe, expect, it } from 'vitest';
import { type Alea, lireReglages } from './jeu.ts';
import {
    type CarteSP,
    type CouleurSP,
    type EtatSP,
    type Genre,
    LIMITE_DE_CARTES,
    MAIN_DE_DEPART,
    creerPaquetSP,
    estJouable,
    sansPitie as jeu,
    PRIME_PAR_ELIMINE,
    valeurDeCarte,
} from './sans-pitie.ts';

const ALEA_FIXE: Alea = { entier: () => 0 };

let compteur = 0;

function k(couleur: CouleurSP | null, genre: Genre, valeur = 0): CarteSP {
    compteur += 1;
    return { id: `c${String(compteur)}`, couleur, genre, valeur };
}

function etatDe(surcharge: Partial<EtatSP> = {}): EtatSP {
    return {
        regles: lireReglages(jeu.options, null),
        ordre: ['a', 'b', 'c'],
        actifs: ['a', 'b', 'c'],
        mains: { a: [], b: [], c: [] },
        pioche: [],
        defausse: [k('azur', 'nombre', 5)],
        couleur: 'azur',
        sens: 1,
        tour: 'a',
        penalite: 0,
        penaliteMin: 0,
        roulette: null,
        oubli: null,
        elimines: [],
        gagnant: null,
        ecartees: [],
        manche: 1,
        points: { a: 0, b: 0, c: 0 },
        dernier: null,
        ...surcharge,
    };
}

function suite(etat: EtatSP, joueur: string, coup: unknown): EtatSP {
    const tour = jeu.jouer(etat, joueur, coup, ALEA_FIXE);
    if ('erreur' in tour) {
        throw new Error(`Refus inattendu : ${tour.erreur}`);
    }
    return tour.etat as EtatSP;
}

function refus(etat: EtatSP, joueur: string, coup: unknown): string | null {
    const tour = jeu.jouer(etat, joueur, coup, ALEA_FIXE);
    return 'erreur' in tour ? tour.erreur : null;
}

const jouer = (carte: CarteSP, extra: object = {}) => ({
    type: 'jouer',
    carte: carte.id,
    ...extra,
});
const PIOCHER = { type: 'piocher' };
const reserve = () => [k('peche', 'nombre', 1), k('peche', 'nombre', 2)];

describe('paquet', () => {
    it('compte 168 cartes distinctes, dont 24 jokers sans couleur', () => {
        const paquet = creerPaquetSP();
        expect(paquet).toHaveLength(168);
        expect(new Set(paquet.map((carte) => carte.id)).size).toBe(168);
        expect(paquet.filter((carte) => carte.couleur === null)).toHaveLength(
            24,
        );
        expect(
            paquet.filter(
                (carte) =>
                    carte.couleur === 'menthe' && carte.genre === 'nombre',
            ),
        ).toHaveLength(20);
        expect(
            paquet.filter((carte) => carte.genre === 'joker10'),
        ).toHaveLength(4);
    });
});

describe('début de partie', () => {
    it('donne 7 cartes à chacun et retourne une carte nombre', () => {
        const etat = jeu.creer(['a', 'b', 'c'], ALEA_FIXE) as EtatSP;
        expect(Object.values(etat.mains).map((main) => main.length)).toEqual([
            MAIN_DE_DEPART,
            MAIN_DE_DEPART,
            MAIN_DE_DEPART,
        ]);
        expect(etat.defausse).toHaveLength(1);
        expect(etat.defausse[0]?.genre).toBe('nombre');
        expect(etat.couleur).toBe(etat.defausse[0]?.couleur);
        expect(etat.pioche).toHaveLength(168 - 3 * MAIN_DE_DEPART - 1);
        expect(jeu.attendus(etat)).toEqual(['a']);
        expect(jeu.classement(etat)).toBeNull();
    });
});

describe('carte jouable', () => {
    it('suit la couleur, le chiffre ou le symbole, et accepte tout joker', () => {
        const etat = etatDe();
        expect(estJouable(etat, k('azur', 'nombre', 9))).toBe(true);
        expect(estJouable(etat, k('peche', 'nombre', 5))).toBe(true);
        expect(estJouable(etat, k('peche', 'nombre', 6))).toBe(false);
        expect(estJouable(etat, k('peche', 'passe'))).toBe(false);
        expect(estJouable(etat, k(null, 'joker_roulette'))).toBe(true);
        const surPasse = etatDe({ defausse: [k('azur', 'passe')] });
        expect(estJouable(surPasse, k('peche', 'passe'))).toBe(true);
    });

    it("n'accepte sous une pénalité qu'une carte de pioche au moins aussi forte", () => {
        const etat = etatDe({ penalite: 4, penaliteMin: 4 });
        expect(estJouable(etat, k('azur', 'nombre', 5))).toBe(false);
        expect(estJouable(etat, k('azur', 'plus2', 2))).toBe(false);
        expect(estJouable(etat, k('peche', 'plus4', 4))).toBe(true);
        expect(estJouable(etat, k(null, 'joker10', 10))).toBe(true);
        expect(estJouable(etat, k(null, 'joker_roulette'))).toBe(false);
    });
});

describe('coups refusés', () => {
    it('refuse hors tour, hors main, injouable ou mal formé', () => {
        const sept = k('azur', 'nombre', 7);
        const joker = k(null, 'joker6', 6);
        const mauvaise = k('peche', 'nombre', 1);
        const etat = etatDe({
            mains: { a: [sept, joker, mauvaise], b: reserve(), c: reserve() },
        });
        expect(refus(etat, 'b', PIOCHER)).toBe('pas_ton_tour');
        expect(refus(etat, 'a', { type: 'tricher' })).toBe('coup_invalide');
        expect(refus(etat, 'a', { type: 'jouer', carte: 'inconnue' })).toBe(
            'coup_invalide',
        );
        expect(refus(etat, 'a', jouer(mauvaise))).toBe('coup_invalide');
        expect(refus(etat, 'a', jouer(joker))).toBe('coup_invalide');
        expect(refus(etat, 'a', jouer(joker, { couleur: 'rose' }))).toBe(
            'coup_invalide',
        );
        expect(refus(etat, 'a', jouer(sept))).toBe('coup_invalide');
        expect(refus(etat, 'a', jouer(sept, { cible: 'a' }))).toBe(
            'coup_invalide',
        );
        expect(refus(etat, 'a', jouer(sept, { cible: 'z' }))).toBe(
            'coup_invalide',
        );
        expect(refus(etat, 'a', PIOCHER)).toBe('coup_invalide');
    });
});

describe('cartes simples', () => {
    it('pose un chiffre, change la couleur et passe la main', () => {
        const cinq = k('peche', 'nombre', 5);
        const etat = suite(
            etatDe({ mains: { a: [cinq, ...reserve()], b: reserve(), c: [] } }),
            'a',
            jouer(cinq),
        );
        expect(etat.couleur).toBe('peche');
        expect(etat.defausse.at(-1)).toBe(cinq);
        expect(etat.mains.a).toHaveLength(2);
        expect(etat.tour).toBe('b');
        expect(etat.dernier).toEqual({
            joueur: 'a',
            action: 'joue',
            carte: cinq,
            nombre: 1,
        });
    });

    it('saute le joueur suivant avec une passe', () => {
        const passe = k('azur', 'passe');
        const mains = { a: [passe, ...reserve()], b: reserve(), c: reserve() };
        expect(suite(etatDe({ mains }), 'a', jouer(passe)).tour).toBe('c');
        const duel = etatDe({ ordre: ['a', 'b'], actifs: ['a', 'b'], mains });
        expect(suite(duel, 'a', jouer(passe)).tour).toBe('a');
    });

    it('inverse le sens, ce qui fait rejouer à deux', () => {
        const inverse = k('azur', 'inverse');
        const mains = {
            a: [inverse, ...reserve()],
            b: reserve(),
            c: reserve(),
        };
        const etat = suite(etatDe({ mains }), 'a', jouer(inverse));
        expect(etat.sens).toBe(-1);
        expect(etat.tour).toBe('c');
        const retour = suite(etatDe({ mains, sens: -1 }), 'a', jouer(inverse));
        expect(retour.sens).toBe(1);
        const duel = etatDe({ ordre: ['a', 'b'], actifs: ['a', 'b'], mains });
        expect(suite(duel, 'a', jouer(inverse)).tour).toBe('a');
    });

    it('fait rejouer avec un passe-tous', () => {
        const carte = k('azur', 'passe_tous');
        const etat = suite(
            etatDe({ mains: { a: [carte, ...reserve()], b: [], c: [] } }),
            'a',
            jouer(carte),
        );
        expect(etat.tour).toBe('a');
    });

    it('jette toutes les cartes de la couleur avec une défausse', () => {
        const defausse = k('azur', 'defausse');
        const garde = k('peche', 'nombre', 3);
        const etat = suite(
            etatDe({
                mains: {
                    a: [
                        defausse,
                        k('azur', 'nombre', 1),
                        k('azur', 'passe'),
                        garde,
                    ],
                    b: reserve(),
                    c: [],
                },
            }),
            'a',
            jouer(defausse),
        );
        expect(etat.mains.a).toEqual([garde]);
        expect(etat.defausse).toHaveLength(4);
        expect(etat.defausse.at(-1)).toBe(defausse);
        expect(etat.tour).toBe('b');
    });
});

describe('pénalités', () => {
    it("s'empilent tant qu'on répond par une carte au moins aussi forte", () => {
        const plus2 = k('azur', 'plus2', 2);
        const plus4 = k('peche', 'plus4', 4);
        const faible = k('azur', 'plus2', 2);
        const pioche = Array.from({ length: 8 }, () =>
            k('menthe', 'nombre', 8),
        );
        let etat = etatDe({
            mains: {
                a: [plus2, ...reserve()],
                b: [plus4, ...reserve()],
                c: [faible, ...reserve()],
            },
            pioche,
        });
        etat = suite(etat, 'a', jouer(plus2));
        expect(etat.penalite).toBe(2);
        etat = suite(etat, 'b', jouer(plus4));
        expect(etat.penalite).toBe(6);
        expect(etat.penaliteMin).toBe(4);
        expect(etat.couleur).toBe('peche');
        expect(refus(etat, 'c', jouer(faible))).toBe('coup_invalide');

        etat = suite(etat, 'c', PIOCHER);
        expect(etat.mains.c).toHaveLength(9);
        expect(etat.penalite).toBe(0);
        expect(etat.penaliteMin).toBe(0);
        expect(etat.tour).toBe('a');
        expect(etat.dernier).toMatchObject({ action: 'pioche', nombre: 6 });
    });

    it('viennent aussi des jokers, qui fixent la couleur', () => {
        const joker6 = k(null, 'joker6', 6);
        const joker10 = k(null, 'joker10', 10);
        let etat = etatDe({
            mains: {
                a: [joker6, ...reserve()],
                b: [joker10, ...reserve()],
                c: reserve(),
            },
        });
        etat = suite(etat, 'a', jouer(joker6, { couleur: 'lavande' }));
        expect(etat.couleur).toBe('lavande');
        expect(etat.penalite).toBe(6);
        etat = suite(etat, 'b', jouer(joker10, { couleur: 'menthe' }));
        expect(etat.penalite).toBe(16);
        expect(etat.couleur).toBe('menthe');
    });

    it('retourne le sens avec le joker inverse +4', () => {
        const joker = k(null, 'joker_inverse4', 4);
        const etat = suite(
            etatDe({ mains: { a: [joker, ...reserve()], b: [], c: [] } }),
            'a',
            jouer(joker, { couleur: 'peche' }),
        );
        expect(etat.sens).toBe(-1);
        expect(etat.penalite).toBe(4);
        expect(etat.tour).toBe('c');
    });
});

describe('mains qui voyagent', () => {
    it('échange sa main avec un joueur au choix sur un 7', () => {
        const sept = k('azur', 'nombre', 7);
        const mienne = reserve();
        const sienne = [k('menthe', 'nombre', 4)];
        const etat = suite(
            etatDe({
                mains: { a: [sept, ...mienne], b: reserve(), c: sienne },
            }),
            'a',
            jouer(sept, { cible: 'c' }),
        );
        expect(etat.mains.a).toEqual(sienne);
        expect(etat.mains.c).toEqual(mienne);
        expect(etat.tour).toBe('b');
    });

    it('fait tourner toutes les mains dans le sens du jeu sur un 0', () => {
        const zero = k('azur', 'nombre', 0);
        const deA = [k('menthe', 'nombre', 1)];
        const deB = [k('menthe', 'nombre', 2)];
        const deC = [k('menthe', 'nombre', 3)];
        const mains = { a: [zero, ...deA], b: deB, c: deC };
        const horaire = suite(etatDe({ mains }), 'a', jouer(zero));
        expect(horaire.mains).toEqual({ a: deC, b: deA, c: deB });
        const inverse = suite(etatDe({ mains, sens: -1 }), 'a', jouer(zero));
        expect(inverse.mains).toEqual({ a: deB, b: deC, c: deA });
        expect(inverse.tour).toBe('c');
    });
});

describe('roulette de couleur', () => {
    it('fait choisir une couleur au joueur suivant, qui pioche jusqu’à la trouver', () => {
        const roulette = k(null, 'joker_roulette');
        const visee = k('menthe', 'nombre', 4);
        let etat = etatDe({
            mains: { a: [roulette, ...reserve()], b: reserve(), c: reserve() },
            pioche: [
                k('azur', 'nombre', 1),
                k(null, 'joker6', 6),
                visee,
                k('peche', 'passe'),
            ],
        });
        etat = suite(etat, 'a', jouer(roulette));
        expect(etat.roulette).toBe('b');
        expect(etat.couleur).toBe('azur');
        expect(jeu.attendus(etat)).toEqual(['b']);
        expect(jeu.vuePrivee(etat, 'b')).toMatchObject({ jouables: [] });

        expect(refus(etat, 'a', PIOCHER)).toBe('pas_ton_tour');
        expect(refus(etat, 'b', PIOCHER)).toBe('coup_invalide');
        expect(refus(etat, 'b', { type: 'couleur', couleur: 'rose' })).toBe(
            'coup_invalide',
        );

        etat = suite(etat, 'b', { type: 'couleur', couleur: 'menthe' });
        expect(etat.roulette).toBeNull();
        expect(etat.couleur).toBe('menthe');
        expect(etat.mains.b).toHaveLength(5);
        expect(etat.mains.b).toContain(visee);
        expect(etat.pioche).toHaveLength(1);
        expect(etat.tour).toBe('c');
        expect(etat.dernier).toMatchObject({ action: 'roulette', nombre: 3 });
    });
});

describe('piocher', () => {
    it('pioche jusqu’à une carte jouable, puis laisse jouer', () => {
        const jouable = k('azur', 'nombre', 2);
        const etat = suite(
            etatDe({
                mains: { a: reserve(), b: [], c: [] },
                pioche: [k('menthe', 'nombre', 9), jouable, k('azur', 'passe')],
            }),
            'a',
            PIOCHER,
        );
        expect(etat.mains.a).toHaveLength(4);
        expect(etat.tour).toBe('a');
        expect(jeu.vuePrivee(etat, 'a')).toMatchObject({
            jouables: [jouable.id],
        });
    });

    it('remélange la défausse quand la pioche est vide', () => {
        const dessus = k('azur', 'nombre', 5);
        const ancienne = k('azur', 'nombre', 8);
        const etat = suite(
            etatDe({
                mains: { a: reserve(), b: [], c: [] },
                pioche: [],
                defausse: [k('menthe', 'nombre', 9), ancienne, dessus],
            }),
            'a',
            PIOCHER,
        );
        expect(etat.defausse).toEqual([dessus]);
        expect(etat.mains.a).toContain(ancienne);
        expect(etat.tour).toBe('a');
    });

    it('passe la main si plus aucune carte ne peut être piochée', () => {
        const etat = suite(
            etatDe({
                mains: { a: reserve(), b: [], c: [] },
                pioche: [k('menthe', 'nombre', 9)],
            }),
            'a',
            PIOCHER,
        );
        expect(etat.mains.a).toHaveLength(3);
        expect(etat.tour).toBe('b');
    });
});

describe('sans pitié : élimination à 25 cartes', () => {
    const grosseMain = () =>
        Array.from({ length: LIMITE_DE_CARTES - 1 }, () =>
            k('peche', 'nombre', 1),
        );

    it('élimine sous une pénalité et met la main de côté', () => {
        const etat = suite(
            etatDe({
                mains: { a: grosseMain(), b: reserve(), c: reserve() },
                pioche: [k('menthe', 'nombre', 1), k('menthe', 'nombre', 2)],
                penalite: 2,
                penaliteMin: 2,
            }),
            'a',
            PIOCHER,
        );
        expect(etat.actifs).toEqual(['b', 'c']);
        expect(etat.elimines).toEqual(['a']);
        expect(etat.mains.a).toEqual([]);
        expect(etat.pioche).toHaveLength(0);
        expect(etat.ecartees).toHaveLength(LIMITE_DE_CARTES + 1);
        expect(etat.tour).toBe('b');
        expect(etat.gagnant).toBeNull();
        expect(etat.dernier).toMatchObject({ action: 'elimine', nombre: 26 });
    });

    it('élimine aussi en cherchant une carte jouable ou à la roulette', () => {
        const enCherchant = suite(
            etatDe({
                mains: { a: grosseMain(), b: reserve(), c: reserve() },
                pioche: [k('azur', 'nombre', 1)],
            }),
            'a',
            PIOCHER,
        );
        expect(enCherchant.elimines).toEqual(['a']);
        expect(enCherchant.tour).toBe('b');

        const aLaRoulette = suite(
            etatDe({
                mains: { a: reserve(), b: grosseMain(), c: reserve() },
                pioche: [k('menthe', 'nombre', 1)],
                roulette: 'b',
                tour: 'b',
            }),
            'b',
            { type: 'couleur', couleur: 'menthe' },
        );
        expect(aLaRoulette.elimines).toEqual(['b']);
        expect(aLaRoulette.tour).toBe('c');
    });

    it('donne la victoire au dernier joueur en lice', () => {
        const etat = suite(
            etatDe({
                actifs: ['a', 'c'],
                elimines: ['b'],
                mains: { a: grosseMain(), b: [], c: reserve() },
                pioche: [k('menthe', 'nombre', 1), k('menthe', 'nombre', 2)],
                penalite: 2,
                penaliteMin: 2,
            }),
            'a',
            PIOCHER,
        );
        expect(etat.gagnant).toBe('c');
        expect(jeu.classement(etat)).toEqual(['c', 'a', 'b']);
        expect(jeu.attendus(etat)).toEqual([]);
        expect(refus(etat, 'c', PIOCHER)).toBe('partie_terminee');
    });
});

describe('fin de partie', () => {
    it('gagne en posant sa dernière carte, même un 7 ou une défausse', () => {
        const sept = k('azur', 'nombre', 7);
        const parSept = suite(
            etatDe({
                ordre: ['a', 'b', 'c', 'd'],
                points: { a: 0, b: 0, c: 0, d: 0 },
                mains: {
                    a: [sept],
                    b: reserve(),
                    c: [k('peche', 'passe')],
                    d: [],
                },
                elimines: ['d'],
            }),
            'a',
            jouer(sept),
        );
        expect(parSept.gagnant).toBe('a');
        expect(jeu.classement(parSept)).toEqual(['a', 'c', 'b', 'd']);
        expect(parSept.points).toEqual({
            a: valeurDesMains(parSept, ['b', 'c']) + PRIME_PAR_ELIMINE,
            b: 0,
            c: 0,
            d: 0,
        });
        expect(parSept.points.a).toBeGreaterThan(PRIME_PAR_ELIMINE + 20);
        expect(jeu.bilan(parSept).lignes).toMatchObject({
            a: { points: parSept.points.a },
            d: { points: 0, texte: '0 pt' },
        });

        const defausse = k('azur', 'defausse');
        const parDefausse = suite(
            etatDe({
                mains: {
                    a: [defausse, k('azur', 'nombre', 2)],
                    b: reserve(),
                    c: [],
                },
            }),
            'a',
            jouer(defausse),
        );
        expect(parDefausse.gagnant).toBe('a');
    });
});

describe('annonce de la dernière carte', () => {
    const denoncer = (cible: string) => ({ type: 'denoncer', cible });
    const avantDerniere = (surcharge: Partial<EtatSP> = {}) => {
        const carte = k('azur', 'nombre', 3);
        const etat = etatDe({
            mains: {
                a: [carte, k('peche', 'nombre', 9)],
                b: reserve(),
                c: reserve(),
            },
            pioche: [
                k('menthe', 'nombre', 1),
                k('menthe', 'nombre', 2),
                k('menthe', 'nombre', 3),
            ],
            ...surcharge,
        });
        return { carte, etat };
    };

    it('retient l’oubli de celui qui tombe à une carte sans l’annoncer', () => {
        const { carte, etat } = avantDerniere();
        const oublie = suite(etat, 'a', jouer(carte));
        expect(oublie.oubli).toBe('a');
        expect(jeu.vuePublique(oublie)).not.toHaveProperty('oubli');
        expect(jeu.vuePrivee(oublie, 'b')).not.toHaveProperty('oubli');
        expect(suite(etat, 'a', jouer(carte, { annonce: true })).oubli).toBe(
            null,
        );
        expect(suite(etat, 'a', jouer(carte, { annonce: 'oui' })).oubli).toBe(
            'a',
        );

        const trois = k('azur', 'nombre', 3);
        const large = etatDe({
            mains: { a: [trois, ...reserve()], b: reserve(), c: reserve() },
        });
        expect(suite(large, 'a', jouer(trois)).oubli).toBeNull();
    });

    it('compte la main tenue après une défausse ou un échange', () => {
        const defausse = k('azur', 'defausse');
        const parDefausse = suite(
            etatDe({
                mains: {
                    a: [
                        defausse,
                        k('azur', 'nombre', 1),
                        k('peche', 'nombre', 2),
                    ],
                    b: reserve(),
                    c: reserve(),
                },
            }),
            'a',
            jouer(defausse),
        );
        expect(parDefausse.oubli).toBe('a');

        const sept = k('azur', 'nombre', 7);
        const parEchange = suite(
            etatDe({
                mains: {
                    a: [sept, k('peche', 'nombre', 2)],
                    b: reserve(),
                    c: reserve(),
                },
            }),
            'a',
            jouer(sept, { cible: 'b' }),
        );
        expect(parEchange.oubli).toBeNull();
    });

    it('fait piocher 2 cartes au joueur dénoncé, même hors tour', () => {
        const { carte, etat } = avantDerniere();
        const oublie = suite(etat, 'a', jouer(carte));
        expect(oublie.tour).toBe('b');
        const puni = suite(oublie, 'c', denoncer('a'));
        expect(puni.mains.a).toHaveLength(3);
        expect(puni.pioche).toHaveLength(1);
        expect(puni.oubli).toBeNull();
        expect(puni.tour).toBe('b');
        expect(puni.dernier).toEqual({
            joueur: 'a',
            action: 'oubli',
            carte: null,
            nombre: 2,
        });
        expect(refus(puni, 'c', denoncer('a'))).toBe('coup_invalide');
    });

    it('refuse une dénonciation sans oubli, de soi-même ou d’un éliminé', () => {
        const { carte, etat } = avantDerniere();
        expect(refus(etat, 'b', denoncer('a'))).toBe('coup_invalide');
        const oublie = suite(etat, 'a', jouer(carte));
        expect(refus(oublie, 'a', denoncer('a'))).toBe('coup_invalide');
        expect(refus(oublie, 'b', denoncer('c'))).toBe('coup_invalide');
        expect(refus(oublie, 'b', { type: 'denoncer' })).toBe('coup_invalide');
        expect(refus(oublie, 'z', denoncer('a'))).toBe('coup_invalide');
        expect(
            refus({ ...oublie, actifs: ['a', 'b'] }, 'c', denoncer('a')),
        ).toBe('coup_invalide');
        expect(refus({ ...oublie, gagnant: 'b' }, 'c', denoncer('a'))).toBe(
            'partie_terminee',
        );
    });

    it('efface l’oubli dès que le coup suivant est joué', () => {
        const { carte, etat } = avantDerniere();
        const oublie = suite(etat, 'a', jouer(carte));
        expect(refus(oublie, 'c', PIOCHER)).toBe('pas_ton_tour');
        const apres = suite(oublie, 'b', PIOCHER);
        expect(apres.oubli).toBeNull();
        expect(refus(apres, 'c', denoncer('a'))).toBe('coup_invalide');

        const roulette = k(null, 'joker_roulette');
        const enRoulette = suite(
            etatDe({
                mains: {
                    a: [roulette, k('peche', 'nombre', 9)],
                    b: reserve(),
                    c: reserve(),
                },
                pioche: [k('menthe', 'nombre', 1), k('menthe', 'nombre', 2)],
            }),
            'a',
            jouer(roulette),
        );
        expect(enRoulette.oubli).toBe('a');
        expect(suite(enRoulette, 'c', denoncer('a')).mains.a).toHaveLength(3);
        expect(
            suite(enRoulette, 'b', { type: 'couleur', couleur: 'menthe' })
                .oubli,
        ).toBeNull();
    });

    it('remélange la défausse si la pioche manque', () => {
        const dessus = k('azur', 'nombre', 5);
        const { carte, etat } = avantDerniere({
            pioche: [k('menthe', 'nombre', 1)],
            defausse: [k('menthe', 'nombre', 8), dessus],
        });
        const puni = suite(suite(etat, 'a', jouer(carte)), 'b', denoncer('a'));
        expect(puni.mains.a).toHaveLength(3);
        expect(puni.defausse).toEqual([carte]);
        expect(puni.pioche).toHaveLength(1);
    });

    it('élimine le joueur dénoncé qui atteint la limite et passe son tour', () => {
        const passeTous = k('azur', 'passe_tous');
        const etat = etatDe({
            regles: { main: 7, limite: 3 },
            mains: {
                a: [passeTous, k('peche', 'nombre', 9)],
                b: reserve(),
                c: reserve(),
            },
            pioche: [k('menthe', 'nombre', 1), k('menthe', 'nombre', 2)],
        });
        const oublie = suite(etat, 'a', jouer(passeTous));
        expect(oublie.tour).toBe('a');
        expect(oublie.oubli).toBe('a');
        const puni = suite(oublie, 'b', denoncer('a'));
        expect(puni.elimines).toEqual(['a']);
        expect(puni.tour).toBe('b');
        expect(puni.oubli).toBeNull();
        expect(puni.dernier).toMatchObject({ action: 'elimine', nombre: 3 });
    });
});

describe('vues', () => {
    it('montre la table à tous et la main à son joueur', () => {
        const jouable = k('azur', 'nombre', 1);
        const autre = k('peche', 'nombre', 2);
        const etat = etatDe({
            mains: { a: [jouable, autre], b: reserve(), c: [] },
            pioche: reserve(),
        });
        expect(jeu.vuePublique(etat)).toEqual({
            sommet: etat.defausse[0],
            couleur: 'azur',
            sens: 1,
            tour: 'a',
            penalite: 0,
            roulette: null,
            pioche: 2,
            tailles: { a: 2, b: 2, c: 0 },
            elimines: [],
            limite: LIMITE_DE_CARTES,
            manche: 1,
            manches: 1,
            points: { a: 0, b: 0, c: 0 },
            gagnant: null,
            rangs: null,
            dernier: null,
        });
        expect(jeu.vuePrivee(etat, 'a')).toEqual({
            main: [jouable, autre],
            jouables: [jouable.id],
        });
        expect(jeu.vuePrivee(etat, 'b')).toMatchObject({ jouables: [] });
        expect(jeu.vuePrivee(etat, 'inconnu')).toEqual({
            main: [],
            jouables: [],
        });
    });
});

describe('coup automatique', () => {
    it('joue la première carte jouable, avec sa couleur la plus fréquente', () => {
        const joker = k(null, 'joker6', 6);
        const etat = etatDe({
            mains: {
                a: [k('peche', 'nombre', 1), joker, k('peche', 'nombre', 2)],
                b: reserve(),
                c: [],
            },
        });
        expect(jeu.coupAutomatique?.(etat, 'a')).toEqual({
            type: 'jouer',
            carte: joker.id,
            couleur: 'peche',
            cible: 'b',
            annonce: true,
        });
    });

    it('pioche sous une pénalité ou sans carte jouable, et choisit à la roulette', () => {
        const mains = { a: reserve(), b: reserve(), c: [] };
        expect(jeu.coupAutomatique?.(etatDe({ mains }), 'a')).toEqual(PIOCHER);
        expect(
            jeu.coupAutomatique?.(
                etatDe({
                    mains: { ...mains, a: [k(null, 'joker10', 10)] },
                    penalite: 2,
                    penaliteMin: 2,
                }),
                'a',
            ),
        ).toEqual(PIOCHER);
        expect(
            jeu.coupAutomatique?.(etatDe({ mains, roulette: 'b' }), 'b'),
        ).toEqual({ type: 'couleur', couleur: 'peche' });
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
        const reglages = { main: 5, limite: 15 };
        const etat = jeu.creer(
            ['a', 'b', 'c', 'd', 'e'].slice(0, jeu.joueursMin),
            { entier: () => 0 },
            reglages,
        ) as { regles: unknown };
        expect(etat.regles).toEqual(reglages);
    });
});

describe('manches', () => {
    const TROIS = { ...lireReglages(jeu.options, null), manches: 3 };
    const derniere = k('azur', 'nombre', 4);
    const avantLaFin = (surcharge: Partial<EtatSP> = {}) =>
        etatDe({
            regles: TROIS,
            mains: { a: [derniere], b: reserve(), c: [k('peche', 'passe')] },
            ...surcharge,
        });

    it('attend un joueur pour lancer la manche suivante', () => {
        const fin = suite(avantLaFin(), 'a', jouer(derniere));
        expect(fin.gagnant).toBe('a');
        const butin = valeurDesMains(fin, ['b', 'c']);
        expect(fin.points).toEqual({ a: butin, c: 0, b: 0 });
        expect(jeu.classement(fin)).toBeNull();
        expect(jeu.attendus(fin)).toEqual(['a', 'b', 'c']);
        expect(jeu.coupAutomatique?.(fin, 'b')).toBeNull();
        expect(jeu.vuePublique(fin)).toMatchObject({
            manche: 1,
            manches: 3,
            gagnant: 'a',
            rangs: ['a', 'c', 'b'],
        });
        expect(refus(fin, 'b', { type: 'piocher' })).toBe('coup_invalide');

        const suivante = suite(fin, 'c', { type: 'suite' });
        expect(suivante).toMatchObject({
            manche: 2,
            gagnant: null,
            tour: 'a',
            points: { a: butin, c: 0, b: 0 },
            elimines: [],
            actifs: ['a', 'b', 'c'],
        });
        expect(suivante.mains.b).toHaveLength(7);
        expect(jeu.attendus(suivante)).toEqual(['a']);
    });

    it('classe au total des points après la dernière manche', () => {
        const fin = suite(
            avantLaFin({ manche: 3, points: { a: 0, b: 400, c: 200 } }),
            'a',
            jouer(derniere),
        );
        expect(fin.points).toEqual({
            a: valeurDesMains(fin, ['b', 'c']),
            b: 400,
            c: 200,
        });
        expect(jeu.classement(fin)).toEqual(['b', 'c', 'a']);
        expect(jeu.attendus(fin)).toEqual([]);
        expect(refus(fin, 'a', { type: 'suite' })).toBe('partie_terminee');
        const egalite = suite(
            avantLaFin({
                manche: 3,
                points: {
                    a: 0,
                    b: valeurDesMains(avantLaFin(), ['b', 'c']),
                    c: 0,
                },
            }),
            'a',
            jouer(derniere),
        );
        expect(egalite.points.a).toBe(egalite.points.b);
        expect(jeu.classement(egalite)).toEqual(['a', 'b', 'c']);
    });
});

describe('Inverse +4 à deux joueurs', () => {
    it('retombe sur celui qui la pose', () => {
        const joker = k(null, 'joker_inverse4');
        const etat = suite(
            etatDe({
                ordre: ['a', 'b'],
                actifs: ['a', 'b'],
                points: { a: 0, b: 0 },
                mains: { a: [joker, ...reserve()], b: reserve() },
            }),
            'a',
            { type: 'jouer', carte: joker.id, couleur: 'menthe' },
        );
        expect(etat).toMatchObject({ tour: 'a', penalite: 4, sens: -1 });
    });
});

function valeurDesMains(etat: EtatSP, joueurs: string[]): number {
    return joueurs
        .flatMap((joueur) => etat.mains[joueur] ?? [])
        .reduce((somme, carte) => somme + valeurDeCarte(carte), 0);
}

describe('pointage officiel et cartes écartées', () => {
    it('compte les chiffres à leur valeur, 20 pour une action, 50 pour un joker', () => {
        expect(valeurDeCarte(k('azur', 'nombre', 7))).toBe(7);
        expect(valeurDeCarte(k('azur', 'passe'))).toBe(20);
        expect(valeurDeCarte(k(null, 'joker10', 10))).toBe(50);
    });

    it('remet en jeu les mains écartées au prochain remélange', () => {
        const ecartee = k('menthe', 'nombre', 3);
        const dessus = k('azur', 'nombre', 5);
        const etat = suite(
            etatDe({
                mains: { a: [k('peche', 'nombre', 9)], b: [], c: [] },
                pioche: [],
                defausse: [dessus],
                ecartees: [ecartee],
            }),
            'a',
            PIOCHER,
        );
        expect(etat.ecartees).toEqual([]);
        expect(etat.mains.a).toContain(ecartee);
        expect(etat.defausse).toEqual([dessus]);
    });
});
