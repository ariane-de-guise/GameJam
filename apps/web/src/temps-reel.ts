import { useCallback, useEffect, useRef, useState } from 'preact/hooks';

export interface JoueurVu {
    id: string;
    pseudo: string;
    connecte: boolean;
    hote: boolean;
    victoires: number;
}

export interface Participant {
    id: string;
    pseudo: string;
    connecte: boolean;
}

export interface LigneBilan {
    points: number | null;
    texte: string;
    detail?: string;
}

export interface Bilan {
    lignes: Record<string, LigneBilan>;
    titre?: string;
    equipes?: {
        nom: string;
        joueurs: string[];
        texte: string;
        gagnante: boolean;
    }[];
    faits?: string[];
    gagnants?: string[];
    departage?: boolean;
}

export interface PartieVue {
    jeu: string;
    joueurs: Participant[];
    publique: unknown;
    privee: unknown;
    attendus: string[];
    classement: string[] | null;
    bilan: Bilan | null;
    reglages: Record<string, number>;
    resteMs: number | null;
}

export interface SalleVue {
    code: string;
    phase: string;
    ecranConnecte: boolean;
    joueurs: JoueurVu[];
    partie: PartieVue | null;
}

export interface OptionJeu {
    id: string;
    nom: string;
    choix: { valeur: number; nom: string }[];
    defaut: number;
}

export interface Prereglage {
    id: string;
    nom: string;
    description: string;
    reglages: Record<string, number>;
}

export interface JeuOffert {
    id: string;
    nom: string;
    joueursMin: number;
    joueursMax: number;
    options?: OptionJeu[];
    prereglages?: Prereglage[];
}

export type SalleEnPartie = SalleVue & { partie: PartieVue };

export interface PropsEcran {
    salle: SalleEnPartie;
}

export interface Refus {
    code: string;
    rang: number;
}

export interface PropsManette {
    salle: SalleEnPartie;
    moi: Moi;
    envoyer: (message: object) => void;
    refus?: Refus;
}

export interface Moi {
    role: 'ecran' | 'joueur';
    id: string | null;
}

export type Lien = 'connexion' | 'ouvert' | 'remplace';

export interface EtatSalle {
    lien: Lien;
    salle: SalleVue | null;
    moi: Moi | null;
    jeux: JeuOffert[];
    erreur: string;
    refus: Refus;
    raison: string;
}

interface MessageServeur {
    type: string;
    salle?: SalleVue | null;
    moi?: Moi | null;
    jeux?: JeuOffert[];
    erreur?: string;
    raison?: string;
}

const ERREURS: Record<string, string> = {
    salle_introuvable: 'Aucune salle ne porte ce code.',
    salle_pleine: 'Cette salle est pleine.',
    pseudo_invalide: 'Pseudo : 3 à 20 lettres, chiffres, tirets ou soulignés.',
    pseudo_pris: 'Ce pseudo est déjà pris dans cette salle.',
    deja_en_salle: 'Tu es déjà dans une salle.',
    reserve_a_l_hote: "Seul l'hôte peut faire cela.",
    reserve_au_televiseur: 'Le jeu se choisit au téléviseur.',
    joueur_introuvable: "Ce joueur n'est plus dans la salle.",
    partie_en_cours: 'Une partie est en cours dans cette salle.',
    nombre_de_joueurs: 'Le nombre de joueurs ne convient pas à ce jeu.',
    pas_ton_tour: "Ce n'est pas ton tour.",
    coup_invalide: "Ce coup n'est pas permis.",
    ouverture_insuffisante: 'Il faut au moins 51 points pour ouvrir.',
    pas_ouvert: "Ouvre d'abord en étalant au moins 51 points.",
    relance_invalide: "Ce montant de relance n'est pas permis.",
    mot_invalide: 'Écris un mot de 40 caractères au plus.',
    mauvaise_lettre: 'Ce mot ne commence pas par la lettre de ta carte.',
    derniere_carte_action:
        'On ne finit pas sur une carte Action : pioche une carte.',
    cible_invalide: 'Choisis un autre joueur.',
    longueur_invalide: "Ce mot n'a pas le bon nombre de lettres.",
    mot_inconnu: "Ce mot n'est pas dans le dictionnaire.",
    deja_essaye: 'Tu as déjà essayé ce mot.',
    mot_trop_court: 'Il faut au moins 3 lettres.',
    deja_trouve: 'Tu as déjà trouvé ce mot.',
    pas_sur_la_grille: 'Ce mot ne se trace pas sur la grille.',
    placement_invalide:
        'Les tuiles doivent former une seule ligne, sans trou, reliée aux mots déjà posés.',
    sac_trop_vide: 'Il reste moins de 7 tuiles dans le sac : plus d’échange.',
    dessin_plein: 'Le dessin est plein : efface ou annule des traits.',
    indice_invalide: 'Un indice tient en un seul mot, sans chiffre.',
    indice_trop_proche:
        'Cet indice ressemble trop à un mot de la grille : trouves-en un autre.',
    un_essai_d_abord: 'Désignez au moins un mot avant de vous arrêter.',
    indice_refuse:
        'Écris un seul mot pour le premier indice, deux au plus pour le second.',
    case_prise: 'Un pion occupe déjà cette case.',
    argent_insuffisant: 'Tu n’as pas assez d’argent.',
    combinaison_invalide: 'Ces cartes ne forment pas la combinaison demandée.',
    pioche_obligatoire: 'Pioche d’abord une carte.',
    programme_incomplet: 'Il faut poser tout ton programme d’un seul coup.',
    programme_non_revele:
        'Pose d’abord ton programme avant de compléter la table.',
    hypothese_obligatoire:
        'En entrant dans une pièce, tu dois formuler une hypothèse (ou accuser).',
    peut_payer:
        'Tu peux encore payer : démolis, hypothèque ou vends un bien avant de parler de faillite.',
    ressources_insuffisantes: 'Il te manque des ressources.',
    emplacement_invalide: 'On ne peut rien poser à cet endroit.',
    plus_de_pieces: 'Tu as déjà posé toutes tes pièces de ce genre.',
    carte_indisponible: 'Cette carte ne peut pas être jouée maintenant.',
    banque_vide: 'La banque n’a plus cette ressource.',
    defausse_invalide:
        'Choisis exactement le nombre de cartes demandé, parmi les tiennes.',
    mise_invalide:
        'Mise plus haut que la dernière mise, sans dépasser ton argent.',
    groupe_incomplet: 'Il faut posséder tout le groupe de couleur pour bâtir.',
    groupe_hypotheque: 'Un bien de ce groupe est hypothéqué.',
    construction_inegale: 'Bâtis et démolis également sur tout le groupe.',
    stock_epuise: 'La banque n’a plus de maisons ou d’hôtels.',
    batiments_presents: 'Démolis d’abord les bâtiments de ce groupe.',
    echange_invalide:
        'Cet échange est impossible : vérifie les biens et l’argent.',
    pose_interdite:
        'Ce domino ne va pas là : il doit toucher le château ou un terrain identique, dans un carré de cinq cases.',
    pose_possible: 'Ce domino peut encore être posé quelque part.',
    pioche_vide: 'La pioche est vide : prends la carte de la défausse.',
    trop_de_tentatives: 'Trop de codes essayés. Réessaie dans 15 minutes.',
};

const RAISONS: Record<string, string> = {
    fermee: 'La salle a été fermée.',
    expulse: "L'hôte t'a retiré de la salle.",
};

const DELAI_PING_MS = 30_000;
const DELAI_RETOUR_MS = 1500;
const CODE_REMPLACE = 4000;

const DEPART: EtatSalle = {
    lien: 'connexion',
    salle: null,
    moi: null,
    jeux: [],
    erreur: '',
    refus: { code: '', rang: 0 },
    raison: '',
};

export function useSalle(): EtatSalle & { envoyer: (message: object) => void } {
    const [etat, setEtat] = useState<EtatSalle>(DEPART);
    const socket = useRef<WebSocket | null>(null);

    useEffect(() => {
        let actif = true;
        let retour = 0;
        let ping = 0;

        const ouvrir = () => {
            const protocole =
                window.location.protocol === 'https:' ? 'wss' : 'ws';
            const nouvelle = new WebSocket(
                `${protocole}://${window.location.host}/api/ws`,
            );
            let ouverte = false;
            socket.current = nouvelle;

            nouvelle.addEventListener('open', () => {
                ouverte = true;
                setEtat((avant) => ({ ...avant, lien: 'ouvert' }));
                ping = window.setInterval(() => {
                    nouvelle.send(JSON.stringify({ type: 'ping' }));
                }, DELAI_PING_MS);
            });

            nouvelle.addEventListener('message', (evenement) => {
                const message = JSON.parse(
                    String(evenement.data),
                ) as MessageServeur;
                if (message.type === 'salle') {
                    setEtat((avant) => ({
                        ...avant,
                        salle: message.salle ?? null,
                        moi: message.moi ?? null,
                        jeux: message.jeux ?? avant.jeux,
                        erreur: '',
                        raison: RAISONS[message.raison ?? ''] ?? '',
                    }));
                } else if (
                    message.type === 'erreur' &&
                    message.erreur !== 'partie_terminee'
                ) {
                    setEtat((avant) => ({
                        ...avant,
                        refus: {
                            code: message.erreur ?? '',
                            rang: avant.refus.rang + 1,
                        },
                        erreur:
                            ERREURS[message.erreur ?? ''] ??
                            'Action refusée. Réessaie.',
                    }));
                }
            });

            nouvelle.addEventListener('close', (evenement) => {
                window.clearInterval(ping);
                if (!actif) {
                    return;
                }
                if (evenement.code === CODE_REMPLACE) {
                    setEtat((avant) => ({ ...avant, lien: 'remplace' }));
                    return;
                }
                setEtat((avant) => ({ ...avant, lien: 'connexion' }));
                if (!ouverte) {
                    void fetch('/api/moi', { credentials: 'same-origin' }).then(
                        (reponse) => {
                            if (reponse.status === 401) {
                                window.location.reload();
                            }
                        },
                        () => undefined,
                    );
                }
                retour = window.setTimeout(ouvrir, DELAI_RETOUR_MS);
            });
        };

        ouvrir();
        return () => {
            actif = false;
            window.clearTimeout(retour);
            window.clearInterval(ping);
            socket.current?.close();
        };
    }, []);

    const envoyer = useCallback((message: object) => {
        if (socket.current?.readyState === WebSocket.OPEN) {
            socket.current.send(JSON.stringify(message));
        }
    }, []);

    return { ...etat, envoyer };
}
