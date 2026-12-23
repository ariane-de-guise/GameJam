import { useEffect, useState } from 'preact/hooks';
import type { PropsEcran, PropsManette } from '../temps-reel';
import { Bouton, Carte as Cadre } from '../ui';
import { COULEURS_JOUEURS, useSecondes } from './commun';
import { TERRES } from './monde';
import { CarteGoogle, Rue } from './rue';
import { compter } from '../typographie';

interface Position {
    lat: number;
    lon: number;
}

interface Lieu extends Position {
    nom: string;
    auteur?: string;
    licence?: string;
}

interface VuePublique {
    phase: 'devine' | 'revelation' | 'fini';
    manche: number;
    manches: number;
    photo: number | null;
    rue: Position | null;
    repondu: string[];
    lieu: Lieu | null;
    reponses: Record<string, Position & { km: number }> | null;
    points: Record<string, number>;
    gains: Record<string, number>;
}

interface VuePrivee {
    reponse: Position | null;
}

interface Epingle extends Position {
    couleur: string;
    cible?: boolean;
}

interface Cadrage {
    lon: number;
    lat: number;
    zoom: number;
}

const MONDE: Cadrage = { lon: 0, lat: 0, zoom: 1 };
const ZOOM_MAX = 16;

function fenetre({ lon, lat, zoom }: Cadrage) {
    const largeur = 360 / zoom;
    const hauteur = 180 / zoom;
    const gauche = Math.min(
        360 - largeur,
        Math.max(0, lon + 180 - largeur / 2),
    );
    const haut = Math.min(180 - hauteur, Math.max(0, 90 - lat - hauteur / 2));
    return { gauche, haut, largeur, hauteur };
}

function Carte({
    cadrage,
    epingles,
    surTouche,
}: {
    cadrage: Cadrage;
    epingles: Epingle[];
    surTouche?: (position: Position) => void;
}) {
    const vue = fenetre(cadrage);
    const rayon = 2.2 / cadrage.zoom;
    return (
        <svg
            viewBox={`${String(vue.gauche)} ${String(vue.haut)} ${String(vue.largeur)} ${String(vue.hauteur)}`}
            class={`w-full rounded-2xl bg-[#9ed8ff] ${surTouche ? 'touch-manipulation' : ''}`}
            role="img"
            aria-label="Carte du monde"
            onClick={(evenement) => {
                if (!surTouche) {
                    return;
                }
                const cadre = evenement.currentTarget.getBoundingClientRect();
                const x = (evenement.clientX - cadre.left) / cadre.width;
                const y = (evenement.clientY - cadre.top) / cadre.height;
                surTouche({
                    lon: vue.gauche + x * vue.largeur - 180,
                    lat: 90 - (vue.haut + y * vue.hauteur),
                });
            }}
        >
            <path
                d={TERRES}
                fill="#fff7e0"
                stroke="#0f2240"
                stroke-width={0.3 / cadrage.zoom}
            />
            {epingles.map((epingle, rang) => (
                <circle
                    key={rang}
                    cx={epingle.lon + 180}
                    cy={90 - epingle.lat}
                    r={epingle.cible ? rayon * 1.5 : rayon}
                    fill={epingle.couleur}
                    stroke="#0f2240"
                    stroke-width={rayon / 3}
                />
            ))}
        </svg>
    );
}

function Credit({ lieu }: { lieu: Lieu }) {
    return (
        <span>
            {lieu.auteur
                ? `Photo : ${lieu.auteur}, ${lieu.licence ?? ''}, Wikimedia Commons`
                : 'Images : Google Street View'}
        </span>
    );
}

export function EcranGeo({ salle }: PropsEcran) {
    const vue = salle.partie.publique as VuePublique;
    const { joueurs } = salle.partie;
    const secondes = useSecondes(salle.partie);
    const epingles: Epingle[] = joueurs.flatMap((joueur, rang) => {
        const reponse = vue.reponses?.[joueur.id];
        return reponse
            ? [
                  {
                      ...reponse,
                      couleur: COULEURS_JOUEURS[
                          rang % COULEURS_JOUEURS.length
                      ] as string,
                  },
              ]
            : [];
    });
    if (vue.lieu) {
        epingles.push({ ...vue.lieu, couleur: '#ff5c8a', cible: true });
    }
    return (
        <div class="flex min-h-0 flex-1 flex-col gap-3">
            <div class="flex items-baseline justify-between gap-6">
                <p class="font-main text-5xl text-lien">
                    {vue.lieu
                        ? vue.lieu.nom
                        : vue.rue
                          ? 'Où sommes-nous ?'
                          : 'Où cette photo a-t-elle été prise ?'}
                </p>
                <p class="shrink-0 text-2xl text-ardoise">
                    Manche {vue.manche} de {vue.manches}
                    {!vue.lieu &&
                        secondes !== null &&
                        ` · ${String(secondes)} s`}
                </p>
            </div>
            <div class="flex min-h-0 flex-1 items-start gap-6">
                {vue.photo !== null && (
                    <img
                        src={`/geo/${String(vue.photo)}.jpg`}
                        alt="Le lieu à situer"
                        class={`rounded-2xl object-cover ${vue.lieu ? 'h-48 w-72' : 'h-[27rem] w-[48rem]'}`}
                    />
                )}
                {vue.rue && !vue.lieu && (
                    <Rue
                        lat={vue.rue.lat}
                        lon={vue.rue.lon}
                        interactif={false}
                        classe="h-[27rem] w-[48rem] shrink-0 rounded-2xl"
                    />
                )}
                {vue.lieu && (
                    <div class="h-full min-h-0 min-w-0 flex-1 [&>svg]:h-full">
                        {vue.rue ? (
                            <CarteGoogle
                                epingles={epingles}
                                classe="h-full max-h-[27rem] w-full rounded-2xl"
                                repli={
                                    <Carte
                                        cadrage={MONDE}
                                        epingles={epingles}
                                    />
                                }
                            />
                        ) : (
                            <Carte cadrage={MONDE} epingles={epingles} />
                        )}
                    </div>
                )}
                {!vue.lieu && (
                    <ul class="flex min-w-0 flex-1 flex-col gap-3">
                        {joueurs.map((joueur) => (
                            <li
                                key={joueur.id}
                                class={`flex justify-between gap-3 rounded-2xl border-2 bg-surface px-4 py-2 text-2xl ${vue.repondu.includes(joueur.id) ? 'border-lien' : 'border-brume'} ${joueur.connecte ? '' : 'opacity-60'}`}
                            >
                                <span class="truncate font-bold">
                                    {joueur.pseudo}
                                </span>
                                <span class="shrink-0 text-ardoise">
                                    {vue.points[joueur.id] ?? 0}
                                </span>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
            {vue.lieu && (
                <>
                    <ul
                        class={`flex shrink-0 flex-wrap gap-x-6 gap-y-1 ${joueurs.length > 5 ? 'text-lg' : 'text-xl'}`}
                    >
                        {joueurs.map((joueur, rang) => {
                            const reponse = vue.reponses?.[joueur.id];
                            return (
                                <li
                                    key={joueur.id}
                                    class="flex items-center gap-2"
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
                                                    rang %
                                                        COULEURS_JOUEURS.length
                                                ]
                                            }
                                        />
                                    </svg>
                                    <span class="font-bold">
                                        {joueur.pseudo}
                                    </span>
                                    <span class="text-ardoise">
                                        {reponse
                                            ? `${String(reponse.km)} km · +${String(vue.gains[joueur.id] ?? 0)}`
                                            : 'pas de réponse'}{' '}
                                        · {vue.points[joueur.id] ?? 0}
                                    </span>
                                </li>
                            );
                        })}
                    </ul>
                    <p class="shrink-0 text-base text-ardoise">
                        <Credit lieu={vue.lieu} />
                    </p>
                </>
            )}
        </div>
    );
}

export function ManetteGeo({ salle, moi, envoyer }: PropsManette) {
    const vue = salle.partie.publique as VuePublique;
    const prive = salle.partie.privee as VuePrivee;
    const secondes = useSecondes(salle.partie);
    const [cadrage, setCadrage] = useState<Cadrage>(MONDE);
    const [choix, setChoix] = useState<Position | null>(null);
    const [surCarte, setSurCarte] = useState(false);
    const id = moi.id ?? '';
    const { manche } = vue;
    useEffect(() => {
        setCadrage(MONDE);
        setChoix(null);
        setSurCarte(false);
    }, [manche]);

    const coup = (contenu: object) => {
        envoyer({ type: 'coup', coup: contenu });
    };

    const entete = (
        <p class="text-sm text-ardoise">
            Manche {vue.manche} de {vue.manches} ·{' '}
            {compter(vue.points[id] ?? 0, 'point')}
            {vue.phase === 'devine' &&
                secondes !== null &&
                ` · ${String(secondes)} s`}
        </p>
    );
    const photo = vue.photo !== null && (
        <img
            src={`/geo/${String(vue.photo)}.jpg`}
            alt="Le lieu à situer"
            class="h-[min(10rem,calc(100dvh-28rem))] w-full rounded-xl object-cover"
        />
    );
    const explore = vue.rue !== null && !surCarte;
    const vueDuMonde = (
        <Bouton
            variante="discret"
            desactive={cadrage.zoom === 1}
            surClic={() => {
                setCadrage(MONDE);
            }}
        >
            Vue du monde
        </Bouton>
    );
    const carteSimple = (
        <Carte
            cadrage={cadrage}
            epingles={choix ? [{ ...choix, couleur: '#2b59ff' }] : []}
            surTouche={(position) => {
                setChoix(position);
                setCadrage({
                    ...position,
                    zoom: Math.min(ZOOM_MAX, cadrage.zoom * 2),
                });
            }}
        />
    );

    if (vue.lieu) {
        const reponse = vue.reponses?.[id];
        const pins = [
            ...(reponse ? [{ ...reponse, couleur: '#2b59ff' }] : []),
            { ...vue.lieu, couleur: '#ff5c8a', cible: true },
        ];
        return (
            <Cadre>
                {entete}
                <p class="font-semibold">
                    {vue.lieu.nom}.{' '}
                    {reponse
                        ? `Tu étais à ${String(reponse.km)} km : ${compter(vue.gains[id] ?? 0, 'point')}.`
                        : 'Tu n’as pas répondu.'}
                </p>
                {photo}
                {vue.rue ? (
                    <CarteGoogle
                        epingles={pins}
                        classe="h-[min(20rem,calc(100dvh-16rem))] w-full rounded-xl"
                        repli={<Carte cadrage={MONDE} epingles={pins} />}
                    />
                ) : (
                    <Carte cadrage={MONDE} epingles={pins} />
                )}
                <p class="text-xs text-ardoise">
                    <Credit lieu={vue.lieu} />
                </p>
                {vue.phase === 'revelation' && (
                    <Bouton
                        surClic={() => {
                            coup({ type: 'suite' });
                        }}
                    >
                        {vue.manche === vue.manches
                            ? 'Voir le classement'
                            : 'Lieu suivant'}
                    </Bouton>
                )}
            </Cadre>
        );
    }

    if (prive.reponse) {
        return (
            <Cadre>
                {entete}
                <p class="font-semibold">
                    Réponse envoyée. On attend les autres.
                </p>
                {photo}
                <Carte
                    cadrage={MONDE}
                    epingles={[{ ...prive.reponse, couleur: '#2b59ff' }]}
                />
            </Cadre>
        );
    }

    return (
        <Cadre>
            {entete}
            <p class="font-semibold">
                {explore
                    ? 'Explore : glisse pour regarder, touche les flèches pour avancer.'
                    : vue.rue
                      ? 'Agrandis la carte, puis touche l’endroit pour planter ton épingle.'
                      : 'Touche la carte pour placer ton épingle : chaque touche rapproche la vue.'}
            </p>
            {photo}
            {vue.rue && (
                <div class="relative h-[min(24rem,calc(100dvh-18rem))] w-full">
                    <div
                        class={`absolute inset-0 ${explore ? '' : 'invisible'}`}
                    >
                        <Rue
                            lat={vue.rue.lat}
                            lon={vue.rue.lon}
                            interactif
                            classe="h-full w-full rounded-xl"
                        />
                    </div>
                    <div
                        class={`absolute inset-0 ${explore ? 'invisible' : ''}`}
                    >
                        <CarteGoogle
                            epingles={
                                choix ? [{ ...choix, couleur: '#2b59ff' }] : []
                            }
                            surTouche={setChoix}
                            classe="h-full w-full rounded-xl"
                            repli={
                                <div class="flex h-full flex-col gap-2 overflow-auto">
                                    {carteSimple}
                                    {vueDuMonde}
                                </div>
                            }
                        />
                    </div>
                </div>
            )}
            {vue.rue && (
                <Bouton
                    variante={explore ? 'principal' : 'discret'}
                    surClic={() => {
                        setSurCarte(explore);
                    }}
                >
                    {explore ? 'Placer mon épingle' : 'Retourner explorer'}
                </Bouton>
            )}
            {!explore && !vue.rue && carteSimple}
            {!explore && (
                <div class="flex gap-2">
                    {!vue.rue && vueDuMonde}
                    <div class="flex flex-1 flex-col">
                        <Bouton
                            desactive={choix === null}
                            surClic={() => {
                                if (choix) {
                                    coup({ type: 'deviner', ...choix });
                                }
                            }}
                        >
                            C’est ici
                        </Bouton>
                    </div>
                </div>
            )}
        </Cadre>
    );
}
