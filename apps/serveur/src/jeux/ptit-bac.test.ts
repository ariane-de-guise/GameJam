import { describe, expect, it } from 'vitest';
import { ARBITRE, type Alea, lireReglages } from './jeu.ts';
import { LISTES } from './listes.ts';
import {
    CATEGORIES_PAR_MANCHE,
    DELAI_ECRITURE_MS,
    DELAI_VOTE_BAC_MS,
    type EtatBac,
    LETTRES_BAC,
    MANCHES_BAC,
    cleDeDoublon,
    etatDeReponse,
    ptitBac as jeu,
    pointsDeReponse,
    seuilDeContestation,
} from './ptit-bac.ts';

const ALEA_FIXE: Alea = { entier: () => 0 };

function etatDe(surcharge: Partial<EtatBac> = {}): EtatBac {
    return {
        regles: lireReglages(jeu.options, null),
        ordre: ['a', 'b', 'c'],
        phase: 'ecriture',
        manche: 1,
        lettre: 'P',
        lettresVues: ['P'],
        categories: ['Fruits', 'Pays'],
        categoriesVues: ['Fruits', 'Pays'],
        reponses: { a: ['', ''], b: ['', ''], c: ['', ''] },
        prets: [],
        verdicts: {},
        refus: {},
        contestations: {},
        points: { a: 0, b: 0, c: 0 },
        gains: {},
        ...surcharge,
    };
}

function suite(etat: EtatBac, joueur: string, coup: unknown): EtatBac {
    const tour = jeu.jouer(etat, joueur, coup, ALEA_FIXE);
    if ('erreur' in tour) {
        throw new Error(`Refus inattendu : ${tour.erreur}`);
    }
    return tour.etat as EtatBac;
}

function refus(etat: EtatBac, joueur: string, coup: unknown): string | null {
    const tour = jeu.jouer(etat, joueur, coup, ALEA_FIXE);
    return 'erreur' in tour ? tour.erreur : null;
}

const REPONSES = {
    a: ['Pomme', 'Italie'],
    b: ['poire', 'Pérou'],
    c: ['', 'Pologne'],
};

const enJugement = (reponses: Record<string, string[]> = REPONSES) =>
    suite(etatDe({ reponses }), ARBITRE, { type: 'temps' });

const enVote = () =>
    suite(enJugement(), ARBITRE, { type: 'verdicts', verdicts: null });

describe('début de manche', () => {
    it('tire une lettre et douze catégories', () => {
        const etat = jeu.creer(['a', 'b'], ALEA_FIXE) as EtatBac;
        expect(etat.categories).toHaveLength(CATEGORIES_PAR_MANCHE);
        expect(new Set(etat.categories).size).toBe(CATEGORIES_PAR_MANCHE);
        expect(etat.categories.every((liste) => LISTES.includes(liste))).toBe(
            true,
        );
        expect(LETTRES_BAC).toContain(etat.lettre);
        expect(etat.reponses.a).toEqual(Array(CATEGORIES_PAR_MANCHE).fill(''));
        expect(etat).toMatchObject({ phase: 'ecriture', manche: 1 });
        expect(jeu.attendus(etat)).toEqual(['a', 'b']);
        expect(jeu.classement(etat)).toBeNull();
        expect(jeu.arbitrage?.(etat)).toBeNull();
        expect(jeu.echeance?.(etat)).toEqual({
            cle: 'ecriture-1',
            delaiMs: DELAI_ECRITURE_MS,
            joueur: ARBITRE,
            coup: { type: 'temps' },
        });
    });
});

describe('écriture', () => {
    it('refuse les envois mal formés', () => {
        const etat = etatDe();
        const repondre = (reponses: unknown, type = 'repondre') =>
            refus(etat, 'a', { type, reponses });
        expect(refus(etat, 'intrus', { type: 'terminer' })).toBe(
            'pas_ton_tour',
        );
        expect(repondre(['Pomme', 'Pérou'], 'crier')).toBe('coup_invalide');
        expect(repondre(undefined)).toBe('coup_invalide');
        expect(repondre('Pomme')).toBe('coup_invalide');
        expect(repondre(['Pomme'])).toBe('coup_invalide');
        expect(repondre(['Pomme', 7])).toBe('coup_invalide');
        expect(repondre(['Pomme', 'p'.repeat(41)])).toBe('coup_invalide');
        expect(repondre(['Pomme', 7], 'terminer')).toBe('coup_invalide');
        expect(refus(etat, ARBITRE, { type: 'depouiller' })).toBe(
            'coup_invalide',
        );
    });

    it('garde les réponses au fil de la saisie, sans les montrer', () => {
        const etat = suite(etatDe(), 'a', {
            type: 'repondre',
            reponses: ['  Pomme   verte ', ''],
        });
        expect(etat.reponses.a).toEqual(['Pomme verte', '']);
        expect(etat.phase).toBe('ecriture');
        expect(jeu.vuePublique(etat)).toMatchObject({
            phase: 'ecriture',
            lettre: 'P',
            categories: ['Fruits', 'Pays'],
            remplies: { a: 1, b: 0, c: 0 },
            reponses: null,
        });
        expect(jeu.vuePrivee(etat, 'a')).toEqual({
            reponses: ['Pomme verte', ''],
        });
        expect(jeu.vuePrivee(etat, 'tele')).toEqual({ reponses: [] });
    });

    it('attend que chacun ait fini', () => {
        const ecrit = suite(etatDe(), 'a', {
            type: 'repondre',
            reponses: ['Pomme', ''],
        });
        const pret = suite(ecrit, 'a', { type: 'terminer' });
        expect(pret.reponses.a).toEqual(['Pomme', '']);
        expect(pret.prets).toEqual(['a']);
        expect(jeu.attendus(pret)).toEqual(['b', 'c']);
        expect(refus(pret, 'a', { type: 'terminer' })).toBe('pas_ton_tour');
        const fin = suite(
            suite(pret, 'b', { type: 'terminer', reponses: ['Prune', ''] }),
            'c',
            { type: 'terminer' },
        );
        expect(fin.phase).toBe('jugement');
        expect(fin.reponses.b).toEqual(['Prune', '']);
    });

    it('passe aux résultats quand personne n’a rien écrit de recevable', () => {
        const etat = suite(
            etatDe({
                reponses: { a: ['Banane', ''], b: ['', ''], c: ['', ''] },
            }),
            ARBITRE,
            { type: 'temps' },
        );
        expect(etat.phase).toBe('resultats');
        expect(etat.gains).toEqual({ a: 0, b: 0, c: 0 });
    });
});

describe('jugement', () => {
    it("soumet à l'arbitre les réponses qui commencent par la lettre", () => {
        const etat = enJugement();
        expect(etat.phase).toBe('jugement');
        expect(jeu.attendus(etat)).toEqual([]);
        expect(jeu.echeance?.(etat)).toBeNull();
        expect(jeu.arbitrage?.(etat)).toEqual({
            cle: 'manche-1',
            severe: true,
            questions: [
                {
                    id: 'a:0',
                    categorie: 'Fruits',
                    lettre: 'P',
                    reponse: 'Pomme',
                },
                {
                    id: 'b:0',
                    categorie: 'Fruits',
                    lettre: 'P',
                    reponse: 'poire',
                },
                { id: 'b:1', categorie: 'Pays', lettre: 'P', reponse: 'Pérou' },
                {
                    id: 'c:1',
                    categorie: 'Pays',
                    lettre: 'P',
                    reponse: 'Pologne',
                },
            ],
        });
        expect(refus(etat, 'a', { type: 'terminer' })).toBe('pas_ton_tour');
        expect(refus(etat, ARBITRE, { type: 'temps' })).toBe('coup_invalide');
    });

    it('donne un point par réponse acceptée et unique', () => {
        const etat = suite(enJugement(), ARBITRE, {
            type: 'verdicts',
            verdicts: { 'a:0': true, 'b:0': true, 'b:1': true, 'c:1': false },
        });
        expect(etat.phase).toBe('resultats');
        expect(etat.gains).toEqual({ a: 1, b: 2, c: 0 });
        expect(etat.points).toEqual({ a: 1, b: 2, c: 0 });
        expect(
            ['a', 'b', 'c'].map((joueur) =>
                [0, 1].map((rang) => etatDeReponse(etat, joueur, rang)),
            ),
        ).toEqual([
            ['valide', 'hors_lettre'],
            ['valide', 'valide'],
            ['vide', 'refusee'],
        ]);
    });

    it('annule les réponses identiques, au pluriel comme au singulier', () => {
        expect(cleDeDoublon('Les Fourmis !')).toBe(cleDeDoublon('fourmi'));
        expect(cleDeDoublon('Des choux')).toBe(cleDeDoublon('chou'));
        expect(cleDeDoublon('bas')).not.toBe(cleDeDoublon('ba'));
        const jugement = enJugement({
            a: ['Pomme', ''],
            b: ['les pommes !', ''],
            c: ['Prune', ''],
        });
        expect(
            jeu.arbitrage?.(jugement)?.questions.map((question) => question.id),
        ).toEqual(['a:0', 'c:0']);
        const etat = suite(jugement, ARBITRE, {
            type: 'verdicts',
            verdicts: { 'a:0': true, 'b:0': false, 'c:0': true },
        });
        expect(etatDeReponse(etat, 'b', 0)).toBe('doublon');
        expect(etat.gains).toEqual({ a: 0, b: 0, c: 1 });
        expect(jeu.vuePublique(etat)).toMatchObject({
            reponses: {
                a: [
                    {
                        id: 'a:0',
                        texte: 'Pomme',
                        etat: 'doublon',
                        aJuger: true,
                    },
                    { id: 'a:1', texte: '', etat: 'vide', aJuger: false },
                ],
            },
        });
    });
});

describe('vote de repli', () => {
    it("s'ouvre quand l'arbitre ne peut pas juger", () => {
        const etat = enVote();
        expect(etat.phase).toBe('vote');
        expect(jeu.attendus(etat)).toEqual(['a', 'b', 'c']);
        expect(jeu.echeance?.(etat)).toEqual({
            cle: 'vote-1',
            delaiMs: DELAI_VOTE_BAC_MS,
            joueur: ARBITRE,
            coup: { type: 'depouiller' },
        });
        expect(jeu.vuePublique(etat)).toMatchObject({
            votants: [],
            reponses: {
                a: [
                    { id: 'a:0', texte: 'Pomme', etat: null, aJuger: true },
                    { id: 'a:1', texte: 'Italie', etat: null, aJuger: false },
                ],
            },
        });
        const voter = (refuses: unknown, type = 'voter') =>
            refus(etat, 'a', { type, refus: refuses });
        expect(voter([], 'crier')).toBe('coup_invalide');
        expect(voter('b:0')).toBe('coup_invalide');
        expect(voter([3])).toBe('coup_invalide');
        expect(refus(etat, ARBITRE, { type: 'temps' })).toBe('coup_invalide');
    });

    it('refuse une réponse rejetée par la majorité des autres joueurs', () => {
        const premier = suite(enVote(), 'a', {
            type: 'voter',
            refus: ['b:0', 'a:0', 'inconnue'],
        });
        expect(premier.refus).toEqual({ a: ['b:0'] });
        expect(jeu.attendus(premier)).toEqual(['b', 'c']);
        expect(refus(premier, 'a', { type: 'voter', refus: [] })).toBe(
            'pas_ton_tour',
        );
        const etat = suite(
            suite(premier, 'b', { type: 'voter', refus: [] }),
            'c',
            { type: 'voter', refus: ['b:0'] },
        );
        expect(etat.phase).toBe('resultats');
        expect(etat.verdicts).toEqual({
            'a:0': true,
            'b:0': false,
            'b:1': true,
            'c:1': true,
        });
        expect(etat.gains).toEqual({ a: 1, b: 1, c: 1 });
    });

    it('juge ensemble les réponses identiques', () => {
        const vote = suite(
            enJugement({
                a: ['Pomme', ''],
                b: ['pommes', ''],
                c: ['Prune', ''],
            }),
            ARBITRE,
            { type: 'verdicts', verdicts: null },
        );
        const etat = suite(
            suite(suite(vote, 'a', { type: 'voter', refus: ['b:0'] }), 'b', {
                type: 'voter',
                refus: [],
            }),
            'c',
            { type: 'voter', refus: ['a:0'] },
        );
        expect(etat.verdicts).toEqual({ 'a:0': false, 'c:0': true });
        expect(etatDeReponse(etat, 'a', 0)).toBe('refusee');
        expect(etatDeReponse(etat, 'b', 0)).toBe('refusee');
    });

    it('garde une réponse contestée par un seul joueur à la fin du temps', () => {
        const etat = suite(
            suite(enVote(), 'a', { type: 'voter', refus: ['b:0'] }),
            ARBITRE,
            { type: 'depouiller' },
        );
        expect(etat.verdicts['b:0']).toBe(true);
        expect(etat.phase).toBe('resultats');
    });
});

describe('contestation', () => {
    const juge = () =>
        suite(
            enJugement({
                a: ['Pomme', 'Pérou'],
                b: ['pommes', 'Paris'],
                c: ['Pneu', 'Italie'],
            }),
            ARBITRE,
            {
                type: 'verdicts',
                verdicts: {
                    'a:0': true,
                    'a:1': true,
                    'b:1': true,
                    'c:0': true,
                },
            },
        );
    const contester = (etat: EtatBac, joueur: string, id: string) =>
        suite(etat, joueur, { type: 'contester', id });

    it('renverse un verdict contesté par plus de la moitié des joueurs', () => {
        const depart = { ...juge(), points: { a: 11, b: 21, c: 31 } };
        expect(seuilDeContestation(depart)).toBe(2);
        expect(seuilDeContestation(etatDe({ ordre: ['a', 'b'] }))).toBe(2);
        expect(depart.gains).toEqual({ a: 1, b: 1, c: 1 });
        const seule = contester(depart, 'a', 'c:0');
        expect(seule.contestations).toEqual({ 'c:0': ['a'] });
        expect(etatDeReponse(seule, 'c', 0)).toBe('valide');
        expect(seule.points).toEqual(depart.points);
        const refusee = contester(seule, 'b', 'c:0');
        expect(etatDeReponse(refusee, 'c', 0)).toBe('refusee');
        expect(refusee.gains).toEqual({ a: 1, b: 1, c: 0 });
        expect(refusee.points).toEqual({ a: 11, b: 21, c: 30 });
        expect(jeu.vuePublique(refusee)).toMatchObject({
            seuil: 2,
            reponses: {
                c: [
                    { id: 'c:0', etat: 'refusee', contestee: ['a', 'b'] },
                    { id: 'c:1', etat: 'hors_lettre', contestee: [] },
                ],
            },
        });
        const retiree = contester(refusee, 'a', 'c:0');
        expect(retiree.contestations).toEqual({ 'c:0': ['b'] });
        expect(retiree.points).toEqual(depart.points);
    });

    it('repêche une réponse refusée et vise le groupe des réponses identiques', () => {
        const refusee = suite(enJugement(), ARBITRE, {
            type: 'verdicts',
            verdicts: { 'a:0': true, 'b:0': true, 'b:1': true, 'c:1': false },
        });
        const repechee = contester(contester(refusee, 'c', 'c:1'), 'a', 'c:1');
        expect(etatDeReponse(repechee, 'c', 1)).toBe('valide');
        expect(repechee.gains).toEqual({ a: 1, b: 2, c: 1 });
        const groupe = contester(contester(juge(), 'c', 'b:0'), 'a', 'a:0');
        expect(groupe.contestations).toEqual({ 'a:0': ['c', 'a'] });
        expect(etatDeReponse(groupe, 'a', 0)).toBe('refusee');
        expect(etatDeReponse(groupe, 'b', 0)).toBe('refusee');
    });

    it('refuse de contester une réponse qui ne se juge pas', () => {
        const etat = juge();
        expect(refus(etat, 'a', { type: 'contester', id: 'c:1' })).toBe(
            'coup_invalide',
        );
        expect(refus(etat, 'a', { type: 'contester' })).toBe('coup_invalide');
        expect(refus(etat, 'intrus', { type: 'contester', id: 'c:0' })).toBe(
            'pas_ton_tour',
        );
        const suivante = suite(contester(etat, 'a', 'c:0'), 'a', {
            type: 'suite',
        });
        expect(suivante.contestations).toEqual({});
    });
});

describe('fin de manche et de partie', () => {
    const resultats = (surcharge: Partial<EtatBac> = {}) =>
        suite(etatDe(surcharge), ARBITRE, { type: 'temps' });

    it('enchaîne avec une lettre et des catégories neuves', () => {
        const etat = resultats();
        expect(jeu.attendus(etat)).toEqual(['a', 'b', 'c']);
        expect(jeu.echeance?.(etat)).toBeNull();
        expect(refus(etat, 'intrus', { type: 'suite' })).toBe('pas_ton_tour');
        expect(refus(etat, ARBITRE, { type: 'suite' })).toBe('pas_ton_tour');
        expect(refus(etat, 'a', { type: 'terminer' })).toBe('coup_invalide');
        const suivante = suite(etat, 'b', { type: 'suite' });
        expect(suivante).toMatchObject({
            phase: 'ecriture',
            manche: 2,
            prets: [],
            verdicts: {},
        });
        expect(suivante.lettre).not.toBe('P');
        expect(suivante.categories).toHaveLength(CATEGORIES_PAR_MANCHE);
        expect(suivante.categories).not.toContain('Fruits');
        expect(suivante.categories).not.toContain('Pays');
    });

    it('classe les joueurs aux points après la dernière manche', () => {
        const etat = suite(
            resultats({ manche: MANCHES_BAC, points: { a: 2, b: 7, c: 4 } }),
            'a',
            { type: 'suite' },
        );
        expect(etat.phase).toBe('fini');
        expect(jeu.classement(etat)).toEqual(['b', 'c', 'a']);
        expect(jeu.attendus(etat)).toEqual([]);
        expect(jeu.echeance?.(etat)).toBeNull();
        expect(refus(etat, 'a', { type: 'suite' })).toBe('partie_terminee');
        expect(jeu.vuePublique(etat)).toMatchObject({ phase: 'fini' });
    });
});

describe('coup automatique', () => {
    it('termine ou vote sans refus, mais ne quitte jamais les résultats', () => {
        expect(jeu.coupAutomatique?.(etatDe(), 'a')).toEqual({
            type: 'terminer',
        });
        expect(jeu.coupAutomatique?.(etatDe({ phase: 'vote' }), 'a')).toEqual({
            type: 'voter',
            refus: [],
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
        const reglages = { manches: 1, duree: 120000, categories: 6 };
        const etat = jeu.creer(
            ['a', 'b', 'c', 'd', 'e'].slice(0, jeu.joueursMin),
            { entier: () => 0 },
            reglages,
        ) as { regles: unknown };
        expect(etat.regles).toEqual(reglages);
    });
});

describe('allitérations', () => {
    it('compte un point par mot qui commence par la lettre', () => {
        expect(pointsDeReponse('Pomme', 'P')).toBe(1);
        expect(pointsDeReponse('Petit pois', 'P')).toBe(2);
        expect(pointsDeReponse('Pierre-Paul Poirier', 'P')).toBe(3);
        expect(pointsDeReponse('Pomme de terre', 'P')).toBe(1);
        const etat = suite(
            enJugement({
                a: ['Petit pois', ''],
                b: ['Prune', ''],
                c: ['', ''],
            }),
            ARBITRE,
            { type: 'verdicts', verdicts: { 'a:0': true, 'b:0': true } },
        );
        expect(etat.gains).toEqual({ a: 2, b: 1, c: 0 });
    });
});

describe('règles du jeu d’origine', () => {
    it('ne laisse pas un article tenir lieu de lettre', () => {
        const etat = etatDe({
            lettre: 'L',
            reponses: { a: ['La tuque', 'Lion'], b: ['', ''], c: ['', ''] },
            verdicts: { 'a:0': true, 'a:1': true },
        });
        expect(etatDeReponse(etat, 'a', 0)).toBe('hors_lettre');
        expect(etatDeReponse(etat, 'a', 1)).toBe('valide');
    });

    it('ne compte ni l’article ni les petits mots dans le bonus', () => {
        expect(pointsDeReponse('Le lion', 'L')).toBe(1);
        expect(pointsDeReponse('Dent de dragon', 'D')).toBe(2);
        expect(pointsDeReponse('L’arc-en-ciel', 'A')).toBe(1);
        expect(pointsDeReponse('Lac la Loutre', 'L')).toBe(2);
    });

    it('annule une réponse déjà donnée par le même joueur dans la manche', () => {
        const etat = etatDe({
            reponses: { a: ['Pomme', 'Pommes'], b: ['', ''], c: ['', ''] },
            verdicts: { 'a:0': true, 'a:1': true },
        });
        expect(etatDeReponse(etat, 'a', 0)).toBe('valide');
        expect(etatDeReponse(etat, 'a', 1)).toBe('repetee');
        const refusee = { ...etat, verdicts: { 'a:0': false, 'a:1': true } };
        expect(etatDeReponse(refusee, 'a', 0)).toBe('refusee');
        expect(etatDeReponse(refusee, 'a', 1)).toBe('valide');
    });
});
