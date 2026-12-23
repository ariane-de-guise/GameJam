import { useState } from 'preact/hooks';
import type { Participant, PropsEcran, PropsManette } from '../temps-reel';
import { Bouton, Carte as Cadre } from '../ui';
import { COULEURS_JOUEURS, pseudoDe } from './commun';
import { Entracte } from './entracte';
import { MainLibre } from './main-libre';

type Couleur = 'azur' | 'menthe' | 'lavande' | 'peche';

interface CarteSP {
    id: string;
    couleur: Couleur | null;
    genre: string;
    valeur: number;
}

interface VuePublique {
    sommet: CarteSP;
    couleur: Couleur;
    sens: 1 | -1;
    tour: string;
    penalite: number;
    roulette: string | null;
    pioche: number;
    tailles: Record<string, number>;
    elimines: string[];
    limite: number;
    manche: number;
    manches: number;
    points: Record<string, number>;
    gagnant: string | null;
    rangs: string[] | null;
    dernier: {
        joueur: string;
        action: string;
        carte: CarteSP | null;
        nombre: number;
    } | null;
}

interface VuePrivee {
    main: CarteSP[];
    jouables: string[];
}

const COULEURS: { id: Couleur; nom: string; fond: string }[] = [
    { id: 'azur', nom: 'Azur', fond: '#9ed8ff' },
    { id: 'menthe', nom: 'Menthe', fond: '#6ee7c5' },
    { id: 'lavande', nom: 'Lavande', fond: '#c4b5fd' },
    { id: 'peche', nom: 'Pêche', fond: '#ffd3a8' },
];

const LIBELLES: Record<string, string> = {
    passe: 'Passe',
    inverse: 'Inverse',
    plus2: '+2',
    plus4: '+4',
    defausse: 'Jette tout',
    passe_tous: 'Passe tous',
    joker_inverse4: 'Inverse +4',
    joker6: '+6',
    joker10: '+10',
    joker_roulette: 'Roulette',
};

function fondDe(couleur: Couleur | null): string {
    return (
        COULEURS.find((candidate) => candidate.id === couleur)?.fond ??
        '#0f2240'
    );
}

function nomDe(couleur: Couleur): string {
    return COULEURS.find((candidate) => candidate.id === couleur)?.nom ?? '';
}

function libelle(carte: CarteSP): string {
    return carte.genre === 'nombre'
        ? String(carte.valeur)
        : (LIBELLES[carte.genre] ?? '?');
}

function description(carte: CarteSP): string {
    return carte.couleur
        ? `${libelle(carte)} ${nomDe(carte.couleur).toLowerCase()}`
        : `Joker ${libelle(carte)}`;
}

const TAILLES = {
    petite: 'h-20 w-14 rounded-lg text-sm',
    m4: 'h-20 w-full rounded-lg text-sm',
    m5: 'h-16 w-full rounded-lg text-xs',
    m6: 'h-12 w-full rounded-md text-[0.65rem]',
    m8: 'h-11 w-full rounded-md text-[0.55rem]',
    grande: 'h-56 w-40 rounded-3xl text-3xl',
};

const GRILLES = {
    m4: 'grid-cols-4',
    m5: 'grid-cols-5',
    m6: 'grid-cols-6',
    m8: 'grid-cols-8',
};

function CarteVue({
    carte,
    taille,
    attenuee = false,
    surClic,
}: {
    carte: CarteSP;
    taille: keyof typeof TAILLES;
    attenuee?: boolean;
    surClic?: () => void;
}) {
    const court = libelle(carte).length <= 3;
    const classes = `${TAILLES[taille]} flex shrink-0 flex-col items-center justify-center gap-1 border-2 p-1 text-center font-titre leading-tight font-extrabold ${carte.couleur ? 'border-[#0f2240] text-[#0f2240]' : 'border-[#6f8fe0] text-[#e3ebfb]'} ${attenuee ? 'opacity-40' : ''}`;
    const contenu = (
        <>
            <span class={court ? 'text-[1.8em]' : 'text-[0.78em]'}>
                {libelle(carte)}
            </span>
            {!carte.couleur && (
                <span class="grid grid-cols-2 gap-0.5" aria-hidden="true">
                    {COULEURS.map((couleur) => (
                        <span
                            key={couleur.id}
                            class="h-[0.5em] w-[0.5em] rounded-sm"
                            style={{ background: couleur.fond }}
                        />
                    ))}
                </span>
            )}
        </>
    );
    const style = { background: fondDe(carte.couleur) };
    if (!surClic) {
        return (
            <span
                class={classes}
                style={style}
                role="img"
                aria-label={description(carte)}
            >
                {contenu}
            </span>
        );
    }
    return (
        <button
            type="button"
            class={`${classes} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2b59ff]`}
            style={style}
            aria-label={description(carte)}
            onClick={surClic}
        >
            {contenu}
        </button>
    );
}

function recit(joueurs: Participant[], vue: VuePublique): string {
    const { dernier } = vue;
    if (vue.roulette) {
        return `${pseudoDe(joueurs, vue.roulette)} choisit une couleur et pioche jusqu’à la trouver.`;
    }
    if (!dernier) {
        return 'La partie commence.';
    }
    const qui = pseudoDe(joueurs, dernier.joueur);
    const cartes = `${String(dernier.nombre)} carte${dernier.nombre > 1 ? 's' : ''}`;
    if (dernier.action === 'elimine') {
        return `${qui} dépasse la limite avec ${cartes} : éliminé, sans pitié.`;
    }
    if (dernier.action === 'pioche') {
        return `${qui} pioche ${cartes}.`;
    }
    if (dernier.action === 'oubli') {
        return `${qui} a oublié d’annoncer sa dernière carte : +${String(dernier.nombre)}.`;
    }
    if (dernier.action === 'roulette') {
        return `${qui} choisit ${nomDe(vue.couleur).toLowerCase()} et pioche ${cartes}.`;
    }
    return dernier.carte
        ? `${qui} joue ${description(dernier.carte)}.`
        : `${qui} joue.`;
}

export function EcranSansPitie({ salle }: PropsEcran) {
    const vue = salle.partie.publique as VuePublique;
    const { joueurs } = salle.partie;
    if (vue.gagnant !== null && vue.rangs) {
        return (
            <Entracte
                joueurs={joueurs}
                sousTitre={`manche ${String(vue.manche)} de ${String(vue.manches)}`}
                titre={`${pseudoDe(joueurs, vue.gagnant)} remporte la manche`}
                ordre={[...vue.rangs].sort(
                    (a, b) => (vue.points[b] ?? 0) - (vue.points[a] ?? 0),
                )}
                points={vue.points}
                grand
            />
        );
    }
    return (
        <div class="flex min-h-0 flex-1 flex-col gap-6">
            <div class="flex items-baseline justify-between gap-6">
                <p class="font-main text-5xl text-lien">
                    au tour de {pseudoDe(joueurs, vue.tour)}
                </p>
                <p class="text-2xl text-ardoise">
                    {vue.manches > 1 &&
                        `Manche ${String(vue.manche)} de ${String(vue.manches)} · `}
                    Pioche : {vue.pioche} · sens{' '}
                    {vue.sens === 1 ? 'horaire' : 'inversé'}
                </p>
            </div>
            <div class="flex min-h-0 flex-1 items-center justify-center gap-10">
                <CarteVue carte={vue.sommet} taille="grande" />
                <div class="flex max-w-xl flex-col gap-4">
                    <p class="flex items-center gap-4 text-3xl font-bold">
                        Couleur demandée
                        <span
                            class="rounded-xl border-2 border-encre px-4 py-1 text-[#0f2240]"
                            style={{ background: fondDe(vue.couleur) }}
                        >
                            {nomDe(vue.couleur)}
                        </span>
                    </p>
                    {vue.penalite > 0 && (
                        <p class="font-titre text-7xl font-extrabold text-[#ff9ec4]">
                            +{vue.penalite} en attente
                        </p>
                    )}
                    <p class="text-3xl">{recit(joueurs, vue)}</p>
                    <p class="text-xl text-ardoise">
                        Les pénalités s'empilent. À {vue.limite} cartes, on est
                        éliminé.
                    </p>
                </div>
            </div>
            <ul
                class="grid gap-4"
                style={{
                    gridTemplateColumns: `repeat(${String(joueurs.length)}, minmax(0, 1fr))`,
                }}
            >
                {joueurs.map((joueur, rang) => {
                    const elimine = vue.elimines.includes(joueur.id);
                    const cartes = vue.tailles[joueur.id] ?? 0;
                    return (
                        <li
                            key={joueur.id}
                            class={`flex flex-col gap-1 rounded-2xl border-2 bg-surface p-4 ${vue.tour === joueur.id ? 'border-lien' : 'border-brume'} ${elimine || !joueur.connecte ? 'opacity-50' : ''}`}
                        >
                            <span class="flex items-center gap-3">
                                <svg
                                    aria-hidden="true"
                                    viewBox="0 0 2 2"
                                    class="h-5 w-5 shrink-0"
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
                            </span>
                            <span
                                class={`text-xl ${cartes >= vue.limite - 5 ? 'font-bold text-[#ff9ec4]' : 'text-ardoise'}`}
                            >
                                {elimine
                                    ? 'Éliminé'
                                    : `${String(cartes)} carte${cartes > 1 ? 's' : ''}`}
                                {vue.manches > 1 &&
                                    ` · ${String(vue.points[joueur.id] ?? 0)} pt${(vue.points[joueur.id] ?? 0) > 1 ? 's' : ''}`}
                            </span>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}

function ChoixCouleur({ surChoix }: { surChoix: (couleur: Couleur) => void }) {
    return (
        <div class="grid grid-cols-2 gap-2">
            {COULEURS.map((couleur) => (
                <button
                    key={couleur.id}
                    type="button"
                    class="min-h-11 rounded-xl border-2 border-[#0f2240] font-semibold text-[#0f2240] shadow-autocollant"
                    style={{ background: couleur.fond }}
                    onClick={() => {
                        surChoix(couleur.id);
                    }}
                >
                    {couleur.nom}
                </button>
            ))}
        </div>
    );
}

export function ManetteSansPitie({ salle, moi, envoyer }: PropsManette) {
    const vue = salle.partie.publique as VuePublique;
    const { main, jouables } = salle.partie.privee as VuePrivee;
    const { joueurs } = salle.partie;
    const [enAttente, setEnAttente] = useState<CarteSP | null>(null);
    const [annonce, setAnnonce] = useState(false);
    const id = moi.id ?? '';
    const elimine = vue.elimines.includes(id);
    const monTour = vue.tour === id && vue.roulette === null;
    const choisie = main.find((carte) => carte.id === enAttente?.id) ?? null;
    const adversaires = joueurs.filter(
        (joueur) => joueur.id !== id && !vue.elimines.includes(joueur.id),
    );
    const aDenoncer = elimine
        ? []
        : adversaires.filter((joueur) => vue.tailles[joueur.id] === 1);
    const peutAnnoncer =
        monTour &&
        (main.length === 2 ||
            main.some(
                (carte) =>
                    jouables.includes(carte.id) &&
                    (carte.genre === 'defausse' ||
                        (carte.genre === 'nombre' &&
                            (carte.valeur === 0 || carte.valeur === 7))),
            ));

    if (vue.gagnant !== null && vue.rangs) {
        return (
            <Entracte
                joueurs={joueurs}
                sousTitre={`manche ${String(vue.manche)} de ${String(vue.manches)}`}
                titre={`${pseudoDe(joueurs, vue.gagnant)} remporte la manche`}
                ordre={[...vue.rangs].sort(
                    (a, b) => (vue.points[b] ?? 0) - (vue.points[a] ?? 0),
                )}
                points={vue.points}
                grand={false}
                surSuite={() => {
                    envoyer({ type: 'coup', coup: { type: 'suite' } });
                }}
            />
        );
    }

    function poser(carte: CarteSP, extra: object = {}) {
        envoyer({
            type: 'coup',
            coup: {
                type: 'jouer',
                carte: carte.id,
                ...extra,
                ...(annonce && peutAnnoncer ? { annonce: true } : {}),
            },
        });
        setEnAttente(null);
        setAnnonce(false);
    }

    function toucher(carte: CarteSP) {
        const joker = !carte.couleur && carte.genre !== 'joker_roulette';
        const sept =
            carte.genre === 'nombre' && carte.valeur === 7 && main.length > 1;
        if (joker || sept) {
            setEnAttente(carte);
        } else {
            poser(carte);
        }
    }

    let consigne = `Au tour de ${pseudoDe(joueurs, vue.tour)}.`;
    if (elimine) {
        consigne = 'Tu es éliminé. Sans pitié.';
    } else if (vue.roulette === id) {
        consigne =
            'Roulette : choisis la couleur que tu pioches jusqu’à trouver.';
    } else if (monTour && vue.penalite > 0) {
        consigne = `+${String(vue.penalite)} sur toi : réponds par une carte de pioche assez forte, ou pioche.`;
    } else if (monTour) {
        consigne =
            jouables.length > 0
                ? 'À toi de jouer.'
                : 'Rien à jouer : pioche jusqu’à trouver.';
    }

    let format: 'm4' | 'm5' | 'm6' | 'm8' = 'm8';
    if (main.length <= 8) {
        format = 'm4';
    } else if (main.length <= 15) {
        format = 'm5';
    } else if (main.length <= 24) {
        format = 'm6';
    }

    return (
        <Cadre>
            <p class="flex items-center gap-2 text-sm text-ardoise">
                Couleur
                <span
                    class="rounded-md border-2 border-encre px-2 font-semibold text-[#0f2240]"
                    style={{ background: fondDe(vue.couleur) }}
                >
                    {nomDe(vue.couleur)}
                </span>
                · {main.length} carte{main.length > 1 ? 's' : ''}
            </p>
            <p class="font-semibold">{consigne}</p>
            {vue.roulette === id && (
                <ChoixCouleur
                    surChoix={(couleur) => {
                        envoyer({
                            type: 'coup',
                            coup: { type: 'couleur', couleur },
                        });
                    }}
                />
            )}
            {choisie && !choisie.couleur && (
                <div class="flex flex-col gap-2">
                    <p class="text-sm font-semibold">
                        Quelle couleur demandes-tu ?
                    </p>
                    <ChoixCouleur
                        surChoix={(couleur) => {
                            poser(choisie, { couleur });
                        }}
                    />
                </div>
            )}
            {choisie?.couleur && (
                <div class="flex flex-col gap-2">
                    <p class="text-sm font-semibold">
                        Avec qui échanges-tu ta main ?
                    </p>
                    {adversaires.map((joueur) => (
                        <Bouton
                            key={joueur.id}
                            variante="discret"
                            surClic={() => {
                                poser(choisie, { cible: joueur.id });
                            }}
                        >
                            {joueur.pseudo} ({vue.tailles[joueur.id] ?? 0}{' '}
                            cartes)
                        </Bouton>
                    ))}
                </div>
            )}
            {aDenoncer.map((joueur) => (
                <Bouton
                    key={joueur.id}
                    variante="discret"
                    surClic={() => {
                        envoyer({
                            type: 'coup',
                            coup: { type: 'denoncer', cible: joueur.id },
                        });
                    }}
                >
                    {joueur.pseudo} (1 carte) : Il n’a pas annoncé !
                </Bouton>
            ))}
            {peutAnnoncer && (
                <label class="flex min-h-11 items-center gap-3 rounded-xl border-2 border-brume px-3 font-semibold">
                    <input
                        type="checkbox"
                        class="h-5 w-5"
                        checked={annonce}
                        onChange={(evenement) => {
                            setAnnonce(evenement.currentTarget.checked);
                        }}
                    />
                    Dernière carte !
                </label>
            )}
            <MainLibre
                cartes={main}
                cle={`${salle.code}-sans-pitie`}
                classe={`grid gap-1.5 ${GRILLES[format]}`}
                rendu={(carte) =>
                    monTour && jouables.includes(carte.id) ? (
                        <CarteVue
                            carte={carte}
                            taille={format}
                            surClic={() => {
                                toucher(carte);
                            }}
                        />
                    ) : (
                        <CarteVue
                            carte={carte}
                            taille={format}
                            attenuee={monTour}
                        />
                    )
                }
            />
            {vue.roulette !== id && !elimine && (
                <Bouton
                    variante="discret"
                    desactive={
                        !monTour || (vue.penalite === 0 && jouables.length > 0)
                    }
                    surClic={() => {
                        envoyer({ type: 'coup', coup: { type: 'piocher' } });
                        setEnAttente(null);
                        setAnnonce(false);
                    }}
                >
                    {vue.penalite > 0
                        ? `Piocher ${String(vue.penalite)} cartes`
                        : 'Piocher'}
                </Bouton>
            )}
        </Cadre>
    );
}
