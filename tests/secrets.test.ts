/** Secrets : espacés, joignables à pied, différents pour chacun, jamais annoncés. N'écrit aucun emplacement, même en cas d'échec. */
import { readFileSync } from 'node:fs'; import { gunzipSync } from 'node:zlib';
import { beforeAll, describe, expect, it } from 'vitest';
import { cantonSecret, cestLheure, choseDe, coinsDe, OBJETS_SECRETS, quandDe, type Coin } from '../apps/server/src/secrets.ts';
import { decoderAtlas } from '../packages/world/src/gen/atlas.ts';
import { MondeGen } from '../packages/world/src/gen/monde.ts';

let m: MondeGen, a: { x: number; z: number }, L: { id: string; l: Coin[]; ms: number }[] = [], total = 0;
beforeAll(() => {
  m = new MondeGen({ atlas: decoderAtlas(new Uint8Array(gunzipSync(readFileSync(new URL('../packages/world/src/gen/atlas.bin.gz', import.meta.url))))) }); a = m.premiereSoiree().arrivee.aire; const [I, J] = m.coordsCanton(a.x, a.z);
  for (let i = I - 9; i <= I + 9; i++) for (let j = J - 9; j <= J + 9; j++) { total++; if (!cantonSecret(m.graine, i, j)) continue; const c = m.canton(i, j), t = performance.now(); L.push({ id: `${i},${j}`, l: coinsDe(m, c), ms: performance.now() - t }); }
}, 300_000);
describe('cachettes', () => {
  it('loin les unes des autres, et presque toujours un vrai coin', () => {
    const p = L.map((e) => e.id.split(',').map(Number)); for (let i = 0; i < p.length; i++) for (let k = 0; k < i; k++) expect(Math.max(Math.abs(p[i]![0]! - p[k]![0]!), Math.abs(p[i]![1]! - p[k]![1]!))).toBeGreaterThan(1);
    const pleins = L.filter((e) => e.l.length), /* pleine mer, montagne sans route ni lieu : personne n'y passe */ vus = L.filter((e) => { const [i, j] = e.id.split(',').map(Number), c = m.canton(i!, j!); return c.lieux.length || c.routes.length; }), t = L.map((e) => e.ms).sort((x, y) => x - y); process.stderr.write(`${total} cantons, ${L.length} cachettes, ${pleins.length} avec un coin, ${(L.reduce((n, e) => n + e.l.length, 0) / L.length).toFixed(1)} coins chacune, calcul ${t[t.length >> 1]!.toFixed(0)} ms, pire ${t.at(-1)!.toFixed(0)} ms ; ${['hauteur', 'bout', 'derriere'].map((g) => g + ' ' + L.flatMap((e) => e.l).filter((c) => c.genre === g).length).join(', ')}\n`);
    expect(L.length / total).toBeGreaterThan(0.07); expect(pleins.length / vus.length).toBeGreaterThan(0.6);
  });
  it('au sec, hors des routes, sur un sol où l’on se tient', () => { let non = 0; for (const e of L) for (const c of e.l) { const w = m.eau(c.x, c.z), r = m.nearestRoad(c.x, c.z, 12); if (w && w.dist < 2 || r && r.dist < r.road.half + 2.5 || Math.abs(m.ground(c.x + 1, c.z).y - m.ground(c.x - 1, c.z).y) > 0.9) non++; } expect(non).toBe(0); });
  it('chacun la sienne, et de quoi tout trouver sans rien annoncer', () => {
    const cles = Array.from({ length: 18 }, (_, i) => 'c' + i), C = L.filter((e) => e.l.length); let autre = 0; for (const e of C) if (choseDe(e.id, 'j_un', cles) !== choseDe(e.id, 'j_deux', cles)) autre++; expect(autre / C.length).toBeGreaterThan(0.6);
    const reste = [...cles]; for (const e of C) { const k = choseDe(e.id, 'j_un', reste); if (k) { expect(choseDe(e.id, 'j_un', reste)).toBe(k); reste.splice(reste.indexOf(k), 1); } } expect(reste.length).toBe(Math.max(0, cles.length - C.length)); expect(choseDe('0,0', 'j_un', [])).toBeNull();
    const q = Array.from({ length: 600 }, (_, i) => quandDe('c' + i, 'j')); expect(q.filter((x) => x !== 'toujours').length / 600).toBeLessThan(0.35); for (const x of ['nuit', 'pluie'] as const) { let oui = 0; for (let t = 0; t < 48 * 60_000 * 6; t += 60_000) if (cestLheure(x, t)) oui++; expect(oui, x).toBeGreaterThan(5); }
  });
  it('rien dans ce qui part au navigateur', () => { const lire = (f: string) => readFileSync(new URL('../' + f, import.meta.url), 'utf8'); for (const f of ['packages/protocol/src/index.ts', 'packages/content/src/acquis.ts', 'packages/content/src/index.ts', 'packages/world/src/cachettes.ts']) for (const k of OBJETS_SECRETS) expect(lire(f).includes(k)).toBe(false); });
});
