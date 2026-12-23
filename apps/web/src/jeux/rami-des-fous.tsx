import { useEffect, useState } from 'preact/hooks';
import type { Participant, PropsEcran, PropsManette } from '../temps-reel';
import { Bouton, Carte as Cadre } from '../ui';
import { type Carte, CarteVue, nomDeCarte, nomDeValeur } from './cartes';
import { COULEURS_JOUEURS, pseudoDe } from './commun';
import { MainLibre } from './main-libre';
import { compter } from '../typographie';

interface Pose {
    carte: Carte;
    valeur: number;
    couleur: Carte['couleur'];
}

interface Combinaison {
    genre: 'suite' | 'pareilles';
    de: string;
    mixte: boolean;
    poses: Pose[];
}

interface Exigence {
    genre: 'suite' | 'pareilles';
    taille: number;
    fois: number;
    valeur?: number;
    couleurs?: NonNullable<Carte['couleur']>[];
    mixte?: boolean;
    sansFou?: boolean;
}

interface Programme {
    id: string;
    exigences: Exigence[];
}

interface VuePublique {
    phase: 'pioche' | 'jeu' | 'fini';
    tour: string | null;
    manche: number;
    objectif: number;
    table: Combinaison[];
    defausse: Carte | null;
    pioche: number;
    tailles: Record<string, number>;
    reussis: Record<string, number>;
    reveles: string[];
    programmes: Record<string, Programme>;
    gagnant: string | null;
    dernier: { joueur: string; action: string } | null;
}

interface VuePrivee {
    main: Carte[];
    programme: Programme | null;
}

const SYMBOLES = { P: '♠', C: '♥', K: '♦', T: '♣' };
const AS_HAUT = 14;

function debutsPossibles(suite: Combinaison, cartes: Carte[]): number[] {
    const bas = suite.poses[0]?.valeur ?? 1;
    const haut = suite.poses.at(-1)?.valeur ?? bas;
    const naturelles = cartes.filter(
        (carte) => carte.couleur !== null && carte.valeur !== 2,
    );
    if (naturelles.length === cartes.length) {
        return [];
    }
    const debuts: number[] = [];
    for (
        let debut = Math.max(1, bas - cartes.length);
        debut <= bas;
        debut += 1
    ) {
        const fin = debut + suite.poses.length + cartes.length - 1;
        const prises = new Set<number>();
        const tient = naturelles.every((carte) => {
            const rang = [carte.valeur, carte.valeur === 1 ? AS_HAUT : 0].find(
                (valeur) =>
                    valeur >= debut &&
                    valeur <= fin &&
                    (valeur < bas || valeur > haut) &&
                    !prises.has(valeur),
            );
            prises.add(rang ?? 0);
            return rang !== undefined;
        });
        if (tient && fin >= haut && fin <= AS_HAUT) {
            debuts.push(debut);
        }
    }
    return debuts;
}

function nomDeSuite(debut: number, fin: number): string {
    return `${nomDeValeur(((debut - 1) % 13) + 1, false)} → ${nomDeValeur(((fin - 1) % 13) + 1, false)}`;
}

function texteExigence(exigence: Exigence): string {
    const details: string[] = [];
    if (exigence.couleurs) {
        details.push(
            `en ${exigence.couleurs.map((couleur) => SYMBOLES[couleur]).join(' ou ')}`,
        );
    }
    if (exigence.mixte) {
        details.push('couleurs mêlées');
    }
    if (exigence.sansFou) {
        details.push('sans fou');
    }
    const suffixe = details.length > 0 ? ` (${details.join(', ')})` : '';
    if (exigence.genre === 'pareilles') {
        const valeur = exigence.valeur
            ? ` : des ${nomDeValeur(exigence.valeur, true)}`
            : '';
        return `${String(exigence.taille)} pareilles${valeur}${suffixe}`;
    }
    const depart = exigence.valeur
        ? ` à partir du ${nomDeValeur(exigence.valeur, false)}`
        : '';
    return `Suite de ${String(exigence.taille)}${depart}${suffixe}`;
}

function detailler(programme: Programme | null): Exigence[] {
    return (programme?.exigences ?? []).flatMap((exigence) =>
        Array.from({ length: exigence.fois }, () => exigence),
    );
}

function texteProgramme(programme: Programme): string {
    return programme.exigences
        .map(
            (exigence) =>
                `${exigence.fois > 1 ? `${String(exigence.fois)} × ` : ''}${texteExigence(exigence).toLowerCase()}`,
        )
        .join(' + ');
}

const ACTIONS: Record<string, string> = {
    pioche: 'pioche une carte',
    reprend: 'prend la carte visible',
    revele: 'révèle son programme',
    groupe: 'pose des pareilles',
    ajoute: 'complète une combinaison',
    jette: 'jette une carte',
};

function recit(joueurs: Participant[], vue: VuePublique): string {
    if (!vue.dernier) {
        return 'Chacun a un programme secret à réaliser avec ses cartes.';
    }
    return `${pseudoDe(joueurs, vue.dernier.joueur)} ${ACTIONS[vue.dernier.action] ?? 'joue'}.`;
}

export function EcranRami({ salle }: PropsEcran) {
    const vue = salle.partie.publique as VuePublique;
    const { joueurs } = salle.partie;
    const posees = vue.table.reduce(
        (somme, combinaison) => somme + combinaison.poses.length,
        0,
    );
    return (
        <div class="flex min-h-0 flex-1 flex-col gap-5">
            <div class="flex items-baseline justify-between gap-6">
                <p class="font-main text-5xl text-lien">
                    {vue.tour
                        ? `${pseudoDe(joueurs, vue.tour)} ${vue.phase === 'pioche' ? 'doit piocher' : 'joue'}`
                        : 'Partie terminée'}
                </p>
                <p class="text-2xl text-ardoise">
                    Manche {vue.manche} · pioche : {vue.pioche}
                </p>
            </div>
            <div class="flex min-h-0 flex-1 gap-8">
                <div class="flex min-w-0 flex-1 flex-wrap content-start gap-x-6 gap-y-3 overflow-hidden">
                    {vue.table.length === 0 ? (
                        <p class="text-3xl text-ardoise">
                            Personne n’a encore révélé son programme. Les jokers
                            et les 2 remplacent n’importe quelle carte.
                        </p>
                    ) : (
                        vue.table.map((combinaison, rang) => (
                            <div
                                key={rang}
                                class="flex rounded-[0.8rem] border-[0.2rem] p-[0.3rem]"
                                style={{
                                    borderColor:
                                        COULEURS_JOUEURS[
                                            joueurs.findIndex(
                                                (joueur) =>
                                                    joueur.id ===
                                                    combinaison.de,
                                            ) % COULEURS_JOUEURS.length
                                        ],
                                }}
                            >
                                {combinaison.poses.map((pose) => (
                                    <span
                                        key={pose.carte.id}
                                        class="-mr-[1.2rem] last:mr-0"
                                    >
                                        <CarteVue
                                            carte={pose.carte}
                                            taille={
                                                posees > 40
                                                    ? 'petite'
                                                    : 'moyenne'
                                            }
                                        />
                                    </span>
                                ))}
                            </div>
                        ))
                    )}
                </div>
                <div class="flex w-[26rem] shrink-0 flex-col gap-3">
                    <ul class="flex flex-col gap-2">
                        {joueurs.map((joueur, rang) => {
                            const programme = vue.programmes[joueur.id];
                            return (
                                <li
                                    key={joueur.id}
                                    class={`flex flex-col rounded-[0.9rem] border-[0.15rem] px-4 ${joueurs.length > 4 ? 'py-1' : 'py-2'} ${joueur.id === vue.tour ? 'border-lien bg-surface' : 'border-brume'}`}
                                >
                                    <span class="flex items-center gap-3 text-2xl font-bold">
                                        <span
                                            class="h-4 w-4 rounded-full"
                                            style={{
                                                background:
                                                    COULEURS_JOUEURS[
                                                        rang %
                                                            COULEURS_JOUEURS.length
                                                    ],
                                            }}
                                        />
                                        <span class="min-w-0 flex-1 truncate">
                                            {joueur.pseudo}
                                        </span>
                                        <span class="font-titre">
                                            {vue.reussis[joueur.id] ?? 0} /{' '}
                                            {vue.objectif}
                                        </span>
                                    </span>
                                    <span
                                        class={`leading-tight text-ardoise ${joueurs.length > 4 ? 'text-base' : 'text-lg'}`}
                                    >
                                        {compter(
                                            vue.tailles[joueur.id] ?? 0,
                                            'carte',
                                        )}
                                        {programme
                                            ? ` · révélé : ${texteProgramme(programme)}`
                                            : ' · programme secret'}
                                    </span>
                                </li>
                            );
                        })}
                    </ul>
                    <div class="flex items-center gap-4 text-xl text-ardoise">
                        {vue.defausse && (
                            <CarteVue carte={vue.defausse} taille="moyenne" />
                        )}
                        <p class="flex min-w-0 flex-col leading-snug">
                            {vue.defausse && <span>Carte visible</span>}
                            <span class="text-encre">
                                {recit(joueurs, vue)}
                            </span>
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}

export function ManetteRami({ salle, moi, envoyer }: PropsManette) {
    const vue = salle.partie.publique as VuePublique;
    const { main, programme } = salle.partie.privee as VuePrivee;
    const { joueurs } = salle.partie;
    const id = moi.id ?? '';
    const exigences = detailler(programme);
    const [choisies, setChoisies] = useState<string[]>([]);
    const [cases, setCases] = useState<string[][]>([]);
    const [placement, setPlacement] = useState<{
        cible: number;
        debuts: number[];
    } | null>(null);
    const empreinte = main.map((carte) => carte.id).join(',');
    const { tour, phase, manche } = vue;
    useEffect(() => {
        setChoisies([]);
        setPlacement(null);
    }, [tour, phase, empreinte]);
    useEffect(() => {
        setCases([]);
    }, [manche, programme?.id]);

    const monTour = tour === id;
    const revele = vue.reveles.includes(id);
    const placees = cases.flat();
    const libres = main.filter((carte) => !placees.includes(carte.id));
    const complet =
        exigences.length > 0 &&
        exigences.every(
            (exigence, rang) => cases[rang]?.length === exigence.taille,
        );
    const coup = (contenu: object) => {
        envoyer({ type: 'coup', coup: contenu });
    };
    const basculer = (carte: string) => {
        setPlacement(null);
        setChoisies(
            choisies.includes(carte)
                ? choisies.filter((autre) => autre !== carte)
                : [...choisies, carte],
        );
    };
    const remplir = (rang: number) => {
        const suivantes = exigences.map((_, autre) =>
            autre === rang ? choisies : (cases[autre] ?? []),
        );
        setCases(suivantes);
        setChoisies([]);
    };

    let consigne = `Au tour de ${pseudoDe(joueurs, tour ?? '')}.`;
    if (monTour && phase === 'pioche') {
        consigne = 'À toi : pioche une carte.';
    } else if (monTour && revele) {
        consigne = 'Pose, complète la table, puis jette.';
    } else if (monTour) {
        consigne = 'Remplis ton programme, ou jette une carte.';
    }

    return (
        <Cadre>
            <p class="text-sm text-ardoise">
                Programmes : {vue.reussis[id] ?? 0} / {vue.objectif} · manche{' '}
                {manche}
            </p>
            <p class="font-semibold">{consigne}</p>
            {!revele && programme && (
                <div class="flex flex-col gap-1">
                    {exigences.map((exigence, rang) => {
                        const rangees = cases[rang] ?? [];
                        return (
                            <button
                                key={rang}
                                type="button"
                                class={`flex items-center justify-between gap-2 rounded-xl border-2 px-3 py-1.5 text-left text-sm font-semibold ${rangees.length === exigence.taille ? 'border-encre bg-[#6ee7c5] text-[#0f2240]' : 'border-encre bg-surface'}`}
                                onClick={() => {
                                    remplir(rang);
                                }}
                            >
                                <span>{texteExigence(exigence)}</span>
                                <span class="shrink-0 text-xs">
                                    {rangees.length > 0
                                        ? rangees
                                              .map((carte) => {
                                                  const trouvee = main.find(
                                                      (autre) =>
                                                          autre.id === carte,
                                                  );
                                                  return trouvee
                                                      ? nomDeCarte(trouvee)
                                                            .replace(
                                                                ' de ',
                                                                ' ',
                                                            )
                                                            .replace(
                                                                /pique|cœur|carreau|trèfle/,
                                                                (nom) =>
                                                                    ({
                                                                        pique: '♠',
                                                                        cœur: '♥',
                                                                        carreau:
                                                                            '♦',
                                                                        trèfle: '♣',
                                                                    })[nom] ??
                                                                    nom,
                                                            )
                                                      : '';
                                              })
                                              .join(' · ')
                                        : choisies.length > 0
                                          ? 'Ranger ici'
                                          : 'vide'}
                                </span>
                            </button>
                        );
                    })}
                </div>
            )}
            <MainLibre
                cartes={libres}
                cle={`${salle.code}-rami-des-fous`}
                classe={
                    libres.length > 10
                        ? 'grid grid-cols-7 gap-1 pt-2'
                        : 'flex flex-wrap gap-1 pt-2'
                }
                rendu={(carte) => (
                    <CarteVue
                        carte={carte}
                        taille={libres.length > 10 ? 'mini' : 'petite'}
                        choisie={choisies.includes(carte.id)}
                        surClic={() => {
                            basculer(carte.id);
                        }}
                    />
                )}
            />
            {monTour && phase === 'pioche' && (
                <div class="grid grid-cols-2 gap-2">
                    <Bouton
                        surClic={() => {
                            coup({ type: 'piocher', source: 'pioche' });
                        }}
                    >
                        Piocher
                    </Bouton>
                    <Bouton
                        variante="discret"
                        desactive={!vue.defausse || main.length === 1}
                        surClic={() => {
                            coup({ type: 'piocher', source: 'defausse' });
                        }}
                    >
                        {vue.defausse
                            ? `Prendre ${nomDeCarte(vue.defausse)}`
                            : 'Rien à prendre'}
                    </Bouton>
                </div>
            )}
            {monTour && phase === 'jeu' && (
                <>
                    {revele && placement && (
                        <div class="flex items-center gap-2 overflow-x-auto pb-1">
                            <span class="shrink-0 text-xs font-semibold">
                                La suite ira de :
                            </span>
                            {placement.debuts.map((debut) => (
                                <button
                                    key={debut}
                                    type="button"
                                    class="min-h-9 shrink-0 rounded-xl border-2 border-encre bg-bleu px-3 py-1 text-xs font-semibold text-white"
                                    onClick={() => {
                                        coup({
                                            type: 'ajouter',
                                            cartes: choisies,
                                            cible: placement.cible,
                                            debut,
                                        });
                                    }}
                                >
                                    {nomDeSuite(
                                        debut,
                                        debut +
                                            (vue.table[placement.cible]?.poses
                                                .length ?? 0) +
                                            choisies.length -
                                            1,
                                    )}
                                </button>
                            ))}
                        </div>
                    )}
                    {revele &&
                        !placement &&
                        vue.table.length > 0 &&
                        choisies.length > 0 && (
                            <div class="flex gap-2 overflow-x-auto pb-1">
                                {vue.table.map((combinaison, rang) => (
                                    <button
                                        key={rang}
                                        type="button"
                                        class="min-h-9 shrink-0 rounded-xl border-2 border-encre bg-surface px-2 py-1 text-xs font-semibold"
                                        onClick={() => {
                                            const debuts =
                                                combinaison.genre === 'suite'
                                                    ? debutsPossibles(
                                                          combinaison,
                                                          main.filter((carte) =>
                                                              choisies.includes(
                                                                  carte.id,
                                                              ),
                                                          ),
                                                      )
                                                    : [];
                                            if (debuts.length > 1) {
                                                setPlacement({
                                                    cible: rang,
                                                    debuts,
                                                });
                                                return;
                                            }
                                            coup({
                                                type: 'ajouter',
                                                cartes: choisies,
                                                cible: rang,
                                            });
                                        }}
                                    >
                                        Ajouter à :{' '}
                                        {combinaison.genre === 'pareilles'
                                            ? `les ${nomDeValeur(combinaison.poses[0]?.valeur ?? 0, true)} (${String(combinaison.poses.length)} cartes)`
                                            : `${nomDeSuite(combinaison.poses[0]?.valeur ?? 1, combinaison.poses.at(-1)?.valeur ?? 1)} ${combinaison.mixte ? '' : (SYMBOLES[combinaison.poses[0]?.couleur ?? 'P'] ?? '')}`}
                                    </button>
                                ))}
                            </div>
                        )}
                    <div class="grid grid-cols-2 gap-2">
                        {revele ? (
                            <Bouton
                                desactive={choisies.length < 3}
                                surClic={() => {
                                    coup({ type: 'grouper', cartes: choisies });
                                }}
                            >
                                Poser
                            </Bouton>
                        ) : (
                            <Bouton
                                desactive={!complet}
                                surClic={() => {
                                    coup({
                                        type: 'reveler',
                                        combinaisons: cases,
                                    });
                                }}
                            >
                                Révéler
                            </Bouton>
                        )}
                        <Bouton
                            variante="discret"
                            desactive={choisies.length !== 1}
                            surClic={() => {
                                coup({ type: 'jeter', carte: choisies[0] });
                            }}
                        >
                            Jeter
                        </Bouton>
                    </div>
                </>
            )}
            {!monTour && (
                <p class="text-sm text-ardoise">{recit(joueurs, vue)}</p>
            )}
        </Cadre>
    );
}
