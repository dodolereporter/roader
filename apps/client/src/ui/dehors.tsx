/** Laissé dehors : ce qui m'appartient et dort loin d'ici. On va le chercher, ou on le fait ramener. */
import { useCallback, useEffect, useState } from 'react';
import type { Dehors as Bien } from '@roader/protocol';
import { itemDef, newParts, type ItemEnt, type ModuleEnt } from '@roader/content';
import { Btn, useAct, useApi, useUi, Vignette } from './commun.tsx';
import { km } from './topo.ts';
import { ui, type Sujet } from './store.ts';

export type { Bien };
const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`;
export const depuisQuand = (t: number, la = Date.now()) => { const h = Math.max(0, la - t) / 3.6e6; return h < 1 ? 'depuis peu' : h < 24 ? `depuis ${pluriel(Math.floor(h), 'heure')}` : `depuis ${pluriel(Math.floor(h / 24), 'jour')}`; };
export const danscombien = (t: number, la = Date.now()) => { const m = Math.ceil((t - la) / 6e4); return m < 1 ? 'arrive' : `arrive dans ${m} min`; };
const sujet = (b: Bien): Sujet => (b.type === 'item'
  ? { id: 'photo-' + b.def, type: 'item', def: b.def ?? 'caisse', color: b.color ?? (b.def ? itemDef(b.def).color : '#888888'), owner: null, loc: { at: 'monde', p: [0, 0, 0], yaw: 0 }, state: {}, tag: { origin: '', km: 0, restored: 0, signed: [] }, rev: 0 } as unknown as ItemEnt
  : { id: 'photo-' + b.id, type: 'module', rev: 0, owner: null, name: b.nom, spec: b.spec!, parts: b.parts ?? newParts(b.spec!.kind), pose: { p: [0, 0, 0], q: [0, 0, 0, 1] }, tow: null, state: { door: false, curtain: false, deployed: false, lamp: false, parked: true }, access: 'moi', marks: [], km: 0 } as unknown as ModuleEnt);

/** Au dépôt : à l'abri, ressort gratuitement et tout de suite. */
const auDepot = (b: Bien) => !b.arrive && !b.p && !b.chez;
const etat = (b: Bien) => (b.arrive ? 'chemin' : auDepot(b) ? 'depot' : 'dehors'), TITRES = { depot: 'Au dépôt', dehors: 'Resté dehors', chemin: 'En chemin' } as const;

/** Demandé à l'ouverture et après chaque retour, jamais en continu. */
export function useDehors(): [Bien[], () => void] {
  const api = useApi(), [l, setL] = useState<Bien[]>([]), chemin = useUi((s) => s.me?.retours?.map((r) => r.bien).join(' ') ?? '');
  const lire = useCallback(() => { void api.act({ k: 'dehors' }).then((r) => { if (r.ok && Array.isArray(r.data)) setL(r.data as Bien[]); }).catch(() => {}); }, [api]);
  useEffect(lire, [lire, chemin]); return [l, lire];
}
export function Dehors({ l, relire, ici }: { l: Bien[]; relire(): void; /** à un dépôt ou un garage */ ici: boolean }) {
  const api = useApi(), { run, busy } = useAct(), pos = useUi((s) => s.pos), credits = useUi((s) => s.me?.credits ?? 0), [pris, setPris] = useState<string[]>([]), [non, setNon] = useState<string | null>(null);
  const [, battre] = useState(0); useEffect(() => { if (!l.some((b) => b.arrive)) return; const t = setInterval(() => battre((n) => n + 1), 20_000); return () => clearInterval(t); }, [l]);
  const loin = (b: Bien) => (b.p ? Math.hypot(b.p[0] - pos[0], b.p[2] - pos[2]) : 0), groupes = (['depot', 'dehors', 'chemin'] as const).map((g) => ({ g, l: l.filter((b) => etat(b) === g).sort((a, b) => Number(b.type === 'module') - Number(a.type === 'module') || loin(a) - loin(b)) })).filter((q) => q.l.length);
  const choix = l.filter((b) => pris.includes(b.id) && !b.refus && !b.arrive), prix = choix.reduce((a, b) => a + (b.prix ?? 0), 0);
  // ce qui sort du dépôt part toujours tout de suite : il n'attend pas la demi-heure des autres
  const faire = async (payer: boolean) => { setNon(null); const lots = payer ? [choix] : [choix.filter(auDepot), choix.filter((b) => !auDepot(b))]; for (const c of lots) { if (!c.length) continue; const r = await run({ k: 'ramener', biens: c.map((b) => b.id), payer: payer || auDepot(c[0]!) }); if (!r.ok) { setNon(r.why ?? 'Impossible pour le moment'); break; } setPris((q) => q.filter((x) => !c.some((b) => b.id === x))); } relire(); };
  const toucher = (b: Bien) => { setNon(b.refus ? `${b.nom} : ${b.refus.toLowerCase()}.` : null); if (b.refus) ui.toast(b.refus); if (!b.refus && !b.arrive) setPris((q) => (q.includes(b.id) ? q.filter((x) => x !== b.id) : q.length < 60 ? [...q, b.id] : q)); };
  const raison = non && <p className="manque" role="alert">{non}</p>;
  return <>
    {groupes.map(({ g, l: q }) => <section key={g}><h3>{TITRES[g]}</h3><ul className="casier dehors" aria-label={TITRES[g]}>{q.map((b) => <li key={b.id}>
      <button type="button" role="checkbox" aria-checked={pris.includes(b.id)} className={b.refus || b.arrive ? 'non' : ''} onClick={() => toucher(b)}>
        <Vignette de={sujet(b)} /><b>{b.nom}</b>
        <small>{b.arrive ? danscombien(b.arrive) : g === 'depot' ? 'À l’abri, gratuit' : b.chez ? `Chez ${b.chez}` : `${b.lieu ?? 'En route'}${b.p ? `, à ${km(loin(b))}` : ''}`}</small>
        {g === 'dehors' && b.depuis && <small>{depuisQuand(b.depuis)}</small>}{b.refus ? <small className="refus-mot">{b.refus}</small> : g === 'dehors' && ici && <small>{b.prix} crédits, ou 30 min</small>}</button>
      {b.p && <Btn kind="nu" icon="carte" aria-label={`${b.nom} : l’indiquer sur la carte`} data-nom="Sur la carte" onClick={() => { api.waypoint([b.p![0], b.p![2]]); ui.toast(`${b.nom} : repère posé.`); }} />}</li>)}</ul></section>)}
    {non && !choix.length && <p className="manque" role="alert">{non}</p>}
    {!ici ? <p className="aide">Un dépôt ou un garage peut les faire ramener. Aller les chercher est gratuit.</p>
      : !choix.length ? l.some((b) => !b.arrive) && <p className="aide">Touchez ce qu’il faut ramener ici. Aller le chercher soi-même est gratuit.</p>
      : choix.every(auDepot) ? <div className="rangee dehors-actes">{raison}<Btn kind="vif" busy={busy} onClick={() => void faire(true)}>Sortir ici</Btn></div>
      : <div className="rangee dehors-actes">{raison}<Btn kind="vif" busy={busy} why={prix > credits ? `Il manque ${prix - credits} crédits` : null} onClick={() => void faire(true)}>Sortir ici, {prix} crédits</Btn><Btn kind="fort" busy={busy} onClick={() => void faire(false)}>Faire ramener, gratuit, 30 min</Btn></div>}
  </>;
}
/** Au garage : mes véhicules restés au loin ou au dépôt, à faire venir dans la cour. */
export function VehiculesDehors() { const [l, relire] = useDehors(), v = l.filter((b) => b.type === 'module'); return v.length ? <><h3>Faire venir un véhicule</h3><Dehors l={v} relire={relire} ici /></> : null; }
