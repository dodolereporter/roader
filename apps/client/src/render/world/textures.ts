/** Textures du décor : couches PBR regroupées en tableaux, bruit raccordable et feuillages dessinés à la volée. */
import { Constants } from '@babylonjs/core/Engines/constants';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { RawTexture2DArray } from '@babylonjs/core/Materials/Textures/rawTexture2DArray';
import type { Scene } from '@babylonjs/core/scene';
import type { Quality } from '../api.ts';
import { LAYERS, lot, planMonde } from './couches.ts';
export { LAYERS };

/** alb.rgb = couleur linéaire divisée par sa moyenne, sur 2 ; nrm = normale xy, rugosité, occlusion. */
export async function loadLayers(scene: Scene, quality: Quality, progress?: (k: number) => void) {
  const p = planMonde(quality), size = p.S, n = LAYERS.length, { alb, nrm } = await lot(p); progress?.(1);
  const mk = (data: Uint8Array, name: string) => { const t = new RawTexture2DArray(data, size, size, n, Constants.TEXTUREFORMAT_RGBA, scene, true, false, Constants.TEXTURE_TRILINEAR_SAMPLINGMODE); t.name = name;
    t.wrapU = t.wrapV = Constants.TEXTURE_WRAP_ADDRESSMODE; t.anisotropicFilteringLevel = quality === 'haut' ? 12 : quality === 'moyen' ? 6 : 2; t.gammaSpace = false; return t; };
  return { alb: mk(alb, 'matieres'), nrm: mk(nrm, 'reliefs') };
}

/** Bruit fractal raccordable, quatre canaux indépendants, histogramme étalé sur 0..1. */
export function noiseTexture(scene: Scene, size = 256) {
  const out = new Uint8Array(size * size * 4), f = new Float32Array(size * size);
  for (let c = 0; c < 4; c++) {
    f.fill(0); let seed = 1234567 + c * 7919; const rnd = () => { seed = Math.imul(seed ^ (seed >>> 15), 1 | seed); seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 14), 61 | seed); t ^= t >>> 11; return (t >>> 0) / 4294967296; };
    for (let g = 4, a = 1; g <= size / 2; g *= 2, a *= 0.55) {
      const lat = new Float32Array(g * g).map(rnd), st = size / g;
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const u = x / st, v = y / st, i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, su = s * s * (3 - 2 * s), sv = t * t * (3 - 2 * t), i1 = (i + 1) % g, j1 = (j + 1) % g;
        f[y * size + x] = f[y * size + x]! + a * ((lat[j * g + i]! * (1 - su) + lat[j * g + i1]! * su) * (1 - sv) + (lat[j1 * g + i]! * (1 - su) + lat[j1 * g + i1]! * su) * sv);
      }
    }
    const o = Float32Array.from(f).sort(), lo = o[Math.floor(o.length * 0.01)]!, hi = o[Math.floor(o.length * 0.99)]!;
    for (let i = 0; i < f.length; i++) out[i * 4 + c] = Math.max(0, Math.min(255, ((f[i]! - lo) / (hi - lo)) * 255));
  }
  const t = new RawTexture(out, size, size, Constants.TEXTUREFORMAT_RGBA, scene, true, false, Constants.TEXTURE_TRILINEAR_SAMPLINGMODE);
  t.wrapU = t.wrapV = Constants.TEXTURE_WRAP_ADDRESSMODE; t.anisotropicFilteringLevel = 4; t.name = 'bruit'; return t;
}

/** Atlas des feuillages, 2 × 2 cases : rameau de sapin, bouquet de feuilles, touffe d'herbe, écorce. */
export function foliageAtlas(scene: Scene, cell = 512) {
  const S = cell * 2, out = new Uint8Array(S * S * 4); let seed = 77; const R = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const paint = (cx: number, cy: number, fill: [number, number, number], draw: (g: OffscreenCanvasRenderingContext2D, s: number) => void) => {
    const c = new OffscreenCanvas(cell, cell), g = c.getContext('2d')!; draw(g, cell); const d = g.getImageData(0, 0, cell, cell).data;
    for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) { const a = (y * cell + x) * 4, b = ((cy * cell + y) * S + cx * cell + x) * 4, k = d[a + 3]! / 255;
      // les bords transparents gardent une teinte de feuille : pas de liseré sombre dans les niveaux réduits
      for (let i = 0; i < 3; i++) out[b + i] = d[a + i]! * k + fill[i]! * (1 - k); out[b + 3] = d[a + 3]!; }
  };
  const line = (g: OffscreenCanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, w: number, col: string) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  paint(0, 0, [52, 74, 36], (g, s) => { // rameau : pied en bas au centre, pointe en haut
    g.lineCap = 'round';
    const twig = (x: number, y: number, a: number, l: number, depth: number) => {
      const ex = x + Math.sin(a) * l, ey = y - Math.cos(a) * l; line(g, x, y, ex, ey, depth ? s * 0.006 : s * 0.014, '#4a3a26');
      if (!depth) for (let k = 0; k < 15; k++) { const t = 0.04 + k / 15.5, side = k % 2 ? 1 : -1; twig(x + (ex - x) * t, y + (ey - y) * t, a + side * (0.95 - t * 0.35 + R() * 0.15), l * (0.52 * (1 - t) + 0.09) * (0.85 + R() * 0.3), 1); }
      const n = depth ? Math.max(10, l / s * 150) : 60;
      for (let k = 0; k < n; k++) { const t = k / n, px = x + (ex - x) * t, py = y + (ey - y) * t, v = 0.55 + R() * 0.55, sd = R() < 0.5 ? 1 : -1, b = a + sd * (0.55 + R() * 0.5), len = s * (0.022 + R() * 0.018);
        line(g, px, py, px + Math.sin(b) * len, py - Math.cos(b) * len, s * 0.0058, `rgb(${62 * v + 18 * t | 0},${92 * v + 26 * t | 0},${44 * v + 4 * t | 0})`); }
    };
    twig(s / 2, s * 0.99, 0, s * 0.93, 0);
  });
  paint(1, 0, [72, 96, 36], (g, s) => { // bouquet de feuilles
    for (let k = 0; k < 9; k++) { const a = R() * 6.28, l = s * (0.2 + R() * 0.2); line(g, s / 2, s / 2, s / 2 + Math.cos(a) * l, s / 2 + Math.sin(a) * l, s * 0.008, '#52422c'); }
    for (let k = 0; k < 330; k++) { const q = k / 330, r = Math.sqrt(R()) * s * 0.43 * (0.82 + 0.18 * Math.sin(R() * 40)), a = R() * 6.28, x = s / 2 + Math.cos(a) * r, y = s / 2 + Math.sin(a) * r, v = 0.5 + 0.5 * q + (R() - 0.5) * 0.25, z = s * (0.028 + R() * 0.018), w = R();
      g.save(); g.translate(x, y); g.rotate(R() * 6.28); g.fillStyle = `rgb(${(74 + w * 40) * v | 0},${(108 + w * 16) * v | 0},${(36 + w * 6) * v | 0})`; g.beginPath(); g.moveTo(-z, 0); g.quadraticCurveTo(-z * 0.2, -z * 0.75, z, 0); g.quadraticCurveTo(-z * 0.2, z * 0.75, -z, 0); g.fill();
      g.strokeStyle = `rgba(${130 * v | 0},${150 * v | 0},${70 * v | 0},.7)`; g.lineWidth = s * 0.0022; g.beginPath(); g.moveTo(-z, 0); g.lineTo(z * 0.9, 0); g.stroke(); g.restore(); }
  });
  paint(0, 1, [92, 108, 44], (g, s) => { // touffe d'herbe et quelques fleurs
    for (let k = 0; k < 95; k++) { const x = s * (0.08 + R() * 0.84), h = s * (0.35 + R() * 0.55) * (1 - Math.abs(x / s - 0.5) * 0.7), b = (R() - 0.5) * s * 0.34, w = s * (0.006 + R() * 0.007), v = 0.6 + R() * 0.6, dry = R() < 0.22, gr = g.createLinearGradient(0, s, 0, s - h);
      const c = dry ? [150, 134, 78] : [84, 112, 40]; gr.addColorStop(0, `rgb(${c[0]! * v * 0.55 | 0},${c[1]! * v * 0.6 | 0},${c[2]! * v * 0.5 | 0})`); gr.addColorStop(1, `rgb(${c[0]! * v * 1.25 | 0},${c[1]! * v * 1.15 | 0},${c[2]! * v | 0})`);
      g.fillStyle = gr; g.beginPath(); g.moveTo(x - w, s); g.quadraticCurveTo(x - w + b * 0.2, s - h * 0.6, x + b, s - h); g.quadraticCurveTo(x + w + b * 0.2, s - h * 0.55, x + w, s); g.fill(); }
    for (let k = 0; k < 7; k++) { const x = s * (0.15 + R() * 0.7), y = s * (0.2 + R() * 0.3), c = ['#e9e4d2', '#e8c23c', '#a77bc4'][Math.floor(R() * 3)]!; line(g, x, y, x + (R() - 0.5) * 20, s, s * 0.005, '#6f8238'); g.fillStyle = c; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(x + Math.cos(i * 1.05) * s * 0.011, y + Math.sin(i * 1.05) * s * 0.011, s * 0.009, 0, 7); g.fill(); } }
  });
  paint(1, 1, [92, 76, 58], (g, s) => { // écorce, verticale
    g.fillStyle = '#5e4d3b'; g.fillRect(0, 0, s, s);
    for (let k = 0; k < 900; k++) { const x = R() * s, y = R() * s, l = s * (0.03 + R() * 0.12), v = R(); for (const oy of [0, -s, s]) line(g, x, y + oy, x + (R() - 0.5) * s * 0.02, y + l + oy, s * (0.003 + R() * 0.008), v < 0.55 ? `rgba(38,30,22,${0.35 + R() * 0.4})` : `rgba(${140 + R() * 30 | 0},${122 + R() * 24 | 0},${98 + R() * 20 | 0},${0.25 + R() * 0.3})`); }
  });
  const t = new RawTexture(out, S, S, Constants.TEXTUREFORMAT_RGBA, scene, true, false, Constants.TEXTURE_TRILINEAR_SAMPLINGMODE);
  t.wrapU = t.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE; t.anisotropicFilteringLevel = 4; t.hasAlpha = true; t.gammaSpace = true; t.name = 'feuillages'; return t;
}
