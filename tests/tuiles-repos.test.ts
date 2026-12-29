/** Joueurs dispersés : une fois leur sol prêt, le fil à part se repose, et un départ ne coûte rien à ceux qui restent. */
import { afterAll, beforeAll, expect, test, vi } from 'vitest'; vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { actif, fabrique } from '@roader/world';
import { banc, pause, Voyageur, type Banc } from './serveur.outils.ts';
let b: Banc; beforeAll(async () => { b = await banc(2827); }, 120_000); afterAll(() => b.fermer());
const CANTONS = [[3, 0], [-3, 0], [0, 3], [0, -3], [4, 4], [-4, 4], [4, -4], [-4, -4]] as const;
test('huit joueurs dispersés et immobiles : le nombre de tuiles calculées cesse de monter', async () => {
  const P = b.serveur.partie, A = actif!, [i, j] = A.gen.coordsCanton(A.ox, A.oz), V: Voyageur[] = []; for (const _ of CANTONS) V.push(await Voyageur.arriver(b.port));
  const L = CANTONS.map(([a, c]) => { const m = A.gen.atlas.centre(i + a, j + c); return [m[0] - A.ox, m[1] - A.oz] as const; }), co = fabrique.collisions!; let n = 0; fabrique.collisions = (x, y) => { n++; return co(x, y); };
  const tenir = setInterval(() => V.forEach((v, k) => { const s = P.sessions.get(v.id), [x, z] = L[k]!; if (!s) return; s.siege = null; s.chute = null; s.walk = { p: [x, A.gen.naturel(x + A.ox, z + A.oz) + 0.1, z], vy: 0, ground: true, crouch: false, aboard: null }; }), 15);
  /** Attend trois secondes sans nouvelle tuile. */ const repos = async (ms: number) => { let der = -1, calme = 0; for (const t = Date.now(); calme < 3 && Date.now() - t < ms;) { await pause(1000); calme = n === der ? calme + 1 : 0; der = n; } return calme === 3; };
  try {
    expect(await repos(40_000), `le fil recalcule sans fin : ${n} tuiles`).toBe(true); process.stderr.write(`\n${n} tuiles calculées pour huit joueurs\n`); expect(n).toBeLessThan(300);
    // six s'en vont : ceux qui restent gardent leur sol en service, et rien n'est refait pour eux
    const sous = (k: number) => Math.floor(L[k]![0] / 256) + ',' + Math.floor(L[k]![1] / 256), avant = n; for (const v of V.slice(2)) { await v.partir(); P.congedier(v.id, 'essai'); P.sessions.delete(v.id); }
    for (let t = 0; t < 40; t++) { await pause(100); const la = P.sim.tuilesEnPlace(); expect(la.has(sous(0)) && la.has(sous(1)), 'sol toujours en service').toBe(true); } expect(n).toBe(avant);
  } finally { clearInterval(tenir); fabrique.collisions = co; }
}, 90_000);
