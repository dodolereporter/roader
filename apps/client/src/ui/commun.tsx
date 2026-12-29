/** Briques communes : abonnement à l'état, pochette et papiers, boutons, réglettes, leviers, nuancier, vues 3D. Aucun contrôle natif du navigateur. */
import { IMAGES_FIXES } from './images-fixes.ts';
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import type { ItemEnt, ModuleEnt } from '@roader/content';
import type { Act, ActResult } from '@roader/protocol';
import { nomCommande, SIGNES } from './commandes.ts';
import { retour, settings, ui, type Cadre, type GameApi, type Presente, type Settings, type Sujet, type UiState } from './store.ts';

export const Api = createContext<GameApi>(null!);
export const useApi = () => useContext(Api);
/** Ne redessine que si la valeur choisie change ; le sélecteur renvoie une valeur stable. */
export const useUi = <T,>(f: (s: UiState) => T): T => useSyncExternalStore(ui.sub, () => f(ui.get()));

/** Envoie une action, empêche le double appui, affiche l'explication du serveur en cas de refus. */
export function useAct() {
  const api = useApi(), [busy, setBusy] = useState(false), live = useRef(true);
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  const run = useCallback(async (a: Act, done?: string): Promise<ActResult> => {
    const b = document.activeElement?.closest<HTMLElement>('.fond button'); setBusy(true);
    let r: ActResult;
    try { r = await api.act(a); } catch { r = { n: 0, ok: false, why: 'La demande n’est pas partie. Réessayez.' }; }
    if (live.current) setBusy(false);
    if (!r.ok && b) { b.classList.remove('refus'); void b.offsetWidth; b.classList.add('refus'); setTimeout(() => b.classList.remove('refus'), 420); } // refus : le bouton secoue la tête
    if (!r.ok) ui.toast(r.why === 'Trop loin' ? 'Trop loin : approchez-vous d’abord' : r.why ?? 'Impossible pour le moment'); else if (r.why || done) ui.toast(r.why ?? done!); // le serveur précise souvent le prix ou le résultat
    return r;
  }, [api]);
  return { run, busy };
}
/** Réglages : copie locale pour l'affichage, le jeu les enregistre et les applique (api.settings). */
const setSubs = new Set<() => void>();
export function useSettings(): [Settings, (p: Partial<Settings>) => void] {
  const api = useApi(), s = useSyncExternalStore((f) => { setSubs.add(f); return () => { setSubs.delete(f); }; }, () => settings);
  return [s, useCallback((p: Partial<Settings>) => { api.settings(p); for (const f of setSubs) f(); }, [api])];
}

// ---------------------------------------------------------------- icônes, un seul trait
const PATHS = {
  encre: 'M12 3c4 5 6 7.5 6 11a6 6 0 01-12 0c0-3.5 2-6 6-11zM9 14a3 3 0 003 3',
  trier: 'M7 4v16M3.5 16.5L7 20l3.5-3.5M13 6h8M13 12h6M13 18h4', chercher: 'M10.5 4a6.5 6.5 0 100 13 6.5 6.5 0 000-13zM15.3 15.3L20.5 20.5', fermer: 'M6 6l12 12M18 6L6 18', carte: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14', carnet: 'M6 3h12v18H6zM6 7H4M6 12H4M6 17H4M10 8h5M10 12h5', garage: 'M3 20V9l9-5 9 5v11M7 20v-8h10v8M7 16h10',
  tenue: 'M8 4l4 3 4-3 5 4-3 4-1-1v10H7V11l-1 1-3-4z', troc: 'M4 8h14l-4-4M20 16H6l4 4', consigne: 'M4 8h16v12H4zM8 8V4h8v4M4 13h16M12 11v4', radio: 'M4 9h16v11H4zM7 9l9-5M8 13h4M8 16h4M16 14.5v.1', reglages: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4',
  inviter: 'M10 14l4-4M8 11l-3 3a3.5 3.5 0 005 5l3-3M16 13l3-3a3.5 3.5 0 00-5-5l-3 3', menu: 'M4 7h16M4 12h16M4 17h16', degager: 'M12 3v9M8 8l4 4 4-4M4 15a8 8 0 0016 0', rejoindre: 'M4 12h13M12 7l5 5-5 5M20 4v16', revenir: 'M20 18v-3a5 5 0 00-5-5H4M9 5l-5 5 5 5', photo: 'M4 8h4l2-3h4l2 3h4v11H4zM12 10a3 3 0 100 6 3 3 0 000-6',
  main: 'M8 12V6a1.5 1.5 0 013 0v4-6a1.5 1.5 0 013 0v6-4a1.5 1.5 0 013 0v8a6 6 0 01-6 6c-4 0-5-3-7-7a1.5 1.5 0 013-1z', klaxon: 'M4 10v4h4l7 5V5l-7 5zM18 9a4 4 0 010 6', annuler: 'M9 7L4 12l5 5M4 12h10a5 5 0 010 10', retablir: 'M15 7l5 5-5 5M20 12H10a5 5 0 000 10', plus: 'M12 5v14M5 12h14', moins: 'M5 12h14', cible: 'M12 3v4M12 17v4M3 12h4M17 12h4M12 9a3 3 0 100 6 3 3 0 000-6', verrou: 'M6 11h12v9H6zM9 11V8a3 3 0 016 0v3', ouvert: 'M6 11h12v9H6zM9 11V8a3 3 0 015.6-1.5',
  tourner_g: 'M7 9a7 7 0 11-1 7M7 4v5h5', tourner_d: 'M17 9a7 7 0 101 7M17 4v5h-5', saut: 'M12 20V6M6 11l6-6 6 6', accroupi: 'M12 4v14M6 13l6 6 6-6', courir: 'M5 6l6 6-6 6M12 6l6 6-6 6', frein: 'M12 5a7 7 0 100 14 7 7 0 000-14M12 9v4M12 15.6v.1M4 6a10 10 0 000 12M20 6a10 10 0 010 12', copier: 'M9 9h11v11H9zM5 15H4V4h11v1', drapeau: 'M6 21V4h11l-2 4 2 4H6', secours: 'M4 20h16M6 20l5-14 7 3M18 9v5a2 2 0 11-2 2M8 14h5', coche: 'M5 13l4 4 10-11', pinceau: 'M14 4l6 6-8 6-4-4zM8 12c-3 1-2 5-5 7 4 1 8 0 9-3', de: 'M5 5h14v14H5zM9 9v.1M15 9v.1M12 12v.1M9 15v.1M15 15v.1', suite: 'M9 6l6 6-6 6',
  telephone: 'M7 3h10v18H7zM10.5 18h3', micro: 'M12 3a3 3 0 00-3 3v5a3 3 0 006 0V6a3 3 0 00-3-3M6 11a6 6 0 0012 0M12 17v4', parole: 'M4 5h16v11h-9l-5 4v-4H4zM8 9h8M8 12h5', personnes: 'M9 11a3 3 0 100-6 3 3 0 000 6M3 20c0-4 2-6 6-6s6 2 6 6M15 5.4a3 3 0 010 5.2M17 14.4c2.6.6 4 2.6 4 5.6',
  devant: 'M12 20V5M6 11l6-6 6 6', demitour: 'M17 20V9a5 5 0 00-10 0v6M3 11l4 5 4-5', gauche: 'M18 20v-7a4 4 0 00-4-4H5M10 4L5 9l5 5', droite: 'M6 20v-7a4 4 0 014-4h9M14 4l5 5-5 5', bac: 'M3 15h18l-3 5H6zM6 15V9h12v6M12 9V4', attendre: 'M12 4a8 8 0 100 16 8 8 0 000-16M12 8v5l3 2', treuil: 'M4 8a4 4 0 108 0 4 4 0 00-8 0M11 11l6 5M17 16v2a2 2 0 11-3 1', oeil: 'M3 12c5-8 13-8 18 0-5 8-13 8-18 0zM12 9a3 3 0 100 6 3 3 0 000-6',
  siege: 'M7 3.5h5l1 9H8zM8 12.5h9.5a1.5 1.5 0 0 1 1.5 1.5v2H9zM10 16v4.5M17.5 16v4.5', roue: 'M12 3a9 9 0 100 18 9 9 0 000-18M12 8a4 4 0 100 8 4 4 0 000-8M12 3v5M12 16v5M3 12h5M16 12h5', monte: 'M12 20V5M6 11l6-6 6 6', descend: 'M12 4v15M6 13l6 6 6-6', arret: 'M7 7h10v10H7z', dessous: 'M3 9h18M6 9V5h12v4M12 21v-8M8.5 16.5L12 13l3.5 3.5', papiers: 'M6 3h9l4 4v14H6zM9 9h6M9 13h7M9 17h5', calandre: 'M3 9h18v7H3zM6 9l2-4h8l2 4M6 12.5h2M16 12.5h2M10.5 12.5h3M5 16v3M19 16v3', ciseaux: 'M6 4a3 3 0 100 6 3 3 0 000-6M6 14a3 3 0 100 6 3 3 0 000-6M8.5 8.5L20 18M8.5 15.5L20 6', cle: 'M15 4a5 5 0 00-5 7l-7 7 3 3 7-7a5 5 0 007-5l-3 2-3-3z',
  duo: 'M7 6.5a1.8 1.8 0 100-3.6 1.8 1.8 0 000 3.6M17 6.5a1.8 1.8 0 100-3.6 1.8 1.8 0 000 3.6M7 8.5v6.5M17 8.5v6.5M7 9.5l5-2 5 2M7 12l5 1.5 5-1.5M7 15l-2 6M7 15l2.5 6M17 15l-2.5 6M17 15l2 6',
  salut: 'M12 7a2 2 0 100-4 2 2 0 000 4M12 9v7M12 10l6-5M12 10l-5 4M12 16l-3 5M12 16l3 5', guider: 'M12 7a2 2 0 100-4 2 2 0 000 4M12 9v7M12 10L6 6v-3M12 10l6-4V3M12 16l-3 5M12 16l3 5', panne: 'M7 9a2 2 0 100-4 2 2 0 000 4M8 11l5 5-3 5M8 11l7-1 3 3M4 21h7M17 5l3 3M20 5l-3 3', danse: 'M13 7a2 2 0 100-4 2 2 0 000 4M13 9l-2 6M13 10l5 2 1-4M12 10L7 9 5 5M11 15l5 2-1 4M11 15l-5 5', boire: 'M5 8h11v8a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 10h2a2 2 0 0 1 0 5h-2M8 5V3M12 5V3', dormir: 'M4 6h6l-6 7h6M13 11h7l-7 8h7', sol: 'M3 19h18M7 19V10h10v9M9 10V6h6v4',
} as const;
export type IconName = keyof typeof PATHS;
export const Icon = ({ n, size = 22 }: { n: IconName; size?: number }) => <svg className="ic" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d={PATHS[n]} /></svg>;

// ---------------------------------------------------------------- commandes
export function Btn({ children, icon, kind = 'simple', busy, why, premier, ...p }: { children?: ReactNode; icon?: IconName; kind?: 'simple' | 'fort' | 'vif' | 'nu'; busy?: boolean; /** Raison affichée quand le bouton est inactif. */ why?: string | null | false; /** Choisi d'office à l'ouverture. */ premier?: boolean } & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'type'>) {
  const off = !!why || busy || p.disabled;
  return <button {...p} type="button" data-premier={premier || undefined} className={`btn ${kind} ${p.className ?? ''}`} disabled={off} title={why || p.title}>{icon && <Icon n={icon} />}{children != null && <span>{children}</span>}</button>;
}
export const cm = (v: number) => `${v.toFixed(2).replace('.', ',')} m`;

/** Un cran par appui, puis de plus en plus vite tant qu'on maintient. */
function Cran({ icon, label, off, pas, fin }: { icon: IconName; label: string; off: boolean; pas(n: number): void; fin?(): void }) {
  const t = useRef(0), long = useRef(false), f = useRef(pas); f.current = pas; const stop = () => { clearTimeout(t.current); clearInterval(t.current); t.current = 0; };
  useEffect(() => stop, []); useEffect(() => { if (off) stop(); }, [off]);
  return <Btn kind="nu" icon={icon} aria-label={label} disabled={off} onPointerDown={() => { long.current = false; stop(); let n = 0; t.current = window.setTimeout(() => { long.current = true; t.current = window.setInterval(() => f.current(++n > 25 ? 5 : 1), 55); }, 380); }}
    onPointerUp={() => { stop(); if (long.current) fin?.(); }} onPointerLeave={stop} onPointerCancel={stop} onClick={() => { if (!long.current) { f.current(1); fin?.(); } long.current = false; }} />;
}
/** Réglette graduée : on pousse le curseur, on affine avec les deux crans ou aux flèches. */
export function Rule({ label, value, min, max, step = 0.01, fmt = cm, onChange, onEnd, fond }: { label: string; value: number; min: number; max: number; step?: number; fmt?: (v: number) => string; onChange(v: number): void; onEnd?(): void; /** dégradé montré sur la réglette */ fond?: string }) {
  const id = useId(), ref = useRef<HTMLDivElement>(null), clean = (v: number) => +Math.min(max, Math.max(min, Math.round(v / step) * step)).toFixed(4), k = Math.max(0, Math.min(1, (value - min) / (max - min || 1)));
  const doigt = useRef<{ id: number; x: number; pris: boolean } | null>(null), attente = useRef<number | null>(null), image = useRef(0), dire = useRef(onChange), val = useRef(value); dire.current = onChange; val.current = value;
  useEffect(() => () => cancelAnimationFrame(image.current), []);
  // au plus un changement par image : le modèle 3D se reconstruit derrière
  const livrer = () => { image.current = 0; const q = attente.current; attente.current = null; if (q != null && q !== val.current) dire.current(q); };
  const vers = (x: number) => { const r = ref.current!.getBoundingClientRect(); attente.current = clean(min + ((x - r.left - 14) / (r.width - 28)) * (max - min)); image.current ||= requestAnimationFrame(livrer); };
  const lache = () => { const d = doigt.current; doigt.current = null; if (!d?.pris) return; if (image.current) { cancelAnimationFrame(image.current); livrer(); } onEnd?.(); };
  return <div className="rule">
    <span className="lab" id={id}>{label}</span><output>{fmt(value)}</output>
    <Cran icon="moins" label={`${label} : un peu moins`} off={value <= min + 1e-6} pas={(n) => onChange(clean(val.current - step * n))} fin={onEnd} />
    <div className={'reglette' + (fond ? ' teintee' : '')} ref={ref} role="slider" tabIndex={0} aria-labelledby={id} aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} aria-valuetext={fmt(value)} style={{ '--k': k, ...(fond ? { '--fond': fond } : {}) } as CSSProperties}
      onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); const souris = e.pointerType === 'mouse'; doigt.current = { id: e.pointerId, x: e.clientX, pris: souris }; if (souris) vers(e.clientX); }}
      onPointerMove={(e) => { const d = doigt.current; if (!d || d.id !== e.pointerId || !d.pris && Math.abs(e.clientX - d.x) < 5) return; d.pris = true; vers(e.clientX); }}
      onPointerUp={(e) => { const d = doigt.current; if (d && !d.pris) { d.pris = true; vers(e.clientX); } lache(); }} onPointerCancel={lache} onLostPointerCapture={lache}
      onKeyDown={(e) => { const n = { ArrowRight: 1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[e.key]; if (n) { e.preventDefault(); onChange(clean(value + step * n * (e.shiftKey ? 10 : 1))); } else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); onChange(clean(e.key === 'Home' ? min : max)); } }} onKeyUp={onEnd} onBlur={onEnd}><i /></div>
    <Cran icon="plus" label={`${label} : un peu plus`} off={value >= max - 1e-6} pas={(n) => onChange(clean(val.current + step * n))} fin={onEnd} />
  </div>;
}
/** Levier à deux positions. */
export const Toggle = ({ label, hint, on, onChange, disabled }: { label: string; hint?: string; on: boolean; onChange(v: boolean): void; disabled?: boolean }) =>
  <button type="button" role="switch" aria-checked={on} className="levier" disabled={disabled} onClick={() => onChange(!on)}><span><b>{label}</b>{hint && <small>{hint}</small>}</span><i aria-hidden="true"><em>Non</em><em>Oui</em></i></button>;
export function Choice<T extends string>({ label, value, options, onChange, disabled }: { label: string; value: T; options: readonly (readonly [NoInfer<T>, string])[]; onChange(v: NoInfer<T>): void; disabled?: boolean }) {
  return <div className="choice" role="group" aria-label={label}><span className="lab">{label}</span><div>{options.map(([k, t]) => <button type="button" key={k} disabled={disabled} aria-pressed={k === value} onClick={() => onChange(k)}>{t}</button>)}</div></div>;
}
export const PALETTE: [string, string][] = [['#1f5a4c', 'Vert sapin'], ['#e8dcc0', 'Crème'], ['#d9552b', 'Orange route'], ['#e0a030', 'Ocre'], ['#8fb8ad', 'Vert d’eau'], ['#1f4e5f', 'Bleu lac'], ['#a34a34', 'Terre cuite'], ['#7b3b2e', 'Brun wagon'], ['#d8a0a0', 'Rose motel'], ['#f3eee0', 'Blanc cassé'], ['#8c8f8c', 'Gris apprêt'], ['#22252b', 'Noir goudron']];
type HSL = [number, number, number];
const versHsl = (c: string): HSL => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255) as HSL, M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m; if (!d) return [0, 0, l]; const h = M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, d / (1 - Math.abs(2 * l - 1)), l]; };
const deHsl = ([h, s, l]: HSL) => '#' + [0, 8, 4].map((n) => { const k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }).join('');
/** Le mélangeur : teinte, vivacité, clarté. Garde la teinte même quand la couleur passe au gris. */
export function Melange({ label, value, onChange, onEnd }: { label: string; value: string; onChange(v: string): void; onEnd?(): void }) {
  const [t, setT] = useState(() => versHsl(value)), [h, s, l] = t, pct = (v: number) => `${Math.round(v * 100)} %`;
  useEffect(() => { if (deHsl(t) !== value.toLowerCase()) setT(versHsl(value)); }, [value]); // couleur changée ailleurs : nuancier, annulation
  const poser = (n: HSL) => { setT(n); onChange(deHsl(n)); };
  return <div className="melange" role="group" aria-label={`${label} : mélange`}><i className="godet" style={{ background: value }} /><div>
    <Rule label="Teinte" value={h} min={0} max={359} step={1} fmt={(v) => `${Math.round(v)}°`} onChange={(v) => poser([v, s, l])} onEnd={onEnd} fond={`linear-gradient(90deg,${[0, 60, 120, 180, 240, 300, 359].map((q) => deHsl([q, Math.max(0.35, s), Math.max(0.3, Math.min(0.7, l))])).join()})`} />
    <Rule label="Vivacité" value={s} min={0} max={1} step={0.01} fmt={pct} onChange={(v) => poser([h, v, l])} onEnd={onEnd} fond={`linear-gradient(90deg,${deHsl([h, 0, l])},${deHsl([h, 1, l])})`} />
    <Rule label="Clarté" value={l} min={0.03} max={0.97} step={0.01} fmt={pct} onChange={(v) => poser([h, s, v])} onEnd={onEnd} fond={`linear-gradient(90deg,#0c0d0c,${deHsl([h, s, 0.5])},#f8f6f0)`} /></div></div>;
}
/** Nuancier de carrossier : des échantillons peints, et un godet pour mélanger sa propre teinte. */
export function Color({ label, value, onChange, onEnd, palette = PALETTE }: { label: string; value: string; onChange(v: string): void; onEnd?(): void; palette?: [string, string][] }) {
  const [libre, setLibre] = useState(false), nom = palette.find(([c]) => c.toLowerCase() === value.toLowerCase())?.[1] ?? 'Mélange maison';
  return <div className="color" role="group" aria-label={label}><span className="lab">{label} <em>{nom}</em></span><div className="nuancier">
    {palette.map(([c, n]) => <button type="button" key={c} style={{ '--c': c } as CSSProperties} aria-label={n} title={n} aria-pressed={c.toLowerCase() === value.toLowerCase()} onClick={() => { onChange(c); onEnd?.(); }} />)}
    <button type="button" className="libre" style={{ '--c': value } as CSSProperties} aria-expanded={libre} aria-label={`${label} : mélanger une autre teinte`} title="Mélanger une autre teinte" onClick={() => setLibre(!libre)}><Icon n="pinceau" size={20} /></button>
  </div>{libre && <Melange label={label} value={value || '#808080'} onChange={onChange} onEnd={onEnd} />}</div>;
}
/** Intercalaires. Debout quand ils servent de sommaire. */
export function Tabs<T extends string>({ tabs, value, onChange, label, debout }: { tabs: readonly (readonly [NoInfer<T>, string])[]; value: T; onChange(v: NoInfer<T>): void; label: string; debout?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }, [value]);
  return <div className={'tabs' + (debout ? ' debout' : '')} role="tablist" aria-label={label} aria-orientation={debout ? 'vertical' : 'horizontal'} ref={ref} onKeyDown={(e) => {
    const d = e.key === (debout ? 'ArrowDown' : 'ArrowRight') ? 1 : e.key === (debout ? 'ArrowUp' : 'ArrowLeft') ? -1 : 0; if (!d) return; e.preventDefault();
    const i = (tabs.findIndex((t) => t[0] === value) + d + tabs.length) % tabs.length; onChange(tabs[i]![0]); (ref.current?.children[i] as HTMLElement).focus();
  }}>{tabs.map(([k, t]) => <button type="button" role="tab" key={k} aria-selected={k === value} tabIndex={k === value ? 0 : -1} data-premier={k === value || undefined} onClick={() => onChange(k)}>{t}</button>)}</div>;
}
export const Note = ({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'alerte' }) => <p className={`note ${tone}`}>{children}</p>;
/** Les trois filets de la carrosserie. */
export const Filets = () => <i className="filets" aria-hidden="true" />;
/** Coup de tampon : une réponse nette, posée une fois. */
export const Tampon = ({ children, ton = 'rouge' }: { children: ReactNode; ton?: 'rouge' | 'vert' | 'bleu' }) => <span className={`coup-tampon ${ton}`}>{children}</span>;
/** Une planche avec un choix non validé retient la sortie : la fonction répond vrai si l'on peut partir. */
export const garde: { sortir: (() => boolean) | null } = { sortir: null };
/** Ferme la planche : retour à la pochette si l'on en vient, sinon à la route. */
export function useFermer() { const api = useApi(); return useCallback(() => { if (garde.sortir && !garde.sortir()) return; if (retour.vers) api.open(retour.vers); else api.resume(); }, [api]); }

/** Le clavier reste dans la planche ouverte : après le dernier bouton, on revient au premier. */
export function enclos(e: KeyboardEvent<HTMLElement>) {
  if (e.key !== 'Tab') return; const ici = e.currentTarget, f = [...ici.querySelectorAll<HTMLElement>('button:not(:disabled):not([tabindex="-1"]),input:not(:disabled),a[href],[tabindex="0"]')].filter((q) => q.offsetParent); if (!f.length) return;
  const a = document.activeElement; if (e.shiftKey && (a === f[0] || a === ici)) { e.preventDefault(); f[f.length - 1]!.focus(); } else if (!e.shiftKey && a === f[f.length - 1]) { e.preventDefault(); f[0]!.focus(); }
}
/** Touche ou bouton de cette commande, selon ce que le joueur a en main ; rien quand la manette n'en a pas. */
/** Une touche ou un bouton dessiné. */
export function Grave({ n }: { n: string | null }) { return <kbd>{n && SIGNES[n] ? <svg className="signe-pad" viewBox="0 0 16 16" role="img" aria-label={{ '✕': 'croix', '○': 'rond', '□': 'carré', '△': 'triangle' }[n]}><path d={SIGNES[n]} /></svg> : n}</kbd>; }
export function Cle({ a }: { a: string }) { const m = useUi((s) => s.manette), n = nomCommande(a, m); return n ? <Grave n={n} /> : null; }
/** Objet sorti de la pochette : `livre` une feuille, `double` le carnet ouvert, `plein` la carte dépliée, `tablette` la planchette posée à côté d'un modèle 3D, `poste` la radio. */
export function Sheet({ title, sub, shape = 'livre', children, foot, onglets, onClose, vitrine }: { title: string; sub?: ReactNode; shape?: 'livre' | 'double' | 'plein' | 'tablette' | 'poste'; children: ReactNode; foot?: ReactNode; /** intercalaires, collés à la tranche */ onglets?: ReactNode; onClose?(): void; /** à côté de la planche : le vrai modèle et son étiquette */ vitrine?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null), id = useId(), fermer = useFermer(), close = onClose ?? fermer;
  useEffect(() => { const s = ref.current; (s?.querySelector<HTMLElement>('[data-premier]:not(:disabled)') ?? s)?.focus({ preventScroll: true }); }, []);
  return <div className={`pose pose-${shape}${vitrine ? ' avec-vitrine' : ''}`} role="dialog" aria-labelledby={id} tabIndex={-1} ref={ref} onKeyDown={enclos}><section className={`sheet ${shape}`}>
    <header><div className="pan"><h2 id={id}>{title}</h2>{sub && <p>{sub}</p>}</div><Btn kind="nu" className="sortie" aria-label={retour.vers ? 'Retour' : 'Fermer'} onClick={close}><Cle a="retour" /><Icon n={retour.vers ? 'revenir' : 'fermer'} /></Btn><Filets /></header>
    {onglets}<div className="corps">{children}</div>{foot && <footer>{foot}</footer>}
  </section>{vitrine}</div>;
}
/** Soldes du joueur, toujours séparés. */
export function Soldes() { const c = useUi((s) => s.me?.credits), m = useUi((s) => s.me?.mat); return c == null ? null : <span className="soldes"><span><b>{c}</b> crédits</span><span><b>{m}</b> {m! > 1 ? 'matériaux' : 'matériau'}</span></span>; }
export const mat = (n: number) => `${n} ${n > 1 ? 'matériaux' : 'matériau'}`;
/** Ce qui manque pour payer, en français correct. */
export const manque = (me: { credits: number; mat: number } | null, c: { credits: number; mat: number }) => !me ? 'Liaison en cours' : me.credits < c.credits ? `Il manque ${c.credits - me.credits} crédits` : me.mat < c.mat ? `Il manque ${mat(c.mat - me.mat)}` : null;

// ---------------------------------------------------------------- vrais modèles du jeu
/** Place laissée au modèle 3D. Le jeu y cadre ce qu'on lui montre ; ici on ne fait que tourner et approcher. */
export function Scene3D({ children, aide = 'Glisser pour tourner, molette pour approcher', onViser, onToucher }: { children?: ReactNode; aide?: string | null; /** souris au-dessus du modèle, ou null dès qu'elle le quitte */ onViser?(x: number | null, y: number): void; /** appui bref, sans glisser */ onToucher?(x: number, y: number): void }) {
  const api = useApi(), ref = useRef<HTMLDivElement>(null), pts = useRef(new Map<number, [number, number]>()), touch = useUi((s) => s.touch), manette = useUi((s) => s.manette), [vu, setVuRaw] = useState(() => { try { return !!onToucher && !!localStorage.getItem('roader.aide'); } catch { return false; } }), setVu = (v: boolean) => { if (vu === v) return; setVuRaw(v); if (onToucher) try { localStorage.setItem('roader.aide', '1'); } catch { /* stockage refusé */ } }; // la consigne ne sert qu'une fois
  useEffect(() => { const e = ref.current!, w = (v: WheelEvent) => { v.preventDefault(); api.zoomer(Math.exp(v.deltaY * 0.0012)); }; e.addEventListener('wheel', w, { passive: false }); return () => e.removeEventListener('wheel', w); }, [api]);
  const parti = useRef<{ x: number; y: number; loin: boolean } | null>(null), fin = (e: React.PointerEvent) => { pts.current.delete(e.pointerId); };
  return <div className="scene3d" ref={ref} onPointerDown={(e) => { if (e.target !== e.currentTarget) return; e.currentTarget.setPointerCapture(e.pointerId); pts.current.set(e.pointerId, [e.clientX, e.clientY]); parti.current = { x: e.clientX, y: e.clientY, loin: pts.current.size > 1 }; }}
    onPointerMove={(e) => { const m = pts.current, a = m.get(e.pointerId); if (!a) { if (e.pointerType === 'mouse') onViser?.(e.target === e.currentTarget ? e.clientX : null, e.clientY); return; } { const q = parti.current; if (q && Math.hypot(e.clientX - q.x, e.clientY - q.y) > 6) { if (!q.loin) onViser?.(null, 0); q.loin = true; setVu(true); } } const o = [...m].find(([i]) => i !== e.pointerId)?.[1], b: [number, number] = [e.clientX, e.clientY]; m.set(e.pointerId, b);
      if (o) { const d0 = Math.hypot(a[0] - o[0], a[1] - o[1]), d1 = Math.hypot(b[0] - o[0], b[1] - o[1]); if (d0 > 10 && d1 > 10) api.zoomer(d0 / d1); } else api.tourner(b[0] - a[0], b[1] - a[1]); }}
    onPointerLeave={() => onViser?.(null, 0)} onPointerUp={(e) => { const q = parti.current; if (pts.current.has(e.pointerId) && q && !q.loin && onToucher) { setVu(true); onToucher(e.clientX, e.clientY); } parti.current = null; fin(e); }} onPointerCancel={fin} onLostPointerCapture={fin}>{children}{aide && !vu && <p className="scene-aide">{manette !== null ? `Manche droit pour tourner, ${nomCommande('arriere', manette)} et ${nomCommande('avant', manette)} pour approcher` : touch && !onToucher ? 'Glisser pour tourner, pincer pour approcher' : aide}</p>}</div>;
}
/** Montre un modèle tant que l'écran est ouvert ; le range ensuite. */
export function usePresenter(p: Presente | null) {
  const api = useApi(), cle = JSON.stringify(p);
  useEffect(() => { api.presenter(p); }, [api, cle]);
  useEffect(() => () => api.presenter(null), [api]);
}
/** Images préparées d'avance, servies avec le jeu (scripts/vignettes.ts). */
const FAITES = new Set(IMAGES_FIXES.split(' ')); export const imageFixe = (nom?: string) => (nom && FAITES.has(nom) ? `/vignettes/${nom}.webp` : undefined);
/** Charge d'avance ces images-là, pendant que le monde se prépare. */
export const precharger = (r: RegExp) => { for (const n of FAITES) if (r.test(n)) new Image().src = `/vignettes/${n}.webp`; };
const vues = new Map<string, string>(), enVol = new Map<string, Promise<string | null | undefined>>();
/** Photo d'un vrai modèle, prise une seule fois puis gardée. */
export function Vignette({ de, cadre = 'entier', className = '', fixe: nom, fini, flou }: { de: Sujet; cadre?: Cadre; className?: string; /** image toute faite, montrée d'emblée */ fixe?: string; /** elle suffit : pas de photo */ fini?: boolean; /** pas ressemblante : son ombre seulement */ flou?: boolean }) {
  const fixe = imageFixe(nom), legere = useUi((s) => s.qualite === 'bas'), suffit = !!fixe && !flou && (!!fini || legere || de.type === 'humain') /* une photo sur place coûte un modèle à rebâtir : l'image toute faite montre la même chose */;
  const api = useApi(), cle = de.type === 'matiere' ? JSON.stringify([de.ou, de.cle, de.module.spec.modele, de.module.spec.kind, de.cle ? 0 : [de.module.spec.paint.base, Object.values(de.module.parts).map((p) => p.color)]]) : de.type === 'humain' ? cadre + JSON.stringify(de.avatar) : cadre.startsWith('piece-') ? cadre + JSON.stringify([(de as ModuleEnt).spec, Object.values((de as ModuleEnt).parts).map((p) => [p.color, Math.round(p.cond * 5)])]) : cadre === 'roue' ? JSON.stringify(['roue', (de as ModuleEnt).spec.modele, (de as ModuleEnt).spec.kind, (de as ModuleEnt).spec.roues, (de as ModuleEnt).spec.wheelR, Math.round(((de as ModuleEnt).parts.roues?.cond ?? 1) * 10)]) : de.type === 'item' ? JSON.stringify([de.def, de.color, de.part?.color, de.part && Math.round(de.part.cond * 10)]) : JSON.stringify([de.spec, Object.values(de.parts).map((p) => [p.color, Math.round(p.cond * 10)])]), [src, setSrc] = useState(vues.get(cle)), de0 = useRef(fixe), ici = useRef<HTMLElement>(null);
  useEffect(() => { const v = vues.get(cle); /* même image à refaire : l'ancienne reste le temps d'avoir la neuve */ if (v || !fixe || de0.current !== fixe) setSrc(v); de0.current = fixe; if (v || suffit) return; let on = true; const o = new IntersectionObserver((l) => { if (!l.some((q) => q.isIntersecting)) return; o.disconnect(); const poser = () => { const deja = vues.get(cle); if (deja) return Promise.resolve(deja); let v = enVol.get(cle); if (!v) { v = api.vignette(de, cadre).finally(() => enVol.delete(cle)); enVol.set(cle, v); } return v; }, prendre = (reste: number) => void poser().then((u) => { if (!on && !u) return; if (!u) { if (reste) setTimeout(() => { if (on) prendre(reste - 1); }, 700); return; } if (vues.size > 500) vues.delete(vues.keys().next().value!); vues.set(cle, u); if (on) setSrc(u); }, () => {}); prendre(3); }, { rootMargin: '80px' }); // on ne charge que les modèles qu'on a sous les yeux
    o.observe(ici.current!); return () => { on = false; o.disconnect(); }; }, [api, cle, fixe, suffit]);
  return <i ref={ici} data-plein={/^(yeux|nez|bouche|machoire|oreilles|dents|zone-)/.test(cadre) || undefined} data-fond={/^seule-(galerie|avant|arriere)/.test(cadre) ? 'sombre' : undefined} className={`vignette ${className}`} style={src || fixe ? undefined : { '--c': de.type === 'matiere' ? '#8d8573' : de.type === 'humain' ? '#8a7a5c' : de.type === 'item' ? de.part?.color ?? de.color : de.spec.paint.base } as CSSProperties} data-vide={!(src || fixe) || undefined} data-ombre={(flou && !src) || undefined}>{(src || fixe) && <img src={src ?? fixe} alt="" draggable={false} />}</i>;
}
