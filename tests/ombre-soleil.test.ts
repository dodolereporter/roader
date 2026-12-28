import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import '../apps/client/node_modules/@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent.js';
import { FreeCamera } from '../apps/client/node_modules/@babylonjs/core/Cameras/freeCamera.js';
import { NullEngine } from '../apps/client/node_modules/@babylonjs/core/Engines/nullEngine.js';
import { DirectionalLight } from '../apps/client/node_modules/@babylonjs/core/Lights/directionalLight.js';
import { CascadedShadowGenerator } from '../apps/client/node_modules/@babylonjs/core/Lights/Shadows/cascadedShadowGenerator.js';
import { Vector3 } from '../apps/client/node_modules/@babylonjs/core/Maths/math.vector.js';
import { Scene } from '../apps/client/node_modules/@babylonjs/core/scene.js';
import { calerOmbres, placeDans } from '../apps/client/src/render/world/calage.ts';
import { sunAt } from '../apps/client/src/render/world/sky.ts';
import { DAY_MS } from '../packages/protocol/src/index.ts';

const MS = 1000 / 60;
/** Le soleil avance à sa vraie vitesse : plus grand glissement, d'une image à l'autre, d'un point du monde voisin de l'œil entre deux points d'ombre. */
function glissement(heure: number, x: number, z: number, vitesse: number, cale: boolean, images = 240) {
  const e = new NullEngine({ renderWidth: 1280, renderHeight: 720, textureSize: 512, deterministicLockstep: false, lockstepMaxSteps: 1, useHighPrecisionMatrix: true } as never); (e as unknown as { _features: { supportCSM: boolean } })._features.supportCSM = true; (e as unknown as { createDepthStencilTexture(): object }).createDepthStencilTexture = () => ({ dispose() {} }); // pas de carte graphique ici
  const s = new Scene(e), cam = new FreeCamera('c', new Vector3(x, 100, z), s), l = new DirectionalLight('soleil', new Vector3(0, -1, 0), s); cam.minZ = 0.05; cam.maxZ = 5000; cam.fov = 1.25;
  const g = new CascadedShadowGenerator(2048, l, false, cam); g.numCascades = 4; g.lambda = 0.94; g.stabilizeCascades = true; g.shadowMaxZ = 200; if (cale) expect(calerOmbres(g, () => cam.globalPosition)).toBe(true);
  const b = g as unknown as { _splitFrustum(): void; _computeMatrices(): void }, avant: number[][] = []; let pire = 0;
  for (let i = 0; i < images; i++) {
    const [a, h, c] = sunAt((heure + (i * MS / DAY_MS) * 24) % 24); l.direction.set(-a, -h, -c); cam.position.set(x, 100, z + i * vitesse / 60); cam.computeWorldMatrix(); cam.getViewMatrix(); cam.getProjectionMatrix(true); b._splitFrustum(); b._computeMatrices();
    // un même point du monde, à deux mètres de l'œil, vu dans les cartes de cette image et de la précédente
    const P = { x: x + 1, y: 99, z: cam.position.z + 2 }; for (let k = 0; k < 4; k++) { const m = Array.from(g.getCascadeTransformMatrix(k)!.m); if (i) for (let q = 0; q < 2; q++) { const d = placeDans(m, P, q, 2048) - placeDans(avant[k]!, P, q, 2048); pire = Math.max(pire, Math.abs(d - Math.round(d))); } avant[k] = m; }
  }
  s.dispose(); e.dispose(); return pire;
}
test('sans calage près de l’œil, la grille des ombres saute à chaque image', () => { expect(glissement(12, 35000, 35000, 0, false)).toBeGreaterThan(0.2); });
for (const h of [7, 12, 15.5, 19.5]) for (const [lieu, x, z] of [['garage', -1551, -1814], ['50 km', 35000, 35000]] as const)
  test(`${h} h, ${lieu} : le soleil avance, les ombres ne sautent pas, à l'arrêt ni en roulant`, () => { expect(glissement(h, x, z, 0, true)).toBeLessThan(0.05); expect(glissement(h, x, z, 12, true)).toBeLessThan(0.05); });
test('le monde pose bien ce calage sur ses ombres', () => { expect(readFileSync(new URL('../apps/client/src/render/world/index.ts', import.meta.url), 'utf8')).toMatch(/calerOmbres\(g, \(\) => scene\.activeCamera\?\.globalPosition\)/); });
