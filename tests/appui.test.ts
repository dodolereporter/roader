/** Semelles au sol : debout, le talon et l'avant du pied posent à plat ; en marche, attaque du talon, pied à plat, poussée sur la pointe. Mesuré sur la chaussure elle-même, une fois déformée. */
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '../apps/client/node_modules/@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '../apps/client/node_modules/@babylonjs/core/scene.js';
import { creerHumains, type Humain, type Humains } from '../apps/client/src/render/humains/index.ts';
import { rotQ } from '../apps/client/src/render/humains/math.ts';
import { type DonneesHumain, humainParDefaut, PIECES_HUMAIN, validerHumain } from '../packages/content/src/humain.ts';

const CHAUSSURES = Object.entries(PIECES_HUMAIN).filter(([, p]) => p.cat === 'chaussures').map(([k]) => k), DT = 1 / 60;
const CORPS: Record<string, Partial<DonneesHumain>> = {
  moyen: {}, petit: { taille: 1.45, traits: 0.1 }, grand: { taille: 2.08, traits: 1 }, lourd: { poids: 1, muscle: 0.3, r: { ventre: 1, cuisses: 1 } }, mince: { poids: 0, traits: 0 }, jambes_longues: { r: { jambes: 1, pieds: -1 } }, jambes_courtes: { r: { jambes: -1, pieds: 1 } }, vieux: { age: 1 },
};
let H: Humains, scene: Scene;
beforeAll(async () => { const pub = new URL('../apps/client/public/', import.meta.url).pathname; vi.stubGlobal('fetch', async (u: string) => new Response(readFileSync(pub + u.slice(u.indexOf('models/'))))); scene = new Scene(new NullEngine()); H = await creerHumains(scene, { qualite: 'haut' } as never); }, 60000);
afterAll(() => { vi.unstubAllGlobals(); });
interface Vu { h: Humain; semelle: { talon: number[]; avant: number[]; x: Float32Array; jo: ArrayLike<number>; jw: ArrayLike<number> }[] }
const creer = async (corps: Partial<DonneesHumain>, id = 'baskets_toile'): Promise<Vu> => {
  const d = validerHumain({ ...humainParDefaut(), ...corps, tenue: { haut: { id: 'tshirt' }, bas: { id: 'jean' }, ...(id !== 'nus' && { chaussureG: { id }, chaussureD: { id } }) } } as never); const h = await H.creer(d), semelle: Vu['semelle'] = [];
  for (const g of [-1, 1]) for (const p of (h as unknown as { parties: { mesh: { getVerticesData(k: string): Float32Array | null }; piece: { m: { id: string } } | null }[] }).parties) {
    if (id === 'nus' ? p.piece : p.piece?.m.id !== id) continue; const x = p.mesh.getVerticesData('position')!, l: number[] = []; for (let v = 0; v < x.length / 3; v++) if (x[v * 3]! * g > 0 && x[v * 3 + 1]! < 0.08) l.push(v); if (!l.length) continue;
    const z = l.map((v) => x[v * 3 + 2]!), a = Math.min(...z), b = Math.max(...z), bas = (d: number, f: number) => l.filter((_, i) => { const u = (z[i]! - a) / (b - a); return u >= d && u <= f; }).sort((i, j) => x[i * 3 + 1]! - x[j * 3 + 1]!).slice(0, 14); semelle.push({ talon: bas(0, 0.28), avant: bas(0.55, 0.85), x, jo: p.mesh.getVerticesData('matricesIndices')!, jw: p.mesh.getVerticesData('matricesWeights')! });
  }
  /* en jeu, on n'est jamais pieds nus : on mesure le pied lui-même, sans l'épaisseur de la semelle */ if (id === 'nus') (h as unknown as { semelle: number }).semelle = 0;
  expect(semelle).toHaveLength(2); return { h, semelle };
};
type Sol = (x: number, z: number) => number;
/** Hauteur au-dessus du sol du talon et de l'avant de chaque semelle, en centimètres. */
const releve = ({ h, semelle }: Vu, sol: Sol) => { h.sq.envoyer(); const M = h.sq.mats, R = h.racine.computeWorldMatrix(true).m, haut = (h as unknown as { semelle: number }).semelle * h.anim.debout, y = (s: Vu['semelle'][number], v: number) => { const p = [0, 0, 0]; for (let k = 0; k < 4; k++) { const w = s.jw[v * 4 + k]!, m = s.jo[v * 4 + k]! * 16; if (w) for (let c = 0; c < 3; c++) p[c]! += w * (M[m + c]! * s.x[v * 3]! + M[m + 4 + c]! * s.x[v * 3 + 1]! + M[m + 8 + c]! * s.x[v * 3 + 2]! + M[m + 12 + c]!); } p[1]! += haut; const w = [0, 1, 2].map((c) => R[c]! * p[0]! + R[4 + c]! * p[1]! + R[8 + c]! * p[2]! + R[12 + c]!); return (w[1]! - sol(w[0]!, w[2]!)) * 100; }; return semelle.map((s, i) => ({ /** tangage du pied, degrés, pointe en l'air positive */ angle: Math.asin(rotQ(h.sq.q(h.sq.idx[i ? 'foot.R' : 'foot.L']!), [0, 0, 1])[1]) * 57.3, talon: Math.min(...s.talon.map((v) => y(s, v))), avant: Math.min(...s.avant.map((v) => y(s, v))) })); };
const plat: Sol = () => 0, montee: Sol = (_x, z) => z * 0.2, devers: Sol = (x) => x * 0.16;
/** Avance `t` secondes à la vitesse `v`, en gardant les relevés. */
const vivre = (o: Vu, t: number, v: number, sol: Sol = plat, e: Partial<Humain['etat']> = {}) => { const l: ReturnType<typeof releve>[] = []; Object.assign(o.h.etat, { vitesse: v, sol, ...e }); for (let i = 0; i < t * 60; i++) { const R = o.h.racine; R.position.z += v * DT; R.position.y = sol(R.position.x, R.position.z); o.h.anim.repere.m = R.computeWorldMatrix(true).m; o.h.anim.animer(DT, o.h.etat); l.push(releve(o, sol)); } return l; };
/** Un petit pas de replacement est permis : la semelle doit être posée au moins 80 % du temps, et jamais dans le sol. */
const droit = (l: ReturnType<typeof releve>[], nom: string, tol = 1) => { for (const i of [0, 1]) { const x = l.slice(-300).map((q) => q[i]!); for (const c of ['talon', 'avant'] as const) { expect(x.map((q) => q[c]).sort((a, b) => a - b)[Math.floor(x.length * 0.8)]!, `${nom}, ${c} en l'air`).toBeLessThan(tol); expect(Math.min(...x.map((q) => q[c])), `${nom}, ${c} dans le sol`).toBeGreaterThan(-tol); } } };

describe('debout, la semelle est à plat', () => {
  for (const id of ['nus', ...CHAUSSURES]) it(id, async () => { const o = await creer({}, id); if (id === 'palmes') { const l = vivre(o, 3, 0).slice(-60).flat(); expect(Math.max(...l.map((q) => q.talon))).toBeLessThan(1); } else droit(vivre(o, 6.5, 0), id); o.h.dispose(); });
  for (const [nom, c] of Object.entries(CORPS)) it(`corps ${nom}`, async () => { const o = await creer(c); droit(vivre(o, 6.5, 0), nom); droit(vivre(o, 6.5, 0, montee), nom + ' en montée', 1.6); droit(vivre(o, 6.5, 0, (x, z) => -montee(x, z)), nom + ' en descente', 1.6); droit(vivre(o, 6.5, 0, devers), nom + ' en dévers', 2.2); o.h.dispose(); });
  for (const [nom, e] of Object.entries({ accroupi: { accroupi: true }, 'objet lourd': { porte: 'gros', largeur: 0.5 }, 'petit objet': { porte: 'petit' }, assis: { assis: true, siege: 0.45 } } as Record<string, Partial<Humain['etat']>>)) it(nom, async () => { const o = await creer({}); droit(vivre(o, 6.5, 0, plat, e), nom); o.h.dispose(); });
  it('après une marche et une course', async () => { const o = await creer({}); vivre(o, 2, 2.7); droit(vivre(o, 6.5, 0), 'après la marche'); vivre(o, 2, 5); droit(vivre(o, 6.5, 0), 'après la course'); o.h.dispose(); });
});
describe('le pied suit la pente', () => { for (const [nom, sol, a] of [['montée', montee, 11.3], ['descente', (x: number, z: number) => -montee(x, z), -11.3]] as [string, Sol, number][]) it(nom, async () => { const o = await creer({}), l = vivre(o, 6, 0, sol).at(-1)!; for (const q of l) expect(Math.abs(q.angle - a), nom).toBeLessThan(2); o.h.dispose(); }); });
describe('en mouvement, le pied déroule', () => {
  for (const [nom, v, sol, haut] of [['marche lente', 1.35, plat, 26], ['marche', 2.7, plat, 33], ['montée', 1.35, montee, 99], ['course', 5, plat, 80]] as const) it(nom, async () => {
    const o = await creer({}), l = vivre(o, 9, v, sol).slice(120), info: string[] = []; for (const i of [0, 1]) {
      const p = l.map((x) => x[i]!), pose = p.map((q) => Math.min(q.talon, q.avant) < 1.2), appuis: (typeof p)[] = []; let cur: typeof p | null = null; p.forEach((q, k) => { if (pose[k]) { if (!cur) appuis.push((cur = [])); cur.push(q); } else cur = null; }); const bons = appuis.slice(1, -1).filter((a) => a.length > 3); expect(bons.length).toBeGreaterThan(2);
      const aplat = bons.map((a) => a.filter((q) => Math.max(q.talon, q.avant) < 2.5).length / a.length), moy = aplat.reduce((x, y) => x + y, 0) / aplat.length, attaque = bons.filter((a) => a[0]!.talon <= a[0]!.avant + 0.5).length / bons.length, pousse = bons.filter((a) => a.at(-1)!.talon > a.at(-1)!.avant + 2).length / bons.length, sous = Math.min(...p.flatMap((q) => [q.talon, q.avant]));
      info.push(`à plat ${(moy * 100).toFixed(0)} %, talon d'abord ${(attaque * 100).toFixed(0)} %, poussée ${(pousse * 100).toFixed(0)} %, sous le sol ${(-sous).toFixed(1)} cm`); if (process.env.APPUI) continue; expect(moy, nom + ' : part de l\'appui à plat').toBeGreaterThan(v > 4 ? 0.2 : 0.4); if (nom.startsWith('marche')) { expect(attaque, nom + ' : attaque du talon').toBeGreaterThan(0.9); const c = bons.map((a) => a[0]!.angle); expect(Math.min(...c), nom + ' : pointe relevée au contact').toBeGreaterThan(12); expect(Math.max(...c)).toBeLessThan(26); } expect(Math.max(...p.map((q) => q.talon)), nom + ' : remontée du talon').toBeLessThan(haut); expect(pousse, nom + ' : poussée sur la pointe').toBeGreaterThan(0.7); expect(sous, nom + ' : semelle dans le sol').toBeGreaterThan(-3);
    } if (process.env.APPUI) console.log(nom, info.join(' | ')); o.h.dispose(); });
});
