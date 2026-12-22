import {
    COULEURS,
    type Couleur,
    lireIdentifiants,
    melanger,
} from './cartes.ts';
import {
    type Alea,
    type OptionJeu,
    type Prereglage,
    type Reglages,
    type Tour,
    bilanDePoints,
    definirJeu,
    lireChamp,
    lireReglages,
} from './jeu.ts';

export const MAIN_RAMI = 13;
export const OBJECTIF_RAMI = 7;
export const AS_HAUT = 14;
export const SOLEIL = 'soleil';

export interface CarteRami {
    id: string;
    valeur: number;
    couleur: Couleur | null;
}

export interface Pose {
    carte: CarteRami;
    valeur: number;
    couleur: Couleur | null;
}

export interface Combinaison {
    genre: 'suite' | 'pareilles';
    de: string;
    mixte: boolean;
    poses: Pose[];
}

export interface Exigence {
    genre: 'suite' | 'pareilles';
    taille: number;
    fois: number;
    valeur?: number;
    couleurs?: Couleur[];
    mixte?: boolean;
    sansFou?: boolean;
}

export interface Programme {
    id: string;
    exigences: Exigence[];
}

export interface EvenementRami {
    joueur: string;
    action:
        | 'pioche'
        | 'reprend'
        | 'revele'
        | 'groupe'
        | 'ajoute'
        | 'jette'
        | 'soleil';
}

const suite = (taille: number, fois = 1, plus: Partial<Exigence> = {}) =>
    ({ genre: 'suite', taille, fois, ...plus }) satisfies Exigence;
const pareilles = (taille: number, fois = 1, plus: Partial<Exigence> = {}) =>
    ({ genre: 'pareilles', taille, fois, ...plus }) satisfies Exigence;

const CONTRATS: Exigence[][] = [
    [pareilles(3, 2)],
    [pareilles(3, 3)],
    [pareilles(3, 4)],
    [pareilles(4)],
    [pareilles(4, 2)],
    [pareilles(5)],
    [pareilles(3), pareilles(4)],
    [pareilles(4, 1, { valeur: 13 })],
    [pareilles(3, 1, { valeur: 7 })],
    [pareilles(4, 1, { valeur: 10 }), pareilles(3, 1, { valeur: 5 })],
    [pareilles(3, 2, { sansFou: true })],
    [pareilles(3, 1, { valeur: 1 }), pareilles(3)],
    [suite(4)],
    [suite(5)],
    [suite(6)],
    [suite(7)],
    [suite(3, 2)],
    [suite(4, 2)],
    [suite(3), suite(4)],
    [suite(3, 2, { valeur: 3 })],
    [suite(4, 1, { valeur: 8, couleurs: ['T'] })],
    [suite(4, 1, { valeur: 11, couleurs: ['C'] })],
    [suite(5, 1, { couleurs: ['K'] })],
    [suite(5, 1, { couleurs: ['P'] })],
    [suite(4, 1, { couleurs: ['C', 'P'] })],
    [suite(6, 1, { couleurs: ['K', 'T'] })],
    [suite(7, 1, { mixte: true })],
    [suite(9, 1, { mixte: true })],
    [suite(5, 1, { sansFou: true })],
    [suite(3), pareilles(3)],
    [suite(4), pareilles(3)],
    [suite(3), pareilles(3, 2)],
    [suite(4), pareilles(3, 2)],
    [suite(3), suite(4), pareilles(3)],
    [suite(5), pareilles(4)],
    [suite(3, 2), pareilles(3)],
];

export const PROGRAMMES: Programme[] = [
    ...CONTRATS.map((exigences, rang) => ({
        id: `p${String(rang + 1).padStart(2, '0')}`,
        exigences,
    })),
    { id: `${SOLEIL}-1`, exigences: [] },
    { id: `${SOLEIL}-2`, exigences: [] },
];

export const REGLAGES: OptionJeu[] = [
    {
        id: 'objectif',
        nom: 'Programmes pour gagner',
        choix: [
            { valeur: 3, nom: '3' },
            { valeur: 5, nom: '5' },
            { valeur: 7, nom: '7' },
        ],
        defaut: OBJECTIF_RAMI,
    },
];

export const PREREGLAGES: Prereglage[] = [
    {
        id: 'classique',
        nom: 'Classique',
        description: 'Sept programmes pour gagner.',
        reglages: { objectif: 7 },
    },
    {
        id: 'moyen',
        nom: 'Demi-partie',
        description: 'Cinq programmes pour gagner.',
        reglages: { objectif: 5 },
    },
    {
        id: 'eclair',
        nom: 'Éclair',
        description: 'Trois programmes pour gagner.',
        reglages: { objectif: 3 },
    },
];

export interface EtatRami {
    regles: Reglages;
    ordre: string[];
    mains: Record<string, CarteRami[]>;
    pioche: CarteRami[];
    defausse: CarteRami[];
    table: Combinaison[];
    programmes: Record<string, string>;
    reserve: string[];
    reussis: Record<string, number>;
    reveles: string[];
    tour: string;
    phase: 'pioche' | 'jeu' | 'fini';
    manche: number;
    gagnant: string | null;
    dernier: EvenementRami | null;
}

export function creerPaquetRami(paquets = 2): CarteRami[] {
    const cartes: CarteRami[] = [];
    for (let copie = 0; copie < paquets; copie++) {
        for (const couleur of COULEURS) {
            for (let valeur = 1; valeur <= 13; valeur++) {
                cartes.push({
                    id: `${String(valeur)}${couleur}-${String(copie)}`,
                    valeur,
                    couleur,
                });
            }
        }
        cartes.push(
            { id: `F-${String(copie)}a`, valeur: 0, couleur: null },
            { id: `F-${String(copie)}b`, valeur: 0, couleur: null },
        );
    }
    return cartes;
}

export function estFou(carte: CarteRami): boolean {
    return carte.couleur === null || carte.valeur === 2;
}

export function programmeDe(id: string): Programme {
    return PROGRAMMES.find((programme) => programme.id === id) as Programme;
}

export function detailler(programme: Programme): Exigence[] {
    return programme.exigences.flatMap((exigence) =>
        Array.from({ length: exigence.fois }, () => exigence),
    );
}

export function composerPareilles(
    fixes: Pose[],
    cartes: CarteRami[],
    imposee?: number,
): Pose[] | null {
    const naturelles = cartes.filter((carte) => !estFou(carte));
    const valeur = fixes[0]?.valeur ?? imposee ?? naturelles[0]?.valeur ?? null;
    if (
        valeur === null ||
        (fixes.length === 0 && naturelles.length === 0) ||
        naturelles.some((carte) => carte.valeur !== valeur)
    ) {
        return null;
    }
    return [
        ...fixes,
        ...cartes.map((carte) => ({ carte, valeur, couleur: carte.couleur })),
    ];
}

export function composerSuite(
    fixes: Pose[],
    cartes: CarteRami[],
    mixte: boolean,
    voulu?: number,
): Pose[] | null {
    const naturelles = cartes.filter((carte) => !estFou(carte));
    const fous = cartes.filter(estFou);
    const couleur =
        fixes.find((pose) => pose.couleur !== null)?.couleur ??
        naturelles[0]?.couleur ??
        null;
    if (
        fixes.length + naturelles.length === 0 ||
        (!mixte && naturelles.some((carte) => carte.couleur !== couleur))
    ) {
        return null;
    }
    for (const asHaut of [false, true]) {
        const occupes = new Map(fixes.map((pose) => [pose.valeur, pose]));
        const libre = naturelles.every((carte) => {
            const rang = carte.valeur === 1 && asHaut ? AS_HAUT : carte.valeur;
            const prise = occupes.has(rang);
            occupes.set(rang, { carte, valeur: rang, couleur: carte.couleur });
            return !prise;
        });
        const rangs = [...occupes.keys()].sort((a, b) => a - b);
        const bas = rangs[0] as number;
        const haut = rangs[rangs.length - 1] as number;
        const restants = fous.length - (haut - bas + 1 - rangs.length);
        const debut =
            voulu ??
            Math.max(1, bas - Math.max(0, restants - (AS_HAUT - haut)));
        const fin = debut + fixes.length + cartes.length - 1;
        if (
            libre &&
            restants >= 0 &&
            Number.isInteger(debut) &&
            debut >= 1 &&
            debut <= bas &&
            fin >= haut &&
            fin <= AS_HAUT
        ) {
            const dispos = [...fous];
            return Array.from({ length: fin - debut + 1 }, (_, ecart) => {
                const valeur = debut + ecart;
                return (
                    occupes.get(valeur) ?? {
                        carte: dispos.pop() as CarteRami,
                        valeur,
                        couleur: mixte ? null : couleur,
                    }
                );
            });
        }
    }
    return null;
}

export function satisfaire(
    exigence: Exigence,
    cartes: CarteRami[],
    joueur: string,
): Combinaison | null {
    const naturelles = cartes.filter((carte) => !estFou(carte));
    const permises = exigence.couleurs;
    if (
        cartes.length !== exigence.taille ||
        (exigence.sansFou === true && naturelles.length !== cartes.length) ||
        (permises !== undefined &&
            naturelles.some(
                (carte) => !permises.includes(carte.couleur as Couleur),
            ))
    ) {
        return null;
    }
    const mixte = exigence.mixte === true;
    const poses =
        exigence.genre === 'pareilles'
            ? composerPareilles([], cartes, exigence.valeur)
            : composerSuite([], cartes, mixte, exigence.valeur);
    return poses && { genre: exigence.genre, de: joueur, mixte, poses };
}

function lireDebut(valeur: unknown): number | undefined {
    return typeof valeur === 'number' ? valeur : undefined;
}

function trier(main: CarteRami[]): CarteRami[] {
    const cle = (carte: CarteRami) =>
        carte.couleur === null
            ? 1000
            : COULEURS.indexOf(carte.couleur) * 20 + carte.valeur;
    return [...main].sort(
        (a, b) => cle(a) - cle(b) || a.id.localeCompare(b.id),
    );
}

function mainDe(etat: EtatRami, joueur: string): CarteRami[] {
    return etat.mains[joueur] as CarteRami[];
}

function reussisDe(etat: Pick<EtatRami, 'reussis'>, joueur: string): number {
    return etat.reussis[joueur] as number;
}

function apres(etat: EtatRami, joueur: string): string {
    return etat.ordre[
        (etat.ordre.indexOf(joueur) + 1) % etat.ordre.length
    ] as string;
}

type Base = Pick<
    EtatRami,
    'regles' | 'ordre' | 'manche' | 'programmes' | 'reserve' | 'reussis'
>;

function attribuer(base: Base, joueurs: string[], alea: Alea): Base {
    let { reserve } = base;
    const programmes = { ...base.programmes };
    const reussis = { ...base.reussis };
    for (const joueur of joueurs) {
        let tire = SOLEIL;
        while (
            tire.startsWith(SOLEIL) &&
            reussisDe({ reussis }, joueur) < (base.regles.objectif as number)
        ) {
            if (reserve.length === 0) {
                reserve = melanger(
                    PROGRAMMES.map((programme) => programme.id),
                    alea,
                );
            }
            tire = reserve[0] as string;
            reserve = reserve.slice(1);
            if (tire.startsWith(SOLEIL)) {
                reussis[joueur] = reussisDe({ reussis }, joueur) + 1;
            }
        }
        programmes[joueur] = tire;
    }
    return { ...base, programmes, reserve, reussis };
}

function meneur(etat: Pick<EtatRami, 'ordre' | 'reussis' | 'regles'>) {
    return (
        etat.ordre.find(
            (joueur) =>
                reussisDe(etat, joueur) >= (etat.regles.objectif as number),
        ) ?? null
    );
}

function debuterManche(base: Base, alea: Alea): EtatRami {
    const paquet = melanger(
        creerPaquetRami(base.ordre.length > 5 ? 3 : 2),
        alea,
    );
    const mains = Object.fromEntries(
        base.ordre.map((joueur, rang) => [
            joueur,
            trier(paquet.slice(rang * MAIN_RAMI, (rang + 1) * MAIN_RAMI)),
        ]),
    );
    const reste = paquet.slice(base.ordre.length * MAIN_RAMI);
    const gagnant = meneur(base);
    return {
        ...base,
        mains,
        pioche: reste.slice(1),
        defausse: reste.slice(0, 1),
        table: [],
        reveles: [],
        tour: base.ordre[base.manche % base.ordre.length] as string,
        phase: gagnant ? 'fini' : 'pioche',
        gagnant,
        dernier: null,
    };
}

function finirManche(etat: EtatRami, alea: Alea): EtatRami {
    return debuterManche(
        attribuer({ ...etat, manche: etat.manche + 1 }, etat.reveles, alea),
        alea,
    );
}

function cartesChoisies(
    main: CarteRami[],
    valeur: unknown,
): CarteRami[] | null {
    const ids = lireIdentifiants(valeur);
    const cartes = ids?.map((id) => main.find((carte) => carte.id === id));
    return cartes?.every((carte) => carte !== undefined)
        ? (cartes as CarteRami[])
        : null;
}

function piocher(
    etat: EtatRami,
    joueur: string,
    coup: unknown,
    alea: Alea,
): Tour<EtatRami> {
    const source = lireChamp(coup, 'source');
    if (
        lireChamp(coup, 'type') !== 'piocher' ||
        (source !== 'pioche' && source !== 'defausse')
    ) {
        return { erreur: 'coup_invalide' };
    }
    const main = mainDe(etat, joueur);
    if (source === 'defausse') {
        const prise = etat.defausse[etat.defausse.length - 1];
        if (!prise || main.length === 1) {
            return { erreur: 'pioche_obligatoire' };
        }
        return {
            etat: {
                ...etat,
                defausse: etat.defausse.slice(0, -1),
                mains: { ...etat.mains, [joueur]: trier([...main, prise]) },
                phase: 'jeu',
                dernier: { joueur, action: 'reprend' },
            },
        };
    }
    const vide = etat.pioche.length === 0;
    const pioche = vide
        ? melanger(etat.defausse.slice(0, -1), alea)
        : etat.pioche;
    const tiree = pioche[0];
    if (!tiree) {
        return { etat: finirManche(etat, alea) };
    }
    return {
        etat: {
            ...etat,
            pioche: pioche.slice(1),
            defausse: vide ? etat.defausse.slice(-1) : etat.defausse,
            mains: { ...etat.mains, [joueur]: trier([...main, tiree]) },
            phase: 'jeu',
            dernier: { joueur, action: 'pioche' },
        },
    };
}

function apresPose(etat: EtatRami, joueur: string, alea: Alea): EtatRami {
    if (meneur(etat)) {
        return { ...etat, phase: 'fini', gagnant: meneur(etat) };
    }
    const tousReveles = etat.ordre.every((autre) =>
        etat.reveles.includes(autre),
    );
    return mainDe(etat, joueur).length === 0 || tousReveles
        ? finirManche(etat, alea)
        : etat;
}

function reveler(
    etat: EtatRami,
    joueur: string,
    coup: unknown,
    alea: Alea,
): Tour<EtatRami> {
    const groupes = lireChamp(coup, 'combinaisons');
    const exigences = detailler(programmeDe(etat.programmes[joueur] as string));
    const main = mainDe(etat, joueur);
    if (
        etat.reveles.includes(joueur) ||
        !Array.isArray(groupes) ||
        groupes.length !== exigences.length
    ) {
        return { erreur: 'coup_invalide' };
    }
    const choisies = groupes.map((groupe) => cartesChoisies(main, groupe));
    const toutes = choisies.flatMap((cartes) => cartes ?? []);
    if (
        choisies.includes(null) ||
        new Set(toutes.map((carte) => carte.id)).size !== toutes.length
    ) {
        return { erreur: 'coup_invalide' };
    }
    const combinaisons = exigences.map((exigence, rang) =>
        satisfaire(exigence, choisies[rang] as CarteRami[], joueur),
    );
    if (combinaisons.includes(null)) {
        return { erreur: 'programme_incomplet' };
    }
    return {
        etat: apresPose(
            {
                ...etat,
                mains: {
                    ...etat.mains,
                    [joueur]: main.filter((carte) => !toutes.includes(carte)),
                },
                table: [...etat.table, ...(combinaisons as Combinaison[])],
                reveles: [...etat.reveles, joueur],
                reussis: {
                    ...etat.reussis,
                    [joueur]: reussisDe(etat, joueur) + 1,
                },
                dernier: { joueur, action: 'revele' },
            },
            joueur,
            alea,
        ),
    };
}

function poser(
    etat: EtatRami,
    joueur: string,
    coup: unknown,
    alea: Alea,
): Tour<EtatRami> {
    const main = mainDe(etat, joueur);
    const cartes = cartesChoisies(main, lireChamp(coup, 'cartes'));
    const cible = lireChamp(coup, 'cible');
    const ajout = lireChamp(coup, 'type') === 'ajouter';
    const visee =
        ajout && Number.isInteger(cible)
            ? etat.table[cible as number]
            : undefined;
    if (!etat.reveles.includes(joueur)) {
        return { erreur: 'programme_non_revele' };
    }
    if (!cartes || cartes.length === 0 || (ajout && !visee)) {
        return { erreur: 'coup_invalide' };
    }
    let poses: Pose[] | null = null;
    if (!visee) {
        poses = cartes.length >= 3 ? composerPareilles([], cartes) : null;
    } else if (visee.genre === 'pareilles') {
        poses = composerPareilles(visee.poses, cartes);
    } else {
        poses = composerSuite(
            visee.poses,
            cartes,
            visee.mixte,
            lireDebut(lireChamp(coup, 'debut')),
        );
    }
    if (!poses) {
        return { erreur: 'combinaison_invalide' };
    }
    const table = visee
        ? etat.table.map((autre) =>
              autre === visee ? { ...visee, poses: poses } : autre,
          )
        : [
              ...etat.table,
              {
                  genre: 'pareilles' as const,
                  de: joueur,
                  mixte: false,
                  poses,
              },
          ];
    return {
        etat: apresPose(
            {
                ...etat,
                table,
                mains: {
                    ...etat.mains,
                    [joueur]: main.filter((carte) => !cartes.includes(carte)),
                },
                dernier: { joueur, action: visee ? 'ajoute' : 'groupe' },
            },
            joueur,
            alea,
        ),
    };
}

function jeter(
    etat: EtatRami,
    joueur: string,
    coup: unknown,
    alea: Alea,
): Tour<EtatRami> {
    const main = mainDe(etat, joueur);
    const carte = main.find((autre) => autre.id === lireChamp(coup, 'carte'));
    if (!carte) {
        return { erreur: 'coup_invalide' };
    }
    const jete: EtatRami = {
        ...etat,
        mains: {
            ...etat.mains,
            [joueur]: main.filter((autre) => autre !== carte),
        },
        defausse: [...etat.defausse, carte],
        tour: apres(etat, joueur),
        phase: 'pioche',
        dernier: { joueur, action: 'jette' },
    };
    return {
        etat: main.length === 1 ? finirManche(jete, alea) : jete,
    };
}

export const ramiDesFous = definirJeu<EtatRami>({
    id: 'rami-des-fous',
    nom: 'Rami des Fous',
    joueursMin: 2,
    joueursMax: 6,
    options: REGLAGES,
    prereglages: PREREGLAGES,

    creer: (joueurs, alea, reglages = lireReglages(REGLAGES, null)) =>
        debuterManche(
            attribuer(
                {
                    regles: reglages,
                    ordre: joueurs,
                    manche: 1,
                    programmes: {},
                    reserve: [],
                    reussis: Object.fromEntries(
                        joueurs.map((joueur) => [joueur, 0]),
                    ),
                },
                joueurs,
                alea,
            ),
            alea,
        ),

    jouer: (etat, joueur, coup, alea) => {
        if (etat.phase === 'fini') {
            return { erreur: 'partie_terminee' };
        }
        if (etat.tour !== joueur) {
            return { erreur: 'pas_ton_tour' };
        }
        if (etat.phase === 'pioche') {
            return piocher(etat, joueur, coup, alea);
        }
        const type = lireChamp(coup, 'type');
        if (type === 'reveler') {
            return reveler(etat, joueur, coup, alea);
        }
        if (type === 'grouper' || type === 'ajouter') {
            return poser(etat, joueur, coup, alea);
        }
        return type === 'jeter'
            ? jeter(etat, joueur, coup, alea)
            : { erreur: 'coup_invalide' };
    },

    attendus: (etat) => (etat.phase === 'fini' ? [] : [etat.tour]),

    classement: (etat) =>
        etat.phase === 'fini'
            ? [...etat.ordre].sort(
                  (a, b) =>
                      reussisDe(etat, b) - reussisDe(etat, a) ||
                      mainDe(etat, a).length - mainDe(etat, b).length,
              )
            : null,

    vuePublique: (etat) => ({
        phase: etat.phase,
        tour: etat.phase === 'fini' ? null : etat.tour,
        manche: etat.manche,
        objectif: etat.regles.objectif as number,
        table: etat.table,
        defausse: etat.defausse[etat.defausse.length - 1] ?? null,
        pioche: etat.pioche.length,
        tailles: Object.fromEntries(
            etat.ordre.map((joueur) => [joueur, mainDe(etat, joueur).length]),
        ),
        reussis: etat.reussis,
        reveles: etat.reveles,
        programmes: Object.fromEntries(
            etat.reveles.map((joueur) => [
                joueur,
                programmeDe(etat.programmes[joueur] as string),
            ]),
        ),
        gagnant: etat.gagnant,
        dernier: etat.dernier,
    }),

    vuePrivee: (etat, joueur) => ({
        main: etat.mains[joueur] ?? [],
        programme:
            joueur in etat.programmes
                ? programmeDe(etat.programmes[joueur] as string)
                : null,
    }),

    coupAutomatique: (etat, joueur) => {
        if (etat.phase === 'pioche') {
            return { type: 'piocher', source: 'pioche' };
        }
        const main = mainDe(etat, joueur);
        return {
            type: 'jeter',
            carte: (main[main.length - 1] as CarteRami).id,
        };
    },
    bilan: (etat) =>
        bilanDePoints(etat.ordre, etat.reussis, 'programme', 'programmes'),
});
