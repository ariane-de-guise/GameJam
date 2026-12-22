import { describe, expect, it } from 'vitest';
import {
    DELAI_CHOIX_MS,
    DELAI_DESSIN_MS,
    ESSAIS_AFFICHES,
    ETAPES_AVEC_INDICES,
    ETAPES_SANS_INDICE,
    type EtatGribouillis,
    POINTS_DU_DESSINATEUR,
    TRAITS_MAX,
    type Trait,
    etapesDuDessin,
    gribouillis as jeu,
    masquer,
    pointsDuRang,
} from './gribouillis.ts';
import { ARBITRE, type Alea, lireReglages } from './jeu.ts';
import { MOTS_A_DESSINER } from './mots-a-dessiner.ts';

const ALEA_FIXE: Alea = { entier: () => 0 };
const ALEA_DERNIER: Alea = { entier: (maxExclu) => maxExclu - 1 };
const TEMPS = { type: 'temps' };
const TRAIT: Trait = { points: [0, 0, 500, 1000], couleur: 2, epaisseur: 1 };

function etatDe(surcharge: Partial<EtatGribouillis> = {}): EtatGribouillis {
    return {
        regles: lireReglages(jeu.options, null),
        ordre: ['a', 'b', 'c'],
        phase: 'dessin',
        tour: 1,
        tours: 6,
        dessinateur: 'a',
        propositions: ['bateau', 'porc-épic', 'île déserte'],
        dejaVus: ['bateau', 'porc-épic', 'île déserte'],
        mot: 'porc-épic',
        devoilees: [],
        traits: [],
        trouves: [],
        abandons: [],
        essais: [],
        points: { a: 0, b: 0, c: 0 },
        gains: {},
        ...surcharge,
    };
}

function suite(
    etat: EtatGribouillis,
    joueur: string,
    coup: unknown,
    alea: Alea = ALEA_FIXE,
): EtatGribouillis {
    const tour = jeu.jouer(etat, joueur, coup, alea);
    if ('erreur' in tour) {
        throw new Error(`Refus inattendu : ${tour.erreur}`);
    }
    return tour.etat as EtatGribouillis;
}

function refus(
    etat: EtatGribouillis,
    joueur: string,
    coup: unknown,
): string | null {
    const tour = jeu.jouer(etat, joueur, coup, ALEA_FIXE);
    return 'erreur' in tour ? tour.erreur : null;
}

const deviner = (mot: unknown) => ({ type: 'deviner', mot });

describe('aides', () => {
    it('masque les lettres du mot en gardant sa forme', () => {
        expect(masquer('porc-épic')).toBe('____-____');
        expect(masquer('sirop d’érable')).toBe('_____ _’______');
        expect(masquer('porc-épic', [0, 5])).toBe('p___-é___');
        expect(etapesDuDessin('île')).toEqual(ETAPES_SANS_INDICE);
        expect(etapesDuDessin('lune')).toEqual(ETAPES_AVEC_INDICES);
    });

    it('récompense les premiers à trouver', () => {
        expect([0, 1, 2, 3, 4, 7].map(pointsDuRang)).toEqual([
            100, 80, 60, 40, 40, 40,
        ]);
    });
});

describe('choix du mot', () => {
    it('propose trois mots au premier dessinateur', () => {
        const etat = jeu.creer(['a', 'b', 'c'], ALEA_FIXE) as EtatGribouillis;
        expect(etat).toMatchObject({
            phase: 'choix',
            tour: 1,
            tours: 6,
            dessinateur: 'a',
        });
        expect(new Set(etat.propositions).size).toBe(3);
        expect(
            etat.propositions.every((mot) => MOTS_A_DESSINER.includes(mot)),
        ).toBe(true);
        expect(jeu.creer(['a', 'b', 'c', 'd', 'e'], ALEA_FIXE)).toMatchObject({
            tours: 5,
        });
        expect(jeu.attendus(etat)).toEqual(['a']);
        expect(jeu.classement(etat)).toBeNull();
        expect(jeu.echeance?.(etat)).toEqual({
            cle: 'choix-1',
            delaiMs: DELAI_CHOIX_MS,
            joueur: 'a',
            coup: { type: 'hasard' },
        });
        expect(jeu.vuePublique(etat)).toMatchObject({
            indice: '',
            resteApresMs: 0,
        });
        expect(jeu.vuePrivee(etat, 'a')).toEqual({
            mot: '',
            propositions: etat.propositions,
        });
        expect(jeu.vuePrivee(etat, 'b')).toEqual({
            mot: null,
            propositions: [],
        });
    });

    it('lance le dessin une fois le mot choisi', () => {
        const depart = etatDe({ phase: 'choix', mot: '' });
        expect(refus(depart, 'b', { type: 'choisir', mot: 0 })).toBe(
            'pas_ton_tour',
        );
        expect(refus(depart, ARBITRE, { type: 'temps' })).toBe('pas_ton_tour');
        expect(refus(depart, 'a', { type: 'trait', mot: 0 })).toBe(
            'coup_invalide',
        );
        expect(refus(depart, 'a', { type: 'choisir', mot: 5 })).toBe(
            'coup_invalide',
        );
        expect(refus(depart, 'a', { type: 'choisir', mot: 'length' })).toBe(
            'coup_invalide',
        );
        const etat = suite(depart, 'a', { type: 'choisir', mot: 2 });
        expect(etat).toMatchObject({ phase: 'dessin', mot: 'île déserte' });
        expect(jeu.attendus(etat)).toEqual(['b', 'c']);
        expect(jeu.echeance?.(etat)).toEqual({
            cle: 'dessin-1-0',
            delaiMs: DELAI_DESSIN_MS / 2,
            joueur: ARBITRE,
            coup: TEMPS,
        });
    });

    it('prend un mot au hasard quand le dessinateur tarde', () => {
        const depart = etatDe({ phase: 'choix', mot: '' });
        expect(refus(depart, 'b', { type: 'hasard' })).toBe('pas_ton_tour');
        expect(refus(depart, ARBITRE, { type: 'hasard' })).toBe('pas_ton_tour');
        expect(suite(depart, 'a', { type: 'hasard' })).toMatchObject({
            phase: 'dessin',
            mot: 'bateau',
        });
        expect(
            suite(depart, 'a', { type: 'hasard' }, ALEA_DERNIER),
        ).toMatchObject({ phase: 'dessin', mot: 'île déserte' });
        expect(
            suite(depart, 'a', { type: 'hasard', mot: 1 }, ALEA_DERNIER),
        ).toMatchObject({ mot: 'île déserte' });
    });
});

describe('dessin', () => {
    it('ajoute, annule et efface des traits', () => {
        const un = suite(etatDe(), 'a', { type: 'trait', ...TRAIT });
        const deux = suite(un, 'a', {
            type: 'trait',
            ...TRAIT,
            points: [10, 10],
        });
        expect(deux.traits).toEqual([TRAIT, { ...TRAIT, points: [10, 10] }]);
        expect(suite(deux, 'a', { type: 'annuler' }).traits).toEqual([TRAIT]);
        expect(suite(deux, 'a', { type: 'effacer' }).traits).toEqual([]);
    });

    it('refuse les traits mal formés ou en trop', () => {
        const etat = etatDe();
        const tracer = (surcharge: object, type = 'trait') =>
            refus(etat, 'a', { type, ...TRAIT, ...surcharge });
        expect(tracer({}, 'gommer')).toBe('coup_invalide');
        expect(tracer({ points: 'x' })).toBe('coup_invalide');
        expect(tracer({ points: [] })).toBe('coup_invalide');
        expect(tracer({ points: [1, 2, 3] })).toBe('coup_invalide');
        expect(tracer({ points: Array(202).fill(1) })).toBe('coup_invalide');
        expect(tracer({ points: [1, 1001] })).toBe('coup_invalide');
        expect(tracer({ points: [1, -1] })).toBe('coup_invalide');
        expect(tracer({ points: [1, 2.5] })).toBe('coup_invalide');
        expect(tracer({ couleur: 8 })).toBe('coup_invalide');
        expect(tracer({ epaisseur: 'gros' })).toBe('coup_invalide');
        expect(
            refus(etatDe({ traits: Array(TRAITS_MAX).fill(TRAIT) }), 'a', {
                type: 'trait',
                ...TRAIT,
            }),
        ).toBe('dessin_plein');
    });

    it('montre le dessin et la forme du mot, pas le mot', () => {
        const etat = suite(etatDe(), 'a', { type: 'trait', ...TRAIT });
        expect(jeu.vuePublique(etat)).toEqual({
            phase: 'dessin',
            tour: 1,
            tours: 6,
            dessinateur: 'a',
            indice: '____-____',
            resteApresMs: DELAI_DESSIN_MS / 2,
            mot: null,
            traits: [TRAIT],
            trouves: [],
            essais: [],
            points: { a: 0, b: 0, c: 0 },
            gains: {},
        });
        expect(jeu.vuePrivee(etat, 'a')).toMatchObject({ mot: 'porc-épic' });
    });
});

describe('lettres dévoilées', () => {
    const indice = (etat: EtatGribouillis) =>
        (jeu.vuePublique(etat) as { indice: string }).indice;
    const reste = (etat: EtatGribouillis) =>
        (jeu.vuePublique(etat) as { resteApresMs: number }).resteApresMs;

    it('dévoile une lettre à la moitié du temps, une autre aux trois quarts', () => {
        const duree = 60000;
        const depart = etatDe({ regles: { duree } });
        const moitie = suite(depart, ARBITRE, TEMPS);
        const troisQuarts = suite(moitie, ARBITRE, TEMPS);
        expect(moitie).toMatchObject({ phase: 'dessin', devoilees: [0] });
        expect(troisQuarts).toMatchObject({
            phase: 'dessin',
            devoilees: [0, 1],
        });
        expect([depart, moitie, troisQuarts].map(indice)).toEqual([
            '____-____',
            'p___-____',
            'po__-____',
        ]);
        const echeances = [depart, moitie, troisQuarts].map((etat) =>
            jeu.echeance?.(etat),
        );
        expect(echeances.map((echeance) => echeance?.cle)).toEqual([
            'dessin-1-0',
            'dessin-1-1',
            'dessin-1-2',
        ]);
        expect(echeances.map((echeance) => echeance?.delaiMs)).toEqual([
            30000, 15000, 15000,
        ]);
        expect([depart, moitie, troisQuarts].map(reste)).toEqual([
            30000, 15000, 0,
        ]);
        expect(suite(troisQuarts, ARBITRE, TEMPS).phase).toBe('bilan');
    });

    it('choisit les lettres au hasard, sans toucher aux séparateurs', () => {
        const moitie = suite(etatDe(), ARBITRE, TEMPS, ALEA_DERNIER);
        const troisQuarts = suite(moitie, ARBITRE, TEMPS, ALEA_DERNIER);
        expect(indice(moitie)).toBe('____-___c');
        expect(indice(troisQuarts)).toBe('____-__ic');
        expect(troisQuarts.devoilees).toEqual([8, 7]);
    });

    it('ne dévoile rien d’un mot de trois lettres', () => {
        const etat = etatDe({ mot: 'île' });
        expect(jeu.echeance?.(etat)).toEqual({
            cle: 'dessin-1-0',
            delaiMs: DELAI_DESSIN_MS,
            joueur: ARBITRE,
            coup: TEMPS,
        });
        expect(reste(etat)).toBe(0);
        expect(suite(etat, ARBITRE, TEMPS)).toMatchObject({
            phase: 'bilan',
            devoilees: [],
        });
    });

    it('repart sans lettre dévoilée au tour suivant', () => {
        const bilan = suite(etatDe({ devoilees: [0, 1] }), ARBITRE, TEMPS);
        expect(bilan.phase).toBe('bilan');
        expect(suite(bilan, ARBITRE, { type: 'suite' }).devoilees).toEqual([]);
    });
});

describe('deviner', () => {
    it('affiche les mauvaises réponses, les plus récentes seulement', () => {
        const etat = etatDe();
        expect(refus(etat, 'intrus', deviner('chat'))).toBe('pas_ton_tour');
        expect(refus(etat, 'b', { type: 'crier', mot: 'chat' })).toBe(
            'coup_invalide',
        );
        expect(refus(etat, 'b', deviner(3))).toBe('coup_invalide');
        expect(refus(etat, 'b', deviner('   '))).toBe('coup_invalide');
        expect(refus(etat, ARBITRE, { type: 'suite' })).toBe('coup_invalide');
        const rate = suite(etat, 'b', deviner('  un   hérisson '));
        expect(rate.essais).toEqual([{ joueur: 'b', mot: 'un hérisson' }]);
        expect(rate.trouves).toEqual([]);
        let plein = rate;
        for (let rang = 0; rang < ESSAIS_AFFICHES + 2; rang++) {
            plein = suite(plein, 'c', deviner(`essai ${String(rang)}`));
        }
        expect(plein.essais).toHaveLength(ESSAIS_AFFICHES);
        expect(plein.essais.at(-1)?.mot).toBe('essai 7');
    });

    it('reconnaît le mot malgré les accents, l’article et la ponctuation', () => {
        const etat = suite(etatDe(), 'b', deviner('Le Porc epic !'));
        expect(etat.trouves).toEqual(['b']);
        expect(etat.phase).toBe('dessin');
        expect(jeu.attendus(etat)).toEqual(['c']);
        expect(refus(etat, 'b', deviner('porc-épic'))).toBe('pas_ton_tour');
    });

    it('termine le tour quand tous ont trouvé ou abandonné', () => {
        const etat = suite(
            suite(
                etatDe({ points: { a: 5, b: 0, c: 0 } }),
                'c',
                deviner('porc-épic'),
            ),
            'b',
            { type: 'abandonner' },
        );
        expect(etat.phase).toBe('bilan');
        expect(etat.gains).toEqual({ a: POINTS_DU_DESSINATEUR, b: 0, c: 100 });
        expect(etat.points).toEqual({ a: 35, b: 0, c: 100 });
        expect(jeu.vuePublique(etat)).toMatchObject({ mot: 'porc-épic' });
        const abandon = suite(etatDe(), 'b', { type: 'abandonner' });
        expect(abandon.phase).toBe('dessin');
        expect(refus(abandon, 'b', deviner('porc-épic'))).toBe('pas_ton_tour');
    });

    it('termine le tour quand le temps est écoulé', () => {
        const etat = suite(
            suite(etatDe({ devoilees: [3, 6] }), 'b', deviner('porc-épic')),
            ARBITRE,
            TEMPS,
        );
        expect(etat.phase).toBe('bilan');
        expect(etat.gains).toEqual({
            a: POINTS_DU_DESSINATEUR,
            b: 100,
            c: 0,
        });
    });
});

describe('bilan et fin', () => {
    const bilan = (surcharge: Partial<EtatGribouillis> = {}) =>
        suite(etatDe({ devoilees: [2, 4], ...surcharge }), ARBITRE, TEMPS);

    it('passe au dessinateur suivant avec des mots neufs', () => {
        const etat = bilan();
        expect(jeu.attendus(etat)).toEqual(['a', 'b', 'c']);
        expect(jeu.echeance?.(etat)).toBeNull();
        expect(refus(etat, 'a', deviner('chat'))).toBe('coup_invalide');
        const suivant = suite(etat, 'c', { type: 'suite' });
        expect(suivant).toMatchObject({
            phase: 'choix',
            tour: 2,
            dessinateur: 'b',
            mot: '',
            traits: [],
            trouves: [],
        });
        expect(suivant.propositions).not.toContain('bateau');
        expect(suivant.dejaVus).toHaveLength(6);
    });

    it('classe les joueurs aux points après le dernier tour', () => {
        const etat = suite(
            bilan({ tour: 6, points: { a: 10, b: 90, c: 40 } }),
            ARBITRE,
            { type: 'suite' },
        );
        expect(etat.phase).toBe('fini');
        expect(jeu.classement(etat)).toEqual(['b', 'c', 'a']);
        expect(jeu.attendus(etat)).toEqual([]);
        expect(jeu.echeance?.(etat)).toBeNull();
        expect(refus(etat, 'a', { type: 'suite' })).toBe('partie_terminee');
        expect(jeu.vuePublique(etat)).toMatchObject({ mot: 'porc-épic' });
    });
});

describe('coup automatique', () => {
    it('choisit ou abandonne, mais ne quitte jamais le bilan', () => {
        expect(jeu.coupAutomatique?.(etatDe({ phase: 'choix' }), 'a')).toEqual({
            type: 'hasard',
        });
        expect(jeu.coupAutomatique?.(etatDe(), 'b')).toEqual({
            type: 'abandonner',
        });
        expect(
            jeu.coupAutomatique?.(etatDe({ phase: 'bilan' }), 'b'),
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
        const reglages = { duree: 60000 };
        const etat = jeu.creer(
            ['a', 'b', 'c', 'd', 'e'].slice(0, jeu.joueursMin),
            { entier: () => 0 },
            reglages,
        ) as { regles: unknown };
        expect(etat.regles).toEqual(reglages);
    });
});

describe('réglages de la soirée', () => {
    it('ne dévoile aucune lettre quand les indices sont retirés', () => {
        const etat = etatDe({
            regles: { ...lireReglages(jeu.options, null), indices: 0 },
        });
        expect(jeu.echeance?.(etat)?.delaiMs).toBe(etat.regles.duree);
        expect(suite(etat, ARBITRE, TEMPS)).toMatchObject({
            phase: 'bilan',
            devoilees: [],
        });
    });

    it('fait dessiner chacun autant de fois que demandé', () => {
        const partie = (tours: number) =>
            (
                jeu.creer(['a', 'b', 'c'], ALEA_FIXE, {
                    ...lireReglages(jeu.options, null),
                    tours,
                }) as EtatGribouillis
            ).tours;
        expect(partie(0)).toBe(6);
        expect(partie(1)).toBe(3);
        expect(partie(3)).toBe(9);
    });
});
