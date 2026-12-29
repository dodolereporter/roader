/** Contenants de l'écran « Rangement », dont la boîte à gants et le coffre, et le geste pour y mettre un objet. */
import type { ReactNode } from 'react';
import { casiersDe, dansCasier, dedans, masseDe, placeCasier, type Casier, type CleCasier, type ItemEnt, type ModuleEnt } from '@roader/content';
import type { Geste } from './sur-vous.tsx';

const kgDe = (items: ItemEnt[]) => (q: ItemEnt) => [q, ...dedans(items, q.id)].reduce((a, o) => a + masseDe(o), 0);
export const rond = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');
export type Ouvert = { m: ModuleEnt; c: Casier; l: ItemEnt[] };
/** Casiers à montrer : ceux qu'on vient d'ouvrir, et les miens qui contiennent quelque chose. */
export const casiersVus = (items: ItemEnt[], modules: ModuleEnt[], moi: string | undefined, vise: string | null): Ouvert[] => modules.flatMap((m) => casiersDe(m.spec).map((c) => ({ m, c, l: dansCasier(items, m.id, c.cle) })).filter(({ c, l }) => vise === `${m.id}:${c.cle}` || m.owner === moi && l.length > 0));
/** Un endroit où des objets se rangent, tel qu'il s'annonce dans la bande : son nom, ses places, son poids. */
export interface Contenant { cle: string; nom: string; l: ItemEnt[]; /** nombre à montrer, sinon celui des objets */ n?: number; places?: number; /** de 0 à 1 : le plus proche du plein, places ou poids */ plein?: number; poids?: string }
export const contenantCasier = ({ m, c, l }: Ouvert, items: ItemEnt[]): Contenant => { const kg = l.reduce((a, q) => a + kgDe(items)(q), 0); return { cle: `${m.id}:${c.cle}`, nom: c.nom, l, places: c.places, plein: Math.max(kg / c.kg, l.length / c.places), poids: `${rond(kg)} kg sur ${c.kg}` }; };
export const Contenants = ({ l, v, on }: { l: Contenant[]; v: string; on(cle: string): void }): ReactNode => <div className="studio-volets contenants" role="group" aria-label="Contenants">{l.map((c) => { const n = c.n ?? c.l.length; return <button type="button" key={c.cle} aria-pressed={c.cle === v} onClick={() => on(c.cle)}><span>{c.nom} <small>{c.places ? `${n}/${c.places}` : n}</small></span>{c.plein !== undefined && <i data-n={c.plein > 0.99 ? 'plein' : c.plein > 0.75 ? 'presque' : undefined}><i style={{ width: `${Math.min(1, c.plein) * 100}%` }} /></i>}</button>; })}</div>;
/** Casiers ouvrables d'ici où cet objet peut aller. */
export const versCasiers = (q: ItemEnt, x: { items: ItemEnt[]; modules: ModuleEnt[]; loin: string | null; ouvrable(module: string, cle: CleCasier): string | null }): (Geste & { id: string })[] => x.modules.filter((m) => m.owner === q.owner).flatMap((m) => casiersDe(m.spec).flatMap((c) => {
  if (x.ouvrable(m.id, c.cle) || q.loc.at === 'casier' && q.loc.module === m.id && q.loc.casier === c.cle) return []; const r = placeCasier(c, q, dansCasier(x.items, m.id, c.cle), kgDe(x.items));
  return [{ id: `${m.id}:${c.cle}`, nom: c.cle === 'gants' ? 'Dans la boîte à gants' : 'Dans le coffre', non: x.loin ?? ('non' in r ? r.non : null), faire: { k: 'caser' as const, item: q.id, module: m.id, casier: c.cle }, dit: c.cle === 'gants' ? 'Dans la boîte à gants.' : 'Dans le coffre.' }];
}));
