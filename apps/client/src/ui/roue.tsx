/** La roue des gestes : son propre personnage dans chaque geste, on vise et on relâche. */
import { useEffect, useState, useSyncExternalStore, type CSSProperties } from 'react';
import type { Emote } from '@roader/protocol';
import './roue.css';
import { settings, type GameApi } from './store.ts';
import { Btn, Icon, imageFixe, useApi, useUi } from './commun.tsx';
import { keyName } from './touches.ts';
import { gestes, iconeGeste, nomGeste, pages, PAR_PAGE, secteur } from './gestes.ts';

export const useGestes = () => useSyncExternalStore(gestes.sub, gestes.get);
/** Images faites une fois par tenue, et gardées d'une partie à l'autre : ouvrir la roue ne coûte rien. */
let tenue = '', images: Partial<Record<Emote, string>> = {}, encours = false; const subs = new Set<() => void>(), CLE = 'roader.gestes.images2';
const lire = (t: string) => { if (t === tenue) return; tenue = t; images = {}; try { const q = JSON.parse(localStorage.getItem(CLE) ?? 'null') as { t: string; i: typeof images } | null; if (q?.t === t) images = q.i; } catch { /* rien de gardé */ } };
async function preparer(api: GameApi, avatar: unknown, l: Emote[], encore: () => boolean) {
  if (encours) return; encours = true; const t = JSON.stringify(avatar);
  try { for (const e of l) { if (images[e] || t !== tenue) continue; if (!encore()) break; const u = await api.vignette({ type: 'humain', avatar: avatar as never, geste: e }, 'geste'); if (u && t === tenue) { images = { ...images, [e]: u }; for (const f of subs) f(); try { localStorage.setItem(CLE, JSON.stringify({ t, i: images })); } catch { /* stockage plein */ } } } } finally { encours = false; }
}
function useImages(actif: boolean) {
  const api = useApi(), av = useUi((s) => s.me?.avatar), { ordre } = useGestes(), t = av ? JSON.stringify(av) : ''; if (t) lire(t); const i = useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => images);
  useEffect(() => { if (!actif || !av) return; let on = true; void preparer(api, av, ordre, () => on); return () => { on = false; }; }, [api, actif, t, ordre]);
  return i;
}
const R0 = 47, R1 = 98, point = (a: number, r: number) => `${(Math.sin(a) * r).toFixed(2)} ${(-Math.cos(a) * r).toFixed(2)}`, PAS = (Math.PI * 2) / PAR_PAGE;
const part = (i: number) => { const a = (i - 0.5) * PAS + 0.018, b = (i + 0.5) * PAS - 0.018; return `M${point(a, R1)}A${R1} ${R1} 0 0 1 ${point(b, R1)}L${point(b - 0.016, R0)}A${R0} ${R0} 0 0 0 ${point(a + 0.016, R0)}Z`; };
export function Roue() {
  const v = useGestes(), panel = useUi((s) => s.panel), calme = useUi((s) => s.status === 'jeu' && !s.panel && s.mode === 'pied' && !s.viseur), pos = useUi((s) => (s.mode === 'pied' ? `${Math.round(s.pos[0])},${Math.round(s.pos[2])}` : '')), [repos, setRepos] = useState(false);
  // les images se préparent quand on se tient tranquille, jamais en roulant
  useEffect(() => { setRepos(false); if (!calme) return; const t = setTimeout(() => setRepos(true), 6000); return () => clearTimeout(t); }, [calme, pos]);
  const i = useImages(v.ouverte || repos); useEffect(() => { if (panel) gestes.fermer(); }, [panel]);
  if (!v.ouverte || panel) return null;
  const l = Array.from({ length: PAR_PAGE }, (_, k) => v.ordre[v.page * PAR_PAGE + k]), k = secteur(v), vise = k === null ? undefined : l[k], n = pages(v);
  return <div className={'roue-gestes' + (v.doigt ? ' doigt-roue' : '')} role="menu" aria-label="Gestes">
    <div className="roue-rond"><svg viewBox="-100 -100 200 200" aria-hidden="true">{l.map((e, q) => <path key={q} d={part(q)} className={!e ? 'vide' : q === k ? 'vise' : ''} />)}{!v.doigt && <circle className="repere" cx={v.x * R0 * 0.86} cy={v.y * R0 * 0.86} r="2.4" />}</svg>
      {l.map((e, q) => { if (!e) return null; const a = q * PAS, st = { left: `${50 + Math.sin(a) * 36.4}%`, top: `${50 - Math.cos(a) * 36.4}%` } as CSSProperties, ok = gestes.permis(e), u = i[e] ?? imageFixe(`h-geste-${e}`) ? <img src={i[e] ?? imageFixe(`h-geste-${e}`)} alt="" draggable={false} /> : <Icon n={iconeGeste(e)} size={42} />;
        return v.doigt ? <button type="button" role="menuitem" key={e} style={st} disabled={!ok} aria-label={nomGeste(e)} onClick={() => gestes.lancer(e)}>{u}<b>{nomGeste(e)}</b></button> : <i key={e} style={st} className={(q === k ? 'vise' : '') + (ok ? '' : ' non')}>{u}</i>; })}
      <div className="roue-moyeu">{v.doigt ? <Btn kind="nu" icon="fermer" aria-label="Fermer la roue" onClick={() => gestes.fermer()} /> : <p role="status">{vise ? gestes.permis(vise) ? nomGeste(vise) : 'À pied seulement' : ''}</p>}</div></div>
    {n > 1 && <div className="roue-pages">{Array.from({ length: n }, (_, q) => <button type="button" key={q} aria-label={`Page ${q + 1}`} aria-pressed={q === v.page} onClick={() => gestes.tourner(q - v.page || 1)} />)}</div>}
  </div>;
}
/** Tous ses gestes en images ; on y range aussi sa roue, en échangeant deux places. */
export function MesGestes({ jouer }: { jouer(e: Emote): void }) {
  const { ordre } = useGestes(), i = useImages(true), touch = useUi((s) => s.touch), [range, setRange] = useState(false), [pris, setPris] = useState<Emote | null>(null);
  return <><div className="rangee entre"><h3>Gestes</h3><Btn aria-pressed={range} onClick={() => { setRange(!range); setPris(null); }}>{range ? 'Terminé' : 'Ranger la roue'}</Btn></div>
    <p className="aide">{range ? pris ? `Touchez la place où mettre « ${nomGeste(pris)} ».` : 'Touchez un geste, puis la place qu’il doit prendre.' : touch ? 'Le bouton de la main ouvre la roue.' : `Tenez ${keyName(settings.keys.geste!)} pour ouvrir la roue, un appui bref refait le dernier geste.`}</p>
    <div className="gestes-images">{ordre.map((e) => <button type="button" key={e} disabled={!range && !gestes.permis(e)} aria-pressed={pris === e} onClick={() => { if (!range) { jouer(e); return; } if (pris && pris !== e) { gestes.echanger(pris, e); setPris(null); } else setPris(pris ? null : e); }}><i>{(i[e] ?? imageFixe(`h-geste-${e}`)) && <img src={i[e] ?? imageFixe(`h-geste-${e}`)} alt="" draggable={false} />}</i><b>{nomGeste(e)}</b></button>)}</div></>;
}
