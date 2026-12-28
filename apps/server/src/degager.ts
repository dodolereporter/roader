/**
 * Dégagement après une retouche du décor. Une sauvegarde peut tomber dans un mur neuf, sous un plancher devenu solide ou au-dessus d'un sol abaissé :
 * à la première entrée d'une zone, ce qui est pris est remonté ou poussé au point libre le plus proche. Rien ne se perd, aucun attelage ne se défait.
 * Le contrôle attend qu'un pas de calcul soit passé sur la tuile : avant, ni rayon ni forme ne la voient.
 */
import { itemDef, itemSize, type ItemEnt, type Pose, type Vec3 } from '@roader/content';
import { RAPIER, TILE, toWorld, yawQuat, type Mod } from '@roader/physics';
import { nearestRoad, surfaceY } from '@roader/world';
import { decorSousAilleurs } from '@roader/world/annonces';
import { chevauche, emprise } from './lieux.ts';
import type { Partie, Session } from './partie.ts';

/** Jeu laissé au contact : un pare-chocs appuyé contre un mur n'est pas pris dedans. */
const JEU = 0.14;
const ANNEAUX = [0, 0.6, 1.2, 2, 3, 4.5, 6.5, 9, 12, 16], DIRS = 12;
/** Pour un objet : tous les cinq centimètres d'abord, il ne part jamais plus loin que nécessaire. */ const FINS = [...Array.from({ length: 41 }, (_, i) => i * 0.05), ...ANNEAUX.filter((r) => r > 2)];
const tuile = (x: number, z: number) => Math.floor(x / TILE) + ',' + Math.floor(z / TILE);

export class Degagement {
  private objets = new Map<string, string[]>(); private modules = new Set<string>(); private gens = new WeakSet<Session>(); private avant = new Set<string>();
  /** ce qui a été déplacé depuis l'ouverture, pour les essais et le journal */ faits: { quoi: 'joueur' | 'convoi' | 'objet'; id: string; de: Vec3; vers: Vec3 }[] = [];
  constructor(private p: Partie) {}
  /** À l'ouverture : seuls les objets venus de la sauvegarde sont à contrôler, pas ceux qu'on posera ensuite. */
  ouvrir() { for (const i of this.p.etat.objets.values()) if (i.loc.at === 'monde') { const k = tuile(i.loc.p[0], i.loc.p[2]), l = this.objets.get(k); if (l) l.push(i.id); else this.objets.set(k, [i.id]); } }

  /** Décor en cours de recherche sous les objets d'une tuile, puis un tour d'attente : la simulation ne voit un volume retiré qu'au pas suivant. */ private attente = new Map<string, { ids: string[]; pret: number }>(); private tour = 0;
  /** D'abord le décor s'efface devant ce que des joueurs ont posé ; ensuite seulement on regarde ce qui reste pris. */
  private preparer(k: string, ids: string[]) {
    const l = ids.flatMap((id) => { const i = this.p.etat.objets.get(id); return i?.owner && !i.butin && i.loc.at === 'monde' ? [{ id, p: i.loc.p, yaw: i.loc.yaw, t: itemSize(i) }] : []; }), a = { ids, pret: Infinity }; this.attente.set(k, a); const suite = () => { a.pret = this.tour + 2; }; if (!l.length) return suite();
    void decorSousAilleurs(l.flatMap((o) => [...o.p, o.yaw, o.t[0] / 2, o.t[1], o.t[2] / 2])).then((r) => r.forEach((q, n) => { if (q.length) this.p.decor.effacer(q, l[n]!.id); })).catch((e: Error) => console.error('Décor à effacer illisible :', e.message)).finally(suite);
  }

  /** Trois fois par seconde. */
  veiller() {
    this.tour++; for (const [k, a] of this.attente) if (this.tour >= a.pret) { this.attente.delete(k); this.poses(a.ids); }
    const la = this.p.sim.tuilesEnPlace(), prets = new Set([...la].filter((k) => this.avant.has(k))); this.avant = la;
    for (const k of prets) { const l = this.objets.get(k); if (l) { this.objets.delete(k); this.preparer(k, l); } }
    for (const id of this.modules) if (!this.p.sim.mods.has(id)) this.modules.delete(id);
    for (const m of [...this.p.sim.mods.values()]) {
      if (this.modules.has(m.id)) continue; const c = this.p.sim.chain(m.id); if (!c.every((q) => { const v = this.p.sim.pose(q).p; return prets.has(tuile(v[0], v[2])); })) continue;
      for (const q of c) this.modules.add(q.id); this.convoi(c);
    }
    for (const s of this.p.sessions.values()) { if (this.gens.has(s)) continue; if (s.siege || s.walk.aboard) { this.gens.add(s); continue; } if (!prets.has(tuile(s.walk.p[0], s.walk.p[2]))) continue; this.gens.add(s); this.joueur(s); }
  }

  /** Premier sol sous un point, cherché de `haut` au-dessus à `bas` au-dessous ; null dans un solide ou dans le vide. */
  private sol(x: number, y: number, z: number, haut: number, bas: number): number | null { const h = this.p.sim.rayon([x, y + haut, z], [0, -1, 0], haut + bas); return h && h.t > 0.005 ? y + haut - h.t : null; }
  private noter(quoi: 'joueur' | 'convoi' | 'objet', id: string, de: Vec3, vers: Vec3) { this.faits.push({ quoi, id, de: [...de], vers: [...vers] }); if (this.faits.length > 400) this.faits.shift(); console.log(`Dégagé : ${quoi} ${id}, ${Math.hypot(vers[0] - de[0], vers[1] - de[1], vers[2] - de[2]).toFixed(1)} m`); }

  // -------------------------------------------------------------- joueurs
  private joueur(s: Session) {
    const w = s.walk, p = [...w.p] as Vec3, n = this.p.sim.niveau(p[0], p[2]); if (this.p.bac.surLEau(p) || n !== null && n > p[1] + 0.5) return;
    const corps = this.p.sim.touche([p[0], p[1] + 1.05, p[2]], [0, 0, 0, 1], new RAPIER.Capsule(0.45, 0.14)), y = this.sol(p[0], p[1], p[2], 1.6, 3), enfoui = y === null ? p[1] < surfaceY(p[0], p[2]) - 0.3 : y > p[1] + 0.12;
    if (!corps && !enfoui) return; const v = this.p.placeSure(y === null && enfoui ? [p[0], surfaceY(p[0], p[2]) + 0.1, p[2]] : p); this.p.mettreAPied(s, v); this.noter('joueur', s.f.id, p, v);
  }

  // -------------------------------------------------------------- convois
  /** Une caisse dans un solide ? */
  private pris(m: Mod, q: Pose) { return m.lay.hull.some((h) => this.p.sim.touche(toWorld(q, h.c), q.q, new RAPIER.Cuboid(Math.max(0.05, h.h[0] - JEU), Math.max(0.05, h.h[1] - JEU), Math.max(0.05, h.h[2] - JEU)))); }
  /** Hauteur du sol sous chaque roue, comptée depuis le bas de la roue ; null si l'une n'a rien sous elle. */
  private roues(m: Mod, q: Pose, haut: number, bas: number): number[] | null { const out: number[] = []; for (const w of m.wheels) { if (w.jockey) continue; const c = toWorld(q, [w.x, 0, w.z]), y = this.sol(c[0], c[1], c[2], haut, bas); if (y === null) return null; out.push(y - c[1]); } return out; }
  private convoi(c: Mod[]) {
    const P = this.p, tenu = (m: Mod) => m.carried || !!P.ponts.tient(m.id) || P.bac.enTraversee(m.id) || P.bac.surLEau(P.sim.pose(m).p) || m.immerge > 0; if (c.some(tenu)) return;
    const poses = c.map((m) => P.sim.pose(m)), mal = c.some((m, i) => { const q = poses[i]!; if (this.pris(m, q)) return true; if (!m.frozen) return false; const r = this.roues(m, q, 1.1, 1.2); return !r || Math.max(...r) > 0.3 || Math.max(...r) < -0.45; });
    if (!mal) return;
    const mods = c.map((m) => P.etat.modules.get(m.id)!), siens = new Set(c.map((m) => m.id)), v = this.glisser(c, poses, P.emprises(siens)) ?? P.trouver(P.gabarits(mods), P.emprises(siens), poses[0]!.p);
    P.poserConvoi(mods, v); this.noter('convoi', c[0]!.id, poses[0]!.p, v[0]!.p); for (const m of c) for (const s of P.aBord(m.id)) P.info(s.f.id, 'Votre convoi était pris dans le décor : le voilà dégagé');
  }
  /** Tout le convoi d'un bloc, attelages intacts, au plus près : là où chaque roue porte et où rien ne touche. */
  private glisser(c: Mod[], poses: Pose[], autres: ReturnType<Partie['emprises']>): Pose[] | null {
    const P = this.p, t = poses[0]!.p, enfoui = Math.max(0, surfaceY(t[0], t[2]) - t[1]), leve = enfoui > 1.5 && !nearestRoad(t[0], t[2], 12)?.sample.tunnel ? enfoui : 0;
    for (const r of ANNEAUX) for (let a = 0; a < (r ? DIRS : 1); a++) {
      const dx = Math.sin(a * 2 * Math.PI / DIRS) * r, dz = Math.cos(a * 2 * Math.PI / DIRS) * r, la = poses.map((q): Pose => ({ p: [q.p[0] + dx, q.p[1] + leve, q.p[2] + dz], q: q.q }));
      const h: number[] = []; if (!c.every((m, i) => { const l = this.roues(m, la[i]!, 2, 2.2); if (l) h.push(...l); return !!l; })) continue;
      const haut = Math.max(...h); if (haut - Math.min(...h) > 0.4 || haut > 1.6) continue; for (const q of la) q.p[1] += haut + 0.05;
      const sec = la.every((q) => { const n = P.sim.niveau(q.p[0], q.p[2]); return n === null || n < q.p[1] + 0.2; }), libre = la.every((q, i) => { const e = emprise(q, c[i]!.spec, 0.1), n = r > 0 ? nearestRoad(e.x, e.z, 12) : null; return !(n && n.dist < n.road.half + 1.2 && Math.abs(n.sample.y - q.p[1]) < 3) && !autres.some((o) => chevauche(e, o)) && !P.ponts.encombre(e); });
      if (sec && libre && !c.some((m, i) => this.pris(m, la[i]!))) return la;
    }
    return null;
  }

  // -------------------------------------------------------------- objets posés dehors
  private boite(i: ItemEnt) { const s = itemSize(i); return [s[0] / 2, s[1] / 2, s[2] / 2] as Vec3; }
  /** Le cœur de l'objet, la moitié de son volume, est-il dans un solide ? Un coin qui mord un mur se laisse tranquille. */
  private noye(p: Vec3, yaw: number, b: Vec3, k = 0.5) { return this.p.sim.touche([p[0], p[1] + b[1], p[2]], yawQuat(yaw), new RAPIER.Cuboid(Math.max(0.01, b[0] * k), Math.max(0.01, b[1] * k), Math.max(0.01, b[2] * k))); }
  private poses(ids: string[]) {
    const tous = ids.flatMap((id) => { const i = this.p.etat.objets.get(id); return i && i.loc.at === 'monde' ? [i] : []; }), faits = new Set<string>();
    for (const i of tous) {
      if (faits.has(i.id) || i.loc.at !== 'monde') continue; const { p, yaw } = i.loc, b = this.boite(i), perdu = p[1] < surfaceY(p[0], p[2]) - 0.6 && this.sol(p[0], p[1], p[2], 0.6, 3) === null; if (!perdu && !this.noye(p, yaw, b)) continue;
      // ce qui était posé dessus suit
      const dessus = tous.filter((o) => o !== i && !faits.has(o.id) && o.loc.at === 'monde' && o.loc.p[1] >= p[1] + b[1] * 2 - 0.12 && o.loc.p[1] < p[1] + b[1] * 2 + 1 && Math.hypot(o.loc.p[0] - p[0], o.loc.p[2] - p[2]) < Math.max(b[0], b[2]));
      const v = this.placeObjet(perdu ? [p[0], surfaceY(p[0], p[2]) + 0.05, p[2]] : p, yaw, b), de = [...p] as Vec3; faits.add(i.id);
      if (!v) { this.p.rendre(i, null); for (const o of dessus) { faits.add(o.id); this.p.rendre(o, null); } this.noter('objet', i.id, de, de); continue; }
      this.p.deplacer(i, { at: 'monde', p: v, yaw }); this.noter('objet', i.id, de, v); this.prevenir(i, Math.hypot(v[0] - de[0], v[1] - de[1], v[2] - de[2]));
      for (const o of dessus) if (o.loc.at === 'monde') { faits.add(o.id); this.p.deplacer(o, { at: 'monde', p: [o.loc.p[0] + v[0] - de[0], o.loc.p[1] + v[1] - de[1], o.loc.p[2] + v[2] - de[2]], yaw: o.loc.yaw }); }
    }
  }
  /** Le bien d'un joueur a bougé de plus de trente centimètres : c'est écrit dans son carnet. */
  private prevenir(i: ItemEnt, d: number) { const f = i.owner && !i.butin ? this.p.etat.joueurs.get(i.owner) : null; if (!f || d <= 0.3 || i.loc.at !== 'monde') return; const m = d.toFixed(1).replace('.', ','); if (this.p.etat.noter(f, `degage-${i.id}-${Date.now().toString(36)}`, `${i.nom ?? itemDef(i.def).label} : pris dans un mur ou sous le sol, déplacé de ${m} m pour rester accessible.`)) this.p.moi(f); }
  /** Point libre le plus proche ; monter de plus d'un demi-mètre compte comme un détour, pour ne pas finir sur le mur. */
  private placeObjet(p: Vec3, yaw: number, b: Vec3): Vec3 | null {
    let mieux: Vec3 | null = null, cout = 1e9;
    for (const r of FINS) { if (r >= cout) break; for (let a = 0; a < (r ? 24 : 1); a++) {
      const x = p[0] + Math.sin(a * Math.PI / 12) * r, z = p[2] + Math.cos(a * Math.PI / 12) * r, y = this.sol(x, p[1], z, 1.3, 2.5); if (y === null) continue; const v: Vec3 = [x, y + 0.01, z], k = r + Math.max(0, Math.abs(y - p[1]) - 0.5) * 5;
      if (k < cout && !this.noye([x, y + 0.04, z], yaw, b, 0.95)) { mieux = v; cout = k; }
    } }
    return mieux;
  }
}
