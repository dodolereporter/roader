/**
 * Motifs de la livrée extérieure : bandes et fresques, dessinés en mètres dans la texture de la carrosserie. Aucun coût une fois peints.
 * Le dessin ne dépend que de la place sur la carrosserie : peint en entier ou par morceaux, il est le même. Il rend la main toutes les `LOT` formes.
 */
import type { MotifBande, MotifFresque } from '@roader/content';
import type { Etapes } from './geo.ts';

type G = CanvasRenderingContext2D;
const LOT = 60;
const alea = (i: number, s: number) => { const n = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return n - Math.floor(n); };
const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export const mele = (a: string, b: string, k: number) => { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(v * (1 - k) + B[i]! * k).toString(16).padStart(2, '0')).join(''); };
/** Polygone fermé. */
const trace = (g: G, pts: readonly (readonly [number, number])[]) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };

/** Bande à motif, de `x0` à `x1`, haut en `y`, épaisseur `h`. `c` : couleur de la bande, `d` : seconde couleur. Le pas suit l'épaisseur, pour rester net à toutes les tailles. */
export function* bande(g: G, motif: MotifBande, x0: number, x1: number, y: number, h: number, c: string, d: string): Etapes {
  let n = 0;
  const suite = function* (pas: number, f: (x: number, i: number) => void, poids = 1): Etapes { for (let i = Math.floor(x0 / pas) - 1; i * pas < x1; i++) { f(i * pas, i); if ((n += poids) >= LOT) { n = 0; yield; } } };
  g.save(); g.beginPath(); g.rect(x0, y, x1 - x0, h); g.clip(); g.fillStyle = c;
  if (motif === 'filets') { g.fillRect(x0, y + h * 0.24, x1 - x0, h * 0.52); g.fillStyle = d; const e = Math.max(0.006, h * 0.09); g.fillRect(x0, y, x1 - x0, e); g.fillRect(x0, y + h - e, x1 - x0, e); }
  else if (motif === 'damier') { const q = h / 3; g.fillStyle = d; g.fillRect(x0, y, x1 - x0, h); g.fillStyle = c; yield* suite(q, (x, i) => { for (let k = 0; k < 3; k++) if ((i + k) % 2 === 0) g.fillRect(x, y + k * q, q, q); }); }
  else if (motif === 'chevrons') { g.fillStyle = d; g.fillRect(x0, y, x1 - x0, h); g.fillStyle = c; const p = h * 0.9, e = p * 0.5; yield* suite(p, (x) => trace(g, [[x, y], [x + e, y], [x + e + h * 0.5, y + h / 2], [x + e, y + h], [x, y + h], [x + h * 0.5, y + h / 2]])); }
  else if (motif === 'vague') { const p = Math.max(0.24, h * 3); for (const [col, dy] of [[d, 0], [c, h * 0.28]] as const) { g.fillStyle = col; g.beginPath(); g.moveTo(x0, y + h); for (let x = Math.floor(x0 / 0.02) * 0.02; x <= x1 + 0.02; x += 0.02) g.lineTo(x, y + dy + h * 0.24 * (1 + Math.sin((x / p) * Math.PI * 2 + (dy ? 0.9 : 0)))); g.lineTo(x1, y + h); g.fill(); } }
  else if (motif === 'dents') { g.fillRect(x0, y + h * 0.55, x1 - x0, h * 0.45); const p = h * 0.8; yield* suite(p, (x) => trace(g, [[x, y + h * 0.56], [x + p / 2, y], [x + p, y + h * 0.56]])); g.fillStyle = d; g.fillRect(x0, y + h * 0.72, x1 - x0, h * 0.11); }
  else if (motif === 'degrade') { const m = 5; for (let k = 0; k < m; k++) { g.fillStyle = mele(c, d, k / (m - 1)); g.fillRect(x0, y + (h * k) / m, x1 - x0, h / m - Math.min(0.006, h * 0.03)); } }
  else { // fleurs
    g.fillStyle = d; g.fillRect(x0, y, x1 - x0, h); const p = h * 1.05;
    yield* suite(p, (x, i) => { const cx = x + p / 2, cy = y + h * (0.5 + 0.04 * (i % 2 ? 1 : -1)), r = h * 0.17, a0 = alea(i, 4) * 6.28; g.fillStyle = c; for (let k = 0; k < 6; k++) { const a = a0 + (k * Math.PI) / 3; g.beginPath(); g.ellipse(cx + Math.cos(a) * r, cy + Math.sin(a) * r, r * 0.95, r * 0.55, a, 0, 7); g.fill(); } g.fillStyle = mele(d, '#e0a030', 0.7); g.beginPath(); g.arc(cx, cy, r * 0.5, 0, 7); g.fill(); g.fillStyle = mele(c, d, 0.45); g.beginPath(); g.ellipse(cx + p / 2, cy + h * 0.16, h * 0.13, h * 0.05, 0.6, 0, 7); g.fill(); }, 8);
  }
  g.restore();
}

/** Fresques ajoutées. `d0`..`d1` : portion peinte, en mètres depuis le capot de tête ; `Y` : hauteur en ordonnée du dessin ; `C`, `A`, `K` : premier plan, soleil, crêtes. */
export function* fresque(g: G, motif: MotifFresque, [C, A, K]: readonly [string, string, string], d0: number, d1: number, total: number, base: number, top: number, Y: (y: number) => number): Etapes {
  let nb = 0;
  const pas = total / Math.max(1, Math.round(total / 4.6)), a = d0 - 0.4, b = d1 + 0.4;
  /** relief continu de `a` à `b`, au-dessus de `bas` */
  const relief = (col: string, bas: number, f: (x: number) => number, p = 0.05) => { g.fillStyle = col; g.beginPath(); g.moveTo(a, Y(bas)); for (let x = Math.floor(a / p) * p; x <= b + p; x += p) g.lineTo(x, Y(f(x))); g.lineTo(b, Y(bas)); g.fill(); };
  const rang = function* (p: number, f: (x: number, i: number) => void, poids = 1): Etapes { for (let i = Math.floor(a / p) - 2; i * p < b + p; i++) { f(i * p, i); if ((nb += poids) >= LOT) { nb = 0; yield; } } };
  const astre = (y: number, r: number) => { for (let i = -1; i * pas < total + pas; i++) { const x = (i + 0.72) * pas; if (x < a - r || x > b + r) continue; g.fillStyle = A; g.beginPath(); g.arc(x, Y(y), r, 0, 7); g.fill(); } };
  const H = top - base;
  if (motif === 'sapins') {
    astre(base + H * 0.62, H * 0.3); relief(mele(K, C, 0.35), base - 0.14, (x) => base + H * (0.34 + 0.14 * Math.sin(x * 1.7) + 0.07 * Math.sin(x * 4.3 + 1)));
    const sapin = (x: number, z: number, h: number, w: number) => { for (let k = 0; k < 5; k++) { const y0 = z + h * (0.12 + 0.17 * k), l = w * (1 - k * 0.185); trace(g, [[x - l, Y(y0)], [x - l * 0.5, Y(y0 + h * 0.045)], [x, Y(y0 + h * 0.32)], [x + l * 0.5, Y(y0 + h * 0.045)], [x + l, Y(y0)], [x, Y(y0 + h * 0.05)]]); } g.fillRect(x - w * 0.09, Y(z + h * 0.16), w * 0.18, h * 0.17); };
    g.fillStyle = mele(C, K, 0.32); yield* rang(0.23, (x, i) => sapin(x + alea(i, 1) * 0.12, base - 0.02, H * (0.42 + 0.24 * alea(i, 2)), 0.105), 6); g.fillStyle = C; yield* rang(0.41, (x, i) => sapin(x + alea(i, 3) * 0.24, base - 0.06, H * (0.6 + 0.34 * alea(i, 5)), 0.16), 6); relief(C, base - 0.16, (x) => base - 0.03 + 0.025 * Math.sin(x * 2.9));
  } else if (motif === 'dunes') {
    astre(base + H * 0.6, H * 0.34);
    for (const [col, h, f, s] of [[mele(K, A, 0.35), 0.52, 0.9, 0], [mele(K, C, 0.4), 0.34, 1.25, 2], [C, 0.14, 1.6, 4]]) {
      const F = f as number, S = s as number, y = (x: number) => { const t = (((x * F) / 3 + S * 0.37) % 1 + 1) % 1; return base + H * (h as number) * (0.45 + 0.75 * (t < 0.68 ? Math.pow(t / 0.68, 1.6) : 1 - Math.pow((t - 0.68) / 0.32, 0.8))); };
      relief(col as string, base - 0.14, y, 0.03);
      // versant à l'ombre, sous le vent de la crête
      g.fillStyle = mele(col as string, '#1c1712', 0.2); const L = 3 / F; for (let i = Math.floor(a / L) - 1; i * L < b + L; i++) { const xc = (i + 0.68 - S * 0.37) * L; g.beginPath(); g.moveTo(xc, Y(y(xc))); for (let x = xc; x <= xc + L * 0.318; x += 0.03) g.lineTo(x, Y(y(x))); g.quadraticCurveTo(xc + L * 0.1, Y(base - 0.02), xc - L * 0.06, Y(base - 0.14)); g.quadraticCurveTo(xc + L * 0.07, Y(base + H * 0.1), xc, Y(y(xc))); g.fill(); }
      yield;
    }
  } else { // prairie
    relief(mele(C, K, 0.45), base - 0.14, (x) => base + H * (0.12 + 0.07 * Math.sin(x * 1.3) + 0.03 * Math.sin(x * 3.7 + 2)));
    g.lineCap = 'round';
    yield* rang(0.045, (x, i) => { const h = H * (0.16 + 0.3 * alea(i, 1)), p = (alea(i, 2) - 0.5) * 0.12; g.strokeStyle = i % 3 ? C : mele(C, K, 0.3); g.lineWidth = 0.008; g.beginPath(); g.moveTo(x, Y(base - 0.12)); g.quadraticCurveTo(x, Y(base + h * 0.5), x + p, Y(base + h)); g.stroke(); });
    yield* rang(0.17, (x0, i) => {
      const x = x0 + alea(i, 3) * 0.1, h = H * (0.42 + 0.5 * alea(i, 4)), p = (alea(i, 5) - 0.5) * 0.14, cx = x + p, cy = base + h, r = 0.034 + 0.024 * alea(i, 6), col = i % 3 === 0 ? K : i % 3 === 1 ? A : mele(A, K, 0.5);
      g.strokeStyle = C; g.lineWidth = 0.011; g.beginPath(); g.moveTo(x, Y(base - 0.1)); g.quadraticCurveTo(x, Y(base + h * 0.6), cx, Y(cy)); g.stroke();
      g.fillStyle = C; g.beginPath(); g.ellipse(x + p * 0.4 + 0.026, Y(base + h * 0.42), 0.034, 0.011, -0.6, 0, 7); g.fill();
      g.fillStyle = col; const n = 7, t = alea(i, 7) * 6; for (let k = 0; k < n; k++) { const q = t + (k * Math.PI * 2) / n; g.beginPath(); g.ellipse(cx + Math.cos(q) * r, Y(cy) + Math.sin(q) * r, r * 0.92, r * 0.42, q, 0, 7); g.fill(); }
      g.fillStyle = mele(col, '#3a2412', 0.55); g.beginPath(); g.arc(cx, Y(cy), r * 0.42, 0, 7); g.fill();
    }, 10);
    relief(C, base - 0.16, (x) => base - 0.05 + 0.02 * Math.sin(x * 2.3));
  }
}
