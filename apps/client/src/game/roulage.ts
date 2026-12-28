/** Ce que chaque roue fait au sol, et ce que chaque pot rejette : décide des poussières, embruns, traces, gravillons et fumées que le décor affiche. */
import { sortieEchappement, fumeeDe, layoutOf, mecaDe, isCar, bruitEchappement, type ModuleEnt, type Pose, type Vec3 } from '@roader/content';
import { toWorld } from '@roader/physics';
import type { Poussieres } from '../render/world/poussieres.ts';
import type { Traces } from '../render/world/traces.ts';

type RVB = readonly [number, number, number];
/** Teinte de la poussière, quantité à sec, teinte de la terre collée aux roues, part de gravillons. */
export const SOLS: Record<string, { c: RVB; sec: number; boue: RVB; colle: number; cailloux: number }> = {
  gravier: { c: [0.56, 0.51, 0.43], sec: 0.8, boue: [0.17, 0.14, 0.1], colle: 0.4, cailloux: 0.5 }, terre: { c: [0.5, 0.37, 0.25], sec: 1, boue: [0.13, 0.085, 0.05], colle: 1, cailloux: 0.12 },
  sable: { c: [0.74, 0.62, 0.45], sec: 0.95, boue: [0.36, 0.28, 0.18], colle: 0.45, cailloux: 0 }, neige: { c: [0.88, 0.92, 0.97], sec: 0.75, boue: [0.72, 0.77, 0.83], colle: 0.8, cailloux: 0 },
  herbe: { c: [0.44, 0.39, 0.27], sec: 0.22, boue: [0.12, 0.09, 0.05], colle: 0.7, cailloux: 0 }, boue: { c: [0.25, 0.18, 0.12], sec: 0.05, boue: [0.1, 0.07, 0.045], colle: 1, cailloux: 0 }, asphalte: { c: [0.6, 0.6, 0.6], sec: 0, boue: [0, 0, 0], colle: 0, cailloux: 0 },
};
/** Poussière levée par mètre parcouru, 0 à 1 : rien au pas, tout à 70 km/h, plus rien sur sol détrempé (la neige, elle, vole toujours). */
export const poussiereDe = (sol: string, v: number, humide: number) => { const s = SOLS[sol] ?? SOLS.asphalte!; return s.sec * Math.min(1, Math.max(0, (v - 1.5) / 17)) * (sol === 'neige' ? 1 : Math.max(0, 1 - humide * 1.8)); };
/** Brume d'eau derrière une roue sur chaussée mouillée : elle naît vers 30 km/h et croît avec le carré de la vitesse. */
export const embrunsDe = (sol: string, v: number, humide: number) => sol === 'asphalte' ? Math.min(1, Math.max(0, (v * v - 50) / 430)) * Math.min(1, Math.max(0, humide - 0.15) * 1.5) : 0;

interface Roue { p: Vec3; d: number; dt: number; boue: number; c: RVB }
export interface Vehicule { id: string; e: ModuleEnt; pose: Pose; v: number; sol: string; /** glissement de chaque roue, 1 à la limite d'adhérence */ glisse: number[] | null; charge: number; tourne: boolean; freine: boolean; inonde: boolean }
export class Roulage {
  private roues = new Map<string, Roue>(); private pots = new Map<string, number>();
  constructor(private po: Poussieres, private tr: Traces, /** sol sous un point : hauteur et normale */ private sous: (p: Vec3) => { y: number; n: Vec3 } | null) {}
  oublier(id: string) { this.pots.delete(id); for (const k of this.roues.keys()) if (k.startsWith(id + '/')) this.roues.delete(k); }
  /** Saleté ramassée ou perdue par la caisse, par seconde. */
  salir(sol: string, v: number, humide: number, pluie: number) { const s = SOLS[sol]; return Math.min(1, v / 14) * (sol === 'neige' || !s ? 0 : s.colle * (humide > 0.3 ? 0.016 : 0.007)) + embrunsDe(sol, v, humide) * 0.0025 - pluie * (0.004 + Math.min(1, v / 25) * 0.006); }
  passer(q: Vehicule, dt: number, humide: number, dehors: number) {
    const L = layoutOf(q.e.spec), sol = SOLS[q.sol] ? q.sol : 'asphalte', S = SOLS[sol]!, R = Math.random, va = Math.abs(q.v), f = toWorld(q.pose, [0, 0, 1]), av: Vec3 = [f[0] - q.pose.p[0], f[1] - q.pose.p[1], f[2] - q.pose.p[2]], sens = Math.sign(q.v) || 1;
    for (let i = 0; i < L.wheels.length; i++) {
      const w = L.wheels[i]!, cle = `${q.id}/${i}`, g = toWorld(q.pose, [w.x, 0, w.z]); let r = this.roues.get(cle); if (!r) { this.roues.set(cle, { p: g, d: 0, dt: 0, boue: 0, c: S.boue }); continue; }
      const d = Math.hypot(g[0] - r.p[0], g[2] - r.p[2]); r.p = g; if (d > 5 || q.inonde) continue; r.d += d; r.dt += dt;
      const derape = Math.max(0, Math.min(1, ((q.glisse?.[i] ?? (q.freine && va > 9 ? 0.9 : 0)) - 0.92) * 2.5)), arriere = w.z <= 0.2 ? 1 : 0.4;
      // un pas tous les 45 cm ; une roue qui patine sur place compte son temps
      if (r.d < 0.45 && !(derape > 0.3 && r.dt > 0.06)) continue; const m = Math.max(r.d, 0.2); r.d = r.dt = 0; const s = va > 0.3 || derape > 0 ? this.sous(g) : null; if (!s || Math.abs(s.y - g[1]) > 0.6) continue; const p: Vec3 = [g[0], s.y, g[2]], jet = (k: number, h: number, l = 1): Vec3 => [av[0] * q.v * k + (R() - 0.5) * l, h, av[2] * q.v * k + (R() - 0.5) * l];
      // traces : la roue se charge de terre dehors et la rend sur la chaussée
      if (sol === 'asphalte') { r.boue *= Math.exp(-m / 16); const gomme = derape * (1 - humide * 0.75) * Math.min(1, va / 4); if (gomme > r.boue) this.tr.roue(cle, p, s.n, 0.17, [0.012, 0.012, 0.013], gomme * 0.62); else this.tr.roue(cle, p, s.n, 0.18, r.c, r.boue * 0.8); }
      else { const mou = sol === 'neige' ? 1 : humide; r.c = S.boue; r.boue = Math.min(1, r.boue + m * 0.06 * S.colle * mou); this.tr.roue(cle, p, s.n, 0.2, S.boue, Math.min(0.7, S.colle * (0.12 + 0.5 * mou) + derape * 0.2)); }
      const dust = Math.max(poussiereDe(sol, va, humide), derape * S.sec * (1 - humide)) * arriere;
      for (let n = this.po.combien(dust * m * 1.5); n > 0; n--) this.po.grain({ p: [p[0] + (R() - 0.5) * 0.3, p[1] + 0.08, p[2] + (R() - 0.5) * 0.3], v: jet(0.28 + R() * 0.2, 0.5 + R() * 1.1 * (0.4 + dust), 1.4), vie: 1.6 + R() * 2.6 * (0.4 + dust), taille: 0.22, etale: 1.1 + R() * 1.7 * (0.4 + dust), teinte: S.c, alpha: 0.1 + 0.26 * dust });
      if (S.cailloux) for (let n = this.po.combien((derape + Math.min(1, va / 16) * 0.35) * S.cailloux * m); n > 0; n--) this.po.grain({ p: [p[0], p[1] + 0.05, p[2]], v: [av[0] * q.v * (0.55 - 0.6 * derape * sens) + (R() - 0.5) * 2.4, 0.8 + R() * 2.4, av[2] * q.v * (0.55 - 0.6 * derape * sens) + (R() - 0.5) * 2.4], vie: 0.5 + R() * 0.5, taille: 0.006 + R() * 0.011, teinte: [S.c[0] * 0.75, S.c[1] * 0.75, S.c[2] * 0.75], alpha: 1, dur: true });
      const eau = embrunsDe(sol, va, humide); if (eau > 0) { for (let n = this.po.combien(eau * m * 1.6); n > 0; n--) this.po.grain({ p: [p[0] + (R() - 0.5) * 0.25, p[1] + 0.12, p[2] + (R() - 0.5) * 0.25], v: jet(0.45 + R() * 0.25, 0.7 + R() * 1.5 * eau, 1.1), vie: 0.7 + R() * 1.1 * (0.5 + eau), taille: 0.2, etale: 0.7 + R() * 1.1 * eau, frein: 2.4, teinte: [0.8, 0.84, 0.88], alpha: 0.06 + 0.12 * eau });
        for (let n = this.po.combien(eau * m * 0.7); n > 0; n--) this.po.grain({ p: [p[0], p[1] + 0.1, p[2]], v: jet(0.5, 1 + R() * 2.2, 2.2), vie: 0.35 + R() * 0.4, taille: 0.004 + R() * 0.007, teinte: [0.9, 0.95, 1], alpha: 0.7, dur: true }); }
      // gomme brûlée
      if (sol === 'asphalte' && derape > 0.35) for (let n = this.po.combien(derape * (1 - humide) * Math.max(m, 0.4) * 1.2); n > 0; n--) this.po.grain({ p: [p[0], p[1] + 0.06, p[2]], v: jet(0.2, 0.4 + R() * 0.7), vie: 1.2 + R() * 1.6, taille: 0.18, etale: 1 + R(), teinte: [0.72, 0.73, 0.76], alpha: 0.13 * derape });
    }
    if (q.tourne && isCar(q.e.spec.kind)) this.fumer(q, dt, dehors, av);
  }
  /** Sortie du pot, au bout de la vraie ligne de chaque modèle, ou sous le plancher si la ligne est démontée. */
  private fumer(q: Vehicule, dt: number, dehors: number, av: Vec3) {
    const m = mecaDe(q.e), s = q.e.spec, f = fumeeDe(m, q.e.parts.moteur?.cond ?? 0.7, q.charge, dehors), libre = bruitEchappement(m), n0 = (this.pots.get(q.id) ?? 0) + dt * (8 + q.charge * 14 + f.noire * 16), R = Math.random, fort = Math.max(f.noire, f.bleue, f.blanche), noir = f.noire / Math.max(0.01, f.noire + f.bleue + f.blanche); this.pots.set(q.id, n0 % 1); if (fort < 0.03) return;
    const bout = sortieEchappement(s), haut = libre < 1 && bout[1] > 1.5 /* pot vertical d'un camion */, sorties: Vec3[] = libre >= 1 ? [[0.12, 0.25, s.len * 0.12]] : [bout, ...(libre > 0.35 ? [[-s.wid * 0.2, 0.25, -s.len * 0.12] as Vec3] : [])], t = f.noire + f.bleue + f.blanche, mix = (k: 0 | 1 | 2) => (0.09 * f.noire + [0.48, 0.55, 0.68][k]! * f.bleue + 0.9 * f.blanche) / t, c: RVB = [mix(0), mix(1), mix(2)];
    for (let n = this.po.combien(Math.floor(n0)); n > 0; n--) { const p = toWorld(q.pose, sorties[Math.floor(R() * sorties.length)]!); this.po.grain({ p, v: [av[0] * (q.v - (haut ? 0 : 1.6)) + (R() - 0.5) * 0.3, (haut ? 1.8 + q.charge * 1.4 : 0) + 0.12 + R() * 0.25 + noir * (0.45 + R() * 0.5), av[2] * (q.v - (haut ? 0 : 1.6)) + (R() - 0.5) * 0.3], vie: 1.1 + R() * 1.8 * (0.5 + fort), taille: 0.07, etale: 0.55 + R() * 1.1 * (0.4 + fort), frein: 2.2, teinte: c, alpha: 0.08 + (0.42 + 0.34 * noir) * fort }); }
  }
  /** Vapeur du radiateur qui bout, au nez du véhicule. */
  bouillir(q: Vehicule, dt: number, t: number) { if (t < 104) return; const k = Math.min(1, (t - 104) / 16); for (let n = this.po.combien(dt * (4 + 16 * k)); n > 0; n--) { const R = Math.random; this.po.grain({ p: toWorld(q.pose, [(R() - 0.5) * q.e.spec.wid * 0.6, 0.95, q.e.spec.len / 2 - 0.35]), v: [(R() - 0.5) * 0.5, 0.9 + R() * 1.1, (R() - 0.5) * 0.5], vie: 1.4 + R() * 1.6, taille: 0.1, etale: 0.7 + R() * 0.9, frein: 0.9, teinte: [0.92, 0.94, 0.96], alpha: 0.1 + 0.16 * k }); } }
  /** Gouttes qui entrent par une vitre baissée, sur la garniture et le bord du siège, jamais vers l'œil. */
  entrer(q: Vehicule, dt: number, pluie: number) { const st = q.e.state; for (const [k, on] of [[-1, st.vitreG], [1, st.vitreD]] as const) if (on) for (let n = this.po.combien(dt * pluie * (26 + Math.min(30, Math.abs(q.v)))); n > 0; n--) { const R = Math.random, w = q.e.spec, bord = toWorld(q.pose, [k * (w.wid / 2 - 0.1), w.hei * (0.62 + R() * 0.16), layoutOf(w).seats[0]!.z + 0.05 + R() * 0.45]), vers = toWorld(q.pose, [0, 0, 0]), dedans = toWorld(q.pose, [-k * (0.4 + R() * 0.7), 0, -0.1]); this.po.grain({ p: bord, v: [dedans[0] - vers[0] + (toWorld(q.pose, [0, 0, 1])[0] - vers[0]) * q.v, -0.6 - R(), dedans[2] - vers[2] + (toWorld(q.pose, [0, 0, 1])[2] - vers[2]) * q.v], vie: 0.28 + R() * 0.14, taille: 0.0022 + R() * 0.0022, teinte: [0.9, 0.95, 1], alpha: 0.55, dur: true }); } }
}
