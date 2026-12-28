/** Modification en direct et visibilité, sans carte graphique. */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { FreeCamera } from '../apps/client/node_modules/@babylonjs/core/Cameras/freeCamera.js';
import { NullEngine } from '../apps/client/node_modules/@babylonjs/core/Engines/nullEngine.js';
import { Vector3 } from '../apps/client/node_modules/@babylonjs/core/Maths/math.vector.js';
import { Scene } from '../apps/client/node_modules/@babylonjs/core/scene.js';
import { creerHumains, type Humains, lou } from '../apps/client/src/render/humains/index.ts';

let H: Humains, cam: FreeCamera;
beforeAll(async () => {
  vi.stubGlobal('fetch', async (u: string) => new Response(readFileSync(u))); const s = new Scene(new NullEngine()); cam = new FreeCamera('c', new Vector3(0, 1, -4), s);
  H = await creerHumains(s, { url: fileURLToPath(new URL('../apps/client/public/models/humains', import.meta.url)) });
});
afterAll(() => { vi.unstubAllGlobals(); });
describe('humains en direct', () => {
  it('reste visible loin de son point de création', async () => {
    const h = await H.creer(lou()); for (const [x, y, z] of [[0, 0, 0], [40, 3, -25], [900, 120, 2000]] as const) {
      h.placer(x, y, z, 1); for (const d of [4, 40, 90]) { cam.position.set(x, y + 1, z - d); cam.setTarget(new Vector3(x, y + 1, z)); cam.getViewMatrix(true); cam.getScene().updateTransformMatrix(true); for (let i = 0; i < 3; i++) H.animer(1 / 60, cam); const l = h.maillages.filter((m) => m.isEnabled()); expect(l.length).toBeGreaterThan(0); for (const m of l) { const c = m.getBoundingInfo().boundingSphere.centerWorld; expect(Math.hypot(c.x - x, c.z - z), `${m.name} à ${d} m`).toBeLessThan(0.6); } }
    } h.dispose();
  });
  it('change de forme sur place, à l’identique d’un personnage neuf', async () => {
    const h = await H.creer(lou()), ids = h.maillages.map((m) => m.uniqueId).join(); await h.changer({ poids: 0.8, taille: 1.6, r: { nezLong: 0.7, ventre: 0.4 } }); expect(h.maillages.map((m) => m.uniqueId).join()).toBe(ids);
    const n = await H.creer(h.donnees), a = h.maillages, b = n.maillages; expect(a.length).toBe(b.length); for (const k of ['position', 'normal']) a.forEach((m, i) => { const p = m.getVerticesData(k)!, q = b[i]!.getVerticesData(k)!; expect(p.length).toBe(q.length); let e = 0; for (let j = 0; j < p.length; j++) e = Math.max(e, Math.abs(p[j]! - q[j]!)); expect(e, `${m.name} ${k}`).toBeLessThan(1e-4); }); h.dispose(); n.dispose();
  });
});
