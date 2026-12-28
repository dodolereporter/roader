/** Test de charge du serveur, sans réseau ni base : N joueurs qui roulent, chacun avec N_MODULES modules. Usage : tsx outils/charge.ts 24 2 [groupe|disperse] */
import { defaultSpec, layoutOf, type ModuleKind } from '@roader/content';
import { ROADS } from '@roader/world';
import { alongRoad, initPhysics } from '@roader/physics';
import { Etat } from '../apps/server/src/etat.ts';
import { Partie } from '../apps/server/src/partie.ts';
const N = Number(process.argv[2] ?? 24), M = Number(process.argv[3] ?? 2), groupe = process.argv[4] === 'groupe';
await initPhysics();
const muet = { genre: 'pglite' as const, lire: async () => [], lot: async () => {}, fermer: async () => {} }, e = new Etat(muet), P = new Partie(e), kinds = (['utilitaire', 'caravane', 'plateau', 'cuisine', 'atelier', 'terrasse'] as ModuleKind[]).slice(0, M);
const r = ROADS[0]!, long = r.samples.length * 2, debut = 300, esp = groupe ? M * 6 + 8 : (long - 900) / N; let octets = 0, envois = 0; const nourrir: (() => void)[] = [];
for (let k = 0; k < N; k++) {
  const { fiche } = e.creerJoueur(); fiche.dote = true; const poses = alongRoad(r, debut + k * esp, 1, kinds.map((q) => layoutOf(defaultSpec(q)))), mods = kinds.map((q, i) => P.creerModule(q, fiche.id, q, poses[i]!, {})); mods.forEach((m, i) => { if (i) m.e.tow = mods[i - 1]!.e.id; });
  const s = P.entrer(fiche, { envoyer: (...a: unknown[]) => { if (a[0] === 'snap') { octets += JSON.stringify(a).length; envois++; } }, fermer: () => {} }); s.siege = { module: mods[0]!.e.id, seat: 0 }; for (const m of mods) P.sim.freeze(P.corps(m.e.id)!, false);
  let n = 1; nourrir.push(() => P.recevoir(s, { s: n++, c: [[0, 0.7, 0, 0, 0, 0]] }));
}
const d: number[] = [], c0 = performance.now(); octets = envois = 0;
for (let i = 0; i < 420 && (i < 120 || performance.now() - c0 < 40000); i++) { for (const f of nourrir) f(); const t = performance.now(); P.pas(); if (i >= 60) d.push(performance.now() - t); }
const pas = d.length + 60, bougent = [...P.sim.mods.values()].filter((m) => !m.tow && P.vitesse(m.id) > 1).length; d.sort((a, b) => a - b);
console.log(JSON.stringify({ joueurs: N, modules: P.sim.mods.size, bougent, moyenne_ms: +(d.reduce((a, b) => a + b) / d.length).toFixed(2), p95_ms: +d[Math.floor(d.length * 0.95)]!.toFixed(2), ram_mo: Math.round(process.memoryUsage().rss / 1e6), snaps: envois, ko_s_joueur: +(octets / N / (pas / 60) / 1000).toFixed(1) }));
process.exit(0);
