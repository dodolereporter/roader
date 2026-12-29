/** Langage commun de l'atelier et de la cabine d'essayage : le modèle occupe l'écran, on choisit en images dans une bande basse. */
import { startTransition, useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useRegle, type Regle, type SkinVu } from './possession.ts';
import { cleTeinte, NUANCIER, REGISTRE, TEINTES_ACQUIS } from '../../../../packages/content/src/acquis.ts';
import { RARETES, type RareteJeu } from '../../../../packages/content/src/raretes.ts';
import './studio.css';
import { ui, type Cadre, type Sujet, type Touche, type Vise } from './store.ts';
import { mat as matiere, Btn, enclos, Icon, Melange, PALETTE, Scene3D, useApi, useFermer, useUi, Vignette, type IconName } from './commun.tsx';

export interface Rayon<T extends string> { id: T; nom: string; icone: IconName }
const RIEN_A_POSER = { nom: '', busy: false, actif: false, faire() {} };
/** Une planche de choix. Survol ou premier appui : essayé sur le modèle ; rien n'est payé avant « Poser ». */
export function Studio<T extends string>({ panier = [], titre, sous, rayons, rayon, onRayon, outils, volets, children, prix = 0, mat = 0, valider = RIEN_A_POSER, annuler = null, retablir = null, montre, avant = false, onAvant = () => {}, noms = {}, onZone, onPoint, sansSortie, alerte, debout, actes }: { /** à la place d'annuler, avant et « Poser » : les gestes d'un écran où rien ne s'essaie */ actes?: ReactNode; /** sujet en hauteur : sur un écran bas, les choix se rangent à côté de lui */ debout?: boolean; /** on s'en va sans avoir gardé : la question, et ses deux réponses */ alerte?: ReactNode; /** l'écran qui l'entoure a son propre retour */ sansSortie?: boolean;
  /** ce que « Poser » fera payer, ligne par ligne */ panier?: Ligne[]; titre: string; sous?: ReactNode; rayons: Rayon<T>[]; rayon: NoInfer<T>; onRayon(r: NoInfer<T>): void; /** petits boutons au bord */ outils?: ReactNode; /** à droite des rayons : sous-rayons et teinte */ volets?: ReactNode; children: ReactNode;
  prix?: number; /** matériaux demandés en plus */ mat?: number; valider?: { nom: string; busy: boolean; actif: boolean; why?: string | null; faire(): void }; annuler?: (() => void) | null; retablir?: (() => void) | null;
  /** pièce soulignée un instant sur le modèle */ montre?: Vise | null; avant?: boolean; onAvant?(v: boolean): void; /** nom des parties qu'on peut toucher */ noms?: Partial<Record<Touche['zone'], string>>; onZone?(z: Touche['zone']): void; /** à la place des zones : le point touché, tel quel */ onPoint?(x: number, y: number): void;
}) {
  const ref = useRef<HTMLDivElement>(null), id = useId(), fermer = useFermer(), api = useApi(), [sur, setSur] = useState<(Touche & { cx: number; cy: number }) | null>(null), credits = useUi((s) => s.me?.credits ?? 0), stock = useUi((s) => s.me?.mat ?? 0), dernier = useRef(0);
  useEffect(() => { ref.current?.querySelector<HTMLElement>('[data-premier]')?.focus({ preventScroll: true }); }, []);
  const viser = (x: number | null, y: number) => { if (onPoint) return; const t = performance.now(); if (x !== null && t - dernier.current < 40) return; dernier.current = t; const z = x === null ? null : api.toucher(x, y); setSur(z && noms[z.zone] ? { ...z, cx: x!, cy: y } : null); };
  // la caméra s'approche d'abord ; la pièce se souligne une fois qu'elle est devant nous
  const [pointe, setPointe] = useState<Touche | null>(null); useEffect(() => { setPointe(null); if (!montre) return; const t = setTimeout(() => setPointe(api.situer(montre)), 750); return () => clearTimeout(t); }, [montre, api]);
  const choix = useGlisse(rayon);
  const [appris, setAppris] = useState(false); useEffect(() => { if (appris) try { localStorage.setItem('roader.aide', '1'); } catch { /* stockage refusé */ } }, [appris]);
  // hauteur de la bande : sur un petit écran, les avis se posent juste au-dessus d'elle, jamais sur le visage
  useEffect(() => { const e = ref.current!, bas = e.querySelector<HTMLElement>('.studio-bas')!, r = e.closest<HTMLElement>('.roader-ui') ?? document.body, f = () => r.style.setProperty('--bande', `${bas.offsetHeight + (bas.querySelector<HTMLElement>('.studio-etage')?.offsetHeight ?? 0)}px`), o = new ResizeObserver(f); f(); o.observe(bas); return () => { o.disconnect(); r.style.removeProperty('--bande'); }; }, [!!volets]);
  const relache = () => onAvant(false);
  // manette : le manche droit tourne autour, les gâchettes approchent, X maintenu remontre l'avant
  const dire = useRef(onAvant); dire.current = onAvant; const peut = useRef(false); peut.current = valider.actif;
  useEffect(() => { let n = 0, t0 = performance.now(), x = false; const mort = (v = 0) => (Math.abs(v) < 0.16 ? 0 : v), f = (t: number) => { n = requestAnimationFrame(f); const dt = Math.min(0.05, (t - t0) / 1000); t0 = t; const g = navigator.getGamepads?.().find((q) => q?.connected && q.mapping === 'standard'); if (!g) return; const a = mort(g.axes[2]), b = mort(g.axes[3]), z = (g.buttons[6]?.value ?? 0) - (g.buttons[7]?.value ?? 0), av = !!g.buttons[2]?.pressed; if (a || b) api.tourner(-a * 620 * dt, -b * 420 * dt); if (Math.abs(z) > 0.05) api.zoomer(Math.exp(z * dt * 1.4)); if (av !== x) { x = av; if (!av || peut.current) dire.current(av); } }; n = requestAnimationFrame(f); return () => cancelAnimationFrame(n); }, [api]);
  return <div className="studio" data-debout={debout || undefined} role="dialog" aria-labelledby={id} tabIndex={-1} ref={ref} onKeyDown={enclos}>
    <Scene3D aide={appris ? null : onPoint ? 'Touchez la carrosserie pour coller là' : Object.keys(noms).length ? 'Touchez une partie pour la changer, glissez pour tourner' : 'Glissez pour tourner'} onViser={viser} onToucher={(x, y) => { if (onPoint) return onPoint(x, y); const z = api.toucher(x, y); if (z && noms[z.zone]) { setSur(null); onZone?.(z.zone); } }}>
      <header className="studio-titre"><h2 id={id}>{titre}</h2>{sous && <p>{sous}</p>}</header>
      <div className="studio-outils">{!sansSortie && <Btn kind="nu" icon="fermer" aria-label={actes ? 'Fermer' : 'Quitter sans garder les essais'} data-nom={actes ? 'Fermer' : 'Quitter sans garder'} onClick={fermer} />}{outils}</div>
      {sur && <div key={sur.zone} className="studio-vise"><i className={'studio-cerne' + (sur.zone === 'roues' ? ' rond' : '')} style={sur.l ? { left: sur.x, top: sur.y, width: sur.l, height: sur.h } : { display: 'none' }} /><span className="studio-bulle" style={{ left: sur.cx, top: sur.cy }}>{noms[sur.zone]}</span></div>}
      {pointe && montre && <div key={montre} className="studio-vise"><i className="studio-cerne rond" style={{ left: pointe.x, top: pointe.y, width: pointe.l, height: pointe.h }} /></div>}
      {avant && <p className="studio-avant" role="status">Avant</p>}
    </Scene3D>
    {alerte && <div className="studio-alerte" role="alertdialog" aria-label="Changements non gardés">{alerte}</div>}
    <section className="studio-bas" onClickCapture={() => setAppris(true)}>
      {volets && <Etage>{volets}</Etage>}
      {valider.actif && valider.why && <p className="studio-gene" role="alert">{valider.why}</p>}
      <div className="studio-barre">
        <div className="studio-choix" ref={choix}><div className="studio-rayons" role="tablist" aria-label="Rayons">{rayons.map((r) => <button type="button" role="tab" key={r.id} aria-selected={r.id === rayon} data-premier={r.id === rayon || undefined} onClick={() => onRayon(r.id)}><span>{r.nom}</span></button>)}</div></div>
        <div className="studio-actes">{actes ?? <>
          <Btn kind="nu" icon="annuler" aria-label="Annuler" data-nom="Annuler" disabled={!annuler} onClick={() => annuler?.()} /><Btn kind="nu" icon="retablir" aria-label="Refaire" data-nom="Refaire" disabled={!retablir} onClick={() => retablir?.()} />
          <Btn kind="nu" icon="oeil" aria-label="Maintenir pour revoir l’état d’avant" data-nom="Maintenir : avant" aria-pressed={avant} disabled={!valider.actif} onPointerDown={() => onAvant(true)} onPointerUp={relache} onPointerLeave={relache} onPointerCancel={relache} onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); onAvant(true); } }} onKeyUp={relache} onBlur={relache} />
          {panier.length > 1 && <Panier l={panier} />}
          <Btn kind="vif" className="studio-poser" busy={valider.busy} disabled={!valider.actif} why={valider.actif && valider.why} onClick={valider.faire}>{valider.nom}{(prix > 0 || mat > 0) && <small className={prix > credits || mat > stock ? 'cher' : ''}>{prix > 0 && `${prix} crédits`}{prix > 0 && mat > 0 && ' et '}{mat > 0 && matiere(mat)}{prix > 0 && !mat && prix <= credits && `, reste ${credits - prix}`}</small>}</Btn></>}
        </div>
      </div>
      {children}
    </section>
  </div>;
}
/** Le détail du prix : chaque ligne se retire d'ici. */
function Panier({ l }: { l: Ligne[] }) {
  const [ouvert, setOuvert] = useState(false), ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!ouvert) return; const f = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOuvert(false); }; document.addEventListener('pointerdown', f); return () => document.removeEventListener('pointerdown', f); }, [ouvert]);
  return <div className="studio-panier" ref={ref}><button type="button" aria-expanded={ouvert} onClick={() => setOuvert(!ouvert)}>{l.length} achats</button>
    {ouvert && <ul>{l.map((q) => <li key={q.id}><span>{q.nom}</span><b>{q.prix} crédits{q.mat ? ` et ${matiere(q.mat)}` : ''}</b><Btn kind="nu" icon="fermer" aria-label={`Retirer : ${q.nom}`} onClick={q.retirer} /></li>)}</ul>}</div>;
}
/** Sous-rayons, en petites étiquettes. */
export const Volets = <T extends string>({ l, v, on }: { l: readonly (readonly [NoInfer<T>, string])[]; v: T; on(v: NoInfer<T>): void }) => <div className="studio-volets" role="group">{l.map(([k, n]) => <button type="button" key={k} aria-pressed={k === v} onClick={() => on(k)}>{n}</button>)}</div>;

export interface Choix { id: string; nom: string; /** l'image dit tout : le nom ne sert qu'aux lecteurs d'écran */ muet?: boolean; sujet: Sujet; /** image toute faite, montrée d'emblée ; `fini` : elle suffit, `flou` : elle n'est pas ressemblante, on n'en voit que l'ombre */ fixe?: string; fini?: boolean; flou?: boolean; /** image à la place du modèle ; une fonction : elle se dessine une fois à l'écran */ image?: string | (() => string); /** ce qui se lit sous l'image */ note?: string; /** état de 0 à 1, en jauge sur l'image */ jauge?: number; cadre?: Cadre; /** rareté dans le monde : le liseré, le mot et les rivets la disent ensemble */ rarete?: RareteJeu; /** ce qu'il coûte ; absent, il est offert ou déjà à soi */ prix?: number; etat?: 'pose' | 'cher' }
/** Une chose essayée qui se paie. */
export interface Ligne { id: string; nom: string; prix: number; mat?: number; retirer(): void }
/** Tri gardé d'une rangée à l'autre. */
type Tri = 'tout' | 'mien' | 'acheter'; let triGarde: Tri = 'tout';
/** Une rangée plus large que l'écran montre de quel côté elle continue ; l'onglet choisi vient toujours en vue. */
/** Sous-rayons : ils glissent s'ils ne tiennent pas, et le bord s'efface pour le dire. */
function Etage({ children }: { children: ReactNode }) { return <div className="studio-etage"><div ref={useGlisse('')}>{children}</div></div>; }
function useGlisse(vu: string) {
  const ref = useRef<HTMLDivElement>(null), voir = useRef(() => {}); useEffect(() => { voir.current(); });
  useEffect(() => { const e = ref.current!, f = voir.current = () => { e.toggleAttribute('data-avant', e.scrollLeft > 4); e.toggleAttribute('data-apres', e.scrollLeft + e.clientWidth < e.scrollWidth - 4); }, o = new ResizeObserver(f); f(); o.observe(e); e.addEventListener('scroll', f, { passive: true }); return () => { o.disconnect(); e.removeEventListener('scroll', f); }; }, []);
  useEffect(() => { const e = ref.current!, t = e.querySelector<HTMLElement>('[aria-selected=true], [aria-pressed=true]'); if (t) { const a = t.getBoundingClientRect(), b = e.getBoundingClientRect(); if (a.left < b.left + 24) e.scrollLeft += a.left - b.left - 40; else if (a.right > b.right - 24) e.scrollLeft += a.right - b.right + 40; } }, [vu]);
  return ref;
}
/** Dessinées l'une après l'autre : vingt d'un coup figeraient l'écran. */
function Dessin({ de, rang }: { de: string | (() => string); rang: number }) {
  const [u, setU] = useState(typeof de === 'string' ? de : ''); useEffect(() => { if (typeof de === 'string') { setU(de); return; } const t = setTimeout(() => setU(de()), 20 + rang * 24); return () => clearTimeout(t); }, [de]);
  return u ? <img src={u} alt="" draggable={false} /> : null;
}
/** Où l'on vient de cliquer : une image apparue sous un curseur immobile n'est pas un choix, on ne l'essaie pas. */
let clic = ''; globalThis.addEventListener?.('pointerdown', (q) => { const e = q as PointerEvent; clic = e.clientX + ',' + e.clientY; }, true);
/** Rangée d'images : le vrai modèle, dans sa couleur du moment. */
export function Rail({ nom, l: tous, cadre, choisi, complet, onEssai, onChoix }: { nom: string; l: Choix[]; cadre: Cadre; /** plusieurs : on coche et on décoche */ choisi: string | string[]; /** pourquoi on ne peut plus en ajouter */ complet?: string; onEssai(id: string | null): void; onChoix(id: string): void }) {
  const ref = useRef<HTMLDivElement>(null), t = useRef(0), sur = useRef('');
  const [tri0, setTri] = useState<Tri>(triGarde), eus = tous.filter((c) => c.etat === 'pose').length, trie = tous.some((c) => c.prix) && eus > 2 && tous.length > 10 /* sept choix se voient d'un coup d'œil */, tri = trie ? tri0 : 'tout', l = tri === 'tout' ? tous : tous.filter((c) => (Array.isArray(choisi) ? choisi.includes(c.id) : c.id === choisi) || (tri === 'mien') === (c.etat === 'pose'));
  // à l'ouverture, d'abord ce qui se voit ; le reste de la bande suit à l'image d'après
  const [vus, setVus] = useState(16), assez = Math.max(vus, l.findIndex((c) => (Array.isArray(choisi) ? choisi.includes(c.id) : c.id === choisi)) + 10); useEffect(() => { let n = requestAnimationFrame(() => { n = requestAnimationFrame(() => startTransition(() => setVus(Infinity))); }); return () => cancelAnimationFrame(n); }, []);
  const plusieurs = Array.isArray(choisi), pris = (id: string) => (plusieurs ? choisi.includes(id) : id === choisi);
  const survol = (e: { pointerType: string; clientX: number; clientY: number }, id: string) => { if (e.pointerType !== 'mouse' || sur.current === id || clic === e.clientX + ',' + e.clientY) return; sur.current = id; essai(id, 110); };
  useEffect(() => { ref.current?.querySelector('[aria-checked=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, [nom]); useEffect(() => () => clearTimeout(t.current), []);
  useEffect(() => { const e = ref.current!, w = (v: WheelEvent) => { if (e.scrollWidth <= e.clientWidth || Math.abs(v.deltaX) > Math.abs(v.deltaY)) return; v.preventDefault(); e.scrollLeft += v.deltaY; }; e.addEventListener('wheel', w, { passive: false }); return () => e.removeEventListener('wheel', w); }, []);
  // un survol bref ne déclenche rien : on n'essaie que ce sur quoi on s'arrête
  const essai = (id: string | null, ms: number) => { clearTimeout(t.current); t.current = window.setTimeout(() => onEssai(id), ms); };
  return <div className="studio-rail" role={plusieurs ? 'group' : 'radiogroup'} aria-label={nom} ref={ref} onPointerLeave={(e) => { if (e.pointerType === 'mouse') { sur.current = ''; essai(null, 60); } }}>{trie && <div className="studio-tri" role="group" aria-label="Trier">{([['tout', 'Tout'], ['mien', 'À vous'], ['acheter', 'À acheter']] as const).map(([k, n]) => <button type="button" key={k} aria-pressed={k === tri} onClick={() => { triGarde = k; setTri(k); }}>{n}</button>)}</div>}{(assez < l.length ? l.slice(0, assez) : l).map((c, rang) => <button type="button" role={plusieurs ? 'checkbox' : 'radio'} key={c.id} aria-checked={pris(c.id)} data-etat={c.etat} data-rarete={c.rarete} aria-label={c.muet ? c.nom : undefined} data-muet={c.muet || undefined} title={c.muet ? undefined : c.note ? `${c.nom}, ${c.note}` : c.nom} aria-disabled={!!complet && !pris(c.id) || undefined}
    onPointerEnter={(e) => survol(e, c.id)} onPointerMove={(e) => survol(e, c.id)} onFocus={(e) => { if (e.currentTarget.matches(':focus-visible, .roader-ui[data-moyen=touches] *')) essai(c.id, 110); }} onBlur={() => essai(null, 60)} onClick={() => { clearTimeout(t.current); onEssai(null); if (complet && !pris(c.id)) { ui.toast(complet); return; } onChoix(c.id); }}>
    {c.image ? <i className="vignette dessin"><Dessin de={c.image} rang={rang} /></i> : <Vignette de={c.sujet} cadre={c.cadre ?? cadre} fixe={c.fixe} fini={c.fini} flou={c.flou} />}{c.jauge !== undefined && <span className="studio-jauge"><i data-n={c.jauge < 0.35 ? 'bas' : c.jauge < 0.75 ? 'mi' : 'haut'} style={{ width: `${c.jauge * 100}%` }} /></span>}{c.rarete && c.rarete !== 'commun' && <em className="studio-rarete"><i>{'•'.repeat(RARETES.indexOf(c.rarete))}</i>{c.rarete[0]!.toUpperCase() + c.rarete.slice(1)}</em>}{!c.muet && <b>{c.nom}</b>}{c.note && <small>{c.note}</small>}</button>)}</div>;
}
/** Les pièces d'un ensemble, dépliées : à soi, ou leur prix. */
export function PiecesSkin({ vu, regle }: { vu: SkinVu; regle: Regle }) {
  const nom = (k: string) => REGISTRE.get(k)?.nom ?? '';
  return <Couleur nom={`Pièces de ${vu.skin.nom}`} texte="Pièces" icone="tenue"><ul className="studio-pieces">{vu.skin.pieces.map((k) => { const s = regle(k); return s && <li key={k}><span>{nom(k)}</span><b>{s.a === 'acheter' ? `${s.credits} crédits` : 'À vous'}</b></li>; })}</ul></Couleur>;
}
/** Bouton de teinte : les pastilles s'ouvrent au-dessus de la bande, le temps de choisir. */
export function Couleur({ nom, v = '', texte = 'Teinte', icone, children }: { nom: string; v?: string; texte?: string; icone?: IconName; children: ReactNode }) {
  const [ouvert, setOuvert] = useState(false), ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!ouvert) return; const f = (e: PointerEvent) => { const t = e.target as Element; if (!ref.current?.contains(t) && t.closest('.studio-rayons, .studio-volets')) setOuvert(false); }; document.addEventListener('pointerdown', f); return () => document.removeEventListener('pointerdown', f); }, [ouvert]);
  return <div className="studio-couleur" ref={ref}><button type="button" aria-expanded={ouvert} aria-label={nom} onClick={() => setOuvert(!ouvert)}>{icone ? <Icon n={icone} /> : <i style={v ? { background: v } : undefined} />}<span>{texte}</span></button>{ouvert && <div className="studio-nuances">{children}</div>}</div>;
}
/** Pastilles de peinture, et le godet pour mélanger la sienne. */
export function Pastilles({ nom, v, palette: toutes = PALETTE, vide, corps, onEssai, onChoix, onFin }: { /** cheveux, yeux, fards : à tout le monde, rien ne s'y achète */ corps?: boolean; nom: string; v: string; palette?: [string, string][]; /** première pastille : la teinte d'origine */ vide?: string; onEssai(c: string | null): void; onChoix(c: string): void; onFin(): void }) {
  const regle0 = useRegle(), regle = corps ? null : regle0, palette = regle ? [...toutes, ...Object.values(TEINTES_ACQUIS).map(([n, c]): [string, string] => [c, n])].filter(([c], i, l) => l.findIndex((q) => q[0].toLowerCase() === c.toLowerCase()) === i).filter(([c]) => regle(cleTeinte(c)) || c.toLowerCase() === v.toLowerCase()) : toutes, melange = !regle || !!regle(NUANCIER);
  const [libre, setLibre] = useState(false), sien = !!v && !palette.some(([c]) => c.toLowerCase() === v.toLowerCase());
  return <div className="studio-teintes" role="group" aria-label={nom}><span>{nom}</span><div onPointerLeave={() => onEssai(null)}>{[...(vide ? [['', vide] as [string, string]] : []), ...palette].map(([c, n]) => <button type="button" key={c || 'vide'} className={c ? '' : 'vide'} style={{ '--c': c || '#d8d0bc' } as CSSProperties} aria-label={n} title={n} aria-pressed={c.toLowerCase() === v.toLowerCase()} onPointerEnter={(e) => { if (e.pointerType === 'mouse') onEssai(c); }} onFocus={(e) => { if (e.currentTarget.matches(':focus-visible, .roader-ui[data-moyen=touches] *')) onEssai(c); }} onBlur={() => onEssai(null)} onClick={() => { onEssai(null); onChoix(c); onFin(); }} />)}
    {melange && <button type="button" className="libre" style={sien ? { '--c': v } as CSSProperties : undefined} aria-pressed={sien} aria-expanded={libre} aria-label={`${nom} : mélanger sa teinte`} title="Mélanger sa teinte" onClick={() => setLibre(!libre)}><Icon n="pinceau" size={20} /></button>}</div>
    {libre && <div className="studio-godet"><Btn kind="nu" icon="fermer" aria-label="Fermer le mélange" onClick={() => setLibre(false)} /><Melange label={nom} value={v || '#808080'} onChange={onChoix} onEnd={onFin} /></div>}</div>;
}
/** Valeur qui ne suit qu'une fois le geste fini : les images ne se refont pas à chaque cran d'une réglette. */
export function usePosee<T>(v: T, ms = 450): T { const [q, setQ] = useState(v), k = JSON.stringify(v); useEffect(() => { const t = setTimeout(() => setQ(v), ms); return () => clearTimeout(t); }, [k]); return q; }
