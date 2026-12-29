/** « Me dégager » : le convoi repart droit, sur la chaussée la plus proche, dans le sens où il roulait, avec de la place devant. */
import type { Pose, Vec3 } from '@roader/content';
import { alongRoad, yawOf } from '@roader/physics';
import { actif, carcasses, distCarcasse, nearestRoad, niveauEau, treesIn, type Road } from '@roader/world';
import { ROCHER_SOLIDE, rochersDe } from '@roader/world/gen';
import { chevauche, emprise, libre, murs, type Emprise, type Gabarit } from './lieux.ts';

/** Mètres de chaussée libre exigés devant le pare-chocs. */
export const DEVANT = 40;
const LOIN = 240, CELLULE = 128;
/** Troncs et rochers autour d'un point : ils ne sont pas dans les constructions. */
function troncs(x: number, z: number, r: number): Emprise[] {
  const o: Emprise[] = []; for (let a = Math.floor((x - r) / CELLULE); a <= Math.floor((x + r) / CELLULE); a++) for (let b = Math.floor((z - r) / CELLULE); b <= Math.floor((z + r) / CELLULE); b++) for (const t of treesIn(a, b)) if (t.kind !== 2 && Math.hypot(t.x - x, t.z - z) < r) o.push({ x: t.x, z: t.z, hx: 0.45, hz: 0.45, yaw: 0 });
  if (actif) for (let a = Math.floor((x - r) / CELLULE); a <= Math.floor((x + r) / CELLULE); a++) for (let b = Math.floor((z - r) / CELLULE); b <= Math.floor((z + r) / CELLULE); b++) { const R = rochersDe(actif.gen as Parameters<typeof rochersDe>[0], a + actif.ox / CELLULE, b + actif.oz / CELLULE); for (let e = 0; e < R.length; e += 6) { const u = R[e]! - actif.ox, v = R[e + 2]! - actif.oz, s = R[e + 3]!; if (s >= ROCHER_SOLIDE && Math.hypot(u - x, v - z) < r) o.push({ x: u, z: v, hx: s, hz: s, yaw: R[e + 4]! }); } }
  return o;
}
/** Chaussées des environs, la plus proche d'abord. Une route s'arrête parfois au carrefour, juste devant : la suivante servira. */
function chaussees(p: Vec3): { road: Road; s: number; d: number }[] {
  const l = new Map<string, { road: Road; s: number; d: number }>(), voir = (x: number, z: number) => { const n = nearestRoad(x, z, 64); if (!n) return; const d = Math.hypot(n.sample.x - p[0], n.sample.z - p[2]), v = l.get(n.road.id); if (!v || d < v.d) l.set(n.road.id, { road: n.road, s: n.sample.s, d }); };
  voir(p[0], p[2]); for (const r of [45, 100, 180, 300, 450, 650, 900, 1300]) { if (r > 200 && l.size) break; const n = Math.max(8, Math.round(r / 12)); for (let k = 0; k < n; k++) voir(p[0] + Math.cos(k * 2 * Math.PI / n) * r, p[2] + Math.sin(k * 2 * Math.PI / n) * r); }
  // de l'eau à franchir compte triple : on ne change pas de rive en se dégageant
  const eau = (q: { road: Road; s: number }) => { const t = q.road.samples[Math.round(q.s / 2)] ?? q.road.samples[0]!, n = Math.ceil(Math.hypot(t.x - p[0], t.z - p[2]) / 6); let k = 0; for (let i = 1; i < n; i++) { const x = p[0] + (t.x - p[0]) * i / n, z = p[2] + (t.z - p[2]) * i / n; if (niveauEau(x, z) !== null) k++; } return k * 6; };
  return [...l.values()].map((q) => ({ ...q, d: q.d + eau(q) * 3 })).sort((a, b) => a.d - b.d).slice(0, 6);
}
/** Ce qui roule ou marche autour : la file qu'un véhicule en marche va couvrir en cinq secondes, le nez d'un véhicule occupé, les gens à pied. */
export interface Mobile { p: Vec3; v: Vec3; yaw: number; hx: number; hz: number; occupe: boolean }
export function dangers(mobiles: Mobile[], pietons: Vec3[]): Emprise[] {
  const o: Emprise[] = pietons.map((q) => ({ x: q[0], z: q[2], hx: 0.8, hz: 0.8, yaw: 0 }));
  for (const m of mobiles) {
    const v = Math.hypot(m.v[0], m.v[2]); if (v < 1.5) { if (m.occupe) o.push({ x: m.p[0] + Math.sin(m.yaw) * (m.hz + 5), z: m.p[2] + Math.cos(m.yaw) * (m.hz + 5), hx: m.hx, hz: 5, yaw: m.yaw }); continue; }
    const long = v * 5 + 10, cap = Math.atan2(m.v[0], m.v[2]), n = nearestRoad(m.p[0], m.p[2], 12), droit = n && n.dist < n.road.half + 1 ? v * 1.5 : long; o.push({ x: m.p[0] + Math.sin(cap) * droit / 2, z: m.p[2] + Math.cos(cap) * droit / 2, hx: m.hx + 0.6, hz: droit / 2 + m.hz, yaw: cap });
    // sur la route, le danger suit la route et prend toute sa largeur
    if (droit !== long) { const r = n!.road, i0 = Math.round(n!.sample.s / 2), d = m.v[0] * n!.sample.tx + m.v[2] * n!.sample.tz < 0 ? -1 : 1; for (let k = 0; k <= long; k += 6) { const q = r.samples[i0 + d * Math.round(k / 2)]; if (!q) break; o.push({ x: q.x, z: q.z, hx: r.half, hz: 4, yaw: Math.atan2(q.tx, q.tz) }); } }
  }
  return o;
}
/** `cap` : direction où pointe le véhicule. */
export function redresser(p: Vec3, cap: number, g: Gabarit[], autres: Emprise[]): Pose[] | null {
  const long = g.reduce((a, q) => a + q.spec.len + 1.3, 0), large = Math.max(...g.map((q) => q.spec.wid / 2 + Math.max(0, q.spec.fender))), routes = chaussees(p), lays = g.map((q) => q.lay);
  // d'abord un bout droit d'où l'on ne vise rien ; à défaut, une courbe, mais toujours libre devant
  for (const droit of [true, false]) for (const { road: r, s: s0 } of routes) {
    // à distance égale, plutôt en bas : se dégager ne fait pas monter une côte
    const haut = (s: number) => r.samples[Math.round(s / 2)]?.y ?? 1e9, cotes = (s: number, e: number) => haut(s + e) > haut(s - e) + 0.5 ? [s - e, s + e] : [s + e, s - e];
    const cote = Math.max(0, Math.min(r.half * 0.5, r.half - large - 0.2)), q0 = r.samples[Math.round(s0 / 2)] ?? r.samples[0]!, sens = Math.sin(cap) * q0.tx + Math.cos(cap) * q0.tz < 0 ? -1 : 1;
    for (const dir of [sens, -sens] as (1 | -1)[]) for (let e = 0; e <= LOIN; e += 6) for (const s of e ? cotes(s0, e) : [s0]) {
      if (dir > 0 ? s < long + 4 || s > r.length - DEVANT - 6 : s > r.length - long - 4 || s < DEVANT + 6) continue;
      const at = (d: number) => r.samples[Math.max(0, Math.min(r.samples.length - 1, Math.round((s + dir * d) / 2)))]!; let bon = true;
      for (let d = -long; d <= DEVANT + 4 && bon; d += 4) { const q = at(d), n = niveauEau(q.x, q.z); if (q.tunnel || n !== null && n > q.y - 0.1) bon = false; } if (!bon) continue;
      const poses = alongRoad(r, s, dir, lays, cote), t = emprise(poses[0]!, g[0]!.spec); if (poses.some((q, i) => i && Math.abs(Math.sin(yawOf(q.q) - yawOf(poses[i - 1]!.q))) > (droit ? 0.05 : 0.2)) || !libre(poses, g, autres, 0.4) || carcasses(t.x, t.z).some((c) => poses.some((q) => distCarcasse(c, q.p) < 5))) continue;
      // la file suivie sur 40 m, et en ligne droite tant que l'on cherche un bout droit
      const m = at(DEVANT / 2), arbres = troncs(m.x, m.z, DEVANT + 12), sur = (x: number, z: number, y: number, yaw: number) => { const c: Emprise = { x, z, hx: large + 0.3, hz: 2.1, yaw }; return !autres.some((o) => chevauche(c, o)) && !arbres.some((o) => chevauche(c, o)) && !murs(x, z, 4, y).some((o) => chevauche(c, o)); };
      for (let d = t.hz; d <= t.hz + DEVANT && bon; d += 4) {
        const q = at(d), o = cote * dir; bon = sur(q.x + q.tz * o, q.z - q.tx * o, q.y, Math.atan2(q.tx * dir, q.tz * dir)); if (bon && droit) bon = sur(t.x + Math.sin(t.yaw) * d, t.z + Math.cos(t.yaw) * d, q.y, t.yaw);
      }
      if (bon) return poses;
    }
  }
  return null;
}
/** À pied ou en passager : le bord de la chaussée la plus proche. */
export function bordDeRoute(p: Vec3): Vec3 | null {
  for (const { road: r, s } of chaussees(p)) for (let e = 0; e <= 60; e += 6) for (const k of [s + e, s - e]) { const q = r.samples[Math.round(k / 2)], n = q && niveauEau(q.x, q.z); if (!q || q.tunnel || n != null && n > q.y - 0.1) continue; const o = (r.half - 0.6) * (Math.sign((p[0] - q.x) * q.tz - (p[2] - q.z) * q.tx) || 1); return [q.x + q.tz * o, q.y + 0.1, q.z - q.tx * o]; }
  return null;
}
