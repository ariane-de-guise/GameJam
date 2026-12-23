import { useEffect, useState } from 'preact/hooks';
import type { Participant, PropsEcran, PropsManette } from '../temps-reel';
import { Bouton, Carte as Cadre, Champ } from '../ui';
import { COULEURS_JOUEURS, pseudoDe, useSecondes } from './commun';

interface VuePublique {
    phase: 'indice' | 'pose' | 'revelation' | 'fini';
    tour: number;
    tours: number;
    etape: number;
    donneur: string;
    poses: string[];
    indices: string[];
    pions: Record<string, number[]>;
    cible: number | null;
    points: Record<string, number>;
    gains: Record<string, number>;
}

interface VuePrivee {
    options: number[];
    cible: number | null;
}

const COLONNES = 30;
const RANGEES = 16;
const ZONE_LARGEUR = 5;
const ZONE_HAUTEUR = 4;

function couleurDe(nuance: number): string {
    const colonne = nuance % COLONNES;
    const rangee = Math.floor(nuance / COLONNES);
    return `hsl(${String(colonne * 12)}deg 85% ${String(90 - rangee * 4.4)}%)`;
}

function ecart(a: number, b: number): number {
    const colonnes = Math.abs((a % COLONNES) - (b % COLONNES));
    return Math.max(
        Math.min(colonnes, COLONNES - colonnes),
        Math.abs(Math.floor(a / COLONNES) - Math.floor(b / COLONNES)),
    );
}

function Pastille({ nuance, taille }: { nuance: number; taille: string }) {
    return (
        <span
            class={`inline-block shrink-0 rounded-xl border-2 border-encre ${taille}`}
            style={{ backgroundColor: couleurDe(nuance) }}
        />
    );
}

function titre(joueurs: Participant[], vue: VuePublique): string {
    const qui = pseudoDe(joueurs, vue.donneur);
    if (vue.phase === 'indice') {
        return `${qui} cherche son ${vue.etape === 1 ? 'premier' : 'second'} indice`;
    }
    if (vue.phase === 'pose') {
        return 'Posez vos pions, tous en même temps';
    }
    return `La nuance de ${qui}`;
}

export function EcranNuancier({ salle }: PropsEcran) {
    const vue = salle.partie.publique as VuePublique;
    const { joueurs } = salle.partie;
    const secondes = useSecondes(salle.partie);
    const occupants = new Map<number, number>();
    joueurs.forEach((joueur, rang) => {
        for (const pion of vue.pions[joueur.id] ?? []) {
            occupants.set(pion, rang);
        }
    });
    return (
        <div class="flex min-h-0 flex-1 flex-col gap-3">
            <div class="flex items-baseline justify-between gap-6">
                <p class="font-main text-4xl text-lien">
                    {titre(joueurs, vue)}
                    {vue.indices.length > 0 && (
                        <span class="font-titre font-extrabold text-encre">
                            {' '}
                            {vue.indices
                                .map((indice) => `« ${indice} »`)
                                .join(' · ')}
                        </span>
                    )}
                </p>
                <p class="shrink-0 text-2xl text-ardoise">
                    Tour {vue.tour} de {vue.tours}
                    {secondes !== null && ` · ${String(secondes)} s`}
                </p>
            </div>
            <div
                class="grid"
                style={{
                    gridTemplateColumns: `repeat(${String(COLONNES)}, minmax(0, 1fr))`,
                }}
            >
                {Array.from({ length: COLONNES * RANGEES }, (_, nuance) => {
                    const occupant = occupants.get(nuance);
                    const proche =
                        vue.cible !== null && ecart(nuance, vue.cible) <= 1;
                    return (
                        <span
                            key={nuance}
                            class={`flex h-7 items-center justify-center ${nuance === vue.cible ? 'z-10 outline-[0.25rem] outline-white' : ''} ${proche ? 'brightness-110' : ''}`}
                            style={{ backgroundColor: couleurDe(nuance) }}
                        >
                            {occupant !== undefined && (
                                <svg
                                    viewBox="0 0 4 4"
                                    class="h-5 w-5"
                                    aria-hidden="true"
                                >
                                    <circle
                                        cx="2"
                                        cy="2"
                                        r="1.5"
                                        fill={
                                            COULEURS_JOUEURS[
                                                occupant %
                                                    COULEURS_JOUEURS.length
                                            ]
                                        }
                                        stroke="#0f2240"
                                        stroke-width="0.6"
                                    />
                                </svg>
                            )}
                        </span>
                    );
                })}
            </div>
            <ul class="flex flex-wrap gap-x-6 gap-y-1 text-xl">
                {joueurs.map((joueur, rang) => {
                    const gain = vue.gains[joueur.id];
                    const cherche =
                        vue.phase === 'pose' &&
                        joueur.id !== vue.donneur &&
                        !vue.poses.includes(joueur.id);
                    return (
                        <li
                            key={joueur.id}
                            aria-current={cherche}
                            class={`flex items-center gap-2 rounded-lg px-2 ${joueur.connecte ? '' : 'opacity-60'} ${cherche ? 'outline-[0.2rem] outline-white' : ''}`}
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
                            </span>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}

function Selecteur({
    pris,
    surChoix,
}: {
    pris: number[];
    surChoix: (nuance: number) => void;
}) {
    const [zone, setZone] = useState<number | null>(null);
    const [choisie, setChoisie] = useState<number | null>(null);
    const zonesParRangee = COLONNES / ZONE_LARGEUR;
    if (zone === null) {
        return (
            <div class="flex flex-col gap-2">
                <p class="text-sm">Touche d’abord une région du nuancier.</p>
                <div class="grid grid-cols-6 gap-1">
                    {Array.from(
                        { length: zonesParRangee * (RANGEES / ZONE_HAUTEUR) },
                        (_, rang) => {
                            const colonne =
                                (rang % zonesParRangee) * ZONE_LARGEUR + 2;
                            const rangee =
                                Math.floor(rang / zonesParRangee) *
                                    ZONE_HAUTEUR +
                                1;
                            return (
                                <button
                                    key={rang}
                                    type="button"
                                    aria-label={`Région ${String(rang + 1)}`}
                                    class="h-12 rounded-lg border-2 border-encre"
                                    style={{
                                        backgroundColor: couleurDe(
                                            rangee * COLONNES + colonne,
                                        ),
                                    }}
                                    onClick={() => {
                                        setZone(rang);
                                    }}
                                />
                            );
                        },
                    )}
                </div>
            </div>
        );
    }
    const departColonne = (zone % zonesParRangee) * ZONE_LARGEUR;
    const departRangee = Math.floor(zone / zonesParRangee) * ZONE_HAUTEUR;
    return (
        <div class="flex flex-col gap-2">
            <div class="grid grid-cols-5 gap-1">
                {Array.from(
                    { length: ZONE_LARGEUR * ZONE_HAUTEUR },
                    (_, rang) => {
                        const nuance =
                            (departRangee + Math.floor(rang / ZONE_LARGEUR)) *
                                COLONNES +
                            departColonne +
                            (rang % ZONE_LARGEUR);
                        return (
                            <button
                                key={nuance}
                                type="button"
                                aria-label={`Nuance ${String(nuance + 1)}`}
                                aria-pressed={nuance === choisie}
                                disabled={pris.includes(nuance)}
                                class={`h-14 rounded-lg border-4 disabled:opacity-30 ${nuance === choisie ? 'border-encre' : 'border-transparent'}`}
                                style={{ backgroundColor: couleurDe(nuance) }}
                                onClick={() => {
                                    setChoisie(nuance);
                                }}
                            />
                        );
                    },
                )}
            </div>
            <div class="flex gap-2">
                <Bouton
                    variante="discret"
                    surClic={() => {
                        setZone(null);
                        setChoisie(null);
                    }}
                >
                    Autre région
                </Bouton>
                <div class="flex flex-1 flex-col">
                    <Bouton
                        desactive={choisie === null}
                        surClic={() => {
                            if (choisie !== null) {
                                surChoix(choisie);
                            }
                        }}
                    >
                        Poser mon pion
                    </Bouton>
                </div>
            </div>
        </div>
    );
}

export function ManetteNuancier({ salle, moi, envoyer }: PropsManette) {
    const vue = salle.partie.publique as VuePublique;
    const prive = salle.partie.privee as VuePrivee;
    const { joueurs } = salle.partie;
    const secondes = useSecondes(salle.partie);
    const [mot, setMot] = useState('');
    const [option, setOption] = useState(0);
    const id = moi.id ?? '';
    const jeDonne = vue.donneur === id;
    const mesPions = vue.pions[id] ?? [];
    const { phase, etape, tour } = vue;
    useEffect(() => {
        setMot('');
        setOption(0);
    }, [phase, etape, tour]);

    const coup = (contenu: object) => {
        envoyer({ type: 'coup', coup: contenu });
    };

    const entete = (
        <p class="text-sm text-ardoise">
            Tour {vue.tour} de {vue.tours} · {vue.points[id] ?? 0} point
            {(vue.points[id] ?? 0) > 1 ? 's' : ''}
            {secondes !== null && ` · ${String(secondes)} s`}
        </p>
    );
    const indices = vue.indices.map((indice) => `« ${indice} »`).join(' · ');

    if (vue.phase === 'indice' && jeDonne) {
        return (
            <Cadre>
                {entete}
                <p class="font-semibold">
                    {vue.etape === 1
                        ? 'Choisis une nuance, puis décris-la en un seul mot, sans nom de couleur.'
                        : 'Précise en deux mots au plus, ou passe.'}
                </p>
                {vue.etape === 1 ? (
                    <div class="flex gap-2">
                        {prive.options.map((nuance, rang) => (
                            <button
                                key={nuance}
                                type="button"
                                aria-label={`Nuance ${String(rang + 1)}`}
                                aria-pressed={rang === option}
                                class={`h-16 flex-1 rounded-xl border-4 ${rang === option ? 'border-encre' : 'border-transparent'}`}
                                style={{ backgroundColor: couleurDe(nuance) }}
                                onClick={() => {
                                    setOption(rang);
                                }}
                            />
                        ))}
                    </div>
                ) : (
                    prive.cible !== null && (
                        <Pastille nuance={prive.cible} taille="h-16 w-full" />
                    )
                )}
                <form
                    class="flex flex-col gap-2"
                    onSubmit={(evenement) => {
                        evenement.preventDefault();
                        coup({ type: 'indice', mot, option });
                    }}
                >
                    <Champ
                        etiquette={
                            vue.etape === 1 ? 'Ton indice' : 'Ton second indice'
                        }
                        nom="indice"
                        type="text"
                        valeur={mot}
                        surSaisie={setMot}
                        autoComplete="off"
                        maxLength={30}
                    />
                    <Bouton type="submit">Donner l’indice</Bouton>
                </form>
                {vue.etape === 2 && (
                    <Bouton
                        variante="discret"
                        surClic={() => {
                            coup({ type: 'passer' });
                        }}
                    >
                        Pas de second indice
                    </Bouton>
                )}
            </Cadre>
        );
    }

    if (vue.phase === 'pose' && !jeDonne && !vue.poses.includes(id)) {
        return (
            <Cadre>
                {entete}
                <p class="font-semibold">
                    {indices} : où est la nuance de{' '}
                    {pseudoDe(joueurs, vue.donneur)} ?
                </p>
                <Selecteur
                    key={`${String(vue.tour)}-${String(vue.etape)}-${String(mesPions.length)}`}
                    pris={Object.values(vue.pions).flat()}
                    surChoix={(nuance) => {
                        coup({ type: 'poser', case: nuance });
                    }}
                />
            </Cadre>
        );
    }

    return (
        <Cadre>
            {entete}
            <p class="font-semibold">
                {vue.phase === 'pose' && !jeDonne
                    ? 'Pion posé. On attend les autres'
                    : titre(joueurs, vue)}
                {indices && ` : ${indices}`}
            </p>
            {(vue.cible ?? prive.cible) !== null && (
                <Pastille
                    nuance={(vue.cible ?? prive.cible) as number}
                    taille="h-16 w-full"
                />
            )}
            {mesPions.length > 0 && (
                <p class="flex items-center gap-2 text-sm">
                    Tes pions :
                    {mesPions.map((pion) => (
                        <Pastille key={pion} nuance={pion} taille="h-8 w-8" />
                    ))}
                </p>
            )}
            {vue.phase === 'revelation' && (
                <>
                    <p>
                        Tu gagnes {vue.gains[id] ?? 0} point
                        {(vue.gains[id] ?? 0) > 1 ? 's' : ''}.
                    </p>
                    <Bouton
                        surClic={() => {
                            coup({ type: 'suite' });
                        }}
                    >
                        {vue.tour === vue.tours
                            ? 'Voir le classement'
                            : 'Tour suivant'}
                    </Bouton>
                </>
            )}
        </Cadre>
    );
}
