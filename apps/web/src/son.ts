import { useEffect, useRef, useState } from 'preact/hooks';

export type Effet =
    | 'nav'
    | 'clic'
    | 'des'
    | 'carte'
    | 'pion'
    | 'bulle'
    | 'tour'
    | 'alerte'
    | 'bon'
    | 'victoire';

export interface Morceau {
    titre: string;
    auteur: string;
    licence: string;
}

const MACLEOD = 'Kevin MacLeod (incompetech.com)';

export const MUSIQUES: Record<string, Morceau> = {
    menu: { titre: 'Friday Morning', auteur: MACLEOD, licence: 'CC BY 4.0' },
    'serpents-echelles': {
        titre: 'Plucky Daisy',
        auteur: MACLEOD,
        licence: 'CC BY 4.0',
    },
    'trou-de-cul': {
        titre: 'Olde Timey',
        auteur: MACLEOD,
        licence: 'CC BY 4.0',
    },
    'sans-pitie': {
        titre: 'Lively Lumpsucker',
        auteur: MACLEOD,
        licence: 'CC BY 4.0',
    },
    'rami-des-fous': {
        titre: 'Fig Leaf Rag',
        auteur: MACLEOD,
        licence: 'CC BY 4.0',
    },
    'poker-de-cuisine': {
        titre: 'Five Card Shuffle',
        auteur: MACLEOD,
        licence: 'CC BY 4.0',
    },
    'abece-choc': {
        titre: 'Batty McFaddin',
        auteur: MACLEOD,
        licence: 'CC BY 4.0',
    },
    'mot-mystere': {
        titre: 'Avec Soin',
        auteur: MACLEOD,
        licence: 'CC BY 4.0',
    },
    'secoue-lettres': {
        titre: 'Fun in a Bottle',
        auteur: MACLEOD,
        licence: 'CC BY 4.0',
    },
    'ptit-bac': {
        titre: 'Heartwarming',
        auteur: MACLEOD,
        licence: 'CC BY 4.0',
    },
    'tuiles-et-lettres': {
        titre: 'Meditation Impromptu 01',
        auteur: MACLEOD,
        licence: 'CC BY 4.0',
    },
    gribouillis: { titre: 'Merry Go', auteur: MACLEOD, licence: 'CC BY 4.0' },
    'fil-rouge': {
        titre: 'SCP-x7x (6th Floor)',
        auteur: MACLEOD,
        licence: 'CC BY 4.0',
    },
    'entre-deux': {
        titre: 'Midday Dance',
        auteur: MACLEOD,
        licence: 'CC BY 4.0',
    },
    nuancier: {
        titre: 'Clair de lune (Debussy)',
        auteur: 'Laurens Goedhart',
        licence: 'CC BY 3.0',
    },
    'nuit-au-village': {
        titre: 'SCP-x5x (Outer Thoughts)',
        auteur: MACLEOD,
        licence: 'CC BY 4.0',
    },
    'songe-creux': {
        titre: 'Moonstone',
        auteur: MACLEOD,
        licence: 'CC BY 4.0',
    },
    'geo-flair': {
        titre: 'Vision of Persistence',
        auteur: MACLEOD,
        licence: 'CC BY 4.0',
    },
    courtepointe: {
        titre: 'Clear Waters',
        auteur: MACLEOD,
        licence: 'CC BY 4.0',
    },
    'panique-au-chalet': {
        titre: 'March of the Mind',
        auteur: MACLEOD,
        licence: 'CC BY 4.0',
    },
    'magnats-du-quartier': {
        titre: 'Maple Leaf Rag',
        auteur: MACLEOD,
        licence: 'CC BY 4.0',
    },
    havre: { titre: 'Fresh Air', auteur: MACLEOD, licence: 'CC BY 4.0' },
};

export function creditDeMusique(piste: string): string {
    const morceau = MUSIQUES[piste];
    return morceau
        ? `Musique : « ${morceau.titre} », ${morceau.auteur}, ${morceau.licence}`
        : '';
}

const VOLUME_MUSIQUE = 0.3;
const CLE_MUSIQUE = 'adegiz.musique';
const CLE_EFFETS = 'adegiz.effets';
const ESPACEMENT_MS = 350;

let contexte: AudioContext | null = null;
let busEffets: GainNode | null = null;
let piste: string | null = null;
let lecteur: HTMLAudioElement | null = null;

function lire(cle: string): boolean {
    try {
        return window.localStorage.getItem(cle) !== 'non';
    } catch {
        return true;
    }
}

function garder(cle: string, active: boolean): void {
    try {
        window.localStorage.setItem(cle, active ? 'oui' : 'non');
    } catch {
        return;
    }
}

let musiqueCoupee = !lire(CLE_MUSIQUE);

function moteur(): AudioContext | null {
    if (contexte) {
        return contexte;
    }
    if (typeof AudioContext === 'undefined') {
        return null;
    }
    contexte = new AudioContext();
    busEffets = contexte.createGain();
    busEffets.gain.value = lire(CLE_EFFETS) ? 0.5 : 0;
    busEffets.connect(contexte.destination);
    return contexte;
}

const hertz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

function note(
    bus: GainNode,
    timbre: OscillatorType,
    midi: number,
    debut: number,
    duree: number,
    volume: number,
    attaque = 0.01,
): void {
    const audio = contexte as AudioContext;
    const source = audio.createOscillator();
    const enveloppe = audio.createGain();
    source.type = timbre;
    source.frequency.value = hertz(midi);
    enveloppe.gain.setValueAtTime(0.0001, debut);
    enveloppe.gain.linearRampToValueAtTime(volume, debut + attaque);
    enveloppe.gain.exponentialRampToValueAtTime(0.0001, debut + duree);
    source.connect(enveloppe).connect(bus);
    source.start(debut);
    source.stop(debut + duree + 0.05);
}

function souffle(
    bus: GainNode,
    debut: number,
    duree: number,
    volume: number,
    frequence: number,
): void {
    const audio = contexte as AudioContext;
    const taille = Math.ceil(audio.sampleRate * duree);
    const tampon = audio.createBuffer(1, taille, audio.sampleRate);
    const donnees = tampon.getChannelData(0);
    for (let rang = 0; rang < taille; rang++) {
        donnees[rang] = (Math.random() * 2 - 1) * (1 - rang / taille);
    }
    const source = audio.createBufferSource();
    const filtre = audio.createBiquadFilter();
    const enveloppe = audio.createGain();
    source.buffer = tampon;
    filtre.type = 'bandpass';
    filtre.frequency.value = frequence;
    enveloppe.gain.value = volume;
    source.connect(filtre).connect(enveloppe).connect(bus);
    source.start(debut);
}

function relancerLaMusique(): void {
    if (lecteur && !musiqueCoupee && document.visibilityState === 'visible') {
        void lecteur.play().catch(() => undefined);
    }
}

export function musique(nouvelle: string | null): void {
    const choisie =
        nouvelle === null ? null : nouvelle in MUSIQUES ? nouvelle : 'menu';
    if (choisie === piste) {
        return;
    }
    piste = choisie;
    lecteur?.pause();
    lecteur = null;
    if (choisie === null || typeof Audio === 'undefined') {
        return;
    }
    lecteur = new Audio(`/musique/${choisie}.webm`);
    lecteur.loop = true;
    lecteur.volume = VOLUME_MUSIQUE;
    relancerLaMusique();
}

const PARTITIONS: Record<Effet, (bus: GainNode, t: number) => void> = {
    nav: (bus, t) => {
        note(bus, 'sine', 81, t, 0.06, 0.25, 0.003);
    },
    clic: (bus, t) => {
        note(bus, 'triangle', 72, t, 0.08, 0.5, 0.003);
        note(bus, 'triangle', 79, t + 0.05, 0.12, 0.5, 0.003);
    },
    des: (bus, t) => {
        for (let coup = 0; coup < 6; coup++) {
            souffle(bus, t + coup * 0.07, 0.05, 0.8, 900 + coup * 260);
        }
        note(bus, 'triangle', 60, t + 0.45, 0.12, 0.5, 0.003);
    },
    carte: (bus, t) => {
        souffle(bus, t, 0.09, 0.9, 3200);
        souffle(bus, t + 0.05, 0.05, 0.4, 5200);
    },
    pion: (bus, t) => {
        note(bus, 'sine', 55, t, 0.12, 0.9, 0.002);
        souffle(bus, t, 0.03, 0.4, 1400);
    },
    bulle: (bus, t) => {
        note(bus, 'sine', 76, t, 0.1, 0.5, 0.004);
        note(bus, 'sine', 83, t + 0.06, 0.1, 0.4, 0.004);
    },
    tour: (bus, t) => {
        note(bus, 'triangle', 67, t, 0.14, 0.45, 0.004);
        note(bus, 'triangle', 72, t + 0.1, 0.2, 0.45, 0.004);
    },
    alerte: (bus, t) => {
        note(bus, 'square', 84, t, 0.07, 0.3, 0.002);
    },
    bon: (bus, t) => {
        [72, 76, 79].forEach((ton, rang) => {
            note(bus, 'triangle', ton, t + rang * 0.08, 0.25, 0.5, 0.004);
        });
    },
    victoire: (bus, t) => {
        [60, 64, 67, 72, 76, 79, 84].forEach((ton, rang) => {
            note(bus, 'triangle', ton, t + rang * 0.11, 0.5, 0.6, 0.005);
        });
        [60, 64, 67, 72].forEach((ton) => {
            note(bus, 'sine', ton, t + 0.8, 1.6, 0.35, 0.05);
        });
    },
};

export function effet(nom: Effet): void {
    const audio = moteur();
    if (!audio || !busEffets || audio.state !== 'running') {
        return;
    }
    PARTITIONS[nom](busEffets, audio.currentTime + 0.01);
}

function reveiller(): void {
    const audio = moteur();
    if (
        audio &&
        audio.state === 'suspended' &&
        document.visibilityState === 'visible'
    ) {
        void audio.resume().catch(() => undefined);
    }
    if (lecteur?.paused) {
        relancerLaMusique();
    }
}

let videosEnPause: HTMLVideoElement[] = [];

function suivreLaVisibilite(): void {
    if (document.visibilityState === 'visible') {
        void contexte?.resume().catch(() => undefined);
        relancerLaMusique();
        for (const video of videosEnPause) {
            void video.play().catch(() => undefined);
        }
        videosEnPause = [];
        return;
    }
    void contexte?.suspend().catch(() => undefined);
    lecteur?.pause();
    videosEnPause = [...document.querySelectorAll('video')].filter(
        (video) => !video.paused,
    );
    for (const video of videosEnPause) {
        video.pause();
    }
}

export function useSon(pisteVoulue: string | null): void {
    useEffect(() => {
        reveiller();
        window.addEventListener('keydown', reveiller);
        window.addEventListener('pointerdown', reveiller);
        document.addEventListener('visibilitychange', suivreLaVisibilite);
        return () => {
            window.removeEventListener('keydown', reveiller);
            window.removeEventListener('pointerdown', reveiller);
            document.removeEventListener(
                'visibilitychange',
                suivreLaVisibilite,
            );
            musique(null);
        };
    }, []);
    useEffect(() => {
        musique(pisteVoulue);
    }, [pisteVoulue]);
}

export function useReglagesDuSon(): {
    musiqueActive: boolean;
    effetsActifs: boolean;
    basculer: (quoi: 'musique' | 'effets') => void;
} {
    const [musiqueActive, setMusique] = useState(lire(CLE_MUSIQUE));
    const [effetsActifs, setEffets] = useState(lire(CLE_EFFETS));
    return {
        musiqueActive,
        effetsActifs,
        basculer: (quoi) => {
            const active = quoi === 'musique' ? !musiqueActive : !effetsActifs;
            garder(quoi === 'musique' ? CLE_MUSIQUE : CLE_EFFETS, active);
            moteur();
            if (quoi === 'musique') {
                setMusique(active);
                musiqueCoupee = !active;
                if (active) {
                    relancerLaMusique();
                } else {
                    lecteur?.pause();
                }
            } else {
                setEffets(active);
                if (busEffets) {
                    busEffets.gain.value = active ? 0.5 : 0;
                }
            }
        },
    };
}

const EFFETS_PAR_CATEGORIE: Record<string, Effet> = {
    cartes: 'carte',
    plateaux: 'pion',
    mots: 'bulle',
    ambiance: 'bulle',
};

export function useEffetsDePartie(
    publique: unknown,
    categorie: string,
    resteMs: number | null,
    fini: boolean,
): void {
    const avant = useRef<{ texte: string; des: string } | null>(null);
    const dernier = useRef(0);
    const texte = JSON.stringify(publique);
    const des = JSON.stringify(
        (publique as { des?: unknown; de?: unknown } | null)?.des ??
            (publique as { de?: unknown } | null)?.de ??
            null,
    );

    useEffect(() => {
        const precedent = avant.current;
        const maintenant = Date.now();
        if (
            precedent &&
            precedent.texte !== texte &&
            maintenant - dernier.current < ESPACEMENT_MS
        ) {
            return;
        }
        avant.current = { texte, des };
        if (!precedent || precedent.texte === texte) {
            return;
        }
        dernier.current = maintenant;
        effet(
            precedent.des !== des && des !== 'null' && des !== '0'
                ? 'des'
                : (EFFETS_PAR_CATEGORIE[categorie] ?? 'bulle'),
        );
    }, [texte, des, categorie]);

    useEffect(() => {
        if (fini) {
            effet('victoire');
        }
    }, [fini]);

    const urgent =
        resteMs !== null && resteMs > 0 && resteMs <= 10_000 && !fini;
    useEffect(() => {
        if (!urgent) {
            return undefined;
        }
        const minuterie = window.setInterval(() => {
            effet('alerte');
        }, 1000);
        return () => {
            window.clearInterval(minuterie);
        };
    }, [urgent]);
}

export function useVibrationAMonTour(monTour: boolean): void {
    useEffect(() => {
        if (monTour && 'vibrate' in navigator) {
            navigator.vibrate([140, 90, 140]);
        }
    }, [monTour]);
}
