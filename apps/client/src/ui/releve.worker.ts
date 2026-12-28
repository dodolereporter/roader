/** Relevés de la carte du continent, hors du fil principal : tuiles de relief à toutes les échelles, réseau, noms, tracés exacts. */
import * as G from '@roader/world/gen';
import { fbm } from '@roader/world/noise';
import { mix, tint } from './teintes.ts';
import { lireReleves } from './releves.ts';

export const COTE_TUILE = 256, PAS0 = 14;
export type Demande = { t: 'zone'; x0: number; z0: number; nx: number; nz: number; pas: number } | { t: 'reseau' } | { t: 'tuile'; n: number; i: number; j: number } | { t: 'routes'; i: number; j: number; tout: boolean } | { /** vraie place des villes d'un pavé de 8 x 8 cantons */ t: 'villes'; i: number; j: number };
export interface Trace { classe: number; piste: boolean; /** rue, desserte, piste : de près seulement */ menue: boolean; pts: Float32Array }
/** `vrai` : au cœur du bourg, sur sa chaussée ; sinon au milieu de son canton, à un kilomètre près */
export interface Ville { x: number; z: number; nom: string; i: number; j: number; vrai?: boolean; /** la plus importante à 45 km à la ronde */ grande: boolean }
export type Reponse = { t: 'zone'; H: Float32Array } | { t: 'reseau'; /** par liaison : i, j, classe, xa, za, xb, zb */ liens: Float32Array; /** tracé simplifié de chaque liaison : points à la suite, début de chacune */ pts: Float32Array; debut: Uint32Array; /** xa, za, xb, zb, débit */ eaux: Float32Array; villes: Ville[] } | { t: 'tuile'; px: Uint8ClampedArray } | { t: 'routes'; l: Trace[] } | { t: 'villes'; /** i, j, x, z */ l: Float32Array };

let m: G.MondeGen, ox = 0, oz = 0, vus = 0;
const terrains = new Map<string, G.Terrain>(), cases = new Map<number, G.Terrain>(), W = new Float64Array(G.NB);
/** Terrain d'un point : le canton est cherché par case de 384 m, le relief naturel débordant de quelques centaines de mètres. */
function terrain(x: number, z: number): G.Terrain {
  const a = Math.floor(x / 384), b = Math.floor(z / 384), k = (a + 65536) * 131072 + b + 65536; let t = cases.get(k); if (t) return t;
  const [i, j] = m.atlas.T.canton((a + 0.5) * 384, (b + 0.5) * 384), c = i + ',' + j; t = terrains.get(c);
  if (!t) { if (terrains.size > 260) { terrains.clear(); cases.clear(); } terrains.set(c, t = new G.Terrain(m.R.H, i, j)); } cases.set(k, t); return t;
}
/** Altitude au point, ou profondeur en négatif ; `rive` : distance signée à l'eau. */
let rive = 0;
function cote(x: number, z: number) { const y = terrain(x, z).nat(x, z); rive = G.pt.eau; return rive < 0 ? Math.min(-0.5, y - G.pt.niveau) : Math.max(0.1, y); }
/** De loin : fond des vallées et ampleur des massifs, tirés de l'atlas et lissés, sans construire le détail. */
let g0 = [0, 0], gl = 0, gFond = new Float32Array(0), gBig = new Float32Array(0), grain = 8200; const SA = [0, 0, 0, 0], SB = [0, 0, 0, 0];
function preparer(x0: number, z0: number, cote: number) {
  g0 = [Math.floor(x0 / G.R) - 2, Math.floor(z0 / G.R) - 2]; gl = Math.ceil(cote / G.R) + 6; gFond = new Float32Array(gl * gl); gBig = new Float32Array(gl * gl); for (let b = 0; b < gl; b++) for (let a = 0; a < gl; a++) { const p = m.R.H.parametres(g0[0]! + a, g0[1]! + b); gFond[b * gl + a] = p[0]!; gBig[b * gl + a] = p[1]!; }
}
function large(x: number, z: number) {
  rive = m.R.H.rivage(x, z); if (rive < 0) return -2 + rive / 110; const u = x / G.R - g0[0]!, v = z / G.R - g0[1]!, i = Math.floor(u), j = Math.floor(v); G.spline(u - i, SA); G.spline(v - j, SB); let f = 0, g = 0;
  for (let q = 0; q < 4; q++) for (let p = 0; p < 4; p++) { const w = SA[p]! * SB[q]!, k = (j + q - 1) * gl + i + p - 1; f += w * gFond[k]!; g += w * gBig[k]!; }
  return Math.max(1, f + g * Math.max(0, fbm(x / grain, z / grain, 2, m.graine + 77) - 0.28) * 1.35);
}
function tuile(n: number, i: number, j: number) {
  const pas = PAS0 * 2 ** n, N = COTE_TUILE, M = N + 2, x0 = i * N * pas + ox, z0 = j * N * pas + oz; if (n > 3) { grain = n > 5 ? 15000 : 8200; preparer(x0, z0, N * pas); }
  const f = n <= 3 ? cote : large, H = new Float32Array(M * M), E = new Float32Array(M * M), px = new Uint8ClampedArray(N * N * 4);
  for (let b = 0; b < M; b++) for (let a = 0; a < M; a++) { H[b * M + a] = f(x0 + (a - 0.5) * pas, z0 + (b - 0.5) * pas); E[b * M + a] = rive; }
  // teinte du pays : une valeur tous les 16 points, interpolée
  const Q = 17, T = new Float32Array(Q * Q * 3); for (let b = 0; b < Q; b++) for (let a = 0; a < Q; a++) { m.atlas.poids(x0 + a * 16 * pas, z0 + b * 16 * pas, W); for (let k = 0; k < G.NB; k++) if (W[k]) { const c = G.FICHES[G.BIOMES[k]!].teinte; for (let e = 0; e < 3; e++) T[(b * Q + a) * 3 + e]! += W[k]! * (c[e]! * 0.55 + [242, 234, 210][e]! * 0.45); } }
  const eq = n <= 0 ? 20 : n === 1 ? 50 : n === 2 ? 100 : 0, force = 0.34 * (pas / 14) ** (n > 5 ? 0.62 : 0.72);
  for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) {
    const k = (b + 1) * M + a + 1, h = H[k]!, dx = H[k + 1]! - H[k - 1]!, dz = H[k + M]! - H[k - M]!, o = ((N - 1 - b) * N + a) * 4; let c = tint(n > 3 ? h * 0.8 : h);
    if (h >= 0) {
      const u = a / 16, v = b / 16, p = Math.floor(u), q = Math.floor(v), s = u - p, t = v - q, g = (e: number) => (T[(q * Q + p) * 3 + e]! * (1 - s) + T[(q * Q + p + 1) * 3 + e]! * s) * (1 - t) + (T[((q + 1) * Q + p) * 3 + e]! * (1 - s) + T[((q + 1) * Q + p + 1) * 3 + e]! * s) * t;
      const l = Math.max(0.72, Math.min(1.1, 1 + (dx - dz) / (2 * pas) * force)); c = mix(c, [g(0), g(1), g(2)], 0.5).map((y) => y * l);
      if (eq) { const pente = Math.sqrt(dx * dx + dz * dz) / 2, r = Math.round(h / eq) * eq, d = Math.abs(h - r) / Math.max(Math.min(0.35, pas * 0.012), pente); if (r > 0 && d < 1 && pente < eq * 0.7) c = mix(c, [128, 82, 42], (1 - d) * (r % (eq * 5) === 0 ? 0.62 : 0.3)); }
    }
    const d = Math.abs(E[k]!) / pas; if (d < 1.1) c = mix(c, [47, 116, 130], Math.min(1, 1.1 - d) * 0.85); px[o] = c[0]!; px[o + 1] = c[1]!; px[o + 2] = c[2]!; px[o + 3] = 255;
  }
  return px;
}
function reseau(bin: Uint8Array): Extract<Reponse, { t: 'reseau' }> {
  const A = m.atlas, r = lireReleves(A, bin), au = new Map<string, readonly [number, number]>(), droits: number[] = [], dep: number[] = [0], pole = (i: number, j: number, x: number, z: number) => { if (!au.has(i + ',' + j)) au.set(i + ',' + j, [x, z]); };
  if (r) for (let e = 0; e < r.pts.length; e++) r.pts[e]! -= e & 1 ? oz : ox;
  const liens: number[] = [], eaux: number[] = [], v: { x: number; z: number; nom: string; i: number; j: number; p: number }[] = [], vers = [[1, 0], [0, 1]] as const;
  for (let j = -A.h; j < A.h; j++) for (let i = -A.h; i < A.h; i++) {
    for (const d of [0, 1] as const) { const c = A.classe(i, j, d); if (!c) continue; const u = i + vers[d][0], w = j + vers[d][1], k = liens.length / 7;
      if (r) { const a = r.debut[k]!, b = r.debut[k + 1]!, p = r.pts; liens.push(i, j, c, p[a]!, p[a + 1]!, p[b - 2]!, p[b - 1]!); pole(i, j, p[a]!, p[a + 1]!); pole(u, w, p[b - 2]!, p[b - 1]!); }
      else { const a = A.centre(i, j), b = A.centre(u, w), l = [a[0] - ox, a[1] - oz, b[0] - ox, b[1] - oz] as const; liens.push(i, j, c, ...l); droits.push(...l); dep.push(droits.length); } }
    const q = A.debit(i, j), e = A.aval(i, j); if (q >= 5 && e >= 0) { const a = A.T.noeud(i, j), b = A.T.noeud(i + G.DIR8[e]![0], j + G.DIR8[e]![1]); eaux.push(a[0] - ox, a[1] - oz, b[0] - ox, b[1] - oz, q); }
    const g = A.rang(i, j); if (g !== 'bourg' && g !== 'hameau') continue; const c = A.centre(i, j), p = [A.classe(i, j, 0), A.classe(i, j, 1), A.classe(i - 1, j, 0), A.classe(i, j - 1, 1)].reduce<number>((s, y) => s + y * y, 0);
    v.push({ x: c[0] - ox, z: c[1] - oz, nom: m.R.nomPole(i, j), i, j, p: p * (0.6 + A.peuple(c[0], c[1])) + (g === 'bourg' ? 8 : 0) });
  }
  const hautes: { x: number; z: number }[] = [], villes = v.sort((a, b) => b.p - a.p).map(({ x, z, nom, i, j }) => { const vu = au.get(i + ',' + j); if (vu) [x, z] = vu; const grande = !hautes.some((g) => Math.hypot(g.x - x, g.z - z) < 45000); if (grande) hautes.push({ x, z }); return { x, z, nom, i, j, grande, vrai: !!vu }; });
  return { t: 'reseau', liens: Float32Array.from(liens), pts: r?.pts ?? Float32Array.from(droits), debut: r?.debut ?? Uint32Array.from(dep), eaux: Float32Array.from(eaux), villes };
}
/** Le bourg se tient là où sa route l'a voulu, pas au milieu de son canton : on ne le cherche que de près, un millième de seconde chacun. */
function villes(bi: number, bj: number): Float32Array { const l: number[] = []; for (let j = bj * 8; j < bj * 8 + 8; j++) for (let i = bi * 8; i < bi * 8 + 8; i++) { const g = m.atlas.rang(i, j); if (g !== 'bourg' && g !== 'hameau') continue; const p = m.R.socle(i, j).pole; l.push(i, j, p.x - ox, p.z - oz); } return Float32Array.from(l); }
/** Tracés exacts d'un pavé de 4 x 4 cantons. */
function routes(bi: number, bj: number, tout: boolean): Trace[] {
  const o = new Map<string, Trace>(), pose = (r: G.Route, menue: boolean, pas: number) => { if (o.has(r.id)) return; const p: number[] = [], n = r.samples.length; for (let k = 0; k < n; k += pas) p.push(r.samples[k]!.x - ox, r.samples[k]!.z - oz); p.push(r.samples[n - 1]!.x - ox, r.samples[n - 1]!.z - oz); o.set(r.id, { classe: r.classe ?? 1, piste: r.surface === 'gravier', menue, pts: Float32Array.from(p) }); };
  for (let j = bj * 4; j < bj * 4 + 4; j++) for (let i = bi * 4; i < bi * 4 + 4; i++) { const c = [m.atlas.classe(i, j, 0), m.atlas.classe(i, j, 1)] as const; for (const d of [0, 1] as const) if (c[d]) { const a = m.R.arete(i, j, d); if (a) pose(a.r, false, 8); } if (tout && m.atlas.rang(i, j) !== 'aucun') for (const r of m.canton(i, j).routes) if (r.rang !== 'principale') pose(r, true, 4); }
  return [...o.values()];
}
self.onmessage = (ev: MessageEvent<{ t: 'init'; octets: Uint8Array; ox: number; oz: number } | Demande>) => {
  const q = ev.data, rendre = (r: Reponse, t: Transferable[] = []) => (self as unknown as Worker).postMessage(r, t);
  if (q.t === 'init') { m = new G.MondeGen({ atlas: G.decoderAtlas(q.octets) }); ({ ox, oz } = q); return; }
  if (q.t === 'zone') { const H = new Float32Array(q.nx * q.nz); for (let k = 0; k < q.nz; k++) for (let i = 0; i < q.nx; i++) H[k * q.nx + i] = cote(q.x0 + i * q.pas + ox, q.z0 + k * q.pas + oz); rendre({ t: 'zone', H }, [H.buffer]); }
  else if (q.t === 'reseau') void fetch(new URL('./releves.bin', import.meta.url), { signal: AbortSignal.timeout(8000) }).then(async (e) => new Uint8Array(e.ok ? await e.arrayBuffer() : 0)).catch(() => new Uint8Array(0)) /* absent, coupé ou trop lent : la carte répond quand même */ .then((b) => { const r = reseau(b); rendre(r, [r.liens.buffer, r.eaux.buffer, r.pts.buffer, r.debut.buffer]); });
  else if (q.t === 'tuile') { const px = tuile(q.n, q.i, q.j); rendre({ t: 'tuile', px }, [px.buffer]); }
  else if (q.t === 'villes') { const l = villes(q.i, q.j); rendre({ t: 'villes', l }, [l.buffer]); }
  else { rendre({ t: 'routes', l: routes(q.i, q.j, q.tout) }); if (++vus % 24 === 0) m.liberer([], 0); }
};
