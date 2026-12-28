/**
 * Fiches des lieux, en lecture seule, pour l'habillage : ce module décrit, il ne pose aucun objet.
 * Règle pour l'habillage : ne rien mettre sur une chaussée (`routes`, à moins de half + 1,5 m), ni dans `places`, ni dans `batiments`.
 */
import type { Biome } from './biomes.ts';
import type { Canton, GenreLieu } from './canton.ts';
import type { Batiment, Decor, GenreJalon, Place } from './decor.ts';
import { graine } from './maths.ts';
import { pt } from './relief.ts';

export type RoleSite = GenreLieu | GenreJalon | 'bourg';
export interface Acces { route: string; x: number; y: number; z: number; /** sens d'entrée, unitaire */ tx: number; tz: number; half: number }
export interface SiteADecorer {
  readonly id: string; readonly role: RoleSite; readonly label: string; readonly biome: Biome; /** graine propre au site, stable */ readonly graine: number;
  /** disque plat ou presque : au-delà, demander la hauteur à ground() */ readonly emprise: { x: number; y: number; z: number; r: number }; /** axe principal unitaire, puis côté bâti */ readonly axe: { dx: number; dz: number; lx: number; lz: number };
  readonly acces: readonly Acces[]; /** chaussées à moins de r + 12 m : toujours laisser libres */ readonly routes: readonly string[]; readonly places: readonly Place[]; readonly batiments: readonly Batiment[];
  /** rive la plus proche à moins de 60 m : point du bord, normale vers l'eau, niveau */ readonly eau: { x: number; z: number; nx: number; nz: number; niveau: number; dist: number } | null;
}
export function sitesDe(c: Canton, d: Decor, seed: number): SiteADecorer[] {
  const o: SiteADecorer[] = []; let n = 0;
  const eauPres = (x: number, z: number): SiteADecorer['eau'] => { let b: SiteADecorer['eau'] = null; c.T.nat(x, z); const e0 = pt.eau, niveau = pt.niveau; if (e0 > 60 || e0 < 0) return null; c.T.nat(x + 6, z); const a = pt.eau; c.T.nat(x - 6, z); const gx = pt.eau - a; c.T.nat(x, z + 6); const f = pt.eau; c.T.nat(x, z - 6); const gz = pt.eau - f, l = Math.sqrt(gx * gx + gz * gz); if (l > 0.5) b = { x: x + gx / l * e0, z: z + gz / l * e0, nx: gx / l, nz: gz / l, niveau, dist: e0 }; return b; };
  const fiche = (id: string, role: RoleSite, label: string, p: { x: number; y: number; z: number; r: number }, axe: SiteADecorer['axe'], entrees: string[]) => {
    const acces: Acces[] = []; for (const e of entrees) { const r = c.routes.find((w) => w.id === e); if (!r) continue; const N = r.samples.length; let bk = 0, bd = 1e12; for (let k = 0; k < N; k += 3) { const q = r.samples[k]!, dx = q.x - p.x, dz = q.z - p.z, v = Math.abs(Math.sqrt(dx * dx + dz * dz) - p.r); if (v < bd) { bd = v; bk = k; } } const q = r.samples[bk]!, s = (p.x - q.x) * q.tx + (p.z - q.z) * q.tz < 0 ? -1 : 1; acces.push({ route: r.id, x: q.x, y: q.y, z: q.z, tx: q.tx * s, tz: q.tz * s, half: r.half }); }
    const pres: string[] = []; for (const r of c.routes) { const m = p.r + 12 + r.half; if (r.samples.some((q, k) => k % 3 === 0 && (q.x - p.x) * (q.x - p.x) + (q.z - p.z) * (q.z - p.z) < m * m)) pres.push(r.id); }
    o.push({ id, role, label, biome: c.pole.biome, graine: graine(c.i, c.j, seed, 5000 + n++), emprise: { x: p.x, y: p.y, z: p.z, r: p.r }, axe, acces, routes: pres, places: d.places.filter((q) => q.lieu === id), batiments: d.batiments.filter((b) => b.lieu === id), eau: eauPres(p.x, p.z) });
  };
  const P = c.pole; if (P.rang === 'bourg' || P.rang === 'hameau') { const r = c.routes.find((e) => e.rang === 'principale')?.samples[0], tx = r?.tx ?? 0, tz = r?.tz ?? 1; fiche(P.id, 'bourg', P.nom, { x: P.x, y: P.y, z: P.z, r: P.rang === 'bourg' ? 21 : 15 }, { dx: tx, dz: tz, lx: tz, lz: -tx }, c.routes.filter((e) => e.rang === 'principale').map((e) => e.id)); }
  for (const l of c.lieux) fiche(l.id, l.genre, l.label, l, { dx: l.dx, dz: l.dz, lx: l.lx, lz: l.lz }, [l.route]);
  for (const j of d.jalons) fiche(j.id, j.genre, j.label, j, { dx: -j.dz, dz: j.dx, lx: j.dx, lz: j.dz }, [j.route]);
  return o;
}
