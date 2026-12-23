import { useEffect, useState } from 'preact/hooks';
import type { Participant, PropsEcran, PropsManette } from '../temps-reel';
import { Bouton, Carte as Cadre } from '../ui';
import { COULEURS_JOUEURS, pseudoDe, useSecondes } from './commun';
import { Songe } from './songes';
import { finir } from '../typographie';

interface VuePublique {
    phase: 'recit' | 'choix' | 'vote' | 'bilan' | 'fini';
    tour: number;
    conteur: string;
    recit: string;
    table: number[];
    proposes: string[];
    votants: string[];
    image: number | null;
    auteurs: Record<string, number> | null;
    seconds: Record<string, number> | null;
    votes: Record<string, number> | null;
    points: Record<string, number>;
    gains: Record<string, number>;
    objectif: number;
    pioche: number;
}

interface VuePrivee {
    main: number[];
    mienne: number | null;
    seconde: number | null;
}

function titre(joueurs: Participant[], vue: VuePublique): string {
    const qui = pseudoDe(joueurs, vue.conteur);
    const titres = {
        recit: `${qui} cherche une histoire`,
        choix: 'Chacun choisit une image qui va avec',
        vote: `Quelle est l’image de ${qui} ?`,
        bilan: `L’image de ${qui}`,
        fini: 'Partie terminée',
    };
    return titres[vue.phase];
}

function Images({
    images,
    choisie,
    interdite,
    autreInterdite,
    colonnes,
    surChoix,
}: {
    images: number[];
    choisie: number | null;
    interdite?: number | null;
    autreInterdite?: number | null;
    colonnes: string;
    surChoix?: (image: number) => void;
}) {
    return (
        <div
            class={`grid w-full gap-2 self-center ${images.length > 6 ? 'max-w-[calc((100dvh-18.5rem)*0.88)] grid-cols-4' : `max-w-[calc(100dvh-18.5rem)] ${colonnes}`}`}
        >
            {images.map((image) => (
                <button
                    key={image}
                    type="button"
                    aria-pressed={image === choisie}
                    disabled={
                        !surChoix ||
                        image === interdite ||
                        image === autreInterdite
                    }
                    onClick={() => {
                        surChoix?.(image);
                    }}
                    class={`overflow-hidden rounded-xl border-4 ${image === choisie ? 'border-bleu' : 'border-transparent'} ${image === interdite || image === autreInterdite ? 'opacity-40' : ''}`}
                >
                    <Songe image={image} />
                </button>
            ))}
        </div>
    );
}

export function EcranSonge({ salle }: PropsEcran) {
    const vue = salle.partie.publique as VuePublique;
    const { joueurs } = salle.partie;
    const secondes = useSecondes(salle.partie);
    const proprietaire = (image: number): string => {
        if (image === vue.image) {
            return vue.conteur;
        }
        return (
            [
                ...Object.entries(vue.auteurs ?? {}),
                ...Object.entries(vue.seconds ?? {}),
            ].find(([, autre]) => autre === image)?.[0] ?? ''
        );
    };
    let taille = 'h-[19rem] w-[12.7rem]';
    if (vue.table.length > 6) {
        taille = 'h-48 w-32';
    } else if (vue.table.length > 5) {
        taille = 'h-60 w-40';
    }
    return (
        <div class="flex min-h-0 flex-1 flex-col gap-4">
            <div class="flex items-baseline justify-between gap-6">
                <p class="font-main text-5xl text-lien">
                    {titre(joueurs, vue)}
                </p>
                <p class="shrink-0 text-2xl text-ardoise">
                    Tour {vue.tour} · premier à {vue.objectif}
                    {secondes !== null &&
                        vue.phase !== 'bilan' &&
                        ` · ${String(secondes)} s`}
                </p>
            </div>
            <p class="min-h-16 text-center font-titre text-5xl font-extrabold">
                {vue.recit && `« ${vue.recit} »`}
            </p>
            <div class="flex min-h-0 flex-1 items-start justify-center gap-4">
                {vue.table.length === 0 &&
                    joueurs.map((joueur) => {
                        const pose =
                            vue.phase === 'choix' &&
                            (joueur.id === vue.conteur ||
                                vue.proposes.includes(joueur.id));
                        return (
                            <div
                                key={joueur.id}
                                class="flex flex-col items-center gap-[0.4rem]"
                            >
                                <div
                                    class={`flex h-[14rem] w-[9.4rem] items-center justify-center rounded-2xl border-[0.2rem] transition-all duration-500 ${pose ? 'border-lien bg-lavande' : 'border-dashed border-brume/60'}`}
                                    aria-hidden="true"
                                >
                                    {pose && (
                                        <span class="anim-pop h-[3.5rem] w-[3.5rem] rounded-full border-[0.2rem] border-lien" />
                                    )}
                                </div>
                                <span class="text-xl text-ardoise">
                                    {joueur.pseudo}
                                </span>
                            </div>
                        );
                    })}
                {vue.table.map((image) => {
                    const voix = Object.entries(vue.votes ?? {})
                        .filter(([, autre]) => autre === image)
                        .map(([joueur]) => pseudoDe(joueurs, joueur));
                    return (
                        <div
                            key={image}
                            class="flex min-w-0 flex-col items-center gap-1"
                        >
                            <div
                                class={`${taille} overflow-hidden rounded-2xl border-4 ${image === vue.image ? 'border-lien' : 'border-transparent'}`}
                            >
                                <Songe image={image} />
                            </div>
                            {vue.auteurs && (
                                <>
                                    <span class="truncate text-xl font-bold">
                                        {pseudoDe(joueurs, proprietaire(image))}
                                    </span>
                                    <span class="text-center text-base text-ardoise">
                                        {voix.join(', ')}
                                    </span>
                                </>
                            )}
                        </div>
                    );
                })}
            </div>
            <ul class="flex flex-wrap gap-x-6 gap-y-1 text-xl">
                {joueurs.map((joueur, rang) => {
                    const gain = vue.gains[joueur.id];
                    const fait =
                        (vue.phase === 'choix' &&
                            vue.proposes.includes(joueur.id)) ||
                        (vue.phase === 'vote' &&
                            vue.votants.includes(joueur.id));
                    return (
                        <li
                            key={joueur.id}
                            class={`flex items-center gap-2 ${joueur.connecte ? '' : 'opacity-60'}`}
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
                            <span class="font-bold">{joueur.pseudo}</span>
                            <span class="text-ardoise">
                                {vue.points[joueur.id] ?? 0}
                                {gain !== undefined &&
                                    gain > 0 &&
                                    ` (+${String(gain)})`}
                                {fait && ' · prêt'}
                            </span>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}

export function ManetteSonge({ salle, moi, envoyer }: PropsManette) {
    const vue = salle.partie.publique as VuePublique;
    const prive = salle.partie.privee as VuePrivee;
    const { joueurs } = salle.partie;
    const secondes = useSecondes(salle.partie);
    const [choisie, setChoisie] = useState<number | null>(null);
    const [recit, setRecit] = useState('');
    const id = moi.id ?? '';
    const jeConte = vue.conteur === id;
    const { phase, tour } = vue;
    useEffect(() => {
        setChoisie(null);
        setRecit('');
    }, [phase, tour]);

    const coup = (contenu: object) => {
        envoyer({ type: 'coup', coup: contenu });
    };

    const aRaconter = vue.phase === 'recit' && jeConte;
    const aProposer =
        vue.phase === 'choix' && !jeConte && !vue.proposes.includes(id);
    const aVoter =
        vue.phase === 'vote' && !jeConte && !vue.votants.includes(id);
    let consigne = finir(titre(joueurs, vue));
    if (aRaconter) {
        consigne =
            'Choisis une image et donne-lui un titre : ni trop évident, ni trop obscur.';
    } else if (aProposer) {
        consigne =
            joueurs.length === 3
                ? `« ${vue.recit} » : à trois, choisis deux images de ta main, l’une après l’autre.`
                : `« ${vue.recit} » : choisis l’image qui trompera les autres.`;
    } else if (aVoter) {
        consigne = `« ${vue.recit} » : laquelle est l’image de ${pseudoDe(joueurs, vue.conteur)} ?`;
    } else if (vue.phase === 'bilan') {
        consigne = `Tu gagnes ${String(vue.gains[id] ?? 0)} point${(vue.gains[id] ?? 0) > 1 ? 's' : ''}.`;
    }

    return (
        <Cadre>
            <p class="text-sm text-ardoise">
                Tour {vue.tour} · {vue.points[id] ?? 0} point
                {(vue.points[id] ?? 0) > 1 ? 's' : ''}
                {secondes !== null &&
                    vue.phase !== 'bilan' &&
                    ` · ${String(secondes)} s`}
            </p>
            <p class="font-semibold">{consigne}</p>
            {aVoter ? (
                <>
                    <Images
                        images={vue.table}
                        choisie={choisie}
                        interdite={prive.mienne}
                        autreInterdite={prive.seconde}
                        colonnes="grid-cols-3"
                        surChoix={setChoisie}
                    />
                    <Bouton
                        desactive={choisie === null}
                        surClic={() => {
                            coup({ type: 'voter', image: choisie });
                        }}
                    >
                        Voter pour cette image
                    </Bouton>
                </>
            ) : (
                <Images
                    images={prive.main}
                    choisie={choisie}
                    colonnes="grid-cols-3"
                    {...(aRaconter || aProposer
                        ? { surChoix: setChoisie }
                        : {})}
                />
            )}
            {aRaconter && (
                <form
                    class="flex gap-2"
                    onSubmit={(evenement) => {
                        evenement.preventDefault();
                        coup({ type: 'raconter', image: choisie, recit });
                    }}
                >
                    <input
                        class="min-w-0 flex-1 rounded-lg border-2 border-encre bg-surface px-3 py-2 text-base text-encre focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bleu"
                        name="recit"
                        type="text"
                        aria-label="Ton histoire"
                        placeholder="Ton histoire…"
                        value={recit}
                        autoComplete="off"
                        required
                        maxLength={80}
                        onInput={(evenement) => {
                            setRecit(evenement.currentTarget.value);
                        }}
                    />
                    <Bouton type="submit" desactive={choisie === null}>
                        Raconter
                    </Bouton>
                </form>
            )}
            {aProposer && (
                <Bouton
                    desactive={choisie === null}
                    surClic={() => {
                        coup({ type: 'proposer', image: choisie });
                    }}
                >
                    Proposer cette image
                </Bouton>
            )}
            {vue.phase === 'bilan' && (
                <Bouton
                    surClic={() => {
                        coup({ type: 'suite' });
                    }}
                >
                    Tour suivant
                </Bouton>
            )}
        </Cadre>
    );
}
