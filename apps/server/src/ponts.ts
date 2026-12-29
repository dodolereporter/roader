/** Ponts élévateurs : qui est posé dessus, qui commande, ce qui monte. Le portage est celui du bac (`sim.carry`), à la verticale. */
import type { Pose, Vec3 } from '@roader/content';
import type { PontPhase } from '@roader/protocol';
import { courseDe, montePont, pontA, recentrer, rot, sousPont, surPont, toWorld, yawOf } from '@roader/physics';
import { PONT, pontLocal, pontMonde, PONTS, suiviPonts, suivrePonts, type Pont } from '@roader/world';
import type { Mod } from '@roader/physics';
import type { Module } from './etat.ts';
import { chevauche, emprise, enLigne, murs, type Emprise } from './lieux.ts';
import type { Partie, Session } from './partie.ts';
import { Refus, refuser } from './valide.ts';

const PORTEE = 4, VEILLE = 25, /** rayon de la cour d'un garage */ COUR = 60;
interface Levage { /** véhicule à pousser dessus dès que la place est libre */ attente?: { s: Session; m: Module } | null; p: Pont; f: PontPhase; /** hauteur, et son changement à ce pas */ h: number; dh: number; /** pose exacte du module au sol */ sol: Pose | null; par: string; /** pose à la prise, et part du recentrage déjà faite */ pris?: { de: Pose; k: number } | null }
/** Rectangle au sol du plateau, sans les rampes. */
const plateau = (p: Pont, marge = 0): Emprise => ({ x: p.x, z: p.z, hx: PONT.ext + marge, hz: PONT.len / 2 + marge, yaw: p.yaw });

export class Ponts {
  private tous = new Map<string, Levage>(); private vu = -1;
  constructor(private p: Partie) {
    const e = p.etat;
    // arrêt du serveur, pont levé : le véhicule est rendu au sol, exactement où il était posé, et le pont repart baissé
    for (const [id, l] of Object.entries(e.ponts)) { const m = e.modules.get(l.module); if (m) { m.e.pose = structuredClone(l.sol); e.sale('modules', m.e.id); } delete e.ponts[id]; e.sale('monde', 'ponts'); }
    this.region();
  }
  /** Les ponts suivent les joueurs et les véhicules présents ; `vers` : endroit où quelqu'un va être posé, le sien doit déjà y être. Un pont levé, en mouvement ou commandé reste en service. */
  region(vers?: Vec3) {
    const p = this.p; suivrePonts([...(vers ? [vers] : []), ...[...p.sessions.values()].map((s) => p.posMonde(s)), ...[...p.sim.mods.values()].map((m) => p.sim.pose(m).p)].map((w) => [w[0], w[2]] as const), (id) => { const l = this.tous.get(id); return !!l && (l.h > 0 || l.f.de !== l.f.vers || !!l.f.module); });
    if (this.vu === suiviPonts.version) return; this.vu = suiviPonts.version; p.sim.suivrePonts();
    for (const id of [...this.tous.keys()]) if (!PONTS.some((q) => q.id === id)) this.tous.delete(id);
    for (const q of PONTS) if (!this.tous.has(q.id)) this.tous.set(q.id, { p: q, f: { id: q.id, de: 0, vers: 0, t0: p.t, module: null }, h: 0, dh: 0, sol: null, par: '' });
  }
  phases(): PontPhase[] { return [...this.tous.values()].map((l) => l.f); }
  hauteur(id: string) { return this.tous.get(id)?.h ?? 0; }
  /** Pont qui porte ce module, dès que l'ordre de monter est donné et jusqu'au retour au sol. */
  tient(module: string): Levage | null { for (const l of this.tous.values()) if (l.f.module === module) return l; return null; }
  private poses() { return [...this.p.sim.mods.values()].map((m) => ({ id: m.id, pose: this.p.sim.pose(m), lay: m.lay })); }
  /** Ce qui est posé sur un pont, levé ou non. */
  charge(l: Levage) { return l.f.module ? { module: l.f.module, approche: null } : surPont(l.p, l.h, this.poses()); }
  proche(w: Vec3, r: number): Levage | null { let b: Levage | null = null, d = r; for (const l of this.tous.values()) { const e = Math.hypot(w[0] - l.p.x, w[2] - l.p.z); if (e < d && Math.abs(w[1] - l.p.y) < 8) { d = e; b = l; } } return b; }
  /** Le module repose-t-il sur un pont, bien calé et à l'arrêt ? */
  pose(id: string): Levage | null { for (const l of this.tous.values()) if (this.charge(l).module === id && this.p.vitesse(id) < 0.3) return l; return null; }
  /** Pont pris par le véhicule de quelqu'un d'autre : on répare au sol, dans la cour. Personne n'attend un voyageur absent ou occupé. */
  prisParAutrui(s: Session, m: Module): boolean {
    const l = this.proche(this.p.posMonde(s), COUR); if (!l) return false; const q = this.charge(l), id = q.module ?? q.approche?.id, o = id && id !== m.e.id ? this.p.etat.modules.get(id) : null; if (!o || o.e.owner === s.f.id) return false;
    const v = this.p.sim.pose(this.p.corps(m.e.id)!).p; return Math.hypot(v[0] - l.p.x, v[2] - l.p.z) < COUR && Math.abs(v[1] - l.p.y) < 8;
  }
  /** Ayant droit encore là, autre que celui qui demande : on lui parle au lieu de déplacer son véhicule. */
  private gardien(l: Levage, c: Module[], s: Session, r: number) { return [...this.p.sessions.values()].find((o) => o !== s && o.liaison && c.some((k) => this.p.droit(o.f.id, k)) && Math.hypot(this.p.posMonde(o)[0] - l.p.x, this.p.posMonde(o)[2] - l.p.z) < r); }
  /** Pose recouvrant un pont levé : rien ne doit réapparaître dedans. */
  encombre(e: Emprise) { return [...this.tous.values()].some((l) => l.h > 0.02 && chevauche(e, plateau(l.p, 0.5))); }
  /** Déplacement vertical à donner à des pieds posés sur un plateau qui bouge. */
  elan(w: Vec3) { for (const l of this.tous.values()) if (l.dh && montePont(l.p, l.h - l.dh, w)) return l.dh; return 0; }

  // -------------------------------------------------------------- mouvement
  avancer() {
    for (const l of this.tous.values()) {
      l.dh = 0; if (l.f.de === l.f.vers) continue; const q = pontA(l.f, this.p.t);
      if (l.f.vers < l.f.de) { const g = this.dessous(l); if (g) { this.fixer(l, l.h, l.h); this.annoncer(l, `${g}. Le pont s’est arrêté`); continue; } }
      l.dh = q.h - l.h; l.h = q.h; this.p.sim.movePont(l.p.id, l.h);
      const b = l.f.module ? this.p.corps(l.f.module) : null; if (b && l.pris) this.caler(l, b); else if (b) this.p.sim.porter(b, 0, l.sol!.p[1] + l.h - this.p.sim.pose(b).p[1], 0);
      if (q.fini) { if (l.h > 0) this.fixer(l, l.h, l.h); else this.deposer(l); }
    }
  }
  /** Les premiers instants de la levée ramènent dans l'axe un véhicule posé de travers. */
  private caler(l: Levage, b: Mod) {
    const g = l.pris!, a = g.de, z = l.sol!; g.k = Math.min(1, g.k + 1 / 50); const k = g.k * g.k * (3 - 2 * g.k), m = (i: 0 | 1 | 2) => a.p[i] + (z.p[i] - a.p[i]) * k, s = a.q.reduce((n, v, i) => n + v * z.q[i]!, 0) < 0 ? -1 : 1, q = a.q.map((v, i) => v * s + (z.q[i]! - v * s) * k), n = Math.hypot(...q);
    this.p.sim.mener(b, { p: [m(0), m(1) + l.h, m(2)], q: q.map((v) => v / n) as Pose['q'] }); if (g.k === 1) l.pris = null;
  }
  /** Trois fois par seconde : un pont levé à vide redescend de lui-même dès que la place est libre. */
  veiller() {
    this.region(); for (const l of this.tous.values()) {
      if (!l.f.module && l.h > 0 && l.f.de === l.f.vers && !this.dessous(l)) this.fixer(l, l.h, 0);
      const a = l.attente; if (!a || l.f.de !== l.f.vers) continue; l.attente = null; if (l.h > 0 || !a.s.liaison || !a.m.actif) continue; let dit: string; try { dit = this.amener(a.s, l.p.id, a.m); } catch (x) { if (!(x instanceof Refus)) throw x; dit = x.message; } this.p.info(a.s.f.id, dit);
    }
  }
  private fixer(l: Levage, de: number, vers: number, module = l.f.module) { l.f = { id: l.p.id, de, vers, t0: this.p.t, module }; for (const s of this.p.sessions.values()) s.liaison?.envoyer('pont', this.p.partage.pont(s, l.f)); }
  private annoncer(l: Levage, text: string) { this.p.diffuser('ev', { k: 'info', text }, (s) => Math.hypot(this.p.posMonde(s)[0] - l.p.x, this.p.posMonde(s)[2] - l.p.z) < VEILLE); }
  private noter(l: Levage) { const e = this.p.etat; if (l.f.module && l.sol) e.ponts[l.p.id] = { module: l.f.module, sol: l.sol }; else delete e.ponts[l.p.id]; e.sale('monde', 'ponts'); }
  /** Retour au sol : le module redevient un véhicule comme les autres, à sa pose d'origine. */
  private deposer(l: Levage) {
    const id = l.f.module; this.rendre(l); this.fixer(l, 0, 0, null); this.noter(l); const m = id ? this.p.etat.modules.get(id) : null; if (m) this.p.majModule(m);
  }
  private rendre(l: Levage) { const b = l.f.module ? this.p.corps(l.f.module) : null; if (b && l.sol) { this.p.sim.carry(b, false); this.p.sim.setPose(b, l.sol); this.p.chocs.menager([b.id]); } l.sol = null; l.pris = null; l.f = { ...l.f, module: null }; }
  /** Un module porté va quitter le pont d'autorité (rangé, dégagé, repêché) : il retrouve d'abord le sol, le pont suivra à vide. */
  lacher(id: string) { const l = this.tient(id); if (!l) return; this.rendre(l); this.fixer(l, l.h, l.h, null); this.noter(l); }
  /** Corps physique refait pendant qu'il est en l'air : le portage reprend aussitôt. */
  reprendre(id: string) { const l = this.tient(id), b = l && this.p.corps(id); if (b) this.p.sim.carry(b, true); }

  // -------------------------------------------------------------- sécurité
  private dessous(l: Levage): string | null {
    for (const s of this.p.sessions.values()) if (!s.siege && !s.walk.aboard && sousPont(l.p, l.h, s.walk.p)) return `${s.f.name} est sous le pont`;
    for (const m of this.p.sim.mods.values()) if (m.id !== l.f.module && l.h > 0.02 && Math.abs(this.p.sim.pose(m).p[1] - l.p.y) < 1 && chevauche(emprise(this.p.sim.pose(m), m.spec), plateau(l.p))) return `${this.p.etat.modules.get(m.id)!.e.name} est sous le pont`;
    return null;
  }
  /** Remorque dételée dont la caisse ou le timon mord sur le plateau : on la recule à la main, s'il y a la place. */
  private ecarter(l: Levage, s: Session, garde: string) {
    for (const b of this.p.sim.mods.values()) {
      if (b.id === garde) continue; const q = this.p.sim.pose(b); if (Math.hypot(q.p[0] - l.p.x, q.p[2] - l.p.z) > 14 || Math.abs(q.p[1] - l.p.y) > 2) continue;
      const rects = b.lay.hull.map((k): Emprise => { const c = toWorld(q, [k.c[0], 0, k.c[2]]); return { x: c[0], z: c[2], hx: k.h[0], hz: k.h[2], yaw: yawOf(q.q) }; }); if (!rects.some((r) => chevauche(r, plateau(l.p, 0.06)))) continue;
      const m = this.p.etat.modules.get(b.id)!, gene = `${m.e.name} gêne la montée du pont`, c = this.p.etat.convoi(b.id); if (c[0] !== m || !b.lay.front || !this.p.droit(s.f.id, m) || c.some((k) => this.p.aBord(k.e.id).length || this.p.vitesse(k.e.id) > 0.3)) refuser(`${gene} : éloignez cet élément`);
      const sens = Math.sign(pontLocal(l.p, q.p)[2]) || -1, axe = rot([0, Math.sin(l.p.yaw / 2), 0, Math.cos(l.p.yaw / 2)], [0, 0, sens]), autres = this.p.emprises(new Set(c.map((k) => k.e.id))); let ok = false;
      for (let d = 0.2; d < 2.6 && !ok; d += 0.2) {
        const bouge = (e: Emprise): Emprise => ({ ...e, x: e.x + axe[0] * d, z: e.z + axe[2] * d }); if (rects.some((r) => chevauche(bouge(r), plateau(l.p, 0.06)))) continue;
        const poses = c.map((k): Pose => { const v = this.p.sim.pose(this.p.corps(k.e.id)!); return { p: [v.p[0] + axe[0] * d, v.p[1] + 0.02, v.p[2] + axe[2] * d], q: v.q }; }); if (poses.some((v, i) => autres.some((o) => chevauche(emprise(v, c[i]!.e.spec), o)))) break;
        this.p.poserConvoi(c, poses); ok = true;
      }
      if (!ok) refuser(`${gene}, et il n’y a pas la place de le reculer`);
    }
  }

  // -------------------------------------------------------------- commande
  commander(s: Session, id: string, ordre: 'monter' | 'baisser' | 'arreter'): string {
    const l = this.tous.get(id) ?? refuser('Ce pont n’existe pas'), w = this.p.posMonde(s), k = pontMonde(l.p, PONT.cx, 0, PONT.cz); if (s.siege || s.walk.aboard) refuser('Descendez d’abord : le pont se commande à pied');
    if (Math.hypot(w[0] - k[0], w[2] - k[2]) > PORTEE || Math.abs(w[1] - l.p.y) > 3) refuser('Approchez-vous du boîtier de commande');
    const bouge = l.f.de !== l.f.vers, m = l.f.module ? this.p.etat.modules.get(l.f.module)! : null;
    if (ordre === 'arreter') { if (!bouge) refuser('Le pont est déjà immobile'); this.fixer(l, l.h, l.h); return 'Pont arrêté'; }
    if (bouge) refuser(l.par === s.f.id ? `Le pont ${l.f.vers > l.f.de ? 'monte' : 'descend'} déjà` : `Le pont ${l.f.vers > l.f.de ? 'monte' : 'descend'} déjà : ${this.p.etat.joueurs.get(l.par)?.name ?? 'quelqu’un'} vient de le commander`);
    if (ordre === 'baisser') {
      if (l.h <= 0) refuser('Le pont est déjà baissé');
      // un pont partagé ne reste jamais bloqué : sans ayant droit à côté, n'importe qui peut rendre le véhicule au sol
      if (m && !this.p.droit(s.f.id, m)) { const q = [...this.p.sessions.values()].find((o) => o.liaison && this.p.droit(o.f.id, m) && Math.hypot(this.p.posMonde(o)[0] - l.p.x, this.p.posMonde(o)[2] - l.p.z) < VEILLE); if (q) refuser(`${m.e.name} est sur le pont : voyez avec ${q.f.name}`); }
      const g = this.dessous(l); if (g) refuser(`${g} : le pont ne descend pas`); l.par = s.f.id; this.fixer(l, l.h, 0); return 'Le pont descend';
    }
    const n = m ?? this.monter(l, s); if (!this.p.droit(s.f.id, n)) refuser(`${n.e.name} appartient à ${this.p.etat.joueurs.get(n.e.owner)?.name ?? 'quelqu’un d’autre'}`);
    const c = courseDe(l.p, n.e.spec); if (c < 0.2) refuser(`${n.e.name} toucherait la charpente : ce pont ne peut pas le lever`); if (c <= l.h + 0.01) refuser(c < PONT.course ? 'Le pont est au plus haut : la charpente est juste au-dessus' : 'Le pont est au plus haut');
    if (!m) { const b = this.p.corps(n.e.id)!; this.ecarter(l, s, n.e.id); const la = this.p.sim.pose(b); l.sol = recentrer(l.p, la); l.pris = l.sol === la ? null : { de: la, k: 0 }; l.f = { ...l.f, module: n.e.id }; this.p.sim.carry(b, true); this.noter(l); }
    l.par = s.f.id; this.fixer(l, l.h, c); return c < PONT.course - 0.01 ? `Le pont monte, à ${c.toFixed(1).replace('.', ',')} m seulement : la charpente est basse` : 'Le pont monte';
  }
  /** Véhicule laissé sur le pont : tant que la personne qui l'a garé est dans les parages, on lui demande ; sinon il est rangé dans la cour. */
  private liberer(l: Levage, id: string, s: Session) {
    const p = this.p, c = p.etat.convoi(id), nom = p.etat.modules.get(id)!.e.name, ici = this.gardien(l, c, s, VEILLE * 2);
    if (ici || c.some((k) => p.aBord(k.e.id).length)) refuser(`${nom}${ici ? `, à ${ici.f.name},` : ''} occupe le pont : garez-vous à côté, la réparation se fait aussi au sol`);
    const poses = p.trouver(p.gabarits(c), p.emprises(new Set(c.map((k) => k.e.id))), [l.p.x, l.p.y, l.p.z]);
    p.poserConvoi(c, poses); for (const j of new Set(c.map((k) => k.e.owner))) p.info(j, `${nom} a été rangé dans la cour pour libérer le pont`);
  }
  /** Personne ne reste bloqué faute de savoir se caler : un véhicule garé dans la cour est poussé sur le pont, avec son convoi si la place le permet. */
  amener(s: Session, id: string, m: Module): string {
    const p = this.p, l = this.tous.get(id) ?? refuser('Ce pont n’existe pas'), w = p.posMonde(s), b = p.sim.pose(p.corps(m.e.id)!), q = this.charge(l), nom = m.e.name;
    if (Math.hypot(w[0] - l.p.x, w[2] - l.p.z) > COUR || Math.abs(w[1] - l.p.y) > 8) refuser('Revenez d’abord au garage'); if (Math.hypot(b.p[0] - l.p.x, b.p[2] - l.p.z) > COUR || Math.abs(b.p[1] - l.p.y) > 8) refuser(`Garez d’abord ${nom} dans la cour du garage`);
    const c = p.etat.convoi(m.e.id), notre = new Set(c.map((k) => k.e.id)); if (q.module === m.e.id) refuser(`${nom} est déjà sur le pont`); if (l.h > 0 || l.f.de !== l.f.vers) { // laissé en l'air : il redescend, et le véhicule demandé prend la place tout seul
      const o = l.f.module ? p.etat.modules.get(l.f.module)! : null, g = o && this.gardien(l, p.etat.convoi(o.e.id), s, VEILLE * 2); if (g) refuser(`${o!.e.name}, à ${g.f.name}, occupe le pont : garez-vous à côté, la réparation se fait aussi au sol`);
      if (l.f.de === l.f.vers) { const x = this.dessous(l); if (x) refuser(`${x} : le pont ne descend pas`); l.par = s.f.id; this.fixer(l, l.h, 0); } l.attente = { s, m }; return `Le pont redescend, ${nom} y montera ensuite`;
    }
    if (c.some((k) => p.vitesse(k.e.id) > 0.3)) refuser('Attendez l’arrêt complet');
    for (const k of [...p.sim.mods.values()]) if (!notre.has(k.id) && chevauche(emprise(p.sim.pose(k), k.spec), plateau(l.p, 0.3))) this.liberer(l, k.id, s);
    if (this.placer(l, c, m)) return `${nom} est sur le pont`; if (c.length < 2 || !this.placer(l, [m], m)) return refuser('La place manque autour du pont : garez-vous ailleurs dans la cour, puis recommencez');
    return `${nom} est sur le pont. ${c.filter((k) => k !== m).map((k) => k.e.name).join(' et ')} : dételé, resté dans la cour`;
  }
  /** Pose `m` au milieu du pont avec ceux de `c` ; ce qui n'en fait pas partie est dételé et reste où il est. */
  private placer(l: Levage, c: Module[], m: Module): boolean {
    const p = this.p, autres = p.emprises(new Set(c.map((k) => k.e.id)));
    const g = p.gabarits(c), i = c.indexOf(m), y = l.p.y + PONT.bas + 0.03;
    for (const sens of [0, Math.PI]) {
      const a = l.p.yaw + sens, ligne = enLigne({ p: [l.p.x, y, l.p.z], q: [0, Math.sin(a / 2), 0, Math.cos(a / 2)] }, g), dx = ligne[i]!.p[0] - l.p.x, dz = ligne[i]!.p[2] - l.p.z, poses = ligne.map((k): Pose => { const x = k.p[0] - dx, z = k.p[2] - dz; return { p: [x, Math.abs(pontLocal(l.p, [x, y, z])[2]) < PONT.len / 2 + 1 ? y : (p.sol([x, y, z]) ?? y) + 0.06, z], q: k.q }; });
      if (poses.some((k, n) => { const e = emprise(k, c[n]!.e.spec); return Math.abs(k.p[1] - y) > 0.5 || autres.some((o) => chevauche(e, o)) || murs(e.x, e.z, 8, k.p[1]).some((o) => chevauche(e, o)); })) continue;
      const suite = p.etat.suivant(m.e.id); for (const r of [m.e.tow ? m : null, suite ?? null]) if (r && (!c.includes(r) || c.length === 1)) { p.sim.unhitch(r.e.id); r.e.tow = null; r.e.state.parked = true; p.sim.wake(r.e.id); p.majModule(r); }
      p.poserConvoi(c, poses); return true;
    }
    return false;
  }
  /** Tout ce qui doit être vrai avant de décoller. */
  private monter(l: Levage, s: Session): Module {
    const p = this.p, q = this.charge(l), nom = (id: string) => p.etat.modules.get(id)!.e.name; if (!q.module) return refuser(q.approche ? `${nom(q.approche.id)} : ${q.approche.why}` : 'Le pont est vide : avancez un véhicule entre les colonnes, roues sur les deux chemins');
    const m = p.etat.modules.get(q.module)!, b = p.corps(q.module)!; if (!p.droit(s.f.id, m)) refuser(`${m.e.name} appartient à ${p.etat.joueurs.get(m.e.owner)?.name ?? 'quelqu’un d’autre'}`); if (p.vitesse(m.e.id) > 0.3) refuser('Attendez l’arrêt complet');
    const autre = m.e.tow ? p.etat.modules.get(m.e.tow) : p.etat.suivant(m.e.id); if (autre) refuser(`${m.e.name} est encore attelé à ${autre.e.name} : dételez d’abord`);
    const bord = p.aBord(m.e.id); if (bord.length) refuser(`${bord.map((o) => o.f.name).join(' et ')} ${bord.length > 1 ? 'sont' : 'est'} encore à bord de ${m.e.name}`); if (m.e.state.deployed) refuser(`Repliez d’abord ${m.e.name}`);
    const v = p.sim.pose(b), e = emprise(v, m.e.spec, 0.2); for (const o of p.sessions.values()) if (!o.siege && !o.walk.aboard && o.walk.p[1] > v.p[1] + 0.8 && chevauche(e, { x: o.walk.p[0], z: o.walk.p[2], hx: 0.1, hz: 0.1, yaw: 0 })) refuser(`${o.f.name} est sur le toit`);
    return m;
  }
}
