import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Question, Verdicts } from './arbitre.ts';
import { ARBITRE, definirJeu, lireChamp } from './jeux/jeu.ts';
import {
    type Issue,
    JOUEURS_MAX,
    type Salle,
    Salles,
    codeAleatoire,
    hoteDe,
    idAleatoire,
    planifierAvecMinuterie,
    vueSalle,
} from './salles.ts';

interface Minuterie {
    action: () => void;
    delaiMs: number;
    annulee: boolean;
}

interface EtatFactice {
    ordre: string[];
    tour: number;
    fini: boolean;
    nulle?: boolean;
    egal?: boolean;
    muet?: boolean;
    tranche?: boolean;
    zero?: boolean;
}

const jeuFactice = definirJeu<EtatFactice>({
    id: 'factice',
    nom: 'Jeu factice',
    joueursMin: 2,
    joueursMax: 3,
    creer: (joueurs) => ({ ordre: joueurs, tour: 0, fini: false }),
    jouer: (etat, joueurId, coup) => {
        if (etat.ordre[etat.tour] !== joueurId) {
            return { erreur: 'pas_ton_tour' };
        }
        const type = lireChamp(coup, 'type');
        if (type === 'fin') {
            return { etat: { ...etat, fini: true } };
        }
        if (type === 'egal' || type === 'muet' || type === 'zero') {
            return { etat: { ...etat, fini: true, [type]: true } };
        }
        if (type === 'tranche') {
            return { etat: { ...etat, fini: true, egal: true, tranche: true } };
        }
        if (type === 'nulle') {
            return { etat: { ...etat, fini: true, nulle: true } };
        }
        return type === 'ok'
            ? { etat: { ...etat, tour: (etat.tour + 1) % etat.ordre.length } }
            : { erreur: 'coup_invalide' };
    },
    attendus: (etat) => (etat.fini ? [] : [etat.ordre[etat.tour] as string]),
    classement: (etat) => (etat.fini ? etat.ordre : null),
    vuePublique: (etat) => ({ tour: etat.tour }),
    vuePrivee: (_etat, joueurId) => ({ moi: joueurId }),
    coupAutomatique: () => ({ type: 'ok' }),
    bilan: (etat) => ({
        lignes: Object.fromEntries(
            etat.ordre.map((joueur, rang) => [
                joueur,
                {
                    points: etat.muet
                        ? null
                        : etat.zero
                          ? 0
                          : etat.egal
                            ? 1
                            : 9 - rang,
                    texte: 'pts',
                },
            ]),
        ),
        ...(etat.nulle ? { gagnants: [] } : {}),
        ...(etat.tranche ? { departage: true } : {}),
    }),
});

const jeuSansAutomate = definirJeu<EtatFactice>({
    id: 'sans-automate',
    nom: 'Jeu sans automate',
    joueursMin: 1,
    joueursMax: 2,
    creer: (joueurs) => ({ ordre: joueurs, tour: 0, fini: false }),
    jouer: (etat) => ({ etat }),
    attendus: (etat) => [etat.ordre[etat.tour] as string],
    classement: () => null,
    vuePublique: () => null,
    vuePrivee: () => null,
    bilan: () => ({ lignes: {} }),
});

interface EtatChrono {
    ordre: string[];
    manche: number;
    coups: number;
    attente: boolean;
    verdicts: unknown;
}

const QUESTION: Question = {
    id: 'q1',
    categorie: 'Fruits',
    lettre: 'P',
    reponse: 'Pomme',
};

const jeuChrono = definirJeu<EtatChrono>({
    id: 'chrono',
    nom: 'Jeu chronométré',
    joueursMin: 1,
    joueursMax: 2,
    options: [
        {
            id: 'depart',
            nom: 'Manche de départ',
            choix: [
                { valeur: 1, nom: 'Première' },
                { valeur: 3, nom: 'Troisième' },
            ],
            defaut: 1,
        },
    ],
    creer: (joueurs, _alea, reglages) => ({
        ordre: joueurs,
        manche: reglages?.depart ?? 1,
        coups: 0,
        attente: false,
        verdicts: undefined,
    }),
    jouer: (etat, joueurId, coup) => {
        const type = lireChamp(coup, 'type');
        if (type === 'temps') {
            return { etat: { ...etat, manche: etat.manche + 1 } };
        }
        if (type === 'stop') {
            return { etat: { ...etat, manche: 0 } };
        }
        if (type === 'juger') {
            return { etat: { ...etat, attente: true } };
        }
        if (type === 'verdicts') {
            return joueurId === ARBITRE
                ? {
                      etat: {
                          ...etat,
                          attente: false,
                          verdicts: lireChamp(coup, 'verdicts'),
                      },
                  }
                : { erreur: 'reserve_a_l_arbitre' };
        }
        return { etat: { ...etat, coups: etat.coups + 1 } };
    },
    attendus: (etat) => etat.ordre,
    classement: () => null,
    vuePublique: (etat) => etat,
    vuePrivee: () => null,
    echeance: (etat) =>
        etat.manche === 0
            ? null
            : {
                  cle: `manche-${String(etat.manche)}`,
                  delaiMs: 20_000,
                  joueur: ARBITRE,
                  coup: { type: 'temps' },
              },
    arbitrage: (etat) =>
        etat.attente
            ? { cle: `manche-${String(etat.manche)}`, questions: [QUESTION] }
            : null,
    coupAutomatique: (etat, joueurId) =>
        joueurId === etat.ordre[0] ? null : { type: 'autre' },
    bilan: () => ({ lignes: {} }),
});

interface Jugement {
    questions: Question[];
    rendre: (verdicts: Verdicts | null) => Promise<void>;
}

function creerSalles(codes: string[] = ['BBBB', 'CCCC', 'DDDD']) {
    const jugements: Jugement[] = [];
    const minuteries: Minuterie[] = [];
    const fermees: Salle[] = [];
    const changees: Salle[] = [];
    let prochainId = 0;
    const salles = new Salles({
        jeux: [jeuFactice, jeuSansAutomate, jeuChrono],
        maintenant: () => 1000,
        arbitre: (questions) =>
            new Promise((resoudre) => {
                jugements.push({
                    questions,
                    rendre: async (verdicts) => {
                        resoudre(verdicts);
                        await Promise.resolve();
                    },
                });
            }),
        alea: { entier: () => 0 },
        genererCode: () => codes.shift() ?? 'ZZZZ',
        genererId: () => `j${String(++prochainId)}`,
        delaiFermetureMs: 5000,
        delaiCoupAutomatiqueMs: 1500,
        planifier: (action, delaiMs) => {
            const minuterie = { action, delaiMs, annulee: false };
            minuteries.push(minuterie);
            return () => {
                minuterie.annulee = true;
            };
        },
        surFermeture: (salle) => {
            fermees.push(salle);
        },
        surChangement: (salle) => {
            changees.push(salle);
        },
    });
    return { salles, minuteries, fermees, changees, jugements };
}

function reussite(issue: Issue) {
    if ('erreur' in issue) {
        throw new Error(`Refus inattendu : ${issue.erreur}`);
    }
    return issue;
}

function erreurDe(issue: Issue) {
    return 'erreur' in issue ? issue.erreur : null;
}

function salon(joueurs: string[] = ['ines', 'leo']) {
    const monde = creerSalles();
    const { salle } = reussite(monde.salles.creer('tele'));
    for (const joueur of joueurs) {
        reussite(monde.salles.rejoindre(joueur, 'BBBB', `P-${joueur}`));
    }
    return { ...monde, salle };
}

function partieLancee(joueurs: string[] = ['ines', 'leo']) {
    const monde = salon(joueurs);
    reussite(monde.salles.lancer('tele', 'factice'));
    return monde;
}

afterEach(() => {
    vi.useRealTimers();
});

describe('aides', () => {
    it('génère des codes de quatre consonnes', () => {
        for (let essai = 0; essai < 50; essai++) {
            expect(codeAleatoire()).toMatch(/^[BCDFGHJKLMNPQRSTVWXZ]{4}$/);
        }
    });

    it('génère des identifiants de joueur distincts', () => {
        expect(idAleatoire()).toMatch(/^[\w-]{12}$/);
        expect(idAleatoire()).not.toBe(idAleatoire());
    });

    it('planifie une action annulable', () => {
        vi.useFakeTimers();
        const action = vi.fn();
        planifierAvecMinuterie(action, 100);
        const annuler = planifierAvecMinuterie(action, 100);
        annuler();
        vi.advanceTimersByTime(100);
        expect(action).toHaveBeenCalledTimes(1);
    });

    it('liste les jeux offerts', () => {
        expect(creerSalles().salles.catalogue()).toEqual([
            {
                id: 'factice',
                nom: 'Jeu factice',
                joueursMin: 2,
                joueursMax: 3,
                options: [],
                prereglages: [],
            },
            {
                id: 'sans-automate',
                nom: 'Jeu sans automate',
                joueursMin: 1,
                joueursMax: 2,
                options: [],
                prereglages: [],
            },
            {
                id: 'chrono',
                nom: 'Jeu chronométré',
                joueursMin: 1,
                joueursMax: 2,
                options: [
                    {
                        id: 'depart',
                        nom: 'Manche de départ',
                        choix: [
                            { valeur: 1, nom: 'Première' },
                            { valeur: 3, nom: 'Troisième' },
                        ],
                        defaut: 1,
                    },
                ],
                prereglages: [],
            },
        ]);
    });
});

describe('créer', () => {
    it('ouvre une salle au salon, sans joueur ni hôte', () => {
        const { salles } = creerSalles();
        const { salle } = reussite(salles.creer('tele'));
        expect(vueSalle(salle, null, 0)).toEqual({
            code: 'BBBB',
            phase: 'salon',
            ecranConnecte: true,
            joueurs: [],
            partie: null,
        });
        expect(hoteDe(salle)).toBeNull();
        expect(salles.position('tele')).toEqual({ salle, role: 'ecran' });
        expect(salles.position('inconnu')).toBeNull();
    });

    it('tire un autre code quand le premier est pris', () => {
        const { salles } = creerSalles(['BBBB', 'BBBB', 'CCCC']);
        salles.creer('tele1');
        expect(reussite(salles.creer('tele2')).salle.code).toBe('CCCC');
    });

    it('refuse un compte déjà dans une salle', () => {
        const { salles } = salon(['ines']);
        expect(erreurDe(salles.creer('tele'))).toBe('deja_en_salle');
        expect(erreurDe(salles.creer('ines'))).toBe('deja_en_salle');
    });
});

describe('rejoindre', () => {
    it('ajoute le joueur avec son pseudo de partie, le premier devient hôte', () => {
        const { salles } = creerSalles();
        salles.creer('tele');
        reussite(salles.rejoindre('ines', ' bbbb ', 'Inès-la-terrible'));
        const { salle } = reussite(salles.rejoindre('leo', 'BBBB', 'Leo'));
        expect(vueSalle(salle, 'j2', 0).joueurs).toEqual([
            {
                id: 'j1',
                pseudo: 'Inès-la-terrible',
                connecte: true,
                hote: true,
                victoires: 0,
            },
            {
                id: 'j2',
                pseudo: 'Leo',
                connecte: true,
                hote: false,
                victoires: 0,
            },
        ]);
        expect(salles.position('leo')?.role).toBe('joueur');
    });

    it('refuse une salle inconnue, un pseudo invalide ou déjà pris', () => {
        const { salles } = salon(['ines']);
        expect(erreurDe(salles.rejoindre('leo', 'XXXX', 'Leo'))).toBe(
            'salle_introuvable',
        );
        expect(erreurDe(salles.rejoindre('leo', 'BBBB', 'ab'))).toBe(
            'pseudo_invalide',
        );
        expect(erreurDe(salles.rejoindre('leo', 'BBBB', 'a b c'))).toBe(
            'pseudo_invalide',
        );
        expect(erreurDe(salles.rejoindre('leo', 'BBBB', 'p-INES'))).toBe(
            'pseudo_pris',
        );
        expect(salles.position('leo')).toBeNull();
    });

    it('refuse un joueur de trop', () => {
        const { salles } = creerSalles();
        salles.creer('tele');
        for (let n = 0; n < JOUEURS_MAX; n++) {
            reussite(
                salles.rejoindre(`c${String(n)}`, 'BBBB', `Joueur${String(n)}`),
            );
        }
        expect(erreurDe(salles.rejoindre('trop', 'BBBB', 'Trop'))).toBe(
            'salle_pleine',
        );
    });

    it('reprend sa place et change de pseudo en rejoignant la même salle', () => {
        const { salles } = salon(['ines']);
        salles.deconnecter('ines');
        const { salle } = reussite(salles.rejoindre('ines', 'BBBB', 'Nini'));
        expect(vueSalle(salle, 'j1', 0).joueurs).toEqual([
            {
                id: 'j1',
                pseudo: 'Nini',
                connecte: true,
                hote: true,
                victoires: 0,
            },
        ]);
    });

    it('refuse un écran comme joueur, dans sa salle ou dans une autre', () => {
        const { salles } = creerSalles();
        salles.creer('tele1');
        salles.creer('tele2');
        expect(erreurDe(salles.rejoindre('tele1', 'BBBB', 'Tele'))).toBe(
            'deja_en_salle',
        );
        expect(erreurDe(salles.rejoindre('tele1', 'CCCC', 'Tele'))).toBe(
            'deja_en_salle',
        );
    });

    it("fait quitter l'ancienne salle en changeant de salle", () => {
        const { salles } = creerSalles();
        const premiere = reussite(salles.creer('tele1')).salle;
        salles.creer('tele2');
        salles.rejoindre('ines', 'BBBB', 'Ines');
        const issue = reussite(salles.rejoindre('ines', 'CCCC', 'Ines'));
        expect(issue.quittee).toBe(premiere);
        expect(premiere.joueurs).toEqual([]);
        expect(salles.position('ines')?.salle.code).toBe('CCCC');
        expect(
            reussite(salles.rejoindre('leo', 'CCCC', 'Leo')).quittee,
        ).toBeNull();
    });
});

describe('renommer', () => {
    it('change le pseudo de partie du joueur', () => {
        const { salles } = salon();
        expect(erreurDe(salles.renommer('leo', 'p-ines'))).toBe('pseudo_pris');
        expect(erreurDe(salles.renommer('leo', '!'))).toBe('pseudo_invalide');
        reussite(salles.renommer('leo', 'P-LEO'));
        const { salle } = reussite(salles.renommer('leo', 'Capitaine'));
        expect(salle.joueurs[1]?.pseudo).toBe('Capitaine');
    });

    it("refuse qui n'est pas joueur", () => {
        const { salles } = salon([]);
        expect(erreurDe(salles.renommer('inconnu', 'Pseudo'))).toBe(
            'pas_en_salle',
        );
        expect(erreurDe(salles.renommer('tele', 'Pseudo'))).toBe(
            'pas_en_salle',
        );
    });
});

describe('hôte', () => {
    it('revient au premier joueur connecté', () => {
        const { salles, salle } = salon(['ines', 'leo', 'sam']);
        expect(hoteDe(salle)?.compteId).toBe('ines');
        salles.deconnecter('ines');
        expect(hoteDe(salle)?.compteId).toBe('leo');
        expect(vueSalle(salle, null, 0).joueurs.map((j) => j.hote)).toEqual([
            false,
            true,
            false,
        ]);
        salles.deconnecter('leo');
        salles.deconnecter('sam');
        expect(hoteDe(salle)?.compteId).toBe('ines');
    });
});

describe('expulser', () => {
    it("retire un joueur à la demande de l'hôte ou de l'écran", () => {
        const { salles } = salon(['ines', 'leo', 'sam', 'max']);

        expect(erreurDe(salles.expulser('inconnu', 'j2'))).toBe('pas_en_salle');
        expect(erreurDe(salles.expulser('leo', 'j3'))).toBe('reserve_a_l_hote');
        expect(erreurDe(salles.expulser('ines', 'j1'))).toBe(
            'joueur_introuvable',
        );
        expect(erreurDe(salles.expulser('ines', 'j99'))).toBe(
            'joueur_introuvable',
        );

        const issue = reussite(salles.expulser('ines', 'j2'));
        expect(issue.partis.map((parti) => parti.compteId)).toEqual(['leo']);
        expect(salles.position('leo')).toBeNull();

        const parEcran = reussite(salles.expulser('tele', 'j1'));
        expect(parEcran.salle.joueurs.map((joueur) => joueur.id)).toEqual([
            'j3',
            'j4',
        ]);
    });
});

describe('quitter', () => {
    it("passe le rôle d'hôte au joueur suivant", () => {
        const { salles } = salon();
        const salle = salles.quitter('ines');
        expect(salle && vueSalle(salle, null, 0).joueurs).toEqual([
            {
                id: 'j2',
                pseudo: 'P-leo',
                connecte: true,
                hote: true,
                victoires: 0,
            },
        ]);
        expect(salles.position('ines')).toBeNull();
        expect(salles.quitter('ines')).toBeNull();
    });

    it("ferme la salle quand l'écran la quitte", () => {
        const { salles, fermees, salle } = salon(['ines']);
        expect(salles.quitter('tele')).toBeNull();
        expect(fermees).toEqual([salle]);
        expect(salles.position('tele')).toBeNull();
        expect(salles.position('ines')).toBeNull();
        expect(erreurDe(salles.rejoindre('leo', 'BBBB', 'Leo'))).toBe(
            'salle_introuvable',
        );
    });
});

describe('connexions', () => {
    it("note la présence d'un joueur sans toucher aux autres", () => {
        const { salles } = salon();
        const salle = salles.deconnecter('leo');
        expect(salle?.joueurs.map((joueur) => joueur.connecte)).toEqual([
            true,
            false,
        ]);
        salles.reconnecter('leo');
        expect(salle?.joueurs.map((joueur) => joueur.connecte)).toEqual([
            true,
            true,
        ]);
        expect(salles.deconnecter('inconnu')).toBeNull();
        expect(salles.reconnecter('inconnu')).toBeNull();
    });

    it("garde la salle si l'écran revient à temps", () => {
        const { salles, minuteries, fermees } = salon([]);
        expect(salles.deconnecter('tele')?.ecranConnecte).toBe(false);
        expect(minuteries).toHaveLength(1);
        expect(minuteries[0]?.delaiMs).toBe(5000);

        salles.deconnecter('tele');
        expect(minuteries[0]?.annulee).toBe(true);
        expect(minuteries).toHaveLength(2);

        expect(salles.reconnecter('tele')?.ecranConnecte).toBe(true);
        expect(minuteries[1]?.annulee).toBe(true);
        expect(fermees).toEqual([]);
    });

    it("ferme la salle si l'écran ne revient pas", () => {
        const { salles, minuteries, fermees, salle } = salon(['ines']);
        salles.deconnecter('tele');
        minuteries[0]?.action();
        expect(fermees).toEqual([salle]);
        expect(salles.position('ines')).toBeNull();
    });
});

describe('réglages d’une partie', () => {
    const mancheAvec = (options?: unknown) => {
        const { salles } = salon(['ines']);
        const { salle } = reussite(salles.lancer('tele', 'chrono', options));
        return (salle.partie?.etat as EtatChrono).manche;
    };

    it('applique les choix permis et garde la valeur par défaut sinon', () => {
        expect(mancheAvec()).toBe(1);
        expect(mancheAvec({ depart: 3 })).toBe(3);
        expect(mancheAvec({ depart: 7 })).toBe(1);
        expect(mancheAvec({ depart: '3' })).toBe(1);
        expect(mancheAvec('n’importe quoi')).toBe(1);
    });
});

describe('lancer une partie', () => {
    it('réserve le lancement au téléviseur, pour un jeu connu et un bon nombre de joueurs', () => {
        const { salles } = salon(['ines']);
        expect(erreurDe(salles.lancer('inconnu', 'factice'))).toBe(
            'pas_en_salle',
        );
        expect(erreurDe(salles.lancer('ines', 'factice'))).toBe(
            'reserve_au_televiseur',
        );
        expect(erreurDe(salles.lancer('tele', 'echecs'))).toBe('jeu_inconnu');
        expect(erreurDe(salles.lancer('tele', 'factice'))).toBe(
            'nombre_de_joueurs',
        );
        salles.rejoindre('leo', 'BBBB', 'Leo');
        salles.rejoindre('sam', 'BBBB', 'Sam');
        salles.rejoindre('max', 'BBBB', 'Max');
        expect(erreurDe(salles.lancer('tele', 'factice'))).toBe(
            'nombre_de_joueurs',
        );
    });

    it('démarre avec les joueurs connectés et retire les absents', () => {
        const { salles } = salon(['ines', 'leo', 'sam']);
        salles.deconnecter('sam');
        const issue = reussite(salles.lancer('tele', 'factice'));
        expect(issue.partis.map((parti) => parti.compteId)).toEqual(['sam']);
        expect(salles.position('sam')).toBeNull();
        expect(vueSalle(issue.salle, 'j2', 0)).toMatchObject({
            phase: 'partie',
            partie: {
                jeu: 'factice',
                joueurs: [
                    { id: 'j1', pseudo: 'P-ines', connecte: true },
                    { id: 'j2', pseudo: 'P-leo', connecte: true },
                ],
                publique: { tour: 0 },
                privee: { moi: 'j2' },
                attendus: ['j1'],
                classement: null,
            },
        });
        expect(vueSalle(issue.salle, null, 0).partie?.privee).toBeNull();
        expect(erreurDe(salles.lancer('tele', 'factice'))).toBe(
            'partie_en_cours',
        );
    });

    it('fige le salon pendant la partie', () => {
        const { salles, salle } = partieLancee();
        expect(erreurDe(salles.renommer('leo', 'Autre'))).toBe(
            'partie_en_cours',
        );
        expect(erreurDe(salles.rejoindre('sam', 'BBBB', 'Sam'))).toBe(
            'partie_en_cours',
        );
        salles.deconnecter('leo');
        const retour = reussite(salles.rejoindre('leo', 'BBBB', 'Ignore'));
        expect(retour.salle).toBe(salle);
        expect(salle.joueurs[1]).toMatchObject({
            pseudo: 'P-leo',
            connecte: true,
        });
    });
});

describe('jouer', () => {
    it('applique les coups et transmet les refus du jeu', () => {
        const { salles, salle } = partieLancee();
        expect(erreurDe(salles.jouer('inconnu', { type: 'ok' }))).toBe(
            'pas_de_partie',
        );
        expect(erreurDe(salles.jouer('leo', { type: 'ok' }))).toBe(
            'pas_ton_tour',
        );
        expect(erreurDe(salles.jouer('ines', { type: 'nimporte' }))).toBe(
            'coup_invalide',
        );
        reussite(salles.jouer('ines', { type: 'ok' }));
        expect(vueSalle(salle, null, 0).partie?.attendus).toEqual(['j2']);

        reussite(salles.jouer('leo', { type: 'fin' }));
        expect(vueSalle(salle, null, 0).partie).toMatchObject({
            attendus: [],
            classement: ['j1', 'j2'],
        });
    });

    it('refuse un coup hors partie', () => {
        const { salles } = salon();
        expect(erreurDe(salles.jouer('ines', { type: 'ok' }))).toBe(
            'pas_de_partie',
        );
    });
});

describe('rejouer', () => {
    it('relance le même jeu avec les mêmes réglages une fois la partie finie', () => {
        const { salles, salle } = salon(['ines', 'leo']);
        expect(erreurDe(salles.rejouer('inconnu'))).toBe('pas_de_partie');
        expect(erreurDe(salles.rejouer('tele'))).toBe('pas_de_partie');
        reussite(salles.lancer('tele', 'factice'));
        expect(erreurDe(salles.rejouer('leo'))).toBe('reserve_a_l_hote');
        expect(erreurDe(salles.rejouer('tele'))).toBe('partie_en_cours');
        reussite(salles.jouer('ines', { type: 'fin' }));
        expect(vueSalle(salle, null, 0).partie).toMatchObject({
            classement: ['j1', 'j2'],
            bilan: { lignes: { j1: { points: 9, texte: 'pts' } } },
            reglages: {},
        });
        const premiere = salle.partie;
        reussite(salles.rejouer('ines'));
        expect(salle.partie).not.toBe(premiere);
        expect(vueSalle(salle, null, 0).partie).toMatchObject({
            jeu: 'factice',
            classement: null,
            bilan: null,
        });
        reussite(salles.jouer('ines', { type: 'fin' }));
        salles.deconnecter('leo');
        expect(erreurDe(salles.rejouer('tele'))).toBe('nombre_de_joueurs');
    });

    it('garde les réglages choisis au premier lancement', () => {
        const { salles, salle } = salon(['ines']);
        reussite(salles.lancer('tele', 'chrono', { depart: 3 }));
        expect(vueSalle(salle, null, 0).partie?.reglages).toEqual({
            depart: 3,
        });
    });
});

describe('jeu discret', () => {
    it('ne dit à chacun que si c’est à lui de jouer', () => {
        const { salle } = partieLancee();
        const partie = salle.partie as NonNullable<Salle['partie']>;
        partie.jeu = { ...partie.jeu, discret: true };
        expect(vueSalle(salle, null, 0).partie?.attendus).toEqual([]);
        expect(vueSalle(salle, 'j1', 0).partie?.attendus).toEqual(['j1']);
        expect(vueSalle(salle, 'j2', 0).partie?.attendus).toEqual([]);
    });
});

describe('victoires de la soirée', () => {
    it('compte une victoire au premier du classement, une seule fois', () => {
        const { salles, salle } = partieLancee();
        reussite(salles.jouer('ines', { type: 'fin' }));
        salles.deconnecter('leo');
        salles.reconnecter('leo');
        expect(
            vueSalle(salle, null, 0).joueurs.map((joueur) => joueur.victoires),
        ).toEqual([1, 0]);
        reussite(salles.rejouer('tele'));
        reussite(salles.jouer('ines', { type: 'fin' }));
        reussite(salles.terminer('tele'));
        expect(
            vueSalle(salle, null, 0).joueurs.map((joueur) => joueur.victoires),
        ).toEqual([2, 0]);
    });

    it('compte une victoire à chacun des premiers à égalité', () => {
        const { salles, salle } = partieLancee();
        reussite(salles.jouer('ines', { type: 'egal' }));
        expect(salle.victoires).toEqual({ j1: 1, j2: 1 });
        reussite(salles.rejouer('tele'));
        reussite(salles.jouer('ines', { type: 'muet' }));
        expect(salle.victoires).toEqual({ j1: 2, j2: 1 });
        reussite(salles.rejouer('tele'));
        reussite(salles.jouer('ines', { type: 'tranche' }));
        expect(salle.victoires).toEqual({ j1: 3, j2: 1 });
        reussite(salles.rejouer('tele'));
        reussite(salles.jouer('ines', { type: 'zero' }));
        expect(salle.victoires).toEqual({ j1: 3, j2: 1 });
    });

    it('suit les gagnants que le jeu désigne, et oublie ceux qui partent', () => {
        const { salles, salle } = partieLancee();
        reussite(salles.jouer('ines', { type: 'nulle' }));
        expect(salle.victoires).toEqual({});
        reussite(salles.rejouer('tele'));
        reussite(salles.jouer('ines', { type: 'fin' }));
        expect(salle.victoires).toEqual({ j1: 1 });
        reussite(salles.terminer('tele'));
        salles.quitter('ines');
        expect(salle.victoires).toEqual({});
    });
});

describe('terminer', () => {
    it("ramène la salle au salon, à la demande de l'hôte ou de l'écran", () => {
        const { salles, salle } = partieLancee();
        expect(erreurDe(salles.terminer('inconnu'))).toBe('pas_de_partie');
        expect(erreurDe(salles.terminer('leo'))).toBe('reserve_a_l_hote');
        reussite(salles.terminer('ines'));
        expect(vueSalle(salle, null, 0).phase).toBe('salon');
        expect(erreurDe(salles.terminer('ines'))).toBe('pas_de_partie');
        reussite(salles.renommer('leo', 'Nouveau-pseudo'));

        reussite(salles.lancer('tele', 'factice'));
        reussite(salles.terminer('tele'));
        expect(salle.partie).toBeNull();
    });
});

describe('coup automatique', () => {
    it("joue à la place d'un joueur absent, après un délai", () => {
        const { salles, minuteries, changees, salle } = partieLancee();
        expect(minuteries).toHaveLength(0);

        salles.deconnecter('ines');
        expect(minuteries).toHaveLength(1);
        expect(minuteries[0]?.delaiMs).toBe(1500);

        minuteries[0]?.action();
        expect(changees).toEqual([salle]);
        expect(vueSalle(salle, null, 0).partie?.attendus).toEqual(['j2']);
        expect(minuteries).toHaveLength(1);
    });

    it("s'enchaîne tant que le joueur attendu est absent", () => {
        const { salles, minuteries, salle } = partieLancee();
        salles.deconnecter('ines');
        salles.deconnecter('leo');
        expect(minuteries[0]?.annulee).toBe(true);
        minuteries[1]?.action();
        expect(vueSalle(salle, null, 0).partie?.attendus).toEqual(['j2']);
        expect(minuteries).toHaveLength(3);
        minuteries[2]?.action();
        expect(vueSalle(salle, null, 0).partie?.attendus).toEqual(['j1']);
    });

    it('est annulé si le joueur revient, quitte la partie finie ou si elle se termine', () => {
        const { salles, minuteries } = partieLancee();
        salles.deconnecter('ines');
        salles.reconnecter('ines');
        expect(minuteries[0]?.annulee).toBe(true);
        expect(minuteries).toHaveLength(1);

        salles.deconnecter('ines');
        reussite(salles.terminer('tele'));
        expect(minuteries[1]?.annulee).toBe(true);
        expect(minuteries).toHaveLength(2);
    });

    it("joue pour un joueur qui a quitté la salle, et s'arrête à la fermeture", () => {
        const { salles, minuteries, fermees, salle } = partieLancee();
        salles.quitter('ines');
        expect(minuteries).toHaveLength(1);
        expect(vueSalle(salle, null, 0).partie?.joueurs).toEqual([
            { id: 'j1', pseudo: 'P-ines', connecte: false },
            { id: 'j2', pseudo: 'P-leo', connecte: true },
        ]);
        salles.quitter('tele');
        expect(minuteries[0]?.annulee).toBe(true);
        expect(fermees).toHaveLength(1);
    });

    it("n'existe pas pour un jeu qui ne le prévoit pas", () => {
        const { salles, minuteries } = salon(['ines']);
        reussite(salles.lancer('tele', 'sans-automate'));
        salles.deconnecter('ines');
        expect(minuteries).toHaveLength(0);
    });
});

function partieChrono() {
    const monde = salon();
    reussite(monde.salles.lancer('tele', 'chrono'));
    return monde;
}

describe('échéance', () => {
    it('planifie le coup du jeu et annonce le temps restant', () => {
        const { salles, minuteries, changees, salle } = partieChrono();
        expect(minuteries).toHaveLength(1);
        expect(minuteries[0]?.delaiMs).toBe(20_000);
        expect(vueSalle(salle, null, 6000).partie?.resteMs).toBe(15_000);
        expect(vueSalle(salle, null, 99_000).partie?.resteMs).toBe(0);

        reussite(salles.jouer('ines', { type: 'autre' }));
        salles.deconnecter('ines');
        salles.reconnecter('ines');
        expect(minuteries).toHaveLength(1);
        expect(minuteries[0]?.annulee).toBe(false);

        minuteries[0]?.action();
        expect(changees).toEqual([salle]);
        expect(vueSalle(salle, null, 0).partie?.publique).toMatchObject({
            manche: 2,
            coups: 1,
        });
        expect(minuteries).toHaveLength(2);
    });

    it("s'annule quand le jeu n'en veut plus, à la fin de la partie et à la fermeture", () => {
        const { salles, minuteries, salle } = partieChrono();
        reussite(salles.jouer('ines', { type: 'stop' }));
        expect(minuteries[0]?.annulee).toBe(true);
        expect(vueSalle(salle, null, 0).partie?.resteMs).toBeNull();
        expect(minuteries).toHaveLength(1);

        reussite(salles.terminer('tele'));
        reussite(salles.lancer('tele', 'chrono'));
        reussite(salles.terminer('tele'));
        expect(minuteries[1]?.annulee).toBe(true);

        reussite(salles.lancer('tele', 'chrono'));
        salles.quitter('tele');
        expect(minuteries[2]?.annulee).toBe(true);
        expect(salle.partie).toBeNull();
    });
});

describe('arbitrage', () => {
    it("interroge l'arbitre une fois et transmet ses verdicts au jeu", async () => {
        const { salles, jugements, changees, salle } = partieChrono();
        expect(jugements).toHaveLength(0);
        reussite(salles.jouer('ines', { type: 'juger' }));
        reussite(salles.jouer('leo', { type: 'autre' }));
        expect(jugements).toHaveLength(1);
        expect(jugements[0]?.questions).toEqual([QUESTION]);
        expect(erreurDe(salles.jouer('leo', { type: 'verdicts' }))).toBe(
            'reserve_a_l_arbitre',
        );

        await jugements[0]?.rendre({ q1: true });
        expect(changees).toEqual([salle]);
        expect(vueSalle(salle, null, 0).partie?.publique).toMatchObject({
            attente: false,
            verdicts: { q1: true },
        });
    });

    it('ignore un verdict qui arrive trop tard', async () => {
        const { salles, jugements, minuteries, changees, salle } =
            partieChrono();
        reussite(salles.jouer('ines', { type: 'juger' }));
        minuteries[0]?.action();
        expect(jugements).toHaveLength(2);
        await jugements[0]?.rendre({ q1: false });
        expect(vueSalle(salle, null, 0).partie?.publique).toMatchObject({
            attente: true,
        });

        reussite(salles.terminer('tele'));
        await jugements[1]?.rendre(null);
        expect(changees).toEqual([salle]);
        expect(salle.partie).toBeNull();
    });
});

describe('coup automatique facultatif', () => {
    it("ne joue pas pour un absent quand le jeu n'a rien à jouer pour lui", () => {
        const { salles, minuteries, salle } = partieChrono();
        expect(minuteries).toHaveLength(1);
        salles.deconnecter('ines');
        expect(minuteries).toHaveLength(1);
        salles.deconnecter('leo');
        expect(minuteries).toHaveLength(2);
        expect(minuteries[1]?.delaiMs).toBe(1500);
        minuteries[1]?.action();
        expect(vueSalle(salle, null, 0).partie?.publique).toMatchObject({
            coups: 1,
        });
    });
});
