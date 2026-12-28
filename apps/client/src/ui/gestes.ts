/** Gestes du personnage : ordre rangé par le joueur, dernier lancé, roue ouverte ou non. Sans dessin, pour que le jeu s'en serve aussi. */
import { EMOTES, type Emote } from '@roader/protocol';

const NOMS: Record<string, string> = { salut: 'Saluer', recule: 'Guider', panne: 'Mimer la panne', danse: 'Danser', boire: 'Boire un coup', dormir: 'Faire une sieste' };
/** En attendant l'image. */
const ICONES: Record<string, 'salut' | 'guider' | 'panne' | 'danse' | 'boire' | 'dormir'> = { salut: 'salut', recule: 'guider', panne: 'panne', danse: 'danse', boire: 'boire', dormir: 'dormir' };
export const nomGeste = (e: string) => NOMS[e] ?? e, iconeGeste = (e: string) => ICONES[e] ?? 'salut';
export const PAR_PAGE = 8, SEUIL = 0.34;
/** `x`, `y` : où l'on vise, de -1 à 1 depuis le centre ; `doigt` : ouverte au toucher, elle attend qu'on choisisse. */
export interface RoueVue { ouverte: boolean; page: number; x: number; y: number; doigt: boolean; ordre: Emote[] }
const lu = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, ecrit = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* stockage refusé */ } };
const connu = (e: unknown): e is Emote => (EMOTES as readonly unknown[]).includes(e);
const ranges = (): Emote[] => { let l: unknown = []; try { l = JSON.parse(lu('roader.gestes') ?? '[]'); } catch { /* ordre illisible */ } const o = [...new Set((Array.isArray(l) ? l : []).filter(connu))]; return [...o, ...EMOTES.filter((e) => !o.includes(e))]; };
let vue: RoueVue = { ouverte: false, page: 0, x: 0, y: 0, doigt: false, ordre: ranges() }, attente = 0; const subs = new Set<() => void>();
const poser = (p: Partial<RoueVue>) => { vue = { ...vue, ...p }; for (const f of subs) f(); };
/** Secteur visé, en partant du haut dans le sens des aiguilles d'une montre ; null tant qu'on reste au centre. */
export const secteur = (v: RoueVue) => (Math.hypot(v.x, v.y) < SEUIL ? null : (Math.round(Math.atan2(v.x, -v.y) / (Math.PI * 2 / PAR_PAGE)) + PAR_PAGE) % PAR_PAGE);
export const pages = (v: RoueVue) => Math.max(1, Math.ceil(v.ordre.length / PAR_PAGE));
export const gestes = {
  get: () => vue, sub(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
  /** Branché par le jeu : envoie le geste, dit si l'on est assis (seul le salut reste alors possible), et prévient quand la roue prend la souris. */
  jouer: (_: Emote): void => {}, assis: (): boolean => false, prend: (_: boolean): void => {},
  permis: (e: Emote) => e === 'salut' || !gestes.assis(),
  /** Appui bref : le dernier geste repart. Touche tenue : la roue s'ouvre. */
  appui() { clearTimeout(attente); attente = window.setTimeout(() => { attente = 0; gestes.ouvrir(false); }, 190); },
  relache() {
    if (attente) { clearTimeout(attente); attente = 0; const d = lu('roader.geste'), e = connu(d) ? d : 'salut'; gestes.lancer(gestes.permis(e) ? e : 'salut'); return; }
    if (!vue.ouverte || vue.doigt) return; const i = secteur(vue), e = i === null ? undefined : vue.ordre[vue.page * PAR_PAGE + i]; gestes.fermer(); if (e && gestes.permis(e)) gestes.lancer(e);
  },
  lancer(e: Emote) { ecrit('roader.geste', e); gestes.fermer(); gestes.jouer(e); },
  ouvrir(doigt: boolean) { poser({ ouverte: true, doigt, x: 0, y: 0, page: 0 }); gestes.prend(!doigt); },
  fermer() { clearTimeout(attente); attente = 0; if (!vue.ouverte) return; poser({ ouverte: false }); gestes.prend(false); },
  /** La souris pousse le repère, comme un manche qui ne reviendrait pas seul. */
  glisse(dx: number, dy: number) { let x = vue.x + dx / 105, y = vue.y + dy / 105; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } poser({ x, y }); },
  manche(x: number, y: number) { if (Math.hypot(x, y) > 0.45) poser({ x, y }); else if (vue.x || vue.y) poser({ x: 0, y: 0 }); },
  tourner(d: number) { const n = pages(vue); poser({ page: (vue.page + Math.sign(d) + n) % n }); },
  /** Échange deux places : la roue garde ses gestes préférés là où la main les trouve. */
  echanger(a: Emote, b: Emote) { const o = [...vue.ordre], i = o.indexOf(a), j = o.indexOf(b); if (i < 0 || j < 0) return; o[i] = b; o[j] = a; ecrit('roader.gestes', JSON.stringify(o)); poser({ ordre: o }); },
};
