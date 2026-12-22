import { useEffect, useRef, useState } from 'preact/hooks';
import type { PropsEcran, PropsManette } from '../temps-reel';
import { Bouton, Carte as Cadre } from '../ui';
import { COULEURS_JOUEURS, useSecondes } from './commun';

interface MotJuge {
    mot: string;
    points: number;
}

interface VuePublique {
    phase: 'recherche' | 'resultats' | 'fini';
    manche: number;
    manches: number;
    grille: string[];
    prets: string[];
    nombres: Record<string, number>;
    points: Record<string, number>;
    gains: Record<string, number>;
    mots: Record<string, MotJuge[]> | null;
}

interface VuePrivee {
    mots: string[];
}

function pointsDuMot(mot: string): number {
    if (mot.length <= 4) {
        return 1;
    }
    if (mot.length <= 6) {
        return mot.length - 3;
    }
    return mot.length === 7 ? 5 : 11;
}

interface Retour {
    genre: 'bon' | 'deja' | 'faux';
    texte: string;
}

const REFUS_DE_MOT: Record<string, Retour> = {
    deja_trouve: { genre: 'deja', texte: 'déjà trouvé' },
    mot_inconnu: { genre: 'faux', texte: 'pas un mot' },
    mot_trop_court: { genre: 'faux', texte: 'trop court' },
    pas_sur_la_grille: {
        genre: 'faux',
        texte: 'pas sur la grille',
    },
};

const TEINTES: Record<Retour['genre'], string> = {
    bon: 'bg-[#1f9d55] text-white',
    deja: 'bg-[#e0a800] text-[#0f2240]',
    faux: 'bg-[#d64545] text-white',
};

function GrilleTactile({
    lettres,
    surMot,
    retour,
}: {
    lettres: string[];
    surMot: (mot: string) => void;
    retour: Retour | null;
}) {
    const [chemin, setChemin] = useState<number[]>([]);
    const cote = lettres.length > 16 ? 5 : 4;
    const voisines = (a: number, b: number) =>
        a !== b &&
        Math.abs((a % cote) - (b % cote)) <= 1 &&
        Math.abs(Math.floor(a / cote) - Math.floor(b / cote)) <= 1;
    const caseSous = (x: number, y: number): number | null => {
        const element = document
            .elementFromPoint(x, y)
            ?.closest<HTMLElement>('[data-rang]');
        if (!element) {
            return null;
        }
        const cadre = element.getBoundingClientRect();
        const ecart = Math.hypot(
            x - (cadre.left + cadre.width / 2),
            y - (cadre.top + cadre.height / 2),
        );
        return ecart <= cadre.width * 0.42
            ? Number(element.dataset.rang)
            : null;
    };
    const suivre = (x: number, y: number) => {
        const rang = caseSous(x, y);
        if (rang === null) {
            return;
        }
        setChemin((actuel) => {
            const dernier = actuel.at(-1);
            if (dernier === undefined) {
                return [rang];
            }
            if (actuel.at(-2) === rang) {
                return actuel.slice(0, -1);
            }
            return actuel.includes(rang) || !voisines(dernier, rang)
                ? actuel
                : [...actuel, rang];
        });
    };
    const finir = () => {
        if (chemin.length >= 2) {
            surMot(chemin.map((rang) => lettres[rang] ?? '').join(''));
        }
        setChemin([]);
    };
    return (
        <div class="flex flex-col items-center gap-2">
            <p
                class={`flex min-h-10 w-full items-center justify-center rounded-xl px-2 text-center font-titre text-lg leading-tight font-extrabold ${chemin.length === 0 && retour ? TEINTES[retour.genre] : 'tracking-widest'}`}
                aria-live="polite"
            >
                {chemin.length > 0
                    ? chemin.map((rang) => lettres[rang] ?? '').join('')
                    : (retour?.texte ?? '')}
            </p>
            <div
                class={`grid w-full max-w-[min(19rem,calc(100dvh-17rem))] touch-none select-none ${cote === 5 ? 'grid-cols-5 gap-1.5' : 'grid-cols-4 gap-2'}`}
                onPointerDown={(evenement) => {
                    evenement.preventDefault();
                    setChemin([]);
                    suivre(evenement.clientX, evenement.clientY);
                }}
                onPointerMove={(evenement) => {
                    if (chemin.length > 0) {
                        suivre(evenement.clientX, evenement.clientY);
                    }
                }}
                onPointerUp={finir}
                onPointerCancel={() => {
                    setChemin([]);
                }}
            >
                {lettres.map((lettre, rang) => (
                    <span
                        key={rang}
                        data-rang={rang}
                        class={`flex items-center justify-center rounded-xl border-2 border-[#0f2240] font-titre font-extrabold aspect-square ${cote === 5 ? 'text-2xl' : 'text-3xl'} ${chemin.includes(rang) ? 'bg-bleu text-white' : 'bg-white text-[#0f2240]'}`}
                    >
                        {lettre.length > 1
                            ? `${lettre.slice(0, 1)}${lettre.slice(1).toLowerCase()}`
                            : lettre}
                    </span>
                ))}
            </div>
        </div>
    );
}

function ListeDeMots({ mots }: { mots: MotJuge[] }) {
    if (mots.length === 0) {
        return <span class="text-ardoise">aucun mot</span>;
    }
    return (
        <span class="flex flex-wrap gap-x-3 gap-y-1">
            {mots.map(({ mot, points }) => (
                <span
                    key={mot}
                    class={points === 0 ? 'text-ardoise line-through' : ''}
                >
                    {mot}
                    {points > 0 && ` ${String(points)}`}
                </span>
            ))}
        </span>
    );
}

function cheminDuMot(grille: string[], mot: string): number[] {
    const cote = grille.length > 16 ? 5 : 4;
    const voisines = (a: number, b: number) =>
        a !== b &&
        Math.abs((a % cote) - (b % cote)) <= 1 &&
        Math.abs(Math.floor(a / cote) - Math.floor(b / cote)) <= 1;
    const longueur = (chemin: number[]) =>
        chemin.reduce((somme, rang) => somme + (grille[rang] ?? '').length, 0);
    const chercher = (chemin: number[]): number[] | null => {
        if (longueur(chemin) === mot.length) {
            return chemin;
        }
        const dernier = chemin.at(-1);
        for (let rang = 0; rang < grille.length; rang++) {
            if (
                mot.startsWith(grille[rang] ?? '?', longueur(chemin)) &&
                !chemin.includes(rang) &&
                (dernier === undefined || voisines(dernier, rang))
            ) {
                const suite = chercher([...chemin, rang]);
                if (suite) {
                    return suite;
                }
            }
        }
        return null;
    };
    return chercher([]) ?? [];
}

function GrilleTele({
    lettres,
    chemin,
    annule,
    manche,
    petite = false,
}: {
    lettres: string[];
    chemin: number[];
    annule: boolean;
    manche: number;
    petite?: boolean;
}) {
    const cote = lettres.length > 16 ? 5 : 4;
    let taille =
        cote === 5
            ? 'h-[4.4rem] w-[4.4rem] text-5xl'
            : 'h-[5.6rem] w-[5.6rem] text-6xl';
    if (petite) {
        taille =
            cote === 5
                ? 'h-[3.7rem] w-[3.7rem] text-4xl'
                : 'h-[4.7rem] w-[4.7rem] text-5xl';
    }
    const centre = (rang: number) =>
        `${String((rang % cote) + 0.5)},${String(Math.floor(rang / cote) + 0.5)}`;
    return (
        <div class="relative shrink-0">
            <div
                class={`grid gap-[0.6rem] ${cote === 5 ? 'grid-cols-5' : 'grid-cols-4'}`}
            >
                {lettres.map((lettre, rang) => {
                    const place = chemin.indexOf(rang);
                    let fond = 'bg-white';
                    if (place >= 0) {
                        fond = annule ? 'bg-[#ffd3a8]' : 'bg-[#6ee7c5]';
                    } else if (chemin.length > 0) {
                        fond = 'bg-white opacity-35';
                    }
                    return (
                        <span
                            key={`${String(manche)}-${String(rang)}`}
                            class={`anim-culbute flex items-center justify-center rounded-2xl border-[0.15rem] border-[#0f2240] font-titre font-extrabold text-[#0f2240] transition-[background-color,opacity,transform] duration-200 ${taille} ${fond} ${place >= 0 ? 'scale-105' : ''}`}
                            style={{
                                animationDelay: `${String(((rang * 7) % 16) * 0.04)}s`,
                            }}
                        >
                            {lettre.length > 1
                                ? `${lettre.slice(0, 1)}${lettre.slice(1).toLowerCase()}`
                                : lettre}
                        </span>
                    );
                })}
            </div>
            {chemin.length > 1 && (
                <svg
                    viewBox={`0 0 ${String(cote)} ${String(cote)}`}
                    class="pointer-events-none absolute inset-0 h-full w-full"
                    aria-hidden="true"
                >
                    <polyline
                        points={chemin.map(centre).join(' ')}
                        fill="none"
                        stroke="#0f2240"
                        stroke-opacity="0.35"
                        stroke-width="0.09"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                    />
                </svg>
            )}
        </div>
    );
}

interface MotRevele {
    mot: string;
    points: number;
    trouveurs: string[];
}

function motsReveles(vue: VuePublique): MotRevele[] {
    const parMot = new Map<string, MotRevele>();
    for (const [joueur, mots] of Object.entries(vue.mots ?? {})) {
        for (const { mot, points } of mots) {
            const connu = parMot.get(mot) ?? { mot, points, trouveurs: [] };
            connu.trouveurs.push(joueur);
            parMot.set(mot, connu);
        }
    }
    return [...parMot.values()].sort(
        (a, b) =>
            a.mot.length - b.mot.length ||
            a.points - b.points ||
            a.mot.localeCompare(b.mot),
    );
}

function Revelation({ salle }: PropsEcran) {
    const vue = salle.partie.publique as VuePublique;
    const { joueurs } = salle.partie;
    const mots = motsReveles(vue);
    const [rang, setRang] = useState(-1);
    const nombre = mots.length;
    const pas = Math.max(550, Math.min(1500, 24_000 / Math.max(1, nombre)));
    useEffect(() => {
        const minuterie = window.setInterval(() => {
            setRang((avant) => (avant < nombre ? avant + 1 : avant));
        }, pas);
        return () => {
            window.clearInterval(minuterie);
        };
    }, [nombre, pas]);

    const fini = rang >= nombre;
    const courant = fini ? null : (mots[rang] ?? null);
    const comptes = mots.slice(0, Math.min(rang + 1, nombre));
    const gainDe = (id: string) =>
        comptes
            .filter((mot) => mot.trouveurs.includes(id))
            .reduce((somme, mot) => somme + mot.points, 0);
    const trouvesDe = (id: string) =>
        comptes.filter((mot) => mot.trouveurs.includes(id)).length;
    const sommet = Math.max(
        1,
        ...joueurs.map((joueur) => vue.gains[joueur.id] ?? 0),
    );
    const meilleur = [...mots]
        .filter((mot) => mot.points > 0)
        .sort((a, b) => b.points - a.points || b.mot.length - a.mot.length)[0];
    const chemin = courant ? cheminDuMot(vue.grille, courant.mot) : [];
    const annule = courant !== null && courant.points === 0;

    let annonce = (
        <p class="text-3xl text-ardoise">Les mots de la manche arrivent…</p>
    );
    if (nombre === 0) {
        annonce = (
            <p class="text-3xl text-ardoise">Aucun mot trouvé cette manche.</p>
        );
    } else if (courant) {
        annonce = (
            <div key={rang} class="anim-envol flex flex-col gap-[0.5rem]">
                <p class="flex flex-wrap items-center gap-[0.8rem]">
                    <span
                        class={`rounded-full border-[0.15rem] border-[#0f2240] px-[1.4rem] py-[0.2rem] font-titre text-6xl font-extrabold tracking-wider text-[#0f2240] ${annule ? 'bg-[#ffd3a8] line-through decoration-[0.25rem]' : 'bg-[#6ee7c5]'}`}
                    >
                        {courant.mot}
                    </span>
                    <span class="font-titre text-6xl font-extrabold">
                        {annule ? '0' : `+${String(courant.points)}`}
                    </span>
                </p>
                <p class="text-2xl text-ardoise">
                    {annule
                        ? `Trouvé par ${String(courant.trouveurs.length)} joueurs : il ne rapporte rien.`
                        : `Trouvé par ${courant.trouveurs
                              .map(
                                  (id) =>
                                      joueurs.find((joueur) => joueur.id === id)
                                          ?.pseudo ?? '',
                              )
                              .join('')} seulement.`}
                </p>
            </div>
        );
    } else if (fini) {
        annonce = (
            <div class="anim-envol flex flex-col gap-[0.4rem]">
                <p class="font-titre text-5xl font-extrabold">
                    Manche terminée
                </p>
                {meilleur && (
                    <p class="text-2xl text-ardoise">
                        Plus beau mot : {meilleur.mot} (+{meilleur.points}), par{' '}
                        {joueurs.find(
                            (joueur) => joueur.id === meilleur.trouveurs[0],
                        )?.pseudo ?? ''}
                        .
                    </p>
                )}
                <p class="text-2xl text-ardoise">
                    La suite se lance sur un cellulaire.
                </p>
            </div>
        );
    }

    return (
        <div class="flex min-h-0 flex-1 flex-col gap-[1rem]">
            <div class="flex min-h-0 flex-1 items-center gap-[2.5rem]">
                <GrilleTele
                    lettres={vue.grille}
                    chemin={chemin}
                    annule={annule}
                    manche={-vue.manche}
                    petite
                />
                <div class="flex min-w-0 flex-1 flex-col gap-[1rem]">
                    <div class="min-h-[9rem]">{annonce}</div>
                    <div class="flex items-center gap-[1rem] text-xl text-ardoise">
                        <div class="h-[0.5rem] flex-1 overflow-hidden rounded-full bg-brume/25">
                            <div
                                class="h-full rounded-full bg-lien transition-[width] duration-300"
                                style={{
                                    width: `${String(nombre === 0 ? 100 : (Math.min(rang + 1, nombre) / nombre) * 100)}%`,
                                }}
                            />
                        </div>
                        <span class="shrink-0 tabular-nums">
                            mot {Math.max(0, Math.min(rang + 1, nombre))} sur{' '}
                            {nombre}
                        </span>
                    </div>
                    <p class="text-lg text-ardoise">
                        3 ou 4 lettres : 1 point · 5 : 2 · 6 : 3 · 7 : 5 · 8 et
                        plus : 11 · un mot trouvé à plusieurs : 0
                    </p>
                </div>
            </div>
            <ul
                class="grid shrink-0 items-end gap-[0.8rem]"
                style={{
                    gridTemplateColumns: `repeat(${String(joueurs.length)}, minmax(0, 1fr))`,
                }}
            >
                {joueurs.map((joueur, place) => {
                    const gain = gainDe(joueur.id);
                    const touche = courant?.trouveurs.includes(joueur.id);
                    return (
                        <li
                            key={joueur.id}
                            class="relative flex flex-col items-center gap-[0.3rem]"
                        >
                            {touche && (
                                <span
                                    key={rang}
                                    class={`anim-envol absolute -top-[2.4rem] font-titre text-3xl font-extrabold ${annule ? 'text-[#ffd3a8]' : 'text-[#6ee7c5]'}`}
                                >
                                    {annule
                                        ? '0'
                                        : `+${String(courant?.points ?? 0)}`}
                                </span>
                            )}
                            <div
                                class={`flex w-full flex-col items-center justify-end rounded-t-2xl border-2 border-b-0 px-[0.5rem] pt-[0.4rem] transition-[height,border-color] duration-300 ${touche ? 'border-lien' : 'border-brume'} bg-surface`}
                                style={{
                                    height: `${String(3 + (gain / sommet) * 3.5)}rem`,
                                }}
                            >
                                <span class="font-titre text-4xl font-extrabold tabular-nums">
                                    {gain}
                                </span>
                            </div>
                            <div
                                class={`flex w-full items-center gap-[0.5rem] rounded-b-2xl border-2 bg-surface px-[0.6rem] py-[0.3rem] ${touche ? 'border-lien' : 'border-brume'}`}
                            >
                                <span
                                    aria-hidden="true"
                                    class="h-[1rem] w-[1rem] shrink-0 rounded-full"
                                    style={{
                                        backgroundColor:
                                            COULEURS_JOUEURS[
                                                place % COULEURS_JOUEURS.length
                                            ],
                                    }}
                                />
                                <span class="min-w-0 flex-1 truncate text-xl font-bold">
                                    {joueur.pseudo}
                                </span>
                                <span class="shrink-0 text-base text-ardoise">
                                    {trouvesDe(joueur.id)} mot
                                    {trouvesDe(joueur.id) > 1 ? 's' : ''} ·{' '}
                                    {(vue.points[joueur.id] ?? 0) -
                                        (vue.gains[joueur.id] ?? 0) +
                                        gain}{' '}
                                    pts
                                </span>
                            </div>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}

export function EcranSecoue({ salle }: PropsEcran) {
    const vue = salle.partie.publique as VuePublique;
    const { joueurs } = salle.partie;
    const secondes = useSecondes(salle.partie);
    const enTete = (
        <div class="flex items-baseline justify-between gap-6">
            <p class="font-main text-5xl text-lien">
                {vue.phase === 'recherche'
                    ? 'Trouvez le plus de mots possible'
                    : 'Les mots de chacun'}
            </p>
            <p class="text-2xl text-ardoise">
                Manche {vue.manche}
                {salle.partie.reglages.objectif
                    ? ` · objectif ${String(salle.partie.reglages.objectif)} points`
                    : ` de ${String(vue.manches)}`}
                {vue.phase === 'recherche' &&
                    secondes !== null &&
                    ` · ${String(secondes)} s`}
            </p>
        </div>
    );
    if (vue.phase !== 'recherche') {
        return (
            <div class="flex min-h-0 flex-1 flex-col gap-[1rem]">
                {enTete}
                <Revelation key={vue.manche} salle={salle} />
            </div>
        );
    }
    const moitie = Math.ceil(joueurs.length / 2);
    const colonne = (liste: typeof joueurs, decalage: number) => (
        <ul class="flex min-w-0 flex-1 flex-col justify-center gap-[0.8rem]">
            {liste.map((joueur, place) => {
                const nombre = vue.nombres[joueur.id] ?? 0;
                return (
                    <li
                        key={joueur.id}
                        class={`flex items-center gap-[0.8rem] rounded-2xl border-2 bg-surface px-[1rem] py-[0.6rem] ${vue.prets.includes(joueur.id) ? 'border-brume opacity-70' : 'border-lien'} ${joueur.connecte ? '' : 'opacity-50'}`}
                    >
                        <span
                            aria-hidden="true"
                            class="flex h-[2.8rem] w-[2.8rem] shrink-0 items-center justify-center rounded-full border-2 border-[#0f2240] font-titre text-2xl font-extrabold text-[#0f2240]"
                            style={{
                                backgroundColor:
                                    COULEURS_JOUEURS[
                                        (place + decalage) %
                                            COULEURS_JOUEURS.length
                                    ],
                            }}
                        >
                            {joueur.pseudo.slice(0, 1).toUpperCase()}
                        </span>
                        <span class="flex min-w-0 flex-1 flex-col">
                            <span class="truncate text-2xl font-bold">
                                {joueur.pseudo}
                            </span>
                            <span class="text-lg text-ardoise">
                                {vue.prets.includes(joueur.id)
                                    ? 'a fini'
                                    : `${String(vue.points[joueur.id] ?? 0)} pts`}
                            </span>
                        </span>
                        <span
                            key={nombre}
                            class="anim-pop shrink-0 text-right font-titre text-4xl font-extrabold tabular-nums"
                        >
                            {nombre}
                            <span class="ml-[0.3rem] text-lg font-semibold text-ardoise">
                                mot{nombre > 1 ? 's' : ''}
                            </span>
                        </span>
                    </li>
                );
            })}
        </ul>
    );
    return (
        <div class="flex min-h-0 flex-1 flex-col gap-[1rem]">
            {enTete}
            <div class="flex min-h-0 flex-1 items-center gap-[2rem]">
                {colonne(joueurs.slice(0, moitie), 0)}
                <GrilleTele
                    lettres={vue.grille}
                    chemin={[]}
                    annule={false}
                    manche={vue.manche}
                />
                {colonne(joueurs.slice(moitie), moitie)}
            </div>
        </div>
    );
}

export function ManetteSecoue({ salle, moi, envoyer, refus }: PropsManette) {
    const vue = salle.partie.publique as VuePublique;
    const { mots } = salle.partie.privee as VuePrivee;
    const secondes = useSecondes(salle.partie);
    const id = moi.id ?? '';
    const pret = vue.prets.includes(id);
    const nombre = mots.length;
    const [retour, setRetour] = useState<Retour | null>(null);
    const propose = useRef('');
    const vus = useRef({ nombre, rang: refus?.rang ?? 0, manche: vue.manche });
    const provisoire = mots.reduce(
        (total, trouve) => total + pointsDuMot(trouve),
        0,
    );
    useEffect(() => {
        const avant = vus.current;
        const rang = refus?.rang ?? 0;
        vus.current = { nombre, rang, manche: vue.manche };
        if (vue.manche !== avant.manche) {
            setRetour(null);
            return;
        }
        if (nombre > avant.nombre) {
            const trouve = mots.at(-1) ?? '';
            setRetour({
                genre: 'bon',
                texte: `${trouve} : +${String(pointsDuMot(trouve))}`,
            });
            navigator.vibrate?.(30);
        } else if (rang > avant.rang) {
            const connu = REFUS_DE_MOT[refus?.code ?? ''];
            if (connu) {
                setRetour({
                    genre: connu.genre,
                    texte: `${propose.current} : ${connu.texte}`,
                });
                navigator.vibrate?.([40, 60, 40]);
            }
        }
    }, [nombre, vue.manche, refus?.rang]);
    useEffect(() => {
        if (!retour) {
            return;
        }
        const minuterie = setTimeout(() => {
            setRetour(null);
        }, 1800);
        return () => {
            clearTimeout(minuterie);
        };
    }, [retour]);

    const coup = (contenu: object) => {
        envoyer({ type: 'coup', coup: contenu });
    };
    const proposer = (essai: string) => {
        propose.current = essai.trim().toUpperCase();
        coup({ type: 'proposer', mot: essai });
    };

    const enRecherche = vue.phase === 'recherche' && !pret;
    return (
        <Cadre>
            <div class="flex items-center justify-between gap-2">
                <p class="text-sm text-ardoise">
                    Manche {vue.manche}
                    {salle.partie.reglages.objectif
                        ? ''
                        : `/${String(vue.manches)}`}{' '}
                    · {vue.points[id] ?? 0} pt
                    {(vue.points[id] ?? 0) > 1 ? 's' : ''}
                    {vue.phase === 'recherche' && ` · +${String(provisoire)}`}
                    {vue.phase === 'recherche' &&
                        secondes !== null &&
                        ` · ${String(secondes)} s`}
                </p>
                {enRecherche && (
                    <button
                        type="button"
                        class="min-h-9 shrink-0 rounded-full border-2 border-encre px-3 text-xs font-semibold"
                        onClick={() => {
                            coup({ type: 'terminer' });
                        }}
                    >
                        J'ai fini
                    </button>
                )}
            </div>
            {enRecherche && (
                <GrilleTactile
                    lettres={vue.grille}
                    surMot={proposer}
                    retour={retour}
                />
            )}
            {vue.phase === 'recherche' && pret && (
                <p class="font-semibold">On attend les autres.</p>
            )}
            {vue.mots ? (
                <p class="max-h-[45dvh] overflow-y-auto text-base">
                    <ListeDeMots mots={vue.mots[id] ?? []} />
                </p>
            ) : (
                <p class="flex h-12 flex-wrap content-start gap-x-3 overflow-hidden text-base leading-6">
                    {mots.length === 0 && enRecherche && (
                        <span class="text-sm text-ardoise">
                            Glisse ton doigt de lettre en lettre.
                        </span>
                    )}
                    {[...mots].reverse().map((trouve) => (
                        <span key={trouve}>{trouve}</span>
                    ))}
                </p>
            )}
            {vue.phase === 'resultats' && (
                <>
                    <p class="text-sm font-semibold">
                        Tu gagnes {vue.gains[id] ?? 0} point
                        {(vue.gains[id] ?? 0) > 1 ? 's' : ''}. Les mots barrés
                        ont été trouvés par plusieurs joueurs.
                    </p>
                    <Bouton
                        surClic={() => {
                            coup({ type: 'suite' });
                        }}
                    >
                        {salle.partie.reglages.objectif
                            ? 'Continuer'
                            : vue.manche === vue.manches
                              ? 'Voir le classement'
                              : 'Manche suivante'}
                    </Bouton>
                </>
            )}
        </Cadre>
    );
}
