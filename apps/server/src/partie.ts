/** La partie : simulation à 60 Hz, joueurs présents, sièges, instantanés. Ne connaît ni Colyseus ni la base, seulement `Liaison` et `Etat`. */
import { chezAutrui, noterPret, rendreAuxAutres, rendrePrets, veillerPrets } from './prets.ts';
import { Renverses } from './renverses.ts';
import { casierDe, chargement, chargeVrac, dansCasier, vehiculeDe, couchagesDe, defaultSpec, isCar, itemDef, TOUS_OBJETS, layoutOf, masseDe, mecaOrigine, modeleDe, slotsOf, specModele, tiredParts, type CleModele, type CleMoteur, type ItemEnt, type ItemKey, type ItemLoc, type ModuleEnt, type ModuleKind, type ModuleSpec, type Parts, type Pose, type Vec3 } from '@roader/content';
import { BTN, cielImpose, wetnessAt, type ActResult, type Cmd, type Ev, type Hello, type InputMsg, type ModSnap, type PlaySnap, type SelfState, type Snap, type ToClient } from '@roader/protocol';
import { checkPlace, driveSans, engage, RAPIER, Sim, TILE, toLocal, toWorld, WalkerCtl, walkWorld, wrap, yawOf, type Drive, type Mod, type WalkState } from '@roader/physics';
import { actif, fabrique, nearestRoad, niveauEau, PONTS, surfaceY } from '@roader/world';
import { TraverseeBac } from './bac.ts';
import { Butin } from './butin.ts';
import { Secrets } from './secrets.ts';
import { premiers, Rangement } from './ranger.ts';
import { Decor } from './decor.ts';
import { Chocs } from './chocs.ts';
import { Revenirs } from './revenir.ts';
import { Degagement } from './degager.ts';
import { Dessous } from './dessous.ts';
import { dangers, type Mobile } from './redresser.ts';
import { Departs } from './departs.ts';
import { nouvelId, type Etat, type Fiche, type Module, type Position, type Renommes } from './etat.ts';
import { aireSure, airesParDistance, chaussee, chevauche, emprise, lieu, lieuxAutour, placeDans, placeRoute, type Emprise, type Gabarit } from './lieux.ts';
import { vivre } from './meca.ts';
import { nomLibre } from './noms.ts';
import { Ponts } from './ponts.ts';
import { DISCRET, Partage, VUE } from './partage.ts';
import { Portee } from './portee.ts';
import { Travaux } from './travaux.ts';
import { Quetes } from './quetes.ts';
import { Recoltes } from './recolte.ts';
import { Duos } from './duos.ts';
import { Trocs } from './troc.ts';

export interface Liaison { envoyer<K extends keyof ToClient>(k: K, m: ToClient[K]): void; fermer(raison: string): void }
export interface Cascade { until: number; debut: number; de: Vec3; vers: Vec3; plat: boolean; convoi: Set<string> }
export interface Session {
  f: Fiche; liaison: Liaison | null; /** instant du départ, 0 si présent */ depart: number;
  file: { s: number; c: Cmd }[]; recu: number; ack: number; cmd: Cmd; jeune: number; /** pas de marche permis d'avance, gagnés avec l'heure et non avec les commandes reçues */ permis: number; permisA: number;
  walk: WalkState; ctl: WalkerCtl; yaw: number; pitch: number; siege: { module: string; seat: number } | null;
  /** allongé : place prise, d'où l'on vient, et si les commandes sont revenues au repos depuis */ lit: { cle: string; item: string | null; loc: string; p: Vec3; yaw: number; aboard: string | null; de: Vec3; libre: boolean; creux?: true } | null;
  chute: Cascade | null; immun: Map<string, number>; immunTous: number; emote: number; sec: Vec3;
  actes: Map<number, Promise<ActResult>>; credit: number; creditA: number; /** avertisseur : coups encore permis, dernière recharge, véhicule qui sonne */ klaxon: { n: number; a: number; module: string | null }; origine: ItemLoc | null; dernierDegagement: number;
}
export const PAS = 1000 / 60, GRACE_SIEGE = 15_000, GRACE_CONVOI = 120_000, COUPS_KLAXON = 5;
/** Convois laissés garés par des absents : assez pour croiser du monde, assez peu pour rester fluide. */
const GARES_MAX = 24, GARES_MS = 3 * 86_400_000;
const RIEN: Cmd = [0, 0, 0, 0, 0, 0];
const FILE_MAX = 30;
const dist = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const lieuProche = (p: Vec3) => lieuxAutour(p[0], p[2], 0).find((f) => Math.abs(p[1] - f.y) < 25);

/** Le sol n'est pas encore là où l'action veut poser quelqu'un. */
export class PasPret extends Error { constructor(readonly ou: Vec3[]) { super('Sol en route'); } }
export class Partie {
  sim = new Sim(); sessions = new Map<string, Session>(); tick = 0; /** horloge du monde, en millisecondes depuis sa première ouverture */ t: number;
  absents = new Map<string, number>(); /** heure d'ouverture du serveur */ ouvert = 0; chocs: Chocs; bac: TraverseeBac; ponts: Ponts; partage: Partage; trocs: Trocs; duos: Duos; travaux: Travaux; quetes: Quetes; recolte: Recoltes; degagement: Degagement; renverses = new Renverses(this); remontee = new Dessous(this); butin = new Butin(this); secrets = new Secrets(this); rangement = new Rangement(this); decor = new Decor(this); departs: Departs; revenirs = new Revenirs(this); readonly portee: Portee; durees = new Float32Array(1200); private kn = 0;
  private fige = new Map<string, boolean>(); private vuA = new Map<string, Vec3>(); dernierPilote = new Map<string, string>(); private bouge = new Set<string>(); private eau = new Map<string, number>();
  constructor(public etat: Etat) {
    this.t = this.ouvert = this.reel(); this.departs = new Departs(this); this.portee = new Portee(this); this.partage = new Partage(this); this.sim.recolter(etat.recolteOuverte); this.chocs = new Chocs(this); this.trocs = new Trocs(this); this.duos = new Duos(this); this.travaux = new Travaux(this); this.quetes = new Quetes(this); this.recolte = new Recoltes(this); this.degagement = new Degagement(this); this.bac = new TraverseeBac(this); this.ponts = new Ponts(this);
  }
  reel() { return Date.now() - this.etat.epoque; }

  // -------------------------------------------------------------- envois
  diffuser<K extends keyof ToClient>(k: K, m: ToClient[K], si?: (s: Session) => boolean) { for (const s of this.sessions.values()) if (s.liaison && (!si || si(s))) s.liaison.envoyer(k, m); }
  dire<K extends keyof ToClient>(id: string, k: K, m: ToClient[K]) { this.sessions.get(id)?.liaison?.envoyer(k, m); }
  info(id: string, text: string, fil?: string, repere?: { nom: string; p: [number, number] }) { this.dire(id, 'ev', { k: 'info', text, ...(fil && { fil }), ...(repere && { repere }) }); }
  evenement(e: Ev, p: Vec3, r: number) { this.diffuser('ev', e, (s) => dist(this.posMonde(s), p) < r); }
  moi(f: Fiche) { this.etat.sale('joueurs', f.id); this.dire(f.id, 'me', this.etat.prive(f)); }
  present(id: string) { return !!this.sessions.get(id)?.liaison; }
  /** température exacte des moteurs, entre deux annonces */ chaleur = new Map<string, number>(); muets = new Map<string, number>();
  visible(i: ItemEnt, joueur: string): boolean {
    if (i.butin) return this.butin.voit(i, joueur); if (i.owner === joueur && chezAutrui(this, i)) return true; // son bien chez un autre : toujours sous ses yeux, même le véhicule rangé
    switch (i.loc.at) { case 'meuble': { const q = this.etat.porteur(i); return q !== i && (q.loc.at === 'dos' ? q.loc.player === joueur : this.visible(q, joueur)); } case 'poche': return i.loc.player === joueur; case 'dos': return i.loc.player === joueur || this.present(i.loc.player); case 'casier': { const m = this.etat.modules.get(i.loc.module); return !!m?.actif && this.droit(joueur, m); } case 'consigne': return i.loc.player === joueur; case 'main': return i.loc.player === joueur || this.present(i.loc.player); case 'module': return !!this.etat.modules.get(i.loc.module)?.actif; default: return true; }
  }
  /** À appeler après toute modification : nouvelle révision, sauvegarde et diffusion. `plan` : forme, peinture ou pièces touchées. */
  /** Un nom a changé là où il avait été recopié. */
  montrerNoms(v: Renommes) { for (const i of v.objets) this.majObjet(i); for (const m of v.modules) this.majModule(m); for (const o of v.joueurs) this.moi(o); if (v.bac) this.bac.montrer(); }
  majModule(m: Module, plan = false) { m.e.rev++; if (plan) m.revPlan = m.e.rev; const b = this.sim.mods.get(m.e.id); if (b) m.e.pose = this.sim.pose(b); this.etat.sale('modules', m.e.id); if (m.actif) this.partage.dire(m.e); }
  majObjet(i: ItemEnt) { if (i.loc.at === 'monde') this.departs.servi(i); i.rev++; this.sim.objet(i.id, i); this.etat.sale('objets', i.id); this.portee.dire(i); }
  /** Centre du casier, dans le repère de son véhicule. */
  private posCasier(l: ItemLoc & { at: 'casier' }): Vec3 | null { const m = this.etat.modules.get(l.module); return m ? casierDe(m.e.spec, l.casier)?.p ?? null : null; }
  charge(id: string) { if (!this.sim.mods.has(id)) return; const { kg, c } = chargement([...this.etat.toutDe(id).map((i) => { const l = this.etat.porteur(i).loc; return { kg: masseDe(i), p: l.at === 'module' ? l.p : l.at === 'casier' ? this.posCasier(l) : null }; }), ...chargeVrac(this.etat.modules.get(id)?.e.vrac)]), m = this.sim.mods.get(id)!; if (m.load !== kg || c.some((v, i) => v !== m.centre[i])) this.sim.setLoad(id, kg, c); }
  /** Le contenu d'un meuble le suit partout : sa vue est renvoyée avec lui. */
  deplacer(i: ItemEnt, loc: ItemLoc) {
    if (loc.at === 'monde' && this.remontee.dessous(loc.p, false)) loc = { ...loc, p: this.placeSure([loc.p[0], surfaceY(loc.p[0], loc.p[2]) + 0.1, loc.p[2]]) };
    const chez = () => vehiculeDe(this.etat.porteur(i).loc), de = chez(); this.departs.servi(i); if (loc.at === 'consigne' && i.owner) rendreAuxAutres(this, i); noterPret(this, i, loc); this.etat.deplacer(i, loc); this.majObjet(i); for (const q of this.etat.objetsDe(i.id)) this.majObjet(q);
    const a = chez(); if (de) this.charge(de); if (a && a !== de) this.charge(a);
  }

  // -------------------------------------------------------------- repères
  corps(id: string) { return this.sim.mods.get(id); }
  poseSiege(m: Mod, seat: number): Vec3 { const q = m.lay.seats[seat]!; return toWorld(this.sim.pose(m), [q.x, q.y, q.z]); }
  posMonde(s: Session): Vec3 { const m = s.siege && this.corps(s.siege.module); return m ? this.poseSiege(m, s.siege!.seat) : walkWorld(this.sim, s.walk, 0).p; }
  /** Écart horizontal entre un point et la caisse d'un module ; 0 à l'intérieur. */
  distModule(p: Vec3, m: Mod) { const q = toLocal(this.sim.pose(m), p); return Math.hypot(Math.max(0, Math.abs(q[0]) - m.spec.wid / 2), Math.max(0, Math.abs(q[2]) - m.spec.len / 2), Math.max(0, Math.abs(q[1] - 1) - 2)); }
  posObjet(i: ItemEnt): Vec3 | null { if (i.loc.at === 'meuble') { const q = this.etat.porteur(i); return q === i ? null : this.posObjet(q); } if (i.loc.at === 'monde') return i.loc.p; if (i.loc.at === 'module') { const m = this.corps(i.loc.module); return m ? toWorld(this.sim.pose(m), i.loc.p) : null; } if (i.loc.at === 'casier') { const m = this.corps(i.loc.module), p = this.posCasier(i.loc); return m && p ? toWorld(this.sim.pose(m), p) : null; } return null; }
  occupant(module: string, seat: number) { for (const s of this.sessions.values()) if (s.siege?.module === module && s.siege.seat === seat) return s; return null; }
  aBord(module: string) { return [...this.sessions.values()].filter((s) => s.siege?.module === module || s.walk.aboard === module && !s.siege); }
  conducteur(tete: string) { return this.occupant(tete, 0); }
  /** Vitesse ressentie : un convoi porté par le bac ou un pont élévateur est à l'arrêt. */
  /** Vitesse au sol, sans la chute. */
  allure(id: string) { const m = this.corps(id); if (!m || m.carried) return 0; const v = m.body.linvel(); return Math.hypot(v.x, v.z); }
  /** Places à éviter pour ne tomber ni sur quelqu'un ni devant lui. */
  dangers(c: Module[], sauf: Session): Emprise[] {
    const ids = new Set(c.map((m) => m.e.id)), l: Mobile[] = [];
    for (const m of this.sim.mods.values()) if (!ids.has(m.id) && !m.carried) { const q = this.sim.pose(m), v = m.body.linvel(), e = emprise(q, m.spec); l.push({ p: q.p, v: [v.x, v.y, v.z], yaw: e.yaw, hx: e.hx, hz: e.hz, occupe: isCar(m.spec.kind) && this.aBord(m.id).some((o) => !!o.siege) }); }
    return dangers(l, [...this.sessions.values()].filter((o) => o !== sauf && !o.siege && !o.walk.aboard).map((o) => this.posMonde(o)));
  }
  vitesse(id: string) { const m = this.corps(id); if (!m || m.carried) return 0; const v = m.body.linvel(); return Math.hypot(v.x, v.y, v.z); }
  /** Droit d'usage d'un module : propriétaire, ami autorisé, ou module ouvert à tous. */
  /** Monter n'est pas conduire : le propriétaire peut garder le volant pour lui. */
  volant(joueur: string, m: Module) { const c = m.e.conduite; return this.droit(joueur, m) && (!c || c === 'tous' || m.e.owner === joueur || c === 'amis' && !!this.etat.joueurs.get(m.e.owner)?.friends.includes(joueur)); }
  droit(joueur: string, m: Module) { return m.e.owner === joueur || m.e.access === 'tous' || m.e.access === 'amis' && !!this.etat.joueurs.get(m.e.owner)?.friends.includes(joueur); }
  selfDe(s: Session): SelfState { return { p: s.siege ? this.posMonde(s) : [...s.walk.p], vy: s.walk.vy, ground: s.walk.ground, aboard: s.siege ? null : s.walk.aboard, seat: s.siege, yaw: s.yaw, ...(this.couche(s) && { lit: { p: s.lit!.p, yaw: s.lit!.yaw, ...(s.lit!.creux && { creux: true }) } }) }; }
  /** Encore allongé ? Le lit replié, emporté, ou la personne déplacée par autre chose : on est debout. */
  couche(s: Session): boolean {
    const l = s.lit; if (!l) return false; const i = l.item ? this.etat.objets.get(l.item) : null, w = s.walk;
    if (s.siege || s.chute || w.aboard !== l.aboard || Math.abs(w.p[0] - l.de[0]) + Math.abs(w.p[2] - l.de[2]) > 0.05 || (l.item && (!i || !couchagesDe(i).length || JSON.stringify(i.loc) !== l.loc))) { s.lit = null; return false; } return true;
  }
  positionDe(s: Session): Position { const w = walkWorld(this.sim, s.walk, s.yaw), m = s.siege && this.corps(s.siege.module); return { s: this.selfDe(s), monde: this.posMonde(s), cap: m ? wrap(s.yaw + yawOf(this.sim.pose(m).q)) : w.yaw }; }
  emprises(sauf: Set<string> = new Set(), marge = 0, objets = true): Emprise[] { const out: Emprise[] = []; if (objets) for (const o of this.sim.obstacles.values()) if (o.lourd) out.push({ x: o.x, z: o.z, hx: o.hx, hz: o.hz, yaw: o.yaw }); for (const m of this.sim.mods.values()) if (!sauf.has(m.id)) out.push(emprise(this.sim.pose(m), m.spec, marge)); return out; }

  // -------------------------------------------------------------- sol et places libres
  private points(): [number, number, number][] {
    const out: [number, number, number][] = [];
    for (const s of this.sessions.values()) { const p = this.posMonde(s); out.push([p[0], p[2], p[1]]); }
    for (const m of this.sim.mods.values()) if (!m.frozen && !m.carried) { const p = this.sim.pose(m).p, v = m.body.linvel(); out.push([p[0], p[2], p[1]]); if (Math.abs(v.x) + Math.abs(v.z) > 6) out.push([p[0] + v.x * 2.5, p[2] + v.z * 2.5, p[1]]); }
    for (const [k, v] of this.vises) if (Date.now() - v.t > 20_000) this.vises.delete(k); else out.push(v.p);
    return out;
  }
  /** Charge tout de suite le terrain autour d'un point où quelque chose va apparaître. */
  chargerSol(p: Vec3) { this.bac?.region(p); this.ponts?.region(p); this.sim.focus([...this.points(), [p[0], p[2], p[1]]], 90, 99, p); }
  /** `chargerSol` y serait-il immédiat ? Sinon le sol est demandé au fil à part, et il faut repasser : calculé dans le tour, il figerait tout le monde jusqu'à une seconde. */
  pret(p: Vec3): boolean {
    if (!actif || !fabrique.collisions || !p.every(Number.isFinite)) return true; if (!actif.apprete(p[0], p[2])) return false;
    this.vises.set(`${Math.round(p[0] / 32)},${Math.round(p[2] / 32)}`, { p: [p[0], p[2], p[1]], t: Date.now() }); // ses tuiles se montent dès lors une à une, comme pour quelqu'un qui y serait
    const la = this.sim.tuilesEnPlace(); for (let i = Math.floor((p[0] - 90) / TILE); i <= Math.floor((p[0] + 90) / TILE); i++) for (let j = Math.floor((p[2] - 90) / TILE); j <= Math.floor((p[2] + 90) / TILE); j++) if (!la.has(i + ',' + j)) return false;
    return true;
  }
  /** `pret`, repassé à chaque tour ; au bout de cinq secondes on tranche, et le sol se calcule sur place. */
  pretOuTard(cle: string, p: Vec3): boolean {
    if (this.pret(p)) { this.tards.delete(cle); return true; } let a = this.tards.get(cle); if (!a || this.t - a.vu > 3000) this.tards.set(cle, a = { t: this.t, vu: 0 }); a.vu = this.t; if (this.t - a.t < 5000) return false;
    this.tards.delete(cle); console.warn(`Sol pas prêt après 5 s (${cle}) : il sera calculé dans le tour de jeu`); return true;
  }
  private tards = new Map<string, { t: number; vu: number }>();
  /** Endroits où quelqu'un va être posé, gardés vingt secondes. */ private vises = new Map<string, { p: [number, number, number]; t: number }>();
  /** Attend que `f` soit vrai, repassé toutes les 30 ms ; faux après `ms`, et l'on fera alors sur place. `fini` : plus la peine d'attendre. Tant que le fil à part livre encore, on patiente jusqu'à `max` : plusieurs arrivées loin de tout se partagent ce fil. */
  async auPret(f: () => boolean, ms: number, fini = () => false, max = ms): Promise<boolean> { const t = Date.now(), fin = t + ms; for (;;) { if (f()) return true; if (this.fermee || fini()) return false; const n = Date.now(); if (n > fin && (n - (fabrique.livre ?? 0) > 4000 || n > t + max)) { console.warn(`Sol pas prêt après ${((n - t) / 1000).toFixed(1)} s : il sera calculé dans le tour de jeu`); return false; } await new Promise((ok) => setTimeout(ok, 30)); } }
  /** Le serveur s'arrête : plus personne n'entre. */ fermee = false;
  /** Avant de déplacer quelqu'un sur demande : lève `PasPret` tant que le sol manque là-bas, sans avoir rien changé. */ patient = false; /** demande déjà acceptée, refaite après l'attente du sol : sa vitesse n'est plus jugée */ accepte = false;
  exiger(...L: Vec3[]) { if (this.patient && !L.map((p) => this.pret(p)).every(Boolean)) throw new PasPret(L); }
  /** Cette personne peut-elle entrer sans rien calculer ? Ne change rien d'elle : tout est relu au moment où elle entre pour de bon. */
  entreePrete(f: Fiche, invite?: string): boolean {
    const s = this.sessions.get(f.id); if (s) return this.pret(this.posMonde(s)); const hote = invite && !f.dote ? this.etat.parInvitation(invite) : null, hs = hote && hote.id !== f.id ? this.sessions.get(hote.id) : null, a = lieu(f.aire) ?? lieu('depart')!, w = f.position?.s, m = this.etat.modules.get(w?.seat?.module ?? w?.aboard ?? '');
    let ok = this.pret(m?.actif ? this.sim.pose(this.corps(m.e.id)!).p : f.position?.monde ?? (hs ? this.posMonde(hs) : [a.x, a.y, a.z])); if (actif) for (const q of this.etat.possede(f.id)) if (!q.actif && !q.e.tow && !actif.apprete(q.e.pose.p[0], q.e.pose.p[2])) ok = false; // ses convois garés ailleurs ne demandent que leur canton
    return ok;
  }
  /** Altitude du sol sous un point, ou null s'il n'y a rien à portée. */
  sol(p: Vec3, haut = 1.6, bas = 4): number | null {
    const h = this.sim.rayon([p[0], p[1] + haut, p[2]], [0, -1, 0], haut + bas);
    if (h) return p[1] + haut - h.t;
    const y = surfaceY(p[0], p[2]); return y < p[1] + haut && y > p[1] - bas ? y : null; // tuile chargée à l'instant, pas encore visible des rayons
  }
  /** Sol sous les deux pieds : le plus haut sous l'emprise du corps, pour ne pas naître à cheval dans une marche ou un chemin du pont élévateur. */
  solPieds(p: Vec3): number | null {
    let y = this.sol(p); if (y === null) return null; const c = y;
    for (let a = 0; a < 8; a++) { const v = this.sol([p[0] + Math.sin(a * 0.7854) * 0.29, p[1], p[2] + Math.cos(a * 0.7854) * 0.29]); if (v !== null && v > y && v - c < 0.34) y = v; }
    return y;
  }
  debout(p: Vec3, marge = 0): boolean {
    if (p[1] < 0.15) return false; const e: Emprise = { x: p[0], z: p[2], hx: 0.3 + marge, hz: 0.3 + marge, yaw: 0 };
    for (const m of this.sim.mods.values()) { const q = this.sim.pose(m); if (Math.abs(q.p[1] - p[1]) < 3.2 && chevauche(e, emprise(q, m.spec))) return false; }
    return !this.sim.touche([p[0], p[1] + 0.98, p[2]], [0, 0, 0, 1], new RAPIER.Capsule(0.5, 0.24));
  }
  /** Position libre où tenir debout, la plus proche d'un point. */
  placeLibre(p: Vec3, marge = 0): Vec3 | null {
    for (const r of [0, 0.8, 1.5, 2.3, 3.2, 4.5, 6, 8]) for (let a = 0; a < (r ? 10 : 1); a++) {
      const q: Vec3 = [p[0] + Math.sin(a * 0.628) * r, p[1], p[2] + Math.cos(a * 0.628) * r], y = this.solPieds(q); if (y === null || Math.abs(y - p[1]) > 2.4) continue; q[1] = y + 0.04; if (this.debout(q, marge) && !this.remontee.dessous(q)) return q;
    }
    return null;
  }
  /** Comme `placeLibre`, mais aboutit toujours : à défaut, l'aire sûre la plus proche. */
  placeSure(p: Vec3): Vec3 {
    this.chargerSol(p); const ici = this.placeLibre(p); if (ici) return ici;
    for (const f of airesParDistance(p)) { const q: Vec3 = [f.x, f.y + 0.1, f.z]; this.chargerSol(q); const l = this.placeLibre(q); if (l) return l; }
    return [p[0], surfaceY(p[0], p[2]) + 0.1, p[2]];
  }
  /** Sol sec hors de la chaussée, au plus près : jamais dans l'eau ni sur la route. */
  placeSeche(p: Vec3): Vec3 {
    this.chargerSol(p); for (const r of [0, 1.2, 2.4, 3.6, 5, 7, 9, 12, 15, 19, 24, 30, 38]) for (let a = 0; a < (r ? 12 : 1); a++) {
      const q: Vec3 = [p[0] + Math.sin(a * 0.5236) * r, p[1], p[2] + Math.cos(a * 0.5236) * r], y = this.sol(q, 3, 5); if (y === null) continue; q[1] = y; const h = this.solPieds(q); if (h === null) continue; q[1] = h + 0.04;
      const e = niveauEau(q[0], q[2]); if (e !== null && e > q[1] - 0.1 || chaussee(q, 0.8) || this.bac.surUnBac(q) || !this.debout(q)) continue; return q;
    }
    for (const f of airesParDistance(p)) { const q: Vec3 = [f.x, f.y + 0.1, f.z]; this.chargerSol(q); const l = this.placeLibre(q); if (l) return l; } return this.placeSure(p);
  }
  mettreAPied(s: Session, p: Vec3, yaw = s.yaw) { s.siege = null; s.walk = { p: [...p], vy: 0, ground: true, crouch: false, aboard: null }; s.yaw = yaw; s.sec = [...p]; }
  /** Sortie sûre : du côté du siège ou de la porte, sinon l'autre côté, sinon plus loin. */
  sortir(s: Session): boolean {
    const id = s.siege?.module ?? s.walk.aboard, m = id ? this.corps(id) : null; if (!m) { this.mettreAPied(s, this.placeSure(s.walk.p)); return true; }
    const q = this.sim.pose(m), hw = m.spec.wid / 2 + m.spec.fender + 0.5, hl = m.spec.len / 2 + 0.6, k = s.siege ? m.lay.seats[s.siege.seat]! : { x: 1, z: m.lay.door?.side === 'droite' ? m.lay.door.at : 0 }, c = Math.sign(k.x || 1), cap = wrap(s.yaw + yawOf(q.q));
    const essais: Vec3[] = m.lay.door?.side === 'arriere' && !s.siege ? [[0, 0.3, -hl], [hw, 0.3, 0], [-hw, 0.3, 0]] : [/* derrière le battant, que la portière ne balaie personne en se refermant */ ...(s.siege && isCar(m.spec.kind) ? [[c * hw, 0.3, k.z - 0.5] as Vec3] : []), [c * hw, 0.3, k.z], [-c * hw, 0.3, k.z], [c * (hw + 0.7), 0.3, k.z], [-c * (hw + 0.7), 0.3, k.z], [0, 0.3, -hl], [0, 0.3, hl]];
    for (const e of essais) { const w = toWorld(q, e), y = this.solPieds(w); if (y === null || Math.abs(y - w[1]) > 1.6) continue; w[1] = y + 0.04; if (this.debout(w)) { this.mettreAPied(s, w, cap); return true; } }
    // au large, on sort dans l'eau et l'on nage
    if (m.immerge > 0.04 && m.niv !== null) for (const e of essais) { const w = toWorld(q, e), y = this.sol(w, 1.6, 40); if (y !== null && m.niv - y < 1.3) continue; this.mettreAPied(s, [w[0], m.niv - 1.3, w[2]], cap); s.walk.ground = false; return true; }
    const l = this.placeLibre(toWorld(q, [0, 0.3, 0])); if (!l) return false; this.mettreAPied(s, l, cap); return true;
  }

  // -------------------------------------------------------------- modules dans le monde
  gabarits(c: Module[]): Gabarit[] { return c.map((m) => ({ spec: m.e.spec, lay: layoutOf(m.e.spec) })); }
  private incarner(m: Module) { const e = m.e, b = this.sim.add(e.id, e.owner, e.spec, e.pose, e.parts, false, e.meca); this.charge(e.id); return b; }
  /** Sa place enregistrée est-elle prise, ou sur l'eau ? */
  bloque(c: Module[]): boolean { const autres = this.emprises(new Set(c.map((m) => m.e.id)), 0, false), meubles = [...this.sim.obstacles.values()].filter((o) => o.lourd); return c.some((m) => { const a = emprise(m.e.pose, m.e.spec, 0.05), /* un meuble se pose contre la caisse, à 5 cm près : l'y laisser ne fait pas déménager le convoi */ nu = emprise(m.e.pose, m.e.spec, -0.06); return !m.e.pose.p.every(Number.isFinite) || autres.some((b) => chevauche(a, b)) || meubles.some((o) => chevauche(nu, o)) || this.ponts.encombre(a) || this.bac.surLEau(m.e.pose.p); }); }
  /** Sur un pont de route, ou juste au bord. */
  surPont(p: Vec3): boolean { const n = nearestRoad(p[0], p[2], 16); return !!n && !!(n.sample as { pont?: boolean }).pont && n.dist < n.road.half + 3 && Math.abs(n.sample.y - p[1]) < 3; }
  /** Fait entrer un convoi enregistré dans le monde, à sa place exacte, ou là où on le dit. Place prise et rien de dit : l'aire libre la plus proche, parfois loin ; `revenirs.demander` cherche mieux. */
  activer(c: Module[], places?: Pose[]) {
    const neufs = c.filter((m) => !m.actif); if (!neufs.length) return;
    const de = c[0]!.e.pose.p; let poses: Pose[] | null = places ?? null; if (!poses && this.bloque(c)) poses = this.trouver(this.gabarits(c), this.emprises(new Set(c.map((m) => m.e.id))), c[0]!.e.pose.p);
    c.forEach((m, i) => { if (poses) m.e.pose = poses[i]!; m.actif = true; this.incarner(m); this.etat.sale('modules', m.e.id); });
    for (const m of c) if (m.e.tow) this.sim.hitch(m.e.tow, m.e.id);
    if (poses) { const w = c[0]!.e.pose.p; this.chargerSol(w); this.chocs.menager(c.map((m) => m.e.id)); console.log(`Replacé : convoi ${c[0]!.e.id}, place prise, à ${Math.hypot(w[0] - de[0], w[2] - de[2]).toFixed(0)} m, ${places ? 'tout près' : 'repli sur une aire'}`); } else for (const m of c) this.sim.freeze(this.corps(m.e.id)!, true);
    for (const m of c) { this.fige.set(m.e.id, !poses); this.partage.dire(m.e); for (const i of this.etat.toutDe(m.e.id)) this.portee.dire(i); }
  }
  /** Place pour un convoi : l'aire la plus proche qui peut l'accueillir. */
  trouver(g: Gabarit[], autres: Emprise[], vers: Vec3, aire?: string): Pose[] {
    const f = aire ? lieu(aire) : null, l = airesParDistance(vers);
    for (const a of f ? [f, ...l.filter((q) => q !== f)] : l) { const p = placeDans(a, g, autres, [vers[0], vers[2]]); if (p) return p; }
    // tout est plein : on se superpose sur l'aire de départ, les contacts restent neutralisés tant que les volumes se chevauchent
    return placeDans(lieu('depart')!, g, [])!;
  }
  /** Déplace tout un convoi d'un coup, à l'arrêt, sans défaire ses attelages. */
  poserConvoi(c: Module[], poses: Pose[]) {
    this.chargerSol(poses[0]!.p); for (const m of c) this.ponts.lacher(m.e.id);
    c.forEach((m, i) => { const b = this.corps(m.e.id)!; this.sim.freeze(b, false); this.sim.setPose(b, poses[i]!); b.still = 0; b.steer = 0; this.vuA.delete(m.e.id); this.chocs.oublier(m.e.id); this.majModule(m); });
    this.chocs.menager(c.map((m) => m.e.id));
  }
  /** Un véhicule posé là serait-il pris dans le décor ? Faux aussi quand les collisions n'y sont pas chargées. */
  heurte = (q: Pose, s: ModuleSpec): boolean => { const h = (Math.max(1.85, s.hei) - 0.3) / 2, c = toWorld(q, [0, 0.3 + h, 0]); /* dès 30 cm : une borne ou un rocher sous une roue compte aussi */ return this.sim.touche(c, q.q, new RAPIER.Cuboid(s.wid / 2 + 0.25, h, s.len / 2 + 0.25)); };
  ranger(c: Module[]) {
    for (const m of c) this.ponts.lacher(m.e.id);
    for (const m of c) { const b = this.corps(m.e.id); if (b) m.e.pose = this.sim.pose(b); m.actif = false; this.etat.sale('modules', m.e.id); }
    for (const m of c) { this.sim.remove(m.e.id); this.chocs.oublier(m.e.id); this.vuA.delete(m.e.id); this.fige.delete(m.e.id); this.partage.oublier(m.e.id); for (const i of this.etat.toutDe(m.e.id)) this.portee.effacer(i.id); }
  }
  /** Refait le corps physique après un changement de forme, attelages compris. */
  reconstruire(m: Module) {
    const b = this.corps(m.e.id)!, pose = this.sim.pose(b), ghost = b.ghost, suiv = b.next; m.e.pose = pose; const n = this.incarner(m); n.ghost = ghost;
    if (m.e.tow) this.sim.hitch(m.e.tow, m.e.id); if (suiv) this.sim.hitch(m.e.id, suiv); this.sim.wake(m.e.id); this.ponts.reprendre(m.e.id);
  }
  /** Un convoi privé quitte le monde avec ses propriétaires ; ce qui est partagé reste sur place. */
  /** Bien garé hors de la route par quelqu'un parti depuis peu : son convoi reste au bord du monde, vide et fermé. */
  gare(c: Module[]): boolean {
    const f = this.etat.joueurs.get(c[0]!.e.owner), le = f?.vu ?? 0; if (!isCar(c[0]!.e.spec.kind) || Date.now() - le > GARES_MS) return false;
    for (const m of c) {
      const b = this.corps(m.e.id), p = b ? this.sim.pose(b).p : m.e.pose.p; if (!p.every(Number.isFinite) || b && (!b.frozen || b.immerge > 0.04) || this.bac.surLEau(p) || this.ponts.encombre(emprise(b ? this.sim.pose(b) : m.e.pose, m.e.spec, 0.4)) || this.ponts.tient(m.e.id)) return false;
      const d = lieu('depart'); if (d && Math.hypot(p[0] - d.x, p[2] - d.z) < 70) return false; if ((actif ? actif.garages(p[0], p[2], 60).map((g) => g.pont) : PONTS).some((g) => Math.hypot(p[0] - g.x, p[2] - g.z) < 34)) return false; /* la cour d'un garage sert à tout le monde */ const r = nearestRoad(p[0], p[2], 12); if (r && r.dist < r.road.half + m.e.spec.wid / 2) return false;
    }
    let devant = 0; const vus = new Set<string>(); for (const m of this.etat.modules.values()) if (!m.e.tow && isCar(m.e.spec.kind) && m.e.owner !== f!.id && !vus.has(m.e.owner) && !this.sessions.has(m.e.owner) && (this.etat.joueurs.get(m.e.owner)?.vu ?? 0) > le) { vus.add(m.e.owner); devant++; }
    return devant < GARES_MAX;
  }
  /** Convoi dont tout appartient à des parties effacées, sans personne ni affaires d'autrui à bord. */
  private delaisse(c: Module[]) { return c.every((m) => this.etat.parti(m.e.owner) && !this.aBord(m.e.id).length && this.etat.toutDe(m.e.id).every((i) => i.owner === m.e.owner || !i.owner && !i.fret) && !this.bac.enTraversee(m.e.id)); }
  /** Les convois d'une partie effacée quittent le monde avec elle ; elle les retrouve si elle revient. */
  retirer(id: string) { for (const c of this.convoisActifs()) if (c.some((m) => m.e.owner === id) && this.delaisse(c)) this.ranger(c); }
  resteDehors(c: Module[], avance = 0) {
    if (this.delaisse(c)) return false;
    if (c.some((m) => this.sessions.has(m.e.owner) || this.t - (this.absents.get(m.e.owner) ?? -GRACE_CONVOI) < GRACE_CONVOI - avance || this.bac.enTraversee(m.e.id)) || this.departs.tenu(c) || this.gare(c)) return true;
    return (c.some((m) => m.e.access === 'tous') || !isCar(c[0]!.e.spec.kind) && c.some((m) => m.e.access !== 'moi')) && this.departs.partage(c);
  }
  convoisActifs() { const vus = new Set<string>(), out: Module[][] = []; for (const m of this.etat.modules.values()) if (m.actif && !vus.has(m.e.id)) { const c = this.etat.convoi(m.e.id); for (const q of c) vus.add(q.e.id); out.push(c); } return out; }
  /** Au démarrage : seuls les biens partagés réapparaissent, les convois privés attendent leur propriétaire. */
  ouvrir() {
    this.departs.ouvrir(); for (const i of this.etat.objets.values()) this.sim.objet(i.id, i);
    // rien ne se perd : un objet dont le meuble a disparu revient au dépôt de son propriétaire
    for (const i of [...this.etat.objets.values()]) if (i.loc.at === 'meuble' && !this.etat.objets.has(i.loc.meuble) || i.loc.at === 'casier' && !this.posCasier(i.loc)) this.rendre(i, null);
    // en main d'un autre à l'arrêt du serveur, prêt non noté par une version d'avant : il rentre. Un prêt noté attend l'emprunteur, comme après une coupure (prets.ts)
    for (const i of [...this.etat.objets.values()]) if (i.loc.at === 'main' && i.owner && i.owner !== i.loc.player && !i.emprunt) this.rendre(i, null);
    const vus = new Set<string>(); for (const m of this.etat.modules.values()) { if (vus.has(m.e.id)) continue; const c = this.etat.convoi(m.e.id); for (const q of c) vus.add(q.e.id); if (!c.some((q) => this.departs.enRoute(q.e.id)) && this.resteDehors(c)) this.revenirs.demander(c); else this.departs.descendreCharges(c); }
    this.degagement.ouvrir();
  }

  creerModule(kind: ModuleKind, owner: string, name: string, pose: Pose, parts: Parts, color?: string, access: ModuleEnt['access'] = 'amis', modele?: CleModele): Module {
    const e: ModuleEnt = { id: nouvelId('m_'), type: 'module', rev: 1, owner, name, spec: modele ? specModele(modele, color) : defaultSpec(kind, color), pose, tow: null, state: { door: false, curtain: false, deployed: false, lamp: false, parked: true }, access, marks: [], km: 0, parts };
    if (modele && modeleDe(modele).moteur) e.meca = mecaOrigine(parts, modele);
    this.etat.mouvement({ genre: 'creation', joueur: owner, bien: e.id, vers: owner, reference: kind }); return this.etat.ajouterModule(e);
  }
  /** Nom donné d'office, que personne d'autre ne porte. */
  nommer(kind: ModuleKind, n = this.etat.modules.size) { return nomLibre(kind, n, new Set([...this.etat.modules.values()].map((m) => m.e.name))); }
  /** Premier jour d'un voyageur : un utilitaire fatigué attelé à une caravane usée, près de l'hôte s'il y en a un. */
  private doter(f: Fiche, hote: Session | null) {
    const n = f.numero - 1, g = (['utilitaire', 'caravane'] as const).map((k) => ({ spec: defaultSpec(k), lay: layoutOf(defaultSpec(k)) })), /** ni sur un véhicule, ni sur quelqu'un à pied */ autres = [...this.emprises(), ...this.departs.gens()], h = hote && this.posMonde(hote);
    let poses: Pose[] | null = null;
    if (h) { const a = aireSure(h, 60); if (a) poses = placeDans(a, g, autres, [h[0], h[2]]); poses ??= placeRoute(h, g, autres); }
    poses ??= this.trouver(g, autres, h ?? [lieu('depart')!.x, 0, lieu('depart')!.z], h ? undefined : 'depart');
    const teinte = ['#1f5a4c', '#a8642c', '#2f5f73', '#8a3b2e', '#6d7440'][n % 5]!, u = this.creerModule('utilitaire', f.id, this.nommer('utilitaire', n), poses[0]!, tiredParts('utilitaire', n), teinte), c = this.creerModule('caravane', f.id, this.nommer('caravane', n), poses[1]!, tiredParts('caravane', n + 3));
    c.e.tow = u.e.id; f.dote = true; const i = layoutOf(c.e.spec).inside!, sol = layoutOf(c.e.spec).floorY;
    // le strict nécessaire, déjà usé : de quoi poser une lampe et dormir
    const tab = this.etat.creerObjet('tablette', f.id, { at: 'module', module: c.e.id, p: [i.x0 + 0.134, 1.02, 0.75], yaw: Math.PI / 2, on: null }, '#a9825a', 'Hérité');
    this.etat.creerObjet('lit', f.id, { at: 'module', module: c.e.id, p: [0, sol, i.z1 - 0.24], yaw: Math.PI, on: null }, '#6c7a80', 'Hérité');
    this.etat.creerObjet('tasse', f.id, { at: 'module', module: c.e.id, p: [i.x0 + 0.134, 1.07, 0.5], yaw: 0.6, on: tab.id }, '#e9eef0', 'Hérité');
    for (const o of this.etat.objetsDe(c.e.id)) if (o.loc.at === 'module') { const e = checkPlace(c.e.spec, this.etat.objetsDe(c.e.id), o, o.loc.p, o.loc.yaw, o.loc.on); if (e) console.warn('Dotation :', o.def, e); }
    this.etat.noter(f, 'depart', 'Un fourgon qui tousse, une aile d’emprunt, une caisse en plastique pour siège. Il roule. Le reste se retape en chemin.'); f.debut = this.etat.empreinteDebut(f);
  }
  /** Graine rives-01, posée une seule fois à la première ouverture du monde. */
  semer() {
    const d = this.etat.drapeaux; if (d.graine) return; d.graine = true; this.etat.sale('monde', 'drapeaux');
    const P = lieu('poste'); for (const q of premiers()) this.etat.creerObjet(q.def, null, { at: 'monde', p: q.p, yaw: q.yaw }, q.color, q.ou);
    if (P) this.bac.reserve(true);
  }

  /** ./jouer.sh expo : un exemplaire de chaque objet et de chaque pièce à l'embarcadère de l'Est, à prendre librement. Une seule fois par partie. */
  exposer() {
    for (const i of this.etat.objets.values()) if (i.tag.origin === 'Exposition' && i.loc.at === 'monde') i.loc.p[1] = this.sol(i.loc.p) ?? i.loc.p[1];
    const la = new Set([...this.etat.objets.values()].filter((i) => i.tag.origin === 'Exposition').map((i) => i.def)); let n = 0; const pose = (): ItemLoc => { const k = n++; const x = 332 + (k % 20) * 2.3, z = -226 + Math.floor(k / 20) * 2.6; return { at: 'monde', p: [x, this.sol([x, 2.4, z]) ?? 2.1, z], yaw: Math.PI }; };
    for (const d of TOUS_OBJETS) { const l = pose(); if (d !== 'piece' && !la.has(d)) this.etat.creerObjet(d, null, l, itemDef(d).color, 'Exposition'); }
    if (!la.has('piece')) for (const slot of slotsOf('utilitaire')) this.etat.creerObjet('piece', null, pose(), '#d9552b', 'Exposition', { part: { slot, cond: 1, color: '#d9552b' } });
  }

  // -------------------------------------------------------------- arrivée et départ
  entrer(f: Fiche, liaison: Liaison, invite?: string): Session {
    let s = this.sessions.get(f.id), arrive = ''; const hote = invite ? this.etat.parInvitation(invite) : null, hs = hote ? this.sessions.get(hote.id) ?? null : null;
    if (hote && hote.id !== f.id && !f.friends.includes(hote.id)) { f.friends.push(hote.id); if (!hote.friends.includes(f.id)) hote.friends.push(f.id); this.moi(hote); this.info(hote.id, `${f.name} a suivi votre invitation`); arrive = `Vous voilà avec ${hote.name}`; }
    if (!f.dote) this.doter(f, hote && hote.id !== f.id ? hs : null);
    this.absents.delete(f.id); const bilan = this.departs.accueillir(f);
    for (const m of this.etat.possede(f.id)) if (!m.actif && !this.departs.enRoute(m.e.id)) this.revenirs.demander(this.etat.convoi(m.e.id));
    if (s) { s.liaison?.fermer('Partie reprise sur un autre écran'); s.liaison = liaison; s.depart = 0; }
    else {
      s = { f, liaison, depart: 0, file: [], recu: -1, ack: 0, cmd: RIEN, jeune: 0, permis: 0, permisA: this.t, walk: { p: [0, 0, 0], vy: 0, ground: true, crouch: false, aboard: null }, ctl: new WalkerCtl(this.sim), yaw: 0, pitch: 0, siege: null, lit: null, chute: null, immun: new Map(), immunTous: 0,
        emote: 0, sec: [0, 0, 0], actes: new Map(), credit: 30, creditA: this.t, klaxon: { n: COUPS_KLAXON, a: this.t, module: null }, origine: null, dernierDegagement: -1e9 };
      this.replacer(s); this.sessions.set(f.id, s); if (process.env.EXPO) this.mettreAPied(s, [327, 2.3, -227], 1.2);
    }
    Object.assign(s, { file: [], recu: -1, ack: 0, cmd: RIEN, jeune: 0, actes: new Map(), credit: 30 });
    this.decor.preparer(); this.chargerSol(this.posMonde(s)); this.etat.sale('joueurs', f.id);
    const joueurs = new Set([...this.sessions.keys(), ...f.friends]); for (const m of this.etat.modules.values()) if (m.actif) joueurs.add(m.e.owner);
    for (const m of this.etat.modules.values()) if (m.actif) m.e.pose = this.sim.pose(this.corps(m.e.id)!);
    const hello: Hello = { ciel: cielImpose(), you: f.id, now: this.t, me: this.etat.prive(f), players: [...joueurs].flatMap((k) => { const q = this.etat.joueurs.get(k); return q ? [this.etat.public(q, this.present(k))] : []; }), modules: this.partage.accueillir(s, [...this.etat.modules.values()].filter((m) => m.actif).map((m) => m.e)),
      items: this.portee.ouvrir(s), bac: this.partage.bac(s, this.etat.bac), ferry: this.bac.phase, traversees: this.bac.phases(), ponts: this.ponts.phases().map((f) => this.partage.pont(s!, f)), invite: f.code, spawn: this.selfDe(s), travaux: this.travaux.vue(f.id), ...(this.etat.volOuvert && { vol: true as const }), recolte: this.recolte.ouverte, gisements: this.recolte.etats(s), carte: this.recolte.carte(f) };
    liaison.envoyer('hello', hello); this.decor.annoncer(s); this.trocs.rappeler(f.id); this.duos.oublier(f.id); if (arrive) this.info(f.id, arrive); if (bilan) this.info(f.id, bilan); if (this.revenirs.attendu(f.id)) this.info(f.id, (this.revenirs.gene(f.id) ? 'Quelqu’un se tient sur votre place' : 'Votre place est prise') + '. On gare votre convoi tout près, un instant'); { const n = this.etat.possede(f.id).reduce((k, m) => k + (m.e.mots?.length ?? 0), 0); if (n) this.info(f.id, n > 1 ? `${n} mots vous attendent sous l’essuie-glace` : 'Un mot vous attend sous l’essuie-glace'); }
    this.diffuser('player', this.etat.public(f, true), (q) => q !== s); const main = this.etat.tenu(f.id); if (main) this.portee.dire(main, s);
    return s;
  }
  /** Remet le joueur exactement où il était, ou au plus près si la place n'existe plus. */
  private replacer(s: Session) {
    const pos = s.f.position, w = pos?.s; if (!pos || !w) { const u = this.etat.possede(s.f.id).find((m) => isCar(m.e.spec.kind) && m.actif); if (u && !this.occupant(u.e.id, 0)) { s.siege = { module: u.e.id, seat: 0 }; return; } }
    if (w?.seat) {
      const m = this.etat.modules.get(w.seat.module);
      if (m?.actif && this.droit(s.f.id, m) && this.corps(m.e.id)!.lay.seats[w.seat.seat]) { s.siege = { ...w.seat }; s.yaw = w.yaw; if (!this.ponts.tient(m.e.id) && ![...this.sessions.values()].some((q) => q !== s && q.siege?.module === w.seat!.module && q.siege.seat === w.seat!.seat)) return; this.sortir(s); return; }
    } else if (w?.aboard && this.etat.modules.get(w.aboard)?.actif && !this.ponts.tient(w.aboard) && this.corps(w.aboard)!.lay.inside) { s.walk = { p: [...w.p], vy: 0, ground: true, crouch: false, aboard: w.aboard }; s.yaw = w.yaw; s.sec = [...pos!.monde]; return; }
    const p = pos?.monde ?? [lieu(s.f.aire)!.x, lieu(s.f.aire)!.y, lieu(s.f.aire)!.z] as Vec3; this.chargerSol(p);
    if (w && !w.seat && !w.aboard && !this.bac.surLEau(p)) { const y = this.sol(p, 0.6, 0.6); if (y !== null && this.debout([p[0], Math.max(y, p[1]) + 0.02, p[2]]) && !this.remontee.dessous(p)) { this.mettreAPied(s, p, pos!.cap); return; } }
    this.mettreAPied(s, this.placeSure(p), pos?.cap ?? 0); const dans = w?.seat?.module ?? w?.aboard; const vient = dans && this.etat.modules.get(dans); if (vient && !vient.actif && !this.departs.enRoute(dans!)) this.revenirs.retenir(s, pos!, dans!);
    const u = !w && this.etat.possede(s.f.id).find((m) => isCar(m.e.spec.kind) && this.revenirs.cherche(m.e.id)); if (u) { const a = this.positionDe(s); this.revenirs.retenir(s, { ...a, s: { ...a.s, seat: { module: u.e.id, seat: 0 } } }, u.e.id); } // premier jour, l'aire est pleine
  }
  /** Son convoi vient de reparaître : il retrouve son siège, ou l'intérieur. */
  rasseoir(s: Session, avant: Position) { s.f.position = avant; this.replacer(s); }
  quitter(id: string, liaison: Liaison) {
    const s = this.sessions.get(id); if (!s || s.liaison !== liaison) return; // un autre écran a déjà repris la partie
    this.departs.lacher(s); s.liaison = null; s.depart = this.t; s.file = []; s.f.position = this.revenirs.position(s) ?? this.positionDe(s); s.f.vu = Date.now(); this.absents.set(id, this.t); this.etat.sale('joueurs', id);
    this.diffuser('player', this.etat.public(s.f, false)); const i = this.etat.tenu(id); if (i) this.portee.effacer(i.id);
  }
  /** Une charge confiée ne reste pas dans les bras d'un absent : posée à ses pieds, un compagnon peut la reprendre. */
  poserCharge(i: ItemEnt, w: Vec3) { const q = this.placeSeche(w); this.deplacer(i, { at: 'monde', p: [q[0], this.sol(q) ?? q[1], q[2]], yaw: 0 }); }
  /** Délai écoulé : la place se libère, un objet emprunté retourne d'où il vient. */
  private liberer(s: Session) {
    s.f.position = this.revenirs.position(s) ?? this.positionDe(s); const i = this.etat.tenu(s.f.id); if (i?.fret) this.poserCharge(i, this.posMonde(s)); else if (i && !i.emprunt && i.owner !== s.f.id) { this.rendre(i, s.origine); const f = i.owner ? this.etat.joueurs.get(i.owner) : null; if (f) this.departs.rendu(f, s.f.id, i); }
    s.ctl.free(); this.sessions.delete(s.f.id); this.absents.set(s.f.id, this.t); this.etat.sale('joueurs', s.f.id);
  }
  /** Fait sortir quelqu'un du monde tout de suite, sans délai de grâce : sa partie va être effacée. */
  congedier(id: string, raison: string) { const s = this.sessions.get(id); if (!s) return; const l = s.liaison; if (l) { this.quitter(id, l); l.fermer(raison); } this.liberer(s); rendrePrets(this, (j) => j === id); }
  rendre(i: ItemEnt, o: ItemLoc | null) {
    if (o?.at === 'meuble') { const m = this.etat.objets.get(o.meuble); if (m && m.owner === i.owner && !this.etat.objetsDe(m.id).some((q) => q.loc.at === 'meuble' && q.loc.rang === o.rang)) return this.deplacer(i, o); }
    if (o?.at === 'casier') { const m = this.etat.modules.get(o.module); if (m && m.e.owner === i.owner && this.posCasier(o) && !dansCasier(this.etat.objetsDe(o.module), o.module, o.casier).some((q) => q.loc.at === 'casier' && q.loc.rang === o.rang)) return this.deplacer(i, o); }
    if (o?.at === 'monde') return this.deplacer(i, o);
    if (o?.at === 'module') { const m = this.etat.modules.get(o.module); if (m && !checkPlace(m.e.spec, this.etat.objetsDe(o.module), i, o.p, o.yaw, o.on)) return this.deplacer(i, o); }
    this.deplacer(i, i.owner ? { at: 'consigne', player: i.owner } : { at: 'monde', p: this.placeSure(lieu('depart') ? [lieu('depart')!.x, lieu('depart')!.y, lieu('depart')!.z] : [0, 0, 0]), yaw: 0 });
  }

  // -------------------------------------------------------------- commandes
  recevoir(s: Session, m: InputMsg) {
    m.c.forEach((c, i) => { const n = m.s + i; if (n > s.recu) { s.recu = n; s.file.push({ s: n, c }); } });
    if (s.file.length > FILE_MAX) { const k = s.file.splice(0, s.file.length - FILE_MAX); s.ack = k[k.length - 1]!.s; }
  }
  private modulesOuverts = (s: Session) => { const out: Mod[] = []; for (const m of this.sim.mods.values()) { const e = this.etat.modules.get(m.id); if (e && this.droit(s.f.id, e) && !this.ponts.tient(m.id)) out.push(m); } return out; };
  private entite = (id: string) => this.etat.modules.get(id)?.e;
  private avancer(s: Session) {
    const dep = !s.siege && !s.walk.aboard ? this.bac.elan(s.walk.p) : null, surBac = !!dep;
    if (!s.siege && !s.walk.aboard) s.walk.p[1] += this.ponts.elan(s.walk.p);
    // à pied, une file longue se rattrape à deux commandes par pas, dans la limite du temps perdu : en envoyer deux fois plus ne fait pas marcher deux fois plus vite. 2 % de marge : une horloge un peu rapide se vide toujours
    s.permis = Math.min(FILE_MAX, s.permis + Math.max(0, this.t - s.permisA) / PAS * 1.02); s.permisA = this.t; let k = s.siege || s.file.length <= 7 || s.permis < 2 ? 1 : 2, plat = dep && (dep.x || dep.z) ? dep : null;
    if (plat && Math.hypot(plat.x, plat.z) > 0.5) { s.walk.p[0] += plat.x; s.walk.p[2] += plat.z; plat = null; } // horloge rattrapée après un à-coup : on suit le pont d'un bloc
    if (!s.file.length) { s.jeune++; if (s.siege || !surBac) return; if (plat && !s.chute) { s.walk.p[0] += plat.x; s.walk.p[2] += plat.z; } return; }
    while (k-- && s.file.length) {
      const e = s.file.shift()!, c = e.c; s.permis = Math.max(0, s.permis - 1); s.ack = e.s; s.cmd = c; s.jeune = 0; s.yaw = c[4]; s.pitch = c[5];
      if (s.siege) continue;
      if (this.couche(s)) { const bouge = Math.hypot(c[1], c[2]) > 0.2 || !!(c[0] & BTN.jump); if (!bouge) { s.lit!.libre = true; continue; } if (!s.lit!.libre) continue; s.lit = null; }
      if (s.chute) { if (c[0] & BTN.jump && this.t - s.chute.debut > 700) s.chute.until = this.t; continue; }
      const avant = s.walk.aboard, tour = s.ctl.step(s.walk, { fwd: c[1], side: c[2], run: !!(c[0] & BTN.run), jump: !!(c[0] & BTN.jump), crouch: !!(c[0] & BTN.crouch), yaw: c[4] }, this.modulesOuverts(s), this.entite, this.etat.objetsDe, plat); plat = null;
      if (tour) s.yaw = wrap(s.yaw + tour);
      if (avant !== s.walk.aboard) this.etat.sale('joueurs', s.f.id);
      // chute du bord du monde ou position corrompue
      if (!s.walk.p.every(Number.isFinite)) this.mettreAPied(s, this.placeSure(s.sec));
    }
  }
  private conduite = (h: Mod): Drive | null => {
    if (h.carried || !isCar(h.spec.kind)) return null; const s = this.conducteur(h.id); if (!s?.liaison) { const d = this.departs.guider(h); if (d) return d; } if (!s) return null;
    const v = this.sim.speed(h); this.dernierPilote.set(h.id, s.f.id);
    return driveSans(s.cmd, s.jeune, v, !!s.liaison); // la prédiction du client suit la même règle après une image figée
  };
  /** Joueur responsable d'un convoi : son conducteur, sinon le dernier à l'avoir conduit, sinon son propriétaire. */
  responsable(m: Mod) { const h = this.sim.head(m.id) ?? m; return this.conducteur(h.id)?.f.id ?? this.dernierPilote.get(h.id) ?? h.owner; }

  // -------------------------------------------------------------- pas de simulation
  pas() {
    const debut = performance.now(); this.tick++; this.t += PAS; let r = this.reel();
    // horloge du système reculée : le monde continue sur la sienne, sinon délais, protections et bac resteraient bloqués d'autant
    if (r < this.t - 5000) { this.etat.epoque = Date.now() - this.t; this.etat.sale('monde', 'epoque'); r = this.t; }
    if (Math.abs(r - this.t) > 250) this.t = r; else if (r - this.t > 40) this.t += (r - this.t - 40) * 0.1; // des pas ont été perdus : l'heure se rattrape en douceur, les autres ne voient pas de saut
    this.bac.marcher(); this.ponts.avancer();
    for (const s of this.sessions.values()) this.avancer(s);
    this.sim.tenir = true; this.sim.step(this.conduite); this.chocs.apres();
    const parts = Math.min(5, 2 + (this.sessions.size >> 3)); /* un sol neuf arrive par morceaux, plus vite quand il y a du monde */ if (this.tick % 4 === 0) this.sim.focus(this.points(), 130, 1, undefined, parts); else this.sim.etaler(parts);
    if (this.tick % 20 === 0) this.lent();
    if (this.tick % 15 === 7) this.renverses.annoncer();
    if (this.tick % 20 === 10) this.degagement.veiller(); this.degagement.chercher();
    if (this.tick % 6 === 1) this.duos.veiller();
    if (this.tick % 60 === 35) this.butin.veiller();
    if (this.tick % 60 === 50) this.secrets.veiller();
    if (this.tick % 60 === 5) this.decor.veiller();
    if (this.tick % 1200 === 700) veillerPrets(this);
    if (this.tick % 3600 === 1500) this.rangement.veiller(true); if (!this.revenirs.avancer()) this.departs.avancer();
    if (this.tick % 3 === 1) this.recolte.veiller();
    if (this.tick % 300 === 11) this.recolte.repousser(); if (this.tick % 30 === 13) this.recolte.suivre();
    if (this.tick % 3 === 0) { this.portee.veiller(this.tick); this.instantane(); }
    this.durees[this.kn++ % this.durees.length] = performance.now() - debut;
  }
  mesures() { const n = Math.min(this.kn, this.durees.length), d = [...this.durees.subarray(0, n)].sort((a, b) => a - b), a = (v: number) => Math.round(v * 100) / 100; return n ? { moyenne: a(d.reduce((x, y) => x + y, 0) / n), p95: a(d[Math.floor(n * 0.95)]!), max: a(d[n - 1]!) } : { moyenne: 0, p95: 0, max: 0 }; }

  /** Trois fois par seconde : kilomètres, arrêts, découvertes, départs, sauvetages. */
  private lent() {
    this.sim.wetness = wetnessAt(this.t);
    for (const m of this.sim.mods.values()) {
      const e = this.etat.modules.get(m.id)!, p = this.sim.pose(m).p, a = this.vuA.get(m.id), tete = !m.tow;
      if (!m.carried && a && !m.frozen && !this.chocs.tasse(m.id)) { const d = dist(a, p); if (d > 0.05 && d < 25) { e.e.km += d / 1000; this.bouge.add(m.id); for (const i of this.etat.toutDe(m.id)) { i.tag.km += d / 1000; this.etat.sale('objets', i.id); } this.etat.sale('modules', m.id); } }
      this.vuA.set(m.id, p);
      if (this.fige.get(m.id) !== m.frozen) {
        this.fige.set(m.id, m.frozen); if (tete) e.e.state.parked = m.frozen || !!this.ponts.tient(m.id); if (m.frozen || tete) this.majModule(e);
        if (m.frozen && this.bouge.delete(m.id)) for (const i of this.etat.toutDe(m.id)) this.majObjet(i);
      }
      // en roulant, portes et auvents se referment d'eux-mêmes
      if (!m.frozen && !m.carried && Math.abs(this.sim.speed(m)) > 1.5 && (e.e.state.door || e.e.state.deployed)) { e.e.state.door = false; e.e.state.deployed = false; this.majModule(e); }
      if (!m.carried) this.inondation(m, e);
      if (tete && !m.carried) { // le lac rend toujours les convois, une fois au fond
        const c = this.sim.chain(m.id), noye = c.some((q) => { const y = this.sim.pose(q).p[1]; return !Number.isFinite(y) || q.inonde >= 1 && q.immerge > 1; }), perdu = c.some((q) => !Number.isFinite(this.sim.pose(q).p[1]));
        if (!noye) this.eau.delete(m.id); else { const k = (this.eau.get(m.id) ?? 0) + 1; this.eau.set(m.id, k); if (k > 60 || perdu) { this.eau.delete(m.id); this.repecher(this.etat.convoi(m.id)); } }
      }
    }
    for (const m of [...this.sim.mods.values()]) if (!m.tow && !m.carried && !this.ponts.tient(m.id) && !this.bac.enTraversee(m.id)) this.remontee.convoi(m.id); this.remontee.oublier(this.sim.mods);
    for (const s of [...this.sessions.values()]) {
      if (!s.liaison) { if (this.t - s.depart > GRACE_SIEGE) this.liberer(s); continue; }
      const p = this.posMonde(s), f = aireSure(p); if (f && s.f.aire !== f.id) { s.f.aire = f.id; this.etat.sale('joueurs', s.f.id); }
      this.remontee.joueur(s);
      this.decouvrir(s, p); if (this.tick % 60 === 0) this.recolte.devoiler(s);
    }
    this.departs.suivre(); this.trocs.surveiller(); this.travaux.suivre(1 / 3); this.quetes.suivre(); this.bac.region(); this.bac.reserve(); this.ponts.veiller(); vivre(this, 1 / 3);
    if (this.tick % 300 === 0) for (const c of this.convoisActifs()) { const tenu = this.departs.tenu(c); if (tenu || this.resteDehors(c, 30_000)) { this.departs.oublierAvis(c); this.departs.voirie(c); this.departs.porte(c); } else this.departs.retirer(c, (a) => !this.resteDehors(c, a)); }
  }
  /** Un véhicule à l'eau : on prévient, puis le moteur étouffé s'abîme. */
  private mouille = new Map<string, number>();
  private inondation(m: Mod, e: Module) {
    const n = this.mouille.get(m.id) ?? 0, dire = (t: string) => { for (const s of this.aBord(m.id)) this.info(s.f.id, t); };
    if (m.immerge < 0.04) { if (n && m.inonde < 0.05) { this.mouille.delete(m.id); if (n > 1 && isCar(m.spec.kind)) dire('Le moteur est sec. Il repart, mais il a souffert'); } return; }
    if (!n && m.inonde > 0.05) { this.mouille.set(m.id, 1); dire('Ça prend l’eau ! Regagnez la rive, ou descendez et nagez'); }
    if (n < 2 && m.noye) { this.mouille.set(m.id, 2); const k = e.e.parts.moteur; if (k && isCar(m.spec.kind)) { k.cond = Math.max(0.15, k.cond - 0.25); this.sim.setParts(m.id, e.e.parts); this.majModule(e); dire('Le moteur est noyé'); } }
  }
  repecher(c: Module[]) {
    const p = this.sim.pose(this.corps(c[0]!.e.id)!).p, q: Vec3 = p.every(Number.isFinite) ? p : [0, 0, 0];
    this.poserConvoi(c, this.trouver(this.gabarits(c), this.emprises(new Set(c.map((m) => m.e.id))), q));
    for (const m of c) for (const s of this.aBord(m.e.id)) this.info(s.f.id, 'Le treuil du dépanneur a remonté le convoi sur la berge');
    for (const m of c) this.travaux.choc(m.e.id, 5); // ce qui a pris l'eau n'est plus neuf
  }
  private decouvrir(s: Session, p: Vec3) {
    const f = lieuProche(p); if (!f || s.f.journal.some((j) => j.key === 'lieu-' + f.id)) return;
    this.etat.noter(s.f, 'lieu-' + f.id, f.label); if (f.id !== 'depart') this.etat.solde(s.f, 10, 0, { genre: 'decouverte', reference: f.id }); this.moi(s.f);
  }

  // -------------------------------------------------------------- instantanés
  private instantane() {
    const k = this.tick / 3, mods: { s: ModSnap; p: Vec3; fige: boolean; tete: string }[] = [], pl: { s: PlaySnap; p: Vec3 }[] = [];
    for (const m of this.sim.mods.values()) {
      const { p, q } = this.sim.pose(m), v = m.body.linvel(), w = m.body.angvel(), h = this.sim.head(m.id)!, c = this.conducteur(h.id), frein = c ? c.jeune > 15 || c.cmd[3] > 0.05 || !!(c.cmd[0] & BTN.hand) || c.cmd[1] < 0 && this.sim.speed(h) > 0.8 : false, recul = !!c && !frein && engage(c.cmd, this.sim.speed(h));
      mods.push({ s: [m.id, ...p, ...q, v.x, v.y, v.z, w.x, w.y, w.z, m.steer, frein ? 1 : recul ? 2 : 0], p, fige: m.frozen, tete: h.id });
    }
    for (const s of this.sessions.values()) if (s.liaison) {
      const p = this.posMonde(s), m = s.siege && this.corps(s.siege.module)!.lay.seats[s.siege.seat]!, lit = this.couche(s) ? s.lit : null, l: Vec3 = m ? [m.x, m.y, m.z] : lit ? lit.p : s.walk.p, marche = !lit && !s.siege && !s.chute && Math.hypot(s.cmd[1], s.cmd[2]) > 0.1 && s.jeune < 10;
      pl.push({ p, s: [s.f.id, ...l, lit ? lit.yaw : s.yaw, s.pitch, s.siege?.module ?? s.walk.aboard ?? '', s.siege?.seat ?? -1, (s.walk.ground ? 1 : 0) | (s.walk.crouch ? 2 : 0) | (s.chute ? 4 : 0) | (s.chute?.plat ? 8 : 0) | (marche ? 16 : 0) | (marche && s.cmd[0] & BTN.run ? 32 : 0) | (s.emote > this.t ? 64 : 0) | (lit ? 128 : 0) | (lit?.creux ? 256 : 0)] });
    }
    for (const s of this.sessions.values()) if (s.liaison) {
      const p = this.posMonde(s), mien = s.siege ? this.sim.head(s.siege.module)?.id : null;
      const snap: Snap = { t: this.t, ack: s.ack, ...(s.siege ? { file: s.file.length } : null), self: this.selfDe(s), mods: [], pl: [] }, droit = new Map<string, boolean>();
      for (const m of mods) { const d = dist(m.p, p); if (!this.partage.suivre(s, m.s[0], m.tete, d, droit)) continue; const n = m.tete === mien ? 1 : m.fige ? (d < 450 ? 10 : 40) : d < 160 ? 1 : d < 450 ? 2 : 20; if (k % n === 0) snap.mods.push(m.s); }
      for (const q of pl) {
        // hors de la carte s'il ne partage pas sa place, ou si quelqu'un de son convoi ne la partage pas ; loin, rien ne part
        const d = dist(q.p, p), n = d < 300 ? 1 : d < 900 ? 2 : 20, dit = this.partage.voit(s.f.id, q.s[0]) && (!q.s[6] || droit.get(this.sim.head(q.s[6])?.id ?? '') !== false); if (!dit && (d > VUE || q.s[6] && !this.partage.connait(s, q.s[6])) || k % n) continue; if (dit) snap.pl.push(q.s); else { const v: PlaySnap = [...q.s]; v[8] |= DISCRET; snap.pl.push(v); }
      }
      s.liaison.envoyer('snap', snap);
    }
  }
  /** Sauvegarde périodique : positions des présents et des convois en mouvement. */
  async autosave() {
    for (const s of this.sessions.values()) { s.f.position = this.revenirs.position(s) ?? this.positionDe(s); this.etat.sale('joueurs', s.f.id); }
    for (const m of this.sim.mods.values()) if (!m.frozen) { this.etat.modules.get(m.id)!.e.pose = this.sim.pose(m); this.etat.sale('modules', m.id); }
    this.bac.noter(); await this.etat.sauver();
  }
}
