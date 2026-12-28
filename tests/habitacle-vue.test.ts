/** Habitacle monté, à l'écran : la pièce remplace celle d'origine, à ses cotes, sans coûter plus en « bas ». Sans carte graphique. */
import { existsSync, readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '../apps/client/node_modules/@babylonjs/core/Engines/nullEngine.js';
import { FreeCamera } from '../apps/client/node_modules/@babylonjs/core/Cameras/freeCamera.js';
import { Vector3 } from '../apps/client/node_modules/@babylonjs/core/Maths/math.vector.js';
import type { Mesh } from '../apps/client/node_modules/@babylonjs/core/Meshes/mesh.js';
import { TransformNode } from '../apps/client/node_modules/@babylonjs/core/Meshes/transformNode.js';
import { Scene } from '../apps/client/node_modules/@babylonjs/core/scene.js';
import { CATALOGUE, defaultSpec, layoutOf, MODELES, montageHabitacle, specModele, tiredParts, type CleModele, type Habitacle, type PlaceHabitacle } from '../packages/content/src/index.ts';
import { Etoffes } from '../apps/client/src/render/entities/etoffes.ts';
import { materialsOf } from '../apps/client/src/render/entities/matieres.ts';
import { Library } from '../apps/client/src/render/entities/models.ts';
import { ajuster, CREUX, tasser } from '../apps/client/src/render/entities/poste.ts';
import { repli } from '../apps/client/src/render/entities/repli.ts';
import { ModuleView } from '../apps/client/src/render/entities/vehicule.ts';

const PUB = new URL('../apps/client/public/', import.meta.url), faux: unknown = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'data' ? new Uint8ClampedArray(4) : k === 'width' ? 10 : k === 'then' ? undefined : faux), set: () => true, apply: () => faux });
beforeAll(() => {
  // la série de matières demande une vraie carte graphique : tenue pour reçue
  vi.spyOn(Etoffes.prototype, 'demander').mockReturnValue({ prete: true, bandes: [] } as never); vi.spyOn(Etoffes.prototype, 'matiere').mockImplementation(function (this: { mats: { uni: unknown } }) { return this.mats.uni as never; });
  vi.stubGlobal('document', { createElement: () => ({ width: 1, height: 1, getContext: () => faux, style: {} }), fonts: null }); vi.stubGlobal('createImageBitmap', async () => ({ width: 256, height: 256, close() {} }));
  vi.stubGlobal('fetch', async (u: string) => { const f = new URL('.' + u, PUB); if (!existsSync(f)) return { ok: false }; const b = readFileSync(f); return { ok: true, headers: { get: () => '' }, blob: async () => new Blob([b]), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; });
});
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
const tri = (l: Mesh[]) => l.reduce((s, m) => s + m.getTotalIndices() / 3, 0), PIECES: [PlaceHabitacle, string][] = [['conducteur', 'siege_capitonne'], ['passager', 'siege_rotin'], ['volant', 'volant_nacre'], ['pommeau', 'pommeau_huit']];
const pieces = (l: [PlaceHabitacle, string][]): Habitacle => ({ pieces: Object.fromEntries(l.map(([k, def]) => [k, { id: 'o_' + def, def, color: CATALOGUE[def as keyof typeof CATALOGUE].color }])) });

async function voir(q: 'bas' | 'haut', modele: CleModele | undefined, h?: Habitacle) {
  const s = new Scene(new NullEngine()), porte = new Set<Mesh>(), c = { scene: s, mats: materialsOf(s, q), lib: await Library.load('/models/', repli), shadows: { addShadowCaster: (m: Mesh) => porte.add(m), removeShadowCaster: (m: Mesh) => porte.delete(m) }, quality: q, dirty: 0, pivot: (n: string, p: TransformNode) => { const t = new TransformNode(n, s); t.parent = p; return t; } };
  const spec = modele ? specModele(modele) : defaultSpec('utilitaire'), S = layoutOf(spec).seats[0]!, e = (habitacle?: Habitacle, rev = 1) => ({ id: 'v', type: 'module', rev, owner: 'a', name: 'v', spec, pose: { p: [0, 0, 0], q: [0, 0, 0, 1] }, tow: null, state: { door: false, curtain: false, deployed: false, lamp: false, parked: false }, access: 'amis', marks: [], km: 0, parts: tiredParts('utilitaire', 1), ...(habitacle && { habitacle }) }), v = new ModuleView(c as never, 'v') as ModuleView & { finir(): void }, oeil = [S.x, S.y + 0.66, S.z];
  const cam = new FreeCamera('oeil', new Vector3(...oeil as [number, number, number]), s); s.activeCamera = cam; cam.computeWorldMatrix();
  const tick = (n = 1) => { for (let i = 0; i < n; i++) { s.onBeforeRenderObservable.notifyObservers(s); v.tick(0.05, { quality: q, day: 1, rain: 0, wetness: 0, hour: 12, time: 0, camera: oeil } as never, 0.6, true); } };
  const mettre = async (k?: Habitacle, rev = 1) => { v.set(e(k, rev) as never); const n = Object.keys(k?.pieces ?? {}).length; for (let i = 0; i < 400; i++) { v.finir(); tick(); const L = (v as unknown as { habit: { l: Map<string, { pret: boolean }> } | null }).habit?.l; if (v.aJour && (L?.size ?? 0) === n && [...(L?.values() ?? [])].every((m) => m.pret)) break; await new Promise((r) => setTimeout(r, 15)); } tick(12); };
  const vus = () => v.root.getChildMeshes().filter((m) => m.isEnabled() && m.isVisible && m.visibility > 0 && m.getTotalIndices() > 0) as Mesh[]; await mettre(h); const qualite = async (n: 'bas' | 'haut', k: Habitacle, rev: number) => { c.quality = q = n; await mettre(k, rev); }; return { v, vus, mettre, qualite, porte, spec, S, s };
}
it('tassement : l’assise tombe à la hauteur voulue, les pieds restent au sol, le dossier garde sa taille', () => { for (const [a, b] of [[0.31, 0.22], [0.31, 0.46], [0.19, 0.41]] as const) { const y = tasser(a, b); expect(y(0)).toBe(0); expect(y(a)).toBeCloseTo(b); expect(y(a + 0.5) - y(a)).toBeCloseTo(0.5); let p = -1; for (let i = 0; i < 40; i++) { const k = y(i * 0.02); expect(k).toBeGreaterThan(p); p = k; } } });

describe.each([undefined, 'mini', 'pickup', 'bus', 'sport', 'camion'] as (CleModele | undefined)[])('%s', (modele) => {
  it('en « bas » : ni triangle ni dessin de plus que l’origine ; montés et ôtés sans reste', async () => {
    const o = await voir('bas', modele), t0 = tri(o.vus()), d0 = o.vus().length, noms0 = o.vus().map((m) => m.name).sort(); await o.mettre(pieces(PIECES), 2); const l = o.vus(), mont = l.filter((m) => m.name.startsWith('objet '));
    if (process.env.DIRE) console.error(modele ?? 'fourgon', `${t0} -> ${tri(l)} triangles, ${d0} -> ${l.length} dessins`, mont.map((m) => `${m.name.slice(6)}:${m.getTotalIndices() / 3}`).join(' ')); expect(mont.length).toBeGreaterThanOrEqual(3); expect(l.find((m) => m.name === 'levier')!.getTotalIndices() / 3).toBeGreaterThan(200); expect(tri(l)).toBeLessThanOrEqual(t0); expect(l.length).toBeLessThanOrEqual(d0); expect(l.some((m) => m.name === 'volant')).toBe(false); expect([...o.porte].some((m) => m.name.startsWith('objet '))).toBe(false);
    await o.mettre(undefined, 3); expect(o.vus().map((m) => m.name).sort()).toEqual(noms0); expect(tri(o.vus())).toBe(t0); o.s.dispose();
  }, 60_000);
  it('en « haut » : assise et jante exactement à la place d’origine, une couture par siège désignable', async () => {
    const o = await voir('haut', modele, pieces(PIECES)), l = o.vus(), sac = l.filter((m) => m.name === 'objet siege_capitonne'); expect(sac.length).toBeGreaterThan(0); expect(sac[0]!.metadata.pick).toMatchObject({ t: 'siege', seat: 0 }); expect([...o.porte].some((m) => m.name === 'objet siege_capitonne')).toBe(true);
    const b = sac[0]!.getHierarchyBoundingVectors(), L = layoutOf(o.spec); expect(b.min.y).toBeGreaterThan(L.floorY - 0.02); expect(b.max.x).toBeLessThan(0.02); expect(Math.abs((b.min.x + b.max.x) / 2 - o.S.x)).toBeLessThan(0.03);
    const w = l.find((m) => m.name === 'objet volant_nacre')!, c = o.v.volant!.getAbsolutePosition(), P = w.getVerticesData('position')!, M = w.computeWorldMatrix(true), axe = o.v.axe, R = o.v.rayonVolant; expect(R).toBeLessThanOrEqual(montageHabitacle('volant_nacre')!.rayon!); let bord = 0, plan = 0, n = 0;
    for (let i = 0; i < P.length; i += 3) { const d = Vector3.TransformCoordinates(new Vector3(P[i]!, P[i + 1]!, P[i + 2]!), M).subtract(c), a = Vector3.Dot(d, axe), r = Math.sqrt(Math.max(0, d.lengthSquared() - a * a)); bord = Math.max(bord, r); if (r > R * 0.9) { plan += a; n++; } } expect(Math.abs(bord - R)).toBeLessThan(0.02); expect(Math.abs(plan / n), 'jante dans le plan des mains').toBeLessThan(0.012); o.s.dispose();
  }, 60_000);
});
it('chaque véhicule conduisible a son relevé d’assise', () => { for (const [k, m] of Object.entries(MODELES)) if (m.auto) expect(Object.hasOwn(CREUX, k), k).toBe(true); });
it('la qualité change en jeu : ni doublon, ni ombre oubliée, ni ombre en trop', async () => {
  const objets = (l: Iterable<Mesh>) => [...l].filter((m) => /^(objet |levier|volant$|siege)/.test(m.name)).map((m) => `${m.name}:${m.getTotalIndices() / 3}`).sort(), nu = await voir('haut', undefined), P = pieces(PIECES), ombres0 = nu.porte.size; nu.s.dispose();
  const o = await voir('haut', undefined, P), a = objets(o.vus()), pa = objets(o.porte); if (process.env.DIRE) console.error('ombres', ombres0, '->', [...o.porte].filter((m) => m.isVisible).length, pa.join(' ')); expect([...o.porte].filter((m) => m.isVisible).length).toBeLessThanOrEqual(ombres0);
  const neuf = await voir('bas', undefined, P), b = objets(neuf.vus()); neuf.s.dispose(); await o.qualite('bas', P, 2); expect(objets(o.vus())).toEqual(b); expect(objets(o.porte).filter((n) => n.startsWith('objet '))).toEqual([]);
  await o.qualite('haut', P, 3); expect(objets(o.vus())).toEqual(a); expect(objets(o.porte)).toEqual(pa); for (const m of o.porte) expect(m.isDisposed(), m.name).toBe(false); o.s.dispose();
}, 60_000);
it('banquette : une seule pièce pour deux places, à la largeur du véhicule', async () => { for (const m of [undefined, 'mini', 'camion'] as (CleModele | undefined)[]) { const spec = m ? specModele(m) : defaultSpec('utilitaire'), lay = layoutOf(spec), a = ajuster('avant', 'banquette_rayures', { spec, lay, tige: null, dz: 0, rayon: 0.19 }), w = a.s[0] * 1.24; expect(w).toBeGreaterThan(2 * Math.abs(lay.seats[0]!.x)); expect(w).toBeLessThan(spec.wid - 0.1); } });
