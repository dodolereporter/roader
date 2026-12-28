/** Dossiers de siège : penchés vers l'arrière, au contact du dos : la pièce remplace celle d'origine, à ses cotes, sans coûter plus en « bas ». Sans carte graphique. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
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
import { creerHumains, lou, type Humain } from '../apps/client/src/render/humains/index.ts';
import { repli } from '../apps/client/src/render/entities/repli.ts';
import { ModuleView } from '../apps/client/src/render/entities/vehicule.ts';

const PUB = new URL('../apps/client/public/', import.meta.url), faux: unknown = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'data' ? new Uint8ClampedArray(4) : k === 'width' ? 10 : k === 'then' ? undefined : faux), set: () => true, apply: () => faux });
beforeAll(() => {
  // la série de matières demande une vraie carte graphique : tenue pour reçue
  vi.spyOn(Etoffes.prototype, 'demander').mockReturnValue({ prete: true, bandes: [] } as never); vi.spyOn(Etoffes.prototype, 'matiere').mockImplementation(function (this: { mats: { uni: unknown } }) { return this.mats.uni as never; });
  vi.stubGlobal('document', { createElement: () => ({ width: 1, height: 1, getContext: () => faux, style: {} }), fonts: null }); vi.stubGlobal('createImageBitmap', async () => ({ width: 256, height: 256, close() {} }));
  vi.stubGlobal('fetch', async (u: string) => { const f = new URL('.' + u, PUB); if (!existsSync(f)) return { ok: false }; const b = readFileSync(f); return { ok: true, headers: { get: () => '' }, json: async () => JSON.parse(String(b)), text: async () => String(b), blob: async () => new Blob([b]), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; });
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

/** Points de la peau et des habits, pose en cours, repère du monde. */
function peau(h: Humain): number[] { const out: number[] = []; for (const m of h.maillages) { const P = m.getVerticesData('position'), J = m.getVerticesData('matricesIndices'), W = m.getVerticesData('matricesWeights'), S = m.skeleton; if (!P || !J || !W || !S) continue; const T = S.getTransformMatrices(m), M = m.computeWorldMatrix(true).m; for (let i = 0; i < P.length / 3; i++) { let x = 0, y = 0, z = 0; for (let k = 0; k < 4; k++) { const w = W[i * 4 + k]!; if (!w) continue; const o = J[i * 4 + k]! * 16, a = P[i * 3]!, b = P[i * 3 + 1]!, c = P[i * 3 + 2]!; x += w * (a * T[o]! + b * T[o + 4]! + c * T[o + 8]! + T[o + 12]!); y += w * (a * T[o + 1]! + b * T[o + 5]! + c * T[o + 9]! + T[o + 13]!); z += w * (a * T[o + 2]! + b * T[o + 6]! + c * T[o + 10]! + T[o + 14]!); } out.push(x * M[0]! + y * M[4]! + z * M[8]! + M[12]!, x * M[1]! + y * M[5]! + z * M[9]! + M[13]!, x * M[2]! + y * M[6]! + z * M[10]! + M[14]!); } } return out; }
/** Pente d'un dossier, en degrés : positive vers l'arrière. null sans dossier (tabouret, siège replié). `T` : triangles x, hauteur, profondeur comptée vers l'arrière, comme dans tous les GLB du projet. */
function pente(T: number[][][]): number | null {
  const V = T.flat(), lo = [0, 1, 2].map((k) => V.reduce((m, v) => Math.min(m, v[k]!), 9e9)), hi = [0, 1, 2].map((k) => V.reduce((m, v) => Math.max(m, v[k]!), -9e9)), H = hi[1]! - lo[1]!, xm = (lo[0]! + hi[0]!) / 2, xw = (hi[0]! - lo[0]!) * 0.45, L: [number, number][] = []; if (H < 0.2) return null;
  for (const q of [0.55, 0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.9, 0.94]) {
    const y = lo[1]! + H * q; let a = 9e9, b = -9e9; for (const t of T) for (let k = 0; k < 3; k++) { const p = t[k]!, r = t[(k + 1) % 3]!; if ((p[1]! - y) * (r[1]! - y) >= 0) continue; const u = (y - p[1]!) / (r[1]! - p[1]!); if (Math.abs(p[0]! + (r[0]! - p[0]!) * u - xm) > xw) continue; const z = p[2]! + (r[2]! - p[2]!) * u; a = Math.min(a, z); b = Math.max(b, z); }
    if (b > a && b - a < 0.55 * (hi[2]! - lo[2]!)) L.push([y, (a + b) / 2]); // au-dessus de l'assise et des accoudoirs
  }
  if (L.length < 3) return null; const my = L.reduce((s, q) => s + q[0], 0) / L.length, mz = L.reduce((s, q) => s + q[1], 0) / L.length, d = L.reduce((s, q) => s + (q[0] - my) ** 2, 0), k = L.reduce((s, q) => s + (q[0] - my) * (q[1] - mz), 0) / d, deg = Math.atan(k) * 57.2958;
  return Math.abs(deg) > 50 ? null : deg;
}
/** Sièges d'un GLB : nom et triangles. */
function sieges(f: URL): [string, number[][][]][] {
  const d = readFileSync(f), n = d.readUInt32LE(12), j = JSON.parse(d.subarray(20, 20 + n).toString()), b = d.subarray(28 + n), out: [string, number[][][]][] = [];
  const lire = (i: number, k: number) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], c = a.componentType as number, t = c === 5126 || c === 5125 ? 4 : c === 5122 || c === 5123 ? 2 : 1, pas = v.byteStride ?? t * k, o = (v.byteOffset ?? 0) + (a.byteOffset ?? 0); return Array.from({ length: a.count as number }, (_, q) => Array.from({ length: k }, (__, e) => { const p = o + q * pas + e * t; return c === 5126 ? b.readFloatLE(p) : c === 5125 ? b.readUInt32LE(p) : c === 5123 ? b.readUInt16LE(p) : c === 5122 ? b.readInt16LE(p) : c === 5120 ? b.readInt8(p) : b.readUInt8(p); })); };
  for (const o of j.nodes) if (o.mesh !== undefined && /sieg|chais|canap|fauteuil|banquet|banc|transat/.test(o.name)) { const s = o.scale ?? [1, 1, 1], T: number[][][] = []; for (const p of j.meshes[o.mesh].primitives) { const P = lire(p.attributes.POSITION, 3).map((v) => v.map((x, k) => x * s[k] * (j.accessors[p.attributes.POSITION].normalized ? 1 / 32767 : 1))), I = lire(p.indices, 1).flat(); for (let i = 0; i < I.length; i += 3) T.push([P[I[i]!]!, P[I[i + 1]!]!, P[I[i + 2]!]!]); } out.push([o.name, T]); }
  return out;
}
it('tout dossier penche vers l’arrière : véhicules, sièges à monter, meubles et décors, à tous les niveaux de détail', () => {
  const M = new URL('models/', PUB), mal: string[] = []; let nb = 0, auto = 0;
  for (const f of ['vehicules.glb', 'mobilier.glb', 'decor.glb', ...['garage', 'catalogue', 'habillage'].flatMap((d) => readdirSync(new URL(d + '/', M)).filter((n) => n.endsWith('.glb')).map((n) => `${d}/${n}`))]) for (const [nom, T] of sieges(new URL(f, M))) {
    const p = pente(T), route = /^(vehicules|garage|catalogue\/(sellerie|origine))/.test(f); if (p === null) { if (route && !/tracteur/.test(nom)) mal.push(`${f} ${nom} : dossier introuvable`); continue; }
    nb++; if (route) auto++; if (p < (route ? 7 : -1) || (route && p > 24)) mal.push(`${f} ${nom} : ${p.toFixed(1)}°`); // un banc de bois peut être droit, jamais penché en avant
  }
  for (const n of ['siege_av', 'banquette_ar']) { const T: number[][][] = []; for (const g of repli(n)!.groups) { const P = g.pos, I = g.idx; for (let i = 0; i < I.length; i += 3) T.push([0, 1, 2].map((k) => { const e = I[i + k]! * 3; return [P[e]!, P[e + 1]!, -P[e + 2]!]; })); } const p = pente(T); if (!p || p < 7) mal.push(`repli ${n} : ${p}`); }
  expect(mal).toEqual([]); expect(auto).toBeGreaterThan(90); expect(nb).toBeGreaterThan(130);
}, 60_000);
it('utilitaire de départ : le dos touche le dossier sans le traverser, les mollets restent devant l’assise', async () => {
  const o = await voir('haut', undefined), L = layoutOf(o.spec), H = await creerHumains(o.s, { url: '/models/humains' }), mal: string[] = [];
  for (const [nom, taille, poids] of [['petite', 1.52, 0.35], ['grande', 1.96, 0.5], ['forte', 1.8, 1]] as const) for (const i of [0, 1, 2, 3]) {
    const S = L.seats[i]!, h = await H.creer({ ...lou(), taille, poids }); h.placer(S.x, L.floorY, S.z, 0); h.etat.assis = true; h.etat.siege = (S.y - L.floorY) / h.taille; h.etat.plafond = S.plafond ? (S.plafond - L.floorY) / h.taille : 0; for (let k = 0; k < 90; k++) H.animer(1 / 30, null as never);
    const P = peau(h), T: number[][][] = []; for (const m of o.vus().filter((q) => q.name === 'siege-' + i)) { const q = m.getVerticesData('position')!, I = m.getIndices()!, W = m.computeWorldMatrix(true).m; for (let t = 0; t < I.length; t += 3) T.push([0, 1, 2].map((n) => { const e = I[t + n]! * 3; return [q[e]! * W[0]! + W[12]!, q[e + 1]! * W[5]! + W[13]!, q[e + 2]! * W[10]! + W[14]!]; })); }
    const avant = (Y: number) => { let av = -9; for (const t of T) for (let k = 0; k < 3; k++) { const a = t[k]!, b = t[(k + 1) % 3]!; if ((a[1]! - Y) * (b[1]! - Y) >= 0) continue; const u = (Y - a[1]!) / (b[1]! - a[1]!), x = a[0]! + (b[0]! - a[0]!) * u; if (Math.abs(x - S.x) < 0.12) av = Math.max(av, a[2]! + (b[2]! - a[2]!) * u); } return av; };
    let pres = 9; for (let y = 0.1; y < 0.6; y += 0.05) { let dos = 9; for (let k = 0; k < P.length; k += 3) if (Math.abs(P[k]! - S.x) < 0.09 && Math.abs(P[k + 1]! - S.y - y) < 0.02) dos = Math.min(dos, P[k + 2]!); const d = dos - avant(S.y + y); pres = Math.min(pres, d); if (d < -0.02) mal.push(`${nom} ${i} : dos ${(d * 100).toFixed(1)} cm dans le dossier à ${y.toFixed(2)}`); }
    if (pres > 0.08) mal.push(`${nom} ${i} : dossier à ${(pres * 100).toFixed(1)} cm du dos`); let mollet = 9; for (let k = 0; k < P.length; k += 3) if (Math.abs(P[k]! - S.x) < 0.24 && P[k + 1]! > S.y - 0.22 && P[k + 1]! < S.y - 0.12) mollet = Math.min(mollet, P[k + 2]!); if (avant(S.y - 0.05) > mollet + 0.02) mal.push(`${nom} ${i} : l’assise dépasse les mollets`); h.dispose();
  }
  o.s.dispose(); expect(mal).toEqual([]);
}, 60_000);
