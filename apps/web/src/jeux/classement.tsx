import type { Bilan, Participant } from '../temps-reel';
import { COULEURS_JOUEURS, pseudoDe } from './commun';

const CONFETTIS = Array.from({ length: 28 }, (_, rang) => ({
    gauche: (rang * 37 + 11) % 100,
    delai: (rang % 7) * 0.35,
    duree: 3.2 + (rang % 5) * 0.5,
    couleur: COULEURS_JOUEURS[rang % COULEURS_JOUEURS.length] as string,
    rond: rang % 3 === 0,
}));
const MEDAILLES = ['bg-[#f2d94a]', 'bg-[#cfd8e6]', 'bg-[#e0a878]'];
const HAUTEURS = ['h-[11rem]', 'h-[8rem]', 'h-[6rem]'];
const HAUTEURS_SERREES = ['h-[7.2rem]', 'h-[6.2rem]', 'h-[5.4rem]'];

function couleurDe(joueurs: Participant[], id: string): string {
    const rang = joueurs.findIndex((joueur) => joueur.id === id);
    return COULEURS_JOUEURS[
        Math.max(rang, 0) % COULEURS_JOUEURS.length
    ] as string;
}

export function Pastille({
    joueurs,
    id,
    classe,
}: {
    joueurs: Participant[];
    id: string;
    classe: string;
}) {
    return (
        <span
            aria-hidden="true"
            class={`flex shrink-0 items-center justify-center rounded-full border-2 border-encre font-titre font-extrabold text-[#0b1220] ${classe}`}
            style={{ backgroundColor: couleurDe(joueurs, id) }}
        >
            {pseudoDe(joueurs, id).slice(0, 1).toUpperCase()}
        </span>
    );
}

function dessous(grand: boolean, texte: string): boolean {
    return !grand && texte.length > 12;
}

function tailleTexte(grand: boolean, texte: string): string {
    if (grand) {
        return texte.length > 12 ? 'max-w-[45%] text-lg' : 'max-w-[50%]';
    }
    return texte.length > 9 ? 'max-w-[50%] text-sm' : 'max-w-[50%]';
}

function rangs(classement: string[], bilan: Bilan | null): number[] {
    const places: number[] = [];
    classement.forEach((id, rang) => {
        const precedent = classement[rang - 1];
        const points = bilan?.lignes[id]?.points ?? null;
        const egalite =
            precedent !== undefined &&
            !bilan?.departage &&
            points !== null &&
            bilan?.lignes[precedent]?.points === points;
        places.push(egalite ? (places[rang - 1] as number) : rang + 1);
    });
    return places;
}

function Confettis() {
    return (
        <div
            aria-hidden="true"
            class="pointer-events-none fixed inset-0 z-0 overflow-hidden"
        >
            {CONFETTIS.map((confetti, rang) => (
                <span
                    key={rang}
                    class={`anim-confetti absolute top-0 block h-[0.7rem] w-[0.45rem] ${confetti.rond ? 'rounded-full' : 'rounded-[0.1rem]'}`}
                    style={{
                        left: `${String(confetti.gauche)}%`,
                        backgroundColor: confetti.couleur,
                        animationDelay: `${String(confetti.delai)}s`,
                        animationDuration: `${String(confetti.duree)}s`,
                    }}
                />
            ))}
        </div>
    );
}

function Equipes({
    joueurs,
    bilan,
    grand,
}: {
    joueurs: Participant[];
    bilan: Bilan;
    grand: boolean;
}) {
    return (
        <div
            class={`grid ${grand ? 'grid-cols-2 gap-[1.5rem]' : 'grid-cols-1 gap-2'}`}
        >
            {[...(bilan.equipes ?? [])]
                .sort((a, b) => Number(b.gagnante) - Number(a.gagnante))
                .map((equipe, rang) => (
                    <section
                        key={equipe.nom}
                        aria-label={equipe.nom}
                        class={`anim-entree flex min-w-0 flex-col rounded-2xl border-2 border-encre ${equipe.gagnante ? 'bg-menthe shadow-petite' : 'bg-surface'} ${grand ? 'gap-[0.6rem] p-[1.2rem]' : 'gap-1 p-3'}`}
                        style={{ animationDelay: `${String(rang * 0.15)}s` }}
                    >
                        <p
                            class={`font-titre font-extrabold ${grand ? 'text-4xl' : 'text-xl'}`}
                        >
                            {equipe.gagnante && '★ '}
                            {equipe.nom}
                        </p>
                        <p
                            class={`font-semibold ${grand ? 'text-2xl' : 'text-sm'}`}
                        >
                            {equipe.gagnante ? 'Victoire · ' : ''}
                            {equipe.texte}
                        </p>
                        <ul
                            class={`flex flex-col ${grand ? (equipe.joueurs.length > 6 ? 'gap-[0.15rem] text-lg' : 'gap-[0.4rem] text-2xl') : 'gap-1 text-sm'}`}
                        >
                            {equipe.joueurs.map((id) => (
                                <li
                                    key={id}
                                    class="flex flex-wrap items-center justify-between gap-x-2"
                                >
                                    <span class="flex min-w-0 items-center gap-2">
                                        <Pastille
                                            joueurs={joueurs}
                                            id={id}
                                            classe={
                                                grand
                                                    ? equipe.joueurs.length > 6
                                                        ? 'h-[1.5rem] w-[1.5rem] text-sm'
                                                        : 'h-[2.2rem] w-[2.2rem] text-xl'
                                                    : 'h-6 w-6 text-xs'
                                            }
                                        />
                                        <span class="truncate font-semibold">
                                            {pseudoDe(joueurs, id)}
                                        </span>
                                    </span>
                                    <span class="ml-auto text-right text-ardoise">
                                        {[
                                            bilan.lignes[id]?.texte,
                                            bilan.lignes[id]?.detail,
                                        ]
                                            .filter(
                                                (texte) =>
                                                    texte !== undefined &&
                                                    texte !== equipe.nom &&
                                                    texte !== equipe.texte,
                                            )
                                            .join(' · ')}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </section>
                ))}
        </div>
    );
}

function Marches({
    joueurs,
    classement,
    bilan,
    places,
    serre,
}: {
    joueurs: Participant[];
    classement: string[];
    bilan: Bilan | null;
    places: number[];
    serre: boolean;
}) {
    const hauteurs = serre ? HAUTEURS_SERREES : HAUTEURS;
    const ordre = [1, 0, 2].filter((rang) => classement[rang] !== undefined);
    return (
        <div class="flex items-end justify-center gap-[1.2rem]">
            {ordre.map((rang) => {
                const id = classement[rang] as string;
                const place = (places[rang] as number) - 1;
                return (
                    <div
                        key={id}
                        class={`anim-entree flex w-[13rem] flex-col items-center ${serre ? 'gap-[0.2rem]' : 'gap-[0.5rem]'}`}
                        style={{
                            animationDelay: `${String((2 - rang) * 0.25)}s`,
                        }}
                    >
                        <Pastille
                            joueurs={joueurs}
                            id={id}
                            classe={
                                serre
                                    ? place === 0
                                        ? 'anim-pop h-[3.4rem] w-[3.4rem] text-3xl shadow-petite'
                                        : 'h-[2.8rem] w-[2.8rem] text-2xl'
                                    : place === 0
                                      ? 'anim-pop h-[5.5rem] w-[5.5rem] text-5xl shadow-petite'
                                      : 'h-[4rem] w-[4rem] text-4xl'
                            }
                        />
                        <p
                            class={`max-w-full truncate font-titre font-extrabold ${serre ? 'text-2xl' : 'text-3xl'}`}
                        >
                            {pseudoDe(joueurs, id)}
                        </p>
                        <div
                            class={`flex w-full flex-col items-center justify-start gap-[0.2rem] rounded-t-2xl border-2 border-b-0 border-encre px-[0.6rem] pt-[0.6rem] text-[#0b1220] ${MEDAILLES[place] ?? 'bg-surface'} ${hauteurs[place] ?? 'h-[4rem]'}`}
                        >
                            <span
                                class={`font-titre leading-none font-extrabold ${serre ? 'text-4xl' : 'text-5xl'}`}
                            >
                                {place + 1}
                            </span>
                            {bilan?.lignes[id] && (
                                <span
                                    class={`max-w-full text-center font-bold ${bilan.lignes[id].texte.length > 12 ? 'line-clamp-2 text-lg leading-tight' : 'truncate text-2xl'}`}
                                >
                                    {bilan.lignes[id].texte}
                                </span>
                            )}
                            {bilan?.lignes[id]?.detail &&
                                place === 0 &&
                                !serre && (
                                    <span class="line-clamp-2 max-w-full text-center text-base leading-tight">
                                        {bilan.lignes[id].detail}
                                    </span>
                                )}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}

export function Classement({
    joueurs,
    classement,
    bilan,
    grand,
    ensemble = null,
}: {
    joueurs: Participant[];
    classement: string[];
    bilan: Bilan | null;
    grand: boolean;
    ensemble?: string | null;
}) {
    const places = rangs(classement, bilan);
    const premier = classement[0];
    const equipes = (bilan?.equipes ?? []).length > 0;
    const exAequo = places.filter((place) => place === 1).length > 1;
    const aucunPoint =
        !equipes &&
        classement.length > 1 &&
        classement.every((id) => bilan?.lignes[id]?.points === 0);
    let titre = `Victoire de ${pseudoDe(joueurs, premier ?? '')}`;
    if (ensemble !== null) {
        titre = ensemble;
    } else if (bilan?.titre) {
        titre = bilan.titre;
    } else if (equipes) {
        titre = `Victoire de l’équipe ${bilan?.equipes?.find((equipe) => equipe.gagnante)?.nom ?? ''}`;
    } else if (aucunPoint) {
        titre = 'Personne n’a marqué de point';
    } else if (exAequo) {
        titre = 'Égalité en tête';
    }
    const personne = (bilan?.gagnants?.length === 0 || aucunPoint) && !equipes;
    const fete = ensemble === null && !personne;
    const podium = grand && !equipes && !personne;
    const suivants = podium ? classement.slice(3) : classement;
    const decalage = podium ? 3 : 0;

    const dense = suivants.length > (podium ? 4 : 8);
    return (
        <div
            class={`relative flex flex-col ${grand ? 'min-h-0 gap-[1.2rem]' : 'shrink-0 gap-3'}`}
            aria-label="Classement"
        >
            {fete && <Confettis />}
            <div class="relative z-10 flex flex-col">
                <p
                    class={`font-main text-lien ${grand ? 'text-4xl' : 'text-2xl'}`}
                >
                    la partie est finie
                </p>
                <h2
                    class={`anim-pop font-titre font-extrabold ${grand ? (titre.length > 30 ? 'text-4xl' : 'text-5xl') : 'text-2xl'}`}
                >
                    {titre}
                </h2>
            </div>
            {equipes && bilan && (
                <div class="relative z-10">
                    <Equipes joueurs={joueurs} bilan={bilan} grand={grand} />
                </div>
            )}
            {podium && (
                <div class="relative z-10">
                    <Marches
                        joueurs={joueurs}
                        classement={classement}
                        bilan={bilan}
                        places={places}
                        serre={suivants.length > 2}
                    />
                </div>
            )}
            {!equipes && suivants.length > 0 && (
                <ol
                    class={`relative z-10 ${grand ? `grid gap-[0.6rem] ${suivants.length === 1 ? 'mx-auto w-2/3 grid-cols-1 text-2xl' : dense ? 'grid-cols-3 text-xl' : 'grid-cols-2 text-2xl'}` : 'flex flex-col gap-2 text-base'}`}
                >
                    {suivants.map((id, rang) => {
                        const place = places[rang + decalage] as number;
                        const ligne = bilan?.lignes[id];
                        return (
                            <li
                                key={id}
                                class={`anim-entree flex items-center rounded-2xl border-2 border-encre font-semibold ${place === 1 && !equipes && !personne ? 'bg-menthe shadow-autocollant' : 'bg-surface'} ${grand ? (dense ? 'gap-[0.6rem] px-[0.8rem] py-[0.3rem]' : 'gap-[0.8rem] px-[1rem] py-[0.5rem]') : 'gap-3 px-3 py-2'}`}
                                style={{
                                    animationDelay: `${String(rang * 0.08)}s`,
                                }}
                            >
                                <span
                                    class={`shrink-0 text-center font-titre font-extrabold ${grand ? 'w-[2rem]' : 'w-5'}`}
                                >
                                    {aucunPoint ? '–' : place}
                                </span>
                                <Pastille
                                    joueurs={joueurs}
                                    id={id}
                                    classe={
                                        grand
                                            ? 'h-[2.4rem] w-[2.4rem] text-xl'
                                            : 'h-8 w-8 text-sm'
                                    }
                                />
                                <span class="flex min-w-0 flex-1 flex-col">
                                    <span
                                        class={
                                            grand
                                                ? 'truncate'
                                                : `leading-tight break-words ${pseudoDe(joueurs, id).length > 12 ? 'text-sm' : ''}`
                                        }
                                    >
                                        {pseudoDe(joueurs, id)}
                                    </span>
                                    {ligne && dessous(grand, ligne.texte) && (
                                        <span class="font-titre text-xs leading-tight font-extrabold">
                                            {ligne.texte}
                                        </span>
                                    )}
                                    {ligne?.detail && (
                                        <span
                                            class={`font-normal text-ardoise ${grand ? (podium || dense ? `truncate ${dense ? 'text-base' : 'text-lg'}` : 'text-lg leading-tight') : 'text-xs leading-tight'}`}
                                        >
                                            {ligne.detail}
                                        </span>
                                    )}
                                </span>
                                {ligne && !dessous(grand, ligne.texte) && (
                                    <span
                                        class={`shrink-0 text-right font-titre leading-tight font-extrabold ${tailleTexte(grand, ligne.texte)}`}
                                    >
                                        {ligne.texte}
                                    </span>
                                )}
                            </li>
                        );
                    })}
                </ol>
            )}
            {(bilan?.faits ?? []).length > 0 && (
                <ul
                    class={`relative z-10 flex flex-wrap text-ardoise ${grand ? 'gap-x-[2rem] text-xl' : 'mt-1 gap-x-4 text-xs'}`}
                >
                    {bilan?.faits?.map((fait) => (
                        <li key={fait}>{fait}</li>
                    ))}
                </ul>
            )}
        </div>
    );
}
