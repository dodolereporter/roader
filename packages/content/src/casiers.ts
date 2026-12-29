/** Rangements d'origine d'un véhicule : boîte à gants pour tous, coffre pour ceux qui n'ont ni soute ni benne. Ce qu'on y met roule et pèse avec lui. */
import { isCar, itemDef, itemSize, estFixe, layoutOf, type ItemEnt, type ItemLoc, type ModuleSpec, type Vec3 } from './index.ts';
import { calage, rangeDe } from './rangement.ts';
import { estSac } from './sac.ts';

export type CleCasier = 'gants' | 'coffre';
export interface Casier { cle: CleCasier; nom: string; /** poids total accepté */ kg: number; places: number; /** taille d'une place : largeur, hauteur, profondeur */ dim: Vec3; /** centre, dans le repère du véhicule */ p: Vec3 }
const COFFRE: Partial<Record<string, Pick<Casier, 'kg' | 'places' | 'dim'>>> = { /* une place loge un sac à dos couché */ mini: { kg: 40, places: 4, dim: [0.65, 0.42, 0.35] }, sport: { kg: 30, places: 3, dim: [0.65, 0.42, 0.33] }, bus: { kg: 120, places: 12, dim: [0.7, 0.5, 0.45] } };
/** Volume visible de chaque coffre, mesuré dans les modèles : demi-largeur, plancher, hauteur utile, fond côté hayon, dossier. */
export interface VolumeCoffre { /** milieu, sur la largeur */ cx?: number; x: number; y: number; h: number; z0: number; z1: number }
export const VOLUMES_COFFRE: Partial<Record<string, VolumeCoffre>> = { mini: { x: 0.45, y: 0.415, h: 0.44, z0: -1.55, z1: -1.2 }, sport: { x: 0.45, y: 0.465, h: 0.34, z0: -1.72, z1: -0.88 }, bus: { x: 0.5, y: 0.485, h: 0.6, z0: -2, z1: -0.95 } };
export interface Vue { p: Vec3; o: [number, number, number]; e: number }
/** Ce qu'on voit d'un coffre ouvert : chaque objet à sa place (null : dans la caisse fermée), et cette caisse s'il y en a une. */
export interface Dispo { vues: (Vue | null)[]; caisse: { p: Vec3; dim: Vec3; n: number } | null }
const TOURS = [[0, 1, 2], [2, 1, 0], [0, 2, 1], [1, 2, 0], [1, 0, 2], [2, 0, 1]] as [number, number, number][], SERRE = [1, 0.92, 0.85, 0.78, 0.7];
/** Range pour l'œil le contenu d'un coffre : dessous de chaque objet, au centre, et ses axes couchés sur largeur, hauteur, profondeur. Trop juste, on serre un peu ; sinon les plus gros devant, le reste dans une caisse fermée. Rien n'est annoncé sans se voir. */
export function dispoCoffre(l: ItemEnt[], v: VolumeCoffre): Dispo {
  const T = l.map((i) => itemSize({ def: i.def, state: { ...i.state, open: false } })), gros = l.map((_, i) => i).sort((a, b) => T[b]![0] * T[b]![1] * T[b]![2] - T[a]![0] * T[a]![1] * T[a]![2] || a - b), dim: Vec3 = [Math.min(0.34, v.x * 0.9), Math.min(0.24, v.h * 0.7), Math.min(0.26, (v.z1 - v.z0) * 0.8)];
  for (const k of SERRE) for (const ordre of [l.map((_, i) => i), gros]) { const q = remplir(ordre.map((i) => T[i]!), v, k); if (q) { const vues: Vue[] = []; ordre.forEach((i, n) => { vues[i] = q[n]!; }); return { vues, caisse: null }; } }
  // seul à ne pas tenir même serré, un objet va dans la caisse ; elle se fait plus étroite pour laisser voir les autres
  const seuls = gros.filter((i) => remplir([T[i]!], v, 0.7)).slice(0, l.length - 1);
  for (let n = seuls.length; n >= 0; n--) for (const k of SERRE) for (const f of [1, 0.7, 0.45]) {
    const q = remplir([...seuls.slice(0, n).map((i) => T[i]!), [dim[0] * f / k, dim[1] / k, dim[2] / k]], v, k); if (!q) continue; const vues: (Vue | null)[] = l.map(() => null); seuls.slice(0, n).forEach((i, m) => { vues[i] = q[m]!; }); const c = q[n]!; return { vues, caisse: { p: c.p, dim: c.o.map((a) => dim[a]! * (a === 0 ? f : 1)) as Vec3, n: l.length - n } };
  }
  return { vues: l.map(() => null), caisse: { p: [v.cx ?? 0, v.y, (v.z0 + v.z1) / 2], dim, n: l.length } };
}
/** À côté, sinon rangée suivante, sinon par-dessus, couché autrement s'il le faut ; null dès qu'un objet ne tient pas. */
function remplir(tailles: Vec3[], v: VolumeCoffre, k: number): Vue[] | null {
  const J = 0.02 * k, W = v.x * 2, D = v.z1 - v.z0, out: Vue[] = []; let x = 0, z = 0, y = 0, rang = 0, etage = 0;
  for (const t of tailles) {
    const s = t.map((n) => n * k); let mis = false;
    for (const [X, Z, Y, r, e] of [[x, z, y, rang, etage], [0, z + rang + J, y, 0, etage], [0, 0, y + etage + 0.005, 0, 0]] as const) {
      const o = TOURS.find((q) => X + s[q[0]]! <= W + 1e-6 && Y + s[q[1]]! <= v.h + 1e-6 && Z + s[q[2]]! <= D + 1e-6); if (!o) continue; const w = s[o[0]]!, h = s[o[1]]!, d = s[o[2]]!;
      x = X + w + J; z = Z; y = Y; rang = Math.max(r, d); etage = Math.max(e, h); out.push({ p: [(v.cx ?? 0) + X + w / 2 - v.x, v.y + Y, v.z0 + Z + d / 2], o, e: k }); mis = true; break;
    }
    if (!mis) return null;
  }
  return out;
}
export function casiersDe(s: ModuleSpec): Casier[] {
  if (!isCar(s.kind)) return []; const l = layoutOf(s), a = l.seats[1], out: Casier[] = [];
  if (a) out.push({ cle: 'gants', nom: 'Boîte à gants', kg: 5, places: 4, dim: [0.26, 0.2, 0.2], p: [a.x, a.y + 0.16, a.z + 0.72] });
  if (!l.soute && !l.inside) out.push({ cle: 'coffre', nom: 'Coffre', ...(COFFRE[s.modele ?? ''] ?? { kg: 50, places: 5, dim: [0.65, 0.45, 0.4] as Vec3 }), p: [0, l.floorY + 0.3, 0.35 - s.len / 2] });
  return out;
}
export const casierDe = (s: ModuleSpec, cle: CleCasier): Casier | null => casiersDe(s).find((c) => c.cle === cle) ?? null;
/** Pourquoi ce casier ne s'ouvre pas d'ici, ou null : la boîte à gants depuis les sièges avant, le coffre à pied derrière. Même règle à l'écran et au serveur. */
export function nonCasier(c: Casier, s: ModuleSpec, x: { /** place occupée dans ce véhicule */ siege: number | null; /** à pied, hors de tout véhicule */ dehors: boolean; /** le joueur, dans le repère du véhicule */ p: Vec3 | null; vitesse: number }): string | null {
  if (c.cle === 'gants') return x.siege === null || x.siege > 1 ? 'Asseyez-vous à l’avant' : x.siege === 0 && x.vitesse > 1.5 ? 'Pas en conduisant' : null;
  if (!x.dehors) return 'Le coffre s’ouvre de dehors'; if (x.vitesse > 0.6) return 'Attendez l’arrêt'; const r = x.p && x.p[2] + s.len / 2; return r === null || r > 0.3 || r < -2.2 || Math.abs(x.p![0]) > s.wid / 2 + 0.8 || Math.abs(x.p![1]) > 2.5 ? 'Passez derrière le véhicule' : null;
}
/** Véhicule qui porte cet emplacement, posé à bord ou dans un de ses casiers. */
export const vehiculeDe = (l: ItemLoc | null | undefined): string | null => (l?.at === 'module' || l?.at === 'casier' ? l.module : null);
const rang = (i: ItemEnt) => (i.loc as { rang: number }).rang;
export const dansCasier = (tous: Iterable<ItemEnt>, module: string, cle: CleCasier): ItemEnt[] => { const l: ItemEnt[] = []; for (const i of tous) if (i.loc.at === 'casier' && i.loc.module === module && i.loc.casier === cle) l.push(i); return l.sort((a, b) => rang(a) - rang(b)); };
/** Première place libre, ou la raison du refus. `kgDe` : masse d'un objet avec ce qu'il contient. */
export function placeCasier(c: Casier, i: ItemEnt, contenu: ItemEnt[], kgDe: (i: ItemEnt) => number = (q) => itemDef(q.def).mass): { rang: number } | { non: string } {
  const d = itemDef(i.def), ou = c.cle === 'gants' ? 'la boîte à gants' : 'le coffre'; if (i.fret) return { non: 'La charge confiée se pose à bord, bien en vue' }; if (estFixe(i.def)) return { non: `${d.label} : scellé au sol` }; if (i.def === 'demibatterie') return { non: 'Le fret du bac voyage par la route' };
  if (rangeDe(i.def) && !estSac(i.def)) return { non: 'Un meuble ne se range pas ici' }; if (!calage(i, c.dim)) return { non: `${d.label} : trop grand pour ${ou}` };
  const autres = contenu.filter((q) => q.id !== i.id); if (autres.reduce((a, q) => a + kgDe(q), 0) + kgDe(i) > c.kg + 0.001) return { non: `Trop lourd : ${ou} porte ${c.kg} kg au plus` };
  const pris = new Set(autres.map(rang)); for (let k = 0; k < c.places; k++) if (!pris.has(k)) return { rang: k }; return { non: c.cle === 'gants' ? 'La boîte à gants est pleine' : 'Le coffre est plein' };
}
