/** Gestes du personnage : ordre rangé par le joueur, dernier lancé, roue ouverte ou non. Sans dessin, pour que le jeu s'en serve aussi. */
import { CLES_DUO, GESTES_DUO, type CleDuo } from '@roader/content';
import { EMOTES, type Emote } from '@roader/protocol';

/** Ce que la roue propose : un geste seul, ou à deux avec la personne en face. */ export type Choix = Emote | CleDuo;
const TOUS: readonly Choix[] = [...EMOTES, ...CLES_DUO]; export const aDeux = (e: Choix): e is CleDuo => e in GESTES_DUO;

const NOMS: Record<string, string> = { salut: 'Saluer', recule: 'Guider', panne: 'Mimer la panne', danse: 'Danser', boire: 'Boire un coup', dormir: 'Faire une sieste' };
/** En attendant l'image. */
const ICONES: Record<string, 'salut' | 'guider' | 'panne' | 'danse' | 'boire' | 'dormir'> = { salut: 'salut', recule: 'guider', panne: 'panne', danse: 'danse', boire: 'boire', dormir: 'dormir' };
export const nomGeste = (e: string) => NOMS[e] ?? (GESTES_DUO as Record<string, { nom: string }>)[e]?.nom ?? e, iconeGeste = (e: string) => ICONES[e] ?? (e in GESTES_DUO ? 'duo' : 'salut');
export const PAR_PAGE = 8, SEUIL = 0.34;
/** `x`, `y` : où l'on vise, de -1 à 1 depuis le centre ; `doigt` : ouverte au toucher, elle attend qu'on choisisse. */
export interface RoueVue { ouverte: boolean; page: number; x: number; y: number; doigt: boolean; /** page « à deux », ouverte d'office face à quelqu'un */ deux: boolean; ordre: Choix[] }
const lu = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, ecrit = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* stockage refusé */ } };
const connu = (e: unknown): e is Choix => (TOUS as readonly unknown[]).includes(e);
const ranges = (): Choix[] => { let l: unknown = []; try { l = JSON.parse(lu('roader.gestes') ?? '[]'); } catch { /* ordre illisible */ } const o = [...new Set((Array.isArray(l) ? l : []).filter(connu))]; return [...o, ...TOUS.filter((e) => !o.includes(e))]; };
let vue: RoueVue = { ouverte: false, page: 0, x: 0, y: 0, doigt: false, deux: false, ordre: ranges() }, attente = 0; const subs = new Set<() => void>();
const poser = (p: Partial<RoueVue>) => { vue = { ...vue, ...p }; for (const f of subs) f(); };
/** Secteur visé, en partant du haut dans le sens des aiguilles d'une montre ; null tant qu'on reste au centre. */
export const secteur = (v: RoueVue) => { const n = parts(v); return Math.hypot(v.x, v.y) < SEUIL ? null : (Math.round(Math.atan2(v.x, -v.y) / (Math.PI * 2 / n)) + n) % n; };
/** Nombre de parts : à deux, une par geste, sans case vide ; seul, les huit places que la main connaît. */
export const parts = (v: RoueVue) => (v.deux ? Math.max(1, Math.min(PAR_PAGE, liste(v).length - v.page * PAR_PAGE)) : PAR_PAGE);
/** Gestes de la page ouverte : ceux que l'on fait seul, ou ceux que l'on fait avec la personne en face. */
export const liste = (v: RoueVue): Choix[] => v.ordre.filter((e) => aDeux(e) === v.deux);
const nb = (v: RoueVue, deux: boolean) => Math.max(1, Math.ceil(v.ordre.filter((e) => aDeux(e) === deux).length / PAR_PAGE));
/** Toutes les pages à la suite, celles « à deux » d'abord, seulement si quelqu'un est là. */
export const pages = (v: RoueVue): { deux: boolean; page: number }[] => [...(gestes.cible() ? Array.from({ length: nb(v, true) }, (_, page) => ({ deux: true, page })) : []), ...Array.from({ length: nb(v, false) }, (_, page) => ({ deux: false, page }))];
export const rang = (v: RoueVue) => Math.max(0, pages(v).findIndex((q) => q.deux === v.deux && q.page === v.page));
export const gestes = {
  get: () => vue, sub(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
  /** Branché par le jeu : envoie le geste, dit si l'on est assis (seul le salut reste alors possible), et prévient quand la roue prend la souris. */
  jouer: (_: Emote): void => {}, /** personne en face, tout près, à pied */ cible: (): { id: string; nom: string } | null => null, inviter: (_: CleDuo): void => {}, assis: (): boolean => false, prend: (_: boolean): void => {},
  permis: (e: Choix) => aDeux(e) ? !!gestes.cible() : e === 'salut' || !gestes.assis(),
  /** Pourquoi il est refusé, ou avec qui il se fera. */ detail: (e: Choix) => { if (!aDeux(e)) return gestes.permis(e) ? nomGeste(e) : 'À pied seulement'; const c = gestes.cible(); return c ? `${nomGeste(e).replace(/ à deux$/, '')} avec ${c.nom}` : gestes.assis() ? 'À pied seulement' : 'Approchez-vous de quelqu’un'; },
  /** Appui bref : le dernier geste repart. Touche tenue : la roue s'ouvre. */
  appui() { clearTimeout(attente); attente = window.setTimeout(() => { attente = 0; gestes.ouvrir(false); }, 190); },
  relache() {
    if (attente) { clearTimeout(attente); attente = 0; const d = lu('roader.geste'), e: Choix = connu(d) && !aDeux(d) ? d : 'salut'; gestes.lancer(gestes.permis(e) ? e : 'salut'); return; }
    if (!vue.ouverte || vue.doigt) return; const i = secteur(vue), e = i === null ? undefined : liste(vue)[vue.page * PAR_PAGE + i]; gestes.fermer(); if (e && gestes.permis(e)) gestes.lancer(e);
  },
  lancer(e: Choix) { gestes.fermer(); if (aDeux(e)) { gestes.inviter(e); return; } ecrit('roader.geste', e); gestes.jouer(e); },
  ouvrir(doigt: boolean) { poser({ ouverte: true, doigt, x: 0, y: 0, page: 0, deux: !!gestes.cible() }); gestes.prend(!doigt); },
  fermer() { clearTimeout(attente); attente = 0; if (!vue.ouverte) return; poser({ ouverte: false }); gestes.prend(false); },
  /** La souris pousse le repère, comme un manche qui ne reviendrait pas seul. */
  glisse(dx: number, dy: number) { let x = vue.x + dx / 105, y = vue.y + dy / 105; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } poser({ x, y }); },
  manche(x: number, y: number) { if (Math.hypot(x, y) > 0.45) poser({ x, y }); else if (vue.x || vue.y) poser({ x: 0, y: 0 }); },
  tourner(d: number) { const l = pages(vue); poser(l[(rang(vue) + Math.sign(d) + l.length) % l.length]!); }, aller(i: number) { const q = pages(vue)[i]; if (q) poser(q); },
  /** La personne s'est éloignée, roue ouverte : la page « à deux » n'a plus lieu d'être. */ verifier() { if (vue.ouverte && vue.deux && !gestes.cible()) poser({ deux: false, page: 0 }); },
  /** Échange deux places : la roue garde ses gestes préférés là où la main les trouve. */
  echanger(a: Choix, b: Choix) { const o = [...vue.ordre], i = o.indexOf(a), j = o.indexOf(b); if (i < 0 || j < 0) return; o[i] = b; o[j] = a; ecrit('roader.gestes', JSON.stringify(o)); poser({ ordre: o }); },
};
