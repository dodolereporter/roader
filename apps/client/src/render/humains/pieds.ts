/** Pieds plantés : la pointe posée reste à sa place dans le monde, le genou s'adapte, le bassin descend si le sol se dérobe.
 *  En marche, l'appui vient de la foulée capturée ; à l'arrêt, un pied loin de sa place refait un pas. Rien ne saute : chaque pied garde sa vitesse d'un état à l'autre. */
import { axe, borne, doux, mulQ, type Q, ressort, rotQ, slerpQ, Suiveur, type V } from './math.ts';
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
export interface Foulee { /** part de déplacement, 0 à 1 */ mouv: number; /** direction du pas, repère du personnage */ dx: number; dz: number; echelle: number; /** direction dans laquelle marche le clip joué */ cx: number; cz: number; /** appui de chaque pied, 0 en l'air, 1 posé */ appuis: [number, number]; /** 0 lent, 1 en sprint */ vite: number; actif: number; /** part de semelle remise à plat, par pied */ plat?: [number, number]; /** approche du talon, par pied, et relevé de la pointe au contact, radians */ attaque?: [number, number]; pointe?: number; /** part retirée à la remontée du pied derrière */ calme?: number }
export interface Appui { cheville: V; q: Q; lacet: number }
interface Pied { tenu: boolean; rate: boolean; /** ancre */ x: number; z: number; cap: number; /** affiché, et sa vitesse */ p: V; v: V; /** écart avec la foulée et sa vitesse */ o: V; w: V; /** place voulue à l'image précédente */ a: V; /** pas de replacement */ t: number; d: number; de: V; dv: V; h0: number; haut: number; /** 1 semelle au sol, 0 hauteur du clip */ colle: number; /** levée du pas de replacement et sa vitesse */ l: [number, number]; g: [number, number]; pente: number; /** pointe relevée à l'approche du sol, et sa vitesse */ att: [number, number]; /** ouverture du pied à la pose, et écart tenu avec la foulée */ ouv: number | null; vr: [number, number]; /** marche d'escalier en vue, 0 à 1 */ haute: number }

const S = ['.L', '.R'] as const, neufPied = (): Pied => ({ tenu: false, rate: false, x: 0, z: 0, cap: 0, p: [0, 0, 0], v: [0, 0, 0], o: [0, 0, 0], w: [0, 0, 0], a: [0, 0, 0], t: -1, d: 0.3, de: [0, 0, 0], dv: [0, 0, 0], h0: 0, haut: 0, colle: 1, l: [0, 0], g: [0, 0], pente: 0, att: [0, 0], ouv: null, vr: [0, 0], haute: 0 });
/** Départ et arrivée sans à-coup ; `elan` ajoute la vitesse de départ. */
const pousse = (u: number) => u * u * u * (10 + u * (6 * u - 15)), elan = (u: number) => u - u * u * u * (6 - u * (8 - 3 * u));
/** À l'arrêt, le pied ne garde que son cap : ni pointe basse, ni tranche. */
const droite = (q: Q, w: number): Q => { if (w < 0.005) return q; const v = rotQ(q, [0, 0, 1]); return slerpQ(q, axe(0, 1, 0, Math.atan2(v[0], v[2])), borne(w)); };
export class Pieds {
  private p = S.map(neufPied); private neuf = true; private avant: V = [0, 0, 0]; private bouge = false; private sy = new Suiveur(15, 7); private marche = 0; /** secondes de marche sans arrêt */ private lance = 0; private bas: [number, number] = [0, 0];

  /** retour d'un saut : 1 au contact, sur l'avant du pied, 0 le talon redescendu */ recu = 0;
  /** part de chaque pied remise à plat */ readonly aplati = [0, 0];
  oublier() { this.neuf = true; this.reprise = null; }
  /** Au retour au sol, les pieds se plantent là où ils arrivent (pointes, repère du monde). */
  private reprise: V[] | null = null; atterrir(p: V[]) { this.neuf = true; this.reprise = p; }
  /** part d'escalier : 1 quand les pieds changent franchement de hauteur */ get marches() { return Math.max(this.p[0]!.haute, this.p[1]!.haute); }
  poses() { return this.p.map((q) => q.tenu); }
  /** Cible de chaque cheville, dans le repère du personnage, d'après la pose courante du squelette. */
  calculer(s: Squelette, R: Repere, f: Foulee, dt: number, sol: Sol | null, tol = 1): Appui[] {
    const o = R.vers([0, 0, 0]); if (Math.hypot(o[0] - this.avant[0], o[2] - this.avant[2]) > 1.2) this.neuf = true; const monte = o[1] - this.avant[1]; this.avant = o; const neuf = this.neuf; this.recu = neuf ? (this.reprise ? 1 : 0) : this.recu * Math.exp(-dt * 13); const idt = 1 / Math.max(dt, 1e-3);
    // une marche franchie d'un coup par la physique est lissée pour le bassin
    if (neuf || Math.abs(o[1] - this.sy.x) > 0.6) this.sy.poser(o[1]); this.marche = sol ? borne(this.sy.pas(o[1], dt) - o[1], -0.45, 0.45) : 0;
    this.bouge = f.mouv > (this.bouge ? 0.2 : 0.35); this.lance = this.bouge ? this.lance + dt : 0; const { bouge } = this, cap = R.cap, l: Appui[] = [], w = f.mouv, { cx, cz } = f; let creux = 0;
    S.forEach((c, i) => {
      const a = s.idx['foot' + c]!, b = s.idx['toe2-1' + c]!, F = s.p(a), B = s.p(b), ra = s.r(a), rb = s.r(b), q0 = droite(s.q(a), (this.aplati[i] = Math.max(1 - f.mouv, f.plat?.[i] ?? 0) * (1 - this.recu))), h = B[1] - rb[1], e = (F[0] - ra[0]) * cx + (F[2] - ra[2]) * cz, p = this.p[i]!, autre = this.p[1 - i]!;
      // l'enjambée du clip est étirée et tournée dans la direction réelle ; posé, le pied ne pénètre ni ne flotte
      const ex = (f.dx * f.echelle - cx) * e * w, ez = (f.dz * f.echelle - cz) * e * w, ap = bouge ? f.appuis[i]! : 0; p.colle = neuf ? (bouge ? ap : 1) : p.colle + ((bouge ? ap : 1) - p.colle) * (1 - Math.exp(-dt * 38)); const dy = -h * (h < 0 ? 1 : p.colle), bras = rotQ(q0, [rb[0] - ra[0], rb[1] - ra[1], rb[2] - ra[2]]), /* cheville replacée au-dessus de la pointe : la semelle est à plat */ ch0: V = [B[0] - bras[0] + ex, B[1] - bras[1] + dy, B[2] - bras[2] + ez], pt: V = [B[0] + ex, B[1] + dy, B[2] + ez], A0 = R.vers(pt), A: V = [A0[0], A0[2], cap], vA: V = [(A[0] - p.a[0]) * idt, (A[1] - p.a[1]) * idt, angle(A[2] - p.a[2]) * idt];
      let libere = false; const lacher = () => { p.tenu = false; p.t = -1; for (const k of [0, 1, 2] as const) { p.o[k] = k === 2 ? angle(p.p[2] - A[2]) : p.p[k] - A[k]; p.w[k] = borne(p.v[k] - vA[k], -11, 11); } libere = true; }, tenir = () => { p.tenu = true; p.t = -1; p.x = A[0] + p.o[0]; p.z = A[1] + p.o[1]; p.cap = A[2] + p.o[2]; };
      const partir = () => { p.tenu = false; p.t = 0; p.de = [...p.p]; p.dv = [borne(p.v[0], -6, 6), borne(p.v[1], -6, 6), borne(p.v[2], -8, 8)]; p.h0 = Math.max(0, p.haut - (h + dy)); p.d = 0.27 + 0.14 * Math.min(1, Math.hypot(p.p[0] - A[0], p.p[1] - A[1]) / 0.4); };
      if (neuf) { const r = this.reprise?.[i]; p.o = r && Math.hypot(r[0] - A[0], r[2] - A[1]) < 0.4 ? [r[0] - A[0], r[2] - A[1], 0] : [0, 0, 0]; p.w = [0, 0, 0]; p.rate = false; if (!bouge || ap > 0) tenir(); else { p.tenu = false; p.t = -1; } }
      else if (bouge) {
        if (p.t >= 0) lacher(); if (!ap) p.rate = false;
        if (p.tenu && ((!ap && (autre.tenu || this.lance > 0.35)) || /* au premier pas, un pied reste toujours au sol */ Math.hypot(p.x - A[0], p.z - A[1]) > 0.2 + 0.12 * f.vite)) { p.rate = !!ap; lacher(); }
        if (!p.tenu && !libere) { const k = 13 + 9 * f.vite; for (const j of [0, 1, 2] as const) [p.o[j], p.w[j]] = ressort(p.o[j], p.w[j], 0, k, dt); if (ap && (!p.rate || Math.hypot(p.o[0], p.o[1]) < 0.06)) { p.rate = false; /* revenu à sa place, il se replante au lieu de glisser */ tenir(); } }
      } else {
        p.rate = false; if (!p.tenu && p.t < 0) { if (autre.t >= 0 && p.haut < 0.05) tenir(); else partir(); }
        if (p.tenu && autre.t < 0 && (Math.hypot(p.x - A[0], p.z - A[1]) > 0.075 * tol || Math.abs(angle(p.cap - A[2])) > 0.42 * tol)) partir();
        if (p.t >= 0) { p.t += dt / p.d; if (p.t >= 1) { p.o = [0, 0, 0]; tenir(); } }
      }
      let D: V, leve = 0; if (p.tenu) D = [p.x, p.z, p.cap]; else if (p.t >= 0) { const u = p.t, k = pousse(u), g = elan(u) * p.d, dd = Math.hypot(p.de[0] - A[0], p.de[1] - A[1]); D = [p.de[0] + (A[0] - p.de[0]) * k + p.dv[0] * g, p.de[1] + (A[1] - p.de[1]) * k + p.dv[1] * g, p.de[2] + angle(A[2] - p.de[2]) * k + p.dv[2] * g]; leve = p.h0 * (1 - k) + Math.sin(Math.PI * u) ** 2 * Math.min(0.075, 0.03 + dd * 0.16); } else D = [A[0] + p.o[0], A[1] + p.o[1], A[2] + p.o[2]];
      if (neuf) p.l = [0, 0]; else if (p.t >= 0) p.l = [leve, borne((leve - p.l[0]) * idt, -1.5, 1.5)]; else { /* pied reparti trop loin de sa place : il se lève, il ne traîne pas */ p.l = ressort(...p.l, p.tenu ? 0 : borne((Math.hypot(p.o[0], p.o[1]) - 0.08) * 0.45, 0, 0.07), p.tenu ? 22 : 34, dt); leve = Math.max(0, p.l[0]); }
      p.v = neuf ? [0, 0, 0] : [(D[0] - p.p[0]) * idt, (D[1] - p.p[1]) * idt, angle(D[2] - p.p[2]) * idt]; p.p = D; p.a = A; p.haut = h + dy + leve;

      // relief : hauteur sous la pointe et sous le talon ; pied en l'air, on anticipe le nez de marche
      // posé, le pied ne pivote plus : il garde l'ouverture qu'il avait en se posant
      const av0 = rotQ(q0, [0, 0, 1]), ouv = Math.atan2(av0[0], av0[2]); if (!p.tenu) p.ouv = null; else if (p.ouv === null) p.ouv = ouv + p.vr[0]; p.vr = p.ouv !== null ? [borne(angle(p.ouv - ouv), -0.4, 0.4) * (1 - doux(0.7, 1.1, Math.abs(Math.asin(borne(av0[1], -1, 1))))), 0] : ressort(...p.vr, 0, 14, dt);
      const dc = angle(D[2] - cap), T = axe(0, 1, 0, dc), P = R.depuis([D[0], o[1], D[1]]), Tq = axe(0, 1, 0, dc + p.vr[0]), br = rotQ(Tq, [ch0[0] - pt[0], 0, ch0[2] - pt[2]]), ch: V = [P[0] + br[0], ch0[1] + leve, P[2] + br[2]]; let q = mulQ(Tq, q0);
      if (sol) {
        const t = R.vers(ch), hp = sol(D[0], D[1]) - o[1], ht = sol(t[0], t[2]) - o[1]; let but = hp, pe = 0; const lg = Math.hypot(br[0], br[2]) || 0.1;
        if (!p.tenu) { const vx = Math.sin(cap) * f.dz + Math.cos(cap) * f.dx, vz = Math.cos(cap) * f.dz - Math.sin(cap) * f.dx, sg = 0.16 * f.mouv; but = Math.max(hp, ht, sol(D[0] + vx * sg, D[1] + vz * sg) - o[1], sol(D[0] + p.v[0] * 0.075, D[1] + p.v[1] * 0.075) - o[1]); /* le ressort a un temps de retard : on lui montre où le pied sera */ } else if (Math.abs(hp - ht) < 0.11) pe = Math.atan2(hp - ht, lg);
        but = borne(but, -0.55, 0.55); if (p.tenu) p.g[0] -= Math.abs(monte) < 0.07 ? monte : 0; /* posé, il ne suit pas le corps qui monte ou descend */ p.g = neuf ? [but, 0] : ressort(...p.g, but, p.tenu ? 34 : 24, dt); p.pente += (pe - p.pente) * (1 - Math.exp(-dt * 14)); ch[1] += p.g[0] - Math.sin(p.pente) * lg; if (Math.abs(p.pente) > 0.01) { const d = rotQ(axe(0, 1, 0, dc), [1, 0, 0]); q = mulQ(axe(d[0], d[1], d[2], -p.pente), q); }
        creux = i === 0 ? p.g[0] : Math.min(creux, p.g[0]);
      } else p.g = [0, 0];
      { const v = doux(0.8, 1.5, Math.abs(p.g[1])); p.haute = neuf ? v : p.haute + (v - p.haute) * (1 - Math.exp(-dt * (v > p.haute ? 14 : 4))); } // dans un escalier, le pied garde toute sa levée
      if ((f.calme ?? 0) > 0.002) { const k = f.calme! * (1 - p.haute), tt: V = [rb[0] - ra[0], rb[1] - ra[1], rb[2] - ra[2]], u = rotQ(q, tt), y = ch[1] + u[1] - rb[1] - p.g[0], a = Math.asin(borne(rotQ(q, [0, 0, 1])[1], -1, 1)) - p.pente, d = rotQ(T, [1, 0, 0]), q1 = a < 0 ? mulQ(axe(d[0], d[1], d[2], a * k), q) : q, w = rotQ(q1, tt); for (const j of [0, 1, 2] as const) ch[j] += u[j] - w[j]; ch[1] -= k * Math.max(0, y); q = q1; }
      // en marchant, le talon touche d'abord, pointe relevée ; le pied tourne autour du talon et se couche ensuite
      { const w = (f.attaque?.[i] ?? 0) * f.mouv * (1 - p.haute), a = Math.asin(borne(rotQ(q, [0, 0, 1])[1], -1, 1)); p.att = neuf ? [0, 0] : ressort(...p.att, w * Math.max(0, (f.pointe ?? -1) + p.pente - a), 50, dt); const x = Math.max(0, p.att[0]), leve2 = Math.max(0, a - p.pente) * f.mouv;
        if (x + leve2 > 0.002) { const d = rotQ(T, [1, 0, 0]), t: V = [0, -ra[1], -Math.abs(rb[2] - ra[2]) * 0.38], tt: V = [rb[0] - ra[0], rb[1] - ra[1], rb[2] - ra[2]], av = rotQ(q, [0, 0, 1]), plat = mulQ(axe(d[0], d[1], d[2], -p.pente), axe(0, 1, 0, Math.atan2(av[0], av[2]))), k = borne((x + a - p.pente) / 0.018), q1 = mulQ(axe(d[0], d[1], d[2], -x), q), u = rotQ(q, tt), u0 = rotQ(plat, tt), h0 = rotQ(plat, t), h = rotQ(q, t), h1 = rotQ(q1, t), u1 = rotQ(q1, tt); // pointe en l'air, on tourne autour du talon, là où il serait pied à plat ; sinon autour de la pointe
          for (const j of [0, 2] as const) { const A = u[j]! - u1[j]!; ch[j] += A + (u[j]! - u0[j]! + h0[j]! - h1[j]! - A) * k; } ch[1] += h[1] - h1[1] - x * 0.034; /* le talon de la chaussure est rond */ q = q1; } }
      if (f.actif < 1) for (const j of [0, 1, 2] as const) ch[j] = F[j] + (ch[j] - F[j]) * f.actif;
      l.push({ cheville: ch, q, lacet: dc });
    });
    this.neuf = false; this.reprise = null; const but = sol ? borne(creux, -0.45, 0.35) : 0; this.bas = neuf ? [but, 0] : ressort(...this.bas, but, 13, dt); return l;
  }
  /** Décalage vertical du bassin dû au relief. */
  get hauteur() { return this.bas[0] + this.marche * 0.6; }
}
