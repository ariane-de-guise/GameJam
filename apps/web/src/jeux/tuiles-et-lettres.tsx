import { useEffect, useRef, useState } from 'preact/hooks';
import type { Participant, PropsEcran, PropsManette } from '../temps-reel';
import { Bouton, Carte as Cadre } from '../ui';
import { COULEURS_JOUEURS, pseudoDe } from './commun';
import { compter } from '../typographie';

interface Tuile {
    id: string;
    lettre: string;
    valeur: number;
}

interface CasePosee {
    lettre: string;
    valeur: number;
    joker: boolean;
}

interface VuePublique {
    phase: 'jeu' | 'fini';
    plateau: (CasePosee | null)[];
    sac: number;
    scores: Record<string, number>;
    tour: string;
    tailles: Record<string, number>;
    posees: number[];
    dernier: {
        joueur: string;
        action: 'pose' | 'echange' | 'passe' | 'refuse';
        mots: string[];
        points: number;
    } | null;
}

interface VuePrivee {
    chevalet: Tuile[];
}

interface Pose {
    id: string;
    position: number;
    lettre: string;
    valeur: number;
}

const JOKER = '?';
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

const PRIMES: Record<string, number[]> = {
    MT: [0, 7, 14, 105, 119, 210, 217, 224],
    MD: [
        16, 32, 48, 64, 28, 42, 56, 70, 112, 154, 168, 182, 196, 160, 176, 192,
        208,
    ],
    LT: [20, 24, 76, 80, 84, 88, 136, 140, 144, 148, 200, 204],
    LD: [
        3, 11, 36, 38, 45, 52, 59, 92, 96, 98, 102, 108, 116, 122, 126, 128,
        132, 165, 172, 179, 186, 188, 213, 221,
    ],
};

const FONDS_PRIMES: Record<string, string> = {
    MT: 'bg-[#ff9ec4] text-[#0f2240]',
    MD: 'bg-[#ffd3a8] text-[#0f2240]',
    LT: 'bg-[#6ee7c5] text-[#0f2240]',
    LD: 'bg-[#9ed8ff] text-[#0f2240]',
};

const NOMS_PRIMES: Record<string, string> = {
    MT: 'M3',
    MD: 'M2',
    LT: 'L3',
    LD: 'L2',
};

function primeDe(position: number): string | null {
    return (
        Object.keys(PRIMES).find((prime) =>
            PRIMES[prime]?.includes(position),
        ) ?? null
    );
}

function Plateau({
    vue,
    poses,
    grand,
    surCase,
}: {
    vue: VuePublique;
    poses: Pose[];
    grand: boolean;
    surCase?: (position: number) => void;
}) {
    const tailles = grand
        ? 'h-[2.15rem] w-[2.15rem] text-xl'
        : 'aspect-square text-[0.7rem]';
    return (
        <div
            class={`grid gap-px ${grand ? '' : 'w-full max-w-[calc(100dvh-18.5rem)] self-center'}`}
            style={{ gridTemplateColumns: 'repeat(15, minmax(0, 1fr))' }}
        >
            {vue.plateau.map((posee, position) => {
                const enCours = poses.find(
                    (pose) => pose.position === position,
                );
                const tuile = posee ?? enCours;
                const prime = primeDe(position);
                let fond = 'bg-surface text-ardoise';
                if (enCours) {
                    fond = 'bg-[#6ee7c5] text-[#0f2240]';
                } else if (posee) {
                    fond = vue.posees.includes(position)
                        ? 'bg-[#f2e08a] text-[#0f2240]'
                        : 'bg-[#fff7e0] text-[#0f2240]';
                } else if (prime) {
                    fond = FONDS_PRIMES[prime] ?? fond;
                }
                const classes = `relative flex items-center justify-center rounded-sm border border-brume font-titre leading-none font-extrabold ${tailles} ${fond}`;
                const contenu = tuile ? (
                    <>
                        {tuile.lettre}
                        {grand && tuile.valeur > 0 && (
                            <span class="absolute right-0.5 bottom-0 text-[0.6rem] font-normal">
                                {tuile.valeur}
                            </span>
                        )}
                    </>
                ) : (
                    <span class={grand ? 'text-xs' : 'text-[0.5rem]'}>
                        {prime ? NOMS_PRIMES[prime] : ''}
                    </span>
                );
                if (!surCase || posee) {
                    return (
                        <span
                            key={position}
                            class={classes}
                            {...(posee ? {} : { 'data-case': position })}
                        >
                            {contenu}
                        </span>
                    );
                }
                return (
                    <button
                        key={position}
                        type="button"
                        class={classes}
                        data-case={position}
                        aria-label={`Case ${String(position + 1)}`}
                        onClick={() => {
                            surCase(position);
                        }}
                    >
                        {contenu}
                    </button>
                );
            })}
        </div>
    );
}

function recit(joueurs: Participant[], vue: VuePublique): string {
    const { dernier } = vue;
    if (!dernier) {
        return 'Le premier mot passe par la case centrale.';
    }
    const qui = pseudoDe(joueurs, dernier.joueur);
    if (dernier.action === 'passe') {
        return `${qui} passe son tour.`;
    }
    if (dernier.action === 'refuse') {
        return `${qui} propose ${dernier.mots.join(', ')} : mot refusé, tour perdu.`;
    }
    if (dernier.action === 'echange') {
        return `${qui} échange des tuiles.`;
    }
    return `${qui} pose ${dernier.mots.join(', ')} : ${compter(dernier.points, 'point')}.`;
}

export function EcranTuiles({ salle }: PropsEcran) {
    const vue = salle.partie.publique as VuePublique;
    const { joueurs } = salle.partie;
    return (
        <div class="flex min-h-0 flex-1 items-center gap-8">
            <div class="shrink-0">
                <Plateau vue={vue} poses={[]} grand />
            </div>
            <div class="flex min-w-0 flex-1 flex-col gap-4">
                <p class="font-main text-5xl text-lien">
                    À {pseudoDe(joueurs, vue.tour)} de jouer
                </p>
                <p class="text-2xl">{recit(joueurs, vue)}</p>
                <p class="text-xl text-ardoise">
                    {vue.sac} tuile{vue.sac > 1 ? 's' : ''} dans le sac
                </p>
                <ul class="flex flex-col gap-3">
                    {joueurs.map((joueur, rang) => (
                        <li
                            key={joueur.id}
                            class={`flex items-center gap-3 rounded-2xl border-2 bg-surface px-4 py-2 ${vue.tour === joueur.id ? 'border-lien' : 'border-brume'} ${joueur.connecte ? '' : 'opacity-60'}`}
                        >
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
                                            rang % COULEURS_JOUEURS.length
                                        ]
                                    }
                                />
                            </svg>
                            <span class="truncate text-2xl font-bold">
                                {joueur.pseudo}
                            </span>
                            <span class="ml-auto shrink-0 text-2xl">
                                {vue.scores[joueur.id] ?? 0}
                            </span>
                        </li>
                    ))}
                </ul>
            </div>
        </div>
    );
}

export function ManetteTuiles({ salle, moi, envoyer }: PropsManette) {
    const vue = salle.partie.publique as VuePublique;
    const { chevalet } = salle.partie.privee as VuePrivee;
    const { joueurs } = salle.partie;
    const [choisie, setChoisie] = useState('');
    const [poses, setPoses] = useState<Pose[]>([]);
    const [echange, setEchange] = useState<string[] | null>(null);
    const [joker, setJoker] = useState<{
        id: string;
        position: number;
    } | null>(null);
    const [glisse, setGlisse] = useState<{
        id: string;
        lettre: string;
        x: number;
        y: number;
    } | null>(null);
    const depart = useRef<{ x: number; y: number } | null>(null);
    const vientDeGlisser = useRef(false);
    const id = moi.id ?? '';
    const monTour = vue.tour === id && vue.phase === 'jeu';
    const empreinte = chevalet.map((tuile) => tuile.id).join(',');
    const { tour } = vue;
    useEffect(() => {
        setChoisie('');
        setPoses([]);
        setEchange(null);
        setJoker(null);
    }, [tour, empreinte]);

    const coup = (contenu: object) => {
        envoyer({ type: 'coup', coup: contenu });
    };

    function placer(position: number, lettre?: string, voulue = choisie) {
        const tuile = chevalet.find((autre) => autre.id === voulue);
        if (!tuile || poses.some((pose) => pose.position === position)) {
            return;
        }
        if (tuile.lettre === JOKER && !lettre) {
            setChoisie('');
            setJoker({ id: tuile.id, position });
            return;
        }
        setPoses([
            ...poses,
            {
                id: tuile.id,
                position,
                lettre:
                    tuile.lettre === JOKER && lettre ? lettre : tuile.lettre,
                valeur: tuile.valeur,
            },
        ]);
        setChoisie('');
        setJoker(null);
    }

    function toucherCase(position: number) {
        setJoker(null);
        if (poses.some((pose) => pose.position === position)) {
            setPoses(poses.filter((pose) => pose.position !== position));
        } else {
            placer(position);
        }
    }

    function deposer(x: number, y: number, tuile: string) {
        const cible = document
            .elementFromPoint(x, y)
            ?.closest<HTMLElement>('[data-case]');
        if (cible) {
            placer(Number(cible.dataset.case), undefined, tuile);
        }
    }

    function toucherTuile(tuile: Tuile) {
        if (vientDeGlisser.current) {
            vientDeGlisser.current = false;
            return;
        }
        if (echange) {
            setEchange(
                echange.includes(tuile.id)
                    ? echange.filter((autre) => autre !== tuile.id)
                    : [...echange, tuile.id],
            );
        } else {
            setJoker(null);
            setChoisie(tuile.id === choisie ? '' : tuile.id);
        }
    }

    const libres = chevalet.filter(
        (tuile) => !poses.some((pose) => pose.id === tuile.id),
    );
    let consigne = `À ${pseudoDe(joueurs, vue.tour)} de jouer.`;
    if (monTour) {
        consigne = echange
            ? 'Touche les tuiles à remettre dans le sac.'
            : 'À toi : glisse tes tuiles.';
    }

    return (
        <Cadre>
            <p class="text-sm text-ardoise">
                {compter(vue.scores[id] ?? 0, 'point')} ·{' '}
                {compter(vue.sac, 'tuile')} dans le sac
            </p>
            <p class="font-semibold">{consigne}</p>
            <Plateau
                vue={vue}
                poses={poses}
                grand={false}
                {...(monTour && !echange ? { surCase: toucherCase } : {})}
            />
            {joker !== null && (
                <div class="fixed inset-x-2 bottom-2 z-40 mx-auto flex max-w-md flex-col gap-2 rounded-2xl border-2 border-encre bg-surface p-3 shadow-petite">
                    <p class="text-sm font-semibold">
                        Quelle lettre pour le joker ?
                    </p>
                    <div class="flex flex-wrap gap-1">
                        {ALPHABET.map((lettre) => (
                            <button
                                key={lettre}
                                type="button"
                                class="h-9 w-9 rounded-lg border-2 border-encre bg-surface font-titre font-extrabold"
                                onClick={() => {
                                    placer(joker.position, lettre, joker.id);
                                }}
                            >
                                {lettre}
                            </button>
                        ))}
                    </div>
                </div>
            )}
            <div class="flex min-h-11 justify-center gap-1">
                {libres.map((tuile) => {
                    const active =
                        tuile.id === choisie ||
                        (echange?.includes(tuile.id) ?? false);
                    return (
                        <button
                            key={tuile.id}
                            type="button"
                            aria-pressed={active}
                            disabled={!monTour}
                            onClick={() => {
                                toucherTuile(tuile);
                            }}
                            onPointerDown={(evenement) => {
                                if (echange) {
                                    return;
                                }
                                depart.current = {
                                    x: evenement.clientX,
                                    y: evenement.clientY,
                                };
                                evenement.currentTarget.setPointerCapture(
                                    evenement.pointerId,
                                );
                            }}
                            onPointerMove={(evenement) => {
                                const origine = depart.current;
                                if (
                                    origine &&
                                    (glisse ||
                                        Math.hypot(
                                            evenement.clientX - origine.x,
                                            evenement.clientY - origine.y,
                                        ) > 8)
                                ) {
                                    setGlisse({
                                        id: tuile.id,
                                        lettre: tuile.lettre,
                                        x: evenement.clientX,
                                        y: evenement.clientY,
                                    });
                                }
                            }}
                            onPointerUp={(evenement) => {
                                depart.current = null;
                                const cadre =
                                    evenement.currentTarget.getBoundingClientRect();
                                const sortie =
                                    evenement.clientX < cadre.left ||
                                    evenement.clientX > cadre.right ||
                                    evenement.clientY < cadre.top ||
                                    evenement.clientY > cadre.bottom;
                                if (glisse && sortie) {
                                    vientDeGlisser.current = true;
                                    setTimeout(() => {
                                        vientDeGlisser.current = false;
                                    }, 0);
                                    deposer(
                                        evenement.clientX,
                                        evenement.clientY - 28,
                                        glisse.id,
                                    );
                                }
                                setGlisse(null);
                            }}
                            onPointerCancel={() => {
                                depart.current = null;
                                setGlisse(null);
                            }}
                            class={`relative flex h-11 min-w-0 max-w-[2.4rem] flex-1 touch-none items-center justify-center rounded-lg border-2 border-[#0f2240] font-titre text-xl font-extrabold text-[#0f2240] transition ${active ? '-translate-y-2 bg-[#6ee7c5]' : 'bg-[#fff7e0]'}`}
                        >
                            {tuile.lettre === JOKER ? '★' : tuile.lettre}
                            <span class="absolute right-0.5 bottom-0 text-[0.6rem] font-normal">
                                {tuile.valeur}
                            </span>
                        </button>
                    );
                })}
            </div>
            {monTour && !echange && (
                <div class="grid grid-cols-[1.4fr_1fr_1fr_1fr] gap-1.5 [&_button]:w-full [&_button]:px-0.5 [&_button]:text-xs">
                    <Bouton
                        desactive={poses.length === 0}
                        surClic={() => {
                            coup({
                                type: 'poser',
                                tuiles: poses.map((pose) => ({
                                    id: pose.id,
                                    position: pose.position,
                                    lettre: pose.lettre,
                                })),
                            });
                        }}
                    >
                        Jouer
                    </Bouton>
                    <div class="contents">
                        <Bouton
                            variante="discret"
                            desactive={poses.length === 0}
                            surClic={() => {
                                setPoses([]);
                                setJoker(null);
                            }}
                        >
                            Reprendre
                        </Bouton>
                        <Bouton
                            variante="discret"
                            surClic={() => {
                                setPoses([]);
                                setChoisie('');
                                setJoker(null);
                                setEchange([]);
                            }}
                        >
                            Échanger
                        </Bouton>
                        <Bouton
                            variante="discret"
                            surClic={() => {
                                coup({ type: 'passer' });
                            }}
                        >
                            Passer
                        </Bouton>
                    </div>
                </div>
            )}
            {monTour && echange && (
                <div class="flex gap-2">
                    <div class="flex flex-1 flex-col">
                        <Bouton
                            desactive={echange.length === 0}
                            surClic={() => {
                                coup({ type: 'echanger', tuiles: echange });
                            }}
                        >
                            Échanger {echange.length} tuile
                            {echange.length > 1 ? 's' : ''}
                        </Bouton>
                    </div>
                    <Bouton
                        variante="discret"
                        surClic={() => {
                            setEchange(null);
                        }}
                    >
                        Annuler
                    </Bouton>
                </div>
            )}
            {!monTour && (
                <p class="text-sm text-ardoise">{recit(joueurs, vue)}</p>
            )}
            {glisse && (
                <span
                    class="pointer-events-none fixed z-50 flex h-12 w-11 items-center justify-center rounded-lg border-2 border-[#0f2240] bg-[#6ee7c5] font-titre text-2xl font-extrabold text-[#0f2240] shadow-petite"
                    style={{
                        left: `${String(glisse.x - 22)}px`,
                        top: `${String(glisse.y - 52)}px`,
                    }}
                >
                    {glisse.lettre === JOKER ? '★' : glisse.lettre}
                </span>
            )}
        </Cadre>
    );
}
