/** Ce qu'on n'a pas encore vu de près : le papier reste presque vierge, un point par case de 1 km. Repeint seulement quand une case se découvre. */
import { CASE_CARTE } from '@roader/content';
import { actif } from '@roader/world';
import { MAP } from './topo.ts';

const OX = actif?.ox ?? 0, OZ = actif?.oz ?? 0, I0 = Math.floor((MAP.x0 + OX) / CASE_CARTE), I1 = Math.ceil((MAP.x1 + OX) / CASE_CARTE), J0 = Math.floor((MAP.z0 + OZ) / CASE_CARTE), J1 = Math.ceil((MAP.z1 + OZ) / CASE_CARTE);
let toile: HTMLCanvasElement | null = null, fait: Set<string> | null = null, peintes = new Set<string>();
function voile(vues: Set<string>): HTMLCanvasElement {
  if (toile && fait === vues) return toile; let neuf = !toile; toile ??= document.createElement('canvas');
  for (const k of peintes) if (!vues.has(k)) { neuf = true; break; } // une autre partie : on repart d'une feuille pâle
  const c = toile.getContext('2d')!; if (neuf) { toile.width = I1 - I0; toile.height = J1 - J0; c.fillStyle = '#f4ecd8'; c.fillRect(0, 0, toile.width, toile.height); peintes = new Set(); }
  for (const k of vues) if (!peintes.has(k)) { const v = k.indexOf(','); c.clearRect(+k.slice(0, v) - I0, J1 - 1 - +k.slice(v + 1), 1, 1); peintes.add(k); }
  fait = vues; return toile;
}
/** Relevé à la main : on a noté ce qui borde la route, pas des carrés. Écarts en mètres, fixés au terrain. */
const flou = (x: number, z: number) => (Math.sin(x * 0.0061 + z * 0.0023) + Math.sin(z * 0.0087 - x * 0.0031 + 2) * 0.7 + Math.sin((x + z) * 0.019) * 0.35) * 55;
const gardes = new WeakMap<Float32Array, { vues: Set<string>; p: Path2D; cases: Set<string> }>(), cleDe = (x: number, z: number) => Math.floor((x + OX) / CASE_CARTE) + ',' + Math.floor((z + OZ) / CASE_CARTE);
/** Ce qu'un tracé traverse de cases vues, en bouts légèrement tremblés. */
function levee(pts: Float32Array, vues: Set<string>) {
  let g = gardes.get(pts); if (g?.vues === vues) return g; g = { vues, p: new Path2D(), cases: new Set() }; let trait = false;
  for (let i = 0; i + 3 < pts.length; i += 2) { const xa = pts[i]!, za = pts[i + 1]!, dx = pts[i + 2]! - xa, dz = pts[i + 3]! - za, n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 90)); for (let q = i ? 1 : 0; q <= n; q++) { const x = xa + dx * q / n, z = za + dz * q / n, k = cleDe(x, z); if (!vues.has(k)) { trait = false; continue; } g.cases.add(k); const a = x + flou(x, z), b = -(z + flou(z + 900, x)); if (trait) g.p.lineTo(a, b); else { g.p.moveTo(a, b); g.p.lineTo(a + 1, b); trait = true; } } }
  gardes.set(pts, g); return g;
}
let feuille: HTMLCanvasElement | null = null;
/** Trois lavis de plus en plus serrés : mètres de large, part de papier ôtée. */
const LAVIS = [[1150, 0.4], [860, 0.55], [600, 1]] as const;
/** Tout sous le voile : quand on ne sait pas encore ce qui a été vu de près, on ne montre rien. */
export function voileEntier(c: CanvasRenderingContext2D, X: (x: number) => number, Y: (z: number) => number) { c.save(); c.globalAlpha = 0.9; c.fillStyle = '#f4ecd8'; c.fillRect(X(MAP.x0), Y(MAP.z1), X(MAP.x1) - X(MAP.x0), Y(MAP.z0) - Y(MAP.z1)); c.restore(); }
/** Le voile case par case, sans suivre les routes : assez pour une vue de loin ou un fond d'attente. */
export function voileSeul(c: CanvasRenderingContext2D, vues: Set<string>, X: (x: number) => number, Y: (z: number) => number) { c.save(); c.beginPath(); c.rect(X(MAP.x0), Y(MAP.z1), X(MAP.x1) - X(MAP.x0), Y(MAP.z0) - Y(MAP.z1)); c.clip(); c.globalAlpha = 0.9; c.imageSmoothingEnabled = true; const a = X(I0 * CASE_CARTE - OX), b = Y(J1 * CASE_CARTE - OZ); c.drawImage(voile(vues), a, b, X(I1 * CASE_CARTE - OX) - a, Y(J0 * CASE_CARTE - OZ) - b); c.restore(); }
/** Pose le voile sur le dessin ; `X` et `Y` mènent du terrain à l'écran, `traces` : routes exactes sous les yeux. De loin, les cases suffisent, lissées. */
export function voiler(c: CanvasRenderingContext2D, vues: Set<string>, X: (x: number) => number, Y: (z: number) => number, k: number, traces: Float32Array[], /** toutes les routes sous les yeux sont-elles là ? sinon, ce qui manque reste caché */ sues = true) {
  if (!traces.length && !sues) { voileEntier(c, X, Y); return; }
  c.save(); c.beginPath(); c.rect(X(MAP.x0), Y(MAP.z1), X(MAP.x1) - X(MAP.x0), Y(MAP.z0) - Y(MAP.z1)); c.clip(); c.globalAlpha = 0.9; c.imageSmoothingEnabled = true;
  if (!traces.length) { c.restore(); voileSeul(c, vues, X, Y); return; }
  const m = c.getTransform(), W = c.canvas.width / m.a, H = c.canvas.height / m.d, p = new Path2D(), bordees = new Set<string>(); for (const t of traces) { const g = levee(t, vues); p.addPath(g.p); for (const q of g.cases) bordees.add(q); }
  // une case vue à pied, loin de toute route, garde sa tache
  if (sues) for (const q of vues) { const v = q.indexOf(','), i = +q.slice(0, v), j = +q.slice(v + 1); let pres = false; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (bordees.has(i + a + ',' + (j + b))) pres = true; if (pres) continue; const x = (i + 0.5) * CASE_CARTE - OX, z = (j + 0.5) * CASE_CARTE - OZ, a = X(x), b = Y(z), r = CASE_CARTE * k; if (a < -r || b < -r || a > W + r || b > H + r) continue; for (let n = 0; n <= 9; n++) { const t = n * 0.7, u = x + Math.cos(t) * 160 + flou(x + n * 300, z), w = z + Math.sin(t) * 160 + flou(z, x + n * 300); if (n) p.lineTo(u, -w); else p.moveTo(u, -w); } }
  const f = feuille ??= document.createElement('canvas'); f.width = Math.ceil(W / 2); f.height = Math.ceil(H / 2); const d = f.getContext('2d')!; d.fillStyle = '#f4ecd8'; d.fillRect(0, 0, f.width, f.height);
  d.setTransform(k / 2, 0, 0, k / 2, X(0) / 2, Y(0) / 2); d.globalCompositeOperation = 'destination-out'; d.lineCap = d.lineJoin = 'round'; for (const [l, a] of LAVIS) { d.globalAlpha = a; d.lineWidth = l; d.stroke(p); }
  c.drawImage(f, 0, 0, W, H); c.restore();
}
