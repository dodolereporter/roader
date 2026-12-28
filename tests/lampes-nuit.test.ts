import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { Matrix, Vector3 } from '../apps/client/node_modules/@babylonjs/core/Maths/math.vector.js';
import { describe, expect, test } from 'vitest';
import { Relais, type Source } from '../apps/client/src/render/world/relais.ts';

/** Une rue de bourg : des lampes au hasard des deux côtés, tous les 4 à 16 m. */
const rue: Source[] = []; { let n = 7; const hasard = () => (n = (n * 16807) % 2147483647) / 2147483647; for (let z = 0; z < 900;) { z += 4 + hasard() * 12; rue.push({ x: hasard() < 0.5 ? 5 : -5.5, y: 3, z }); } }
const trie = (z: number) => rue.map((g) => ({ g, rang: Math.hypot(g.x, g.y, g.z - z) })).sort((a, b) => a.rang - b.rang);
type Allumee = { g: Source; part: number };
/** Lumière reçue par les quatre côtés du véhicule. */
const faces = (l: Allumee[], z: number) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => l.reduce((s, p) => { const dz = p.g.z - z, d = Math.hypot(p.g.x, p.g.y, dz); return s + p.part * 7 * Math.max(0, (p.g.x * a! + dz * b!) / d) / (d * d); }, 0));
/** Plus grand changement d'une image à la suivante, sur 50 s à 45 km/h et 30 images/s. */
const pire = (f: (z: number, net: boolean) => Allumee[]) => { let z = 60, a = faces(f(z, true), z), m = 0; for (let i = 0; i < 1500; i++) { z += 12.5 / 30; const b = faces(f(z, false), z); m = Math.max(m, ...b.map((v, k) => Math.abs(v - a[k]!))); a = b; } return m; };

describe('lampes de rue au volant, à 45 km/h', () => {
  for (const ips of [15, 30, 60]) test(`${ips} images/s : aucune lampe ne s'allume ni ne s'éteint d'un coup`, () => {
    const R = new Relais<Source>(2, 0.5), dt = 1 / ips; let avant = new Map<Source, number>(), saut = 0, z = 60; R.suivre(trie(z), dt, true);
    for (let i = 0; i < 20 * ips; i++) { z += 12.5 * dt; const m = new Map(R.suivre(trie(z), dt).flatMap((p) => p ? [[p.g, p.part] as const] : [])); for (const g of new Set([...m.keys(), ...avant.keys()])) if (i) saut = Math.max(saut, Math.abs((m.get(g) ?? 0) - (avant.get(g) ?? 0))); avant = m; }
    expect(saut).toBeLessThanOrEqual(dt / 0.5 + 1e-6);
  });
  test('avec deux lampes, la lumière reçue varie comme si toutes brûlaient ; l’ancien partage la faisait sauter', () => {
    const toutes = pire((z) => trie(z).map((c) => ({ g: c.g, part: 1 }))), ancien = pire((z) => trie(z).slice(0, 2).map((c) => ({ g: c.g, part: 1 }))), R = new Relais<Source>(2, 0.5), neuf = pire((z, net) => R.suivre(trie(z), 1 / 30, net).filter((p) => !!p));
    expect(ancien).toBeGreaterThan(toutes * 3); expect(neuf).toBeLessThan(toutes * 1.5);
  });
});
test('à l’arrêt entre deux lampes à égale distance, aucune ne clignote', () => {
  const R = new Relais<Source>(1, 0.4), a = { x: -5, y: 0, z: 0 }, b = { x: 5, y: 0, z: 0 }; let changements = 0, vu: Source | null = null;
  for (let i = 0; i < 300; i++) { const d = Math.sin(i) * 0.05, l = [{ g: a, rang: 5 + d }, { g: b, rang: 5 - d }].sort((p, q) => p.rang - q.rang), p = R.suivre(l, 1 / 30, i === 0)[0]!; if (vu && p.g !== vu) changements++; vu = p.g; expect(p.part).toBe(1); }
  expect(changements).toBe(0);
});
test('places comptées, jamais deux fois la même lampe, et toutes tenues à l’arrêt', () => {
  const R = new Relais<Source>(8, 0.6); let z = 100; R.suivre(trie(z), 0, true);
  for (let i = 0; i < 400; i++) { z += 0.4; const p = R.suivre(trie(z), 1 / 30).filter((q) => !!q); expect(new Set(p.map((q) => q.g)).size).toBe(p.length); expect(p.length).toBeLessThanOrEqual(8); }
  for (let i = 0; i < 60; i++) R.suivre(trie(z), 1 / 30); expect(R.places.every((p) => p?.part === 1)).toBe(true);
});
test('une lampe éteinte s’efface en fondu, une téléportation échange tout de suite', () => {
  const R = new Relais<Source>(2, 0.5), g = { x: 0, y: 0, z: 0 }, h = { x: 90, y: 0, z: 0 }; R.suivre([{ g, rang: 1 }], 0.1, true); expect(R.places[0]!.part).toBe(1);
  R.suivre([], 0.1); expect(R.places[0]!.part).toBeCloseTo(0.8); for (let i = 0; i < 6; i++) R.suivre([], 0.1); expect(R.places[0]).toBeNull();
  R.suivre([{ g, rang: 1 }], 0.1, true); R.suivre([{ g: h, rang: 1 }], 0.1, true); expect(R.places.filter((p) => p).map((p) => [p!.g, p!.part])).toEqual([[h, 1]]);
});
test('le décor et les vraies lampes passent par ce relais', () => {
  const s = readFileSync(new URL('../apps/client/src/render/world/index.ts', import.meta.url), 'utf8'); expect(s).toMatch(/this\.rues\.suivre\(/); expect(s).toMatch(/this\.reelles\.suivre\(/);
});
/** La vraie fonction des lampes des véhicules et objets, prise dans le source et jouée avec des lampes factices : on relève à chaque image l'éclat des phares et des lampes d'objet. */
function lampesObjets() {
  const src = readFileSync(new URL('../apps/client/src/render/entities/index.ts', import.meta.url), 'utf8'), i = src.indexOf('  private lamps('), corps = src.slice(i, src.indexOf('\n  }\n', i) + 4), js = stripTypeScriptTypes(`class V { ${corps.replace('private lamps', 'lamps')} }`);
  const C = new Function('Vector3', 'smooth', 'POOL', 'd2', js + '; return V;')(Vector3, (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, { haut: 3, moyen: 2, bas: 1 }, (a: number[], b: number[]) => a.reduce((n, v, k) => n + (v - b[k]!) ** 2, 0)) as new () => { lamps(...a: unknown[]): void };
  const lampe = () => ({ intensity: 0, position: Vector3.Zero(), direction: Vector3.Zero(), range: 0, diffuse: { set() {} }, specular: { set() {} } }); return Object.assign(new C(), { q: 'bas', studio: null, recul: 1, vuLampes: null, objets: new Relais<Source>(3, 0.4), lights: [lampe(), lampe(), lampe()], spot: lampe(), mods: new Map<string, unknown>() });
}
const auto = (z: number, x = 0) => ({ ent: { spec: { len: 4 } }, root: { getWorldMatrix: () => Matrix.Translation(x, 0, z), getAbsolutePosition: () => new Vector3(x, 0, z) } });
test('phares : croiser un véhicule ne les fait jamais bondir', () => {
  const v = lampesObjets(), moi = auto(0), dt = 1 / 30; let pire = 0, avant = NaN, min = 9, max = 0;
  for (let i = 0; i < 240; i++) { v.mods = new Map<string, unknown>([['moi', moi], ['lui', auto(40 - i * 0.55, -3)]]); v.lamps([], [0, 1.4, 0], 1 / 26, { day: 0, rain: 0 }, moi, dt); const f = v.spot.intensity; if (i) pire = Math.max(pire, Math.abs(f - avant)); avant = f; min = Math.min(min, f); max = Math.max(max, f); }
  expect(min).toBeLessThan(max * 0.5); expect(pire).toBeLessThan(max * 0.3); expect(avant).toBeGreaterThan(max * 0.95);
});
test('lampes d’objet en « bas » : aller de l’une à l’autre passe par un fondu, jamais par un saut', () => {
  const v = lampesObjets(), dt = 1 / 30, L = (x: number, cle: string) => ({ p: [x, 1.6, 0], color: [1, 0.7, 0.4], power: 1.5, range: 4, x, y: 1.6, z: 0, cle }); let avant = { f: NaN, x: NaN }, plein = 0, sauts = 0, change = 0;
  for (let i = 0; i < 150; i++) { v.lamps([L(0, 'a'), L(3, 'b')], [i * 0.02, 1.6, 0.5], 1 / 26, { day: 0, rain: 0 }, null, dt); const f = v.lights[0]!.intensity, x = v.lights[0]!.position.x; plein = Math.max(plein, f); if (i && x !== avant.x) { change++; if (Math.max(f, avant.f) > plein * 0.25) sauts++; } avant = { f, x }; }
  expect(change).toBe(1); expect(sauts).toBe(0); expect(avant.f).toBeCloseTo(plein);
});
test('une place qui s’éteint reste vide une image avant de servir ailleurs', () => {
    const R = new Relais<{ x: number; y: number; z: number }>(1, 0.5), a = { x: 0, y: 0, z: 0 }, b = { x: 30, y: 0, z: 0 }; for (let i = 0; i < 20; i++) R.suivre([{ g: a, rang: 1 }, { g: b, rang: 9 }], 0.05);
    let avant: unknown = a, vides = 0; for (let i = 0; i < 40; i++) { const p = R.suivre([{ g: b, rang: 1 }, { g: a, rang: 9 }], 0.057)[0]; if (!p) vides++; else if (p.g === b && avant === a) expect(vides).toBeGreaterThan(0); if (p) avant = p.g; }
    expect(avant).toBe(b); expect(vides).toBe(1);
});
