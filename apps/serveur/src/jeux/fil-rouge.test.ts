import { describe, expect, it } from 'vitest';
import {
    CASES,
    DELAI_DEVINE_MS,
    DELAI_INDICE_MS,
    type EtatFil,
    NEUTRE,
    PIEGE,
    filRouge as jeu,
    restants,
} from './fil-rouge.ts';
import { ARBITRE, type Alea, lireReglages } from './jeu.ts';
import { MOTS_DU_FIL } from './mots-du-fil.ts';

const ALEA_FIXE: Alea = { entier: () => 0 };
const MOTS = MOTS_DU_FIL.slice(0, CASES);
const CLE = [
    ...Array<number>(9).fill(0),
    ...Array<number>(8).fill(1),
    ...Array<number>(7).fill(NEUTRE),
    PIEGE,
];

function etatDe(surcharge: Partial<EtatFil> = {}): EtatFil {
    return {
        regles: lireReglages(jeu.options, null),
        ordre: ['a', 'b', 'c', 'd'],
        phase: 'indice',
        equipes: { a: 0, b: 1, c: 0, d: 1 },
        guides: ['a', 'b'],
        mots: MOTS,
        cle: CLE,
        reveles: Array<boolean>(CASES).fill(false),
        tour: 0,
        indice: null,
        essais: 0,
        manche: 1,
        gagnante: null,
        dernier: null,
        ...surcharge,
    };
}

function suite(etat: EtatFil, joueur: string, coup: unknown): EtatFil {
    const tour = jeu.jouer(etat, joueur, coup, ALEA_FIXE);
    if ('erreur' in tour) {
        throw new Error(`Refus inattendu : ${tour.erreur}`);
    }
    return tour.etat as EtatFil;
}

function refus(etat: EtatFil, joueur: string, coup: unknown): string | null {
    const tour = jeu.jouer(etat, joueur, coup, ALEA_FIXE);
    return 'erreur' in tour ? tour.erreur : null;
}

const indice = (mot: unknown, nombre: unknown = 2) => ({
    type: 'indice',
    mot,
    nombre,
});
const designer = (rang: unknown) => ({ type: 'designer', case: rang });

function reveles(...rangs: number[]): boolean[] {
    return Array.from({ length: CASES }, (_, rang) => rangs.includes(rang));
}

const enDevine = (surcharge: Partial<EtatFil> = {}) =>
    etatDe({
        phase: 'devine',
        indice: { mot: 'ciel', nombre: 1 },
        ...surcharge,
    });

describe('équipes', () => {
    it('répartit les joueurs en deux équipes avec un guide chacune', () => {
        const etat = jeu.creer(['a', 'b', 'c', 'd', 'e'], ALEA_FIXE) as EtatFil;
        expect(etat.phase).toBe('equipes');
        expect(
            [0, 1].map(
                (equipe) =>
                    Object.values(etat.equipes).filter(
                        (autre) => autre === equipe,
                    ).length,
            ),
        ).toEqual([3, 2]);
        expect(etat.equipes[etat.guides[0] as string]).toBe(0);
        expect(etat.equipes[etat.guides[1] as string]).toBe(1);
        expect(jeu.attendus(etat)).toEqual(['a']);
        expect(jeu.echeance?.(etat)).toBeNull();
        expect(jeu.classement(etat)).toBeNull();
        expect(refus(etat, 'b', { type: 'commencer' })).toBe(
            'reserve_a_l_hote',
        );
        expect(refus(etat, 'a', { type: 'danser' })).toBe('coup_invalide');
        expect(suite(etat, 'a', { type: 'melanger' }).phase).toBe('equipes');
    });

    it('tire vingt-cinq mots et la clé secrète', () => {
        const etat = suite(
            jeu.creer(['a', 'b', 'c', 'd'], ALEA_FIXE) as EtatFil,
            'a',
            { type: 'commencer' },
        );
        expect(etat.phase).toBe('indice');
        expect(new Set(etat.mots).size).toBe(CASES);
        const compte = (couleur: number) =>
            etat.cle.filter((autre) => autre === couleur).length;
        expect([0, 1, NEUTRE, PIEGE].map(compte)).toEqual([9, 8, 7, 1]);
        expect(etat.tour).toBe(0);
        expect(etat.reveles).toEqual(reveles());
        expect([restants(etat, 0), restants(etat, 1)]).toEqual([9, 8]);
        expect(jeu.attendus(etat)).toEqual([etat.guides[0]]);
    });
});

describe('indice', () => {
    it('refuse les indices interdits', () => {
        const etat = etatDe();
        expect(refus(etat, 'c', indice('ciel'))).toBe('pas_ton_tour');
        expect(refus(etat, 'b', indice('ciel'))).toBe('pas_ton_tour');
        expect(refus(etat, 'a', { ...indice('ciel'), type: 'crier' })).toBe(
            'coup_invalide',
        );
        expect(refus(etat, 'a', indice(7))).toBe('coup_invalide');
        expect(refus(etat, 'a', indice('ciel', 11))).toBe('coup_invalide');
        expect(refus(etat, 'a', indice('ciel', -1))).toBe('coup_invalide');
        expect(refus(etat, 'a', indice('ciel', 1.5))).toBe('coup_invalide');
        expect(refus(etat, 'a', indice('deux mots'))).toBe('indice_invalide');
        expect(refus(etat, 'a', indice('ciel2'))).toBe('indice_invalide');
        expect(refus(etat, 'a', indice('a'.repeat(26)))).toBe(
            'indice_invalide',
        );
        expect(refus(etat, 'a', indice(MOTS[3]))).toBe('indice_trop_proche');
        expect(refus(etat, 'a', indice(`${MOTS[0] ?? ''}s`))).toBe(
            'indice_trop_proche',
        );
        expect(refus(etat, 'a', indice('as'))).toBe('indice_trop_proche');
        expect(suite(etat, 'a', indice('vase')).phase).toBe('devine');
        expect(refus(etat, ARBITRE, { type: 'suite' })).toBe('coup_invalide');
    });

    it('ouvre le tour des agents', () => {
        const etat = suite(etatDe(), 'a', indice(' Ciel ', 2));
        expect(etat).toMatchObject({
            phase: 'devine',
            indice: { mot: 'Ciel', nombre: 2 },
            essais: 0,
        });
        expect(etat.dernier).toEqual({
            joueur: 'a',
            action: 'indice',
            mot: 'Ciel',
        });
        expect(jeu.attendus(etat)).toEqual(['c']);
        expect(jeu.echeance?.(etat)).toEqual({
            cle: 'devine-1',
            delaiMs: DELAI_DEVINE_MS,
            joueur: ARBITRE,
            coup: { type: 'temps' },
        });
        const dejaVu = etatDe({ reveles: reveles(3) });
        expect(suite(dejaVu, 'a', indice(MOTS[3])).phase).toBe('devine');
    });

    it('oblige le guide à donner un indice, sauf quand le temps passe pour lui', () => {
        const depart = etatDe();
        expect(jeu.echeance?.(depart)).toEqual({
            cle: 'indice-1',
            delaiMs: DELAI_INDICE_MS,
            joueur: ARBITRE,
            coup: { type: 'temps' },
        });
        expect(refus(depart, 'a', { type: 'passer' })).toBe('coup_invalide');
        const passe = suite(depart, ARBITRE, { type: 'temps' });
        expect(passe).toMatchObject({ phase: 'indice', tour: 1, manche: 2 });
        expect(jeu.attendus(passe)).toEqual(['b']);
    });
});

describe('deviner', () => {
    it('refuse les coups hors tour ou mal formés', () => {
        const etat = enDevine();
        expect(refus(etat, 'a', designer(0))).toBe('pas_ton_tour');
        expect(refus(etat, 'd', designer(0))).toBe('pas_ton_tour');
        expect(refus(etat, 'c', { type: 'passer' })).toBe('un_essai_d_abord');
        expect(refus(etat, 'c', { type: 'crier', case: 0 })).toBe(
            'coup_invalide',
        );
        expect(refus(etat, 'c', designer('x'))).toBe('coup_invalide');
        expect(refus(etat, 'c', designer(99))).toBe('coup_invalide');
        expect(refus(enDevine({ reveles: reveles(0) }), 'c', designer(0))).toBe(
            'coup_invalide',
        );
    });

    it('continue tant que les mots sont ceux de l’équipe, un de plus que l’indice', () => {
        const un = suite(enDevine(), 'c', designer(0));
        expect(un).toMatchObject({ phase: 'devine', tour: 0, essais: 1 });
        expect(un.reveles[0]).toBe(true);
        expect(un.dernier).toEqual({
            joueur: 'c',
            action: 'trouve',
            mot: MOTS[0],
        });
        const deux = suite(un, 'c', designer(1));
        expect(deux).toMatchObject({ phase: 'indice', tour: 1, manche: 2 });
        expect(deux.dernier?.action).toBe('trouve');
        expect(suite(un, 'c', { type: 'passer' })).toMatchObject({
            phase: 'indice',
            tour: 1,
        });
    });

    it('rend la main sur un mot neutre ou adverse', () => {
        const neutre = suite(enDevine(), 'c', designer(17));
        expect(neutre).toMatchObject({ phase: 'indice', tour: 1 });
        expect(neutre.dernier?.action).toBe('neutre');
        const adverse = suite(enDevine(), 'c', designer(9));
        expect(adverse.dernier?.action).toBe('adverse');
        expect(restants(adverse, 1)).toBe(7);
        expect(suite(enDevine(), ARBITRE, { type: 'temps' }).tour).toBe(1);
    });

    it('fait perdre l’équipe qui touche le piège', () => {
        const etat = suite(enDevine(), 'c', designer(24));
        expect(etat).toMatchObject({ phase: 'fini', gagnante: 1 });
        expect(etat.dernier?.action).toBe('piege');
        expect(jeu.classement(etat)).toEqual(['b', 'd', 'a', 'c']);
        expect(jeu.attendus(etat)).toEqual([]);
        expect(jeu.echeance?.(etat)).toBeNull();
        expect(refus(etat, 'c', designer(0))).toBe('partie_terminee');
    });

    it('donne la victoire à l’équipe dont tous les mots sont trouvés', () => {
        const victoire = suite(
            enDevine({ reveles: reveles(0, 1, 2, 3, 4, 5, 6, 7) }),
            'c',
            designer(8),
        );
        expect(victoire).toMatchObject({ phase: 'fini', gagnante: 0 });
        expect(victoire.dernier?.action).toBe('trouve');
        const cadeau = suite(
            enDevine({ reveles: reveles(9, 10, 11, 12, 13, 14, 15) }),
            'c',
            designer(16),
        );
        expect(cadeau).toMatchObject({ phase: 'fini', gagnante: 1 });
        expect(cadeau.dernier?.action).toBe('adverse');
    });
});

describe('vues et coup automatique', () => {
    it('ne montre la clé qu’aux guides, et les couleurs révélées à tous', () => {
        const etat = enDevine({ reveles: reveles(0, 24) });
        const vue = jeu.vuePublique(etat) as { couleurs: (number | null)[] };
        expect(vue.couleurs[0]).toBe(0);
        expect(vue.couleurs[24]).toBe(PIEGE);
        expect(vue.couleurs[1]).toBeNull();
        expect(jeu.vuePublique(etat)).toMatchObject({
            phase: 'devine',
            hote: 'a',
            guides: ['a', 'b'],
            tour: 0,
            indice: { mot: 'ciel', nombre: 1 },
            restants: [8, 8],
            gagnante: null,
        });
        expect(jeu.vuePrivee(etat, 'a')).toEqual({ cle: CLE });
        expect(jeu.vuePrivee(etat, 'c')).toEqual({ cle: null });
        const fini = jeu.vuePublique(
            etatDe({ phase: 'fini', gagnante: 0 }),
        ) as {
            couleurs: (number | null)[];
        };
        expect(fini.couleurs).toEqual(CLE);
    });

    it('joue pour l’hôte ou le guide absent, jamais pour un agent', () => {
        expect(
            jeu.coupAutomatique?.(etatDe({ phase: 'equipes' }), 'a'),
        ).toEqual({ type: 'commencer' });
        expect(jeu.coupAutomatique?.(etatDe(), 'a')).toBeNull();
        expect(jeu.coupAutomatique?.(enDevine(), 'c')).toBeNull();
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
        const reglages = { indice: 60000, devine: 60000 };
        const etat = jeu.creer(
            ['a', 'b', 'c', 'd', 'e'].slice(0, jeu.joueursMin),
            { entier: () => 0 },
            reglages,
        ) as { regles: unknown };
        expect(etat.regles).toEqual(reglages);
    });
});

describe('indice zéro ou illimité', () => {
    it.each([0, 10])('laisse deviner sans limite avec %i', (nombre) => {
        let etat = enDevine({ indice: { mot: 'ciel', nombre } });
        for (const rang of [0, 1, 2, 3]) {
            etat = suite(etat, 'c', designer(rang));
            expect(etat).toMatchObject({ phase: 'devine', tour: 0 });
        }
        expect(suite(etat, 'c', { type: 'passer' })).toMatchObject({
            phase: 'indice',
            tour: 1,
        });
    });

    it('accepte l’indice illimité', () => {
        expect(suite(etatDe(), 'a', indice('ciel', 10)).indice).toEqual({
            mot: 'ciel',
            nombre: 10,
        });
    });
});

describe('bilan', () => {
    it('compte les mots trouvés par chaque équipe', () => {
        const fin = etatDe({
            phase: 'fini',
            gagnante: 1,
            reveles: reveles(0, 1, 9, 10, 11, 12, 13, 14, 15, 16),
        });
        expect(jeu.bilan(fin)).toEqual({
            lignes: {
                a: { points: 2, texte: 'Corail', detail: 'guide' },
                b: { points: 8, texte: 'Azur', detail: 'guide' },
                c: { points: 2, texte: 'Corail', detail: 'équipier' },
                d: { points: 8, texte: 'Azur', detail: 'équipier' },
            },
            equipes: [
                {
                    nom: 'Corail',
                    joueurs: ['a', 'c'],
                    texte: '2 mots sur 9',
                    gagnante: false,
                },
                {
                    nom: 'Azur',
                    joueurs: ['b', 'd'],
                    texte: '8 mots sur 8',
                    gagnante: true,
                },
            ],
            gagnants: ['b', 'd'],
        });
        expect(
            jeu.bilan({
                ...fin,
                dernier: { joueur: 'c', action: 'piege', mot: 'loup' },
            }).faits,
        ).toEqual([
            'Corail a touché le piège « loup » : la partie s’arrête là.',
        ]);
    });

    it('pose autant de pièges que le réglage le demande', () => {
        const lance = jeu.creer(['a', 'b', 'c', 'd'], ALEA_FIXE, {
            ...lireReglages(jeu.options, null),
            pieges: 3,
        }) as EtatFil;
        const parti = suite(lance, 'a', { type: 'commencer' });
        expect(parti.cle.filter((couleur) => couleur === PIEGE)).toHaveLength(
            3,
        );
        expect(parti.cle.filter((couleur) => couleur === NEUTRE)).toHaveLength(
            5,
        );
        expect(parti.cle).toHaveLength(CASES);
    });
});
