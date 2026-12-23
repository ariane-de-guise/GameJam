import { useEffect, useState } from 'preact/hooks';
import type { Participant, PropsEcran, PropsManette } from '../temps-reel';
import { Bouton, Carte as Cadre } from '../ui';
import { COULEURS_JOUEURS, pseudoDe } from './commun';
import { compter, finir } from '../typographie';

const RESSOURCES = ['bois', 'argile', 'laine', 'ble', 'minerai'] as const;
type Ressource = (typeof RESSOURCES)[number];
type Main = Record<Ressource, number>;
type Progres = 'chevalier' | 'point' | 'routes' | 'invention' | 'monopole';
type Genre = 'sommet' | 'arete' | 'hex';

interface Termes {
    donne: Main;
    recoit: Main;
}

type Reponse = 'accepte' | 'refuse' | Termes;

interface Evenement {
    type: string;
    joueur: string;
    autre?: string;
    des?: number[];
    quoi?: string;
    montant?: number;
}

interface VuePublique {
    hexes: { x: number; y: number; terrain: string; numero: number }[];
    sommets: { x: number; y: number }[];
    aretes: [number, number][];
    ports: { arete: number; type: string }[];
    voleur: number;
    batiments: Record<string, string>;
    villes: number[];
    routes: Record<string, string>;
    pioche: number;
    joueurs: Record<
        string,
        {
            ressources: number;
            cartes: number;
            chevaliers: number;
            route: number;
            points: number;
        }
    >;
    armee: string | null;
    routeLongue: string | null;
    tour: string;
    phase:
        | 'fondation'
        | 'lancer'
        | 'defausse'
        | 'voleur'
        | 'vol'
        | 'actions'
        | 'echange'
        | 'fini';
    des: number[];
    pose: boolean;
    aDefausser: Record<string, number>;
    victimes: string[];
    routesGratuites: number;
    offre: (Termes & { reponses: Record<string, Reponse> }) | null;
    journal: Evenement[];
    gagnant: string | null;
}

interface VuePrivee {
    main: Main;
    cartes: Progres[];
    nouvelles: Progres[];
    carteJouee: boolean;
    points: number;
    taux: Main;
    coups: { routes: number[]; colonies: number[]; villes: number[] };
}

const NOMS: Record<Ressource, string> = {
    bois: 'Bois',
    argile: 'Argile',
    laine: 'Laine',
    ble: 'Blé',
    minerai: 'Minerai',
};
const COULEURS: Record<string, string> = {
    bois: '#2f7d4f',
    argile: '#c4673a',
    laine: '#9bd36b',
    ble: '#e8c547',
    minerai: '#8a93a6',
    desert: '#d9c9a3',
    tout: '#f4f1e8',
};
const PROGRES: Record<Progres, string> = {
    chevalier: 'Garde-côte',
    point: 'Merveille (1 point)',
    routes: 'Chantier (2 routes)',
    invention: 'Trouvaille (2 ressources)',
    monopole: 'Monopole',
};
const COINS = [
    [0, -2],
    [1, -1],
    [1, 1],
    [0, 2],
    [-1, 1],
    [-1, -1],
] as const;
const VIDE: Main = { bois: 0, argile: 0, laine: 0, ble: 0, minerai: 0 };

const px = (x: number) => x * 0.866;
const py = (y: number) => y * 0.5;
const total = (main: Main) =>
    RESSOURCES.reduce((somme, ressource) => somme + main[ressource], 0);
const couleurDe = (joueurs: Participant[], id: string | undefined) =>
    COULEURS_JOUEURS[
        joueurs.findIndex((joueur) => joueur.id === id) %
            COULEURS_JOUEURS.length
    ];
const enToutesLettres = (main: Main) =>
    RESSOURCES.filter((ressource) => main[ressource] > 0)
        .map(
            (ressource) =>
                `${String(main[ressource])} ${NOMS[ressource].toLowerCase()}`,
        )
        .join(', ');

function dire(joueurs: Participant[], evenement: Evenement): string {
    const qui = pseudoDe(joueurs, evenement.joueur);
    const autre = pseudoDe(joueurs, evenement.autre ?? '');
    const phrases: Record<string, string> = {
        des: `${qui} lance ${(evenement.des ?? []).join(' et ')}.`,
        vol: `Le goéland de ${qui} chipe une carte à ${autre}.`,
        construit: `${qui} bâtit une ${evenement.quoi ?? ''}.`,
        carte: `${qui} joue ${PROGRES[(evenement.quoi ?? 'chevalier') as Progres]}.`,
        achat: `${qui} achète une carte de progrès.`,
        echange:
            evenement.autre === 'banque'
                ? `${qui} échange avec la banque.`
                : `${qui} et ${autre} échangent.`,
        defausse: `${qui} défausse ${compter(evenement.montant ?? 0, 'carte')}.`,
    };
    return phrases[evenement.type] ?? '';
}

function recit(joueurs: Participant[], vue: VuePublique): string {
    const qui = pseudoDe(joueurs, vue.tour);
    if (vue.phase === 'defausse') {
        const noms = Object.keys(vue.aDefausser).map((id) =>
            pseudoDe(joueurs, id),
        );
        return `Le goéland arrive ! ${noms.join(', ')} : défaussez la moitié de vos cartes`;
    }
    if (vue.phase === 'fondation') {
        return vue.pose
            ? `${qui} trace une route depuis sa colonie`
            : `${qui} fonde une colonie`;
    }
    const recits = {
        fini: `${pseudoDe(joueurs, vue.gagnant ?? '')} règne sur le havre !`,
        lancer: `À ${qui} de lancer les dés`,
        voleur: `${qui} déplace le goéland`,
        vol: `${qui} choisit à qui chiper une carte`,
        echange: `${qui} propose un échange`,
        actions:
            vue.routesGratuites > 0
                ? `${qui} trace ses routes offertes`
                : `${qui} bâtit et commerce`,
    };
    return recits[vue.phase];
}

function Plateau({
    vue,
    joueurs,
    sommets = [],
    aretes = [],
    hexes = false,
    surCible,
    classe,
}: {
    vue: VuePublique;
    joueurs: Participant[];
    sommets?: number[];
    aretes?: number[];
    hexes?: boolean;
    surCible?: (genre: Genre, rang: number) => void;
    classe: string;
}) {
    const point = (rang: number) => {
        const sommet = vue.sommets[rang] ?? { x: 0, y: 0 };
        return { x: px(sommet.x), y: py(sommet.y) };
    };
    const bouts = (rang: number, retrait = 0.16) => {
        const [a, b] = (vue.aretes[rang] ?? [0, 0]).map(point) as [
            { x: number; y: number },
            { x: number; y: number },
        ];
        return {
            x1: a.x + (b.x - a.x) * retrait,
            y1: a.y + (b.y - a.y) * retrait,
            x2: b.x + (a.x - b.x) * retrait,
            y2: b.y + (a.y - b.y) * retrait,
        };
    };
    return (
        <svg viewBox="-5.3 -4.9 10.6 9.8" class={classe} role="img">
            <title>Le plateau de Havre</title>
            {vue.ports.map((port) => {
                const ligne = bouts(port.arete, 0);
                const x = ((ligne.x1 + ligne.x2) / 2) * 1.17;
                const y = ((ligne.y1 + ligne.y2) / 2) * 1.17;
                return (
                    <g key={port.arete}>
                        <path
                            d={`M${String(ligne.x1)} ${String(ligne.y1)} L${String(x)} ${String(y)} L${String(ligne.x2)} ${String(ligne.y2)}`}
                            fill="none"
                            stroke="#9fb4d8"
                            stroke-width="0.05"
                        />
                        <circle
                            cx={x}
                            cy={y}
                            r="0.3"
                            fill={COULEURS[port.type]}
                            stroke="#0f2240"
                            stroke-width="0.05"
                        />
                        <text
                            x={x}
                            y={y + 0.08}
                            text-anchor="middle"
                            font-size="0.24"
                            font-weight="700"
                            fill="#0f2240"
                        >
                            {port.type === 'tout' ? '3:1' : '2:1'}
                        </text>
                    </g>
                );
            })}
            {vue.hexes.map((hex, rang) => {
                const contour = COINS.map(
                    ([dx, dy]) =>
                        `${String(px(hex.x + dx))},${String(py(hex.y + dy))}`,
                ).join(' ');
                const cliquable = hexes && rang !== vue.voleur;
                return (
                    <g key={rang}>
                        <polygon
                            points={contour}
                            fill={COULEURS[hex.terrain]}
                            stroke="#0f2240"
                            stroke-width="0.07"
                        />
                        {hex.numero > 0 && (
                            <circle
                                cx={px(hex.x)}
                                cy={py(hex.y)}
                                r="0.34"
                                fill="#f4f1e8"
                                stroke="#0f2240"
                                stroke-width="0.04"
                            />
                        )}
                        {hex.numero > 0 && (
                            <text
                                x={px(hex.x)}
                                y={py(hex.y) + 0.13}
                                text-anchor="middle"
                                font-size="0.38"
                                font-weight="700"
                                fill={
                                    hex.numero === 6 || hex.numero === 8
                                        ? '#c0392b'
                                        : '#0f2240'
                                }
                            >
                                {hex.numero}
                            </text>
                        )}
                        {rang === vue.voleur && (
                            <circle
                                cx={px(hex.x)}
                                cy={py(hex.y) - 0.52}
                                r="0.24"
                                fill="#0f2240"
                                stroke="#f4f1e8"
                                stroke-width="0.07"
                            />
                        )}
                        {cliquable && (
                            <polygon
                                points={contour}
                                fill="#ffffff"
                                fill-opacity="0.25"
                                stroke="#ffffff"
                                stroke-width="0.09"
                                stroke-dasharray="0.2 0.15"
                                onClick={() => surCible?.('hex', rang)}
                            />
                        )}
                    </g>
                );
            })}
            {Object.entries(vue.routes).map(([rang, joueur]) => (
                <g key={rang}>
                    <line
                        {...bouts(Number(rang))}
                        stroke="#0f2240"
                        stroke-width="0.24"
                        stroke-linecap="round"
                    />
                    <line
                        {...bouts(Number(rang))}
                        stroke={couleurDe(joueurs, joueur)}
                        stroke-width="0.14"
                        stroke-linecap="round"
                    />
                </g>
            ))}
            {Object.entries(vue.batiments).map(([rang, joueur]) => {
                const { x, y } = point(Number(rang));
                const cote = vue.villes.includes(Number(rang)) ? 0.5 : 0.32;
                return (
                    <rect
                        key={rang}
                        x={x - cote / 2}
                        y={y - cote / 2}
                        width={cote}
                        height={cote}
                        rx={cote > 0.4 ? 0.04 : 0.1}
                        fill={couleurDe(joueurs, joueur)}
                        stroke={cote > 0.4 ? '#f4f1e8' : '#0f2240'}
                        stroke-width={cote > 0.4 ? 0.09 : 0.06}
                    />
                );
            })}
            {aretes.map((rang) => (
                <line
                    key={rang}
                    {...bouts(rang)}
                    stroke="#ffffff"
                    stroke-opacity="0.85"
                    stroke-width="0.26"
                    stroke-linecap="round"
                    onClick={() => surCible?.('arete', rang)}
                />
            ))}
            {sommets.map((rang) => (
                <circle
                    key={rang}
                    cx={point(rang).x}
                    cy={point(rang).y}
                    r="0.27"
                    fill="#ffffff"
                    fill-opacity="0.9"
                    stroke="#3b5bdb"
                    stroke-width="0.07"
                    onClick={() => surCible?.('sommet', rang)}
                />
            ))}
        </svg>
    );
}

export function EcranHavre({ salle }: PropsEcran) {
    const vue = salle.partie.publique as VuePublique;
    const { joueurs } = salle.partie;
    return (
        <div class="flex min-h-0 flex-1 items-start gap-5">
            <Plateau
                vue={vue}
                joueurs={joueurs}
                classe="h-[33rem] w-[35.7rem] shrink-0"
            />
            <div class="flex min-w-0 flex-1 flex-col gap-3">
                <p class="font-main text-4xl text-lien">
                    {recit(joueurs, vue)}
                </p>
                {(vue.des[0] ?? 0) > 0 && (
                    <p class="flex items-center gap-2 text-lg">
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
                <ul class="flex flex-col gap-1 text-lg">
                    {joueurs.map((joueur) => {
                        const fiche = vue.joueurs[joueur.id];
                        return (
                            <li
                                key={joueur.id}
                                class={`flex flex-wrap items-center gap-x-3 rounded-[0.6rem] px-3 py-1 ${joueur.id === vue.tour ? 'bg-[#1c2740]' : ''} ${joueur.connecte ? '' : 'opacity-60'}`}
                            >
                                <svg
                                    aria-hidden="true"
                                    viewBox="0 0 2 2"
                                    class="h-[1rem] w-[1rem]"
                                >
                                    <circle
                                        cx="1"
                                        cy="1"
                                        r="1"
                                        fill={couleurDe(joueurs, joueur.id)}
                                    />
                                </svg>
                                <span class="min-w-0 flex-1 truncate font-bold">
                                    {joueur.pseudo}
                                </span>
                                <span class="text-ardoise">
                                    {compter(fiche?.ressources ?? 0, 'carte')},{' '}
                                    {fiche?.cartes ?? 0} progrès
                                </span>
                                <span class="font-bold tabular-nums">
                                    {fiche?.points ?? 0} pts
                                </span>
                                {(vue.armee === joueur.id ||
                                    vue.routeLongue === joueur.id) && (
                                    <span class="w-full pl-[1.75rem] text-base text-[#6ee7c5]">
                                        {[
                                            vue.armee === joueur.id
                                                ? `Plus grande garde (${String(fiche?.chevaliers ?? 0)})`
                                                : '',
                                            vue.routeLongue === joueur.id
                                                ? `Plus longue route (${String(fiche?.route ?? 0)})`
                                                : '',
                                        ]
                                            .filter(Boolean)
                                            .join(' · ')}
                                    </span>
                                )}
                            </li>
                        );
                    })}
                </ul>
                <ul class="flex flex-col gap-1 text-base text-ardoise">
                    {vue.journal.slice(-4).map((evenement, rang) => (
                        <li key={rang}>{dire(joueurs, evenement)}</li>
                    ))}
                </ul>
            </div>
        </div>
    );
}

function Compteurs({
    valeurs,
    maximums,
    surChangement,
}: {
    valeurs: Main;
    maximums?: Main;
    surChangement: (valeurs: Main) => void;
}) {
    return (
        <div class="grid grid-cols-5 gap-1">
            {RESSOURCES.map((ressource) => {
                const valeur = valeurs[ressource];
                const maximum = maximums ? maximums[ressource] : 9;
                const pas = (ecart: number) => () => {
                    surChangement({ ...valeurs, [ressource]: valeur + ecart });
                };
                return (
                    <div
                        key={ressource}
                        class="flex min-w-0 flex-col items-stretch gap-0.5"
                    >
                        <button
                            type="button"
                            disabled={valeur >= maximum}
                            onClick={pas(1)}
                            aria-label={`Plus de ${NOMS[ressource]}`}
                            class="h-9 rounded-lg border-2 border-encre bg-surface font-bold text-encre disabled:opacity-40"
                        >
                            +
                        </button>
                        <span
                            class="flex flex-col items-center rounded-md border border-encre py-0.5 leading-tight text-[#0f2240]"
                            style={{ backgroundColor: COULEURS[ressource] }}
                        >
                            <span class="font-bold tabular-nums">
                                {valeur}
                                {maximums && (
                                    <span class="text-xs font-normal">
                                        /{maximum}
                                    </span>
                                )}
                            </span>
                            <span class="w-full truncate text-center text-[0.6rem]">
                                {NOMS[ressource]}
                            </span>
                        </span>
                        <button
                            type="button"
                            disabled={valeur === 0}
                            onClick={pas(-1)}
                            aria-label={`Moins de ${NOMS[ressource]}`}
                            class="h-9 rounded-lg border-2 border-encre bg-surface font-bold text-encre disabled:opacity-40"
                        >
                            −
                        </button>
                    </div>
                );
            })}
        </div>
    );
}

function Choix({
    titre,
    choisie,
    surChoix,
    libelle,
    inactive,
}: {
    titre: string;
    choisie: Ressource | null;
    surChoix: (ressource: Ressource) => void;
    libelle?: (ressource: Ressource) => string;
    inactive?: (ressource: Ressource) => boolean;
}) {
    return (
        <div class="flex flex-col gap-1">
            <p class="text-sm text-ardoise">{titre}</p>
            <div class="grid grid-cols-5 gap-1">
                {RESSOURCES.map((ressource) => (
                    <button
                        key={ressource}
                        type="button"
                        disabled={inactive?.(ressource)}
                        aria-pressed={ressource === choisie}
                        onClick={() => {
                            surChoix(ressource);
                        }}
                        class={`min-h-10 min-w-0 rounded-lg border-2 border-encre px-0.5 text-xs leading-tight font-semibold disabled:opacity-40 ${ressource === choisie ? 'bg-bleu text-white' : 'bg-surface text-encre'}`}
                    >
                        {libelle ? libelle(ressource) : NOMS[ressource]}
                    </button>
                ))}
            </div>
        </div>
    );
}

type Panneau = 'banque' | 'offre' | 'invention' | 'monopole' | 'cartes' | null;
type Chantier = 'route' | 'colonie' | 'ville' | null;

const COUTS: Record<string, Ressource[]> = {
    route: ['bois', 'argile'],
    colonie: ['bois', 'argile', 'laine', 'ble'],
    ville: ['ble', 'ble', 'minerai', 'minerai', 'minerai'],
    carte: ['laine', 'ble', 'minerai'],
};

function Cout({ ressources }: { ressources: Ressource[] | undefined }) {
    return (
        <span class="flex gap-px" aria-hidden="true">
            {(ressources ?? []).map((ressource, rang) => (
                <span
                    key={rang}
                    class="h-2 w-2 rounded-sm border border-[#0f2240]"
                    style={{ backgroundColor: COULEURS[ressource] }}
                />
            ))}
        </span>
    );
}

export function ManetteHavre({ salle, moi, envoyer }: PropsManette) {
    const vue = salle.partie.publique as VuePublique;
    const prive = salle.partie.privee as VuePrivee;
    const { joueurs } = salle.partie;
    const id = moi.id ?? '';
    const { phase, tour } = vue;
    const [chantier, setChantier] = useState<Chantier>(null);
    const [panneau, setPanneau] = useState<Panneau>(null);
    const [donne, setDonne] = useState<Main>(VIDE);
    const [recoit, setRecoit] = useState<Main>(VIDE);
    const [premiere, setPremiere] = useState<Ressource | null>(null);
    const [seconde, setSeconde] = useState<Ressource | null>(null);
    const ouvrir = (suivant: Panneau) => {
        setPanneau(suivant);
        setDonne(VIDE);
        setRecoit(VIDE);
        setPremiere(null);
        setSeconde(null);
    };
    useEffect(() => {
        setChantier(null);
        ouvrir(null);
    }, [phase, tour]);

    const coup = (contenu: object) => {
        envoyer({ type: 'coup', coup: contenu });
    };
    const monTour = tour === id;
    const actions = monTour && phase === 'actions';
    const libre = actions && vue.routesGratuites === 0;
    const avantDes = monTour && phase === 'lancer' && vue.routesGratuites === 0;
    const cartesPermises = libre || avantDes;
    const maReponse = vue.offre?.reponses[id];
    const termesValides =
        total(donne) > 0 &&
        total(recoit) > 0 &&
        !RESSOURCES.some(
            (ressource) => donne[ressource] > 0 && recoit[ressource] > 0,
        );
    const { coups, main } = prive;
    const du = phase === 'defausse' ? (vue.aDefausser[id] ?? 0) : 0;
    const offre = phase === 'echange' ? vue.offre : null;
    const fondation = monTour && phase === 'fondation';
    const trace = fondation || (monTour && vue.routesGratuites > 0);
    const sommets = [
        ...(fondation || chantier === 'colonie' ? coups.colonies : []),
        ...(chantier === 'ville' ? coups.villes : []),
    ];
    const aretes = trace || chantier === 'route' ? coups.routes : [];
    const jouables = [...new Set(prive.cartes)].filter(
        (carte) => carte !== 'point',
    );
    const grand = panneau !== null || du > 0 || offre !== null;

    const surCible = (genre: Genre, rang: number) => {
        if (genre === 'hex') {
            coup({ type: 'voleur', hex: rang });
        } else if (genre === 'arete') {
            coup({ type: 'route', arete: rang });
        } else {
            coup({
                type: coups.villes.includes(rang) ? 'ville' : 'colonie',
                sommet: rang,
            });
        }
        setChantier(null);
    };

    return (
        <Cadre>
            <p class="flex items-baseline justify-between gap-2 leading-tight font-semibold">
                <span class="min-w-0 truncate">
                    {finir(recit(joueurs, vue))}
                </span>
                <span class="shrink-0 text-sm">{prive.points} pts</span>
            </p>
            {!grand && (
                <Plateau
                    vue={vue}
                    joueurs={joueurs}
                    sommets={sommets}
                    aretes={aretes}
                    hexes={monTour && phase === 'voleur'}
                    surCible={surCible}
                    classe="w-full max-w-[calc(100dvh-20.5rem)] self-center rounded-xl bg-[#16335c]"
                />
            )}
            <div class="grid grid-cols-5 gap-1">
                {RESSOURCES.map((ressource) => (
                    <span
                        key={ressource}
                        class="flex min-w-0 items-baseline justify-center gap-1 rounded-md border border-encre px-0.5 leading-tight text-[#0f2240] max-[339px]:gap-0.5 max-[339px]:tracking-tighter"
                        style={{ backgroundColor: COULEURS[ressource] }}
                    >
                        <span class="font-bold tabular-nums">
                            {main[ressource]}
                        </span>
                        <span class="truncate text-[0.6rem]">
                            {NOMS[ressource]}
                        </span>
                    </span>
                ))}
            </div>
            {fondation && (
                <p class="text-sm">
                    Touche un {vue.pose ? 'chemin' : 'rond'} blanc sur la carte.
                </p>
            )}
            {monTour && phase === 'voleur' && (
                <p class="text-sm">Touche le terrain où envoyer le goéland.</p>
            )}
            {avantDes && panneau === null && (
                <Bouton
                    surClic={() => {
                        coup({ type: 'lancer' });
                    }}
                >
                    Lancer les dés
                </Bouton>
            )}
            {monTour && phase === 'vol' && (
                <div class="flex flex-wrap gap-2">
                    {vue.victimes.map((cible) => (
                        <Bouton
                            key={cible}
                            surClic={() => {
                                coup({ type: 'voler', cible });
                            }}
                        >
                            Chiper à {pseudoDe(joueurs, cible)}
                        </Bouton>
                    ))}
                </div>
            )}
            {du > 0 && (
                <div class="flex flex-col gap-2">
                    <p class="text-sm font-semibold">
                        Défausse {compter(du, 'carte')} ({total(donne)} sur {du}
                        ).
                    </p>
                    <Compteurs
                        valeurs={donne}
                        maximums={main}
                        surChangement={setDonne}
                    />
                    <Bouton
                        desactive={total(donne) !== du}
                        surClic={() => {
                            coup({ type: 'defausser', cartes: donne });
                        }}
                    >
                        Défausser
                    </Bouton>
                </div>
            )}
            {offre && (
                <div class="flex flex-col gap-2 text-sm">
                    <p>
                        {pseudoDe(joueurs, tour)} donne{' '}
                        {enToutesLettres(offre.donne)} contre{' '}
                        {enToutesLettres(offre.recoit)}.
                    </p>
                    {monTour &&
                        joueurs
                            .filter((joueur) => joueur.id !== id)
                            .map((joueur) => {
                                const reponse = offre.reponses[joueur.id];
                                const termes =
                                    reponse === 'accepte' ? offre : reponse;
                                return (
                                    <div
                                        key={joueur.id}
                                        class="flex items-center justify-between gap-2"
                                    >
                                        <span>
                                            <span class="font-semibold">
                                                {joueur.pseudo}
                                            </span>{' '}
                                            {reponse === undefined &&
                                                'réfléchit…'}
                                            {reponse === 'refuse' && 'refuse.'}
                                            {reponse === 'accepte' &&
                                                'accepte.'}
                                            {typeof reponse === 'object' &&
                                                `propose plutôt : tu donnes ${enToutesLettres(reponse.donne)} contre ${enToutesLettres(reponse.recoit)}.`}
                                        </span>
                                        {typeof termes === 'object' && (
                                            <Bouton
                                                desactive={RESSOURCES.some(
                                                    (ressource) =>
                                                        main[ressource] <
                                                        termes.donne[ressource],
                                                )}
                                                surClic={() => {
                                                    coup({
                                                        type: 'conclure',
                                                        avec: joueur.id,
                                                    });
                                                }}
                                            >
                                                Conclure
                                            </Bouton>
                                        )}
                                    </div>
                                );
                            })}
                    {monTour && (
                        <Bouton
                            variante="discret"
                            surClic={() => {
                                coup({ type: 'annuler' });
                            }}
                        >
                            Retirer mon offre
                        </Bouton>
                    )}
                    {!monTour && maReponse !== undefined && (
                        <p class="font-semibold">
                            {maReponse === 'accepte' && 'Tu acceptes.'}
                            {maReponse === 'refuse' && 'Tu refuses.'}
                            {typeof maReponse === 'object' &&
                                `Ta contre-offre : tu donnes ${enToutesLettres(maReponse.recoit)} contre ${enToutesLettres(maReponse.donne)}.`}
                        </p>
                    )}
                    {!monTour && panneau !== 'offre' && (
                        <div class="flex flex-wrap gap-2">
                            <Bouton
                                variante="discret"
                                surClic={() => {
                                    coup({ type: 'refuser' });
                                }}
                            >
                                Refuser
                            </Bouton>
                            <Bouton
                                variante="discret"
                                surClic={() => {
                                    ouvrir('offre');
                                }}
                            >
                                Contre-offre
                            </Bouton>
                            <Bouton
                                desactive={RESSOURCES.some(
                                    (ressource) =>
                                        main[ressource] <
                                        offre.recoit[ressource],
                                )}
                                surClic={() => {
                                    coup({ type: 'accepter' });
                                }}
                            >
                                Accepter
                            </Bouton>
                        </div>
                    )}
                    {!monTour && panneau === 'offre' && (
                        <div class="flex flex-col gap-2">
                            <p class="font-semibold">Tu donnes</p>
                            <Compteurs
                                valeurs={donne}
                                maximums={main}
                                surChangement={setDonne}
                            />
                            <p class="font-semibold">Tu demandes</p>
                            <Compteurs
                                valeurs={recoit}
                                surChangement={setRecoit}
                            />
                            <div class="flex gap-2">
                                <Bouton
                                    variante="discret"
                                    surClic={() => {
                                        ouvrir(null);
                                    }}
                                >
                                    Retour
                                </Bouton>
                                <Bouton
                                    desactive={!termesValides}
                                    surClic={() => {
                                        coup({
                                            type: 'contrer',
                                            donne: recoit,
                                            recoit: donne,
                                        });
                                        ouvrir(null);
                                    }}
                                >
                                    Envoyer
                                </Bouton>
                            </div>
                        </div>
                    )}
                </div>
            )}
            {monTour && vue.routesGratuites > 0 && (
                <p class="text-sm">
                    Touche un chemin blanc : encore {vue.routesGratuites} route
                    {vue.routesGratuites > 1 ? 's' : ''} offerte
                    {vue.routesGratuites > 1 ? 's' : ''}.
                </p>
            )}
            {libre && panneau === null && (
                <div class="flex flex-col gap-1.5">
                    <div class="grid grid-cols-4 gap-1">
                        {(
                            [
                                ['route', 'Route', coups.routes, COUTS.route],
                                [
                                    'colonie',
                                    'Colonie',
                                    coups.colonies,
                                    COUTS.colonie,
                                ],
                                ['ville', 'Ville', coups.villes, COUTS.ville],
                            ] as const
                        ).map(([genre, nom, possibles, cout]) => (
                            <button
                                key={genre}
                                type="button"
                                disabled={possibles.length === 0}
                                aria-pressed={chantier === genre}
                                onClick={() => {
                                    setChantier(
                                        chantier === genre ? null : genre,
                                    );
                                }}
                                class={`flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg border-2 border-encre text-sm font-semibold disabled:opacity-40 ${chantier === genre ? 'bg-bleu text-white' : 'bg-surface text-encre'}`}
                            >
                                {nom}
                                <Cout ressources={cout} />
                            </button>
                        ))}
                        <button
                            type="button"
                            disabled={
                                vue.pioche === 0 ||
                                main.laine < 1 ||
                                main.ble < 1 ||
                                main.minerai < 1
                            }
                            onClick={() => {
                                coup({ type: 'acheter' });
                            }}
                            class="flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg border-2 border-encre bg-surface text-sm font-semibold text-encre disabled:opacity-40"
                        >
                            Carte
                            <Cout ressources={COUTS.carte} />
                        </button>
                    </div>
                    <div class="grid grid-cols-4 gap-1 [&_button]:w-full [&_button]:px-0.5 [&_button]:text-sm">
                        <Bouton
                            variante="discret"
                            surClic={() => {
                                ouvrir('banque');
                            }}
                        >
                            Banque
                        </Bouton>
                        <Bouton
                            variante="discret"
                            surClic={() => {
                                ouvrir('offre');
                            }}
                        >
                            Échange
                        </Bouton>
                        <Bouton
                            variante="discret"
                            desactive={
                                prive.cartes.length + prive.nouvelles.length ===
                                0
                            }
                            surClic={() => {
                                ouvrir('cartes');
                            }}
                        >
                            Cartes
                        </Bouton>
                        <Bouton
                            surClic={() => {
                                coup({ type: 'finir' });
                            }}
                        >
                            Finir
                        </Bouton>
                    </div>
                    {chantier && (
                        <p class="text-xs text-ardoise">
                            Touche un emplacement blanc sur la carte.
                        </p>
                    )}
                </div>
            )}
            {avantDes &&
                panneau === null &&
                prive.cartes.length + prive.nouvelles.length > 0 && (
                    <Bouton
                        variante="discret"
                        surClic={() => {
                            ouvrir('cartes');
                        }}
                    >
                        Mes cartes
                    </Bouton>
                )}
            {cartesPermises && panneau === 'cartes' && (
                <div class="flex flex-col gap-2">
                    <p class="text-sm leading-tight text-ardoise">
                        Tes cartes :{' '}
                        {[
                            ...prive.cartes.map((carte) => PROGRES[carte]),
                            ...prive.nouvelles.map(
                                (carte) =>
                                    `${PROGRES[carte]} (au prochain tour)`,
                            ),
                        ].join(', ')}
                        .
                    </p>
                    {prive.carteJouee && (
                        <p class="text-sm">
                            Tu as déjà joué une carte ce tour-ci.
                        </p>
                    )}
                    {!prive.carteJouee &&
                        jouables.map((carte) => (
                            <Bouton
                                key={carte}
                                variante="discret"
                                surClic={() => {
                                    if (
                                        carte === 'invention' ||
                                        carte === 'monopole'
                                    ) {
                                        ouvrir(carte);
                                    } else {
                                        coup({ type: carte });
                                        ouvrir(null);
                                    }
                                }}
                            >
                                Jouer {PROGRES[carte]}
                            </Bouton>
                        ))}
                </div>
            )}
            {libre && panneau === 'banque' && (
                <div class="flex flex-col gap-2">
                    <Choix
                        titre="Tu donnes"
                        choisie={premiere}
                        surChoix={setPremiere}
                        libelle={(ressource) =>
                            `${String(prive.taux[ressource])} ${NOMS[ressource].toLowerCase()}`
                        }
                        inactive={(ressource) =>
                            main[ressource] < prive.taux[ressource]
                        }
                    />
                    <Choix
                        titre="Tu reçois 1"
                        choisie={seconde}
                        surChoix={setSeconde}
                        inactive={(ressource) => ressource === premiere}
                    />
                    <Bouton
                        desactive={!premiere || !seconde}
                        surClic={() => {
                            coup({
                                type: 'banque',
                                donne: premiere,
                                recoit: seconde,
                            });
                            ouvrir(null);
                        }}
                    >
                        Échanger
                    </Bouton>
                </div>
            )}
            {libre && panneau === 'offre' && (
                <div class="flex flex-col gap-2">
                    <p class="text-sm font-semibold">Tu donnes</p>
                    <Compteurs
                        valeurs={donne}
                        maximums={main}
                        surChangement={setDonne}
                    />
                    <p class="text-sm font-semibold">Tu demandes</p>
                    <Compteurs valeurs={recoit} surChangement={setRecoit} />
                    <Bouton
                        desactive={!termesValides}
                        surClic={() => {
                            coup({ type: 'proposer', donne, recoit });
                        }}
                    >
                        Proposer à tous
                    </Bouton>
                </div>
            )}
            {cartesPermises && panneau === 'invention' && (
                <div class="flex flex-col gap-2">
                    <Choix
                        titre="Première ressource"
                        choisie={premiere}
                        surChoix={setPremiere}
                    />
                    <Choix
                        titre="Seconde ressource"
                        choisie={seconde}
                        surChoix={setSeconde}
                    />
                    <Bouton
                        desactive={!premiere || !seconde}
                        surClic={() => {
                            coup({
                                type: 'invention',
                                ressources: [premiere, seconde],
                            });
                            ouvrir(null);
                        }}
                    >
                        Prendre à la banque
                    </Bouton>
                </div>
            )}
            {cartesPermises && panneau === 'monopole' && (
                <Choix
                    titre="Tous les joueurs te donnent leur…"
                    choisie={null}
                    surChoix={(ressource) => {
                        coup({ type: 'monopole', ressource });
                        ouvrir(null);
                    }}
                />
            )}
            {cartesPermises && panneau !== null && (
                <Bouton
                    variante="discret"
                    surClic={() => {
                        ouvrir(null);
                    }}
                >
                    Retour
                </Bouton>
            )}
            {!grand && !libre && (
                <p class="truncate text-sm text-ardoise">
                    {vue.journal
                        .slice(-1)
                        .map((evenement) => dire(joueurs, evenement))
                        .join('')}
                </p>
            )}
        </Cadre>
    );
}
