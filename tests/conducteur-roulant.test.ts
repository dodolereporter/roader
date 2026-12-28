/** En roulant, notre corps reste dans son siège et nos mains au volant, à toute vitesse et à toute cadence d'image. */
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { FreeCamera } from '../apps/client/node_modules/@babylonjs/core/Cameras/freeCamera.js';
import { NullEngine } from '../apps/client/node_modules/@babylonjs/core/Engines/nullEngine.js';
import { Quaternion, Vector3 } from '../apps/client/node_modules/@babylonjs/core/Maths/math.vector.js';
import { TransformNode } from '../apps/client/node_modules/@babylonjs/core/Meshes/transformNode.js';
import { Scene } from '../apps/client/node_modules/@babylonjs/core/scene.js';
import { CATALOGUE, layoutOf, MODELES, specModele, type CleModele, type Pose, type Vec3 } from '@roader/content';
import { Rig } from '../apps/client/src/game/camera.ts';
import { animerJoueurs, oublierJoueurs, PlayerView } from '../apps/client/src/render/entities/personnage.ts';
import type { ModuleView } from '../apps/client/src/render/entities/vehicule.ts';
import { lou } from '../packages/content/src/humain.ts';

let scene: Scene, cam: FreeCamera, v: PlayerView, m: ModuleView, roue: TransformNode, col: TransformNode, lay = layoutOf(specModele('mini'));
/** Vraies cotes : siège, volant et son inclinaison. */
function monter(k: CleModele) { const spec = specModele(k), M = MODELES[k] as unknown as { volant: Vec3; inclinaison: number }; lay = layoutOf(spec); col.position.set(...M.volant); col.rotation.x = M.inclinaison; Object.assign(m, { lay, ent: { id: 'm', spec } }); m.axe.set(0, -Math.sin(M.inclinaison), Math.cos(M.inclinaison)); }
beforeAll(async () => {
  const pub = new URL('../apps/client/public/', import.meta.url).pathname; vi.stubGlobal('fetch', async (u: string) => new Response(readFileSync(pub + u.slice(u.indexOf('models/')))));
  scene = new Scene(new NullEngine()); cam = new FreeCamera('oeil', new Vector3(0, 0, 0), scene); cam.rotationQuaternion = Quaternion.Identity();
  const root = new TransformNode('module', scene); col = new TransformNode('colonne', scene); root.rotationQuaternion = Quaternion.Identity(); col.parent = root; roue = new TransformNode('volant', scene); roue.parent = col;
  m = { root, lay, volant: roue, axe: new Vector3(), motion: { speed: 0, steer: 0 }, appuis: [0, 0, 0], } as unknown as ModuleView; monter('mini');
  v = new PlayerView({ scene, shadows: null, quality: 'moyen' } as unknown as ConstructorParameters<typeof PlayerView>[0], 'moi'); v.set(lou(), ''); v.incarner(); await vi.waitFor(() => expect(v.h).toBeTruthy(), { timeout: 50000, interval: 20 }); (v as unknown as { venue: number }).venue = 1;
}, 60000);
afterAll(() => { v.dispose(); oublierJoueurs(scene); vi.unstubAllGlobals(); });

/** Roule deux secondes en virage sur des cahots, puis rend les écarts relevés image par image. */
function rouler(kmh: number, ips: number, place: number, coup = 0.12) {
  const rig = new Rig(), S = lay.seats[place]!, oeil: Vec3 = [S.x, S.y + 0.66, S.z + 0.06], bas: Vector3[] = [], mains: number[] = []; let x = 40_000, z = -25_000, cap = 0.4, t = 0;
  for (let i = 0; i < ips * 3; i++) {
    const dt = (1 / ips) * (i % 7 === 3 ? 1.6 : 1), braque = Math.sin(t * 1.3) * coup; t += dt; cap += braque * dt; x += Math.sin(cap) * (kmh / 3.6) * dt; z += Math.cos(cap) * (kmh / 3.6) * dt;
    const q = Quaternion.RotationYawPitchRoll(cap, Math.sin(t * 9) * 0.03, Math.sin(t * 7) * 0.03), p: Pose = { p: [x, 12 + Math.sin(t * 11) * 0.05, z], q: [q.x, q.y, q.z, q.w] }; m.root.position.set(...p.p); m.root.rotationQuaternion!.copyFrom(q); m.motion.speed = kmh / 3.6; m.motion.steer = braque; roue.rotation.z = -braque * 4.3;
    rig.apply(cam, rig.seat(dt, 'm/' + place, p, oeil, S.yaw, true), 72, dt); const g = cam.globalPosition; // ce que lit la scène au moment de placer les corps
    v.poser({ p: [g.x, g.y, g.z], yaw: cap, pitch: 0, speed: 0, crouch: false, seated: true, driver: place === 0, emote: null, ragdoll: null, holding: false, visible: false });
    v.tick(dt, { oeil: [g.x, g.y, g.z], camera: cam, soi: true, ambiance: 1, exposition: 1, module: m, siege: place, objet: null, tenu: null }); animerJoueurs(scene, dt, cam); v.apres(); cam.getViewMatrix(true); if (t < 1.6) continue;
    const h = v.h!, W = h.racine.computeWorldMatrix(true), I = m.root.computeWorldMatrix(true).clone().invert(), b = h.sq.pos; bas.push(Vector3.TransformCoordinates(Vector3.TransformCoordinates(new Vector3(b[0]!, b[1]!, b[2]!), W), I));
    const w = h.etat.volant; if (w) for (const c of ['g', 'd'] as const) { const k = h.prise(c).position, d = [k.x - w.centre[0], k.y - w.centre[1], k.z - w.centre[2]] as Vec3, a = d[0] * w.axe[0] + d[1] * w.axe[1] + d[2] * w.axe[2], r = Math.sqrt(Math.max(0, Math.hypot(...d) ** 2 - a * a)); mains.push(Math.hypot(a, r - w.rayon) * h.racine.scaling.x); }
  }
  const e = (['x', 'y', 'z'] as const).map((k) => Math.max(...bas.map((q) => q[k])) - Math.min(...bas.map((q) => q[k]))), s = Math.max(...bas.map((q) => Math.hypot(q.x - S.x, q.z - S.z))); return { bouge: Math.max(...e), siege: s, main: Math.max(0, ...mains), n: mains.length };
}
for (const kmh of [0, 20, 60, 100, 130]) for (const ips of [60, 20]) it(`conducteur à ${kmh} km/h, ${ips} images par seconde`, () => { const r = rouler(kmh, ips, 0); expect(r.bouge, 'bassin qui bouge dans le siège').toBeLessThan(0.06); expect(r.siege, 'bassin loin du siège').toBeLessThan(0.3); expect(r.n).toBeGreaterThan(10); expect(r.main, 'main loin de la jante').toBeLessThan(0.1); });
for (const ips of [60, 20]) it(`passager à 100 km/h, ${ips} images par seconde`, () => { const r = rouler(100, ips, 1); expect(r.bouge).toBeLessThan(0.06); expect(r.siege).toBeLessThan(0.3); });
for (const k of ['mini', 'pickup', 'camion', 'sport', 'bus'] as const) it(`mains sur la jante : ${k}`, () => { monter(k); for (const c of [0.05, 0.5]) { const r = rouler(50, 60, 0, c); console.log(k, c, JSON.stringify(r)); expect(r.main).toBeLessThan(c > 0.1 ? 0.14 : 0.06); } });
it('mains sur la jante de chaque volant du catalogue', () => {
  const l = Object.entries(CATALOGUE).flatMap(([k, d]) => { const q = (d as { monte?: { poste: string; rayon?: number } }).monte; return q?.poste === 'volant' ? [[k, q.rayon!] as const] : []; }); expect(l.length).toBeGreaterThanOrEqual(10);
  for (const k of ['mini', 'camion'] as const) { monter(k); for (const [n, r] of l) { Object.assign(m, { rayonVolant: r }); const e = rouler(50, 30, 0, 0.05); expect(e.n, n).toBeGreaterThan(10); expect(e.main, `${n} sur ${k}`).toBeLessThan(0.08); } } Object.assign(m, { rayonVolant: undefined });
}, 60000);
