/** Livrée en coordonnées métriques : bandes à hauteur constante, fresque repérée par la distance au capot du convoi. */
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture.js';
import type { InternalTexture, Scene } from '@babylonjs/core';
import type { Mark, ModuleSpec, Paint } from '@roader/content';
import type { Quality } from '../api.ts';
import type { Etapes, Grp } from './geo.ts';
import { bande, fresque } from './motifs.ts';
import { dessiner } from './autocollants.ts';

const PAD = 0.06;
export const livSize = (q: Quality) => (q === 'haut' ? 1536 : q === 'moyen' ? 1024 : 512);
/** Place des quatre faces dans la texture, en mètres. */
export interface Plan { S: number; k: number; len: number; wid: number; hei: number; row: number }
export function planOf(s: ModuleSpec, S: number): Plan { const row = s.hei + PAD * 2, w = Math.max(s.len + PAD * 2 + 0.3, (s.wid + PAD * 2 + 0.3) * 2), k = S / Math.max(w, row * 3); return { S, k, len: s.len, wid: s.wid, hei: s.hei, row }; }
/** Coordonnées de texture d'un sommet selon la face dominante. Les panneaux tournés vers le ciel prennent la couleur de base. */
export function livUv(p: Plan, face: 'g' | 'd' | 'av' | 'ar' | 'haut', x: number, y: number, z: number): [number, number] {
  const E = 0.15, vy = Math.min(p.hei + PAD * 0.9, Math.max(-PAD * 0.9, y)); let u = 0, row = 0, v = p.hei + PAD - vy;
  if (face === 'g' || face === 'd') { u = PAD + E + p.len / 2 - z; row = face === 'g' ? 0 : 1; }
  else { row = 2; u = PAD + E + (face === 'av' ? p.wid / 2 - x : p.wid + PAD * 2 + 2 * E + p.wid / 2 + x); }
  if (face === 'haut') { row = 2; u = p.S / p.k - 0.03; v = 0.2; }
  const X = u * p.k, Y = (row * p.row + v) * p.k; return [X / p.S, 1 - Y / p.S];
}
/** Choix de face par triangle, pour que rien ne s'étire à cheval sur deux projections. */
export function splitFaces(g: Grp): { g: Grp; face: Uint8Array } {
  const o: Grp = { mat: g.mat, pos: [], nor: [], uv: [], idx: [] }, face: number[] = [], seen = new Map<number, number>();
  for (let i = 0; i < g.idx.length; i += 3) {
    let x = 0, y = 0, z = 0; for (let k = 0; k < 3; k++) { const a = g.idx[i + k]! * 3; x += g.nor[a]!; y += g.nor[a + 1]!; z += g.nor[a + 2]!; }
    const ax = Math.abs(x), az = Math.abs(z), f = y > Math.max(ax, az) * 1.25 ? 4 : ax >= az ? (x < 0 ? 0 : 1) : z > 0 ? 2 : 3;
    for (let k = 0; k < 3; k++) { const a = g.idx[i + k]!, key = a * 5 + f; let b = seen.get(key); if (b === undefined) { b = o.pos.length / 3; seen.set(key, b); o.pos.push(g.pos[a * 3]!, g.pos[a * 3 + 1]!, g.pos[a * 3 + 2]!); o.nor.push(g.nor[a * 3]!, g.nor[a * 3 + 1]!, g.nor[a * 3 + 2]!); face.push(f); } o.idx.push(b); }
  }
  return { g: o, face: Uint8Array.from(face) };
}
export const FACES = ['g', 'd', 'av', 'ar', 'haut'] as const;

const n1 = (i: number, s: number) => { const n = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return n - Math.floor(n); };
const melange = (a: string, b: string, k: number) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
/** Fresque : `d` va de 0 (capot de tête) à `total`. Dessinée en mètres, y vers le haut converti par l'appelant. */
function* mural(g: CanvasRenderingContext2D, m: NonNullable<Paint['mural']>, d0: number, d1: number, hei: number): Etapes {
  const [C, A, K] = m.colors /* premier plan, soleil, crêtes : le même ordre que l'atelier */, B = melange(A, K, 0.45), base = Math.min(0.62, hei * 0.42), Y = (y: number) => hei - y, top = Math.min(hei * 0.62, 1.35), total = Math.max(m.total, 4), pas = total / Math.max(1, Math.round(total / 4.6));
  g.save();
  const suns = (y: number, r: number, bands: boolean) => { for (let i = -1; i * pas < total + pas; i++) { const cx = (i + 0.72) * pas; if (cx < d0 - r || cx > d1 + r) continue; g.fillStyle = A; g.beginPath(); g.arc(cx, Y(y), r, 0, 7); g.fill(); if (bands) { g.save(); g.globalCompositeOperation = 'source-over'; g.beginPath(); g.arc(cx, Y(y), r, 0, 7); g.clip(); g.fillStyle = B; for (let k = 0; k < 4; k++) g.fillRect(cx - r, Y(y - r * (0.18 + k * 0.22)), r * 2, r * (0.035 + k * 0.018)); g.restore(); } } };
  const bandes = (y: number) => { [A, B].forEach((c, i) => { g.fillStyle = c; g.fillRect(d0 - 0.4, Y(y - i * 0.05), d1 - d0 + 0.8, 0.045); }); };
  if (m.motif === 'sommets') {
    const r = Math.min(0.52, (top - base) * 0.62); suns(base + r * 0.78, r, true);
    // ligne de crête continue : sommets tous les 0,55 m, hauteur tirée d'un bruit fixe
    const st = 0.46, H = (i: number) => base + (top - base) * (i % 2 ? 0.40 + 0.42 * n1(i, 1) : 0.08 + 0.14 * n1(i, 2)), i0 = Math.floor(d0 / st) - 2, i1 = Math.ceil(d1 / st) + 2;
    g.fillStyle = C; g.beginPath(); g.moveTo(i0 * st, Y(base - 0.02)); for (let i = i0; i <= i1; i++) g.lineTo((i + 0.3 * n1(i, 3)) * st, Y(H(i))); g.lineTo(i1 * st, Y(base - 0.02)); g.fill();
    g.fillStyle = K; for (let i = i0; i <= i1; i++) if (((i % 2) + 2) % 2 === 1) { const x = (i + 0.3 * n1(i, 3)) * st, h = H(i), k = (h - base), w = st * 0.9; g.beginPath(); g.moveTo(x, Y(h)); g.lineTo(x + w * 0.40, Y(h - k * 0.44)); g.lineTo(x + w * 0.2, Y(h - k * 0.38)); g.lineTo(x + w * 0.26, Y(h - k * 0.74)); g.lineTo(x + w * 0.04, Y(h - k * 0.42)); g.lineTo(x - w * 0.14, Y(h - k * 0.70)); g.lineTo(x - w * 0.13, Y(h - k * 0.36)); g.lineTo(x - w * 0.34, Y(h - k * 0.48)); g.fill(); }
    bandes(base);
  } else if (m.motif === 'vagues') {
    [K, A, C].forEach((c, k) => { g.fillStyle = c; g.beginPath(); g.moveTo(d0 - 0.4, Y(base - 0.3)); for (let x = d0 - 0.4; x <= d1 + 0.4; x += 0.06) g.lineTo(x, Y(base + 0.42 - k * 0.2 + 0.11 * Math.sin(x * 3.1 + k * 1.4) + 0.04 * Math.sin(x * 7.3 + k))); g.lineTo(d1 + 0.4, Y(base - 0.3)); g.fill(); });
  } else if (m.motif !== 'soleil') yield* fresque(g, m.motif, m.colors, d0, d1, total, base, top, Y);
  else {
    const r = Math.min(0.5, (top - base) * 0.6); for (let i = -1; i * pas < total + pas; i++) { const cx = (i + 0.72) * pas; g.fillStyle = B; for (let k = 0; k < 16; k++) { const a = Math.PI * k / 16, b = a + Math.PI / 32; g.beginPath(); g.moveTo(cx, Y(base)); g.lineTo(cx + Math.cos(a) * r * 2.4, Y(base + Math.sin(a) * r * 2.0)); g.lineTo(cx + Math.cos(b) * r * 2.4, Y(base + Math.sin(b) * r * 2.0)); g.fill(); } }
    g.save(); g.beginPath(); g.rect(d0 - 1, 0, d1 - d0 + 2, Y(base)); g.clip(); suns(base, r, false); g.restore(); g.fillStyle = C; g.fillRect(d0 - 0.4, Y(base), d1 - d0 + 0.8, 0.09); bandes(base - 0.11);
  }
  g.restore();
}
export class Livery {
  tex: DynamicTexture; plan: Plan;
  constructor(scene: Scene, spec: ModuleSpec, q: Quality) { const S = livSize(q); this.plan = planOf(spec, S); this.tex = new DynamicTexture('livree', { width: S, height: S }, scene, true); this.tex.anisotropicFilteringLevel = 8; this.tex.wrapU = this.tex.wrapV = 0; }
  /** marques visibles dans l'image */ marques: Mark[] = []; private spec: ModuleSpec | null = null;
  private bande: HTMLCanvasElement | null = null;
  /** Livrée neuve : peinte face par face, puis envoyée par bandes de moins d'un mégaoctet. */
  *peindre(spec: ModuleSpec, marks: Mark[], envoi: (octets: number) => void): Etapes {
    const S = this.plan.S, h = Math.min(S, Math.floor(8e5 / (S * 4))); this.spec = spec; this.marques = marks; yield* this.tracer(spec, marks, null);
    if (!this.reserver()) { this.tex.update(true); envoi(S * S * 4); return; } yield;
    for (let y = 0; y < S; y += h) { this.morceau(0, y, S, Math.min(h, S - y)); envoi(S * Math.min(h, S - y) * 4); yield; }
    this.reduire(); yield;
  }
  /** Ne repeint que les alentours des marques qui changent. */
  *tacher(marks: Mark[], changees: readonly Mark[], envoi: (octets: number) => void): Etapes {
    const p = this.plan, S = p.S, E = 0.15, spec = this.spec; if (!spec) return; this.marques = marks;
    for (const m of changees) {
      const row = m.side === 'gauche' ? 0 : m.side === 'droite' ? 1 : 2, u = row < 2 ? PAD + E + spec.len / 2 - m.at : PAD + E + (m.side === 'avant' ? spec.wid / 2 - m.at : spec.wid + PAD * 2 + 2 * E + spec.wid / 2 + m.at), v = row * p.row + PAD + spec.hei - m.y, R = (0.12 + m.force * 0.34) * 1.4 + 0.02;
      const x0 = Math.max(0, Math.floor((u - R) * p.k)), y0 = Math.max(0, Math.floor((v - R) * p.k)), w = Math.min(S, Math.ceil((u + R) * p.k)) - x0, h = Math.min(S, Math.ceil((v + R) * p.k)) - y0; if (w <= 0 || h <= 0) continue;
      yield* this.tracer(spec, marks, [x0, y0, w, h]); if (!this.gl()) { this.tex.update(true); envoi(S * S * 4); return; } this.morceau(x0, y0, w, h); envoi(w * h * 4); yield;
    }
    this.reduire();
  }
  // WebGL direct : Babylon ne sait renvoyer qu'une image entière
  private gl(): { g: WebGL2RenderingContext; e: { _bindTextureDirectly(t: number, x: unknown, a?: boolean, b?: boolean): boolean; _unpackFlipY(v: boolean): void }; t: InternalTexture } | null { const e = this.tex.getScene()!.getEngine() as unknown as { _gl?: WebGL2RenderingContext } & NonNullable<ReturnType<Livery['gl']>>['e'], t = this.tex.getInternalTexture(); return e._gl && t ? { g: e._gl, e, t } : null; }
  private reserver() { const q = this.gl(); if (!q) return false; const { g, e, t } = q, S = this.plan.S; e._bindTextureDirectly(g.TEXTURE_2D, t, true, true); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, S, S, 0, g.RGBA, g.UNSIGNED_BYTE, null); e._bindTextureDirectly(g.TEXTURE_2D, null); t.invertY = true; return true; }
  private morceau(x: number, y: number, w: number, h: number) {
    const { g, e, t } = this.gl()!, c = this.bande ??= document.createElement('canvas'), S = this.plan.S; c.width = w; c.height = h; c.getContext('2d')!.drawImage((this.tex.getContext() as CanvasRenderingContext2D).canvas, x, y, w, h, 0, 0, w, h);
    e._bindTextureDirectly(g.TEXTURE_2D, t, true, true); e._unpackFlipY(true); g.texSubImage2D(g.TEXTURE_2D, 0, x, S - y - h, g.RGBA, g.UNSIGNED_BYTE, c); e._bindTextureDirectly(g.TEXTURE_2D, null);
  }
  private reduire() { const { g, e, t } = this.gl()!; e._bindTextureDirectly(g.TEXTURE_2D, t, true, true); g.generateMipmap(g.TEXTURE_2D); e._bindTextureDirectly(g.TEXTURE_2D, null); t.isReady = true; }
  /** Dessine tout, ou seulement ce qui tombe dans `zone` (pixels). */
  private *tracer(spec: ModuleSpec, marks: Mark[], zone: [number, number, number, number] | null): Etapes {
    const p = this.plan, g = this.tex.getContext() as CanvasRenderingContext2D, P = spec.paint, E = 0.15, hl = spec.len / 2, W = p.S / p.k;
    // l'opacité porte la brillance : satin mat, émail net, nacre et alu très lisses
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); if (zone) { g.beginPath(); g.rect(...zone); g.clip(); } g.globalAlpha = 1; g.fillStyle = P.base; g.fillRect(0, 0, p.S, p.S);
    const metric = (row: number, off: number) => g.setTransform(p.k, 0, 0, p.k, off * p.k, (row * p.row + PAD) * p.k);
    const clipRow = (row: number, x0: number, w: number) => { g.save(); g.setTransform(p.k, 0, 0, p.k, 0, 0); g.beginPath(); g.rect(x0, row * p.row, w, p.row); g.clip(); };
    /* portion à repeindre, en mètres depuis `off` */ const borne = (off: number, a: number, b: number): [number, number] => (zone ? [Math.max(a, zone[0] / p.k - off - 0.05), Math.min(b, (zone[0] + zone[2]) / p.k - off + 0.05)] : [a, b]);
    const tout = (_: number, a: number, b: number): [number, number] => [a, b], ancien = (k: string) => k === 'sommets' || k === 'vagues' || k === 'soleil';
    const stripes = function* (off: number, w0: number, w1: number): Etapes { for (const s of P.stripes) { const y = spec.hei - s.y - s.h / 2, [a, b] = borne(off, w0, w1); if (b <= a) continue; if (s.motif) yield* bande(g, s.motif, a, b, y, s.h, s.color, s.color2 ?? P.base); else { g.fillStyle = s.color; g.fillRect(w0, y, w1 - w0, s.h); } } };
    const car = spec.kind === 'utilitaire';
    for (const row of [0, 1]) {
      clipRow(row, 0, W); metric(row, PAD + E); yield* stripes(PAD + E, -1, spec.len + 1);
      if (P.mural) { g.save(); g.translate(-P.mural.phase, 0); const from = P.mural.phase + (car ? 1.5 : 0); if (car) { g.beginPath(); g.rect(from - 9, 0, 9.0, spec.hei); g.rect(from, 0, 99, spec.hei); g.clip(); } const [a, b] = (ancien(P.mural.motif) ? tout : borne)(PAD + E, -0.2, spec.len + 0.2); if (b > a) yield* mural(g, P.mural, P.mural.phase + a, P.mural.phase + b, spec.hei); g.restore(); }
      if (P.text) {
        const h = Math.min(0.24, spec.hei * 0.14), y = spec.hei - (car ? 1.24 : Math.min(spec.hei * 0.5, 1.2)); g.save(); g.translate(car ? spec.len * 0.62 : spec.len * 0.5, y); if (row === 1) g.scale(-1, 1);
        g.font = `700 100px "Barlow Condensed","Roboto Condensed","Arial Narrow",Arial,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; const tw = g.measureText(P.text).width / 100 * h, f = Math.min(1, (spec.len * 0.7) / Math.max(tw, 0.01)); g.scale(h * f / 100, h * f / 100);
        const L = parseInt(P.base.slice(1, 3), 16) * 0.3 + parseInt(P.base.slice(3, 5), 16) * 0.6 + parseInt(P.base.slice(5, 7), 16) * 0.1; g.fillStyle = L > 128 ? '#23433c' : '#f1e4c6'; g.fillText(P.text, 0, 0); g.restore();
      }
      g.restore(); if (!zone) yield;
    }
    for (const k of [0, 1]) { const w = spec.wid + PAD * 2 + 2 * E, x0 = k * w; clipRow(2, x0, Math.min(w, W - x0 - 0.06)); metric(2, x0 + PAD + E); yield* stripes(x0 + PAD + E, -1, spec.wid + 1);
      if (P.mural && !(car && k === 0)) { g.save(); const c = P.mural.phase + (k ? spec.len : 0); g.translate(-c, 0); const [a, b] = (ancien(P.mural.motif) ? tout : borne)(x0 + PAD + E, -0.2, spec.wid + 0.2); if (b > a) yield* mural(g, P.mural, c + a, c + b, spec.hei); g.restore(); } g.restore(); }
    // autocollants : posés sur la fresque, sous les éraflures ; à l'endroit vus du dehors
    for (const c of P.autocollants ?? []) {
      const flanc = c.cote === 'gauche' || c.cote === 'droite', row = c.cote === 'gauche' ? 0 : c.cote === 'droite' ? 1 : 2, u = flanc ? PAD + E + hl - c.at : PAD + E + (c.cote === 'avant' ? spec.wid / 2 - c.at : spec.wid + PAD * 2 + 2 * E + spec.wid / 2 + c.at);
      clipRow(row, 0, W); metric(row, 0); g.translate(u, spec.hei - c.y); if (row === 1) g.scale(-1, 1); g.rotate(c.r * Math.PI / 180); g.scale(c.s, c.s); dessiner(g, c.motif, c.color, c.color2); g.restore();
    }
    // tôles tournées vers le ciel : base pour la voiture, teinte de pavillon pour les cellules
    g.setTransform(p.k, 0, 0, p.k, 0, 0); g.fillStyle = car ? P.base : P.roof; g.fillRect(W - 0.06, 2 * p.row, 0.06, p.row);
    // éraflures : apprêt clair, traits et creux ombré
    for (const m of marks) {
      const side = m.side === 'gauche' || m.side === 'droite', row = m.side === 'gauche' ? 0 : m.side === 'droite' ? 1 : 2, u = side ? PAD + E + hl - m.at : PAD + E + (m.side === 'avant' ? spec.wid / 2 - m.at : spec.wid + PAD * 2 + 2 * E + spec.wid / 2 + m.at), R = 0.12 + m.force * 0.34;
      clipRow(row, 0, W); metric(row, 0); const cy = spec.hei - m.y, gr = g.createRadialGradient(u, cy - R * 0.2, R * 0.1, u, cy, R); gr.addColorStop(0, 'rgba(15,18,16,.34)'); gr.addColorStop(0.7, 'rgba(15,18,16,.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(u - R, cy - R, R * 2, R * 2);
      for (let i = 0; i < 9 + m.force * 14; i++) { const a = n1(i, m.id) - 0.5, b = n1(i, m.id + 5) - 0.5, l = R * (0.3 + n1(i, m.id + 9) * 0.9); g.strokeStyle = i % 3 ? '#9b8f80' : '#c9bfae'; g.lineWidth = 0.003 + 0.009 * n1(i, m.id + 2); g.globalAlpha = 0.75; g.beginPath(); g.moveTo(u + a * R * 1.5 - l / 2, cy + b * R * 1.1); g.lineTo(u + a * R * 1.5 + l / 2, cy + b * R * 1.1 + (a * b) * 0.1); g.stroke(); } g.restore();
    }
    g.restore();
  }
  dispose() { this.tex.dispose(); this.bande = null; }
}
