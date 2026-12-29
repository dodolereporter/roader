/** Assemblage : base, partie, HTTP et WebSocket sur un seul port. */
import { createHash, randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';
import { matchMaker, Server } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { initPhysics } from '@roader/physics';
import { PROTOCOL, ROOM, SERVER_PORT, type Session } from '@roader/protocol';
import { actif } from '@roader/world';
import express from 'express';
import { ouvrirBd, RACINE } from './bd.ts';
import { Communication } from './communication.ts';
import { Comptes } from './comptes.ts';
import { adresseDe, Debit } from './debit.ts';
import { Etat } from './etat.ts';
import { secretCorbeille } from './corbeille.ts';
import { filCroquis } from '@roader/world/annonces';
import { adressePublique, type Fournisseur } from './fournisseurs.ts';
import { Partie } from './partie.ts';
import { routesPhotos } from './photos.ts';
import { routesCompte } from './routes-compte.ts';
import { classeSalle } from './salle.ts';

export interface Reglages { port?: number; hote?: string; url?: string; dossier?: string; joueursMax?: number; /** joueurs présents par adresse, 0 : sans limite */ parAdresse?: number; profilsParMinute?: number; relais?: number; sauvegardeMs?: number; /** jeu compilé à servir */ client?: string; /** adresse publique du jeu, exigée pour les comptes */ adresse?: string; /** marque les connexions à la corbeille ; sinon SECRET_CORBEILLE, sinon un fichier du dossier */ secret?: string; /** connexions possibles ; aucune : les comptes sont éteints */ fournisseurs?: Fournisseur[] }
export interface Serveur { port: number; partie: Partie; etat: Etat; com: Communication; comptes: Comptes; genre: string; fermer(): Promise<void> }

/** Bourg de départ déjà bâti par le serveur, comprimé une fois pour toutes ; null sur un monde sans départ calculé. */
let depart: Promise<{ corps: Buffer; marque: string } | null> | null = null;
async function mettreEnPaquet() { const p = actif?.depart?.(); if (!p) return null; const corps = await promisify(gzip)(p); return { corps, marque: `"${createHash('sha1').update(corps).digest('base64url')}"` }; }

/** Le client passe par /salle, préfixe retiré ici comme le fait Vite en développement. */
const sansPrefixe = (req: http.IncomingMessage) => { if (req.url && /^\/salle(?=[/?]|$)/.test(req.url)) req.url = req.url.slice(6) || '/'; };

export async function demarrer(o: Reglages = {}): Promise<Serveur> {
  await initPhysics(); const garde = secretCorbeille(o.dossier ?? join(RACINE, 'data'), o.secret); filCroquis.secret = createHash('sha256').update('croquis|' + garde).digest('hex'); const bd = await ouvrirBd({ url: o.url, dossier: o.dossier }), etat = new Etat(bd); let partie: Partie, com: Communication, comptes: Comptes;
  try { await etat.charger(); partie = new Partie(etat); partie.semer(); if (process.env.EXPO) partie.exposer(); partie.ouvrir(); await etat.sauver(); com = new Communication(partie); await com.charger(); comptes = new Comptes(etat, partie, com, garde); await comptes.charger(); } catch (e) { await bd.fermer().catch(() => {}); throw e; }

  void (depart ??= mettreEnPaquet()).catch(() => {}); // prêt avant le premier client
  const web = http.createServer(); web.on('upgrade', sansPrefixe);
  const dist = o.client ?? join(RACINE, 'apps/client/dist'), page = join(dist, 'index.html'), parMinute = o.profilsParMinute ?? 30, profils = new Debit(parMinute);
  /** Colyseus croit l'en-tête de l'appelant : on le remplace par l'adresse que nos relais certifient. */ const situer = (q: http.IncomingMessage) => { q.headers['x-real-ip'] = adresseDe(q, o.relais) ?? ''; };
  const jeu = new Server({ greet: false, gracefullyShutdown: false, transport: new WebSocketTransport({ server: web, maxPayload: 32 * 1024, pingInterval: 4000, pingMaxRetries: 3 }), express: (app) => {
    app.disable('x-powered-by'); if (o.relais) app.set('trust proxy', o.relais);
    app.use((_q, r, suite) => { r.setHeader('X-Content-Type-Options', 'nosniff'); r.setHeader('Referrer-Policy', 'same-origin'); /* le jeu ne s'ouvre pas dans la page d'un autre site */ r.setHeader('Content-Security-Policy', "frame-ancestors 'none'"); r.setHeader('X-Frame-Options', 'DENY'); suite(); });
    app.post('/api/invite', (q, r) => {
      if (!profils.prend(q.ip)) { r.status(429).json({ erreur: 'Trop de profils créés, patientez une minute' }); return; }
      const { fiche, jeton } = etat.creerJoueur(), s: Session = { player: fiche.id, token: jeton };
      // le jeton n'est remis qu'une fois le profil réellement enregistré
      etat.sauver().then(() => r.setHeader('Cache-Control', 'no-store').status(201).json(s), (e: Error) => { console.error('Profil :', e.message); r.status(503).json({ erreur: 'La sauvegarde est indisponible, réessayez' }); });
    });
    app.get('/api/etat', (_q, r) => { let n = 0; for (const s of partie.sessions.values()) if (s.liaison) n++; r.setHeader('Cache-Control', 'no-store').json({ expo: !!process.env.EXPO, ok: !etat.erreur, joueurs: n, protocole: PROTOCOL, base: bd.genre, modules: partie.sim.mods.size, tuiles: partie.sim.tileCount(), pas: partie.mesures() }); });
    app.get('/api/depart', (q, r) => { depart ??= mettreEnPaquet(); depart.then((d) => { if (!d) { r.status(404).json({ erreur: 'Pas de départ préparé' }); return; } r.setHeader('Cache-Control', 'no-cache').setHeader('ETag', d.marque); if (q.headers['if-none-match'] === d.marque) { r.status(304).end(); return; } r.type('application/octet-stream').send(d.corps); }, (e: Error) => { console.error('Départ :', e.message); r.status(503).json({ erreur: 'Départ indisponible' }); }); });
    routesPhotos(app, comptes, com); routesCompte(app, comptes, com, { adresse: adressePublique(o.adresse), liste: o.fournisseurs ?? [], large: parMinute > 100 ? 50 : 1 });
    app.use('/api', (_q, r) => { r.status(404).json({ erreur: 'Adresse inconnue' }); });
    if (existsSync(page)) {
      app.use('/assets', express.static(join(dist, 'assets'), { immutable: true, maxAge: '1y', fallthrough: false }));
      app.use(express.static(dist, { maxAge: '1h', setHeaders: (r, f) => { if (f.endsWith('.html')) r.setHeader('Cache-Control', 'no-cache'); } }));
    } else app.get('/', (_q, r) => { r.type('text').send('Serveur ROADER en marche. Lancez « pnpm build » pour servir le jeu ici, ou « pnpm dev » pour développer.'); });
  } });
  const cle = randomBytes(16).toString('hex'); jeu.define(ROOM, classeSalle(partie, com, comptes, cle, o.joueursMax ?? 24, o.parAdresse));
  try { await jeu.listen(o.port ?? SERVER_PORT, o.hote ?? '0.0.0.0'); web.prependListener('request', (q) => { sansPrefixe(q); situer(q); }); /* après listen : Colyseus se place lui-même en tête */ await matchMaker.createRoom(ROOM, { cle }); } catch (e) { web.close(); await bd.fermer().catch(() => {}); throw e; }

  let ferme: Promise<void> | null = null;
  const facteur = setInterval(() => com.battre(), 500), menage = setInterval(() => comptes.purger(), 3_600_000);
  const horloge = setInterval(() => { partie.autosave().catch((e: Error) => console.error('Sauvegarde automatique :', e.message)); ; com.sauver().catch((e: Error) => console.error('Communication, sauvegarde :', e.message)); }, o.sauvegardeMs ?? 5000);
  return { port: (web.address() as AddressInfo).port, partie, etat, com, comptes, genre: bd.genre, fermer: () => ferme ??= (async () => {
    partie.fermee = true; clearInterval(horloge); clearInterval(facteur); clearInterval(menage); try { await partie.autosave(); } catch (e) { console.error('Dernière sauvegarde :', (e as Error).message); }
    await jeu.gracefullyShutdown(false); web.closeAllConnections(); try { await etat.sauver(); await com.sauver(); } finally { await bd.fermer(); }
  })() };
}
