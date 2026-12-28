/** Carte du continent : tuiles, réseau et tracés demandés à un seul Worker, du plus utile au moins utile. Rien ne se calcule sur le fil principal. */
import { actif } from '@roader/world';
import type { Demande, Reponse, Trace, Ville } from './releve.worker.ts';

export const COTE = 256, PAS0 = 14, NMAX = 7, NMIN = -2;
type R<T extends Reponse['t']> = Extract<Reponse, { t: T }>;
/** Liaisons d'une même classe, prêtes à tracer, et leur place pour s'effacer devant le tracé exact. */
export interface Reseau { liens: Float32Array; classes: Path2D[]; fleuves: Path2D; rivieres: Path2D; villes: Ville[] }
export interface Pave { traces: { t: Trace; p: Path2D }[] }
let fil: Worker | null = null, enCours: { cle: string; q: Demande } | null = null, voulu: Demande[] = [], net: Reseau | null = null, zone: { q: Demande; ok: (H: Float32Array<ArrayBufferLike>) => void } | null = null, change = 0;
const tuiles = new Map<string, HTMLCanvasElement>(), paves = new Map<string, Pave>(), subs = new Set<() => void>();
export const suivreReleve = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const versionReleve = () => change;
const cle = (q: Demande) => (q.t === 'tuile' ? `t${q.n},${q.i},${q.j}` : q.t === 'routes' ? `r${+q.tout},${q.i},${q.j}` : q.t);
const la = (q: Demande) => (q.t === 'tuile' ? tuiles.has(cle(q)) : q.t === 'routes' ? paves.has(cle(q)) : q.t === 'reseau' ? !!net : false);
export const reseauPret = () => net;
/** Un accès remet l'élément en tête : on oublie d'abord ce qui n'a pas servi depuis longtemps. */
const lire = <T,>(m: Map<string, T>, k: string) => { const v = m.get(k); if (v) { m.delete(k); m.set(k, v); } return v; };
export const tuileEn = (n: number, i: number, j: number) => lire(tuiles, `t${n},${i},${j}`);
export const paveEn = (i: number, j: number, tout: boolean) => lire(paves, `r1,${i},${j}`) ?? (tout ? undefined : lire(paves, `r0,${i},${j}`)) ?? lire(paves, `r0,${i},${j}`);

function ouvrier() {
  if (fil || !actif) return fil; fil = new Worker(new URL('./releve.worker.ts', import.meta.url), { type: 'module' }); fil.postMessage({ t: 'init', octets: actif.octets, ox: actif.ox, oz: actif.oz });
  fil.onmessage = (e: MessageEvent<Reponse>) => { const q = enCours; enCours = null; if (q) ranger(q.cle, e.data); suivant(); };
  fil.onerror = (e) => { console.error('Relevé de la carte :', e.message); if (enCours?.q.t === 'zone') zone = null; else if (enCours) voulu = voulu.filter((q) => cle(q) !== enCours!.cle); enCours = null; suivant(); };
  return fil;
}
function ranger(k: string, r: Reponse) {
  if (r.t === 'zone') { zone?.ok(r.H); zone = null; return; }
  if (r.t === 'tuile') { const c = document.createElement('canvas'); c.width = c.height = COTE; c.getContext('2d')!.putImageData(new ImageData(r.px as Uint8ClampedArray<ArrayBuffer>, COTE, COTE), 0, 0); tuiles.set(k, c); if (tuiles.size > 170) for (const o of tuiles.keys()) if (!o.startsWith('t' + NMAX)) { tuiles.delete(o); break; } }
  else if (r.t === 'routes') { paves.set(k, { traces: r.l.map((t) => { const p = new Path2D(); for (let i = 0; i < t.pts.length; i += 2) i ? p.lineTo(t.pts[i]!, -t.pts[i + 1]!) : p.moveTo(t.pts[0]!, -t.pts[1]!); return { t, p }; }) }); if (paves.size > 60) paves.delete(paves.keys().next().value!); }
  else net = monter(r);
  change++; for (const f of subs) f();
}
function monter(r: R<'reseau'>): Reseau {
  const classes = [0, 1, 2, 3, 4].map(() => new Path2D()), fleuves = new Path2D(), rivieres = new Path2D(), L = r.liens, E = r.eaux;
  for (let k = 0; k < L.length; k += 7) { const p = classes[L[k + 2]!]!; p.moveTo(L[k + 3]!, -L[k + 4]!); p.lineTo(L[k + 5]!, -L[k + 6]!); }
  for (let k = 0; k < E.length; k += 5) { const p = E[k + 4]! >= 14 ? fleuves : rivieres; p.moveTo(E[k]!, -E[k + 1]!); p.lineTo(E[k + 2]!, -E[k + 3]!); }
  return { liens: L, classes, fleuves, rivieres, villes: r.villes };
}
function suivant() {
  if (enCours || !ouvrier()) return; const q = zone?.q ?? voulu.find((e) => !la(e)); if (!q) return; enCours = { cle: cle(q), q }; fil!.postMessage(q);
}
/** Ce qu'il faut maintenant, dans l'ordre ; remplace la demande précédente. */
export function demander(l: Demande[]) { voulu = l; suivant(); }
export const FOND: Demande[] = []; // la vue d'ensemble : réseau et tuiles du plus haut niveau
export function preparerFond(x0: number, x1: number, z0: number, z1: number) { if (FOND.length) return; FOND.push({ t: 'reseau' }); const T = COTE * PAS0 * 2 ** NMAX; for (let i = Math.floor(x0 / T); i * T < x1; i++) for (let j = Math.floor(z0 / T); j * T < z1; j++) FOND.push({ t: 'tuile', n: NMAX, i, j }); }
export const reste = () => voulu.filter((q) => !FOND.includes(q) && !la(q)).length;
export const zoneContinent = (x0: number, z0: number, nx: number, nz: number, pas: number) => new Promise<Float32Array<ArrayBufferLike>>((ok) => { zone = { q: { t: 'zone', x0, z0, nx, nz, pas }, ok }; suivant(); });
