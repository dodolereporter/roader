/** Aucun gisement derrière un obstacle : on y va à pied depuis le garage de départ ou depuis la route la plus proche, sans grand détour. */
import { expect, test, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { actif, FLATS, gisements, nearestRoad, treesIn, type Gisement } from '@roader/world';
import { solidesHabillage } from '../packages/world/src/habillage.monde.ts';

const PAS = 0.5, CORPS = 0.35;
/** Longueur du plus court chemin à pied sur une grille autour des murs, du décor solide et des troncs ; infini s'il n'y en a pas. */
function aPied(de: { x: number; z: number }, g: Gisement): number {
  const A = actif!, X = (de.x + g.x) / 2, Z = (de.z + g.z) / 2, R = Math.hypot(de.x - g.x, de.z - g.z) / 2 + 30, N = Math.ceil(2 * R / PAS), dur = new Uint8Array(N * N), S = [...A.solides(X, Z, R * 1.42)];
  const H = solidesHabillage(A.gen, X + A.ox - R, Z + A.oz - R, X + A.ox + R, Z + A.oz + R); for (let e = 0; e < H.length; e += 7) S.push({ x: H[e]! - A.ox, y: H[e + 1]!, z: H[e + 2]! - A.oz, yaw: H[e + 3]!, hx: H[e + 4]!, hy: H[e + 5]!, hz: H[e + 6]! });
  for (let i = Math.floor((X - R) / 128); i <= (X + R) / 128; i++) for (let j = Math.floor((Z - R) / 128); j <= (Z + R) / 128; j++) for (const t of treesIn(i, j)) S.push({ x: t.x, y: g.y + 1, z: t.z, yaw: 0, hx: 0.25, hy: 1, hz: 0.25 });
  const I = (x: number) => Math.round((x - X + R) / PAS), J = (z: number) => Math.round((z - Z + R) / PAS);
  for (const b of S) { if (b.y + b.hy < g.y - 1.5 || b.y - b.hy > g.y + 3) continue; const c = Math.cos(b.yaw), s = Math.sin(b.yaw), e = Math.hypot(b.hx, b.hz) + CORPS; for (let i = Math.max(0, I(b.x - e)); i <= Math.min(N - 1, I(b.x + e)); i++) for (let j = Math.max(0, J(b.z - e)); j <= Math.min(N - 1, J(b.z + e)); j++) { const dx = X - R + i * PAS - b.x, dz = Z - R + j * PAS - b.z; if (Math.abs(dx * c - dz * s) < b.hx + CORPS && Math.abs(dx * s + dz * c) < b.hz + CORPS) dur[i * N + j] = 1; } }
  // du départ, s'il tombe dans un mur, on part de la case libre la plus proche
  const o: number[] = []; let pres = 1e9; const di = I(de.x), dj = J(de.z); for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const d = Math.hypot(i - di, j - dj); if (!dur[i * N + j] && d < pres) { pres = d; o[0] = i * N + j; } }
  const D = new Float32Array(N * N).fill(-1); D[o[0]!] = 0; for (let q = 0; q < o.length; q++) { const k = o[q]!, i = k / N | 0, j = k % N; if (Math.hypot(X - R + i * PAS - g.x, Z - R + j * PAS - g.z) < 2) return D[k]!; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const a = i + u, b = j + v, w = a * N + b; if (a >= 0 && b >= 0 && a < N && b < N && !dur[w] && D[w]! < 0) { D[w] = D[k]! + PAS; o.push(w); } } }
  return Infinity;
}
test('chaque gisement s’atteint à pied, sans grand détour, depuis le garage ou depuis la route', () => {
  const G = FLATS.find((f) => f.id === 'garage')!, mauvais: string[] = []; let n = 0;
  const voir = (de: { x: number; z: number }, g: Gisement, d: string) => { n++; const vol = Math.hypot(de.x - g.x, de.z - g.z), m = aPied(de, g); if (!(m < vol * 2 + 25)) mauvais.push(`${g.id} ${g.genre} depuis ${d} : ${vol.toFixed(0)} m à vol d’oiseau, ${m === Infinity ? 'aucun chemin' : m.toFixed(0) + ' m à pied'}`); };
  const pres = gisements(G.x, G.z, 320); for (const g of pres) voir(G, g, 'le garage');
  for (const g of gisements(G.x, G.z, 2600)) { if (pres.includes(g)) continue; const r = nearestRoad(g.x, g.z, 120); if (r) voir(r.sample, g, 'la route'); }
  console.log(`ACCÈS ${n} gisements, ${mauvais.length} mal placés`); expect(n).toBeGreaterThan(5); expect(mauvais).toEqual([]);
}, 120_000);
