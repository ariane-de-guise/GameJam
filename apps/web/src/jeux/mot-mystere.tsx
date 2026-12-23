import { useEffect, useRef, useState } from 'preact/hooks';
import type { PropsEcran, PropsManette } from '../temps-reel';
import { Bouton, Carte as Cadre } from '../ui';
import { COULEURS_JOUEURS, useSecondes } from './commun';
import { compter } from '../typographie';

type Indice = 'place' | 'present' | 'absent';

interface Essai {
    mot: string;
    indices: Indice[];
}

interface VuePublique {
    phase: 'devine' | 'revelation' | 'fini';
    longueur: number;
    manches: number;
    manche: number;
    essaisMax: number;
    grilles: Record<string, Indice[][]>;
    trouves: string[];
    finis: string[];
    points: Record<string, number>;
    gains: Record<string, number>;
    secret: string | null;
}

interface VuePrivee {
    essais: Essai[];
}

const FONDS: Record<Indice, string> = {
    place: 'bg-[#6ee7c5] text-[#0f2240]',
    present: 'bg-[#f2e08a] text-[#0f2240]',
    absent: 'bg-[#3b4a66] text-white',
};

const CASES = {
    mini: 'h-5 w-5 rounded-sm',
    moyenne: 'h-7 w-7 rounded-md',
    grande: 'h-10 w-10 rounded-md',
    pleine: 'rounded-lg text-xl font-extrabold',
};

const RANGEES = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
const FORCE: Record<Indice, number> = { absent: 1, present: 2, place: 3 };

function Grille({
    lignes,
    longueur,
    essaisMax,
    taille,
    reserve = 0,
}: {
    lignes: { indices: Indice[]; mot?: string }[];
    longueur: number;
    essaisMax: number;
    taille: keyof typeof CASES;
    reserve?: number;
}) {
    const cote =
        taille === 'pleine'
            ? `min(2.75rem, calc((100dvh - ${String(reserve)}rem) / ${String(essaisMax)} - 0.25rem), calc((100vw - 3rem) / ${String(longueur)} - 0.25rem))`
            : undefined;
    return (
        <div class="flex flex-col gap-1">
            {Array.from({ length: essaisMax }, (_, rang) => (
                <div key={rang} class="flex gap-1">
                    {Array.from({ length: longueur }, (_vide, colonne) => {
                        const indice = lignes[rang]?.indices[colonne];
                        const lettre = lignes[rang]?.mot?.[colonne] ?? '';
                        return (
                            <span
                                key={colonne}
                                style={
                                    cote ? { width: cote, height: cote } : {}
                                }
                                class={`flex items-center justify-center font-titre ${CASES[taille]} ${indice ? FONDS[indice] : lettre ? 'border-2 border-encre' : 'border-2 border-brume'}`}
                            >
                                {lettre}
                            </span>
                        );
                    })}
                </div>
            ))}
        </div>
    );
}

export function EcranMot({ salle }: PropsEcran) {
    const vue = salle.partie.publique as VuePublique;
    const { joueurs } = salle.partie;
    const secondes = useSecondes(salle.partie);
    const titre =
        vue.phase === 'devine'
            ? `Un mot de ${String(vue.longueur)} lettres`
            : `Le mot était ${vue.secret ?? ''}`;
    return (
        <div class="flex min-h-0 flex-1 flex-col gap-5">
            <div class="flex items-baseline justify-between gap-6">
                <p class="font-main text-5xl text-lien">{titre}</p>
                <p class="text-2xl text-ardoise">
                    Manche {vue.manche} de {vue.manches}
                    {vue.phase === 'devine' &&
                        secondes !== null &&
                        ` · ${String(secondes)} s`}
                </p>
            </div>
            <ul
                class="grid flex-1 content-center gap-4"
                style={{
                    gridTemplateColumns: `repeat(${String(Math.min(joueurs.length, 4))}, minmax(0, 1fr))`,
                }}
            >
                {joueurs.map((joueur, rang) => {
                    const gain = vue.gains[joueur.id];
                    let etat = '';
                    if (vue.trouves.includes(joueur.id)) {
                        etat = 'trouvé !';
                    } else if (vue.finis.includes(joueur.id)) {
                        etat = 'pas trouvé';
                    }
                    return (
                        <li
                            key={joueur.id}
                            class={`flex min-w-0 flex-col items-center gap-3 rounded-2xl border-2 bg-surface p-4 ${vue.trouves.includes(joueur.id) ? 'border-lien' : 'border-brume'} ${joueur.connecte ? '' : 'opacity-60'}`}
                        >
                            <Grille
                                lignes={(vue.grilles[joueur.id] ?? []).map(
                                    (indices) => ({ indices }),
                                )}
                                longueur={vue.longueur}
                                essaisMax={vue.essaisMax}
                                taille={
                                    joueurs.length > 4
                                        ? 'mini'
                                        : vue.longueur > 6
                                          ? 'moyenne'
                                          : 'grande'
                                }
                            />
                            <div class="flex w-full min-w-0 flex-col items-center gap-1">
                                <span class="flex max-w-full min-w-0 items-center gap-2">
                                    <svg
                                        aria-hidden="true"
                                        viewBox="0 0 2 2"
                                        class="h-4 w-4 shrink-0"
                                    >
                                        <circle
                                            cx="1"
                                            cy="1"
                                            r="1"
                                            fill={
                                                COULEURS_JOUEURS[
                                                    rang %
                                                        COULEURS_JOUEURS.length
                                                ]
                                            }
                                        />
                                    </svg>
                                    <span
                                        class={`truncate font-bold ${joueurs.length > 4 ? 'text-xl' : 'text-2xl'}`}
                                    >
                                        {joueur.pseudo}
                                    </span>
                                </span>
                                <span class="text-xl">
                                    {vue.points[joueur.id] ?? 0} point
                                    {(vue.points[joueur.id] ?? 0) > 1
                                        ? 's'
                                        : ''}
                                    {gain !== undefined &&
                                        gain > 0 &&
                                        ` (+${String(gain)})`}
                                </span>
                                <span class="min-h-7 text-lg text-ardoise">
                                    {etat}
                                </span>
                            </div>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}

export function ManetteMot({ salle, moi, envoyer }: PropsManette) {
    const vue = salle.partie.publique as VuePublique;
    const { essais } = salle.partie.privee as VuePrivee;
    const secondes = useSecondes(salle.partie);
    const [mot, setMot] = useState('');
    const id = moi.id ?? '';
    const fini = vue.finis.includes(id);
    const nombre = essais.length;
    useEffect(() => {
        setMot('');
    }, [nombre, vue.manche]);

    const coup = (contenu: object) => {
        envoyer({ type: 'coup', coup: contenu });
    };
    const actif = vue.phase === 'devine' && !fini;
    const taper = (lettre: string) => {
        setMot((avant) =>
            avant.length < vue.longueur ? avant + lettre : avant,
        );
    };
    const effacer = () => {
        setMot((avant) => avant.slice(0, -1));
    };
    const valider = () => {
        if (mot.length === vue.longueur) {
            coup({ type: 'essayer', mot });
        }
    };
    const validerRef = useRef(valider);
    validerRef.current = valider;
    useEffect(() => {
        if (!actif) {
            return undefined;
        }
        const surTouche = (evenement: KeyboardEvent) => {
            if (
                evenement.ctrlKey ||
                evenement.metaKey ||
                evenement.altKey ||
                evenement.repeat
            ) {
                return;
            }
            const touche = evenement.key
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')
                .toUpperCase();
            if (evenement.key === 'Enter') {
                evenement.preventDefault();
                validerRef.current();
            } else if (evenement.key === 'Backspace') {
                effacer();
            } else if (/^[A-Z]$/.test(touche)) {
                taper(touche);
            }
        };
        window.addEventListener('keydown', surTouche);
        return () => {
            window.removeEventListener('keydown', surTouche);
        };
    }, [actif, vue.longueur]);

    const connues = new Map<string, Indice>();
    for (const essai of essais) {
        [...essai.mot].forEach((lettre, rang) => {
            const indice = essai.indices[rang] ?? 'absent';
            const connu = connues.get(lettre);
            if (!connu || FORCE[indice] > FORCE[connu]) {
                connues.set(lettre, indice);
            }
        });
    }

    const enJeu = vue.phase === 'devine' && !fini;
    const lignes: { indices: Indice[]; mot?: string }[] = enJeu
        ? [...essais, { indices: [], mot }]
        : essais;
    return (
        <Cadre>
            <div class="flex items-center justify-between gap-2">
                <p class="text-sm text-ardoise">
                    Manche {vue.manche} de {vue.manches} · {vue.points[id] ?? 0}{' '}
                    point
                    {(vue.points[id] ?? 0) > 1 ? 's' : ''}
                    {vue.phase === 'devine' &&
                        secondes !== null &&
                        ` · ${String(secondes)} s`}
                </p>
                {enJeu && (
                    <button
                        type="button"
                        class="min-h-9 shrink-0 rounded-full border-2 border-encre px-3 text-xs font-semibold"
                        onClick={() => {
                            coup({ type: 'abandonner' });
                        }}
                    >
                        Abandonner
                    </button>
                )}
            </div>
            {vue.secret && (
                <p class="font-semibold">
                    Le mot était {vue.secret}.{' '}
                    {(vue.gains[id] ?? 0) > 0
                        ? `Tu gagnes ${compter(vue.gains[id] ?? 0, 'point')}.`
                        : 'Pas de point cette fois.'}
                </p>
            )}
            <div class="flex justify-center">
                <Grille
                    lignes={lignes}
                    longueur={vue.longueur}
                    essaisMax={vue.essaisMax}
                    taille="pleine"
                    reserve={enJeu ? 19.5 : 15}
                />
            </div>
            {enJeu && (
                <div
                    class="-mx-3 flex flex-col gap-1.5 max-[399px]:-mx-[1.125rem]"
                    aria-label="Clavier"
                >
                    {RANGEES.map((rangee, rang) => (
                        <div key={rangee} class="flex justify-center gap-[3px]">
                            {rang === 2 && (
                                <button
                                    type="button"
                                    class="h-12 min-w-0 flex-[1.6] rounded-md border-2 border-encre bg-bleu font-titre text-xs font-bold text-white"
                                    onClick={valider}
                                >
                                    Entrée
                                </button>
                            )}
                            {[...rangee].map((lettre) => {
                                const indice = connues.get(lettre);
                                return (
                                    <button
                                        key={lettre}
                                        type="button"
                                        class={`h-12 min-w-0 flex-1 rounded-md font-titre text-base font-bold ${indice ? FONDS[indice] : 'border-2 border-encre bg-surface'}`}
                                        onClick={() => {
                                            taper(lettre);
                                        }}
                                    >
                                        {lettre}
                                    </button>
                                );
                            })}
                            {rang === 2 && (
                                <button
                                    type="button"
                                    aria-label="Effacer"
                                    class="h-12 min-w-0 flex-[1.6] rounded-md border-2 border-encre bg-surface font-titre text-lg font-bold"
                                    onClick={effacer}
                                >
                                    ⌫
                                </button>
                            )}
                        </div>
                    ))}
                </div>
            )}
            {vue.phase === 'devine' && fini && (
                <p class="font-semibold">
                    {vue.trouves.includes(id)
                        ? 'Trouvé ! On attend les autres.'
                        : 'On attend les autres.'}
                </p>
            )}
            {vue.phase === 'revelation' && (
                <Bouton
                    surClic={() => {
                        coup({ type: 'suite' });
                    }}
                >
                    {vue.manche === vue.manches
                        ? 'Voir le classement'
                        : 'Manche suivante'}
                </Bouton>
            )}
        </Cadre>
    );
}
