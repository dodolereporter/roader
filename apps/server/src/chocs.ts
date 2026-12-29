/**
 * Collisions. Trois règles : un accident ne produit qu'un événement par convoi ; seul un choc purement solo peut laisser une marque ;
 * dès qu'un autre joueur est mêlé à la séquence, tout ce qui se touche est protégé jusqu'au retour au calme.
 */
import type { Mark, Vec3 } from '@roader/content';
import { conj, type RAPIER, rot, toLocal, toWorld, type Mod } from '@roader/physics';
import { aireSure, chevauche, emprise } from './lieux.ts';
import type { Partie, Session } from './partie.ts';

interface Impact { force: number; dv: Vec3; p: Vec3; frotte: boolean }
interface Accident { debut: number; dernier: number; inter: boolean; autre: string | null; emis: boolean; impacts: Map<string, Impact> }
const FENETRE = 130, CALME = 1000, PROTECTION = 3000, FANTOME = 60_000, SERIE = 10_000, SEUIL = 0.9, MARQUES = 12;
const cle = (a: string, b: string) => a < b ? a + ' ' + b : b + ' ' + a, borne = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export class Chocs {
  /** accident en cours, par module */ private accidents = new Map<string, Accident>(); private proteges = new Map<string, number>(); private menages = new Map<string, number>();
  private contacts = new Map<string, number[]>(); private pousse = new Map<string, number>(); fantomes = new Map<string, number>(); private subis = new Map<string, number[]>(); private globaux = new Map<string, number>();
  constructor(private p: Partie) {}
  oublier(id: string) { this.accidents.delete(id); this.proteges.delete(id); }
  /** Convoi posé d'autorité : ses contacts sont neutralisés jusqu'à ce qu'il soit dégagé. */
  menager(ids: string[]) { for (const id of ids) { this.menages.set(id, this.p.t + 1500); this.tassement.set(id, 1500); } this.regler(); }
  /** Convoi que le serveur vient de poser et qui se tasse encore : toucher le décor n'est pas un accident. Temps restant, en ms simulées. */
  private tassement = new Map<string, number>(); private avant = 0;
  /** Fini dès que le convoi dort, qu'on le conduit, qu'il roule ou qu'un autre véhicule le touche : les dégâts redeviennent normaux. */
  private tasser() {
    const { sim, t } = this.p, dt = t - this.avant; this.avant = t;
    for (const [id, reste] of this.tassement) { const m = sim.mods.get(id); if (m && !m.g && !m.frozen) continue; /* personne à portée : rien ne bouge encore */ if (!m || m.frozen || reste <= dt || this.enRoute(m)) this.tassement.delete(id); else this.tassement.set(id, reste - dt); }
  }
  /** Vient d'être posé et descend sur ses roues : ce n'est pas du chemin. */ tasse(id: string) { return this.tassement.has(id); }
  private enRoute(m: Mod) { const h = this.p.sim.head(m.id) ?? m, c = this.p.conducteur(h.id); return Math.hypot(m.pv[0], m.pv[2]) > 1.5 || !!c && Math.abs(c.cmd[1]) > 0.05; }
  protege(id: string) { return (this.proteges.get(id) ?? 0) > this.p.t; }
  private proteger(m: Mod) { for (const q of this.p.sim.chain(m.id)) { this.proteges.set(q.id, this.p.t + PROTECTION); const a = this.accidents.get(q.id); if (a) a.inter = true; } }
  private tranquille(id: string) { return !!this.p.etat.joueurs.get(id)?.calm; }
  private cascadeurs(a: string, b: string) { return !!this.p.etat.joueurs.get(a)?.stunt && !!this.p.etat.joueurs.get(b)?.stunt; }

  apres() {
    const { sim, t } = this.p; if (this.tassement.size) this.tasser(); else this.avant = t;
    sim.drainContacts((id, autre) => { const m = sim.mods.get(id), o = autre ? sim.mods.get(autre) ?? null : null; if (!m || m.carried || autre && !o) return; if (o && (o.carried || sim.head(m.id) === sim.head(o.id) || m.ghost.has(o.owner) || o.ghost.has(m.owner))) return; this.contact(m, o); });
    for (const [id, a] of this.accidents) {
      const m = sim.mods.get(id); if (!m) { this.accidents.delete(id); continue; }
      const v = m.body.linvel(), dv: Vec3 = [v.x - m.pv[0], v.y - m.pv[1], v.z - m.pv[2]], i = a.impacts.get(id);
      if (i && t - a.dernier < FENETRE) { const f = Math.max(0, Math.hypot(...dv) - 0.2); i.force += f; i.dv = [i.dv[0] + dv[0], i.dv[1] + dv[1], i.dv[2] + dv[2]]; }
      // entre joueurs, la secousse reste bornée et le cap est préservé
      if (a.inter && t - a.dernier < FENETRE) { const d = Math.hypot(...dv); if (d > 1.2) { const k = 1.2 / d; m.body.setLinvel({ x: m.pv[0] + dv[0] * k, y: m.pv[1] + dv[1] * k, z: m.pv[2] + dv[2] * k }, true); } const w = m.body.angvel(); if (Math.abs(w.y) > 0.8) m.body.setAngvel({ x: w.x, y: Math.sign(w.y) * 0.8, z: w.z }, true); }
    }
    for (const a of new Set(this.accidents.values())) { if (!a.emis && t - a.debut > FENETRE) this.annoncer(a); if (a.emis && t - a.dernier > CALME) this.clore(a); }
    for (const [id, fin] of this.proteges) { const m = sim.mods.get(id); if (!m) { this.proteges.delete(id); continue; } if (fin - t < 200) { const w = m.body.angvel(); if (this.accidents.has(id) || Math.hypot(w.x, w.y, w.z) > 0.7) this.proteges.set(id, t + 500); else if (fin < t) this.proteges.delete(id); } }
    if (this.p.tick % 6 === 0) this.regler();
    this.pietons();
  }

  // -------------------------------------------------------------- véhicules
  private contact(m: Mod, o: Mod | null) {
    const { sim, t } = this.p, pt = this.point(m, o), dv = Math.hypot(m.body.linvel().x - m.pv[0], m.body.linvel().y - m.pv[1], m.body.linvel().z - m.pv[2]);
    if (!o && pt && Math.abs(pt.n[1]) > 0.7 && dv < 3) return; // le bas de caisse touche le sol
    if (o) for (const q of [...sim.chain(m.id), ...sim.chain(o.id)]) this.tassement.delete(q.id); else if (this.tassement.has(m.id) && !this.enRoute(m)) return;
    const ra = this.p.responsable(m), rb = o && this.p.responsable(o), inter = !!o && (ra !== rb || m.owner !== o.owner);
    // l'accident est commun à tout le convoi, rebonds compris
    let a: Accident | undefined; for (const q of sim.chain(m.id)) a ??= this.accidents.get(q.id);
    if (!a) a = { debut: t, dernier: t, inter: false, autre: null, emis: false, impacts: new Map() }; else a.dernier = t;
    this.accidents.set(m.id, a); if (o) a.autre ??= o.id;
    if (!a.impacts.has(m.id)) a.impacts.set(m.id, { force: 0, dv: [0, 0, 0], p: pt?.p ?? sim.pose(m).p, frotte: Math.hypot(m.pv[0], m.pv[2]) > 4 });
    if (o && (inter || this.protege(m.id) || this.protege(o.id))) { this.proteger(m); this.proteger(o); } else if (this.protege(m.id)) a.inter = true;
    if (inter && ra !== rb && m.id < o!.id) this.compter(ra, rb!);
  }
  /** Deux contacts en dix secondes : les deux convois se traversent pendant une minute. */
  private compter(a: string, b: string) {
    const t = this.p.t, k = cle(a, b); if (this.cascadeurs(a, b)) return;
    const l = (this.contacts.get(k) ?? []).filter((x) => t - x < SERIE); if (l.length && t - l[l.length - 1]! < 400) return; l.push(t); this.contacts.set(k, l); if (l.length >= 2) this.traverser(a, b);
    for (const j of [a, b]) { const s = (this.subis.get(j) ?? []).filter((x) => t - x < SERIE); s.push(t); this.subis.set(j, s); if (s.length >= 4) this.globaux.set(j, t + FANTOME / 2); }
  }
  traverser(a: string, b: string) { const k = cle(a, b), neuf = !this.fantomes.has(k); this.fantomes.set(k, this.p.t + FANTOME); this.contacts.delete(k); if (neuf) for (const j of [a, b]) this.p.dire(j, 'ev', { k: 'fantome', a, b, on: true }); this.regler(); }

  /** Décide quels convois se traversent. Une collision n'est jamais rétablie tant que les volumes se chevauchent. */
  regler() {
    const { sim, t } = this.p, tetes = [...sim.mods.values()].filter((m) => !m.tow).map((h) => { const c = sim.chain(h.id); return { h, c, r: this.p.responsable(h), e: c.map((m) => emprise(sim.pose(m), m.spec, 0.12)), p: sim.pose(h).p, long: c.reduce((a, m) => a + m.spec.len + 1.3, 0) }; });
    const neuf = new Map<string, Set<string>>(); for (const m of sim.mods.values()) neuf.set(m.id, new Set());
    for (const [id, f] of this.menages) if (f < t) this.menages.delete(id);
    const superposes = new Set<string>();
    for (let i = 0; i < tetes.length; i++) for (let j = i + 1; j < tetes.length; j++) {
      const a = tetes[i]!, b = tetes[j]!; if (Math.hypot(a.p[0] - b.p[0], a.p[2] - b.p[2]) > a.long + b.long + 25) continue;
      const etrangers = a.r !== b.r || a.c.some((m) => b.c.some((o) => o.owner !== m.owner)); if (!etrangers) continue;
      const k = cle(a.r, b.r), touche = a.e.some((x) => b.e.some((y) => chevauche(x, y))), jeu = this.cascadeurs(a.r, b.r);
      const zone = !jeu && (a.c.some((m) => aireSure(sim.pose(m).p)) || b.c.some((m) => aireSure(sim.pose(m).p)) || a.c.some((m) => m.carried) || this.p.bac.surUnBac(a.p) || this.p.bac.surUnBac(b.p));
      let vouloir = zone || (this.fantomes.get(k) ?? 0) > t || this.tranquille(a.r) || this.tranquille(b.r) || (this.globaux.get(a.r) ?? 0) > t || (this.globaux.get(b.r) ?? 0) > t || a.c.some((m) => this.menages.has(m.id) || this.tranquille(m.owner)) || b.c.some((m) => this.menages.has(m.id) || this.tranquille(m.owner));
      const deja = a.c.some((m) => b.c.some((o) => m.ghost.has(o.owner) || o.ghost.has(m.owner)));
      if (touche) superposes.add(k);
      if (!vouloir && touche && deja) vouloir = true;
      if (!vouloir && touche && !jeu) { const d = this.pousse.get(k); if (d === undefined) this.pousse.set(k, t); else if (t - d > 2500) { this.pousse.delete(k); this.traverser(a.r, b.r); return; } } else this.pousse.delete(k);
      if (vouloir) for (const m of a.c) for (const o of b.c) if (m.owner !== o.owner) { neuf.get(m.id)!.add(o.owner); neuf.get(o.id)!.add(m.owner); }
    }
    for (const m of sim.mods.values()) m.ghost = neuf.get(m.id)!;
    for (const [k, f] of this.fantomes) if (f < t && !superposes.has(k)) { this.fantomes.delete(k); const [a, b] = k.split(' ') as [string, string]; for (const j of [a, b]) this.p.dire(j, 'ev', { k: 'fantome', a, b, on: false }); }
  }
  /** Point et normale du contact, pris dans la phase étroite de Rapier. */
  private point(m: Mod, o: Mod | null): { p: Vec3; n: Vec3 } | null {
    const w = this.p.sim.world, q = this.p.sim.pose(m); let best: { p: Vec3; n: Vec3 } | null = null, plat = 2;
    for (let i = 0; i < m.body.numColliders(); i++) { const c = m.body.collider(i); w.contactPairsWith(c, (d: RAPIER.Collider) => {
      const parent = d.parent(); if (o ? parent?.handle !== o.body.handle : [...this.p.sim.mods.values()].some((x) => x.body.handle === parent?.handle)) return;
      w.contactPair(c, d, (man, inv) => { if (!man.numContacts()) return; const l = inv ? man.localContactPoint2(0) : man.localContactPoint1(0), n = man.normal(); if (!l) return; const t = c.translation(), r = c.rotation(), g = rot([r.x, r.y, r.z, r.w], [l.x, l.y, l.z]); if (Math.abs(n.y) < plat) { plat = Math.abs(n.y); best = { p: this.p.sim.versMonde(m, t.x + g[0], t.y + g[1], t.z + g[2]), n: [n.x, n.y, n.z] }; } });
    }); }
    void q; return best;
  }
  private annoncer(a: Accident) {
    a.emis = true; let fort: [string, Impact] | null = null; for (const e of a.impacts) if (!fort || e[1].force > fort[1].force) fort = e;
    for (const [id, i] of a.impacts) if (i.force > 0.5) this.p.travaux.choc(id, i.force);
    if (!fort || fort[1].force < 0.35) return; const solo = !a.inter && this.marquable(fort[0]);
    this.p.evenement({ k: 'choc', module: fort[0], other: a.autre, force: borne(fort[1].force / 8, 0.05, 1), p: fort[1].p, kept: solo && this.garde(fort[1]) }, fort[1].p, 250);
  }
  private garde(i: Impact) { return i.force >= SEUIL || i.frotte && i.force >= 0.3; }
  /** Le bien d'autrui ne garde jamais trace d'une conduite empruntée. */
  private marquable(id: string) { const m = this.p.corps(id); return !!m && !this.protege(id) && this.p.responsable(m) === m.owner; }
  private clore(a: Accident) {
    for (const [id, x] of this.accidents) if (x === a) this.accidents.delete(id);
    if (a.inter) return;
    for (const [id, i] of a.impacts) {
      const b = this.p.corps(id), m = this.p.etat.modules.get(id); if (!b || !m || !this.garde(i) || !this.marquable(id)) continue;
      const q = this.p.sim.pose(b), d = rot(conj(q.q), i.dv), l = toLocal(q, i.p), long = Math.abs(d[2]) >= Math.abs(d[0]), side: Mark['side'] = long ? (d[2] < 0 ? 'avant' : 'arriere') : d[0] > 0 ? 'gauche' : 'droite';
      const e = m.e, marque: Mark = { id: ++m.marque, side, at: long ? borne(l[0], -e.spec.wid / 2 + 0.1, e.spec.wid / 2 - 0.1) : borne(l[2], -e.spec.len / 2 + 0.2, e.spec.len / 2 - 0.2), y: borne(l[1], 0.35, Math.max(0.6, e.spec.hei - 0.3)), force: borne(i.force / 8, 0.08, 1), keep: false };
      // au même endroit, l'ancienne marque s'accentue un peu au lieu de se multiplier
      const v = e.marks.find((k) => k.side === side && Math.abs(k.at - marque.at) < 0.5 && Math.abs(k.y - marque.y) < 0.4 && !k.keep);
      if (v) v.force = Math.max(v.force, marque.force); else { if (e.marks.length >= MARQUES) { const k = e.marks.findIndex((x) => !x.keep); if (k < 0) continue; e.marks.splice(k, 1); } e.marks.push(marque); }
      this.p.majModule(m);
    }
  }

  // -------------------------------------------------------------- piétons
  private pietons() {
    const { sim, t } = this.p;
    for (const s of this.p.sessions.values()) {
      if (s.chute) { this.rouler(s); continue; } if (s.siege || s.walk.aboard) continue;
      for (const m of sim.mods.values()) {
        if (m.frozen || m.carried) continue; const pose = sim.pose(m), p = s.walk.p; if (Math.abs(pose.p[0] - p[0]) > 6 || Math.abs(pose.p[2] - p[2]) > 6) continue;
        const l = toLocal(pose, p), hx = m.spec.wid / 2 + 0.26, hz = m.spec.len / 2 + 0.26, haut = m.lay.hull[0]!.c[1] + m.lay.hull[0]!.h[1]; if (Math.abs(l[0]) > hx || Math.abs(l[2]) > hz || l[1] > haut - 0.15 || l[1] < -1.9) continue;
        const r = this.p.responsable(m), v = m.body.linvel(), w = m.body.angvel(), dx = p[0] - pose.p[0], dz = p[2] - pose.p[2], vp: Vec3 = [v.x + w.y * dz, v.y, v.z - w.y * dx], vl = rot(conj(pose.q), vp);
        const px = hx - Math.abs(l[0]), pz = hz - Math.abs(l[2]), lat = px < pz, n: Vec3 = lat ? [Math.sign(l[0] || 1), 0, 0] : [0, 0, Math.sign(l[2] || 1)], app = lat ? vl[0] * n[0] : vl[2] * n[2], vit = Math.hypot(vp[0], vp[2]);
        const jeu = this.cascadeurs(r, s.f.id), epargne = this.tranquille(s.f.id) || this.tranquille(r) || !jeu && (!!aireSure(p) || this.p.bac.surUnBac(p)) || s.immunTous > t || (s.immun.get(m.id) ?? 0) > t;
        if (vit > 2.2 && app > 0.8 && !epargne) { this.renverser(s, m, vp, lat, l, jeu); break; }
        // simple bousculade, ou piéton protégé : on l'écarte sans le faire tomber
        if (vit > 0.05) { const d = Math.min(lat ? px : pz, 0.12), g = toWorld(pose, [l[0] + n[0] * d, l[1], l[2] + n[2] * d]); s.walk.p = [g[0], p[1], g[2]]; }
      }
    }
  }
  private renverser(s: Session, m: Mod, vp: Vec3, lat: boolean, l: Vec3, jeu: boolean) {
    const t = this.p.t, vit = Math.hypot(vp[0], vp[2]), max = jeu ? 13 : 9, k = Math.min(1, max / Math.max(vit, 0.1)) * (jeu ? 1 : 0.75), plat = !lat && vit < 9 && (!!m.tow || s.walk.crouch || Math.abs(l[0]) > 0.35);
    const v: Vec3 = [vp[0] * k, plat ? 0.6 : borne(1.6 + vit * 0.22, 1.6, jeu ? 6 : 4.2), vp[2] * k], duree = plat ? 2600 : jeu ? 3400 : 2400, p: Vec3 = [...s.walk.p];
    // point de chute : dans l'élan, mais rejeté hors de la trajectoire des roues
    const cote = Math.sign(l[0] || 1), n = Math.hypot(vp[0], vp[2]) || 1, d = plat ? 0.6 : Math.min(7, vit * 0.6), ecart = m.spec.wid / 2 + 1.1 - Math.abs(l[0]) * (lat ? 0 : 1), droite: [number, number] = [vp[2] / n, -vp[0] / n];
    const vers: Vec3 = lat ? [p[0] + vp[0] / n * d, p[1], p[2] + vp[2] / n * d] : [p[0] + vp[0] / n * d + droite[0] * cote * ecart, p[1], p[2] + vp[2] / n * d + droite[1] * cote * ecart];
    const but = this.p.placeLibre(vers, 0.15) ?? this.p.placeLibre(p, 0.15) ?? this.p.placeSure(p), convoi = new Set(this.p.sim.chain(m.id).map((q) => q.id));
    s.chute = { debut: t, until: t + duree, de: p, vers: but, plat, convoi }; for (const id of convoi) s.immun.set(id, t + duree + 6000); s.immunTous = t + duree + 2000;
    this.p.evenement({ k: 'chute', player: s.f.id, module: m.id, v, p, flat: plat, until: t + duree }, p, 300);
  }
  private rouler(s: Session) {
    const c = s.chute!, t = this.p.t, k = borne((t - c.debut) / 900, 0, 1), e = k * (2 - k); s.walk.p = [c.de[0] + (c.vers[0] - c.de[0]) * e, c.de[1] + (c.vers[1] - c.de[1]) * e, c.de[2] + (c.vers[2] - c.de[2]) * e]; s.walk.vy = 0;
    if (t < c.until) return; s.chute = null; const p = this.p.placeLibre(c.vers, 0.2) ?? this.p.placeSure(c.vers); this.p.mettreAPied(s, p); s.immunTous = t + 2000; for (const id of c.convoi) s.immun.set(id, Math.max(s.immun.get(id) ?? 0, t + 5000));
    for (const [id, f] of s.immun) if (f < t) s.immun.delete(id);
  }
}
