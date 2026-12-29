/**
 * Se parler dans le monde. Le serveur décide seul de qui entend et de qui lit : distance, parois, canal, réseau, blocages.
 * La voix est relayée trame par trame, jamais gardée. Les écrits du téléphone vivent en mémoire et dans la base (db/migrations/010_communication.sql).
 */
import { randomInt } from 'node:crypto';
import { isBox, isCar, type Vec3 } from '@roader/content';
import { APPEL, APPEL_MS, CANAL_DEPART, CANAUX, CB_TENUE_MS, CONTACTS_MAX, DIRE_MAX, forceCb, GARDE, GROUPE_MAX, NOM_GROUPE_MAX, PARTAGE_DEFAUT, PARTAGES, porteeCb, PORTEE_CLOISON, PORTEE_DEUX_CLOISONS, PORTEE_NUMERO, PORTEE_VOIX, SMS_MAX, trameDescendante, VOIX, VOIX_FIN, VOIX_TRAME_MAX, CODEC, type ComAnnonce, type ComDemande, type ComReponse, type Conversation, type EtatTelephone, type LieuPartage, type Message, type PartagePosition, type PosteCb, type RadioLine, type RaisonSignalement } from '@roader/protocol';
import { FLATS } from '@roader/world';
import type { Requete } from './bd.ts';
import { nouvelId } from './etat.ts';
import type { PhotoSaine } from './jpeg.ts';
import type { Partie, Session } from './partie.ts';
import { barres } from './reseau.ts';
import { Routes } from './equipage.ts';
import { Refus, refuser, texte } from './valide.ts';

interface Tel { numero: string; contacts: Set<string>; coupes: Set<string>; bloques: Set<string>; /** qui voit ma position ; absent : PARTAGE_DEFAUT */ partage?: PartagePosition }
type DonneesTel = { contacts: string[]; coupes: string[]; bloques: string[]; partage?: PartagePosition };
const ecrit = (t: Tel): DonneesTel => ({ contacts: [...t.contacts], coupes: [...t.coupes], bloques: [...t.bloques], ...(t.partage && { partage: t.partage }) });
/** `vu` : la conversation est déjà apparue sur ce téléphone. */
interface Conv { id: string; nom: string; groupe: boolean; membres: Record<string, { depuis: number; vu: boolean; lu: number }>; maj: number; messages: Msg[] }
interface Msg { id: string; conv: string; de: string; le: number; texte: string; photo?: { id: string; w: number; h: number }; lieu?: LieuPartage; /** a trouvé du réseau */ parti: boolean; remis: string[]; /** ne leur arrivera jamais : blocage au moment de la remise */ perdu: string[] }
interface Photo { id: string; auteur: string; le: number; w: number; h: number; utile: boolean }
/** Téléphone d'une partie à la corbeille. */
export interface CopieCom { tel: DonneesTel & { numero: string } | null; convs: Conv[]; ailleurs: { j: string; l: (typeof LISTES)[number][] }[] }
const LISTES = ['contacts', 'coupes', 'bloques'] as const;
export interface Fil { json(k: 'com', m: ComAnnonce): void; json(k: 'comres', m: ComReponse): void; octets(t: Uint8Array): void }
interface Present { s: Session; fil: Fil; ouvert: boolean; barres: number; sorti: boolean; seaux: Map<string, { v: number; t: number }>; /** derniers mots reçus, pour un éventuel signalement ; perdus au départ */ entendus: { de: string; texte: string; le: number }[] }
interface Prise { module: string; canal: number; debut: number; dernier: number; coupe: boolean }

/** Seaux de débit : réserve, puis regain par seconde. */
const DEBITS = { demande: [30, 6], dire: [4, 0.5], ecrire: [8, 0.7], numero: [6, 0.1], route: [8, 0.2], signaler: [4, 0.01], photo: [8, 0.02], trames: [40, 55], octets: [16_000, 12_000] } as const;
const JOUR = 86_400_000, ATTENTE_MAX = 20, CONVS_MAX = 60, SILENCE_MS = 700, LISTE_MS = 200, SIGNALEMENT_JOURS = 180;
const LEGERES = new Set<ComDemande['k']>(['bonjour', 'dire', 'sortir', 'numero', 'lu', 'cb']);
const dist = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const site = (module: string) => 'cb:' + module;
const parPartie = new WeakMap<Partie, Communication>();
export const comDe = (p: Partie) => parPartie.get(p) ?? null;

export class Communication {
  tels = new Map<string, Tel>(); convs = new Map<string, Conv>(); photos = new Map<string, Photo>(); presents = new Map<string, Present>(); /** octets et trames relayés, pour les mesures */ relais = { trames: 0, octets: 0 };
  private parNumero = new Map<string, string>(); private de = new Map<string, Set<Conv>>(); private postes = new Map<string, { allume: boolean; canal: number; volume: number }>(); private antennes = new Map<string, string>();
  private prises = new Map<string, Prise>(); private listes = new Map<string, { t: number; l: { p: Present; canal: number; force: number }[] }>(); private demandes = new Map<string, number>(); private signalees = new Set<string>(); /** ceux pour qui quelque chose attend peut-être le réseau */ private attendus = new Set<string>();
  private sales = { tels: new Set<string>(), convs: new Set<string>(), messages: new Map<string, Msg>(), postes: new Set<string>(), messagesMorts: new Set<string>(), convsMortes: new Set<string>(), photosMortes: new Set<string>() }; private neufs: Requete[] = []; /** numéro du dernier effacement à attendre, 0 quand les fiches sont écrites */ private apresEtat = 0; private effacements = 0; private encours: Promise<void> | null = null; private purge = 0; /** parties à la corbeille : leurs photos attendent, sans que personne ne les voie */ readonly cachees = new Set<string>();
  readonly routes = new Routes(this);
  constructor(public p: Partie) { parPartie.set(p, this); }

  // -------------------------------------------------------------- lecture et sauvegarde
  async charger() {
    const bd = this.p.etat.bd; for (const r of await bd.lire<{ joueur: string }>('select joueur from corbeille')) this.cachees.add(r.joueur);
    for (const r of await bd.lire<{ joueur: string; numero: string; donnees: DonneesTel }>('select * from telephones')) { this.tels.set(r.joueur, { numero: r.numero, contacts: new Set(r.donnees.contacts), coupes: new Set(r.donnees.coupes), bloques: new Set(r.donnees.bloques), ...(PARTAGES.includes(r.donnees.partage!) && { partage: r.donnees.partage }) }); this.parNumero.set(r.numero, r.joueur); }
    for (const r of await bd.lire<{ id: string; maj: string | number; donnees: Pick<Conv, 'nom' | 'groupe' | 'membres'> }>('select * from conversations')) this.indexer({ id: r.id, maj: Number(r.maj), ...r.donnees, messages: [] });
    for (const r of await bd.lire<{ id: string; conversation: string; auteur: string; le: string | number; donnees: Omit<Msg, 'id' | 'conv' | 'de' | 'le'> }>('select * from messages order by le, id')) this.convs.get(r.conversation)?.messages.push({ ...r.donnees, id: r.id, conv: r.conversation, de: r.auteur, le: Number(r.le) });
    for (const r of await bd.lire<{ id: string; auteur: string; le: string | number; largeur: number; hauteur: number }>('select id, auteur, le, largeur, hauteur from photos')) this.photos.set(r.id, { id: r.id, auteur: r.auteur, le: Number(r.le), w: r.largeur, h: r.hauteur, utile: false });
    for (const c of this.convs.values()) for (const m of c.messages) { const f = m.photo && this.photos.get(m.photo.id); if (f) f.utile = true; }
    for (const r of await bd.lire<{ module: string; donnees: { allume: boolean; canal: number; volume: number } }>('select * from postes_cb')) this.postes.set(r.module, r.donnees);
    for (const r of await bd.lire<{ photo: string | null }>("select donnees->>'photo' as photo from signalements")) if (r.photo) this.signalees.add(r.photo);
    for (const i of this.p.etat.objets.values()) if (i.loc.at === 'installe' && i.loc.site.startsWith('cb:')) this.antennes.set(i.loc.site.slice(3), i.id);
    for (const id of this.de.keys()) this.attendus.add(id); this.purger();
  }
  private indexer(c: Conv) { this.convs.set(c.id, c); for (const m of Object.keys(c.membres)) this.convsDe(m).add(c); return c; }
  private convsDe(j: string) { let s = this.de.get(j); if (!s) this.de.set(j, s = new Set()); return s; }
  /** Écrit ce qui a changé, en une transaction. En cas d'échec, tout redevient à écrire. */
  async sauver(): Promise<void> {
    while (this.encours) await this.encours.catch(() => {});
    // les messages d'une partie effacée ne s'en vont qu'une fois leur copie écrite à la corbeille
    if (this.apresEtat) { const n = this.apresEtat; await this.p.etat.sauver(); if (this.apresEtat === n) this.apresEtat = 0; return this.sauver(); } // en cas de panne, personne ne passe devant
    const s = this.sales, lots: Requete[] = [], neufs = this.neufs, json = (t: string, cols: string, l: unknown[], suite: string) => { if (l.length) lots.push({ sql: `insert into ${t} select * from jsonb_to_recordset($1::text::jsonb) as t(${cols}) ${suite}`, params: [JSON.stringify(l)] }); }, oter = (t: string, l: Set<string>) => { if (l.size) lots.push({ sql: `delete from ${t} where id in (select jsonb_array_elements_text($1::text::jsonb))`, params: [JSON.stringify([...l])] }); };
    json('telephones', 'joueur text, numero text, donnees jsonb', [...s.tels].sort().map((id) => { const t = this.tels.get(id)!; return { joueur: id, numero: t.numero, donnees: ecrit(t) }; }), 'on conflict (joueur) do update set donnees = excluded.donnees, numero = excluded.numero');
    json('conversations', 'id text, maj bigint, donnees jsonb', [...s.convs].sort().flatMap((id) => { const c = this.convs.get(id); return c ? [{ id, maj: c.maj, donnees: { nom: c.nom, groupe: c.groupe, membres: c.membres } }] : []; }), 'on conflict (id) do update set maj = excluded.maj, donnees = excluded.donnees');
    json('messages', 'id text, conversation text, auteur text, le bigint, donnees jsonb', [...s.messages.values()].filter((m) => this.convs.has(m.conv) && !s.messagesMorts.has(m.id)).map(({ id, conv, de, le, ...donnees }) => ({ id, conversation: conv, auteur: de, le, donnees })), 'on conflict (id) do update set donnees = excluded.donnees');
    json('postes_cb', 'module text, donnees jsonb', [...s.postes].sort().map((module) => ({ module, donnees: this.postes.get(module) })), 'on conflict (module) do update set donnees = excluded.donnees');
    lots.push(...neufs); oter('messages', s.messagesMorts); oter('conversations', s.convsMortes); oter('photos', s.photosMortes);
    if (!lots.length) return; this.sales = { tels: new Set(), convs: new Set(), messages: new Map(), postes: new Set(), messagesMorts: new Set(), convsMortes: new Set(), photosMortes: new Set() }; this.neufs = [];
    this.encours = this.p.etat.bd.lot(lots);
    try { await this.encours; } catch (e) {
      for (const k of ['tels', 'convs', 'postes', 'messagesMorts', 'convsMortes', 'photosMortes'] as const) for (const v of s[k]) this.sales[k].add(v); for (const [k, m] of s.messages) if (!this.sales.messages.has(k)) this.sales.messages.set(k, m); this.neufs = [...neufs, ...this.neufs]; throw e;
    } finally { this.encours = null; }
  }
  /** Durées de conservation : voir GARDE. Une photo signalée reste le temps du signalement. */
  private purger() {
    const t = Date.now(); this.purge = t;
    for (const c of this.convs.values()) { const n = c.messages.length - GARDE.messagesParConversation, out = c.messages.filter((m, i) => i < n || t - m.le > GARDE.messagesJours * JOUR); if (out.length) { for (const m of out) this.sales.messagesMorts.add(m.id); c.messages = c.messages.filter((m) => !out.includes(m)); } }
    for (const f of this.photos.values()) if (t - f.le > (f.utile || this.cachees.has(f.auteur) ? GARDE.photosJours * JOUR : 3_600_000) && !this.signalees.has(f.id)) this.oterPhoto(f);
    this.neufs.push({ sql: 'delete from signalements where le < $1', params: [t - SIGNALEMENT_JOURS * JOUR] }); for (const [k, v] of this.demandes) if (v < t) this.demandes.delete(k);
  }
  private oterPhoto(f: Photo) { this.photos.delete(f.id); this.sales.photosMortes.add(f.id); }

  // -------------------------------------------------------------- présence
  arrivee(s: Session, fil: Fil) { this.presents.set(s.f.id, { s, fil, ouvert: false, barres: -1, sorti: false, seaux: new Map(), entendus: [] }); }
  depart(id: string, fil: Fil) { const q = this.presents.get(id); if (!q || q.fil !== fil) return; this.presents.delete(id); this.prises.delete(id); this.listes.clear(); if (q.sorti) this.tous({ k: 'sorti', id, on: false }); }
  /** S'est-on servi du téléphone : quelqu'un au carnet, bloqué, ou une conversation. */
  sert(id: string) { const t = this.tels.get(id); return !!t && (t.contacts.size + t.coupes.size + t.bloques.size > 0 || !!t.partage) || !!this.de.get(id)?.size; }
  /** Reste-t-il quoi que ce soit d'elle : numéro, conversation, message, photo ? */
  reste(id: string) { return this.tels.has(id) || !!this.de.get(id)?.size || [...this.convs.values()].some((c) => c.messages.some((m) => m.de === id)) || [...this.photos.values()].some((f) => f.auteur === id && !this.signalees.has(f.id)); }
  /** Ce qu'`effacer` va retirer. La conversation part entière : à deux, elle disparaît aussi chez l'autre. */
  copier(id: string): CopieCom {
    const t = this.tels.get(id); return structuredClone({ tel: t ? { numero: t.numero, ...ecrit(t) } : null, convs: [...this.convsDe(id)], ailleurs: [...this.tels].flatMap(([j, o]) => { const l = LISTES.filter((k) => o[k].has(id)); return l.length ? [{ j, l }] : []; }) });
  }
  /** Rend ce que `copier` a gardé. Se répète sans rien doubler. Tout ce qui attendait doit déjà être écrit. */
  rendre(id: string, c: CopieCom) {
    this.cachees.delete(id); const la = (k: string) => !this.p.etat.parti(k); c = structuredClone(c);
    if (c.tel) { const v = this.tels.get(id), libre = !this.parNumero.has(c.tel.numero), t = v ?? this.tel(id); if (!v && libre) { this.parNumero.delete(t.numero); t.numero = c.tel.numero; this.parNumero.set(t.numero, id); } for (const k of LISTES) for (const q of c.tel[k]) if (la(q)) t[k].add(q); if (c.tel.partage) t.partage = c.tel.partage; this.secret = null; this.sales.tels.add(id); }
    for (const { j, l } of c.ailleurs) { const o = this.tels.get(j); if (!o || !la(j)) continue; for (const k of l) o[k].add(id); this.secret = null; this.sales.tels.add(j); if (this.presents.has(j)) this.direGens(j); }
    for (const v of c.convs) {
      let q = this.convs.get(v.id); const neuve = !q; if (!q) { const membres = Object.fromEntries(Object.entries(v.membres).filter(([k]) => la(k))); if (Object.keys(membres).length < (v.groupe ? 1 : 2)) continue; q = this.indexer({ ...v, membres, messages: [] }); } else if (!q.membres[id] && v.membres[id]) { q.membres[id] = v.membres[id]; this.convsDe(id).add(q); }
      const vus = new Set(q.messages.map((m) => m.id)), plus = v.messages.filter((m) => !vus.has(m.id) && (neuve ? la(m.de) : m.de === id)); q.messages = [...q.messages, ...plus].sort((a, b) => a.le - b.le); this.sales.convs.add(q.id); for (const m of plus) this.sales.messages.set(m.id, m);
      for (const k of Object.keys(q.membres)) if (k !== id && q.membres[k]!.vu) { this.vers(k, { k: 'conv', conv: this.vueConv(q, k) }); for (const m of plus) if (this.lisible(m, q, k)) this.vers(k, { k: 'message', m: this.vueMessage(m, k), neuf: false }); }
    }
    this.attendus.add(id);
  }
  /** Fin des 30 jours : ses photos s'en vont pour de bon. */
  oublierPhotos(id: string) { this.cachees.delete(id); for (const f of [...this.photos.values()]) if (f.auteur === id && !this.signalees.has(f.id)) this.oterPhoto(f); }
  /** Partie effacée : numéro, contacts et messages écrits s'en vont, les photos aussi si rien n'attend à la corbeille. Un signalement garde sa durée propre. */
  effacer(id: string) {
    this.apresEtat = ++this.effacements; this.secret = null; this.routes.effacer(id); this.presents.delete(id); this.prises.delete(id); this.listes.clear(); this.attendus.delete(id); this.appels.delete(id); for (const k of this.demandes.keys()) if (k.split('|').includes(id)) this.demandes.delete(k);
    for (const c of [...this.convsDe(id)]) { for (const m of c.messages) if (m.de === id) this.sales.messagesMorts.add(m.id); c.messages = c.messages.filter((m) => m.de !== id); delete c.membres[id]; if (Object.keys(c.membres).length < (c.groupe ? 1 : 2)) { this.convs.delete(c.id); this.sales.convsMortes.add(c.id); for (const m of Object.keys(c.membres)) { this.convsDe(m).delete(c); this.vers(m, { k: 'conv-fin', id: c.id }); } } else { this.sales.convs.add(c.id); this.revoir(c); } } this.de.delete(id);
    for (const c of this.convs.values()) for (const m of c.messages) if (m.de === id) { this.sales.messagesMorts.add(m.id); c.messages = c.messages.filter((q) => q !== m); }
    if (!this.cachees.has(id)) this.oublierPhotos(id);
    const t = this.tels.get(id); if (t) { this.tels.delete(id); this.parNumero.delete(t.numero); this.sales.tels.delete(id); this.neufs.push({ sql: 'delete from telephones where joueur = $1', params: [id] }); }
    for (const [j, o] of this.tels) if ([o.contacts, o.coupes, o.bloques].map((q) => q.delete(id)).some(Boolean)) { this.sales.tels.add(j); if (this.presents.has(j)) this.direGens(j); }
  }
  private tel(id: string): Tel {
    let t = this.tels.get(id); if (t) return t; let numero = ''; do numero = String(randomInt(10_000_000, 100_000_000)); while (this.parNumero.has(numero));
    t = { numero, contacts: new Set(), coupes: new Set(), bloques: new Set() }; this.tels.set(id, t); this.parNumero.set(numero, id); this.sales.tels.add(id); return t;
  }
  nom(id: string) { return this.p.etat.joueurs.get(id)?.name ?? 'Un voyageur'; }
  private vers(id: string, m: ComAnnonce) { const q = this.presents.get(id); if (q?.ouvert) q.fil.json('com', m); }
  private tous(m: ComAnnonce) { for (const q of this.presents.values()) if (q.ouvert) q.fil.json('com', m); }
  private pos(q: Present) { return this.p.posMonde(q.s); }
  /** Prend dans un seau de débit ; faux s'il est vide. */
  private prend(q: Present, k: keyof typeof DEBITS, n = 1) { const [max, regain] = DEBITS[k], t = performance.now(), s = q.seaux.get(k) ?? { v: max, t }; s.v = Math.min(max, s.v + (t - s.t) / 1000 * regain); s.t = t; q.seaux.set(k, s); if (s.v < n) return false; s.v -= n; return true; }
  /** Un blocage vaut dans les deux sens : ni l'un ni l'autre ne se parle ni ne s'entend. */
  bloque(a: string, b: string) { return !!this.tels.get(a)?.bloques.has(b) || !!this.tels.get(b)?.bloques.has(a); }
  /** Quelqu'un cache-t-il sa place, ou bloque-t-il quelqu'un ? Sinon, rien à vérifier à chaque instantané. */
  private secret: boolean | null = null;
  discret() { if (this.secret === null) { this.secret = PARTAGE_DEFAUT !== 'tous'; for (const t of this.tels.values()) if ((t.partage ?? 'tous') !== 'tous' || t.bloques.size) { this.secret = true; break; } } return this.secret; }
  partage(id: string): PartagePosition { return this.tels.get(id)?.partage ?? PARTAGE_DEFAUT; }
  contact(de: string, qui: string) { return !!this.tels.get(de)?.contacts.has(qui); }
  private sourd(ecoute: string, parle: string) { return this.bloque(ecoute, parle) || !!this.tels.get(ecoute)?.coupes.has(parle); }

  // -------------------------------------------------------------- proximité
  /** Module fermé où se tient quelqu'un, ou null. Une porte ouverte laisse passer la voix. */
  private enclos(s: Session) { const id = s.siege?.module ?? s.walk.aboard, m = id ? this.p.etat.modules.get(id) : null; return m && (isCar(m.e.spec.kind) || isBox(m.e.spec.kind)) ? { id: m.e.id, ouvert: isBox(m.e.spec.kind) && m.e.state.door } : null; }
  portee(a: Session, b: Session) { const x = this.enclos(a), y = this.enclos(b); if (x?.id === y?.id) return PORTEE_VOIX; const n = (x && !x.ouvert ? 1 : 0) + (y && !y.ouvert ? 1 : 0); return n === 2 ? PORTEE_DEUX_CLOISONS : n ? PORTEE_CLOISON : PORTEE_VOIX; }
  private proches(q: Present) { const p = this.pos(q), out: Present[] = []; for (const o of this.presents.values()) if (o !== q && o.ouvert && !this.sourd(o.s.f.id, q.s.f.id)) { const w = this.pos(o); if (Math.abs(w[0] - p[0]) < PORTEE_VOIX && dist(p, w) < this.portee(q.s, o.s)) out.push(o); } return out; }
  private dire(q: Present, t: string) { const de = q.s.f.id; for (const o of this.proches(q)) { o.entendus.push({ de, texte: t, le: Date.now() }); if (o.entendus.length > 30) o.entendus.shift(); o.fil.json('com', { k: 'dit', de, texte: t }); } }

  // -------------------------------------------------------------- CB
  poste(module: string): PosteCb { return { module, ...(this.postes.get(module) ?? { allume: true, canal: CANAL_DEPART, volume: 0.7 }), antenne: this.antennes.has(module) }; }
  /** Poste à portée de main : celui du véhicule où l'on est assis. */
  posteDe(s: Session): PosteCb | null { const m = s.siege && this.p.etat.modules.get(s.siege.module); return m && isCar(m.e.spec.kind) ? this.poste(m.e.id) : null; }
  /** Qualité 0..1 entre deux véhicules, 0 si leurs canaux diffèrent ou si un poste est éteint. */
  liaison(a: PosteCb, b: PosteCb) {
    if (!a.allume || !b.allume || a.canal !== b.canal) return 0; const x = this.p.corps(a.module), y = this.p.corps(b.module); if (!x || !y) return 0;
    const p = this.p.sim.pose(x).p, q = this.p.sim.pose(y).p; return forceCb(dist(p, q), porteeCb({ antenne: a.antenne, y: p[1] }, { antenne: b.antenne, y: q[1] }));
  }
  /** Une réception exacte dirait la distance : de qui ne partage pas sa place, on n'entend que cinq qualités. */
  private jauge(ecoute: string, parle: string, f: number) { return this.p.partage.voit(ecoute, parle) ? f : Math.ceil(f * 5) / 5; }
  /** Message radio tout fait : par la CB depuis un véhicule, de vive voix sinon. */
  private appels = new Map<string, number>();
  radio(s: Session, text: RadioLine) {
    const id = s.f.id, p = this.p.posMonde(s), mien = this.posteDe(s), dire = (o: Session, force: number, voie: 'cb' | 'voix') => o.liaison?.envoyer('ev', { k: 'radio', from: id, text, ...((o === s || voie === 'voix' || this.p.partage.voit(o.f.id, id)) && { p }), force: this.jauge(o.f.id, id, force), voie, ...(general && voie === 'cb' ? { canal: mien!.canal } : {}) }), general = text === APPEL;
    if (mien && !mien.allume) refuser('La CB est éteinte');
    if (general) { if (!mien) refuser('L’appel général part de la CB, depuis un véhicule'); const t = performance.now(), n = APPEL_MS - (t - (this.appels.get(id) ?? -1e9)); if (n > 0) refuser(`Laissez le temps de répondre : ${Math.ceil(n / 1000)} s`); this.appels.set(id, t); }
    for (const o of this.p.sessions.values()) {
      if (o === s) { dire(o, 1, mien ? 'cb' : 'voix'); continue; } if (this.sourd(o.f.id, id)) continue; const leur = mien && this.posteDe(o);
      if (leur && leur.module !== mien.module) { const f = this.liaison(mien, general ? { ...leur, canal: mien.canal } : leur); if (f > 0) { dire(o, f, 'cb'); continue; } } if (dist(p, this.p.posMonde(o)) < this.portee(s, o)) dire(o, 1, 'voix');
    }
  }
  /** Vrai si ce joueur peut émettre maintenant : une seule voix par canal et par zone. */
  private tient(q: Present, poste: PosteCb, fin: boolean): boolean {
    const id = q.s.f.id, t = performance.now(); let k = this.prises.get(id); if (k && (t - k.dernier > SILENCE_MS || k.module !== poste.module || k.canal !== poste.canal)) { this.prises.delete(id); k = undefined; }
    if (!k) {
      if (fin) return false; const refus = !poste.allume ? 'La CB est éteinte' : [...this.prises].some(([o, x]) => o !== id && !x.coupe && t - x.dernier < SILENCE_MS && !this.bloque(o, id) && (x.module === poste.module || this.liaison(this.poste(x.module), poste) > 0)) ? 'Canal occupé' : '';
      this.prises.set(id, k = { module: poste.module, canal: poste.canal, debut: t, dernier: t, coupe: !!refus }); this.listes.delete(id); if (refus) q.fil.json('com', { k: 'cb-refus', why: refus });
    } else if (!k.coupe && t - k.debut > CB_TENUE_MS) { k.coupe = true; this.finir(q); q.fil.json('com', { k: 'cb-refus', why: 'Trente secondes, laissez parler les autres' }); }
    k.dernier = t; const ok = !k.coupe; if (fin) this.prises.delete(id); return ok;
  }
  /** Annonce la fin de parole à ceux qui écoutaient. */
  private finir(q: Present) { const l = this.listes.get(q.s.f.id); if (l) for (const o of l.l) o.p.fil.octets(trameDescendante(Uint8Array.of(o.canal, CODEC.opus | VOIX_FIN, 0), o.force, q.s.f.id)); }

  // -------------------------------------------------------------- voix
  /** Une trame arrive du micro : contrôlée, puis renvoyée telle quelle à ceux qui sont à portée. */
  voix(id: string, t: Uint8Array): void {
    const q = this.presents.get(id); if (!q?.ouvert || t.length < 3 || t.length > VOIX_TRAME_MAX || t[0]! > 1 || (t[1]! & 0x7f) > 1 || !this.prend(q, 'trames') || !this.prend(q, 'octets', t.length)) return;
    const fin = !!(t[1]! & VOIX_FIN), cb = t[0] === VOIX.cb, poste = cb ? this.posteDe(q.s) : null; if (!fin && t.length < 4) return;
    if (cb && !poste) return; const ouvert = !cb || this.tient(q, poste!, fin), sortie = ouvert ? this.auditoire(q, poste) : this.auditoire(q, null, true);
    const vus = new Map<string, Uint8Array>(); for (const o of sortie) { const c = `${o.canal}/${Math.round(o.force * 20)}`; let f = vus.get(c); if (!f) { f = trameDescendante(t, o.force, id); f[0] = o.canal; vus.set(c, f); } o.p.fil.octets(f); this.relais.trames++; this.relais.octets += f.length; }
    if (fin) this.listes.delete(id);
  }
  /** Qui entend : recalculé cinq fois par seconde et par personne qui parle, pas à chaque trame. */
  private auditoire(q: Present, poste: PosteCb | null, muet = false) {
    const id = q.s.f.id, t = performance.now(), v = this.listes.get(id); if (v && t - v.t < LISTE_MS && !muet) return v.l; const l: { p: Present; canal: number; force: number }[] = [], pris = new Set<Present>();
    if (poste) for (const o of this.presents.values()) {
      if (o === q || !o.ouvert || this.sourd(o.s.f.id, id)) continue; const leur = this.posteDe(o.s); if (!leur || leur.module === poste.module) continue; const f = this.liaison(poste, leur); if (f <= 0) continue;
      // un poste qui émet n'entend rien ; entre deux voix qui se couvrent, la plus forte l'emporte
      let couvert = false; for (const [k, x] of this.prises) if (k !== id && !x.coupe && t - x.dernier < SILENCE_MS && (x.module === leur.module || !this.bloque(k, o.s.f.id) && this.liaison(this.poste(x.module), leur) > f)) couvert = true; if (couvert) continue;
      l.push({ p: o, canal: VOIX.cb, force: this.jauge(o.s.f.id, id, f) }); pris.add(o);
    }
    for (const o of this.proches(q)) if (!pris.has(o)) l.push({ p: o, canal: VOIX.proche, force: 1 }); if (!muet) this.listes.set(id, { t, l }); return l;
  }

  // -------------------------------------------------------------- téléphone : vues
  private vueMessage(m: Msg, pour: string): Message { return { id: m.id, conv: m.conv, de: m.de, le: m.le, texte: m.texte, ...(m.photo && this.photos.has(m.photo.id) ? { photo: m.photo } : m.photo ? { photo: { ...m.photo, id: '' } } : {}), ...(m.lieu ? { lieu: m.lieu } : {}), etat: m.de !== pour ? 'remis' : !m.parti ? 'attente' : m.remis.length ? 'remis' : 'envoye' }; }
  private vueConv(c: Conv, pour: string): Conversation { return { id: c.id, nom: c.nom, groupe: c.groupe, membres: Object.keys(c.membres).map((id) => ({ id, nom: this.nom(id) })), maj: c.maj, lu: c.membres[pour]?.lu ?? 0 }; }
  private lisible(m: Msg, c: Conv, pour: string) { const q = c.membres[pour]; return !!q && m.le >= q.depuis && (m.de === pour || m.remis.includes(pour)); }
  private gens(l: Iterable<string>) { return [...l].map((id) => ({ id, nom: this.nom(id) })); }
  private carnet(t: Tel) { return this.gens(t.contacts).map((c) => ({ ...c, numero: this.tels.get(c.id)?.numero ?? '' })).sort((a, b) => a.nom.localeCompare(b.nom, 'fr')); }
  private etatTel(id: string): EtatTelephone { const t = this.tel(id), l = [...this.convsDe(id)].filter((c) => c.membres[id]?.vu); return { numero: t.numero, contacts: this.carnet(t), conversations: l.map((c) => this.vueConv(c, id)), messages: l.flatMap((c) => c.messages.filter((m) => this.lisible(m, c, id)).slice(-60).map((m) => this.vueMessage(m, id))), coupes: this.gens(t.coupes), bloques: this.gens(t.bloques), ...(t.partage && { partage: t.partage }) }; }
  private direGens(id: string) { const t = this.tel(id); this.secret = null; this.sales.tels.add(id); this.vers(id, { k: 'gens', contacts: this.carnet(t), coupes: this.gens(t.coupes), bloques: this.gens(t.bloques), ...(t.partage && { partage: t.partage }) }); }
  direRoute(id: string) { this.vers(id, { k: 'route', groupe: this.routes.vue(id), invitations: this.routes.invitations(id) }); }
  private montrer(c: Conv, id: string) { const m = c.membres[id]; if (!m) return; if (!m.vu) { m.vu = true; this.sales.convs.add(c.id); } this.vers(id, { k: 'conv', conv: this.vueConv(c, id) }); }

  // -------------------------------------------------------------- téléphone : réseau
  /** Fait partir ce qui attendait et arriver ce qui était en route, pour quelqu'un qui a du réseau. */
  private acheminer(q: Present) {
    if (!q.ouvert || q.barres < 1 || !this.attendus.delete(q.s.f.id)) return; const id = q.s.f.id;
    for (const c of this.convsDe(id)) for (const m of c.messages) {
      if (m.de === id) { if (!m.parti) { m.parti = true; this.sales.messages.set(m.id, m); this.vers(id, { k: 'message', m: this.vueMessage(m, id), neuf: false }); for (const o of Object.keys(c.membres)) { if (o !== id) this.attendus.add(o); const p = this.presents.get(o); if (p && o !== id) this.remettre(p, c, m); } } }
      else this.remettre(q, c, m);
    }
  }
  private remettre(q: Present, c: Conv, m: Msg) {
    const id = q.s.f.id, k = c.membres[id]; if (!m.parti || m.de === id || !k || m.le < k.depuis || !q.ouvert || q.barres < 1 || m.remis.includes(id) || m.perdu.includes(id)) return; this.sales.messages.set(m.id, m);
    if (this.bloque(id, m.de)) { m.perdu.push(id); return; } m.remis.push(id); if (!k.vu) this.montrer(c, id); this.vers(id, { k: 'message', m: this.vueMessage(m, id), neuf: true }); if (m.remis.length === 1) this.vers(m.de, { k: 'message', m: this.vueMessage(m, m.de), neuf: false });
  }
  private capter(q: Present) { const b = barres(this.pos(q)); if (b !== q.barres) { q.barres = b; this.vers(q.s.f.id, { k: 'barres', barres: b }); } }
  /** Deux fois par seconde : réseau de chacun, messages en route, purge horaire. */
  battre() { for (const q of this.presents.values()) if (q.ouvert) this.capter(q); for (const q of this.presents.values()) this.acheminer(q); if (Date.now() - this.purge > 3_600_000) { this.purger(); this.routes.passer(); } }

  // -------------------------------------------------------------- photos
  /** `null` si le dépôt est refusé pour excès. Le fichier a déjà été contrôlé et reconstruit. */
  peutDeposer(id: string) { const q = this.presents.get(id); return !!q?.ouvert && this.prend(q, 'photo'); }
  async deposer(id: string, f: PhotoSaine): Promise<{ id: string; w: number; h: number }> {
    const siennes = [...this.photos.values()].filter((x) => x.auteur === id).sort((a, b) => a.le - b.le); for (const x of siennes.slice(0, Math.max(0, siennes.length - GARDE.photosParJoueur + 1))) this.oterPhoto(x);
    const n: Photo = { id: nouvelId('p_'), auteur: id, le: Date.now(), w: f.w, h: f.h, utile: false }; this.photos.set(n.id, n);
    this.neufs.push({ sql: 'insert into photos (id, auteur, le, largeur, hauteur, image) values ($1, $2, $3, $4, $5, $6) on conflict (id) do nothing', params: [n.id, id, n.le, n.w, n.h, f.image] }); await this.sauver(); return { id: n.id, w: n.w, h: n.h };
  }
  /** Rend l'image seulement à qui a reçu ou envoyé un message qui la contient. */
  async photo(id: string, pour: string): Promise<Uint8Array | null> {
    if (!this.photos.has(id)) return null; let ok = false; for (const c of this.convsDe(pour)) if (c.messages.some((m) => m.photo?.id === id && this.lisible(m, c, pour))) { ok = true; break; } if (!ok) return null;
    return (await this.p.etat.bd.lire<{ image: Uint8Array }>('select image from photos where id = $1', [id]))[0]?.image ?? null;
  }

  // -------------------------------------------------------------- demandes
  async demander(joueur: string, n: number, brut: unknown): Promise<ComReponse> {
    const q = this.presents.get(joueur); if (!q) return { n, ok: false, why: 'Hors connexion' }; if (!this.prend(q, 'demande')) return { n, ok: false, why: 'Doucement, une chose à la fois' };
    try { const d = demande(brut), data = this.faire(q, d); if (!LEGERES.has(d.k)) await Promise.all([this.sauver(), d.k === 'antenne' ? this.p.etat.sauver() : null]).catch((e: Error) => console.error('Communication, sauvegarde à reprendre :', e.message)); return { n, ok: true, ...(data === undefined ? {} : { data }) }; }
    catch (e) { if (e instanceof Refus) return { n, ok: false, why: e.message }; console.error('Communication :', e); return { n, ok: false, why: 'Le serveur n’a pas pu faire ça' }; }
  }
  private autre(q: Present, id: string) { if (id === q.s.f.id || !this.p.etat.joueurs.has(id)) refuser('Personne introuvable'); return id; }
  private conv(q: Present, id: string) { const c = this.convs.get(id); return c?.membres[q.s.f.id]?.vu ? c : refuser('Conversation introuvable'); }
  private lier(a: string, b: string) { for (const [x, y] of [[a, b], [b, a]] as const) { const t = this.tel(x); if (t.contacts.size >= CONTACTS_MAX && !t.contacts.has(y)) refuser('Carnet d’adresses plein'); } this.tel(a).contacts.add(b); this.tel(b).contacts.add(a); this.direGens(a); this.direGens(b); }
  private faire(q: Present, d: ComDemande): unknown {
    const id = q.s.f.id, t = this.tel(id), maintenant = Date.now();
    switch (d.k) {
      case 'bonjour': { q.ouvert = true; q.barres = barres(this.pos(q)); const l = new Set([...this.postes.keys(), ...this.antennes.keys()]); q.fil.json('com', { k: 'tel', tel: this.etatTel(id), barres: q.barres, postes: [...l].map((m) => this.poste(m)), sortis: [...this.presents.values()].filter((o) => o.sorti && o !== q).map((o) => o.s.f.id) }); this.routes.revenir(id); this.direRoute(id); this.acheminer(q); for (const [c, fin] of this.demandes) { const [de, pour] = c.split('|') as [string, string]; if (pour === id && fin > maintenant) this.vers(id, { k: 'demande', de, nom: this.nom(de) }); } return; }
      case 'dire': { const x = texte(d.texte, DIRE_MAX, true) || refuser('Message vide'); if (!this.prend(q, 'dire')) refuser('Laissez-leur le temps de lire'); this.dire(q, x); return; }
      case 'cb': { const p = this.posteDe(q.s) ?? refuser('La CB est dans votre véhicule'), v = { allume: d.allume ?? p.allume, canal: d.canal ?? p.canal, volume: d.volume ?? p.volume }; this.postes.set(p.module, v); this.sales.postes.add(p.module); this.listes.clear(); this.tous({ k: 'cb', poste: this.poste(p.module) }); return; }
      case 'antenne': return this.antenne(q, d.module, d.poser);
      case 'sortir': if (q.sorti !== d.on) { q.sorti = d.on; for (const o of this.presents.values()) if (o !== q && o.ouvert) o.fil.json('com', { k: 'sorti', id, on: d.on }); } return;
      case 'numero': {
        const a = this.autre(q, d.a), o = this.presents.get(a); if (!o) return refuser(`${this.nom(a)} n’est plus là`); if (dist(this.pos(q), this.pos(o)) > PORTEE_NUMERO) refuser('Approchez-vous pour échanger vos numéros'); if (t.contacts.has(a)) refuser(`${this.nom(a)} est déjà dans vos contacts`); if (!this.prend(q, 'numero')) refuser('Attendez un peu avant de redemander');
        // l'autre avait déjà demandé : c'est un oui
        if ((this.demandes.get(`${a}|${id}`) ?? 0) > maintenant) { this.demandes.delete(`${a}|${id}`); this.lier(id, a); return; }
        if (!this.sourd(a, id)) { this.demandes.set(`${id}|${a}`, maintenant + 60_000); this.vers(a, { k: 'demande', de: id, nom: this.nom(id) }); /* téléphone pas encore ouvert : elle l'attend */ } return;
      }
      case 'numero-reponse': { const c = `${d.de}|${id}`; if ((this.demandes.get(c) ?? 0) < maintenant) refuser('La demande a expiré'); this.demandes.delete(c); if (d.oui && !this.bloque(id, d.de)) this.lier(id, d.de); return; }
      case 'contact': { if (!this.prend(q, 'numero')) refuser('Trop d’essais, patientez'); const a = this.parNumero.get(d.numero); if (!a || a === id || this.bloque(id, a)) return refuser('Ce numéro ne répond pas'); if (t.contacts.size >= CONTACTS_MAX) refuser('Carnet d’adresses plein'); t.contacts.add(a); this.direGens(id); return { id: a, nom: this.nom(a) }; }
      case 'oublier': t.contacts.delete(d.id); this.direGens(id); return;
      case 'ouvrir': {
        const l = [...new Set(d.avec)].filter((x) => x !== id); if (!l.length) refuser('Choisissez quelqu’un'); const groupe = l.length > 1 || !!d.nom; if (l.length + 1 > GROUPE_MAX) refuser(`Pas plus de ${GROUPE_MAX} personnes`); for (const x of l) { if (!t.contacts.has(x)) refuser('Cette personne n’est pas dans vos contacts'); if (groupe && this.bloque(id, x)) refuser(`${this.nom(x)} ne peut pas rejoindre ce groupe`); }
        const deja = groupe ? null : [...this.convsDe(id)].find((c) => !c.groupe && c.membres[l[0]!]); if (deja) { this.montrer(deja, id); return { conv: deja.id }; } if (this.convsDe(id).size >= CONVS_MAX) refuser('Trop de conversations : quittez-en une');
        const c = this.indexer({ id: nouvelId('c_'), nom: groupe ? texte(d.nom || 'Groupe', NOM_GROUPE_MAX) : '', groupe, membres: Object.fromEntries([id, ...l].map((x) => [x, { depuis: maintenant, vu: x === id, lu: maintenant }])), maj: maintenant, messages: [] }); this.sales.convs.add(c.id); this.montrer(c, id); return { conv: c.id };
      }
      case 'renommer': { const c = this.conv(q, d.conv); if (!c.groupe) refuser('Seul un groupe porte un nom'); c.nom = texte(d.nom, NOM_GROUPE_MAX); this.sales.convs.add(c.id); this.revoir(c); return; }
      case 'ajouter': { const c = this.conv(q, d.conv); if (!c.groupe) refuser('Créez plutôt un groupe'); if (!t.contacts.has(d.id)) refuser('Cette personne n’est pas dans vos contacts'); if (c.membres[d.id]) return; if (Object.keys(c.membres).length >= GROUPE_MAX) refuser(`Pas plus de ${GROUPE_MAX} personnes`); if (Object.keys(c.membres).some((x) => this.bloque(x, d.id))) refuser(`${this.nom(d.id)} ne peut pas rejoindre ce groupe`); c.membres[d.id] = { depuis: maintenant, vu: false, lu: maintenant }; this.convsDe(d.id).add(c); this.sales.convs.add(c.id); this.revoir(c); return; }
      case 'quitter': {
        const c = this.conv(q, d.conv); if (c.groupe) { delete c.membres[id]; this.convsDe(id).delete(c); this.revoir(c); } else c.membres[id] = { depuis: maintenant, vu: false, lu: maintenant };
        this.sales.convs.add(c.id); this.vers(id, { k: 'conv-fin', id: c.id }); if (!Object.keys(c.membres).length || !c.groupe && Object.values(c.membres).every((m) => !m.vu) && c.messages.every((m) => m.remis.length || m.perdu.length)) { this.convs.delete(c.id); for (const m of Object.keys(c.membres)) this.convsDe(m).delete(c); this.sales.convsMortes.add(c.id); } return;
      }
      case 'ecrire': {
        const c = this.conv(q, d.conv), x = texte(d.texte, SMS_MAX, true), f = d.photo ? this.photos.get(d.photo) : null; if (!x && !d.photo && !d.lieu) refuser('Message vide'); if (d.photo && f?.auteur !== id) refuser('Cette photo n’est plus là');
        if (!this.prend(q, 'ecrire')) refuser('Doucement, vos messages partent encore'); this.capter(q); let attente = 0; for (const o of this.convsDe(id)) for (const m of o.messages) if (m.de === id && !m.parti) attente++; if (attente >= ATTENTE_MAX) refuser('Trop de messages attendent du réseau');
        const le = Math.max(maintenant, (c.messages.at(-1)?.le ?? 0) + 1), m: Msg = { id: nouvelId('s_'), conv: c.id, de: id, le, texte: x, parti: false, remis: [], perdu: [] }; if (f) { m.photo = { id: f.id, w: f.w, h: f.h }; f.utile = true; } if (d.lieu) m.lieu = this.lieu(this.pos(q));
        c.messages.push(m); c.maj = le; c.membres[id]!.lu = le; if (c.messages.length > GARDE.messagesParConversation) this.sales.messagesMorts.add(c.messages.shift()!.id); this.sales.messages.set(m.id, m); this.sales.convs.add(c.id); if (q.barres < 1) this.vers(id, { k: 'message', m: this.vueMessage(m, id), neuf: false }); this.attendus.add(id); this.acheminer(q); return { message: m.id };
      }
      case 'lu': { const c = this.conv(q, d.conv); c.membres[id]!.lu = Math.max(maintenant, c.maj); this.sales.convs.add(c.id); return; }
      case 'couper': { const a = this.autre(q, d.id); if (d.on) t.coupes.add(a); else t.coupes.delete(a); this.listes.clear(); this.direGens(id); return; }
      case 'route-inviter': { const a = this.autre(q, d.id); if (!t.contacts.has(a) && !q.s.f.friends.includes(a)) refuser('Invitez un ami ou un contact'); if (this.bloque(id, a)) refuser('Invitation impossible'); if (!this.prend(q, 'route')) refuser('Attendez un peu avant de réinviter'); if (!this.sourd(a, id)) this.routes.inviter(id, a); return; }
      case 'route-reponse': this.routes.repondre(id, d.de, d.oui); return;
      case 'route-quitter': this.routes.quitter(id); return;
      case 'route-montrer': this.routes.montrer(id, d.id); return;
      case 'route-trajet': if (!this.prend(q, 'route')) refuser('Attendez un peu avant de changer'); this.routes.trajet(id, d.p && { p: d.p, nom: this.lieu([d.p[0], 0, d.p[1]]).nom }); return;
      case 'partage': t.partage = d.qui; this.direGens(id); this.direRoute(id); return;
      case 'bloquer': this.bloquer(t, id, this.autre(q, d.id), d.on); return;
      case 'signaler': {
        const a = this.autre(q, d.id); if (!this.prend(q, 'signaler')) refuser('Vos signalements sont bien arrivés, patientez avant le suivant'); let cite: Msg | null = null; if (d.message) for (const c of this.convsDe(id)) cite ??= c.messages.find((m) => m.id === d.message && m.de === a && this.lisible(m, c, id)) ?? null;
        const ecrits = [...this.convsDe(id)].flatMap((c) => c.messages.filter((m) => m.de === a && this.lisible(m, c, id))).sort((x, y) => x.le - y.le).slice(-10).map((m) => ({ le: m.le, texte: m.texte, photo: m.photo?.id })), photo = cite?.photo?.id ?? ecrits.findLast((m) => m.photo)?.photo ?? null; if (photo) this.signalees.add(photo);
        this.neufs.push({ sql: 'insert into signalements (id, le, auteur, vise, raison, donnees) values ($1, $2, $3, $4, $5, $6::text::jsonb) on conflict (id) do nothing', params: [nouvelId('g_'), maintenant, id, a, d.raison, JSON.stringify({ message: cite ? { le: cite.le, texte: cite.texte } : null, photo, dits: q.entendus.filter((x) => x.de === a).slice(-10).map(({ texte: x, le }) => ({ texte: x, le })), ecrits })] });
        console.log(`Signalement reçu (${d.raison}) : voir la table signalements`); this.bloquer(t, id, a, true); return;
      }
    }
  }
  /** Le nouveau pseudo se lit tout de suite dans les carnets et les conversations. */
  renommer(id: string) { for (const q of this.presents.values()) { const o = q.s.f.id, t = this.tels.get(o); if (o !== id && t && (t.contacts.has(id) || t.coupes.has(id) || t.bloques.has(id))) this.direGens(o); if (this.routes.ensemble(o, id)) this.direRoute(o); } for (const c of this.convsDe(id)) this.revoir(c); }
  private revoir(c: Conv) { for (const [m, k] of Object.entries(c.membres)) if (k.vu) this.vers(m, { k: 'conv', conv: this.vueConv(c, m) }); }
  private bloquer(t: Tel, id: string, a: string, on: boolean) { if (on) { t.bloques.add(a); t.contacts.delete(a); this.demandes.delete(`${a}|${id}`); this.demandes.delete(`${id}|${a}`); this.routes.separer(id, a); } else t.bloques.delete(a); this.listes.clear(); this.direGens(id); }
  private lieu(p: Vec3): LieuPartage { const f = FLATS.map((q) => ({ q, d: Math.hypot(q.x - p[0], q.z - p[2]) - q.r })).sort((a, b) => a.d - b.d)[0]; return { x: Math.round(p[0]), z: Math.round(p[2]), nom: f && f.d < 20 ? f.q.label : f && f.d < 600 ? `Près de : ${f.q.label}` : 'Sur la route' }; }
  private antenne(q: Present, module: string, poser: boolean) {
    const s = q.s, e = this.p.etat, m = e.modules.get(module), b = m?.actif ? this.p.corps(module) : null; if (!m || !b || !isCar(m.e.spec.kind)) return refuser('Une antenne se fixe sur un véhicule'); if (m.e.owner !== s.f.id) refuser('Ce véhicule n’est pas à vous'); if (s.siege || this.p.distModule(this.pos(q), b) > 3) refuser('Approchez-vous à pied');
    const tenu = e.tenu(s.f.id), la = this.antennes.get(module);
    if (poser) { if (la) refuser('Il y a déjà une antenne'); if (tenu?.def !== 'antenne') return refuser('Prenez l’antenne en main'); if (tenu.owner && tenu.owner !== s.f.id) refuser('Cette antenne n’est pas à vous'); tenu.owner = s.f.id; s.origine = null; this.p.deplacer(tenu, { at: 'installe', site: site(module) }); this.antennes.set(module, tenu.id); }
    else { const i = la ? e.objets.get(la) : null; if (!i) return refuser('Pas d’antenne ici'); if (tenu) refuser('Videz-vous d’abord les mains'); i.owner = s.f.id; s.origine = null; this.antennes.delete(module); this.p.deplacer(i, { at: 'main', player: s.f.id }); }
    this.tous({ k: 'cb', poste: this.poste(module) });
  }
}

// ---------------------------------------------------------------- contrôle des demandes
type Brut = Record<string, unknown>;
const RAISONS: readonly RaisonSignalement[] = ['propos', 'photo', 'harcelement', 'autre'];
const ident = (v: unknown): string => typeof v === 'string' && /^[\w-]{1,48}$/.test(v) ? v : refuser('Demande illisible');
const oui = (v: unknown): boolean => typeof v === 'boolean' ? v : refuser('Demande illisible');
const chaine = (v: unknown): string => typeof v === 'string' ? v : refuser('Demande illisible');
function demande(v: unknown): ComDemande {
  if (typeof v !== 'object' || !v || Array.isArray(v)) return refuser('Demande illisible'); const o = v as Brut, k = o.k as ComDemande['k'];
  switch (k) {
    case 'bonjour': return { k }; case 'dire': return { k, texte: chaine(o.texte) }; case 'sortir': return { k, on: oui(o.on) };
    case 'cb': return { k, ...(o.allume === undefined ? {} : { allume: oui(o.allume) }), ...(o.canal === undefined ? {} : { canal: Number.isInteger(o.canal) && (o.canal as number) >= 1 && (o.canal as number) <= CANAUX ? o.canal as number : refuser('Ce canal n’existe pas') }), ...(o.volume === undefined ? {} : { volume: typeof o.volume === 'number' && o.volume >= 0 && o.volume <= 1 ? o.volume : refuser('Volume hors limites') }) };
    case 'antenne': return { k, module: ident(o.module), poser: oui(o.poser) }; case 'numero': return { k, a: ident(o.a) }; case 'numero-reponse': return { k, de: ident(o.de), oui: oui(o.oui) };
    case 'contact': { const n = chaine(o.numero).slice(0, 40).replace(/\D/g, ''); return /^\d{8}$/.test(n) ? { k, numero: n } : refuser('Un numéro compte huit chiffres'); }
    case 'oublier': return { k, id: ident(o.id) }; case 'ouvrir': return { k, avec: Array.isArray(o.avec) && o.avec.length <= GROUPE_MAX ? o.avec.map(ident) : refuser('Trop de monde'), ...(o.nom === undefined ? {} : { nom: chaine(o.nom) }) };
    case 'renommer': return { k, conv: ident(o.conv), nom: chaine(o.nom) }; case 'ajouter': return { k, conv: ident(o.conv), id: ident(o.id) }; case 'quitter': case 'lu': return { k, conv: ident(o.conv) };
    case 'ecrire': return { k, conv: ident(o.conv), texte: chaine(o.texte), ...(o.photo === undefined ? {} : { photo: ident(o.photo) }), ...(o.lieu === undefined ? {} : { lieu: oui(o.lieu) }) };
    case 'route-inviter': case 'route-montrer': return { k, id: ident(o.id) }; case 'route-reponse': return { k, de: ident(o.de), oui: oui(o.oui) }; case 'route-quitter': return { k };
    case 'route-trajet': { const p = o.p; return { k, p: p === null ? null : Array.isArray(p) && p.length === 2 && p.every((x) => typeof x === 'number' && Math.abs(x) < 1e6) ? [Math.round(p[0] as number), Math.round(p[1] as number)] : refuser('Destination illisible') }; }
    case 'partage': return { k, qui: PARTAGES.includes(o.qui as PartagePosition) ? o.qui as PartagePosition : refuser('Choix inconnu') };
    case 'couper': case 'bloquer': return { k, id: ident(o.id), on: oui(o.on) }; case 'signaler': return { k, id: ident(o.id), raison: RAISONS.includes(o.raison as RaisonSignalement) ? o.raison as RaisonSignalement : refuser('Raison inconnue'), ...(o.message === undefined ? {} : { message: ident(o.message) }) };
    default: { const jamais: never = k; void jamais; return refuser('Demande inconnue'); }
  }
}
