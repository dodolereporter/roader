/** Ce qui doit rester libre : le pas des portes et le dessus des ponts élévateurs. Calculé côté serveur, d'après les plans des bâtiments. */
import { actif } from './actif.ts';
import { demandeDe, detaillee, planMaison } from './batiments/maison.ts';
import type { Porte } from './batiments/types.ts';
import { sinCos } from './gen/maths.ts';

/** Rectangle au sol, en coordonnées locales, tranche de hauteur comprise. */
export interface Passage { quoi: 'porte' | 'portail' | 'pont'; x: number; z: number; yaw: number; hx: number; hz: number; y0: number; y1: number }
const PAS = 64, memo = new Map<string, Passage[]>(); let de: unknown = null;
/** Bande libre devant et derrière une porte : le pas d'une personne, davantage quand un véhicule y passe. */
function devant(o: Porte, ox: number, oz: number): Passage {
  const large = o.w > 2.2, dehors = large ? 3 : 1.2, dedans = large ? 1.5 : 0.8, d = (dehors - dedans) / 2; return { quoi: large ? 'portail' : 'porte', x: o.x + o.fx * d - ox, z: o.z + o.fz * d - oz, yaw: Math.atan2(o.fx, o.fz), hx: o.w / 2, hz: (dehors + dedans) / 2, y0: o.y - 0.6, y1: o.y + Math.min(2.1, o.h) };
}
function carre(i: number, j: number): Passage[] { const q = batir(i, j); for (;;) { const r = q.next(); if (r.done) return r.value; } }
/** Une maison par pas : dessiner leurs plans d'un coup se sentirait. */
function* batir(i: number, j: number): Generator<void, Passage[]> {
  const a = actif!; if (de !== a) { memo.clear(); de = a; } const k = i + ',' + j; let l = memo.get(k); if (l) return l; l = [];
  const x = i * PAS + a.ox, z = j * PAS + a.oz, R = 45, T = { sol: (u: number, v: number) => a.gen.ground(u, v).y, eau: () => 999, route: () => null }, s = a.gen.statiquesDans(x - R, z - R, x + PAS + R, z + PAS + R), pres = (p: Passage) => { if (p.x >= i * PAS - 6 && p.x < (i + 1) * PAS + 6 && p.z >= j * PAS - 6 && p.z < (j + 1) * PAS + 6) l!.push(p); };
  for (const p of s.plans) for (const o of p.portes) pres(devant(o, a.ox, a.oz)); for (const h of s.houses) if (detaillee(h)) { yield; for (const o of planMaison(demandeDe(h), T).portes) pres(devant(o, a.ox, a.oz)); }
    else { const n = Math.max(1, Math.floor((h.w - 1.2) / 2.35)), u = -h.w / 2 + h.w / n * (Math.floor(n / 2) + 0.5), [sn, cs] = sinCos(h.yaw); for (const q of [-1, 1]) pres(devant({ x: h.x + cs * -q * u + sn * q * h.d / 2, y: h.y, z: h.z - sn * -q * u + cs * q * h.d / 2, fx: sn * q, fz: cs * q, w: 1, h: 2.1 }, a.ox, a.oz)); }
  for (const g of a.garages((i + 0.5) * PAS, (j + 0.5) * PAS, PAS)) if (g.pont) pres({ quoi: 'pont', x: g.pont.x, z: g.pont.z, yaw: g.pont.yaw, hx: 1.6, hz: 4, y0: g.pont.y - 0.6, y1: g.pont.y + 2.2 });
  if (memo.size > 200) memo.delete(memo.keys().next().value!); memo.set(k, l); return l;
}
const DIT = { porte: 'Cela barrerait la porte', portail: 'Cela barrerait le portail', pont: 'Le pont élévateur doit rester libre' };
/** Raison de ne pas poser ce volume ici, ou rien. Sous 20 cm au-dessus du seuil, on l'enjambe ; empilé, non. */
export function genePassage(x: number, y: number, z: number, yaw: number, hx: number, h: number, hz: number): string | null {
  if (!actif) return null; for (const p of carre(Math.floor(x / PAS), Math.floor(z / PAS))) if ((h >= 0.2 || y + h > p.y0 + 0.8) && y < p.y1 && y + h > p.y0 && touche(p, { x, z, yaw, hx, hz })) return DIT[p.quoi]; return null;
}
/** Ce rectangle de véhicule ferme-t-il une porte ou un portail ? À 90 cm du mur, on passe encore. */
export function barrePassage(x: number, y: number, z: number, yaw: number, hx: number, hz: number): boolean {
  return !!actif && carre(Math.floor(x / PAS), Math.floor(z / PAS)).some((p) => p.quoi !== 'pont' && y < p.y1 && y + 1.5 > p.y0 && touche(p, { x, z, yaw, hx: Math.max(0.2, hx - 0.3), hz: Math.max(0.2, hz - 0.3) }));
}
/** Passages d'un voisinage, comme obstacles où ne rien garer. */
export function* passagesAutour(x: number, z: number, r: number): Generator<void, Passage[]> {
  const l: Passage[] = []; if (actif) for (let i = Math.floor((x - r) / PAS); i <= Math.floor((x + r) / PAS); i++) for (let j = Math.floor((z - r) / PAS); j <= Math.floor((z + r) / PAS); j++) { for (const p of yield* batir(i, j)) if (Math.floor(p.x / PAS) === i && Math.floor(p.z / PAS) === j) l.push(p); yield; } return l;
}
export const passagesPres = (x: number, z: number, r: number): Passage[] => actif ? carre(Math.floor(x / PAS), Math.floor(z / PAS)).filter((p) => Math.hypot(p.x - x, p.z - z) < r) : [];
type R = Pick<Passage, 'x' | 'z' | 'yaw' | 'hx' | 'hz'>;
/** Deux rectangles tournés se recouvrent : axes séparateurs. */
function touche(a: R, b: R): boolean {
  const A = sinCos(a.yaw), B = sinCos(b.yaw), dx = b.x - a.x, dz = b.z - a.z; for (const [s, c] of [A, B]) for (const [ux, uz] of [[c, -s], [s, c]] as const) { const r = (q: R, [t, k]: readonly [number, number]) => q.hx * Math.abs(k * ux - t * uz) + q.hz * Math.abs(t * ux + k * uz); if (Math.abs(dx * ux + dz * uz) > r(a, A) + r(b, B) - 0.01) return false; } return true;
}
