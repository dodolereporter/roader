/**
 * Salles ouvertes au public : dimensions, cloisons et matières, d'après la région. Le mobilier et les reliefs (lambris, papiers peints,
 * corniches) viennent de l'habillage, qui lit `Piece`.
 */
import { sinCos, teinte } from './outils.ts';
import type { Corps, MatiereMur, Peinture, Piece } from './types.ts';

type M = MatiereMur | 'chene' | 'carrelage';
/** [matière, teintes des trois nuances] ; une seule teinte vaut pour toutes. */
type P = [M, string];
interface Decor { mur: P; /** soubassement, avec sa hauteur */ bas?: [number, ...P]; sol: P; plafond: P }
/** Par usage, quatre caractères : 0 bourg, 1 marin, 2 refuge, 3 soleil. */
const DECORS: Record<Piece['usage'], [Decor, Decor, Decor, Decor]> = {
  cafe: [
    { mur: ['enduit', '#cdbb92/#b9c0a0/#d0a98c'], sol: ['chene', '#7a5636'], plafond: ['enduit', '#e6dcc6'] },
    { mur: ['planches', '#dfe3dc/#cfdad9/#e8dfc8'], bas: [1.05, 'planches', '#3f6678/#2f5b5a/#8a3f34'], sol: ['planches', '#9b8262'], plafond: ['planches', '#e8e6dc'] },
    { mur: ['planches', '#b48a5c/#a67a4e/#c09a6c'], bas: [0.9, 'moellons', '#9a8f7e'], sol: ['planches', '#6d4d34'], plafond: ['planches', '#8a6442'] },
    { mur: ['enduit', '#ecdcc0/#e6c59c/#e9e0d0'], sol: ['carrelage', '#b5694a/#a85f44/#c08a62'], plafond: ['enduit', '#f0e6d2'] },
  ],
  epicerie: [
    { mur: ['enduit', '#d8cba4/#c5cdb2/#dcc3a0'], sol: ['carrelage', '#c9bfa8'], plafond: ['enduit', '#ebe2cd'] },
    { mur: ['planches', '#d5dfe0/#e6e0cf/#c9d6cc'], sol: ['planches', '#8f7a5e'], plafond: ['planches', '#e9e7de'] },
    { mur: ['planches', '#b08656/#9d7650/#bb9567'], sol: ['planches', '#6f5038'], plafond: ['planches', '#94704c'] },
    { mur: ['enduit', '#edd9b6/#e3bd92/#ece2d2'], sol: ['carrelage', '#b87353/#aa6446/#bf8f68'], plafond: ['enduit', '#f1e7d4'] },
  ],
  poste: [
    { mur: ['enduit', '#d6cda8/#c3cbb8/#dbc8a4'], sol: ['carrelage', '#a9a08e'], plafond: ['enduit', '#ece4d0'] },
    { mur: ['enduit', '#dfe5e2/#d2dedd/#e9e2d0'], bas: [1.15, 'carrelage', '#6f9a98/#5f8796/#a9b79a'], sol: ['carrelage', '#c2bdb0'], plafond: ['enduit', '#efece2'] },
    { mur: ['planches', '#b9925f/#a77f54/#c4a071'], sol: ['planches', '#6d5039'], plafond: ['planches', '#9a744e'] },
    { mur: ['enduit', '#efe0c6/#e7cba4/#ede4d6'], sol: ['carrelage', '#b06a4c/#a25d42/#bb8860'], plafond: ['enduit', '#f2e9d8'] },
  ],
  chapelle: [
    { mur: ['enduit', '#e4d9c2/#dcd6c6/#e6d2b4'], sol: ['pierre', '#a79d8b'], plafond: ['enduit', '#ece3d0'] },
    { mur: ['enduit', '#e9ebe6/#dde6e6/#ece5d6'], bas: [1.0, 'planches', '#4f7484/#3f6664/#7d8f94'], sol: ['planches', '#8d785d'], plafond: ['planches', '#6f93a0/#5f8583/#a9b5b4'] },
    { mur: ['planches', '#b18a5b/#a37b50/#bd976a'], bas: [0.8, 'moellons', '#9b917f'], sol: ['planches', '#6b4d36'], plafond: ['planches', '#8a6544'] },
    { mur: ['enduit', '#f2ead9/#efdcba/#eee6d8'], sol: ['carrelage', '#b47a58/#a86a4c/#bd9270'], plafond: ['enduit', '#f5eee0'] },
  ],
};
const REGION: Record<string, 0 | 1 | 2 | 3> = { plaine: 0, lac: 1, littoral: 1, montagne: 2, nord: 2, desert: 3, mediterranee: 3 };
/** Le tenancier garde le goût de son pays : `t`, de 0 à 99, tire surtout le caractère de la région, parfois un autre. */
function origine(famille: string, t: number): 0 | 1 | 2 | 3 {
  const r = REGION[famille] ?? 0; if (r === 0 || famille === 'lac') return t < 45 ? 0 : t < 70 ? 2 : t < 85 ? 1 : 3;
  if (t < 65) return r; if (t < 80) return 0; const autres = ([1, 2, 3] as const).filter((e) => e !== r); return autres[t < 90 ? 0 : 1]!;
}
const LARGE = 5.8, PROFOND = 5.4, PLAFOND = 2.7;

/** Taille la salle dans le rez-de-chaussée d'un corps creux et l'habille : cloisons entre les fenêtres, faux plafond, matières. `retrait` : mètres laissés après la façade sur rue. */
export function amenager(C: Corps, usage: Piece['usage'], porteU: number, famille: string, graine: number, retrait = 0): Piece {
  const g = ((Math.floor(graine) % 9973) + 9973) % 9973, caractere = origine(famille, (g * 37 + Math.floor(g / 100) * 53) % 100), nuance = (Math.floor(g / 4) % 3) as 0 | 1 | 2, W = C.w / 2 - C.ep, D = C.d / 2 - C.ep;
  const O = C.facades.map((f) => f.ouvertures.filter((o) => o.v < C.niveaux[0]! - 0.3)); let xa = -W, xb = W, za = -D + retrait, zb = D;
  if (usage !== 'chapelle') {
    // une cloison se glisse entre deux percements de la façade, jamais contre un tableau de fenêtre
    const F = O[0]!.map((o) => [o.u - o.w / 2, o.u + o.w / 2] as const), libre = (u: number) => F.every(([a, b]) => u < a - 0.1 || u > b + 0.1), G = [-W]; for (let u = -W + 0.8; u < W - 0.75; u += 0.05) if (libre(u)) G.push(u); G.push(W);
    let mieux = 1e9; for (const a of G) for (const b of G) { if (a > porteU - 0.85 || b < porteU + 0.85 || b - a < 4.6) continue; const e = Math.abs(b - a - LARGE) + (a > -W ? 0.15 : 0) + (b < W ? 0.15 : 0); if (e < mieux) { mieux = e; xa = a; xb = b; } }
    const cotes = [...(xb === W ? O[1]!.map((o) => [o.u - o.w / 2, o.u + o.w / 2] as const) : []), ...(xa === -W ? O[3]!.map((o) => [-o.u - o.w / 2, -o.u + o.w / 2] as const) : [])];
    if (2 * D > 6.6) for (let k = 0; k < 20; k++) { const z = -D + PROFOND + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.1; if (z < -D + 4.5 || z > D - 0.8 || cotes.some(([a, b]) => z > a - 0.1 && z < b + 0.1)) continue; zb = z; break; }
    if (zb < D) C.cloisons.push({ x0: xa, z0: zb, x1: xb, z1: zb, niveau: 0, portes: [] }); if (xa > -W) C.cloisons.push({ x0: xa, z0: -D, x1: xa, z1: zb, niveau: 0, portes: [] }); if (xb < W) C.cloisons.push({ x0: xb, z0: -D, x1: xb, z1: zb, niveau: 0, portes: [] });
    if (xa > -W) xa += 0.06; if (xb < W) xb -= 0.06; if (zb < D) zb -= 0.06;
  }
  const brut = C.niveaux[0]! - (C.niveaux.length > 1 ? 0.24 : 0.04), h = usage === 'chapelle' ? brut : Math.min(brut, O.flat().reduce((m, o) => Math.max(m, o.v + o.h + 0.08), PLAFOND));
  const d = DECORS[usage][caractere], q = ([m, t]: P): Peinture => { const l = t.split('/'); return { m, t: teinte(l[nuance] ?? l[0]!) }; };
  C.salle = { h, mur: q(d.mur), sol: q(d.sol), plafond: q(d.plafond), ...(d.bas ? { bas: { h: d.bas[0], ...q([d.bas[1], d.bas[2]]) } } : {}) };
  const x = (xa + xb) / 2, z = (za + zb) / 2, [s, c] = sinCos(C.yaw), w = xb - xa, p = zb - za, ouvertures: Piece['ouvertures'] = [];
  O.forEach((l, i) => { if ((i === 0 && za > -D + 0.01) || (i === 1 && xb < W) || (i === 2 && zb < D) || (i === 3 && xa > -W)) return; for (const o of l) { const u = (i > 1 ? -o.u : o.u) - (i % 2 ? z : x); if (Math.abs(u) + o.w / 2 < (i % 2 ? p : w) / 2 + 0.05) ouvertures.push({ cote: i as 0 | 1 | 2 | 3, u, w: o.w, bas: Math.max(0, o.v), h: o.h }); } });
  return { usage, x: C.x + x * c + z * s, y: C.y, z: C.z - x * s + z * c, yaw: C.yaw, w, d: p, h, porteU: porteU - x, caractere, nuance, ouvertures };
}
/** Les deux lampes d'une salle, de part et d'autre du centre, à un quart de sa largeur, ou de sa profondeur si elle est longue. */
export function lampesSalle(p: Piece): { x: number; y: number; z: number; portee: number; c: [number, number, number]; toujours: true }[] {
  const [s, c] = sinCos(p.yaw), y = p.y + Math.min(p.h - 0.75, 3.6); const long = p.d > p.w * 1.3, dx = long ? p.d / 4 * s : p.w / 4 * c, dz = long ? p.d / 4 * c : -p.w / 4 * s; return [-1, 1].map((e) => ({ x: p.x + e * dx, y, z: p.z + e * dz, portee: p.usage === 'chapelle' ? 10 : 8, c: [1.1, 0.86, 0.58], toujours: true as const }));
}
