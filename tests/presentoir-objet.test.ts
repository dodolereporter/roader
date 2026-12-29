/** Présentoir : une même vue montre un objet puis un autre ; l'ancien modèle s'en va toujours. Sans carte graphique. */
import { existsSync, readFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { NullEngine } from '../apps/client/node_modules/@babylonjs/core/Engines/nullEngine.js';
import type { Mesh } from '../apps/client/node_modules/@babylonjs/core/Meshes/mesh.js';
import { TransformNode } from '../apps/client/node_modules/@babylonjs/core/Meshes/transformNode.js';
import { Scene } from '../apps/client/node_modules/@babylonjs/core/scene.js';
import { itemDef, type ItemEnt, type ItemKey } from '../packages/content/src/index.ts';
import { Etoffes } from '../apps/client/src/render/entities/etoffes.ts';
import { materialsOf } from '../apps/client/src/render/entities/matieres.ts';
import { Library } from '../apps/client/src/render/entities/models.ts';
import { ItemView } from '../apps/client/src/render/entities/objets.ts';
import { repli } from '../apps/client/src/render/entities/repli.ts';

const PUB = new URL('../apps/client/public/', import.meta.url), faux: unknown = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'data' ? new Uint8ClampedArray(4) : k === 'width' ? 10 : k === 'then' ? undefined : faux), set: () => true, apply: () => faux });
beforeAll(() => {
  // la série de matières demande une vraie carte graphique : tenue pour reçue
  vi.spyOn(Etoffes.prototype, 'demander').mockReturnValue({ prete: true, bandes: [] } as never); vi.spyOn(Etoffes.prototype, 'matiere').mockImplementation(function (this: { mats: { uni: unknown } }) { return this.mats.uni as never; });
  vi.stubGlobal('document', { createElement: () => ({ width: 1, height: 1, getContext: () => faux, style: {} }), fonts: null }); vi.stubGlobal('createImageBitmap', async () => ({ width: 256, height: 256, close() {} }));
  vi.stubGlobal('fetch', async (u: string) => { const f = new URL('.' + u, PUB); if (!existsSync(f)) return { ok: false }; const b = readFileSync(f); return { ok: true, headers: { get: () => '' }, json: async () => JSON.parse(String(b)), text: async () => String(b), blob: async () => new Blob([b]), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; });
});
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
const objet = (def: ItemKey) => ({ id: 'presente', type: 'item', rev: 0, def, owner: 'a', color: itemDef(def).color, loc: { at: 'monde', p: [0, 0, 0], yaw: 0 }, state: { on: false, open: false, feet: true }, tag: { origin: '', km: 0, restored: 0, signed: [] } }) as unknown as ItemEnt;

it('d’un objet simple à un objet du catalogue, puis retour : jamais deux modèles l’un dans l’autre', async () => {
  const s = new Scene(new NullEngine()), porte = new Set<Mesh>(), c = { scene: s, mats: materialsOf(s, 'bas'), lib: await Library.load('/models/', repli), shadows: { addShadowCaster: (m: Mesh) => porte.add(m), removeShadowCaster: (m: Mesh) => porte.delete(m) }, quality: 'bas', dirty: 0, pivot: (n: string, p: TransformNode) => { const t = new TransformNode(n, s); t.parent = p; return t; } }, v = new ItemView(c as never, 'presente');
  v.set(objet('lampe'), null); const lampe = [...v.meshes]; expect(lampe.length).toBeGreaterThan(0);
  v.set(objet('salieres' as ItemKey), null); expect(lampe.filter((m) => !m.isDisposed()), 'la lampe est partie').toHaveLength(0); expect(lampe.filter((m) => porte.has(m)), 'son ombre aussi').toHaveLength(0);
  v.set(objet('lampe'), null); expect(v.meshes.filter((m) => !m.isDisposed()).length, 'la lampe revient').toBeGreaterThan(0); expect(v.root.getChildMeshes().every((m) => v.meshes.includes(m as Mesh)), 'et elle seule').toBe(true); v.dispose();
});
