import { useEffect, useState } from 'preact/hooks';
import type { Participant, PropsEcran, PropsManette } from '../temps-reel';
import { Bouton, Carte as Cadre } from '../ui';
import { pseudoDe, useSecondes } from './commun';

interface VuePublique {
    phase: 'equipes' | 'indice' | 'devine' | 'fini';
    hote: string;
    equipes: Record<string, number>;
    guides: string[];
    mots: string[];
    couleurs: (number | null)[];
    reveles: boolean[];
    tour: number;
    indice: { mot: string; nombre: number } | null;
    essais: number;
    restants: number[];
    gagnante: number | null;
    dernier: { joueur: string; action: string; mot?: string } | null;
}

interface VuePrivee {
    cle: number[] | null;
}

const NOMS_EQUIPES = ['Corail', 'Azur'];
const FONDS = [
    'bg-[#ff9ec4] text-[#0f2240]',
    'bg-[#9ed8ff] text-[#0f2240]',
    'bg-[#f2e08a] text-[#0f2240]',
    'bg-[#0f2240] text-white',
];
const LISERES = [
    'border-[#ff9ec4]',
    'border-[#9ed8ff]',
    'border-[#f2e08a]',
    'border-[#0f2240] border-dashed',
];
const TEXTES_EQUIPES = ['text-[#ff9ec4]', 'text-[#9ed8ff]'];

function nomDuNombre(nombre: number): string {
    return nombre === 10 ? '∞' : String(nombre);
}

function Grille({
    vue,
    cle,
    grande,
    surCase,
}: {
    vue: VuePublique;
    cle: number[] | null;
    grande: boolean;
    surCase?: (rang: number) => void;
}) {
    return (
        <div class={`grid grid-cols-5 ${grande ? 'gap-3' : 'gap-1'}`}>
            {vue.mots.map((mot, rang) => {
                const couleur = vue.couleurs[rang];
                const secrete = cle?.[rang];
                let style = 'border-brume bg-surface text-encre';
                if (couleur !== null && couleur !== undefined) {
                    style = `border-transparent ${FONDS[couleur] ?? ''} ${vue.reveles[rang] ? '' : 'opacity-70'}`;
                } else if (secrete !== undefined) {
                    style = `bg-surface text-encre ${LISERES[secrete] ?? ''}`;
                }
                const classes = `flex items-center justify-center text-center font-bold ${grande ? 'h-20 rounded-2xl border-4 px-2 text-2xl' : 'min-h-[min(3rem,calc((100dvh-19.5rem)/5))] rounded-lg border-2 text-[clamp(0.58rem,2.9vw,0.72rem)] leading-tight tracking-tighter'} ${style}`;
                if (!surCase || vue.reveles[rang]) {
                    return (
                        <span key={mot} class={classes}>
                            {mot}
                        </span>
                    );
                }
                return (
                    <button
                        key={mot}
                        type="button"
                        class={classes}
                        onClick={() => {
                            surCase(rang);
                        }}
                    >
                        {mot}
                    </button>
                );
            })}
        </div>
    );
}

function Equipes({
    joueurs,
    vue,
    grande,
}: {
    joueurs: Participant[];
    vue: VuePublique;
    grande: boolean;
}) {
    return (
        <div class={`grid grid-cols-2 ${grande ? 'gap-6' : 'gap-3'}`}>
            {NOMS_EQUIPES.map((nom, equipe) => (
                <div key={nom} class="flex min-w-0 flex-col gap-1">
                    <p
                        class={`font-titre font-extrabold ${grande ? 'text-3xl' : 'text-lg'} ${grande ? (TEXTES_EQUIPES[equipe] ?? '') : ''}`}
                    >
                        {nom}
                        {vue.phase !== 'equipes' &&
                            ` · ${String(vue.restants[equipe] ?? 0)}`}
                    </p>
                    <ul
                        class={
                            grande
                                ? joueurs.length > 6
                                    ? 'text-lg leading-snug'
                                    : 'text-2xl'
                                : 'text-sm'
                        }
                    >
                        {joueurs
                            .filter(
                                (joueur) => vue.equipes[joueur.id] === equipe,
                            )
                            .map((joueur) => (
                                <li
                                    key={joueur.id}
                                    class={`truncate ${joueur.connecte ? '' : 'opacity-60'}`}
                                >
                                    {joueur.pseudo}
                                    {vue.guides[equipe] === joueur.id &&
                                        ' (guide)'}
                                </li>
                            ))}
                    </ul>
                </div>
            ))}
        </div>
    );
}

function titre(joueurs: Participant[], vue: VuePublique): string {
    const equipe = NOMS_EQUIPES[vue.tour] ?? '';
    if (vue.phase === 'equipes') {
        return 'Les équipes';
    }
    if (vue.phase === 'fini') {
        return `L'équipe ${NOMS_EQUIPES[vue.gagnante ?? 0] ?? ''} gagne !`;
    }
    if (vue.phase === 'indice' || !vue.indice) {
        return `${equipe} : ${pseudoDe(joueurs, vue.guides[vue.tour] ?? '')} cherche un indice`;
    }
    return `${equipe} : ${vue.indice.mot.toUpperCase()} · ${nomDuNombre(vue.indice.nombre)}`;
}

function recit(joueurs: Participant[], vue: VuePublique): string {
    const { dernier } = vue;
    if (!dernier?.mot || dernier.action === 'indice') {
        return '';
    }
    const qui = pseudoDe(joueurs, dernier.joueur);
    const suites: Record<string, string> = {
        trouve: 'bien vu !',
        neutre: 'un mot neutre.',
        adverse: 'un mot de l’autre équipe.',
        piege: 'c’était le piège !',
    };
    return `${qui} désigne « ${dernier.mot} » : ${suites[dernier.action] ?? ''}`;
}

export function EcranFil({ salle }: PropsEcran) {
    const vue = salle.partie.publique as VuePublique;
    const { joueurs } = salle.partie;
    const secondes = useSecondes(salle.partie);
    return (
        <div class="flex min-h-0 flex-1 flex-col gap-4">
            <div class="flex items-baseline justify-between gap-6">
                <p
                    class={`font-main text-5xl ${vue.phase === 'equipes' ? 'text-lien' : (TEXTES_EQUIPES[vue.gagnante ?? vue.tour] ?? '')}`}
                >
                    {titre(joueurs, vue)}
                </p>
                <p class="text-2xl text-ardoise">
                    {recit(joueurs, vue)}
                    {secondes !== null && ` ${String(secondes)} s`}
                </p>
            </div>
            <div class="flex min-h-0 flex-1 items-center gap-8">
                {vue.phase !== 'equipes' && (
                    <div class="min-w-0 flex-[3]">
                        <Grille vue={vue} cle={null} grande />
                    </div>
                )}
                <div class="min-w-0 flex-1">
                    <Equipes joueurs={joueurs} vue={vue} grande />
                </div>
            </div>
        </div>
    );
}

export function ManetteFil({ salle, moi, envoyer }: PropsManette) {
    const vue = salle.partie.publique as VuePublique;
    const { cle } = salle.partie.privee as VuePrivee;
    const { joueurs } = salle.partie;
    const [mot, setMot] = useState('');
    const [nombre, setNombre] = useState(1);
    const id = moi.id ?? '';
    const monEquipe = vue.equipes[id] ?? 0;
    const guide = vue.guides.includes(id);
    const aMonEquipe = vue.tour === monEquipe;
    const { phase, tour } = vue;
    useEffect(() => {
        setMot('');
        setNombre(1);
    }, [phase, tour]);

    const coup = (contenu: object) => {
        envoyer({ type: 'coup', coup: contenu });
    };

    if (vue.phase === 'equipes') {
        return (
            <Cadre>
                <p class="font-semibold">
                    Tu es dans l'équipe {NOMS_EQUIPES[monEquipe]}
                    {guide ? ', et tu es son guide.' : '.'}
                </p>
                <Equipes joueurs={joueurs} vue={vue} grande={false} />
                {vue.hote === id ? (
                    <div class="flex gap-2">
                        <Bouton
                            variante="discret"
                            surClic={() => {
                                coup({ type: 'melanger' });
                            }}
                        >
                            Mélanger
                        </Bouton>
                        <div class="flex flex-1 flex-col">
                            <Bouton
                                surClic={() => {
                                    coup({ type: 'commencer' });
                                }}
                            >
                                Commencer
                            </Bouton>
                        </div>
                    </div>
                ) : (
                    <p class="text-sm text-ardoise">
                        {pseudoDe(joueurs, vue.hote)} lance la partie.
                    </p>
                )}
            </Cadre>
        );
    }

    const jeDevine = vue.phase === 'devine' && aMonEquipe && !guide;
    const jeGuide = vue.phase === 'indice' && aMonEquipe && guide;
    let consigne = titre(joueurs, vue);
    if (jeGuide) {
        consigne = 'Un seul mot, et le nombre de mots qu’il relie.';
    } else if (jeDevine && vue.indice) {
        const reste = vue.indice.nombre + 1 - vue.essais;
        const libre = vue.indice.nombre === 0 || vue.indice.nombre === 10;
        consigne = `Indice : ${vue.indice.mot.toUpperCase()} · ${nomDuNombre(vue.indice.nombre)}. Touche un mot (${libre ? 'autant d’essais que vous voulez' : `${String(reste)} essai${reste > 1 ? 's' : ''}`}).`;
    }

    return (
        <Cadre>
            <p class="text-sm text-ardoise">
                Équipe {NOMS_EQUIPES[monEquipe]}
                {guide && ' · guide'} · il vous reste{' '}
                {vue.restants[monEquipe] ?? 0} mot
                {(vue.restants[monEquipe] ?? 0) > 1 ? 's' : ''}
            </p>
            <p class="font-semibold">{consigne}</p>
            <Grille
                vue={vue}
                cle={cle}
                grande={false}
                {...(jeDevine
                    ? {
                          surCase: (rang: number) => {
                              coup({ type: 'designer', case: rang });
                          },
                      }
                    : {})}
            />
            {jeGuide && (
                <form
                    class="flex flex-col gap-2"
                    onSubmit={(evenement) => {
                        evenement.preventDefault();
                        coup({ type: 'indice', mot, nombre });
                    }}
                >
                    <div class="flex gap-2">
                        <input
                            class="min-w-0 flex-1 rounded-lg border-2 border-encre bg-surface px-3 py-2 text-base text-encre focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bleu"
                            name="indice"
                            type="text"
                            aria-label="Ton indice"
                            placeholder="Ton indice…"
                            value={mot}
                            autoComplete="off"
                            required
                            maxLength={25}
                            onInput={(evenement) => {
                                setMot(evenement.currentTarget.value);
                            }}
                        />
                        <Bouton type="submit">Donner</Bouton>
                    </div>
                    <div class="flex items-center gap-2">
                        <button
                            type="button"
                            aria-label="Un mot de moins"
                            class="h-10 flex-1 rounded-lg border-2 border-encre bg-surface text-xl font-bold text-encre"
                            onClick={() => {
                                setNombre((nombre + 10) % 11);
                            }}
                        >
                            −
                        </button>
                        <p
                            class="w-24 text-center text-sm font-semibold"
                            aria-live="polite"
                        >
                            <span class="font-titre text-xl font-extrabold">
                                {nomDuNombre(nombre)}
                            </span>{' '}
                            {nombre === 10
                                ? 'illimité'
                                : nombre > 1
                                  ? 'mots'
                                  : 'mot'}
                        </p>
                        <button
                            type="button"
                            aria-label="Un mot de plus"
                            class="h-10 flex-1 rounded-lg border-2 border-encre bg-surface text-xl font-bold text-encre"
                            onClick={() => {
                                setNombre((nombre + 1) % 11);
                            }}
                        >
                            +
                        </button>
                    </div>
                </form>
            )}
            {jeDevine && (
                <Bouton
                    variante="discret"
                    desactive={vue.essais === 0}
                    surClic={() => {
                        coup({ type: 'passer' });
                    }}
                >
                    On s’arrête là
                </Bouton>
            )}
            {!jeGuide && (
                <p class="text-sm text-ardoise">{recit(joueurs, vue)}</p>
            )}
        </Cadre>
    );
}
