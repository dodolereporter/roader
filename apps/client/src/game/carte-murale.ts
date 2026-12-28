/** Carte au mur d'une halle : le pays à trois kilomètres à la ronde, dessiné d'après le monde généré, sans jamais retenir une image. */
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import type { Scene } from '@babylonjs/core/scene';
import { actif } from '@roader/world';

const N = 1024, R = 3000, SANS = '"Roader Sans","Noto Sans",sans-serif', souffle = () => new Promise<void>((r) => setTimeout(r, 30));
export async function peindreRegion(scene: Scene, [cx, cz]: [number, number]): Promise<DynamicTexture> {
  const t = new DynamicTexture('carte-murale', { width: N, height: N }, scene, true), g = t.getContext() as CanvasRenderingContext2D, m = actif!, X = (x: number) => ((x - cx) / R + 1) * N / 2, Y = (z: number) => (1 - (z - cz) / R) * N / 2; t.anisotropicFilteringLevel = 8;
  g.fillStyle = '#e9dcb9'; g.fillRect(0, 0, N, N); t.update(); await m.preparer(cx, cz, R * 1.3); const n = 96, c = N / n;
  for (let j = 0; j < n; j++) { for (let i = 0; i < n; i++) { const x = cx + ((i + 0.5) / n * 2 - 1) * R, z = cz + (1 - (j + 0.5) / n * 2) * R, e = m.niveau(x, z), h = m.ground(x, z).y, k = Math.floor(h / 40) % 2; g.fillStyle = e !== null && e > h ? '#8fbdb6' : `rgb(${228 - k * 10},${215 - k * 9},${180 - k * 11})`; g.fillRect(i * c, j * c, c + 1, c + 1); } if (j % 3 === 2) await souffle(); }
  g.lineCap = g.lineJoin = 'round'; const x0 = cx + m.ox - R, z0 = cz + m.oz - R, routes = m.gen.routesDans(x0, z0, x0 + 2 * R, z0 + 2 * R);
  for (const [w, s] of [[11, '#5b4a35'], [6.5, '#f2ead3']] as const) for (const r of routes) { const fin = r.surface === 'gravier'; if (fin && w < 8) continue; g.beginPath(); r.samples.forEach((q, i) => { if (i % 4 && i < r.samples.length - 1) return; const a = X(q.x - m.ox), b = Y(q.z - m.oz); if (i) g.lineTo(a, b); else g.moveTo(a, b); }); g.strokeStyle = s; g.lineWidth = fin ? 4 : w; g.setLineDash(fin ? [10, 8] : []); g.stroke(); }
  g.setLineDash([]); g.font = `700 25px ${SANS}`; const pris: [number, number][] = []; for (const l of m.gen.lieuxDans(x0, z0, x0 + 2 * R, z0 + 2 * R)) { const a = X(l.x - m.ox), b = Y(l.z - m.oz); if (a < 20 || a > N - 20 || b < 90 || b > N - 20) continue; g.fillStyle = '#b23b22'; g.beginPath(); g.arc(a, b, 7, 0, 7); g.fill(); if (pris.some(([u, v]) => Math.abs(u - a) < 260 && Math.abs(v - b) < 26)) continue; pris.push([a, b]); g.fillStyle = '#3c3428'; g.textAlign = a > N - 280 ? 'right' : 'left'; g.fillText(l.label, a + (a > N - 280 ? -14 : 14), b + 8, 260); }
  g.strokeStyle = '#b23b22'; g.lineWidth = 5; g.beginPath(); g.arc(N / 2, N / 2, 20, 0, 7); g.stroke(); g.fillStyle = '#31443d'; g.fillRect(0, 0, N, 70); g.fillStyle = '#efe0bd'; g.font = `900 38px ${SANS}`; g.textAlign = 'center'; g.fillText('LE PAYS ALENTOUR', N / 2, 49); t.update(); return t;
}
