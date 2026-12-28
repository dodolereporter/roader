/** Couverture du téléphone. Un seul point d'entrée, `couverture`, remplaçable par `brancherCouverture` ; par défaut, celle du monde en service. */
import type { Vec3 } from '@roader/content';
import { actif, FLATS, nearestRoad } from '@roader/world';

/** Signal en un point du monde, de 0 (rien) à 1 (plein). */
export type Couverture = (p: Vec3) => number;
/** Lieux habités qui portent un relais dans la région des Rives. */
const BOURGS = new Set(['garage', 'pension', 'quai', 'motel', 'est']), PLEIN = 260, FIN = 700;
/** Grandes routes : une couverture étroite, coupée en altitude et sous les tunnels. */
const GRANDES = new Set(['corniche']), LARGEUR = 90, ALTITUDE = 90;
export const couvertureRives: Couverture = (p) => {
  const r = nearestRoad(p[0], p[2], LARGEUR); if (r?.sample.tunnel && r.dist < 9 && Math.abs(p[1] - r.sample.y) < 6) return 0;
  let s = 0; for (const f of FLATS) if (BOURGS.has(f.id)) { const d = Math.hypot(p[0] - f.x, p[2] - f.z); s = Math.max(s, d < PLEIN ? 1 : 1 - (d - PLEIN) / (FIN - PLEIN)); }
  if (r && GRANDES.has(r.road.id) && p[1] < ALTITUDE) s = Math.max(s, 0.45 * (1 - r.dist / LARGEUR));
  return Math.max(0, s);
};
/** Continent généré : relais dans les bourgs et les hameaux, bande étroite le long des nationales et des autoroutes, rien dans les tunnels. */
const RELAIS = { bourg: [700, 2200, 1], hameau: [250, 900, 0.7] } as const;
export const couvertureContinent: Couverture = (p) => {
  const m = actif!, x = p[0] + m.ox, z = p[2] + m.oz, A = m.gen.atlas, [ci, cj] = m.gen.coordsCanton(x, z), r = m.gen.nearestRoad(x, z, 60); if (r?.sample.tunnel && r.dist < 9 && Math.abs(p[1] - r.sample.y) < 6) return 0;
  let s = r && r.road.classe >= 3 ? 0.45 * (1 - r.dist / 90) : 0;
  for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) { const g = A.rang(i, j); if (g !== 'bourg' && g !== 'hameau') continue; const c = i === ci && j === cj ? m.gen.canton(i, j).pole : { x: A.centre(i, j)[0], z: A.centre(i, j)[1] }, [plein, fin, force] = RELAIS[g], d = Math.hypot(x - c.x, z - c.z); s = Math.max(s, force * (d < plein ? 1 : 1 - (d - plein) / (fin - plein))); }
  return Math.max(0, s);
};
const parDefaut: Couverture = (p) => (actif ? couvertureContinent : couvertureRives)(p);
let actuelle: Couverture = parDefaut;
export const brancherCouverture = (f: Couverture | null) => { actuelle = f ?? parDefaut; };
export const couverture: Couverture = (p) => actuelle(p);
/** Barres affichées, de 0 à 4. À 0, rien ne part et rien n'arrive. */
export const barres = (p: Vec3) => Math.min(4, Math.max(0, Math.ceil(couverture(p) * 4 - 0.15)));
