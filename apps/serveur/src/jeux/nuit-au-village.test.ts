import { describe, expect, it } from 'vitest';
import { ARBITRE, type Alea, lireReglages } from './jeu.ts';
import {
    DELAIS_VILLAGE,
    DELAI_ROLE_ABSENT_MS,
    type EtatVillage,
    type Mort,
    REGLAGES,
    composer,
    nuitAuVillage as jeu,
} from './nuit-au-village.ts';

const DEFAUTS = lireReglages(REGLAGES, null);
const ALEA_FIXE: Alea = { entier: () => 0 };
const TEMPS = { type: 'temps' };
const TOUS = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];

function etatDe(surcharge: Partial<EtatVillage> = {}): EtatVillage {
    return {
        regles: DEFAUTS,
        ordre: TOUS,
        roles: {
            a: 'loup',
            b: 'loup',
            c: 'voyante',
            d: 'sorciere',
            e: 'chasseur',
            f: 'villageois',
            g: 'villageois',
        },
        vivants: TOUS,
        phase: 'loups',
        nuit: 1,
        prets: [],
        votesLoups: {},
        victime: null,
        potions: { vie: true, mort: true },
        visions: [],
        amoureux: [],
        protege: null,
        dernierProtege: null,
        ancienBlesse: false,
        pouvoirsPerdus: false,
        morts: [],
        annonce: [],
        votes: {},
        candidats: [],
        tireur: null,
        retour: 'debat',
        gagnants: null,
        ...surcharge,
    };
}

function suite(etat: EtatVillage, joueur: string, coup: unknown): EtatVillage {
    const tour = jeu.jouer(etat, joueur, coup, ALEA_FIXE);
    if ('erreur' in tour) {
        throw new Error(`Refus inattendu : ${tour.erreur}`);
    }
    return tour.etat as EtatVillage;
}

function refus(
    etat: EtatVillage,
    joueur: string,
    coup: unknown,
): string | null {
    const tour = jeu.jouer(etat, joueur, coup, ALEA_FIXE);
    return 'erreur' in tour ? tour.erreur : null;
}

function enchainer(etat: EtatVillage, coups: [string, object][]): EtatVillage {
    return coups.reduce(
        (courant, [joueur, coup]) => suite(courant, joueur, coup),
        etat,
    );
}

const sans = (...partis: string[]) =>
    TOUS.filter((joueur) => !partis.includes(joueur));
const mort = (joueur: string, cause: Mort['cause']): Mort => ({
    joueur,
    role: etatDe().roles[joueur] as Mort['role'],
    cause,
});
const voter = (cible: unknown) => ({ type: 'voter', cible });

describe('distribution des rôles', () => {
    it('adapte la composition au nombre de joueurs', () => {
        const compte = (nombre: number) => {
            const roles = composer(nombre);
            return [
                'loup',
                'voyante',
                'sorciere',
                'chasseur',
                'villageois',
            ].map((role) => roles.filter((autre) => autre === role).length);
        };
        expect(compte(5)).toEqual([1, 1, 0, 0, 3]);
        expect(compte(6)).toEqual([1, 1, 1, 0, 3]);
        expect(compte(7)).toEqual([1, 1, 1, 1, 3]);
        expect(compte(8)).toEqual([2, 1, 1, 1, 3]);
        expect(compte(11)).toEqual([2, 1, 1, 1, 6]);
        expect(compte(12)).toEqual([3, 1, 1, 1, 6]);
    });

    it('donne un rôle secret à chacun et attend que tous soient prêts', () => {
        const etat = jeu.creer(TOUS, ALEA_FIXE) as EtatVillage;
        expect(Object.values(etat.roles).sort()).toEqual(composer(7).sort());
        expect(etat.phase).toBe('roles');
        expect(jeu.attendus(etat)).toEqual(TOUS);
        expect(jeu.classement(etat)).toBeNull();
        expect(jeu.echeance?.(etat)).toEqual({
            cle: 'roles-0-0-0',
            delaiMs: DELAIS_VILLAGE.roles,
            joueur: ARBITRE,
            coup: TEMPS,
        });
        expect(jeu.coupAutomatique?.(etat, 'a')).toEqual({ type: 'pret' });
        expect(refus(etat, 'a', { type: 'dormir' })).toBe('coup_invalide');
        expect(refus(etat, ARBITRE, { type: 'suite' })).toBe('coup_invalide');
        const un = suite(etat, 'a', { type: 'pret' });
        expect(un.phase).toBe('roles');
        expect(refus(un, 'a', { type: 'pret' })).toBe('pas_ton_tour');
        const nuit = enchainer(
            un,
            sans('a').map((joueur) => [joueur, { type: 'pret' }]),
        );
        expect(nuit).toMatchObject({ phase: 'voyante', nuit: 1, prets: [] });
        expect(suite(etat, ARBITRE, TEMPS).phase).toBe('voyante');
    });

    it('ne montre à chacun que ce que son rôle lui permet', () => {
        const etat = etatDe({
            phase: 'sorciere',
            victime: 'f',
            votesLoups: { a: 'f' },
            visions: [{ cible: 'a', role: 'loup' }],
        });
        expect(jeu.vuePrivee(etat, 'a')).toEqual({
            role: 'loup',
            meute: ['a', 'b'],
            votesLoups: { a: 'f' },
            visions: [],
            potions: null,
            victime: null,
            amour: null,
            couple: [],
            interdit: null,
        });
        expect(jeu.vuePrivee(etat, 'c')).toMatchObject({
            role: 'voyante',
            meute: [],
            visions: [{ cible: 'a', role: 'loup' }],
        });
        expect(jeu.vuePrivee(etat, 'd')).toMatchObject({
            role: 'sorciere',
            potions: { vie: true, mort: true },
            victime: 'f',
        });
        expect(jeu.vuePrivee({ ...etat, phase: 'aube' }, 'd')).toMatchObject({
            victime: null,
        });
        expect(jeu.vuePrivee(etat, 'tele')).toMatchObject({
            role: null,
            meute: [],
        });
        expect(jeu.vuePublique(etat)).toMatchObject({
            phase: 'sorciere',
            vivants: TOUS,
            votes: null,
            roles: null,
            composition: [
                'loup',
                'loup',
                'voyante',
                'sorciere',
                'chasseur',
                'villageois',
                'villageois',
            ],
        });
    });
});

describe('nuit', () => {
    it('laisse la voyante sonder un joueur', () => {
        const etat = etatDe({ phase: 'voyante' });
        expect(jeu.attendus(etat)).toEqual(['c']);
        expect(jeu.echeance?.(etat)?.delaiMs).toBe(DELAIS_VILLAGE.voyante);
        expect(refus(etat, 'a', { type: 'sonder', cible: 'b' })).toBe(
            'pas_ton_tour',
        );
        expect(refus(etat, 'c', { type: 'viser', cible: 'a' })).toBe(
            'coup_invalide',
        );
        expect(refus(etat, 'c', { type: 'sonder', cible: 'c' })).toBe(
            'coup_invalide',
        );
        expect(refus(etat, 'c', { type: 'sonder', cible: 'z' })).toBe(
            'coup_invalide',
        );
        expect(refus(etat, 'c', { type: 'sonder', cible: 4 })).toBe(
            'coup_invalide',
        );
        const vu = suite(etat, 'c', { type: 'sonder', cible: 'a' });
        expect(vu.visions).toEqual([{ cible: 'a', role: 'loup' }]);
        expect(vu.phase).toBe('loups');
        expect(suite(etat, ARBITRE, TEMPS).phase).toBe('loups');
    });

    it('garde le rythme de la nuit quand la voyante est morte', () => {
        const etat = etatDe({ phase: 'voyante', vivants: sans('c') });
        expect(jeu.attendus(etat)).toEqual([]);
        expect(jeu.echeance?.(etat)?.delaiMs).toBe(DELAI_ROLE_ABSENT_MS);
        expect(
            jeu.echeance?.(etatDe({ phase: 'sorciere', vivants: sans('d') }))
                ?.delaiMs,
        ).toBe(DELAI_ROLE_ABSENT_MS);
    });

    it('fait choisir une victime aux loups', () => {
        const etat = etatDe();
        expect(jeu.attendus(etat)).toEqual(['a', 'b']);
        expect(refus(etat, 'c', { type: 'devorer', cible: 'f' })).toBe(
            'pas_ton_tour',
        );
        expect(refus(etat, 'a', { type: 'mordre', cible: 'f' })).toBe(
            'coup_invalide',
        );
        expect(refus(etat, 'a', { type: 'devorer', cible: 'b' })).toBe(
            'coup_invalide',
        );
        expect(refus(etat, 'a', { type: 'devorer', cible: 'z' })).toBe(
            'coup_invalide',
        );
        const un = suite(etat, 'a', { type: 'devorer', cible: 'g' });
        expect(un.votesLoups).toEqual({ a: 'g' });
        expect(refus(un, 'a', { type: 'devorer', cible: 'f' })).toBe(
            'pas_ton_tour',
        );
        expect(suite(un, 'b', { type: 'devorer', cible: 'g' })).toMatchObject({
            phase: 'sorciere',
            victime: 'g',
        });
        expect(suite(un, 'b', { type: 'devorer', cible: 'f' }).victime).toBe(
            'f',
        );
        expect(suite(un, ARBITRE, TEMPS).victime).toBe('g');
        expect(suite(etat, ARBITRE, TEMPS)).toMatchObject({
            phase: 'sorciere',
            victime: null,
        });
    });

    it('donne à la sorcière une potion de vie et une de mort', () => {
        const etat = etatDe({ phase: 'sorciere', victime: 'f' });
        expect(jeu.attendus(etat)).toEqual(['d']);
        const potion = (contenu: object, depart = etat) =>
            refus(depart, 'd', { type: 'potion', ...contenu });
        expect(refus(etat, 'a', { type: 'potion' })).toBe('pas_ton_tour');
        expect(refus(etat, 'd', { type: 'sort' })).toBe('coup_invalide');
        expect(potion({ poison: 'd' })).toBe('coup_invalide');
        expect(potion({ poison: 'z' })).toBe('coup_invalide');
        expect(potion({ poison: 3 })).toBe('coup_invalide');
        expect(
            potion(
                { sauver: true },
                { ...etat, potions: { vie: false, mort: true } },
            ),
        ).toBe('coup_invalide');
        expect(potion({ sauver: true }, { ...etat, victime: null })).toBe(
            'coup_invalide',
        );
        expect(
            potion(
                { poison: 'a' },
                { ...etat, potions: { vie: true, mort: false } },
            ),
        ).toBe('coup_invalide');

        const rien = suite(etat, 'd', { type: 'potion', poison: null });
        expect(rien).toMatchObject({
            phase: 'aube',
            annonce: ['f'],
            vivants: sans('f'),
            morts: [mort('f', 'loups')],
            potions: { vie: true, mort: true },
        });
        const sauve = suite(etat, 'd', { type: 'potion', sauver: true });
        expect(sauve).toMatchObject({
            annonce: [],
            vivants: TOUS,
            potions: { vie: false, mort: true },
        });
        const double = suite(etat, 'd', { type: 'potion', poison: 'a' });
        expect(double).toMatchObject({
            annonce: ['f', 'a'],
            morts: [mort('f', 'loups'), mort('a', 'poison')],
            potions: { vie: true, mort: false },
        });
        expect(suite(etat, 'd', { type: 'potion', poison: 'f' }).morts).toEqual(
            [mort('f', 'poison')],
        );
        expect(suite(etat, ARBITRE, TEMPS).annonce).toEqual(['f']);
    });
});

describe('jour', () => {
    const aube = (surcharge: Partial<EtatVillage> = {}) =>
        etatDe({
            phase: 'aube',
            vivants: sans('f'),
            morts: [mort('f', 'loups')],
            annonce: ['f'],
            ...surcharge,
        });

    it('annonce les morts de la nuit puis ouvre le débat', () => {
        const etat = aube();
        expect(jeu.attendus(etat)).toEqual(TOUS);
        expect(jeu.coupAutomatique?.(etat, 'a')).toEqual({ type: 'suite' });
        expect(jeu.echeance?.(etat)).toEqual({
            cle: 'aube-1-1-0',
            delaiMs: DELAIS_VILLAGE.aube,
            joueur: ARBITRE,
            coup: TEMPS,
        });
        expect(refus(etat, 'intrus', { type: 'suite' })).toBe('pas_ton_tour');
        expect(refus(etat, 'a', { type: 'pret' })).toBe('coup_invalide');
        expect(suite(etat, 'f', { type: 'suite' })).toMatchObject({
            phase: 'debat',
            prets: [],
        });
        expect(suite(etat, ARBITRE, TEMPS).phase).toBe('debat');
    });

    it('laisse le chasseur tirer en mourant', () => {
        const etat = suite(
            aube({
                vivants: sans('e'),
                morts: [mort('e', 'loups')],
                annonce: ['e'],
            }),
            'a',
            { type: 'suite' },
        );
        expect(etat).toMatchObject({
            phase: 'chasseur',
            tireur: 'e',
            retour: 'debat',
        });
        expect(jeu.attendus(etat)).toEqual(['e']);
        expect(refus(etat, 'a', { type: 'tirer', cible: 'f' })).toBe(
            'pas_ton_tour',
        );
        expect(refus(etat, 'e', { type: 'viser', cible: 'a' })).toBe(
            'coup_invalide',
        );
        expect(refus(etat, 'e', { type: 'tirer', cible: 'e' })).toBe(
            'coup_invalide',
        );
        const tir = suite(etat, 'e', { type: 'tirer', cible: 'a' });
        expect(tir).toMatchObject({
            phase: 'debat',
            tireur: null,
            annonce: ['a'],
            morts: [mort('e', 'loups'), mort('a', 'chasseur')],
        });
        expect(suite(etat, ARBITRE, TEMPS)).toMatchObject({
            phase: 'debat',
            vivants: sans('e', 'a'),
            annonce: ['a'],
            tireur: null,
        });
    });

    it('passe au vote quand la majorité des vivants le demande', () => {
        const etat = etatDe({ phase: 'debat', vivants: sans('f') });
        expect(jeu.attendus(etat)).toEqual(sans('f'));
        expect(jeu.coupAutomatique?.(etat, 'a')).toBeNull();
        expect(refus(etat, 'f', { type: 'pret' })).toBe('pas_ton_tour');
        expect(refus(etat, 'a', { type: 'suite' })).toBe('coup_invalide');
        const trois = enchainer(etat, [
            ['a', { type: 'pret' }],
            ['b', { type: 'pret' }],
            ['c', { type: 'pret' }],
        ]);
        expect(trois.phase).toBe('debat');
        expect(suite(trois, 'd', { type: 'pret' }).phase).toBe('vote');
        expect(suite(etat, ARBITRE, TEMPS).phase).toBe('vote');
    });

    it('élimine le joueur le plus désigné, personne en cas d’égalité si la règle le dit', () => {
        const etat = etatDe({
            regles: { ...DEFAUTS, egalite: 0 },
            phase: 'vote',
            vivants: ['a', 'c', 'd', 'g'],
        });
        expect(refus(etat, 'b', voter('a'))).toBe('pas_ton_tour');
        expect(refus(etat, 'a', { type: 'crier', cible: 'c' })).toBe(
            'coup_invalide',
        );
        expect(refus(etat, 'a', voter('a'))).toBe('coup_invalide');
        expect(refus(etat, 'a', voter('b'))).toBe('coup_invalide');
        const trois = enchainer(etat, [
            ['a', voter('c')],
            ['c', voter('a')],
            ['d', voter('a')],
        ]);
        expect(trois.phase).toBe('vote');
        expect(jeu.attendus(trois)).toEqual(['g']);
        expect(jeu.vuePublique(trois)).toMatchObject({
            votants: ['a', 'c', 'd'],
            votes: null,
        });
        const verdict = suite(trois, 'g', voter('c'));
        expect(verdict.phase).toBe('verdict');
        expect(verdict.annonce).toEqual([]);
        expect(verdict.vivants).toEqual(['a', 'c', 'd', 'g']);
        const tranche = suite(trois, 'g', voter('a'));
        expect(tranche).toMatchObject({
            phase: 'verdict',
            annonce: ['a'],
            vivants: ['c', 'd', 'g'],
        });
        expect(jeu.vuePublique(tranche)).toMatchObject({
            votes: { a: 'c', c: 'a', d: 'a', g: 'a' },
        });
        expect(suite(trois, ARBITRE, TEMPS).annonce).toEqual(['a']);
        expect(suite(etat, ARBITRE, TEMPS).annonce).toEqual([]);
    });

    it('rouvre la nuit après le verdict, chasseur compris', () => {
        const verdict = etatDe({
            phase: 'verdict',
            vivants: sans('f', 'g'),
            morts: [mort('f', 'loups'), mort('g', 'vote')],
            annonce: ['g'],
            votes: { a: 'g' },
        });
        expect(suite(verdict, 'a', { type: 'suite' })).toMatchObject({
            phase: 'voyante',
            nuit: 2,
            votes: {},
            annonce: ['g'],
        });
        const chasseur = suite(
            { ...verdict, vivants: sans('f', 'e'), annonce: ['e'] },
            ARBITRE,
            TEMPS,
        );
        expect(chasseur).toMatchObject({ phase: 'chasseur', retour: 'nuit' });
        expect(
            suite(chasseur, 'e', { type: 'tirer', cible: 'a' }),
        ).toMatchObject({ phase: 'voyante', nuit: 2, annonce: ['a'] });
    });
});

describe('fin de partie', () => {
    it('donne la victoire au village quand il n’y a plus de loup', () => {
        const etat = suite(
            etatDe({
                phase: 'verdict',
                vivants: ['c', 'f', 'g'],
                morts: [
                    mort('b', 'vote'),
                    mort('d', 'loups'),
                    mort('e', 'loups'),
                    mort('a', 'vote'),
                ],
                annonce: ['a'],
            }),
            'c',
            { type: 'suite' },
        );
        expect(etat).toMatchObject({ phase: 'fini', gagnants: 'village' });
        expect(jeu.classement(etat)).toEqual([
            'c',
            'f',
            'g',
            'd',
            'e',
            'a',
            'b',
        ]);
        expect(jeu.attendus(etat)).toEqual([]);
        expect(jeu.echeance?.(etat)).toBeNull();
        expect(refus(etat, 'a', { type: 'suite' })).toBe('partie_terminee');
        expect(jeu.vuePublique(etat)).toMatchObject({
            roles: etat.roles,
            gagnants: 'village',
        });
    });

    it('ne donne la victoire aux loups que lorsqu’il ne reste qu’eux', () => {
        const aEgalite = suite(
            etatDe({
                phase: 'aube',
                vivants: ['a', 'b', 'c', 'g'],
                annonce: ['f'],
            }),
            ARBITRE,
            TEMPS,
        );
        expect(aEgalite).toMatchObject({ phase: 'debat', gagnants: null });
        const etat = suite(
            etatDe({ phase: 'aube', vivants: ['a', 'b'], annonce: ['f'] }),
            ARBITRE,
            TEMPS,
        );
        expect(etat).toMatchObject({ phase: 'fini', gagnants: 'loups' });
        expect(jeu.classement(etat)).toEqual([
            'a',
            'b',
            'c',
            'd',
            'e',
            'f',
            'g',
        ]);
    });

    it('ne fait gagner aucun camp quand plus personne n’est en vie', () => {
        const fin = suite(
            etatDe({
                phase: 'chasseur',
                vivants: [],
                tireur: 'e',
                retour: 'nuit',
            }),
            ARBITRE,
            TEMPS,
        );
        expect(fin).toMatchObject({ phase: 'fini', gagnants: 'personne' });
        expect(jeu.bilan(fin)).toMatchObject({
            titre: 'Plus personne n’est en vie : aucun camp ne gagne',
            gagnants: [],
        });
    });
});

describe('rythme', () => {
    it('allonge ou raccourcit les délais selon le réglage', () => {
        const etat = etatDe({ regles: { rythme: 200 } });
        const normal = etatDe();
        expect(jeu.echeance?.(etat)?.delaiMs).toBe(
            (jeu.echeance?.(normal)?.delaiMs as number) * 2,
        );
    });
});

describe('choix des rôles', () => {
    const avec = (reglages: Record<string, number>) => ({
        ...DEFAUTS,
        ...reglages,
    });

    it('compose le village demandé, sans jamais donner la majorité aux loups', () => {
        expect(composer(6, avec({ loups: 4 }))).toEqual([
            'loup',
            'loup',
            'voyante',
            'sorciere',
            'villageois',
            'villageois',
        ]);
        expect(composer(1)).toEqual(['loup']);
        expect(
            composer(
                8,
                avec({
                    loups: 1,
                    voyante: 0,
                    sorciere: 0,
                    chasseur: 1,
                    cupidon: 1,
                    garde: 1,
                    ancien: 1,
                }),
            ),
        ).toEqual([
            'loup',
            'chasseur',
            'cupidon',
            'garde',
            'ancien',
            'villageois',
            'villageois',
            'villageois',
        ]);
        expect(
            composer(3, avec({ cupidon: 1, garde: 1, ancien: 1, sorciere: 1 })),
        ).toEqual(['loup', 'voyante', 'sorciere']);
    });

    it('distribue les rôles choisis au lancement', () => {
        const etat = jeu.creer(
            ['a', 'b', 'c', 'd', 'e'],
            ALEA_FIXE,
            avec({ cupidon: 1, garde: 1 }),
        ) as EtatVillage;
        expect(Object.values(etat.roles).sort()).toEqual(
            ['cupidon', 'garde', 'loup', 'villageois', 'voyante'].sort(),
        );
        expect(jeu.vuePublique(etat)).toMatchObject({
            composition: ['loup', 'voyante', 'cupidon', 'garde', 'villageois'],
            amoureux: [],
        });
    });
});

describe('Cupidon et les amoureux', () => {
    const roles: EtatVillage['roles'] = {
        a: 'loup',
        b: 'loup',
        c: 'voyante',
        d: 'cupidon',
        e: 'chasseur',
        f: 'villageois',
        g: 'villageois',
    };
    const unir = (cibles: unknown) => ({ type: 'unir', cibles });

    it('ouvre la première nuit par Cupidon, et seulement la première', () => {
        const debut = etatDe({
            roles,
            phase: 'roles',
            nuit: 0,
            prets: sans('g'),
        });
        const nuit = suite(debut, 'g', { type: 'pret' });
        expect(nuit).toMatchObject({ phase: 'cupidon', nuit: 1 });
        expect(jeu.attendus(nuit)).toEqual(['d']);
        expect(suite(nuit, ARBITRE, TEMPS).phase).toBe('voyante');
        expect(
            suite(etatDe({ roles, phase: 'verdict', nuit: 1 }), 'a', {
                type: 'suite',
            }),
        ).toMatchObject({ phase: 'voyante', nuit: 2 });
    });

    it('unit deux joueurs vivants et différents', () => {
        const etat = etatDe({ roles, phase: 'cupidon', vivants: sans('g') });
        expect(refus(etat, 'd', { type: 'aimer', cibles: ['a', 'f'] })).toBe(
            'coup_invalide',
        );
        expect(refus(etat, 'd', unir('a'))).toBe('coup_invalide');
        expect(refus(etat, 'd', unir(['a']))).toBe('coup_invalide');
        expect(refus(etat, 'd', unir(['a', 'a']))).toBe('coup_invalide');
        expect(refus(etat, 'd', unir(['a', 'g']))).toBe('coup_invalide');
        const uni = suite(etat, 'd', unir(['a', 'f']));
        expect(uni).toMatchObject({ phase: 'voyante', amoureux: ['a', 'f'] });
        expect(jeu.vuePrivee(uni, 'a')).toMatchObject({ amour: 'f' });
        expect(jeu.vuePrivee(uni, 'f')).toMatchObject({ amour: 'a' });
        expect(jeu.vuePrivee(uni, 'b')).toMatchObject({ amour: null });
        expect(jeu.vuePrivee(uni, 'd')).toMatchObject({
            couple: ['a', 'f'],
            amour: null,
        });
    });

    it('fait mourir de chagrin celui qui reste', () => {
        const aube = suite(
            etatDe({
                roles,
                phase: 'loups',
                amoureux: ['f', 'e'],
                votesLoups: { a: 'f' },
            }),
            'b',
            { type: 'devorer', cible: 'f' },
        );
        expect(aube.phase).toBe('aube');
        expect(aube.annonce).toEqual(['f', 'e']);
        expect(aube.morts).toEqual([
            { joueur: 'f', role: 'villageois', cause: 'loups' },
            { joueur: 'e', role: 'chasseur', cause: 'chagrin' },
        ]);
        expect(suite(aube, 'a', { type: 'suite' })).toMatchObject({
            phase: 'chasseur',
            tireur: 'e',
        });
    });

    it('ne tue pas deux fois un amoureux déjà mort de chagrin', () => {
        const aube = suite(
            etatDe({
                phase: 'sorciere',
                victime: 'f',
                amoureux: ['f', 'g'],
            }),
            'd',
            { type: 'potion', sauver: false, poison: 'g' },
        );
        expect(aube.morts.map((mort) => mort.cause)).toEqual([
            'loups',
            'chagrin',
        ]);
        expect(aube.annonce).toEqual(['f', 'g']);
        expect(aube.potions.mort).toBe(false);
    });

    it('donne la victoire aux amoureux de camps opposés restés seuls', () => {
        const fin = suite(
            etatDe({
                phase: 'verdict',
                vivants: ['a', 'f'],
                amoureux: ['a', 'f'],
                annonce: [],
            }),
            'a',
            { type: 'suite' },
        );
        expect(fin).toMatchObject({ phase: 'fini', gagnants: 'amoureux' });
        expect(jeu.classement(fin)?.slice(0, 2)).toEqual(['a', 'f']);
        expect(jeu.bilan(fin)).toMatchObject({
            titre: 'Les amoureux ont survécu à tout le monde',
            gagnants: ['a', 'f'],
            lignes: {
                a: {
                    points: null,
                    texte: 'Loup-garou',
                    detail: 'en vie · amoureux',
                },
                g: { texte: 'Villageois', detail: 'mort' },
            },
        });
        expect(jeu.vuePublique(fin)).toMatchObject({ amoureux: ['a', 'f'] });
        expect(
            suite(
                etatDe({
                    phase: 'verdict',
                    vivants: ['f', 'g'],
                    amoureux: ['f', 'g'],
                }),
                'f',
                { type: 'suite' },
            ),
        ).toMatchObject({ phase: 'fini', gagnants: 'village' });
    });
});

describe('garde et ancien', () => {
    const roles: EtatVillage['roles'] = {
        a: 'loup',
        b: 'loup',
        c: 'voyante',
        d: 'garde',
        e: 'ancien',
        f: 'villageois',
        g: 'villageois',
    };
    const proteger = (cible: unknown) => ({ type: 'proteger', cible });

    it('fait passer le garde après la voyante', () => {
        const etat = etatDe({ roles, phase: 'voyante' });
        const garde = suite(etat, 'c', { type: 'sonder', cible: 'a' });
        expect(garde.phase).toBe('garde');
        expect(jeu.attendus(garde)).toEqual(['d']);
        expect(suite(etat, ARBITRE, TEMPS).phase).toBe('garde');
        expect(suite(garde, ARBITRE, TEMPS).phase).toBe('loups');
    });

    it('protège un joueur des loups, jamais deux nuits de suite', () => {
        const etat = etatDe({ roles, phase: 'garde', dernierProtege: 'f' });
        expect(refus(etat, 'd', { type: 'veiller', cible: 'e' })).toBe(
            'coup_invalide',
        );
        expect(refus(etat, 'd', proteger('zzz'))).toBe('coup_invalide');
        expect(refus(etat, 'd', proteger('f'))).toBe('coup_invalide');
        expect(jeu.vuePrivee(etat, 'd')).toMatchObject({ interdit: 'f' });
        const veille = suite(etat, 'd', proteger('g'));
        expect(veille).toMatchObject({ phase: 'loups', protege: 'g' });
        const aube = enchainer(veille, [
            ['a', { type: 'devorer', cible: 'g' }],
            ['b', { type: 'devorer', cible: 'g' }],
        ]);
        expect(aube).toMatchObject({
            phase: 'aube',
            annonce: [],
            victime: null,
        });
        const nuitSuivante = enchainer(aube, [
            ['a', { type: 'suite' }],
            ['a', { type: 'pret' }],
            ['b', { type: 'pret' }],
            ['c', { type: 'pret' }],
            ['d', { type: 'pret' }],
            [ARBITRE, TEMPS],
            [ARBITRE, TEMPS],
        ]);
        expect(nuitSuivante).toMatchObject({
            phase: 'voyante',
            protege: null,
            dernierProtege: 'g',
        });
    });

    it('garde le rythme de la nuit quand le garde est mort', () => {
        const etat = etatDe({ roles, phase: 'garde', vivants: sans('d') });
        expect(jeu.attendus(etat)).toEqual([]);
        expect(jeu.echeance?.(etat)?.delaiMs).toBe(DELAI_ROLE_ABSENT_MS);
    });

    it('laisse l’ancien survivre à la première attaque seulement', () => {
        const attaque = etatDe({
            roles,
            phase: 'loups',
            votesLoups: { a: 'e' },
        });
        const aube = suite(attaque, 'b', { type: 'devorer', cible: 'e' });
        expect(aube).toMatchObject({
            phase: 'aube',
            annonce: [],
            ancienBlesse: true,
        });
        expect(aube.vivants).toContain('e');
        const seconde = suite({ ...attaque, ancienBlesse: true }, 'b', {
            type: 'devorer',
            cible: 'e',
        });
        expect(seconde.annonce).toEqual(['e']);
    });

    it('passe du vote des loups à l’aube quand il n’y a pas de sorcière', () => {
        const etat = etatDe({ roles, phase: 'loups' });
        expect(suite(etat, ARBITRE, TEMPS)).toMatchObject({
            phase: 'aube',
            annonce: [],
        });
    });

    it('ouvre la nuit par les loups quand il n’y a ni voyante ni garde', () => {
        const nuit = suite(
            etatDe({
                roles: { ...roles, c: 'villageois', d: 'villageois' },
                phase: 'roles',
                nuit: 0,
                prets: sans('g'),
            }),
            'g',
            { type: 'pret' },
        );
        expect(nuit).toMatchObject({ phase: 'loups', nuit: 1 });
    });
});

describe('variantes du village', () => {
    it('garde secret le rôle des morts jusqu’à la fin', () => {
        const morts = [mort('f', 'loups')];
        const etat = etatDe({
            regles: { ...DEFAUTS, revelation: 0 },
            phase: 'aube',
            vivants: sans('f'),
            morts,
        });
        expect(jeu.vuePublique(etat)).toMatchObject({
            morts: [{ joueur: 'f', role: null, cause: 'loups' }],
        });
        expect(
            jeu.vuePublique({ ...etat, phase: 'fini', gagnants: 'village' }),
        ).toMatchObject({ morts });
    });

    it('tire au sort en cas d’égalité quand la règle le demande', () => {
        const etat = etatDe({
            regles: { ...DEFAUTS, egalite: 1 },
            phase: 'vote',
            votes: { a: 'f', b: 'g', c: 'f', d: 'g', e: 'a', f: 'a' },
        });
        const tour = jeu.jouer(etat, 'g', voter('b'), { entier: () => 2 });
        expect('etat' in tour && (tour.etat as EtatVillage).annonce).toEqual([
            'g',
        ]);
    });

    it('règle la durée du débat à part', () => {
        expect(
            jeu.echeance?.(
                etatDe({
                    regles: { ...DEFAUTS, debat: 300_000, rythme: 50 },
                    phase: 'debat',
                }),
            )?.delaiMs,
        ).toBe(300_000);
    });
});

describe('bilan', () => {
    it('donne le camp gagnant, le rôle et le sort de chacun', () => {
        const fin = etatDe({
            phase: 'fini',
            gagnants: 'loups',
            vivants: ['a', 'b', 'f'],
        });
        expect(jeu.bilan(fin)).toMatchObject({
            titre: 'Les loups-garous ont dévoré le village',
            equipes: [
                {
                    nom: 'Village',
                    joueurs: ['c', 'd', 'e', 'f', 'g'],
                    texte: '1 en vie sur 5',
                    gagnante: false,
                },
                {
                    nom: 'Loups-garous',
                    joueurs: ['a', 'b'],
                    texte: '2 en vie sur 2',
                    gagnante: true,
                },
            ],
            gagnants: ['a', 'b'],
        });
        expect(
            jeu.bilan({ ...fin, gagnants: 'village', vivants: ['c'] }),
        ).toMatchObject({
            titre: 'Le village a chassé les loups-garous',
            gagnants: ['c', 'd', 'e', 'f', 'g'],
            lignes: { c: { texte: 'Voyante', detail: 'en vie' } },
        });
    });
});

describe('règles du livret', () => {
    it('fait revoter entre les ex æquo, puis n’élimine personne', () => {
        const etat = etatDe({ phase: 'vote', vivants: ['a', 'c', 'd', 'g'] });
        const second = enchainer(etat, [
            ['a', voter('c')],
            ['c', voter('a')],
            ['d', voter('a')],
            ['g', voter('c')],
        ]);
        expect(second).toMatchObject({
            phase: 'vote',
            votes: {},
            candidats: ['a', 'c'],
            vivants: ['a', 'c', 'd', 'g'],
        });
        expect(jeu.vuePublique(second)).toMatchObject({
            candidats: ['a', 'c'],
        });
        expect(jeu.echeance?.(second)?.cle).toBe('vote-1-0-2');
        expect(refus(second, 'd', voter('g'))).toBe('coup_invalide');
        const encore = enchainer(second, [
            ['a', voter('c')],
            ['c', voter('a')],
            ['d', voter('a')],
            ['g', voter('c')],
        ]);
        expect(encore).toMatchObject({
            phase: 'verdict',
            annonce: [],
            candidats: [],
        });
        const tranche = enchainer(second, [
            ['a', voter('c')],
            ['c', voter('a')],
            ['d', voter('c')],
            ['g', voter('c')],
        ]);
        expect(tranche).toMatchObject({ phase: 'verdict', annonce: ['c'] });
    });

    it('tire au sort la proie quand les loups ne s’accordent pas', () => {
        const aube = jeu.jouer(
            etatDe({
                roles: { ...etatDe().roles, d: 'villageois' },
                votesLoups: { a: 'f' },
            }),
            'b',
            { type: 'devorer', cible: 'g' },
            { entier: () => 1 },
        );
        expect('etat' in aube && (aube.etat as EtatVillage).annonce).toEqual([
            'g',
        ]);
    });

    it('interdit à un amoureux de s’en prendre à son aimé', () => {
        const amoureux = ['a', 'f'];
        expect(
            refus(etatDe({ phase: 'vote', amoureux }), 'a', voter('f')),
        ).toBe('coup_invalide');
        expect(
            refus(etatDe({ phase: 'loups', amoureux }), 'a', {
                type: 'devorer',
                cible: 'f',
            }),
        ).toBe('coup_invalide');
        expect(
            refus(
                etatDe({
                    phase: 'sorciere',
                    amoureux: ['d', 'f'],
                    victime: 'g',
                }),
                'd',
                { type: 'potion', sauver: false, poison: 'f' },
            ),
        ).toBe('coup_invalide');
        const tir = etatDe({
            phase: 'chasseur',
            tireur: 'e',
            vivants: sans('e'),
            amoureux: ['e', 'a'],
        });
        expect(refus(tir, 'e', { type: 'tirer', cible: 'a' })).toBe(
            'coup_invalide',
        );
        expect(suite(tir, ARBITRE, TEMPS).annonce).toEqual(['b']);
    });

    it('retire leurs pouvoirs aux villageois quand le village tue l’ancien', () => {
        const roles: EtatVillage['roles'] = {
            ...etatDe().roles,
            g: 'ancien',
        };
        const verdict = enchainer(
            etatDe({ roles, phase: 'vote', vivants: ['a', 'c', 'e', 'g'] }),
            [
                ['a', voter('g')],
                ['c', voter('g')],
                ['e', voter('g')],
                ['g', voter('a')],
            ],
        );
        expect(verdict).toMatchObject({
            phase: 'verdict',
            annonce: ['g'],
            pouvoirsPerdus: true,
        });
        expect(jeu.vuePublique(verdict)).toMatchObject({
            pouvoirsPerdus: true,
        });
        const nuit = suite(verdict, 'a', { type: 'suite' });
        expect(nuit.phase).toBe('voyante');
        expect(jeu.attendus(nuit)).toEqual([]);
        expect(jeu.echeance?.(nuit)?.delaiMs).toBe(DELAI_ROLE_ABSENT_MS);
        const chasseurMort = suite(
            etatDe({
                roles,
                pouvoirsPerdus: true,
                phase: 'aube',
                vivants: sans('e', 'g'),
                annonce: ['e'],
            }),
            'a',
            { type: 'suite' },
        );
        expect(chasseurMort).toMatchObject({ phase: 'debat', tireur: null });
        const parLesLoups = suite(
            etatDe({
                roles,
                ancienBlesse: true,
                phase: 'loups',
                votesLoups: { a: 'g' },
                vivants: sans('d'),
            }),
            'b',
            { type: 'devorer', cible: 'g' },
        );
        expect(parLesLoups.pouvoirsPerdus).toBe(false);
    });
});
