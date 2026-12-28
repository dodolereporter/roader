/**
 * Garages en service autour des joueurs. À Rives, la liste ne bouge pas. Sur le continent, le générateur en place un par bourg : les ponts
 * élévateurs entrent et sortent de `PONTS` par région, avec l'identifiant de leur canton. Serveur et client les tirent du même monde : rien
 * n'est à transmettre, sauf la hauteur d'un pont levé.
 */
import { actif } from './actif.ts';
import { flat, type Flat } from './places.ts';
import { pontLocal, pontMonde, PONTS, type Pont } from './ponts.ts';

export interface Garage { pont: Pont; lieu: Flat }
/** Cours de garage connues : établi, atelier, place où ranger un véhicule. */
export const GARAGES: Flat[] = [flat('garage')];
/** Change à chaque entrée ou sortie : physique et rendu s'y comparent. */
export const suiviPonts = { version: 0 };
const ENTREE = 320, SORTIE = 520;
/** Met `PONTS` à jour autour de `points`. `tenu` : un pont levé, en mouvement ou occupé ne disparaît jamais. */
export function suivrePonts(points: Iterable<readonly [number, number]>, tenu: (id: string) => boolean = () => false): boolean {
  if (!actif) return false; const l = [...points]; let change = false;
  for (const [x, z] of l) for (const g of actif.garages(x, z, ENTREE)) if (!PONTS.some((p) => p.id === g.pont.id)) { PONTS.push(g.pont); if (!GARAGES.some((f) => f.id === g.lieu.id)) GARAGES.push(g.lieu); change = true; }
  for (let i = PONTS.length - 1; i >= 0; i--) { const p = PONTS[i]!; if (p.id === 'garage' || tenu(p.id) || l.some(([x, z]) => Math.hypot(x - p.x, z - p.z) < SORTIE)) continue; PONTS.splice(i, 1); change = true; }
  if (change) suiviPonts.version++; return change;
}
/** Garage dont la cour contient ce point. */
export const auGarage = (p: ArrayLike<number>, marge = 0): Flat | null => GARAGES.find((f) => Math.hypot(p[0]! - f.x, p[2]! - f.z) < f.r + marge && Math.abs(p[1]! - f.y) < 25) ?? null;
/** Garage connu le plus proche. */
export const garageProche = (p: ArrayLike<number>): Flat => GARAGES.reduce((a, b) => Math.hypot(p[0]! - b.x, p[2]! - b.z) < Math.hypot(p[0]! - a.x, p[2]! - a.z) ? b : a);

/**
 * Halles du continent (batiments/site.ts, garage) : six variantes, en miroir selon le côté bâti. Tout se lit en repère du pont élévateur ;
 * `cote` vaut 1 quand le bureau est du côté des x positifs. tests/halles.test.ts compare ces places aux vrais plans.
 */
export interface MeubleHalle { what: 'etabli' | 'consigne' | 'vestiaire'; modele: string; x: number; z: number; hx: number; hz: number; h: number }
/** Bureau de chaque variante : longueur, profondeur, décalage. */
const BUREAU = [[6.4, 4.4, -3], [7.2, 4.8, 2.6], [5.2, 4.0, -5.6], [8.0, 4.6, 3.4], [6.0, 5.0, 0], [7.6, 4.4, -3.6]] as const;
const halles = new Map<string, { cote: 1 | -1; /** face du mur côté route, le porche de la grange compris */ mur: number; meubles: MeubleHalle[] }>();
/** Côté et mobilier de la halle d'un pont. `null` tant que son plan n'est pas connu. */
export function halle(p: Pont) {
  if (!actif) return null; const k = `${p.x.toFixed(1)},${p.z.toFixed(1)}`, vu = halles.get(k); if (vu) return vu;
  // l'établi se tient contre le mur opposé au bureau : le côté vient avec le pont, calculé avec le décor hors du fil de l'image
  if (!p.cote) return null;
  const cote = p.cote, [i, j] = actif.gen.coordsCanton(p.x + actif.ox, p.z + actif.oz), v = (((i + 3 * j) % 6) + 6) % 6, [bl, bp, zb] = BUREAU[v]!, meubles: MeubleHalle[] = [{ what: 'etabli', modele: 'etabli_garage', x: -9.8 * cote, z: -4.6, hx: 0.5, hz: 1.8, h: 2.05 }, { what: 'consigne', modele: 'comptoir', x: (3.1 + bp / 2) * cote, z: zb + (bl / 2 - 2) * cote, hx: 0.36, hz: 1.6, h: 1.55 }, { what: 'vestiaire', modele: 'etagere_bar', x: 3.95 * cote, z: zb + (bl / 2 - 1.8) * cote, hx: 0.16, hz: 1.3, h: 2.1 }];
  const r = { cote, mur: v === 3 ? 10.98 : 10.63, meubles }; halles.set(k, r); return r;
}
/** Panneaux du mur qui regarde la route, sous les baies : on les voit en arrivant, à pied ou en fourgon. Lacet : celui de la face. */
export const MURS_HALLE = { annonces: { z: -1.05, h: 1.5, w: 1.5, t: 1.02 }, /** les mêmes papiers à l'intérieur, entre l'établi et les étagères : on les a sous les yeux en garant le fourgon dans la halle */ dedans: { z: -1.62, h: 1.62, w: 1.5, t: 1.02 }, carte: { z: 1.25, h: 1.5, w: 1.2, t: 1.2 } } as const;
export const surMur = (p: Pont, { cote, mur }: { cote: number; mur: number }, quoi: keyof typeof MURS_HALLE, avance = 0): { p: [number, number, number]; yaw: number } => quoi === 'dedans' ? { p: pontMonde(p, -(10.24 - avance) * cote, MURS_HALLE.dedans.h, MURS_HALLE.dedans.z /* comme les meubles, sans miroir en longueur */), yaw: p.yaw + cote * Math.PI / 2 } : { p: pontMonde(p, -(mur + avance) * cote, MURS_HALLE[quoi].h, MURS_HALLE[quoi].z * cote), yaw: p.yaw - cote * Math.PI / 2 };
/** Bande peinte au sol, à chaque bout de halle, en repère du pont : z vers l'extérieur, `hx` demi-largeur. La remorque se laisse dans l'axe, derrière le pont : on dételle, on avance tout droit, on recule tout droit pour la reprendre. */
export const GUIDE = { hx: 2.5, z0: 4.2, z1: 26, /** fin de la dalle de la halle */ dalle: 8.2, remorque: { z0: 11.5, z1: 18.2, hx: 1.55 } } as const;
/** Meuble utile sous un point regardé, `null` hors des halles du continent. */
export function meubleVise(q: ArrayLike<number>): string | null {
  if (!actif) return null; for (const p of PONTS) { if ((q[0]! - p.x) ** 2 + (q[2]! - p.z) ** 2 > 200) continue; const l = pontLocal(p, q); if (l[1] < 0.15) continue; for (const m of halle(p)?.meubles ?? []) if (Math.abs(l[0] - m.x) < m.hx + 0.12 && Math.abs(l[2] - m.z) < m.hz + 0.12 && l[1] < m.h + 0.1) return m.what; } return null;
}

/** Carcasse de la cour d'un garage : on la fouille à pied. */
export const FOUILLABLES: Record<string, string> = { voiture_bachee: 'Soulever la bâche', ferraille_tas: 'Fouiller la ferraille', benne: 'Fouiller les gravats', moteur_sol: 'Récupérer une pièce' };
/** Tas et voitures bâchées appris de l'habillage déjà dessiné : l'écran ne recalcule rien. Le serveur, lui, les tire du générateur (`actif.tas`). */
const appris = new Map<string, Carcasse[]>();
export function noterTas(lieu: string, l: Carcasse[]) { if (!/:garage$/.test(lieu)) return; if (appris.size > 30) appris.delete(appris.keys().next().value!); appris.set(lieu, l); memo = null; }
/** Première carcasse ou premier tas traversé par le regard avant `t` mètres : un moteur posé sur ses cales n'arrête pas le rayon du sol, on le vise quand même. */
export function carcasseVisee(o: ArrayLike<number>, d: ArrayLike<number>, t: number): Carcasse | null {
  const l = carcasses(o[0]!, o[2]!).filter((k) => distCarcasse(k, o) < t + 0.4); if (!l.length) return null;
  for (let s = 0.2; s < t + 0.12; s += 0.08) { const q = [o[0]! + d[0]! * s, o[1]! + d[1]! * s, o[2]! + d[2]! * s], e = l.find((k) => q[1]! > k.y + 0.06 && q[1]! < k.y + k.haut + 0.1 && distCarcasse(k, q) < 0.05); if (e) return e; }
  return null;
}
export interface Carcasse { id: string; x: number; y: number; z: number; yaw: number; long: number; larg: number; haut: number }
let memo: { x: number; z: number; l: Carcasse[] } | null = null;
/** Carcasses à moins de 60 m, près d'un garage seulement : son canton est alors déjà calculé. Vide à Rives, qui a ses trois épaves à part. */
export function carcasses(x: number, z: number): Carcasse[] {
  if (!actif) return []; if (memo && Math.hypot(memo.x - x, memo.z - z) < 15) return memo.l; const { ox, oz } = actif;
  const l = actif.garages(x, z, 140).length ? actif.epaves(x, z, 60).map((e): Carcasse => ({ id: e.id, x: e.x - ox, y: e.y, z: e.z - oz, yaw: e.yaw, long: e.long, larg: e.larg, haut: e.haut })).concat((actif.tas(x, z) ?? [...appris.values()].flat()).filter((e) => Math.hypot(e.x - x, e.z - z) < 60)) : [];
  memo = { x, z, l: [...new Map(l.map((e) => [e.id, e])).values()] }; return memo.l;
}
/** Distance au sol entre un point et la caisse d'une carcasse, nulle dedans. */
export function distCarcasse(e: Carcasse, p: ArrayLike<number>): number { const dx = p[0]! - e.x, dz = p[2]! - e.z, s = Math.sin(e.yaw), c = Math.cos(e.yaw); return Math.hypot(Math.max(0, Math.abs(dx * c - dz * s) - e.larg / 2), Math.max(0, Math.abs(dx * s + dz * c) - e.long / 2)); }
