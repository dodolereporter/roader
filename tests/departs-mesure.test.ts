/** Coût de 500 joueurs passés : tour du serveur, mémoire, accueil d'un nouveau venu, démarrage. */
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; delete process.env.RECOLTE; });
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { H_MS, type Vec3 } from '@roader/content';
import { FLATS, surfaceY } from '@roader/world';
import { PAR_SECTEUR } from '../apps/server/src/departs.ts';
import { banc, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc; beforeAll(async () => { b = await banc(2588); }, 60_000); afterAll(() => b.fermer());
const ms = async (f: () => unknown) => { const t = performance.now(); await f(); return Math.round((performance.now() - t) * 10) / 10; };
test('cinq cents joueurs passés, vingt affaires dehors et trente au dépôt chacun', async () => {
  const w = await Voyageur.arriver(b.port); await w.partir(); const accueil0 = await ms(() => w.entrer()), taille0 = JSON.stringify(w.hello).length; await w.partir(); const D = FLATS.find((f) => f.id === 'depart')!, modele = structuredClone(b.fiche(w)), P = b.serveur.partie, E = b.serveur.etat, m0 = process.memoryUsage().heapUsed;
  for (let j = 0; j < 500; j++) {
    const id = `p_essai${j}`; (E as unknown as { indexer(f: unknown): void }).indexer({ ...structuredClone(modele), id, name: `Passant ${j}`, empreinte: createHash('sha256').update(id).digest('hex'), code: 'essai' + j, vu: Date.now() - j * 1000, position: null, friends: [], bilan: undefined }); E.sale('joueurs', id); P.absents.set(id, -1e9);
    for (let k = 0; k < 20; k++) { const x = D.x - 4000 + (j % 5) * 1500 + (k * 53) % 900, z = D.z - 4000 + (Math.floor(j / 5) % 5) * 1500 + (j * 7 + k * 31) % 900; E.creerObjet('chaise', id, { at: 'monde', p: [x, surfaceY(x, z), z] as Vec3, yaw: 0 }, '#8f2d2d', 'Essai'); }
    for (let k = 0; k < 30; k++) E.creerObjet('tasse', id, { at: 'consigne', player: id }, '#8f2d2d', 'Essai');
    const c = P.creerModule('caravane', id, `Caravane ${j}`, { p: [D.x + 6000 + j * 9, 0, D.z], q: [0, 0, 0, 1] }, structuredClone([...E.modules.values()][1]!.e.parts), undefined, 'moi'); for (let k = 0; k < 8; k++) E.creerObjet('tasse', id, { at: 'module', module: c.e.id, p: [0, 0.6, 0], yaw: 0, on: null }, '#8f2d2d', 'Essai');
  }
  const ecrit = await ms(() => E.sauver()); await b.redemarrer(); const Q = b.serveur.partie, e = b.serveur.etat; let t = Date.now(); Q.rangement.maintenant = () => t; const total = e.objets.size, dehors = () => [...e.objets.values()].filter((i) => i.loc.at === 'monde' && i.owner);
  Q.departs.commencer(); let pas = 0, pire = 0, premier = 0; /* temps de calcul de ce fil : une machine chargée ne fausse pas la mesure */ const cpu = () => { const q = process.threadCpuUsage(); return (q.user + q.system) / 1000; }, tranches: [number, number][] = []; const fini = () => !(Q.departs as unknown as { cours: unknown }).cours; while (!fini()) { const d = cpu(); Q.departs.avancer(); const v = cpu() - d; tranches.push([Math.round(v * 10) / 10, pas]); pas++; pire = Math.max(pire, v); premier += v; } const reste = dehors(), par = new Map<string, number>(); for (const i of reste) if (i.loc.at === 'monde') { const k = Math.floor(i.loc.p[0] / 1000) + ',' + Math.floor(i.loc.p[2] / 1000); par.set(k, (par.get(k) ?? 0) + 1); } expect(Math.max(...par.values())).toBeLessThanOrEqual(PAR_SECTEUR); expect(e.objets.size).toBe(total);
  const suivants: number[] = []; for (let k = 0; k < 5; k++) suivants.push(await ms(() => Q.rangement.veiller())); const accueil = await ms(() => w.entrer()), taille = JSON.stringify(w.hello).length; await pause(3000); const tour = Q.mesures(), liste = await ms(() => w.faire({ k: 'dehors' })), mem = process.memoryUsage().heapUsed, suivi = JSON.stringify(e.departs).length; t += 8 * 24 * H_MS; const semaine = await ms(() => Q.rangement.veiller());
  const releve = JSON.stringify({ longues: tranches.sort((a, b) => b[0] - a[0]).slice(0, 5), pas, pire: Math.round(pire * 10) / 10, objets: total, dehorsApres: reste.length, ecritureTout: ecrit, premier, suivants, semaine, accueil0, accueil, taille0, taille, liste, tour, memoireMo: Math.round((mem - m0) / 1e6), suivi }); console.log(releve); if (process.env.MESURE) writeFileSync(process.env.MESURE, releve + '\n'); expect(pire, 'jamais plus de 10 ms dans un pas').toBeLessThan(10); expect(taille, 'accueil : les environs seulement').toBeLessThan(100_000); await w.partir(); }, 150_000);
