import { type Profil, api } from '../api';
import { Bouton, PleinEcran } from '../ui';

const ECRANS = [
    {
        href: '/tele',
        nom: 'Téléviseur',
        detail: 'L’écran partagé, pour tout le salon.',
        etiquette: 'Écran',
        couleur: 'bg-azur',
        admin: false,
    },
    {
        href: '/manette',
        nom: 'Cellulaire',
        detail: 'Ta manette et ton écran privé.',
        etiquette: 'Écran',
        couleur: 'bg-menthe',
        admin: false,
    },
    {
        href: '/admin',
        nom: 'Invitations',
        detail: 'Créer et révoquer les liens d’inscription.',
        etiquette: 'Administration',
        couleur: 'bg-lavande',
        admin: true,
    },
];

export function Accueil({ profil }: { profil: Profil }) {
    async function deconnecter() {
        await api.deconnexion().catch(() => undefined);
        window.location.replace('/connexion');
    }

    return (
        <main class="mx-auto flex min-h-dvh max-w-3xl flex-col justify-center gap-8 p-6">
            <PleinEcran />
            <header class="flex flex-col gap-2">
                <h1 class="font-titre text-5xl font-extrabold">GameJam</h1>
                <p class="font-main text-3xl text-ardoise">
                    salut {profil.pseudo}, choisis ton écran
                </p>
            </header>
            <nav class="grid gap-6 sm:grid-cols-2" aria-label="Écrans">
                {ECRANS.filter(
                    (ecran) =>
                        !ecran.admin ||
                        (profil.role === 'admin' &&
                            profil.appareil === 'personnel'),
                ).map((ecran) => (
                    <a
                        key={ecran.href}
                        href={ecran.href}
                        class="group flex flex-col gap-2 rounded-2xl border-2 border-encre bg-surface p-6 text-encre no-underline shadow-petite transition hover:-translate-y-1 hover:shadow-carte focus-visible:-translate-y-1 focus-visible:shadow-carte focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-encre"
                    >
                        <span
                            class={`${ecran.couleur} self-start rounded-md px-2.5 py-0.5 text-xs font-semibold`}
                        >
                            {ecran.etiquette}
                        </span>
                        <span class="font-titre text-2xl font-extrabold">
                            {ecran.nom}
                        </span>
                        <span class="text-sm text-ardoise">{ecran.detail}</span>
                    </a>
                ))}
            </nav>
            <div class="self-start">
                <Bouton variante="discret" surClic={() => void deconnecter()}>
                    Se déconnecter
                </Bouton>
            </div>
        </main>
    );
}
