/** Changer les triangles d'un maillage affiché sans le faire disparaître. */
import type { Mesh } from '@babylonjs/core/Meshes/mesh';

/** `setIndices` recrée la sous-maille et lâche son programme : le maillage attend alors son tour chez `Nuanceurs`, invisible plusieurs images sur un PC lent. Ici, la sous-maille reste, seul son compte change. Pas pour une géométrie partagée ni à plusieurs sous-mailles. */
export function changerIndices(m: Mesh, I: Uint32Array | Uint16Array, modifiable = false) {
  const s = m.subMeshes?.[0]; if (s) s.indexCount = 0;
  m.setIndices(I, null, modifiable, true); const n = m.subMeshes?.[0]; if (n) { n.indexStart = 0; n.indexCount = I.length; }
}
