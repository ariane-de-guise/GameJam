import { useEffect, useRef, useState } from 'preact/hooks';
import type { Profil } from '../api';
import { ECRANS_DE_JEU } from '../jeux';
import { Jauge, Lever } from '../jeux/ambiance';
import { FICHES } from '../jeux/catalogue';
import { Classement, Pastille } from '../jeux/classement';
import { useVibrationAMonTour } from '../son';
import { useSalle } from '../temps-reel';
import { ReglesCellulaire } from './regles';
import {
    Alerte,
    Bouton,
    Carte,
    Champ,
    Page,
    PleinEcran,
    Titre,
    useEcranAllume,
} from '../ui';

const JEUX_SANS_SIGNAL = new Set(['nuit-au-village']);
const MOTIF_PSEUDO = '[\\p{L}\\p{N}_\\-]{3,20}';

export function Manette({ profil }: { profil: Profil }) {
    const { lien, salle, moi, jeux, erreur, refus, raison, envoyer } =
        useSalle();
    const [menu, setMenu] = useState(false);
    const [alerteVue, setAlerteVue] = useState(false);
    useEffect(() => {
        if (!erreur) {
            setAlerteVue(false);
            return undefined;
        }
        setAlerteVue(true);
        const minuterie = window.setTimeout(() => {
            setAlerteVue(false);
        }, 3500);
        return () => {
            window.clearTimeout(minuterie);
        };
    }, [erreur, refus.rang]);
    const salonVu = useRef(false);
    if (salle && !salle.partie) {
        salonVu.current = true;
    }
    const enJeu = salle?.partie?.jeu ?? '';
    useEffect(() => {
        setMenu(false);
    }, [enJeu]);
    const [code, setCode] = useState(
        window.location.hash.slice(1).toUpperCase(),
    );
    const [pseudo, setPseudo] = useState(profil.pseudo);
    useEcranAllume(salle !== null);
    const aMonTour =
        salle?.partie?.attendus.includes(moi?.id ?? '') === true &&
        salle.partie.classement === null &&
        !JEUX_SANS_SIGNAL.has(salle.partie.jeu);
    useVibrationAMonTour(aMonTour);

    const moiJoueur = salle?.joueurs.find((joueur) => joueur.id === moi?.id);
    const pseudoServeur = moiJoueur?.pseudo;

    useEffect(() => {
        if (pseudoServeur !== undefined) {
            setPseudo(pseudoServeur);
        }
    }, [pseudoServeur]);

    if (lien === 'remplace') {
        return (
            <Page>
                <Titre>GameJam</Titre>
                <Carte>
                    <p>
                        Ta manette est ouverte dans un autre onglet ou sur un
                        autre appareil.
                    </p>
                    <Bouton
                        surClic={() => {
                            window.location.reload();
                        }}
                    >
                        Reprendre ici
                    </Bouton>
                </Carte>
            </Page>
        );
    }

    if (!salle || moi?.role !== 'joueur') {
        return (
            <Page>
                <Titre>Rejoins une salle</Titre>
                <Carte>
                    <form
                        class="flex flex-col gap-4"
                        onSubmit={(evenement) => {
                            evenement.preventDefault();
                            envoyer({ type: 'rejoindre', code, pseudo });
                        }}
                    >
                        <Champ
                            etiquette="Code de la salle"
                            nom="code"
                            type="text"
                            valeur={code}
                            surSaisie={(valeur) => {
                                setCode(valeur.toUpperCase());
                            }}
                            autoComplete="off"
                            aide="Les 4 lettres affichées sur le téléviseur."
                            minLength={4}
                            maxLength={4}
                        />
                        <Champ
                            etiquette="Ton pseudo pour cette partie"
                            nom="pseudo"
                            type="text"
                            valeur={pseudo}
                            surSaisie={setPseudo}
                            autoComplete="off"
                            aide="Celui de ton compte par défaut. Tu peux en changer à chaque partie."
                            minLength={3}
                            maxLength={20}
                            pattern={MOTIF_PSEUDO}
                        />
                        <Alerte message={erreur || raison} />
                        <Bouton type="submit" desactive={lien !== 'ouvert'}>
                            {lien === 'ouvert' ? 'Rejoindre' : 'Connexion…'}
                        </Bouton>
                    </form>
                </Carte>
                <a href="/jumeler" class="text-sm font-semibold text-lien">
                    Connecter un téléviseur
                </a>
                <a href="/" class="text-sm font-semibold text-lien">
                    Retour à l'accueil
                </a>
            </Page>
        );
    }

    const hote = moiJoueur?.hote === true;
    const presents = salle.joueurs.filter((joueur) => joueur.connecte).length;

    if (salle.partie) {
        const jeu = ECRANS_DE_JEU[salle.partie.jeu];
        const { classement } = salle.partie;
        const nomDuJeu =
            jeux.find((offert) => offert.id === salle.partie?.jeu)?.nom ??
            'Partie';
        const aMoi = aMonTour;
        return (
            <main class="relative mx-auto flex h-dvh w-full max-w-md flex-col overflow-hidden break-words">
                <header
                    class={`relative flex shrink-0 items-center justify-between gap-2 border-b-2 border-encre px-2 py-1 transition-colors duration-300 ${aMoi ? 'bg-menthe' : 'bg-surface'}`}
                >
                    <PleinEcran forme="barre" />
                    <p class="min-w-0 flex-1 truncate font-titre text-base font-extrabold">
                        {nomDuJeu}
                    </p>
                    {aMoi && (
                        <span class="anim-pouls shrink-0 rounded-full border-2 border-encre bg-surface px-2 text-xs font-bold">
                            À toi !
                        </span>
                    )}
                    <span
                        class={`shrink-0 text-xs text-ardoise ${aMoi && lien === 'ouvert' ? 'max-[339px]:hidden' : ''}`}
                    >
                        {lien === 'ouvert' ? salle.code : 'Reconnexion…'}
                    </span>
                    <button
                        type="button"
                        class="min-h-9 shrink-0 rounded-full border-2 border-encre bg-surface px-4 text-sm font-semibold"
                        aria-expanded={menu}
                        onClick={() => {
                            setMenu(true);
                        }}
                    >
                        Menu
                    </button>
                    <Jauge
                        resteMs={classement ? null : salle.partie.resteMs}
                        classe="absolute inset-x-0 -bottom-[5px] z-10 h-[3px]"
                    />
                </header>
                {salonVu.current && (
                    <Lever
                        key={salle.partie.jeu}
                        nom={nomDuJeu}
                        accroche={FICHES[salle.partie.jeu]?.accroche ?? ''}
                        grand={false}
                    />
                )}
                <div class="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-2 [&>div]:gap-2 [&>div]:p-3">
                    {classement ? (
                        <Classement
                            joueurs={salle.partie.joueurs}
                            classement={classement}
                            grand={false}
                            bilan={salle.partie.bilan}
                            ensemble={
                                jeu?.ensemble?.(salle.partie.publique) ?? null
                            }
                        />
                    ) : jeu ? (
                        <jeu.Manette
                            salle={{ ...salle, partie: salle.partie }}
                            moi={moi}
                            envoyer={envoyer}
                            refus={refus}
                        />
                    ) : (
                        <Carte>
                            <p>
                                Ce jeu demande une version plus récente :
                                recharge la page.
                            </p>
                        </Carte>
                    )}
                    {classement &&
                        (hote ? (
                            <div class="sticky bottom-0 z-10 grid grid-cols-2 !gap-2 rounded-xl bg-ciel/90 !px-0 !py-2">
                                <Bouton
                                    surClic={() => {
                                        envoyer({ type: 'rejouer' });
                                    }}
                                >
                                    ↻ Rejouer
                                </Bouton>
                                <Bouton
                                    variante="discret"
                                    surClic={() => {
                                        envoyer({ type: 'terminer' });
                                    }}
                                >
                                    Autre jeu
                                </Bouton>
                            </div>
                        ) : (
                            <p class="relative z-10 text-sm text-ardoise">
                                La suite se décide au téléviseur : rejouer ou
                                choisir un autre jeu.
                            </p>
                        ))}
                </div>
                {alerteVue && (
                    <div class="anim-entree pointer-events-none absolute inset-x-2 top-12 z-40 rounded-lg shadow-petite">
                        <Alerte message={erreur} />
                    </div>
                )}
                {menu && (
                    <div class="fixed inset-0 z-50 flex flex-col gap-3 overflow-y-auto bg-ciel p-4">
                        <Bouton
                            surClic={() => {
                                setMenu(false);
                            }}
                        >
                            Revenir au jeu
                        </Bouton>
                        {!classement && (
                            <ReglesCellulaire jeu={salle.partie.jeu} />
                        )}
                        {hote && !classement && (
                            <Bouton
                                variante="discret"
                                surClic={() => {
                                    setMenu(false);
                                    envoyer({ type: 'terminer' });
                                }}
                            >
                                Arrêter la partie
                            </Bouton>
                        )}
                    </div>
                )}
            </main>
        );
    }

    return (
        <Page>
            <header class="flex items-baseline justify-between gap-2">
                <Titre>Salle {salle.code}</Titre>
                <span class="shrink-0 text-sm text-ardoise max-[339px]:text-xs">
                    {lien === 'ouvert' ? 'Connecté' : 'Reconnexion…'}
                </span>
            </header>
            <Carte>
                <form
                    class="flex flex-col gap-3"
                    onSubmit={(evenement) => {
                        evenement.preventDefault();
                        envoyer({ type: 'renommer', pseudo });
                    }}
                >
                    <Champ
                        etiquette="Ton pseudo pour cette partie"
                        nom="pseudo"
                        type="text"
                        valeur={pseudo}
                        surSaisie={setPseudo}
                        autoComplete="off"
                        minLength={3}
                        maxLength={20}
                        pattern={MOTIF_PSEUDO}
                    />
                    <Alerte message={erreur} />
                    <Bouton
                        type="submit"
                        variante="discret"
                        desactive={pseudo === pseudoServeur}
                    >
                        Changer de pseudo
                    </Bouton>
                </form>
            </Carte>
            <ul class="flex flex-col gap-2" aria-label="Joueurs">
                {salle.joueurs.map((joueur) => (
                    <li
                        key={joueur.id}
                        class={`anim-entree flex items-center gap-3 rounded-xl border-2 border-encre bg-surface px-3 py-2 ${joueur.connecte ? '' : 'opacity-60'}`}
                    >
                        <Pastille
                            joueurs={salle.joueurs}
                            id={joueur.id}
                            classe="h-10 w-10 text-lg"
                        />
                        <span class="flex min-w-0 flex-1 flex-col">
                            <span class="leading-tight font-semibold break-words">
                                {joueur.pseudo}
                                {joueur.id === moi.id && ' (toi)'}
                                {joueur.victoires > 0 &&
                                    ` ★${String(joueur.victoires)}`}
                            </span>
                            <span class="text-sm text-ardoise">
                                {joueur.connecte
                                    ? joueur.hote
                                        ? 'Hôte'
                                        : 'Dans la salle'
                                    : 'Déconnecté'}
                            </span>
                        </span>
                        {hote && joueur.id !== moi.id && (
                            <Bouton
                                variante="discret"
                                surClic={() => {
                                    envoyer({
                                        type: 'expulser',
                                        joueur: joueur.id,
                                    });
                                }}
                            >
                                Retirer
                            </Bouton>
                        )}
                    </li>
                ))}
            </ul>
            <Carte>
                <p class="font-titre text-xl font-extrabold">
                    Le jeu se choisit au téléviseur
                </p>
                <p class="text-sm text-ardoise">
                    Avec la télécommande : choisis un jeu, lis sa fiche, puis
                    appuie sur Jouer.{' '}
                    {presents > 1
                        ? `Vous êtes ${String(presents)} dans la salle.`
                        : 'Tu es seul dans la salle pour l’instant.'}
                </p>
            </Carte>
            {!salle.ecranConnecte && (
                <p class="text-sm text-ardoise">
                    Le téléviseur est déconnecté. La salle ferme dans une minute
                    sans lui.
                </p>
            )}
            <Bouton
                variante="discret"
                surClic={() => {
                    envoyer({ type: 'quitter' });
                }}
            >
                Quitter la salle
            </Bouton>
        </Page>
    );
}
