/** Tunnels jugés par la physique du jeu, pas par l'image : ni trou dans le sol autour des têtes et au-dessus des galeries, ni paroi qu'on traverse à pied ou au volant. */
import { beforeAll, expect, it, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { defaultSpec, layoutOf, newParts, type Vec3 } from '@roader/content';
import { initPhysics, Sim, WalkerCtl, yawQuat, type WalkState } from '@roader/physics';
import { actif } from '@roader/world';
import { demarrerContinent } from '../packages/world/src/continent-actif.ts';
import { galeries, percee, type Echantillon, type Galerie, type MondeGen } from '../packages/world/src/gen/index.ts';

interface Tete { g: Galerie; q: Echantillon; sens: 1 | -1; nom: string; half: number }
let m: MondeGen, ox = 0, oz = 0; const T: Tete[] = []; const RIEN = () => ({ throttle: 0, brake: 0, steer: 0, hand: false });
/** Les plus proches du départ, puis d'autres au loin ; dont deux où une voie longe la galerie (belvédère et 107,-56), là où le versant s'ouvrait. */
beforeAll(async () => { await demarrerContinent(); await initPhysics(); m = actif!.gen as MondeGen; ox = actif!.ox; oz = actif!.oz; const vus = new Set<string>();
  for (const [i, j] of [[103, -56], [102, -56], [104, -57], [107, -56], [101, -53]] as const) { const c = m.canton(i, j); for (const r of m.routesDans(c.T.bb[0]!, c.T.bb[1]!, c.T.bb[2]!, c.T.bb[3]!)) for (const g of galeries(r)) for (const [k, sens] of [[g.de, 1], [g.a, -1]] as const) { const q = r.samples[k]!, nom = `${r.id} en ${Math.round(q.x - ox)}, ${Math.round(q.z - oz)}`; if (vus.has(nom) || k < 14 || k > r.samples.length - 15) continue; vus.add(nom); T.push({ g, q, sens, nom, half: r.half }); } } }, 60_000);
const vers = (t: Tete, o: number, d: number) => { const tx = t.q.tx * t.sens, tz = t.q.tz * t.sens; return [t.q.x - ox + o * tz + d * tx, t.q.z - oz - o * tx + d * tz] as const; };
const sim = (x: number, z: number) => { const s = new Sim(); while (!s.focus([[x, z]], 110, 99)); s.step(RIEN); return s; };

/** Hauteur de la route du tunnel au plus près d'un point : une galerie en pente descend sans qu'on soit tombé. */
const pres = (t: Tete, p: Vec3) => { let d = 1e9, y = 0; for (const q of t.g.route.samples) { const e = (q.x - ox - p[0]) ** 2 + (q.z - oz - p[2]) ** 2; if (e < d) { d = e; y = q.y; } } return y; };

it('assez de têtes', () => { console.log(T.length, 'têtes'); expect(T.length).toBeGreaterThan(9); });
it('une maille se retire entre le devant et le dessus d’une tête, jamais le long d’une galerie', () => {
  for (const [a, b, c, o] of [[1, 2, 2, true], [2, 1, 0, true], [0, 2, 1, true], [2, 2, 2, false], [1, 1, 0, false], [0, 2, 2, false], [3, 2, 2, false], [1, 2, 3, false]] as const) expect(percee(a, b, c), `${a} ${b} ${c}`).toBe(o);
});
it('lâchée tous les 25 cm, une boule de la taille d’un joueur ne passe jamais sous le relief', () => {
  const fautes: string[] = []; let n = 0; for (const t of T) { const s = sim(t.q.x - ox, t.q.z - oz), R = 40, L = R * 8 + 1, vide = new Uint8Array(L * L); for (let i = 0; i < L; i++) for (let j = 0; j < L; j++) { const x = t.q.x - ox + (i / 4 - R), z = t.q.z - oz + (j / 4 - R), y = actif!.surfaceY(x, z) + 2; n++; if (!s.rayon([x, y, z], [0, -1, 0], 90) && !s.rayon([x, y, z], [0, 1, 0], 60)) vide[j * L + i] = 1; }
    // un trou où la boule passe : neuf points voisins sans rien dessous
    let trous = 0, ou = ''; for (let i = 1; i < L - 1; i++) for (let j = 1; j < L - 1; j++) { let k = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) k += vide[(j + b) * L + i + a]!; if (k === 9) { trous++; ou ||= `${(i / 4 - R).toFixed(1)}, ${(j / 4 - R).toFixed(1)}`; } } if (trous) fautes.push(`${t.nom} : ${trous} points, le premier à ${ou}`); }
  console.log('points', n); expect(fautes).toEqual([]);
}, 90_000);
it('le long des galeries, le versant est entier', () => {
  const fautes = new Map<string, number>(); for (const g of new Set(T.map((t) => t.g))) { const S = g.route.samples, W = g.route.half + 13; let s: Sim | null = null, cx = 1e9, cz = 0; for (let k = g.de; k <= g.a; k++) { const q = S[k]!; if (Math.hypot(q.x - cx, q.z - cz) > 60) { cx = q.x; cz = q.z; s = sim(cx - ox, cz - oz); }
    for (let o = -W; o <= W; o += 0.5) { const x = q.x - ox + q.tz * o, z = q.z - oz - q.tx * o, y = actif!.surfaceY(x, z) + 2; if (!s!.rayon([x, y, z], [0, -1, 0], 90) && !s!.rayon([x, y, z], [0, 1, 0], 60)) fautes.set(g.route.id, (fautes.get(g.route.id) ?? 0) + 1); } } }
  expect([...fautes]).toEqual([]);
}, 90_000);
it('en courant et en sautant contre chaque tête, on ne tombe jamais sous la carte', () => {
  const fautes: string[] = []; let n = 0; for (const t of T) { const s = sim(t.q.x - ox, t.q.z - oz), w = new WalkerCtl(s), tx = t.q.tx * t.sens, tz = t.q.tz * t.sens; let bas = 0;
    for (let o = -t.half - 9; o <= t.half + 9; o += 1) for (const [d, u] of [[-7, 1], [7, -1]] as const) for (const biais of [-0.7, 0, 0.7]) { const [x, z] = vers(t, o, d), y = actif!.surfaceY(x, z) + 2.2, h = s.rayon([x, y, z], [0, -1, 0], 8); if (!h) continue; n++; const p: WalkState = { p: [x, y - h.t + 0.05, z], vy: 0, ground: true, crouch: false, aboard: null }, cap = Math.atan2(tx * u, tz * u) + biais;
      for (let k = 0; k < 220; k++) { w.step(p, { fwd: 1, side: 0, run: true, jump: k % 30 === 5, crouch: false, yaw: cap + (k > 130 ? Math.sin(k / 20) : 0) }, [], () => undefined, () => []); if (p.p[1] < t.q.y - 12 && p.p[1] < actif!.surfaceY(p.p[0], p.p[2]) - 4) { bas++; break; } } } if (bas) fautes.push(`${t.nom} : ${bas} chutes`); w.free(); }
  console.log('courses', n); expect(n).toBeGreaterThan(800); expect(fautes).toEqual([]);
}, 120_000);
it('au volant, à 5 et 90 km/h : ni la façade ni les murs ne se traversent', () => {
  const fautes: string[] = [], sp = defaultSpec('utilitaire'), nez = layoutOf(sp).hull.reduce((a, h) => Math.max(a, h.c[2] + h.h[2]), 0); let n = 0;
  for (const t of T) { const tx = t.q.tx * t.sens, tz = t.q.tz * t.sens; for (const kmh of [5, 90]) for (const c of [1, -1]) for (const cas of ['façade', 'mur'] as const) {
    // façade : droit sur la maçonnerie, à côté de l'ouverture ; mur : de biais, depuis l'intérieur
    const v = kmh / 3.6, d0 = cas === 'façade' ? -1.3 - nez - (kmh > 50 ? 3 : 0.8) : 9, [x, z] = vers(t, cas === 'façade' ? c * (t.half + 2.9) : 0, d0), cap = Math.atan2(tx, tz) + (cas === 'mur' ? c * 0.6 : 0), s = sim(x, z), r = t.g.route.samples[t.g.route.samples.indexOf(t.q) + t.sens * 4]!, y0 = cas === 'mur' ? r.y : Math.max(t.q.y - 0.3, actif!.surfaceY(x, z)), m0 = s.add('v', 'a', sp, { p: [x, y0 + 0.15, z] as Vec3, q: yawQuat(cap) }, newParts('utilitaire')); n++;
    m0.body.setLinvel({ x: Math.sin(cap) * v, y: 0, z: Math.cos(cap) * v }, true); let pire = ''; for (let k = 0; k < (kmh > 50 ? 150 : 260); k++) { s.step(() => ({ throttle: 0.6, brake: 0, steer: 0, hand: false })); const p = s.pose(m0).p, dx = p[0] + ox - t.q.x, dz = p[2] + oz - t.q.z, o = dx * tz - dz * tx, d = dx * tx + dz * tz; if (p[1] < actif!.surfaceY(p[0], p[2]) - 3 && p[1] < pres(t, p) - 2) pire = 'tombé sous la carte'; else if (d > 1.5 && d < 7 && Math.abs(o) > t.half + 1.5 && p[1] < t.q.y + 3) pire = `au travers, à ${o.toFixed(1)} m de l'axe`; if (pire) break; }
    if (pire) fautes.push(`${t.nom}, ${cas} ${c > 0 ? 'droite' : 'gauche'} à ${kmh} km/h : ${pire}`); } }
  console.log('chocs', n); expect(fautes).toEqual([]);
}, 120_000);
