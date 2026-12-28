/** Ce qu'on n'a pas encore vu de près : le papier reste pâle, un point par case de 1 km. Repeint seulement quand une case se découvre. */
import { CASE_CARTE } from '@roader/content';
import { actif } from '@roader/world';
import { MAP } from './topo.ts';

const OX = actif?.ox ?? 0, OZ = actif?.oz ?? 0, I0 = Math.floor((MAP.x0 + OX) / CASE_CARTE), I1 = Math.ceil((MAP.x1 + OX) / CASE_CARTE), J0 = Math.floor((MAP.z0 + OZ) / CASE_CARTE), J1 = Math.ceil((MAP.z1 + OZ) / CASE_CARTE);
let toile: HTMLCanvasElement | null = null, fait: Set<string> | null = null, peintes = new Set<string>();
function voile(vues: Set<string>): HTMLCanvasElement {
  if (toile && fait === vues) return toile; let neuf = !toile; toile ??= document.createElement('canvas');
  for (const k of peintes) if (!vues.has(k)) { neuf = true; break; } // une autre partie : on repart d'une feuille pâle
  const c = toile.getContext('2d')!; if (neuf) { toile.width = I1 - I0; toile.height = J1 - J0; c.fillStyle = '#efe5c8'; c.fillRect(0, 0, toile.width, toile.height); peintes = new Set(); }
  for (const k of vues) if (!peintes.has(k)) { const v = k.indexOf(','); c.clearRect(+k.slice(0, v) - I0, J1 - 1 - +k.slice(v + 1), 1, 1); peintes.add(k); }
  fait = vues; return toile;
}
/** Pose le voile sur le dessin ; `X` et `Y` mènent du terrain à l'écran. Le lissage de l'image adoucit le bord des cases. */
export function voiler(c: CanvasRenderingContext2D, vues: Set<string>, X: (x: number) => number, Y: (z: number) => number) {
  const q = voile(vues), a = X(I0 * CASE_CARTE - OX), b = Y(J1 * CASE_CARTE - OZ); c.save(); c.beginPath(); c.rect(X(MAP.x0), Y(MAP.z1), X(MAP.x1) - X(MAP.x0), Y(MAP.z0) - Y(MAP.z1)); c.clip(); c.imageSmoothingEnabled = true; c.globalAlpha = 0.64; c.drawImage(q, a, b, X(I1 * CASE_CARTE - OX) - a, Y(J0 * CASE_CARTE - OZ) - b); c.restore();
}
