import { useEffect, useState } from 'preact/hooks';
import { api, messageErreur } from '../api';
import { Alerte, Bouton, Carte, Champ, Page, Titre } from '../ui';

type Etat = 'verification' | 'valide' | 'invalide';

export function Inscription({ jeton }: { jeton: string }) {
    const [etat, setEtat] = useState<Etat>('verification');
    const [pseudo, setPseudo] = useState('');
    const [courriel, setCourriel] = useState('');
    const [motDePasse, setMotDePasse] = useState('');
    const [erreur, setErreur] = useState('');
    const [envoi, setEnvoi] = useState(false);

    useEffect(() => {
        api.verifierInvitation(jeton).then(
            () => {
                setEtat('valide');
            },
            () => {
                setEtat('invalide');
            },
        );
    }, [jeton]);

    async function soumettre(evenement: SubmitEvent) {
        evenement.preventDefault();
        setEnvoi(true);
        setErreur('');
        try {
            await api.inscription({ jeton, pseudo, courriel, motDePasse });
            window.location.replace('/');
        } catch (echec) {
            setErreur(messageErreur(echec));
            setEnvoi(false);
        }
    }

    if (etat === 'verification') {
        return (
            <Page>
                <p class="text-ardoise">Vérification du lien…</p>
            </Page>
        );
    }

    if (etat === 'invalide') {
        return (
            <Page>
                <Titre>Lien non valide</Titre>
                <Carte>
                    <p>
                        Ce lien d’invitation a déjà servi, a expiré ou a été
                        révoqué. Demande un nouveau lien.
                    </p>
                </Carte>
            </Page>
        );
    }

    return (
        <Page>
            <Titre>Crée ton compte</Titre>
            <Carte>
                <form
                    class="flex flex-col gap-4"
                    onSubmit={(evenement) => void soumettre(evenement)}
                >
                    <Champ
                        etiquette="Pseudo"
                        nom="pseudo"
                        type="text"
                        valeur={pseudo}
                        surSaisie={setPseudo}
                        autoComplete="username"
                        aide="3 à 20 lettres, chiffres, tirets ou soulignés."
                        minLength={3}
                        maxLength={20}
                        pattern="[\p{L}\p{N}_\-]{3,20}"
                    />
                    <Champ
                        etiquette="Courriel"
                        nom="courriel"
                        type="email"
                        valeur={courriel}
                        surSaisie={setCourriel}
                        autoComplete="email"
                        maxLength={254}
                    />
                    <Champ
                        etiquette="Mot de passe"
                        nom="motDePasse"
                        type="password"
                        valeur={motDePasse}
                        surSaisie={setMotDePasse}
                        autoComplete="new-password"
                        aide="Au moins 10 caractères."
                        minLength={10}
                        maxLength={200}
                    />
                    <Alerte message={erreur} />
                    <Bouton type="submit" desactive={envoi}>
                        Créer mon compte
                    </Bouton>
                </form>
            </Carte>
        </Page>
    );
}
