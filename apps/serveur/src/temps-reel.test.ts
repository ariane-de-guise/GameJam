import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import { WebSocket } from 'ws';
import { TEMOIN } from './app.ts';
import { type AppEssai, ouvrirAppEssai } from './essais/app.ts';
import { FENETRE_TENTATIVES_MS } from './app.ts';
import { CODE_REMPLACE, ESSAIS_SALLE_MAX } from './temps-reel.ts';

interface Message {
    type: string;
    erreur?: string;
    raison?: string;
    salle?: {
        code: string;
        ecranConnecte: boolean;
        phase: string;
        partie: {
            jeu: string;
            attendus: string[];
            publique: { dernier: { joueur: string } | null };
        } | null;
        joueurs: {
            id: string;
            pseudo: string;
            connecte: boolean;
            hote: boolean;
        }[];
    } | null;
    moi?: { role: string; id: string | null } | null;
    jeux?: { id: string }[];
}

interface Client {
    socket: WebSocket;
    envoyer: (message: object | string) => void;
    recevoir: () => Promise<Message>;
    fermeture: Promise<number>;
}

let essai: AppEssai;

async function ecouter(app: AppEssai): Promise<AppEssai> {
    await app.app.listen({ host: '127.0.0.1', port: 0 });
    return app;
}

function adresseDe(app: AppEssai): string {
    const { port } = app.app.server.address() as AddressInfo;
    return `127.0.0.1:${String(port)}`;
}

beforeAll(async () => {
    essai = await ecouter(await ouvrirAppEssai({ alea: { entier: () => 0 } }));
});

afterAll(async () => {
    await essai.fermer();
});

function brancher(
    cookies: Record<string, string>,
    surcharge: {
        app?: AppEssai;
        origine?: string | null;
        sourd?: boolean;
    } = {},
): Promise<Client> {
    const adresse = adresseDe(surcharge.app ?? essai);
    const origine =
        surcharge.origine === undefined
            ? `http://${adresse}`
            : surcharge.origine;
    const recus: Message[] = [];
    const attentes: ((message: Message) => void)[] = [];
    const socket = new WebSocket(`ws://${adresse}/api/ws`, {
        autoPong: surcharge.sourd !== true,
        headers: {
            cookie: `${TEMOIN}=${cookies[TEMOIN] ?? ''}`,
            ...(origine === null ? {} : { origin: origine }),
        },
    });
    socket.on('message', (donnees: Buffer) => {
        const message = JSON.parse(donnees.toString('utf8')) as Message;
        const attente = attentes.shift();
        if (attente) {
            attente(message);
        } else {
            recus.push(message);
        }
    });
    const client: Client = {
        socket,
        envoyer: (message) => {
            socket.send(
                typeof message === 'string' ? message : JSON.stringify(message),
            );
        },
        recevoir: () => {
            const recu = recus.shift();
            return recu
                ? Promise.resolve(recu)
                : new Promise((resoudre) => attentes.push(resoudre));
        },
        fermeture: new Promise((resoudre) => {
            socket.on('close', (code) => {
                resoudre(code);
            });
        }),
    };
    return new Promise((resoudre, rejeter) => {
        socket.on('open', () => {
            resoudre(client);
        });
        socket.on('error', rejeter);
    });
}

async function ouvrirSalle(pseudoCompte: string, app: AppEssai = essai) {
    const compte = await app.inscrire(pseudoCompte);
    const tele = await brancher(await app.jumeler(compte), { app });
    await tele.recevoir();
    tele.envoyer({ type: 'creer' });
    const { salle } = await tele.recevoir();
    return { tele, compte, code: salle?.code ?? '' };
}

async function rejoindre(
    code: string,
    pseudoCompte: string,
    pseudo: string,
    app: AppEssai = essai,
) {
    const client = await brancher(await app.inscrire(pseudoCompte), { app });
    await client.recevoir();
    client.envoyer({ type: 'rejoindre', code, pseudo });
    return { client, etat: await client.recevoir() };
}

describe('accès', () => {
    it('refuse un visiteur sans session', async () => {
        await expect(brancher({})).rejects.toThrow('401');
    });

    it("refuse une autre origine ou l'absence d'origine", async () => {
        const cookies = await essai.inscrire('Origine');
        await expect(
            brancher(cookies, { origine: 'https://ailleurs.exemple.test' }),
        ).rejects.toThrow('403');
        await expect(brancher(cookies, { origine: null })).rejects.toThrow(
            '403',
        );
    });

    it("annonce l'absence de salle à la connexion", async () => {
        const client = await brancher(await essai.inscrire('Seule'));
        expect(await client.recevoir()).toEqual({
            type: 'salle',
            salle: null,
            moi: null,
        });
        client.socket.close();
        await client.fermeture;
    });
});

describe('salon', () => {
    it("crée la salle sur l'écran et y accueille les joueurs", async () => {
        const compte = await essai.inscrire('TeleSalon');
        const tele = await brancher(await essai.jumeler(compte));
        await tele.recevoir();
        tele.envoyer({ type: 'creer' });
        const creation = await tele.recevoir();
        expect(creation.salle?.code).toMatch(/^[A-Z]{4}$/);
        expect(creation.moi).toEqual({ role: 'ecran', id: null });
        const code = creation.salle?.code ?? '';

        const { client: ines, etat } = await rejoindre(
            code.toLowerCase(),
            'InesSalon',
            'Capitaine',
        );
        expect(etat.moi?.role).toBe('joueur');
        expect(etat.salle?.joueurs).toEqual([
            {
                id: etat.moi?.id,
                pseudo: 'Capitaine',
                connecte: true,
                hote: true,
                victoires: 0,
            },
        ]);
        expect((await tele.recevoir()).salle?.joueurs).toHaveLength(1);

        ines.envoyer({ type: 'renommer', pseudo: 'Amirale' });
        expect((await ines.recevoir()).salle?.joueurs[0]?.pseudo).toBe(
            'Amirale',
        );
        expect((await tele.recevoir()).salle?.joueurs[0]?.pseudo).toBe(
            'Amirale',
        );

        tele.envoyer({ type: 'creer' });
        expect(await tele.recevoir()).toEqual({
            type: 'erreur',
            erreur: 'deja_en_salle',
        });
    });

    it('laisse le compte du téléviseur jouer dans sa propre salle', async () => {
        const { tele, compte, code } = await ouvrirSalle('Proprietaire');
        const joueuse = await brancher(compte);
        await joueuse.recevoir();
        joueuse.envoyer({ type: 'rejoindre', code, pseudo: 'Proprio' });
        expect((await joueuse.recevoir()).moi?.role).toBe('joueur');
        const vue = await tele.recevoir();
        expect(vue.moi?.role).toBe('ecran');
        expect(vue.salle?.joueurs[0]?.pseudo).toBe('Proprio');
    });

    it('réserve la création aux téléviseurs et le jeu aux comptes', async () => {
        const compte = await essai.inscrire('Roles');
        const personnel = await brancher(compte);
        await personnel.recevoir();
        personnel.envoyer({ type: 'creer' });
        expect(await personnel.recevoir()).toEqual({
            type: 'erreur',
            erreur: 'message_invalide',
        });

        const { code } = await ouvrirSalle('RolesAutre');
        const tele = await brancher(await essai.jumeler(compte));
        await tele.recevoir();
        tele.envoyer({ type: 'rejoindre', code, pseudo: 'Tele' });
        expect(await tele.recevoir()).toEqual({
            type: 'erreur',
            erreur: 'message_invalide',
        });
    });

    it('signale les refus et les messages illisibles', async () => {
        const client = await brancher(await essai.inscrire('Refus'));
        await client.recevoir();
        const attendu = async (message: object | string, erreur: string) => {
            client.envoyer(message);
            expect(await client.recevoir()).toEqual({ type: 'erreur', erreur });
        };
        await attendu(
            { type: 'rejoindre', code: 'XXXX', pseudo: 'Refus' },
            'salle_introuvable',
        );
        await attendu({ type: 'rejoindre' }, 'salle_introuvable');
        await attendu({ type: 'renommer', pseudo: 42 }, 'pas_en_salle');
        await attendu({ type: 'expulser' }, 'pas_en_salle');
        await attendu({ type: 'inconnu' }, 'message_invalide');
        await attendu('pas du json', 'message_invalide');
        await attendu('42', 'message_invalide');
        await attendu('null', 'message_invalide');

        client.envoyer({ type: 'ping' });
        expect(await client.recevoir()).toEqual({ type: 'pong' });

        client.envoyer({ type: 'quitter' });
        expect(await client.recevoir()).toEqual({
            type: 'salle',
            salle: null,
            moi: null,
        });
    });

    it('limite les essais de code de salle', async () => {
        const { code } = await ouvrirSalle('TeleEssais');
        const client = await brancher(await essai.inscrire('Fouineur'));
        await client.recevoir();
        for (let n = 0; n < ESSAIS_SALLE_MAX; n++) {
            client.envoyer({
                type: 'rejoindre',
                code: 'XXXX',
                pseudo: 'Fouineur',
            });
            expect((await client.recevoir()).erreur).toBe('salle_introuvable');
        }
        client.envoyer({ type: 'rejoindre', code, pseudo: 'Fouineur' });
        expect(await client.recevoir()).toEqual({
            type: 'erreur',
            erreur: 'trop_de_tentatives',
        });

        essai.avancer(FENETRE_TENTATIVES_MS + 1);
        client.envoyer({ type: 'rejoindre', code, pseudo: 'Fouineur' });
        expect((await client.recevoir()).salle?.code).toBe(code);
    });

    it('coupe une connexion qui envoie un message trop gros, sans tomber', async () => {
        const client = await brancher(await essai.inscrire('Bavard'));
        await client.recevoir();
        client.envoyer('x'.repeat(5000));
        expect(await client.fermeture).not.toBe(1000);

        const autre = await brancher(await essai.inscrire('Sobre'));
        await autre.recevoir();
        autre.envoyer({ type: 'ping' });
        expect(await autre.recevoir()).toEqual({ type: 'pong' });
    });

    it("laisse l'hôte expulser et chacun quitter", async () => {
        const { tele, code } = await ouvrirSalle('TeleSorties');
        const { client: ines } = await rejoindre(code, 'InesSorties', 'Ines');
        await tele.recevoir();
        const { client: leo, etat } = await rejoindre(
            code,
            'LeoSorties',
            'Leo',
        );
        await tele.recevoir();
        await ines.recevoir();

        ines.envoyer({ type: 'expulser', joueur: etat.moi?.id });
        expect((await ines.recevoir()).salle?.joueurs).toHaveLength(1);
        expect((await tele.recevoir()).salle?.joueurs).toHaveLength(1);
        expect(await leo.recevoir()).toEqual({
            type: 'salle',
            salle: null,
            moi: null,
            raison: 'expulse',
        });

        ines.envoyer({ type: 'quitter' });
        expect(await ines.recevoir()).toEqual({
            type: 'salle',
            salle: null,
            moi: null,
        });
        expect((await tele.recevoir()).salle?.joueurs).toEqual([]);
    });

    it("prévient l'ancienne salle quand un joueur en change", async () => {
        const premiere = await ouvrirSalle('TeleUn');
        const seconde = await ouvrirSalle('TeleDeux');
        const { client: ines } = await rejoindre(
            premiere.code,
            'InesVoyage',
            'Ines',
        );
        await premiere.tele.recevoir();

        ines.envoyer({ type: 'rejoindre', code: seconde.code, pseudo: 'Ines' });
        expect((await ines.recevoir()).salle?.code).toBe(seconde.code);
        expect((await seconde.tele.recevoir()).salle?.joueurs).toHaveLength(1);
        expect((await premiere.tele.recevoir()).salle?.joueurs).toEqual([]);
    });
});

describe('connexions', () => {
    it('garde la place du joueur qui se reconnecte', async () => {
        const { tele, code } = await ouvrirSalle('TeleRetour');
        const cookies = await essai.inscrire('InesRetour');
        const premiere = await brancher(cookies);
        await premiere.recevoir();
        premiere.envoyer({ type: 'rejoindre', code, pseudo: 'Ines' });
        await premiere.recevoir();
        await tele.recevoir();

        premiere.socket.close();
        await premiere.fermeture;
        expect((await tele.recevoir()).salle?.joueurs[0]?.connecte).toBe(false);

        const retour = await brancher(cookies);
        const etat = await retour.recevoir();
        expect(etat.salle?.code).toBe(code);
        expect(etat.salle?.joueurs[0]).toMatchObject({
            pseudo: 'Ines',
            connecte: true,
        });
        expect((await tele.recevoir()).salle?.joueurs[0]?.connecte).toBe(true);
    });

    it('remplace la connexion précédente du même compte', async () => {
        const { tele, code } = await ouvrirSalle('TeleDouble');
        const cookies = await essai.inscrire('InesDouble');
        const premiere = await brancher(cookies);
        await premiere.recevoir();
        premiere.envoyer({ type: 'rejoindre', code, pseudo: 'Ines' });
        await premiere.recevoir();
        await tele.recevoir();

        const seconde = await brancher(cookies);
        expect(await premiere.recevoir()).toEqual({ type: 'remplace' });
        expect(await premiere.fermeture).toBe(CODE_REMPLACE);
        expect((await seconde.recevoir()).salle?.joueurs[0]?.connecte).toBe(
            true,
        );
        expect((await tele.recevoir()).salle?.joueurs[0]?.connecte).toBe(true);

        seconde.envoyer({ type: 'ping' });
        expect(await seconde.recevoir()).toEqual({ type: 'pong' });
    });

    it("ferme la salle quand l'écran la quitte", async () => {
        const { tele, code } = await ouvrirSalle('TeleFin');
        const { client: ines } = await rejoindre(code, 'InesFin', 'Ines');
        await tele.recevoir();

        tele.envoyer({ type: 'quitter' });
        const fermee = {
            type: 'salle',
            salle: null,
            moi: null,
            raison: 'fermee',
        };
        expect(await ines.recevoir()).toEqual(fermee);
        expect(await tele.recevoir()).toEqual(fermee);
    });

    it("ferme la salle si l'écran reste déconnecté", async () => {
        const rapide = await ecouter(
            await ouvrirAppEssai({ delaiFermetureSalleMs: 40 }),
        );
        try {
            const { tele, code } = await ouvrirSalle('TelePerdue', rapide);
            const { client: ines } = await rejoindre(
                code,
                'InesPerdue',
                'Ines',
                rapide,
            );
            await tele.recevoir();

            tele.socket.close();
            await tele.fermeture;
            expect((await ines.recevoir()).salle?.ecranConnecte).toBe(false);
            expect(await ines.recevoir()).toEqual({
                type: 'salle',
                salle: null,
                moi: null,
                raison: 'fermee',
            });
        } finally {
            await rapide.fermer();
        }
    });
});

describe('partie', () => {
    async function table(app: AppEssai = essai, suffixe = '') {
        const { tele, code } = await ouvrirSalle(`TeleJeu${suffixe}`, app);
        const ines = await rejoindre(code, `InesJeu${suffixe}`, 'Ines', app);
        await tele.recevoir();
        const leo = await rejoindre(code, `LeoJeu${suffixe}`, 'Leo', app);
        await tele.recevoir();
        await ines.client.recevoir();
        return {
            tele,
            ines: ines.client,
            leo: leo.client,
            idInes: ines.etat.moi?.id ?? '',
            idLeo: leo.etat.moi?.id ?? '',
        };
    }

    it('se lance, se joue et revient au salon', async () => {
        const { tele, ines, leo, idInes, idLeo } = await table();

        leo.envoyer({ type: 'lancer', jeu: 'serpents-echelles' });
        expect((await leo.recevoir()).erreur).toBe('reserve_au_televiseur');

        tele.envoyer({ type: 'lancer', jeu: 'serpents-echelles' });
        const debut = await tele.recevoir();
        expect(debut.jeux).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ id: 'serpents-echelles' }),
            ]),
        );
        expect(debut.salle).toMatchObject({
            phase: 'partie',
            partie: { jeu: 'serpents-echelles', attendus: [idInes] },
        });
        await ines.recevoir();
        await leo.recevoir();

        leo.envoyer({ type: 'coup', coup: { type: 'lancer' } });
        expect((await leo.recevoir()).erreur).toBe('pas_ton_tour');

        ines.envoyer({ type: 'coup', coup: { type: 'lancer' } });
        const apres = await tele.recevoir();
        expect(apres.salle?.partie?.publique.dernier?.joueur).toBe(idInes);
        expect([idInes, idLeo]).toContain(apres.salle?.partie?.attendus[0]);
        await ines.recevoir();
        await leo.recevoir();

        tele.envoyer({ type: 'rejouer' });
        expect((await tele.recevoir()).erreur).toBe('partie_en_cours');

        tele.envoyer({ type: 'terminer' });
        expect((await tele.recevoir()).salle?.phase).toBe('salon');
        expect((await ines.recevoir()).salle?.partie).toBeNull();
    });

    it('laisse le téléviseur retirer un joueur', async () => {
        const { tele, leo, idLeo } = await table(essai, 'Retrait');
        tele.envoyer({ type: 'expulser', joueur: idLeo });
        expect((await tele.recevoir()).salle?.joueurs).toHaveLength(1);
        expect((await leo.recevoir()).raison).toBe('expulse');
    });

    it('joue pour un joueur absent après le délai', async () => {
        const rapide = await ecouter(
            await ouvrirAppEssai({
                delaiCoupAutomatiqueMs: 40,
                alea: { entier: () => 0 },
            }),
        );
        try {
            const { tele, ines, idInes } = await table(rapide);
            tele.envoyer({ type: 'lancer', jeu: 'serpents-echelles' });
            await tele.recevoir();

            ines.socket.close();
            await ines.fermeture;
            expect((await tele.recevoir()).salle?.joueurs[0]?.connecte).toBe(
                false,
            );
            const automatique = await tele.recevoir();
            expect(automatique.salle?.partie?.publique.dernier?.joueur).toBe(
                idInes,
            );
        } finally {
            await rapide.fermer();
        }
    });
});

describe('connexions mortes', () => {
    it('coupe un client qui ne répond plus aux pings et garde les autres', async () => {
        const rapide = await ecouter(await ouvrirAppEssai({ delaiPingMs: 30 }));
        try {
            const vivant = await brancher(await rapide.inscrire('Vivant'), {
                app: rapide,
            });
            const sourd = await brancher(await rapide.inscrire('Sourd'), {
                app: rapide,
                sourd: true,
            });
            await vivant.recevoir();
            expect(await sourd.fermeture).toBe(1006);

            vivant.envoyer({ type: 'ping' });
            expect(await vivant.recevoir()).toEqual({ type: 'pong' });
        } finally {
            await rapide.fermer();
        }
    });
});
