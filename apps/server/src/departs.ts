/**
 * Ce que deviennent les choses quand quelqu'un s'en va, et ce qui est resté au loin. Règle : rien ne se perd, rien ne se double, personne n'attend un absent.
 * Les délais longs sont en temps réel et gardés avec le monde (clé `departs`) : ils survivent à un redémarrage.
 */
import { H_MS, isCar, itemDef, type ItemEnt, type Pose, type Vec3 } from '@roader/content';
import type { ActResult, Dehors } from '@roader/protocol';
import { toWorld, wrap, yawOf, type Drive, type Mod } from '@roader/physics';
import { actif, ground, lieuAutour, nearestRoad, passagesAutour } from '@roader/world';
import type { Bilan, Fiche, Module, Retour } from './etat.ts';
import { accotement, aireSure, barre, caler, type Emprise, chaussee, courDe, emprise, endroit, lieu, lieuxAutour, chercherBord, chevauche, placeDans } from './lieux.ts';
import { descendre, nomDe } from './objets.ts';
import { poseCache } from './prets.ts';
import { GRACE_CONVOI, GRACE_SIEGE, type Partie, type Session } from './partie.ts';
import { refuser } from './valide.ts';

const JOUR = 24 * H_MS, SEMAINE = 7 * JOUR, TROIS_JOURS = 3 * JOUR, CHEZ_LUI = 400, TEMOIN = 60, ROUTE_MS = 30 * 60_000, PREAVIS = 30_000, EQUIPIER = 150, EMPRUNT = 5 * 60_000;
/** Bornes d'un carré de 1 km : au total, et par joueur (prévenu avant). */
export const PAR_SECTEUR = 60, PAR_JOUEUR = 25, ALERTE = 20;
const plat = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[2] - b[2]), secteur = (p: Vec3) => Math.floor(p[0] / 1000) + ',' + Math.floor(p[2] / 1000);
const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`;
/** Prix d'un retour immédiat, selon la distance et la taille. */
export const prixRetour = (type: Dehors['type'], metres: number) => type === 'item' ? Math.min(15, 2 + Math.floor(metres / 10_000)) : Math.min(60, 10 + Math.floor(metres / 2000));
/** Convoi sans conducteur : où il va s'arrêter, et depuis quand. */
interface Arret { t0: number; dir: 1 | -1 | 0; cote: number; libre: boolean; n: number }

/** temps donné par tour à la recherche d'une place, en ms */
const PART = 2;
const borne1 = (v: number) => Math.max(-1, Math.min(1, v));
/** Cour d'un garage à pont : on y laisse son véhicule, sur le pont ou devant, le temps d'aller acheter une pièce. Rien ne s'y pousse. */
const cour = (p: Vec3) => !!actif && actif.garages(p[0], p[2], 60).some((g) => g.pont && Math.hypot(p[0] - g.pont.x, p[2] - g.pont.z) < 34);
/** Pente de la route la plus proche, en radians, sans signe : un véhicule rangé le long la suit, ce n'est pas un défaut. */
const penteRoute = (p: Vec3) => { const r = nearestRoad(p[0], p[2], 14); if (!r) return 0; const l = r.road.samples, i = Math.round(r.sample.s / 2), a = l[Math.max(0, i - 1)]!, b = l[Math.min(l.length - 1, i + 1)]!; return Math.atan2(Math.abs(b.y - a.y), Math.hypot(b.x - a.x, b.z - a.z) || 1); };
/** Penché d'un véhicule d'après ses flèches en travers et en long. */
const penche = (travers: number, long: number, p: Vec3) => Math.max(Math.abs(Math.asin(borne1(travers))), Math.abs(Math.asin(Math.abs(borne1(long)))) - penteRoute(p));
export class Departs {
  private arrets = new Map<string, Arret>(); private avertis = new Map<string, number>(); /** biens en chemin : ni dans le monde, ni utilisables */ private route = new Map<string, string>();
  constructor(private p: Partie) { for (const f of p.etat.joueurs.values()) for (const r of f.retours ?? []) this.route.set(r.bien, f.id); }
  private get e() { return this.p.etat; }
  private get d() { return this.e.departs; }
  private get h() { return this.p.rangement.maintenant(); }
  private sale() { this.e.sale('monde', 'departs'); }
  private presents(sauf?: string) { return [...this.p.sessions.values()].filter((s) => s.liaison && s.f.id !== sauf); }
  private pres(p: Vec3, r: number, si: (s: Session) => boolean = () => true) { return this.presents().some((s) => si(s) && plat(this.p.posMonde(s), p) < r); }
  private pose(m: Module) { const b = this.p.corps(m.e.id); return b ? this.p.sim.pose(b) : m.e.pose; }

  // -------------------------------------------------------------- conducteur coupé
  /** Le conducteur vient d'être coupé en roulant : son convoi s'arrête tout seul, feux de détresse allumés. */
  lacher(s: Session) {
    if (s.siege?.seat !== 0) return; const b = this.p.corps(s.siege.module), m = this.e.modules.get(s.siege.module); if (!b || !m || b.tow || !isCar(b.spec.kind)) return;
    this.arrets.set(b.id, { t0: this.p.t, dir: 0, cote: 0, libre: false, n: 0 }); if (Math.abs(this.p.sim.speed(b)) > 1) { m.e.state.detresse = true; this.p.majModule(m); }
  }
  private eteindre(id: string) { const m = this.e.modules.get(id); this.arrets.delete(id); if (m?.e.state.detresse) { delete m.e.state.detresse; this.p.majModule(m); } }
  /** Commandes du convoi sans conducteur : il freine doucement en suivant sa voie, et serre à droite là où l'accotement est droit, plat et libre. */
  guider(b: Mod): Drive | null {
    const a = this.arrets.get(b.id); if (!a) return null; const v = this.p.sim.speed(b), q = this.p.sim.pose(b), n = nearestRoad(q.p[0], q.p[2], 14), arrive = Math.abs(v) < 0.4;
    if (arrive) return { throttle: 0, steer: 0, brake: 0.6, hand: true }; let steer = 0; const cap = yawOf(q.q), brake = Math.min(0.22, 0.05 + (this.p.t - a.t0) / 16_000);
    if (n && v > 0) {
      const { tx, tz } = n.sample, dir = Math.sin(cap) * tx + Math.cos(cap) * tz >= 0 ? 1 : -1, ici = ((q.p[0] - n.sample.x) * tz - (q.p[2] - n.sample.z) * tx) * dir, large = b.spec.wid / 2;
      if (a.dir !== dir) { a.dir = dir; a.cote = Math.max(-n.road.half, Math.min(n.road.half, ici)); a.n = 0; }
      if (a.n++ % 12 === 0) a.libre = accotement(n.road, n.sample.s, dir, 8 + v * 3.2, large, this.p.emprises(new Set(this.p.sim.chain(b.id).map((k) => k.id))));
      const vise = a.libre ? n.road.half + large + 0.35 : a.cote, d = 6 + v * 0.9, k = n.road.samples[Math.max(0, Math.min(n.road.samples.length - 1, Math.round((n.sample.s + dir * d) / 2)))]!;
      if (a.libre) a.cote = Math.max(a.cote, Math.min(vise, ici)); // engagé à droite, il n'en revient pas brusquement
      steer = Math.max(-0.5, Math.min(0.5, wrap(Math.atan2(k.x + k.tz * vise * dir - q.p[0], k.z - k.tx * vise * dir - q.p[2]) - cap) * 1.6));
    }
    return { throttle: 0, steer, brake, hand: false };
  }
  /** Trois fois par seconde : convois arrêtés sur la chaussée, et biens qui arrivent. */
  suivre() {
    const p = this.p; if (this.charges >= 0 && p.t > this.charges) { this.charges = -1; for (const i of [...this.e.objets.values()]) if (i.fret && i.loc.at === 'main' && !p.sessions.has(i.loc.player)) { const w = this.e.joueurs.get(i.loc.player)?.position?.monde; if (w) { if (!p.pretOuTard('charge:' + i.id, w)) { this.charges = p.t; continue; } p.chargerSol(w); p.poserCharge(i, w); } } }
    for (const [id, a] of [...this.arrets]) {
      const b = p.corps(id), s = p.conducteur(id); if (!b || s?.liaison) { this.eteindre(id); continue; } if (s || p.t - a.t0 < 15_000 || p.vitesse(id) > 0.4 || b.carried) continue;
      const c = this.e.convoi(id); if (c.some((m) => p.aBord(m.e.id).length || p.bac.enTraversee(m.e.id) || p.ponts.tient(m.e.id))) continue;
      if (c.some((m) => { const q = this.pose(m); return !p.bac.surUnBac(q.p) && chaussee(q.p, m.e.spec.wid / 2 - 0.1); })) this.ranger(c); this.eteindre(id);
    }
    if (this.poses.size) this.redresser();
    if (this.route.size && p.tick % 60 === 0) for (const [id, j] of [...this.route]) { const f = this.e.joueurs.get(j), r = f?.retours?.find((q) => q.bien === id); if (!f || !r) { this.route.delete(id); continue; } if (r.arrive <= this.h) this.arriver(f, r); }
  }
  /** Hors de la chaussée, au plus près : l'accotement, sinon l'aire voisine. */
  /** Le bien d'un absent ne barre pas la route : arrêté sur la chaussée, sans personne pour le conduire à côté, il passe au bord. */
  private attente = new Map<string, number>();
  /** Un convoi garé ferme une porte. Retenu tant qu'il ne bouge pas : la question revient toutes les cinq secondes. */
  private vues = new WeakMap<Module, { x: number; z: number; r: boolean }>();
  private ferme(c: Module[]) { if (c.some((m) => cour(this.pose(m).p))) return false; return c.some((m) => { const q = this.pose(m), a = this.vues.get(m); if (a && Math.abs(a.x - q.p[0]) + Math.abs(a.z - q.p[2]) < 0.1) return a.r; const r = !this.p.bac.surUnBac(q.p) && barre(q, m.e.spec); this.vues.set(m, { x: q.p[0], z: q.p[2], r }); return r; }); }
  private portes = new Map<string, number>();
  /** Convois à ranger, un à la fois : chercher une place prend plusieurs tours, `PART` millisecondes au plus chacun. */
  private file = new Map<string, { n: number; it: Generator<boolean | void, Pose[] | null>; mieux: number; fois: number; ids: string; de: Vec3; /** places refusées une fois leur sol en service */ non: Emprise[]; fin?: () => void }>();
  /** Calculée dans le tour, une tuile fige tout le monde près d'une demi-seconde : un fil à part la prépare. Faux au bout de vingt secondes. */
  private *tuiles(w: Vec3): Generator<boolean | void, boolean> {
    const p = this.p, t = p.t; while (!p.pret(w)) { if (p.t - t > 20_000) return false; yield true; } return true;
  }
  private rays = 0;
  /** Son propriétaire est en jeu : on le lui dit une fois ; s'il s'en va sans le bouger, le véhicule se pousse à côté au bout d'une minute. */
  porte(c: Module[]) {
    const p = this.p, m = c[0]!, id = m.e.id, s = p.sessions.get(m.e.owner); if (!s?.liaison) { this.portes.delete(id); return; }
    if (p.vitesse(id) > 0.4 || p.corps(id)?.carried || c.some((q) => p.aBord(q.e.id).length || p.bac.enTraversee(q.e.id) || p.ponts.tient(q.e.id)) || !this.ferme(c)) { this.portes.delete(id); return; }
    const t = this.portes.get(id); if (t === undefined) { this.portes.set(id, p.t); if (c.some((q) => plat(this.pose(q).p, p.posMonde(s)) < TEMOIN)) p.info(s.f.id, `${m.e.name} bloque une porte : avancez un peu, sinon il sera poussé à côté quand vous partirez`); return; }
    if (p.t - t < 60_000 || c.some((q) => this.pres(this.pose(q).p, TEMOIN, (o) => p.volant(o.f.id, m)))) return; if (p.t - t < 240_000 && c.some((q) => this.pres(this.pose(q).p, 12))) return;
    if (this.file.has(id)) return; this.ranger(c, 0, 9, () => { this.portes.delete(id); p.info(s.f.id, `${m.e.name} bloquait une porte, il a été poussé à côté. ${endroit(this.pose(m).p)}`); });
  }
  voirie(c: Module[]) {
    const p = this.p, id = c[0]!.e.id; if (this.arrets.has(id) || p.vitesse(id) > 0.4 || p.corps(id)?.carried || c.some((m) => p.present(m.e.owner) || p.t - (p.absents.get(m.e.owner) ?? -GRACE_CONVOI) < GRACE_CONVOI || p.aBord(m.e.id).length || p.bac.enTraversee(m.e.id) || p.ponts.tient(m.e.id))) return;
    if (!c.some((m) => { const q = this.pose(m).p; return !p.bac.surUnBac(q) && chaussee(q, m.e.spec.wid / 2 - 0.1); }) && !this.ferme(c) || c.some((m) => this.pres(this.pose(m).p, TEMOIN, (s) => this.proche(s.f.id, m) && p.volant(s.f.id, c[0]!)))) { this.attente.delete(id); return; }
    // quelqu'un juste à côté : on attend qu'il s'éloigne, trois minutes au plus
    if (c.some((m) => this.pres(this.pose(m).p, 12))) { const t = this.attente.get(id); if (t === undefined) this.attente.set(id, p.t); if (p.t - (t ?? p.t) < 180_000) return; } if (!this.file.has(id)) this.ranger(c, 0, 9, () => this.attente.delete(id));
  }
  /** Un sol à peine chargé ne se laisse pas mesurer : une seconde après la pose, un véhicule resté penché est remis plus à plat, deux fois au plus. */
  private poses = new Map<string, { t: number; n: number }>();
  private redresser() {
    const p = this.p; for (const [id, a] of [...this.poses]) {
      if (p.t - a.t < 1000) continue; const b = p.corps(id), c = b ? this.e.convoi(id) : []; if (!b || !c.length || b.carried || a.n >= 3 || p.t - a.t > 30_000 || c.some((m) => p.aBord(m.e.id).length)) { this.poses.delete(id); continue; }
      const ici = Math.max(...c.map((m) => { const { p: w, q: [x, y, z, k] } = this.pose(m); return penche(2 * (x * y + z * k), 2 * (y * z - x * k), w); })); if (ici < 0.13) { this.poses.delete(id); continue; }
      if (this.file.has(id) || c.some((m) => this.pres(this.pose(m).p, 12))) continue; // rien ne bouge sous les pieds de quelqu'un
      this.ranger(c, a.n, ici - 0.04); // pas mieux ailleurs : il reste
    }
  }
  /** Sol réel sous un point, tant qu'il reste des rayons à cette recherche ; au-delà, le relief suffit. */
  private sol = (w: Vec3) => this.rays++ < 6000 ? this.p.sol(w, 1.5, 2.5) : null;
  /** Penché attendu à cette place, d'après le sol sous les quatre coins. */
  private prevu(c: Module[], l: Pose[]) { this.rays = 0; return Math.max(...l.map((o, i) => { const s = c[i]!.e.spec, h = (x: number, z: number) => { const w = toWorld(o, [x * s.wid / 2, 0, z * s.len / 2]); return this.sol(w) ?? ground(w[0], w[2]).y; }, [a, b, d, e] = [h(1, 1), h(-1, 1), h(1, -1), h(-1, -1)] as [number, number, number, number]; return penche((a + d - b - e) / 2 / s.wid, (a + b - d - e) / 2 / s.len, o.p); })); }
  private *place(c: Module[], non: Emprise[], q = this.pose(c[0]!).p): Generator<boolean | void, Pose[] | null> {
    const p = this.p, g = p.gabarits(c), autres = [...p.emprises(new Set(c.map((m) => m.e.id))), ...this.gens(), ...non]; this.rays = 0; if (!(yield* this.tuiles(q))) return null;
    autres.push(...yield* passagesAutour(q[0], q[2], 60)); const l = (yield* chercherBord(q, g, autres, this.sol, p.heurte)) ?? p.trouver(g, autres, q); return (yield* this.tuiles(l[0]!.p)) ? l : null;
  }
  /** `mieux` : penché à ne pas dépasser à la nouvelle place, sinon le convoi reste où il est. */
  private ranger(c: Module[], n = 0, mieux = 9, fin?: () => void, fois = 0, non: Emprise[] = [], dou?: Vec3) { this.file.set(c[0]!.e.id, { n, it: this.place(c, non, dou), mieux, fois, non, ids: c.map((m) => m.e.id).join(), de: [...this.pose(c[0]!).p], ...(fin && { fin }) }); }
  private chercher() {
    const [e] = this.file; if (!e) return; const p = this.p, [id, f] = e, c = p.corps(id) ? this.e.convoi(id) : [], t = performance.now();
    if (!c.length || c.map((m) => m.e.id).join() !== f.ids || plat(this.pose(c[0]!).p, f.de) > 1 || c.some((m) => !m.actif || p.aBord(m.e.id).length || p.ponts.tient(m.e.id)) || p.corps(id)!.carried || p.vitesse(id) > 0.4) { this.file.delete(id); return; } // quelqu'un l'a repris entre-temps
    let r = f.it.next(); while (!r.done && !r.value && performance.now() - t < PART) r = f.it.next(); if (!r.done) return; this.file.delete(id); const l = r.value; if (!l) return; // sol jamais prêt : la prochaine ronde redemandera
   
    const g = p.gabarits(c); this.rays = 0; const cale = caler(l, g, this.sol); if (cale && f.mieux < 9 && this.prevu(c, l) > f.mieux) { this.poses.delete(id); return; }
    const autres = [...p.emprises(new Set(c.map((m) => m.e.id))), ...this.gens()]; if (!cale || l.some((o, i) => { const a = emprise(o, g[i]!.spec, 0.1); return autres.some((b) => chevauche(a, b)) || p.heurte(o, g[i]!.spec) || barre(o, g[i]!.spec); })) { if (f.fois < 6) this.ranger(c, f.n, f.mieux, f.fin, f.fois + 1, [...f.non, ...l.map((o, i) => emprise(o, g[i]!.spec, 0.1))], plat(l[0]!.p, f.de) > 84 ? l[0]!.p : undefined); return; } // prise pendant la recherche, ou pas ce que le relief promettait
    this.poses.set(id, { t: p.t, n: f.n + 1 }); p.poserConvoi(c, l); for (const m of c) m.e.state.parked = true; f.fin?.();
  }

  // -------------------------------------------------------------- retrait des convois
  /** Quelqu'un à bord peut prendre le volant : le convoi reste tant qu'il s'en sert. */
  tenu(c: Module[]) {
    const p = this.p, k = c[0]!.e.id, E = this.d.emprunts ??= {}; let l = E[k], garde = false;
    for (const m of c) for (const s of p.aBord(m.e.id)) if (s.liaison && p.volant(s.f.id, c[0]!)) { l ??= E[k] = {}; if (p.t - (l[s.f.id] ?? -1e9) > 20_000) this.sale(); l[s.f.id] = p.t; garde = true; }
    // descendu un instant : le convoi l'attend tant qu'il reste à côté, puis encore quelques minutes ; coupé, il a 30 s pour revenir, une minute si c'est le serveur qui s'est arrêté
    for (const j in l ?? {}) { if (!p.volant(j, c[0]!)) continue; const s = p.sessions.get(j); if (!s?.liaison) { if (p.t - l![j]! < 30_000 || p.t - this.ouvert < 60_000 && this.ouvert - l![j]! < 3 * EMPRUNT) garde = true; continue; } if (p.t - l![j]! > EMPRUNT) continue; garde = true; if (p.t - l![j]! > 1000 && c.some((m) => plat(p.posMonde(s), this.pose(m).p) < TEMOIN)) { if (p.t - l![j]! > 20_000) this.sale(); l![j] = p.t; } }
    return garde;
  }
  /** Le propriétaire ou un de ses amis : les seuls dont la présence compte comme un usage. */
  private proche(j: string, m: Module) { return m.e.owner === j || !!this.e.joueurs.get(m.e.owner)?.friends.includes(j); }
  /** Bien partagé dont quelqu'un d'autorisé s'est servi depuis moins de trois jours, ou près duquel un proche se trouve. Un inconnu à côté ne le retient qu'un jour de plus. */
  partage(c: Module[]) {
    if (c.some((m) => this.pres(this.pose(m).p, TEMOIN, (s) => this.proche(s.f.id, m)) || this.p.aBord(m.e.id).length)) return true;
    return c.some((m) => { const u = this.d.usage[m.e.id]; if (u === undefined) { this.d.usage[m.e.id] = this.h; this.sale(); return true; } return this.h - u < TROIS_JOURS + (this.pres(this.pose(m).p, TEMOIN) ? JOUR : 0); });
  }
  /** Un convoi s'en va : passagers prévenus puis déposés au sec, jamais au milieu du lac ni sur le pont du bac. */
  retirer(c: Module[], delai: (grace: number) => boolean) {
    const p = this.p, id = c[0]!.e.id, dedans = c.flatMap((m) => p.aBord(m.e.id)), nom = nomDe(p, c[0]!.e.owner), dehors = Object.keys(this.d.emprunts?.[id] ?? {}).flatMap((j) => { const s = p.sessions.get(j); return s?.liaison && !dedans.includes(s) && (p.t - this.d.emprunts![id]![j]! < 2 * EMPRUNT || c.some((m) => plat(p.posMonde(s), this.pose(m).p) < TEMOIN)) ? [s] : []; });
    if (dedans.length || dehors.length) {
      const vu = this.avertis.get(id); if (vu === undefined) { if (!delai(PREAVIS)) return; this.avertis.set(id, p.t); for (const s of dedans) p.info(s.f.id, `${nom} est parti : son véhicule se range dans 30 secondes, vous serez déposé au bord de la route`); for (const s of dehors) p.info(s.f.id, `${nom} est parti : le véhicule que vous conduisiez se range dans 30 secondes`); return; }
      if (p.t - vu < PREAVIS - 1000 || !delai(0)) return; for (const s of dedans) { p.mettreAPied(s, p.placeSeche(p.posMonde(s))); p.info(s.f.id, 'Vous voilà au bord de la route'); }
    } else if (!delai(0)) return;
    this.avertis.delete(id); if (c.some((m) => p.bac.surUnBac(this.pose(m).p))) { const q = this.pose(c[0]!).p; p.poserConvoi(c, p.trouver(p.gabarits(c), p.emprises(new Set(c.map((m) => m.e.id))), q)); }
    this.eteindre(id); delete this.d.emprunts?.[id]; this.sale(); this.descendreCharges(c); p.ranger(c);
  }
  /** Place tenue par chaque personne à pied : aucun véhicule ne se pose dessus. */
  gens(sauf?: Set<Session>) { return [...this.p.sessions.values()].filter((s) => !s.siege && !s.walk.aboard && !sauf?.has(s)).map((s) => { const w = this.p.posMonde(s); return { x: w[0], z: w[2], hx: 0.9, hz: 0.9, yaw: 0 }; }); }
  /** La charge d'un travail que quelqu'un d'autre poursuit ne part pas avec le véhicule d'un absent : elle reste au bord, à portée. */
  descendreCharges(c: Module[]) {
    const p = this.p; let n = 0; for (const m of c) for (const i of this.e.toutDe(m.e.id)) { if (!i.fret) continue; const w = p.travaux.enCours.find((t) => t.o.id === i.fret!.travail); if (!p.quetes.poursuivie(i.fret.travail, c[0]!.e.owner) && (!w || w.par === c[0]!.e.owner && !p.travaux.poursuivie(w, EQUIPIER))) continue; const q = this.pose(m), y = yawOf(q.q), d = m.e.spec.wid / 2 + 1.2, l = (n++ % 4) * 0.9 - 1.3; p.poserCharge(i, [q.p[0] - Math.cos(y) * d + Math.sin(y) * l, q.p[1], q.p[2] + Math.sin(y) * d + Math.cos(y) * l]); }
  }
  oublierAvis(c: Module[]) { if (this.avertis.size) this.avertis.delete(c[0]!.e.id); }

  // -------------------------------------------------------------- une fois par minute
  /** D'un seul trait : essais. En jeu, le passage s'étale sur plusieurs pas (`commencer`, `avancer`). */
  veiller() { this.cours = null; for (const _ of this.passage()) void _; }
  private cours: Generator<void> | null = null;
  commencer() { this.cours ??= this.passage(); }
  /** À chaque pas, deux millisecondes au plus : le monde n'attend jamais le rangement. */
  avancer() { this.chercher(); if (!this.cours) return; const fin = performance.now() + 2; do if (this.cours.next().done) { this.cours = null; return; } while (performance.now() < fin); }
  /** Entre deux tranches, un objet a pu bouger, changer de mains ou disparaître : chacun est relu au moment d'agir. */
  private *passage(): Generator<void> {
    const p = this.p, e = this.e, t = this.h, D = this.d; let sale = false, n = 0; const pause = () => ++n % 50 === 0;
    for (const c of p.convoisActifs()) if (c.some((m) => this.presents().some((s) => p.droit(s.f.id, m) && (s.siege?.module === m.e.id || s.walk.aboard === m.e.id || this.proche(s.f.id, m) && plat(p.posMonde(s), this.pose(m).p) < TEMOIN)))) for (const m of c) if (t - (D.usage[m.e.id] ?? 0) > 600_000) { D.usage[m.e.id] = t; sale = true; }
    for (const k in D.usage) if (!e.modules.has(k)) { delete D.usage[k]; sale = true; }
    const la = new Set<string>(), poses: ItemEnt[] = [], voitures = [...p.sim.mods.values()].map((b) => p.sim.pose(b).p);
    yield; for (const i of [...e.objets.values()]) { if (pause()) yield; if (i.loc.at === 'monde' && i.owner && !i.butin && !i.fret && i.def !== 'demibatterie') poses.push(i); }
    const cases = new Map<string, Vec3[]>(); for (const i of poses) { if (pause()) yield; if (i.loc.at === 'monde') { const k = Math.floor(i.loc.p[0] / 25) + ',' + Math.floor(i.loc.p[2] / 25), l = cases.get(k); if (l) l.push(i.loc.p); else cases.set(k, [i.loc.p]); } }
    /** Halte ou campement : un lieu aménagé, un véhicule à côté, ou quelques affaires posées ensemble. */
    const halte = (q: Vec3) => { if (voitures.some((v) => plat(v, q) < 25) || lieuxAutour(q[0], q[2], 0).length || lieuAutour(q, 0)) return true; let n = 0; const x = Math.floor(q[0] / 25), z = Math.floor(q[2] / 25); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const o of cases.get(x + a + ',' + (z + b)) ?? []) if (plat(o, q) < 25) n++; return n > 3; };
    for (const i of [...e.objets.values()]) {
      if (pause()) yield; if (e.objets.get(i.id) !== i) continue; if (!i.owner || i.butin || i.fret || i.def === 'demibatterie' || i.loc.at !== 'monde' && i.loc.at !== 'module') continue;
      const m = i.loc.at === 'module' ? e.modules.get(i.loc.module) : null; if (i.loc.at === 'module' && (!m || m.e.owner === i.owner)) continue;
      const q = i.loc.at === 'monde' ? i.loc.p : this.pose(m!).p; if (this.pres(q, CHEZ_LUI, (s) => s.f.id === i.owner)) continue;
      la.add(i.id); const d = D.dehors[i.id]; if (d === undefined) { D.dehors[i.id] = t; sale = true; continue; }
      const vu = this.pres(q, TEMOIN); if (vu && !m && t - d > 600_000 && halte(q)) { D.dehors[i.id] = t; sale = true; continue; }
      if (t - d < SEMAINE || vu) continue; this.rentrer(i, m ? m.e.owner : null); la.delete(i.id); sale = true; yield; // chaque retour cherche ce qui est posé dessus : un par tranche
    }
    for (const k of Object.keys(D.dehors)) { if (pause()) yield; if (!la.has(k)) { delete D.dehors[k]; sale = true; } }
    // trop d'affaires au même endroit : les plus anciennement oubliées d'un absent rentrent, jamais celles d'un présent
    const par = new Map<string, ItemEnt[]>(); for (const i of poses) { if (pause()) yield; if (i.loc.at === 'monde') { const k = secteur(i.loc.p), l = par.get(k); if (l) l.push(i); else par.set(k, [i]); } }
    for (const l of par.values()) if (l.length > PAR_SECTEUR) {
      let trop = l.length - PAR_SECTEUR; const absents = l.filter((i) => !p.sessions.has(i.owner!)).sort((a, b) => (D.dehors[a.id] ?? t) - (D.dehors[b.id] ?? t));
      for (const i of absents) { if (trop <= 0) break; if (pause()) yield; if (e.objets.get(i.id) !== i || i.loc.at !== 'monde' || p.sessions.has(i.owner!) || this.pres(i.loc.p, TEMOIN)) continue; this.rentrer(i, null); delete D.dehors[i.id]; trop--; sale = true; yield; }
    }
    yield; this.missions(t); if (sale) this.sale();
  }
  /** Annonce d'un absent : elle repart au bout d'un jour, sauf tant qu'un équipier présent s'en occupe. */
  private missions(t: number) {
    const p = this.p, M = this.d.missions, cours = p.travaux.enCours; for (const w of cours) {
      if (p.present(w.par) || p.travaux.poursuivie(w, EQUIPIER)) { if (t - (M[w.o.id] ?? 0) > 600_000) { M[w.o.id] = t; this.sale(); } continue; }
      if (M[w.o.id] === undefined) { M[w.o.id] = t; this.sale(); continue; } if (t - M[w.o.id]! < JOUR || !p.travaux.abandonner(w)) continue;
      delete M[w.o.id]; this.sale(); const f = this.e.joueurs.get(w.par); if (f) this.noter(f, (b) => { (b.missions ??= []).push({ texte: `« ${w.o.titre} » est repartie au tableau` }); });
    }
    for (const k in M) if (!cours.some((w) => w.o.id === k)) { delete M[k]; this.sale(); }
  }
  /** Quelqu'un s'en est servi : le compte repart de zéro. */
  servi(i: ItemEnt) { if (this.d.dehors[i.id] !== undefined) { delete this.d.dehors[i.id]; this.sale(); } }
  /** Un bien oublié rentre au dépôt, avec ce qu'il contient ; ce qu'il portait descend au sol. */
  private rentrer(i: ItemEnt, chez: string | null) {
    const f = this.e.joueurs.get(i.owner!); i.state.open = false; descendre(this.p, i); this.p.deplacer(i, { at: 'consigne', player: i.owner! }); if (!f) return;
    if (chez) this.rendu(f, chez, i); else this.noter(f, (b) => { b.objets = (b.objets ?? 0) + 1; });
  }
  /** Un emprunt revient à son propriétaire. */
  rendu(f: Fiche, par: string, i: ItemEnt) { this.noter(f, (b) => { (b.rendus ??= []).push({ par, quoi: itemDef(i.def).label.toLowerCase() }); }); }

  // -------------------------------------------------------------- bilan
  /** Ce qui est arrivé : dit tout de suite à un présent, gardé pour son retour à un absent. */
  noter(f: Fiche, ajoute: (b: Bilan) => void) {
    if (f.parti) return;
    if (this.p.present(f.id)) { const b: Bilan = {}; ajoute(b); this.p.info(f.id, this.phrase(b)); this.p.moi(f); return; }
    ajoute(f.bilan ??= {}); if (f.bilan.rendus && f.bilan.rendus.length > 40) f.bilan.rendus.shift(); this.e.sale('joueurs', f.id);
  }
  private phrase(b: Bilan, court = false, /** le carnet garde les textes : aucun nom n'y est recopié */ noms = true) {
    const qui = (id: string) => noms ? nomDe(this.p, id) : 'Un équipier';
    const l: string[] = [], rapportes = [...(b.objets ? [`${pluriel(b.objets, 'objet')} au dépôt`] : []), ...(b.ramenes ?? [])]; if (rapportes.length) l.push((court ? rapportes.slice(0, 3) : rapportes).join(', '));
    const R = b.rendus ?? []; if (R.length && court && R.length > 2) l.push(`${pluriel(R.length, 'objet')} prêtés vous sont rendus`); else for (const r of R) l.push(`${qui(r.par)} vous a rendu : ${r.quoi}`); const M = (b.missions ?? []).map((m) => m.par ? `${qui(m.par)} ${m.texte}` : m.texte); l.push(...(court ? M.slice(0, 2) : M)); return l.join('. ').replace(/^./, (c) => c.toUpperCase());
  }
  /** À l'arrivée : ce qui est arrivé entre-temps entre dans la cour, puis un seul message ; le détail va au carnet. */
  accueillir(f: Fiche): string | null {
    for (const r of f.retours ?? []) this.route.set(r.bien, f.id);
    for (const r of [...f.retours ?? []]) if (r.arrive <= this.h) this.arriver(f, r, true); const b = f.bilan; if (!b) return null; delete f.bilan; this.e.sale('joueurs', f.id);
    const tout = this.phrase(b, false, false); if (!tout) return null; this.e.noter(f, 'absence-' + this.h, `Pendant votre absence : ${tout}.`); return `Pendant votre absence : ${this.phrase(b, true)}`;
  }

  // -------------------------------------------------------------- laissé dehors
  enRoute(id: string): Retour | null { const j = this.route.get(id); return j ? this.e.joueurs.get(j)?.retours?.find((r) => r.bien === id) ?? null : null; }
  /** Refuse de se servir d'un bien qui voyage encore. */
  arrive(id: string) { const r = this.route.size ? this.enRoute(id) : null; if (r) refuser(`Il est en chemin, encore ${Math.max(1, Math.ceil((r.arrive - this.h) / 60_000))} min`); }
  private refusModule(m: Module): string | null {
    const p = this.p; if (m.e.travail) return 'Confiée pour un travail : elle se ramène par la route'; const T = this.e.toutDe(m.e.id); if (T.some((i) => i.fret && !i.fret.feuille /* un papier suit le véhicule */)) return 'Une charge confiée est à bord : elle se livre par la route'; if (T.some((i) => i.def === 'demibatterie')) return 'Le fret du bac est à bord : il voyage par la route'; if (!m.actif) return null; const c = this.e.convoi(m.e.id);
    if (p.bac.enTraversee(m.e.id)) return 'En pleine traversée du bac'; if (p.ponts.tient(m.e.id)) return 'Sur un pont élévateur levé'; if (c.some((q) => p.aBord(q.e.id).length)) return 'Quelqu’un est à bord'; if (p.vitesse(m.e.id) > 0.6) return 'Il roule encore'; return null;
  }
  private refusObjet(i: ItemEnt): string | null {
    const p = this.p; if (i.fret) return 'Charge confiée'; if (i.def === 'demibatterie') return 'Le fret du bac voyage par la route'; if (i.loc.at === 'main') return `Dans les mains de ${nomDe(p, i.loc.player)}`; if (i.loc.at !== 'module') return null;
    const m = this.e.modules.get(i.loc.module)!; if (!m.actif) return null; if (p.bac.enTraversee(m.e.id)) return 'En pleine traversée du bac'; if (p.aBord(m.e.id).length) return 'Quelqu’un est à bord'; return p.vitesse(m.e.id) > 0.6 ? 'Son véhicule roule encore' : null;
  }
  /** Mes biens restés au loin ou chez quelqu'un d'autre. Le lieu d'un absent n'est pas dit. */
  lister(s: Session): Dehors[] {
    const p = this.p, e = this.e, j = s.f.id, w = p.posMonde(s), out: Dehors[] = [];
    for (const m of e.possede(j)) { const r = this.enRoute(m.e.id); if (r) { out.push({ id: m.e.id, type: 'module', nom: m.e.name, spec: m.e.spec, parts: m.e.parts, arrive: r.arrive }); continue; } const q = this.pose(m).p, d = plat(q, w); if (d < CHEZ_LUI) continue; const non = this.refusModule(m); out.push({ id: m.e.id, type: 'module', nom: m.e.name, spec: m.e.spec, parts: m.e.parts, p: q, lieu: endroit(q), depuis: this.d.usage[m.e.id], prix: prixRetour('module', d), ...(non && { refus: non }) }); }
    for (const i of e.objets.values()) {
      if (i.owner !== j || i.butin) continue; const r = this.route.size ? this.enRoute(i.id) : null; if (r) { out.push({ id: i.id, type: 'item', nom: itemDef(i.def).label, def: i.def, color: i.color, arrive: r.arrive }); continue; }
      const m = i.loc.at === 'module' ? e.modules.get(i.loc.module) : null, autrui = m && m.e.owner !== j ? m.e.owner : i.loc.at === 'main' && i.loc.player !== j ? i.loc.player : poseCache(p, i); if (i.loc.at !== 'monde' && !autrui) continue;
      const q = i.loc.at === 'monde' ? i.loc.p : m ? this.pose(m).p : w, /* chez quelqu'un, le prix ne dépend pas de la distance : il la dirait */ d = autrui ? 0 : plat(q, w); if (!autrui && d < CHEZ_LUI) continue; const non = this.refusObjet(i);
      out.push({ id: i.id, type: 'item', nom: itemDef(i.def).label, def: i.def, color: i.color, depuis: this.d.dehors[i.id], prix: prixRetour('item', d), ...(autrui ? { chez: nomDe(p, autrui) } : { p: q, lieu: endroit(q) }), ...(non && { refus: non }) });
    }
    return out;
  }
  ramener(s: Session, biens: string[], payer: boolean, comptoir: boolean): Partial<ActResult> {
    const p = this.p, e = this.e, f = s.f, w = p.posMonde(s); if (!comptoir) refuser('Cela se demande au dépôt d’une aire ou au garage'); const l = new Map(this.lister(s).map((q) => [q.id, q])), bons: Dehors[] = [], non: string[] = [];
    for (const id of new Set(biens)) { const q = l.get(id); if (!q) { non.push('Un de ces biens n’est plus dehors'); continue; } if (q.arrive) { non.push('Déjà en chemin'); continue; } if (q.refus) { non.push(`${this.nom(q)} : ${q.refus}`); continue; } bons.push(q); }
    if (!bons.length) refuser(non[0] ?? 'Rien à ramener'); const mods = bons.filter((q) => q.type === 'module').map((q) => e.modules.get(q.id)!), cour = mods.length ? courDe(w) ?? refuser('Il faut une cour : demandez-le depuis une aire ou un garage') : null;
    const prix = bons.reduce((n, q) => n + q.prix!, 0); if (payer && f.credits < prix) refuser(`Il faut ${prix} crédits, vous en avez ${f.credits}. Sans payer, tout arrive en 30 minutes`);
    // places trouvées avant la première écriture : ensuite plus rien ne peut échouer
    const garde = new Set(mods.map((m) => m.e.id)), groupes: Module[][] = []; for (const m of mods) if (!m.e.tow || !garde.has(m.e.tow)) { const g = [m]; for (let q = e.suivant(m.e.id); q && garde.has(q.e.id); q = e.suivant(q.e.id)) g.push(q); groupes.push(g); }
    const autres = p.emprises(garde), poses = payer ? groupes.map((g) => { const q = placeDans(cour!, p.gabarits(g), autres, [w[0], w[2]]) ?? refuser('La cour est pleine : faites de la place, ou choisissez une autre aire'); for (const [k, m] of g.entries()) autres.push(emprise(q[k]!, m.e.spec)); return q; }) : [];
    if (payer) e.solde(f, -prix, 0, { genre: 'rapatriement', reference: bons.map((q) => q.id).join(' ').slice(0, 200) });
    for (const q of bons) if (q.type === 'item') { const i = e.objets.get(q.id)!; i.state.open = false; descendre(p, i); p.deplacer(i, { at: 'consigne', player: f.id }); delete this.d.dehors[i.id]; } this.sale();
    groupes.forEach((g, k) => {
      for (const m of [g[0]!, e.suivant(g.at(-1)!.e.id)]) if (m?.e.tow) { const av = m.e.tow; if (m.actif) p.sim.unhitch(m.e.id); m.e.tow = null; m.e.state.parked = true; if (m.actif) { p.sim.wake(av); p.sim.wake(m.e.id); } p.majModule(m); }
      if (g.some((m) => m.actif)) p.ranger(g.filter((m) => m.actif)); if (payer) { g.forEach((m, n) => { m.e.pose = poses[k]![n]!; }); p.activer(g); }
    });
    if (!payer) { for (const m of mods) m.e.tow = null; const arrive = this.h + ROUTE_MS; f.retours = [...(f.retours ?? []), ...bons.map((q) => ({ bien: q.id, arrive, ...(q.type === 'module' && { cour: [cour!.x, cour!.y, cour!.z] as Vec3 }) }))]; for (const q of bons) this.route.set(q.id, f.id); }
    p.moi(f); const quoi = bons.length === 1 ? this.nom(bons[0]!) : pluriel(bons.length, 'bien'); return { why: `${quoi} : ${payer ? `ramené pour ${prix} crédits` : 'en chemin, 30 minutes'}${non.length ? `. ${non[0]}` : ''}`, data: this.lister(s) };
  }
  private nom(q: { id: string }) { const m = this.e.modules.get(q.id), i = this.e.objets.get(q.id); return m ? m.e.name : i ? itemDef(i.def).label : 'Ce bien'; }
  /** Fin d'un voyage gratuit. Un véhicule attend son propriétaire pour prendre sa place dans la cour. */
  private arriver(f: Fiche, r: Retour, entree = false) {
    const p = this.p, m = this.e.modules.get(r.bien), i = this.e.objets.get(r.bien); if (m && !entree && !p.present(f.id)) return;
    f.retours = f.retours!.filter((q) => q !== r); if (!f.retours.length) delete f.retours; this.route.delete(r.bien); this.e.sale('joueurs', f.id);
    const dire = (ajoute: (b: Bilan) => void) => { if (entree) ajoute(f.bilan ??= {}); else this.noter(f, ajoute); };
    if (i && i.owner === f.id) dire((b) => { b.objets = (b.objets ?? 0) + 1; }); if (!m || m.e.owner !== f.id) return;
    const w = r.cour ?? m.e.pose.p; p.chargerSol(w); const g = p.gabarits([m]), autres = p.emprises(); m.e.pose = (placeDans(courDe(w) ?? aireSure(w, 200) ?? lieu('depart')!, g, autres, [w[0], w[2]]) ?? p.trouver(g, autres, w))[0]!; this.d.usage[m.e.id] = this.h; this.sale(); p.activer([m]);
    dire((b) => { (b.ramenes ??= []).push(`${m.e.name} vous attend : ${endroit(m.e.pose.p)}`); });
  }

  // -------------------------------------------------------------- poser dehors
  /** Avant de poser : au plus tant d'affaires par joueur dans un même kilomètre. Rend combien il y en aura. */
  compter(i: ItemEnt, q: Vec3): number { if (!i.owner || i.fret) return 0; const k = secteur(q); let n = 1; for (const o of this.e.objets.values()) if (o !== i && o.owner === i.owner && o.loc.at === 'monde' && !o.butin && secteur(o.loc.p) === k) n++; if (n > PAR_JOUEUR) refuser(`Vous avez déjà ${PAR_JOUEUR} affaires posées dans ce coin. Rangez-en une à bord ou au dépôt`); return n; }
  annonce(n: number) { return n === PAR_JOUEUR ? `${PAR_JOUEUR} affaires posées ici : la suivante ira à bord ou au dépôt` : n === ALERTE ? `${ALERTE} affaires posées dans ce coin, sur ${PAR_JOUEUR} possibles` : undefined; }
  /** Au démarrage : plus de feux de détresse. La charge que quelqu'un portait l'attend 15 s dans ses bras, puis est posée là où il était. */
  private charges = -1; private ouvert = -1e9; ouvrir() { this.ouvert = this.p.t; this.charges = this.p.t + GRACE_SIEGE; for (const k in this.d.emprunts) if (!this.e.modules.has(k)) delete this.d.emprunts[k];
    for (const m of this.e.modules.values()) if (m.e.state.detresse) { delete m.e.state.detresse; this.e.sale('modules', m.e.id); } }
}
