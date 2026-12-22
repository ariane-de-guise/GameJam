import { cleDeMot } from './abece-choc.ts';
import { melanger } from './cartes.ts';
import {
    ARBITRE,
    type Alea,
    type Echeance,
    type Tour,
    accorder,
    definirJeu,
    lireChamp,
    type OptionJeu,
    type Prereglage,
    type Reglages,
    lireReglages,
} from './jeu.ts';
import { MOTS_DU_FIL } from './mots-du-fil.ts';

export const CASES = 25;
export const NOMS_EQUIPES = ['Corail', 'Azur'];
export const NEUTRE = 2;
export const PIEGE = 3;
export const DELAI_INDICE_MS = 180_000;
export const DELAI_DEVINE_MS = 180_000;
export const INDICE_MAX = 25;
export const MOT_COURT = 4;

export const ILLIMITE = 10;

export function sansLimite(nombre: number): boolean {
    return nombre === 0 || nombre === ILLIMITE;
}

export interface Indice {
    mot: string;
    nombre: number;
}

export interface EvenementFil {
    joueur: string;
    action: 'indice' | 'trouve' | 'neutre' | 'adverse' | 'piege' | 'passe';
    mot?: string;
}

export const REGLAGES: OptionJeu[] = [
    {
        id: 'indice',
        nom: 'Temps pour l’indice',
        choix: [
            { valeur: 60000, nom: '1 min' },
            { valeur: 180000, nom: '3 min' },
            { valeur: 300000, nom: '5 min' },
        ],
        defaut: DELAI_INDICE_MS,
    },
    {
        id: 'devine',
        nom: 'Temps pour deviner',
        choix: [
            { valeur: 60000, nom: '1 min' },
            { valeur: 180000, nom: '3 min' },
            { valeur: 300000, nom: '5 min' },
        ],
        defaut: DELAI_DEVINE_MS,
    },
    {
        id: 'pieges',
        nom: 'Pièges sur la grille',
        choix: [
            { valeur: 1, nom: '1' },
            { valeur: 2, nom: '2' },
            { valeur: 3, nom: '3' },
        ],
        defaut: 1,
    },
];

export const PREREGLAGES: Prereglage[] = [
    {
        id: 'classique',
        nom: 'Classique',
        description: 'Trois minutes par indice, un seul piège.',
        reglages: { indice: 180000, devine: 180000, pieges: 1 },
    },
    {
        id: 'eclair',
        nom: 'Éclair',
        description: 'Une minute pour tout : on ne réfléchit pas, on fonce.',
        reglages: { indice: 60000, devine: 60000, pieges: 1 },
    },
    {
        id: 'champ-de-mines',
        nom: 'Champ de mines',
        description: 'Trois pièges sur la grille.',
        reglages: { indice: 180000, devine: 180000, pieges: 3 },
    },
    {
        id: 'tranquille',
        nom: 'Tranquille',
        description: 'Cinq minutes pour chaque étape.',
        reglages: { indice: 300000, devine: 300000, pieges: 1 },
    },
];

export interface EtatFil {
    regles: Reglages;
    ordre: string[];
    phase: 'equipes' | 'indice' | 'devine' | 'fini';
    equipes: Record<string, number>;
    guides: string[];
    mots: string[];
    cle: number[];
    reveles: boolean[];
    tour: number;
    indice: Indice | null;
    essais: number;
    manche: number;
    gagnante: number | null;
    dernier: EvenementFil | null;
}

function repartir(
    ordre: string[],
    alea: Alea,
): Pick<EtatFil, 'equipes' | 'guides'> {
    const melanges = melanger(ordre, alea);
    return {
        equipes: Object.fromEntries(
            melanges.map((joueur, rang) => [joueur, rang % 2]),
        ),
        guides: [melanges[0] as string, melanges[1] as string],
    };
}

function membres(etat: EtatFil, equipe: number): string[] {
    return etat.ordre.filter((joueur) => etat.equipes[joueur] === equipe);
}

function agents(etat: EtatFil): string[] {
    return membres(etat, etat.tour).filter(
        (joueur) => joueur !== etat.guides[etat.tour],
    );
}

export function restants(etat: EtatFil, equipe: number): number {
    return etat.cle.filter(
        (couleur, rang) => couleur === equipe && !etat.reveles[rang],
    ).length;
}

function commencer(etat: EtatFil, alea: Alea): EtatFil {
    const premiere = alea.entier(2);
    const pieges = etat.regles.pieges as number;
    const couleurs = [
        ...Array.from({ length: 9 }, () => premiere),
        ...Array.from({ length: 8 }, () => 1 - premiere),
        ...Array.from({ length: 8 - pieges }, () => NEUTRE),
        ...Array.from({ length: pieges }, () => PIEGE),
    ];
    return {
        ...etat,
        phase: 'indice',
        mots: melanger(MOTS_DU_FIL, alea).slice(0, CASES),
        cle: melanger(couleurs, alea),
        reveles: Array.from({ length: CASES }, () => false),
        tour: premiere,
        indice: null,
        essais: 0,
        manche: 1,
        gagnante: null,
        dernier: null,
    };
}

function passerLaMain(etat: EtatFil, dernier: EvenementFil): EtatFil {
    return {
        ...etat,
        phase: 'indice',
        tour: 1 - etat.tour,
        indice: null,
        essais: 0,
        manche: etat.manche + 1,
        dernier,
    };
}

function donnerIndice(
    etat: EtatFil,
    joueur: string,
    coup: unknown,
): Tour<EtatFil> {
    const type = lireChamp(coup, 'type');
    const saisie = lireChamp(coup, 'mot');
    const nombre = lireChamp(coup, 'nombre');
    if (
        type !== 'indice' ||
        typeof saisie !== 'string' ||
        !Number.isInteger(nombre) ||
        (nombre as number) < 0 ||
        (nombre as number) > ILLIMITE
    ) {
        return { erreur: 'coup_invalide' };
    }
    const mot = saisie.trim();
    const cle = cleDeMot(mot);
    if (!/^[\p{L}-]+$/u.test(mot) || mot.length > INDICE_MAX) {
        return { erreur: 'indice_invalide' };
    }
    const interdit = etat.mots.some((visible, rang) => {
        const autre = cleDeMot(visible);
        const longs = Math.min(autre.length, cle.length) >= MOT_COURT;
        return (
            !etat.reveles[rang] &&
            (autre === cle ||
                (longs && (autre.includes(cle) || cle.includes(autre))))
        );
    });
    if (interdit) {
        return { erreur: 'indice_trop_proche' };
    }
    return {
        etat: {
            ...etat,
            phase: 'devine',
            indice: { mot, nombre: nombre as number },
            essais: 0,
            dernier: { joueur, action: 'indice', mot },
        },
    };
}

function deviner(etat: EtatFil, joueur: string, coup: unknown): Tour<EtatFil> {
    const type = lireChamp(coup, 'type');
    const rang = lireChamp(coup, 'case');
    if (type === 'passer') {
        return etat.essais === 0
            ? { erreur: 'un_essai_d_abord' }
            : { etat: passerLaMain(etat, { joueur, action: 'passe' }) };
    }
    if (
        type !== 'designer' ||
        typeof rang !== 'number' ||
        etat.reveles[rang] !== false
    ) {
        return { erreur: 'coup_invalide' };
    }
    const couleur = etat.cle[rang] as number;
    const mot = etat.mots[rang] as string;
    const revele: EtatFil = {
        ...etat,
        reveles: etat.reveles.map((vu, autre) => vu || autre === rang),
        essais: etat.essais + 1,
    };
    if (couleur === PIEGE) {
        return {
            etat: {
                ...revele,
                phase: 'fini',
                gagnante: 1 - etat.tour,
                dernier: { joueur, action: 'piege', mot },
            },
        };
    }
    const gagnante = [0, 1].find((equipe) => restants(revele, equipe) === 0);
    if (gagnante !== undefined) {
        return {
            etat: {
                ...revele,
                phase: 'fini',
                gagnante,
                dernier: {
                    joueur,
                    action: couleur === etat.tour ? 'trouve' : 'adverse',
                    mot,
                },
            },
        };
    }
    if (couleur !== etat.tour) {
        return {
            etat: passerLaMain(revele, {
                joueur,
                action: couleur === NEUTRE ? 'neutre' : 'adverse',
                mot,
            }),
        };
    }
    const trouve: EvenementFil = { joueur, action: 'trouve', mot };
    return {
        etat:
            !sansLimite((etat.indice as Indice).nombre) &&
            revele.essais > (etat.indice as Indice).nombre
                ? passerLaMain(revele, trouve)
                : { ...revele, dernier: trouve },
    };
}

function jouer(
    etat: EtatFil,
    joueur: string,
    coup: unknown,
    alea: Alea,
): Tour<EtatFil> {
    const type = lireChamp(coup, 'type');
    if (etat.phase === 'fini') {
        return { erreur: 'partie_terminee' };
    }
    if (etat.phase === 'equipes') {
        if (joueur !== etat.ordre[0]) {
            return { erreur: 'reserve_a_l_hote' };
        }
        if (type === 'melanger') {
            return { etat: { ...etat, ...repartir(etat.ordre, alea) } };
        }
        return type === 'commencer'
            ? { etat: commencer(etat, alea) }
            : { erreur: 'coup_invalide' };
    }
    if (joueur === ARBITRE) {
        return type === 'temps'
            ? { etat: passerLaMain(etat, { joueur, action: 'passe' }) }
            : { erreur: 'coup_invalide' };
    }
    if (etat.phase === 'indice') {
        return joueur === etat.guides[etat.tour]
            ? donnerIndice(etat, joueur, coup)
            : { erreur: 'pas_ton_tour' };
    }
    return agents(etat).includes(joueur)
        ? deviner(etat, joueur, coup)
        : { erreur: 'pas_ton_tour' };
}

function attendus(etat: EtatFil): string[] {
    if (etat.phase === 'equipes') {
        return [etat.ordre[0] as string];
    }
    if (etat.phase === 'indice') {
        return [etat.guides[etat.tour] as string];
    }
    return etat.phase === 'devine' ? agents(etat) : [];
}

function echeance(etat: EtatFil): Echeance | null {
    if (etat.phase !== 'indice' && etat.phase !== 'devine') {
        return null;
    }
    return {
        cle: `${etat.phase}-${String(etat.manche)}`,
        delaiMs:
            etat.phase === 'indice'
                ? (etat.regles.indice as number)
                : (etat.regles.devine as number),
        joueur: ARBITRE,
        coup: { type: 'temps' },
    };
}

export const filRouge = definirJeu<EtatFil>({
    id: 'fil-rouge',
    nom: 'Fil Rouge',
    joueursMin: 4,
    joueursMax: 10,
    options: REGLAGES,
    prereglages: PREREGLAGES,
    creer: (joueurs, alea, reglages = lireReglages(REGLAGES, null)) => ({
        regles: reglages,
        ordre: joueurs,
        phase: 'equipes',
        ...repartir(joueurs, alea),
        mots: [],
        cle: [],
        reveles: [],
        tour: 0,
        indice: null,
        essais: 0,
        manche: 0,
        gagnante: null,
        dernier: null,
    }),
    jouer,
    attendus,
    classement: (etat) =>
        etat.phase === 'fini'
            ? [
                  ...membres(etat, etat.gagnante as number),
                  ...membres(etat, 1 - (etat.gagnante as number)),
              ]
            : null,
    vuePublique: (etat) => ({
        phase: etat.phase,
        hote: etat.ordre[0],
        equipes: etat.equipes,
        guides: etat.guides,
        mots: etat.mots,
        couleurs: etat.cle.map((couleur, rang) =>
            etat.reveles[rang] || etat.phase === 'fini' ? couleur : null,
        ),
        reveles: etat.reveles,
        tour: etat.tour,
        indice: etat.indice,
        essais: etat.essais,
        restants: [restants(etat, 0), restants(etat, 1)],
        gagnante: etat.gagnante,
        dernier: etat.dernier,
    }),
    vuePrivee: (etat, joueur) => ({
        cle: etat.guides.includes(joueur) ? etat.cle : null,
    }),
    coupAutomatique: (etat) => {
        if (etat.phase === 'equipes') {
            return { type: 'commencer' };
        }
        return null;
    },
    echeance,
    bilan: (etat) => {
        const trouves = (equipe: number) =>
            etat.cle.filter(
                (couleur, rang) => couleur === equipe && etat.reveles[rang],
            ).length;
        const total = (equipe: number) =>
            etat.cle.filter((couleur) => couleur === equipe).length;
        return {
            lignes: Object.fromEntries(
                etat.ordre.map((joueur) => {
                    const equipe = etat.equipes[joueur] as number;
                    return [
                        joueur,
                        {
                            points: trouves(equipe),
                            texte: NOMS_EQUIPES[equipe] as string,
                            detail: etat.guides.includes(joueur)
                                ? 'guide'
                                : 'équipier',
                        },
                    ];
                }),
            ),
            equipes: [0, 1].map((equipe) => ({
                nom: NOMS_EQUIPES[equipe] as string,
                joueurs: membres(etat, equipe),
                texte: `${accorder(trouves(equipe), 'mot')} sur ${String(total(equipe))}`,
                gagnante: etat.gagnante === equipe,
            })),
            gagnants: membres(etat, etat.gagnante as number),
            ...(etat.dernier?.action === 'piege'
                ? {
                      faits: [
                          `${NOMS_EQUIPES[1 - (etat.gagnante as number)] as string} a touché le piège « ${etat.dernier.mot as string} » : la partie s’arrête là.`,
                      ],
                  }
                : {}),
        };
    },
});
