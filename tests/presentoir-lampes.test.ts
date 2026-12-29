/** Un modèle isolé change de lampes : tant que son nouveau programme compile, l'ancien ne doit plus servir, ses blocs de lampes ne vont plus. Sans carte graphique. */
import { expect, it, vi } from 'vitest';
import { FreeCamera } from '../apps/client/node_modules/@babylonjs/core/Cameras/freeCamera.js';
import { NullEngine } from '../apps/client/node_modules/@babylonjs/core/Engines/nullEngine.js';
import { DirectionalLight } from '../apps/client/node_modules/@babylonjs/core/Lights/directionalLight.js';
import { SpotLight } from '../apps/client/node_modules/@babylonjs/core/Lights/spotLight.js';
import { Effect } from '../apps/client/node_modules/@babylonjs/core/Materials/effect.js';
import { PBRMaterial } from '../apps/client/node_modules/@babylonjs/core/Materials/PBR/pbrMaterial.js';
import { Vector3 } from '../apps/client/node_modules/@babylonjs/core/Maths/math.vector.js';
import { CreateBox } from '../apps/client/node_modules/@babylonjs/core/Meshes/Builders/boxBuilder.js';
import { Scene } from '../apps/client/node_modules/@babylonjs/core/scene.js';
import { isolerModele } from '../apps/client/src/render/presentoir.ts';

it('un modèle isolé n’est jamais dessiné avec le programme de ses anciennes lampes', async () => {
  const s = new Scene(new NullEngine()); new FreeCamera('oeil', new Vector3(0, 0, -5), s).layerMask = 0xffffffff; new DirectionalLight('soleil', new Vector3(0, -1, 0), s); const ph = new SpotLight('phares', Vector3.Zero(), new Vector3(0, 0, 1), 1, 1, s); ph.excludeWithLayerMask = 2;
  const tours = async (ok: () => boolean) => { for (let k = 0; k < 200 && !ok(); k++) { s.render(); await new Promise((r) => setTimeout(r, 5)); } };
  const essai = async (isoler: (m: ReturnType<typeof CreateBox>) => void) => {
    const m = CreateBox('gourde', {}, s), mat = m.material = new PBRMaterial('uni', s); m.layerMask = 1; m.receiveShadows = true; await tours(() => !!m.subMeshes[0]!.effect?.isReady()); const vieux = m.subMeshes[0]!.effect!; expect(vieux.defines, 'les phares comptent').toMatch(/SPOTLIGHT1/); isoler(m);
    // le nouveau programme n'est pas encore compilé
    const pret = Effect.prototype.isReady, faux = vi.spyOn(Effect.prototype, 'isReady').mockImplementation(function (this: Effect) { return this === vieux && pret.call(this); }); s.render(); const garde = m.subMeshes[0]!.effect === vieux; faux.mockRestore();
    await tours(() => !!m.subMeshes[0]!.effect && m.subMeshes[0]!.effect !== vieux); expect(m.subMeshes[0]!.effect!.defines, 'une fois prêt, sans les phares').not.toMatch(/SPOTLIGHT1/); m.dispose(); mat.dispose(); return garde;
  };
  expect(await essai((m) => { m.layerMask = 2; m.receiveShadows = false; }), 'Babylon seul garde l’ancien').toBe(true); expect(await essai((m) => isolerModele(m, 2))).toBe(false);
});
