import { describe, expect, it } from 'vitest';
import { type Alea, lireReglages } from './jeu.ts';
import {
    CASES,
    EFFETS,
    type EtatMagnats,
    GARES,
    SERVICES,
    TAILLE_JOURNAL,
    apresVente,
    coutDeLevee,
    interets,
    loyer,
    magnatsDuQuartier as jeu,
    fortune,
    liquidites,
} from './magnats-du-quartier.ts';

function des(...faces: number[]): Alea {
    const file = faces.map((face) => face - 1);
    return { entier: () => file.shift() ?? 0 };
}

const RANGS = Array.from({ length: 16 }, (_, rang) => rang);
const enTete = (carte: number) => [
    carte,
    ...RANGS.filter((rang) => rang !== carte),
];
const HUIT_TERRAINS = [6, 8, 9, 11, 13, 14, 16, 18];
const DOUZE_TERRAINS = [...HUIT_TERRAINS, 19, 21, 23, 24];
const tous = <Valeur>(indices: number[], valeur: Valeur) =>
    Object.fromEntries(indices.map((indice) => [indice, valeur]));

function etatDe(surcharge: Partial<EtatMagnats> = {}): EtatMagnats {
    return {
        regles: lireReglages(jeu.options, null),
        ordre: ['a', 'b', 'c'],
        argent: { a: 1500, b: 1500, c: 1500 },
        positions: { a: 0, b: 0, c: 0 },
        proprietaires: {},
        niveaux: {},
        hypotheques: [],
        prison: {},
        sorties: { a: [], b: [], c: [] },
        paquets: { chance: RANGS, caisse: RANGS },
        tour: 'a',
        phase: 'lancer',
        retour: 'fin',
        doubles: 0,
        des: [0, 0],
        enchere: null,
        dette: null,
        enAttente: [],
        offre: null,
        faillis: [],
        exemptes: [],
        aVendre: [],
        passes: 0,
        journal: [],
        ...surcharge,
    };
}

function suite(
    etat: EtatMagnats,
    joueur: string,
    coup: unknown,
    alea: Alea = des(),
): EtatMagnats {
    const tour = jeu.jouer(etat, joueur, coup, alea);
    if ('erreur' in tour) {
        throw new Error(`Refus inattendu : ${tour.erreur}`);
    }
    return tour.etat as EtatMagnats;
}

function refus(etat: EtatMagnats, joueur: string, coup: unknown): string {
    const tour = jeu.jouer(etat, joueur, coup, des());
    return 'erreur' in tour ? tour.erreur : 'accepté';
}

const lance = (etat: EtatMagnats, ...faces: number[]) =>
    suite(etat, etat.tour, { type: 'lancer' }, des(...faces));

function chance(carte: number, surcharge: Partial<EtatMagnats> = {}) {
    return lance(
        etatDe({
            positions: { a: 4, b: 0, c: 0 },
            paquets: { chance: enTete(carte), caisse: RANGS },
            ...surcharge,
        }),
        1,
        2,
    );
}

function caisse(carte: number, surcharge: Partial<EtatMagnats> = {}) {
    return lance(
        etatDe({
            positions: { a: 14, b: 0, c: 0 },
            paquets: { chance: RANGS, caisse: enTete(carte) },
            ...surcharge,
        }),
        1,
        2,
    );
}

describe('le plateau', () => {
    it('compte 40 cases, 22 terrains, 4 gares et 2 services', () => {
        expect(CASES).toHaveLength(40);
        expect(
            CASES.filter((element) => element.type === 'terrain'),
        ).toHaveLength(22);
        expect(GARES).toEqual([5, 15, 25, 35]);
        expect(SERVICES).toEqual([12, 28]);
    });

    it('a 16 cartes par paquet, dont une sortie de prison', () => {
        expect(EFFETS.chance).toHaveLength(16);
        expect(EFFETS.caisse).toHaveLength(16);
        expect(EFFETS.chance[7]?.type).toBe('sortie');
        expect(EFFETS.caisse[4]?.type).toBe('sortie');
    });

    it('suit la Cagnotte nord-américaine : trois fois 100, une seule collecte', () => {
        expect(
            EFFETS.caisse.filter(
                (carte) => carte.type === 'recevoir' && carte.valeur === 100,
            ),
        ).toHaveLength(3);
        expect(
            EFFETS.caisse.filter((carte) => carte.type === 'recevoirChacun'),
        ).toEqual([{ type: 'recevoirChacun', valeur: 10, hotel: 0 }]);
    });
});

describe('la mise en place', () => {
    it('donne 1500 à chacun et mélange les deux paquets', () => {
        const etat = jeu.creer(['a', 'b'], des()) as EtatMagnats;
        expect(etat.argent).toEqual({ a: 1500, b: 1500 });
        expect(etat.positions).toEqual({ a: 0, b: 0 });
        expect([...etat.paquets.chance].sort((x, y) => x - y)).toEqual(RANGS);
        expect([...etat.paquets.caisse].sort((x, y) => x - y)).toEqual(RANGS);
        expect(etat.tour).toBe('a');
        expect(jeu.attendus(etat)).toEqual(['a']);
        expect(jeu.classement(etat)).toBeNull();
        expect([jeu.joueursMin, jeu.joueursMax]).toEqual([2, 6]);
    });
});

describe('le lancer', () => {
    it('avance le pion et propose le terrain libre', () => {
        const etat = lance(etatDe(), 1, 2);
        expect(etat.positions.a).toBe(3);
        expect(etat.des).toEqual([1, 2]);
        expect(etat.phase).toBe('achat');
        expect(etat.journal).toEqual([
            { type: 'des', joueur: 'a', des: [1, 2] },
        ]);
    });

    it('fait rejouer après un double', () => {
        const etat = lance(etatDe(), 5, 5);
        expect(etat.positions.a).toBe(10);
        expect(etat.phase).toBe('lancer');
        expect(etat.doubles).toBe(1);
    });

    it('envoie en prison au troisième double', () => {
        const etat = lance(etatDe({ doubles: 2 }), 3, 3);
        expect(etat.positions.a).toBe(10);
        expect(etat.prison).toEqual({ a: 0 });
        expect(etat.phase).toBe('fin');
        expect(etat.doubles).toBe(0);
    });

    it('verse le salaire en repassant par le départ', () => {
        const etat = lance(etatDe({ positions: { a: 38, b: 0, c: 0 } }), 1, 2);
        expect(etat.positions.a).toBe(1);
        expect(etat.argent.a).toBe(1700);
        expect(etat.journal.at(-1)).toEqual({ type: 'salaire', joueur: 'a' });
    });

    it('ne fait rien sur le parc', () => {
        const etat = lance(etatDe({ positions: { a: 17, b: 0, c: 0 } }), 1, 2);
        expect(etat.positions.a).toBe(20);
        expect(etat.phase).toBe('fin');
        expect(etat.argent.a).toBe(1500);
    });

    it('envoie en prison depuis la case prévue, même sur un double', () => {
        const etat = lance(etatDe({ positions: { a: 28, b: 0, c: 0 } }), 1, 1);
        expect(etat.positions.a).toBe(10);
        expect(etat.prison).toEqual({ a: 0 });
        expect(etat.phase).toBe('fin');
    });

    it("prélève l'impôt", () => {
        const etat = lance(etatDe(), 1, 3);
        expect(etat.argent.a).toBe(1300);
        expect(etat.phase).toBe('fin');
        expect(etat.journal.at(-1)).toEqual({
            type: 'impot',
            joueur: 'a',
            montant: 200,
        });
    });

    it('garde les douze derniers événements', () => {
        const journal = Array.from({ length: TAILLE_JOURNAL }, () => ({
            type: 'salaire',
            joueur: 'b',
        }));
        const etat = lance(etatDe({ journal }), 1, 2);
        expect(etat.journal).toHaveLength(TAILLE_JOURNAL);
        expect(etat.journal.at(-1)?.type).toBe('des');
    });

    it('refuse les joueurs dont ce n’est pas le tour et les coups inconnus', () => {
        expect(refus(etatDe(), 'b', { type: 'lancer' })).toBe('pas_ton_tour');
        expect(refus(etatDe(), 'a', { type: 'danser' })).toBe('coup_invalide');
        expect(refus(etatDe({ phase: 'fini' }), 'a', { type: 'lancer' })).toBe(
            'partie_terminee',
        );
    });
});

describe('les loyers', () => {
    const chezB = (indices: number[], surcharge: Partial<EtatMagnats> = {}) =>
        etatDe({ proprietaires: tous(indices, 'b'), ...surcharge });

    it('paie le loyer de base au propriétaire', () => {
        const etat = lance(chezB([3]), 1, 2);
        expect(etat.argent).toEqual({ a: 1496, b: 1504, c: 1500 });
        expect(etat.phase).toBe('fin');
        expect(etat.journal.at(-1)).toEqual({
            type: 'loyer',
            joueur: 'a',
            autre: 'b',
            case: 3,
            montant: 4,
        });
    });

    it('double le loyer nu d’un groupe complet', () => {
        expect(lance(chezB([1, 3]), 1, 2).argent.a).toBe(1492);
    });

    it('suit le nombre de maisons', () => {
        const etat = lance(chezB([1, 3], { niveaux: { 3: 2 } }), 1, 2);
        expect(etat.argent.a).toBe(1440);
    });

    it('ne demande rien chez soi ni sur un bien hypothéqué', () => {
        const chezSoi = lance(etatDe({ proprietaires: { 3: 'a' } }), 1, 2);
        expect(chezSoi.argent.a).toBe(1500);
        expect(chezSoi.phase).toBe('fin');
        const gage = lance(chezB([3], { hypotheques: [3] }), 1, 2);
        expect(gage.argent).toEqual({ a: 1500, b: 1500, c: 1500 });
    });

    it('compte les gares du propriétaire', () => {
        expect(lance(chezB([5]), 2, 3).argent.a).toBe(1475);
        expect(lance(chezB([5, 15]), 2, 3).argent.a).toBe(1450);
        expect(lance(chezB([5, 15, 25, 35]), 2, 3).argent.a).toBe(1300);
    });

    it('multiplie les dés pour un service', () => {
        const depart = { positions: { a: 5, b: 0, c: 0 } };
        expect(lance(chezB([12], depart), 3, 4).argent.a).toBe(1472);
        expect(lance(chezB([12, 28], depart), 3, 4).argent.a).toBe(1430);
    });

    it('calcule un loyer hors partie', () => {
        const etat = chezB([37, 39], { niveaux: { 39: 5 }, des: [1, 1] });
        expect(loyer(etat, 39)).toBe(2000);
        expect(loyer(etat, 37)).toBe(70);
    });
});

describe("l'achat et les enchères", () => {
    const aVendre = (surcharge: Partial<EtatMagnats> = {}) =>
        etatDe({
            positions: { a: 3, b: 0, c: 0 },
            phase: 'achat',
            ...surcharge,
        });
    const enchere = () => suite(aVendre(), 'a', { type: 'encherir' });

    it('vend le terrain à son prix', () => {
        const etat = suite(aVendre(), 'a', { type: 'acheter' });
        expect(etat.argent.a).toBe(1440);
        expect(etat.proprietaires).toEqual({ 3: 'a' });
        expect(etat.phase).toBe('fin');
        expect(etat.journal.at(-1)).toEqual({
            type: 'achat',
            joueur: 'a',
            case: 3,
            montant: 60,
        });
    });

    it('revient au lancer après un double', () => {
        const etat = suite(aVendre({ retour: 'lancer' }), 'a', {
            type: 'acheter',
        });
        expect(etat.phase).toBe('lancer');
    });

    it('refuse un achat sans argent et les autres coups', () => {
        const pauvre = aVendre({ argent: { a: 10, b: 0, c: 0 } });
        expect(refus(pauvre, 'a', { type: 'acheter' })).toBe(
            'argent_insuffisant',
        );
        expect(refus(aVendre(), 'a', { type: 'lancer' })).toBe('coup_invalide');
    });

    it('permet d’hypothéquer pour acheter', () => {
        const etat = suite(aVendre({ proprietaires: { 39: 'a' } }), 'a', {
            type: 'hypothequer',
            case: 39,
        });
        expect(etat.argent.a).toBe(1700);
        expect(etat.phase).toBe('achat');
    });

    it('ouvre les enchères en commençant par le joueur du tour', () => {
        expect(enchere().enchere).toEqual({
            case: 3,
            mise: 0,
            meneur: null,
            actifs: ['a', 'b', 'c'],
            tourDe: 'a',
            passes: 0,
        });
        expect(jeu.attendus(enchere())).toEqual(['a']);
        const deB = suite(
            aVendre({
                tour: 'b',
                positions: { a: 0, b: 3, c: 0 },
                faillis: ['c'],
            }),
            'b',
            { type: 'encherir' },
        );
        expect(deB.enchere?.actifs).toEqual(['b', 'a']);
    });

    it('adjuge au dernier enchérisseur', () => {
        let etat = suite(enchere(), 'a', { type: 'miser', montant: 10 });
        expect(etat.enchere).toMatchObject({
            mise: 10,
            meneur: 'a',
            tourDe: 'b',
        });
        etat = suite(etat, 'b', { type: 'passer' });
        expect(etat.enchere).toMatchObject({
            actifs: ['a', 'b', 'c'],
            tourDe: 'c',
            passes: 1,
        });
        etat = suite(etat, 'c', { type: 'passer' });
        expect(etat.proprietaires).toEqual({ 3: 'a' });
        expect(etat.argent.a).toBe(1490);
        expect(etat.enchere).toBeNull();
        expect(etat.phase).toBe('fin');
    });

    it('laisse le terrain à la banque si personne ne mise', () => {
        let etat = suite(enchere(), 'a', { type: 'passer' });
        etat = suite(etat, 'b', { type: 'passer' });
        expect(etat.enchere).toMatchObject({ tourDe: 'c', passes: 2 });
        etat = suite(etat, 'c', { type: 'passer' });
        expect(etat.proprietaires).toEqual({});
        expect(etat.phase).toBe('fin');
        expect(etat.enchere).toBeNull();
    });

    it('laisse renchérir celui qui avait passé, comme à la criée', () => {
        let etat = suite(enchere(), 'a', { type: 'passer' });
        etat = suite(etat, 'b', { type: 'miser', montant: 10 });
        etat = suite(etat, 'c', { type: 'passer' });
        etat = suite(etat, 'a', { type: 'miser', montant: 20 });
        expect(etat.enchere).toMatchObject({
            meneur: 'a',
            tourDe: 'b',
            passes: 0,
        });
        etat = suite(etat, 'b', { type: 'passer' });
        expect(etat.enchere).not.toBeNull();
        etat = suite(etat, 'c', { type: 'passer' });
        expect(etat.proprietaires).toEqual({ 3: 'a' });
        expect(etat.argent.a).toBe(1480);
    });

    it('adjuge tout de suite quand il ne reste qu’un enchérisseur possible', () => {
        const seul = suite(
            {
                ...enchere(),
                enchere: {
                    case: 3,
                    mise: 0,
                    meneur: null,
                    actifs: ['c'],
                    tourDe: 'c',
                    passes: 0,
                },
            },
            'c',
            { type: 'miser', montant: 1 },
        );
        expect(seul.proprietaires).toEqual({ 3: 'c' });
        expect(seul.argent.c).toBe(1499);
    });

    it('refuse les mises trop basses, trop hautes ou mal écrites', () => {
        const etat = suite(enchere(), 'a', { type: 'miser', montant: 10 });
        expect(refus(etat, 'b', { type: 'miser', montant: 10 })).toBe(
            'mise_invalide',
        );
        expect(refus(etat, 'b', { type: 'miser', montant: 'x' })).toBe(
            'mise_invalide',
        );
        expect(refus(etat, 'b', { type: 'miser', montant: 1501 })).toBe(
            'mise_invalide',
        );
        expect(refus(etat, 'b', { type: 'acheter' })).toBe('coup_invalide');
        expect(refus(etat, 'c', { type: 'passer' })).toBe('pas_ton_tour');
    });
});

describe('les cartes', () => {
    it('envoie au départ et remet la carte sous le paquet', () => {
        const etat = chance(0);
        expect(etat.positions.a).toBe(0);
        expect(etat.argent.a).toBe(1700);
        expect(etat.phase).toBe('fin');
        expect(etat.paquets.chance).toHaveLength(16);
        expect(etat.paquets.chance.at(-1)).toBe(0);
        expect(etat.journal).toContainEqual({
            type: 'carte',
            joueur: 'a',
            paquet: 'chance',
            carte: 0,
        });
    });

    it('envoie sur un terrain sans salaire si le départ n’est pas franchi', () => {
        const etat = chance(1);
        expect(etat.positions.a).toBe(24);
        expect(etat.argent.a).toBe(1500);
        expect(etat.phase).toBe('achat');
    });

    it('envoie à la gare suivante, loyer doublé', () => {
        const etat = chance(3, { proprietaires: { 15: 'b' } });
        expect(etat.positions.a).toBe(15);
        expect(etat.argent).toEqual({ a: 1450, b: 1550, c: 1500 });
    });

    it('revient à la première gare en fin de plateau', () => {
        const etat = chance(3, { positions: { a: 33, b: 0, c: 0 } });
        expect(etat.positions.a).toBe(5);
        expect(etat.argent.a).toBe(1700);
        expect(etat.phase).toBe('achat');
    });

    it('envoie au service suivant, où l’on relance les dés pour payer dix fois', () => {
        const etat = lance(
            etatDe({
                positions: { a: 4, b: 0, c: 0 },
                paquets: { chance: enTete(5), caisse: RANGS },
                proprietaires: { 12: 'b' },
            }),
            1,
            2,
            3,
            4,
        );
        expect(etat.positions.a).toBe(12);
        expect(etat.des).toEqual([3, 4]);
        expect(etat.argent).toEqual({ a: 1430, b: 1570, c: 1500 });
        expect(etat.journal.at(-2)).toEqual({
            type: 'des',
            joueur: 'a',
            des: [3, 4],
        });
    });

    it('ne relance pas les dés pour un service libre, à soi ou hypothéqué', () => {
        const libre = chance(5);
        expect(libre.des).toEqual([1, 2]);
        expect(libre.phase).toBe('achat');
        const aSoi = chance(5, { proprietaires: { 12: 'a' } });
        expect(aSoi.des).toEqual([1, 2]);
        expect(aSoi.phase).toBe('fin');
        const gage = chance(5, {
            proprietaires: { 12: 'b' },
            hypotheques: [12],
        });
        expect(gage.des).toEqual([1, 2]);
        expect(gage.argent.a).toBe(1500);
    });

    it('verse ou réclame une somme', () => {
        expect(chance(6).argent.a).toBe(1550);
        expect(chance(11).argent.a).toBe(1485);
        expect(chance(11).phase).toBe('fin');
    });

    it('donne une carte de sortie de prison, retirée du paquet', () => {
        const etat = chance(7);
        expect(etat.sorties.a).toEqual(['chance']);
        expect(etat.paquets.chance).toHaveLength(15);
        expect(etat.phase).toBe('fin');
        expect(caisse(4).sorties.a).toEqual(['caisse']);
    });

    it('fait reculer de trois cases', () => {
        const etat = chance(8);
        expect(etat.positions.a).toBe(4);
        expect(etat.argent.a).toBe(1300);
    });

    it('envoie en prison', () => {
        const etat = chance(9);
        expect(etat.positions.a).toBe(10);
        expect(etat.prison).toEqual({ a: 0 });
    });

    it('fait payer les réparations par maison et par hôtel', () => {
        const etat = chance(10, {
            proprietaires: { 1: 'a', 3: 'a', 39: 'b' },
            niveaux: { 1: 5, 3: 2, 39: 3 },
        });
        expect(etat.argent.a).toBe(1350);
    });

    it('fait payer chaque autre joueur encore en jeu', () => {
        expect(chance(14).argent).toEqual({ a: 1400, b: 1550, c: 1550 });
        expect(chance(14, { faillis: ['c'] }).argent).toEqual({
            a: 1450,
            b: 1550,
            c: 1500,
        });
    });

    it('fait payer chaque autre joueur', () => {
        const etat = caisse(9);
        expect(etat.argent).toEqual({ a: 1520, b: 1490, c: 1490 });
        expect(caisse(6).argent).toEqual({ a: 1600, b: 1500, c: 1500 });
        expect(etat.phase).toBe('fin');
        expect(etat.enAttente).toEqual([]);
    });

    it('met en dette le joueur qui ne peut pas payer sa part, hors de son tour', () => {
        let etat = caisse(9, {
            argent: { a: 1500, b: 5, c: 1500 },
            proprietaires: { 39: 'b' },
        });
        expect(etat.phase).toBe('dette');
        expect(etat.dette).toEqual({
            debiteur: 'b',
            montant: 10,
            beneficiaires: ['a'],
            puis: false,
        });
        expect(etat.enAttente).toHaveLength(1);
        expect(etat.argent).toEqual({ a: 1500, b: 5, c: 1500 });
        expect(jeu.attendus(etat)).toEqual(['b']);
        expect(refus(etat, 'a', { type: 'payer' })).toBe('pas_ton_tour');
        expect(refus(etat, 'b', { type: 'lever', case: 39 })).toBe(
            'coup_invalide',
        );
        etat = suite(etat, 'b', { type: 'hypothequer', case: 39 });
        etat = suite(etat, 'b', { type: 'payer' });
        expect(etat.argent).toEqual({ a: 1520, b: 195, c: 1490 });
        expect(etat).toMatchObject({ phase: 'fin', tour: 'a', dette: null });
        expect(etat.enAttente).toEqual([]);
    });

    it('fait hériter le joueur du tour d’un débiteur ruiné, sans lui passer la main', () => {
        const dette = caisse(9, {
            argent: { a: 1500, b: 5, c: 5 },
            proprietaires: { 39: 'b' },
            hypotheques: [39],
            prison: { b: 1 },
        });
        expect(dette.dette?.debiteur).toBe('b');
        let etat = suite(dette, 'b', { type: 'faillite' });
        expect(etat.faillis).toEqual(['b']);
        expect(etat.prison).toEqual({});
        expect(etat.proprietaires).toEqual({ 39: 'a' });
        expect(etat.argent).toEqual({ a: 1485, b: 0, c: 5 });
        expect(etat.dette).toMatchObject({ debiteur: 'c', montant: 10 });
        expect(etat.tour).toBe('a');
        etat = suite(etat, 'c', { type: 'faillite' });
        expect(etat.phase).toBe('fini');
        expect(etat.enAttente).toEqual([]);
        expect(jeu.classement(etat)).toEqual(['a', 'c', 'b']);
    });

    it('reprend le tour après la faillite d’un débiteur', () => {
        const etat = suite(
            caisse(9, { argent: { a: 1500, b: 5, c: 1500 } }),
            'b',
            { type: 'faillite' },
        );
        expect(etat.argent).toEqual({ a: 1515, b: 0, c: 1490 });
        expect(etat).toMatchObject({ phase: 'fin', tour: 'a', dette: null });
    });
});

describe('la prison', () => {
    const enPrison = (essais: number, surcharge: Partial<EtatMagnats> = {}) =>
        etatDe({
            positions: { a: 10, b: 0, c: 0 },
            prison: { a: essais },
            ...surcharge,
        });

    it('garde le joueur qui ne fait pas de double', () => {
        const etat = lance(enPrison(0), 1, 2);
        expect(etat.positions.a).toBe(10);
        expect(etat.prison).toEqual({ a: 1 });
        expect(etat.phase).toBe('fin');
    });

    it('libère sur un double, sans faire rejouer', () => {
        const etat = lance(enPrison(1), 2, 2);
        expect(etat.positions.a).toBe(14);
        expect(etat.prison).toEqual({});
        expect(etat.phase).toBe('achat');
        expect(suite(etat, 'a', { type: 'acheter' }).phase).toBe('fin');
    });

    it('fait payer la caution au troisième échec, puis avance', () => {
        const etat = lance(enPrison(2), 1, 2);
        expect(etat.argent.a).toBe(1450);
        expect(etat.positions.a).toBe(13);
        expect(etat.prison).toEqual({});
        expect(etat.phase).toBe('achat');
    });

    it('attend la caution quand le joueur ne peut pas la payer', () => {
        let etat = lance(
            enPrison(2, {
                argent: { a: 20, b: 1500, c: 1500 },
                proprietaires: { 39: 'a' },
            }),
            1,
            2,
        );
        expect(etat.phase).toBe('dette');
        expect(etat.dette).toEqual({
            debiteur: 'a',
            montant: 50,
            beneficiaires: [],
            puis: true,
        });
        expect(etat.positions.a).toBe(10);
        etat = suite(etat, 'a', { type: 'hypothequer', case: 39 });
        etat = suite(etat, 'a', { type: 'payer' });
        expect(etat.argent.a).toBe(170);
        expect(etat.positions.a).toBe(13);
        expect(etat.phase).toBe('achat');
        expect(etat.dette).toBeNull();
    });

    it('libère contre la caution avant le lancer', () => {
        const etat = suite(enPrison(0), 'a', { type: 'caution' });
        expect(etat.argent.a).toBe(1450);
        expect(etat.prison).toEqual({});
        expect(etat.phase).toBe('lancer');
        const pauvre = enPrison(0, { argent: { a: 40, b: 0, c: 0 } });
        expect(refus(pauvre, 'a', { type: 'caution' })).toBe(
            'argent_insuffisant',
        );
        expect(refus(etatDe(), 'a', { type: 'caution' })).toBe('coup_invalide');
    });

    it('libère contre une carte, qui retourne sous son paquet', () => {
        const quinze = RANGS.filter((rang) => rang !== 7);
        const etat = suite(
            enPrison(0, {
                sorties: { a: ['chance', 'caisse'], b: [], c: [] },
                paquets: { chance: quinze, caisse: RANGS },
            }),
            'a',
            { type: 'sortie' },
        );
        expect(etat.prison).toEqual({});
        expect(etat.sorties.a).toEqual(['caisse']);
        expect(etat.paquets.chance).toEqual([...quinze, 7]);
        const autre = suite(
            enPrison(0, { sorties: { a: ['caisse'], b: [], c: [] } }),
            'a',
            { type: 'sortie' },
        );
        expect(autre.paquets.caisse.at(-1)).toBe(4);
        expect(refus(enPrison(0), 'a', { type: 'sortie' })).toBe(
            'coup_invalide',
        );
        expect(refus(enPrison(0), 'a', { type: 'danser' })).toBe(
            'coup_invalide',
        );
    });
});

describe('la fin du tour', () => {
    it('passe la main au joueur suivant encore en jeu', () => {
        const fin = etatDe({ phase: 'fin', doubles: 1 });
        const etat = suite(fin, 'a', { type: 'finir' });
        expect(etat).toMatchObject({ tour: 'b', phase: 'lancer', doubles: 0 });
        expect(
            suite({ ...fin, faillis: ['b'] }, 'a', { type: 'finir' }).tour,
        ).toBe('c');
        expect(suite({ ...fin, tour: 'c' }, 'c', { type: 'finir' }).tour).toBe(
            'a',
        );
        expect(refus(fin, 'a', { type: 'lancer' })).toBe('coup_invalide');
    });
});

describe('les constructions et les hypothèques', () => {
    const chezA = (surcharge: Partial<EtatMagnats> = {}) =>
        etatDe({ proprietaires: { 1: 'a', 3: 'a' }, ...surcharge });
    const construire = (etat: EtatMagnats, indice: unknown = 1) =>
        refus(etat, 'a', { type: 'construire', case: indice });

    it('bâtit une maison sur un groupe complet', () => {
        const etat = suite(chezA(), 'a', { type: 'construire', case: 1 });
        expect(etat.niveaux).toEqual({ 1: 1 });
        expect(etat.argent.a).toBe(1450);
        const hotel = suite(chezA({ niveaux: { 1: 4, 3: 4 } }), 'a', {
            type: 'construire',
            case: 1,
        });
        expect(hotel.niveaux).toEqual({ 1: 5, 3: 4 });
    });

    it('refuse de bâtir sans le groupe, sur une gare ou sur un gage', () => {
        expect(construire(etatDe({ proprietaires: { 1: 'a' } }))).toBe(
            'groupe_incomplet',
        );
        expect(construire(etatDe({ proprietaires: { 5: 'a' } }), 5)).toBe(
            'groupe_incomplet',
        );
        expect(construire(chezA({ hypotheques: [3] }))).toBe(
            'groupe_hypotheque',
        );
        expect(construire(chezA(), 99)).toBe('coup_invalide');
        expect(construire(chezA(), 'x')).toBe('coup_invalide');
    });

    it('impose de bâtir également et s’arrête à l’hôtel', () => {
        expect(construire(chezA({ niveaux: { 1: 1 } }))).toBe(
            'construction_inegale',
        );
        expect(construire(chezA({ niveaux: { 1: 5, 3: 5 } }))).toBe(
            'construction_inegale',
        );
    });

    it('refuse de bâtir sans argent ou sans stock', () => {
        expect(construire(chezA({ argent: { a: 10, b: 0, c: 0 } }))).toBe(
            'argent_insuffisant',
        );
        const maisonsPrises = chezA({
            proprietaires: { 1: 'a', 3: 'a', ...tous(HUIT_TERRAINS, 'b') },
            niveaux: tous(HUIT_TERRAINS, 4),
        });
        expect(construire(maisonsPrises)).toBe('stock_epuise');
        const hotelsPris = chezA({
            proprietaires: { 1: 'a', 3: 'a', ...tous(DOUZE_TERRAINS, 'b') },
            niveaux: { 1: 4, 3: 4, ...tous(DOUZE_TERRAINS, 5) },
        });
        expect(construire(hotelsPris)).toBe('stock_epuise');
    });

    it('revend une maison à moitié prix, également', () => {
        const etat = suite(chezA({ niveaux: { 1: 1 } }), 'a', {
            type: 'vendre',
            case: 1,
        });
        expect(etat.niveaux).toEqual({ 1: 0 });
        expect(etat.argent.a).toBe(1525);
        const vendre = (surcharge: Partial<EtatMagnats>, indice: number) =>
            refus(chezA(surcharge), 'a', { type: 'vendre', case: indice });
        expect(vendre({}, 3)).toBe('coup_invalide');
        expect(vendre({ niveaux: { 39: 1 } }, 39)).toBe('coup_invalide');
        expect(vendre({ niveaux: { 1: 2, 3: 1 } }, 3)).toBe(
            'construction_inegale',
        );
    });

    const chezB = (niveaux: Record<number, number>) => ({
        proprietaires: {
            1: 'a',
            3: 'a',
            ...tous(Object.keys(niveaux).map(Number), 'b'),
        },
        niveaux,
    });

    it('revend un hôtel contre quatre maisons quand la banque les a', () => {
        const etat = suite(chezA({ niveaux: { 1: 5, 3: 5 } }), 'a', {
            type: 'vendre',
            case: 3,
        });
        expect(etat.niveaux).toEqual({ 1: 5, 3: 4 });
        expect(etat.argent.a).toBe(1525);
    });

    it('revend un hôtel même si la banque n’a plus de maisons', () => {
        const depart = chezA(chezB(tous(HUIT_TERRAINS, 4)));
        const sansMaison = {
            ...depart,
            niveaux: { ...depart.niveaux, 1: 5, 3: 5 },
        };
        expect(jeu.vuePrivee(sansMaison, 'a')).toMatchObject({
            vendre: [1, 3],
        });
        const etat = suite(sansMaison, 'a', { type: 'vendre', case: 1 });
        expect(etat.niveaux).toMatchObject({ 1: 0, 3: 0 });
        expect(etat.argent.a).toBe(1750);
    });

    it('pose les maisons qui restent à la banque et paie celles qui manquent', () => {
        const ailleurs = { ...tous(HUIT_TERRAINS.slice(0, 6), 4), 16: 1 };
        const depart = chezA(chezB(ailleurs));
        const etat = suite(
            { ...depart, niveaux: { ...ailleurs, 1: 5, 3: 4 } },
            'a',
            { type: 'vendre', case: 1 },
        );
        expect(etat.niveaux).toMatchObject({ 1: 3, 3: 4 });
        expect(etat.argent.a).toBe(1550);
    });

    it('ramène tout le groupe à une construction égale, sans dépasser le stock', () => {
        const ailleurs = { ...tous([11, 13, 14, 16, 18, 19], 4), 21: 2 };
        const etat = etatDe({
            proprietaires: {
                ...tous([6, 8, 9], 'a'),
                ...tous([11, 13, 14, 16, 18, 19, 21], 'b'),
            },
            niveaux: { ...ailleurs, 6: 5, 8: 5, 9: 4 },
        });
        expect(apresVente(etat, 6)).toEqual({ 6: 2, 8: 2, 9: 2 });
        const vendu = suite(etat, 'a', { type: 'vendre', case: 6 });
        expect(vendu.niveaux).toEqual({ ...ailleurs, 6: 2, 8: 2, 9: 2 });
        expect(vendu.argent.a).toBe(1700);
        const unePlus = { ...etat, niveaux: { ...etat.niveaux, 21: 1 } };
        expect(apresVente(unePlus, 6)).toEqual({ 6: 2, 8: 2, 9: 3 });
        expect(apresVente(unePlus, 8)).toEqual({ 6: 2, 8: 2, 9: 3 });
        const deuxPlus = {
            ...etat,
            niveaux: { ...etat.niveaux, 8: 4, 19: 1, 21: 0 },
        };
        expect(apresVente(deuxPlus, 6)).toEqual({ 6: 3, 8: 4, 9: 4 });
    });

    it('hypothèque pour la moitié du prix', () => {
        const etat = suite(chezA(), 'a', { type: 'hypothequer', case: 1 });
        expect(etat.hypotheques).toEqual([1]);
        expect(etat.argent.a).toBe(1530);
        const gager = (surcharge: Partial<EtatMagnats>, indice: number) =>
            refus(chezA(surcharge), 'a', { type: 'hypothequer', case: indice });
        expect(gager({ hypotheques: [1] }, 1)).toBe('coup_invalide');
        expect(gager({}, 39)).toBe('coup_invalide');
        expect(gager({ niveaux: { 3: 1 } }, 1)).toBe('batiments_presents');
    });

    it('lève une hypothèque avec dix pour cent d’intérêt', () => {
        const etat = suite(chezA({ hypotheques: [1] }), 'a', {
            type: 'lever',
            case: 1,
        });
        expect(etat.hypotheques).toEqual([]);
        expect(etat.argent.a).toBe(1467);
        const lever = (surcharge: Partial<EtatMagnats>) =>
            refus(chezA(surcharge), 'a', { type: 'lever', case: 1 });
        expect(lever({})).toBe('coup_invalide');
        expect(lever({ hypotheques: [1], argent: { a: 10, b: 0, c: 0 } })).toBe(
            'argent_insuffisant',
        );
    });

    it('laisse chacun gérer ses biens à tout moment, même hors de son tour', () => {
        const etat = chezA({ tour: 'b', proprietaires: { 1: 'a', 3: 'a' } });
        const bati = suite(etat, 'a', { type: 'construire', case: 1 });
        expect(bati.niveaux).toEqual({ 1: 1 });
        const enchere = chezA({
            phase: 'encheres',
            enchere: {
                case: 39,
                mise: 0,
                meneur: null,
                actifs: ['b', 'a'],
                tourDe: 'b',
                passes: 0,
            },
        });
        expect(
            suite(enchere, 'a', { type: 'hypothequer', case: 1 }).argent.a,
        ).toBe(1530);
        expect(
            refus(chezA({ faillis: ['a'] }), 'a', {
                type: 'hypothequer',
                case: 1,
            }),
        ).toBe('pas_ton_tour');
        expect(refus(chezA(), 'tele', { type: 'vendre', case: 1 })).toBe(
            'pas_ton_tour',
        );
    });

    it('garde en réserve la mise du meneur d’une enchère', () => {
        const meneur = chezA({
            phase: 'encheres',
            hypotheques: [3],
            proprietaires: { 1: 'a', 3: 'a', 6: 'a', 8: 'a', 9: 'a' },
            enchere: {
                case: 39,
                mise: 1480,
                meneur: 'a',
                actifs: ['b', 'a'],
                tourDe: 'b',
                passes: 0,
            },
        });
        expect(refus(meneur, 'a', { type: 'construire', case: 6 })).toBe(
            'argent_insuffisant',
        );
        expect(refus(meneur, 'a', { type: 'lever', case: 3 })).toBe(
            'argent_insuffisant',
        );
        expect(jeu.vuePrivee(meneur, 'a')).toMatchObject({
            construire: [],
            lever: [],
        });
        const libre = {
            ...meneur,
            enchere: { ...meneur.enchere, mise: 100, meneur: 'a' },
        } as EtatMagnats;
        expect(
            suite(libre, 'a', { type: 'construire', case: 6 }).niveaux,
        ).toEqual({ 6: 1 });
    });

    it('dit à chacun ce qu’il peut faire', () => {
        expect(jeu.vuePrivee(chezA({ hypotheques: [3] }), 'a')).toEqual({
            construire: [],
            vendre: [],
            hypothequer: [1],
            lever: [3],
        });
        expect(jeu.vuePrivee(chezA(), 'a')).toMatchObject({
            construire: [1, 3],
        });
        const rien = { construire: [], vendre: [], hypothequer: [], lever: [] };
        expect(jeu.vuePrivee(chezA(), 'b')).toEqual(rien);
        expect(jeu.vuePrivee(chezA({ phase: 'encheres' }), 'a')).toMatchObject({
            hypothequer: [1, 3],
        });
        expect(jeu.vuePrivee(chezA({ faillis: ['a'] }), 'a')).toEqual(rien);
        expect(jeu.vuePrivee(chezA(), 'tele')).toEqual(rien);
    });
});

describe('les dettes et la faillite', () => {
    const insolvable = (etat: EtatMagnats): EtatMagnats => ({
        ...etat,
        dette: etat.dette && { ...etat.dette, montant: 100_000 },
    });
    const endette = (surcharge: Partial<EtatMagnats> = {}) =>
        lance(
            etatDe({
                argent: { a: 2, b: 1500, c: 1500 },
                proprietaires: { 3: 'b', 39: 'a' },
                ...surcharge,
            }),
            1,
            2,
        );

    it('attend le paiement quand l’argent manque', () => {
        const etat = endette();
        expect(etat.phase).toBe('dette');
        expect(etat.dette).toEqual({
            debiteur: 'a',
            montant: 4,
            beneficiaires: ['b'],
            puis: false,
        });
        expect(jeu.attendus(etat)).toEqual(['a']);
        expect(refus(etat, 'a', { type: 'payer' })).toBe('argent_insuffisant');
        expect(refus(etat, 'a', { type: 'finir' })).toBe('coup_invalide');
    });

    it('laisse vendre et hypothéquer, mais ni bâtir ni lever', () => {
        const etat = endette({
            proprietaires: { 3: 'b', 6: 'a', 8: 'a', 9: 'a', 39: 'a' },
            niveaux: { 6: 1 },
            hypotheques: [39],
            argent: { a: 60, b: 1500, c: 1500 },
            positions: { a: 4, b: 0, c: 0 },
            paquets: { chance: enTete(14), caisse: RANGS },
        });
        expect(etat.dette?.montant).toBe(100);
        expect(jeu.vuePrivee(etat, 'a')).toEqual({
            construire: [],
            vendre: [6],
            hypothequer: [],
            lever: [],
        });
        expect(refus(etat, 'a', { type: 'construire', case: 8 })).toBe(
            'coup_invalide',
        );
        expect(refus(etat, 'a', { type: 'lever', case: 39 })).toBe(
            'coup_invalide',
        );
        const vendu = suite(etat, 'a', { type: 'vendre', case: 6 });
        expect(vendu.argent.a).toBe(85);
        expect(vendu.phase).toBe('dette');
    });

    it('règle la dette une fois l’argent trouvé', () => {
        let etat = suite(endette(), 'a', { type: 'hypothequer', case: 39 });
        etat = suite(etat, 'a', { type: 'payer' });
        expect(etat.argent).toEqual({ a: 198, b: 1504, c: 1500 });
        expect(etat.phase).toBe('fin');
        expect(etat.dette).toBeNull();
    });

    it('remet tout au créancier en cas de faillite', () => {
        const etat = suite(
            insolvable(
                endette({
                    proprietaires: { 3: 'b', 6: 'a', 8: 'a', 9: 'a', 39: 'a' },
                    niveaux: { 6: 1 },
                    hypotheques: [39],
                    sorties: { a: ['chance'], b: [], c: [] },
                    paquets: {
                        chance: RANGS.filter((rang) => rang !== 7),
                        caisse: RANGS,
                    },
                }),
            ),
            'a',
            { type: 'faillite' },
        );
        expect(etat.argent).toEqual({ a: 0, b: 1507, c: 1500 });
        expect(etat.proprietaires).toEqual({
            3: 'b',
            6: 'b',
            8: 'b',
            9: 'b',
            39: 'b',
        });
        expect(etat.niveaux).toEqual({});
        expect(etat.hypotheques).toEqual([39]);
        expect(etat.exemptes).toEqual([]);
        expect(etat.sorties).toEqual({ a: [], b: ['chance'], c: [] });
        expect(etat.paquets.chance).toHaveLength(15);
        expect(etat.faillis).toEqual(['a']);
        expect(etat).toMatchObject({ tour: 'b', phase: 'lancer', dette: null });
        expect(etat.journal.at(-1)).toEqual({ type: 'faillite', joueur: 'a' });
        expect(jeu.classement(etat)).toBeNull();
    });

    const ruine = (biens: Record<number, string>) =>
        suite(
            insolvable(
                lance(
                    etatDe({
                        argent: { a: 2, b: 1500, c: 1500 },
                        positions: { a: 1, b: 0, c: 0 },
                        proprietaires: { ...biens, 37: 'b' },
                        hypotheques: [39, 37],
                        exemptes: [39, 37],
                        sorties: { a: ['chance', 'caisse'], b: [], c: [] },
                    }),
                    1,
                    2,
                ),
            ),
            'a',
            { type: 'faillite' },
        );

    it('met aux enchères les biens de qui est ruiné par la banque', () => {
        let etat = ruine({ 39: 'a', 3: 'a' });
        expect(etat.proprietaires).toEqual({ 37: 'b' });
        expect(etat.hypotheques).toEqual([37]);
        expect(etat.exemptes).toEqual([]);
        expect(etat.sorties.a).toEqual([]);
        expect(etat.paquets.chance.at(-1)).toBe(7);
        expect(etat.paquets.caisse.at(-1)).toBe(4);
        expect(etat.argent).toEqual({ a: 0, b: 1500, c: 1500 });
        expect(etat.tour).toBe('b');
        expect(etat.phase).toBe('encheres');
        expect(etat.enchere).toEqual({
            case: 3,
            mise: 0,
            meneur: null,
            actifs: ['b', 'c'],
            tourDe: 'b',
            passes: 0,
        });
        expect(etat.aVendre).toEqual([39]);
        expect(jeu.vuePublique(etat)).toMatchObject({ aVendre: [39] });
        etat = suite(etat, 'b', { type: 'miser', montant: 5 });
        etat = suite(etat, 'c', { type: 'passer' });
        expect(etat.proprietaires).toEqual({ 3: 'b', 37: 'b' });
        expect(etat.enchere).toMatchObject({ case: 39, tourDe: 'b' });
        expect(etat.aVendre).toEqual([]);
        etat = suite(etat, 'b', { type: 'passer' });
        etat = suite(etat, 'c', { type: 'passer' });
        expect(etat.proprietaires).toEqual({ 3: 'b', 37: 'b' });
        expect(etat).toMatchObject({
            phase: 'lancer',
            tour: 'b',
            enchere: null,
        });
    });

    it('passe la main sans enchères si le ruiné ne possédait rien', () => {
        const etat = ruine({});
        expect(etat).toMatchObject({
            phase: 'lancer',
            tour: 'b',
            enchere: null,
        });
    });

    it('partage l’avoir entre plusieurs créanciers', () => {
        const etat = suite(
            chance(14, { argent: { a: 60, b: 1500, c: 1500 } }),
            'a',
            { type: 'faillite' },
        );
        expect(etat.argent).toEqual({ a: 0, b: 1530, c: 1530 });
    });

    it('termine la partie quand il ne reste qu’un joueur', () => {
        const etat = suite(insolvable(endette({ faillis: ['c'] })), 'a', {
            type: 'faillite',
        });
        expect(etat.phase).toBe('fini');
        expect(jeu.attendus(etat)).toEqual([]);
        expect(jeu.classement(etat)).toEqual(['b', 'a', 'c']);
    });
});

describe('les échanges', () => {
    const depart = (surcharge: Partial<EtatMagnats> = {}) =>
        etatDe({ proprietaires: { 1: 'a', 3: 'b', 6: 'c' }, ...surcharge });
    const offre = { type: 'proposer', a: 'b', donne: [1], recoit: [3] };
    const cartes = { a: ['chance', 'caisse'], b: ['caisse'], c: [] } as Record<
        string,
        ('chance' | 'caisse')[]
    >;
    const propose = (surcharge: Partial<EtatMagnats> = {}, argent = 20) =>
        suite(depart(surcharge), 'a', { ...offre, argent });

    it('soumet l’offre à l’autre joueur', () => {
        const etat = propose();
        expect(etat.phase).toBe('echange');
        expect(etat.offre).toEqual({
            de: 'a',
            a: 'b',
            donne: [1],
            recoit: [3],
            argent: 20,
            sortiesDonnees: 0,
            sortiesRecues: 0,
            reprise: 'lancer',
        });
        expect(jeu.attendus(etat)).toEqual(['b']);
        expect(refus(etat, 'a', { type: 'accepter' })).toBe('pas_ton_tour');
        expect(refus(etat, 'b', { type: 'lancer' })).toBe('coup_invalide');
    });

    it('échange les biens et l’argent si l’offre est acceptée', () => {
        const etat = suite(propose(), 'b', { type: 'accepter' });
        expect(etat.proprietaires).toEqual({ 1: 'b', 3: 'a', 6: 'c' });
        expect(etat.argent).toEqual({ a: 1480, b: 1520, c: 1500 });
        expect(etat.phase).toBe('lancer');
        expect(etat.offre).toBeNull();
        expect(etat.journal.at(-1)).toEqual({
            type: 'echange',
            joueur: 'a',
            autre: 'b',
        });
        const inverse = suite(propose({}, -20), 'b', { type: 'accepter' });
        expect(inverse.argent).toEqual({ a: 1520, b: 1480, c: 1500 });
    });

    it('reprend le tour si l’offre est refusée', () => {
        const etat = suite(propose({ phase: 'fin' }), 'b', { type: 'refuser' });
        expect(etat.phase).toBe('fin');
        expect(etat.offre).toBeNull();
        expect(etat.proprietaires).toEqual({ 1: 'a', 3: 'b', 6: 'c' });
    });

    it('fait payer dix pour cent d’intérêt sur un bien hypothéqué reçu', () => {
        const gage = { hypotheques: [1, 3] };
        expect(interets(depart(gage), [1, 3, 6])).toBe(6);
        const etat = suite(propose(gage, 0), 'b', { type: 'accepter' });
        expect(etat.argent).toEqual({ a: 1497, b: 1497, c: 1500 });
        expect(etat.hypotheques).toEqual([1, 3]);
        expect(etat.exemptes).toEqual([1, 3]);
        expect(coutDeLevee(etat, 3)).toBe(30);
        const leve = suite(etat, 'a', { type: 'lever', case: 3 });
        expect(leve.argent.a).toBe(1467);
        expect(leve.exemptes).toEqual([1]);
        const plusTard = suite(
            suite({ ...etat, phase: 'fin' }, 'a', { type: 'finir' }),
            'a',
            { type: 'lever', case: 3 },
        );
        expect(plusTard.exemptes).toEqual([]);
        expect(plusTard.argent.a).toBe(1464);
        const fauche = { ...gage, argent: { a: 2, b: 1500, c: 1500 } };
        expect(refus(depart(fauche), 'a', { ...offre, argent: 0 })).toBe(
            'echange_invalide',
        );
        const pauvre = { ...gage, argent: { a: 1500, b: 2, c: 1500 } };
        expect(refus(depart(pauvre), 'a', { ...offre, argent: 0 })).toBe(
            'echange_invalide',
        );
    });

    it('laisse tout joueur en jeu proposer, même hors de son tour', () => {
        const deC = { ...offre, a: 'a', donne: [6], recoit: [1], argent: 0 };
        let etat = suite(depart({ phase: 'fin' }), 'c', deC);
        expect(etat).toMatchObject({ phase: 'echange', tour: 'a' });
        expect(etat.offre).toMatchObject({ de: 'c', a: 'a', reprise: 'fin' });
        expect(jeu.attendus(etat)).toEqual(['a']);
        expect(refus(etat, 'b', { ...offre, a: 'c', argent: 0 })).toBe(
            'pas_ton_tour',
        );
        expect(refus(etat, 'a', { ...offre, argent: 0 })).toBe('coup_invalide');
        etat = suite(etat, 'a', { type: 'accepter' });
        expect(etat.proprietaires).toEqual({ 1: 'c', 3: 'b', 6: 'a' });
        expect(etat).toMatchObject({ phase: 'fin', tour: 'a', offre: null });
        expect(etat.journal.at(-1)).toEqual({
            type: 'echange',
            joueur: 'c',
            autre: 'a',
        });
        const deB = { ...offre, a: 'c', donne: [3], recoit: [6], argent: 0 };
        const achat = depart({ phase: 'achat', retour: 'lancer' });
        const pendant = suite(achat, 'b', deB);
        expect(pendant.offre?.reprise).toBe('achat');
        expect(suite(pendant, 'c', { type: 'refuser' })).toMatchObject({
            phase: 'achat',
            retour: 'lancer',
        });
        expect(suite(pendant, 'c', { type: 'accepter' }).phase).toBe('achat');
    });

    it('ne laisse proposer ni un failli, ni pendant une enchère, ni un autre que le débiteur pendant une dette', () => {
        const deC = { ...offre, a: 'a', donne: [6], recoit: [1], argent: 0 };
        expect(refus(depart({ faillis: ['c'] }), 'c', deC)).toBe(
            'pas_ton_tour',
        );
        expect(refus(depart(), 'tele', deC)).toBe('pas_ton_tour');
        const enchere = depart({
            phase: 'encheres',
            enchere: {
                case: 39,
                mise: 0,
                meneur: null,
                actifs: ['a', 'b', 'c'],
                tourDe: 'a',
                passes: 0,
            },
        });
        expect(refus(enchere, 'c', deC)).toBe('pas_ton_tour');
        expect(refus(enchere, 'a', { ...offre, argent: 0 })).toBe(
            'coup_invalide',
        );
        const dette = depart({
            phase: 'dette',
            dette: {
                debiteur: 'a',
                montant: 5000,
                beneficiaires: [],
                puis: false,
            },
        });
        expect(refus(dette, 'c', deC)).toBe('pas_ton_tour');
        const offert = suite(dette, 'a', { ...offre, argent: 0 });
        expect(offert).toMatchObject({
            phase: 'echange',
            offre: { de: 'a', a: 'b', reprise: 'dette' },
        });
        expect(suite(offert, 'b', { type: 'refuser' }).phase).toBe('dette');
    });

    it('refuse la faillite à qui peut encore payer en liquidant', () => {
        const dette = depart({
            phase: 'dette',
            argent: { a: 0, b: 1500, c: 1500 },
            proprietaires: { 1: 'a', 3: 'a', 6: 'a' },
            niveaux: { 1: 1, 3: 1 },
            hypotheques: [6],
            dette: {
                debiteur: 'a',
                montant: 110,
                beneficiaires: ['b'],
                puis: false,
            },
        });
        expect(liquidites(dette, 'a')).toBe(30 + 30 + 25 + 25);
        expect(refus(dette, 'a', { type: 'faillite' })).toBe('peut_payer');
        expect(
            refus(
                {
                    ...dette,
                    dette: dette.dette && { ...dette.dette, montant: 111 },
                },
                'a',
                { type: 'faillite' },
            ),
        ).toBe('accepté');
    });

    it('échange des laissez-passer dans les deux sens', () => {
        const seuls = {
            type: 'proposer',
            a: 'b',
            donne: [],
            recoit: [],
            argent: 0,
        };
        const ouverte = suite(depart({ sorties: cartes }), 'a', {
            ...seuls,
            sortiesDonnees: 1,
            sortiesRecues: 1,
        });
        expect(ouverte.offre).toMatchObject({
            sortiesDonnees: 1,
            sortiesRecues: 1,
        });
        const etat = suite(ouverte, 'b', { type: 'accepter' });
        expect(etat.sorties).toEqual({
            a: ['caisse', 'caisse'],
            b: ['chance'],
            c: [],
        });
        const don = suite(
            suite(depart({ sorties: cartes }), 'a', {
                ...seuls,
                sortiesDonnees: 2,
                argent: -100,
            }),
            'b',
            { type: 'accepter' },
        );
        expect(don.sorties).toEqual({
            a: [],
            b: ['caisse', 'chance', 'caisse'],
            c: [],
        });
        expect(don.argent).toEqual({ a: 1600, b: 1400, c: 1500 });
        const trop = (champs: object) =>
            refus(depart({ sorties: cartes }), 'a', { ...seuls, ...champs });
        expect(trop({ sortiesDonnees: 3 })).toBe('echange_invalide');
        expect(trop({ sortiesRecues: 2 })).toBe('echange_invalide');
        expect(trop({ sortiesDonnees: -1 })).toBe('coup_invalide');
        expect(trop({ sortiesRecues: 0.5 })).toBe('coup_invalide');
        expect(trop({ sortiesRecues: 'une' })).toBe('coup_invalide');
        const perdue = {
            ...ouverte,
            sorties: { ...ouverte.sorties, b: [] },
        };
        expect(refus(perdue, 'b', { type: 'accepter' })).toBe(
            'echange_invalide',
        );
    });

    it('refuse d’accepter une offre devenue impossible', () => {
        const ouverte = propose();
        const change = suite(ouverte, 'b', { type: 'hypothequer', case: 3 });
        const ruine = { ...change, argent: { ...change.argent, a: 21 } };
        expect(refus(ruine, 'b', { type: 'accepter' })).toBe(
            'echange_invalide',
        );
        expect(suite(ruine, 'b', { type: 'refuser' }).phase).toBe('lancer');
    });

    it('refuse une offre mal écrite', () => {
        const mal = (champs: object) =>
            refus(depart(), 'a', { ...offre, argent: 0, ...champs });
        expect(mal({ a: 3 })).toBe('coup_invalide');
        expect(mal({ donne: 'tout' })).toBe('coup_invalide');
        expect(mal({ donne: [1, 1] })).toBe('coup_invalide');
        expect(mal({ recoit: [40] })).toBe('coup_invalide');
        expect(mal({ argent: 1.5 })).toBe('coup_invalide');
    });

    it('refuse une offre impossible', () => {
        const impossible = (
            champs: object,
            surcharge: Partial<EtatMagnats> = {},
        ) => refus(depart(surcharge), 'a', { ...offre, argent: 0, ...champs });
        expect(impossible({ a: 'a' })).toBe('echange_invalide');
        expect(impossible({}, { faillis: ['b'] })).toBe('echange_invalide');
        expect(impossible({ donne: [], recoit: [] })).toBe('echange_invalide');
        expect(impossible({ donne: [3] })).toBe('echange_invalide');
        expect(impossible({ recoit: [6] })).toBe('echange_invalide');
        expect(impossible({}, { niveaux: { 3: 1 } })).toBe('echange_invalide');
        expect(impossible({ argent: 1501 })).toBe('echange_invalide');
        expect(impossible({ argent: -1501 })).toBe('echange_invalide');
    });
});

describe('les vues et les coups automatiques', () => {
    it('montre tout sauf l’ordre des paquets', () => {
        const vue = jeu.vuePublique(
            etatDe({
                prison: { b: 1 },
                sorties: { a: ['chance'], b: [], c: [] },
            }),
        ) as Record<string, unknown>;
        expect(vue.prison).toEqual(['b']);
        expect(vue.sorties).toEqual({ a: 1, b: 0, c: 0 });
        expect(vue.argent).toEqual({ a: 1500, b: 1500, c: 1500 });
        expect(vue).not.toHaveProperty('paquets');
    });

    it('joue pour un absent', () => {
        const auto = (surcharge: Partial<EtatMagnats>, joueur = 'a') =>
            jeu.coupAutomatique?.(etatDe(surcharge), joueur);
        expect(auto({})).toEqual({ type: 'lancer' });
        expect(auto({ phase: 'fin' })).toEqual({ type: 'finir' });
        expect(auto({ phase: 'encheres' }, 'b')).toEqual({ type: 'passer' });
        expect(auto({ phase: 'echange' }, 'b')).toEqual({ type: 'refuser' });
        const achat = {
            phase: 'achat' as const,
            positions: { a: 3, b: 0, c: 0 },
        };
        expect(auto(achat)).toEqual({ type: 'acheter' });
        expect(auto({ ...achat, argent: { a: 10, b: 0, c: 0 } })).toEqual({
            type: 'encherir',
        });
        const dette = {
            phase: 'dette' as const,
            dette: {
                debiteur: 'a',
                montant: 100,
                beneficiaires: [],
                puis: false,
            },
            argent: { a: 10, b: 0, c: 0 },
        };
        expect(auto({ ...dette, argent: { a: 100, b: 0, c: 0 } })).toEqual({
            type: 'payer',
        });
        expect(
            auto({
                ...dette,
                proprietaires: { 1: 'a', 3: 'a' },
                niveaux: { 1: 1 },
            }),
        ).toEqual({ type: 'vendre', case: 1 });
        expect(auto({ ...dette, proprietaires: { 1: 'a' } })).toEqual({
            type: 'hypothequer',
            case: 1,
        });
        expect(auto(dette)).toEqual({ type: 'faillite' });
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
        const reglages = { capital: 1000, salaire: 100 };
        const etat = jeu.creer(
            ['a', 'b', 'c', 'd', 'e'].slice(0, jeu.joueursMin),
            { entier: () => 0 },
            reglages,
        ) as { regles: unknown };
        expect(etat.regles).toEqual(reglages);
    });
});

describe('partie à durée limitée', () => {
    const DIX = { ...lireReglages(jeu.options, null), duree: 10 };

    it('s’arrête après le nombre de tours de table choisi', () => {
        const avant = etatDe({ regles: DIX, phase: 'fin', passes: 28 });
        const encore = suite(avant, 'a', { type: 'finir' });
        expect(encore).toMatchObject({
            phase: 'lancer',
            tour: 'b',
            passes: 29,
        });
        const fin = suite({ ...encore, phase: 'fin' }, 'b', { type: 'finir' });
        expect(fin).toMatchObject({ phase: 'fini', passes: 30 });
        expect(jeu.attendus(fin)).toEqual([]);
        expect(
            suite(etatDe({ phase: 'fin', passes: 500 }), 'a', { type: 'finir' })
                .phase,
        ).toBe('lancer');
    });

    it('compte les tours de table des joueurs encore en jeu', () => {
        const avant = etatDe({
            regles: DIX,
            phase: 'fin',
            passes: 27,
            faillis: ['c'],
        });
        const encore = suite(avant, 'a', { type: 'finir' });
        expect(encore).toMatchObject({ phase: 'lancer', tour: 'b' });
        expect(encore.passes).toBeCloseTo(28.5);
        const fin = suite({ ...encore, phase: 'fin' }, 'b', { type: 'finir' });
        expect(fin.phase).toBe('fini');
    });

    it('classe alors les joueurs par fortune', () => {
        const fin = etatDe({
            regles: DIX,
            phase: 'fini',
            argent: { a: 100, b: 900, c: 0 },
            proprietaires: { 1: 'a', 3: 'a', 6: 'a', 5: 'b' },
            niveaux: { 1: 2 },
            hypotheques: [6],
            faillis: ['c'],
        });
        expect(fortune(fin, 'a')).toBe(100 + 60 + 60 + 50 + 2 * 50);
        expect(fortune(fin, 'b')).toBe(1100);
        expect(jeu.classement(fin)).toEqual(['b', 'a', 'c']);
        expect(jeu.bilan(fin)).toEqual({
            lignes: {
                a: {
                    points: 370,
                    texte: '370 $',
                    detail: '100 $ en poche · 3 biens',
                },
                b: {
                    points: 1100,
                    texte: '1100 $',
                    detail: '900 $ en poche · 1 bien',
                },
                c: { points: 0, texte: '0 $', detail: 'en faillite' },
            },
        });
    });
});

describe('troisième tour en prison', () => {
    it('ne laisse plus payer la caution avant de lancer', () => {
        const etat = etatDe({
            prison: { a: 2 },
            positions: { a: 10, b: 0, c: 0 },
        });
        expect(refus(etat, 'a', { type: 'caution' })).toBe('coup_invalide');
        expect(
            refus({ ...etat, prison: { a: 1 } }, 'a', { type: 'caution' }),
        ).toBe('accepté');
    });
});
