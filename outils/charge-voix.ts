/** Coût du relais des voix, sans réseau ni base : N joueurs, dont P qui parlent sans arrêt. Usage : tsx outils/charge-voix.ts 100 10 [groupe|disperse] [0|1 : canal, proche ou CB] */
import { CODEC, trameMontante, type CanalVoix } from '@roader/protocol';
import { initPhysics } from '@roader/physics';
import { Communication } from '../apps/server/src/communication.ts';
import { Etat } from '../apps/server/src/etat.ts';
import { Partie } from '../apps/server/src/partie.ts';
const N = Number(process.argv[2] ?? 100), Q = Number(process.argv[3] ?? 10), groupe = process.argv[4] !== 'disperse', canal = Number(process.argv[5] ?? 0) as CanalVoix;
await initPhysics();
const muet = { genre: 'pglite' as const, lire: async () => [], lot: async () => {}, fermer: async () => {} }, e = new Etat(muet), P = new Partie(e), com = new Communication(P), ids: string[] = []; let livrees = 0;
const pas = groupe ? 3 : 100, cote = Math.ceil(Math.sqrt(N));
for (let k = 0; k < N; k++) {
  const { fiche } = e.creerJoueur(); fiche.dote = true; const p: [number, number, number] = [(k % cote) * pas, 60, Math.floor(k / cote) * pas], s = P.entrer(fiche, { envoyer: () => {}, fermer: () => {} });
  com.arrivee(s, { json: () => {}, octets: () => { livrees++; } }); s.siege = null; s.walk.p = p; if (canal === 1) { const m = P.creerModule('utilitaire', fiche.id, 'v', { p, q: [0, 0, 0, 1] } as never, {}); P.activer([m]); s.siege = { module: m.e.id, seat: 0 };  } await com.demander(fiche.id, 1, { k: 'bonjour' }); ids.push(fiche.id);
}
const son = new Uint8Array(180).fill(7), d: number[] = [], TOURS = 500; com.relais.trames = com.relais.octets = 0; const reel0 = performance.now();
for (let t = 0; t < TOURS; t++) { const a = performance.now(); for (let k = 0; k < Q; k++) com.voix(ids[Math.floor(k * N / Q)]!, trameMontante(canal, CODEC.opus, t & 255, son)); d.push(performance.now() - a); if (t % 8 === 7) com.battre(); await new Promise((r) => setTimeout(r, Math.max(0, reel0 + (t + 1) * 60 - performance.now()))); }
const s = (performance.now() - reel0) / 1000; d.sort((a, b) => a - b); const moy = d.reduce((a, b) => a + b) / d.length;
console.log(JSON.stringify({ joueurs: N, parlent: Q, disposition: groupe ? 'groupe' : 'disperse', canal: canal ? 'cb' : 'proche', secondes: +s.toFixed(1), livrees_s: Math.round(livrees / s), ko_s_sortie: +(com.relais.octets / s / 1000).toFixed(1), ms_par_tour_60ms: +moy.toFixed(3), p95_ms: +d[Math.floor(d.length * 0.95)]!.toFixed(3), coeur_pourcent: +(moy / 60 * 100).toFixed(2) }));
process.exit(0);
