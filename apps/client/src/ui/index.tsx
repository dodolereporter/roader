/** Point d'entrée de l'interface. */
import { Component, StrictMode, useEffect, useRef, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { retour, settings, ui, type GameApi, type Panel } from './store.ts';
import { Api, Btn, Cle, garde, useApi, useUi, useSettings } from './commun.tsx';
import { Carte } from './carte.tsx';
import { Garage } from './garage.tsx';
import { Hud, Status, Toasts } from './hud.tsx';
import { aller, ECRIT, manette, moyen } from './nav.ts';
import { Carnet, Inviter, Mots, Radio, Reglages } from './panneaux.tsx';
import { Arrivee, Menu, Secours } from './pochette.tsx';
import { Personnes } from './cb.tsx';
import { Accueil } from './accueil.tsx';
import { accueil, useAccueil } from './accueil.ts';
import { Ailleurs, ChoixPartie, Compte, MotCompte } from './compte.tsx';
import { PlanchePseudo } from './pseudo.tsx';
import { Parole } from './parole.tsx';
import { Consigne } from './rangement.tsx';
import { demarrerSuivi } from './suivi.ts';
import { Touch } from './tactile.tsx';
import { Roue } from './roue.tsx';
import { TestFluidite } from './fluidite.tsx';
import { Credits } from './credits.tsx';
import { Telephone } from './telephone.tsx';
import { Recu, Troc } from './troc.tsx';
import { Vestiaire } from './vestiaire.tsx';
import './style.css';

const PANELS: Record<Exclude<Panel, null>, () => ReactNode> = { arrivee: Arrivee, menu: Menu, secours: Secours, carte: Carte, carnet: Carnet, garage: Garage, vestiaire: Vestiaire, troc: Troc, consigne: Consigne, radio: Radio, reglages: Reglages, credits: Credits, inviter: Inviter, telephone: Telephone, personnes: Personnes, mots: Mots,
  compte: Compte, pseudo: PlanchePseudo };

/** Une planche en défaut se referme ; la route, elle, continue. */
class Guard extends Component<{ children: ReactNode; onClose(): void }, { bad: boolean }> {
  override state = { bad: false };
  static getDerivedStateFromError() { return { bad: true }; }
  override componentDidCatch(e: unknown) { console.error(e); }
  override render() { return this.state.bad ? <div className="pose pose-livre" role="dialog"><div className="sheet livre"><div className="corps"><p>Cette planche s’est mal dépliée. Votre partie continue.</p><Btn kind="fort" onClick={this.props.onClose}>Refermer</Btn></div></div></div> : this.props.children; }
}
/** Échap : le reçu, puis la planche ouverte vers la pochette, puis la route. */
function reculer(api: GameApi) {
  const s = ui.get(); if (s.receipt) { ui.set({ receipt: null }); return; } if (garde.sortir && !garde.sortir()) return;
  if (retour.vers) api.open(retour.vers); else if (s.panel) api.resume();
}
/** Le monde ne se met pas en pause : on le dit, avec de quoi s'arrêter. */
/** Menu ouvert, le frein à main garde sa touche au clavier ; à la manette, B referme d'abord le menu. */
const Frein = () => (useUi((s) => s.manette) === null ? <Cle a="main" /> : null);
function Roule() {
  const api = useApi(), v = useUi((s) => (s.panel && s.panel !== 'radio' && s.mode === 'volant' && Math.abs(s.speed) > 2 && !s.hand ? Math.round(Math.abs(s.speed)) : 0)); if (!v) return null;
  return <p className="roule-encore" role="status"><span>Le convoi roule encore, {v} km/h</span><button type="button" onClick={() => api.touch({ hand: true })}><Frein />Frein à main</button></p>;
}
function App({ api }: { api: GameApi }) {
  const etape = useAccueil().etape, debut = etape !== null, [{ texte }] = useSettings();
  useEffect(() => { document.documentElement.style.setProperty('--texte', String(texte)); }, [texte]);
  const panel = useUi((s) => s.panel), receipt = useUi((s) => s.receipt), status = useUi((s) => s.status), still = useRef<Element | null>(null), origine = useRef<Panel>(null), avant = useRef<Panel>(null);
  // d'où l'on vient : calculé avant le rendu de la planche, qui en dépend
  if (panel !== avant.current) { const a = avant.current; if (panel === 'credits' || panel === 'compte' && a === 'reglages') { origine.current = retour.vers; retour.vers = 'reglages'; } else if ((a === 'credits' || a === 'compte') && panel === 'reglages') retour.vers = origine.current; else retour.vers = !panel || panel === 'menu' || panel === 'arrivee' ? null : a === 'menu' || a === 'arrivee' ? a : a ? retour.vers : null; avant.current = panel; }
  useEffect(() => demarrerSuivi(api), [api]);
  useEffect(() => { if (ui.get().toast.length && panel) ui.set({ toast: [] }); }, [panel]); // un avis ne survit pas à l'écran qui l'a fait naître
  useEffect(() => (panel || receipt || debut ? manette() : undefined), [!!panel || !!receipt || debut]);
  useEffect(() => {
    // Priorité à l'interface : Échap recule d'une planche ; écrire dans un champ ne conduit pas le véhicule.
    const key = (e: KeyboardEvent) => {
      if (document.querySelector('.touche.attend')) return; // une touche est en cours de choix dans les réglages
      const s = ui.get(), t = e.target as HTMLElement | null, field = t?.closest?.('input,textarea,select'); const arrivant = !!accueil.get().etape; if (!s.panel && !s.receipt && !arrivant) return; if (/^(Tab|Arrow|Enter|Space| )/.test(e.key)) moyen('touches');
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); if (arrivant) { accueil.retour(); return; } if (s.panel === 'arrivee' && !s.receipt) return; reculer(api); return; }
      if (field) return;
      if (e.code === settings.keys.main && s.mode === 'volant' && Math.abs(s.speed) > 2 && !s.hand) { api.touch({ hand: true }); return; }
      if (settings.keys[s.panel ?? ''] === e.code && !e.repeat) { e.preventDefault(); e.stopImmediatePropagation(); if (!garde.sortir || garde.sortir()) api.open(null); }
    };
    // les flèches passent d'abord par la commande choisie (réglette, onglets, carte), sinon elles changent de commande
    const fleches = (e: KeyboardEvent) => { if (e.defaultPrevented || !(ui.get().panel || ui.get().receipt || accueil.get().etape) || !e.key.startsWith('Arrow') || ((q) => q && !(q.matches(ECRIT) && /Up|Down/.test(e.key)))((e.target as HTMLElement | null)?.closest?.('input'))) return; e.preventDefault(); aller(e.key as 'ArrowUp'); };
    const pointeur = () => moyen('pointeur');
    addEventListener('keydown', key, true); addEventListener('keydown', fleches); addEventListener('pointerdown', pointeur, true); return () => { removeEventListener('keydown', key, true); removeEventListener('keydown', fleches); removeEventListener('pointerdown', pointeur, true); };
  }, [api]);
  // le clavier retrouve sa place quand la planche se referme
  if (panel && !still.current) still.current = document.activeElement;
  useEffect(() => { if (!panel) { (still.current as HTMLElement | null)?.focus?.({ preventScroll: true }); still.current = null; } }, [panel]);
  const P = panel && PANELS[panel], libre = panel === 'garage' || panel === 'vestiaire' || panel === 'consigne' || panel === 'arrivee';
  return <Api.Provider value={api}><Status />{status !== 'chargement' && status !== 'erreur' && <><Hud /><Touch /><Roue /><Parole /><TestFluidite />
    {P && !(debut && panel === 'arrivee') && <div className={`fond de-${panel}`} onPointerDown={(e) => { if (e.target === e.currentTarget && !libre) reculer(api); }}><Guard key={panel} onClose={() => api.open(null)}><P /></Guard></div>}<Roule />
    {receipt && <Recu r={receipt} />}</>}
    <Accueil /><ChoixPartie /><Ailleurs />{status !== 'chargement' && status !== 'ailleurs' && etape !== 'porte' && <MotCompte />}
    <Toasts /></Api.Provider>;
}
export function mountUi(root: HTMLElement, api: GameApi): () => void {
  root.classList.add('roader-ui'); const r = createRoot(root); r.render(<StrictMode><App api={api} /></StrictMode>); return () => r.unmount();
}
