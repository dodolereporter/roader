/** Ce que le monde dit au son à un endroit : matière sous les pieds et les roues, biome, eau la plus proche, pont, tunnel. Interrogé quelques fois par seconde, jamais à chaque image. */
import type { Vec3 } from '@roader/content';
import { actif, lakeDistance, nearestRoad, niveauEau, WATER_Y } from '@roader/world';
import { clamp } from '../game/sync.ts';
import type { EauSon } from './etat.ts';

/** Sol naturel de chaque biome, traduit en matière que l'on entend. */
export const MATIERE: Record<string, string> = { haute: 'gravier', montagne: 'herbe', bocage: 'herbe', plaine: 'herbe', foret: 'terre', dunes: 'sable', canyon: 'gravier', saline: 'gravier', steppe: 'terre', mediterranee: 'terre', falaises: 'herbe', plages: 'sable', delta: 'boue', volcan: 'gravier', toundra: 'neige' };
export interface Endroit { biome: string; /** sol naturel ici, neige comprise */ sol: string; /** ce que l'on touche : chaussée, piste ou sol */ surface: string; pont: boolean; tunnel: boolean; eau: EauSon; /** proximité de cette eau, 0 à 1 */ rive: number; /** altitude de la surface, null à sec */ niveau: number | null; /** une roue mord la ligne de rive d'une grande route */ bande: boolean }
const RIEN: Endroit = { biome: 'bocage', sol: 'herbe', surface: 'herbe', pont: false, tunnel: false, eau: 'lac', rive: 0, niveau: null, bande: false };
/** Portée à laquelle on entend chaque eau, en mètres. */
const PORTEE: Record<EauSon, number> = { mer: 190, lac: 45, riviere: 80 };

/** Bandes sonores au bord des autoroutes et des nationales : largeur hors des voies, d'après `voirieDe`. */
const BORD: Record<number, number> = { 3: 1.6, 4: 3.1 };
export const surLaBande = (classe: number, demi: number, ecart: number) => { const b = BORD[classe]; return !!b && [-0.8, 0.8].some((roue) => Math.abs(Math.abs(ecart + roue) - (demi - b)) < 0.24); };

export function endroit([x, y, z]: Vec3): Endroit {
  const r = nearestRoad(x, z, 9), sur = !!r && r.dist < r.road.half + 0.4 && Math.abs(y - r.sample.y) < 3.2, tunnel = !!r?.sample.tunnel && Math.abs(y - r.sample.y) < 6, niveau = niveauEau(x, z);
  if (!actif) return { ...RIEN, surface: sur ? r!.road.surface : 'herbe', tunnel, niveau, rive: y - WATER_Y < 14 ? clamp(1 - lakeDistance(x, z) / 70, 0, 1) : 0 };
  const g = actif.gen, X = x + actif.ox, Z = z + actif.oz, biome = g.biome(X, Z), sol = g.atlas.temperature(X, Z, y) < -1 ? 'neige' : MATIERE[biome] ?? 'herbe', e = g.eau(X, Z); let eau: EauSon = 'lac', rive = 0;
  // la mer est à zéro, un lac est plat, une rivière descend
  if (e) { eau = Math.abs(e.niveau) < 0.01 ? 'mer' : Math.abs((g.eau(X + 25, Z)?.niveau ?? e.niveau) - e.niveau) + Math.abs((g.eau(X, Z + 25)?.niveau ?? e.niveau) - e.niveau) > 2e-4 ? 'riviere' : 'lac'; rive = clamp(1 - Math.max(0, e.dist) / PORTEE[eau], 0, 1) * clamp(1 - (y - e.niveau - 6) / 60, 0, 1); }
  return { biome, sol, surface: sur ? r!.road.surface : sol, pont: sur && !!(r!.sample as { pont?: boolean }).pont, tunnel, eau, rive, niveau, bande: sur && !tunnel && surLaBande(r!.road.classe ?? 0, r!.road.half, r!.dist) };
}

/** Garde le dernier endroit tant qu'on n'a pas bougé. En vol libre, seul le biome est lu : le reste ferait calculer tout un canton (30 à 100 ms) sur le fil du jeu. */
export class Reperes {
  private t = 0; private p: Vec3 | null = null; /** dernier endroit lu */ vu: Endroit = RIEN;
  ici(p: Vec3, dt: number, vol: boolean): Endroit {
    this.t += dt; const d = this.p ? Math.hypot(p[0] - this.p[0], p[1] - this.p[1], p[2] - this.p[2]) : 1e9; if (d < 0.35 ? this.t < 1 : this.t < 0.12) return this.vu;
    this.t = 0; this.p = [...p]; return this.vu = vol ? { ...RIEN, biome: actif ? actif.gen.biome(p[0] + actif.ox, p[2] + actif.oz) : 'bocage' } : endroit(p);
  }
}
