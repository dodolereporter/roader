/** Un véhicule refait en roulant ne doit jamais se montrer avant ses pièces : il en manquait jusqu'à 26 pendant deux secondes. */
import '../apps/client/node_modules/@babylonjs/core/Shaders/pbr.fragment.js';
import '../apps/client/node_modules/@babylonjs/core/Shaders/pbr.vertex.js';
import { NullEngine } from '../apps/client/node_modules/@babylonjs/core/Engines/nullEngine.js';
import { FreeCamera } from '../apps/client/node_modules/@babylonjs/core/Cameras/freeCamera.js';
import { PBRMaterial } from '../apps/client/node_modules/@babylonjs/core/Materials/PBR/pbrMaterial.js';
import { CreateBox } from '../apps/client/node_modules/@babylonjs/core/Meshes/Builders/boxBuilder.js';
import { Vector3 } from '../apps/client/node_modules/@babylonjs/core/Maths/math.vector.js';
import { Scene } from '../apps/client/node_modules/@babylonjs/core/scene.js';
import { afterEach, expect, test, vi } from 'vitest';
import { ModuleView } from '../apps/client/src/render/entities/vehicule.ts';
import { Nuanceurs } from '../apps/client/src/render/nuanceurs.ts';

afterEach(() => { vi.restoreAllMocks(); });
type Attente = Generator<void, void>;
/** L'attente du jeu, avec de fausses pièces ; `pret` reçoit le passage de dessin interrogé. */
function attente(pret: (passage: number) => boolean, presse = false) {
  let t = 0; vi.spyOn(performance, 'now').mockImplementation(() => t); const vus: number[] = [], e = { currentRenderPassId: 7 };
  const s = { getEngine: () => e, activeCamera: { renderPassId: 3 }, textures: [{ isRenderTarget: true, name: 'retro-C-proche', renderPassId: 9 }] };
  const m = { name: 'caisse', isDisposed: () => false, isReady: () => { vus.push(e.currentRenderPassId); return pret(e.currentRenderPassId); } }, ancien = { ...m, subMeshes: [{ _getDrawWrapper: (k: number) => k === 9 ? { effect: {} } : undefined }] };
  const g = (ModuleView.prototype as unknown as { attendre(n: unknown[], a: unknown[]): Attente }).attendre.call({ c: { scene: s, mats: { envoi: 0 } }, presse } as never, [m], [ancien]);
  return { vus, e, image: (ms = 16) => { t += ms; return g.next().done === true; } };
}
test('la version refaite attend ses pièces, même bien après 90 images', () => {
  let ok = false; const a = attente(() => ok); for (let i = 0; i < 300; i++) expect(a.image()).toBe(false);
  ok = true; expect(a.image()).toBe(true); expect(a.e.currentRenderPassId).toBe(7);
});
test('elle interroge la vue du joueur, puis les rétroviseurs où l’ancienne se voyait', () => {
  const a = attente(() => true); expect(a.image()).toBe(true); expect(a.vus).toEqual([3, 9]);
});
test('un rétroviseur en retard ne la retient qu’un instant, une pièce jamais prête douze secondes', () => {
  const a = attente((k) => k === 3); let n = 0; while (!a.image(100)) n++; expect(n).toBeLessThan(20);
  const b = attente(() => false); n = 0; while (!b.image(100)) n++; expect(n).toBeGreaterThan(100); expect(n).toBeLessThan(130);
});
test('derrière l’écran de chargement, rien n’attend', () => { expect(attente(() => false, true).image()).toBe(true); });

test('le véhicule passe devant le décor, sans allonger la part de l’image', () => {
  const E = new NullEngine(), S = new Scene(E); new FreeCamera('oeil', Vector3.Zero(), S); const N = new Nuanceurs(E); N.ouvert = N.actif = true;
  let t = 0; vi.spyOn(performance, 'now').mockImplementation(() => t += 0.5); // chaque préparation « dure » une demi-milliseconde
  const mat = new PBRMaterial('m', S), boite = (n: string) => { const m = CreateBox(n, {}, S); m.material = mat; return m; }, decor = Array.from({ length: 60 }, (_, i) => boite('decor' + i)), auto = Array.from({ length: 8 }, (_, i) => boite('auto' + i));
  N.premier = (m) => (m as { name: string }).name.startsWith('auto'); let images = 0; const reste = (l: typeof auto) => { for (const m of l) m.isReady(true); return l.filter((m) => !m.subMeshes[0]!.effect).length; }, passe = () => (N as unknown as { passe: number }).passe; let pire = 0;
  // le décor se présente toujours le premier, comme dans le dessin
  for (; images < 40; images++) { N.image(); reste(decor); const a = reste(auto); pire = Math.max(pire, passe()); if (!a) break; }
  expect(reste(decor), 'le décor attend encore').toBeGreaterThan(0); expect(images).toBeLessThan(12); expect(pire).toBeLessThan(4.5);
  N.dispose(); S.dispose(); E.dispose();
});
