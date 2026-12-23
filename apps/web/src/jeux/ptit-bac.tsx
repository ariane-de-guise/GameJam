import { useEffect, useRef, useState } from 'preact/hooks';
import type { PropsEcran, PropsManette } from '../temps-reel';
import { Bouton, Carte as Cadre } from '../ui';
import { COULEURS_JOUEURS, useSecondes } from './commun';

type EtatReponse =
    'vide' | 'hors_lettre' | 'repetee' | 'refusee' | 'doublon' | 'valide';

interface ReponseVue {
    id: string;
    texte: string;
    etat: EtatReponse | null;
    aJuger: boolean;
    contestee: string[];
}

interface VuePublique {
    phase: 'ecriture' | 'jugement' | 'vote' | 'resultats' | 'fini';
    manche: number;
    manches: number;
    lettre: string;
    seuil: number;
    categories: string[];
    prets: string[];
    votants: string[];
    remplies: Record<string, number>;
    reponses: Record<string, ReponseVue[]> | null;
    points: Record<string, number>;
    gains: Record<string, number>;
}

interface VuePrivee {
    reponses: string[];
}

const STYLES: Record<EtatReponse, string> = {
    vide: 'text-ardoise',
    hors_lettre: 'text-ardoise line-through',
    repetee: 'text-ardoise line-through',
    refusee: 'text-[#ff9ec4] line-through',
    doublon: 'text-ardoise line-through',
    valide: 'font-bold text-[#6ee7c5]',
};

const LEGENDES: Record<EtatReponse, string> = {
    vide: '',
    hors_lettre: 'mauvaise lettre',
    repetee: 'déjà donnée',
    refusee: 'refusée',
    doublon: 'en double',
    valide: '1 point',
};

const VERDICTS: Record<EtatReponse, string> = {
    vide: '',
    hors_lettre: 'mauvaise lettre',
    repetee: 'déjà donnée',
    refusee: 'refusée',
    doublon: 'en double',
    valide: 'acceptée',
};

const TITRES = {
    ecriture: 'Une réponse par catégorie',
    jugement: 'L’arbitre corrige les copies',
    vote: 'À vous de juger, sur vos cellulaires',
    resultats: 'Les réponses',
    fini: 'Les réponses',
};

function Pastille({ rang }: { rang: number }) {
    return (
        <svg aria-hidden="true" viewBox="0 0 2 2" class="h-4 w-4 shrink-0">
            <circle
                cx="1"
                cy="1"
                r="1"
                fill={COULEURS_JOUEURS[rang % COULEURS_JOUEURS.length]}
            />
        </svg>
    );
}

export function EcranBac({ salle }: PropsEcran) {
    const vue = salle.partie.publique as VuePublique;
    const { joueurs } = salle.partie;
    const secondes = useSecondes(salle.partie);
    const juge = vue.phase === 'resultats' || vue.phase === 'fini';
    return (
        <div class="flex min-h-0 flex-1 flex-col gap-4">
            <div class="flex items-baseline justify-between gap-6">
                <p class="font-main text-5xl text-lien">{TITRES[vue.phase]}</p>
                <p class="text-2xl text-ardoise">
                    Manche {vue.manche} de {vue.manches}
                    {!juge && secondes !== null && ` · ${String(secondes)} s`}
                </p>
            </div>
            {juge && vue.reponses ? (
                <table
                    class={`w-full flex-1 table-fixed border-separate border-spacing-x-3 text-left leading-tight ${joueurs.length > 4 ? 'text-lg' : 'text-2xl'}`}
                >
                    <thead>
                        <tr>
                            <th
                                class={`font-titre text-4xl font-extrabold text-lien ${joueurs.length > 6 ? 'w-1/4' : joueurs.length > 4 ? 'w-[30%]' : 'w-[38%]'}`}
                            >
                                {vue.lettre}
                            </th>
                            {joueurs.map((joueur, rang) => (
                                <th key={joueur.id} class="font-bold">
                                    <span class="flex items-center gap-2">
                                        <Pastille rang={rang} />
                                        <span class="truncate">
                                            {joueur.pseudo}
                                        </span>
                                        <span class="shrink-0 text-ardoise">
                                            +{vue.gains[joueur.id] ?? 0}
                                        </span>
                                    </span>
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {vue.categories.map((categorie, rang) => (
                            <tr key={categorie}>
                                <td class="truncate text-ardoise">
                                    {categorie}
                                </td>
                                {joueurs.map((joueur) => {
                                    const reponse =
                                        vue.reponses?.[joueur.id]?.[rang];
                                    const contestee =
                                        reponse?.contestee.length ?? 0;
                                    return (
                                        <td key={joueur.id} class="truncate">
                                            <span
                                                class={
                                                    STYLES[
                                                        reponse?.etat ?? 'vide'
                                                    ]
                                                }
                                            >
                                                {reponse?.texte || '—'}
                                            </span>
                                            {contestee > 0 && (
                                                <span class="text-[#ffd3a8]">
                                                    {` ⚑ ${String(contestee)}/${String(vue.seuil)}`}
                                                </span>
                                            )}
                                        </td>
                                    );
                                })}
                            </tr>
                        ))}
                    </tbody>
                </table>
            ) : (
                <div class="flex min-h-0 flex-1 items-center gap-10">
                    <p class="flex h-48 w-48 shrink-0 items-center justify-center rounded-3xl border-4 border-lien font-titre text-9xl font-extrabold">
                        {vue.lettre}
                    </p>
                    <ol class="grid flex-1 grid-cols-2 gap-x-8 gap-y-2 text-2xl">
                        {vue.categories.map((categorie) => (
                            <li key={categorie} class="truncate">
                                {categorie}
                            </li>
                        ))}
                    </ol>
                </div>
            )}
            {vue.phase === 'resultats' && (
                <p class="text-xl text-ardoise">
                    Pas d’accord avec un verdict ? Conteste-le sur ton
                    cellulaire : à {vue.seuil} joueurs, il s’inverse.
                </p>
            )}
            <ul
                class="grid gap-3"
                style={{
                    gridTemplateColumns: `repeat(${String(joueurs.length > 4 ? Math.ceil(joueurs.length / 2) : joueurs.length)}, minmax(0, 1fr))`,
                }}
            >
                {joueurs.map((joueur, rang) => {
                    let etat = `${String(vue.remplies[joueur.id] ?? 0)} sur ${String(vue.categories.length)}`;
                    if (vue.phase === 'vote') {
                        etat = vue.votants.includes(joueur.id)
                            ? 'a voté'
                            : 'vote…';
                    } else if (vue.prets.includes(joueur.id)) {
                        etat = `${etat} · a fini`;
                    }
                    return (
                        <li
                            key={joueur.id}
                            class={`flex items-center gap-2 rounded-2xl border-2 border-brume bg-surface px-3 py-2 ${joueur.connecte ? '' : 'opacity-60'}`}
                        >
                            <Pastille rang={rang} />
                            <span class="truncate text-xl font-bold">
                                {joueur.pseudo}
                            </span>
                            <span class="ml-auto shrink-0 text-lg text-ardoise">
                                {juge
                                    ? `${String(vue.points[joueur.id] ?? 0)} pts`
                                    : etat}
                            </span>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}

export function ManetteBac({ salle, moi, envoyer }: PropsManette) {
    const vue = salle.partie.publique as VuePublique;
    const prive = salle.partie.privee as VuePrivee;
    const { joueurs } = salle.partie;
    const secondes = useSecondes(salle.partie);
    const [saisies, setSaisies] = useState<string[]>(prive.reponses);
    const [refuses, setRefuses] = useState<string[]>([]);
    const [courante, setCourante] = useState(0);
    const [revision, setRevision] = useState(false);
    const [page, setPage] = useState(0);
    const remplies = saisies.filter((saisie) => saisie !== '').length;
    const attente = useRef<ReturnType<typeof setTimeout> | null>(null);
    const id = moi.id ?? '';
    const { manche } = vue;
    useEffect(() => {
        setSaisies(prive.reponses);
        setRefuses([]);
        setCourante(0);
        setRevision(false);
        setPage(0);
    }, [manche]);

    useEffect(
        () => () => {
            if (attente.current) {
                clearTimeout(attente.current);
            }
        },
        [],
    );

    const coup = (contenu: object) => {
        envoyer({ type: 'coup', coup: contenu });
    };

    function saisir(rang: number, texte: string) {
        const suivantes = saisies.map((saisie, autre) =>
            autre === rang ? texte : saisie,
        );
        setSaisies(suivantes);
        if (attente.current) {
            clearTimeout(attente.current);
        }
        const envoi = { type: 'repondre', reponses: suivantes };
        if (secondes !== null && secondes <= 3) {
            attente.current = null;
            coup(envoi);
            return;
        }
        attente.current = setTimeout(() => {
            coup(envoi);
        }, 400);
    }

    function terminer() {
        if (attente.current) {
            clearTimeout(attente.current);
        }
        coup({ type: 'terminer', reponses: saisies });
    }

    const entete = (
        <p class="text-sm text-ardoise">
            Manche {vue.manche} de {vue.manches} · {vue.points[id] ?? 0} point
            {(vue.points[id] ?? 0) > 1 ? 's' : ''}
            {vue.phase !== 'resultats' &&
                secondes !== null &&
                ` · ${String(secondes)} s`}
        </p>
    );

    if (vue.phase === 'ecriture' && !vue.prets.includes(id)) {
        return (
            <Cadre>
                {entete}
                <p class="font-semibold">
                    Des réponses qui commencent par{' '}
                    <span class="font-titre text-3xl font-extrabold">
                        {vue.lettre}
                    </span>
                </p>
                <div class="flex flex-wrap gap-1.5">
                    {vue.categories.map((categorie, rang) => {
                        let fond = 'bg-surface';
                        if (rang === courante) {
                            fond = 'bg-bleu text-white';
                        } else if ((saisies[rang] ?? '') !== '') {
                            fond = 'bg-[#6ee7c5] text-[#0f2240]';
                        }
                        return (
                            <button
                                key={categorie}
                                type="button"
                                aria-label={categorie}
                                aria-current={rang === courante}
                                class={`h-8 w-8 rounded-full border-2 border-encre text-sm font-bold ${fond}`}
                                onClick={() => {
                                    setCourante(rang);
                                }}
                            >
                                {rang + 1}
                            </button>
                        );
                    })}
                </div>
                <form
                    class="flex flex-col gap-2"
                    onSubmit={(evenement) => {
                        evenement.preventDefault();
                        setCourante((courante + 1) % vue.categories.length);
                    }}
                >
                    <label class="flex flex-col gap-2 font-titre text-2xl leading-tight font-extrabold">
                        {vue.categories[courante]}
                        <input
                            key={courante}
                            class="rounded-lg border-2 border-encre bg-surface px-3 py-3 text-xl font-normal text-encre focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bleu"
                            type="text"
                            name="reponse"
                            autoComplete="off"
                            autoFocus
                            enterKeyHint="next"
                            maxLength={40}
                            placeholder={`${vue.lettre}…`}
                            value={saisies[courante] ?? ''}
                            onInput={(evenement) => {
                                saisir(courante, evenement.currentTarget.value);
                            }}
                        />
                    </label>
                    <div class="grid grid-cols-2 gap-2">
                        <Bouton
                            variante="discret"
                            surClic={() => {
                                setCourante(
                                    (courante + vue.categories.length - 1) %
                                        vue.categories.length,
                                );
                            }}
                        >
                            Précédente
                        </Bouton>
                        <Bouton type="submit">Suivante</Bouton>
                    </div>
                </form>
                <p class="text-sm text-ardoise">
                    {remplies} réponse{remplies > 1 ? 's' : ''} sur{' '}
                    {vue.categories.length}
                </p>
                <Bouton surClic={terminer}>J’ai fini</Bouton>
            </Cadre>
        );
    }

    if (vue.phase === 'vote' && vue.reponses && !vue.votants.includes(id)) {
        const { reponses } = vue;
        const aVoter = vue.categories
            .map((categorie, rang) => ({
                categorie,
                proposees: joueurs.flatMap((joueur) => {
                    const reponse = reponses[joueur.id]?.[rang];
                    return joueur.id !== id && reponse?.aJuger ? [reponse] : [];
                }),
            }))
            .filter((groupe) => groupe.proposees.length > 0);
        const groupeCourant = aVoter[Math.min(page, aVoter.length - 1)];
        return (
            <Cadre>
                {entete}
                <p class="font-semibold">
                    L’arbitre est absent. Touche les réponses que tu refuses,
                    catégorie par catégorie, puis envoie ton vote.
                </p>
                <div class="flex flex-wrap gap-1">
                    {aVoter.map((groupe, rang) => (
                        <button
                            key={groupe.categorie}
                            type="button"
                            aria-label={groupe.categorie}
                            aria-current={rang === page}
                            onClick={() => {
                                setPage(rang);
                            }}
                            class={`flex h-8 w-8 items-center justify-center rounded-full border-2 border-encre text-xs font-bold ${rang === page ? 'bg-bleu text-white' : groupe.proposees.some((reponse) => refuses.includes(reponse.id)) ? 'bg-[#ff9ec4] text-[#0f2240]' : 'bg-surface'}`}
                        >
                            {rang + 1}
                        </button>
                    ))}
                </div>
                {groupeCourant && (
                    <div class="flex flex-col gap-2">
                        <p class="font-titre text-xl font-extrabold">
                            {groupeCourant.categorie}
                        </p>
                        <div class="flex flex-wrap gap-2">
                            {groupeCourant.proposees.map((reponse) => {
                                const refusee = refuses.includes(reponse.id);
                                return (
                                    <button
                                        key={reponse.id}
                                        type="button"
                                        aria-pressed={refusee}
                                        onClick={() => {
                                            setRefuses(
                                                refusee
                                                    ? refuses.filter(
                                                          (autre) =>
                                                              autre !==
                                                              reponse.id,
                                                      )
                                                    : [...refuses, reponse.id],
                                            );
                                        }}
                                        class={`min-h-11 rounded-xl border-2 border-encre px-3 py-1 font-semibold ${refusee ? 'bg-[#ff9ec4] text-[#0f2240] line-through' : 'bg-surface text-encre'}`}
                                    >
                                        {reponse.texte}
                                    </button>
                                );
                            })}
                        </div>
                        <div class="grid grid-cols-2 gap-2">
                            <Bouton
                                variante="discret"
                                desactive={page === 0}
                                surClic={() => {
                                    setPage(page - 1);
                                }}
                            >
                                Précédente
                            </Bouton>
                            <Bouton
                                variante="discret"
                                desactive={page >= aVoter.length - 1}
                                surClic={() => {
                                    setPage(page + 1);
                                }}
                            >
                                Suivante
                            </Bouton>
                        </div>
                    </div>
                )}
                <Bouton
                    surClic={() => {
                        coup({ type: 'voter', refus: refuses });
                    }}
                >
                    Envoyer mon vote
                </Bouton>
            </Cadre>
        );
    }

    if (vue.phase === 'resultats' && vue.reponses && revision) {
        const { reponses } = vue;
        return (
            <Cadre>
                {entete}
                <p class="text-sm font-semibold">
                    Touche une réponse pour contester son verdict : à{' '}
                    {vue.seuil} joueurs, il s’inverse.
                </p>
                <div class="flex flex-wrap gap-1.5">
                    {vue.categories.map((categorie, rang) => {
                        const contestee = joueurs.some(
                            (joueur) =>
                                (reponses[joueur.id]?.[rang]?.contestee
                                    .length ?? 0) > 0,
                        );
                        let fond = 'bg-surface';
                        if (rang === courante) {
                            fond = 'bg-bleu text-white';
                        } else if (contestee) {
                            fond = 'bg-[#ffd3a8] text-[#0f2240]';
                        }
                        return (
                            <button
                                key={categorie}
                                type="button"
                                aria-label={categorie}
                                aria-current={rang === courante}
                                class={`h-8 w-8 rounded-full border-2 border-encre text-sm font-bold ${fond}`}
                                onClick={() => {
                                    setCourante(rang);
                                }}
                            >
                                {rang + 1}
                            </button>
                        );
                    })}
                </div>
                <p class="font-titre text-lg leading-tight font-extrabold">
                    {vue.categories[courante]}
                </p>
                <ul class="flex flex-col gap-1">
                    {joueurs.map((joueur) => {
                        const reponse = reponses[joueur.id]?.[courante];
                        if (!reponse || reponse.texte === '') {
                            return null;
                        }
                        const etat = reponse.etat ?? 'vide';
                        const parMoi = reponse.contestee.includes(id);
                        return (
                            <li key={joueur.id}>
                                <button
                                    type="button"
                                    disabled={!reponse.aJuger}
                                    aria-pressed={parMoi}
                                    onClick={() => {
                                        coup({
                                            type: 'contester',
                                            id: reponse.id,
                                        });
                                    }}
                                    class={`flex min-h-9 w-full items-center gap-2 rounded-xl border-2 border-encre px-3 py-1 text-left text-sm disabled:opacity-60 ${parMoi ? 'bg-[#ffd3a8] text-[#0f2240]' : 'bg-surface text-encre'}`}
                                >
                                    <span class="min-w-0 flex-1 truncate">
                                        <span class="font-bold">
                                            {joueur.pseudo}
                                        </span>
                                        {' : '}
                                        <span
                                            class={
                                                etat === 'valide'
                                                    ? ''
                                                    : 'line-through'
                                            }
                                        >
                                            {reponse.texte}
                                        </span>
                                    </span>
                                    <span class="shrink-0 text-xs">
                                        {VERDICTS[etat]}
                                        {reponse.contestee.length > 0 &&
                                            ` · ⚑ ${String(reponse.contestee.length)}/${String(vue.seuil)}`}
                                    </span>
                                </button>
                            </li>
                        );
                    })}
                </ul>
                <Bouton
                    variante="discret"
                    surClic={() => {
                        setRevision(false);
                    }}
                >
                    Retour à mes réponses
                </Bouton>
            </Cadre>
        );
    }

    if (vue.phase === 'resultats' && vue.reponses) {
        const miennes = vue.reponses[id] ?? [];
        return (
            <Cadre>
                {entete}
                <p class="font-semibold">
                    Lettre {vue.lettre} : tu gagnes {vue.gains[id] ?? 0} point
                    {(vue.gains[id] ?? 0) > 1 ? 's' : ''}.
                </p>
                <ul class="grid grid-cols-2 gap-x-3 gap-y-1">
                    {vue.categories.map((categorie, rang) => {
                        const etat = miennes[rang]?.etat ?? 'vide';
                        return (
                            <li
                                key={categorie}
                                class="flex min-w-0 flex-col leading-tight"
                            >
                                <span class="truncate text-xs text-ardoise">
                                    {categorie}
                                </span>
                                <span class="flex min-w-0 items-baseline gap-1 text-sm">
                                    <span
                                        class={`min-w-0 truncate ${etat === 'valide' ? 'font-bold' : 'line-through'}`}
                                    >
                                        {miennes[rang]?.texte || '—'}
                                    </span>
                                    <span class="shrink-0 text-xs text-ardoise">
                                        {LEGENDES[etat]}
                                    </span>
                                </span>
                            </li>
                        );
                    })}
                </ul>
                <Bouton
                    variante="discret"
                    surClic={() => {
                        setCourante(0);
                        setRevision(true);
                    }}
                >
                    Contester un verdict
                </Bouton>
                <Bouton
                    surClic={() => {
                        coup({ type: 'suite' });
                    }}
                >
                    {vue.manche === vue.manches
                        ? 'Voir le classement'
                        : 'Manche suivante'}
                </Bouton>
            </Cadre>
        );
    }

    let attendu = 'On attend les autres joueurs.';
    if (vue.phase === 'jugement') {
        attendu = 'L’arbitre corrige les copies.';
    } else if (vue.phase === 'vote') {
        attendu = 'Vote envoyé. On attend les autres.';
    }
    return (
        <Cadre>
            {entete}
            <p class="font-semibold">{attendu}</p>
        </Cadre>
    );
}
