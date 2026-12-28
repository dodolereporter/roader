/** Pieds plantés : la pointe posée reste à sa place dans le monde, le genou s'adapte, le bassin descend si le sol se dérobe.
 *  À l'arrêt, un pied trop loin de sa place refait un pas (rotation sur place, départ, arrêt). */
import { axe, borne, conjQ, doux, mulQ, type Q, rotQ, type V } from './math.ts';
import type { Squelette } from './squelette.ts';

export type Sol = (x: number, z: number) => number;
/** Repère du personnage dans le monde : matrice rigide 4×4 de Babylon. */
export class Repere {
  m: ArrayLike<number> = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  vers(v: V): V { const { m } = this; return [m[0]! * v[0] + m[4]! * v[1] + m[8]! * v[2] + m[12]!, m[1]! * v[0] + m[5]! * v[1] + m[9]! * v[2] + m[13]!, m[2]! * v[0] + m[6]! * v[1] + m[10]! * v[2] + m[14]!]; }
  depuis(p: V): V { const { m } = this, x = p[0] - m[12]!, y = p[1] - m[13]!, z = p[2] - m[14]!; const e = 1 / (m[0]! ** 2 + m[1]! ** 2 + m[2]! ** 2 || 1); return [(m[0]! * x + m[1]! * y + m[2]! * z) * e, (m[4]! * x + m[5]! * y + m[6]! * z) * e, (m[8]! * x + m[9]! * y + m[10]! * z) * e]; }
  get cap() { return Math.atan2(this.m[8]!, this.m[10]!); }
}
export const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
interface Pied { pose: boolean; x: number; z: number; cap: number; ox: number; oz: number; oc: number; t: number; dx: number; dz: number; dc: number; g: number; pente: number }
export interface Foulee { /** part de déplacement, 0 à 1 */ mouv: number; /** direction du pas, repère du personnage */ dx: number; dz: number; echelle: number; /** rotation du bassin et des pieds vers la direction */ lacet: number; actif: number; course: boolean }
export interface Appui { cheville: V; q: Q; lacet: number }

const S = ['.L', '.R'] as const, SEUIL = 0.03;
export class Pieds {
  private p: Pied[] = S.map(() => ({ pose: false, x: 0, z: 0, cap: 0, ox: 0, oz: 0, oc: 0, t: -1, dx: 0, dz: 0, dc: 0, g: 0, pente: 0 })); private neuf = true; private avant: V = [0, 0, 0]; private marche = 0; bassin = 0;

  oublier() { this.neuf = true; }
  poses() { return this.p.map((q) => q.pose); }
  /** Cible de chaque cheville, dans le repère du personnage, d'après la pose courante du squelette. */
  calculer(s: Squelette, R: Repere, f: Foulee, dt: number, sol: Sol | null, tol = 1): Appui[] {
    const o = R.vers([0, 0, 0]), saut = Math.hypot(o[0] - this.avant[0], o[2] - this.avant[2]) > 1.2; if (saut) this.neuf = true;
    // une marche franchie d'un coup par la physique est lissée pour le bassin
    if (sol && !this.neuf) this.marche = borne(this.marche + this.avant[1] - o[1], -0.45, 0.45); else this.marche = 0; this.marche *= Math.exp(-dt * 9); this.avant = o;
    const cap = R.cap, l: Appui[] = [], bouge = f.mouv > 0.35; let bas = 0;
    const brut = S.map((c, i) => {
      const a = s.idx['foot' + c]!, b = s.idx['toe2-1' + c]!, F = s.p(a), B = s.p(b), r = s.r(a), g = i ? 1 : -1, e = F[2] - r[2], lat = Math.abs(f.dx), w = f.mouv;
      const nx = F[0] * (1 + 1.1 * lat * w) + f.dx * e * f.echelle * w, nz = F[2] * (1 - w) + (r[2] + f.dz * e * f.echelle) * w; const ddx = nx - F[0], ddz = nz - F[2], q = mulQ(axe(0, 1, 0, f.lacet), s.q(a)), bras = rotQ(axe(0, 1, 0, f.lacet), [B[0] - F[0], B[1] - F[1], B[2] - F[2]]);
      const ch: V = [F[0] + ddx, F[1], F[2] + ddz], pt: V = [ch[0] + bras[0], B[1], ch[2] + bras[2]]; void g; return { ch, pt, q, h: B[1] - s.r(b)[1] };
    });
    brut.forEach((k, i) => {
      const p = this.p[i]!, autre = this.p[1 - i]!, A = R.vers(k.pt), fc = cap + f.lacet; let lib = false;
      if (this.neuf) { p.pose = !bouge || k.h < SEUIL; p.x = A[0]; p.z = A[2]; p.cap = fc; p.ox = p.oz = p.oc = 0; p.t = -1; }
      if (bouge) {
        const touche = k.h < SEUIL;
        if (p.t >= 0) { p.t = -1; p.pose = false; }
        if (p.pose) { const d = Math.hypot(p.x - A[0], p.z - A[2]); if (!touche || d > 0.24) { p.pose = false; p.ox = p.x - A[0]; p.oz = p.z - A[2]; p.oc = angle(p.cap - fc); } }
        else { const d = Math.exp(-dt * (f.course ? 20 : 13)); p.ox *= d; p.oz *= d; p.oc *= d; if (touche) { p.pose = true; p.x = A[0] + p.ox; p.z = A[2] + p.oz; p.cap = fc + p.oc; } }
        lib = !p.pose;
      } else {
        if (!p.pose && p.t < 0) { p.t = 0; p.dx = A[0] + p.ox; p.dz = A[2] + p.oz; p.dc = fc + p.oc; }
        if (p.pose) { const d = Math.hypot(p.x - A[0], p.z - A[2]), c = Math.abs(angle(p.cap - fc)); if ((d > 0.075 * tol || c > 0.42 * tol) && autre.t < 0) { p.pose = false; p.t = 0; p.dx = p.x; p.dz = p.z; p.dc = p.cap; } }
        if (p.t >= 0) { p.t += dt / 0.3; if (p.t >= 1) { p.t = -1; p.pose = true; p.x = A[0]; p.z = A[2]; p.cap = fc; } }
      }
      let x: number, z: number, c: number, leve = 0; if (p.pose) { x = p.x; z = p.z; c = p.cap; } else if (p.t >= 0) { const u = doux(0, 1, p.t); x = p.dx + (A[0] - p.dx) * u; z = p.dz + (A[2] - p.dz) * u; c = p.dc + angle(fc - p.dc) * u; leve = Math.sin(p.t * Math.PI) * 0.055; } else { x = A[0] + p.ox; z = A[2] + p.oz; c = fc + p.oc; }

      // relief : hauteur sous la pointe et sous le talon ; pied en l'air, on anticipe le nez de marche
      const dc = angle(c - fc), T = axe(0, 1, 0, dc), P = R.depuis([x, o[1], z]), br = rotQ(T, [k.ch[0] - k.pt[0], 0, k.ch[2] - k.pt[2]]), ch: V = [P[0] + br[0], k.ch[1] + leve, P[2] + br[2]]; let q = mulQ(T, k.q);
      if (sol) {
        const t = R.vers(ch), hp = sol(x, z) - o[1], ht = sol(t[0], t[2]) - o[1]; let but = hp, pe = 0; const lg = Math.hypot(br[0], br[2]) || 0.1;
        if (lib || p.t >= 0) { const vx = Math.sin(cap) * f.dz + Math.cos(cap) * f.dx, vz = Math.cos(cap) * f.dz - Math.sin(cap) * f.dx, sg = 0.16 * f.mouv; but = Math.max(hp, ht, sol(x + vx * sg, z + vz * sg) - o[1]); } else if (Math.abs(hp - ht) < 0.11) pe = Math.atan2(hp - ht, lg);
        but = borne(but, -0.55, 0.55); p.g += (but - p.g) * (1 - Math.exp(-dt * (p.pose ? 26 : 17))); p.pente += (pe - p.pente) * (1 - Math.exp(-dt * 14)); ch[1] += p.g - Math.sin(p.pente) * lg; if (Math.abs(p.pente) > 0.01) { const d = rotQ(axe(0, 1, 0, f.lacet + dc), [1, 0, 0]); q = mulQ(axe(d[0], d[1], d[2], -p.pente), q); }
        bas = Math.min(bas, p.g); if (i === 0) bas = p.g; else bas = Math.min(this.p[0]!.g, p.g);
      }
      if (f.actif < 1) { const a = s.idx['foot' + S[i]!]!, F = s.p(a); for (let j = 0; j < 3; j++) ch[j] = F[j]! + (ch[j]! - F[j]!) * f.actif; }
      l.push({ cheville: ch, q, lacet: f.lacet + dc });
    });
    this.neuf = false; const but = sol ? borne(bas, -0.45, 0.35) : 0; this.bassin += (but - this.bassin) * (1 - Math.exp(-dt * 10)); return l;
  }
  /** Décalage vertical du bassin dû au relief. */
  get hauteur() { return (this.bassin + this.marche * 0.6); }
}
void conjQ;
