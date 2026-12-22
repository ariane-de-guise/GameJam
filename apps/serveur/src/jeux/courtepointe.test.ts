import { describe, expect, it } from 'vitest';
import {
    type Carre,
    DOMINOS,
    type Domaine,
    type Domino,
    type EtatCourtepointe,
    bilan,
    compter,
    courtepointe as jeu,
    peutPoser,
    posesPossibles,
} from './courtepointe.ts';
import type { Alea } from './jeu.ts';

const ALEA_FIXE: Alea = { entier: () => 0 };

const carre = (terrain: Carre['terrain'], couronnes = 0): Carre => ({
    terrain,
    couronnes,
});
const domino = (numero: number) => DOMINOS[numero - 1] as Domino;
const CHAMP_FORET = domino(13);
const LAC_LAC = domino(7);

function domainePlein(): Domaine {
    const domaine: Domaine = {};
    for (let x = -2; x <= 2; x++) {
        for (let y = -2; y <= 2; y++) {
            if (x !== 0 || y !== 0) {
                domaine[`${String(x)},${String(y)}`] = carre('lac');
            }
        }
    }
    return domaine;
}

function etatDe(surcharge: Partial<EtatCourtepointe> = {}): EtatCourtepointe {
    return {
        regles: { primes: 0, manches: 1, duel: 0 },
        ordre: ['a', 'b', 'c'],
        manche: 1,
        cumul: { a: 0, b: 0, c: 0 },
        domaines: { a: {}, b: {}, c: {} },
        pioche: [10, 11, 12],
        aPoser: [
            { domino: 1, joueur: 'a' },
            { domino: 2, joueur: 'b' },
            { domino: 3, joueur: 'c' },
        ],
        ligne: [
            { domino: 4, joueur: null },
            { domino: 5, joueur: null },
            { domino: 6, joueur: null },
        ],
        rois: ['a', 'b', 'c'],
        rang: 0,
        phase: 'pose',
        defausses: { a: 0, b: 0, c: 0 },
        dernier: null,
        ...surcharge,
    };
}

function suite(
    etat: EtatCourtepointe,
    joueur: string,
    coup: unknown,
): EtatCourtepointe {
    const tour = jeu.jouer(etat, joueur, coup, ALEA_FIXE);
    if ('erreur' in tour) {
        throw new Error(`Refus inattendu : ${tour.erreur}`);
    }
    return tour.etat as EtatCourtepointe;
}

function refus(
    etat: EtatCourtepointe,
    joueur: string,
    coup: unknown,
): string | null {
    const tour = jeu.jouer(etat, joueur, coup, ALEA_FIXE);
    return 'erreur' in tour ? tour.erreur : null;
}

const poser = (x: unknown, y: unknown, sens: unknown) => ({
    type: 'poser',
    x,
    y,
    sens,
});
const choisir = (numero: unknown) => ({ type: 'choisir', domino: numero });

describe('dominos', () => {
    it('sont quarante-huit, numérotés du plus modeste au plus riche', () => {
        expect(DOMINOS).toHaveLength(48);
        expect(DOMINOS.map((piece) => piece.numero)).toEqual(
            Array.from({ length: 48 }, (_, rang) => rang + 1),
        );
        expect(domino(1).carres).toEqual([carre('champ'), carre('champ')]);
        expect(domino(48).carres).toEqual([carre('champ'), carre('mine', 3)]);
    });
});

describe('pose', () => {
    it('exige de toucher le château ou un terrain identique', () => {
        expect(peutPoser({}, CHAMP_FORET, 1, 0, 0)).toBe(true);
        expect(peutPoser({}, CHAMP_FORET, 2, 0, 0)).toBe(false);
        expect(peutPoser({}, CHAMP_FORET, 0, 0, 0)).toBe(false);
        expect(peutPoser({}, CHAMP_FORET, -1, 0, 0)).toBe(false);
        const domaine: Domaine = { '1,0': carre('champ') };
        expect(peutPoser(domaine, CHAMP_FORET, 1, 0, 1)).toBe(false);
        expect(peutPoser(domaine, CHAMP_FORET, 2, 0, 0)).toBe(true);
        expect(peutPoser(domaine, CHAMP_FORET, 1, 1, 0)).toBe(true);
        expect(peutPoser(domaine, CHAMP_FORET, 2, 1, 3)).toBe(false);
        expect(peutPoser(domaine, LAC_LAC, 2, 0, 0)).toBe(false);
    });

    it('garde le domaine dans un carré de cinq cases', () => {
        const domaine: Domaine = {
            '1,0': carre('lac'),
            '2,0': carre('lac'),
            '3,0': carre('lac'),
        };
        expect(peutPoser(domaine, LAC_LAC, 4, 0, 0)).toBe(false);
        expect(peutPoser(domaine, LAC_LAC, 4, 0, 1)).toBe(true);
        expect(peutPoser(domaine, LAC_LAC, 3, 1, 1)).toBe(true);
        expect(peutPoser(domaine, LAC_LAC, 3, 4, 1)).toBe(false);
    });

    it('recense les poses possibles', () => {
        expect(posesPossibles({}, CHAMP_FORET).length).toBeGreaterThan(8);
        expect(posesPossibles(domainePlein(), CHAMP_FORET)).toEqual([]);
    });
});

describe('points', () => {
    it('multiplie la taille de chaque territoire par ses couronnes', () => {
        expect(compter({})).toBe(0);
        expect(
            compter({
                '1,0': carre('champ', 1),
                '2,0': carre('champ'),
                '1,1': carre('champ'),
                '0,1': carre('foret'),
                '-1,0': carre('mine', 2),
                '-2,0': carre('champ', 1),
            }),
        ).toBe(3 + 2 + 1);
    });
});

describe('ouverture', () => {
    it('adapte le nombre de dominos au nombre de joueurs', () => {
        const trois = jeu.creer(['a', 'b', 'c'], ALEA_FIXE) as EtatCourtepointe;
        expect(trois.rois).toHaveLength(3);
        expect(trois.ligne).toHaveLength(3);
        expect(trois.pioche).toHaveLength(33);
        expect(trois.ligne.map((reserve) => reserve.domino)).toEqual(
            [...trois.ligne.map((reserve) => reserve.domino)].sort(
                (x, y) => x - y,
            ),
        );
        expect(trois.phase).toBe('ouverture');
        expect(jeu.attendus(trois)).toEqual([trois.rois[0]]);
        expect(jeu.classement(trois)).toBeNull();
        const deux = jeu.creer(['a', 'b'], ALEA_FIXE) as EtatCourtepointe;
        expect([...deux.rois].sort()).toEqual(['a', 'a', 'b', 'b']);
        expect(deux.pioche).toHaveLength(20);
        const quatre = jeu.creer(
            ['a', 'b', 'c', 'd'],
            ALEA_FIXE,
        ) as EtatCourtepointe;
        expect(quatre.pioche).toHaveLength(44);
    });

    it('fait choisir un domino à chaque roi, puis ouvre la ligne suivante', () => {
        const depart = etatDe({
            phase: 'ouverture',
            aPoser: [],
            rois: ['b', 'c', 'a'],
        });
        expect(refus(depart, 'a', choisir(4))).toBe('pas_ton_tour');
        expect(refus(depart, 'b', { type: 'prendre', domino: 4 })).toBe(
            'coup_invalide',
        );
        expect(refus(depart, 'b', choisir(40))).toBe('coup_invalide');
        const un = suite(depart, 'b', choisir(6));
        expect(un).toMatchObject({ phase: 'ouverture', rang: 1 });
        expect(un.dernier).toEqual({ joueur: 'b', action: 'choisit' });
        expect(refus(un, 'c', choisir(6))).toBe('coup_invalide');
        const trois = suite(suite(un, 'c', choisir(4)), 'a', choisir(5));
        expect(trois).toMatchObject({
            phase: 'pose',
            rang: 0,
            aPoser: [
                { domino: 4, joueur: 'c' },
                { domino: 5, joueur: 'a' },
                { domino: 6, joueur: 'b' },
            ],
            ligne: [
                { domino: 10, joueur: null },
                { domino: 11, joueur: null },
                { domino: 12, joueur: null },
            ],
            pioche: [],
        });
        expect(jeu.attendus(trois)).toEqual(['c']);
    });
});

describe('tour de jeu', () => {
    it('pose le domino réservé, puis en réserve un nouveau', () => {
        const etat = etatDe();
        expect(refus(etat, 'b', poser(1, 0, 0))).toBe('pas_ton_tour');
        expect(refus(etat, 'a', { type: 'jeter', x: 1, y: 0, sens: 0 })).toBe(
            'coup_invalide',
        );
        expect(refus(etat, 'a', poser('1', 0, 0))).toBe('coup_invalide');
        expect(refus(etat, 'a', poser(1, 0.5, 0))).toBe('coup_invalide');
        expect(refus(etat, 'a', poser(1, 0, 4))).toBe('coup_invalide');
        expect(refus(etat, 'a', poser(1, 0, -1))).toBe('coup_invalide');
        expect(refus(etat, 'a', poser(1, 0, 'est'))).toBe('coup_invalide');
        expect(refus(etat, 'a', poser(3, 3, 0))).toBe('pose_interdite');
        expect(refus(etat, 'a', { type: 'defausser' })).toBe('pose_possible');

        const pose = suite(etat, 'a', poser(1, 0, 0));
        expect(pose.domaines.a).toEqual({
            '1,0': carre('champ'),
            '2,0': carre('champ'),
        });
        expect(pose).toMatchObject({ phase: 'choix', rang: 0 });
        expect(pose.dernier).toEqual({ joueur: 'a', action: 'pose' });
        expect(jeu.attendus(pose)).toEqual(['a']);
        expect(refus(pose, 'a', poser(1, 1, 0))).toBe('coup_invalide');
        const choisi = suite(pose, 'a', choisir(5));
        expect(choisi).toMatchObject({ phase: 'pose', rang: 1 });
        expect(jeu.attendus(choisi)).toEqual(['b']);
    });

    it('fait défausser le domino qui ne rentre nulle part', () => {
        const etat = suite(
            etatDe({ domaines: { a: domainePlein(), b: {}, c: {} } }),
            'a',
            { type: 'defausser' },
        );
        expect(etat.defausses).toEqual({ a: 1, b: 0, c: 0 });
        expect(etat.phase).toBe('choix');
        expect(etat.dernier).toEqual({ joueur: 'a', action: 'defausse' });
    });

    it('termine par la pose des derniers dominos et classe aux points', () => {
        const dernier = etatDe({
            ligne: [],
            pioche: [],
            aPoser: [
                { domino: 19, joueur: 'a' },
                { domino: 2, joueur: 'b' },
                { domino: 45, joueur: 'c' },
            ],
        });
        const un = suite(dernier, 'a', poser(1, 0, 0));
        expect(un).toMatchObject({ phase: 'pose', rang: 1 });
        const fin = suite(suite(un, 'b', poser(1, 0, 0)), 'c', poser(1, 0, 0));
        expect(fin.phase).toBe('fini');
        expect(jeu.classement(fin)).toEqual(['c', 'a', 'b']);
        expect(jeu.attendus(fin)).toEqual([]);
        expect(refus(fin, 'a', choisir(4))).toBe('partie_terminee');
        expect(jeu.vuePublique(fin)).toMatchObject({
            phase: 'fini',
            tour: null,
            scores: { a: 1, b: 0, c: 2 },
            dominoAPoser: null,
        });
    });
});

describe('vues et coup automatique', () => {
    it('montre tout à tout le monde', () => {
        const etat = etatDe();
        expect(jeu.vuePublique(etat)).toMatchObject({
            phase: 'pose',
            tour: 'a',
            domaines: { a: {}, b: {}, c: {} },
            scores: { a: 0, b: 0, c: 0 },
            pioche: 3,
            rang: 0,
            dominoAPoser: domino(1),
            dernier: null,
        });
        const vue = jeu.vuePublique(etat) as {
            dominos: Record<string, unknown>;
        };
        expect(Object.keys(vue.dominos)).toEqual([
            '1',
            '2',
            '3',
            '4',
            '5',
            '6',
        ]);
        expect(vue.dominos['4']).toEqual(domino(4).carres);
        expect(jeu.vuePrivee(etat, 'a')).toBeNull();
    });

    it('joue un coup permis pour un joueur absent', () => {
        expect(jeu.coupAutomatique?.(etatDe(), 'a')).toEqual({
            type: 'poser',
            ...posesPossibles({}, domino(1))[0],
        });
        expect(
            jeu.coupAutomatique?.(
                etatDe({ domaines: { a: domainePlein(), b: {}, c: {} } }),
                'a',
            ),
        ).toEqual({ type: 'defausser' });
        expect(
            jeu.coupAutomatique?.(
                etatDe({
                    phase: 'choix',
                    ligne: [
                        { domino: 4, joueur: 'b' },
                        { domino: 5, joueur: null },
                    ],
                }),
                'a',
            ),
        ).toEqual({ type: 'choisir', domino: 5 });
    });
});

describe('égalité au classement', () => {
    const fini = (domaines: Record<string, Domaine>) =>
        jeu.classement(etatDe({ phase: 'fini', domaines }));

    it('départage par le plus grand territoire, puis par les couronnes', () => {
        const large: Domaine = {
            '1,0': carre('lac', 1),
            '2,0': carre('lac'),
            '0,1': carre('mine'),
        };
        const riche: Domaine = {
            '1,0': carre('lac', 2),
            '0,1': carre('mine', 1),
            '0,-1': carre('pre'),
        };
        const pauvre: Domaine = {
            '1,0': carre('lac', 2),
            '0,1': carre('mine'),
            '0,-1': carre('pre'),
        };
        expect(bilan(large)).toEqual({
            points: 2,
            territoire: 2,
            couronnes: 1,
        });
        expect(bilan(riche)).toEqual({
            points: 3,
            territoire: 1,
            couronnes: 3,
        });
        expect(fini({ a: pauvre, b: large, c: {} })).toEqual(['b', 'a', 'c']);
        const uni: Domaine = { '1,0': carre('lac', 1), '2,0': carre('lac') };
        const orne: Domaine = {
            '1,0': carre('lac', 2),
            '0,1': carre('mine'),
            '0,2': carre('mine'),
        };
        expect(fini({ a: uni, b: orne, c: {} })).toEqual(['b', 'a', 'c']);
    });

    it('annonce un départage, sauf quand tout est égal en tête', () => {
        const uni: Domaine = { '1,0': carre('lac', 1), '2,0': carre('lac') };
        const orne: Domaine = {
            '1,0': carre('lac', 2),
            '0,1': carre('mine'),
            '0,2': carre('mine'),
        };
        expect(
            jeu.bilan(
                etatDe({ phase: 'fini', domaines: { a: uni, b: orne, c: {} } }),
            ).departage,
        ).toBe(true);
        expect(
            jeu.bilan(
                etatDe({ phase: 'fini', domaines: { a: uni, b: uni, c: {} } }),
            ).departage,
        ).toBe(false);
    });
});

describe('primes de fin de partie', () => {
    it('récompense le château au centre et le domaine complet', () => {
        const decentre: Domaine = { '3,0': carre('lac', 1) };
        const etat = etatDe({
            phase: 'fini',
            regles: { primes: 1 },
            domaines: { a: domainePlein(), b: decentre, c: {} },
        });
        expect(jeu.vuePublique(etat)).toMatchObject({
            scores: { a: 15, b: 1, c: 10 },
        });
        expect(jeu.classement(etat)).toEqual(['a', 'c', 'b']);
        expect(
            jeu.vuePublique({ ...etat, regles: { primes: 0 } }),
        ).toMatchObject({ scores: { a: 0, b: 1, c: 0 } });
        expect(
            jeu.vuePublique({ ...etat, regles: { primes: 2 } }),
        ).toMatchObject({ scores: { a: 10, b: 1, c: 10 } });
        expect(
            jeu.vuePublique({ ...etat, regles: { primes: 3 } }),
        ).toMatchObject({ scores: { a: 5, b: 1, c: 0 } });
    });
});

describe('dynastie', () => {
    const DYNASTIE = { primes: 0, manches: 3, duel: 0 };
    const finDeManche = (surcharge: Partial<EtatCourtepointe> = {}) =>
        etatDe({
            regles: DYNASTIE,
            phase: 'pose',
            rang: 2,
            ligne: [],
            pioche: [],
            domaines: { a: {}, b: {}, c: { '-1,0': carre('lac', 2) } },
            ...surcharge,
        });

    it('attend un joueur entre deux manches, puis redistribue en gardant le total', () => {
        const pause = suite(finDeManche(), 'c', poser(1, 0, 0));
        expect(pause.phase).toBe('manche');
        expect(jeu.classement(pause)).toBeNull();
        expect(jeu.attendus(pause)).toEqual(['a', 'b', 'c']);
        expect(jeu.coupAutomatique?.(pause, 'a')).toBeNull();
        expect(jeu.vuePublique(pause)).toMatchObject({
            tour: null,
            manche: 1,
            manches: 3,
            totaux: { a: 0, b: 0, c: 2 },
        });
        expect(refus(pause, 'a', { type: 'poser' })).toBe('coup_invalide');
        expect(refus(pause, 'tele', { type: 'suite' })).toBe('coup_invalide');
        const suivante = suite(pause, 'b', { type: 'suite' });
        expect(suivante).toMatchObject({
            phase: 'ouverture',
            manche: 2,
            cumul: { a: 0, b: 0, c: 2 },
            domaines: { a: {}, b: {}, c: {} },
        });
        expect(suivante.pioche.length + suivante.ligne.length).toBe(36);
    });

    it('classe au total des trois manches', () => {
        const fin = suite(
            finDeManche({ manche: 3, cumul: { a: 9, b: 4, c: 0 } }),
            'c',
            poser(1, 0, 0),
        );
        expect(fin.phase).toBe('fini');
        expect(jeu.classement(fin)).toEqual(['a', 'b', 'c']);
        expect(jeu.bilan(fin).lignes).toMatchObject({
            a: { points: 9 },
            c: { points: 2 },
        });
    });
});

describe('grand duel', () => {
    it('joue à deux avec les 48 dominos sur un domaine de sept cases', () => {
        const duel = jeu.creer(['a', 'b'], ALEA_FIXE, {
            primes: 0,
            manches: 1,
            duel: 1,
        }) as EtatCourtepointe;
        expect(duel.pioche.length + duel.ligne.length).toBe(48);
        expect(jeu.vuePublique(duel)).toMatchObject({ cote: 7 });
        const trio = jeu.creer(['a', 'b', 'c'], ALEA_FIXE, {
            primes: 0,
            manches: 1,
            duel: 1,
        }) as EtatCourtepointe;
        expect(jeu.vuePublique(trio)).toMatchObject({ cote: 5 });
        const large: Domaine = {
            '1,0': carre('lac'),
            '2,0': carre('lac'),
            '3,0': carre('lac'),
            '4,0': carre('lac'),
        };
        expect(peutPoser(large, LAC_LAC, 5, 0, 0)).toBe(false);
        expect(peutPoser(large, LAC_LAC, 5, 0, 0, 7)).toBe(true);
        expect(posesPossibles(large, LAC_LAC, 7).length).toBeGreaterThan(
            posesPossibles(large, LAC_LAC).length,
        );
    });
});
