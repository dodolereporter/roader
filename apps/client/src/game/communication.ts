/**
 * Se parler, côté joueur : liaison avec le serveur, touches maintenues, voix, bulles près des têtes, poste de CB et téléphone dans le monde.
 * L'interface lit `com` et ne se redessine qu'à chaque changement ; ce qui bouge à chaque image est placé ici, sans passer par React.
 */
import { enRoute } from './relance.ts';
import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import type { Room } from '@colyseus/sdk';
import { isCar, type ItemEnt, type ModuleEnt, type Pose, type Vec3 } from '@roader/content';
import { CANAL_DEPART, CANAUX, lireTrame, PORTEE_NUMERO, trameMontante, VOIX, type CanalVoix, type ComAnnonce, type ComDemande, type ComReponse, type Ev, type EtatTelephone, type GroupeRoute, type InvitationRoute, type Message, type PosteCb } from '@roader/protocol';
import { toWorld } from '@roader/physics';
import type { Pick } from '../render/api.ts';
import type { EntityViewPlus } from '../render/entities/index.ts';
import { PosteVue } from '../render/entities/cb.ts';
import { Telephone3d } from '../render/entities/telephone3d.ts';
import { Voix, type Micro, type Parleur } from '../audio/voix.ts';
import { duTelephone } from '../ui/proches.ts';
import { guiderVers } from '../ui/suivi.ts';
import { settings, ui, type Panel } from '../ui/store.ts';
import type { Choice } from './interact.ts';

export interface Bulle { id: number; de: string; texte: string }
export interface Cliche { n: number; url: string; blob: Blob }
export interface Invite { cle: string; de: string; nom: string; propose: string; fin: number }
/** repère de la bulle d'invitation parmi les bulles */ export const BULLE_INVITE = -1;
export interface EtatCom {
  /** liaison établie et téléphone reçu */ pret: boolean; barres: number; tel: EtatTelephone; postes: Record<string, PosteCb>; bulles: Bulle[]; /** geste à deux proposé par quelqu'un, montré près de sa tête ; `fin` : horloge de l'écran */ invite: Invite | null; demandes: { de: string; nom: string; fin: number }[]; /** groupe de route ; absent : pas encore reçu */ route?: GroupeRoute | null; invitesRoute: InvitationRoute[];
  /** ce que le micro local envoie */ parle: CanalVoix | null; micro: Micro; micOuvert: boolean; volume: number; /** voix entendues en ce moment */ voix: { id: string; canal: CanalVoix; force: number }[]; /** personnes entendues ou lues récemment, la dernière d'abord */ entendus: { id: string; moyen: 'voix' | 'cb'; quand: number }[]; refus: string;
  notif: { id: string; conv: string; de: string; texte: string } | null; /** saisie d'un mot à voix haute */ ecrire: boolean; album: Cliche[]; /** photo jointe au message en cours */ joint: Cliche | null; /** le viseur est sorti pour une conversation */ pourConv: string | null; /** écran du téléphone */ vue: Vue;
}
export type Vue = { e: 'messages' } | { e: 'contacts' } | { e: 'route' } | { e: 'conv'; id: string } | { e: 'infos'; id: string } | { e: 'personne'; id: string; retour: Vue } | { e: 'photo'; id: string; retour: Vue };
const VIDE: EtatTelephone = { numero: '', contacts: [], conversations: [], messages: [], coupes: [], bloques: [] };
const REGLAGES = 'roader.voix', lus = (() => { try { return JSON.parse(localStorage.getItem(REGLAGES) ?? '{}') as { volume?: number }; } catch { return {}; } })();
let etat: EtatCom = { pret: false, barres: 0, tel: VIDE, postes: {}, bulles: [], invite: null, demandes: [], invitesRoute: [], parle: null, micro: 'repos', micOuvert: false, volume: lus.volume ?? 1, voix: [], entendus: [], refus: '', notif: null, ecrire: false, album: [], joint: null, pourConv: null, vue: { e: 'messages' } };
const abonnes = new Set<() => void>();
export const com = { get: () => etat, set(p: Partial<EtatCom>) { etat = { ...etat, ...p }; for (const f of abonnes) f(); }, sub(f: () => void) { abonnes.add(f); return () => { abonnes.delete(f); }; } };
export const posteDe = (module: string | null | undefined, postes = etat.postes): PosteCb | null => module ? postes[module] ?? { module, allume: true, canal: CANAL_DEPART, volume: 0.7, antenne: false } : null;
export const nonLus = (s: EtatCom) => { let n = 0; for (const c of s.tel.conversations) if (s.tel.messages.some((m) => m.conv === c.id && m.le > c.lu && m.de !== moiId)) n++; return n; };
let moiId = ''; export const moi = () => moiId;

/** Ce que le jeu prête à ce module. */
export interface Hote {
  me(): string; seat(): { module: string; seat: number } | null; bord(): string | null; eye(): Vec3; forward(): Vec3; ents(): EntityViewPlus; camera: FreeCamera; modules(): Map<string, ModuleEnt>; pose(id: string): Pose | null; bloque(on: boolean): void; open(p: Panel): void; resume(): void; token(): string | undefined; /** paroi du décor entre deux points */ mur(a: Vec3, b: Vec3): boolean; son(nom: 'refus' | 'attelage' | 'radio-ondes'): void; held(): ItemEnt | null; exposition(): number; assis(id: string): boolean;
}
/** Commandes offertes à l'interface. */
export interface CommandesCom {
  demander(c: ComDemande): Promise<ComReponse>; parler(canal: CanalVoix | null): void; micOuvert(on: boolean): void; volume(v: number): void; cb(p: Partial<Pick3>): void; dire(texte: string): Promise<boolean>; ecrire(on: boolean): void; voir(v: Vue): void; ecran(e: HTMLElement | null): void; bulle(id: number, e: HTMLElement | null): void; image(id: string): Promise<string | null>; envoyer(conv: string, texte: string, lieu?: boolean): Promise<boolean>; photographier(conv: string): void; joindre(c: Cliche | null): void; telephone(v?: Vue): void;
}
type Pick3 = { allume: boolean; canal: number; volume: number };
let commandes: CommandesCom | null = null; export const agirCom = () => commandes!;

/** Regarde-t-on cette personne ? `t` : sa tête. Plus près du centre, meilleure note ; null au-delà de trois mètres ou à côté d'elle. */
export function regarde(e: Vec3, f: Vec3, t: Vec3): { note: number; d: number } | null {
  let mieux: { note: number; d: number } | null = null; for (const bas of [0, 0.2, 0.4, 0.6]) { const d: Vec3 = [t[0] - e[0], t[1] - bas - e[1], t[2] - e[2]], l = Math.hypot(...d), a = d[0] * f[0] + d[1] * f[1] + d[2] * f[2]; if (l > PORTEE_NUMERO - 1 || a <= 0) continue; const cote = Math.sqrt(Math.max(0, l * l - a * a)), k = a / (l || 1); if (k < 0.93 && cote > 0.24) continue; if (!mieux || k > mieux.note) mieux = { note: Math.max(k, 0.01), d: l }; } return mieux;
}
export class Communication implements CommandesCom {
  private room: Room | null = null; private n = 0; private attente = new Map<number, (r: ComReponse) => void>(); private vx: Voix; private poste: PosteVue | null = null; private tel3d: Telephone3d | null = null; private bulleN = 0; private els = new Map<number, HTMLElement>(); private el: HTMLElement | null = null; private rect: { x: number; y: number; w: number; h: number } | null = null; private mesure = 0; private images = new Map<string, Promise<string | null>>(); private sortis = new Set<string>(); private touche: string | null = null; private murs = new Map<string, { t: number; v: number }>(); private lent = 0; private envoi = 0; private avant: Panel = null; private clicheN = 0; private derniers = new Map<string, number>();
  constructor(private h: Hote) {
    commandes = this; this.vx = new Voix((canal, codec, n, son, fin) => { this.room?.sendBytes('voix', trameMontante(canal, codec, n, son, fin)); }, (t) => ui.toast(t), () => this.publierVoix()); this.vx.volume = etat.volume;
    window.addEventListener('keydown', (e) => this.bas(e)); window.addEventListener('keyup', (e) => { if (e.code === this.touche) this.lacher(); }); window.addEventListener('blur', () => this.lacher()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.lacher(); }); window.addEventListener('resize', () => { this.mesure = performance.now() + 500; });
    ui.sub(() => this.suivre());
  }
  // -------------------------------------------------------------- liaison
  brancher(room: Room) {
    this.room = room; com.set({ pret: false }); for (const f of this.attente.values()) f({ n: 0, ok: false, why: 'Connexion interrompue' }); this.attente.clear();
    room.onMessage('comres', (r: ComReponse) => { this.attente.get(r.n)?.(r); this.attente.delete(r.n); }); room.onMessage('com', (m: ComAnnonce) => { if (this.room === room) this.annonce(m); }); room.onMessage('voix', (t: Uint8Array) => { const q = lireTrame(t); if (q && this.room === room) { this.entendu(q.de, q.canal === VOIX.cb ? 'cb' : 'voix'); this.vx.recevoir(q); } });
    room.onMessage('hello', () => { if (this.room === room) { moiId = this.h.me(); void this.demander({ k: 'bonjour' }); if (ui.get().panel === 'telephone') void this.demander({ k: 'sortir', on: true }); } }); room.onLeave(() => { if (this.room === room) { this.room = null; com.set({ pret: false }); } });
  }
  demander(c: ComDemande): Promise<ComReponse> { const n = ++this.n, r = this.room; if (!r) return Promise.resolve({ n, ok: false, why: 'Hors connexion' }); return new Promise((ok) => { const t = setTimeout(() => { this.attente.delete(n); ok({ n, ok: false, why: 'Le serveur n’a pas répondu' }); }, 7000); this.attente.set(n, (q) => { clearTimeout(t); ok(q); }); r.send('com', { n, c }); }); }
  private annonce(m: ComAnnonce) {
    const s = etat, t = s.tel; moiId = this.h.me();
    switch (m.k) {
      case 'tel': this.sortis = new Set(m.sortis); com.set({ pret: true, tel: m.tel, barres: m.barres, postes: Object.fromEntries(m.postes.map((p) => [p.module, p])) }); break;
      case 'gens': com.set({ tel: { ...t, contacts: m.contacts, coupes: m.coupes, bloques: m.bloques, partage: m.partage }, demandes: s.demandes.filter((d) => !m.contacts.some((c) => c.id === d.de)) }); break;
      case 'conv': com.set({ tel: { ...t, conversations: [...t.conversations.filter((c) => c.id !== m.conv.id), m.conv] } }); break;
      case 'conv-fin': com.set({ tel: { ...t, conversations: t.conversations.filter((c) => c.id !== m.id), messages: t.messages.filter((q) => q.conv !== m.id) }, ...('id' in s.vue && s.vue.id === m.id ? { vue: { e: 'messages' } } : {}) }); break;
      case 'message': this.message(m.m, m.neuf); break;
      case 'barres': com.set({ barres: m.barres }); break;
      case 'dit': this.entendu(m.de, 'voix'); this.dit(m.de, m.texte); break;
      case 'cb': com.set({ postes: { ...s.postes, [m.poste.module]: m.poste } }); break;
      case 'cb-refus': if (etat.parle === VOIX.cb || this.touche) { this.vx.occupe(); com.set({ refus: m.why }); setTimeout(() => com.set({ refus: '' }), 2200); } break;
      case 'demande': com.set({ demandes: [...s.demandes.filter((d) => d.de !== m.de), { de: m.de, nom: m.nom, fin: Date.now() + 58_000 }] }); this.vx.bourdonner(); break;
      case 'route': {
        // une nouveauté se dit une fois, pas ce qu'on savait déjà en revenant
        const su = s.route !== undefined, T = m.groupe?.trajet, V = s.route?.trajet; com.set({ route: m.groupe, invitesRoute: m.invitations }); if (!su) break; /* l'écran ouvert le montre déjà */ const lu = ui.get().panel === 'telephone' && s.vue.e === 'route', n = m.invitations.find((i) => !s.invitesRoute.some((k) => k.de === i.de)); if (n) this.vx.bourdonner(); if (n && !lu) { ui.toast(`${n.nom} vous invite à rouler ensemble`, { nom: 'Voir', faire: () => this.telephone({ e: 'route' }) }); }
        if (!lu && T && T.par !== moiId && (!V || V.p[0] !== T.p[0] || V.p[1] !== T.p[1])) ui.toast(`${nomDe(T.par)} propose : ${T.nom}`, { nom: 'Y aller', faire: () => guiderVers(T.nom, T.p) }); break;
      }
      case 'sorti': if (m.on) this.sortis.add(m.id); else this.sortis.delete(m.id); break;
    }
  }
  private message(m: Message, neuf: boolean) {
    const t = etat.tel, messages = [...t.messages.filter((q) => q.id !== m.id), m].sort((a, b) => a.le - b.le), regarde = ui.get().panel === 'telephone' && etat.vue.e === 'conv' && etat.vue.id === m.conv, conversations = t.conversations.map((c) => c.id === m.conv ? { ...c, maj: Math.max(c.maj, m.le), lu: regarde || m.de === moiId ? Math.max(c.lu, m.le) : c.lu } : c);
    com.set({ tel: { ...t, messages, conversations } }); if (!neuf) return; if (regarde) { void this.demander({ k: 'lu', conv: m.conv }); return; }
    this.vx.bourdonner(); if (ui.get().panel === 'telephone') return; const id = m.id; com.set({ notif: { id, conv: m.conv, de: nomDe(m.de), texte: m.texte || (m.photo ? 'Une photo' : 'Une position') } }); setTimeout(() => { if (etat.notif?.id === id) com.set({ notif: null }); }, 7000);
  }
  private entendu(id: string, moyen: 'voix' | 'cb') { const t = Date.now(); if (t - (this.derniers.get(id) ?? 0) < 4000 && etat.entendus[0]?.id === id) return; this.derniers.set(id, t); com.set({ entendus: [{ id, moyen, quand: t }, ...etat.entendus.filter((e) => e.id !== id)].slice(0, 12) }); }
  /** Message radio tout fait : par la CB il s'affiche en avis, de vive voix il sort de la bouche. Vrai s'il est déjà montré. */
  radio(e: Extract<Ev, { k: 'radio' }>): boolean { if (e.from !== this.h.me()) this.entendu(e.from, e.voie === 'cb' ? 'cb' : 'voix'); if (e.canal && e.from !== this.h.me()) { this.appel(e.from, e.canal, e.p); return true; } if (e.voie !== 'voix') return false; if (e.from === this.h.me()) return false; this.dit(e.from, e.text); return true; }

  /** Appel général : d'où il vient à peu près, et de quoi se caler sur son canal. */
  private appel(de: string, canal: number, p?: Vec3) {
    const e = this.h.eye(), dx = (p ?? e)[0] - e[0], dz = (p ?? e)[2] - e[2], d = Math.hypot(dx, dz), ou = ['au nord', 'au nord-est', 'à l’est', 'au sud-est', 'au sud', 'au sud-ouest', 'à l’ouest', 'au nord-ouest'][(Math.round(Math.atan2(dx, dz) / (Math.PI / 4)) + 8) % 8], loin = d < 1000 ? `${Math.max(1, Math.round(d / 100)) * 100} m` : `${(d / 1000).toFixed(1).replace('.', ',')} km`, mien = posteDe(this.auPoste());
    this.h.son('radio-ondes'); ui.toast(`${nomDe(de)} appelle à la CB${p ? `, à ${loin} ${ou}` : ''} : « Quelqu’un dans le coin ? » Canal ${canal}`, mien && mien.canal !== canal ? { nom: `Passer au canal ${canal}`, faire: () => this.cb({ canal }) } : undefined);
  }

  // -------------------------------------------------------------- touches
  private libre() { const p = ui.get().panel; return this.room && ui.get().status === 'jeu' && !etat.ecrire && !ui.get().viseur && (p === null || p === 'radio' || p === 'personnes'); }
  private bas(e: KeyboardEvent) {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement | null)?.closest?.('input,textarea,select,[contenteditable]') || !this.libre()) return; const k = settings.keys, p = ui.get().panel;
    if (e.code === k.parler) { this.touche = e.code; this.parler(VOIX.proche); } else if (e.code === k.micro) { if (!this.auPoste()) ui.toast('La CB est dans les véhicules'); else { this.touche = e.code; this.parler(VOIX.cb); } }
    else if (e.code === k.ecrire && !p) { e.preventDefault(); this.ecrire(true); } else if (e.code === k.telephone && !p) { e.preventDefault(); this.telephone(); }
  }
  /** Bouton de la manette tenu, puis relâché. */
  tenirCb(on: boolean) { if (!on) this.lacher(); else if (this.libre() && this.auPoste()) this.parler(VOIX.cb); }
  private lacher() { this.touche = null; if (etat.parle !== null || this.vx.micro === 'attente') this.parler(null); }
  /** Véhicule où l'on est assis, s'il porte un poste. */
  auPoste(): string | null { const s = this.h.seat(), m = s && this.h.modules().get(s.module); return m && isCar(m.spec.kind) ? m.id : null; }
  parler(canal: CanalVoix | null) { if (canal === VOIX.cb) { const p = posteDe(this.auPoste()); if (!p) return; if (!p.allume) { ui.toast('La CB est éteinte'); return; } } void this.vx.parler(canal); }
  micOuvert(on: boolean) { void this.vx.micOuvert(on); }
  volume(v: number) { this.vx.volume = v; com.set({ volume: v }); try { localStorage.setItem(REGLAGES, JSON.stringify({ volume: v })); } catch { /* le temps de la partie */ } }
  private publierVoix() { com.set({ parle: this.vx.enParole, micro: this.vx.micro, micOuvert: this.vx.ouvert, voix: this.vx.parleurs() }); }
  /** Réglage du poste : visible tout de suite, envoyé au plus sept fois par seconde. */
  cb(p: Partial<Pick3>) { const m = this.auPoste(); if (!m) return; const n = { ...posteDe(m)!, ...p }; com.set({ postes: { ...etat.postes, [m]: n } }); clearTimeout(this.envoi); this.envoi = window.setTimeout(() => { const q = posteDe(m)!; void this.demander({ k: 'cb', allume: q.allume, canal: q.canal, volume: q.volume }).then((r) => { if (!r.ok) ui.toast(r.why!); }); }, 150); }
  tourner(d: number) { const p = posteDe(this.auPoste()); if (p?.allume) this.cb({ canal: (p.canal - 1 + Math.sign(d) + CANAUX) % CANAUX + 1 }); }

  // -------------------------------------------------------------- dire un mot
  ecrire(on: boolean) { if (on === etat.ecrire) return; com.set({ ecrire: on }); this.h.bloque(on); if (!on) this.h.resume(); }
  async dire(texte: string) { const r = await this.demander({ k: 'dire', texte }); if (!r.ok) ui.toast(r.why!); else this.dit(this.h.me(), texte); return r.ok; }
  private dit(de: string, texte: string) { const id = ++this.bulleN; com.set({ bulles: [...etat.bulles.filter((b) => b.de !== de), { id, de, texte }].slice(-6) }); setTimeout(() => com.set({ bulles: etat.bulles.filter((b) => b.id !== id) }), 4500 + texte.length * 45); }
  /** Geste à deux proposé, ou null dès qu'il ne l'est plus. */ inviter(i: Invite | null) { if (i?.cle !== etat.invite?.cle) com.set({ invite: i }); }
  bulle(id: number, e: HTMLElement | null) { if (e) this.els.set(id, e); else this.els.delete(id); }

  // -------------------------------------------------------------- téléphone
  telephone(v?: Vue) { const n = etat.notif; com.set({ vue: v ?? (n ? { e: 'conv', id: n.conv } : etat.vue), notif: null }); this.h.open('telephone'); }
  voir(v: Vue) { com.set({ vue: v }); }
  ecran(e: HTMLElement | null) { this.el = e; this.mesure = performance.now() + 900; if (!e) this.rect = null; }
  /** Le téléphone suit la planche ouverte, et revient de lui-même quand le viseur se referme. */
  private suivre() {
    const s = ui.get(); if (s.panel !== this.avant) { const etait = this.avant === 'telephone', est = s.panel === 'telephone'; this.avant = s.panel; if (etait !== est) void this.demander({ k: 'sortir', on: est }); if (s.panel && s.panel !== 'radio' && s.panel !== 'personnes') this.lacher(); }
    if (etat.pourConv && !s.viseur && !s.panel) { const conv = etat.pourConv; com.set({ pourConv: null }); queueMicrotask(() => this.telephone({ e: 'conv', id: conv })); }
  }
  photographier(conv: string) { this.h.resume(); com.set({ joint: null }); ui.set({ viseur: true }); com.set({ pourConv: conv }); }
  joindre(c: Cliche | null) { com.set({ joint: c }); }
  /** Toute photo prise reste sous la main jusqu'à la fin de la partie. Vrai si elle était destinée à un message. */
  async cliche(blob: Blob): Promise<boolean> {
    const i = await createImageBitmap(blob), k = Math.min(1, 960 / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = Math.max(64, Math.round(i.width * k)); c.height = Math.max(64, Math.round(i.height * k)); const g = c.getContext('2d', { alpha: false })!; g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, c.width, c.height); i.close();
    let petit: Blob | null = null; for (const q of [0.74, 0.55, 0.35]) { petit = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', q)); if (petit && petit.size < 280_000) break; } if (!petit) return false; const n: Cliche = { n: ++this.clicheN, url: URL.createObjectURL(petit), blob: petit }, album = [n, ...etat.album]; for (const v of album.splice(8)) if (v !== etat.joint) URL.revokeObjectURL(v.url);
    const voulu = !!etat.pourConv; com.set({ album, ...(voulu ? { joint: n } : {}) }); if (voulu) setTimeout(() => ui.set({ viseur: false }), 650); return voulu;
  }
  async envoyer(conv: string, texte: string, lieu = false) {
    const j = etat.joint; let photo: string | undefined;
    if (j && !lieu) { const r = await enRoute(fetch('/api/photo', { method: 'POST', headers: { 'content-type': 'image/jpeg', authorization: `Bearer ${this.h.token()}` }, body: j.blob }).then(async (q) => ({ ok: q.ok, c: await q.json() as { id?: string; erreur?: string } }), () => ({ ok: false, c: { erreur: 'La photo n’est pas partie. Réessayez' } as { id?: string; erreur?: string } }))); if (!r.ok || !r.c.id) { ui.toast(r.c.erreur ?? 'La photo n’est pas partie'); return false; } photo = r.c.id; this.images.set(photo, Promise.resolve(j.url)); }
    const r = await this.demander({ k: 'ecrire', conv, texte, ...(photo ? { photo } : {}), ...(lieu ? { lieu } : {}) }); if (!r.ok) ui.toast(r.why!); else if (photo) com.set({ joint: null }); return r.ok;
  }
  image(id: string) { let p = this.images.get(id); if (!p) { p = fetch(`/api/photo/${id}`, { headers: { authorization: `Bearer ${this.h.token()}` } }).then(async (r) => r.ok ? URL.createObjectURL(await r.blob()) : null, () => { this.images.delete(id); return null; }); this.images.set(id, p); if (this.images.size > 80) { const [k, v] = this.images.entries().next().value!; this.images.delete(k); void v.then((u) => { if (u && !etat.album.some((a) => a.url === u)) URL.revokeObjectURL(u); }); } } return p; }

  // -------------------------------------------------------------- dans le monde
  /** Complète ce que le regard propose : poste de CB, antenne, numéros échangés. */
  proposer(c: Choice, pick: Pick | null, roule: boolean, molette: number, /** distance de ce que l'on vise */ loin = Infinity) {
    const d = etat.demandes[0], held = this.h.held(), quoi = pick?.t === 'lieu' ? pick.what : ''; if (d && d.fin < Date.now()) com.set({ demandes: etat.demandes.slice(1) });
    if (d && !roule) { const rep = (oui: boolean) => { com.set({ demandes: etat.demandes.filter((q) => q !== d) }); void this.demander({ k: 'numero-reponse', de: d.de, oui }).then((r) => ui.toast(r.ok ? oui ? `${d.nom} est dans vos contacts` : 'Numéro gardé pour vous' : r.why!)); }; c.primary = { label: `Échanger vos numéros avec ${d.nom}`, run: () => rep(true) }; c.secondary = { label: 'Non merci', run: () => rep(false) }; delete c.info; return; }
    if (quoi === 'cb' && this.auPoste()) { const p = posteDe(this.auPoste())!; if (molette) this.tourner(molette); c.primary = p.allume ? { label: `Régler la CB, canal ${p.canal}`, run: () => this.h.open('radio') } : { label: 'Allumer la CB', run: () => { this.h.son('attelage'); this.cb({ allume: true }); } }; c.secondary = p.allume ? { label: 'Éteindre la CB', run: () => { this.h.son('attelage'); this.cb({ allume: false }); } } : null; c.pick = pick; return; }
    if (quoi.startsWith('antenne:')) { const id = quoi.slice(8), m = this.h.modules().get(id); c.primary = null; c.secondary = null; delete c.info; if (m?.owner === this.h.me() && !this.h.seat() && !held) c.primary = { label: 'Démonter l’antenne', run: () => this.antenne(id, false) }; else c.info = 'Antenne de CB'; return; }
    if (held?.def === 'antenne' && !this.h.seat()) { const id = pick && 'module' in pick ? pick.module : null, m = id ? this.h.modules().get(id) : null; if (m && isCar(m.spec.kind) && m.owner === this.h.me() && !posteDe(id)!.antenne) { c.secondary = c.primary; c.primary = { label: `Fixer l’antenne sur ${m.name}`, run: () => this.antenne(id!, true) }; delete c.info; } return; }
    if (held || roule || !etat.pret || c.primary && c.secondary) return; const vu = this.enFace(); if (!vu || c.primary && vu.d > loin) return; const q = vu.id, connu = etat.tel.contacts.some((k) => k.id === q);
    const o: NonNullable<Choice['primary']> = connu ? { label: `Écrire à ${nomDe(q)}`, run: () => { void this.ecrireA(q); } } : { label: `Échanger vos numéros avec ${nomDe(q)}`, run: () => { void this.demander({ k: 'numero', a: q }).then((r) => ui.toast(r.ok ? 'Demande envoyée' : r.why!)); } }; if (c.primary) { c.secondary = o; return; } /* quelqu'un devant une porte : la porte garde sa touche */ c.primary = o; c.personne = { o, d: vu.d }; c.secondary ??= { label: 'Couper, bloquer, signaler', run: () => this.telephone({ e: 'personne', id: q, retour: { e: 'contacts' } }) }; c.pick = null;
  }
  async ecrireA(id: string) { const r = await this.demander({ k: 'ouvrir', avec: [id] }); if (r.ok) this.telephone({ e: 'conv', id: (r.data as { conv: string }).conv }); else ui.toast(r.why!); }
  private antenne(module: string, poser: boolean) { void this.demander({ k: 'antenne', module, poser }).then((r) => { if (r.ok) { this.h.son('attelage'); ui.toast(poser ? 'Antenne fixée : la CB porte plus loin' : 'Antenne démontée'); } else { this.h.son('refus'); ui.toast(r.why!); } }); }
  /** Personne en ligne à moins de trois mètres, que l'on regarde quelque part entre la taille et les cheveux : de tout près, son visage remplit l'écran et compte aussi. */
  enFace(): { id: string; d: number } | null { const e = this.h.eye(), f = this.h.forward(); let mieux: { id: string; d: number } | null = null, note = 0; for (const p of ui.get().players) { if (!p.pos || !p.online || etat.tel.bloques.some((b) => b.id === p.id)) continue; const t = this.tete(p.id); if (!t) continue; const k = regarde(e, f, t); if (k && k.note > note) { note = k.note; mieux = { id: p.id, d: k.d }; } } return mieux; }
  /** Tête de quelqu'un, telle qu'on la voit. */
  private tete(id: string): Vec3 | null { const p = ui.get().players.find((q) => q.id === id); return p?.pos ? [p.pos[0], p.pos[1] + (this.h.assis(id) ? 0.72 : 1.72), p.pos[2]] : null; }
  private parleur(id: string): Parleur {
    const p = this.tete(id); if (!p) return { p: null, etouffe: 0 }; const t = performance.now(); let m = this.murs.get(id);
    if (!m || t - m.t > 250) { const moi = this.boite(this.h.eye()), lui = this.boite(p); m = { t, v: moi !== lui || this.h.mur(this.h.eye(), p) ? 1 : 0 }; this.murs.set(id, m); if (this.murs.size > 40) this.murs.clear(); } return { p, etouffe: m.v };
  }
  /** Véhicule fermé où se trouve un point, d'après sa taille. */
  private boite(p: Vec3): string | null { for (const [id, m] of this.h.modules()) { if (m.spec.kind === 'plateau') continue; const q = this.h.pose(id); if (!q || Math.abs(q.p[0] - p[0]) > 7 || Math.abs(q.p[2] - p[2]) > 7) continue; const c = toWorld(q, [0, 0, 0]), [x, y, z, w] = q.q, d = [p[0] - c[0], p[1] - c[1], p[2] - c[2]] as Vec3, l = toWorld({ p: [0, 0, 0], q: [-x, -y, -z, w] }, d); if (Math.abs(l[0]) < m.spec.wid / 2 && Math.abs(l[2]) < m.spec.len / 2 && l[1] > 0 && l[1] < m.spec.hei) return id; } return null; }
  sorti(id: string) { return this.sortis.has(id); }
  /** À chaque image. Sans parole, sans bulle et téléphone rangé, il ne reste que quelques comparaisons. */
  image3d(now: number) {
    const ents = this.h.ents(), ctx = ents.ctx, cam = this.h.camera, m = this.auPoste(); this.poste ??= new PosteVue(ctx); this.tel3d ??= new Telephone3d(ctx); this.poste.poser(m ? ents.vehicule(m) : null); const p = posteDe(m); if (p) this.vx.volumeCb = p.volume; /* le volume général baisse aussi les voix */ this.vx.volume = etat.volume * settings.volume; this.poste.afficher(p && { poste: p, recoit: etat.voix.some((v) => v.canal === VOIX.cb), emet: etat.parle === VOIX.cb }, this.h.exposition());
    if (now - this.lent > 400) { this.lent = now; const e = this.h.eye(), l: string[] = []; for (const q of Object.values(etat.postes)) if (q.antenne) { const o = this.h.pose(q.module); if (o && Math.hypot(o.p[0] - e[0], o.p[2] - e[2]) < 90) l.push(q.module); } this.poste.antennes(l, (id) => ents.vehicule(id)); this.tel3d.mains(this.sortis, (id) => ents.node(id)); }
    if (this.el && (now < this.mesure || !this.rect)) { const r = this.el.getBoundingClientRect(); this.rect = { x: r.left, y: r.top, w: r.width, h: r.height }; } this.tel3d.tenir(this.el ? this.rect : null, cam);
    if (this.vx.actif) this.vx.image(this.h.eye(), this.h.forward(), (id) => this.parleur(id)); if (this.els.size) this.bulles(cam);
  }
  private bulles(cam: FreeCamera) {
    const e = this.h.eye(), W = innerWidth, H = innerHeight, t = Math.tan(cam.fov / 2), v = cam.getViewMatrix().m;
    const inv = etat.invite; for (const b of inv ? [...etat.bulles, { id: BULLE_INVITE, de: inv.de }] : etat.bulles) {
      const el = this.els.get(b.id); if (!el) continue; if (b.de === moiId) { el.style.transform = `translate(-50%,-100%) translate(${W / 2}px,${H * 0.66}px)`; el.dataset.bord = 'moi'; continue; } const p = this.tete(b.de); if (!p) { el.style.opacity = '0'; continue; } el.style.opacity = '';
      const y0 = p[1] + 0.22, x = p[0] * v[0]! + y0 * v[4]! + p[2] * v[8]! + v[12]!, y = p[0] * v[1]! + y0 * v[5]! + p[2] * v[9]! + v[13]!, z = p[0] * v[2]! + y0 * v[6]! + p[2] * v[10]! + v[14]!; let sx = z > 0.1 ? W / 2 + x / z / t * H / 2 : x > 0 ? W * 2 : -W, sy = z > 0.1 ? H / 2 - y / z / t * H / 2 : H * 0.42; const m = Math.min(130, W * 0.3), hors = sx < m || sx > W - m; el.dataset.bord = hors ? sx < m ? 'gauche' : 'droite' : ''; sx = Math.max(m, Math.min(W - m, sx)); sy = Math.max(84, Math.min(H - 150, sy));
      if (b.id === BULLE_INVITE && H <= 520 && sy < 170) sx = Math.max(Math.min(sx, W - 460), Math.min(370, W / 2)); // téléphone couché : entre la consigne et les boutons du haut, jamais dessous
      el.style.transform = `translate(-50%,-100%) translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px) scale(${Math.max(0.78, Math.min(1, 1.12 - Math.hypot(p[0] - e[0], p[2] - e[2]) / 60)).toFixed(3)})`;
    }
  }
  /** Pour les essais. */
  debug() { return { ...this.vx.mesures, micro: this.vx.micro, parle: etat.parle, voix: etat.voix, pret: etat.pret, barres: etat.barres, poste: posteDe(this.auPoste()) }; }
}
duTelephone.est = (id) => etat.tel.contacts.some((c) => c.id === id) || !!etat.route?.membres.some((m) => m.id === id);
export const nomDe = (id: string) => { const s = ui.get(); if (id === moiId) return s.me?.name ?? 'Vous'; for (const c of etat.tel.contacts) if (c.id === id) return c.nom; for (const c of etat.tel.conversations) for (const m of c.membres) if (m.id === id) return m.nom; return s.players.find((p) => p.id === id)?.name ?? etat.tel.bloques.find((b) => b.id === id)?.nom ?? etat.tel.coupes.find((b) => b.id === id)?.nom ?? 'Un voyageur'; };
