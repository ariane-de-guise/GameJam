import { describe, expect, it } from 'vitest';
import {
    ARETES,
    type EtatHavre,
    HEXES,
    JETONS,
    type Main,
    PIOCHE,
    PORTS,
    SOMMETS,
    TERRAINS,
    TYPES_PORTS,
    coloniesPossibles,
    havre as jeu,
    plusLongueRoute,
    points,
    routesPossibles,
    taux,
    victimes,
} from './havre.ts';
import { type Alea, lireReglages } from './jeu.ts';

function alea(...valeurs: number[]): Alea {
    const file = [...valeurs];
    return { entier: () => file.shift() ?? 0 };
}

const des = (a: number, b: number) => alea(a - 1, b - 1);

const main = (partielle: Partial<Main> = {}): Main => ({
    bois: 0,
    argile: 0,
    laine: 0,
    ble: 0,
    minerai: 0,
    ...partielle,
});

const RICHE = main({ bois: 5, argile: 5, laine: 5, ble: 5, minerai: 5 });
const hex = (rang: number) => HEXES[rang]?.sommets as number[];
const voisins = (sommet: number) => SOMMETS[sommet]?.voisins as number[];

function arete(a: number, b: number): number {
    return ARETES.findIndex(
        ([c, d]) => (a === c && b === d) || (a === d && b === c),
    );
}

function chaine(depart: number, longueur: number, interdits: number[] = []) {
    const explorer = (chemin: number[]): number[] | null => {
        if (chemin.length === longueur + 1) {
            return chemin;
        }
        for (const suivant of voisins(chemin.at(-1) as number)) {
            if (!chemin.includes(suivant) && !interdits.includes(suivant)) {
                const trouve = explorer([...chemin, suivant]);
                if (trouve) {
                    return trouve;
                }
            }
        }
        return null;
    };
    return explorer([depart]) as number[];
}

const routesSur = (joueur: string, sommets: number[]) =>
    Object.fromEntries(
        sommets
            .slice(1)
            .map((sommet, rang) => [
                arete(sommets[rang] as number, sommet),
                joueur,
            ]),
    );

function etatDe(surcharge: Partial<EtatHavre> = {}): EtatHavre {
    return {
        regles: lireReglages(jeu.options, null),
        ordre: ['a', 'b', 'c'],
        terrains: TERRAINS,
        numeros: [...JETONS, 0],
        ports: TYPES_PORTS,
        voleur: 18,
        batiments: {},
        villes: [],
        routes: {},
        mains: { a: main(), b: main(), c: main() },
        banque: main({ bois: 19, argile: 19, laine: 19, ble: 19, minerai: 19 }),
        cartes: { a: [], b: [], c: [] },
        nouvelles: [],
        pioche: PIOCHE,
        chevaliers: { a: 0, b: 0, c: 0 },
        armee: null,
        routeLongue: null,
        tour: 'a',
        phase: 'actions',
        retour: 'actions',
        des: [0, 0],
        fondation: { etape: 6, colonie: null },
        aDefausser: {},
        carteJouee: false,
        routesGratuites: 0,
        offre: null,
        journal: [],
        gagnant: null,
        ...surcharge,
    };
}

function suite(
    etat: EtatHavre,
    joueur: string,
    coup: unknown,
    hasard: Alea = alea(),
): EtatHavre {
    const tour = jeu.jouer(etat, joueur, coup, hasard);
    if ('erreur' in tour) {
        throw new Error(`Refus inattendu : ${tour.erreur}`);
    }
    return tour.etat as EtatHavre;
}

function refus(etat: EtatHavre, joueur: string, coup: unknown): string {
    const tour = jeu.jouer(etat, joueur, coup, alea());
    return 'erreur' in tour ? tour.erreur : 'accepté';
}

const CH = chaine(hex(18)[0] as number, 6);
const AILLEURS = SOMMETS.map((_, sommet) => sommet)
    .filter((sommet) => !CH.includes(sommet))
    .slice(0, 4);

describe('le plateau', () => {
    it('compte 19 terrains, 54 intersections et 72 chemins', () => {
        expect(HEXES).toHaveLength(19);
        expect(SOMMETS).toHaveLength(54);
        expect(ARETES).toHaveLength(72);
        expect(
            SOMMETS.every(
                (sommet) =>
                    [2, 3].includes(sommet.voisins.length) &&
                    sommet.aretes.length === sommet.voisins.length &&
                    sommet.hexes.length >= 1,
            ),
        ).toBe(true);
    });

    it('a 9 ports sur la côte, sans intersection commune', () => {
        const sommets = PORTS.flatMap((port) => ARETES[port] as number[]);
        expect(PORTS).toHaveLength(9);
        expect(new Set(sommets).size).toBe(18);
        expect(
            sommets.every((sommet) => (SOMMETS[sommet]?.hexes.length ?? 3) < 3),
        ).toBe(true);
    });
});

describe('les jetons', () => {
    it('ne mettent jamais un 6 à côté d’un 8, où que soit le désert', () => {
        const voisins = (a: number, b: number) =>
            hex(a).filter((sommet) => hex(b).includes(sommet)).length === 2;
        const fautifs = HEXES.flatMap((_, desert) => {
            const jetons = [...JETONS];
            const numeros = HEXES.map((__, rang) =>
                rang === desert ? 0 : (jetons.shift() as number),
            );
            const rouges = numeros.flatMap((numero, rang) =>
                numero === 6 || numero === 8 ? [rang] : [],
            );
            return rouges.flatMap((a) =>
                rouges.filter((b) => b > a && voisins(a, b)),
            );
        });
        expect(fautifs).toEqual([]);
    });
});

describe('la mise en place', () => {
    const neuf = () => jeu.creer(['a', 'b', 'c'], alea()) as EtatHavre;

    it('mélange les terrains et pose les jetons en spirale', () => {
        const etat = neuf();
        expect([...etat.terrains].sort()).toEqual([...TERRAINS].sort());
        expect(etat.numeros.filter((numero) => numero > 0)).toEqual(JETONS);
        expect(etat.numeros[etat.terrains.indexOf('desert')]).toBe(0);
        expect(etat.voleur).toBe(etat.terrains.indexOf('desert'));
        expect([...etat.ports].sort()).toEqual([...TYPES_PORTS].sort());
        expect(etat.pioche).toHaveLength(25);
        expect(etat.phase).toBe('fondation');
        expect(jeu.attendus(etat)).toEqual(['a']);
        expect(jeu.classement(etat)).toBeNull();
        expect([jeu.joueursMin, jeu.joueursMax]).toEqual([3, 4]);
    });

    it('fait fonder deux colonies à chacun, en serpent', () => {
        let etat = neuf();
        const tours: string[] = [];
        const secondes: Record<string, number> = {};
        for (let coup = 0; coup < 12; coup++) {
            tours.push(etat.tour);
            const choix = jeu.coupAutomatique?.(etat, etat.tour) as {
                sommet?: number;
            };
            if (coup >= 6 && choix.sommet !== undefined) {
                secondes[etat.tour] = choix.sommet;
            }
            etat = suite(etat, etat.tour, choix);
        }
        expect(tours.join('')).toBe('aabbccccbbaa');
        expect(etat.phase).toBe('lancer');
        expect(etat.tour).toBe('a');
        expect(Object.values(etat.batiments).sort().join('')).toBe('aabbcc');
        expect(Object.values(etat.routes).sort().join('')).toBe('aabbcc');
        for (const joueur of etat.ordre) {
            const voisines = (
                SOMMETS[secondes[joueur] as number]?.hexes as number[]
            ).filter((rang) => etat.terrains[rang] !== 'desert');
            const cartes = Object.values(etat.mains[joueur] as Main);
            expect(cartes.reduce((a, b) => a + b, 0)).toBe(voisines.length);
        }
    });

    it('donne une ressource par terrain voisin, sauf le désert', () => {
        const centre = hex(18)[0] as number;
        const etat = suite(
            etatDe({
                phase: 'fondation',
                fondation: { etape: 3, colonie: null },
            }),
            'a',
            { type: 'colonie', sommet: centre },
        );
        const cartes = Object.values(etat.mains.a as Main);
        expect(cartes.reduce((a, b) => a + b, 0)).toBe(2);
        expect(etat.fondation).toEqual({ etape: 3, colonie: centre });
    });

    it('impose la distance entre colonies et la route attenante', () => {
        const fondation = etatDe({
            phase: 'fondation',
            fondation: { etape: 0, colonie: null },
            batiments: { [CH[0] as number]: 'b' },
        });
        const colonie = (sommet: unknown) =>
            refus(fondation, 'a', { type: 'colonie', sommet });
        expect(colonie(CH[0])).toBe('emplacement_invalide');
        expect(colonie(CH[1])).toBe('emplacement_invalide');
        expect(colonie(99)).toBe('emplacement_invalide');
        expect(refus(fondation, 'a', { type: 'route', arete: 0 })).toBe(
            'coup_invalide',
        );
        expect(refus(fondation, 'b', { type: 'colonie', sommet: 0 })).toBe(
            'pas_ton_tour',
        );
        expect(coloniesPossibles(fondation, 'a')).not.toContain(CH[1]);
        expect(coloniesPossibles(fondation, 'a')).toContain(CH[2]);

        const posee = suite(fondation, 'a', { type: 'colonie', sommet: CH[2] });
        expect(posee.mains.a).toEqual(main());
        expect(refus(posee, 'a', { type: 'colonie', sommet: CH[4] })).toBe(
            'coup_invalide',
        );
        expect(
            refus(posee, 'a', {
                type: 'route',
                arete: arete(CH[4] as number, CH[5] as number),
            }),
        ).toBe('emplacement_invalide');
        expect(routesPossibles(posee, 'a')).toHaveLength(3);
        expect(jeu.vuePrivee(posee, 'a')).toMatchObject({
            coups: { colonies: [], routes: routesPossibles(posee, 'a') },
        });
        expect(jeu.vuePrivee(fondation, 'a')).toMatchObject({
            coups: { routes: [], colonies: coloniesPossibles(fondation, 'a') },
        });
        const tracee = suite(posee, 'a', {
            type: 'route',
            arete: arete(CH[2] as number, CH[3] as number),
        });
        expect(tracee.tour).toBe('b');
        expect(tracee.fondation).toEqual({ etape: 1, colonie: null });
    });
});

describe('le lancer et la production', () => {
    const avant = (surcharge: Partial<EtatHavre> = {}) =>
        etatDe({
            phase: 'lancer',
            batiments: {
                [hex(0)[0] as number]: 'a',
                [hex(0)[2] as number]: 'b',
            },
            villes: [hex(0)[2] as number],
            ...surcharge,
        });
    const lance = (etat: EtatHavre, a: number, b: number) =>
        suite(etat, 'a', { type: 'lancer' }, des(a, b));

    it('donne une ressource par colonie et deux par ville', () => {
        const etat = lance(avant(), 2, 3);
        expect(etat.mains.a).toEqual(main({ bois: 1 }));
        expect(etat.mains.b).toEqual(main({ bois: 2 }));
        expect(etat.banque.bois).toBe(16);
        expect(etat.phase).toBe('actions');
        expect(etat.des).toEqual([2, 3]);
        expect(etat.journal).toEqual([
            { type: 'des', joueur: 'a', des: [2, 3] },
        ]);
    });

    it('ne produit rien sous le voleur', () => {
        const etat = lance(avant({ voleur: 0 }), 2, 3);
        expect(etat.mains.a).toEqual(main());
        expect(etat.banque.bois).toBe(19);
    });

    it('ne donne rien si la banque ne peut servir tout le monde', () => {
        const juste = main({ bois: 2 });
        const etat = lance(avant({ banque: juste }), 2, 3);
        expect(etat.mains.a).toEqual(main());
        expect(etat.mains.b).toEqual(main());
        const seul = lance(
            avant({
                banque: main({ bois: 1 }),
                batiments: { [hex(0)[2] as number]: 'b' },
            }),
            2,
            3,
        );
        expect(seul.mains.b).toEqual(main({ bois: 1 }));
        expect(seul.banque.bois).toBe(0);
    });

    it('refuse les autres coups avant le lancer', () => {
        expect(refus(avant(), 'a', { type: 'finir' })).toBe('coup_invalide');
        expect(refus(avant(), 'b', { type: 'lancer' })).toBe('pas_ton_tour');
        expect(refus(avant({ phase: 'fini' }), 'a', { type: 'lancer' })).toBe(
            'partie_terminee',
        );
    });

    it('sur un 7, passe au voleur si personne n’a plus de 7 cartes', () => {
        const etat = lance(
            avant({ mains: { a: main({ bois: 7 }), b: main(), c: main() } }),
            3,
            4,
        );
        expect(etat.phase).toBe('voleur');
        expect(etat.aDefausser).toEqual({});
        expect(etat.mains.a).toEqual(main({ bois: 7 }));
    });

    it('sur un 7, fait défausser la moitié des mains de plus de 7 cartes', () => {
        const mains = {
            a: main({ bois: 8 }),
            b: main({ laine: 5, ble: 4 }),
            c: main({ bois: 7 }),
        };
        let etat = lance(avant({ mains }), 3, 4);
        expect(etat.phase).toBe('defausse');
        expect(etat.aDefausser).toEqual({ a: 4, b: 4 });
        expect(jeu.attendus(etat)).toEqual(['a', 'b']);
        const jette = (joueur: string, cartes: unknown, type = 'defausser') =>
            refus(etat, joueur, { type, cartes });
        expect(jette('c', main({ bois: 3 }))).toBe('pas_ton_tour');
        expect(jette('a', main({ bois: 3 }))).toBe('defausse_invalide');
        expect(jette('a', main({ laine: 4 }))).toBe('defausse_invalide');
        expect(jette('a', main({ bois: 4 }), 'finir')).toBe(
            'defausse_invalide',
        );
        expect(jette('a', null)).toBe('defausse_invalide');
        expect(jette('a', 'tout')).toBe('defausse_invalide');
        expect(jette('a', { bois: 4.5, argile: -0.5 })).toBe(
            'defausse_invalide',
        );
        expect(jette('a', { bois: 5, argile: -1 })).toBe('defausse_invalide');
        expect(jette('a', { bois: 4, or: 0 })).toBe('defausse_invalide');
        etat = suite(etat, 'a', { type: 'defausser', cartes: { bois: 4 } });
        expect(etat.phase).toBe('defausse');
        expect(etat.aDefausser).toEqual({ b: 4 });
        expect(etat.mains.a).toEqual(main({ bois: 4 }));
        expect(etat.banque.bois).toBe(23);
        expect(etat.journal.at(-1)).toEqual({
            type: 'defausse',
            joueur: 'a',
            montant: 4,
        });
        etat = suite(etat, 'b', {
            type: 'defausser',
            cartes: main({ laine: 2, ble: 2 }),
        });
        expect(etat.phase).toBe('voleur');
        expect(jeu.attendus(etat)).toEqual(['a']);
    });
});

describe('le voleur', () => {
    const pret = (surcharge: Partial<EtatHavre> = {}) =>
        etatDe({
            phase: 'voleur',
            batiments: {
                [hex(0)[0] as number]: 'a',
                [hex(0)[2] as number]: 'b',
                [hex(0)[4] as number]: 'c',
            },
            mains: { a: main(), b: main({ bois: 1, laine: 2 }), c: main() },
            ...surcharge,
        });

    it('se déplace sur un autre terrain', () => {
        expect(refus(pret(), 'a', { type: 'lancer', hex: 3 })).toBe(
            'coup_invalide',
        );
        expect(refus(pret(), 'a', { type: 'voleur', hex: 18 })).toBe(
            'emplacement_invalide',
        );
        expect(refus(pret(), 'a', { type: 'voleur', hex: 99 })).toBe(
            'emplacement_invalide',
        );
        expect(refus(pret(), 'a', { type: 'voleur', hex: '3' })).toBe(
            'emplacement_invalide',
        );
        expect(refus(pret(), 'a', { type: 'voleur', hex: 'length' })).toBe(
            'emplacement_invalide',
        );
        const etat = suite(pret(), 'a', { type: 'voleur', hex: 9 });
        expect(etat.voleur).toBe(9);
        expect(etat.phase).toBe('actions');
    });

    it('vole une carte au hasard à la seule victime possible', () => {
        const etat = suite(pret(), 'a', { type: 'voleur', hex: 0 }, alea(1));
        expect(etat.mains.a).toEqual(main({ laine: 1 }));
        expect(etat.mains.b).toEqual(main({ bois: 1, laine: 1 }));
        expect(etat.phase).toBe('actions');
        expect(etat.journal.at(-1)).toEqual({
            type: 'vol',
            joueur: 'a',
            autre: 'b',
        });
        const autre = suite(pret(), 'a', { type: 'voleur', hex: 0 }, alea(0));
        expect(autre.mains.a).toEqual(main({ bois: 1 }));
    });

    it('laisse choisir entre plusieurs victimes', () => {
        const mains = {
            a: main(),
            b: main({ bois: 1 }),
            c: main({ ble: 1 }),
        };
        const etat = suite(pret({ mains, retour: 'lancer' }), 'a', {
            type: 'voleur',
            hex: 0,
        });
        expect(etat.phase).toBe('vol');
        expect(victimes(etat)).toEqual(['b', 'c']);
        expect(jeu.vuePublique(etat)).toMatchObject({ victimes: ['b', 'c'] });
        expect(refus(etat, 'a', { type: 'voler', cible: 'a' })).toBe(
            'coup_invalide',
        );
        expect(refus(etat, 'a', { type: 'voleur', cible: 'c' })).toBe(
            'coup_invalide',
        );
        const vole = suite(etat, 'a', { type: 'voler', cible: 'c' });
        expect(vole.mains.a).toEqual(main({ ble: 1 }));
        expect(vole.mains.c).toEqual(main());
        expect(vole.phase).toBe('lancer');
    });
});

describe('les constructions', () => {
    const depart = (surcharge: Partial<EtatHavre> = {}) =>
        etatDe({
            batiments: { [CH[0] as number]: 'a' },
            mains: { a: RICHE, b: main(), c: main() },
            ...surcharge,
        });
    const premiere = arete(CH[0] as number, CH[1] as number);
    const deuxieme = arete(CH[1] as number, CH[2] as number);

    it('trace une route reliée à son réseau', () => {
        const etat = suite(depart(), 'a', { type: 'route', arete: premiere });
        expect(etat.routes).toEqual({ [premiere]: 'a' });
        expect(etat.mains.a).toEqual({ ...RICHE, bois: 4, argile: 4 });
        expect(etat.banque).toMatchObject({ bois: 20, argile: 20 });
        expect(etat.journal.at(-1)).toEqual({
            type: 'construit',
            joueur: 'a',
            quoi: 'route',
        });
        expect(
            suite(etat, 'a', { type: 'route', arete: deuxieme }).routes,
        ).toEqual({ [premiere]: 'a', [deuxieme]: 'a' });
    });

    it('refuse une route isolée, occupée, impayable ou en trop', () => {
        const route = (etat: EtatHavre, rang: unknown) =>
            refus(etat, 'a', { type: 'route', arete: rang });
        expect(route(depart(), deuxieme)).toBe('emplacement_invalide');
        expect(route(depart({ routes: { [premiere]: 'b' } }), premiere)).toBe(
            'emplacement_invalide',
        );
        expect(route(depart(), 'x')).toBe('emplacement_invalide');
        expect(
            route(
                depart({ mains: { a: main(), b: main(), c: main() } }),
                premiere,
            ),
        ).toBe('ressources_insuffisantes');
        const quinze = routesSur('a', chaine(CH[0] as number, 15));
        expect(route(depart({ routes: quinze }), premiere)).toBe(
            'plus_de_pieces',
        );
    });

    it('ne traverse pas la colonie d’un autre', () => {
        const etat = depart({
            batiments: { [CH[1] as number]: 'b' },
            routes: { [premiere]: 'a' },
        });
        expect(routesPossibles(etat, 'a')).not.toContain(deuxieme);
        expect(refus(etat, 'a', { type: 'route', arete: deuxieme })).toBe(
            'emplacement_invalide',
        );
    });

    it('fonde une colonie au bout d’une route, à deux chemins des autres', () => {
        const etat = depart({ routes: routesSur('a', CH.slice(0, 3)) });
        const colonie = (sommet: unknown, base = etat) =>
            refus(base, 'a', { type: 'colonie', sommet });
        expect(colonie(CH[1])).toBe('emplacement_invalide');
        expect(colonie(CH[5])).toBe('emplacement_invalide');
        expect(
            colonie(CH[2], { ...etat, mains: { ...etat.mains, a: main() } }),
        ).toBe('ressources_insuffisantes');
        const cinq = Object.fromEntries(
            [CH[0], ...AILLEURS].map((sommet) => [sommet, 'a']),
        );
        expect(colonie(CH[2], { ...etat, batiments: cinq })).toBe(
            'plus_de_pieces',
        );
        const fondee = suite(etat, 'a', { type: 'colonie', sommet: CH[2] });
        expect(fondee.batiments).toEqual({
            [CH[0] as number]: 'a',
            [CH[2] as number]: 'a',
        });
        expect(fondee.mains.a).toEqual({
            ...RICHE,
            minerai: 5,
            bois: 4,
            argile: 4,
            laine: 4,
            ble: 4,
        });
    });

    it('change une colonie en ville', () => {
        const etat = suite(depart(), 'a', { type: 'ville', sommet: CH[0] });
        expect(etat.villes).toEqual([CH[0]]);
        expect(etat.mains.a).toEqual({ ...RICHE, ble: 3, minerai: 2 });
        expect(points(etat, 'a')).toBe(2);
        const ville = (base: EtatHavre, sommet: unknown) =>
            refus(base, 'a', { type: 'ville', sommet });
        expect(ville(etat, CH[0])).toBe('emplacement_invalide');
        expect(ville(depart({ batiments: { 5: 'b' } }), 5)).toBe(
            'emplacement_invalide',
        );
        expect(
            ville(
                depart({ mains: { a: main(), b: main(), c: main() } }),
                CH[0],
            ),
        ).toBe('ressources_insuffisantes');
        const cinq = Object.fromEntries(
            [CH[0], ...AILLEURS].map((sommet) => [sommet, 'a']),
        );
        expect(
            ville(depart({ batiments: cinq, villes: AILLEURS }), CH[0]),
        ).toBe('plus_de_pieces');
    });

    it('dit au joueur où il peut bâtir', () => {
        const etat = depart({ routes: routesSur('a', CH.slice(0, 3)) });
        expect(jeu.vuePrivee(etat, 'a')).toMatchObject({
            main: RICHE,
            coups: {
                routes: routesPossibles(etat, 'a'),
                colonies: [CH[2]],
                villes: [CH[0]],
            },
        });
        const rien = { coups: { routes: [], colonies: [], villes: [] } };
        expect(jeu.vuePrivee(etat, 'b')).toMatchObject(rien);
        expect(jeu.vuePrivee({ ...etat, phase: 'lancer' }, 'a')).toMatchObject(
            rien,
        );
        expect(
            jeu.vuePrivee(
                { ...etat, mains: { ...etat.mains, a: main() } },
                'a',
            ),
        ).toMatchObject(rien);
        expect(
            jeu.vuePrivee(
                {
                    ...etat,
                    mains: { ...etat.mains, a: main() },
                    routesGratuites: 1,
                },
                'a',
            ),
        ).toMatchObject({
            coups: { routes: routesPossibles(etat, 'a'), colonies: [] },
        });
        expect(jeu.vuePrivee(etat, 'tele')).toEqual({});
    });
});

describe('la plus longue route', () => {
    it('compte le plus long tracé sans repasser par un chemin', () => {
        const etat = etatDe({ routes: routesSur('a', CH.slice(0, 5)) });
        expect(plusLongueRoute(etat, 'a')).toBe(4);
        expect(plusLongueRoute(etat, 'b')).toBe(0);
    });

    it('s’arrête à la colonie d’un autre joueur', () => {
        const coupee = etatDe({
            routes: routesSur('a', CH.slice(0, 5)),
            batiments: { [CH[2] as number]: 'b' },
        });
        expect(plusLongueRoute(coupee, 'a')).toBe(2);
        const auBout = etatDe({
            routes: routesSur('a', CH.slice(0, 3)),
            batiments: { [CH[0] as number]: 'b', [CH[1] as number]: 'a' },
        });
        expect(plusLongueRoute(auBout, 'a')).toBe(2);
    });

    const cinquieme = arete(CH[4] as number, CH[5] as number);
    const autre = chaine(
        SOMMETS.findIndex((_, sommet) => !CH.includes(sommet) && sommet > 40),
        5,
        CH,
    );
    const bati = (surcharge: Partial<EtatHavre>) =>
        suite(
            etatDe({
                routes: routesSur('a', CH.slice(0, 5)),
                mains: { a: RICHE, b: main(), c: main() },
                ...surcharge,
            }),
            'a',
            { type: 'route', arete: cinquieme },
        );

    it('revient au premier joueur qui aligne cinq chemins', () => {
        const etat = bati({});
        expect(etat.routeLongue).toBe('a');
        expect(points(etat, 'a')).toBe(2);
        expect(jeu.vuePublique(etat)).toMatchObject({
            routeLongue: 'a',
            joueurs: { a: { route: 5, points: 2 } },
        });
    });

    it('reste à son détenteur en cas d’égalité', () => {
        const routes = {
            ...routesSur('a', CH.slice(0, 5)),
            ...routesSur('b', autre),
        };
        expect(bati({ routes, routeLongue: 'b' }).routeLongue).toBe('b');
    });

    it('n’appartient à personne si plusieurs égalent un détenteur déchu', () => {
        const routes = {
            ...routesSur('a', CH.slice(0, 5)),
            ...routesSur('b', autre),
        };
        expect(bati({ routes, routeLongue: 'c' }).routeLongue).toBeNull();
        const courte = bati({
            routes: routesSur('a', CH.slice(2, 5)),
            routeLongue: 'c',
        });
        expect(courte.routeLongue).toBeNull();
    });

    it('se perd quand une colonie adverse coupe le tracé', () => {
        const milieu = [1, 2, 3, 4].find((rang) =>
            voisins(CH[rang] as number).some(
                (sommet) =>
                    !CH.includes(sommet) &&
                    voisins(sommet).every(
                        (loin) => loin === CH[rang] || !CH.includes(loin),
                    ),
            ),
        ) as number;
        const coupe = CH[milieu] as number;
        const dehors = voisins(coupe).find(
            (sommet) => !CH.includes(sommet),
        ) as number;
        const etat = suite(
            etatDe({
                tour: 'b',
                routes: {
                    ...routesSur('a', CH.slice(0, 6)),
                    [arete(coupe, dehors)]: 'b',
                },
                routeLongue: 'a',
                mains: { a: main(), b: RICHE, c: main() },
            }),
            'b',
            { type: 'colonie', sommet: coupe },
        );
        expect(plusLongueRoute(etat, 'a')).toBe(Math.max(milieu, 5 - milieu));
        expect(etat.routeLongue).toBeNull();
    });
});

describe('les cartes de progrès', () => {
    const avec = (
        cartes: EtatHavre['cartes']['a'],
        surcharge: Partial<EtatHavre> = {},
    ) => etatDe({ cartes: { a: cartes, b: [], c: [] }, ...surcharge });

    it('s’achètent, mais ne se jouent pas le tour même', () => {
        const etat = suite(
            etatDe({
                mains: { a: RICHE, b: main(), c: main() },
                pioche: ['chevalier', 'point'],
            }),
            'a',
            { type: 'acheter' },
        );
        expect(etat.nouvelles).toEqual(['chevalier']);
        expect(etat.pioche).toEqual(['point']);
        expect(etat.mains.a).toEqual({
            ...RICHE,
            laine: 4,
            ble: 4,
            minerai: 4,
        });
        expect(etat.journal.at(-1)).toEqual({ type: 'achat', joueur: 'a' });
        expect(refus(etat, 'a', { type: 'chevalier' })).toBe(
            'carte_indisponible',
        );
        expect(jeu.vuePublique(etat)).toMatchObject({
            pioche: 1,
            joueurs: { a: { cartes: 1 }, b: { cartes: 0 } },
        });
        expect(jeu.vuePrivee(etat, 'a')).toMatchObject({
            nouvelles: ['chevalier'],
        });
        expect(jeu.vuePrivee(etat, 'b')).toMatchObject({ nouvelles: [] });
        const fini = suite(etat, 'a', { type: 'finir' });
        expect(fini.cartes.a).toEqual(['chevalier']);
        expect(fini.nouvelles).toEqual([]);
        expect(refus(etatDe(), 'a', { type: 'acheter' })).toBe(
            'ressources_insuffisantes',
        );
        expect(
            refus(
                etatDe({
                    pioche: [],
                    mains: { a: RICHE, b: main(), c: main() },
                }),
                'a',
                { type: 'acheter' },
            ),
        ).toBe('carte_indisponible');
    });

    it('le chevalier déplace le voleur, même avant le lancer', () => {
        let etat = suite(
            avec(['chevalier', 'point', 'chevalier'], { phase: 'lancer' }),
            'a',
            { type: 'chevalier' },
        );
        expect(etat.phase).toBe('voleur');
        expect(etat.retour).toBe('lancer');
        expect(etat.cartes.a).toEqual(['point', 'chevalier']);
        expect(etat.chevaliers.a).toBe(1);
        expect(etat.carteJouee).toBe(true);
        expect(etat.journal.at(-1)).toEqual({
            type: 'carte',
            joueur: 'a',
            quoi: 'chevalier',
        });
        etat = suite(etat, 'a', { type: 'voleur', hex: 3 });
        expect(etat.phase).toBe('lancer');
        expect(refus(etat, 'a', { type: 'chevalier' })).toBe(
            'carte_indisponible',
        );
    });

    it('la plus grande armée va au premier à trois chevaliers, puis au plus fort', () => {
        const joue = (surcharge: Partial<EtatHavre>) =>
            suite(avec(['chevalier'], surcharge), 'a', { type: 'chevalier' });
        expect(joue({ chevaliers: { a: 1, b: 0, c: 0 } }).armee).toBeNull();
        const trois = joue({ chevaliers: { a: 2, b: 0, c: 0 } });
        expect(trois.armee).toBe('a');
        expect(points(trois, 'a')).toBe(2);
        expect(
            joue({ chevaliers: { a: 2, b: 3, c: 0 }, armee: 'b' }).armee,
        ).toBe('b');
        expect(
            joue({ chevaliers: { a: 3, b: 3, c: 0 }, armee: 'b' }).armee,
        ).toBe('a');
    });

    it('la construction de routes offre deux chemins', () => {
        const base = avec(['routes'], {
            batiments: { [CH[0] as number]: 'a' },
        });
        let etat = suite(base, 'a', { type: 'routes' });
        expect(etat.routesGratuites).toBe(2);
        expect(refus(etat, 'a', { type: 'finir' })).toBe('coup_invalide');
        expect(jeu.coupAutomatique?.(etat, 'a')).toEqual({
            type: 'route',
            arete: routesPossibles(etat, 'a')[0],
        });
        etat = suite(etat, 'a', {
            type: 'route',
            arete: arete(CH[0] as number, CH[1] as number),
        });
        expect(etat.routesGratuites).toBe(1);
        expect(etat.mains.a).toEqual(main());
        etat = suite(etat, 'a', {
            type: 'route',
            arete: arete(CH[1] as number, CH[2] as number),
        });
        expect(etat.routesGratuites).toBe(0);
        expect(Object.keys(etat.routes)).toHaveLength(2);
        expect(refus(avec(['routes']), 'a', { type: 'routes' })).toBe(
            'emplacement_invalide',
        );
    });

    it('la construction de routes s’arrête faute de pièces', () => {
        const longue = chaine(CH[0] as number, 16);
        const quatorze = routesSur('a', longue.slice(0, 15));
        const etat = suite(
            suite(avec(['routes'], { routes: quatorze }), 'a', {
                type: 'routes',
            }),
            'a',
            {
                type: 'route',
                arete: arete(longue[14] as number, longue[15] as number),
            },
        );
        expect(etat.routesGratuites).toBe(0);
        const pleine = avec(['routes'], { routes: routesSur('a', longue) });
        expect(refus(pleine, 'a', { type: 'routes' })).toBe(
            'emplacement_invalide',
        );
    });

    it('l’invention donne deux ressources de la banque', () => {
        const etat = suite(avec(['invention']), 'a', {
            type: 'invention',
            ressources: ['bois', 'bois'],
        });
        expect(etat.mains.a).toEqual(main({ bois: 2 }));
        expect(etat.banque.bois).toBe(17);
        expect(etat.cartes.a).toEqual([]);
        const invente = (ressources: unknown, surcharge = {}) =>
            refus(avec(['invention'], surcharge), 'a', {
                type: 'invention',
                ressources,
            });
        expect(invente('bois')).toBe('coup_invalide');
        expect(invente(['bois'])).toBe('coup_invalide');
        expect(invente(['bois', 'or'])).toBe('coup_invalide');
        expect(invente(['bois', 'bois'], { banque: main({ bois: 1 }) })).toBe(
            'banque_vide',
        );
    });

    it('le monopole prend une ressource à tous les autres', () => {
        const mains = {
            a: main({ laine: 1 }),
            b: main({ laine: 2, bois: 1 }),
            c: main({ laine: 3 }),
        };
        const etat = suite(avec(['monopole'], { mains }), 'a', {
            type: 'monopole',
            ressource: 'laine',
        });
        expect(etat.mains).toEqual({
            a: main({ laine: 6 }),
            b: main({ bois: 1 }),
            c: main(),
        });
        expect(
            refus(avec(['monopole']), 'a', {
                type: 'monopole',
                ressource: 'or',
            }),
        ).toBe('coup_invalide');
        expect(refus(avec([]), 'a', { type: 'monopole' })).toBe(
            'carte_indisponible',
        );
        expect(
            refus(avec(['point'], { mains }), 'a', {
                type: 'point',
                ressource: 'laine',
            }),
        ).toBe('coup_invalide');
    });
});

describe('le commerce', () => {
    it('échange à 4 contre 1 avec la banque, moins dans un port', () => {
        const [premier, bois] = [PORTS[0], PORTS[4]].map(
            (port) => (ARETES[port as number] as number[])[0] as number,
        ) as [number, number];
        expect(taux(etatDe(), 'a')).toEqual(
            main({ bois: 4, argile: 4, laine: 4, ble: 4, minerai: 4 }),
        );
        expect(
            taux(etatDe({ batiments: { [premier]: 'a', [bois]: 'a' } }), 'a'),
        ).toEqual(main({ bois: 2, argile: 3, laine: 3, ble: 3, minerai: 3 }));
        const riche = etatDe({
            mains: { a: main({ bois: 4 }), b: main(), c: main() },
        });
        const etat = suite(riche, 'a', {
            type: 'banque',
            donne: 'bois',
            recoit: 'ble',
        });
        expect(etat.mains.a).toEqual(main({ ble: 1 }));
        expect(etat.banque).toMatchObject({ bois: 23, ble: 18 });
        expect(etat.journal.at(-1)).toEqual({
            type: 'echange',
            joueur: 'a',
            autre: 'banque',
        });
        const banque = (donne: unknown, recoit: unknown, base = riche) =>
            refus(base, 'a', { type: 'banque', donne, recoit });
        expect(banque('bois', 'bois')).toBe('coup_invalide');
        expect(banque('or', 'bois')).toBe('coup_invalide');
        expect(banque('bois', 'or')).toBe('coup_invalide');
        expect(banque('laine', 'bois')).toBe('ressources_insuffisantes');
        expect(
            banque('bois', 'ble', { ...riche, banque: main({ bois: 19 }) }),
        ).toBe('banque_vide');
    });

    const marche = (surcharge: Partial<EtatHavre> = {}) =>
        etatDe({
            mains: { a: main({ bois: 2 }), b: main({ ble: 1 }), c: main() },
            ...surcharge,
        });
    const offre = { type: 'proposer', donne: { bois: 2 }, recoit: { ble: 1 } };

    it('propose un échange à tous les autres joueurs', () => {
        const etat = suite(marche(), 'a', offre);
        expect(etat.phase).toBe('echange');
        expect(etat.offre).toEqual({
            donne: main({ bois: 2 }),
            recoit: main({ ble: 1 }),
            reponses: {},
        });
        expect(jeu.attendus(etat)).toEqual(['b', 'c']);
        const propose = (donne: unknown, recoit: unknown) =>
            refus(marche(), 'a', { type: 'proposer', donne, recoit });
        expect(propose(null, { ble: 1 })).toBe('coup_invalide');
        expect(propose({ bois: 1 }, 3)).toBe('coup_invalide');
        expect(propose({}, { ble: 1 })).toBe('coup_invalide');
        expect(propose({ bois: 1 }, {})).toBe('coup_invalide');
        expect(propose({ bois: 1 }, { bois: 1 })).toBe('coup_invalide');
        expect(propose({ bois: 3 }, { ble: 1 })).toBe(
            'ressources_insuffisantes',
        );
    });

    it('laisse le joueur du tour conclure avec qui accepte', () => {
        const ouverte = suite(marche(), 'a', offre);
        expect(refus(ouverte, 'c', { type: 'accepter' })).toBe(
            'ressources_insuffisantes',
        );
        expect(refus(ouverte, 'b', { type: 'lancer' })).toBe('coup_invalide');
        expect(refus(ouverte, 'tele', { type: 'accepter' })).toBe(
            'pas_ton_tour',
        );
        expect(refus(ouverte, 'a', { type: 'conclure', avec: 'b' })).toBe(
            'coup_invalide',
        );
        const acceptee = suite(ouverte, 'b', { type: 'accepter' });
        expect(acceptee.phase).toBe('echange');
        expect(acceptee.offre?.reponses).toEqual({ b: 'accepte' });
        expect(jeu.attendus(acceptee)).toEqual(['c']);
        expect(refus(acceptee, 'a', { type: 'conclure', avec: 'c' })).toBe(
            'coup_invalide',
        );
        expect(refus(acceptee, 'a', { type: 'conclure', avec: 'tele' })).toBe(
            'coup_invalide',
        );
        expect(
            refus(acceptee, 'a', { type: 'conclure', avec: '__proto__' }),
        ).toBe('coup_invalide');
        expect(refus(acceptee, 'a', { type: 'finir', avec: 'b' })).toBe(
            'coup_invalide',
        );
        const etat = suite(acceptee, 'a', { type: 'conclure', avec: 'b' });
        expect(etat.mains).toEqual({
            a: main({ ble: 1 }),
            b: main({ bois: 2 }),
            c: main(),
        });
        expect(etat.phase).toBe('actions');
        expect(etat.offre).toBeNull();
        expect(etat.journal.at(-1)).toEqual({
            type: 'echange',
            joueur: 'a',
            autre: 'b',
        });
    });

    it('accepte une contre-offre, que le joueur du tour peut conclure', () => {
        const mains = {
            a: main({ bois: 2 }),
            b: main({ ble: 1 }),
            c: main({ laine: 2 }),
        };
        const ouverte = suite(marche({ mains }), 'a', offre);
        const contre = { donne: { bois: 1 }, recoit: { laine: 2 } };
        const contrer = (joueur: string, termes: object) =>
            refus(ouverte, joueur, { type: 'contrer', ...termes });
        expect(contrer('c', { donne: {}, recoit: { laine: 1 } })).toBe(
            'coup_invalide',
        );
        expect(contrer('c', { donne: { bois: 1 } })).toBe('coup_invalide');
        expect(contrer('b', contre)).toBe('ressources_insuffisantes');
        let etat = suite(ouverte, 'c', { type: 'contrer', ...contre });
        expect(etat.offre?.reponses).toEqual({
            c: { donne: main({ bois: 1 }), recoit: main({ laine: 2 }) },
        });
        expect(jeu.attendus(etat)).toEqual(['b']);
        etat = suite(etat, 'b', { type: 'refuser' });
        expect(etat.phase).toBe('echange');
        expect(jeu.attendus(etat)).toEqual(['a']);
        const conclu = suite(etat, 'a', { type: 'conclure', avec: 'c' });
        expect(conclu.mains).toEqual({
            a: main({ bois: 1, laine: 2 }),
            b: main({ ble: 1 }),
            c: main({ bois: 1 }),
        });
        expect(conclu.journal.at(-1)).toMatchObject({ autre: 'c' });
        const ruine = {
            ...etat,
            mains: { ...etat.mains, c: main({ laine: 1 }) },
        };
        expect(refus(ruine, 'a', { type: 'conclure', avec: 'c' })).toBe(
            'ressources_insuffisantes',
        );
        const demuni = { ...etat, mains: { ...etat.mains, a: main() } };
        expect(refus(demuni, 'a', { type: 'conclure', avec: 'c' })).toBe(
            'ressources_insuffisantes',
        );
    });

    it('se ferme si tous refusent ou si le joueur annule', () => {
        const ouverte = suite(marche(), 'a', offre);
        let etat = suite(ouverte, 'b', { type: 'refuser' });
        expect(etat.offre?.reponses).toEqual({ b: 'refuse' });
        expect(jeu.attendus(etat)).toEqual(['c']);
        expect(suite(etat, 'b', { type: 'accepter' }).offre?.reponses).toEqual({
            b: 'accepte',
        });
        etat = suite(etat, 'c', { type: 'refuser' });
        expect(etat.phase).toBe('actions');
        expect(etat.offre).toBeNull();
        expect(suite(ouverte, 'a', { type: 'annuler' }).phase).toBe('actions');
    });
});

describe('les cartes avant le lancer', () => {
    const avant = (cartes: EtatHavre['cartes']['a']) =>
        etatDe({
            phase: 'lancer',
            cartes: { a: cartes, b: [], c: [] },
            batiments: { [CH[0] as number]: 'a' },
        });

    it('se jouent toutes avant les dés', () => {
        const invente = suite(avant(['invention']), 'a', {
            type: 'invention',
            ressources: ['bois', 'ble'],
        });
        expect(invente.phase).toBe('lancer');
        expect(invente.mains.a).toEqual(main({ bois: 1, ble: 1 }));
        const monopole = suite(avant(['monopole']), 'a', {
            type: 'monopole',
            ressource: 'bois',
        });
        expect(monopole.phase).toBe('lancer');
        expect(refus(avant(['point']), 'a', { type: 'point' })).toBe(
            'coup_invalide',
        );
    });

    it('le chantier fait tracer ses routes avant de lancer', () => {
        let etat = suite(avant(['routes']), 'a', { type: 'routes' });
        expect(etat.phase).toBe('lancer');
        expect(etat.routesGratuites).toBe(2);
        expect(refus(etat, 'a', { type: 'lancer' })).toBe('coup_invalide');
        expect(jeu.vuePrivee(etat, 'a')).toMatchObject({
            coups: { routes: routesPossibles(etat, 'a'), colonies: [] },
        });
        expect(jeu.coupAutomatique?.(etat, 'a')).toEqual({
            type: 'route',
            arete: routesPossibles(etat, 'a')[0],
        });
        etat = suite(etat, 'a', {
            type: 'route',
            arete: arete(CH[0] as number, CH[1] as number),
        });
        etat = suite(etat, 'a', {
            type: 'route',
            arete: arete(CH[1] as number, CH[2] as number),
        });
        expect(etat.routesGratuites).toBe(0);
        expect(etat.phase).toBe('lancer');
        expect(suite(etat, 'a', { type: 'lancer' }, des(1, 2)).phase).toBe(
            'actions',
        );
    });
});

describe('la fin du tour et la victoire', () => {
    it('passe la main au joueur suivant', () => {
        const etat = suite(etatDe({ carteJouee: true }), 'a', {
            type: 'finir',
        });
        expect(etat).toMatchObject({
            tour: 'b',
            phase: 'lancer',
            carteJouee: false,
        });
        expect(suite(etatDe({ tour: 'c' }), 'c', { type: 'finir' }).tour).toBe(
            'a',
        );
        expect(refus(etatDe(), 'a', { type: 'danser' })).toBe('coup_invalide');
    });

    const NEUF = {
        batiments: { 0: 'a', 10: 'a', 20: 'a', 30: 'a', 40: 'a', 50: 'b' },
        villes: [0, 10, 20, 30],
    };

    it('couronne le joueur qui atteint 10 points à son tour', () => {
        const etat = suite(
            etatDe({
                ...NEUF,
                mains: { a: RICHE, b: main(), c: main() },
                pioche: ['point'],
            }),
            'a',
            { type: 'acheter' },
        );
        expect(etat.phase).toBe('fini');
        expect(etat.gagnant).toBe('a');
        expect(jeu.attendus(etat)).toEqual([]);
        expect(jeu.classement(etat)).toEqual(['a', 'b', 'c']);
        expect(jeu.vuePublique(etat)).toMatchObject({
            gagnant: 'a',
            joueurs: { a: { points: 10 }, b: { points: 1 } },
        });
    });

    it('cache les points de victoire tant que la partie dure', () => {
        const etat = etatDe({
            ...NEUF,
            cartes: { a: [], b: ['point'], c: [] },
        });
        expect(jeu.vuePublique(etat)).toMatchObject({
            joueurs: { a: { points: 9 }, b: { points: 1 } },
        });
        expect(jeu.vuePrivee(etat, 'b')).toMatchObject({ points: 2 });
        expect(jeu.vuePublique(etat)).not.toHaveProperty('mains');
    });

    it('couronne en début de tour un joueur déjà à 10 points', () => {
        const etat = suite(
            etatDe({
                tour: 'c',
                ...NEUF,
                cartes: { a: ['point'], b: ['point', 'point'], c: [] },
            }),
            'c',
            { type: 'finir' },
        );
        expect(etat.phase).toBe('fini');
        expect(etat.gagnant).toBe('a');
        expect(jeu.classement(etat)).toEqual(['a', 'b', 'c']);
    });

    it('couronne aussi sur un lancer ou un chevalier', () => {
        const dix = etatDe({
            ...NEUF,
            phase: 'lancer',
            chevaliers: { a: 2, b: 0, c: 0 },
            cartes: { a: ['chevalier'], b: [], c: [] },
        });
        expect(suite(dix, 'a', { type: 'chevalier' }).gagnant).toBe('a');
        const deja = {
            ...dix,
            cartes: { a: ['point' as const], b: [], c: [] },
        };
        expect(suite(deja, 'a', { type: 'lancer' }, des(1, 2)).phase).toBe(
            'fini',
        );
    });
});

describe('les coups automatiques', () => {
    const auto = (surcharge: Partial<EtatHavre>, joueur = 'a') =>
        jeu.coupAutomatique?.(etatDe(surcharge), joueur);

    it('joue pour un absent', () => {
        expect(auto({ phase: 'lancer' })).toEqual({ type: 'lancer' });
        expect(auto({})).toEqual({ type: 'finir' });
        expect(auto({ phase: 'echange' }, 'b')).toEqual({ type: 'refuser' });
        expect(auto({ phase: 'echange' })).toEqual({ type: 'annuler' });
        expect(auto({ phase: 'voleur' })).toEqual({ type: 'voleur', hex: 0 });
        expect(auto({ phase: 'voleur', voleur: 0 })).toEqual({
            type: 'voleur',
            hex: 1,
        });
        expect(
            auto({
                phase: 'vol',
                voleur: 0,
                batiments: { [hex(0)[2] as number]: 'c' },
                mains: { a: main(), b: main(), c: main({ ble: 1 }) },
            }),
        ).toEqual({ type: 'voler', cible: 'c' });
        expect(
            auto(
                {
                    phase: 'defausse',
                    aDefausser: { b: 4 },
                    mains: {
                        a: main(),
                        b: main({ bois: 3, ble: 6 }),
                        c: main(),
                    },
                },
                'b',
            ),
        ).toEqual({ type: 'defausser', cartes: main({ bois: 3, ble: 1 }) });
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
        const reglages = { objectif: 8 };
        const etat = jeu.creer(
            ['a', 'b', 'c', 'd', 'e'].slice(0, jeu.joueursMin),
            { entier: () => 0 },
            reglages,
        ) as { regles: unknown };
        expect(etat.regles).toEqual(reglages);
    });
});

describe('bilan', () => {
    it('détaille les points de chacun', () => {
        const fin = etatDe({
            phase: 'fini',
            gagnant: 'a',
            batiments: { 0: 'a', 10: 'a', 20: 'b' },
            villes: [10],
            routeLongue: 'a',
            armee: 'b',
        });
        expect(jeu.bilan(fin)).toEqual({
            lignes: {
                a: {
                    points: 5,
                    texte: '5 pts',
                    detail: '1 colonie · 1 ville · plus longue route',
                },
                b: {
                    points: 3,
                    texte: '3 pts',
                    detail: '1 colonie · 0 ville · plus grande garde',
                },
                c: {
                    points: 0,
                    texte: '0 pt',
                    detail: '0 colonie · 0 ville',
                },
            },
        });
    });
});
