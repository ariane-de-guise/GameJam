import { melanger } from './cartes.ts';
import {
    type OptionJeu,
    type Prereglage,
    type Reglages,
    type Tour,
    accorder,
    definirJeu,
    lireChamp,
    lireReglages,
} from './jeu.ts';

export type Terrain = 'champ' | 'foret' | 'lac' | 'pre' | 'marais' | 'mine';

export interface Carre {
    terrain: Terrain;
    couronnes: number;
}

export interface Domino {
    numero: number;
    carres: [Carre, Carre];
}

export interface Reserve {
    domino: number;
    joueur: string | null;
}

export type Domaine = Record<string, Carre>;

export const REGLAGES: OptionJeu[] = [
    {
        id: 'primes',
        nom: 'Primes de fin de partie',
        choix: [
            { valeur: 0, nom: 'Aucune' },
            { valeur: 1, nom: 'Château au centre +10, domaine complet +5' },
            { valeur: 2, nom: 'Château au centre +10' },
            { valeur: 3, nom: 'Domaine complet +5' },
        ],
        defaut: 0,
    },
];

export const PREREGLAGES: Prereglage[] = [
    {
        id: 'classique',
        nom: 'Classique',
        description: 'Territoires et couronnes, rien de plus.',
        reglages: { primes: 0 },
    },
    {
        id: 'primes',
        nom: 'Avec primes',
        description:
            '10 points pour un château au centre, 5 pour un domaine complet.',
        reglages: { primes: 1 },
    },
];

export const PRIME_CENTRE = 10;
export const PRIME_COMPLET = 5;

export interface EtatCourtepointe {
    regles: Reglages;
    ordre: string[];
    domaines: Record<string, Domaine>;
    pioche: number[];
    aPoser: Reserve[];
    ligne: Reserve[];
    rois: string[];
    rang: number;
    phase: 'ouverture' | 'pose' | 'choix' | 'fini';
    defausses: Record<string, number>;
    dernier: { joueur: string; action: 'choisit' | 'pose' | 'defausse' } | null;
}

export const COTE_DOMAINE = 5;
export const CHATEAU = '0,0';
const PAS = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
] as const;

const SERIES: [number, Terrain, number, Terrain, number][] = [
    [2, 'champ', 0, 'champ', 0],
    [4, 'foret', 0, 'foret', 0],
    [3, 'lac', 0, 'lac', 0],
    [2, 'pre', 0, 'pre', 0],
    [1, 'marais', 0, 'marais', 0],
    [1, 'champ', 0, 'foret', 0],
    [1, 'champ', 0, 'lac', 0],
    [1, 'champ', 0, 'pre', 0],
    [1, 'champ', 0, 'marais', 0],
    [1, 'foret', 0, 'lac', 0],
    [1, 'foret', 0, 'pre', 0],
    [1, 'champ', 1, 'foret', 0],
    [1, 'champ', 1, 'lac', 0],
    [1, 'champ', 1, 'pre', 0],
    [1, 'champ', 1, 'marais', 0],
    [1, 'champ', 1, 'mine', 0],
    [4, 'foret', 1, 'champ', 0],
    [1, 'foret', 1, 'lac', 0],
    [1, 'foret', 1, 'pre', 0],
    [2, 'lac', 1, 'champ', 0],
    [4, 'lac', 1, 'foret', 0],
    [1, 'champ', 0, 'pre', 1],
    [1, 'lac', 0, 'pre', 1],
    [1, 'champ', 0, 'marais', 1],
    [1, 'pre', 0, 'marais', 1],
    [1, 'mine', 1, 'champ', 0],
    [1, 'champ', 0, 'pre', 2],
    [1, 'lac', 0, 'pre', 2],
    [1, 'champ', 0, 'marais', 2],
    [1, 'pre', 0, 'marais', 2],
    [1, 'mine', 2, 'champ', 0],
    [2, 'marais', 0, 'mine', 2],
    [1, 'champ', 0, 'mine', 3],
];

export const DOMINOS: Domino[] = SERIES.flatMap(
    ([nombre, terrainA, couronnesA, terrainB, couronnesB]) =>
        Array.from({ length: nombre }, () => [
            { terrain: terrainA, couronnes: couronnesA },
            { terrain: terrainB, couronnes: couronnesB },
        ]),
).map((carres, rang) => ({
    numero: rang + 1,
    carres: carres as [Carre, Carre],
}));

function cle(x: number, y: number): string {
    return `${String(x)},${String(y)}`;
}

function coordonnees(position: string): [number, number] {
    const [x, y] = position.split(',').map(Number);
    return [x as number, y as number];
}

function voisins(x: number, y: number): string[] {
    return PAS.map(([dx, dy]) => cle(x + dx, y + dy));
}

export function casesDuDomino(
    x: number,
    y: number,
    sens: number,
): [string, string] {
    const [dx, dy] = PAS[sens] as (typeof PAS)[number];
    return [cle(x, y), cle(x + dx, y + dy)];
}

export function peutPoser(
    domaine: Domaine,
    domino: Domino,
    x: number,
    y: number,
    sens: number,
): boolean {
    const cases = casesDuDomino(x, y, sens);
    if (cases.some((position) => position === CHATEAU || domaine[position])) {
        return false;
    }
    const occupees = [CHATEAU, ...Object.keys(domaine), ...cases].map(
        coordonnees,
    );
    const etendue = (axe: 0 | 1) =>
        Math.max(...occupees.map((point) => point[axe])) -
        Math.min(...occupees.map((point) => point[axe]));
    if (etendue(0) >= COTE_DOMAINE || etendue(1) >= COTE_DOMAINE) {
        return false;
    }
    return cases.some((position, rang) =>
        voisins(...coordonnees(position)).some(
            (voisine) =>
                voisine === CHATEAU ||
                domaine[voisine]?.terrain ===
                    (domino.carres[rang] as Carre).terrain,
        ),
    );
}

export function posesPossibles(
    domaine: Domaine,
    domino: Domino,
): { x: number; y: number; sens: number }[] {
    const poses = [];
    for (let x = -COTE_DOMAINE; x <= COTE_DOMAINE; x++) {
        for (let y = -COTE_DOMAINE; y <= COTE_DOMAINE; y++) {
            for (let sens = 0; sens < PAS.length; sens++) {
                if (peutPoser(domaine, domino, x, y, sens)) {
                    poses.push({ x, y, sens });
                }
            }
        }
    }
    return poses;
}

export interface Bilan {
    points: number;
    territoire: number;
    couronnes: number;
}

export function compter(domaine: Domaine): number {
    return bilan(domaine).points;
}

export function bilan(domaine: Domaine): Bilan {
    const vues = new Set<string>();
    let total = 0;
    let territoire = 0;
    let toutes = 0;
    for (const depart of Object.keys(domaine)) {
        if (vues.has(depart)) {
            continue;
        }
        const { terrain } = domaine[depart] as Carre;
        const file = [depart];
        let taille = 0;
        let couronnes = 0;
        vues.add(depart);
        while (file.length > 0) {
            const position = file.pop() as string;
            taille += 1;
            couronnes += (domaine[position] as Carre).couronnes;
            for (const voisine of voisins(...coordonnees(position))) {
                if (
                    !vues.has(voisine) &&
                    domaine[voisine]?.terrain === terrain
                ) {
                    vues.add(voisine);
                    file.push(voisine);
                }
            }
        }
        total += taille * couronnes;
        territoire = Math.max(territoire, taille);
        toutes += couronnes;
    }
    return { points: total, territoire, couronnes: toutes };
}

function dominoDe(numero: number): Domino {
    return DOMINOS[numero - 1] as Domino;
}

function tirer(etat: EtatCourtepointe): EtatCourtepointe {
    const nombre = etat.rois.length;
    return {
        ...etat,
        pioche: etat.pioche.slice(nombre),
        ligne: etat.pioche
            .slice(0, nombre)
            .sort((a, b) => a - b)
            .map((domino) => ({ domino, joueur: null })),
    };
}

function joueurDuTour(etat: EtatCourtepointe): string {
    return etat.phase === 'ouverture'
        ? (etat.rois[etat.rang] as string)
        : ((etat.aPoser[etat.rang] as Reserve).joueur as string);
}

function avancer(etat: EtatCourtepointe): EtatCourtepointe {
    const rang = etat.rang + 1;
    const nombre = etat.rois.length;
    if (rang < nombre) {
        return {
            ...etat,
            rang,
            phase: etat.phase === 'ouverture' ? 'ouverture' : 'pose',
        };
    }
    if (etat.ligne.length === 0) {
        return { ...etat, phase: 'fini' };
    }
    return {
        ...tirer({ ...etat, aPoser: etat.ligne }),
        rang: 0,
        phase: 'pose',
    };
}

function apresLaPose(etat: EtatCourtepointe): EtatCourtepointe {
    return etat.ligne.length === 0
        ? avancer(etat)
        : { ...etat, phase: 'choix' };
}

function choisir(
    etat: EtatCourtepointe,
    joueur: string,
    coup: unknown,
): Tour<EtatCourtepointe> {
    const numero = lireChamp(coup, 'domino');
    const reserve = etat.ligne.find((autre) => autre.domino === numero);
    if (lireChamp(coup, 'type') !== 'choisir' || !reserve || reserve.joueur) {
        return { erreur: 'coup_invalide' };
    }
    return {
        etat: avancer({
            ...etat,
            ligne: etat.ligne.map((autre) =>
                autre === reserve ? { ...autre, joueur } : autre,
            ),
            dernier: { joueur, action: 'choisit' },
        }),
    };
}

function poser(
    etat: EtatCourtepointe,
    joueur: string,
    coup: unknown,
): Tour<EtatCourtepointe> {
    const type = lireChamp(coup, 'type');
    const domino = dominoDe((etat.aPoser[etat.rang] as Reserve).domino);
    const domaine = etat.domaines[joueur] as Domaine;
    if (type === 'defausser') {
        if (posesPossibles(domaine, domino).length > 0) {
            return { erreur: 'pose_possible' };
        }
        return {
            etat: apresLaPose({
                ...etat,
                defausses: {
                    ...etat.defausses,
                    [joueur]: (etat.defausses[joueur] as number) + 1,
                },
                dernier: { joueur, action: 'defausse' },
            }),
        };
    }
    const x = lireChamp(coup, 'x');
    const y = lireChamp(coup, 'y');
    const sens = lireChamp(coup, 'sens');
    if (
        type !== 'poser' ||
        !Number.isInteger(x) ||
        !Number.isInteger(y) ||
        !Number.isInteger(sens) ||
        (sens as number) < 0 ||
        (sens as number) >= PAS.length
    ) {
        return { erreur: 'coup_invalide' };
    }
    if (!peutPoser(domaine, domino, x as number, y as number, sens as number)) {
        return { erreur: 'pose_interdite' };
    }
    const [premiere, seconde] = casesDuDomino(
        x as number,
        y as number,
        sens as number,
    );
    return {
        etat: apresLaPose({
            ...etat,
            domaines: {
                ...etat.domaines,
                [joueur]: {
                    ...domaine,
                    [premiere]: domino.carres[0],
                    [seconde]: domino.carres[1],
                },
            },
            dernier: { joueur, action: 'pose' },
        }),
    };
}

function jouer(
    etat: EtatCourtepointe,
    joueur: string,
    coup: unknown,
): Tour<EtatCourtepointe> {
    if (etat.phase === 'fini') {
        return { erreur: 'partie_terminee' };
    }
    if (joueur !== joueurDuTour(etat)) {
        return { erreur: 'pas_ton_tour' };
    }
    return etat.phase === 'pose'
        ? poser(etat, joueur, coup)
        : choisir(etat, joueur, coup);
}

function scores(etat: EtatCourtepointe): Record<string, number> {
    return Object.fromEntries(
        etat.ordre.map((joueur) => [
            joueur,
            compter(etat.domaines[joueur] as Domaine) + primes(etat, joueur),
        ]),
    );
}

function primes(etat: EtatCourtepointe, joueur: string): number {
    const primes = etat.regles.primes as number;
    if (primes === 0) {
        return 0;
    }
    const cases = Object.keys(etat.domaines[joueur] as Domaine).map(
        (position) => coordonnees(position),
    );
    const rayon = (COTE_DOMAINE - 1) / 2;
    const centre = cases.every(
        ([x, y]) => Math.abs(x) <= rayon && Math.abs(y) <= rayon,
    );
    const complet = cases.length === COTE_DOMAINE * COTE_DOMAINE - 1;
    return (
        (centre && primes !== 3 ? PRIME_CENTRE : 0) +
        (complet && primes !== 2 ? PRIME_COMPLET : 0)
    );
}

export const courtepointe = definirJeu<EtatCourtepointe>({
    id: 'courtepointe',
    nom: 'Courtepointe',
    joueursMin: 2,
    joueursMax: 4,
    options: REGLAGES,
    prereglages: PREREGLAGES,
    creer: (joueurs, alea, reglages = lireReglages(REGLAGES, null)) => {
        const rois = melanger(
            joueurs.length === 2 ? [...joueurs, ...joueurs] : joueurs,
            alea,
        );
        const pioche = melanger(
            DOMINOS.map((domino) => domino.numero),
            alea,
        ).slice(0, joueurs.length * 12);
        return tirer({
            regles: reglages,
            ordre: joueurs,
            domaines: Object.fromEntries(joueurs.map((joueur) => [joueur, {}])),
            pioche,
            aPoser: [],
            ligne: [],
            rois,
            rang: 0,
            phase: 'ouverture',
            defausses: Object.fromEntries(joueurs.map((joueur) => [joueur, 0])),
            dernier: null,
        });
    },
    jouer,
    attendus: (etat) => (etat.phase === 'fini' ? [] : [joueurDuTour(etat)]),
    classement: (etat) => {
        if (etat.phase !== 'fini') {
            return null;
        }
        const points = scores(etat);
        const bilans = Object.fromEntries(
            etat.ordre.map((joueur) => [
                joueur,
                bilan(etat.domaines[joueur] as Domaine),
            ]),
        );
        return [...etat.ordre].sort((a, b) => {
            const [premier, second] = [bilans[a] as Bilan, bilans[b] as Bilan];
            return (
                (points[b] as number) - (points[a] as number) ||
                second.territoire - premier.territoire ||
                second.couronnes - premier.couronnes
            );
        });
    },
    vuePublique: (etat) => ({
        phase: etat.phase,
        tour: etat.phase === 'fini' ? null : joueurDuTour(etat),
        domaines: etat.domaines,
        scores: scores(etat),
        pioche: etat.pioche.length,
        aPoser: etat.aPoser,
        ligne: etat.ligne,
        rang: etat.rang,
        dominoAPoser:
            etat.phase === 'pose'
                ? dominoDe((etat.aPoser[etat.rang] as Reserve).domino)
                : null,
        dominos: Object.fromEntries(
            [...etat.aPoser, ...etat.ligne].map((reserve) => [
                reserve.domino,
                dominoDe(reserve.domino).carres,
            ]),
        ),
        dernier: etat.dernier,
    }),
    vuePrivee: () => null,
    coupAutomatique: (etat, joueur) => {
        if (etat.phase !== 'pose') {
            return {
                type: 'choisir',
                domino: etat.ligne.find((reserve) => !reserve.joueur)?.domino,
            };
        }
        const [pose] = posesPossibles(
            etat.domaines[joueur] as Domaine,
            dominoDe((etat.aPoser[etat.rang] as Reserve).domino),
        );
        return pose ? { type: 'poser', ...pose } : { type: 'defausser' };
    },
    bilan: (etat) => {
        const points = scores(etat);
        return {
            lignes: Object.fromEntries(
                etat.ordre.map((joueur) => {
                    const { territoire, couronnes } = bilan(
                        etat.domaines[joueur] as Domaine,
                    );
                    return [
                        joueur,
                        {
                            points: points[joueur] as number,
                            texte: accorder(points[joueur] as number, 'pt'),
                            detail: `plus grand territoire : ${accorder(territoire, 'case')} · ${accorder(couronnes, 'couronne')}`,
                        },
                    ];
                }),
            ),
        };
    },
});
