import { expect, test } from 'vitest';
import { NullEngine } from '../apps/client/node_modules/@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '../apps/client/node_modules/@babylonjs/core/scene.js';
import { Vector3 } from '../apps/client/node_modules/@babylonjs/core/Maths/math.vector.js';
import { Ray } from '../apps/client/node_modules/@babylonjs/core/Culling/ray.js';
import { CreateTorusKnot } from '../apps/client/node_modules/@babylonjs/core/Meshes/Builders/torusKnotBuilder.js';
import { CreateBox } from '../apps/client/node_modules/@babylonjs/core/Meshes/Builders/boxBuilder.js';
import '../apps/client/node_modules/@babylonjs/core/Culling/ray.js';
import { StandardMaterial } from '../apps/client/node_modules/@babylonjs/core/Materials/standardMaterial.js';
import { viserMaille } from '../apps/client/src/game/visee.ts';

test('la visée par paquets répond comme Babylon', () => {
  const s = new Scene(new NullEngine()); const mat = new StandardMaterial('m', s); let g = 7; const h = () => (g = (g * 16807) % 2147483647) / 2147483647;
  const formes = Array.from({ length: 8 }, (_, k) => { const m = k % 2 ? CreateBox('b' + k, { size: 1.4 }, s) : CreateTorusKnot('t' + k, { radius: 0.7, tube: 0.2, radialSegments: 96, tubularSegments: 16 }, s); m.position.set(h() * 6 - 3, h() * 6 - 3, h() * 6 - 3); m.rotation.set(h() * 6, h() * 6, h() * 6); m.scaling.set(0.5 + h(), 0.5 + h(), 0.5 + h()); m.material = mat; m.computeWorldMatrix(true); return m; });
  let touches = 0; const ecarts: string[] = [];
  for (let n = 0; n < 600; n++) {
    const o = new Vector3(h() * 12 - 6, h() * 12 - 6, h() * 12 - 6), but = formes[n % 8]!.position.add(new Vector3(h() - 0.5, h() - 0.5, h() - 0.5)), d = but.subtract(o).normalize(), L = 4 + h() * 8;
    const a = s.pickWithRay(new Ray(o, d, L)), b = viserMaille(s, new Ray(o.clone(), d.clone(), L), () => true);
    expect(!!b?.hit, 'rayon ' + n).toBe(!!a?.hit); if (!a?.hit || !b) continue; touches++;
    expect(`${n} ${b.pickedMesh!.name} ${b.distance.toFixed(3)}`).toBe(`${n} ${a.pickedMesh!.name} ${a.distance.toFixed(3)}`); expect(b.distance).toBeCloseTo(a.distance, 4); expect(Vector3.Distance(b.pickedPoint!, a.pickedPoint!)).toBeLessThan(1e-3);
    if (b.faceId !== a.faceId || Math.abs(Vector3.Dot(b.getNormal(true, false)!, a.getNormal(true, false)!)) < 0.999) ecarts.push(`${n} ${a.pickedMesh!.name} ${a.faceId}/${b.faceId} ${a.getNormal(true, false)} ${b.getNormal(true, false)} ${a.bu} ${b.bu} ${a.bv} ${b.bv}`);
  }
  expect(ecarts).toEqual([]); expect(touches).toBeGreaterThan(200);
});
