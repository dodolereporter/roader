/** Au serveur, un canton neuf coûte de 50 à 300 ms : il se bâtit dans le fil à part avant que quelqu'un n'y arrive, jamais dans le pas de jeu, et c'est le même canton. */
import { afterAll, beforeAll, expect, test, vi } from 'vitest'; vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { actif, fabrique, fbm } from '@roader/world';
import { collisions, decoderAtlas, MondeGen } from '@roader/world/gen';
import { banc, pause, Voyageur, type Banc } from './serveur.outils.ts';
let b: Banc; beforeAll(async () => { b = await banc(2822); }, 120_000); afterAll(() => b.fermer());
/** Temps de calcul du seul fil de jeu : une machine chargée ne le fausse pas. */
const calcul = () => { const u = (process as unknown as { threadCpuUsage(): { user: number; system: number } }).threadCpuUsage(); return (u.user + u.system) / 1000; };
/** Calcul témoin, toujours le même : la machine chargée ou lente l'allonge autant que les pas, on compare donc à lui. */
const temoin = () => { const t = calcul(); let s = 0; for (let k = 0; k < 9000; k++) s += fbm(k * 0.37, k * 0.11, 4, 7); if (!Number.isFinite(s)) throw new Error('témoin'); return calcul() - t; };
/** Autour du départ, tout est livré déjà bâti : on part de plus loin, après huit secondes d'installation qui ne comptent pas. */ const LOIN = 14000, REPOS = 8;
/** Quatre joueurs s'éloignent en croix à `v` m/s pendant `s` secondes ; rend la durée de chaque pas et les cantons bâtis sur place. */
async function croix(V: Voyageur[], v: number, s: number, tour: number) {
  const P = b.serveur.partie, A = actif!, R = A.gen.R as unknown as { canton(i: number, j: number): unknown; vu(i: number, j: number): unknown }, vrai = R.canton.bind(R), pas = P.pas.bind(P), durees: number[] = [], places: string[] = [], lieux = new Set<string>(); let dans = false; const T: number[] = [];
  R.canton = (i, j) => { if (dans && !R.vu(i, j)) places.push(`${i},${j}`); return vrai(i, j); }; const S = V.map((q) => P.sessions.get(q.id)!), D = S.map((q, k) => ({ x: q.walk.p[0], z: q.walk.p[2], a: tour + k * Math.PI / 2 })); let n = 0;
  P.pas = () => { n++; S.forEach((q, k) => { const o = D[k]!, d = LOIN + Math.max(0, n / 60 - REPOS) * v, x = o.x + Math.sin(o.a) * d, z = o.z + Math.cos(o.a) * d; q.siege = null; q.chute = null; q.walk = { p: [x, (A.gen.coordsCanton(x + A.ox, z + A.oz) as [number, number]) && R.vu(...A.gen.coordsCanton(x + A.ox, z + A.oz)) ? A.surfaceY(x, z) + 0.1 : A.gen.naturel(x + A.ox, z + A.oz) + 0.1, z], vy: 0, ground: true, crouch: false, aboard: null }; }); const compte = n > REPOS * 60; dans = compte; if (compte && n % 20 === 0) for (const q of S) lieux.add(A.gen.coordsCanton(q.walk.p[0] + A.ox, q.walk.p[2] + A.oz).join()); const t = calcul(); pas(); if (compte) durees.push(calcul() - t); dans = false; if (compte && n % 30 === 0) T.push(temoin()); };
  await pause((s + REPOS) * 1000); P.pas = pas; R.canton = vrai; durees.sort((x, y) => y - x); T.sort((x, y) => x - y); return { temoin: T[T.length >> 1]!, durees, places, n, lieux: lieux.size };
}
const haut = (r: Awaited<ReturnType<typeof croix>>) => r.durees[Math.floor(r.durees.length * 0.005)]! / r.temoin;
const dire = (quoi: string, r: Awaited<ReturnType<typeof croix>>) => process.stderr.write(`\n${quoi} : ${r.n} pas, pire ${r.durees[0]!.toFixed(1)} ms, puis ${r.durees.slice(1, 6).map((d) => d.toFixed(1)).join(', ')} ; ${r.durees.filter((d) => d > 16.7).length} pas au-delà d'un soixantième ; ${r.lieux} cantons traversés, témoin ${r.temoin.toFixed(2)} ms, au 0,5 % ${r.durees[Math.floor(r.durees.length * 0.005)]!.toFixed(1)} ms, ${r.places.length} bâtis dans le pas ${r.places.join(' ')}\n`);
test('quatre joueurs dans quatre directions : aucun canton bâti dans le pas de jeu', async () => {
  const V: Voyageur[] = []; for (let k = 0; k < 4; k++) { const v = await Voyageur.arriver(b.port); await v.faire({ k: 'descendre' }); V.push(v); } await pause(2500);
  const avance = fabrique.avance; expect(avance).not.toBeNull();
  const r = await croix(V, 110, 40, 0.4); dire('avec préparation', r); expect(r.n, 'le serveur tient sa cadence').toBeGreaterThan(48 * 60 * 0.8); expect(r.lieux, 'des cantons neufs ont été traversés').toBeGreaterThan(6); expect(r.places).toEqual([]); expect(r.durees[0]! / r.temoin, 'pire pas, en témoins').toBeLessThan(45); expect(haut(r), 'le 0,5 % le plus lent, en témoins').toBeLessThan(16);
  // la mesure voit bien le défaut qu'elle garde : sans la préparation, les cantons se rebâtissent dans le pas et le premier seuil saute
  fabrique.avance = null; try { const s = await croix(V, 110, 14, 1.2); dire('sans préparation', s); expect(s.places.length).toBeGreaterThan(0); expect(s.durees[0]! / s.temoin).toBeGreaterThan(45); } finally { fabrique.avance = avance; }
}, 170_000);
test('le canton préparé répond comme celui bâti sur place : sol, décor, collisions', async () => {
  const A = actif!, neuf = new MondeGen({ atlas: decoderAtlas(A.octets) }), [i, j] = A.gen.coordsCanton(A.ox, A.oz); let n = 0;
  for (const [a, c] of [[4, 2], [-3, 4], [5, -3]] as const) { const m = A.gen.atlas.centre(i + a, j + c), x = m[0] - A.ox, z = m[1] - A.oz; if (A.gen.atlas.rang(i + a, j + c) === 'aucun') continue; n++;
    for (let e = 0; e < 200 && !A.gen.R.vu(i + a, j + c); e++) { A.devancer([[x, z]]); await pause(100); } const vu = A.gen.R.vu(i + a, j + c)!; expect(vu, 'préparé').toBeTruthy(); const la = neuf.canton(i + a, j + c); expect(vu.routes).toEqual(la.routes); expect(vu.lieux).toEqual(la.lieux); expect(vu.carrefour).toEqual(la.carrefour); expect(A.gen.decor(i + a, j + c)).toEqual(neuf.decor(i + a, j + c));
    const p = la.pole, ti = Math.floor((p.x - A.ox) / 256), tj = Math.floor((p.z - A.oz) / 256); expect(collisions(A.gen, ti, tj, A.ox, A.oz)).toEqual(collisions(neuf, ti, tj, A.ox, A.oz)); }
  expect(n).toBeGreaterThan(0);
}, 170_000);
test('arrivé avant la fin de la préparation, ou fil perdu : le sol est bâti sur place, comme avant', () => {
  const A = actif!, avance = fabrique.avance; fabrique.avance = () => new Promise(() => {}); try { const [i, j] = A.gen.coordsCanton(A.ox, A.oz), m = A.gen.atlas.centre(i - 7, j + 6), x = m[0] - A.ox, z = m[1] - A.oz; expect(A.gen.R.vu(i - 7, j + 6)).toBeUndefined(); A.devancer([[x, z]]); const neuf = new MondeGen({ atlas: decoderAtlas(A.octets) }); expect(A.ground(x, z)).toEqual(neuf.ground(m[0], m[1])); expect(A.gen.R.vu(i - 7, j + 6)).toBeTruthy(); } finally { fabrique.avance = avance; }
}, 60_000);
