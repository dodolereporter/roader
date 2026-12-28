/** Fluidité du corps, sur la vraie chaîne : commandes à 60 pas/s, réseau à 20 envois/s, puis PlayerView et l'animateur. FLUIDE=fichier écrit le relevé complet. */
import { readFileSync, writeFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { FreeCamera } from '../apps/client/node_modules/@babylonjs/core/Cameras/freeCamera.js';
import { NullEngine } from '../apps/client/node_modules/@babylonjs/core/Engines/nullEngine.js';
import { Matrix, Vector3 } from '../apps/client/node_modules/@babylonjs/core/Maths/math.vector.js';
import { Scene } from '../apps/client/node_modules/@babylonjs/core/scene.js';
import type { Vec3 } from '@roader/content';
import { farPlay, mixPlay, Track, type OnDeck, type PlaySample } from '../apps/client/src/game/sync.ts';
import { animerJoueurs, oublierJoueurs, PlayerView } from '../apps/client/src/render/entities/personnage.ts';
import { alea, lou } from '../packages/content/src/humain.ts';

/** Commande à l'instant t : avant, côté, course, accroupi, saut, lacet. */
interface Cmd { f?: number; s?: number; run?: boolean; bas?: boolean; saut?: boolean; yaw?: number }
const marche = (a: number, b: number, o: Cmd = {}) => (t: number): Cmd => (t > a && t < b ? { f: 1, ...o } : {});
/** Hauteur du sol, pour la pente et l'escalier. */
const plat = () => 0, pente = (z: number) => Math.max(0, Math.min(5, z)) * 0.28, escalier = (z: number) => (z < 0.6 ? 0 : Math.min(9, Math.floor((z - 0.6) / 0.32) + 1) * 0.17);
export const TRAJETS: Record<string, { d: number; c: (t: number) => Cmd; sol?: (z: number) => number }> = {
  arret: { d: 6, c: () => ({}) },
  depart_marche: { d: 2.4, c: marche(0.6, 9) }, marche: { d: 4, c: marche(-1, 9) }, arret_marche: { d: 3, c: marche(-1, 1.5) },
  depart_course: { d: 2.4, c: marche(0.6, 9, { run: true }) }, course: { d: 4, c: marche(-1, 9, { run: true }) }, arret_course: { d: 3, c: marche(-1, 1.5, { run: true }) },
  marche_course_marche: { d: 5, c: (t) => ({ f: 1, run: t > 1.6 && t < 3.4 }) },
  demi_tour_course: { d: 3.4, c: (t) => ({ f: 1, run: true, yaw: t < 1.4 ? 0 : Math.min(Math.PI, (t - 1.4) * 9) }) },
  demi_tour_place: { d: 3, c: (t) => ({ yaw: Math.max(0, Math.min(Math.PI, (t - 0.6) * 6)) }) },
  va_et_vient: { d: 4, c: (t) => ({ f: Math.floor(t / 0.8) % 2 ? -1 : 1 }) }, zigzag: { d: 4, c: (t) => ({ f: 1, s: Math.floor(t / 0.7) % 2 ? -1 : 1 }) },
  cote: { d: 3.4, c: (t) => (t > 0.5 && t < 2.6 ? { s: 1 } : {}) }, recul: { d: 3.4, c: (t) => (t > 0.5 && t < 2.6 ? { f: -1 } : {}) },
  saut_place: { d: 3, c: (t) => ({ saut: t > 0.8 && t < 0.9 }) }, saut_course: { d: 3.4, c: (t) => ({ f: 1, run: true, saut: t > 1.2 && t < 1.3 }) },
  accroupi: { d: 3, c: (t) => ({ bas: t > 0.6 && t < 2 }) }, accroupi_marche: { d: 3.4, c: (t) => ({ f: t > 0.8 && t < 2.8 ? 1 : 0, bas: t > 0.4 }) },
  petits_coups: { d: 3, c: (t) => ({ f: t % 0.5 < 0.12 ? 1 : 0 }) }, pente: { d: 4, c: marche(0.3, 9), sol: pente }, escalier: { d: 3.6, c: marche(0.3, 9), sol: escalier },
};
let scene: Scene, cam: FreeCamera;
beforeAll(() => { const pub = new URL('../apps/client/public/', import.meta.url).pathname; vi.stubGlobal('fetch', async (u: string) => new Response(readFileSync(pub + u.slice(u.indexOf('models/'))))); scene = new Scene(new NullEngine()); cam = new FreeCamera('oeil', new Vector3(4, 1.6, 4), scene); }, 60000);
afterAll(() => { oublierJoueurs(scene); vi.unstubAllGlobals(); });
let n = 0; async function vue(soi: boolean) { const v = new PlayerView({ scene, shadows: null, quality: 'moyen' } as unknown as ConstructorParameters<typeof PlayerView>[0], 'f' + n++); v.set(lou(), ''); if (soi) v.incarner(); else { v.poser(pose([0, 0, 0], 0, false, false, true)); tic(v, 0.016, false, [0, 1.62, 0]); } await vi.waitFor(() => expect(v.h).toBeTruthy(), { timeout: 50000, interval: 20 }); (v as unknown as { venue: number }).venue = 1; return v; }
const pose = (p: Vec3, yaw: number, bas: boolean, air: boolean, dehors: boolean) => ({ p, yaw, pitch: 0, speed: 0, crouch: bas, seated: false, driver: false, emote: null, ragdoll: null, holding: false, visible: dehors, saut: air });
const tic = (v: PlayerView, dt: number, soi: boolean, oeil: Vec3, sol = plat as (z: number) => number) => v.tick(dt, { oeil, sol: (_x: number, _y: number, z: number) => sol(z), camera: cam, soi, ambiance: 1, exposition: 1, module: null, siege: -1, objet: null, tenu: null });
/** Marcheur : mêmes allures et même saut que packages/physics/src/walker.ts, un pas de 1/60 s. */
function physique(nom: string) {
  const T = TRAJETS[nom]!, sol = T.sol ?? plat, l: { p: Vec3; yaw: number; bas: boolean; air: boolean }[] = []; let x = 0, z = 0, y = 0, vy = 0, air = false, vu = 0, yaw = 0;
  for (let i = -90; i < (T.d + 1) * 60; i++) { const c = T.c(i / 60), q = Math.hypot(c.f ?? 0, c.s ?? 0), k = (c.bas ? 1.3 : c.run ? 5 : 2.7) / (q > 1 ? q : 1) / 60; if (i < -40 && T.sol) { l.push({ p: [0, 0, 0], yaw: 0, bas: false, air: false }); continue; } yaw = c.yaw ?? 0;
    x += ((c.f ?? 0) * Math.sin(yaw) + (c.s ?? 0) * Math.cos(yaw)) * k; z += ((c.f ?? 0) * Math.cos(yaw) - (c.s ?? 0) * Math.sin(yaw)) * k; if (c.saut && !air) { vy = 4.6; air = true; } if (air) { vy -= 13 / 60; y += vy / 60; if (y <= sol(z)) { y = sol(z); air = false; } } else y = sol(z);
    void vu; l.push({ p: [x, y, z], yaw, bas: !!c.bas, air }); }
  return l;
}
type Trace = { t: number; dt: number; p: Vec3; yaw: number; bas: boolean; air: boolean }[];
/** Ce que l'écran reçoit : soit notre propre marcheur entre deux pas, soit un autre joueur relu 20 fois par seconde avec du retard. */
function ecran(nom: string, ips: number, reseau: null | { gigue: number }): Trace {
  const P = physique(nom), h = alea(7), T = TRAJETS[nom]!, o: Trace = [], pas = (t: number) => P[Math.max(0, Math.min(P.length - 1, Math.round(t * 60) + 90))]!;
  let tr: Track<OnDeck<PlaySample>> | null = null, envoi = -1.4; const file: { a: number; t: number; v: OnDeck<PlaySample> }[] = []; if (reseau) { tr = new Track(mixPlay, farPlay); for (; envoi < T.d + 0.9; envoi += 0.05) { const s = pas(envoi); file.push({ a: envoi + 0.075 + h() * reseau.gigue, t: envoi * 1000, v: { deck: '', p: s.p, yaw: s.yaw, pitch: 0, module: '', seat: -1, flags: (s.air ? 0 : 1) | (s.bas ? 2 : 0) } }); } }
  for (let t = -1.2; t < T.d;) { const dt = (1 / ips) * (0.82 + 0.36 * h()); t += dt; if (tr) { while (file.length && file[0]!.a <= t) { const f = file.shift()!; tr.push(f.t, f.v); } const s = tr.at((t - 0.075 - 0.085 - reseau!.gigue) * 1000); if (!s) continue; o.push({ t, dt, p: s.p, yaw: s.yaw, bas: !!(s.flags & 2), air: !(s.flags & 1) }); continue; }
    const u = t * 60, i = Math.floor(u), k = u - i, a = pas(i / 60), b = pas((i + 1) / 60); o.push({ t, dt, p: [a.p[0] + (b.p[0] - a.p[0]) * k, a.p[1] + (b.p[1] - a.p[1]) * k, a.p[2] + (b.p[2] - a.p[2]) * k], yaw: a.yaw, bas: a.bas, air: a.air }); }
  return o;
}
export interface Releve { /** accélération angulaire des articulations, degrés/s² */ acc99: number; accMax: number; ou: string; /** plus grand écart de pose qu'une image n'explique pas, degrés */ saut: number; ouSaut: string; /** glissement des pointes au sol : moyenne et 95e centile, m/s */ glisse: number; glisse95: number; /** centimètres sous le sol */ dessous: number; ms: number }
const OS = /^(root|spine0[1-5]|neck0[12]|head|clavicle|upperarm01|lowerarm01|wrist|upperleg01|lowerleg01|foot)/;
async function relever(nom: string, ips: number, r: null | { gigue: number }, v: PlayerView): Promise<Releve> {
  const tr = ecran(nom, ips, r), soi = !r, h = () => v.h!, sol = TRAJETS[nom]!.sol ?? plat, A: number[] = [], G: number[] = []; let av: Float32Array | null = null, w1: Float32Array | null = null, dtA = 0, accMax = 0, ou = '', saut = 0, ouSaut = '', dessous = 0, pa: Vec3[] | null = null, ms = 0, nb = 0, oeil = 1.62;
  for (const s of tr) { oeil += ((s.bas ? 0.95 : 1.62) - oeil) * (1 - Math.exp(-s.dt * 11));
    const o: Vec3 = soi ? [s.p[0], s.p[1] + oeil, s.p[2]] : [s.p[0] + 3, s.p[1] + 1.6, s.p[2] + 3]; cam.position.set(...o); cam.getViewMatrix(true); v.poser(pose(s.p, s.yaw, s.bas, s.air, !soi)); const t0 = performance.now(); tic(v, s.dt, soi, o, sol); animerJoueurs(scene, s.dt, cam); v.apres(); ms += performance.now() - t0; nb++; if (s.t < 0) { av = null; continue; }
    const S = h().sq, L = S.local.slice(0, S.n * 4), W = h().racine.computeWorldMatrix(true) as Matrix; if (av) { const w = new Float32Array(S.n * 3); for (let i = 0; i < S.n; i++) { if (!OS.test(S.noms[i]!)) continue; const k = i * 4, a = av, d = Math.sign(a[k]! * L[k]! + a[k + 1]! * L[k + 1]! + a[k + 2]! * L[k + 2]! + a[k + 3]! * L[k + 3]!) || 1, ax = -a[k]!, ay = -a[k + 1]!, az = -a[k + 2]!, aw = a[k + 3]!, bx = L[k]! * d, by = L[k + 1]! * d, bz = L[k + 2]! * d, bw = L[k + 3]! * d; const q = [bw * ax + bx * aw + by * az - bz * ay, bw * ay - bx * az + by * aw + bz * ax, bw * az + bx * ay - by * ax + bz * aw]; for (let j = 0; j < 3; j++) w[i * 3 + j] = (q[j]! * 2 * 57.2958) / s.dt;
        if (w1) { const e = Math.hypot(w[i * 3]! - w1[i * 3]!, w[i * 3 + 1]! - w1[i * 3 + 1]!, w[i * 3 + 2]! - w1[i * 3 + 2]!), ac = e / ((s.dt + dtA) / 2); A.push(ac); if (ac > accMax) { accMax = ac; ou = `${S.noms[i]} ${s.t.toFixed(2)}`; } if (e * s.dt > saut) { saut = e * s.dt; ouSaut = `${S.noms[i]} ${s.t.toFixed(2)}`; } } } w1 = w; dtA = s.dt; } av = L;
    const p = ['.L', '.R'].map((c) => { const i = S.idx['toe2-1' + c]!, q = Vector3.TransformCoordinates(new Vector3(...S.p(i)), W); return [q.x, q.y - S.r(i)[1] * h().racine.scaling.y - sol(q.z), q.z] as Vec3; }); /* le pied d'appui est le plus lent des pieds posés */ if (pa && !s.air) { const g = p.flatMap((q, i) => { const o = pa![i]!; return q[1] < 0.012 && o[1] < 0.012 ? [Math.hypot(q[0] - o[0], q[2] - o[2]) / s.dt] : []; }); if (g.length) G.push(Math.min(...g)); } for (const q of p) dessous = Math.max(dessous, -q[1] * 100); pa = p;
  }
  A.sort((a, b) => a - b); G.sort((a, b) => a - b); const c = (l: number[], k: number) => l[Math.floor((l.length - 1) * k)] ?? 0; return { acc99: Math.round(c(A, 0.99)), accMax: Math.round(accMax), ou, saut: +saut.toFixed(1), ouSaut, glisse: +(G.reduce((a, b) => a + b, 0) / (G.length || 1)).toFixed(3), glisse95: +c(G, 0.95).toFixed(3), dessous: +dessous.toFixed(1), ms: +(ms / nb).toFixed(3) };
}
it('aucun saut de pose', async () => {
  const hasard = vi.spyOn(Math, 'random').mockImplementation(alea(3)), l: string[] = [], J: Record<string, Releve> = {};
  for (const [mode, ips, r] of [['soi', 60, null], ['soi', 25, null], ['autre', 60, { gigue: 0.01 }], ['autre', 25, { gigue: 0.01 }], ['autre150', 60, { gigue: 0.06 }]] as const) { if (ips === 25 && !process.env.FLUIDE) continue; const v = await vue(!r); for (const nom of Object.keys(TRAJETS).filter((k) => !process.env.SEUL || process.env.SEUL.split(',').includes(k))) { const q = (J[`${mode} ${ips} ${nom}`] = await relever(nom, ips, r, v)); l.push(`${mode.padEnd(8)} ${ips} ${nom.padEnd(21)} acc99 ${String(q.acc99).padStart(6)} max ${String(q.accMax).padStart(7)} (${q.ou}) saut ${q.saut}° (${q.ouSaut}) glisse ${q.glisse} p95 ${q.glisse95} sous ${q.dessous} ms ${q.ms}`); } v.dispose(); }
  hasard.mockRestore(); if (process.env.FLUIDE) { writeFileSync(process.env.FLUIDE + '.json', JSON.stringify(J)); writeFileSync(process.env.FLUIDE + '.txt', l.join('\n')); }
  // seuils : l'ancienne animation dépassait 100 000 degrés/s² et 30° par image sur presque tous les trajets
  for (const [k, q] of Object.entries(J)) { if (k.includes(' 25 ')) continue; expect(q.accMax, `${k} : accélération de ${q.ou}`).toBeLessThan(104000); expect(q.saut, `${k} : écart de pose de ${q.ouSaut}`).toBeLessThan(27); expect(q.acc99, `${k} : accélération`).toBeLessThan(27000); expect(q.glisse, `${k} : glissement`).toBeLessThan(k.includes('va_et_vient') ? 0.75 : 0.3); expect(q.dessous, `${k} : pied sous le sol`).toBeLessThan(3); }
}, 200000);
