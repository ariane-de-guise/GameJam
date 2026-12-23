import { useEffect, useState } from 'preact/hooks';
import type { Participant, PropsEcran, PropsManette } from '../temps-reel';
import { Bouton, Carte as Cadre } from '../ui';
import { Pastille } from './classement';
import { pseudoDe, useSecondes } from './commun';

type Role =
    | 'loup'
    | 'villageois'
    | 'voyante'
    | 'sorciere'
    | 'chasseur'
    | 'cupidon'
    | 'garde'
    | 'ancien'
    | 'voleur'
    | 'fillette';
type Cause = 'loups' | 'poison' | 'vote' | 'chasseur' | 'chagrin';
type Phase =
    | 'roles'
    | 'voleur'
    | 'cupidon'
    | 'voyante'
    | 'garde'
    | 'loups'
    | 'sorciere'
    | 'aube'
    | 'chasseur'
    | 'succession'
    | 'election'
    | 'debat'
    | 'vote'
    | 'verdict'
    | 'fini';

interface Mort {
    joueur: string;
    role: Role | null;
    cause: Cause;
}

interface VuePublique {
    phase: Phase;
    nuit: number;
    vivants: string[];
    morts: Mort[];
    annonce: string[];
    prets: string[];
    votants: string[];
    votes: Record<string, string> | null;
    tireur: string | null;
    gagnants: 'village' | 'loups' | 'amoureux' | 'personne' | null;
    candidats: string[];
    pouvoirsPerdus: boolean;
    capitaine: string | null;
    composition: Role[];
    roles: Record<string, Role> | null;
}

interface VuePrivee {
    role: Role | null;
    meute: string[];
    votesLoups: Record<string, string>;
    visions: { cible: string; role: Role }[];
    potions: { vie: boolean; mort: boolean } | null;
    victime: string | null;
    amour: string | null;
    couple: string[];
    interdit: string | null;
    reserve: Role[];
    permises: number[];
    espionnage: string[];
}

const NOMS_ROLES: Record<Role, string> = {
    loup: 'Loup-garou',
    villageois: 'Villageois',
    voyante: 'Voyante',
    sorciere: 'Sorcière',
    chasseur: 'Chasseur',
    cupidon: 'Cupidon',
    garde: 'Garde',
    ancien: 'Ancien',
    fillette: 'Petite fille',
    voleur: 'Voleur',
};

const TRACES: Record<Role | 'lune' | 'soleil' | 'capitaine', string> = {
    voleur: 'M3 9c3-2 6-2 9 0 3-2 6-2 9 0v4c-3 3-6 3-9 0-3 3-6 3-9 0zM8 12h.01M16 12h.01',
    fillette: 'M12 3a5 5 0 0 0-2 9.6V21h4v-8.4A5 5 0 0 0 12 3z',
    capitaine:
        'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
    loup: 'M4 3l4 5h8l4-5v10a8 8 0 0 1-16 0zM9 13h.01M15 13h.01M10 17l2 1 2-1',
    villageois: 'M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6',
    voyante:
        'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
    sorciere:
        'M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M7.5 15h9',
    chasseur:
        'M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM12 2v6M12 16v6M2 12h6M16 12h6',
    cupidon:
        'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z',
    garde: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4',
    ancien: 'M6 3h12M6 21h12M7 3c0 5 10 5 10 9s-10 4-10 9M17 3c0 5-10 5-10 9s10 4 10 9',
    lune: 'M20 14A8 8 0 1 1 10 4a6.5 6.5 0 0 0 10 10z',
    soleil: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2',
};

function Icone({
    trace,
    classe,
}: {
    trace: keyof typeof TRACES;
    classe: string;
}) {
    return (
        <svg
            viewBox="0 0 24 24"
            class={`inline-block shrink-0 align-[-0.15em] ${classe}`}
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
        >
            <path d={TRACES[trace]} />
        </svg>
    );
}

const FONDS_ROLES: Record<Role, string> = {
    loup: 'bg-peche',
    villageois: 'bg-menthe',
    voyante: 'bg-lavande',
    sorciere: 'bg-lavande',
    chasseur: 'bg-azur',
    cupidon: 'bg-peche',
    garde: 'bg-azur',
    ancien: 'bg-menthe',
    voleur: 'bg-azur',
    fillette: 'bg-lavande',
};

const ROLES_ANNONCES: Record<Role, string> = {
    loup: 'un loup-garou',
    villageois: 'un villageois',
    voyante: 'la voyante',
    sorciere: 'la sorcière',
    chasseur: 'le chasseur',
    cupidon: 'Cupidon',
    garde: 'le garde',
    ancien: 'l’ancien',
    voleur: 'le voleur',
    fillette: 'la petite fille',
};

const AIDES_ROLES: Record<Role, string> = {
    loup: 'Chaque nuit, tu choisis une victime avec ta meute. Le jour, fais-toi passer pour un villageois.',
    villageois:
        'Tu n’as aucun pouvoir, sauf ta voix : démasque les loups et vote.',
    voyante: 'Chaque nuit, tu découvres le rôle d’un joueur.',
    sorciere:
        'Tu as deux potions pour toute la partie : une qui sauve la victime des loups, une qui tue.',
    chasseur: 'Si tu meurs, tu emportes un joueur avec toi.',
    cupidon:
        'La première nuit, tu unis deux joueurs : si l’un meurt, l’autre meurt de chagrin. Ensuite, tu es un simple villageois.',
    garde: 'Chaque nuit, tu protèges un joueur des loups, jamais le même deux nuits de suite. Tu peux te protéger toi-même.',
    ancien: 'Tu survis à la première attaque des loups. Le reste du temps, tu es un villageois.',
    voleur: 'La première nuit, tu regardes les deux cartes restées hors du jeu et tu peux échanger la tienne contre l’une d’elles.',
    fillette:
        'La nuit, tu entrouvres les yeux : ton cellulaire te montre qui les loups visent, pas qui ils sont.',
};

const CAUSES: Record<Cause, string> = {
    loups: 'dévoré par les loups',
    poison: 'empoisonné',
    vote: 'éliminé par le village',
    chasseur: 'abattu par le chasseur',
    chagrin: 'mort de chagrin',
};

const RECITS: Record<Phase, string> = {
    roles: 'Chacun découvre son rôle en secret',
    voleur: 'La nuit tombe. Le voleur fouille les cartes restantes',
    succession: 'Le capitaine désigne son successeur',
    election: 'Le village élit son capitaine',
    cupidon: 'La nuit tombe. Cupidon bande son arc',
    voyante: 'La voyante ouvre les yeux',
    garde: 'Le garde fait sa ronde',
    loups: 'Les loups-garous choisissent leur proie',
    sorciere: 'La sorcière se réveille',
    aube: 'Le jour se lève',
    chasseur: 'Le chasseur tire une dernière fois',
    debat: 'Le village débat',
    vote: 'Le village vote',
    verdict: 'Le village a tranché',
    fini: 'Partie terminée',
};

const NUIT: Phase[] = [
    'voleur',
    'cupidon',
    'voyante',
    'garde',
    'loups',
    'sorciere',
];

function epitaphe(joueurs: Participant[], mort: Mort): string {
    const role = mort.role ? ` : c’était ${ROLES_ANNONCES[mort.role]}` : '';
    return `${pseudoDe(joueurs, mort.joueur)} est ${CAUSES[mort.cause]}${role}.`;
}

function annonce(joueurs: Participant[], vue: VuePublique): string {
    const morts = vue.annonce
        .map((joueur) => vue.morts.find((autre) => autre.joueur === joueur))
        .filter((mort) => mort !== undefined);
    if (vue.phase !== 'aube' && vue.phase !== 'verdict') {
        return morts
            .filter((mort) => ['chasseur', 'chagrin'].includes(mort.cause))
            .map((mort) => epitaphe(joueurs, mort))
            .join(' ');
    }
    if (morts.length === 0) {
        return vue.phase === 'aube'
            ? 'Personne n’est mort cette nuit.'
            : 'Le village n’a pas réussi à se décider.';
    }
    return morts.map((mort) => epitaphe(joueurs, mort)).join(' ');
}

export function EcranVillage({ salle }: PropsEcran) {
    const vue = salle.partie.publique as VuePublique;
    const { joueurs } = salle.partie;
    const secondes = useSecondes(salle.partie);
    const deJour = ['debat', 'vote', 'election'].includes(vue.phase);
    const deNuit = NUIT.includes(vue.phase);
    const comptes = (Object.keys(NOMS_ROLES) as Role[])
        .map((role) => ({
            role,
            nombre: vue.composition.filter((autre) => autre === role).length,
        }))
        .filter(({ nombre }) => nombre > 0);
    return (
        <div class="flex min-h-0 flex-1 flex-col gap-[1.2rem]">
            <div class="flex items-center justify-between gap-6">
                <p
                    key={vue.phase}
                    class="anim-glisse font-main text-5xl text-lien"
                >
                    <Icone
                        trace={deNuit ? 'lune' : 'soleil'}
                        classe="mr-[0.6rem] h-[2.6rem] w-[2.6rem]"
                    />
                    {RECITS[vue.phase]}
                </p>
                <p class="shrink-0 text-2xl text-ardoise">
                    {vue.nuit > 0 && `Nuit ${String(vue.nuit)}`}
                    {deJour && secondes !== null && ` · ${String(secondes)} s`}
                </p>
            </div>
            <ul
                class="flex flex-wrap gap-[0.5rem]"
                aria-label="Rôles de ce village"
            >
                {comptes.map(({ role, nombre }) => (
                    <li
                        key={role}
                        class={`rounded-full border-[0.12rem] border-encre px-[0.8rem] py-[0.1rem] text-xl font-semibold ${FONDS_ROLES[role]}`}
                    >
                        <Icone
                            trace={role}
                            classe="mr-[0.3rem] h-[1.2rem] w-[1.2rem]"
                        />
                        {nombre} {NOMS_ROLES[role]}
                    </li>
                ))}
            </ul>
            <p
                key={`${vue.phase}-${String(vue.morts.length)}`}
                class="anim-entree min-h-[5rem] text-3xl"
            >
                {annonce(joueurs, vue)}
                {vue.phase === 'roles' &&
                    'Regarde ton cellulaire, à l’abri des regards.'}
                {vue.phase === 'vote' &&
                    vue.candidats.length > 0 &&
                    ` Égalité ! Second vote entre ${vue.candidats
                        .map((candidat) => pseudoDe(joueurs, candidat))
                        .join(' et ')}.`}
                {vue.pouvoirsPerdus &&
                    !deNuit &&
                    ' L’ancien est mort de la main du village : plus aucun pouvoir ne fonctionne.'}
                {vue.phase === 'debat' &&
                    ` ${String(vue.prets.length)} joueur${vue.prets.length > 1 ? 's veulent' : ' veut'} passer au vote.`}
                {vue.phase === 'chasseur' &&
                    ` ${pseudoDe(joueurs, vue.tireur ?? '')} choisit sa cible.`}
                {vue.phase === 'election' &&
                    ' Chacun vote sur son cellulaire. La voix du capitaine comptera double, et elle départage les égalités.'}
                {vue.phase === 'succession' &&
                    ` ${pseudoDe(joueurs, vue.capitaine ?? '')} choisit qui portera l’étoile.`}
                {deNuit && ' Tout le village dort. Silence…'}
            </p>
            <ul class="grid flex-1 grid-cols-4 content-start gap-[0.8rem]">
                {joueurs.map((joueur) => {
                    const mort = vue.morts.find(
                        (autre) => autre.joueur === joueur.id,
                    );
                    const role = vue.roles?.[joueur.id] ?? mort?.role ?? null;
                    const voix = Object.values(vue.votes ?? {}).filter(
                        (cible) => cible === joueur.id,
                    ).length;
                    let etat = '';
                    if (mort) {
                        etat = role ? NOMS_ROLES[role] : 'mort';
                    } else if (
                        vue.phase === 'vote' ||
                        vue.phase === 'election'
                    ) {
                        etat = vue.votants.includes(joueur.id) ? 'a voté' : '';
                    } else if (vue.phase === 'roles') {
                        etat = vue.prets.includes(joueur.id) ? 'prêt' : '';
                    } else if (vue.phase === 'debat') {
                        etat = vue.prets.includes(joueur.id)
                            ? 'veut voter'
                            : '';
                    } else if (vue.phase === 'verdict' && voix > 0) {
                        etat = `${String(voix)} voix`;
                    }
                    return (
                        <li
                            key={joueur.id}
                            class={`flex items-center gap-[0.7rem] rounded-2xl border-2 bg-surface px-[0.9rem] py-[0.5rem] transition-opacity duration-500 ${mort ? 'border-brume opacity-45' : 'border-lien'} ${joueur.connecte ? '' : 'opacity-60'}`}
                        >
                            <Pastille
                                joueurs={joueurs}
                                id={joueur.id}
                                classe="h-[2.6rem] w-[2.6rem] text-2xl"
                            />
                            <span class="flex min-w-0 flex-col">
                                <span
                                    class={`truncate text-2xl font-bold ${mort ? 'line-through' : ''}`}
                                >
                                    {joueur.pseudo}
                                    {vue.capitaine === joueur.id && (
                                        <Icone
                                            trace="capitaine"
                                            classe="ml-[0.4rem] h-[1.4rem] w-[1.4rem] text-lien"
                                        />
                                    )}
                                </span>
                                <span class="min-h-[1.5rem] truncate text-lg text-ardoise">
                                    {etat}
                                </span>
                            </span>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}

function Cibles({
    joueurs,
    cibles,
    verbe,
    notes,
    choisies = [],
    surChoix,
}: {
    joueurs: Participant[];
    cibles: string[];
    verbe: string;
    notes?: Record<string, string>;
    choisies?: string[];
    surChoix: (cible: string) => void;
}) {
    return (
        <div
            class={
                cibles.length > 5
                    ? 'grid grid-cols-2 gap-2 [&_button]:w-full [&_button]:px-1'
                    : 'flex flex-col gap-2'
            }
        >
            {cibles.map((cible) => (
                <Bouton
                    key={cible}
                    variante={
                        choisies.includes(cible) ? 'principal' : 'discret'
                    }
                    surClic={() => {
                        surChoix(cible);
                    }}
                >
                    {cibles.length > 5 ? '' : `${verbe} `}
                    {pseudoDe(joueurs, cible)}
                    {notes?.[cible] ? ` (${notes[cible]})` : ''}
                </Bouton>
            ))}
        </div>
    );
}

export function ManetteVillage({ salle, moi, envoyer }: PropsManette) {
    const vue = salle.partie.publique as VuePublique;
    const prive = salle.partie.privee as VuePrivee;
    const { joueurs } = salle.partie;
    const secondes = useSecondes(salle.partie);
    const [sauver, setSauver] = useState(false);
    const [poison, setPoison] = useState<string | null>(null);
    const [couple, setCouple] = useState<string[]>([]);
    const id = moi.id ?? '';
    const enVie = vue.vivants.includes(id);
    const autres = vue.vivants.filter(
        (joueur) => joueur !== id && joueur !== prive.amour,
    );
    const { phase, nuit } = vue;
    useEffect(() => {
        setSauver(false);
        setPoison(null);
        setCouple([]);
    }, [phase, nuit]);

    const coup = (contenu: object) => {
        envoyer({ type: 'coup', coup: contenu });
    };

    const role = prive.role ?? 'villageois';
    const entete = (
        <p class="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ardoise">
            <span
                class={`shrink-0 rounded-full border-2 border-encre px-2 font-semibold whitespace-nowrap text-encre ${FONDS_ROLES[role]}`}
            >
                <Icone trace={role} classe="mr-1 h-4 w-4" />
                {NOMS_ROLES[role]}
            </span>
            {!enVie && <span>Tu es mort : plus un mot !</span>}
            {secondes !== null &&
                [
                    'debat',
                    'vote',
                    'chasseur',
                    'election',
                    'succession',
                ].includes(vue.phase) &&
                `${String(secondes)} s`}
        </p>
    );

    if (vue.phase === 'roles') {
        return (
            <Cadre>
                <div
                    class={`anim-pop flex flex-col items-center gap-1 rounded-2xl border-2 border-encre p-4 text-center ${FONDS_ROLES[role]}`}
                >
                    <Icone trace={role} classe="h-14 w-14" />
                    <p class="font-titre text-3xl font-extrabold">
                        {NOMS_ROLES[role]}
                    </p>
                </div>
                <p>{AIDES_ROLES[role]}</p>
                {prive.meute.length > 1 && (
                    <p class="text-sm">
                        Ta meute :{' '}
                        {prive.meute
                            .map((loup) => pseudoDe(joueurs, loup))
                            .join(', ')}
                        .
                    </p>
                )}
                {vue.prets.includes(id) ? (
                    <p class="text-sm text-ardoise">On attend les autres.</p>
                ) : (
                    <Bouton
                        surClic={() => {
                            coup({ type: 'pret' });
                        }}
                    >
                        J’ai compris
                    </Bouton>
                )}
            </Cadre>
        );
    }

    let corps = (
        <p class="font-semibold">
            {NUIT.includes(vue.phase)
                ? `${annonce(joueurs, vue)} C’est la nuit. Ferme les yeux et attends.`.trim()
                : annonce(joueurs, vue) || `${RECITS[vue.phase]}.`}
        </p>
    );
    if (enVie && vue.phase === 'voleur' && role === 'voleur') {
        corps = (
            <>
                <p class="font-semibold">
                    {prive.permises.includes(-1)
                        ? 'Deux cartes sont restées hors du jeu. Tu peux en prendre une.'
                        : 'Il te faut un loup-garou : tu dois prendre cette carte.'}
                </p>
                <div class="grid grid-cols-2 gap-2">
                    {prive.reserve.map((carte, rang) => (
                        <button
                            key={rang}
                            type="button"
                            disabled={!prive.permises.includes(rang)}
                            class={`anim-pop flex flex-col items-center gap-1 rounded-2xl border-2 border-encre p-3 text-center font-semibold text-encre disabled:opacity-40 ${FONDS_ROLES[carte]}`}
                            onClick={() => {
                                coup({ type: 'voler', carte: rang });
                            }}
                        >
                            <Icone trace={carte} classe="h-9 w-9" />
                            {NOMS_ROLES[carte]}
                        </button>
                    ))}
                </div>
                {prive.permises.includes(-1) && (
                    <Bouton
                        variante="discret"
                        surClic={() => {
                            coup({ type: 'voler', carte: -1 });
                        }}
                    >
                        Garder ma carte
                    </Bouton>
                )}
            </>
        );
    } else if (
        enVie &&
        vue.phase === 'loups' &&
        role === 'fillette' &&
        prive.espionnage.length > 0
    ) {
        corps = (
            <p class="font-semibold">
                Tu entrouvres les yeux : les loups rôdent autour de{' '}
                {[...new Set(prive.espionnage)]
                    .map((cible) => pseudoDe(joueurs, cible))
                    .join(' et ')}
                .
            </p>
        );
    } else if (vue.phase === 'succession' && vue.capitaine === id) {
        corps = (
            <>
                <p class="font-semibold">
                    Tu étais capitaine. Qui te succède ?
                </p>
                <Cibles
                    joueurs={joueurs}
                    cibles={vue.vivants}
                    verbe="Nommer"
                    surChoix={(cible) => {
                        coup({ type: 'nommer', cible });
                    }}
                />
            </>
        );
    } else if (enVie && vue.phase === 'election') {
        corps = vue.votants.includes(id) ? (
            <p class="font-semibold">Vote enregistré.</p>
        ) : (
            <>
                <p class="font-semibold">
                    Qui sera capitaine ? Sa voix comptera double.
                </p>
                <Cibles
                    joueurs={joueurs}
                    cibles={vue.vivants}
                    verbe="Élire"
                    surChoix={(cible) => {
                        coup({ type: 'elire', cible });
                    }}
                />
            </>
        );
    } else if (enVie && vue.phase === 'cupidon' && role === 'cupidon') {
        corps = (
            <>
                <p class="font-semibold">
                    Choisis les deux amoureux ({couple.length} sur 2).
                </p>
                <Cibles
                    joueurs={joueurs}
                    cibles={vue.vivants}
                    verbe=""
                    choisies={couple}
                    surChoix={(cible) => {
                        setCouple(
                            couple.includes(cible)
                                ? couple.filter((autre) => autre !== cible)
                                : [...couple, cible].slice(-2),
                        );
                    }}
                />
                <Bouton
                    desactive={couple.length !== 2}
                    surClic={() => {
                        coup({ type: 'unir', cibles: couple });
                    }}
                >
                    Unir ces deux joueurs
                </Bouton>
            </>
        );
    } else if (enVie && vue.phase === 'voyante' && role === 'voyante') {
        corps = (
            <>
                <p class="font-semibold">De qui veux-tu connaître le rôle ?</p>
                <Cibles
                    joueurs={joueurs}
                    cibles={autres}
                    verbe="Sonder"
                    surChoix={(cible) => {
                        coup({ type: 'sonder', cible });
                    }}
                />
            </>
        );
    } else if (enVie && vue.phase === 'garde' && role === 'garde') {
        corps = (
            <>
                <p class="font-semibold">Qui protèges-tu cette nuit ?</p>
                <Cibles
                    joueurs={joueurs}
                    cibles={vue.vivants.filter(
                        (joueur) => joueur !== prive.interdit,
                    )}
                    verbe="Protéger"
                    surChoix={(cible) => {
                        coup({ type: 'proteger', cible });
                    }}
                />
            </>
        );
    } else if (enVie && vue.phase === 'loups' && role === 'loup') {
        const notes: Record<string, string> = {};
        for (const [loup, cible] of Object.entries(prive.votesLoups)) {
            notes[cible] = [notes[cible], pseudoDe(joueurs, loup)]
                .filter(Boolean)
                .join(', ');
        }
        corps =
            id in prive.votesLoups ? (
                <p class="font-semibold">
                    Tu as choisi {pseudoDe(joueurs, prive.votesLoups[id] ?? '')}
                    . La meute finit de se décider.
                </p>
            ) : (
                <>
                    <p class="font-semibold">Qui la meute dévore-t-elle ?</p>
                    <Cibles
                        joueurs={joueurs}
                        cibles={autres.filter(
                            (joueur) => !prive.meute.includes(joueur),
                        )}
                        verbe="Dévorer"
                        notes={notes}
                        surChoix={(cible) => {
                            coup({ type: 'devorer', cible });
                        }}
                    />
                </>
            );
    } else if (enVie && vue.phase === 'sorciere' && role === 'sorciere') {
        corps = (
            <>
                <p class="font-semibold">
                    {prive.victime
                        ? `Les loups ont attaqué ${pseudoDe(joueurs, prive.victime)}.`
                        : 'Les loups n’ont fait aucune victime.'}
                </p>
                {prive.victime && prive.potions?.vie && (
                    <Bouton
                        variante={sauver ? 'principal' : 'discret'}
                        surClic={() => {
                            setSauver(!sauver);
                        }}
                    >
                        {sauver
                            ? 'Potion de vie : oui'
                            : 'Utiliser la potion de vie'}
                    </Bouton>
                )}
                {prive.potions?.mort && (
                    <>
                        <p class="text-sm">Potion de mort :</p>
                        <div class="flex flex-wrap gap-2">
                            {autres.map((cible) => (
                                <Bouton
                                    key={cible}
                                    variante={
                                        poison === cible
                                            ? 'principal'
                                            : 'discret'
                                    }
                                    surClic={() => {
                                        setPoison(
                                            poison === cible ? null : cible,
                                        );
                                    }}
                                >
                                    {pseudoDe(joueurs, cible)}
                                </Bouton>
                            ))}
                        </div>
                    </>
                )}
                <Bouton
                    surClic={() => {
                        coup({ type: 'potion', sauver, poison });
                    }}
                >
                    {sauver || poison ? 'Valider' : 'Ne rien faire'}
                </Bouton>
            </>
        );
    } else if (vue.phase === 'chasseur' && vue.tireur === id) {
        corps = (
            <>
                <p class="font-semibold">
                    Tu meurs, mais pas seul. Sur qui tires-tu ?
                </p>
                <Cibles
                    joueurs={joueurs}
                    cibles={autres}
                    verbe="Tirer sur"
                    surChoix={(cible) => {
                        coup({ type: 'tirer', cible });
                    }}
                />
            </>
        );
    } else if (enVie && vue.phase === 'debat') {
        corps = vue.prets.includes(id) ? (
            <p class="font-semibold">Tu veux voter. On attend la majorité.</p>
        ) : (
            <>
                <p class="font-semibold">
                    Discutez : qui sont les loups-garous ?
                </p>
                <Bouton
                    surClic={() => {
                        coup({ type: 'pret' });
                    }}
                >
                    Passer au vote
                </Bouton>
            </>
        );
    } else if (enVie && vue.phase === 'vote') {
        corps = vue.votants.includes(id) ? (
            <p class="font-semibold">Vote enregistré.</p>
        ) : (
            <>
                <p class="font-semibold">
                    {vue.candidats.length > 0
                        ? 'Égalité : second vote, entre les ex æquo seulement.'
                        : 'Qui le village élimine-t-il ?'}
                </p>
                <Cibles
                    joueurs={joueurs}
                    cibles={autres.filter(
                        (joueur) =>
                            vue.candidats.length === 0 ||
                            vue.candidats.includes(joueur),
                    )}
                    verbe="Voter contre"
                    surChoix={(cible) => {
                        coup({ type: 'voter', cible });
                    }}
                />
            </>
        );
    }

    return (
        <Cadre>
            {entete}
            {corps}
            {(vue.phase === 'aube' || vue.phase === 'verdict') && (
                <Bouton
                    surClic={() => {
                        coup({ type: 'suite' });
                    }}
                >
                    Continuer
                </Bouton>
            )}
            {vue.capitaine === id && enVie && (
                <p class="text-sm">
                    <Icone trace="capitaine" classe="mr-1 h-4 w-4" />
                    Tu es capitaine : ta voix compte double.
                </p>
            )}
            {prive.amour && (
                <p class="text-sm">
                    <Icone trace="cupidon" classe="mr-1 h-4 w-4" />
                    Tu es amoureux de {pseudoDe(joueurs, prive.amour)} : si l’un
                    de vous meurt, l’autre aussi.
                </p>
            )}
            {prive.couple.length === 2 && (
                <p class="text-sm">
                    Tes amoureux :{' '}
                    {prive.couple
                        .map((joueur) => pseudoDe(joueurs, joueur))
                        .join(' et ')}
                </p>
            )}
            {prive.visions.length > 0 && (
                <p class="text-sm">
                    Tes visions :{' '}
                    {prive.visions
                        .map(
                            (vision) =>
                                `${pseudoDe(joueurs, vision.cible)} (${NOMS_ROLES[vision.role]})`,
                        )
                        .join(', ')}
                </p>
            )}
            {prive.meute.length > 1 && (
                <p class="text-sm">
                    Ta meute :{' '}
                    {prive.meute
                        .map((loup) => pseudoDe(joueurs, loup))
                        .join(', ')}
                </p>
            )}
        </Cadre>
    );
}
