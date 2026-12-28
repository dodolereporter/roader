/** Convoi en « bas » : ombre en volumes simplifiés, dehors caché vu de la cabine ; rien ne change en « haut ». Sans carte graphique. */
import { existsSync, readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '../apps/client/node_modules/@babylonjs/core/Engines/nullEngine.js';
import type { Mesh } from '../apps/client/node_modules/@babylonjs/core/Meshes/mesh.js';
import { TransformNode } from '../apps/client/node_modules/@babylonjs/core/Meshes/transformNode.js';
import { Scene } from '../apps/client/node_modules/@babylonjs/core/scene.js';
import { defaultSpec, layoutOf, specModele, tiredParts, type CleModele, type ModuleKind } from '../packages/content/src/index.ts';
import { materialsOf } from '../apps/client/src/render/entities/matieres.ts';
import { Library } from '../apps/client/src/render/entities/models.ts';
import { repli } from '../apps/client/src/render/entities/repli.ts';
import { PROCHE } from '../apps/client/src/render/entities/volume.ts';
import { ModuleView } from '../apps/client/src/render/entities/vehicule.ts';

const PUB = new URL('../apps/client/public/', import.meta.url), faux: unknown = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'data' ? new Uint8ClampedArray(4) : k === 'width' ? 10 : k === 'then' ? undefined : faux), set: () => true, apply: () => faux });
beforeAll(() => {
  vi.stubGlobal('document', { createElement: () => ({ width: 1, height: 1, getContext: () => faux, style: {} }), fonts: null });
  vi.stubGlobal('fetch', async (u: string) => { const f = new URL('.' + u, PUB); if (!existsSync(f)) return { ok: false }; const b = readFileSync(f); return { ok: true, headers: { get: () => '' }, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; });
});
afterAll(() => { vi.unstubAllGlobals(); });
interface Vue { meshes: Mesh[]; glass: Mesh[]; root: TransformNode }
const tri = (l: Mesh[]) => l.reduce((s, m) => s + m.getTotalIndices() / 3, 0);
async function atelier(q: 'bas' | 'haut') {
  const s = new Scene(new NullEngine()), porte = new Set<Mesh>(), c = { scene: s, mats: materialsOf(s, q), lib: await Library.load('/models/', repli), shadows: { addShadowCaster: (m: Mesh) => porte.add(m), removeShadowCaster: (m: Mesh) => porte.delete(m) }, quality: q, dirty: 0, pivot: (n: string, p: TransformNode) => { const t = new TransformNode(n, s); t.parent = p; return t; } };
  const faire = async (kind: ModuleKind, modele?: CleModele) => {
    const spec = modele ? specModele(modele) : defaultSpec(kind), e = { id: modele ?? kind, type: 'module', rev: 1, owner: 'a', name: kind, spec, pose: { p: [0, 0, 0], q: [0, 0, 0, 1] }, tow: null, state: { door: false, curtain: false, deployed: false, lamp: false, parked: false }, access: 'amis', marks: [], km: 0, parts: tiredParts(kind, 1) }, v = new ModuleView(c as never, e.id), siege = layoutOf(spec).seats[0];
    const tick = (camera: number[], mine: boolean) => v.tick(0.016, { quality: q, day: 1, rain: 0, wetness: 0, hour: 12, time: 0, camera } as never, camera[0]! ** 2 + camera[2]! ** 2, mine); v.set(e as never); for (let i = 0; i < 200 && !v.aJour; i++) { v.finir(); if (!v.aJour) await new Promise((r) => setTimeout(r, 20)); } expect(v.aJour).toBe(true);
    const vu = () => { const o = v as unknown as Vue; return [...o.meshes, ...o.glass].filter((m) => m.isEnabled() && m.isVisible && m.visibility > 0); }, ombre = () => [...porte].filter((m) => m.isEnabled() && m.isDescendantOf(v.root)); return { v, vu, ombre, tick, oeil: siege ? [siege.x, siege.y + 0.66, siege.z] : [0, 1.5, 0] };
  };
  return { faire, porte };
}
describe('convoi en « bas »', () => {
  it('fourgon et caravane : une ombre pour le fixe, une par pièce articulée, le dehors caché depuis le siège', async () => {
    const A = await atelier('bas'), f = await A.faire('utilitaire'), k = await A.faire('caravane');
    for (const [o, max] of [[f, 12000], [k, 7000]] as const) { const l = o.ombre(); expect(l.length).toBeLessThanOrEqual(2); expect(tri(l)).toBeGreaterThan(500); expect(tri(l)).toBeLessThan(max); for (const m of l) { expect(m.isVisible).toBe(false); expect(m.layerMask).toBe(0); expect(m.isPickable).toBe(false); } }
    f.tick([0, 1.6, 8], false); const loin = f.vu(); expect(loin.some((m) => m.name === 'dehors')).toBe(true);
    f.tick(f.oeil, true); const bord = f.vu(); expect(bord.some((m) => /^(dehors|roue|echappement|moteur-ferme)/.test(m.name))).toBe(false); expect(bord.some((m) => m.name === 'planche')).toBe(true); expect(tri(bord)).toBeLessThan(75000);
    f.tick([0, 1.6, 8], true); expect(f.vu().length, 'vu de dehors, entier même assis').toBe(loin.length);
    k.tick([0, 1.6, 60], false); expect(k.vu().some((m) => m.name === 'interieur')).toBe(false); k.tick([0, 1.6, 10], false); expect(k.vu().some((m) => m.name === 'interieur')).toBe(true);
    const e = (k.v as unknown as { ent: { state: object } }).ent, tirer = (curtain: boolean) => { k.v.set({ ...e, rev: curtain ? 2 : 3, state: { ...e.state, curtain } } as never); for (let i = 0; i < 100; i++) k.tick([0, 1.6, 10], false); };
    tirer(true); expect(k.ombre().some((m) => m.name === 'rideau'), 'rideaux tirés : le soleil ne passe plus').toBe(true); tirer(false); expect(k.ombre().some((m) => m.name === 'rideau')).toBe(false);
    f.v.dispose(); k.v.dispose(); expect(A.porte.size).toBe(0);
  }, 60000);
  it.each(['mini', 'pickup', 'bus', 'sport', 'camion'] as const)('%s : même traitement', async (m) => { const A = await atelier('bas'), f = await A.faire('utilitaire', m); const l = f.ombre(); expect(l.length).toBeGreaterThan(0); expect(l.length).toBeLessThanOrEqual(5); expect(tri(l)).toBeLessThan(30000); f.tick(f.oeil, true); expect(f.vu().some((x) => x.name === 'dehors')).toBe(false); }, 60000);
  it('en « haut », chaque pièce porte son ombre et rien n’est caché', async () => { const A = await atelier('haut'), f = await A.faire('utilitaire'); expect(f.ombre().length).toBeGreaterThan(15); const l = f.ombre(), pres = l.filter((m) => PROCHE.get(m) === true), loin = l.filter((m) => PROCHE.get(m) === false); expect(pres.length).toBeGreaterThan(15); expect(loin.length).toBeGreaterThan(0); expect(loin.every((m) => m.name === 'ombre')).toBe(true); expect(tri(loin), 'zones lointaines').toBeLessThan(12000); f.tick(f.oeil, true); expect(f.vu().some((m) => m.name === 'roue')).toBe(true); expect(f.vu().some((m) => m.name === 'dehors')).toBe(false); }, 60000);
});
