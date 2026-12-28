/** Place des objets tenus et posés : ils longent ce qui les gêne au lieu de le traverser. Mêmes règles chez chaque joueur et au serveur. */
import type { ItemEnt, ModuleSpec, Vec3 } from '@roader/content';
import { RAPIER, WALK_GROUPS, type Sim } from './sim.ts';
import { checkPlace } from './regles.ts';

export interface Portee { /** mètres vers le corps, à l'horizontale */ recul: number; /** mètres vers le bas */ baisse: number }
/** Un objet tenu ne rentre jamais plus près que ça de l'axe du corps. */
const CORPS = 0.16, BAISSE = [0, 0.14, 0.28] as const, PAS = 6;
let forme: { k: string; f: RAPIER.Cuboid } | null = null;
/**
 * De combien rapprocher du corps un objet tenu pour qu'il n'entre ni dans un mur, ni dans une carrosserie, ni dans un autre joueur.
 * `p` est le milieu voulu de sa boîte, `q` son orientation, `demi` ses demi-tailles : le tout dans le monde. `autres` : pieds des autres joueurs.
 * Sans mémoire : à l'appelant de lisser. Rien de chargé autour : rien à éviter.
 */
export function portee(sim: Sim, oeil: Vec3, p: Vec3, q: readonly [number, number, number, number], demi: Vec3, autres: readonly Vec3[] = []): Portee {
  const dx = p[0] - oeil[0], dz = p[2] - oeil[2], plat = Math.hypot(dx, dz), max = Math.max(0, plat - CORPS); if (!(max > 0.01)) return { recul: 0, baisse: 0 };
  const ux = dx / plat, uz = dz / plat, h: Vec3 = [Math.max(0.01, Math.min(0.42, demi[0] - 0.01)), Math.max(0.01, Math.min(0.42, demi[1] - 0.01)), Math.max(0.01, Math.min(0.42, demi[2] - 0.01))], k = h.join();
  if (forme?.k !== k) forme = { k, f: new RAPIER.Cuboid(...h) };
  // demi-largeur de la boîte le long d'une direction horizontale
  const [a, b, c, d] = q, axe = (x: number, z: number) => Math.abs((1 - 2 * (b * b + c * c)) * x + 2 * (a * c - b * d) * z) * h[0] + Math.abs(2 * (a * b - c * d) * x + 2 * (b * c + a * d) * z) * h[1] + Math.abs(2 * (a * c + b * d) * x + (1 - 2 * (a * a + b * b)) * z) * h[2];
  const gene = (r: number, y: number) => { const v: Vec3 = [p[0] - ux * r, p[1] - y, p[2] - uz * r];
    for (const j of autres) { const x = v[0] - j[0], z = v[2] - j[2], l = Math.hypot(x, z); if (v[1] + h[1] > j[1] && v[1] - h[1] < j[1] + 1.8 && l < 0.24 + (l > 1e-3 ? axe(x / l, z / l) : 0)) return true; }
    return sim.touche(v, [...q], forme!.f, WALK_GROUPS); };
  // un mur mince entre l'œil et l'objet : la boîte peut être libre, mais de l'autre côté
  const dy = p[1] - oeil[1], l = Math.hypot(plat, dy), m = sim.rayon(oeil, [dx / l, dy / l, dz / l], l, WALK_GROUPS), debut = m && m.t > 0.02 ? Math.min(max, (l - m.t) * plat / l + axe(ux, uz)) : 0;
  for (const y of BAISSE) {
    if (!gene(debut, y)) return { recul: debut, baisse: y };
    for (let i = 1; i <= PAS; i++) { const r = debut + (max - debut) * i / PAS; if (gene(r, y)) continue;
      let non = debut + (max - debut) * (i - 1) / PAS, oui = r; for (let n = 0; n < 4; n++) { const t = (non + oui) / 2; if (gene(t, y)) non = t; else oui = t; } return { recul: oui, baisse: y }; }
  }
  return { recul: max, baisse: 0 };
}

/** Directions d'essai, en anneaux de plus en plus larges : la première place libre est la plus proche. */
const TOURS = 16;
/** Place libre la plus proche du point voulu, à `max` mètres au plus. `non` dit ce qui gêne, ou null. */
export function glisser(p: Vec3, non: (p: Vec3) => string | null, max = 0.6, pas = 0.05, axe: Vec3 | null = null): Vec3 | null {
  if (!non(p)) return p;
  for (let r = pas; r <= max + 1e-6; r += pas) {
    if (axe) { for (const s of [1, -1]) { const v: Vec3 = [p[0] + axe[0] * r * s, p[1], p[2] + axe[2] * r * s]; if (!non(v)) return v; } continue; }
    for (let i = 0; i < TOURS; i++) { const a = i / TOURS * Math.PI * 2, v: Vec3 = [p[0] + Math.cos(a) * r, p[1], p[2] + Math.sin(a) * r]; if (!non(v)) return v; }
  }
  return null;
}
/** Ce qui se règle en décalant l'objet. Trop haut, trop en pente ou sans support : décaler n'y change rien. */
const DECALABLE = /gêne|porte doit rester libre|dépasse|baie est derrière|Trop près du bord|Pas assez de place/;
export const decalable = (why: string | null) => !!why && DECALABLE.test(why);
/** Dans un véhicule ou une caravane : même règle que `checkPlace`, avec glissement. Un objet mural longe sa paroi, un objet posé sur un meuble y reste. */
export function placerPres(spec: ModuleSpec, items: ItemEnt[], it: ItemEnt, p: Vec3, yaw: number, on: string | null, mural: boolean): { p: Vec3; why: string | null } {
  const non = (v: Vec3) => checkPlace(spec, items, it, v, yaw, on), why = non(p); if (!decalable(why)) return { p, why };
  const g = glisser(p, non, 0.6, 0.05, mural ? [Math.abs(Math.cos(yaw)), 0, Math.abs(Math.sin(yaw))] : null); return g ? { p: g, why: null } : { p, why };
}
