/** Échange entre volumes lointains et maisons détaillées : jamais de trou, jamais les deux. */
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { NullEngine } from '../apps/client/node_modules/@babylonjs/core/Engines/nullEngine';
import { Scene } from '../apps/client/node_modules/@babylonjs/core/scene';
import { PBRMaterial } from '../apps/client/node_modules/@babylonjs/core/Materials/PBR/pbrMaterial';
import { Builder } from '../apps/client/src/render/world/build.ts';
import { Cases } from '../apps/client/src/render/continent/index.ts';

const geo = () => ({ pos: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), nor: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]), uv: new Float32Array(6), tint: new Float32Array(12), data: new Float32Array(12), idx: new Uint32Array([0, 1, 2]) });
interface Demande { t: string; cx: number; cz: number; fin: boolean }
let S: Scene, demandes: { m: Demande; ok: (r: unknown) => void }[], pretes: Set<string>, posees: Set<string>, vues: Set<string>, C: Cases;
const nom = (m: Demande) => `${m.fin ? 'f' : 's'} ${m.cx} ${m.cz}`;
/** Le worker répond à tout ce qui attend ; une maison par petite case. */
const repondre = () => { for (const { m, ok } of demandes.splice(0)) ok({ t: 'bati', id: 0, geo: geo(), panneaux: [], glows: [], toits: [], ouvrages: [], coques: [null], plans: m.fin ? [{ id: 'maison ' + nom(m), objets: [] }] : [] }); };
const grandes = () => S.meshes.filter((m) => m.name.startsWith('bati s 0 0') && m.isEnabled()).length, petites = () => [...vues].filter((v) => /^maison f [0-3] [0-3]$/.test(v)).length;
const bat = { envois: { ajouter: (_o: number, f: () => void) => f() }, ajouter: (p: { id: string }, _s: unknown, _p: unknown, _g: unknown, cache = false) => { posees.add(p.id); if (!cache && pretes.has(p.id)) vues.add(p.id); }, retirer: (id: string) => { posees.delete(id); vues.delete(id); }, dessinable: (id: string) => pretes.has(id), montrer: (l: string[]) => { for (const i of l) vues.add(i); } };
/** Une image : l'ancien code montre d'office une maison dès qu'elle est prête. */
const image = (x: number, n = 1) => { for (let i = 0; i < n; i++) C.suivre(x, 512); };
// le premier programme se charge en différé, même dans le moteur factice
beforeAll(async () => { const s = new Scene(new NullEngine()), b = new Builder(); Object.assign(b, geo()); const m = b.mesh('essai', s, new PBRMaterial('m', s)); for (let k = 0; k < 200 && !m.isReady(true); k++) await new Promise((r) => setTimeout(r, 20)); expect(m.isReady(true)).toBe(true); });
beforeEach(() => {
  S = new Scene(new NullEngine()); demandes = []; pretes = new Set(); posees = new Set(); vues = new Set();
  C = new Cases(S, {} as never, new PBRMaterial('m', S) as never, { allure: 0, ask: (m: Demande, _p: unknown, ok: (r: unknown) => void) => demandes.push({ m, ok }) } as never, bat as never, () => 0, () => {}, 'bas');
  image(-700); repondre(); image(-700, 6); // loin du village : seuls les volumes simples
});
describe('échange du bâti lointain', () => {
  it('garde les volumes lointains tant que toutes les maisons ne sont pas dessinables, puis échange dans la même image', () => {
    expect(grandes()).toBe(1); image(-250); repondre(); image(-250, 9); expect(posees.size).toBeGreaterThanOrEqual(16); expect(grandes()).toBe(1); expect(petites()).toBe(0);
    const l = [...posees].filter((p) => /f [0-3] [0-3]$/.test(p)); for (const p of l.slice(1)) pretes.add(p); image(-250, 9); expect([grandes(), petites()]).toEqual([1, 0]);
    pretes.add(l[0]!); for (let i = 0; i < 9; i++) { image(-250); expect([[1, 0], [0, 16]]).toContainEqual([grandes(), petites()]); } expect([grandes(), petites()]).toEqual([0, 16]);
  });
  it('en sortant, les maisons restent jusqu’à l’arrivée des volumes, avec une marge', () => {
    image(-250); repondre(); for (const p of posees) pretes.add(p); image(-250, 9); expect(petites()).toBe(16);
    image(-330); repondre(); image(-330, 9); expect([grandes(), petites()]).toEqual([0, 16]); // demi-tour juste au-delà du seuil d'entrée : rien ne change
    image(-450); image(-450, 9); expect([grandes(), petites()]).toEqual([0, 16]); repondre(); image(-450, 9); expect([grandes(), petites()]).toEqual([1, 0]);
  });
  it('le décor attend ses murs : rien avant la première case, puis les volumes lointains ou les maisons dessinées', () => {
    const vide = new Cases(S, {} as never, new PBRMaterial('m', S) as never, { allure: 0, ask: () => {} } as never, bat as never, () => 0, () => {}, 'bas'); let murs = true; Object.assign(bat, { murs: () => murs });
    expect(vide.murs(100, 100, 20)).toBe(false); vide.suivre(-700, 512); expect(vide.murs(100, 100, 20)).toBe(false); // demandée, pas encore là
    expect(C.murs(100, 100, 20)).toBe(true); image(-250); repondre(); image(-250, 9); expect(grandes()).toBe(1); expect(C.murs(100, 100, 20)).toBe(true); // les maisons se préparent, le volume lointain tient lieu de murs
    murs = false; expect(C.murs(100, 100, 20)).toBe(false);
  });
  it('un demi-tour pendant la préparation ne laisse ni trou ni reste', () => { image(-250); repondre(); image(-250, 3); image(-450); repondre(); image(-450, 9); expect([grandes(), petites()]).toEqual([1, 0]); expect([...posees].filter((p) => /f [0-3] [0-3]$/.test(p)).length).toBe(0); });
});
