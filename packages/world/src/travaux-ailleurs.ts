/** Annonces rédigées hors du fil de la simulation. Le fil naît à la première demande et se couche après dix minutes sans lecteur ; sans lui, calcul sur place. */
import type { LieuTravail, Offre, OffreQuete, SpotButin } from '@roader/content';
import { butinAutour } from './butin.ts';
import { decorA, decorSous, type DecorTrouve } from './decor-pris.ts';
import type { MondeGen } from './gen/monde.ts';
import { placesLivraison, type PlaceSol } from './place-livraison.ts';
import { actif } from './actif.ts';
import { annonce, connue, noteDe, queteConnue, queteDe, retenir, retenirQuete } from './travaux.ts';
export type { DecorTrouve };
type Ouvrier = import('node:worker_threads').Worker;
let fil: Promise<Ouvrier | null> | null = null, id = 0, repos: ReturnType<typeof setTimeout> | null = null; const attente = new Map<number, (o: Offre | null | undefined) => void>();
/** `undefined` : le fil est tombé, à calculer sur place. */
const vider = () => { for (const f of attente.values()) f(undefined); attente.clear(); };
async function ouvrir(): Promise<Ouvrier | null> {
  try { const { Worker } = await import('node:worker_threads'), { octets, ox, oz } = actif!, w = new Worker(new URL('./travaux.fil.ts', import.meta.url), { workerData: { octets, ox, oz }, env: { ...process.env, MONDE: '' } }); w.unref();
    w.on('message', ([k, o]: [number, Offre | null]) => { attente.get(k)?.(o); attente.delete(k); }); w.on('error', (e: Error) => { console.error('Fil des annonces arrêté, calcul sur place :', e.message); fil = Promise.resolve(null); vider(); }); return w;
  } catch (e) { console.warn('Annonces rédigées sur le fil principal :', (e as Error).message); return null; }
}
async function demander(cle: string, l: LieuTravail | null, spot: string, p: ArrayLike<number>, periode: number, k: number, ici: () => Offre | null): Promise<Offre | null> {
  const vu = connue(cle); if (vu !== undefined) return vu; const w = await (fil ??= ouvrir()); if (!w) return ici();
  if (repos) clearTimeout(repos); repos = setTimeout(() => { fil = null; void w.terminate(); vider(); }, 600_000); repos.unref();
  const o = await new Promise<Offre | null | undefined>((ok) => { attente.set(++id, ok); w.postMessage([id, l, spot, [p[0], p[1], p[2]], periode, k]); }); if (o === undefined) return ici(); retenir(cle, o); return o;
}
/** Trouvailles autour d'un point ; `null` si le fil n'a pas pu répondre. Calculées dans le même fil : un bourg jamais visité coûte jusqu'à 350 ms. */
export async function butinAilleurs(p: ArrayLike<number>, r: number): Promise<SpotButin[] | null> {
  if (!actif) return []; const w = await (fil ??= ouvrir()); if (!w) return butinAutour(actif.gen as MondeGen, p[0]! + actif.ox, p[2]! + actif.oz, r, actif.ox, actif.oz); if (repos) { clearTimeout(repos); repos = null; }
  repos = setTimeout(() => { fil = null; void w.terminate(); vider(); }, 600_000); repos.unref(); const o = await new Promise<unknown>((ok) => { attente.set(++id, ok as never); w.postMessage([id, null, '#butin', [p[0], p[1], p[2]], r, 0]); }); return (o as SpotButin[] | undefined) ?? null;
}
/** L'objet de décor de ce modèle à cette place, tel que la graine le pose ; `null` s'il n'y en a pas. */
export async function decorAilleurs(lieu: string, cle: string, x: number, y: number, z: number): Promise<DecorTrouve | null> {
  if (!actif) return null; const ici = () => decorA(actif!.gen as MondeGen, `${lieu}|${cle}`, x, y, z, actif!.ox, actif!.oz), w = await (fil ??= ouvrir()); if (!w) return ici(); if (repos) clearTimeout(repos); repos = setTimeout(() => { fil = null; void w.terminate(); vider(); }, 600_000); repos.unref();
  const o = await new Promise<unknown>((ok) => { attente.set(++id, ok as never); w.postMessage([id, null, `#decor|${lieu}|${cle}`, [x, y, z], 0, 0]); }); return o === undefined ? ici() : o as DecorTrouve | null;
}
/** Décor qui gêne des objets de joueurs, un groupe de clés par volume. */
export async function decorSousAilleurs(v: number[]): Promise<string[][]> {
  if (!actif || !v.length) return []; const ici = () => decorSous(actif!.gen as MondeGen, v, actif!.ox, actif!.oz), w = await (fil ??= ouvrir()); if (!w) return ici(); if (repos) clearTimeout(repos); repos = setTimeout(() => { fil = null; void w.terminate(); vider(); }, 600_000); repos.unref();
  const o = await new Promise<unknown>((ok) => { attente.set(++id, ok as never); w.postMessage([id, null, '#sous', v, 0, 0]); }); return o === undefined ? ici() : o as string[][] ?? [];
}
/** Places où ranger une livraison, les meilleures d'abord ; vide : aucune, ou le fil est tombé. */
export async function placesAilleurs(l: LieuTravail, hx: number, hz: number): Promise<PlaceSol[]> {
  if (!actif) return []; const w = await (fil ??= ouvrir()); if (!w) return placesLivraison(actif.gen as MondeGen, l.id, l.p[0], l.p[2], hx, hz, actif.ox, actif.oz); if (repos) clearTimeout(repos); repos = setTimeout(() => { fil = null; void w.terminate(); vider(); }, 600_000); repos.unref();
  const o = await new Promise<unknown>((ok) => { attente.set(++id, ok as never); w.postMessage([id, l, `#place|${hx}|${hz}`, [l.p[0], l.p[1], l.p[2]], 0, 0]); }); return (o as PlaceSol[] | null | undefined) ?? [];
}
export async function queteAilleurs(l: LieuTravail, periode: number): Promise<OffreQuete | null> {
  const cle = `${periode}|q|${l.id}`, vu = queteConnue(cle); if (vu !== undefined) return vu; const w = await (fil ??= ouvrir()); if (!w) return queteDe(l, periode); if (repos) clearTimeout(repos); repos = setTimeout(() => { fil = null; void w.terminate(); vider(); }, 600_000); repos.unref();
  const o = await new Promise<unknown>((ok) => { attente.set(++id, ok as never); w.postMessage([id, l, '#quete', [l.p[0], l.p[1], l.p[2]], periode, 0]); }) as OffreQuete | null | undefined; if (o === undefined) return queteDe(l, periode); retenirQuete(cle, o); return o;
}
export const annonceAilleurs = (l: LieuTravail, periode: number, k: number) => demander(`${periode}|${k}|${l.id}`, l, '', l.p, periode, k, () => annonce(l, periode, k));
export const noteAilleurs = (spot: string, p: ArrayLike<number>, periode: number) => demander(`${periode}|note|${spot}`, null, spot, p, periode, 0, () => noteDe(spot, p, periode));
