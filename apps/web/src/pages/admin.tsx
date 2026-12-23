import { useEffect, useState } from 'preact/hooks';
import { type Invitation, api, messageErreur } from '../api';
import { Alerte, Bouton, Carte, Titre } from '../ui';

const FORMAT_DATE = new Intl.DateTimeFormat('fr-CA', {
    dateStyle: 'medium',
    timeStyle: 'short',
});

function dater(texte: string): string {
    return FORMAT_DATE.format(new Date(texte)).replace(
        /(\d) h (\d)/,
        '$1\u00a0h\u00a0$2',
    );
}

function etatDe(invitation: Invitation): string {
    if (invitation.utiliseeLe) {
        return `Utilisée par ${invitation.utiliseePar ?? 'un compte supprimé'}`;
    }
    if (new Date(invitation.expireLe) <= new Date()) {
        return 'Expirée';
    }
    return `Valide jusqu’au ${dater(invitation.expireLe)}`;
}

export function Admin() {
    const [invitations, setInvitations] = useState<Invitation[]>([]);
    const [lien, setLien] = useState('');
    const [copie, setCopie] = useState(false);
    const [erreur, setErreur] = useState('');

    async function charger() {
        try {
            setInvitations(await api.invitations());
        } catch (echec) {
            setErreur(messageErreur(echec));
        }
    }

    useEffect(() => {
        void charger();
    }, []);

    async function creer() {
        setErreur('');
        setCopie(false);
        try {
            const invitation = await api.creerInvitation('joueur');
            setLien(
                `${window.location.origin}/inscription#${invitation.jeton}`,
            );
            await charger();
        } catch (echec) {
            setErreur(messageErreur(echec));
        }
    }

    async function copier() {
        try {
            await navigator.clipboard.writeText(lien);
            setCopie(true);
        } catch {
            setCopie(false);
        }
    }

    async function revoquer(id: string) {
        setErreur('');
        try {
            await api.revoquerInvitation(id);
            await charger();
        } catch (echec) {
            setErreur(messageErreur(echec));
        }
    }

    return (
        <main class="mx-auto flex min-h-dvh max-w-2xl flex-col gap-6 p-6">
            <a href="/" class="text-sm font-semibold text-lien">
                Retour à l'accueil
            </a>
            <Titre>Invitations</Titre>
            <Carte>
                <p>
                    Chaque lien crée un seul compte joueur et reste valide 7
                    jours.
                </p>
                <Bouton surClic={() => void creer()}>Créer un lien</Bouton>
                {lien && (
                    <div class="flex flex-col gap-2">
                        <p class="text-sm font-semibold">
                            Copie ce lien maintenant : il ne sera plus affiché.
                        </p>
                        <code class="rounded-lg bg-nuage p-3 text-sm break-all">
                            {lien}
                        </code>
                        <Bouton
                            variante="discret"
                            surClic={() => void copier()}
                        >
                            {copie ? 'Lien copié' : 'Copier le lien'}
                        </Bouton>
                    </div>
                )}
                <Alerte message={erreur} />
            </Carte>
            <ul class="flex flex-col gap-3">
                {invitations.map((invitation) => (
                    <li
                        key={invitation.id}
                        class="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-encre bg-surface p-4"
                    >
                        <div class="flex flex-col">
                            <span class="font-semibold">
                                {etatDe(invitation)}
                            </span>
                            <span class="text-sm text-ardoise">
                                Créée le {dater(invitation.creeLe)}
                                {invitation.role === 'admin' &&
                                    ' · administration'}
                            </span>
                        </div>
                        {!invitation.utiliseeLe && (
                            <Bouton
                                variante="discret"
                                surClic={() => void revoquer(invitation.id)}
                            >
                                Révoquer
                            </Bouton>
                        )}
                    </li>
                ))}
            </ul>
        </main>
    );
}
