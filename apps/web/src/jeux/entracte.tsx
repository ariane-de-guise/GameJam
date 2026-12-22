import type { Participant } from '../temps-reel';
import { Bouton } from '../ui';
import { Pastille } from './classement';
import { pseudoDe } from './commun';

export function Entracte({
    joueurs,
    titre,
    sousTitre,
    ordre,
    points,
    gains = {},
    unite = 'pts',
    grand,
    surSuite,
    libelle = 'Manche suivante',
}: {
    joueurs: Participant[];
    titre: string;
    sousTitre?: string;
    ordre: string[];
    points: Record<string, number>;
    gains?: Record<string, number>;
    unite?: string;
    grand: boolean;
    surSuite?: () => void;
    libelle?: string;
}) {
    return (
        <div
            class={`anim-fondu flex min-h-0 flex-1 flex-col justify-center ${grand ? 'mx-auto w-full max-w-[52rem] gap-[1.2rem]' : 'gap-3'}`}
        >
            <div class="flex flex-col">
                {sousTitre && (
                    <p
                        class={`font-main text-lien ${grand ? 'text-4xl' : 'text-xl'}`}
                    >
                        {sousTitre}
                    </p>
                )}
                <p
                    class={`anim-pop font-titre font-extrabold ${grand ? 'text-5xl' : 'text-2xl'}`}
                >
                    {titre}
                </p>
            </div>
            <ol
                class={`flex flex-col ${grand ? 'gap-[0.6rem] text-3xl' : 'gap-2 text-base'}`}
            >
                {ordre.map((id, rang) => (
                    <li
                        key={id}
                        class={`anim-entree flex items-center rounded-2xl border-2 border-encre font-semibold ${rang === 0 ? 'bg-menthe shadow-autocollant' : 'bg-surface'} ${grand ? 'gap-[1rem] px-[1.2rem] py-[0.6rem]' : 'gap-3 px-3 py-2'}`}
                        style={{ animationDelay: `${String(rang * 0.08)}s` }}
                    >
                        <span
                            class={`shrink-0 text-center font-titre font-extrabold ${grand ? 'w-[2rem]' : 'w-5'}`}
                        >
                            {rang + 1}
                        </span>
                        <Pastille
                            joueurs={joueurs}
                            id={id}
                            classe={
                                grand
                                    ? 'h-[2.8rem] w-[2.8rem] text-2xl'
                                    : 'h-8 w-8 text-sm'
                            }
                        />
                        <span class="min-w-0 flex-1 truncate">
                            {pseudoDe(joueurs, id)}
                        </span>
                        {(gains[id] ?? 0) > 0 && (
                            <span class="shrink-0 font-bold text-lien">
                                +{gains[id]}
                            </span>
                        )}
                        <span class="shrink-0 font-titre font-extrabold">
                            {points[id] ?? 0} {unite}
                        </span>
                    </li>
                ))}
            </ol>
            {surSuite && <Bouton surClic={surSuite}>{libelle}</Bouton>}
            {grand && (
                <p class="text-2xl text-ardoise">
                    La suite se lance sur un cellulaire.
                </p>
            )}
        </div>
    );
}
