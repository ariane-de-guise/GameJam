import { useEffect, useRef, useState } from 'preact/hooks';
import { reglesDe } from '../jeux/regles';

const ANNEAU =
    'outline-offset-[0.2rem] focus:outline-[0.3rem] focus:outline-lien';
const BOUTON = `rounded-[0.9rem] border-[0.15rem] border-encre px-[1.5rem] py-[0.6rem] font-titre text-2xl font-extrabold ${ANNEAU}`;

export type ModeRegles = 'texte' | 'video' | 'reglages' | null;

export function VideoTele({
    jeu,
    nom,
    surFermeture,
}: {
    jeu: string;
    nom: string;
    surFermeture: () => void;
}) {
    const video = useRef<HTMLVideoElement>(null);
    const [enPause, setEnPause] = useState(false);
    const [absente, setAbsente] = useState(false);

    useEffect(() => {
        document.querySelector<HTMLElement>('[data-bouton="pause"]')?.focus();
    }, []);

    return (
        <div
            data-portee
            role="dialog"
            aria-label={`Vidéo des règles de ${nom}`}
            class="fixed inset-0 z-20 flex flex-col items-center gap-[1rem] overflow-hidden bg-ciel p-[1.5rem]"
        >
            <div class="flex min-h-0 w-full flex-1 items-center justify-center">
                {absente ? (
                    <p class="text-3xl text-ardoise">
                        La vidéo de ce jeu n’est pas encore disponible.
                    </p>
                ) : (
                    <video
                        ref={video}
                        src={`/jeux/${jeu}-regles.webm`}
                        class="h-full max-w-full rounded-[1rem] border-[0.15rem] border-encre"
                        autoplay
                        playsInline
                        onError={() => {
                            setAbsente(true);
                        }}
                        onPause={() => {
                            setEnPause(true);
                        }}
                        onPlay={() => {
                            setEnPause(false);
                        }}
                    />
                )}
            </div>
            <div class="flex shrink-0 items-center gap-[0.8rem]">
                <button
                    type="button"
                    data-nav
                    data-bouton="pause"
                    onClick={() => {
                        const lecteur = video.current;
                        if (lecteur?.paused) {
                            void lecteur.play().catch(() => undefined);
                        } else {
                            lecteur?.pause();
                        }
                    }}
                    class={`${BOUTON} bg-lien text-[#0b1220]`}
                >
                    {enPause ? '▶ Lecture' : '⏸ Pause'}
                </button>
                {[-15, 15].map((saut) => (
                    <button
                        key={saut}
                        type="button"
                        data-nav
                        onClick={() => {
                            const lecteur = video.current;
                            if (lecteur) {
                                lecteur.currentTime = Math.max(
                                    0,
                                    lecteur.currentTime + saut,
                                );
                            }
                        }}
                        class={`${BOUTON} bg-surface text-encre`}
                    >
                        {saut < 0 ? '« 15 s' : '15 s »'}
                    </button>
                ))}
                <button
                    type="button"
                    data-nav
                    onClick={surFermeture}
                    class={`${BOUTON} bg-surface text-encre`}
                >
                    Fermer
                </button>
            </div>
        </div>
    );
}

export function ReglesTele({
    jeu,
    nom,
    surFermeture,
}: {
    jeu: string;
    nom: string;
    surFermeture: () => void;
}) {
    const sections = reglesDe(jeu);
    const [rang, setRang] = useState(0);
    const section = sections[rang];
    const derniere = rang === sections.length - 1;

    useEffect(() => {
        document.querySelector<HTMLElement>('[data-bouton="suivant"]')?.focus();
    }, []);

    return (
        <div
            data-portee
            role="dialog"
            aria-label={`Règles de ${nom}`}
            class="fixed inset-0 z-20 flex gap-[2.5rem] overflow-hidden bg-ciel p-[2rem]"
        >
            <ol class="flex w-[19rem] shrink-0 flex-col gap-[0.4rem] overflow-hidden">
                <li class="pb-[0.6rem] font-titre text-3xl font-extrabold">
                    {nom}
                </li>
                {sections.map((autre, position) => (
                    <li
                        key={autre.titre}
                        class={`rounded-[0.6rem] px-[0.8rem] py-[0.3rem] text-xl ${position === rang ? 'bg-lien font-bold text-[#0b1220]' : 'text-ardoise'}`}
                    >
                        {position + 1}. {autre.titre}
                    </li>
                ))}
            </ol>
            <div class="flex min-h-0 min-w-0 flex-1 flex-col gap-[1.2rem]">
                <h2 class="font-main text-5xl text-lien">{section?.titre}</h2>
                <ul class="flex min-h-0 flex-1 flex-col gap-[0.9rem] overflow-hidden text-2xl">
                    {section?.points.map((point) => (
                        <li key={point} class="flex gap-[0.8rem]">
                            <span class="text-lien">•</span>
                            <span>{point}</span>
                        </li>
                    ))}
                </ul>
                <div class="flex shrink-0 items-center gap-[0.8rem]">
                    <button
                        type="button"
                        data-nav
                        aria-disabled={rang === 0}
                        onClick={() => {
                            setRang(Math.max(0, rang - 1));
                        }}
                        class={`${BOUTON} bg-surface text-encre ${rang === 0 ? 'opacity-50' : ''}`}
                    >
                        ← Précédent
                    </button>
                    <button
                        type="button"
                        data-nav
                        data-bouton="suivant"
                        onClick={() => {
                            if (derniere) {
                                surFermeture();
                            } else {
                                setRang(rang + 1);
                            }
                        }}
                        class={`${BOUTON} bg-lien text-[#0b1220]`}
                    >
                        {derniere ? 'Terminer' : 'Suivant →'}
                    </button>
                    <button
                        type="button"
                        data-nav
                        onClick={surFermeture}
                        class={`${BOUTON} bg-surface text-encre`}
                    >
                        Fermer
                    </button>
                    <span class="ml-auto text-xl text-ardoise">
                        {rang + 1} / {sections.length}
                    </span>
                </div>
            </div>
        </div>
    );
}

export function ReglesCellulaire({ jeu }: { jeu: string }) {
    return (
        <details class="rounded-2xl border-2 border-encre bg-surface p-4">
            <summary class="cursor-pointer font-titre text-lg font-extrabold">
                Règles du jeu
            </summary>
            <div class="mt-3 flex flex-col gap-2">
                <video
                    src={`/jeux/${jeu}-regles.webm`}
                    class="w-full rounded-xl border border-brume"
                    controls
                    playsInline
                    preload="none"
                    poster={`/jeux/${jeu}.jpg`}
                />
                {reglesDe(jeu).map((section) => (
                    <details
                        key={section.titre}
                        class="rounded-xl border border-brume px-3 py-2"
                    >
                        <summary class="cursor-pointer font-semibold">
                            {section.titre}
                        </summary>
                        <ul class="mt-2 flex list-disc flex-col gap-1.5 pl-5 text-sm">
                            {section.points.map((point) => (
                                <li key={point}>{point}</li>
                            ))}
                        </ul>
                    </details>
                ))}
            </div>
        </details>
    );
}
