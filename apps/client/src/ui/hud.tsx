/** Affichage de route : au volant tout vit sur le GPS et les compteurs ; ici, seulement ce que le monde ne peut pas dire. */
import { TEINTES_ACQUIS } from '../../../../packages/content/src/acquis.ts';
import { RARETES, type RareteJeu } from '../../../../packages/content/src/raretes.ts';
import { IMAGES_FIXES } from './images-fixes.ts';
import { memo, useEffect, useRef, useState } from 'react';
import { isCar, itemDef, layoutOf } from '@roader/content';
import { FLATS, SAFE } from '@roader/world';
import { settings, ui, type Hint } from './store.ts';
import { feuille } from './feuille.ts';
import { Btn, Filets, Grave, Icon, useApi, useUi, type IconName } from './commun.tsx';
import { useGuide } from './suivi.ts';
import { keyName } from './touches.ts';
export { keyName };
import { nomCommande } from './commandes.ts';
import { explore, km } from './topo.ts';


/** Le convoi vu de dessus, pour le téléphone ; sur ordinateur, c'est le GPS qui le montre. */
const Convoy = memo(function Convoy() {
  const ids = useUi((s) => s.convoy), angles = useUi((s) => s.angles), mods = useUi((s) => s.modules), recule = useUi((s) => s.speed < -0.8);
  if (ids.length < 2 || !recule && !angles.some((a) => Math.abs(a) > 0.5)) return null;
  const k = Math.min(7, 92 / ids.length / 3); let x = 0, y = 0, a = 0, x0 = 0, x1 = 0, y1 = 0; let worst = 0;
  const parts = ids.map((id, i) => {
    const m = mods.find((q) => q.id === id), len = (m?.spec.len ?? 4) * k, w = (m?.spec.wid ?? 2) * k, bar = i ? 1.05 * k : 0;
    if (i) { a += angles[i - 1] ?? 0; worst = Math.max(worst, Math.abs(angles[i - 1] ?? 0)); }
    const dx = -Math.sin(a), dy = Math.cos(a), sx = x, sy = y, cx = x + dx * (bar + len / 2), cy = y + dy * (bar + len / 2); x += dx * (bar + len + 0.16 * k); y += dy * (bar + len + 0.16 * k);
    x0 = Math.min(x0, x - w, cx - w); x1 = Math.max(x1, x + w, cx + w); y1 = Math.max(y1, y + 2, cy + len / 2); const bad = Math.abs(i ? angles[i - 1] ?? 0 : 0) > 0.95;
    return <g key={id}>{i > 0 && <path d={`M${sx} ${sy}L${cx} ${cy}`} stroke="#f6eed8" strokeWidth="1.6" />}<rect x={-w / 2} y={-len / 2} width={w} height={len} rx={m && isCar(m.spec.kind) ? 3.5 : 2} transform={`translate(${cx} ${cy}) rotate(${(a * 180) / Math.PI})`} fill={m?.spec.paint.base ?? '#e8dcc0'} stroke={bad ? '#ff7a45' : '#f6eed8'} strokeWidth={bad ? 2.6 : 1.4} /></g>;
  });
  const W = Math.max(40, x1 - x0 + 6), H = y1 + 6;
  return <div className={'silhouette' + (worst > 0.95 ? ' plie' : '')} role="img" aria-label={`Convoi de ${ids.length} éléments`}><svg width={Math.min(120, W)} height={Math.min(120, H)} viewBox={`${(x0 + x1) / 2 - W / 2} -3 ${W} ${H}`}>{parts}</svg></div>;
});

const Hints = memo(function Hints() {
  const hints = useUi((s) => s.hints), roule = useUi((s) => (s.mode === 'volant' || s.mode === 'passager') && Math.abs(s.speed) > 8), held = useUi((s) => s.held), touch = useUi((s) => s.touch), manette = useUi((s) => s.manette), api = useApi(), grave = (k: string) => { const n = nomCommande(k, manette); return n && <Grave n={n} />; };
  const press = (h: Hint, i: number) => api.press(h.key === 'geste' ? 'geste' : h.key === 'secondaire' || h.key === settings.keys.secondaire || h.key.toUpperCase() === keyName(settings.keys.secondaire!) || (i > 0 && h.key !== 'agir') ? 'secondaire' : 'agir');
  return <div className="hints" aria-live="polite">
    {held && !held.fret?.feuille /* on la voit, et le mot couvrirait le dessin */ && <p className="tenu">En main : {itemDef(held.def).label}{held.part ? `, ${Math.round(held.part.cond * 100)} %` : ''}</p>}
    {hints.length > 0 && !roule && <div>{hints.filter((h) => !touch || !/la radio$/.test(h.label)).slice(0, 4).map((h, i) => touch && h.key !== '×'
      ? <button type="button" key={h.key + h.label} onClick={() => press(h, i)}>{manette !== null && grave(h.key)}{h.label}</button>
      : <p key={h.key + h.label} className={h.key === '×' ? 'refuse' : ''}>{h.key !== '×' && grave(h.key)}<span>{h.label}</span></p>)}</div>}
  </div>;
});
/** Téléphone : le boîtier du GPS est trop petit à l'écran, sa consigne passe donc ici. Un doigt dessus ouvre la carte. */
function Bandeau() {
  const api = useApi(), g = useGuide((q) => q), v = g.virage, ic: IconName = !g.route ? 'carte' : v && v.m < 1500 ? v.sens === 'demi-tour' ? 'demitour' : v.sens : g.metres < 120 ? 'drapeau' : 'devant';
  return <button type="button" className="bandeau" aria-label="Ouvrir la carte" onClick={() => api.open('carte')}><Icon n={ic} size={30} />{g.route && <b>{km(v && v.m < 1500 && v.sens !== 'demi-tour' ? v.m : g.metres)}</b>}<span>{g.but ? g.but : g.etape ? <>{g.etape.titre}<small>{g.etape.lieu}</small></> : g.route ? 'Votre repère' : 'Carte'}</span></button>;
}
/** Viseur de l'appareil photo : cadre, collimateur, éclair de l'obturateur, dernier tirage. */
function Viseur() {
  const n = useUi((s) => s.photos), photo = useUi((s) => s.photo), avant = useRef(n), touch = useUi((s) => s.touch), manette = useUi((s) => s.manette), api = useApi();
  return <div className="boitier" aria-label="Viseur de l’appareil photo"><i className="mire" /><i className="coins" />{n !== avant.current && <i className="eclair" key={n} />}{photo && <figure className="tirage" key={photo}><img src={photo} alt="Dernière photo prise" /><figcaption>Dernier tirage</figcaption></figure>}
    {touch && manette === null ? <div className="declencheur"><Btn kind="vif" icon="photo" onClick={() => api.photo()}>Prendre</Btn><Btn onClick={() => ui.set({ viseur: false })}>Ranger</Btn></div> : <p><Grave n={nomCommande('declencher', manette)} /><span>Déclencher</span><Grave n={nomCommande('ranger', manette)} /><span>Ranger l’appareil</span></p>}</div>;
}
/** Une pièce trouvée : son image, son nom, sa rareté, et où elle sert. Rien ne bloque le jeu. */
function Gagne({ nom, cle, rarete }: { nom: string; cle: string; rarete: string }) {
  const [f, k = ''] = [cle.slice(0, cle.indexOf(':')), cle.slice(cle.indexOf(':') + 1)], n = IMAGES_FIXES.split(' ').find((q) => (f === 'habit' ? /^h-(?!motif)/.test(q) && q.endsWith('-' + k) : f === 'tissu' ? q === 'h-motif-haut-' + k : f === 'skin' ? q === 'h-skin-' + k : f === 'garniture' || f === 'revetement' ? q.startsWith('mat-') && q.endsWith('-' + k) : false)), rang = RARETES.indexOf(rarete as RareteJeu);
  return <div className="gagne" data-rarete={rarete}>{n ? <img src={`/vignettes/${n}.webp`} alt="" /> : TEINTES_ACQUIS[k] && f === 'teinte' && <i style={{ background: TEINTES_ACQUIS[k][1] }} />}<div><small>{f === 'teinte' ? 'Teinte, pour véhicules et habits' : f === 'habit' || f === 'tissu' ? 'Pour votre garde-robe' : f === 'skin' ? 'Ensemble complet' : 'Pour votre véhicule'}</small><b>{nom}</b>{rang > 0 && <em>{'•'.repeat(rang)} {rarete[0]!.toUpperCase() + rarete.slice(1)}</em>}</div></div>;
}
export function Toasts() {
  const toast = useUi((s) => s.toast), panel = useUi((s) => s.panel);
  return <div className={'toasts' + (panel ? ' sur-planche' : '')} role="status" aria-live="polite">{toast.map((t) => t.piece ? <Gagne key={t.id} nom={t.text} cle={t.piece.cle} rarete={t.piece.rarete} /> : <p key={t.id}><span>{t.text}</span>{t.action && <button type="button" onClick={() => { t.action!.faire(); ui.set({ toast: ui.get().toast.filter((q) => q.id !== t.id) }); }}>{t.action.nom}</button>}</p>)}</div>;
}
/** Dernière aire sûre traversée : c'est là que le dépannage ramène. */
const AIRE = 'roader.aire'; let aire = (() => { try { return localStorage.getItem(AIRE) ?? 'depart'; } catch { return 'depart'; } })();
export const derniereAire = () => SAFE.find((f) => f.id === aire) ?? SAFE[0]!;
export function Hud() {
  const mode = useUi((s) => s.mode), speed = useUi((s) => (s.touch ? Math.round(Math.abs(s.speed)) : 0)), roule = useUi((s) => Math.abs(s.speed) > 8), back = useUi((s) => s.touch && s.speed < -0.8), hand = useUi((s) => s.hand), panel = useUi((s) => s.panel), place = useUi((s) => s.place), touch = useUi((s) => s.touch), offRoad = useUi((s) => s.surface), viseur = useUi((s) => s.viseur);
  const cell = useUi((s) => Math.round(s.pos[0] / 25) + ',' + Math.round(s.pos[2] / 25)), api = useApi(), ride = mode === 'volant' || mode === 'passager', [title, setTitle] = useState('');
  useEffect(() => { const p = ui.get().pos; explore(p[0], p[2], FLATS); const f = SAFE.find((q) => Math.hypot(q.x - p[0], q.z - p[2]) < q.r && Math.abs(q.y - p[1]) < 25); if (f && f.id !== aire) { aire = f.id; try { localStorage.setItem(AIRE, f.id); } catch { /* le temps de la partie */ } } }, [cell]);
  useEffect(() => { if (!place) return; setTitle(place); const t = setTimeout(() => setTitle(''), 4200); return () => clearTimeout(t); }, [place]);
  if (viseur && !panel) return <div className="hud"><Viseur /></div>;
  if (panel && panel !== 'radio') return null;
  return <div className={`hud ${mode}${touch ? ' tactile' : ''}${roule ? ' roule' : ''}`}>
    {title && !feuille.montre && <p className="lieu" key={title}><span>{title}</span><Filets /></p>}
    {touch && <div className="coin-g"><Bandeau /></div>}
    {!ride && <i className="viseur" aria-hidden="true" />}
    <Hints />
    {ride && <div className="coin-d">{touch && <><Convoy />
      <div className="vitesse"><p className="etats">{hand && mode === 'volant' && <span className="fm">Frein à main</span>}{back && <span>Marche arrière</span>}{offRoad !== 'asphalte' && offRoad && speed > 3 && <span>{offRoad[0]!.toUpperCase() + offRoad.slice(1)}</span>}</p><b>{speed}</b><small>km/h</small></div></>}</div>}
    {touch && <nav className="barre" aria-label="Raccourcis"><Btn kind="nu" icon="menu" aria-label="Menu" onClick={() => api.open('menu')} />{mode === 'volant' && <Btn kind="nu" icon="klaxon" aria-label="Klaxon" onClick={() => api.press('klaxon')} />}<Btn kind="nu" icon="photo" aria-label="Appareil photo" onClick={() => ui.set({ viseur: true })} />{!ride && <Btn kind="nu" icon="radio" aria-label="Radio et gestes" onClick={() => api.open('radio')} />}</nav>}
  </div>;
}
export const convoyLength = (specs: { len: number; kind: Parameters<typeof layoutOf>[0]['kind'] }[]) => specs.reduce((a, s, i) => a + s.len + (i ? 1.21 : 0), 0);
export const Status = () => {
  const avance = useUi((s) => s.avance), status = useUi((s) => s.status), progress = useUi((s) => s.progress), error = useUi((s) => s.error);
  if (status === 'jeu' || status === 'ailleurs') return null;
  if (status === 'coupure') return <p className="coupure" role="alert"><Icon n="radio" /> {/[éàê]|liaison/i.test(error) ? error : 'La liaison est coupée, on la rétablit'}</p>;
  return <div className="depart" role={status === 'erreur' ? 'alert' : 'status'}><div className="enseigne"><h1>Roader</h1><Filets /></div><p>{status === 'erreur' ? error || 'La route est momentanément fermée.' : progress}</p>{status === 'erreur' ? <Btn kind="vif" premier onClick={() => location.reload()}>{/nouvelle version/i.test(error) ? 'Relancer le jeu' : 'Recharger'}</Btn> : <div className="route-avance" role="progressbar" aria-label="Chargement" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(avance * 100)}><i style={{ width: `${avance * 100}%` }} /><b>{Math.round(avance * 100)} %</b></div>}</div>;
};
