/** Rétroviseur central : l'habitacle s'y voit, et le dehors par les vitres. */
import { existsSync, readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '../apps/client/node_modules/@babylonjs/core/Engines/nullEngine.js';
import { FreeCamera } from '../apps/client/node_modules/@babylonjs/core/Cameras/freeCamera.js';
import { Vector3 } from '../apps/client/node_modules/@babylonjs/core/Maths/math.vector.js';
import type { Mesh } from '../apps/client/node_modules/@babylonjs/core/Meshes/mesh.js';
import { TransformNode } from '../apps/client/node_modules/@babylonjs/core/Meshes/transformNode.js';
import { Scene } from '../apps/client/node_modules/@babylonjs/core/scene.js';
import { CATALOGUE, defaultSpec, layoutOf, MODELES, specModele, tiredParts, type CleModele, type Habitacle, type PlaceHabitacle } from '../packages/content/src/index.ts';
import { Etoffes } from '../apps/client/src/render/entities/etoffes.ts';
import { materialsOf } from '../apps/client/src/render/entities/matieres.ts';
import { Library } from '../apps/client/src/render/entities/models.ts';
import { baiesDe, lunetteDe, parVitre, champCote, viser, viserFlanc } from '../apps/client/src/render/entities/baies.ts';
import { Glaces } from '../apps/client/src/render/entities/glaces.ts';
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
const pieces = (l: [PlaceHabitacle, string][]): Habitacle => ({ pieces: Object.fromEntries(l.map(([k, def]) => [k, { id: 'o_' + def, def, color: CATALOGUE[def as keyof typeof CATALOGUE].color }])) });

/** Pièces montées à la demande. */
async function voir(q: 'bas' | 'moyen' | 'haut', modele: CleModele | undefined, h?: Habitacle) {
  const s = new Scene(new NullEngine()), porte = new Set<Mesh>(), c = { scene: s, mats: materialsOf(s, q), lib: await Library.load('/models/', repli), shadows: { addShadowCaster: (m: Mesh) => porte.add(m), removeShadowCaster: (m: Mesh) => porte.delete(m) }, quality: q, dirty: 0, pivot: (n: string, p: TransformNode) => { const t = new TransformNode(n, s); t.parent = p; return t; } };
  const spec = modele ? specModele(modele) : defaultSpec('utilitaire'), S = layoutOf(spec).seats[0]!, e = (habitacle?: Habitacle, rev = 1) => ({ id: 'v', type: 'module', rev, owner: 'a', name: 'v', spec, pose: { p: [0, 0, 0], q: [0, 0, 0, 1] }, tow: null, state: { door: false, curtain: false, deployed: false, lamp: false, parked: false }, access: 'amis', marks: [], km: 0, parts: tiredParts('utilitaire', 1), ...(habitacle && { habitacle }) }), v = new ModuleView(c as never, 'v') as ModuleView & { finir(): void }, oeil = [S.x, S.y + 0.66, S.z];
  const cam = new FreeCamera('oeil', new Vector3(...oeil as [number, number, number]), s); s.activeCamera = cam; cam.computeWorldMatrix();
  const tick = (n = 1) => { for (let i = 0; i < n; i++) { s.onBeforeRenderObservable.notifyObservers(s); v.tick(0.05, { quality: q, day: 1, rain: 0, wetness: 0, hour: 12, time: 0, camera: oeil } as never, 0.6, true); } };
  const mettre = async (k?: Habitacle, rev = 1) => { v.set(e(k, rev) as never); const n = Object.keys(k?.pieces ?? {}).length; for (let i = 0; i < 400; i++) { v.finir(); tick(); const L = (v as unknown as { habit: { l: Map<string, { pret: boolean }> } | null }).habit?.l; if (v.aJour && (L?.size ?? 0) === n && [...(L?.values() ?? [])].every((m) => m.pret)) break; await new Promise((r) => setTimeout(r, 15)); } tick(12); };
  const vus = () => v.root.getChildMeshes().filter((m) => m.isEnabled() && m.isVisible && m.visibility > 0 && m.getTotalIndices() > 0) as Mesh[]; await mettre(h); const qualite = async (n: 'bas' | 'haut', k: Habitacle, rev: number) => { c.quality = q = n; await mettre(k, rev); }; return { v, vus, mettre, qualite, porte, spec, S, s };
}

const MODS = [undefined, 'mini', 'pickup', 'bus', 'sport', 'camion'] as (CleModele | undefined)[];
it.each(MODS)('%s : le dehors passe par la lunette, et par elle seule', async (m) => {
  const o = await voir('haut', m), l = baiesDe(o.v.root, o.v.vitrages()), g = o.v.glaces.get('C')!, E = o.v.oeil(0), L = lunetteDe(l, E)!, V = viser(l, g.c, E, g.w / g.h);
  expect(L).toBeTruthy(); const vu = (p: number[]) => { const d = p.map((v, k) => v - g.c[k]!), f = (a: readonly number[]) => a[0]! * d[0]! + a[1]! * d[1]! + a[2]! * d[2]!; return [f(V.x), f(V.y), f(V.z)] as const; };
  // la lunette tient entière dans la glace, avec de la place autour
  for (let i = 0; i < 8; i++) { const [x, y, z] = vu([0, 1, 2].map((k) => ((i >> k) & 1 ? L.max : L.min)[k]!)); expect(z).toBeGreaterThan(0); expect(Math.abs(x / z)).toBeLessThan(V.tx); expect(Math.abs(y / z)).toBeLessThan(V.ty); }
  // la gauche du véhicule est à droite pour qui regarde vers l'arrière : le nuanceur de la glace la remet à gauche
  expect(vu([-1, g.c[1], -9])[0]).toBeGreaterThan(vu([1, g.c[1], -9])[0]);
  const mi = [0, 1, 2].map((k) => (L.min[k]! + L.max[k]!) / 2), loin = mi.map((v, k) => g.c[k]! + (v - g.c[k]!) * 8), [x, y, z] = vu(loin); expect(parVitre(V.trous, x, y, z, 0.3)).toBe(true); const haut = vu([loin[0]!, loin[1]! + 12, loin[2]!]); expect(parVitre(V.trous, ...haut, 0.3)).toBe(false);
  // des sièges et le fond sont devant la glace
  const noms = o.vus().filter((q) => { const b = q.getBoundingInfo().boundingSphere, [a, , c] = vu([b.centerWorld.x, b.centerWorld.y, b.centerWorld.z]); return c > 0 && Math.abs(a) < V.tx * c + b.radiusWorld; }).map((q) => q.name); expect(noms.some((n) => /^siege/.test(n)), noms.join()).toBe(true); expect(noms.some((n) => /caisse|habitacle|interieur|coque/.test(n)), noms.join()).toBe(true); o.s.dispose();
}, 60_000);
it.runIf(process.env.ARC)('ce que coupe un rayon par la lunette', async () => {
  const o = await voir('haut', undefined), g = o.v.glaces.get('C')!; const { Ray } = await import('../apps/client/node_modules/@babylonjs/core/Culling/ray.js');
  for (const x of [0, 0.15, 0.25, 0.35, 0.45]) for (const y of [1.33, 1.38, 1.44]) { const a = new Vector3(...g.c), d = new Vector3(x, y, -2.03).subtract(a).normalize(), r = new Ray(a, d, 6), l = o.vus().map((m) => ({ n: m.name, h: r.intersectsMesh(m as never, false) })).filter((q) => q.h.hit).sort((p, q) => p.h.distance - q.h.distance).map((q) => `${q.n}@${q.h.pickedPoint!.z.toFixed(2)}`); process.stderr.write(`${x} ${y} : ${l.join(' ')}\n`); } o.s.dispose();
});
it.each(MODS)('%s : les rétros de côté montrent un peu de caisse, le flanc de la remorque et la route', async (m) => {
  const o = await voir('haut', m), spec = o.spec, E = o.v.oeil(0), demi = spec.wid / 2, fin = -spec.len / 2;
  for (const n of ['G', 'D'] as const) {
    const g = o.v.glaces.get(n)!, c = g.c, s = Math.sign(c[0]!), ty = champCote(c, E, g.h), V = viserFlanc(c, demi, fin, ty, g.w / g.h), vu = (x: number, y: number, z: number) => { const d = [x - c[0]!, y - c[1]!, z - c[2]!], p = d[0]! * V.z[0] + d[1]! * V.z[1] + d[2]! * V.z[2]; return (d[0]! * V.x[0] + d[1]! * V.x[1] + d[2]! * V.x[2]) / p / V.tx; };
    const caisse = vu(s * demi, c[1]!, fin); if (process.env.ARC) process.stderr.write(`${m} ${n} ${c.map((v) => v.toFixed(2))} ty ${ty.toFixed(2)} tx ${V.tx.toFixed(2)} demi ${demi} fin ${fin} caisse ${caisse.toFixed(2)} remorque ${vu(s * 1.15, 1.3, fin - 5).toFixed(2)} voie ${vu(s * (demi + 3), 0, c[2]! - 25).toFixed(2)}\n`); /* côté conducteur, le montant de la portière cache un cinquième de la glace : la caisse y tient plus de place */ expect(Math.abs(caisse), `${s}`).toBeGreaterThan(s < 0 ? 0.2 : 0.45); expect(Math.abs(caisse)).toBeLessThan(s < 0 ? 0.4 : 0.75);
    const remorque = vu(s * 1.15, 1.3, fin - 5); expect(Math.abs(remorque)).toBeLessThan(1); /* la voie d'à côté, 3 m plus loin sur le côté, à 25 m */ expect(Math.abs(vu(s * (demi + 3), 0, c[2]! - 25))).toBeLessThan(1);
  } o.s.dispose();
});
describe('cadence des glaces en roulant', () => {
  // à 20 images par seconde, en courbe : toute la route vue dans la glace doit se trouver dans la dernière image dessinée, sinon son bord s'étire
  it('le recalage ne sort jamais de l’image', async () => {
    vi.stubGlobal('innerWidth', 1920); vi.stubGlobal('innerHeight', 1080);
    const o = await voir('bas', undefined), s = o.s, cam = s.activeCamera as FreeCamera, E = o.v.oeil(0), G = new Glaces({ scene: s, quality: 'bas' } as never, () => []), R = o.v.root; cam.parent = R; cam.position.set(E[0], E[1], E[2]); cam.minZ = 0.05; cam.rotation.set(0, -0.1, 0); cam.fov = 1.35; cam.getProjectionMatrix(); G.equiper(o.v); R.rotationQuaternion = null; let pire = 0, ou = '';
    for (let i = 0; i < 120; i++) {
      R.rotation.y += 0.25 / 20; R.position.x += Math.sin(R.rotation.y) * 16 / 20; R.position.z += Math.cos(R.rotation.y) * 16 / 20; R.computeWorldMatrix(true); cam.computeWorldMatrix(); G.animer(1 / 20, cam, 58, 1); if (i < 60) continue;
      for (const g of G.liste) if (g.faite) for (const u of [0.02, 0.5, 0.98]) for (const v of [0.02, 0.5, 0.98]) { const c = g.champ, d = [(1 - u * 2) * c.x + c.z, (v * 2 - 1) * c.y + c.w] as const, b = -(d[0] * g.sol.x + d[1] * g.sol.y + g.sol.z), k = b > 0.0001 ? Math.min(g.sol.w / b, 400) : 400, q = Vector3.TransformCoordinates(new Vector3(d[0] * k, d[1] * k, k), g.recale), e = Math.max(Math.abs(q.x / q.z / c.x), Math.abs(q.y / q.z / c.y)) / 1.08; if (q.z <= 0 || e > pire) { pire = q.z <= 0 ? 99 : e; ou = `${g.nom} ${u} ${v}`; } }
    }
    expect(pire, ou).toBeLessThan(1.1); /* un filet au bord d'un coin de ciel, en courbe serrée */ G.dispose(); s.dispose();
  });
  it('sous 30 images par seconde, la glace de côté descend entre 4 et 6 dessins, puis remonte', async () => {
    vi.stubGlobal('innerWidth', 1920); vi.stubGlobal('innerHeight', 1080);
    const o = await voir('moyen', undefined), s = o.s, cam = s.activeCamera as FreeCamera, E = o.v.oeil(0), G = new Glaces({ scene: s, quality: 'moyen' } as never, () => []); cam.position.set(E[0], E[1], E[2]); cam.minZ = 0.05; cam.rotation.set(0, -0.1, 0); cam.fov = 1.35; cam.computeWorldMatrix(); cam.getProjectionMatrix(); G.equiper(o.v);
    // dessins par seconde de la glace gauche sur les deux dernières secondes d'un palier
    const palier = (ips: number, dure: number) => { let n = 0; for (let i = 0; i < ips * dure; i++) { o.v.root.position.z += 15 / ips; o.v.root.computeWorldMatrix(true); cam.position.z = E[2] + o.v.root.position.z; G.animer(1 / ips, cam, 54, 1); if (i >= ips * (dure - 2) && s.customRenderTargets.some((t) => t.name === 'retro-G')) n++; } return n / 2; };
    expect(palier(60, 5)).toBeGreaterThanOrEqual(15); const lent = palier(25, 6); expect(lent).toBeGreaterThanOrEqual(4); expect(lent).toBeLessThanOrEqual(6.5);
    expect(palier(33, 6), 'entre 30 et 36, on ne remonte pas').toBeLessThanOrEqual(7); expect(palier(60, 9)).toBeGreaterThanOrEqual(15); G.dispose(); s.dispose();
  });
  // les trois glaces en vue : le nombre de dessins du dehors par image ne monte pas quand la machine peine
  it.each([['moyen', 45, 0.7], ['moyen', 40, 0.7], ['moyen', 25, 0.7], ['moyen', 15, 0.7], ['haut', 40, 1], ['haut', 25, 1], ['haut', 15, 1], ['bas', 25, 0.7]] as const)('%s à %d images par seconde : au plus %d dessin par image', async (q, ips, max) => {
    vi.stubGlobal('innerWidth', 1920); vi.stubGlobal('innerHeight', 1080);
    const o = await voir(q, undefined), s = o.s, cam = s.activeCamera as FreeCamera, E = o.v.oeil(0), G = new Glaces({ scene: s, quality: q } as never, () => []); cam.position.set(E[0], E[1], E[2]); cam.minZ = 0.05; cam.rotation.set(0, 0.1, 0); cam.fov = 2.1; cam.computeWorldMatrix(); cam.getProjectionMatrix(); G.equiper(o.v); let n = 0, tout = 0, N = 0; const vues = new Set<string>();
    for (let i = 0; i < ips * 10; i++) { o.v.root.position.z += 15 / ips; o.v.root.computeWorldMatrix(true); cam.position.z = E[2] + o.v.root.position.z; G.animer(1 / ips, cam, 54, 1); if (i < ips * 4) continue; N++; for (const t of s.customRenderTargets) { tout++; if (!t.name.endsWith('proche')) { n++; vues.add(t.name); } } }
    expect(vues.size).toBe(3); expect(n / N).toBeLessThanOrEqual(max); expect(tout / N, 'habitacle compris').toBeLessThanOrEqual(max + 0.4); G.dispose(); s.dispose();
  });
  // machine tenue à tant d'images par seconde : glace regardée, puis les autres
  it.each([['haut', 60, 60, 15], ['moyen', 60, 25, 15], ['bas', 60, 20, 10], ['bas', 30, 10, 5], ['bas', 24, 8, 4]] as const)('%s à %d images par seconde', async (q, ips, vite, autres) => {
    vi.stubGlobal('innerWidth', 1920); vi.stubGlobal('innerHeight', 1080);
    const o = await voir(q, undefined), s = o.s, cam = s.activeCamera as FreeCamera, E = o.v.oeil(0), G = new Glaces({ scene: s, quality: q } as never, () => []), faits: Record<string, number[]> = {}; cam.position.set(E[0], E[1], E[2]); cam.minZ = 0.05; cam.rotation.set(0, -0.1, 0); cam.fov = 1.35; cam.computeWorldMatrix(); cam.getProjectionMatrix(); G.equiper(o.v);
    { const m = G.liste.flatMap((g) => [g.dehors.cam, g.proche.cam].map((c) => c.getProjectionMatrix())), A = G.liste.map((g) => m[G.liste.indexOf(g) * 2]!.m); expect(new Set(m).size).toBe(6); G.liste.forEach((g, i) => expect(A[i]![5]! / A[i]![0]!, g.nom).toBeCloseTo(g.w / g.h, 2)); }
    const pire: number[] = []; for (let i = 0; i < ips * 6; i++) { o.v.root.position.z += 15 / ips; o.v.root.computeWorldMatrix(true); cam.position.z = E[2] + o.v.root.position.z; /* pas de recalcul ici : en jeu non plus, la caméra n'est placée qu'au moment du rendu */ G.animer(1 / ips, cam, 54, 1); if (i < ips * 4) continue; const l = s.customRenderTargets.map((t) => t.name).filter((n) => !n.endsWith('proche')); pire.push(l.length); for (const n of l) (faits[n] ??= []).push(i); }
    const parS = (n: string) => (faits[n]?.length ?? 0) / 2, l = Object.keys(faits); process.env.ARC && process.stderr.write(`${q} ${ips} ${l.map((n) => n + ' ' + parS(n))} pire ${Math.max(...pire)}\n`);
    expect(l).toContain('retro-C'); expect(l.length).toBeGreaterThan(1); for (const n of l) { expect(parS(n), n).toBeGreaterThanOrEqual(autres); const pas = faits[n]!.slice(1).map((v, i) => v - faits[n]![i]!); expect(new Set(pas).size, `${n} : pas régulier`).toBe(1); } expect(Math.max(...l.map(parS))).toBeGreaterThanOrEqual(vite); if (q === 'bas') expect(Math.max(...pire), 'une glace par image').toBe(1); G.dispose(); s.dispose();
  });
});
it.runIf(process.env.COUT)('temps du tri et des listes', async () => {
  vi.stubGlobal('innerWidth', 1920); vi.stubGlobal('innerHeight', 1080); const o = await voir('bas', undefined), s = o.s, cam = s.activeCamera as FreeCamera, E = o.v.oeil(0), monde = new TransformNode('monde', s), { CreateBox } = await import('../apps/client/node_modules/@babylonjs/core/Meshes/Builders/boxBuilder.js');
  for (let i = 0; i < 600; i++) { const t = new TransformNode('t', s), u = new TransformNode('u', s); t.parent = monde; u.parent = t; const m = CreateBox('decor' + i, { size: 3 + (i % 7) }, s); m.parent = u; const a = i * 2.4, r = 6 + (i % 100) * 4; m.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); m.computeWorldMatrix(true); }
  cam.position.set(E[0], E[1], E[2]); const G = new Glaces({ scene: s, quality: 'bas' } as never, () => []) as unknown as { equiper(v: unknown): void; animer(...a: unknown[]): void; trier(m: unknown): void; liste: { nom: string; vus: unknown[]; dehors: { tex: { getCustomRenderList(): unknown[] } }; proche: { tex: { getCustomRenderList(): unknown[] } } }[]; neuf: number }; G.equiper(o.v); for (let i = 0; i < 200; i++) G.animer(1 / 60, cam, 54, 1);
  const t = (n: string, f: () => unknown) => { for (let i = 0; i < 300; i++) f(); const d = performance.now(); let v: unknown; for (let i = 0; i < 400; i++) v = f(); process.stderr.write(`${n} : ${((performance.now() - d) / 400 * 1000).toFixed(0)} µs ${Array.isArray(v) ? v.length : ''}\n`); };
  t('tri', () => G.trier(o.v)); t('image', () => G.animer(1 / 6000, cam, 54, 1)); for (const g of G.liste) { t(g.nom + ' dehors (' + g.vus.length + ')', () => g.dehors.tex.getCustomRenderList()); t(g.nom + ' proche', () => g.proche.tex.getCustomRenderList()); }
  const rendu = (n: string, x: unknown[]) => t(n, () => { s.customRenderTargets.length = 0; for (const q of x) { s.customRenderTargets.push(q as never); (q as { resetRefreshCounter(): void }).resetRefreshCounter(); } s.render(); }); G.neuf = 0; s.activeCamera = cam;
  rendu('scène seule', []); for (const g of G.liste) { rendu(g.nom + ' dehors dessiné', [g.dehors.tex]); rendu(g.nom + ' proche dessiné', [g.proche.tex]); } G.neuf = 1e9; rendu('C dehors avec contrôle', [G.liste[0]!.dehors.tex]); rendu('scène seule', []);
});
