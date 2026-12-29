/** Ce que l'on voit dans les caisses d'une quête : du matériel de ligne, calé dans la fibre de bois. Repère de la caisse : fond à 0,02 m, bords à ±0,27 et ±0,17. */
import type { Vec3 } from '@roader/content';
import { ball, box, cyl, hash, lathe, merge, xf, type Grp } from './geo.ts';
import { LOOKS, type Look } from './matieres.ts';

const TEINTES: Record<string, Look> = {
  porcelaine: { c: '#ece9df', r: 0.16 }, gres: { c: '#5b2f1c', r: 0.2 }, cuivre: { c: '#b8683a', r: 0.32, m: 1 }, gaine: { c: '#1d1e20', r: 0.5 }, gaine_rouge: { c: '#9c2c1f', r: 0.5 }, bakelite: { c: '#241a16', r: 0.32 }, boitier: { c: '#c9c6ba', r: 0.55 }, boitier_bleu: { c: '#3f6d8c', r: 0.45 }, etiquette: { c: '#e6d9a8', r: 0.85 }, fibre: { c: '#b99a62', r: 1 },
};
export const teinteLot = (m: string): Partial<Look> | null => TEINTES[m] ?? (LOOKS[m] ? null : { c: '#888888' });
const grille = (nx: number, nz: number, dx: number, dz: number, f: (x: number, z: number, k: number) => Grp[]) => { const l: Grp[] = []; for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) l.push(...f((a - (nx - 1) / 2) * dx, (b - (nz - 1) / 2) * dz, a * nz + b)); return l; };
/** Fibre de bois : un matelas bosselé et quelques copeaux, pour que rien ne flotte. */
const litiere = (h: number): Grp[] => { const l = [box('fibre', [0.5, h, 0.3], [0, 0.022 + h / 2, 0], 0.015)]; for (let k = 0; k < 16; k++) { const u = hash('f' + k), v = hash('g' + k); l.push(ball('fibre', [0.035 + u * 0.03, 0.014, 0.022 + v * 0.02], [(u - 0.5) * 0.44, 0.022 + h, (v - 0.5) * 0.24], 7)); } return l; };

/** Touret couché sur la tranche : joues de bois, spires bien rangées, bout de câble dénudé. */
function bobine(mat: string, x: number): Grp[] {
  const R = 0.128, L = 0.2, spires: [number, number][] = [[0.045, -L / 2 + 0.014]], n = 11, p = (L - 0.03) / n; for (let k = 0; k < n; k++) { const y = -L / 2 + 0.015 + p * k; spires.push([0.098, y], [0.105, y + p * 0.25], [0.107, y + p * 0.5], [0.105, y + p * 0.75]); } spires.push([0.098, L / 2 - 0.015], [0.045, L / 2 - 0.014]);
  const l = [lathe(mat, spires, 26), ...[-1, 1].flatMap((s) => [cyl('bois_clair', R, 0.014, [0, s * (L / 2 - 0.007), 0], 'y', 26, R, 0.003), cyl('acier', 0.02, 0.006, [0, s * (L / 2 + 0.002), 0], 'y', 12), ...[0, 1, 2].map((k) => cyl('acier', 0.006, 0.006, [Math.sin(k * 2.1) * 0.06, s * (L / 2 + 0.002), Math.cos(k * 2.1) * 0.06], 'y', 8))]), cyl('cuivre', 0.005, 0.03, [0.1, 0.02, 0.045], 'z', 8)];
  return l.map((g) => xf(g, { r: [0, 0, Math.PI / 2], p: [x, 0.034 + R, 0] }));
}
/** Isolateur à cloches : jupes étagées, gorge pour le fil, tige filetée. */
const isolateur = (mat: string, p: Vec3, e = 1): Grp[] => [lathe(mat, [[0, 0], [0.05, 0], [0.056, 0.01], [0.044, 0.045], [0.03, 0.055], [0.046, 0.062], [0.048, 0.07], [0.036, 0.1], [0.026, 0.108], [0.026, 0.118], [0.034, 0.126], [0.03, 0.142], [0.014, 0.15], [0, 0.151]], 18), cyl('acier', 0.009, 0.05, [0, -0.02, 0], 'y', 8)].map((g) => xf(g, { s: e, p }));
/** Contacteur : boîtier, bobine sombre au milieu, bornes à vis en laiton, étiquette. */
const contacteur = (x: number, z: number, k: number): Grp[] => { const y = 0.05, l = [box('boitier', [0.12, 0.13, 0.11], [x, y + 0.065, z], 0.006), box('bakelite', [0.1, 0.05, 0.062], [x, y + 0.15, z], 0.006), box('gaine_rouge', [0.026, 0.012, 0.026], [x, y + 0.181, z], 0.003), box('etiquette', [0.05, 0.002, 0.016], [x + 0.02, y + 0.176, z + (k & 1 ? 0.018 : -0.018)], 0.0005)]; for (const s of [-1, 1]) for (const a of [-1, 0, 1]) l.push(cyl('laiton', 0.0095, 0.012, [x + a * 0.036, y + 0.135, z + s * 0.044], 'y', 10)); return l; };
/** Relais : petit capot bleu, socle noir, broches dressées. */
const relais = (x: number, z: number, k: number): Grp[] => { const y = 0.09 + (hash('r' + k) - 0.5) * 0.012, l = [box('boitier_bleu', [0.066, 0.1, 0.066], [x, y + 0.05, z], 0.005), box('bakelite', [0.074, 0.02, 0.074], [x, y + 0.11, z], 0.004)]; for (const a of [-1, 0, 1]) for (const s of [-1, 1]) l.push(box('laiton', [0.004, 0.022, 0.01], [x + a * 0.02, y + 0.13, z + s * 0.018], 0.001)); return l; };
/** Fusible à cartouche : tube de porcelaine, embouts et couteaux de laiton. */
const fusible = (x: number, y: number, z: number): Grp[] => [cyl('porcelaine', 0.023, 0.096, [x, y, z], 'x', 14), ...[-1, 1].flatMap((s) => [cyl('laiton', 0.026, 0.026, [x + s * 0.05, y, z], 'x', 14), box('laiton', [0.026, 0.004, 0.016], [x + s * 0.074, y, z], 0.001)]), box('etiquette', [0.04, 0.002, 0.018], [x, y + 0.0225, z], 0.0005)];

const LOTS: Record<string, () => Grp[]> = {
  'bobines de câble': () => [...litiere(0.02), ...bobine('gaine', -0.125), ...bobine('cuivre', 0.115)],
  contacteurs: () => [...litiere(0.045), ...grille(3, 2, 0.155, 0.142, contacteur)],
  isolateurs: () => [...litiere(0.06), ...grille(4, 2, 0.122, 0.132, (x, z, k) => isolateur(k % 3 === 1 ? 'porcelaine' : 'gres', [x, 0.082, z]))],
  porcelaines: () => [...litiere(0.07), ...grille(5, 3, 0.098, 0.092, (x, z) => isolateur('porcelaine', [x, 0.09, z], 0.78))],
  relais: () => [...litiere(0.07), ...grille(5, 3, 0.094, 0.09, relais)],
  fusibles: () => [...litiere(0.09), ...[0, 1].flatMap((n) => grille(3, 5 - n, 0.166, 0.057, (x, z) => fusible(x, 0.138 + n * 0.047, z)))],
};
export const lotConnu = (nom: string | undefined): nom is string => !!nom && nom in LOTS;
const memo = new Map<string, Grp[]>();
export const contenuLot = (nom: string): Grp[] => { let g = memo.get(nom); if (!g) memo.set(nom, g = merge(LOTS[nom]!())); return g; };
