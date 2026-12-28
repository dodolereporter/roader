/** Contrôle qualité d'un canton : liste des défauts constatés, vide si tout est conforme. Utilisé par les tests et par scripts/carte-gen.ts. */
import { LIMITES, solCanton, type Canton } from './canton.ts';
import { mesurer } from './chemin.ts';
import type { Decor } from './decor.ts';
import { boitesOuvrage } from './ouvrages.ts';
import type { MondeGen } from './monde.ts';
import { pt } from './relief.ts';

/** Une boîte mord-elle sur le gabarit d'une chaussée (0,3 à 4 m au-dessus du ruban) ? */
export function boitesGenantes(c: Canton, d: Pick<Decor, 'boxes'>): string[] {
  const o: string[] = []; for (const b of d.boxes) { if (b.ghost || (b.hx === 0.3 && b.hy === 0.475)) continue; // séparateur central
    const rad = Math.sqrt(b.hx * b.hx + b.hz * b.hz), fx = Math.sin(b.yaw), fz = Math.cos(b.yaw); if (rad > 45) continue;
    for (const v of c.index.autour(b.x, b.z) ?? []) { const r = c.index.routes[Math.floor(v / 65536)]!, k0 = v & 65535; let mal = false; for (let k = k0; k < Math.min(k0 + 4, r.samples.length); k++) { const q = r.samples[k]!; if (b.y - b.hy > q.y + 3.6 || b.y + b.hy < q.y + 0.3) continue; const dx = q.x - b.x, dz = q.z - b.z, lz = Math.abs(dx * fx + dz * fz), lx = Math.abs(dx * fz - dz * fx); if (lx < b.hx + r.half - 0.2 && lz < b.hz + r.half - 0.2) { const ex = Math.max(0, lx - b.hx), ez = Math.max(0, lz - b.hz); if (ex * ex + ez * ez < (r.half - 0.2) * (r.half - 0.2)) mal = true; } } if (mal) { o.push(`boîte ${b.mat} sur ${r.id}`); break; } } }
  return o;
}
/** Pose : rien ne flotte, rien ne s'enterre, portes accessibles, mobilier et arbres hors du gabarit des chaussées. */
export function controlerPose(m: MondeGen, i: number, j: number): string[] {
  const c = m.canton(i, j), d = m.decor(i, j), o: string[] = [], sol = (x: number, z: number) => solCanton(c, x, z).y, ouv = new Set(d.ouvrages.flatMap((u) => boitesOuvrage(u)).map((b) => b.x + ',' + b.y + ',' + b.z)), coins = (b: { x: number; z: number; yaw: number }, a: number, e: number) => { const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw); return ([[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]] as const).map(([u, v]): [number, number] => [b.x + u * a * fz + v * e * fx, b.z - u * a * fx + v * e * fz]); };
  for (const h of d.houses) { const y = coins(h, h.w / 2, h.d / 2).map(([x, z]) => sol(x, z)); if (h.y > Math.min(...y) + 0.02) o.push(`flotte ${h.id}`); if (Math.max(...y) > h.y + h.socle + h.hRdc) o.push(`enterrée ${h.id}`); const fx = Math.sin(h.yaw), fz = Math.cos(h.yaw), p = sol(h.x - fx * (h.d / 2 + 1), h.z - fz * (h.d / 2 + 1)), e = h.y + h.socle - h.pilotis - p; if (e > 1.3 || e < -0.75) o.push(`porte hors d’atteinte ${h.id} ${e.toFixed(2)}`); }
  // une boîte repose sur le sol, sur une autre boîte, ou pend d'un mur
  const B = d.boxes.filter((b) => !b.ghost && !(b.hx === 0.3 && b.hy === 0.475) && /* séparateur : porté par la chaussée */ !ouv.has(b.x + ',' + b.y + ',' + b.z)); for (const b of B) { const bas = b.y - b.hy, y = coins(b, b.hx, b.hz).map(([x, z]) => sol(x, z)); if (bas <= Math.min(...y) + 0.3) { if (b.y + b.hy < Math.min(...y) - 0.05 && b.mat !== 'beton' && b.mat !== 'pave') o.push(`boîte enterrée ${b.mat}`); continue; } if (!B.some((e) => e !== b && Math.abs(e.x - b.x) < e.hx + e.hz + b.hx + b.hz && Math.abs(e.z - b.z) < e.hx + e.hz + b.hx + b.hz && e.y - e.hy < bas && e.y + e.hy > bas - 0.6)) o.push(`boîte flottante ${b.mat} ${(bas - Math.min(...y)).toFixed(2)}`); }
  const route = (x: number, z: number, y: number, marge: number) => { return c.index.bord(x, z, marge, (_, q) => !q.prof && !q.tunnel && Math.abs(q.y - y) < 4) !== null; };
  for (const l of d.lamps) { if (!l.id.startsWith('lampe:ouvrage') && route(l.x, l.z, l.y, 0.4)) o.push(`lampe sur chaussée ${l.id}`); if (!l.id.startsWith('lampe:ouvrage') && Math.abs(l.y - sol(l.x, l.z)) > 0.05) o.push(`lampe flottante ${l.id}`); }
  for (const s of d.signs) if (s.y - s.h / 2 - sol(s.x, s.z) < 4.6 && route(s.x, s.z, s.y - 2, 0.3)) o.push(`panneau sur chaussée ${s.text}`);
  const q = c.T.quad, bb = c.T.bb; void q; for (let k = 0; k < 24; k++) { const r = c.routes[k % Math.max(1, c.routes.length)]; if (!r) break; const s = r.samples[Math.floor((k * 0.618 % 1) * r.samples.length)]!; if (s.x < bb[0] || s.x > bb[2] || s.z < bb[1] || s.z > bb[3]) continue; for (const t of m.treesIn(Math.floor(s.x / 128), Math.floor(s.z / 128))) { const g = m.ground(t.x, t.z).y; if (Math.abs(t.y - g) > 0.4) o.push('arbre flottant'); const n = m.cantonEn(t.x, t.z).index.bord(t.x, t.z, 2.5, (_, e) => !e.prof && !e.tunnel && Math.abs(e.y - g) < 8); if (n) o.push(`arbre sur chaussée ${n.route.id}`); } }
  return o;
}
export function controler(m: MondeGen, i: number, j: number): string[] {
  const c = m.canton(i, j), d = m.decor(i, j), q = m.quetes(i, j), o: string[] = [];
  for (const r of c.routes) { const e = mesurer(r), l = LIMITES[r.rang]; if (e.pente > l.pente + 1e-6) o.push(`pente ${r.id}`); if (e.rayon < l.rayon) o.push(`rayon ${r.id} ${e.rayon.toFixed(1)}`); if (e.boucle) o.push(`boucle ${r.id}`);
    for (let k = 4; k < r.samples.length - 4; k += 9) { const s = r.samples[k]!; if ([-8, -4, 0, 4, 8].some((e) => r.samples[k + e]?.tunnel) || m.atlas.T.canton(s.x, s.z).join() !== c.id) continue; for (const w of [-0.9, 0, 0.9]) { const x = s.x + s.tz * w * r.half, z = s.z - s.tx * w * r.half, g = solCanton(c, x, z); if (g.y > s.y + 0.02) { o.push(`terrain sur chaussée ${r.id} +${(g.y - s.y).toFixed(2)}`); k = 1e9; break; } } }
    for (let k = 0; k < r.samples.length; k += 5) { const s = r.samples[k]!; if (m.atlas.T.canton(s.x, s.z).join() !== c.id) continue; c.T.nat(s.x, s.z); if (!s.tunnel && !s.gue && pt.eau < 0 && s.y < pt.niveau + 0.8) { o.push(`route noyée ${r.id}`); break; } } }
  for (const r of c.routes) if (r.rang === 'desserte' || r.rang === 'piste' || r.rang === 'chemin') { const v = c.routes.find((w) => w.id === r.vers) ?? c.routes.find((w) => w.id === r.de), e = r.samples[v && v.id === r.vers ? r.samples.length - 1 : 0]!; if (!v) { o.push(`raccord absent ${r.id}`); continue; } let bd = 1e12, y = 0; for (const s of v.samples) { const q = (s.x - e.x) * (s.x - e.x) + (s.z - e.z) * (s.z - e.z); if (q < bd) { bd = q; y = s.y; } } if (bd > 4 || Math.abs(y - e.y) > 0.2) o.push(`raccord ${r.id} ${Math.sqrt(bd).toFixed(1)} m, marche ${(y - e.y).toFixed(2)}`); }
  o.push(...boitesGenantes(c, d)); for (const h of d.houses) { c.T.nat(h.x, h.z); if (pt.eau < 3) o.push(`bâtiment dans l’eau ${h.id}`); }
  for (const l of c.lieux) if (l.genre !== 'col' && !c.routes.some((r) => r.id === l.route)) o.push(`lieu sans route ${l.id}`);
  for (const e of q.missions) { for (const b of e.besoins) if (b.sources.length < 2) o.push(`mission à source unique ${e.id}`); if (e.voies.length < 2 || !e.voies.every((v) => v.routes.length)) o.push(`mission sans accès ${e.id}`); }
  for (const b of q.bacs) if (!b.sousTension && !q.missions.some((e) => e.recompense.ouvre === b.id)) o.push(`bac en panne sans mission ${b.id}`);
  if (c.pole.rang === 'bourg' && d.houses.length < 25) o.push(`bourg clairsemé ${d.houses.length}`);
  return o;
}
