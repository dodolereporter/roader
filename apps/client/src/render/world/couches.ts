/** Couches de matières assemblées hors du fil principal. Le premier module de la page les demande d'avance, pendant que le monde se met en place. */
import type { Quality } from '../api.ts';
import { assembler, type Couche, type Lot, type Plan } from './couches.calcul.ts';

const base = import.meta.env?.BASE_URL ?? '/';
export const LAYERS = ['herbe', 'sousbois', 'roche', 'gravier', 'neige', 'enrobe', 'paves', 'enduit', 'moellons', 'tuiles', 'planches'] as const;
const NO_ARM = new Set<string>(['herbe', 'sousbois']);
/** Où se trouve chaque couche du décor : textures déjà livrées par le bâti et le catalogue, quelques-unes seulement lui sont propres. */
const MONDE = new Set(['enduit', 'moellons', 'tuiles', 'planches', 'roche']), PROPRES = new Set(['cordage', 'filet', 'affiches', 'village']);

export const planMonde = (q: Quality): Plan => { const S = q === 'bas' ? 512 : 1024; return { S, R: S, couches: LAYERS.map((n): Couche => { const p = `${base}textures/${n}`, sans = NO_ARM.has(n); return { c: p + '_diff.jpg', n: p + '_nor.jpg', r: sans ? null : p + '_arm.jpg', moyenne: true, inverse: true, rugueux: 1, occlusion: !sans, defaut: 235, creux: sans }; }) }; };
export const planDecor = (q: Quality, noms: readonly string[]): Plan => { const S = q === 'bas' ? 256 : 512; return { S, R: S, couches: noms.map((n): Couche => { const m = MONDE.has(n), p = m ? `${base}textures/${n}` : `${base}models/${PROPRES.has(n) ? 'habillage' : 'catalogue'}/textures/${n}`, imprime = n === 'affiches' || n === 'village'; return { c: p + (m ? '_diff.jpg' : '_c.jpg'), n: imprime ? null : p + (m ? '_nor.jpg' : '_n.jpg'), r: imprime ? null : p + (m ? '_arm.jpg' : '_r.jpg'), moyenne: !imprime, inverse: true, rugueux: m ? 1 : 0, occlusion: m, defaut: 215, creux: false }; }) }; };
export const planBati = (q: Quality, noms: readonly string[], dossier = `${base}models/batiments/`): Plan => { const S = q === 'haut' ? 1024 : 512; return { S, R: S / 2, couches: noms.map((n): Couche => { const imprime = n === 'ecriteaux'; return { c: `${dossier}textures/${n}_c.jpg`, n: imprime ? null : `${dossier}textures/${n}_n.jpg`, r: null, moyenne: !imprime && n !== 'etal', inverse: false, rugueux: 'relief', occlusion: false, defaut: 215, creux: false }; }) }; };

const avance = new Map<string, Promise<Lot>>();
async function calculer(p: Plan): Promise<Lot> {
  if (typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined') try {
    const w = new Worker(new URL('./couches.worker.ts', import.meta.url), { type: 'module' });
    try { return await new Promise<Lot>((ok, non) => { w.onmessage = (e: MessageEvent<Lot>) => ok(e.data); w.onerror = (e) => non(new Error(e.message)); w.postMessage(p); }); } finally { w.terminate(); }
  } catch (e) { console.warn('Matières assemblées sur le fil principal :', (e as Error).message); }
  return assembler(p);
}
/** Rend le lot demandé d'avance s'il correspond, sinon le calcule. Chaque lot ne sert qu'une fois : il n'est pas gardé en mémoire. */
export function lot(p: Plan): Promise<Lot> { const k = JSON.stringify(p), a = avance.get(k); avance.delete(k); return a ?? calculer(p); }
const demander = (p: Plan) => { const k = JSON.stringify(p); let a = avance.get(k); if (!a) avance.set(k, a = calculer(p)); return a; };
/** En « bas », les lots se suivent pour ménager la mémoire. */
export async function devancer(q: Quality) {
  const noms = (d: string) => fetch(`${base}models/${d}/manifeste.json`).then(async (r) => (await r.json() as { couches: string[] }).couches), bati = noms('batiments'), decor = noms('habillage'); bati.catch(() => 0); decor.catch(() => 0);
  const m = demander(planMonde(q)); if (q === 'bas') await m; const b = demander(planBati(q, await bati)); if (q === 'bas') await b; demander(planDecor(q, await decor));
}
