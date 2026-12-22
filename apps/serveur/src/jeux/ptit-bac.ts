import { cleDeMot, sansArticle } from './abece-choc.ts';
import { melanger } from './cartes.ts';
import {
    ARBITRE,
    type Alea,
    type DemandeArbitrage,
    type Echeance,
    type Tour,
    bilanDePoints,
    definirJeu,
    lireChamp,
    type OptionJeu,
    type Prereglage,
    type Reglages,
    lireReglages,
} from './jeu.ts';
import { LISTES } from './listes.ts';

export const CATEGORIES_PAR_MANCHE = 12;
export const MANCHES_BAC = 3;
export const REPONSE_MAX = 40;
export const DELAI_ECRITURE_MS = 180_000;
export const DELAI_VOTE_BAC_MS = 90_000;
export const LETTRES_BAC = [...'ABCDEFGHIJLMNOPRSTV'];

export type EtatReponse =
    'vide' | 'hors_lettre' | 'repetee' | 'refusee' | 'doublon' | 'valide';

export const REGLAGES: OptionJeu[] = [
    {
        id: 'manches',
        nom: 'Manches',
        choix: [
            { valeur: 1, nom: '1' },
            { valeur: 3, nom: '3' },
            { valeur: 5, nom: '5' },
        ],
        defaut: MANCHES_BAC,
    },
    {
        id: 'duree',
        nom: 'Temps d’écriture',
        choix: [
            { valeur: 120000, nom: '2 min' },
            { valeur: 180000, nom: '3 min' },
            { valeur: 300000, nom: '5 min' },
        ],
        defaut: DELAI_ECRITURE_MS,
    },
    {
        id: 'categories',
        nom: 'Catégories',
        choix: [
            { valeur: 6, nom: '6' },
            { valeur: 9, nom: '9' },
            { valeur: 12, nom: '12' },
        ],
        defaut: CATEGORIES_PAR_MANCHE,
    },
];

export const PREREGLAGES: Prereglage[] = [
    {
        id: 'classique',
        nom: 'Classique',
        description: 'Trois manches, douze catégories, 3 minutes.',
        reglages: { manches: 3, duree: 180000, categories: 12 },
    },
    {
        id: 'eclair',
        nom: 'Éclair',
        description: 'Une manche de six catégories en 2 minutes.',
        reglages: { manches: 1, duree: 120000, categories: 6 },
    },
    {
        id: 'moyen',
        nom: 'Demi-bac',
        description: 'Trois manches de neuf catégories en 2 minutes.',
        reglages: { manches: 3, duree: 120000, categories: 9 },
    },
    {
        id: 'marathon',
        nom: 'Marathon',
        description: 'Cinq manches, douze catégories, 5 minutes.',
        reglages: { manches: 5, duree: 300000, categories: 12 },
    },
];

export interface EtatBac {
    regles: Reglages;
    ordre: string[];
    phase: 'ecriture' | 'jugement' | 'vote' | 'resultats' | 'fini';
    manche: number;
    lettre: string;
    lettresVues: string[];
    categories: string[];
    categoriesVues: string[];
    reponses: Record<string, string[]>;
    prets: string[];
    verdicts: Record<string, boolean>;
    refus: Record<string, string[]>;
    contestations: Record<string, string[]>;
    points: Record<string, number>;
    gains: Record<string, number>;
}

export function idDeReponse(joueur: string, rang: number): string {
    return `${joueur}:${String(rang)}`;
}

function reponsesDe(etat: EtatBac, joueur: string): string[] {
    return etat.reponses[joueur] as string[];
}

export function cleDeDoublon(texte: string): string {
    return cleDeMot(texte)
        .split(' ')
        .map((mot) => (mot.length > 3 ? mot.replace(/[sx]$/, '') : mot))
        .join(' ');
}

function recevable(etat: EtatBac, joueur: string, rang: number): boolean {
    const texte = reponsesDe(etat, joueur)[rang] as string;
    return (
        texte !== '' && sansArticle(texte).startsWith(etat.lettre.toLowerCase())
    );
}

function jumelles(etat: EtatBac, joueur: string, rang: number): string[] {
    const cle = cleDeDoublon(reponsesDe(etat, joueur)[rang] as string);
    return etat.ordre.filter(
        (autre) =>
            recevable(etat, autre, rang) &&
            cleDeDoublon(reponsesDe(etat, autre)[rang] as string) === cle,
    );
}

function idDuGroupe(etat: EtatBac, joueur: string, rang: number): string {
    return idDeReponse(jumelles(etat, joueur, rang)[0] as string, rang);
}

export function seuilDeContestation(etat: EtatBac): number {
    return Math.floor(etat.ordre.length / 2) + 1;
}

function contestataires(etat: EtatBac, joueur: string, rang: number): string[] {
    return etat.contestations[idDuGroupe(etat, joueur, rang)] ?? [];
}

function acceptee(etat: EtatBac, joueur: string, rang: number): boolean {
    const renversee =
        contestataires(etat, joueur, rang).length >= seuilDeContestation(etat);
    return (
        (etat.verdicts[idDuGroupe(etat, joueur, rang)] === true) !== renversee
    );
}

function aJuger(etat: EtatBac): { id: string; joueur: string; rang: number }[] {
    return etat.ordre.flatMap((joueur) =>
        etat.categories.flatMap((_categorie, rang) =>
            recevable(etat, joueur, rang)
                ? [{ id: idDeReponse(joueur, rang), joueur, rang }]
                : [],
        ),
    );
}

function aArbitrer(
    etat: EtatBac,
): { id: string; joueur: string; rang: number }[] {
    return aJuger(etat).filter(
        ({ id, joueur, rang }) => idDuGroupe(etat, joueur, rang) === id,
    );
}

const MOTS_OUTILS = new Set([
    'a',
    'au',
    'aux',
    'd',
    'de',
    'des',
    'du',
    'en',
    'et',
    'l',
    'la',
    'le',
    'les',
    'un',
    'une',
]);

export function pointsDeReponse(texte: string, lettre: string): number {
    const mots = sansArticle(texte)
        .split(/[\s'’-]+/)
        .filter(
            (mot) =>
                !MOTS_OUTILS.has(mot) && mot.startsWith(lettre.toLowerCase()),
        );
    return Math.max(1, mots.length);
}

export function etatDeReponse(
    etat: EtatBac,
    joueur: string,
    rang: number,
): EtatReponse {
    if (reponsesDe(etat, joueur)[rang] === '') {
        return 'vide';
    }
    if (!recevable(etat, joueur, rang)) {
        return 'hors_lettre';
    }
    const cle = cleDeDoublon(reponsesDe(etat, joueur)[rang] as string);
    const repetee = reponsesDe(etat, joueur)
        .slice(0, rang)
        .some(
            (autre, avant) =>
                recevable(etat, joueur, avant) &&
                acceptee(etat, joueur, avant) &&
                cleDeDoublon(autre) === cle,
        );
    if (repetee) {
        return 'repetee';
    }
    if (!acceptee(etat, joueur, rang)) {
        return 'refusee';
    }
    return jumelles(etat, joueur, rang).length > 1 ? 'doublon' : 'valide';
}

function nouvelleManche(etat: EtatBac, alea: Alea): EtatBac {
    const lettres = LETTRES_BAC.filter(
        (lettre) => !etat.lettresVues.includes(lettre),
    );
    const lettre = lettres[alea.entier(lettres.length)] as string;
    const categories = melanger(
        LISTES.filter((liste) => !etat.categoriesVues.includes(liste)),
        alea,
    ).slice(0, etat.regles.categories as number);
    return {
        ...etat,
        phase: 'ecriture',
        manche: etat.manche + 1,
        lettre,
        lettresVues: [...etat.lettresVues, lettre],
        categories,
        categoriesVues: [...etat.categoriesVues, ...categories],
        reponses: Object.fromEntries(
            etat.ordre.map((joueur) => [joueur, categories.map(() => '')]),
        ),
        prets: [],
        verdicts: {},
        refus: {},
        contestations: {},
        gains: {},
    };
}

function compter(etat: EtatBac): Record<string, number> {
    return Object.fromEntries(
        etat.ordre.map((joueur) => [
            joueur,
            etat.categories.reduce(
                (total, _categorie, rang) =>
                    etatDeReponse(etat, joueur, rang) === 'valide'
                        ? total +
                          pointsDeReponse(
                              reponsesDe(etat, joueur)[rang] as string,
                              etat.lettre,
                          )
                        : total,
                0,
            ),
        ]),
    );
}

function noter(etat: EtatBac): EtatBac {
    const gains = compter(etat);
    return {
        ...etat,
        gains,
        points: Object.fromEntries(
            etat.ordre.map((joueur) => [
                joueur,
                (etat.points[joueur] as number) -
                    (etat.gains[joueur] ?? 0) +
                    (gains[joueur] as number),
            ]),
        ),
    };
}

function conclure(etat: EtatBac, verdicts: Record<string, boolean>): EtatBac {
    return noter({ ...etat, phase: 'resultats', verdicts, contestations: {} });
}

function contester(
    etat: EtatBac,
    joueur: string,
    coup: unknown,
): Tour<EtatBac> {
    const visee = aJuger(etat).find(({ id }) => id === lireChamp(coup, 'id'));
    if (!visee) {
        return { erreur: 'coup_invalide' };
    }
    const groupe = idDuGroupe(etat, visee.joueur, visee.rang);
    const avant = etat.contestations[groupe] ?? [];
    return {
        etat: noter({
            ...etat,
            contestations: {
                ...etat.contestations,
                [groupe]: avant.includes(joueur)
                    ? avant.filter((autre) => autre !== joueur)
                    : [...avant, joueur],
            },
        }),
    };
}

function cloturer(etat: EtatBac): EtatBac {
    return aJuger(etat).length === 0
        ? conclure(etat, {})
        : { ...etat, phase: 'jugement' };
}

function depouiller(etat: EtatBac): EtatBac {
    const seuil = (etat.ordre.length - 1) / 2;
    return conclure(
        etat,
        Object.fromEntries(
            aArbitrer(etat).map(({ id, joueur, rang }) => {
                const groupe = jumelles(etat, joueur, rang).map((autre) =>
                    idDeReponse(autre, rang),
                );
                return [
                    id,
                    Object.values(etat.refus).filter((refuses) =>
                        refuses.some((refuse) => groupe.includes(refuse)),
                    ).length <= seuil,
                ];
            }),
        ),
    );
}

function lireReponses(etat: EtatBac, coup: unknown): string[] | null {
    const saisies = lireChamp(coup, 'reponses');
    if (
        !Array.isArray(saisies) ||
        saisies.length !== etat.categories.length ||
        saisies.some(
            (saisie) =>
                typeof saisie !== 'string' || saisie.length > REPONSE_MAX,
        )
    ) {
        return null;
    }
    return (saisies as string[]).map((saisie) =>
        saisie.replace(/\s+/g, ' ').trim(),
    );
}

function ecrire(etat: EtatBac, joueur: string, coup: unknown): Tour<EtatBac> {
    const type = lireChamp(coup, 'type');
    if (type !== 'repondre' && type !== 'terminer') {
        return { erreur: 'coup_invalide' };
    }
    const fournies = lireChamp(coup, 'reponses') !== undefined;
    const reponses = fournies
        ? lireReponses(etat, coup)
        : reponsesDe(etat, joueur);
    if (!reponses || (type === 'repondre' && !fournies)) {
        return { erreur: 'coup_invalide' };
    }
    const ecrit = {
        ...etat,
        reponses: { ...etat.reponses, [joueur]: reponses },
    };
    if (type === 'repondre') {
        return { etat: ecrit };
    }
    const prets = [...etat.prets, joueur];
    return {
        etat:
            prets.length === etat.ordre.length
                ? cloturer({ ...ecrit, prets })
                : { ...ecrit, prets },
    };
}

function voter(etat: EtatBac, joueur: string, coup: unknown): Tour<EtatBac> {
    const refuses = lireChamp(coup, 'refus');
    if (
        lireChamp(coup, 'type') !== 'voter' ||
        !Array.isArray(refuses) ||
        refuses.some((id) => typeof id !== 'string')
    ) {
        return { erreur: 'coup_invalide' };
    }
    const permis = aJuger(etat)
        .filter((reponse) => reponse.joueur !== joueur)
        .map((reponse) => reponse.id);
    const refus = {
        ...etat.refus,
        [joueur]: permis.filter((id) => refuses.includes(id)),
    };
    const vote = { ...etat, refus };
    return {
        etat:
            Object.keys(refus).length === etat.ordre.length
                ? depouiller(vote)
                : vote,
    };
}

function jouerEnArbitre(etat: EtatBac, coup: unknown): Tour<EtatBac> {
    const type = lireChamp(coup, 'type');
    if (etat.phase === 'ecriture' && type === 'temps') {
        return { etat: cloturer(etat) };
    }
    if (etat.phase === 'vote' && type === 'depouiller') {
        return { etat: depouiller(etat) };
    }
    if (etat.phase === 'jugement' && type === 'verdicts') {
        const verdicts = lireChamp(coup, 'verdicts');
        return {
            etat:
                typeof verdicts === 'object' && verdicts !== null
                    ? conclure(etat, verdicts as Record<string, boolean>)
                    : { ...etat, phase: 'vote', refus: {} },
        };
    }
    return { erreur: 'coup_invalide' };
}

function jouer(
    etat: EtatBac,
    joueur: string,
    coup: unknown,
    alea: Alea,
): Tour<EtatBac> {
    if (etat.phase === 'fini') {
        return { erreur: 'partie_terminee' };
    }
    if (etat.phase === 'resultats') {
        if (!etat.ordre.includes(joueur)) {
            return { erreur: 'pas_ton_tour' };
        }
        if (lireChamp(coup, 'type') === 'contester') {
            return contester(etat, joueur, coup);
        }
        if (lireChamp(coup, 'type') !== 'suite') {
            return { erreur: 'coup_invalide' };
        }
        return {
            etat:
                etat.manche === (etat.regles.manches as number)
                    ? { ...etat, phase: 'fini' }
                    : nouvelleManche(etat, alea),
        };
    }
    if (joueur === ARBITRE) {
        return jouerEnArbitre(etat, coup);
    }
    if (!attendus(etat).includes(joueur)) {
        return { erreur: 'pas_ton_tour' };
    }
    return etat.phase === 'ecriture'
        ? ecrire(etat, joueur, coup)
        : voter(etat, joueur, coup);
}

function attendus(etat: EtatBac): string[] {
    if (etat.phase === 'ecriture') {
        return etat.ordre.filter((joueur) => !etat.prets.includes(joueur));
    }
    if (etat.phase === 'vote') {
        return etat.ordre.filter((joueur) => !(joueur in etat.refus));
    }
    return etat.phase === 'resultats' ? etat.ordre : [];
}

function echeance(etat: EtatBac): Echeance | null {
    const delais = {
        ecriture: [etat.regles.duree as number, 'temps'],
        vote: [DELAI_VOTE_BAC_MS, 'depouiller'],
    } as const;
    if (etat.phase !== 'ecriture' && etat.phase !== 'vote') {
        return null;
    }
    const [delaiMs, type] = delais[etat.phase];
    return {
        cle: `${etat.phase}-${String(etat.manche)}`,
        delaiMs,
        joueur: ARBITRE,
        coup: { type },
    };
}

function arbitrage(etat: EtatBac): DemandeArbitrage | null {
    if (etat.phase !== 'jugement') {
        return null;
    }
    return {
        cle: `manche-${String(etat.manche)}`,
        severe: true,
        questions: aArbitrer(etat).map(({ id, joueur, rang }) => ({
            id,
            categorie: etat.categories[rang] as string,
            lettre: etat.lettre,
            reponse: reponsesDe(etat, joueur)[rang] as string,
        })),
    };
}

export const ptitBac = definirJeu<EtatBac>({
    id: 'ptit-bac',
    nom: 'Le P’tit Bac',
    joueursMin: 2,
    joueursMax: 8,
    options: REGLAGES,
    prereglages: PREREGLAGES,
    creer: (joueurs, alea, reglages = lireReglages(REGLAGES, null)) =>
        nouvelleManche(
            {
                regles: reglages,
                ordre: joueurs,
                phase: 'ecriture',
                manche: 0,
                lettre: '',
                lettresVues: [],
                categories: [],
                categoriesVues: [],
                reponses: {},
                prets: [],
                verdicts: {},
                refus: {},
                contestations: {},
                points: Object.fromEntries(
                    joueurs.map((joueur) => [joueur, 0]),
                ),
                gains: {},
            },
            alea,
        ),
    jouer,
    attendus,
    classement: (etat) =>
        etat.phase === 'fini'
            ? [...etat.ordre].sort(
                  (a, b) =>
                      (etat.points[b] as number) - (etat.points[a] as number),
              )
            : null,
    vuePublique: (etat) => {
        const cache = etat.phase === 'ecriture';
        const juge = etat.phase === 'resultats' || etat.phase === 'fini';
        return {
            phase: etat.phase,
            manche: etat.manche,
            manches: etat.regles.manches as number,
            lettre: etat.lettre,
            seuil: seuilDeContestation(etat),
            categories: etat.categories,
            prets: etat.prets,
            votants: Object.keys(etat.refus),
            remplies: Object.fromEntries(
                etat.ordre.map((joueur) => [
                    joueur,
                    reponsesDe(etat, joueur).filter((texte) => texte !== '')
                        .length,
                ]),
            ),
            reponses: cache
                ? null
                : Object.fromEntries(
                      etat.ordre.map((joueur) => [
                          joueur,
                          reponsesDe(etat, joueur).map((texte, rang) => ({
                              id: idDeReponse(joueur, rang),
                              texte,
                              etat: juge
                                  ? etatDeReponse(etat, joueur, rang)
                                  : null,
                              aJuger: recevable(etat, joueur, rang),
                              contestee: recevable(etat, joueur, rang)
                                  ? contestataires(etat, joueur, rang)
                                  : [],
                          })),
                      ]),
                  ),
            points: etat.points,
            gains: etat.gains,
        };
    },
    vuePrivee: (etat, joueur) => ({ reponses: etat.reponses[joueur] ?? [] }),
    coupAutomatique: (etat) => {
        if (etat.phase === 'ecriture') {
            return { type: 'terminer' };
        }
        return etat.phase === 'vote' ? { type: 'voter', refus: [] } : null;
    },
    echeance,
    arbitrage,
    bilan: (etat) => bilanDePoints(etat.ordre, etat.points),
});
