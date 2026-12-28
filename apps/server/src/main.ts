/** Point d'entrée : lit l'environnement, démarre, et sauvegarde avant de s'arrêter. */
import { existsSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { isAbsolute, join } from 'node:path';
import { RACINE } from './bd.ts';
import { fixerCiel } from '@roader/protocol';
import { actif } from '@roader/world';
import { fournisseursDe } from './fournisseurs.ts';
import { demarrer } from './serveur.ts';

const env = join(RACINE, '.env'); if (existsSync(env)) process.loadEnvFile(env);
const nombre = (n: string) => { const v = process.env[n]; if (!v) return undefined; const k = Number(v); if (!Number.isInteger(k) || k < 0) throw new Error(`${n} doit être un nombre entier`); return k; };
// CIEL_FIXE=15.5 : toujours 15 h 30, sans pluie ; CIEL_FIXE=22,0.8 : nuit pluvieuse ; vide : le temps suit son cours
if (process.env.CIEL_FIXE) { const [heure = NaN, pluie = 0] = process.env.CIEL_FIXE.split(',').map(Number); if (!(heure >= 0 && heure < 24 && pluie >= 0 && pluie <= 1)) throw new Error('CIEL_FIXE : heure de 0 à 24, puis pluie de 0 à 1'); fixerCiel({ heure, pluie }); }
const d = process.env.DOSSIER_DONNEES || 'data';
const c = fournisseursDe(process.env); if (c.liste.length) console.log(`Comptes : ${c.liste.map((f) => f.nom).join(', ')}`);
try {
  const s = await demarrer({ adresse: c.adresse?.origin, fournisseurs: c.liste, port: nombre('PORT'), hote: process.env.HOTE, url: process.env.DATABASE_URL || undefined, dossier: isAbsolute(d) ? d : join(RACINE, d), joueursMax: nombre('JOUEURS_MAX'), parAdresse: nombre('JOUEURS_PAR_ADRESSE'), profilsParMinute: nombre('PROFILS_PAR_MINUTE'), relais: nombre('RELAIS') });
  console.log(`ROADER, monde ${actif?.id ?? 'rives-01'} : http://localhost:${s.port} (sauvegarde ${s.genre === 'postgres' ? 'PostgreSQL' : 'PGlite, ' + d})`);
  if (!process.env.HOTE || process.env.HOTE === '0.0.0.0') for (const l of Object.values(networkInterfaces())) for (const a of l ?? []) if (a.family === 'IPv4' && !a.internal) console.log(`  sur le réseau local : http://${a.address}:${s.port}`);
  let fin = false; const arreter = () => { if (fin) return; fin = true; console.log('Sauvegarde et arrêt…'); s.fermer().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); }); };
  process.on('SIGINT', arreter); process.on('SIGTERM', arreter);
} catch (e) { console.error('Démarrage impossible :', (e as Error).message); process.exit(1); }
