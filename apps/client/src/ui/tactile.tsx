/** Commandes au doigt. Chaque zone capture son propre pointeur : direction, pédale et regard fonctionnent ensemble. */
import { useEffect, useRef, useState, type PointerEvent as PE, type ReactNode } from 'react';
import { gestes } from './gestes.ts';
import { ui } from './store.ts';
import { Icon, useApi, useUi, type IconName } from './commun.tsx';

type Move = (dx: number, dy: number, e: PE<HTMLElement>) => void;
/** Glissement à un seul doigt sur un élément, relâché proprement si la zone disparaît. */
function useDrag(start: (e: PE<HTMLElement>) => void, move: Move, end: () => void) {
  const id = useRef<number | null>(null), from = useRef([0, 0]), fin = useRef(end); fin.current = end;
  useEffect(() => { const stop = () => { if (id.current != null) { id.current = null; fin.current(); } }; addEventListener('blur', stop); return () => { removeEventListener('blur', stop); stop(); }; }, []);
  const off = (e: PE<HTMLElement>) => { if (id.current === e.pointerId) { id.current = null; end(); } };
  return {
    onPointerDown: (e: PE<HTMLElement>) => { if (id.current != null) return; navigator.vibrate?.(8); e.preventDefault(); id.current = e.pointerId; from.current = [e.clientX, e.clientY]; e.currentTarget.setPointerCapture(e.pointerId); start(e); },
    onPointerMove: (e: PE<HTMLElement>) => { if (id.current === e.pointerId) move(e.clientX - from.current[0]!, e.clientY - from.current[1]!, e); },
    onPointerUp: off, onPointerCancel: off, onLostPointerCapture: off, onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  };
}
function Look() {
  const api = useApi(), last = useRef([0, 0]);
  const d = useDrag((e) => { last.current = [e.clientX, e.clientY]; }, (_x, _y, e) => { api.look((e.clientX - last.current[0]!) * 1.9, (e.clientY - last.current[1]!) * 1.9); last.current = [e.clientX, e.clientY]; }, () => {});
  return <div className="regard" {...d} aria-hidden="true" />;
}
function Hold({ label, icon, cls = '', down, up, children }: { label: string; icon?: IconName; cls?: string; down(e: PE<HTMLElement>, move: boolean): void; up(): void; children?: ReactNode }) {
  const [on, set] = useState(false), d = useDrag((e) => { set(true); down(e, false); }, (_x, _y, e) => down(e, true), () => { set(false); up(); });
  return <button type="button" className={`doigt ${cls}${on ? ' on' : ''}`} aria-label={label} {...d}>{icon && <Icon n={icon} />}{children}</button>;
}
function Steer() {
  const api = useApi(), [v, set] = useState<number | null>(null), R = 78;
  const d = useDrag(() => set(0), (dx) => { const q = Math.max(-1, Math.min(1, dx / R)), s = Math.sign(q) * Math.abs(q) ** 1.35; set(q); api.touch({ steer: s }); }, () => { set(null); api.touch({ steer: 0 }); });
  return <div className={'direction' + (v != null ? ' on' : '')} {...d} role="slider" aria-label="Direction" aria-valuemin={-100} aria-valuemax={100} aria-valuenow={Math.round((v ?? 0) * 100)}>
    <svg viewBox="-60 -60 120 120" style={{ transform: `rotate(${(v ?? 0) * 95}deg)` }} aria-hidden="true"><circle r="50" /><circle r="13" /><path d="M-49 -5L-13 -2M49 -5L13 -2M-5 49L-3 12M5 49L3 12" /></svg></div>;
}
/** Le gaz se dose selon la hauteur du doigt sur la pédale. */
const depth = (e: PE<HTMLElement>) => { const r = e.currentTarget.getBoundingClientRect(); return Math.max(0.35, Math.min(1, 1.12 - (e.clientY - r.top) / r.height)); };
function Drive() {
  const api = useApi(), hand = useUi((s) => s.hand), arret = useUi((s) => Math.abs(s.speed) < 2), recule = useRef(false); // à l'arrêt, la pédale de frein sert de marche arrière
  return <><Steer /><div className="pedales">
    {arret && !hand && <button type="button" className="doigt rond fam" aria-label="Frein à main" onClick={() => api.touch({ hand: true })}><Icon n="frein" /></button>}
    <Hold label={arret ? 'Marche arrière' : 'Freiner'} cls="pedale stop" down={(e, move) => { if (!move) recule.current = Math.abs(ui.get().speed) < 2; api.touch(recule.current ? { throttle: -0.8 } : { brake: depth(e) }); }} up={() => { api.touch(recule.current ? { throttle: 0 } : { brake: 0 }); recule.current = false; }}><b>{arret ? 'Recul' : 'Frein'}</b></Hold>
    <Hold label="Accélérer" cls="pedale gaz" down={(e) => api.touch({ throttle: depth(e) })} up={() => api.touch({ throttle: 0 })}><b>Gaz</b></Hold>
  </div></>;
}
function Walk() {
  const api = useApi(), [p, set] = useState<[number, number] | null>(null), [low, setLow] = useState(false), R = 52, held = useUi((s) => !!s.held && !s.held.fret?.feuille /* une feuille ne se tourne pas : la place reste à « C’est ici » */), pose = useUi((s) => s.pose);
  const d = useDrag(() => set([0, 0]), (dx, dy) => { const l = Math.hypot(dx, dy), k = l > R ? R / l : 1; set([dx * k, dy * k]); api.touch({ fwd: (-dy * k) / R, side: (dx * k) / R, run: l > R * 1.55 }); }, () => { set(null); api.touch({ fwd: 0, side: 0, run: false }); });
  useEffect(() => () => api.touch({ crouch: false }), [api]);
  return <><div className={'manche' + (p ? ' on' : '')} {...d} role="group" aria-label="Marcher ; pousser loin pour courir"><i style={{ transform: `translate(${p?.[0] ?? 0}px,${p?.[1] ?? 0}px)` }} /></div>
    <div className="gestes">
      {held && <><Turn dir={-1} /><Turn dir={1} /></>}
      {pose && <button type="button" className={'doigt rond' + (pose === 'alignee' ? ' on' : '')} aria-label="Aligner l’objet sur ce qui est à côté" aria-pressed={pose === 'alignee'} onClick={() => api.basculerPose()}><b>{pose === 'alignee' ? 'Aligné' : 'Libre'}</b></button>}
      <button type="button" className={'doigt rond' + (low ? ' on' : '')} aria-label="S’accroupir" aria-pressed={low} onClick={() => { setLow(!low); api.touch({ crouch: !low }); }}><Icon n="accroupi" /></button>
      <button type="button" className="doigt rond" aria-label="Gestes" onClick={() => (gestes.get().ouverte ? gestes.fermer() : gestes.ouvrir(true))}><Icon n="salut" /></button>
      <Hold label="Sauter" icon="saut" cls="rond" down={(_, m) => { if (!m) api.touch({ jump: true }); }} up={() => api.touch({ jump: false })} />
    </div></>;
}
/** Rotation de l'objet tenu : un cran par appui, continue si l'on maintient. */
function Turn({ dir }: { dir: 1 | -1 }) {
  const api = useApi(), t = useRef(0), stop = () => clearInterval(t.current);
  useEffect(() => stop, []);
  return <Hold label={dir < 0 ? 'Tourner l’objet à gauche' : 'Tourner l’objet à droite'} icon={dir < 0 ? 'tourner_g' : 'tourner_d'} cls="rond objet" down={(_, m) => { if (m) return; api.rotateHeld(dir * 3); stop(); t.current = window.setInterval(() => api.rotateHeld(dir), 70); }} up={stop} />;
}
export function Touch() {
  const mode = useUi((s) => s.mode), touch = useUi((s) => s.touch), panel = useUi((s) => s.panel), viseur = useUi((s) => s.viseur), status = useUi((s) => s.status);
  if (!touch || panel || status !== 'jeu') return null;
  return <div className="touches"><Look />{viseur ? null : mode === 'volant' ? <Drive /> : mode === 'passager' ? null : <Walk />}</div>;
}
