import { useEffect, useRef, useState } from 'preact/hooks';

const TOLERANCE_MS = 1500;
const DUREE_LEVER_MS = 2400;

export function Jauge({
    resteMs,
    classe,
}: {
    resteMs: number | null;
    classe: string;
}) {
    const suivi = useRef({ fin: 0, total: 0, cle: 0, recu: -1 });
    if (resteMs !== null && resteMs !== suivi.current.recu) {
        suivi.current.recu = resteMs;
        const fin = Date.now() + resteMs;
        if (Math.abs(fin - suivi.current.fin) > TOLERANCE_MS) {
            suivi.current = {
                fin,
                total: resteMs,
                cle: suivi.current.cle + 1,
                recu: resteMs,
            };
        }
    }
    if (resteMs === null || suivi.current.total <= 0) {
        return <div class={classe} aria-hidden="true" />;
    }
    const { fin, total, cle } = suivi.current;
    const ecoule = Math.max(0, total - (fin - Date.now()));
    return (
        <div
            class={`${classe} overflow-hidden rounded-full bg-brume/25`}
            aria-hidden="true"
        >
            <div
                key={cle}
                class={`jauge-temps h-full w-full origin-left rounded-full ${resteMs < 10_000 ? 'bg-[#ff9ec4]' : 'bg-lien'}`}
                style={{
                    animation: `jauge ${String(total)}ms linear both`,
                    animationDelay: `-${String(ecoule)}ms`,
                }}
            />
        </div>
    );
}

export function Lever({
    nom,
    accroche,
    grand,
}: {
    nom: string;
    accroche: string;
    grand: boolean;
}) {
    const [visible, setVisible] = useState(true);
    useEffect(() => {
        const minuterie = window.setTimeout(() => {
            setVisible(false);
        }, DUREE_LEVER_MS);
        return () => {
            window.clearTimeout(minuterie);
        };
    }, []);
    if (!visible) {
        return null;
    }
    return (
        <div
            aria-hidden="true"
            class="anim-lever pointer-events-none fixed inset-0 z-[55] flex flex-col items-center justify-center gap-[0.6rem] bg-ciel text-center"
        >
            <p
                class={`anim-pop font-titre font-extrabold ${grand ? 'text-8xl' : 'px-4 text-4xl'}`}
            >
                {nom}
            </p>
            <p
                class={`anim-entree font-main text-lien ${grand ? 'text-5xl' : 'px-4 text-2xl'}`}
                style={{ animationDelay: '0.25s' }}
            >
                {accroche}
            </p>
        </div>
    );
}
