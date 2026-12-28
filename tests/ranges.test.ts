/** Objets rangés : une fois couchés selon `calage`, ils tiennent dans leur place et suivent le tiroir. */
import { describe, expect, it } from 'vitest';
import { NullEngine } from '../apps/client/node_modules/@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '../apps/client/node_modules/@babylonjs/core/scene.js';
import { Vector3 } from '../apps/client/node_modules/@babylonjs/core/Maths/math.vector.js';
import { TransformNode } from '../apps/client/node_modules/@babylonjs/core/Meshes/transformNode.js';
import { calage, itemSize, RANGEMENTS, TOUS_OBJETS, type ItemEnt, type ItemKey } from '../packages/content/src/index.ts';
import { poserRange, seFerme, suivreRange } from '../apps/client/src/render/entities/ranges.ts';

const S = new Scene(new NullEngine()), objet = (def: ItemKey, loc: unknown, open = false) => ({ id: def, def, loc, state: { open, on: false, feet: false } }) as unknown as ItemEnt;
describe('objets rangés', () => {
  it('tiennent dans leur place, quelle que soit la façon de les coucher', () => {
    let n = 0; const vus = new Set<string>();
    for (const [k, r] of Object.entries(RANGEMENTS)) for (const d of TOUS_OBJETS) {
      const meuble = objet(k as ItemKey, { at: 'monde' }), rang = r!.places.length - 1, e = objet(d, { at: 'meuble', meuble: k, rang }), o = calage(e, r!.dim); if (!o) continue;
      const M = new TransformNode('meuble', S), root = new TransformNode('objet', S); expect(poserRange(root, e, meuble, M)).toBe(true); const m = root.computeWorldMatrix(true), s = itemSize(e), p = r!.places[rang]!, min = [9, 9, 9], max = [-9, -9, -9]; expect(m.determinant(), `${d} : miroir`).toBeCloseTo(1, 4);
      for (const x of [-0.5, 0.5]) for (const y of [0, 1]) for (const z of [-0.5, 0.5]) { const v = Vector3.TransformCoordinates(new Vector3(x * s[0], y * s[1], z * s[2]), m).asArray(); v.forEach((q, i) => { min[i] = Math.min(min[i]!, q); max[i] = Math.max(max[i]!, q); }); }
      expect(min[1], `${d} dans ${k} : posé`).toBeCloseTo(p[1], 4); for (const i of [0, 2]) { expect(min[i], `${d} dans ${k}`).toBeGreaterThanOrEqual(p[i]! - r!.dim[i]! / 2 - 0.004); expect(max[i], `${d} dans ${k}`).toBeLessThanOrEqual(p[i]! + r!.dim[i]! / 2 + 0.004); } expect(max[1], `${d} dans ${k}`).toBeLessThanOrEqual(p[1] + r!.dim[1] + 0.006);
      vus.add(o.join()); n++; M.dispose();
    }
    expect(n).toBeGreaterThan(500); expect(vus.size).toBeGreaterThan(3);
  });
  it('se cachent derrière une porte et suivent leur tiroir', () => {
    const M = new TransformNode('m', S), root = new TransformNode('o', S), e = objet('tasse', { at: 'meuble', meuble: 'commode', rang: 0 }), non = () => null; poserRange(root, e, objet('commode', {}), M); root.setEnabled(false);
    expect(seFerme('commode')).toBe(true); expect(seFerme('bibliotheque')).toBe(false); expect(seFerme('boite_livres'), 'vitrée').toBe(false); expect(seFerme('cuisine_frigo')).toBe(true);
    suivreRange(root, e, objet('commode', {}), true, 2, non); expect(root.isEnabled(false)).toBe(false);
    const z = root.position.z; suivreRange(root, e, objet('commode', {}, true), true, 2, () => new Vector3(0, 0, 0.2)); expect(root.isEnabled(false)).toBe(true); expect(root.position.z).toBeCloseTo(z + 0.2, 5);
    suivreRange(root, e, objet('commode', {}), true, 2, () => new Vector3(0, 0, 0.1)); expect(root.isEnabled(false), 'tiroir en train de se fermer').toBe(true);
    suivreRange(root, e, objet('commode', {}), true, 2, () => new Vector3(0, 0, 0)); expect(root.isEnabled(false)).toBe(false);
    suivreRange(root, e, objet('commode', {}, true), true, 30, non); expect(root.isEnabled(false), 'de loin').toBe(false);
  });
});
