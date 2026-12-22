import type { FastifyInstance, preHandlerAsyncHookHandler } from 'fastify';
import type { WebSocket } from 'ws';
import type { Arbitre } from './arbitre.ts';
import type { CompteConnecte } from './comptes.ts';
import type { Alea, Jeu } from './jeux/jeu.ts';
import { LimiteTentatives } from './limite.ts';
import {
    type Issue,
    type Salle,
    Salles,
    codeAleatoire,
    idAleatoire,
    planifierAvecMinuterie,
    vueSalle,
} from './salles.ts';

export const CODE_REMPLACE = 4000;
export const ESSAIS_SALLE_MAX = 10;
export const FENETRE_ESSAIS_SALLE_MS = 15 * 60 * 1000;

export interface OptionsTempsReel {
    gardes: preHandlerAsyncHookHandler[];
    jeux: Jeu[];
    alea: Alea;
    delaiFermetureSalleMs: number;
    delaiCoupAutomatiqueMs: number;
    delaiPingMs: number;
    maintenant: () => number;
    arbitre: Arbitre;
}

const MESSAGES_PERMIS = {
    tele: new Set([
        'ping',
        'creer',
        'quitter',
        'expulser',
        'lancer',
        'rejouer',
        'terminer',
    ]),
    personnel: new Set([
        'ping',
        'rejoindre',
        'renommer',
        'expulser',
        'lancer',
        'coup',
        'rejouer',
        'terminer',
        'quitter',
    ]),
};

export function identiteDe(compte: CompteConnecte): string {
    return compte.appareil === 'tele' ? `tele:${compte.sessionId}` : compte.id;
}

function lireMessage(brut: string): Record<string, unknown> | null {
    try {
        const analyse: unknown = JSON.parse(brut);
        return typeof analyse === 'object' && analyse !== null
            ? (analyse as Record<string, unknown>)
            : null;
    } catch {
        return null;
    }
}

export function brancherTempsReel(
    api: FastifyInstance,
    options: OptionsTempsReel,
): void {
    const connexions = new Map<string, WebSocket>();
    const vivantes = new Map<WebSocket, boolean>();
    const essais = new LimiteTentatives(
        ESSAIS_SALLE_MAX,
        FENETRE_ESSAIS_SALLE_MS,
        options.maintenant,
    );

    const envoyer = (compteId: string, message: object) => {
        connexions.get(compteId)?.send(JSON.stringify(message));
    };

    const membres = (salle: Salle) => [
        salle.ecran,
        ...salle.joueurs.map((joueur) => joueur.compteId),
    ];

    const sortie = (raison: string) => ({
        type: 'salle',
        salle: null,
        moi: null,
        raison,
    });

    const etat = (compteId: string) => {
        const position = salles.position(compteId);
        if (!position) {
            return { type: 'salle', salle: null, moi: null };
        }
        const joueur = position.salle.joueurs.find(
            (candidat) => candidat.compteId === compteId,
        );
        const id = joueur?.id ?? null;
        return {
            type: 'salle',
            salle: vueSalle(position.salle, id, options.maintenant()),
            moi: { role: position.role, id },
            jeux: salles.catalogue(),
        };
    };

    const diffuser = (salle: Salle) => {
        for (const compteId of membres(salle)) {
            envoyer(compteId, etat(compteId));
        }
    };

    const salles = new Salles({
        jeux: options.jeux,
        alea: options.alea,
        genererCode: codeAleatoire,
        genererId: idAleatoire,
        delaiFermetureMs: options.delaiFermetureSalleMs,
        delaiCoupAutomatiqueMs: options.delaiCoupAutomatiqueMs,
        arbitre: options.arbitre,
        maintenant: options.maintenant,
        planifier: planifierAvecMinuterie,
        surChangement: diffuser,
        surFermeture: (salle) => {
            for (const compteId of membres(salle)) {
                envoyer(compteId, sortie('fermee'));
            }
        },
    });

    const appliquer = (compteId: string, issue: Issue) => {
        if ('erreur' in issue) {
            envoyer(compteId, { type: 'erreur', erreur: issue.erreur });
            return;
        }
        diffuser(issue.salle);
        if (issue.quittee) {
            diffuser(issue.quittee);
        }
        for (const parti of issue.partis) {
            envoyer(parti.compteId, sortie('expulse'));
        }
    };

    const traiter = (compteId: string, permis: Set<string>, brut: string) => {
        const lu = lireMessage(brut) ?? {};
        const message = permis.has(String(lu.type)) ? lu : {};
        const texte = (cle: string) => {
            const valeur = message[cle];
            return typeof valeur === 'string' ? valeur : '';
        };
        switch (message.type) {
            case 'ping':
                envoyer(compteId, { type: 'pong' });
                break;
            case 'creer':
                appliquer(compteId, salles.creer(compteId));
                break;
            case 'rejoindre': {
                if (essais.bloque(compteId)) {
                    envoyer(compteId, {
                        type: 'erreur',
                        erreur: 'trop_de_tentatives',
                    });
                    break;
                }
                const issue = salles.rejoindre(
                    compteId,
                    texte('code'),
                    texte('pseudo'),
                );
                if ('erreur' in issue && issue.erreur === 'salle_introuvable') {
                    essais.echec(compteId);
                }
                appliquer(compteId, issue);
                break;
            }
            case 'renommer':
                appliquer(compteId, salles.renommer(compteId, texte('pseudo')));
                break;
            case 'expulser':
                appliquer(compteId, salles.expulser(compteId, texte('joueur')));
                break;
            case 'lancer':
                appliquer(
                    compteId,
                    salles.lancer(compteId, texte('jeu'), message.options),
                );
                break;
            case 'coup':
                appliquer(compteId, salles.jouer(compteId, message.coup));
                break;
            case 'rejouer':
                appliquer(compteId, salles.rejouer(compteId));
                break;
            case 'terminer':
                appliquer(compteId, salles.terminer(compteId));
                break;
            case 'quitter': {
                const salle = salles.quitter(compteId);
                if (salle) {
                    diffuser(salle);
                }
                envoyer(compteId, etat(compteId));
                break;
            }
            default:
                envoyer(compteId, {
                    type: 'erreur',
                    erreur: 'message_invalide',
                });
        }
    };

    const battement = setInterval(() => {
        for (const [socket, vivante] of vivantes) {
            if (vivante) {
                vivantes.set(socket, false);
                socket.ping();
            } else {
                socket.terminate();
            }
        }
    }, options.delaiPingMs);
    battement.unref();
    api.addHook('onClose', async () => {
        clearInterval(battement);
    });

    api.get(
        '/ws',
        { websocket: true, preHandler: options.gardes },
        (socket, requete) => {
            const compte = requete.compte as CompteConnecte;
            const id = identiteDe(compte);
            const permis = MESSAGES_PERMIS[compte.appareil];
            const ancienne = connexions.get(id);
            if (ancienne) {
                ancienne.send(JSON.stringify({ type: 'remplace' }));
                ancienne.close(CODE_REMPLACE, 'remplace');
            }
            connexions.set(id, socket);
            vivantes.set(socket, true);
            const reprise = salles.reconnecter(id);
            if (reprise) {
                diffuser(reprise);
            } else {
                envoyer(id, etat(id));
            }

            socket.on('pong', () => {
                vivantes.set(socket, true);
            });
            socket.on('message', (donnees: Buffer) => {
                traiter(id, permis, donnees.toString('utf8'));
            });
            socket.on('error', () => {
                socket.terminate();
            });
            socket.on('close', () => {
                vivantes.delete(socket);
                if (connexions.get(id) !== socket) {
                    return;
                }
                connexions.delete(id);
                const salle = salles.deconnecter(id);
                if (salle) {
                    diffuser(salle);
                }
            });
        },
    );
}
