/** À pied, la distance suit l'heure du serveur, pas le nombre de commandes reçues. */
import { beforeAll, expect, test } from 'vitest';
import type { Cmd } from '@roader/protocol';
import { initPhysics } from '@roader/physics';
import { lieu } from '../apps/server/src/lieux.ts';
import { Etat } from '../apps/server/src/etat.ts';
import { Partie } from '../apps/server/src/partie.ts';
beforeAll(() => initPhysics());
/** `paquet(i)` : nombre de commandes reçues au pas i. Va-et-vient d'une seconde, pour rester sur l'aire ; on compte le chemin fait. */
function marcher(pas: number, paquet: (i: number) => number) {
  let t = 0; const e = new Etat({ genre: 'pglite', lire: async () => [], lot: async () => {}, fermer: async () => {} } as never), P = new Partie(e), t0 = P.t; P.reel = () => t0 + t; const { fiche } = e.creerJoueur(); fiche.dote = true; const a = lieu('depart')!, s = P.entrer(fiche, { envoyer: () => {}, fermer: () => {} }); P.mettreAPied(s, [a.x, a.y + 0.05, a.z]);
  let n = 0, long = 0, pire = 0, av = [...s.walk.p]; for (let i = 0; i < pas; i++) { t += 1000 / 60; const k = paquet(i); if (k) { const c: Cmd[] = []; for (let q = 0; q < k; q++) c.push([0, Math.floor((n + q) / 60) % 2 ? -1 : 1, 0, 0, 0, 0]); P.recevoir(s, { s: n + 1, c }); n += k; } P.pas(); long += Math.hypot(s.walk.p[0]! - av[0]!, s.walk.p[2]! - av[2]!); av = [...s.walk.p]; pire = Math.max(pire, s.file.length); }
  return { long, pire, reste: s.file.length };
}
test('deux fois plus de commandes ne font pas marcher deux fois plus vite', () => {
  const juste = marcher(600, () => 1), triche = marcher(600, () => 2); console.log('juste', juste, 'triche', triche); expect(juste.long).toBeGreaterThan(15); expect(triche.long).toBeLessThan(juste.long * 1.08);
});
test('un joueur normal rattrape une coupure de 400 ms sans rien perdre', () => {
  const juste = marcher(600, () => 1), coupe = marcher(600, (i) => i < 200 || i > 224 ? 1 : i === 224 ? 25 : 0); console.log('coupure', coupe); expect(coupe.reste).toBeLessThanOrEqual(8); expect(coupe.long).toBeGreaterThan(juste.long * 0.95);
});
test('des paquets groupés passent comme avant', () => { const juste = marcher(600, () => 1), lots = marcher(600, (i) => i % 6 === 5 ? 6 : 0); console.log('lots', lots); expect(lots.long).toBeGreaterThan(juste.long * 0.95); expect(lots.pire).toBeLessThan(14); });
test('horloge un peu rapide ou paquet d’un coup à l’arrivée : la file se vide', () => {
  const derive = marcher(6000, (i) => i % 200 ? 1 : 2), coup = marcher(2400, (i) => i ? 1 : 20); console.log('dérive', derive, 'coup', coup); expect(derive.reste).toBeLessThan(9); expect(coup.reste).toBeLessThan(9);
});
