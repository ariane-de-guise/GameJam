import { randomBytes, randomInt } from 'node:crypto';
import type { Arbitre } from './arbitre.ts';
import {
    ARBITRE,
    type Alea,
    type Echeance,
    type Jeu,
    type Reglages,
    lireReglages,
} from './jeux/jeu.ts';

export const PSEUDO = /^[\p{L}\p{N}_-]{3,20}$/u;
export const JOUEURS_MAX = 16;
export const LONGUEUR_CODE_SALLE = 4;

const ALPHABET = 'BCDFGHJKLMNPQRSTVWXZ';

export interface Joueur {
    id: string;
    compteId: string;
    pseudo: string;
    connecte: boolean;
}

export interface Participant {
    id: string;
    pseudo: string;
}

export interface Partie {
    jeu: Jeu;
    etat: unknown;
    reglages: Reglages;
    comptee: boolean;
    participants: Participant[];
    echeanceA: number | null;
    arbitrage: string | null;
}

interface EcheanceSuivie {
    cle: string;
    annuler: () => void;
}

export interface Salle {
    code: string;
    ecran: string;
    ecranConnecte: boolean;
    joueurs: Joueur[];
    victoires: Record<string, number>;
    partie: Partie | null;
}

export type Issue =
    | { salle: Salle; partis: Joueur[]; quittee: Salle | null }
    | { erreur: string };

export interface Position {
    salle: Salle;
    role: 'ecran' | 'joueur';
}

export interface OptionsSalles {
    jeux: Jeu[];
    alea: Alea;
    genererCode: () => string;
    genererId: () => string;
    delaiFermetureMs: number;
    delaiCoupAutomatiqueMs: number;
    arbitre: Arbitre;
    maintenant: () => number;
    planifier: (action: () => void, delaiMs: number) => () => void;
    surFermeture: (salle: Salle) => void;
    surChangement: (salle: Salle) => void;
}

export function codeAleatoire(): string {
    return Array.from(
        { length: LONGUEUR_CODE_SALLE },
        () => ALPHABET[randomInt(ALPHABET.length)],
    ).join('');
}

export function idAleatoire(): string {
    return randomBytes(9).toString('base64url');
}

export function planifierAvecMinuterie(
    action: () => void,
    delaiMs: number,
): () => void {
    const minuterie = setTimeout(action, delaiMs);
    minuterie.unref();
    return () => {
        clearTimeout(minuterie);
    };
}

export function hoteDe(salle: Salle): Joueur | null {
    return (
        salle.joueurs.find((joueur) => joueur.connecte) ??
        salle.joueurs[0] ??
        null
    );
}

export function vueSalle(
    salle: Salle,
    joueurId: string | null,
    maintenant: number,
) {
    const hote = hoteDe(salle);
    const { partie } = salle;
    const classement = partie ? partie.jeu.classement(partie.etat) : null;
    const presents = new Set(
        salle.joueurs
            .filter((joueur) => joueur.connecte)
            .map((joueur) => joueur.id),
    );
    return {
        code: salle.code,
        phase: partie ? 'partie' : 'salon',
        ecranConnecte: salle.ecranConnecte,
        joueurs: salle.joueurs.map((joueur) => ({
            id: joueur.id,
            pseudo: joueur.pseudo,
            connecte: joueur.connecte,
            hote: joueur === hote,
            victoires: salle.victoires[joueur.id] ?? 0,
        })),
        partie: partie && {
            jeu: partie.jeu.id,
            joueurs: partie.participants.map((participant) => ({
                ...participant,
                connecte: presents.has(participant.id),
            })),
            publique: partie.jeu.vuePublique(partie.etat),
            privee:
                joueurId === null
                    ? null
                    : partie.jeu.vuePrivee(partie.etat, joueurId),
            attendus: partie.jeu
                .attendus(partie.etat)
                .filter(
                    (attendu) => !partie.jeu.discret || attendu === joueurId,
                ),
            classement,
            bilan: classement ? partie.jeu.bilan(partie.etat) : null,
            reglages: partie.reglages,
            resteMs:
                partie.echeanceA === null
                    ? null
                    : Math.max(0, partie.echeanceA - maintenant),
        },
    };
}

export class Salles {
    private readonly salles = new Map<string, Salle>();
    private readonly positions = new Map<string, string>();
    private readonly fermetures = new Map<string, () => void>();
    private readonly automatiques = new Map<string, () => void>();
    private readonly echeances = new Map<string, EcheanceSuivie>();
    private readonly options: OptionsSalles;

    constructor(options: OptionsSalles) {
        this.options = options;
    }

    catalogue() {
        return this.options.jeux.map((jeu) => ({
            id: jeu.id,
            nom: jeu.nom,
            joueursMin: jeu.joueursMin,
            joueursMax: jeu.joueursMax,
            options: jeu.options ?? [],
            prereglages: jeu.prereglages ?? [],
        }));
    }

    position(compteId: string): Position | null {
        const salle = this.salles.get(this.positions.get(compteId) ?? '');
        if (!salle) {
            return null;
        }
        return { salle, role: salle.ecran === compteId ? 'ecran' : 'joueur' };
    }

    creer(compteId: string): Issue {
        if (this.position(compteId)) {
            return { erreur: 'deja_en_salle' };
        }
        let code = this.options.genererCode();
        while (this.salles.has(code)) {
            code = this.options.genererCode();
        }
        const salle: Salle = {
            code,
            ecran: compteId,
            ecranConnecte: true,
            joueurs: [],
            victoires: {},
            partie: null,
        };
        this.salles.set(code, salle);
        this.positions.set(compteId, code);
        return { salle, partis: [], quittee: null };
    }

    rejoindre(compteId: string, code: string, pseudo: string): Issue {
        const salle = this.salles.get(code.trim().toUpperCase());
        if (!salle) {
            return { erreur: 'salle_introuvable' };
        }
        const actuelle = this.position(compteId);
        if (actuelle?.role === 'ecran') {
            return { erreur: 'deja_en_salle' };
        }
        if (salle.partie) {
            const revenu = actuelle?.salle === salle;
            if (revenu) {
                this.reconnecter(compteId);
            }
            return revenu
                ? { salle, partis: [], quittee: null }
                : { erreur: 'partie_en_cours' };
        }
        if (actuelle?.salle === salle) {
            return this.renommer(compteId, pseudo);
        }
        const refus = this.refusPseudo(salle, compteId, pseudo);
        if (refus) {
            return { erreur: refus };
        }
        if (salle.joueurs.length >= JOUEURS_MAX) {
            return { erreur: 'salle_pleine' };
        }
        const quittee = this.quitter(compteId);
        salle.joueurs.push({
            id: this.options.genererId(),
            compteId,
            pseudo,
            connecte: true,
        });
        this.positions.set(compteId, salle.code);
        return { salle, partis: [], quittee };
    }

    renommer(compteId: string, pseudo: string): Issue {
        const trouve = this.joueur(compteId);
        if (!trouve) {
            return { erreur: 'pas_en_salle' };
        }
        const { salle, joueur } = trouve;
        if (salle.partie) {
            return { erreur: 'partie_en_cours' };
        }
        const refus = this.refusPseudo(salle, compteId, pseudo);
        if (refus) {
            return { erreur: refus };
        }
        joueur.pseudo = pseudo;
        joueur.connecte = true;
        return { salle, partis: [], quittee: null };
    }

    expulser(compteId: string, joueurId: string): Issue {
        const actuelle = this.position(compteId);
        if (!actuelle) {
            return { erreur: 'pas_en_salle' };
        }
        const { salle, role } = actuelle;
        if (role !== 'ecran' && hoteDe(salle)?.compteId !== compteId) {
            return { erreur: 'reserve_a_l_hote' };
        }
        const parti = salle.joueurs.find(
            (joueur) => joueur.id === joueurId && joueur.compteId !== compteId,
        );
        if (!parti) {
            return { erreur: 'joueur_introuvable' };
        }
        this.retirer(salle, parti);
        return { salle, partis: [parti], quittee: null };
    }

    lancer(compteId: string, jeuId: string, options: unknown = null): Issue {
        const actuelle = this.position(compteId);
        if (!actuelle) {
            return { erreur: 'pas_en_salle' };
        }
        const { salle, role } = actuelle;
        if (role !== 'ecran') {
            return { erreur: 'reserve_au_televiseur' };
        }
        if (salle.partie) {
            return { erreur: 'partie_en_cours' };
        }
        const jeu = this.options.jeux.find((candidat) => candidat.id === jeuId);
        if (!jeu) {
            return { erreur: 'jeu_inconnu' };
        }
        return this.demarrer(salle, jeu, lireReglages(jeu.options, options));
    }

    rejouer(compteId: string): Issue {
        const actuelle = this.position(compteId);
        const partie = actuelle?.salle.partie;
        if (!actuelle || !partie) {
            return { erreur: 'pas_de_partie' };
        }
        const { salle, role } = actuelle;
        if (role !== 'ecran' && hoteDe(salle)?.compteId !== compteId) {
            return { erreur: 'reserve_a_l_hote' };
        }
        if (partie.jeu.classement(partie.etat) === null) {
            return { erreur: 'partie_en_cours' };
        }
        return this.demarrer(salle, partie.jeu, partie.reglages);
    }

    private demarrer(salle: Salle, jeu: Jeu, reglages: Reglages): Issue {
        const presents = salle.joueurs.filter((joueur) => joueur.connecte);
        if (
            presents.length < jeu.joueursMin ||
            presents.length > jeu.joueursMax
        ) {
            return { erreur: 'nombre_de_joueurs' };
        }
        const partis = salle.joueurs.filter((joueur) => !joueur.connecte);
        for (const absent of partis) {
            this.retirer(salle, absent);
        }
        const ids = presents.map((joueur) => joueur.id);
        const premier = this.options.alea.entier(ids.length);
        const tablee = [...ids.slice(premier), ...ids.slice(0, premier)];
        salle.partie = {
            jeu,
            reglages,
            comptee: false,
            participants: presents.map(({ id, pseudo }) => ({ id, pseudo })),
            echeanceA: null,
            arbitrage: null,
            etat: jeu.creer(tablee, this.options.alea, reglages),
        };
        this.surveiller(salle);
        return { salle, partis, quittee: null };
    }

    jouer(compteId: string, coup: unknown): Issue {
        const trouve = this.joueur(compteId);
        if (!trouve?.salle.partie) {
            return { erreur: 'pas_de_partie' };
        }
        const { salle, joueur } = trouve;
        const refus = this.appliquer(salle, joueur.id, coup);
        return refus ? { erreur: refus } : { salle, partis: [], quittee: null };
    }

    terminer(compteId: string): Issue {
        const actuelle = this.position(compteId);
        if (!actuelle?.salle.partie) {
            return { erreur: 'pas_de_partie' };
        }
        const { salle, role } = actuelle;
        if (role !== 'ecran' && hoteDe(salle)?.compteId !== compteId) {
            return { erreur: 'reserve_a_l_hote' };
        }
        salle.partie = null;
        this.surveiller(salle);
        return { salle, partis: [], quittee: null };
    }

    quitter(compteId: string): Salle | null {
        const actuelle = this.position(compteId);
        if (!actuelle) {
            return null;
        }
        const { salle, role } = actuelle;
        if (role === 'ecran') {
            this.fermer(salle);
            return null;
        }
        this.retirer(
            salle,
            salle.joueurs.find(
                (joueur) => joueur.compteId === compteId,
            ) as Joueur,
        );
        return salle;
    }

    deconnecter(compteId: string): Salle | null {
        return this.marquer(compteId, false);
    }

    reconnecter(compteId: string): Salle | null {
        return this.marquer(compteId, true);
    }

    private joueur(compteId: string): { salle: Salle; joueur: Joueur } | null {
        const salle = this.position(compteId)?.salle;
        const joueur = salle?.joueurs.find(
            (candidat) => candidat.compteId === compteId,
        );
        return salle && joueur ? { salle, joueur } : null;
    }

    private retirer(salle: Salle, joueur: Joueur): void {
        salle.joueurs = salle.joueurs.filter((autre) => autre !== joueur);
        salle.victoires = Object.fromEntries(
            Object.entries(salle.victoires).filter(([id]) => id !== joueur.id),
        );
        this.positions.delete(joueur.compteId);
        this.surveiller(salle);
    }

    private appliquer(
        salle: Salle,
        joueurId: string,
        coup: unknown,
    ): string | null {
        const partie = salle.partie as Partie;
        const tour = partie.jeu.jouer(
            partie.etat,
            joueurId,
            coup,
            this.options.alea,
        );
        if ('erreur' in tour) {
            return tour.erreur;
        }
        partie.etat = tour.etat;
        this.surveiller(salle);
        return null;
    }

    private surveiller(salle: Salle): void {
        this.compterVictoire(salle);
        this.suivreEcheance(salle);
        this.suivreArbitrage(salle);
        this.suivreAbsents(salle);
    }

    private compterVictoire(salle: Salle): void {
        const { partie } = salle;
        const classement = partie?.jeu.classement(partie.etat) ?? null;
        if (!partie || partie.comptee || !classement) {
            return;
        }
        partie.comptee = true;
        const { lignes, gagnants, departage } = partie.jeu.bilan(partie.etat);
        const pointsDe = (joueur: string) => lignes[joueur]?.points ?? null;
        const tete = pointsDe(classement[0] as string);
        const premiers = classement.filter(
            (joueur, rang) =>
                rang === 0 ||
                (!departage && tete !== null && pointsDe(joueur) === tete),
        );
        const blanche =
            classement.length > 1 &&
            classement.every((joueur) => pointsDe(joueur) === 0);
        for (const gagnant of gagnants ?? (blanche ? [] : premiers)) {
            salle.victoires[gagnant] = (salle.victoires[gagnant] ?? 0) + 1;
        }
    }

    private suivreEcheance(salle: Salle): void {
        const { partie } = salle;
        const prevue = partie?.jeu.echeance?.(partie.etat) ?? null;
        const suivie = this.echeances.get(salle.code);
        if (suivie?.cle === prevue?.cle) {
            return;
        }
        suivie?.annuler();
        this.echeances.delete(salle.code);
        if (!partie) {
            return;
        }
        partie.echeanceA = prevue
            ? this.options.maintenant() + prevue.delaiMs
            : null;
        if (!prevue) {
            return;
        }
        this.echeances.set(salle.code, {
            cle: prevue.cle,
            annuler: this.options.planifier(() => {
                this.echeances.delete(salle.code);
                const due = partie.jeu.echeance?.(partie.etat) as Echeance;
                this.appliquer(salle, due.joueur, due.coup);
                this.options.surChangement(salle);
            }, prevue.delaiMs),
        });
    }

    private suivreArbitrage(salle: Salle): void {
        const { partie } = salle;
        const demande = partie?.jeu.arbitrage?.(partie.etat) ?? null;
        if (!partie || !demande || partie.arbitrage === demande.cle) {
            return;
        }
        partie.arbitrage = demande.cle;
        void this.options
            .arbitre(demande.questions, demande.severe === true)
            .then((verdicts) => {
                if (
                    salle.partie !== partie ||
                    partie.jeu.arbitrage?.(partie.etat)?.cle !== demande.cle
                ) {
                    return;
                }
                this.appliquer(salle, ARBITRE, { type: 'verdicts', verdicts });
                this.options.surChangement(salle);
            });
    }

    private suivreAbsents(salle: Salle): void {
        this.automatiques.get(salle.code)?.();
        this.automatiques.delete(salle.code);
        const { partie } = salle;
        const automatique = partie?.jeu.coupAutomatique;
        if (!partie || !automatique) {
            return;
        }
        const presents = new Set(
            salle.joueurs
                .filter((joueur) => joueur.connecte)
                .map((joueur) => joueur.id),
        );
        const absent = partie.jeu
            .attendus(partie.etat)
            .find(
                (joueurId) =>
                    !presents.has(joueurId) &&
                    automatique(partie.etat, joueurId) !== null,
            );
        if (absent === undefined) {
            return;
        }
        this.automatiques.set(
            salle.code,
            this.options.planifier(() => {
                this.automatiques.delete(salle.code);
                this.appliquer(salle, absent, automatique(partie.etat, absent));
                this.options.surChangement(salle);
            }, this.options.delaiCoupAutomatiqueMs),
        );
    }

    private marquer(compteId: string, connecte: boolean): Salle | null {
        const actuelle = this.position(compteId);
        if (!actuelle) {
            return null;
        }
        const { salle, role } = actuelle;
        if (role === 'joueur') {
            for (const joueur of salle.joueurs) {
                if (joueur.compteId === compteId) {
                    joueur.connecte = connecte;
                }
            }
            this.surveiller(salle);
            return salle;
        }
        salle.ecranConnecte = connecte;
        this.fermetures.get(salle.code)?.();
        this.fermetures.delete(salle.code);
        if (!connecte) {
            this.fermetures.set(
                salle.code,
                this.options.planifier(() => {
                    this.fermer(salle);
                }, this.options.delaiFermetureMs),
            );
        }
        return salle;
    }

    private refusPseudo(
        salle: Salle,
        compteId: string,
        pseudo: string,
    ): string | null {
        if (!PSEUDO.test(pseudo)) {
            return 'pseudo_invalide';
        }
        const pris = salle.joueurs.some(
            (joueur) =>
                joueur.compteId !== compteId &&
                joueur.pseudo.toLowerCase() === pseudo.toLowerCase(),
        );
        return pris ? 'pseudo_pris' : null;
    }

    private fermer(salle: Salle): void {
        this.fermetures.get(salle.code)?.();
        this.fermetures.delete(salle.code);
        this.automatiques.get(salle.code)?.();
        this.automatiques.delete(salle.code);
        this.echeances.get(salle.code)?.annuler();
        this.echeances.delete(salle.code);
        salle.partie = null;
        this.salles.delete(salle.code);
        this.positions.delete(salle.ecran);
        for (const joueur of salle.joueurs) {
            this.positions.delete(joueur.compteId);
        }
        this.options.surFermeture(salle);
    }
}
