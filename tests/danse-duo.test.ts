/** Danser à deux, sur la vraie chaîne d'animation : les mains se touchent et les corps ne se traversent pas, quelles que soient les tailles. */
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { FreeCamera } from '../apps/client/node_modules/@babylonjs/core/Cameras/freeCamera.js';
import { NullEngine } from '../apps/client/node_modules/@babylonjs/core/Engines/nullEngine.js';
import { Matrix, Vector3 } from '../apps/client/node_modules/@babylonjs/core/Maths/math.vector.js';
import { Scene } from '../apps/client/node_modules/@babylonjs/core/scene.js';
import { rotQ } from '../apps/client/src/render/humains/math.ts';
import { GESTES_DUO, humainParDefaut, type CleDuo, type DonneesHumain, type Vec3 } from '@roader/content';
import { animerJoueurs, oublierJoueurs, PlayerView } from '../apps/client/src/render/entities/personnage.ts';

let scene: Scene, cam: FreeCamera, n = 0;
beforeAll(() => { const pub = new URL('../apps/client/public/', import.meta.url).pathname; vi.stubGlobal('fetch', async (u: string) => new Response(readFileSync(pub + u.slice(u.indexOf('models/'))))); scene = new Scene(new NullEngine()); cam = new FreeCamera('oeil', new Vector3(3, 1.6, 0), scene); }, 60000);
afterAll(() => { oublierJoueurs(scene); vi.unstubAllGlobals(); });
const corps = (taille: number, poids = 0.5, muscle = 0.5): DonneesHumain => ({ ...humainParDefaut(), taille, poids, muscle });
const COUPLES: [string, DonneesHumain, DonneesHumain][] = [['même taille', corps(1.74), corps(1.74)], ['grand et petite', corps(1.95), corps(1.55)], ['petites', corps(1.52, 0.4), corps(1.52, 0.6)], ['fortes carrures', corps(1.82, 0.95, 0.8), corps(1.78, 0.9, 0.7)]];
async function vue(d: DonneesHumain) { const v = new PlayerView({ scene, shadows: null, quality: 'moyen' } as unknown as ConstructorParameters<typeof PlayerView>[0], 'd' + n++); v.set(d, ''); return v; }
/** Souffle, coups d'œil et clignements tirés d'une suite fixe : l'essai rend toujours les mêmes mesures. */
function fixerHasard(graine: number) { let h = graine >>> 0; vi.spyOn(Math, 'random').mockImplementation(() => { h = (h + 0x6d2b79f5) >>> 0; let x = Math.imul(h ^ (h >>> 15), h | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }); }
async function danser(cle: CleDuo, a: DonneesHumain, b: DonneesHumain) {
  fixerHasard(20261229);
  const g = GESTES_DUO[cle], V = [await vue(a), await vue(b)], pas = (t: number, dt: number) => { V.forEach((v, i) => v.poser({ p: [0, 0, (i ? 1 : -1) * g.ecart / 2] as Vec3, yaw: i ? Math.PI : 0, pitch: 0, speed: 0, crouch: false, seated: false, driver: false, emote: null, ragdoll: null, holding: false, visible: true, saut: false, duo: { geste: cle, avec: V[1 - i]!.id, role: i ? 'b' : 'a', t } })); V.forEach((v, i) => v.tick(dt, { ami: V[1 - i]!.h?.anim ?? null, oeil: [3, 1.6, 0], sol: () => 0, camera: cam, soi: false, ambiance: 1, exposition: 1, module: null, siege: -1, objet: null, tenu: null })); animerJoueurs(scene, dt, cam); for (const v of V) v.apres(); };
  pas(-1, 0.016); await vi.waitFor(() => expect(V.every((v) => v.h)).toBe(true), { timeout: 50000, interval: 20 }); for (const v of V) { (v as unknown as { venue: number }).venue = 1; for (const r of ['a', 'b']) expect(await v.h!.anim.clips.emote(`${cle}_${r}`)).toBe(true); }
  const M = (i: number) => V[i]!.h!.racine.computeWorldMatrix(true) as Matrix, w = (i: number, p: ArrayLike<number>) => Vector3.TransformCoordinates(new Vector3(p[0]!, p[1]!, p[2]!), M(i)), os = (i: number, nom: string) => { const s = V[i]!.h!.sq; return w(i, s.p(s.idx[nom]!)); }, main = (i: number, c: '.L' | '.R') => w(i, V[i]!.h!.anim.creux(c).p);
  const C = V[0]!.h!.anim.clips.def.get(`e:${cle}_a`)!, D = C.d, tenue = (t: number, a: number, b: number) => (C.boucle ? [t % D, (t % D) - D, (t % D) + D] : [t]).some((s) => s > a + 0.05 && s < b - 0.05), r = { mains: 0, mains95: 0, ou: 0, torses: 9, tete: 9, dedans: 0, ouDedans: '', saut: 0, ouSaut: '' }, E: number[] = []; let av: Vector3[] | null = null; const suivis = ['wrist.L', 'wrist.R', 'lowerarm01.L', 'lowerarm01.R', 'lowerleg01.L', 'lowerleg01.R', 'head'];
  for (let k = -60, dt = 1 / 60; k < (C.boucle ? D * 1.6 : D - 0.3) * 60; k++) {
    const t = k / 60; pas(t, dt); if (t < 0.5) continue;
    for (const [m, l, a, b, dessus] of C.contacts!) { if (l[0] !== 'm' || !(b - a < 0.1 ? t >= a && t <= b : tenue(t, a, b))) continue; const c = (q: string) => (q[1] === 'd' ? '.R' : '.L') as '.L' | '.R', p = main(0, c(m)), q = main(1, c(l)), e = Vector3.Distance(p, q); E.push(e); if (e > r.mains) { r.mains = e; r.ou = t; } if (dessus && p.y > os(1, 'eye.L').y - 0.02) for (const i of [1]) { const h = os(i, 'eye.L'), P = i ? q : p; if (Math.hypot(P.x - h.x, P.z - h.z) < 0.13) r.tete = Math.min(r.tete, P.y - h.y); } }
    for (const i of [0, 1]) for (const c of ['.L', '.R'] as const) { // à quelle distance du dos, comptée vers l'extérieur ; et la main devant son propre visage
      const f = Vector3.Center(os(i, 'eye.L'), os(i, 'eye.R')), m = main(i, c), T = r as unknown as Record<string, number>; T.visage = Math.min(T.visage ?? 9, Vector3.Distance(f, m)); if (cle !== 'accolade_duo' || t < 1.5 || t > 2.55) continue; const h = V[1 - i]!.h!, o = h.sq, j = o.idx[c === '.R' ? 'spine01' : 'spine03']!, W = M(1 - i), n = Vector3.TransformNormal(new Vector3(...rotQ(o.q(j), [0, 0, -1])), W).normalize(), b = w(1 - i, o.p(j)), z = (p: Vector3) => Vector3.Dot(p.subtract(b), n), x = Vector3.Cross(n, Vector3.Up()), l = (p: Vector3) => Vector3.Dot(p.subtract(b), x);
      for (const [k, p] of [['paume', m], ['poignet', os(i, 'wrist' + c)], ['bout', os(i, 'finger3-3' + c)]] as const) { T[k + c] = z(p); T['lat ' + k + c] = l(p); } }
    if (cle === 'accolade_duo' && t > 1.5 && t < 2.55) for (const i of [0, 1]) for (const c of ['.L', '.R'] as const) { // le bras contourne le tronc : écart au tronc, vu comme une ellipse de sa vraie largeur et de sa vraie épaisseur
      const h = V[1 - i]!.h!, o = h.sq, T = r as unknown as Record<string, number>, W = M(1 - i), E = os(i, 'lowerarm01' + c), Q = os(i, 'wrist' + c), S = os(i, 'upperarm01' + c); for (const [nom, p] of [['bras', Vector3.Lerp(S, E, 0.7)], ['coude', E], ['av1', Vector3.Lerp(E, Q, 0.33)], ['av2', Vector3.Lerp(E, Q, 0.66)]] as [string, Vector3][]) { const n = Math.abs(p.y - os(1 - i, 'spine01').y) < Math.abs(p.y - os(1 - i, 'spine03').y) ? 0 : 1, j = o.idx[n ? 'spine03' : 'spine01']!, u = (d: number[]) => Vector3.TransformNormal(new Vector3(...rotQ(o.q(j), d as [number, number, number])), W), ax = u([1, 0, 0]), az = u([0, 0, 1]), k = ax.length(), b = p.subtract(w(1 - i, o.p(j)).add(az.scale(0.02))), x = Vector3.Dot(b, ax) / k / k / h.anim.flancE[n]!, z = Vector3.Dot(b, az) / k / k / (h.anim.dosE[n]! + 0.02), e = (Math.hypot(x, z) - 1) * h.anim.flancE[n]! * k, cl = 'flanc ' + nom + c; if (p.y > os(1 - i, 'upperarm01.L').y - 0.03) continue; T[cl] = Math.min(T[cl] ?? 9, e); } }
    const A = os(0, 'spine03'), B = os(1, 'spine03'); r.torses = Math.min(r.torses, Math.hypot(A.x - B.x, A.z - B.z));
    for (const i of [0, 1]) for (const c of ['.L', '.R']) for (const [n, q] of [['coude', os(i, 'lowerarm01' + c)], ['avant-bras', Vector3.Center(os(i, 'lowerarm01' + c), os(i, 'wrist' + c))], ['main', main(i, c as '.L')]] as [string, Vector3][]) { const b = os(1 - i, 'spine05'), h = os(1 - i, 'spine01'), u = h.subtract(b), k = Math.max(0, Math.min(1, Vector3.Dot(q.subtract(b), u) / u.lengthSquared())), d = 0.12 - Vector3.Distance(q, b.add(u.scale(k))); if (d > r.dedans) { r.dedans = d; r.ouDedans = `${n}${c} de ${i ? 'b' : 'a'} à ${t.toFixed(2)}`; } }
    const P = [0, 1].flatMap((i) => suivis.map((s) => os(i, s))); if (av) P.forEach((p, i) => { const d = Vector3.Distance(p, av![i]!); if (d > r.saut) { r.saut = d; r.ouSaut = `${i < suivis.length ? 'a' : 'b'} ${suivis[i % suivis.length]} à ${t.toFixed(2)}`; } }); av = P;
  }
  E.sort((x, y) => x - y); r.mains95 = E[Math.floor(E.length * 0.95)]!; for (const v of V) v.dispose(); return r;
}
/** Les deux danses que le serveur tire. Captée : ils se croisent de près, et la pirouette est vive. */
for (const [cle, titre, torses, saut] of [['danse_duo', 'composée', 0.3, 0.12], ['danse_capt', 'captée', 0.24, 0.17]] as const) for (const [nom, a, b] of COUPLES) it(`${titre} : ${nom}`, async () => {
  const r = await danser(cle, a, b); expect(r.mains95).toBeLessThan(0.03); expect(r.mains).toBeLessThan(0.06); expect(r.tete).toBeGreaterThan(0); if (cle === 'danse_capt') expect(r.dedans).toBeLessThan(0.02); expect(r.torses).toBeGreaterThan(torses); expect(r.saut).toBeLessThan(saut);
}, 90000);
/** Gestes courts : les mains se trouvent, les corps restent dehors l'un de l'autre, rien ne saute d'une image à la suivante. */
for (const cle of ['poignee_duo', 'tape_duo', 'accolade_duo'] as const) for (const [nom, a, b] of COUPLES) it(`${cle} : ${nom}`, async () => {
  const r = await danser(cle, a, b); 
  if (cle === 'accolade_duo') for (const [k, v] of Object.entries(r)) if (k.startsWith('flanc ')) expect(v, k).toBeGreaterThan(-0.01); /* le bras contourne le tronc */
  if (cle !== 'accolade_duo') { expect(r.mains).toBeLessThan(0.04); expect(r.dedans).toBeLessThan(0.02); } expect(r.torses).toBeGreaterThan(cle === 'accolade_duo' ? 0.22 : 0.4); expect(r.saut).toBeLessThan(0.17);
}, 90000);
