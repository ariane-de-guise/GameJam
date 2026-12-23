import { useState } from 'preact/hooks';
import { api, messageErreur } from '../api';
import { Alerte, Bouton, Carte, Champ, Page, Titre } from '../ui';

export function Connexion({ suite }: { suite: string }) {
    const [identifiant, setIdentifiant] = useState('');
    const [motDePasse, setMotDePasse] = useState('');
    const [erreur, setErreur] = useState('');
    const [envoi, setEnvoi] = useState(false);

    async function soumettre(evenement: SubmitEvent) {
        evenement.preventDefault();
        setEnvoi(true);
        setErreur('');
        try {
            await api.connexion(identifiant, motDePasse);
            window.location.replace(suite);
        } catch (echec) {
            setErreur(messageErreur(echec));
            setEnvoi(false);
        }
    }

    return (
        <Page>
            <Titre>GameJam</Titre>
            <Carte>
                <form
                    class="flex flex-col gap-4"
                    onSubmit={(evenement) => void soumettre(evenement)}
                >
                    <Champ
                        etiquette="Pseudo ou courriel"
                        nom="identifiant"
                        type="text"
                        valeur={identifiant}
                        surSaisie={setIdentifiant}
                        autoComplete="username"
                        maxLength={254}
                    />
                    <Champ
                        etiquette="Mot de passe"
                        nom="motDePasse"
                        type="password"
                        valeur={motDePasse}
                        surSaisie={setMotDePasse}
                        autoComplete="current-password"
                        maxLength={200}
                    />
                    <Alerte message={erreur} />
                    <Bouton type="submit" desactive={envoi}>
                        Se connecter
                    </Bouton>
                </form>
            </Carte>
            <p class="text-sm text-ardoise">
                Pas de compte ? L’inscription se fait par lien d’invitation.
            </p>
        </Page>
    );
}
