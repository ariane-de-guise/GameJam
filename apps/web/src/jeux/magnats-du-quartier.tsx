import { useEffect, useState } from 'preact/hooks';
import type { Participant, PropsEcran, PropsManette } from '../temps-reel';
import { Bouton, Carte as Cadre } from '../ui';
import { COULEURS_JOUEURS, pseudoDe } from './commun';
import { finir } from '../typographie';

interface Evenement {
    type: string;
    joueur: string;
    autre?: string;
    case?: number;
    montant?: number;
    des?: number[];
    paquet?: 'chance' | 'caisse';
    carte?: number;
}

interface Proposition {
    a: string;
    donne: number[];
    recoit: number[];
    argent: number;
    sortiesDonnees: number;
    sortiesRecues: number;
}

interface Offre extends Proposition {
    de: string;
}

interface VuePublique {
    phase:
        'lancer' | 'achat' | 'encheres' | 'dette' | 'echange' | 'fin' | 'fini';
    tour: string;
    argent: Record<string, number>;
    positions: Record<string, number>;
    proprietaires: Record<string, string>;
    niveaux: Record<string, number>;
    hypotheques: number[];
    prison: string[];
    sorties: Record<string, number>;
    des: number[];
    enchere: {
        case: number;
        mise: number;
        meneur: string | null;
        tourDe: string;
    } | null;
    dette: { debiteur: string; montant: number } | null;
    offre: Offre | null;
    faillis: string[];
    exemptes: number[];
    aVendre: number[];
    journal: Evenement[];
}

interface VuePrivee {
    construire: number[];
    vendre: number[];
    hypothequer: number[];
    lever: number[];
}

interface Lieu {
    nom: string;
    court: string;
    groupe: number;
    prix: number;
    maison: number;
}

const lieu = (
    nom: string,
    court: string,
    prix = 0,
    groupe = -1,
    maison = 0,
): Lieu => ({ nom, court, groupe, prix, maison });

const LIEUX: Lieu[] = [
    lieu('Départ', 'Départ'),
    lieu('Ruelle Verte', 'Ruelle Verte', 60, 0, 50),
    lieu('Cagnotte', 'Cagnotte'),
    lieu('Rue du Dépanneur', 'Dépanneur', 60, 0, 50),
    lieu('Taxe municipale', 'Taxe 200'),
    lieu('Station du Sud', 'Station Sud', 200),
    lieu('Rue des Corneilles', 'Corneilles', 100, 1, 50),
    lieu('Coup du sort', 'Coup du sort'),
    lieu('Rue des Lilas', 'Lilas', 100, 1, 50),
    lieu('Avenue du Marché', 'Marché', 120, 1, 50),
    lieu('Prison', 'Prison'),
    lieu('Rue de la Fanfare', 'Fanfare', 140, 2, 100),
    lieu('Compagnie du câble', 'Câble', 150),
    lieu('Rue du Carrousel', 'Carrousel', 140, 2, 100),
    lieu('Place du Kiosque', 'Kiosque', 160, 2, 100),
    lieu('Station de l’Ouest', 'Station Ouest', 200),
    lieu('Rue des Brasseurs', 'Brasseurs', 180, 3, 100),
    lieu('Cagnotte', 'Cagnotte'),
    lieu('Rue du Quai', 'Quai', 180, 3, 100),
    lieu('Avenue des Forges', 'Forges', 200, 3, 100),
    lieu('Pique-nique', 'Pique-nique'),
    lieu('Rue des Ateliers', 'Ateliers', 220, 4, 150),
    lieu('Coup du sort', 'Coup du sort'),
    lieu('Rue du Théâtre', 'Théâtre', 220, 4, 150),
    lieu('Boulevard des Arts', 'Arts', 240, 4, 150),
    lieu('Station du Nord', 'Station Nord', 200),
    lieu('Rue des Jardins', 'Jardins', 260, 5, 150),
    lieu('Rue de la Fontaine', 'Fontaine', 260, 5, 150),
    lieu('Aqueduc', 'Aqueduc', 150),
    lieu('Place du Belvédère', 'Belvédère', 280, 5, 150),
    lieu('Au poste !', 'Au poste !'),
    lieu('Avenue des Érables', 'Érables', 300, 6, 200),
    lieu('Avenue du Parc', 'Parc', 300, 6, 200),
    lieu('Cagnotte', 'Cagnotte'),
    lieu('Boulevard du Fleuve', 'Fleuve', 320, 6, 200),
    lieu('Station de l’Est', 'Station Est', 200),
    lieu('Coup du sort', 'Coup du sort'),
    lieu('Allée des Manoirs', 'Manoirs', 350, 7, 200),
    lieu('Amende', 'Amende 100'),
    lieu('Côte du Sommet', 'Sommet', 400, 7, 200),
];

const COULEURS_GROUPES = [
    '#a9713f',
    '#8fd3f4',
    '#e58ac0',
    '#f2a14a',
    '#e5534b',
    '#f2d94a',
    '#4cae6b',
    '#5b7cf0',
];

const LAISSEZ_PASSER =
    'Laissez-passer : garde cette carte pour sortir de prison.';
const EN_PRISON = 'Tapage nocturne : va en prison, sans passer par le Départ.';

const CARTES: Record<'chance' | 'caisse', string[]> = {
    chance: [
        'Le salaire tombe plus tôt : file au Départ.',
        'Vernissage : rends-toi au Boulevard des Arts.',
        'La fanfare t’attend à la Rue de la Fanfare.',
        'Cours à la station suivante. Si elle a un propriétaire, paie-lui le double.',
        'Cours à la station suivante. Si elle a un propriétaire, paie-lui le double.',
        'Panne ! Va au service suivant. S’il a un propriétaire, paie-lui dix fois les dés.',
        'Ta vente de garage rapporte 50.',
        LAISSEZ_PASSER,
        'Tu as oublié tes clés : recule de trois cases.',
        EN_PRISON,
        'Rénovations : paie 25 par maison et 100 par hôtel.',
        'Contravention de stationnement : paie 15.',
        'Prends le métro à la Station du Sud.',
        'Promenade à la Côte du Sommet.',
        'Tu paies la tournée : donne 50 à chaque joueur.',
        'Ton placement rapporte 150.',
    ],
    caisse: [
        'Retourne au Départ.',
        'Erreur de la banque en ta faveur : reçois 200.',
        'Visite chez le dentiste : paie 50.',
        'Tu vends tes vieux vinyles : reçois 50.',
        LAISSEZ_PASSER,
        EN_PRISON,
        'Ton assurance arrive à échéance : reçois 100.',
        'Remboursement d’impôt : reçois 100.',
        'Tu trouves 20 dans un manteau d’hiver.',
        'Collecte de quartier : chaque joueur te donne 10.',
        'Héritage d’une grand-tante : reçois 100.',
        'Le garagiste a fini : paie 100.',
        'Frais de scolarité : paie 50.',
        'Tu gardes le chat du voisin : reçois 25.',
        'Trottoirs à refaire : paie 40 par maison et 115 par hôtel.',
        'Deuxième prix du concours de tartes : reçois 10.',
    ],
};

const lieuDe = (indice: number) => LIEUX[indice] as Lieu;
const nomDe = (indice: number) => lieuDe(indice).nom;
const couleurDe = (joueurs: Participant[], id: string) =>
    COULEURS_JOUEURS[
        joueurs.findIndex((joueur) => joueur.id === id) %
            COULEURS_JOUEURS.length
    ];

function emplacement(indice: number): { gridRow: number; gridColumn: number } {
    if (indice <= 10) {
        return { gridRow: 11, gridColumn: 11 - indice };
    }
    if (indice < 20) {
        return { gridRow: 21 - indice, gridColumn: 1 };
    }
    if (indice <= 30) {
        return { gridRow: 1, gridColumn: indice - 19 };
    }
    return { gridRow: indice - 29, gridColumn: 11 };
}

function dire(joueurs: Participant[], evenement: Evenement): string {
    const qui = pseudoDe(joueurs, evenement.joueur);
    const autre = pseudoDe(joueurs, evenement.autre ?? '');
    const montant = String(evenement.montant ?? 0);
    const ou = nomDe(evenement.case ?? 0);
    const phrases: Record<string, string> = {
        des: `${qui} lance ${(evenement.des ?? []).join(' et ')}.`,
        salaire: `${qui} touche son salaire de 200.`,
        prison: `${qui} va en prison.`,
        impot: `${qui} paie ${montant} à la ville.`,
        loyer: `${qui} paie ${montant} à ${autre} (${ou}).`,
        achat: `${qui} obtient ${ou} pour ${montant}.`,
        echange: `${qui} et ${autre} concluent un échange.`,
        faillite: `${qui} fait faillite.`,
        carte: `${qui} tire : ${CARTES[evenement.paquet ?? 'chance'][evenement.carte ?? 0] ?? ''}`,
    };
    return phrases[evenement.type] ?? '';
}

function recit(joueurs: Participant[], vue: VuePublique): string {
    const qui = pseudoDe(joueurs, vue.tour);
    if (vue.phase === 'fini') {
        const gagnant = joueurs.find(
            (joueur) => !vue.faillis.includes(joueur.id),
        );
        return `${gagnant?.pseudo ?? 'Quelqu’un'} possède tout le quartier !`;
    }
    if (vue.phase === 'encheres' && vue.enchere) {
        const meneur = vue.enchere.meneur
            ? `${String(vue.enchere.mise)} par ${pseudoDe(joueurs, vue.enchere.meneur)}`
            : 'aucune mise';
        const suite =
            vue.aVendre.length > 0
                ? ` (encore ${String(vue.aVendre.length)} ensuite)`
                : '';
        return `Enchères, ${nomDe(vue.enchere.case)}${suite} : ${meneur}. À ${pseudoDe(joueurs, vue.enchere.tourDe)} de parler`;
    }
    if (vue.phase === 'echange' && vue.offre) {
        return `${pseudoDe(joueurs, vue.offre.de)} propose un échange à ${pseudoDe(joueurs, vue.offre.a)}`;
    }
    if (vue.phase === 'dette' && vue.dette) {
        return `${pseudoDe(joueurs, vue.dette.debiteur)} doit trouver ${String(vue.dette.montant)}`;
    }
    if (vue.phase === 'achat') {
        return `${qui} peut acheter ${nomDe(vue.positions[vue.tour] ?? 0)}`;
    }
    if (vue.phase === 'fin') {
        return `${qui} termine son tour`;
    }
    return vue.prison.includes(vue.tour)
        ? `${qui} tente de sortir de prison`
        : `À ${qui} de lancer les dés`;
}

function Pastille({ couleur }: { couleur: string | undefined }) {
    return (
        <svg
            aria-hidden="true"
            viewBox="0 0 2 2"
            class="h-[0.95rem] w-[0.95rem]"
        >
            <circle
                cx="1"
                cy="1"
                r="0.85"
                fill={couleur}
                stroke="#0f2240"
                stroke-width="0.3"
            />
        </svg>
    );
}

function CaseDuPlateau({
    indice,
    joueurs,
    vue,
}: {
    indice: number;
    joueurs: Participant[];
    vue: VuePublique;
}) {
    const { court, groupe } = lieuDe(indice);
    const proprietaire = vue.proprietaires[String(indice)];
    const niveau = vue.niveaux[String(indice)] ?? 0;
    const pions = joueurs.filter(
        (joueur) =>
            vue.positions[joueur.id] === indice &&
            !vue.faillis.includes(joueur.id),
    );
    return (
        <div
            class="relative flex flex-col overflow-hidden border border-[#0f1830] bg-[#1c2740]"
            style={emplacement(indice)}
        >
            {groupe >= 0 && (
                <span
                    class="h-[0.5rem] shrink-0"
                    style={{ backgroundColor: COULEURS_GROUPES[groupe] }}
                />
            )}
            <span class="px-[0.1rem] text-center text-[0.56rem] leading-[1.1] font-semibold">
                {court}
            </span>
            {niveau > 0 && (
                <span class="text-center text-[0.6rem] leading-none text-[#6ee7c5]">
                    {niveau === 5 ? 'Hôtel' : '▪'.repeat(niveau)}
                </span>
            )}
            <span class="absolute inset-x-0 bottom-[0.35rem] flex flex-wrap justify-center">
                {pions.map((joueur) => (
                    <Pastille
                        key={joueur.id}
                        couleur={couleurDe(joueurs, joueur.id)}
                    />
                ))}
            </span>
            {proprietaire && (
                <span
                    class={`absolute inset-x-0 bottom-0 h-[0.3rem] ${vue.hypotheques.includes(indice) ? 'opacity-35' : ''}`}
                    style={{
                        backgroundColor: couleurDe(joueurs, proprietaire),
                    }}
                />
            )}
        </div>
    );
}

export function EcranMagnats({ salle }: PropsEcran) {
    const vue = salle.partie.publique as VuePublique;
    const { joueurs } = salle.partie;
    return (
        <div class="flex min-h-0 flex-1 items-start gap-5">
            <div
                class="grid shrink-0"
                style={{
                    gridTemplateColumns: 'repeat(11, 3.25rem)',
                    gridTemplateRows: 'repeat(11, 3.25rem)',
                }}
            >
                {LIEUX.map((_, indice) => (
                    <CaseDuPlateau
                        key={indice}
                        indice={indice}
                        joueurs={joueurs}
                        vue={vue}
                    />
                ))}
                <div
                    class="flex flex-col items-center justify-center gap-2 p-3 text-center"
                    style={{ gridRow: '2 / 11', gridColumn: '2 / 11' }}
                >
                    <p class="font-main text-3xl text-lien">
                        {recit(joueurs, vue)}
                    </p>
                    {(vue.des[0] ?? 0) > 0 && (
                        <p class="flex gap-2">
                            {vue.des.map((face, rang) => (
                                <span
                                    key={rang}
                                    class="flex h-[2.2rem] w-[2.2rem] items-center justify-center rounded-[0.4rem] bg-[#f4f1e8] text-2xl font-bold text-[#0f2240]"
                                >
                                    {face}
                                </span>
                            ))}
                        </p>
                    )}
                    <ul class="flex flex-col gap-1 text-base">
                        {vue.journal.slice(-4).map((evenement, rang) => (
                            <li key={rang}>{dire(joueurs, evenement)}</li>
                        ))}
                    </ul>
                </div>
            </div>
            <ul class="flex min-h-0 min-w-0 flex-1 flex-col gap-[0.6rem]">
                {joueurs.map((joueur) => {
                    const failli = vue.faillis.includes(joueur.id);
                    const possedes = LIEUX.map((lieuPossede, indice) => ({
                        lieuPossede,
                        indice,
                    })).filter(
                        ({ indice }) =>
                            vue.proprietaires[String(indice)] === joueur.id,
                    );
                    return (
                        <li
                            key={joueur.id}
                            class={`flex min-h-0 flex-col gap-[0.3rem] rounded-2xl border-2 bg-surface px-[0.9rem] py-[0.5rem] transition-colors duration-300 ${joueur.id === vue.tour ? 'border-lien' : 'border-brume'} ${failli ? 'opacity-40' : ''}`}
                        >
                            <div class="flex items-center gap-[0.6rem] text-2xl">
                                <Pastille
                                    couleur={couleurDe(joueurs, joueur.id)}
                                />
                                <span class="min-w-0 flex-1 truncate font-bold">
                                    {joueur.pseudo}
                                    {vue.prison.includes(joueur.id) && (
                                        <span class="text-lg font-normal text-ardoise">
                                            {' '}
                                            (en prison)
                                        </span>
                                    )}
                                    {failli && (
                                        <span class="text-lg font-normal text-ardoise">
                                            {' '}
                                            (ruiné)
                                        </span>
                                    )}
                                </span>
                                <span class="font-titre font-extrabold tabular-nums">
                                    {vue.argent[joueur.id] ?? 0} $
                                </span>
                            </div>
                            <ul class="flex flex-wrap gap-[0.25rem] overflow-hidden">
                                {possedes.length === 0 && !failli && (
                                    <li class="text-base text-ardoise">
                                        Aucun bien pour l’instant
                                    </li>
                                )}
                                {possedes.map(({ lieuPossede, indice }) => {
                                    const niveau =
                                        vue.niveaux[String(indice)] ?? 0;
                                    return (
                                        <li
                                            key={indice}
                                            class={`flex items-center gap-[0.3rem] rounded-full border border-brume px-[0.45rem] text-sm ${vue.hypotheques.includes(indice) ? 'opacity-40' : ''}`}
                                        >
                                            <span
                                                class="h-[0.6rem] w-[0.6rem] rounded-full"
                                                style={{
                                                    backgroundColor:
                                                        COULEURS_GROUPES[
                                                            lieuPossede.groupe
                                                        ] ?? '#c8ccd4',
                                                }}
                                            />
                                            {lieuPossede.court}
                                            {niveau > 0 && (
                                                <span class="text-[#6ee7c5]">
                                                    {niveau === 5
                                                        ? 'H'
                                                        : '▪'.repeat(niveau)}
                                                </span>
                                            )}
                                        </li>
                                    );
                                })}
                            </ul>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}

function Bien({
    indice,
    vue,
    choisi,
    serre = false,
    surClic,
}: {
    indice: number;
    vue: VuePublique;
    choisi?: boolean;
    serre?: boolean;
    surClic?: () => void;
}) {
    const { nom, groupe } = lieuDe(indice);
    const niveau = vue.niveaux[String(indice)] ?? 0;
    const detail = [
        niveau === 5 ? 'hôtel' : '',
        niveau > 0 && niveau < 5
            ? `${String(niveau)} maison${niveau > 1 ? 's' : ''}`
            : '',
        vue.hypotheques.includes(indice) ? 'hypothéqué' : '',
    ]
        .filter(Boolean)
        .join(', ');
    if (serre) {
        const marque = [
            niveau === 5 ? 'H' : '',
            niveau > 0 && niveau < 5 ? `${String(niveau)}m` : '',
            vue.hypotheques.includes(indice) ? 'hyp.' : '',
        ]
            .filter(Boolean)
            .join(' ');
        return (
            <button
                type="button"
                disabled={!surClic}
                aria-pressed={choisi}
                aria-label={detail ? `${nom} (${detail})` : nom}
                onClick={surClic}
                class={`flex min-h-8 min-w-0 items-center gap-1 rounded-md border-2 px-1 text-left text-xs leading-tight ${choisi ? 'border-bleu bg-bleu text-white' : 'border-encre bg-surface text-encre'}`}
            >
                <span
                    class="h-3 w-3 shrink-0 rounded-sm border border-encre"
                    style={{
                        backgroundColor: COULEURS_GROUPES[groupe] ?? '#c8ccd4',
                    }}
                />
                <span class="min-w-0 flex-1 truncate font-semibold">
                    {nom.replace(
                        /^(Rue|Avenue|Boulevard|Place|Côte|Chemin|Station) (de la |de l’|des |du |de |d’)?/,
                        '',
                    )}
                </span>
                {marque && <span class="shrink-0 opacity-70">{marque}</span>}
            </button>
        );
    }
    return (
        <button
            type="button"
            disabled={!surClic}
            aria-pressed={choisi}
            onClick={surClic}
            class={`flex min-h-9 items-center gap-2 rounded-lg border-2 px-2 text-left text-sm ${choisi ? 'border-bleu bg-bleu text-white' : 'border-encre bg-surface text-encre'}`}
        >
            <span
                class="h-4 w-4 shrink-0 rounded-sm border border-encre"
                style={{
                    backgroundColor: COULEURS_GROUPES[groupe] ?? '#c8ccd4',
                }}
            />
            <span class="font-semibold">{nom}</span>
            {detail && <span class="opacity-70">({detail})</span>}
        </button>
    );
}

function Compteur({
    texte,
    valeur,
    maximum,
    surChangement,
}: {
    texte: string;
    valeur: number;
    maximum: number;
    surChangement: (valeur: number) => void;
}) {
    const classes =
        'min-h-9 w-11 rounded-lg border-2 border-encre bg-surface text-sm font-semibold text-encre disabled:opacity-50';
    return (
        <div class="flex items-center gap-2 text-sm">
            <span class="min-w-0 flex-1">
                {texte} : <span class="font-bold">{valeur}</span>
            </span>
            <button
                type="button"
                aria-label={`${texte} : un de moins`}
                disabled={valeur === 0}
                onClick={() => {
                    surChangement(valeur - 1);
                }}
                class={classes}
            >
                −
            </button>
            <button
                type="button"
                aria-label={`${texte} : un de plus`}
                disabled={valeur >= maximum}
                onClick={() => {
                    surChangement(valeur + 1);
                }}
                class={classes}
            >
                +
            </button>
        </div>
    );
}

function Echange({
    joueurs,
    vue,
    moi,
    surEnvoi,
    surAnnulation,
}: {
    joueurs: Participant[];
    vue: VuePublique;
    moi: string;
    surEnvoi: (proposition: Proposition) => void;
    surAnnulation: () => void;
}) {
    const autres = joueurs.filter(
        (joueur) => joueur.id !== moi && !vue.faillis.includes(joueur.id),
    );
    const [a, setA] = useState(autres[0]?.id ?? '');
    const [donne, setDonne] = useState<number[]>([]);
    const [recoit, setRecoit] = useState<number[]>([]);
    const [argent, setArgent] = useState(0);
    const [sortiesDonnees, setSortiesDonnees] = useState(0);
    const [sortiesRecues, setSortiesRecues] = useState(0);
    const [etape, setEtape] = useState(0);
    const mesSorties = vue.sorties[moi] ?? 0;
    const sesSorties = vue.sorties[a] ?? 0;
    const biensDe = (id: string) =>
        LIEUX.map((_, indice) => indice).filter(
            (indice) => vue.proprietaires[String(indice)] === id,
        );
    const basculer = (liste: number[], indice: number) =>
        liste.includes(indice)
            ? liste.filter((autre) => autre !== indice)
            : [...liste, indice];
    const borne = (valeur: number) =>
        Math.max(-(vue.argent[a] ?? 0), Math.min(vue.argent[moi] ?? 0, valeur));
    const grille = (indices: number[]) =>
        `grid gap-1 ${indices.length > 14 ? 'grid-cols-3' : 'grid-cols-2'}`;
    const miens = biensDe(moi);
    const siens = biensDe(a);
    return (
        <div class="flex flex-col gap-2">
            <p class="leading-tight font-semibold">
                Échange · étape {etape + 1} de 3
            </p>
            {etape === 0 && (
                <>
                    <p class="text-xs text-ardoise">Avec qui ?</p>
                    <div class="flex flex-wrap gap-1">
                        {autres.map((joueur) => (
                            <button
                                key={joueur.id}
                                type="button"
                                aria-pressed={joueur.id === a}
                                onClick={() => {
                                    setA(joueur.id);
                                    setRecoit([]);
                                    setArgent(0);
                                    setSortiesRecues(0);
                                }}
                                class={`min-h-9 rounded-lg border-2 border-encre px-3 text-sm font-semibold ${joueur.id === a ? 'bg-bleu text-white' : 'bg-surface text-encre'}`}
                            >
                                {joueur.pseudo}
                            </button>
                        ))}
                    </div>
                    <p class="text-xs text-ardoise">
                        Tu donnes{miens.length === 0 && ' : aucun bien'}
                    </p>
                    <div class={grille(miens)}>
                        {miens.map((indice) => (
                            <Bien
                                key={indice}
                                indice={indice}
                                vue={vue}
                                serre
                                choisi={donne.includes(indice)}
                                surClic={() => {
                                    setDonne(basculer(donne, indice));
                                }}
                            />
                        ))}
                    </div>
                    {mesSorties > 0 && (
                        <Compteur
                            texte="Laissez-passer donnés"
                            valeur={sortiesDonnees}
                            maximum={mesSorties}
                            surChangement={setSortiesDonnees}
                        />
                    )}
                </>
            )}
            {etape === 1 && (
                <>
                    <p class="text-xs text-ardoise">
                        Tu reçois de {pseudoDe(joueurs, a)}
                        {siens.length === 0 && ' : aucun bien'}
                    </p>
                    <div class={grille(siens)}>
                        {siens.map((indice) => (
                            <Bien
                                key={indice}
                                indice={indice}
                                vue={vue}
                                serre
                                choisi={recoit.includes(indice)}
                                surClic={() => {
                                    setRecoit(basculer(recoit, indice));
                                }}
                            />
                        ))}
                    </div>
                    {sesSorties > 0 && (
                        <Compteur
                            texte="Laissez-passer reçus"
                            valeur={sortiesRecues}
                            maximum={sesSorties}
                            surChangement={setSortiesRecues}
                        />
                    )}
                </>
            )}
            {etape === 2 && (
                <>
                    <p class="text-sm leading-tight">
                        Tu donnes {donne.length} bien
                        {donne.length > 1 ? 's' : ''}, tu reçois {recoit.length}{' '}
                        bien{recoit.length > 1 ? 's' : ''} de{' '}
                        {pseudoDe(joueurs, a)}.
                    </p>
                    <p class="text-sm font-semibold">
                        {argent === 0 && 'Sans argent'}
                        {argent > 0 && `Tu ajoutes ${String(argent)}`}
                        {argent < 0 && `Tu demandes ${String(-argent)}`}
                    </p>
                    <div class="grid grid-cols-4 gap-1">
                        {[-100, -10, 10, 100].map((pas) => (
                            <button
                                key={pas}
                                type="button"
                                onClick={() => {
                                    setArgent(borne(argent + pas));
                                }}
                                class="min-h-10 rounded-lg border-2 border-encre bg-surface text-sm font-semibold text-encre"
                            >
                                {pas > 0 ? `+${String(pas)}` : String(pas)}
                            </button>
                        ))}
                    </div>
                </>
            )}
            <div class="grid grid-cols-2 gap-2 [&_button]:w-full">
                <Bouton
                    variante="discret"
                    surClic={() => {
                        if (etape === 0) {
                            surAnnulation();
                        } else {
                            setEtape(etape - 1);
                        }
                    }}
                >
                    {etape === 0 ? 'Annuler' : 'Retour'}
                </Bouton>
                {etape < 2 ? (
                    <Bouton
                        surClic={() => {
                            setEtape(etape + 1);
                        }}
                    >
                        Suivant
                    </Bouton>
                ) : (
                    <Bouton
                        desactive={
                            donne.length +
                                recoit.length +
                                sortiesDonnees +
                                sortiesRecues ===
                            0
                        }
                        surClic={() => {
                            surEnvoi({
                                a,
                                donne,
                                recoit,
                                argent,
                                sortiesDonnees: Math.min(
                                    sortiesDonnees,
                                    mesSorties,
                                ),
                                sortiesRecues: Math.min(
                                    sortiesRecues,
                                    sesSorties,
                                ),
                            });
                        }}
                    >
                        Proposer
                    </Bouton>
                )}
            </div>
        </div>
    );
}

export function ManetteMagnats({ salle, moi, envoyer }: PropsManette) {
    const vue = salle.partie.publique as VuePublique;
    const prive = salle.partie.privee as VuePrivee;
    const { joueurs } = salle.partie;
    const [echange, setEchange] = useState(false);
    const [abandon, setAbandon] = useState(false);
    const [onglet, setOnglet] = useState<'jeu' | 'biens' | 'journal'>('jeu');
    const [bien, setBien] = useState<number | null>(null);
    const id = moi.id ?? '';
    const { phase, tour } = vue;
    useEffect(() => {
        setEchange(false);
        setAbandon(false);
    }, [phase, tour]);

    const coup = (contenu: object) => {
        envoyer({ type: 'coup', coup: contenu });
    };
    const monTour = tour === id;
    const argent = vue.argent[id] ?? 0;
    const ici = vue.positions[id] ?? 0;
    const mesBiens = LIEUX.map((_, indice) => indice).filter(
        (indice) => vue.proprietaires[String(indice)] === id,
    );
    const enchere = phase === 'encheres' ? vue.enchere : null;
    const offre = phase === 'echange' ? vue.offre : null;
    const dette =
        phase === 'dette' && vue.dette?.debiteur === id ? vue.dette : null;
    const enJeu = joueurs.filter((joueur) => !vue.faillis.includes(joueur.id));
    const peutProposer =
        (phase === 'lancer' ||
            phase === 'fin' ||
            phase === 'achat' ||
            (phase === 'dette' && vue.dette?.debiteur === id)) &&
        enJeu.length > 1 &&
        enJeu.some((joueur) => joueur.id === id);
    const maisonsLibres =
        32 -
        Object.values(vue.niveaux).reduce(
            (somme, niveau) => somme + (niveau % 5),
            0,
        );
    const gainDeVente = (indice: number) => {
        const { groupe, maison } = lieuDe(indice);
        const niveauDe = (autre: number) => vue.niveaux[String(autre)] ?? 0;
        if (niveauDe(indice) < 5 || maisonsLibres >= 4) {
            return maison / 2;
        }
        const hotels = LIEUX.filter(
            (autre, rang) => autre.groupe === groupe && niveauDe(rang) === 5,
        ).length;
        return ((5 * hotels - maisonsLibres) * maison) / 2;
    };
    const donDe = (indices: number[], sorties: number, somme: number) =>
        [
            ...indices.map(nomDe),
            ...(sorties > 0 ? [`${String(sorties)} laissez-passer`] : []),
            ...(somme > 0 ? [String(somme)] : []),
        ].join(', ') || 'rien';

    const sollicite =
        (monTour && phase !== 'dette') ||
        enchere?.tourDe === id ||
        offre?.a === id ||
        dette !== null;
    useEffect(() => {
        if (sollicite) {
            setOnglet('jeu');
        }
    }, [sollicite, phase, tour, enchere?.tourDe]);
    const actionsDe = (indice: number) => {
        const { prix, maison } = lieuDe(indice);
        return [
            { type: 'construire', texte: `Bâtir (−${String(maison)})` },
            {
                type: 'vendre',
                texte:
                    gainDeVente(indice) === maison / 2
                        ? `Démolir (+${String(maison / 2)})`
                        : `Vendre l’hôtel (+${String(gainDeVente(indice))})`,
            },
            {
                type: 'hypothequer',
                texte: `Hypothéquer (+${String(prix / 2)})`,
            },
            {
                type: 'lever',
                texte: `Racheter (−${String(Math.round(prix * (vue.exemptes.includes(indice) ? 0.5 : 0.55)))})`,
            },
        ].filter(({ type }) => prive[type as keyof VuePrivee].includes(indice));
    };
    const choisi = bien !== null && mesBiens.includes(bien) ? bien : null;

    if (echange && peutProposer) {
        return (
            <Cadre>
                <Echange
                    joueurs={joueurs}
                    vue={vue}
                    moi={id}
                    surAnnulation={() => {
                        setEchange(false);
                    }}
                    surEnvoi={(proposition) => {
                        coup({ type: 'proposer', ...proposition });
                    }}
                />
            </Cadre>
        );
    }

    return (
        <Cadre>
            <div class="grid grid-cols-3 gap-1" role="tablist">
                {(
                    [
                        ['jeu', 'Jeu'],
                        ['biens', `Biens (${String(mesBiens.length)})`],
                        ['journal', 'Journal'],
                    ] as const
                ).map(([cle, titre]) => (
                    <button
                        key={cle}
                        type="button"
                        role="tab"
                        aria-selected={onglet === cle}
                        class={`min-h-9 rounded-lg border-2 border-encre text-sm font-semibold ${onglet === cle ? 'bg-encre text-white' : 'bg-surface text-encre'}`}
                        onClick={() => {
                            setOnglet(cle);
                        }}
                    >
                        {titre}
                    </button>
                ))}
            </div>
            <p class="text-sm leading-tight">
                Tu as <span class="font-bold">{argent}</span> ·{' '}
                <span class="font-bold">{nomDe(ici)}</span>
                {vue.prison.includes(id) && ', en prison'}
                {(vue.sorties[id] ?? 0) > 0 &&
                    ` · laissez-passer : ${String(vue.sorties[id])}`}
            </p>
            {onglet === 'journal' && (
                <ul class="flex flex-col gap-1 text-sm leading-tight">
                    {vue.journal.slice(-8).map((evenement, rang) => (
                        <li key={rang}>{dire(joueurs, evenement)}</li>
                    ))}
                </ul>
            )}
            {onglet === 'biens' && (
                <>
                    {mesBiens.length === 0 ? (
                        <p class="text-sm text-ardoise">
                            Tu ne possèdes encore aucun bien.
                        </p>
                    ) : (
                        <div
                            class={`grid gap-1 ${mesBiens.length > 14 ? 'grid-cols-3' : 'grid-cols-2'}`}
                        >
                            {mesBiens.map((indice) => (
                                <Bien
                                    key={indice}
                                    indice={indice}
                                    vue={vue}
                                    serre
                                    choisi={indice === choisi}
                                    surClic={() => {
                                        setBien(
                                            indice === choisi ? null : indice,
                                        );
                                    }}
                                />
                            ))}
                        </div>
                    )}
                    {choisi !== null && (
                        <div class="flex flex-col gap-1">
                            <p class="text-sm leading-tight font-semibold">
                                {nomDe(choisi)}
                            </p>
                            {actionsDe(choisi).length === 0 ? (
                                <p class="text-xs text-ardoise">
                                    Rien à faire sur ce bien pour l’instant.
                                </p>
                            ) : (
                                <div class="grid grid-cols-2 gap-1">
                                    {actionsDe(choisi).map(
                                        ({ type, texte }) => (
                                            <button
                                                key={type}
                                                type="button"
                                                onClick={() => {
                                                    coup({
                                                        type,
                                                        case: choisi,
                                                    });
                                                }}
                                                class="min-h-10 rounded-lg border-2 border-encre bg-surface px-1 text-xs font-semibold text-encre"
                                            >
                                                {texte}
                                            </button>
                                        ),
                                    )}
                                </div>
                            )}
                        </div>
                    )}
                    {mesBiens.length > 0 && choisi === null && (
                        <p class="text-xs text-ardoise">
                            Touche un bien pour bâtir, démolir, hypothéquer ou
                            racheter.
                        </p>
                    )}
                </>
            )}
            {onglet === 'jeu' && (
                <>
                    <p class="leading-tight font-semibold">
                        {vue.faillis.includes(id)
                            ? 'Tu as fait faillite : la partie continue sans toi.'
                            : finir(recit(joueurs, vue))}
                    </p>
                    {monTour && phase === 'lancer' && !echange && (
                        <div class="flex flex-col gap-2">
                            <Bouton
                                surClic={() => {
                                    coup({ type: 'lancer' });
                                }}
                            >
                                Lancer les dés
                            </Bouton>
                            {vue.prison.includes(id) && (
                                <Bouton
                                    variante="discret"
                                    desactive={argent < 50}
                                    surClic={() => {
                                        coup({ type: 'caution' });
                                    }}
                                >
                                    Payer la caution de 50
                                </Bouton>
                            )}
                            {vue.prison.includes(id) &&
                                (vue.sorties[id] ?? 0) > 0 && (
                                    <Bouton
                                        variante="discret"
                                        surClic={() => {
                                            coup({ type: 'sortie' });
                                        }}
                                    >
                                        Utiliser un laissez-passer
                                    </Bouton>
                                )}
                        </div>
                    )}
                    {monTour && phase === 'achat' && !echange && (
                        <div class="flex flex-col gap-2">
                            <Bouton
                                desactive={argent < lieuDe(ici).prix}
                                surClic={() => {
                                    coup({ type: 'acheter' });
                                }}
                            >
                                Acheter pour {lieuDe(ici).prix}
                            </Bouton>
                            <Bouton
                                variante="discret"
                                surClic={() => {
                                    coup({ type: 'encherir' });
                                }}
                            >
                                Mettre aux enchères
                            </Bouton>
                        </div>
                    )}
                    {enchere?.tourDe === id && (
                        <div class="flex flex-col gap-2">
                            <div class="flex flex-wrap gap-1">
                                {[1, 10, 50, 100].map((pas) => (
                                    <button
                                        key={pas}
                                        type="button"
                                        disabled={enchere.mise + pas > argent}
                                        onClick={() => {
                                            coup({
                                                type: 'miser',
                                                montant: enchere.mise + pas,
                                            });
                                        }}
                                        class="min-h-11 flex-1 rounded-lg border-2 border-encre bg-bleu px-2 font-semibold text-white disabled:opacity-50"
                                    >
                                        {enchere.mise + pas}
                                    </button>
                                ))}
                            </div>
                            <Bouton
                                variante="discret"
                                surClic={() => {
                                    coup({ type: 'passer' });
                                }}
                            >
                                Passer
                            </Bouton>
                        </div>
                    )}
                    {offre && (
                        <div class="flex flex-col gap-2 text-sm">
                            <p>
                                {pseudoDe(joueurs, offre.de)} donne :{' '}
                                {donDe(
                                    offre.donne,
                                    offre.sortiesDonnees,
                                    offre.argent,
                                )}
                                .
                            </p>
                            <p>
                                {pseudoDe(joueurs, offre.a)} donne :{' '}
                                {donDe(
                                    offre.recoit,
                                    offre.sortiesRecues,
                                    -offre.argent,
                                )}
                                .
                            </p>
                            {offre.a === id && (
                                <div class="flex gap-2">
                                    <Bouton
                                        variante="discret"
                                        surClic={() => {
                                            coup({ type: 'refuser' });
                                        }}
                                    >
                                        Refuser
                                    </Bouton>
                                    <Bouton
                                        surClic={() => {
                                            coup({ type: 'accepter' });
                                        }}
                                    >
                                        Accepter
                                    </Bouton>
                                </div>
                            )}
                        </div>
                    )}
                    {dette && (
                        <div class="flex flex-col gap-2">
                            <p class="text-sm">
                                Pour payer : onglet Biens, puis vends ou
                                hypothèque.
                            </p>
                            <Bouton
                                desactive={argent < dette.montant}
                                surClic={() => {
                                    coup({ type: 'payer' });
                                }}
                            >
                                Payer {dette.montant}
                            </Bouton>
                            <Bouton
                                variante="discret"
                                surClic={() => {
                                    if (abandon) {
                                        coup({ type: 'faillite' });
                                    }
                                    setAbandon(true);
                                }}
                            >
                                {abandon
                                    ? 'Confirmer la faillite'
                                    : 'Déclarer faillite'}
                            </Bouton>
                        </div>
                    )}
                    {monTour && phase === 'fin' && !echange && (
                        <Bouton
                            surClic={() => {
                                coup({ type: 'finir' });
                            }}
                        >
                            Finir mon tour
                        </Bouton>
                    )}
                    {peutProposer && (
                        <Bouton
                            variante="discret"
                            surClic={() => {
                                setEchange(true);
                            }}
                        >
                            Proposer un échange
                        </Bouton>
                    )}
                    <p class="truncate text-sm text-ardoise">
                        {vue.journal
                            .slice(-1)
                            .map((evenement) => dire(joueurs, evenement))
                            .join('')}
                    </p>
                </>
            )}
        </Cadre>
    );
}
