/** Un objet du décor que quelqu'un veut prendre : on le retrouve dans ce que la graine a posé, on ne croit pas le joueur sur parole. */
import { piedDecor, placeDecor, prenable, TEINTABLES } from '@roader/content';
import type { MondeGen } from './gen/monde.ts';
import { sinCos } from './gen/maths.ts';
import { croise, emprise, FICHES_DECOR, type Objet } from './habillage.ts';
import { habillageDe, LEGERS } from './habillage.monde.ts';

/** `p` : milieu du dessous de l'objet. `dessus` : ce qui repose sur lui et tomberait. */
export interface DecorTrouve { cle: string; place: string; lieu: string; /** objets prenables du lieu */ total: number; p: [number, number, number]; yaw: number; teinte: string | null; dessus: string[]; ou: string }

const haut = (o: Objet) => o.y + FICHES_DECOR[o.cle]!.b[4]! * o.ech[1];
/** Milieu du dessous d'un objet. Un pied enterré ne compte pas : l'objet se pose sur ce qui dépasse. */
export function centreDecor(o: Objet): [number, number, number] | null { const q = emprise(o), b = FICHES_DECOR[o.cle]?.b; return q && b ? [q.x, o.y + piedDecor(b) * o.ech[1], q.z] : null; }
/** Clé d'un objet du décor. La hauteur est celle du bas de son volume, calculée comme dans `boitesHabillage` et `legersHabillage` : deux objets empilés ne se confondent pas. */
export function cleDecor(o: Objet, ox = 0, oz = 0): string | null { const q = emprise(o), b = FICHES_DECOR[o.cle]?.b; return q && b ? placeDecor(o.cle, q.x - ox, o.y + (LEGERS[o.cle] ? Math.max(-0.1, b[1]! * o.ech[1]) : Math.max(-0.4, b[1]!) * o.ech[1]), q.z - oz) : null; }
/** Ce qui est posé sur `o` : menus objets dont le pied touche son dessus, dans son emprise. */
export function poseDessus(o: Objet, l: readonly Objet[]): Objet[] {
  const q = emprise(o); if (!q) return []; const h = haut(o); if (h - o.y < 0.12) return [];
  return l.filter((e) => { if (e === o || e.src !== 'habillage' || !FICHES_DECOR[e.cle] || e.y < o.y + 0.12 || e.y > h + 0.04) return false; const dx = e.x - q.x, dz = e.z - q.z; return Math.abs(dx * q.fz - dz * q.fx) < q.hx && Math.abs(dx * q.fx + dz * q.fz) < q.hz; });
}
export function decorA(gen: MondeGen, quoi: string, x: number, y: number, z: number, ox: number, oz: number): DecorTrouve | null {
  const i = quoi.lastIndexOf('|'), lieu = quoi.slice(0, i), cle = quoi.slice(i + 1); if (!prenable(cle)) return null; const S = habillageDe(gen); S.autour(x + ox, z + oz, 60); /* ouvre le canton : un lieu jamais approché ne se connaît pas encore */ const H = S.lieu(lieu); if (!H) return null;
  const o = H.objets.find((e) => { if (e.src !== 'habillage' || e.cle !== cle) return false; const q = emprise(e)!; return Math.abs(q.x - ox - x) < 0.05 && Math.abs(q.z - oz - z) < 0.05 && Math.abs(centreDecor(e)![1] - y) < 0.05; }), c = o && centreDecor(o); if (!o || !c) return null;
  const k = gen.cantonEn(o.x, o.z), nom = k.lieux.find((l) => l.id === lieu)?.label ?? k.pole.nom;
  return { cle, lieu, total: H.objets.filter((e) => e.src === 'habillage' && prenable(e.cle)).length, place: cleDecor(o, ox, oz)!, p: [c[0] - ox, c[1], c[2] - oz], yaw: o.yaw, teinte: TEINTABLES.has(cle) ? o.teinte ?? null : null, dessus: poseDessus(o, H.objets).map((e) => cleDecor(e, ox, oz)!), ou: nom };
}
/** Volumes d'objets posés par des joueurs, sept nombres chacun : x, y du dessous, z, lacet, demi-largeur, hauteur, demi-profondeur. */
export const PAS_VOLUME = 7;
/** Décor qui occupe la place de ces volumes, avec ce qu'il porte : à lui de s'effacer. Un objet posé sur un meuble du décor ne le fait pas disparaître. */
export function decorSous(gen: MondeGen, v: readonly number[], ox: number, oz: number): string[][] {
  const S = habillageDe(gen), out: string[][] = []; for (let k = 0; k + 6 < v.length; k += PAS_VOLUME) {
    const [x, y, z, yaw, hx, h, hz] = v.slice(k, k + 7) as [number, number, number, number, number, number, number], [s, c] = sinCos(yaw), q = { x: x + ox, z: z + oz, fx: s, fz: c, hx: Math.max(0.01, hx - 0.01), hz: Math.max(0.01, hz - 0.01) }, l = new Set<string>();
    for (const e of S.autour(q.x, q.z, 60)) { const O = S.lieu(e.id)?.objets ?? []; for (const o of O) { if (o.src !== 'habillage' || !prenable(o.cle)) continue; const w = emprise(o); if (!w || Math.abs(w.x - q.x) + Math.abs(w.z - q.z) > 12) continue; const b = centreDecor(o)![1], t = haut(o); if (b > y + h - 0.01 || t < y + 0.01 || y > b + 0.1 && y > t - 0.15 || !croise(q, w)) continue; for (const a of [o, ...poseDessus(o, O)]) { const id = cleDecor(a, ox, oz); if (id && prenable(a.cle)) l.add(id); } } }
    out.push([...l]); } return out;
}
