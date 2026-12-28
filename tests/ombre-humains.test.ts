/** L'ombre d'une personne se dessine avec un seul maillage fondu et allégé : sa silhouette doit rester pleine, quelle que soit la tenue. */
import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { NullEngine } from '../apps/client/node_modules/@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '../apps/client/node_modules/@babylonjs/core/scene.js';
import { EMPLACEMENTS_HUMAIN, humainAleatoire, humainParDefaut, PIECES_HUMAIN, validerHumain } from '../packages/content/src/humain.ts';
import { RETRAIT_OMBRE } from '../apps/client/src/render/entities/personnage.ts';
const { creerHumains } = await import('../apps/client/src/render/humains/index.ts');

const PAS = 0.01, L = 220, HT = 230;
type M = { p: ArrayLike<number>; i: ArrayLike<number> };
/** Silhouette vue sous un azimut donné, une case par centimètre. */
function silhouette(l: M[], az: number): Uint8Array {
  const g = new Uint8Array(L * HT), c = Math.cos(az), s = Math.sin(az);
  for (const { p, i } of l) for (let k = 0; k < i.length; k += 3) {
    const X: number[] = [], Y: number[] = []; for (let e = 0; e < 3; e++) { const a = i[k + e]! * 3; X.push((p[a]! * c + p[a + 2]! * s) / PAS + L / 2); Y.push(p[a + 1]! / PAS + 10); }
    const d = (Y[1]! - Y[2]!) * (X[0]! - X[2]!) + (X[2]! - X[1]!) * (Y[0]! - Y[2]!); if (Math.abs(d) < 1e-9) continue;
    for (let y = Math.max(0, Math.floor(Math.min(...Y))); y <= Math.min(HT - 1, Math.ceil(Math.max(...Y))); y++) for (let x = Math.max(0, Math.floor(Math.min(...X))); x <= Math.min(L - 1, Math.ceil(Math.max(...X))); x++) {
      const a = ((Y[1]! - Y[2]!) * (x - X[2]!) + (X[2]! - X[1]!) * (y - Y[2]!)) / d, b = ((Y[2]! - Y[0]!) * (x - X[2]!) + (X[0]! - X[2]!) * (y - Y[2]!)) / d; if (a >= -1e-6 && b >= -1e-6 && a + b <= 1 + 1e-6) g[y * L + x] = 1;
    }
  }
  return g;
}
/** Trous francs : cases manquantes dont tout le voisinage manque aussi, en cm². */
function trou(plein: Uint8Array, vu: Uint8Array): number { let n = 0; for (let y = 1; y < HT - 1; y++) for (let x = 1; x < L - 1; x++) { let t = true; for (let a = -1; a < 2 && t; a++) for (let b = -1; b < 2 && t; b++) { const k = (y + a) * L + x + b; t = !!plein[k] && !vu[k]; } if (t) n++; } return n; }

it('ombre pleine pour chaque pièce et chaque tenue', async () => {
  const pub = new URL('../apps/client/public/', import.meta.url).pathname; vi.stubGlobal('fetch', async (u: string) => new Response(readFileSync(pub + u.slice(u.indexOf('models/')))));
  const H = (await creerHumains(new Scene(new NullEngine()), { qualite: 'haut' } as never)) as any, base = humainParDefaut(), cas: [string, any][] = [];
  for (const [e, cat] of Object.entries(EMPLACEMENTS_HUMAIN)) { if (e === 'chaussureD') continue; for (const [id, q] of Object.entries(PIECES_HUMAIN as Record<string, { cat: string }>)) if (q.cat === cat) cas.push([id, { ...base, tenue: { ...base.tenue, [e]: { id }, ...(e === 'chaussureG' && { chaussureD: { id } }) } }]); }
  for (let g = 0; g < 40; g++) cas.push([`hasard ${g}`, humainAleatoire(g)]);
  const mal: string[] = [], retrait = Number(process.env.RETRAIT ?? RETRAIT_OMBRE);
  for (const [nom, d] of cas) {
    const h = await H.creer(validerHumain(d)), l: M[] = [];
    for (const p of h.parties) if (!p.piece?.m.verre && !['cheveux', 'pilosite'].includes(p.piece?.m.cat) /* mèches éparses : leur contour s'allège au loin */ && p.mesh.getIndices()?.length) l.push({ p: Float32Array.from({ length: p.carte.length * 3 }, (_, k) => p.pos[p.carte[(k / 3) | 0] * 3 + (k % 3)]), i: p.mesh.getIndices() });
    const o = h.fondre(), q = o.getVerticesData('position'), nn = o.getVerticesData('normal'), i = o.getIndices();
    const t = [0, 0.8, 1.57].map((a) => { // soleil de face pour cet angle : la surface recule selon sa normale, comme dans la passe d'ombre
      const c = Math.cos(a), s = Math.sin(a), w = Float32Array.from(q); for (let k = 0; k < w.length; k += 3) { const m = Math.hypot(nn[k], nn[k + 1], nn[k + 2]) || 1, nl = (-nn[k] * s + nn[k + 2] * c) / m, b = (retrait * Math.sqrt(Math.max(0, 1 - nl * nl))) / m; for (let e = 0; e < 3; e++) w[k + e]! -= nn[k + e] * b; }
      return trou(silhouette(l, a), silhouette([{ p: w, i }], a)); }); if (Math.max(...t) > 60) mal.push(`${nom} ${t.join('/')}`); h.dispose();
  }
  expect(mal, mal.join('\n')).toEqual([]);
}, 60000);
