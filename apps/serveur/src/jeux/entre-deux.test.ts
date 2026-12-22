import { describe, expect, it } from 'vitest';
import {
    DELAI_INDICE_ED_MS,
    DELAI_PARI_MS,
    DELAI_REGLAGE_MS,
    CARTES_ENSEMBLE,
    type EtatEntreDeux,
    entreDeux as jeu,
    pointsDeLEcart,
} from './entre-deux.ts';
import { ARBITRE, type Alea, lireReglages } from './jeu.ts';
import { SPECTRES } from './spectres.ts';

const ALEA_FIXE: Alea = { entier: () => 0 };

function etatDe(surcharge: Partial<EtatEntreDeux> = {}): EtatEntreDeux {
    return {
        regles: lireReglages(jeu.options, null),
        ordre: ['a', 'b', 'c', 'd'],
        phase: 'indice',
        equipes: { a: 0, b: 1, c: 0, d: 1 },
        scores: [0, 0],
        tour: 0,
        manche: 1,
        mediums: [1, 0],
        medium: 'a',
        spectre: ['Froid', 'Chaud'],
        dejaVus: ['Froid'],
        cible: 70,
        indice: '',
        position: 50,
        pari: null,
        gains: [0, 0],
        cartes: 0,
        prolongation: 0,
        ...surcharge,
    };
}

function suite(
    etat: EtatEntreDeux,
    joueur: string,
    coup: unknown,
): EtatEntreDeux {
    const tour = jeu.jouer(etat, joueur, coup, ALEA_FIXE);
    if ('erreur' in tour) {
        throw new Error(`Refus inattendu : ${tour.erreur}`);
    }
    return tour.etat as EtatEntreDeux;
}

function refus(
    etat: EtatEntreDeux,
    joueur: string,
    coup: unknown,
): string | null {
    const tour = jeu.jouer(etat, joueur, coup, ALEA_FIXE);
    return 'erreur' in tour ? tour.erreur : null;
}

const TEMPS = { type: 'temps' };
const enPari = (surcharge: Partial<EtatEntreDeux> = {}) =>
    etatDe({ phase: 'pari', indice: 'un café', position: 60, ...surcharge });
const parier = (cote: unknown) => ({ type: 'parier', cote });

describe('barème', () => {
    it('récompense la proximité de la cible', () => {
        expect([0, 2, 3, 7, 8, 12, 13, 60].map(pointsDeLEcart)).toEqual([
            4, 4, 3, 3, 2, 2, 0, 0,
        ]);
    });
});

describe('équipes', () => {
    it("répartit les joueurs et laisse l'hôte lancer la partie", () => {
        const etat = jeu.creer(
            ['a', 'b', 'c', 'd', 'e'],
            ALEA_FIXE,
        ) as EtatEntreDeux;
        expect(etat.phase).toBe('equipes');
        expect(
            Object.values(etat.equipes).filter((equipe) => equipe === 0),
        ).toHaveLength(3);
        expect(jeu.attendus(etat)).toEqual(['a']);
        expect(jeu.echeance?.(etat)).toBeNull();
        expect(jeu.classement(etat)).toBeNull();
        expect(jeu.vuePrivee(etat, 'a')).toEqual({ cible: null });
        expect(refus(etat, 'b', { type: 'commencer' })).toBe(
            'reserve_a_l_hote',
        );
        expect(refus(etat, 'a', { type: 'danser' })).toBe('coup_invalide');
        expect(suite(etat, 'a', { type: 'melanger' }).phase).toBe('equipes');

        const lance = suite(
            etatDe({ phase: 'equipes', manche: 0, mediums: [0, 0] }),
            'a',
            {
                type: 'commencer',
            },
        );
        expect(lance).toMatchObject({
            phase: 'indice',
            tour: 0,
            manche: 1,
            medium: 'a',
            mediums: [1, 0],
            spectre: SPECTRES[1],
            cible: 0,
            position: 50,
        });
        expect(jeu.attendus(lance)).toEqual(['a']);
        expect(jeu.echeance?.(lance)).toEqual({
            cle: 'indice-1',
            delaiMs: DELAI_INDICE_ED_MS,
            joueur: ARBITRE,
            coup: TEMPS,
        });
    });
});

describe('indice', () => {
    it('est réservé au médium, qui seul voit la cible', () => {
        const etat = etatDe();
        expect(jeu.vuePrivee(etat, 'a')).toEqual({ cible: 70 });
        expect(jeu.vuePrivee(etat, 'c')).toEqual({ cible: null });
        expect(jeu.vuePublique(etat)).toMatchObject({
            phase: 'indice',
            hote: 'a',
            medium: 'a',
            spectre: ['Froid', 'Chaud'],
            cible: null,
            objectif: 10,
        });
        const indice = (texte: unknown, type = 'indice') =>
            refus(etat, 'a', { type, texte });
        expect(refus(etat, 'c', { type: 'indice', texte: 'x' })).toBe(
            'pas_ton_tour',
        );
        expect(indice('un café', 'crier')).toBe('coup_invalide');
        expect(indice(undefined)).toBe('coup_invalide');
        expect(indice('   ')).toBe('coup_invalide');
        expect(indice('a'.repeat(61))).toBe('coup_invalide');
        expect(refus(etat, ARBITRE, { type: 'suite' })).toBe('coup_invalide');

        const donne = suite(etat, 'a', {
            type: 'indice',
            texte: '  un   café ',
        });
        expect(donne).toMatchObject({ phase: 'reglage', indice: 'un café' });
        expect(jeu.attendus(donne)).toEqual(['c']);
        expect(jeu.echeance?.(donne)?.delaiMs).toBe(DELAI_REGLAGE_MS);
    });

    it('passe la main si le médium renonce ou tarde', () => {
        const passe = suite(etatDe(), 'a', { type: 'passer' });
        expect(passe).toMatchObject({
            phase: 'indice',
            tour: 1,
            manche: 2,
            medium: 'b',
            mediums: [1, 1],
        });
        expect(suite(etatDe(), ARBITRE, TEMPS).tour).toBe(1);
    });

    it('reprend les spectres au début quand ils sont tous passés', () => {
        const etat = suite(
            etatDe({ dejaVus: SPECTRES.map(([gauche]) => gauche) }),
            'a',
            { type: 'passer' },
        );
        expect(etat.spectre).toEqual(SPECTRES[0]);
        expect(etat.dejaVus).toEqual(['Froid']);
    });
});

describe('réglage', () => {
    const depart = () => etatDe({ phase: 'reglage', indice: 'un café' });

    it('laisse les coéquipiers du médium placer le curseur', () => {
        const etat = depart();
        expect(refus(etat, 'a', { type: 'valider' })).toBe('pas_ton_tour');
        expect(refus(etat, 'b', { type: 'valider' })).toBe('pas_ton_tour');
        const regler = (position: unknown, type = 'regler') =>
            refus(etat, 'c', { type, position });
        expect(regler(60, 'pousser')).toBe('coup_invalide');
        expect(regler('60')).toBe('coup_invalide');
        expect(regler(-1)).toBe('coup_invalide');
        expect(regler(101)).toBe('coup_invalide');
        expect(regler(60.5)).toBe('coup_invalide');
        const regle = suite(etat, 'c', { type: 'regler', position: 68 });
        expect(regle).toMatchObject({ phase: 'reglage', position: 68 });
        const valide = suite(regle, 'c', { type: 'valider' });
        expect(valide.phase).toBe('pari');
        expect(jeu.attendus(valide)).toEqual(['b', 'd']);
        expect(jeu.echeance?.(valide)?.delaiMs).toBe(DELAI_PARI_MS);
        expect(suite(etat, ARBITRE, TEMPS).phase).toBe('pari');
    });
});

describe('pari et révélation', () => {
    it('réserve le pari à l’équipe adverse', () => {
        const etat = enPari();
        expect(refus(etat, 'c', parier('gauche'))).toBe('pas_ton_tour');
        expect(refus(etat, 'b', parier('haut'))).toBe('coup_invalide');
        expect(refus(etat, 'b', { type: 'miser', cote: 'gauche' })).toBe(
            'coup_invalide',
        );
    });

    it('donne un point à l’adversaire qui devine le bon côté', () => {
        const bon = suite(enPari(), 'b', parier('droite'));
        expect(bon).toMatchObject({
            phase: 'revelation',
            pari: 'droite',
            gains: [2, 1],
            scores: [2, 1],
        });
        expect(jeu.vuePublique(bon)).toMatchObject({ cible: 70 });
        expect(suite(enPari(), 'd', parier('gauche')).gains).toEqual([2, 0]);
        expect(
            suite(enPari({ position: 80 }), 'd', parier('gauche')).gains,
        ).toEqual([2, 1]);
        expect(suite(enPari(), ARBITRE, TEMPS).gains).toEqual([2, 0]);
    });

    it('ne donne rien à l’adversaire quand l’équipe au curseur marque quatre points', () => {
        expect(
            suite(enPari({ position: 69 }), 'b', parier('droite')).gains,
        ).toEqual([4, 0]);
        expect(
            suite(enPari({ position: 70 }), 'b', parier('droite')).gains,
        ).toEqual([4, 0]);
        expect(
            suite(
                enPari({ tour: 1, medium: 'b', position: 20, scores: [3, 3] }),
                'a',
                parier('droite'),
            ),
        ).toMatchObject({ gains: [1, 0], scores: [4, 3] });
    });
});

describe('suite et fin', () => {
    const revelation = (surcharge: Partial<EtatEntreDeux> = {}) =>
        etatDe({
            phase: 'revelation',
            gains: [2, 0],
            scores: [2, 0],
            ...surcharge,
        });

    it('passe à l’autre équipe et change de médium', () => {
        const etat = revelation();
        expect(jeu.attendus(etat)).toEqual(['a', 'b', 'c', 'd']);
        expect(jeu.echeance?.(etat)).toBeNull();
        expect(refus(etat, 'intrus', { type: 'suite' })).toBe('pas_ton_tour');
        expect(refus(etat, 'a', parier('gauche'))).toBe('coup_invalide');
        const suivante = suite(etat, 'd', { type: 'suite' });
        expect(suivante).toMatchObject({
            phase: 'indice',
            tour: 1,
            manche: 2,
            medium: 'b',
            pari: null,
            gains: [0, 0],
            scores: [2, 0],
        });
        expect(suite(etat, ARBITRE, TEMPS).tour).toBe(1);
    });

    it('fait rejouer l’équipe menée qui vient de marquer quatre points', () => {
        const etat = suite(revelation({ gains: [4, 0], scores: [4, 6] }), 'a', {
            type: 'suite',
        });
        expect(etat).toMatchObject({ tour: 0, medium: 'c', mediums: [2, 0] });
    });

    it('s’arrête dès qu’une équipe mène avec dix points', () => {
        const etat = suite(revelation({ scores: [10, 3] }), 'a', {
            type: 'suite',
        });
        expect(etat.phase).toBe('fini');
        expect(jeu.classement(etat)).toEqual(['a', 'c', 'b', 'd']);
        expect(jeu.attendus(etat)).toEqual([]);
        expect(jeu.echeance?.(etat)).toBeNull();
        expect(refus(etat, 'a', { type: 'suite' })).toBe('partie_terminee');
        expect(jeu.vuePublique(etat)).toMatchObject({ cible: 70 });
        const autre = suite(revelation({ scores: [3, 11] }), 'a', {
            type: 'suite',
        });
        expect(jeu.classement(autre)).toEqual(['b', 'd', 'a', 'c']);
        expect(
            suite(revelation({ scores: [10, 10] }), 'a', { type: 'suite' })
                .phase,
        ).toBe('indice');
    });
});

describe('coup automatique', () => {
    it('ne joue jamais à la place d’une équipe qui délibère', () => {
        const auto = (phase: EtatEntreDeux['phase']) =>
            jeu.coupAutomatique?.(etatDe({ phase }), 'a');
        expect(auto('equipes')).toEqual({ type: 'commencer' });
        expect(auto('indice')).toEqual({ type: 'passer' });
        expect(auto('reglage')).toBeNull();
        expect(auto('pari')).toBeNull();
        expect(auto('revelation')).toBeNull();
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
        const reglages = { points: 7, reglage: 60000 };
        const etat = jeu.creer(
            ['a', 'b', 'c', 'd', 'e'].slice(0, jeu.joueursMin),
            { entier: () => 0 },
            reglages,
        ) as { regles: unknown };
        expect(etat.regles).toEqual(reglages);
    });
});

describe('point de départ', () => {
    it('donne un point d’avance à l’équipe qui joue en second', () => {
        const etat = jeu.creer(['a', 'b', 'c', 'd'], {
            entier: () => 0,
        }) as EtatEntreDeux;
        expect(etat.tour).toBe(0);
        expect(etat.scores).toEqual([0, 1]);
    });
});

describe('sans équipes, à deux ou trois', () => {
    const trio = (surcharge: Partial<EtatEntreDeux> = {}) =>
        etatDe({
            ordre: ['a', 'b', 'c'],
            equipes: { a: 0, b: 0, c: 0 },
            scores: [5],
            mediums: [1],
            cartes: 3,
            ...surcharge,
        });
    const enReglage = (position: number) =>
        trio({ phase: 'reglage', indice: 'un café', position });

    it('commence aussitôt, avec sept cartes et un seul score', () => {
        const etat = jeu.creer(['a', 'b', 'c'], ALEA_FIXE) as EtatEntreDeux;
        expect(etat).toMatchObject({
            phase: 'indice',
            scores: [0],
            cartes: CARTES_ENSEMBLE,
            equipes: { a: 0, b: 0, c: 0 },
            medium: 'a',
        });
        expect(jeu.attendus(etat)).toEqual(['a']);
        expect(jeu.vuePublique(etat)).toMatchObject({ cartes: 7 });
        expect(jeu.vuePublique(etatDe())).toMatchObject({ cartes: null });
        expect(jeu.classement(etat)).toBeNull();
    });

    it('fait deviner tous les autres ensemble, sans pari', () => {
        const etat = enReglage(50);
        expect(jeu.attendus(etat)).toEqual(['b', 'c']);
        expect(refus(etat, 'a', { type: 'valider' })).toBe('pas_ton_tour');
        const regle = suite(etat, 'c', { type: 'regler', position: 64 });
        const revele = suite(regle, 'b', { type: 'valider' });
        expect(revele).toMatchObject({
            phase: 'revelation',
            gains: [3],
            scores: [8],
            cartes: 2,
        });
        expect(suite(enReglage(60), ARBITRE, TEMPS)).toMatchObject({
            phase: 'revelation',
            gains: [2],
            scores: [7],
        });
    });

    it('donne trois points et garde la carte en plein centre', () => {
        expect(suite(enReglage(70), 'b', { type: 'valider' })).toMatchObject({
            gains: [3],
            scores: [8],
            cartes: 3,
        });
    });

    it('fait tourner le médium et perd une carte quand il passe', () => {
        const suivante = suite(trio({ phase: 'revelation', cartes: 2 }), 'b', {
            type: 'suite',
        });
        expect(suivante).toMatchObject({
            phase: 'indice',
            medium: 'b',
            mediums: [2],
            cartes: 2,
        });
        expect(suite(suivante, 'b', { type: 'passer' })).toMatchObject({
            phase: 'indice',
            medium: 'c',
            cartes: 1,
        });
        expect(suite(trio({ cartes: 1 }), ARBITRE, TEMPS).phase).toBe('fini');
    });

    it('finit à la dernière carte et classe tout le monde ensemble', () => {
        const fin = suite(trio({ phase: 'revelation', cartes: 0 }), 'c', {
            type: 'suite',
        });
        expect(fin.phase).toBe('fini');
        expect(jeu.classement(fin)).toEqual(['a', 'b', 'c']);
    });
});

describe('bilan', () => {
    it('donne le score des deux équipes', () => {
        expect(jeu.bilan(etatDe({ phase: 'fini', scores: [10, 7] }))).toEqual({
            lignes: {
                a: { points: 10, texte: '10 pts', detail: 'Corail' },
                b: { points: 7, texte: '7 pts', detail: 'Azur' },
                c: { points: 10, texte: '10 pts', detail: 'Corail' },
                d: { points: 7, texte: '7 pts', detail: 'Azur' },
            },
            equipes: [
                {
                    nom: 'Corail',
                    joueurs: ['a', 'c'],
                    texte: '10 pts',
                    gagnante: true,
                },
                {
                    nom: 'Azur',
                    joueurs: ['b', 'd'],
                    texte: '7 pts',
                    gagnante: false,
                },
            ],
            gagnants: ['a', 'c'],
        });
        expect(
            jeu.bilan(etatDe({ phase: 'fini', scores: [3, 11] })).gagnants,
        ).toEqual(['b', 'd']);
    });

    it('donne le total commun quand on joue tous ensemble', () => {
        expect(
            jeu.bilan(
                etatDe({
                    ordre: ['a', 'b'],
                    equipes: {},
                    phase: 'fini',
                    scores: [14, 0],
                }),
            ),
        ).toEqual({
            lignes: {
                a: { points: 14, texte: '14 pts' },
                b: { points: 14, texte: '14 pts' },
            },
            gagnants: [],
        });
    });
});

describe('point d’avance', () => {
    it('va à l’équipe qui joue en second, quelle qu’elle soit', () => {
        const salon = etatDe({ phase: 'equipes', manche: 0, scores: [0, 1] });
        const corailDabord = jeu.jouer(
            salon,
            'a',
            { type: 'commencer' },
            { entier: () => 0 },
        );
        const azurDabord = jeu.jouer(
            salon,
            'a',
            { type: 'commencer' },
            { entier: () => 1 },
        );
        expect(
            'etat' in corailDabord && (corailDabord.etat as EtatEntreDeux),
        ).toMatchObject({ tour: 0, scores: [0, 1] });
        expect(
            'etat' in azurDabord && (azurDabord.etat as EtatEntreDeux),
        ).toMatchObject({ tour: 1, scores: [1, 0] });
    });

    it('n’existe pas quand on joue tous ensemble', () => {
        const duo = jeu.jouer(
            etatDe({
                ordre: ['a', 'b'],
                equipes: {},
                phase: 'equipes',
                manche: 0,
                scores: [0, 0],
            }),
            'a',
            { type: 'commencer' },
            { entier: () => 1 },
        );
        expect('etat' in duo && (duo.etat as EtatEntreDeux).scores).toEqual([
            0, 0,
        ]);
    });
});

describe('mort subite et jeu tous ensemble', () => {
    const enRevelation = (surcharge: Partial<EtatEntreDeux>) =>
        etatDe({ phase: 'revelation', gains: [0, 0], ...surcharge });

    it('fait jouer un tour de plus à chaque équipe quand elles finissent à égalité', () => {
        const egalite = suite(
            enRevelation({ scores: [10, 10], tour: 0 }),
            'a',
            {
                type: 'suite',
            },
        );
        expect(egalite).toMatchObject({
            phase: 'indice',
            tour: 1,
            prolongation: 2,
        });
        const second = suite(
            { ...egalite, phase: 'revelation', scores: [10, 12] },
            'a',
            { type: 'suite' },
        );
        expect(second).toMatchObject({
            phase: 'indice',
            tour: 0,
            prolongation: 1,
        });
        expect(
            suite({ ...second, phase: 'revelation', scores: [14, 12] }, 'a', {
                type: 'suite',
            }).phase,
        ).toBe('fini');
        expect(
            suite({ ...second, phase: 'revelation', scores: [12, 12] }, 'a', {
                type: 'suite',
            }),
        ).toMatchObject({ phase: 'indice', prolongation: 2 });
    });

    it('se joue tous ensemble à quatre quand le réglage le demande', () => {
        const etat = jeu.creer(['a', 'b', 'c', 'd'], ALEA_FIXE, {
            ...lireReglages(jeu.options, null),
            mode: 1,
        }) as EtatEntreDeux;
        expect(etat).toMatchObject({ phase: 'indice', scores: [0], cartes: 7 });
        expect(jeu.bilan({ ...etat, phase: 'fini' }).gagnants).toEqual([]);
    });
});
