import { useEffect, useState } from 'preact/hooks';
import type { Participant, PropsEcran, PropsManette } from '../temps-reel';
import { Bouton, Carte as Cadre } from '../ui';
import { COULEURS_JOUEURS, pseudoDe, useSecondes } from './commun';
import { MainLibre } from './main-libre';
import { compter, finir } from '../typographie';

type Action = 'inverse' | 'stop' | 'echange' | 'liste';

interface CarteAbece {
    id: string;
    lettre: string | null;
    bonus: number;
    action: Action | null;
}

interface VuePublique {
    phase: 'choix' | 'tour' | 'jugement' | 'vote' | 'don' | 'fini';
    manche: number;
    objectif: number;
    liste: string | null;
    propositions: string[];
    tour: string;
    sens: 1 | -1;
    tailles: Record<string, number>;
    pioche: number;
    gagnees: Record<string, number>;
    acceptes: { joueur: string; mot: string }[];
    enAttente: { lettre: string; mot: string } | null;
    votes: string[];
    aDonner: number;
    dernier: {
        joueur: string;
        action: string;
        mot?: string;
        cible?: string;
    } | null;
}

interface VuePrivee {
    main: CarteAbece[];
}

const NOMS_ACTIONS: Record<Action, string> = {
    inverse: 'Demi-tour',
    stop: 'Halte',
    echange: 'Troc',
    liste: 'Nouvelle liste',
};

const NOMS_COURTS: Record<Action, string> = {
    inverse: 'Demi-tour',
    stop: 'Halte',
    echange: 'Troc',
    liste: 'Liste',
};

const SIGNES_ACTIONS: Record<Action, string> = {
    inverse: '↺',
    stop: '×',
    echange: '⇄',
    liste: '★',
};

const AIDES_ACTIONS: Record<Action, string> = {
    inverse: 'Le sens du jeu change.',
    stop: 'Le joueur suivant passe son tour.',
    echange: 'Tu échanges ta main avec un joueur.',
    liste: 'Tu choisis une nouvelle liste.',
};

const JOKER = '*';

function nomDeLettre(lettre: string | null): string {
    return lettre === JOKER ? '★' : (lettre ?? '');
}

function recit(joueurs: Participant[], vue: VuePublique): string {
    const { dernier } = vue;
    if (!dernier) {
        return '';
    }
    const qui = pseudoDe(joueurs, dernier.joueur);
    const mot = dernier.mot ?? '';
    const recits: Record<string, string> = {
        pose: `${qui} pose « ${mot} ».`,
        refuse: `« ${mot} » est refusé : ${qui} pioche.`,
        deja_dit: `« ${mot} » a déjà été dit : ${qui} pioche.`,
        pioche: `${qui} pioche et passe.`,
        temps: `Temps écoulé : ${qui} pioche.`,
        donne: `${qui} distribue ses cartes bonus.`,
        gagne: `${qui} gagne la manche avec « ${mot} » !`,
        inverse: `${qui} joue Demi-tour : le sens change.`,
        stop: `${qui} joue Halte : un tour saute.`,
        echange: `${qui} échange sa main avec ${pseudoDe(joueurs, dernier.cible ?? '')}.`,
        liste: `${qui} change de liste.`,
    };
    return recits[dernier.action] ?? '';
}

function consigneCommune(joueurs: Participant[], vue: VuePublique): string {
    const qui = pseudoDe(joueurs, vue.tour);
    if (vue.phase === 'choix') {
        return `${qui} choisit la liste`;
    }
    if (vue.phase === 'jugement') {
        return 'L’arbitre réfléchit';
    }
    if (vue.phase === 'vote') {
        return 'À la table de voter';
    }
    if (vue.phase === 'don') {
        return `${qui} distribue ${String(vue.aDonner)} carte${vue.aDonner > 1 ? 's' : ''}`;
    }
    return `À ${qui} de jouer`;
}

export function EcranAbece({ salle }: PropsEcran) {
    const vue = salle.partie.publique as VuePublique;
    const { joueurs } = salle.partie;
    const secondes = useSecondes(salle.partie);
    const recents = vue.acceptes.slice(-14);
    return (
        <div class="flex min-h-0 flex-1 flex-col gap-5">
            <div class="flex items-baseline justify-between gap-6">
                <p class="font-main text-5xl text-lien">
                    {consigneCommune(joueurs, vue)}
                </p>
                <p class="text-2xl text-ardoise">
                    Manche {vue.manche} · {compter(vue.objectif, 'manche')} pour
                    gagner
                </p>
            </div>
            <div class="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 text-center">
                {vue.liste ? (
                    <p class="font-titre text-6xl font-extrabold">
                        {vue.liste}
                    </p>
                ) : (
                    <ul class="flex flex-col gap-2 text-4xl">
                        {vue.propositions.map((liste) => (
                            <li key={liste}>{liste}</li>
                        ))}
                    </ul>
                )}
                {vue.enAttente && (
                    <p class="text-5xl">
                        <span class="font-titre font-extrabold text-lien">
                            {nomDeLettre(vue.enAttente.lettre)}
                        </span>{' '}
                        « {vue.enAttente.mot} »
                    </p>
                )}
                {vue.phase === 'vote' && (
                    <p class="text-2xl text-ardoise">
                        {vue.votes.length} vote
                        {vue.votes.length > 1 ? 's' : ''} sur{' '}
                        {joueurs.length - 1}
                    </p>
                )}
                {!vue.enAttente && (
                    <p class="text-3xl">{recit(joueurs, vue)}</p>
                )}
                {secondes !== null && (
                    <p
                        class={`font-titre text-5xl font-extrabold ${secondes <= 5 ? 'text-[#ff9ec4]' : ''}`}
                    >
                        {secondes} s
                    </p>
                )}
                <ul class="flex flex-wrap justify-center gap-2">
                    {recents.map((accepte, rang) => (
                        <li
                            key={rang}
                            class="rounded-full border-2 border-brume px-3 py-1 text-xl"
                        >
                            {accepte.mot}
                        </li>
                    ))}
                </ul>
            </div>
            <ul
                class="grid gap-4"
                style={{
                    gridTemplateColumns: `repeat(${String(joueurs.length)}, minmax(0, 1fr))`,
                }}
            >
                {joueurs.map((joueur, rang) => {
                    const cartes = vue.tailles[joueur.id] ?? 0;
                    return (
                        <li
                            key={joueur.id}
                            class={`flex flex-col gap-1 rounded-2xl border-2 bg-surface p-3 ${vue.tour === joueur.id ? 'border-lien' : 'border-brume'} ${joueur.connecte ? '' : 'opacity-60'}`}
                        >
                            <span class="flex items-center gap-2">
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
                                <span class="truncate text-xl font-bold">
                                    {joueur.pseudo}
                                </span>
                            </span>
                            <span class="text-lg">
                                {cartes} carte{cartes > 1 ? 's' : ''}
                            </span>
                            <span class="text-lg text-ardoise">
                                {vue.gagnees[joueur.id] ?? 0} manche
                                {(vue.gagnees[joueur.id] ?? 0) > 1 ? 's' : ''}
                            </span>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}

type Format = 'grande' | 'moyenne' | 'petite';

const FORMATS: Record<
    Format,
    { grille: string; carte: string; lettre: string; signe: string }
> = {
    grande: {
        grille: 'grid-cols-5 gap-2',
        carte: 'h-[4.75rem] rounded-xl',
        lettre: 'text-4xl',
        signe: 'text-3xl',
    },
    moyenne: {
        grille: 'grid-cols-7 gap-1.5',
        carte: 'h-14 rounded-lg',
        lettre: 'text-2xl',
        signe: 'text-xl',
    },
    petite: {
        grille: 'grid-cols-8 gap-1',
        carte: 'h-10 rounded-md',
        lettre: 'text-lg',
        signe: 'text-base',
    },
};

function formatDe(cartes: number): Format {
    if (cartes <= 10) {
        return 'grande';
    }
    return cartes <= 21 ? 'moyenne' : 'petite';
}

function Tuile({
    carte,
    choisie,
    format,
    surClic,
}: {
    carte: CarteAbece;
    choisie: boolean;
    format: Format;
    surClic: () => void;
}) {
    const tailles = FORMATS[format];
    const petite = format === 'petite';
    let fond = 'bg-[#fffdf5]';
    if (choisie) {
        fond = '-translate-y-2 bg-[#6ee7c5]';
    } else if (carte.action) {
        fond = 'bg-[#ffd3a8]';
    } else if (carte.lettre === JOKER) {
        fond = 'bg-[#c4b5fd]';
    } else if (carte.bonus > 0) {
        fond = 'bg-[#f2e08a]';
    }
    return (
        <button
            type="button"
            aria-pressed={choisie}
            aria-label={
                carte.action
                    ? NOMS_ACTIONS[carte.action]
                    : `${carte.lettre === JOKER ? 'Joker' : (carte.lettre ?? '')}${carte.bonus > 0 ? `, bonus ${String(carte.bonus)}` : ''}`
            }
            onClick={surClic}
            class={`relative flex w-full min-w-0 flex-col items-center justify-center ${petite ? '' : 'gap-0.5'} overflow-hidden border-2 border-[#0f2240] font-titre leading-none font-extrabold text-[#0f2240] shadow-[0_0.2rem_0_#0f2240] transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2b59ff] ${tailles.carte} ${fond}`}
        >
            {carte.action ? (
                <>
                    <span class={tailles.signe} aria-hidden="true">
                        {SIGNES_ACTIONS[carte.action]}
                    </span>
                    {!petite && (
                        <span
                            class={`w-full truncate px-0.5 font-sans font-semibold ${format === 'grande' ? 'text-[0.65rem]' : 'text-[0.5rem]'}`}
                        >
                            {NOMS_COURTS[carte.action]}
                        </span>
                    )}
                </>
            ) : (
                <>
                    <span class={tailles.lettre}>
                        {nomDeLettre(carte.lettre)}
                    </span>
                    {carte.bonus > 0 && (
                        <span
                            class={
                                petite
                                    ? 'font-sans text-[0.55rem] font-bold'
                                    : `absolute top-0.5 right-0.5 rounded-full bg-[#0f2240] px-1 py-px font-sans font-bold text-white ${format === 'grande' ? 'text-xs' : 'text-[0.55rem]'}`
                            }
                        >
                            +{carte.bonus}
                        </span>
                    )}
                </>
            )}
        </button>
    );
}

export function ManetteAbece({ salle, moi, envoyer }: PropsManette) {
    const vue = salle.partie.publique as VuePublique;
    const { main } = salle.partie.privee as VuePrivee;
    const { joueurs } = salle.partie;
    const secondes = useSecondes(salle.partie);
    const [choisieId, setChoisieId] = useState('');
    const [mot, setMot] = useState('');
    const [cibles, setCibles] = useState<string[]>([]);
    const id = moi.id ?? '';
    const monTour = vue.tour === id;
    const autres = joueurs.filter((joueur) => joueur.id !== id);
    const choisie = main.find((carte) => carte.id === choisieId);
    const format = formatDe(main.length);

    const { phase, tour } = vue;
    const taille = main.length;
    useEffect(() => {
        setChoisieId('');
        setMot('');
        setCibles([]);
    }, [phase, tour, taille]);

    function coup(contenu: object) {
        envoyer({ type: 'coup', coup: contenu });
    }

    function viser(cible: string) {
        const voulues = [...cibles, cible];
        if (voulues.length < vue.aDonner) {
            setCibles(voulues);
        } else {
            coup({ type: 'donner', cibles: voulues });
        }
    }

    let consigne = finir(consigneCommune(joueurs, vue));
    if (vue.phase === 'choix' && monTour) {
        consigne = 'Choisis la liste de cette manche.';
    } else if (vue.phase === 'tour' && monTour) {
        consigne = 'À toi : touche une carte, puis écris ton mot.';
    } else if (vue.phase === 'don' && monTour) {
        consigne = `Ta lettre rapporte un bonus : donne ${String(vue.aDonner - cibles.length)} carte${vue.aDonner - cibles.length > 1 ? 's' : ''} de la pioche.`;
    } else if (vue.phase === 'vote' && !monTour) {
        consigne = vue.votes.includes(id)
            ? 'Vote enregistré.'
            : 'L’arbitre est absent : ce mot est-il valable ?';
    }

    return (
        <Cadre>
            <p class="text-sm text-ardoise">
                Manche {vue.manche} · {vue.gagnees[id] ?? 0} gagnée
                {(vue.gagnees[id] ?? 0) > 1 ? 's' : ''} sur {vue.objectif}
                {secondes !== null && ` · ${String(secondes)} s`}
            </p>
            {vue.liste && (
                <p class="font-titre text-xl leading-tight font-extrabold">
                    {vue.liste}
                </p>
            )}
            <p class="font-semibold">{consigne}</p>
            {vue.enAttente && (
                <p class="text-xl">
                    <span class="font-extrabold">
                        {nomDeLettre(vue.enAttente.lettre)}
                    </span>{' '}
                    « {vue.enAttente.mot} »
                </p>
            )}
            {vue.phase === 'choix' && monTour && (
                <div class="flex flex-col gap-2">
                    {vue.propositions.map((liste, rang) => (
                        <Bouton
                            key={liste}
                            variante="discret"
                            surClic={() => {
                                coup({ type: 'choisir', liste: rang });
                            }}
                        >
                            {liste}
                        </Bouton>
                    ))}
                </div>
            )}
            {vue.phase === 'vote' && !monTour && !vue.votes.includes(id) && (
                <div class="flex gap-2">
                    <div class="flex flex-1 flex-col">
                        <Bouton
                            surClic={() => {
                                coup({ type: 'voter', pour: true });
                            }}
                        >
                            Ça passe
                        </Bouton>
                    </div>
                    <div class="flex flex-1 flex-col">
                        <Bouton
                            variante="discret"
                            surClic={() => {
                                coup({ type: 'voter', pour: false });
                            }}
                        >
                            Refusé
                        </Bouton>
                    </div>
                </div>
            )}
            {vue.phase === 'don' && monTour && (
                <div class="flex flex-col gap-2">
                    {autres.map((joueur) => (
                        <Bouton
                            key={joueur.id}
                            variante="discret"
                            surClic={() => {
                                viser(joueur.id);
                            }}
                        >
                            Une carte à {joueur.pseudo}
                        </Bouton>
                    ))}
                </div>
            )}
            <MainLibre
                cartes={main}
                cle={`${salle.code}-abece-choc`}
                classe={`grid pt-2 pb-1 ${FORMATS[format].grille}`}
                rendu={(carte) => (
                    <Tuile
                        carte={carte}
                        format={format}
                        choisie={carte.id === choisieId}
                        surClic={() => {
                            setChoisieId(
                                carte.id === choisieId ? '' : carte.id,
                            );
                            setMot('');
                        }}
                    />
                )}
            />
            {vue.phase === 'tour' && monTour && choisie?.lettre && (
                <form
                    class="flex gap-2"
                    onSubmit={(evenement) => {
                        evenement.preventDefault();
                        coup({ type: 'poser', carte: choisie.id, mot });
                    }}
                >
                    <input
                        class="min-w-0 flex-1 rounded-lg border-2 border-encre bg-surface px-3 py-2 text-base text-encre focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bleu"
                        name="mot"
                        type="text"
                        aria-label={
                            choisie.lettre === JOKER
                                ? 'Un mot, la lettre que tu veux'
                                : `Un mot en ${choisie.lettre}`
                        }
                        placeholder={
                            choisie.lettre === JOKER
                                ? 'Joker : la lettre que tu veux…'
                                : `Un mot en ${choisie.lettre}…`
                        }
                        value={mot}
                        autoComplete="off"
                        autoFocus
                        required
                        maxLength={40}
                        onInput={(evenement) => {
                            setMot(evenement.currentTarget.value);
                        }}
                    />
                    <Bouton type="submit">Poser</Bouton>
                </form>
            )}
            {vue.phase === 'tour' && monTour && choisie?.action && (
                <div class="flex flex-col gap-2">
                    <p class="text-sm">{AIDES_ACTIONS[choisie.action]}</p>
                    {main.length === 1 ? (
                        <p class="text-sm font-semibold">
                            On ne finit pas sur une carte Action : pioche.
                        </p>
                    ) : choisie.action === 'echange' ? (
                        autres.map((joueur) => (
                            <Bouton
                                key={joueur.id}
                                variante="discret"
                                surClic={() => {
                                    coup({
                                        type: 'poser',
                                        carte: choisie.id,
                                        cible: joueur.id,
                                    });
                                }}
                            >
                                Échanger avec {joueur.pseudo} (
                                {vue.tailles[joueur.id] ?? 0})
                            </Bouton>
                        ))
                    ) : (
                        <Bouton
                            surClic={() => {
                                coup({ type: 'poser', carte: choisie.id });
                            }}
                        >
                            Jouer {NOMS_ACTIONS[choisie.action]}
                        </Bouton>
                    )}
                </div>
            )}
            {vue.phase === 'tour' && monTour && (
                <Bouton
                    variante="discret"
                    surClic={() => {
                        coup({ type: 'piocher' });
                    }}
                >
                    Piocher et passer
                </Bouton>
            )}
            {!monTour && vue.phase !== 'vote' && (
                <p class="text-sm text-ardoise">{recit(joueurs, vue)}</p>
            )}
        </Cadre>
    );
}
