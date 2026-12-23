import { useState } from 'preact/hooks';
import { api, messageErreur } from '../api';
import { Alerte, Bouton, Carte, Champ, Page, Titre } from '../ui';

export function Jumeler() {
    const [code, setCode] = useState(
        window.location.hash.slice(1).toUpperCase(),
    );
    const [erreur, setErreur] = useState('');
    const [envoi, setEnvoi] = useState(false);
    const [reussi, setReussi] = useState(false);

    async function soumettre(evenement: SubmitEvent) {
        evenement.preventDefault();
        setEnvoi(true);
        setErreur('');
        try {
            await api.approuverJumelage(code);
            setReussi(true);
        } catch (echec) {
            setErreur(messageErreur(echec));
        }
        setEnvoi(false);
    }

    if (reussi) {
        return (
            <Page>
                <Titre>Téléviseur connecté</Titre>
                <Carte>
                    <p>
                        Le téléviseur ouvre une salle dans quelques secondes.
                        Rejoins-la avec le code qu’il affiche.
                    </p>
                </Carte>
                <a href="/manette" class="font-semibold text-lien">
                    Rejoindre une salle
                </a>
            </Page>
        );
    }

    return (
        <Page>
            <Titre>Connecter un téléviseur</Titre>
            <Carte>
                <p class="text-sm text-ardoise">
                    Le téléviseur utilisera ton compte pour afficher les salles.
                    Ne connecte qu’un écran que tu as sous les yeux.
                </p>
                <form
                    class="flex flex-col gap-4"
                    onSubmit={(evenement) => void soumettre(evenement)}
                >
                    <Champ
                        etiquette="Code affiché sur le téléviseur"
                        nom="code"
                        type="text"
                        valeur={code}
                        surSaisie={(valeur) => {
                            setCode(valeur.toUpperCase());
                        }}
                        autoComplete="off"
                        aide="6 caractères, avec ou sans tiret."
                        minLength={6}
                        maxLength={8}
                    />
                    <Alerte message={erreur} />
                    <Bouton type="submit" desactive={envoi}>
                        Connecter ce téléviseur
                    </Bouton>
                </form>
            </Carte>
            <a href="/" class="text-sm font-semibold text-lien">
                Retour à l'accueil
            </a>
        </Page>
    );
}
