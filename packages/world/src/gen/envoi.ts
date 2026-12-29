/** Canton bâti ailleurs (Worker), envoyé prêt à servir : le fil d'affichage ne trace jamais de route, ce qui prend de 30 à 250 ms d'un bloc. Mêmes nombres au bit près. */
import type { Pont } from '../ponts.ts';
import { Index, type Canton, type Reseau, type Socle } from './canton.ts';
import type { Echantillon, Route } from './chemin.ts';
import type { Decor } from './decor.ts';
import { gisementsDe, type GisementDe } from './gisements.ts';
import type { MondeGen } from './monde.ts';
import { panneauxDe, type PanneauDe } from './panneaux.ts';
import { Terrain } from './relief.ts';

/** Carcasse d'une cour, en coordonnées du monde ; (cx, cz) : cadre de son plan. */
export interface EpaveDe { cx: number; cz: number; id: string; x: number; y: number; z: number; yaw: number; long: number; larg: number; haut: number }
/** Lit d'une chambre bâtie, en coordonnées du monde ; (cx, cz) : cadre de son plan. */
export interface LitDe { cx: number; cz: number; id: string; x: number; y: number; z: number; yaw: number }
export interface CantonEnvoye { i: number; j: number; /** pôle et adoucissement du terrain, déjà cherchés */ socle: Omit<Socle, 'T'> & { adouci: Terrain['adouci'] }; routes: (Omit<Route, 'samples'> & { n: number })[]; /** x, y, z, tx, tz, s, drapeaux, mur droit, mur gauche */ points: Float64Array<ArrayBuffer>; reste: Pick<Canton, 'carrefour' | 'plats' | 'lieux' | 'bacs' | 'bilan'>; /** ponts élévateurs et carcasses : présents si le canton a un garage */ ponts: Pont[]; epaves: EpaveDe[]; /** lits des motels et des pensions */ lits: LitDe[]; /** de quoi récolter */ gisements: GisementDe[]; /** panneaux des garages */ panneaux: PanneauDe[] }
const L = 9;
export const epavesDe = (d: Decor): EpaveDe[] => d.plans.flatMap((p) => p.epaves.map((e): EpaveDe => ({ cx: p.cadre.x, cz: p.cadre.z, id: e.id, x: e.x, y: e.y, z: e.z, yaw: e.yaw, long: e.long, larg: e.larg, haut: e.haut })));
export const litsDe = (d: Decor): LitDe[] => d.plans.flatMap((p) => (p.genre !== 'motel' && p.genre !== 'pension' ? [] : p.objets.flatMap((o, i): LitDe[] => (o.modele === 'lit' ? [{ cx: p.cadre.x, cz: p.cadre.z, id: `${p.id}/${i}`, x: o.x, y: o.y, z: o.z, yaw: o.yaw }] : []))));
/** lieux dont le décor porte des ponts, des carcasses ou des lits */ const UTILES = new Set<string>(['garage', 'motel', 'pension', 'cafe']);

export function emballer(m: MondeGen, i: number, j: number): CantonEnvoye {
  const c = m.canton(i, j), points = new Float64Array(c.routes.reduce((s, r) => s + r.samples.length, 0) * L); let o = 0;
  for (const r of c.routes) for (const q of r.samples) { points[o] = q.x; points[o + 1] = q.y; points[o + 2] = q.z; points[o + 3] = q.tx; points[o + 4] = q.tz; points[o + 5] = q.s; points[o + 6] = +q.tunnel + (q.pont ? 2 : 0) + (q.prof ? 4 : 0) + (q.gue ? 8 : 0) + (q.mur ? 16 : 0); if (q.mur) { points[o + 7] = q.mur[0]; points[o + 8] = q.mur[1]; } o += L; }
  const d = c.lieux.some((l) => UTILES.has(l.genre)) ? m.decor(i, j) : null;
  const { nom, ...pole } = c.pole;
  return { i, j, socle: { pole: { ...pole, nom }, sig: c.sig, noeud: c.noeud, adouci: c.T.adouci }, routes: c.routes.map(({ samples, ...r }) => ({ ...r, n: samples.length })), points, reste: { carrefour: c.carrefour, plats: c.plats, lieux: c.lieux, bacs: c.bacs, bilan: c.bilan }, ponts: d?.ponts ?? [], epaves: d ? epavesDe(d) : [], lits: d ? litsDe(d) : [], gisements: gisementsDe(m, c), panneaux: panneauxDe(m, c) };
}
/** D'un coup : essais, départ. */
export function deballer(R: Reseau, e: CantonEnvoye): Canton { const s = deballerParts(R, e); for (;;) { const r = s.next(); if (r.done) return r.value; } }
/** Par morceaux d'un millier de points, pour ne jamais arrêter l'image. */
export function* deballerParts(R: Reseau, e: CantonEnvoye): Generator<void, Canton> {
  const { T, pole, sig, noeud } = R.socleRecu(e.i, e.j, () => { const { adouci, ...s } = e.socle, T = new Terrain(R.H, e.i, e.j); T.adouci = adouci; return { T, ...s }; }), p = e.points, index = new Index(T.bb), routes: Route[] = []; let o = 0, vus = 0;
  for (const { n, ...r } of e.routes) {
    const samples: Echantillon[] = new Array(n); for (let k = 0; k < n; k++, o += L) { const f = p[o + 6]!, q: Echantillon = { x: p[o]!, y: p[o + 1]!, z: p[o + 2]!, tx: p[o + 3]!, tz: p[o + 4]!, s: p[o + 5]!, tunnel: (f & 1) > 0 }; if (f & 2) q.pont = true; if (f & 4) q.prof = true; if (f & 8) q.gue = true; if (f & 16) q.mur = [p[o + 7]!, p[o + 8]!]; samples[k] = q; }
    const v: Route = { ...r, samples }; routes.push(v); index.ajouter(v); if ((vus += n) > 1000) { vus = 0; yield; }
  }
  return { i: e.i, j: e.j, id: `${e.i},${e.j}`, T, pole, sig, noeud, routes, index, ...e.reste, panneaux: e.panneaux };
}
