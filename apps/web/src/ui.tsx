import type { ComponentChildren, InputHTMLAttributes } from 'preact';
import { useEffect, useState } from 'preact/hooks';

export function Page({ children }: { children: ComponentChildren }) {
    return (
        <main class="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 p-6 break-words">
            <PleinEcran />
            {children}
        </main>
    );
}

export function Titre({ children }: { children: ComponentChildren }) {
    return <h1 class="font-titre text-4xl font-extrabold">{children}</h1>;
}

export function Carte({ children }: { children: ComponentChildren }) {
    return (
        <div class="anim-fondu flex flex-col gap-4 rounded-2xl border-2 border-encre bg-surface p-6 shadow-petite">
            {children}
        </div>
    );
}

export function Champ(props: {
    etiquette: string;
    nom: string;
    type: 'text' | 'email' | 'password';
    valeur: string;
    surSaisie: (valeur: string) => void;
    autoComplete: string;
    aide?: string;
    minLength?: number;
    maxLength?: number;
    pattern?: string;
}) {
    const { etiquette, nom, valeur, surSaisie, aide, ...attributs } = props;
    return (
        <label class="flex flex-col gap-1 text-sm font-semibold">
            {etiquette}
            <input
                key={nom}
                class="rounded-lg border-2 border-encre bg-surface px-3 py-2 text-base font-normal text-encre focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bleu"
                name={nom}
                value={valeur}
                {...(attributs as InputHTMLAttributes<HTMLInputElement>)}
                required
                onInput={(evenement) => {
                    surSaisie(evenement.currentTarget.value);
                }}
            />
            {aide && <span class="font-normal text-ardoise">{aide}</span>}
        </label>
    );
}

export function Bouton(props: {
    children: ComponentChildren;
    type?: 'button' | 'submit';
    variante?: 'principal' | 'discret';
    desactive?: boolean;
    surClic?: () => void;
}) {
    const couleurs =
        props.variante === 'discret'
            ? 'bg-surface text-encre'
            : 'bg-bleu text-white';
    return (
        <button
            type={props.type ?? 'button'}
            disabled={props.desactive}
            onClick={props.surClic}
            class={`${couleurs} min-h-11 max-w-full rounded-xl border-2 border-encre px-4 py-2 font-semibold shadow-autocollant transition-[transform,box-shadow,background-color] duration-100 hover:-translate-y-0.5 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-encre disabled:opacity-60 disabled:active:translate-x-0 disabled:active:translate-y-0 disabled:active:shadow-autocollant`}
        >
            {props.children}
        </button>
    );
}

export function Alerte({ message }: { message: string }) {
    if (!message) {
        return null;
    }
    return (
        <p
            role="alert"
            class="rounded-lg border-2 border-encre bg-peche px-3 py-2 text-sm font-semibold"
        >
            {message}
        </p>
    );
}

const DEJA_PLEIN = '(display-mode: fullscreen), (display-mode: standalone)';
const CLE_PLEIN = 'plein-ecran';

function entrer(): void {
    document.documentElement
        .requestFullscreen({ navigationUI: 'hide' })
        .catch(() => undefined);
}

function souhait(voulu: boolean): void {
    try {
        if (voulu) {
            window.sessionStorage.setItem(CLE_PLEIN, '1');
        } else {
            window.sessionStorage.removeItem(CLE_PLEIN);
        }
    } catch {
        return;
    }
}

function souhaite(): boolean {
    try {
        return window.sessionStorage.getItem(CLE_PLEIN) === '1';
    } catch {
        return false;
    }
}

function usePleinEcran(): boolean {
    const [plein, setPlein] = useState(document.fullscreenElement !== null);

    useEffect(() => {
        let depart = false;
        const suivre = () => {
            const actif = document.fullscreenElement !== null;
            setPlein(actif);
            if (!actif && !depart && document.visibilityState === 'visible') {
                souhait(false);
            }
        };
        const partir = () => {
            depart = true;
        };
        const reprendre = () => {
            if (souhaite() && document.fullscreenElement === null) {
                entrer();
            }
        };
        document.addEventListener('fullscreenchange', suivre);
        window.addEventListener('pagehide', partir);
        window.addEventListener('beforeunload', partir);
        document.addEventListener('pointerup', reprendre, { once: true });
        return () => {
            document.removeEventListener('fullscreenchange', suivre);
            window.removeEventListener('pagehide', partir);
            window.removeEventListener('beforeunload', partir);
            document.removeEventListener('pointerup', reprendre);
        };
    }, []);

    return plein;
}

const FORMES = {
    ligne: '-mb-3 self-end',
    barre: 'shrink-0',
    coin: 'fixed top-[0.3rem] right-[0.3rem] z-[60] opacity-70 hover:opacity-100 focus-visible:opacity-100',
};

export function PleinEcran({
    forme = 'ligne',
}: {
    forme?: keyof typeof FORMES;
}) {
    const plein = usePleinEcran();

    const installe = window.matchMedia(DEJA_PLEIN).matches;
    if (!document.fullscreenEnabled || (installe && !plein)) {
        return null;
    }
    const compact = plein || forme !== 'ligne';
    return (
        <button
            type="button"
            aria-label={plein ? 'Quitter le plein écran' : 'Plein écran'}
            title={plein ? 'Quitter le plein écran' : 'Plein écran'}
            class={`${FORMES[forme]} ${compact ? (forme === 'coin' ? 'h-[1.5rem] w-[1.5rem] min-h-7 min-w-7' : 'h-9 w-9') : 'h-9 gap-2 px-3'} flex items-center justify-center rounded-full border-2 border-encre bg-surface text-xs font-semibold text-encre`}
            onClick={(evenement) => {
                evenement.stopPropagation();
                if (plein) {
                    souhait(false);
                    document.exitFullscreen().catch(() => undefined);
                    return;
                }
                souhait(true);
                entrer();
            }}
        >
            <svg
                viewBox="0 0 16 16"
                class="h-[55%] max-h-4 w-auto shrink-0"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
            >
                {plein ? (
                    <path d="M3 3l10 10M13 3L3 13" />
                ) : (
                    <path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" />
                )}
            </svg>
            {!compact && 'Plein écran'}
        </button>
    );
}

export function useEcranAllume(actif: boolean): void {
    useEffect(() => {
        if (!actif || !('wakeLock' in navigator)) {
            return undefined;
        }
        let verrou: WakeLockSentinel | null = null;
        let fini = false;
        const demander = () => {
            if (document.visibilityState !== 'visible') {
                return;
            }
            navigator.wakeLock.request('screen').then(
                (obtenu) => {
                    verrou = obtenu;
                    if (fini) {
                        void obtenu.release();
                    }
                },
                () => undefined,
            );
        };
        demander();
        document.addEventListener('visibilitychange', demander);
        return () => {
            fini = true;
            document.removeEventListener('visibilitychange', demander);
            void verrou?.release();
        };
    }, [actif]);
}
