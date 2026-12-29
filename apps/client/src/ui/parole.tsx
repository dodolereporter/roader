/** Ce qui se dit autour de soi : bulles près des têtes, mot à écrire, témoins du micro, message arrivé, boutons au doigt. */
import { memo, useEffect, useMemo, useRef, useState, type PointerEvent as PE } from 'react';
import { DIRE_MAX, VOIX, type CanalVoix } from '@roader/protocol';
import { agirCom, BULLE_INVITE, com, nonLus, posteDe } from '../game/communication.ts';
import { brouillons } from '../game/relance.ts';
import { settings } from './store.ts';
import { Icon, useApi, useUi } from './commun.tsx';
import { keyName } from './hud.tsx';
import { useCom } from './com.ts';
import './communication.css';

const Bulles = memo(function Bulles() { const l = useCom((s) => s.bulles); return <div className="bulles" aria-live="polite">{l.map((b) => <p key={b.id} className="bulle" ref={(e) => agirCom()?.bulle(b.id, e)}><span>{b.texte}</span></p>)}</div>; });
/** Quelqu'un propose un geste : une bulle près de lui, une touche pour dire oui, une pour laisser passer. Sans réponse elle s'en va seule. */
const Invitation = memo(function Invitation() {
  const i = useCom((s) => s.invite), touch = useUi((s) => s.touch), api = useApi(), reste = useMemo(() => Math.max(0, (i?.fin ?? 0) - performance.now()), [i?.cle]), k = settings.keys; if (!i) return null;
  return <div key={i.cle} className="bulle invitation" role="alert" ref={(e) => agirCom()?.bulle(BULLE_INVITE, e)}><div><b>{i.propose} avec {i.nom} ?</b>
    <p>{touch && !i.manette ? <><button type="button" className="oui" onClick={() => api.press('geste')}>Oui</button><button type="button" onClick={() => api.press('secondaire')}>Non</button></> : <><span className="oui"><kbd>{i.manette ? 'Croix ←' : keyName(k.geste!)}</kbd>Oui</span><span><kbd>{i.manette ? 'X' : keyName(k.secondaire!)}</kbd>Non</span></>}</p><i style={{ animationDuration: `${reste}ms` }} /></div></div>;
});
function Dire() {
  const [t, setT] = useState(brouillons.get('dire') ?? ''), ref = useRef<HTMLInputElement>(null), fermer = () => agirCom().ecrire(false), oublier = () => { brouillons.delete('dire'); fermer(); }; useEffect(() => { brouillons.set('dire', t); }, [t]); useEffect(() => { ref.current?.focus(); }, []);
  const envoyer = async () => { const v = t.trim(); if (!v) { oublier(); return; } if (await agirCom().dire(v)) oublier(); };
  return <form className="dire" onSubmit={(e) => { e.preventDefault(); void envoyer(); }}><input ref={ref} value={t} maxLength={DIRE_MAX} aria-label="Dire à voix haute, à ceux qui sont proches" placeholder="Dire à voix haute" autoComplete="off" enterKeyHint="send" onChange={(e) => setT(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); oublier(); } }} onBlur={() => setTimeout(() => { if (com.get().ecrire && !document.hidden) fermer(); }, 150)} /><button type="submit" className="btn vif" onPointerDown={(e) => e.preventDefault()}>Dire</button></form>;
}
/** Bouton tenu : la voix passe tant que le doigt reste posé. */
export function Tenir({ canal, className, children, label }: { canal: CanalVoix; className: string; children: React.ReactNode; label: string }) {
  const id = useRef<number | null>(null), on = useCom((s) => s.parle === canal), fin = () => { if (id.current != null) { id.current = null; agirCom().parler(null); } }; useEffect(() => fin, []);
  const off = (e: PE) => { if (id.current === e.pointerId) fin(); };
  return <button type="button" className={`${className}${on ? ' on' : ''}`} aria-label={label} aria-pressed={on} onPointerDown={(e) => { if (e.button || id.current != null) return; e.preventDefault(); navigator.vibrate?.(8); id.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); agirCom().parler(canal); }} onPointerUp={off} onPointerCancel={off} onLostPointerCapture={off} onContextMenu={(e) => e.preventDefault()}>{children}</button>;
}
function Temoin() {
  const parle = useCom((s) => s.parle), micro = useCom((s) => s.micro), refus = useCom((s) => s.refus), recoit = useCom((s) => s.voix.some((v) => v.canal === VOIX.cb)), ouvert = useCom((s) => s.micOuvert), module = useUi((s) => s.mode === 'volant' || s.mode === 'passager' ? s.convoy[0] : null), canal = useCom((s) => posteDe(module, s.postes)?.canal ?? 0);
  const t = refus || (micro === 'attente' ? 'Autorisez le micro' : parle === VOIX.cb ? `À vous, canal ${canal}` : parle === VOIX.proche ? 'On vous entend' : recoit ? `CB, canal ${canal}` : ''); if (!t) return ouvert ? <p className="temoin calme"><Icon n="micro" size={18} /><span className="muet">Micro ouvert</span></p> : null;
  return <p className={'temoin' + (refus ? ' refuse' : parle !== null ? ' rouge' : '')} role="status"><Icon n={parle === VOIX.cb || recoit ? 'radio' : 'micro'} size={20} />{t}</p>;
}
function Avis() {
  const n = useCom((s) => s.notif), touch = useUi((s) => s.touch); if (!n) return null;
  return <button type="button" className="avis-tel" onClick={() => agirCom().telephone({ e: 'conv', id: n.conv })}><Icon n="telephone" size={26} /><span><b>{n.de}</b><small>{n.texte}</small></span>{!touch && <kbd>{keyName(settings.keys.telephone!)}</kbd>}</button>;
}
function Boutons() {
  const ride = useUi((s) => s.mode === 'volant' || s.mode === 'passager'), n = useCom(nonLus);
  return <nav className="com-doigts" aria-label="Se parler"><button type="button" className="doigt rond" aria-label={n ? `Téléphone, ${n} à lire` : 'Téléphone'} onClick={() => agirCom().telephone()}><Icon n="telephone" />{n > 0 && <i>{n}</i>}</button>{!ride && <button type="button" className="doigt rond" aria-label="Écrire à voix haute" onClick={() => agirCom().ecrire(true)}><Icon n="parole" /></button>}<Tenir canal={VOIX.proche} className="doigt rond" label="Parler à ceux qui sont proches"><Icon n="micro" /></Tenir>{ride && <Tenir canal={VOIX.cb} className="doigt rond cb" label="Parler dans la CB">CB</Tenir>}</nav>;
}
export function Parole() {
  const panel = useUi((s) => s.panel), viseur = useUi((s) => s.viseur), touch = useUi((s) => s.touch), status = useUi((s) => s.status), ecrire = useCom((s) => s.ecrire); if (status !== 'jeu' || viseur) return null;
  return <div className={'parole' + (touch ? ' tactile' : '')}>{(!panel || panel === 'radio') && <><Bulles />{!panel && !ecrire && <Invitation />}<Temoin /></>}{!panel && !ecrire && <Avis />}{touch && !panel && !ecrire && <Boutons />}{ecrire && <Dire />}</div>;
}
