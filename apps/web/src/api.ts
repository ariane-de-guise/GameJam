export type Role = 'admin' | 'joueur';

export interface Profil {
    pseudo: string;
    courriel: string;
    role: Role;
    appareil: 'personnel' | 'tele';
}

export interface Invitation {
    id: string;
    role: Role;
    creeLe: string;
    expireLe: string;
    utiliseeLe: string | null;
    utiliseePar: string | null;
}

export interface InvitationCreee {
    id: string;
    jeton: string;
    role: Role;
    expireLe: string;
}

const MESSAGES: Record<string, string> = {
    identifiants: 'Identifiant ou mot de passe incorrect.',
    trop_de_tentatives: 'Trop de tentatives. Réessaie dans 15 minutes.',
    invitation: 'Ce lien d’invitation n’est plus valide.',
    pseudo_pris: 'Ce pseudo est déjà pris.',
    courriel_pris: 'Ce courriel a déjà un compte.',
    interdit: 'Tu n’as pas accès à cette page.',
    code_inconnu: 'Ce code est inconnu ou a expiré.',
};

export class ErreurApi extends Error {
    readonly statut: number;

    constructor(statut: number, erreur: string | undefined) {
        super(
            (erreur && MESSAGES[erreur]) ??
                (statut === 400
                    ? 'Vérifie les champs du formulaire.'
                    : 'Une erreur est survenue. Réessaie.'),
        );
        this.statut = statut;
    }
}

export function messageErreur(erreur: unknown): string {
    return erreur instanceof ErreurApi
        ? erreur.message
        : 'Le serveur ne répond pas. Réessaie.';
}

async function appeler<T>(
    methode: string,
    chemin: string,
    corps?: object,
): Promise<T> {
    const reponse = await fetch(`/api${chemin}`, {
        method: methode,
        credentials: 'same-origin',
        ...(corps
            ? {
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(corps),
              }
            : {}),
    });
    if (reponse.status === 204) {
        return undefined as T;
    }
    const donnees = (await reponse.json().catch(() => ({}))) as {
        erreur?: string;
    };
    if (!reponse.ok) {
        throw new ErreurApi(reponse.status, donnees.erreur);
    }
    return donnees as T;
}

export const api = {
    moi: () => appeler<Profil>('GET', '/moi'),
    connexion: (identifiant: string, motDePasse: string) =>
        appeler<Profil>('POST', '/connexion', { identifiant, motDePasse }),
    deconnexion: () => appeler<undefined>('POST', '/deconnexion'),
    verifierInvitation: (jeton: string) =>
        appeler<{ role: Role }>('POST', '/invitations/verifier', { jeton }),
    inscription: (champs: {
        jeton: string;
        pseudo: string;
        courriel: string;
        motDePasse: string;
    }) => appeler<Profil>('POST', '/inscription', champs),
    invitations: () => appeler<Invitation[]>('GET', '/invitations'),
    creerInvitation: (role: Role) =>
        appeler<InvitationCreee>('POST', '/invitations', { role }),
    revoquerInvitation: (id: string) =>
        appeler<undefined>('DELETE', `/invitations/${id}`),
    demanderJumelage: () =>
        appeler<{ code: string; secret: string }>(
            'POST',
            '/tele/jumelages',
            {},
        ),
    etatJumelage: (secret: string) =>
        appeler<{ etat: 'attente' | 'expire' | 'approuve'; profil?: Profil }>(
            'POST',
            '/tele/jumelages/etat',
            { secret },
        ),
    cartes: () => appeler<{ cle: string | null }>('GET', '/cartes'),
    favoris: () => appeler<string[]>('GET', '/favoris'),
    definirFavori: (jeu: string, favori: boolean) =>
        appeler<undefined>(favori ? 'PUT' : 'DELETE', `/favoris/${jeu}`),
    approuverJumelage: (code: string) =>
        appeler<undefined>('POST', '/tele/jumelages/approuver', { code }),
};
