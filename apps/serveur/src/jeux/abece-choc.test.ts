import { describe, expect, it } from 'vitest';
import {
    type Action,
    type CarteAbece,
    DELAI_DERNIERE_CARTE_MS,
    DELAI_TOUR_MS,
    DELAI_VOTE_MS,
    type EtatAbece,
    JOKER,
    MAIN_ABECE,
    MANCHES_A_GAGNER,
    abeceChoc as jeu,
    cleDeMot,
    commencePar,
    creerPaquetAbece,
    normaliser,
    sansArticle,
} from './abece-choc.ts';
import { ARBITRE, type Alea, lireReglages } from './jeu.ts';
import { LISTES } from './listes.ts';

const ALEA_FIXE: Alea = { entier: () => 0 };

let compteur = 0;

function lettre(valeur: string, bonus = 0): CarteAbece {
    compteur += 1;
    return {
        id: `${valeur}-${String(compteur)}`,
        lettre: valeur,
        bonus,
        action: null,
    };
}

function action(valeur: Action): CarteAbece {
    compteur += 1;
    return {
        id: `${valeur}-${String(compteur)}`,
        lettre: null,
        bonus: 0,
        action: valeur,
    };
}

function etatDe(surcharge: Partial<EtatAbece> = {}): EtatAbece {
    return {
        regles: lireReglages(jeu.options, null),
        ordre: ['a', 'b', 'c'],
        mains: {
            a: [lettre('A'), lettre('B')],
            b: [lettre('C'), lettre('D')],
            c: [lettre('E'), lettre('F'), lettre('G')],
        },
        pioche: [lettre('P'), lettre('R'), lettre('S')],
        defausse: [],
        sens: 1,
        tour: 'a',
        phase: 'tour',
        liste: 'Fruits',
        propositions: [],
        vues: [],
        dits: [],
        acceptes: [],
        enAttente: null,
        votes: {},
        aDonner: 0,
        choisi: 'c',
        passes: 0,
        manche: 1,
        gagnees: { a: 0, b: 0, c: 0 },
        compteur: 5,
        dernier: null,
        ...surcharge,
    };
}

function suite(etat: EtatAbece, joueur: string, coup: unknown): EtatAbece {
    const tour = jeu.jouer(etat, joueur, coup, ALEA_FIXE);
    if ('erreur' in tour) {
        throw new Error(`Refus inattendu : ${tour.erreur}`);
    }
    return tour.etat as EtatAbece;
}

function refus(etat: EtatAbece, joueur: string, coup: unknown): string | null {
    const tour = jeu.jouer(etat, joueur, coup, ALEA_FIXE);
    return 'erreur' in tour ? tour.erreur : null;
}

function premiere(etat: EtatAbece, joueur = 'a'): CarteAbece {
    return (etat.mains[joueur] as CarteAbece[])[0] as CarteAbece;
}

function enJugement(surcharge: Partial<EtatAbece> = {}, mot = 'Ananas') {
    const depart = etatDe(surcharge);
    const carte = premiere(depart);
    return {
        carte,
        etat: suite(depart, 'a', { type: 'poser', carte: carte.id, mot }),
    };
}

const verdict = (valide: boolean | null) => ({
    type: 'verdicts',
    verdicts: valide === null ? null : { reponse: valide },
});

describe('paquet et mots', () => {
    it('compte 62 lettres et 16 actions, plus les jokers demandés', () => {
        expect(creerPaquetAbece()).toHaveLength(78);
        expect(
            creerPaquetAbece().filter((carte) => carte.lettre === JOKER),
        ).toHaveLength(0);
        const paquet = creerPaquetAbece(2);
        expect(paquet).toHaveLength(80);
        expect(new Set(paquet.map((carte) => carte.id)).size).toBe(80);
        expect(paquet.filter((carte) => carte.lettre)).toHaveLength(64);
        expect(paquet.filter((carte) => carte.lettre === JOKER)).toHaveLength(
            2,
        );
        expect(paquet.filter((carte) => carte.action)).toHaveLength(16);
        const bonus = (valeur: string) =>
            paquet.find((carte) => carte.lettre === valeur)?.bonus;
        expect(
            ['A', 'E', 'H', 'U', 'K', 'W', 'Z', 'Q', 'X'].map(bonus),
        ).toEqual([0, 1, 1, 1, 2, 2, 2, 3, 3]);
    });

    it('compare les mots sans accents, majuscules ni articles', () => {
        expect(normaliser('  Éléphant   ROSE ')).toBe('elephant rose');
        expect(sansArticle("L'Orange")).toBe('orange');
        expect(sansArticle('la  Pomme')).toBe('pomme');
        expect(cleDeMot("L'Ananas !")).toBe('ananas');
        expect(cleDeMot('Porc-épic.')).toBe('porc epic');
        expect(commencePar('La Havane', 'L')).toBe(true);
        expect(commencePar('La Havane', 'H')).toBe(true);
        expect(commencePar('élan', 'E')).toBe(true);
        expect(commencePar('Œuf', 'O')).toBe(true);
        expect(normaliser('Ex æquo')).toBe('ex aequo');
        expect(commencePar('Pomme', 'B')).toBe(false);
    });
});

describe('début de manche', () => {
    it('donne huit cartes et propose trois listes au premier joueur', () => {
        const etat = jeu.creer(['a', 'b', 'c'], ALEA_FIXE) as EtatAbece;
        expect(Object.values(etat.mains).map((main) => main.length)).toEqual([
            MAIN_ABECE,
            MAIN_ABECE,
            MAIN_ABECE,
        ]);
        expect(etat.pioche).toHaveLength(78 - 3 * MAIN_ABECE);
        expect(etat.phase).toBe('choix');
        expect(new Set(etat.propositions).size).toBe(3);
        expect(etat.propositions.every((liste) => LISTES.includes(liste))).toBe(
            true,
        );
        expect(etat.vues).toEqual(etat.propositions);
        expect(jeu.attendus(etat)).toEqual(['a']);
        expect(jeu.classement(etat)).toBeNull();
        expect(jeu.arbitrage?.(etat)).toBeNull();
        expect(jeu.echeance?.(etat)).toEqual({
            cle: 'choix-1',
            delaiMs: DELAI_TOUR_MS,
            joueur: 'a',
            coup: { type: 'choisir', liste: 0 },
        });
    });

    it('lance le jeu une fois la liste choisie', () => {
        const depart = etatDe({
            phase: 'choix',
            liste: null,
            propositions: ['Fruits', 'Pays', 'Métiers'],
            dits: ['vieux'],
        });
        expect(refus(depart, 'b', { type: 'choisir', liste: 0 })).toBe(
            'pas_ton_tour',
        );
        expect(refus(depart, 'a', { type: 'poser', liste: 0 })).toBe(
            'coup_invalide',
        );
        expect(refus(depart, 'a', { type: 'choisir', liste: 7 })).toBe(
            'coup_invalide',
        );
        expect(refus(depart, 'a', { type: 'choisir', liste: 'length' })).toBe(
            'coup_invalide',
        );
        expect(refus(depart, ARBITRE, { type: 'temps' })).toBe('coup_invalide');
        const etat = suite(depart, 'a', { type: 'choisir', liste: 1 });
        expect(etat).toMatchObject({
            liste: 'Pays',
            propositions: [],
            dits: [],
            phase: 'tour',
            tour: 'b',
            compteur: 6,
        });
    });

    it('repart des listes déjà vues quand il n’en reste plus assez', () => {
        const carte = action('liste');
        const etat = suite(
            etatDe({
                vues: LISTES.slice(2),
                mains: { a: [carte, lettre('A')], b: [], c: [] },
            }),
            'a',
            { type: 'poser', carte: carte.id },
        );
        expect(etat.propositions).toHaveLength(3);
        expect(etat.vues).toEqual(etat.propositions);
    });
});

describe('poser une lettre', () => {
    it('refuse les coups mal formés sans pénalité', () => {
        const etat = etatDe();
        const carte = premiere(etat).id;
        expect(refus(etat, 'b', { type: 'piocher' })).toBe('pas_ton_tour');
        expect(refus(etat, 'a', { type: 'danser' })).toBe('coup_invalide');
        expect(refus(etat, 'a', { type: 'poser', carte: 'x', mot: 'A' })).toBe(
            'coup_invalide',
        );
        expect(refus(etat, 'a', { type: 'poser', carte })).toBe('mot_invalide');
        expect(refus(etat, 'a', { type: 'poser', carte, mot: '   ' })).toBe(
            'mot_invalide',
        );
        expect(
            refus(etat, 'a', { type: 'poser', carte, mot: 'a'.repeat(41) }),
        ).toBe('mot_invalide');
        expect(refus(etat, 'a', { type: 'poser', carte, mot: 'Banane' })).toBe(
            'mauvaise_lettre',
        );
        expect(refus(etat, ARBITRE, { type: 'depouiller' })).toBe(
            'coup_invalide',
        );
    });

    it('pénalise un mot déjà dit', () => {
        const depart = etatDe({ dits: ['ananas'] });
        const etat = suite(depart, 'a', {
            type: 'poser',
            carte: premiere(depart).id,
            mot: "L'Ananas !",
        });
        expect(etat.mains.a).toHaveLength(3);
        expect(etat.tour).toBe('b');
        expect(etat.dernier).toEqual({
            joueur: 'a',
            action: 'deja_dit',
            mot: "L'Ananas !",
        });
    });

    it("soumet le mot à l'arbitre et attend son verdict", () => {
        const { etat } = enJugement({}, '  Ananas   frais ');
        expect(etat.phase).toBe('jugement');
        expect(etat.enAttente?.mot).toBe('Ananas frais');
        expect(jeu.attendus(etat)).toEqual([]);
        expect(jeu.echeance?.(etat)).toBeNull();
        expect(jeu.arbitrage?.(etat)).toEqual({
            cle: 'jugement-6',
            questions: [
                {
                    id: 'reponse',
                    categorie: 'Fruits',
                    lettre: 'A',
                    reponse: 'Ananas frais',
                },
            ],
        });
        expect(refus(etat, 'a', verdict(true))).toBe('pas_ton_tour');
        expect(refus(etat, 'b', { type: 'piocher' })).toBe('pas_ton_tour');
        expect(refus(etat, ARBITRE, { type: 'temps' })).toBe('coup_invalide');
    });

    it('pose la carte quand le mot est accepté', () => {
        const { etat: attente, carte } = enJugement();
        const etat = suite(attente, ARBITRE, verdict(true));
        expect(etat.mains.a).toHaveLength(1);
        expect(etat.defausse).toEqual([carte]);
        expect(etat.dits).toEqual(['ananas']);
        expect(etat.acceptes).toEqual([{ joueur: 'a', mot: 'Ananas' }]);
        expect(etat.dernier).toEqual({
            joueur: 'a',
            action: 'pose',
            mot: 'Ananas',
        });
        expect(etat).toMatchObject({
            phase: 'tour',
            tour: 'b',
            enAttente: null,
        });
        expect(jeu.echeance?.(etat)).toEqual({
            cle: 'tour-7',
            delaiMs: DELAI_TOUR_MS,
            joueur: ARBITRE,
            coup: { type: 'temps' },
        });
    });

    it('fait piocher quand le mot est refusé', () => {
        const { etat: attente } = enJugement();
        const etat = suite(attente, ARBITRE, verdict(false));
        expect(etat.mains.a).toHaveLength(3);
        expect(etat.defausse).toEqual([]);
        expect(etat.dits).toEqual([]);
        expect(etat.tour).toBe('b');
        expect(etat.dernier).toEqual({
            joueur: 'a',
            action: 'refuse',
            mot: 'Ananas',
        });
    });
});

describe('vote de repli', () => {
    const enVote = () =>
        suite(enJugement().etat, ARBITRE, { type: 'verdicts' });

    it("s'ouvre quand l'arbitre ne peut pas juger", () => {
        const etat = suite(enJugement().etat, ARBITRE, verdict(null));
        expect(etat.phase).toBe('vote');
        expect(jeu.attendus(etat)).toEqual(['b', 'c']);
        expect(jeu.echeance?.(etat)).toEqual({
            cle: 'vote-7',
            delaiMs: DELAI_VOTE_MS,
            joueur: ARBITRE,
            coup: { type: 'depouiller' },
        });
        expect(refus(etat, 'a', { type: 'voter', pour: true })).toBe(
            'pas_ton_tour',
        );
        expect(refus(etat, 'intrus', { type: 'voter', pour: true })).toBe(
            'pas_ton_tour',
        );
        expect(refus(etat, 'b', { type: 'voter', pour: 'oui' })).toBe(
            'coup_invalide',
        );
        expect(refus(etat, 'b', { type: 'crier', pour: true })).toBe(
            'coup_invalide',
        );
        expect(refus(etat, ARBITRE, { type: 'temps' })).toBe('coup_invalide');
    });

    it('refuse le mot à la majorité des voix', () => {
        const premier = suite(enVote(), 'b', { type: 'voter', pour: false });
        expect(premier.phase).toBe('vote');
        expect(jeu.attendus(premier)).toEqual(['c']);
        expect(refus(premier, 'b', { type: 'voter', pour: true })).toBe(
            'pas_ton_tour',
        );
        const etat = suite(premier, 'c', { type: 'voter', pour: false });
        expect(etat.dernier?.action).toBe('refuse');
        expect(etat.votes).toEqual({});
    });

    it("accepte le mot en cas d'égalité ou sans vote", () => {
        const partage = suite(
            suite(enVote(), 'b', { type: 'voter', pour: false }),
            'c',
            { type: 'voter', pour: true },
        );
        expect(partage.dernier?.action).toBe('pose');
        const sansVoix = suite(enVote(), ARBITRE, { type: 'depouiller' });
        expect(sansVoix.dernier?.action).toBe('pose');
        const uneVoix = suite(
            suite(enVote(), 'b', { type: 'voter', pour: false }),
            ARBITRE,
            { type: 'depouiller' },
        );
        expect(uneVoix.dernier?.action).toBe('refuse');
    });
});

describe('lettres à bonus', () => {
    const enDon = () => {
        const depart = etatDe({
            mains: { a: [lettre('K', 2), lettre('B')], b: [], c: [] },
        });
        return suite(
            suite(depart, 'a', {
                type: 'poser',
                carte: premiere(depart).id,
                mot: 'Kiwi',
            }),
            ARBITRE,
            verdict(true),
        );
    };

    it('font distribuer des cartes aux adversaires', () => {
        const etat = enDon();
        expect(etat).toMatchObject({ phase: 'don', aDonner: 2, tour: 'a' });
        expect(jeu.attendus(etat)).toEqual(['a']);
        expect(jeu.echeance?.(etat)).toEqual({
            cle: 'don-7',
            delaiMs: DELAI_TOUR_MS,
            joueur: 'a',
            coup: { type: 'donner', cibles: ['b', 'b'] },
        });
        const donner = (cibles: unknown, type = 'donner') =>
            refus(etat, 'a', { type, cibles });
        expect(donner(['b', 'c'], 'poser')).toBe('coup_invalide');
        expect(donner('b')).toBe('coup_invalide');
        expect(donner(['b'])).toBe('coup_invalide');
        expect(donner(['a', 'b'])).toBe('coup_invalide');
        expect(donner(['b', 'z'])).toBe('coup_invalide');
        expect(refus(etat, 'b', { type: 'donner', cibles: ['a', 'c'] })).toBe(
            'pas_ton_tour',
        );

        const apres = suite(etat, 'a', { type: 'donner', cibles: ['b', 'c'] });
        expect(apres.mains.b).toHaveLength(1);
        expect(apres.mains.c).toHaveLength(1);
        expect(apres.pioche).toHaveLength(1);
        expect(apres).toMatchObject({ phase: 'tour', tour: 'b', aDonner: 0 });
        expect(apres.dernier).toEqual({ joueur: 'a', action: 'donne' });
        expect(
            suite(etat, 'a', jeu.coupAutomatique?.(etat, 'a')).mains.b,
        ).toHaveLength(2);
    });
});

describe('cartes Action', () => {
    function jouerAction(valeur: Action, surcharge: Partial<EtatAbece> = {}) {
        const carte = action(valeur);
        const depart = etatDe({
            mains: {
                a: [carte, lettre('A')],
                b: [lettre('C'), lettre('D')],
                c: [lettre('E')],
            },
            ...surcharge,
        });
        return { carte, depart };
    }

    it('ne peuvent pas être la dernière carte posée', () => {
        const carte = action('stop');
        expect(
            refus(etatDe({ mains: { a: [carte], b: [], c: [] } }), 'a', {
                type: 'poser',
                carte: carte.id,
            }),
        ).toBe('derniere_carte_action');
    });

    it('inversent le sens du jeu', () => {
        const { carte, depart } = jouerAction('inverse');
        const etat = suite(depart, 'a', { type: 'poser', carte: carte.id });
        expect(etat).toMatchObject({ sens: -1, tour: 'c' });
        expect(etat.defausse).toEqual([carte]);
        expect(etat.dernier).toEqual({ joueur: 'a', action: 'inverse' });
        const retour = jouerAction('inverse', { sens: -1 });
        expect(
            suite(retour.depart, 'a', {
                type: 'poser',
                carte: retour.carte.id,
            }),
        ).toMatchObject({ sens: 1, tour: 'b' });
    });

    it('font sauter le tour du joueur suivant', () => {
        const { carte, depart } = jouerAction('stop');
        expect(
            suite(depart, 'a', { type: 'poser', carte: carte.id }).tour,
        ).toBe('c');
    });

    it('échangent deux mains', () => {
        const { carte, depart } = jouerAction('echange');
        const poser = (cible?: unknown) => ({
            type: 'poser',
            carte: carte.id,
            cible,
        });
        expect(refus(depart, 'a', poser())).toBe('cible_invalide');
        expect(refus(depart, 'a', poser('a'))).toBe('cible_invalide');
        expect(refus(depart, 'a', poser('z'))).toBe('cible_invalide');
        const etat = suite(depart, 'a', poser('b'));
        expect(etat.mains.a).toEqual(depart.mains.b);
        expect(etat.mains.b).toEqual([depart.mains.a?.[1]]);
        expect(etat.tour).toBe('b');
        expect(etat.dernier).toEqual({
            joueur: 'a',
            action: 'echange',
            cible: 'b',
        });
    });

    it('changent de liste, puis le voisin reprend', () => {
        const { carte, depart } = jouerAction('liste', { dits: ['ananas'] });
        const etat = suite(depart, 'a', { type: 'poser', carte: carte.id });
        expect(etat).toMatchObject({
            phase: 'choix',
            tour: 'a',
            liste: null,
            dits: [],
        });
        expect(etat.propositions).toHaveLength(3);
        const repris = suite(etat, 'a', { type: 'choisir', liste: 2 });
        expect(repris.tour).toBe('b');
        expect(repris.liste).toBe(etat.propositions[2]);
    });
});

describe('joker', () => {
    it('accepte un mot de n’importe quelle lettre et la donne à l’arbitre', () => {
        const depart = etatDe({
            mains: { a: [lettre(JOKER), lettre('B')], b: [], c: [] },
        });
        const etat = suite(depart, 'a', {
            type: 'poser',
            carte: premiere(depart).id,
            mot: 'la mangue',
        });
        expect(etat.phase).toBe('jugement');
        expect(jeu.arbitrage?.(etat)?.questions[0]?.lettre).toBe('M');
    });
});

describe('liste abandonnée', () => {
    it('propose une nouvelle liste à celui qui avait choisi quand tous ont pioché', () => {
        const apresDeux = suite(
            suite(etatDe({ dits: ['pomme'] }), 'a', { type: 'piocher' }),
            ARBITRE,
            { type: 'temps' },
        );
        expect(apresDeux).toMatchObject({
            phase: 'tour',
            tour: 'c',
            passes: 2,
        });
        const etat = suite(apresDeux, 'c', { type: 'piocher' });
        expect(etat).toMatchObject({
            phase: 'choix',
            tour: 'c',
            liste: null,
            dits: [],
            passes: 0,
        });
        expect(etat.propositions).toHaveLength(3);
        expect(etat.mains.c).toHaveLength(4);
        const repris = suite(etat, 'c', { type: 'choisir', liste: 0 });
        expect(repris).toMatchObject({ phase: 'tour', tour: 'a', choisi: 'c' });
    });

    it('repart de zéro dès qu’un joueur répond ou joue une action', () => {
        const depart = suite(etatDe(), 'a', { type: 'piocher' });
        const pose = suite(
            suite(depart, 'b', {
                type: 'poser',
                carte: (depart.mains.b as CarteAbece[])[0]?.id,
                mot: 'Cerise',
            }),
            ARBITRE,
            verdict(false),
        );
        expect(pose.passes).toBe(0);
        const avecAction = etatDe({
            passes: 2,
            mains: { a: [action('inverse'), lettre('B')], b: [], c: [] },
        });
        expect(
            suite(avecAction, 'a', {
                type: 'poser',
                carte: premiere(avecAction).id,
            }).passes,
        ).toBe(0);
    });
});

describe('piocher et temps écoulé', () => {
    it('ajoute une carte et passe le tour', () => {
        const etat = suite(etatDe(), 'a', { type: 'piocher' });
        expect(etat.mains.a).toHaveLength(3);
        expect(etat.pioche).toHaveLength(2);
        expect(etat.tour).toBe('b');
        expect(etat.dernier).toEqual({ joueur: 'a', action: 'pioche' });
    });

    it('remélange la défausse quand la pioche est vide', () => {
        const etat = suite(
            etatDe({ pioche: [], defausse: [lettre('X'), lettre('Y')] }),
            'a',
            { type: 'piocher' },
        );
        expect(etat.mains.a).toHaveLength(3);
        expect(etat.pioche).toHaveLength(1);
        expect(etat.defausse).toEqual([]);
    });

    it('pénalise le joueur trop lent, plus vite sur sa dernière carte', () => {
        const etat = suite(etatDe(), ARBITRE, { type: 'temps' });
        expect(etat.mains.a).toHaveLength(3);
        expect(etat.dernier).toEqual({ joueur: 'a', action: 'temps' });
        expect(
            jeu.echeance?.(
                etatDe({ mains: { a: [lettre('A')], b: [], c: [] } }),
            )?.delaiMs,
        ).toBe(DELAI_DERNIERE_CARTE_MS);
    });
});

describe('fin de manche et de partie', () => {
    const derniereCarte = (gagnees: Record<string, number>) => {
        const depart = etatDe({
            mains: {
                a: [lettre('Q', 3)],
                b: [lettre('C'), lettre('D')],
                c: [lettre('E'), lettre('F'), lettre('G')],
            },
            gagnees,
            vues: ['Fruits'],
        });
        return suite(
            suite(depart, 'a', {
                type: 'poser',
                carte: premiere(depart).id,
                mot: 'Quetsche',
            }),
            ARBITRE,
            verdict(true),
        );
    };

    it('redistribue et laisse le gagnant choisir la liste suivante', () => {
        const etat = derniereCarte({ a: 0, b: 1, c: 0 });
        expect(etat.gagnees).toEqual({ a: 1, b: 1, c: 0 });
        expect(etat).toMatchObject({
            manche: 2,
            phase: 'choix',
            tour: 'a',
            liste: null,
            sens: 1,
            dits: [],
            acceptes: [],
        });
        expect(etat.mains.b).toHaveLength(MAIN_ABECE);
        expect(etat.vues).toHaveLength(4);
        expect(etat.dernier).toEqual({
            joueur: 'a',
            action: 'gagne',
            mot: 'Quetsche',
        });
    });

    it('couronne le premier à gagner trois manches', () => {
        const etat = derniereCarte({ a: MANCHES_A_GAGNER - 1, b: 1, c: 1 });
        expect(etat.phase).toBe('fini');
        expect(etat.gagnees.a).toBe(MANCHES_A_GAGNER);
        expect(jeu.classement(etat)).toEqual(['a', 'b', 'c']);
        expect(jeu.attendus(etat)).toEqual([]);
        expect(jeu.echeance?.(etat)).toBeNull();
        expect(refus(etat, 'b', { type: 'piocher' })).toBe('partie_terminee');
    });
});

describe('vues et coup automatique', () => {
    it('montre la table à tous et la main à son joueur', () => {
        const { etat } = enJugement();
        expect(jeu.vuePublique(etat)).toEqual({
            phase: 'jugement',
            manche: 1,
            objectif: MANCHES_A_GAGNER,
            liste: 'Fruits',
            propositions: [],
            tour: 'a',
            sens: 1,
            tailles: { a: 2, b: 2, c: 3 },
            pioche: 3,
            gagnees: { a: 0, b: 0, c: 0 },
            acceptes: [],
            enAttente: { lettre: 'A', mot: 'Ananas' },
            votes: [],
            aDonner: 0,
            dernier: null,
        });
        expect(jeu.vuePublique(etatDe())).toMatchObject({ enAttente: null });
        expect(jeu.vuePrivee(etat, 'a')).toEqual({ main: etat.mains.a });
        expect(jeu.vuePrivee(etat, 'tele')).toEqual({ main: [] });
    });

    it('joue pour un absent selon la phase', () => {
        expect(jeu.coupAutomatique?.(etatDe(), 'a')).toEqual({
            type: 'piocher',
        });
        expect(jeu.coupAutomatique?.(etatDe({ phase: 'choix' }), 'a')).toEqual({
            type: 'choisir',
            liste: 0,
        });
        expect(jeu.coupAutomatique?.(etatDe({ phase: 'vote' }), 'b')).toEqual({
            type: 'voter',
            pour: true,
        });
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
        const reglages = { main: 5, manches: 1, duree: 20000 };
        const etat = jeu.creer(
            ['a', 'b', 'c', 'd', 'e'].slice(0, jeu.joueursMin),
            { entier: () => 0 },
            reglages,
        ) as { regles: unknown };
        expect(etat.regles).toEqual(reglages);
    });
});
