/** Habillage de la région provisoire des Rives. Le monde généré est dans habillage.monde.ts. */
import type { Biome } from './gen/biomes.ts';
import { graine as grainer } from './gen/maths.ts';
import { deBoites, pas2, proches, rect, type Repere, type Sol, type SourceLieux } from './habillage.monde.ts';
import { habiller, type HabillageLieu, type Lieu3, type Mur, type RoleLieu, type Voie } from './habillage.ts';
import { hash2 } from './noise.ts';
import { FERRY, FLATS } from './places.ts';
import { ground, ROADS } from './roads.ts';
import { BOXES, HOUSE_BOX_START, HOUSES, LAMPS, PARKING, ROOFS } from './statics.ts';
import { SEED } from './terrain.ts';
export { deBoites, decaler, MondeHabille, type SourceLieux } from './habillage.monde.ts';

// ------------------------------------------------------------------ région provisoire des Rives
const ROLES: Record<string, RoleLieu> = { depart: 'aire', garage: 'garage', pension: 'pension', quai: 'quai', motel: 'motel', poste: 'poste', belvedere: 'belvedere', est: 'quai', col: 'col' };
/** Longueur d'un tronçon de rue en échantillons : multiple du pas des poteaux. */
const TRONCON = 68;
export class RegionHabillee implements SourceLieux {
  private lieux: Repere[] = []; private memo = new Map<string, HabillageLieu>(); private rues = new Map<string, { road: number; a: number }>(); private boites = BOXES.slice(0, HOUSE_BOX_START).concat(BOXES.slice(HOUSE_BOX_START + HOUSES.length).filter((b) => b.hx > 0.1 || b.hy < 2));
  constructor(private graine = SEED) {
    for (const f of FLATS) this.lieux.push({ id: f.id, x: f.x, z: f.z, r: f.r });
    ROADS.forEach((r, i) => { if (r.surface !== 'asphalte') return; for (let a = 4; a + TRONCON <= r.samples.length; a += TRONCON) { const m = r.samples[a + TRONCON / 2]!; if (m.tunnel || FLATS.some((f) => (f.x - m.x) * (f.x - m.x) + (f.z - m.z) * (f.z - m.z) < f.r * f.r)) continue; if (HOUSES.filter((h) => (h.x - m.x) * (h.x - m.x) + (h.z - m.z) * (h.z - m.z) < 70 * 70).length < 2) continue; const id = `rue:${r.id}:${a}`; this.rues.set(id, { road: i, a }); this.lieux.push({ id, x: m.x, z: m.z, r: 74 }); } });
    // entre les villages : un petit lieu tous les 250 m environ, d'un côté ou de l'autre
    ROADS.forEach((r, i) => { for (let a = 40; a < r.samples.length - 20; a += 125) { const h = hash2(i, a, this.graine + 71), q = r.samples[a + Math.floor(h * 60)]; if (!q || q.tunnel) continue; const c = hash2(a, i, this.graine + 72) < 0.5 ? 1 : -1, d = r.half + 11, x = q.x + q.tz * d * c, z = q.z - q.tx * d * c; if (this.lieux.some((f) => (f.x - x) * (f.x - x) + (f.z - z) * (f.z - z) < (f.r + 12) * (f.r + 12))) continue; const y = ground(x, z).y; if (y < 1.4 || Math.abs(ground(x + 5, z).y - y) + Math.abs(ground(x, z + 5).y - y) > 1.6) continue; this.lieux.push({ id: `bord:${r.id}:${a}`, x, z, r: 14 }); } });
  }
  sol(x: number, z: number) { return ground(x, z).y; }
  autour(x: number, z: number, rayon: number) { return proches(this.lieux, x, z, rayon); }
  /** Description d'un lieu, avant habillage. */
  decrire(id: string): Lieu3 | null {
    const L = this.lieux.find((e) => e.id === id); if (!L) return null; const rue = this.rues.get(id), biome: Biome = L.id === 'col' ? 'montagne' : 'bocage', R = L.r + 34, sol: Sol = (x, z) => ground(x, z).y, base = deBoites(this.boites, HOUSES, ROOFS, sol, L.x, L.z, L.r + 6, id === 'quai');
    for (const l of LAMPS) if (Math.abs(l.x - L.x) < R && Math.abs(l.z - L.z) < R) base.pleins.push(rect(l.x, l.z, 0, 0.3, 0.3));
    const voies: Voie[] = ROADS.map((r) => ({ pts: pas2(r.samples, L.x, L.z, R), half: r.half })).filter((v) => v.pts.length > 0), y = FLATS.find((f) => f.id === id)?.y ?? ground(L.x, L.z).y;
    const o: Lieu3 = { id, role: rue ? 'rue' : ROLES[id] ?? 'campagne', x: L.x, z: L.z, y, r: L.r, biome, graine: grainer(Math.floor(L.x), Math.floor(L.z), this.graine, 9000), voies, ...base, acces: [], bords: [], sol, eau: null };
    if (rue) { const s = ROADS[rue.road]!.samples; o.voies.push({ pts: s.slice(rue.a, rue.a + TRONCON + 10).map((p) => ({ x: p.x, z: p.z })), half: ROADS[rue.road]!.half, poteaux: true, suite: this.rues.has(`rue:${ROADS[rue.road]!.id}:${rue.a + TRONCON}`) }); const l2 = (m: Mur) => { let b = 1e12, bx = 0, bz = 0, k0 = -1; for (let k = 0; k < s.length; k += 3) { const p = s[k]!, d = (p.x - m.x) * (p.x - m.x) + (p.z - m.z) * (p.z - m.z); if (d < b) { b = d; bx = p.x; bz = p.z; k0 = k; } } return b < 26 * 26 && k0 >= rue.a && k0 < rue.a + TRONCON && (bx - m.x) * m.fx + (bz - m.z) * m.fz > -2; }; o.murs = o.murs.filter((m) => m.maison && l2(m)); return o; }
    if (id === 'quai' || id === 'est') { const d = id === 'quai' ? 1 : -1, f = FLATS.find((e) => e.id === id)!, bz = id === 'quai' ? FERRY.west.z : FERRY.east.z, from = f.x + d * 34, to = (id === 'quai' ? FERRY.west.x : FERRY.east.x) - d * (FERRY.len / 2 + 0.25), mx = (from + to) / 2, l = Math.abs(to - from);
      // rampe : la voie du bac, large de neuf mètres, reste libre de bout en bout
      o.acces.push({ x: from + d * 2, z: bz }); o.reserves.push({ x: mx - d * 3, z: bz, fx: 1, fz: 0, hx: 4.7, hz: l / 2 + 6 }); o.pleins = o.pleins.filter((p) => !(Math.abs(p.x - mx) < l / 2 + 4.5 && Math.abs(p.z - bz) < 7.2 && p.hx > 3)); for (const s of [-1, 1]) o.bords.push({ x: mx + d * 2, z: bz + s * 7, fx: 0, fz: s, l: l - 1, y: FERRY.deckY }); o.eau = 0; }
    // lieu à l'écart de la chaussée : on l'aborde par le côté le plus proche de la route
    let bd = 1e12, bx = 0, bz = 0; for (const v of voies) for (const p of v.pts) { const d = (p.x - L.x) * (p.x - L.x) + (p.z - L.z) * (p.z - L.z); if (d < bd) { bd = d; bx = p.x; bz = p.z; } } const dd = Math.sqrt(bd); if (dd > L.r + 14 && dd < 1e5) o.acces.push({ x: L.x + (bx - L.x) / dd * L.r, z: L.z + (bz - L.z) / dd * L.r });
    if (id === 'garage') { const hx = L.x + 6; o.acces.push({ x: hx, z: L.z - 11 }, { x: hx, z: L.z + 11 }); o.reserves.push({ x: hx, z: L.z, fx: 0, fz: 1, hx: 5.2, hz: 9 }); for (const [a, b] of [[-19, 8.2], [-15.4, 7.4], [-18.6, 1.4]] as const) o.pleins.push(rect(hx + a, L.z + b, 0, 2.4, 2.6)); }
    if (id === 'quai') for (const [a, b] of [[6, 15.2], [12, 15.2], [9, -19], [3, 15.2], [15, 15.2], [-13, 21.6], [1.2, 21.6], [-9.95, 28]] as const) o.pleins.push(rect(L.x + a, L.z + b, 0, 1.05, 0.5));
    if (id === 'depart') { for (const p of PARKING) o.reserves.push(rect(p.x, p.z, p.yaw, 2.4, 6.4)); o.pleins.push(rect(L.x - 16, L.z + 14, 0, 3.8, 2.8)); }
    if (id === 'motel') o.pleins.push(rect(L.x + 16.6, L.z, 0, 1, 4)); if (id === 'belvedere') o.pleins.push(rect(L.x + 7.6, L.z, 0, 0.6, 5.2)); return o;
  }
  lieu(id: string): HabillageLieu | null { const d = this.memo.get(id); if (d) return d; const L = this.decrire(id); if (!L) return null; const h = habiller(L); if (this.memo.size > 40) this.memo.delete(this.memo.keys().next().value!); this.memo.set(id, h); return h; }
}

