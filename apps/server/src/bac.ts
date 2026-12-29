/** Bacs : réparation coopérative persistante de celui du départ, puis traversées cycliques pour toujours. */
import type { ItemEnt, Vec3 } from '@roader/content';
import type { FerryPhase } from '@roader/protocol';
import { ferryAt } from '@roader/physics';
import { actif, BACS, FERRY, ground, niveauEau, suiviBacs, suivreBacs, surfaceY, surLeBac, type FicheBac } from '@roader/world';
import type { Module } from './etat.ts';
import { chevauche, emprise, lieu, obstacles, quais, type Emprise } from './lieux.ts';
import type { Partie, Session } from './partie.ts';
import { refuser } from './valide.ts';

const PATIENCE = 20_000, PAR_PERSONNE = 2;
/** Un bac et sa navette : escale, embarquement, traversée, accostage. */
class Navette {
  x: number; z: number; dx = 0; dz = 0; portes: string[] = []; /** place d'accostage de chacun : le corps porté ne bouge qu'au pas suivant, trop tard si l'horloge a sauté */ private vers = new Map<string, Vec3>();
  constructor(protected p: Partie, readonly b: FicheBac, public phase: FerryPhase) { const q = ferryAt(phase, p.t, b); this.x = q.x; this.z = q.z; p.sim.moveFerry(b.id, q.x, q.z); }
  sur(p: Vec3) { return surLeBac(p, this.x, this.z, this.b); }
  /** Était sur le pont avant ce pas : seule question juste pour savoir qui suit le bac. */
  portait(p: Vec3) { return surLeBac(p, this.x - this.dx, this.z - this.dz, this.b); }
  get vide() { return !this.phase.moving && ![...this.p.sessions.values()].some((s) => this.sur(this.p.posMonde(s))) && ![...this.p.sim.mods.values()].some((m) => this.sur(this.p.sim.pose(m).p)); }

  avancer(active: boolean) {
    this.dx = this.dz = 0; const t = this.p.t; if (!active) return;
    if (!this.phase.moving) { if (t - this.phase.t0 > this.b.dwell * 1000) this.partir(t); return; }
    const q = ferryAt(this.phase, t, this.b); this.dx = q.x - this.x; this.dz = q.z - this.z; this.x = q.x; this.z = q.z; const sim = this.p.sim; sim.moveFerry(this.b.id, q.x, q.z);
    this.vers.clear(); for (const id of this.portes) { const m = sim.mods.get(id); if (!m) continue; if (q.done) { const a = sim.pose(m).p; this.vers.set(id, [a[0] + this.dx, a[1], a[2] + this.dz]); } sim.porter(m, this.dx, 0, this.dz); }
    if (q.done) this.accoster(t);
  }
  /** Le pont doit être net : un convoi à cheval sur la rampe retarde le départ, puis il est reposé sur le quai. */
  private partir(t: number) {
    const b = this.b, pont: Emprise = { x: this.x, z: this.z, hx: b.len / 2, hz: b.wid / 2, yaw: b.yaw }, dedans: Module[][] = [], cheval: Module[][] = [];
    for (const c of this.p.convoisActifs()) {
      const e = c.map((m) => { const k = this.p.corps(m.e.id)!, q = this.p.sim.pose(k); return Math.abs(q.p[1] - b.deckY) < 2.5 ? emprise(q, m.e.spec) : null; });
      if (!e.some((q) => q && chevauche(q, pont))) continue;
      (e.every((q) => q && tenir(q, pont)) ? dedans : cheval).push(c);
    }
    if (cheval.length && t - this.phase.t0 < b.dwell * 1000 + PATIENCE) return;
    for (const c of cheval) { this.p.repecher(c); }
    this.portes = dedans.flat().map((m) => m.e.id); for (const id of this.portes) this.p.sim.carry(this.p.corps(id)!, true);
    this.passer({ ...this.phase, moving: true, t0: t });
  }
  protected accoster(t: number) {
    for (const id of this.portes) { const m = this.p.corps(id); if (!m) continue; const q = this.p.sim.pose(m), v = this.vers.get(id); this.p.sim.carry(m, false); this.p.sim.setPose(m, v ? { p: v, q: q.q } : q); this.p.chocs.menager([id]); }
    this.portes = []; this.passer({ ...this.phase, from: this.phase.from === 'ouest' ? 'est' : 'ouest', moving: false, t0: t });
  }
  protected passer(f: FerryPhase) { this.phase = f; this.p.diffuser('ferry', f); }
}
/** Le bac du départ, à réparer et gardé en mémoire, et ceux des autres bourgs, en service dès qu'on s'en approche. */
export class TraverseeBac extends Navette {
  private manque = 0; private autres = new Map<string, Navette>(); private vu = -1;
  constructor(p: Partie) {
    const f = p.etat.ferry, a = f.x ? f : null, moving = !!a?.moving; super(p, FERRY, { from: moving ? (f.from === 'ouest' ? 'est' : 'ouest') : f.from, moving: false, t0: p.t });
    if (a && moving) {
      // arrêt du serveur en pleine traversée : le bac accoste et emmène ce qu'il portait
      const d = [this.x - a.x, this.z - a.z] as const, sur = (v: Vec3) => surLeBac(v, a.x, a.z);
      for (const m of p.etat.modules.values()) if (sur(m.e.pose.p)) { m.e.pose.p = [m.e.pose.p[0] + d[0], m.e.pose.p[1], m.e.pose.p[2] + d[1]]; p.etat.sale('modules', m.e.id); }
      for (const j of p.etat.joueurs.values()) if (j.position && sur(j.position.monde)) { const w = j.position; w.monde = [w.monde[0] + d[0], w.monde[1], w.monde[2] + d[1]]; if (!w.s.aboard && !w.s.seat) w.s.p = [...w.monde]; p.etat.sale('joueurs', j.id); }
    }
  }
  private get tous(): Navette[] { return [this, ...this.autres.values()]; }
  /** `vers` : endroit où quelqu'un va être posé, son bac doit déjà y être. Bacs des bourgs voisins, d'après les joueurs et les véhicules présents. Un bac en route ou chargé reste en service. */
  region(vers?: Vec3) {
    const p = this.p; suivreBacs([...(vers ? [vers] : []), ...[...p.sessions.values()].map((s) => p.posMonde(s)), ...[...p.sim.mods.values()].map((m) => p.sim.pose(m).p)].map((w) => [w[0], w[2]] as const), (id) => { const n = this.autres.get(id); return !!n && !n.vide; });
    if (this.vu === suiviBacs.version) return; this.vu = suiviBacs.version; p.sim.suivreBacs();
    for (const id of [...this.autres.keys()]) if (!BACS.some((b) => b.id === id)) this.autres.delete(id);
    for (const b of BACS) if (b.id !== FERRY.id && !this.autres.has(b.id)) { const n = new Navette(p, b, { id: b.id, from: 'ouest', moving: false, t0: p.t }); this.autres.set(b.id, n); p.diffuser('ferry', n.phase); }
  }
  phases(): FerryPhase[] { return [...this.autres.values()].map((n) => n.phase); }
  /** Avance, pendant ce pas, du pont qui porte ce point ; `null` hors d'un bac. */
  elan(p: Vec3) { const n = this.tous.find((q) => q.portait(p)); return n ? { x: n.dx, z: n.dz } : null; }
  /** Sur le pont d'un bac, quel qu'il soit. */
  surUnBac(p: Vec3) { return this.tous.some((n) => n.sur(p)); }
  /** Point au-dessus du lac, sans quai ni bac immobile dessous. */
  surLEau(p: Vec3) {
    const eau = niveauEau(p[0], p[2]); if (eau === null || ground(p[0], p[2]).y > eau + 0.2 || this.tous.some((n) => n.sur(p) && !n.phase.moving)) return false;
    const e: Emprise = { x: p[0], z: p[2], hx: 0.1, hz: 0.1, yaw: 0 }; return !obstacles(p[0], p[2], 1, p[1]).some((o) => chevauche(e, o));
  }
  enTraversee(id: string) { return this.tous.some((n) => n.phase.moving && n.portes.includes(id)); }
  marcher() { this.avancer(this.p.etat.bac.active); for (const n of this.autres.values()) n.avancer(true); }
  protected override passer(f: FerryPhase) { super.passer(f); this.noter(); }
  protected override accoster(t: number) {
    super.accoster(t);
    if (this.phase.from === 'est') for (const s of this.p.sessions.values()) if (s.liaison && this.sur(this.p.posMonde(s)) && this.p.etat.noter(s.f, 'plaque-ponton', 'Sous le ponton de l’Est, une plaque : « Carrosserie rare, troisième épave du garage, sous la bâche ».')) this.p.moi(s.f);
  }
  noter() { if (!this.p.etat.bac.active) return; this.p.etat.ferry = { ...this.phase, x: this.x, z: this.z }; this.p.etat.sale('monde', 'ferry'); }

  /** Il reste toujours des demi-modules au poste : pour réparer le bac, puis pour la part de chaque nouveau venu. */
  reserve(tout = false) {
    const l = lieu('poste'); if (!l || !tout && actif && !actif.apprete(l.x, l.z)) return; // personne au départ : son canton oublié se refait à part, pas ici trois fois par seconde
    const la = [...this.p.etat.objets.values()].filter((i) => i.def === 'demibatterie' && !i.owner && i.loc.at === 'monde' && Math.hypot(i.loc.p[0] - l.x, i.loc.p[2] - l.z) < l.r);
    // la dalle du poste est au-dessus du terrain nu : une batterie posée au ras du terrain y serait enterrée, câbles seuls visibles
    for (const i of la) if (i.loc.at === 'monde') { const [x, y, z] = i.loc.p, sol = surfaceY(x, z); if (y < sol) this.p.deplacer(i, { ...i.loc, p: [x, sol + 0.03, z] }); }
    if (la.length >= 2) { this.manque = 0; return; } if (!tout && ++this.manque < 60) return; this.manque = 0;
    const places = FERRY.reserve.length ? FERRY.reserve.map((q) => ({ ...q, y: Math.max(q.y, surfaceY(q.x, q.z)) + 0.03 })) : [0.4, 1.9].map((z) => ({ x: l.x + 4.4, y: l.y + 0.03, z: l.z + z, yaw: Math.PI / 2 }));
    for (const q of places) if (!la.some((i) => i.loc.at === 'monde' && Math.hypot(i.loc.p[0] - q.x, i.loc.p[2] - q.z) < 0.6)) this.p.majObjet(this.p.etat.creerObjet('demibatterie', null, { at: 'monde', p: [q.x, q.y, q.z], yaw: q.yaw }, '#d2b62c', 'Poste électrique'));
  }
  peutPrendre(joueur: string) { let n = 0; for (const i of this.p.etat.objets.values()) if (i.def === 'demibatterie' && i.owner === joueur && i.loc.at !== 'installe') n++; const f = this.p.etat.joueurs.get(joueur); return n + (f ? this.p.etat.batteries(f) : 0) < PAR_PERSONNE; }
  /** Le bac marche déjà : la batterie rejoint sa réserve à quai. Même salaire et même plafond que pour la réparation, une seule fois par personne. */
  private rechange(s: Session, i: ItemEnt, part: number): string {
    const e = this.p.etat, nom = FERRY.nom.replace(/^Bac/, 'bac'); i.owner = null; i.state.on = false; this.p.deplacer(i, { at: 'installe', site: 'bac' }); e.mouvement({ genre: 'installation', joueur: s.f.id, bien: i.id, de: s.f.id, vers: 'bac' }); s.f.batteries = part; e.solde(s.f, 60, 0, { genre: 'contribution', reference: i.id });
    const fini = part >= PAR_PERSONNE; e.noter(s.f, 'rechange-bac', fini ? `Le ${nom} a deux batteries de rechange de plus, apportées par la route.` : `Le ${nom} manque de batteries de rechange. Une de rangée, encore une.`, fini); this.p.moi(s.f); return fini ? 'Réserve du bac complétée, merci' : 'Batterie de rechange rangée. Encore une';
  }
  /** L'état du bac, à chacun selon ce qu'il peut savoir. */
  montrer() { for (const s of this.p.sessions.values()) s.liaison?.envoyer('bac', this.p.partage.bac(s, this.p.etat.bac)); }
  installer(s: Session, i: ItemEnt) {
    const b = this.p.etat.bac, q = this.p.posMonde(s), e = this.p.etat;
    if (i.def !== 'demibatterie') refuser('Le bac attend un demi-module de batterie');
    if (!quais().some((k) => Math.hypot(k[0] - q[0], k[2] - q[2]) < 62)) refuser('Le coffret électrique est sur le quai du bac');
    const part = e.batteries(s.f); if (part >= PAR_PERSONNE) refuser('Vous avez déjà apporté vos deux batteries. Celle-ci reste à vous');
    const n = b.slots.indexOf(null); if (n < 0 || b.active) return this.rechange(s, i, part + 1);
    // pièce consommée, contribution et mise en service partent dans la même sauvegarde
    i.owner = null; i.state.on = true; this.p.deplacer(i, { at: 'installe', site: 'bac' }); b.slots[n] = { item: i.id, by: s.f.id, name: s.f.name }; b.rev++; e.sale('monde', 'bac');
    e.mouvement({ genre: 'installation', joueur: s.f.id, bien: i.id, de: s.f.id, vers: 'bac' }); s.f.batteries = part + 1; e.solde(s.f, 60, 0, { genre: 'contribution', reference: i.id });
    e.noter(s.f, 'bac', `Le ${FERRY.nom.replace(/^Bac/, 'bac')} est hors tension. Il lui faut deux demi-modules de batterie, en réserve au poste électrique.`, false); this.p.moi(s.f);
    if (b.slots.includes(null)) { this.montrer(); this.p.diffuser('ev', { k: 'info', text: 'Un demi-module est installé dans le bac. Il en manque un' }); return 'Un demi-module en place. Il en manque un'; }
    b.active = true; b.since = this.p.t; this.phase = { from: this.phase.from, moving: false, t0: this.p.t }; this.noter();
    for (const j of e.joueurs.values()) if (b.slots.some((k) => k?.by === j.id) || j.journal.some((k) => k.key === 'bac')) { e.noter(j, 'bac', `Le ${FERRY.nom.replace(/^Bac/, 'bac')} a repris ses traversées ${e.merciBac((k) => this.p.partage.voit(j.id, k))}`); this.p.moi(j); }
    this.montrer(); this.p.diffuser('ferry', this.phase); this.p.diffuser('ev', { k: 'info', text: 'Les fenêtres de la gare maritime s’allument. Le bac est de retour' }); return 'Le bac est sous tension';
  }
}
/** Rectangle entièrement contenu dans le pont. */
const tenir = (a: Emprise, b: Emprise) => { const c = Math.abs(Math.cos(a.yaw - b.yaw)), s = Math.abs(Math.sin(a.yaw - b.yaw)), C = Math.cos(b.yaw), S = Math.sin(b.yaw), dx = a.x - b.x, dz = a.z - b.z; return Math.abs(dx * C - dz * S) + a.hx * c + a.hz * s <= b.hx + 0.05 && Math.abs(dx * S + dz * C) + a.hx * s + a.hz * c <= b.hz + 0.05; };
