import { useState } from 'preact/hooks';
import type { Participant, PropsEcran, PropsManette } from '../temps-reel';
import { Bouton, Carte as Cadre } from '../ui';
import { type Carte, CarteVue } from './cartes';
import { COULEURS_JOUEURS, pseudoDe } from './commun';
import { MainLibre } from './main-libre';
import { compter } from '../typographie';

interface Resultat {
    gains: Record<string, number>;
    montrees: Record<string, { cartes: Carte[]; categorie: number }>;
}

interface VuePublique {
    phase: 'encheres' | 'abattage' | 'fini';
    main: number;
    blindes: { petite: number; grosse: number };
    donneur: string;
    tour: string;
    communes: Carte[];
    pot: number;
    mises: Record<string, number>;
    jetons: Record<string, number>;
    couches: string[];
    elimines: string[];
    miseCourante: number;
    resultat: Resultat | null;
    dernier: { joueur: string; action: string } | null;
}

interface VuePrivee {
    main: Carte[];
    aSuivre: number;
    relanceMin: number;
    relanceMax: number;
}

const CATEGORIES = [
    'Carte haute',
    'Paire',
    'Deux paires',
    'Brelan',
    'Suite',
    'Couleur',
    'Main pleine',
    'Carré',
    'Quinte flush',
];

const ACTIONS: Record<string, string> = {
    se_couche: 'se couche',
    parole: 'dit parole',
    suit: 'suit',
    relance: 'relance',
    tapis: 'fait tapis',
};

function gagnants(joueurs: Participant[], resultat: Resultat): string {
    return Object.entries(resultat.gains)
        .filter(([, gain]) => gain > 0)
        .map(
            ([joueur, gain]) =>
                `${pseudoDe(joueurs, joueur)} gagne ${compter(gain, 'jeton')}`,
        )
        .join(' · ');
}

function recit(joueurs: Participant[], vue: VuePublique): string {
    if (vue.phase !== 'encheres' && vue.resultat) {
        return gagnants(joueurs, vue.resultat);
    }
    if (!vue.dernier) {
        return 'Les blindes sont posées.';
    }
    return `${pseudoDe(joueurs, vue.dernier.joueur)} ${ACTIONS[vue.dernier.action] ?? 'joue'}.`;
}

function statut(vue: VuePublique, joueur: string): string {
    if (vue.elimines.includes(joueur)) {
        return 'éliminé';
    }
    if (vue.phase !== 'encheres') {
        const gain = vue.resultat?.gains[joueur] ?? 0;
        return gain > 0 ? `+${String(gain)}` : String(gain);
    }
    if (vue.couches.includes(joueur)) {
        return 'couché';
    }
    if (vue.jetons[joueur] === 0) {
        return 'tapis';
    }
    const mise = vue.mises[joueur] ?? 0;
    return mise > 0 ? `mise : ${String(mise)}` : '';
}

export function EcranPoker({ salle }: PropsEcran) {
    const vue = salle.partie.publique as VuePublique;
    const { joueurs } = salle.partie;
    const enCours = vue.phase === 'encheres';
    return (
        <div class="flex min-h-0 flex-1 flex-col gap-5">
            <div class="flex items-baseline justify-between gap-6">
                <p class="font-main text-5xl text-lien">
                    {enCours
                        ? `À ${pseudoDe(joueurs, vue.tour)} de parler`
                        : 'Abattage'}
                </p>
                <p class="text-2xl text-ardoise">
                    Main {vue.main} · blindes {vue.blindes.petite}/
                    {vue.blindes.grosse}
                </p>
            </div>
            <div class="flex min-h-0 flex-1 flex-col items-center justify-center gap-4">
                <div class="flex gap-3">
                    {vue.communes.map((carte) => (
                        <div key={carte.id} class="anim-pop">
                            <CarteVue carte={carte} taille="grande" />
                        </div>
                    ))}
                    {Array.from(
                        { length: 5 - vue.communes.length },
                        (_, rang) => (
                            <div
                                key={rang}
                                aria-hidden="true"
                                class="h-44 w-32 rounded-2xl border-[0.15rem] border-dashed border-brume/60"
                            />
                        ),
                    )}
                </div>
                {enCours && (
                    <p class="anim-pop rounded-full border-2 border-encre bg-peche px-[1.4rem] py-[0.2rem] font-titre text-4xl font-extrabold">
                        Pot : {vue.pot}
                    </p>
                )}
                <p class="text-3xl">{recit(joueurs, vue)}</p>
            </div>
            <ul
                class="grid gap-4"
                style={{
                    gridTemplateColumns: `repeat(${String(joueurs.length)}, minmax(0, 1fr))`,
                }}
            >
                {joueurs.map((joueur, rang) => {
                    const montree = enCours
                        ? undefined
                        : vue.resultat?.montrees[joueur.id];
                    const efface =
                        vue.elimines.includes(joueur.id) ||
                        (enCours && vue.couches.includes(joueur.id)) ||
                        !joueur.connecte;
                    return (
                        <li
                            key={joueur.id}
                            class={`flex min-w-0 flex-col gap-1 rounded-2xl border-2 bg-surface p-3 ${enCours && vue.tour === joueur.id ? 'border-lien' : 'border-brume'} ${efface ? 'opacity-50' : ''}`}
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
                                <span class="min-w-0 truncate text-xl font-bold">
                                    {joueur.pseudo}
                                </span>
                                {vue.donneur === joueur.id && (
                                    <span class="shrink-0 rounded-full border-2 border-brume px-2 text-sm">
                                        D
                                    </span>
                                )}
                            </span>
                            <span class="text-lg">
                                {compter(vue.jetons[joueur.id] ?? 0, 'jeton')}
                            </span>
                            <span class="min-h-7 text-lg text-ardoise">
                                {statut(vue, joueur.id)}
                            </span>
                            {montree && (
                                <span class="flex flex-wrap items-center gap-x-2 gap-y-1">
                                    {montree.cartes.map((carte) => (
                                        <CarteVue
                                            key={carte.id}
                                            carte={carte}
                                            taille="petite"
                                        />
                                    ))}
                                    <span class="text-base">
                                        {CATEGORIES[montree.categorie]}
                                    </span>
                                </span>
                            )}
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}

export function ManettePoker({ salle, moi, envoyer }: PropsManette) {
    const vue = salle.partie.publique as VuePublique;
    const prive = salle.partie.privee as VuePrivee;
    const { joueurs } = salle.partie;
    const [voulu, setVoulu] = useState(0);
    const id = moi.id ?? '';
    const elimine = vue.elimines.includes(id);
    const monTour = vue.phase === 'encheres' && vue.tour === id;
    const peutRelancer = prive.relanceMax > vue.miseCourante;
    const plancher = Math.min(prive.relanceMin, prive.relanceMax);
    const montant = Math.min(Math.max(voulu, plancher), prive.relanceMax);

    function coup(contenu: object) {
        envoyer({ type: 'coup', coup: contenu });
        setVoulu(0);
    }

    let consigne = `À ${pseudoDe(joueurs, vue.tour)} de parler.`;
    if (elimine) {
        consigne = 'Tu n’as plus de jetons : tu regardes la fin de la partie.';
    } else if (vue.phase !== 'encheres') {
        consigne = vue.resultat ? gagnants(joueurs, vue.resultat) : '';
    } else if (monTour) {
        consigne =
            prive.aSuivre > 0
                ? `À toi : ${compter(prive.aSuivre, 'jeton')} pour suivre.`
                : 'À toi de parler.';
    } else if (vue.couches.includes(id)) {
        consigne = 'Tu es couché pour cette main.';
    }

    return (
        <Cadre>
            <p class="text-sm text-ardoise">
                Main {vue.main} · blindes {vue.blindes.petite}/
                {vue.blindes.grosse}
                {vue.phase === 'encheres' && ` · pot : ${String(vue.pot)}`}
            </p>
            <p class="font-semibold">{consigne}</p>
            <div class="flex items-center gap-3">
                <MainLibre
                    cartes={prive.main}
                    cle={`${salle.code}-poker-de-cuisine`}
                    classe="flex gap-3"
                    rendu={(carte) => (
                        <CarteVue carte={carte} taille="moyenne" />
                    )}
                />
                <p class="text-lg font-bold">
                    {compter(vue.jetons[id] ?? 0, 'jeton')}
                </p>
            </div>
            {monTour && (
                <div class="flex flex-col gap-2">
                    <Bouton
                        surClic={() => {
                            coup({ type: 'suivre' });
                        }}
                    >
                        {prive.aSuivre > 0
                            ? `Suivre ${String(prive.aSuivre)}`
                            : 'Parole'}
                    </Bouton>
                    {peutRelancer && (
                        <>
                            {prive.relanceMax > plancher && (
                                <input
                                    type="range"
                                    class="h-9 w-full"
                                    aria-label="Montant de la relance"
                                    min={plancher}
                                    max={prive.relanceMax}
                                    step={vue.blindes.petite}
                                    value={montant}
                                    onInput={(evenement) => {
                                        setVoulu(
                                            Number(
                                                evenement.currentTarget.value,
                                            ),
                                        );
                                    }}
                                />
                            )}
                            <div class="flex gap-2">
                                <div class="flex flex-1 flex-col">
                                    <Bouton
                                        variante="discret"
                                        surClic={() => {
                                            coup({ type: 'relancer', montant });
                                        }}
                                    >
                                        {montant === prive.relanceMax
                                            ? `Tapis (${String(montant)})`
                                            : `Relancer à ${String(montant)}`}
                                    </Bouton>
                                </div>
                                {montant !== prive.relanceMax && (
                                    <Bouton
                                        variante="discret"
                                        surClic={() => {
                                            setVoulu(prive.relanceMax);
                                        }}
                                    >
                                        Max
                                    </Bouton>
                                )}
                            </div>
                        </>
                    )}
                    <Bouton
                        variante="discret"
                        surClic={() => {
                            coup({ type: 'coucher' });
                        }}
                    >
                        Se coucher
                    </Bouton>
                </div>
            )}
            {vue.phase === 'abattage' && !elimine && (
                <Bouton
                    surClic={() => {
                        coup({ type: 'suite' });
                    }}
                >
                    {joueurs.length - vue.elimines.length === 1
                        ? 'Voir le classement'
                        : 'Main suivante'}
                </Bouton>
            )}
        </Cadre>
    );
}
