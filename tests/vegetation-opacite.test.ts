import { afterEach, expect, it, vi } from 'vitest';
import { Vegetation } from '../apps/client/src/render/world/vegetation.ts';
import { envoyerDemi, type MoteurGL } from '../apps/client/src/render/world/reduire.ts';
/* Firefox rend une image sans transparence quand createImageBitmap en change la taille : l'herbe s'y voyait en carrés pleins. */
type Image = { width: number; height: number; opaque?: boolean };
/** Carte simulée : retient ce que contient chaque texture. */
function carte(complet = true) {
  const contenu = new Map<unknown, { w: number; opaque: boolean }>(), jeu = { liee: null as unknown, notee: null as unknown, lecture: 'ecran' as unknown, attachee: null as unknown, niveau: 0 };
  const gl = new Proxy({ FRAMEBUFFER_COMPLETE: 1, getParameter: () => jeu.lecture, createTexture: () => ({}), createFramebuffer: () => ({}), bindTexture: (_c: number, t: unknown) => { jeu.liee = t; }, bindFramebuffer: (_c: number, f: unknown) => { jeu.lecture = f; }, checkFramebufferStatus: () => (complet ? 1 : 0),
    texImage2D: (...a: unknown[]) => { const b = a.at(-1) as Image; contenu.set(jeu.liee, { w: b.width, opaque: !!b.opaque }); }, framebufferTexture2D: (_a: number, _b: number, _c: number, t: unknown, n: number) => { jeu.attachee = t; jeu.niveau = n; }, copyTexImage2D: (...a: number[]) => { contenu.set(jeu.liee, { w: a[5]!, opaque: contenu.get(jeu.attachee)!.opaque }); } } as Record<string, unknown>, { get: (o, k: string) => (k in o ? o[k] : /^[A-Z_0-9]+$/.test(k) ? 7 : () => {}) });
  return { e: { _gl: gl, /* comme Babylon : rien si la texture est déjà notée liée, sauf en forçant */ _bindTextureDirectly: (_c: number, t: unknown, _u?: boolean, force?: boolean) => { if (jeu.notee !== t || force) jeu.liee = jeu.notee = t; }, _unpackFlipY: () => {} } as unknown as MoteurGL, contenu, jeu };
}
afterEach(() => vi.unstubAllGlobals());
it('la demi-image garde son opacité et l’image en cours reste liée', () => { const c = carte(), t = {}; envoyerDemi(c.e, t, { width: 2048, height: 2048 } as ImageBitmap); expect(c.contenu.get(t)).toEqual({ w: 1024, opaque: false }); expect(c.jeu.niveau).toBe(1); expect(c.jeu.lecture).toBe('ecran'); });
it('copie impossible : l’image entière est envoyée', () => { const c = carte(false), t = {}; envoyerDemi(c.e, t, { width: 2048, height: 2048 } as ImageBitmap); expect(c.contenu.get(t)).toEqual({ w: 2048, opaque: false }); expect(c.jeu.lecture).toBe('ecran'); });
it('les feuillages ne demandent jamais au navigateur de changer la taille', async () => {
  const appels: unknown[] = []; vi.stubGlobal('createImageBitmap', async (_b: unknown, o: object) => { appels.push(o); throw new Error('vu'); });
  const v = Object.create(Vegetation.prototype) as Record<string, any>; Object.assign(v, { demi: true, mort: false }); const g = { json: { materials: [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }], textures: [{ source: 0 }] }, image: () => new Blob([]) };
  await v['texture'](g, 0).catch(() => {}); expect(appels).toHaveLength(1); expect(appels[0]).not.toHaveProperty('resizeWidth');
});
it('passer en « Détaillée » en cours de partie recharge les images entières, une seule fois', async () => {
  const v = Object.create(Vegetation.prototype) as Record<string, any>, jetees: string[] = [], tailles: boolean[] = [], noms = ['coniferes', 'feuillus', 'sol', 'divers', 'lointains'];
  Object.assign(v, { demi: true, mort: false, glb: new Map(noms.map((n) => [n, {}])), mats: Object.fromEntries([...noms, 'ecorces'].map((n) => [n, { albedoTexture: { dispose: () => jetees.push(n) } }])), fonds: Object.fromEntries(noms.map((n) => [n, { setTexture: vi.fn() }])), texture: async () => { tailles.push(v['demi']); return { neuve: true }; } });
  await v['affiner'](); await v['affiner'](); expect(tailles).toEqual(Array(6).fill(false)); expect(jetees.sort()).toEqual([...noms, 'ecorces'].sort()); expect(v['mats'].sol.albedoTexture.neuve).toBe(true); expect(v['fonds'].sol.setTexture).toHaveBeenCalledOnce();
});
/** Végétation en « moyen », dont chaque image se charge quand on le demande. */
function enCours() {
  const noms = ['coniferes', 'feuillus', 'sol', 'divers', 'lointains'], file: (() => void)[] = [], jetees: string[] = [], faites: { jetee: boolean }[] = [], v = Object.create(Vegetation.prototype) as Record<string, any>;
  Object.assign(v, { demi: true, fin: false, ready: true, mort: false, herbeP: [], herbeM: [], air: { misc: [0, 0, 0, 0] }, at: [0], gAt: [0], rAt: [0], glb: new Map(noms.map((n) => [n, {}])), mats: Object.fromEntries([...noms, 'ecorces'].map((n) => [n, { albedoTexture: { dispose: () => jetees.push(n) } }])), fonds: Object.fromEntries(noms.map((n) => [n, { setTexture: vi.fn() }])),
    texture: () => new Promise((ok) => file.push(() => { const t = { jetee: false, dispose() { this.jetee = true; } }; faites.push(t); ok(t); })) });
  return { v, file, jetees, faites, suivante: async () => { file.shift()?.(); await new Promise((ok) => setTimeout(ok, 0)); } };
}
it('repasser en « Équilibrée » pendant le rechargement : chaque image est remplacée une seule fois', async () => {
  const c = enCours(); c.v['setQuality']('haut'); await c.suivante(); c.v['setQuality']('moyen'); await c.suivante(); c.v['setQuality']('haut'); expect(c.file).toHaveLength(1); while (c.file.length) await c.suivante();
  expect(c.faites).toHaveLength(6); expect(c.faites.some((t) => t.jetee)).toBe(false); expect(c.jetees).toHaveLength(6); expect(new Set(Object.values(c.v['mats']).map((m: any) => m.albedoTexture)).size).toBe(6);
});
it('monde fermé pendant le rechargement : l’image arrivée trop tard est jetée, et rien ne suit', async () => {
  const c = enCours(), avant = c.v['mats'].coniferes.albedoTexture; c.v['setQuality']('haut'); await c.suivante(); c.v['mort'] = true; await c.suivante();
  expect(c.faites.map((t) => t.jetee)).toEqual([false, true]); expect(c.file).toHaveLength(0); expect(c.v['mats'].coniferes.albedoTexture).toBe(avant); expect(c.jetees).toEqual(['sol']);
});
