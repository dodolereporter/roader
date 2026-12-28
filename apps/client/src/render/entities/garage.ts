/** Modèles entiers du garage : fichiers chargés à la demande, pièces converties une par une pour ne jamais bloquer une image. */
import { CHARNIERE, modeleDe, type BoiteLigne, type CleModele, type Pedales, type Modele, type ModuleSpec, type Vec3 } from '@roader/content';
import { orient, type Etapes, type Grp, type Piece } from './geo.ts';
import { loadGlb, type Glb } from './models.ts';
import type { Forme } from './formes.ts';

/** Finesse d'un modèle : 0 de près, 2 au loin. */
export type Niveau = 0 | 1 | 2;
const SUFFIXE = ['', '.n1', '.n2'] as const, ici = new Map<string, Glb | null>(), cours = new Set<string>();
/** Fichier déjà là, `undefined` tant qu'il arrive, `null` s'il manque. */
export function glb(nom: string, n: Niveau): Glb | null | undefined {
  const k = nom + SUFFIXE[n]; if (ici.has(k)) return ici.get(k)!; if (cours.has(k)) return undefined; cours.add(k);
  void loadGlb(`${import.meta.env?.BASE_URL ?? '/'}models/garage/${k}.glb`).then((g) => { if (!g) console.warn(`garage/${k}.glb manquant`); ici.set(k, g); cours.delete(k); }); return undefined;
}
/** Pièces nommées d'un fichier, dans le repère du jeu ; les nœuds du garage ne portent qu'une translation. */
export function* pieces(g: Glb, veut: (nom: string) => boolean = () => true): Etapes<Map<string, Piece>> {
  const out = new Map<string, Piece>(), j = g.json;
  for (const n of j.nodes) {
    if (n.mesh === undefined || !n.name || !veut(n.name)) continue; const t = n.translation ?? [0, 0, 0], groups: Grp[] = [];
    for (const pr of j.meshes[n.mesh]!.primitives) {
      const A = pr.attributes, P = g.read(A.POSITION!), N = g.read(A.NORMAL!), U = A.TEXCOORD_0 === undefined ? null : g.read(A.TEXCOORD_0), c = P.length / 3; for (let i = 2; i < P.length; i += 3) { P[i] = -P[i]!; N[i] = -N[i]!; }
      const q: Grp = { mat: (j.materials?.[pr.material ?? -1]?.name ?? 'plastique').replace(/\.\d+$/, ''), pos: Array.from(P), nor: Array.from(N), uv: U ? Array.from(U) : [], idx: Array.from(g.read(pr.indices!)) };
      if (A.COLOR_0 !== undefined) { const C = g.read(A.COLOR_0), w = C.length / c; q.ao = Array.from({ length: c }, (_, k) => C[k * w]!); } if (A.TEXCOORD_2 !== undefined) { const M = g.read(A.TEXCOORD_2), us = q.us = Array.from(M); for (let i = 1; i < us.length; i += 2) us[i] = 1 - us[i]!; } groups.push(orient(q)); yield;
    }
    out.set(n.name, { groups, pivot: [t[0]!, t[1]!, -t[2]!] });
  }
  return out;
}
/** Forme neutre : le modèle garde ses cotes. `bord` pose les accessoires communs (GPS, radio, mascotte) d'après le volant. */
export function formeModele(s: ModuleSpec): Forme {
  const m = modeleDe(s.modele!), v = m.volant ?? [-0.4136, 1.2, 0.62], sx = s.wid / 1.76, id = (x: number, y: number, z: number): Vec3 => [x, y, z];
  const pb = m.pareBrise; // ce qui se pose sur la planche (1,2 à 1,4 m dans le fourgon) ne s'enfonce jamais sous elle
  return { ext: id, rec: id, lat: id, siege: id, dz: 0, sx, bord: (x, y, z) => { const h = y - 1.2 + v[1]; return [x * v[0] / -0.4136, pb && y > 1.2 && y < 1.4 ? Math.max(h, pb.bas[0] - 0.055 + y - 1.288) : h, z - 0.62 + v[2]]; } };
}
/** Rayon dessiné de chaque roue, pour la mettre à la taille voulue. */
export const RAYON: Record<string, number> = { roue_mini: 0.28, roue_route: 0.33, roue_crampons: 0.36, roue_neige: 0.33, roue_sport: 0.32, roue_camion: 0.48 };
/** Distance au carré → finesse, avec une marge pour ne pas hésiter à la limite. */
export function niveau(d2: number, avant: Niveau, q: string): Niveau {
  const [a, b] = q === 'haut' ? [28, 95] : q === 'moyen' ? [12, 55] : [0, 26], d = Math.sqrt(d2), k = (l: number, n: Niveau) => (avant <= n ? l * 1.12 : l * 0.95); return d < k(a, 0) ? 0 : d < k(b, 1) ? 1 : 2;
}
/** Tête de l'îlot de chaque sommet : deux sommets au même endroit ou sur le même triangle vont ensemble. */
function ilots(g: Grp): (i: number) => number {
  const n = g.pos.length / 3, p = Array.from({ length: n }, (_, i) => i), tete = (i: number): number => { while (p[i] !== i) i = p[i] = p[p[i]!]!; return i; }, vu = new Map<string, number>();
  for (let i = 0; i < n; i++) { const k = [0, 1, 2].map((c) => Math.round(g.pos[i * 3 + c]! * 1e4)).join(); const o = vu.get(k); if (o === undefined) vu.set(k, i); else p[tete(i)] = tete(o); }
  for (let i = 0; i < g.idx.length; i += 3) { p[tete(g.idx[i]!)] = tete(g.idx[i + 1]!); p[tete(g.idx[i + 2]!)] = tete(g.idx[i + 1]!); } return tete;
}
/** Détache la ligne d'échappement moulée avec le châssis : le reste, puis la ligne. */
export function detacher(l: Grp[], boites: readonly BoiteLigne[], pivot: Vec3 = [0, 0, 0]): [Grp[], Grp[]] {
  const reste: Grp[] = [], ligne: Grp[] = [];
  for (const g of l) {
    const B = boites.filter((b) => b.mats.includes(g.mat)); if (!B.length) { reste.push(g); continue; } const tete = ilots(g), vu = new Map<number, number[]>();
    for (const i of g.idx) { const t = tete(i); let q = vu.get(t); if (!q) vu.set(t, q = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]); for (let k = 0; k < 3; k++) { const v = g.pos[i * 3 + k]! + pivot[k]!; q[k] = Math.min(q[k]!, v); q[k + 3] = Math.max(q[k + 3]!, v); } }
    const a = new Set<number>(); for (const [t, q] of vu) if (B.some((b) => [0, 1, 2].every((k) => q[k]! >= b.a[k]! && q[k + 3]! <= b.b[k]!) && Math.hypot(q[3]! - q[0]!, q[4]! - q[1]!, q[5]! - q[2]!) >= b.min)) a.add(t);
    const I: [number[], number[]] = [[], []]; for (let i = 0; i < g.idx.length; i += 3) I[a.has(tete(g.idx[i]!)) ? 1 : 0].push(g.idx[i]!, g.idx[i + 1]!, g.idx[i + 2]!);
    if (!I[1].length) { reste.push(g); continue; } if (I[0].length) reste.push(extraire({ ...g, idx: I[0] })); ligne.push(extraire({ ...g, idx: I[1] }));
  }
  return [reste, ligne];
}
/** Sépare les deux essuie-glaces, îlot par îlot. */
export function essuies(l: Grp[]): [Grp[], Grp[]] {
  let a = 1e9, b = -1e9; for (const g of l) for (let i = 0; i < g.pos.length; i += 3) { a = Math.min(a, g.pos[i]!); b = Math.max(b, g.pos[i]!); } const lim = (a + b) / 2 - 0.04, out: [Grp[], Grp[]] = [[], []];
  for (const g of l) {
    const n = g.pos.length / 3, tete = ilots(g), x0 = new Map<number, [number, number]>(); for (let i = 0; i < n; i++) { const t = tete(i), q = x0.get(t), x = g.pos[i * 3]!; if (q) { q[0] = Math.min(q[0], x); q[1] = Math.max(q[1], x); } else x0.set(t, [x, x]); }
    const I: [number[], number[]] = [[], []]; for (let i = 0; i < g.idx.length; i += 3) { const q = x0.get(tete(g.idx[i]!))!; I[(q[0] + q[1]) / 2 > lim ? 1 : 0].push(g.idx[i]!, g.idx[i + 1]!, g.idx[i + 2]!); } for (const k of [0, 1] as const) if (I[k].length) out[k].push({ ...g, idx: I[k] });
  }
  return out;
}
/** Détache les trois pédales des commandes : le reste, puis débrayage, frein, accélérateur, ramenés à leur charnière. */
export function pedales(l: Grp[], p: Pedales): { reste: Grp[]; p: [Grp[], Grp[], Grp[]] } {
  const out: [Grp[], Grp[], Grp[]] = [[], [], []], reste: Grp[] = [], y0 = p.y - 0.05, y1 = p.y + CHARNIERE.y + 0.02, z0 = p.z - 0.05, z1 = p.z + CHARNIERE.z + 0.02;
  for (const g of l) {
    const I: number[][] = [[], [], [], []]; for (let i = 0; i < g.idx.length; i += 3) { let x = 0, y = 0, z = 0; for (let k = 0; k < 3; k++) { const a = g.idx[i + k]! * 3; x += g.pos[a]! / 3; y += g.pos[a + 1]! / 3; z += g.pos[a + 2]! / 3; } const n = y > y0 && y < y1 && z > z0 && z < z1 ? p.x.findIndex((q) => Math.abs(x - q) < 0.034) : -1; I[n < 0 ? 3 : n]!.push(g.idx[i]!, g.idx[i + 1]!, g.idx[i + 2]!); }
    if (I[3]!.length === g.idx.length) { reste.push(g); continue; } if (I[3]!.length) reste.push({ ...g, idx: I[3]! });
    for (const n of [0, 1, 2] as const) if (I[n]!.length) out[n].push(extraire({ ...g, idx: I[n]! }));
  }
  return { reste, p: out };
}
/** Ne garde que les sommets utilisés. */
function extraire(g: Grp): Grp {
  const vu = new Map<number, number>(), l: number[] = [], idx = g.idx.map((i) => { let n = vu.get(i); if (n === undefined) { vu.set(i, n = l.length); l.push(i); } return n; }), n = g.pos.length / 3, q: Grp = { ...g, idx };
  for (const [k, v] of Object.entries(g)) if (k !== 'idx' && Array.isArray(v) && v.length && v.length % n === 0) { const w = v.length / n; (q as unknown as Record<string, number[]>)[k] = l.flatMap((i) => (v as number[]).slice(i * w, (i + 1) * w)); } return q;
}
/** Pièces que le véhicule monte lui-même, articulées ou réservées à la cabine ; tout le reste forme la caisse. */
export const A_PART = /^(capot|porte[GD]|garniture_porte_[GD]|tableau_de_bord|levier|commandes|retro_central|retro_\w+_glace|cadran_\w+|siege_av|banquette_a[rv]|cellule_porte_[GD]|pare_brise|essuie_glaces|volant|aiguille|galerie)$/;
export const INTERIEUR = ['tableau_de_bord', 'levier', 'commandes'];
/** Pièces d'une remorque qui bougent quand on la déploie : axe, angle fermé, angle ouvert. */
export const OUVRE: Record<string, { axe: 'x' | 'y'; ferme: number; ouvert: number }> = { hayon: { axe: 'x', ferme: 0, ouvert: 1.25 }, rampe_G: { axe: 'x', ferme: 1.35, ouvert: 0 }, rampe_D: { axe: 'x', ferme: 1.35, ouvert: 0 } };
/** Portes des pièces roulantes et de la cellule du camion : angle ouvert autour de leur gond, commandé par l'état de la porte. */
export const PORTES_PIECE: Record<string, number> = { porte_serre: 1.9, porte_sauna: 1.9, porte_chambre: 1.9, porteD: -1.5, cellule_porte_G: 2.2, cellule_porte_D: -2.2 };
/** Baie coulissante de la chambre : course le long de la paroi. */
export const COULISSE: Record<string, number> = { porte_baie: -1.15 };
export type { CleModele, Modele };
