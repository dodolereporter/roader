/** Un quartier refait : l'ancien maillage reste affiché tant que le nouveau ne sait pas se dessiner. */
import { expect, it } from 'vitest';
import { NullEngine } from '../apps/client/node_modules/@babylonjs/core/Engines/nullEngine';
import { Scene } from '../apps/client/node_modules/@babylonjs/core/scene';
import { Mesh } from '../apps/client/node_modules/@babylonjs/core/Meshes/mesh';
import { StandardMaterial } from '../apps/client/node_modules/@babylonjs/core/Materials/standardMaterial';
import { Groupes } from '../apps/client/src/render/batiments/groupes.ts';

const loin = (x: number) => ({ o: [x, 0, 10], pos: new Float32Array(9), uv: new Float32Array(6), nor: new Int8Array(12), tint: new Uint8Array(12), mat: new Uint8Array(12), usu: new Uint8Array(12), idx: new Uint32Array([0, 1, 2]) }) as never;
it('garde les murs du quartier pendant que le nouveau maillage se prépare', () => {
  const S = new Scene(new NullEngine()), prets = new WeakSet<object>(), G = new Groupes(S, new StandardMaterial('m', S), { ajouter: (_o: number, f: () => void) => f(), compter() {} } as never, () => {});
  const isReady = Mesh.prototype.isReady; Mesh.prototype.isReady = function () { return prets.has(this); };
  try {
    const murs = () => S.meshes.filter((m) => m.name.startsWith('quartier 0,0') && m.isEnabled() && prets.has(m)), tous = () => { for (const m of S.meshes) prets.add(m); }, a = loin(10), b = loin(40), c = loin(70), d = loin(90);
    G.ajouter('a', a); G.update(true); tous(); G.update(true); expect(murs().length).toBe(1); const avant = murs()[0]; expect(G.manque('a', a)).toBe(false);
    // trois maisons coup sur coup : une seule reconstruction à la fois
    G.ajouter('b', b); G.update(true); const n = S.meshes.length; G.ajouter('c', c); G.ajouter('d', d);
    for (let i = 0; i < 5; i++) { G.update(true); expect(S.meshes.length).toBe(n); expect(murs()).toEqual([avant]); expect(G.manque('a', a)).toBe(false); } expect(G.manque('b', b)).toBe(true); expect(G.calme).toBe(false);
    for (let i = 0; i < 4; i++) { tous(); G.update(true); expect(murs().length).toBe(1); } expect(avant!.isDisposed()).toBe(true); expect([G.manque('b', b), G.manque('c', c), G.manque('d', d), G.calme]).toEqual([false, false, false, true]); expect(S.meshes.length).toBe(2); // murs et ombre, rien d'oublié
    // changer la liste affichée garde la sous-maille, donc son programme : la recréer éteignait le quartier quelques images
    const m = murs()[0]! as Mesh, sous = m.subMeshes[0]!; expect(sous.indexCount).toBe(12); G.montrer('a', a, false, true); G.update(); expect(m.subMeshes[0]).toBe(sous); expect(sous.indexCount).toBe(9); G.montrer('a', a, true, true); G.update(); expect(m.subMeshes[0]).toBe(sous); expect([sous.indexCount, m.getTotalIndices()]).toEqual([12, 12]);
    // retirée puis remise pendant l'attente : les sommets envoyés ne sont plus les siens
    const e = loin(50), e2 = loin(60); G.ajouter('e', e); G.update(true); G.retirer('e', e); G.ajouter('e', e2); tous(); (G as unknown as { G: Map<string, { echange: () => void }> }).G.get('0,0,0')!.echange(); expect(G.manque('e', e2)).toBe(true); expect(G.manque('a', a)).toBe(false);
    for (let i = 0; i < 4; i++) { G.update(true); tous(); } expect(G.manque('e', e2)).toBe(false); G.retirer('e', e2);
    const f = loin(80); G.ajouter('f', f, false); for (let i = 0; i < 4; i++) { G.update(true); tous(); } expect(G.manque('f', f)).toBe(false); const vus = () => (murs()[0] as Mesh).subMeshes[0]!.indexCount; expect(vus()).toBe(12); G.montrer('f', f, true, true); G.update(); expect(vus()).toBe(15); G.retirer('f', f);
    G.ajouter('a2', loin(20)); G.update(true); for (const [i, g] of [['a', a], ['b', b], ['c', c], ['d', d], ['a2', loin(20)]] as const) G.retirer(i, g); expect(S.meshes.length).toBe(0);
  } finally { Mesh.prototype.isReady = isReady; }
});
