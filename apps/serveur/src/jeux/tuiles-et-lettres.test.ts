import { describe, expect, it } from 'vitest';
import type { Alea } from './jeu.ts';
import {
    CENTRE,
    CHEVALET,
    type CasePosee,
    type EtatTuiles,
    type Tuile,
    creerSac,
    tuilesEtLettres as jeu,
    primeDe,
} from './tuiles-et-lettres.ts';

const ALEA_FIXE: Alea = { entier: () => 0 };
const VALEURS = Object.fromEntries(
    creerSac().map((tuile) => [tuile.lettre, tuile.valeur]),
);

let compteur = 0;

function tuile(lettre: string): Tuile {
    compteur += 1;
    return {
        id: `${lettre}-${String(compteur)}`,
        lettre,
        valeur: VALEURS[lettre] as number,
    };
}

function tuiles(lettres: string): Tuile[] {
    return [...lettres].map(tuile);
}

function plateauAvec(mots: Record<number, string>): (CasePosee | null)[] {
    const plateau: (CasePosee | null)[] = Array.from(
        { length: 225 },
        () => null,
    );
    for (const [depart, mot] of Object.entries(mots)) {
        [...mot].forEach((lettre, rang) => {
            plateau[Number(depart) + rang] = {
                lettre,
                valeur: VALEURS[lettre] as number,
                joker: false,
            };
        });
    }
    return plateau;
}

function etatDe(surcharge: Partial<EtatTuiles> = {}): EtatTuiles {
    return {
        regles: { refus: 0 },
        ordre: ['a', 'b'],
        plateau: plateauAvec({}),
        sac: tuiles('EEEEEEEEEEEE'),
        chevalets: { a: tuiles('CHATONS'), b: tuiles('SIERNUX') },
        scores: { a: 0, b: 0 },
        tour: 'a',
        blancs: 0,
        phase: 'jeu',
        posees: [],
        dernier: null,
        ...surcharge,
    };
}

function suite(etat: EtatTuiles, joueur: string, coup: unknown): EtatTuiles {
    const tour = jeu.jouer(etat, joueur, coup, ALEA_FIXE);
    if ('erreur' in tour) {
        throw new Error(`Refus inattendu : ${tour.erreur}`);
    }
    return tour.etat as EtatTuiles;
}

function refus(etat: EtatTuiles, joueur: string, coup: unknown): string | null {
    const tour = jeu.jouer(etat, joueur, coup, ALEA_FIXE);
    return 'erreur' in tour ? tour.erreur : null;
}

function poser(
    etat: EtatTuiles,
    lettres: string,
    positions: number[],
    choix: string[] = [],
) {
    const chevalet = [...(etat.chevalets[etat.tour] as Tuile[])];
    return {
        type: 'poser',
        tuiles: [...lettres].map((lettre, rang) => {
            const trouvee = chevalet.findIndex(
                (autre) => autre.lettre === lettre,
            );
            const [prise] = chevalet.splice(trouvee, 1);
            return {
                id: prise?.id,
                position: positions[rang],
                lettre: choix[rang],
            };
        }),
    };
}

const APRES_CHAT = () =>
    etatDe({ plateau: plateauAvec({ 111: 'CHAT' }), tour: 'b' });

describe('matériel', () => {
    it('compte 102 tuiles, dont deux jokers sans valeur', () => {
        const sac = creerSac();
        expect(sac).toHaveLength(102);
        expect(new Set(sac.map((jeton) => jeton.id)).size).toBe(102);
        expect(sac.filter((jeton) => jeton.lettre === '?')).toEqual([
            { id: '?0', lettre: '?', valeur: 0 },
            { id: '?1', lettre: '?', valeur: 0 },
        ]);
        expect(sac.filter((jeton) => jeton.lettre === 'E')).toHaveLength(15);
        expect(VALEURS.K).toBe(10);
    });

    it('place les cases de prime', () => {
        expect([0, CENTRE, 20, 3, 1].map(primeDe)).toEqual([
            'MT',
            'MD',
            'LT',
            'LD',
            null,
        ]);
    });

    it('donne sept tuiles à chacun', () => {
        const etat = jeu.creer(['a', 'b'], ALEA_FIXE) as EtatTuiles;
        expect(etat.chevalets.a).toHaveLength(CHEVALET);
        expect(etat.chevalets.b).toHaveLength(CHEVALET);
        expect(etat.sac).toHaveLength(102 - 2 * CHEVALET);
        expect(etat.plateau).toHaveLength(225);
        expect(etat.plateau.every((caseVide) => caseVide === null)).toBe(true);
        expect(jeu.attendus(etat)).toEqual(['a']);
        expect(jeu.classement(etat)).toBeNull();
    });
});

describe('poser', () => {
    it('compte le premier mot, doublé par la case centrale', () => {
        const depart = etatDe();
        const etat = suite(
            depart,
            'a',
            poser(depart, 'CHAT', [111, 112, 113, 114]),
        );
        expect(etat.scores).toEqual({ a: 18, b: 0 });
        expect(etat.plateau[112]).toEqual({
            lettre: 'H',
            valeur: 4,
            joker: false,
        });
        expect(etat.chevalets.a).toHaveLength(CHEVALET);
        expect(etat.sac).toHaveLength(8);
        expect(etat.tour).toBe('b');
        expect(etat.posees).toEqual([111, 112, 113, 114]);
        expect(etat.dernier).toEqual({
            joueur: 'a',
            action: 'pose',
            mots: ['CHAT'],
            points: 18,
        });
    });

    it('ajoute cinquante points quand les sept tuiles sont posées', () => {
        const depart = etatDe();
        const etat = suite(
            depart,
            'a',
            poser(depart, 'CHATONS', [109, 110, 111, 112, 113, 114, 115]),
        );
        expect(etat.scores.a).toBe(74);
    });

    it('prolonge un mot ou le croise, sans recompter les primes déjà couvertes', () => {
        const depart = APRES_CHAT();
        const pluriel = suite(depart, 'b', poser(depart, 'S', [115]));
        expect(pluriel.dernier?.mots).toEqual(['CHATS']);
        expect(pluriel.scores.b).toBe(10);

        const croise = suite(
            depart,
            'b',
            poser(depart, 'IER', [127, 142, 157]),
        );
        expect(croise.dernier?.mots).toEqual(['HIER']);
        expect(croise.scores.b).toBe(7);
    });

    it('compte tous les mots formés par une pose parallèle', () => {
        const depart = APRES_CHAT();
        const etat = suite(depart, 'b', poser(depart, 'NU', [128, 129]));
        expect(etat.dernier?.mots).toEqual(['NU', 'AN', 'TU']);
        expect(etat.scores.b).toBe(8);
    });

    it('donne au joker la lettre choisie, pour zéro point', () => {
        const depart = etatDe({
            plateau: plateauAvec({ 111: 'CHAT' }),
            chevalets: { a: tuiles('?EEEEEE'), b: [] },
        });
        const etat = suite(depart, 'a', poser(depart, '?', [115], ['S']));
        expect(etat.plateau[115]).toEqual({
            lettre: 'S',
            valeur: 0,
            joker: true,
        });
        expect(etat.scores.a).toBe(9);
        expect(refus(depart, 'a', poser(depart, '?', [115]))).toBe(
            'coup_invalide',
        );
        expect(refus(depart, 'a', poser(depart, '?', [115], ['é']))).toBe(
            'coup_invalide',
        );
    });

    it('refuse les demandes mal formées', () => {
        const depart = APRES_CHAT();
        const [premiere] = depart.chevalets.b as Tuile[];
        const essai = (demandes: unknown) =>
            refus(depart, 'b', { type: 'poser', tuiles: demandes });
        expect(essai(undefined)).toBe('coup_invalide');
        expect(essai([])).toBe('coup_invalide');
        expect(essai([{ id: 'inconnue', position: 115 }])).toBe(
            'coup_invalide',
        );
        expect(essai([{ id: premiere?.id, position: 'x' }])).toBe(
            'coup_invalide',
        );
        expect(essai([{ id: premiere?.id, position: 999 }])).toBe(
            'coup_invalide',
        );
        expect(essai([{ id: premiere?.id, position: 112 }])).toBe(
            'coup_invalide',
        );
        expect(
            essai([
                { id: premiere?.id, position: 115 },
                { id: premiere?.id, position: 116 },
            ]),
        ).toBe('coup_invalide');
        expect(
            essai([
                { id: premiere?.id, position: 115 },
                { id: depart.chevalets.b?.[1]?.id, position: 115 },
            ]),
        ).toBe('coup_invalide');
    });

    it('refuse les placements interdits', () => {
        const vide = etatDe();
        expect(refus(vide, 'a', poser(vide, 'CHAT', [0, 1, 2, 3]))).toBe(
            'placement_invalide',
        );
        expect(refus(vide, 'a', poser(vide, 'A', [CENTRE]))).toBe(
            'placement_invalide',
        );
        const depart = APRES_CHAT();
        expect(refus(depart, 'b', poser(depart, 'SE', [0, 1]))).toBe(
            'placement_invalide',
        );
        expect(refus(depart, 'b', poser(depart, 'SE', [115, 117]))).toBe(
            'placement_invalide',
        );
        expect(refus(depart, 'b', poser(depart, 'SE', [115, 131]))).toBe(
            'placement_invalide',
        );
    });

    it('ne relie pas la fin d’une rangée au début de la suivante', () => {
        const finDeRangee = etatDe({
            plateau: plateauAvec({ 14: 'A', 111: 'CHAT' }),
            tour: 'b',
        });
        expect(
            refus(finDeRangee, 'b', poser(finDeRangee, 'SE', [15, 16])),
        ).toBe('placement_invalide');
        const debutDeRangee = etatDe({
            plateau: plateauAvec({ 15: 'A', 111: 'CHAT' }),
            tour: 'b',
        });
        expect(
            refus(debutDeRangee, 'b', poser(debutDeRangee, 'SE', [13, 14])),
        ).toBe('placement_invalide');
    });

    it('refuse un mot absent du dictionnaire', () => {
        const depart = APRES_CHAT();
        expect(refus(depart, 'b', poser(depart, 'X', [115]))).toBe(
            'mot_inconnu',
        );
    });
});

describe('échanger et passer', () => {
    it('échange des tuiles contre celles du sac', () => {
        const depart = etatDe();
        const [premiere, deuxieme] = depart.chevalets.a as Tuile[];
        const echanger = (ids: unknown) =>
            refus(depart, 'a', { type: 'echanger', tuiles: ids });
        expect(echanger(undefined)).toBe('coup_invalide');
        expect(echanger([])).toBe('coup_invalide');
        expect(echanger(['inconnue'])).toBe('coup_invalide');
        expect(echanger([premiere?.id, premiere?.id])).toBe('coup_invalide');
        expect(
            refus({ ...depart, sac: tuiles('EEEEEE') }, 'a', {
                type: 'echanger',
                tuiles: [premiere?.id],
            }),
        ).toBe('sac_trop_vide');

        const etat = suite(depart, 'a', {
            type: 'echanger',
            tuiles: [premiere?.id, deuxieme?.id],
        });
        expect(etat.chevalets.a).toHaveLength(CHEVALET);
        expect(etat.chevalets.a).not.toContain(premiere);
        expect(etat.sac).toHaveLength(12);
        expect(etat.sac).toContain(premiere);
        expect(etat).toMatchObject({ tour: 'b', blancs: 0, posees: [] });
        expect(etat.dernier).toEqual({
            joueur: 'a',
            action: 'echange',
            mots: [],
            points: 0,
        });
    });

    it('termine la partie quand chacun a passé trois fois de suite', () => {
        const depart = etatDe({ scores: { a: 30, b: 40 }, blancs: 4 });
        expect(refus(depart, 'b', { type: 'passer' })).toBe('pas_ton_tour');
        expect(refus(depart, 'a', { type: 'danser' })).toBe('coup_invalide');
        const avant = suite(depart, 'a', { type: 'passer' });
        expect(avant).toMatchObject({ phase: 'jeu', tour: 'b', blancs: 5 });
        const etat = suite(avant, 'b', { type: 'passer' });
        expect(etat.phase).toBe('fini');
        expect(etat.scores).toEqual({ a: 30 - 12, b: 40 - 16 });
        expect(jeu.classement(etat)).toEqual(['b', 'a']);
        expect(jeu.attendus(etat)).toEqual([]);
        expect(refus(etat, 'a', { type: 'passer' })).toBe('partie_terminee');
    });

    it('remet le compteur de tours blancs à zéro après une pose', () => {
        const depart = etatDe({ blancs: 3 });
        expect(
            suite(depart, 'a', poser(depart, 'CHAT', [111, 112, 113, 114]))
                .blancs,
        ).toBe(0);
    });
});

describe('fin de partie', () => {
    it('donne au joueur qui vide son chevalet les points des autres', () => {
        const depart = etatDe({
            plateau: plateauAvec({ 111: 'CHAT' }),
            sac: [],
            chevalets: { a: tuiles('S'), b: tuiles('KE') },
            scores: { a: 50, b: 60 },
        });
        const etat = suite(depart, 'a', poser(depart, 'S', [115]));
        expect(etat.phase).toBe('fini');
        expect(etat.scores).toEqual({ a: 50 + 10 + 11, b: 60 - 11 });
        expect(jeu.classement(etat)).toEqual(['a', 'b']);
    });
});

describe('vues et coup automatique', () => {
    it('montre le plateau à tous et le chevalet à son joueur', () => {
        const etat = etatDe();
        expect(jeu.vuePublique(etat)).toEqual({
            phase: 'jeu',
            plateau: etat.plateau,
            sac: 12,
            scores: { a: 0, b: 0 },
            tour: 'a',
            tailles: { a: 7, b: 7 },
            posees: [],
            dernier: null,
        });
        expect(jeu.vuePrivee(etat, 'a')).toEqual({
            chevalet: etat.chevalets.a,
        });
        expect(jeu.vuePrivee(etat, 'tele')).toEqual({ chevalet: [] });
        expect(jeu.coupAutomatique?.(etat, 'a')).toEqual({ type: 'passer' });
    });
});

describe('réglage du mot refusé', () => {
    it('fait perdre le tour quand le réglage le demande', () => {
        const depart = { ...APRES_CHAT(), regles: { refus: 1 } };
        const perdu = suite(depart, 'b', poser(depart, 'X', [115]));
        expect(perdu.tour).toBe('a');
        expect(perdu.dernier).toMatchObject({
            joueur: 'b',
            action: 'refuse',
            points: 0,
        });
        expect(perdu.dernier?.mots.length).toBeGreaterThan(0);
        expect(perdu.plateau).toEqual(depart.plateau);
        expect((jeu.creer(['a', 'b'], ALEA_FIXE) as EtatTuiles).regles).toEqual(
            {
                refus: 1,
            },
        );
    });
});
