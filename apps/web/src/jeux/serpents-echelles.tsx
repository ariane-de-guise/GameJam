import type { Participant, PropsEcran, PropsManette } from '../temps-reel';
import { Bouton, Carte } from '../ui';
import { COULEURS_JOUEURS, pseudoDe } from './commun';

interface Lancer {
    joueur: string;
    de: number;
    depart: number;
    cible: number;
    arrivee: number;
    saut: 'echelle' | 'serpent' | null;
}

interface VuePublique {
    sauts: Record<string, number>;
    positions: Record<string, number>;
    dernier: Lancer | null;
    gagnant: string | null;
}

const COTE = 10;

function centre(numero: number): { x: number; y: number } {
    const rangee = Math.floor((numero - 1) / COTE);
    const colonne = (numero - 1) % COTE;
    return {
        x: (rangee % 2 === 0 ? colonne : COTE - 1 - colonne) + 0.5,
        y: COTE - rangee - 0.5,
    };
}

function recit(joueurs: Participant[], lancer: Lancer | null): string {
    if (!lancer) {
        return 'Les pions attendent au pied du plateau.';
    }
    const qui = pseudoDe(joueurs, lancer.joueur);
    if (lancer.cible > 100) {
        return `${qui} fait ${String(lancer.de)} : il faut le compte exact, le pion reste sur ${String(lancer.depart)}.`;
    }
    if (lancer.saut === 'echelle') {
        return `${qui} fait ${String(lancer.de)}, trouve une échelle et grimpe de ${String(lancer.cible)} à ${String(lancer.arrivee)}.`;
    }
    if (lancer.saut === 'serpent') {
        return `${qui} fait ${String(lancer.de)}, tombe sur un serpent et glisse de ${String(lancer.cible)} à ${String(lancer.arrivee)}.`;
    }
    return `${qui} fait ${String(lancer.de)} et avance à la case ${String(lancer.arrivee)}.`;
}

function Plateau({
    vue,
    joueurs,
}: {
    vue: VuePublique;
    joueurs: Participant[];
}) {
    const cases = Array.from({ length: COTE * COTE }, (_, rang) => rang + 1);
    const sauts = Object.entries(vue.sauts).map(([depart, arrivee]) => ({
        de: centre(Number(depart)),
        a: centre(arrivee),
        echelle: arrivee > Number(depart),
    }));
    return (
        <svg
            role="img"
            aria-label="Plateau de 100 cases, avec ses échelles et ses serpents"
            viewBox="0 0 10 10"
            class="h-full w-full rounded-2xl border-2 border-encre font-sans"
        >
            {cases.map((numero) => {
                const { x, y } = centre(numero);
                return (
                    <g key={numero}>
                        <rect
                            x={x - 0.5}
                            y={y - 0.5}
                            width="1"
                            height="1"
                            fill={
                                (Math.floor(x) + Math.floor(y)) % 2 === 0
                                    ? '#172339'
                                    : '#111b2f'
                            }
                        />
                        <text
                            x={x - 0.42}
                            y={y - 0.2}
                            font-size="0.22"
                            font-weight="700"
                            fill="#a9b8d6"
                        >
                            {numero === 100 ? 'Fin' : numero}
                        </text>
                    </g>
                );
            })}
            {sauts.map((saut, rang) => (
                <line
                    key={rang}
                    x1={saut.de.x}
                    y1={saut.de.y}
                    x2={saut.a.x}
                    y2={saut.a.y}
                    stroke={saut.echelle ? '#ffd3a8' : '#6ee7c5'}
                    stroke-width={saut.echelle ? 0.22 : 0.14}
                    stroke-linecap="round"
                    stroke-dasharray={saut.echelle ? '0.08 0.16' : undefined}
                    opacity="0.9"
                />
            ))}
            {sauts
                .filter((saut) => !saut.echelle)
                .map((saut, rang) => (
                    <circle
                        key={rang}
                        cx={saut.de.x}
                        cy={saut.de.y}
                        r="0.14"
                        fill="#6ee7c5"
                    />
                ))}
            {joueurs.map((joueur, rang) => {
                const position = vue.positions[joueur.id];
                if (position === undefined) {
                    return null;
                }
                const { x: colonne, y } = centre(Math.max(1, position));
                const x = position === 0 ? colonne - 0.75 : colonne;
                const decalage =
                    position === 0
                        ? 0
                        : (rang - (joueurs.length - 1) / 2) * 0.16;
                return (
                    <g key={joueur.id}>
                        <circle
                            cx={x + decalage}
                            cy={y + 0.12}
                            r="0.27"
                            fill={
                                COULEURS_JOUEURS[rang % COULEURS_JOUEURS.length]
                            }
                            stroke="#e3ebfb"
                            stroke-width="0.05"
                        />
                        <text
                            x={x + decalage}
                            y={y + 0.21}
                            font-size="0.26"
                            font-weight="800"
                            text-anchor="middle"
                            fill="#0f2240"
                        >
                            {joueur.pseudo.slice(0, 1).toUpperCase()}
                        </text>
                    </g>
                );
            })}
        </svg>
    );
}

export function EcranSerpents({ salle }: PropsEcran) {
    const vue = salle.partie.publique as VuePublique;
    const attendu = salle.partie.attendus[0];
    return (
        <div class="flex min-h-0 flex-1 gap-10">
            <div class="aspect-square h-full shrink-0">
                <Plateau vue={vue} joueurs={salle.partie.joueurs} />
            </div>
            <div class="flex min-w-0 flex-1 flex-col gap-6">
                <p class="font-main text-5xl text-lien">
                    {attendu === undefined
                        ? 'partie terminée'
                        : `au tour de ${pseudoDe(salle.partie.joueurs, attendu)}`}
                </p>
                {vue.dernier && (
                    <div class="flex items-center gap-6">
                        <span class="flex h-24 w-24 -rotate-6 items-center justify-center rounded-2xl bg-encre font-titre text-6xl font-extrabold text-ciel">
                            {vue.dernier.de}
                        </span>
                    </div>
                )}
                <p class="text-3xl">
                    {recit(salle.partie.joueurs, vue.dernier)}
                </p>
                <ul class="mt-auto flex flex-col gap-3 text-2xl font-semibold">
                    {salle.partie.joueurs.map((joueur, rang) => (
                        <li key={joueur.id} class="flex items-center gap-4">
                            <svg
                                aria-hidden="true"
                                viewBox="0 0 2 2"
                                class="h-7 w-7"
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
                            <span class="flex-1 truncate">{joueur.pseudo}</span>
                            <span>
                                {(vue.positions[joueur.id] ?? 0) === 0
                                    ? 'au départ'
                                    : `case ${String(vue.positions[joueur.id])}`}
                            </span>
                        </li>
                    ))}
                </ul>
                <p class="text-xl text-ardoise">
                    Un 6 fait rejouer. Il faut le compte exact pour finir.
                </p>
            </div>
        </div>
    );
}

export function ManetteSerpents({ salle, moi, envoyer }: PropsManette) {
    const vue = salle.partie.publique as VuePublique;
    const attendu = salle.partie.attendus[0];
    const monTour = attendu === moi.id;
    return (
        <Carte>
            <p class="font-titre text-2xl font-extrabold">
                {monTour
                    ? 'À toi!'
                    : `Au tour de ${pseudoDe(salle.partie.joueurs, attendu ?? '')}`}
            </p>
            <p class="text-ardoise">
                {(vue.positions[moi.id ?? ''] ?? 0) === 0
                    ? 'Ton pion attend au pied du plateau.'
                    : `Tu es sur la case ${String(vue.positions[moi.id ?? ''])}.`}
            </p>
            <Bouton
                desactive={!monTour}
                surClic={() => {
                    envoyer({ type: 'coup', coup: { type: 'lancer' } });
                }}
            >
                Lancer le dé
            </Bouton>
            <p class="text-sm text-ardoise">
                {recit(salle.partie.joueurs, vue.dernier)}
            </p>
        </Carte>
    );
}
