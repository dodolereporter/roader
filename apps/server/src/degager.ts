/**
 * Dégagement après une retouche du décor. Une sauvegarde peut tomber dans un mur neuf, sous un plancher devenu solide ou au-dessus d'un sol abaissé :
 * à la première entrée d'une zone, ce qui est pris est remonté ou poussé au point libre le plus proche. Rien ne se perd, aucun attelage ne se défait.
 * Le contrôle attend qu'un pas de calcul soit passé sur la tuile : avant, ni rayon ni forme ne la voient.
 */
import { itemDef, itemSize, type ItemEnt, type Pose, type Vec3 } from '@roader/content';
import { RAPIER, TILE, toWorld, yawQuat, type Mod } from '@roader/physics';
import { actif, ground, nearestRoad, surfaceY } from '@roader/world';
import { versantEntaille, type MondeGen } from '@roader/world/gen';
import { decorSousAilleurs } from '@roader/world/annonces';
import type { Module } from './etat.ts';
import { chevauche, emprise, endroit } from './lieux.ts';
import type { Partie, Session } from './partie.ts';
import { placeProche } from './proche.ts';

/** Jeu laissé au contact : un pare-chocs appuyé contre un mur n'est pas pris dedans. */
const JEU = 0.14;
const ANNEAUX = [0, 0.6, 1.2, 2, 3, 4.5, 6.5, 9, 12, 16], DIRS = 12;
/** Pour un objet : tous les cinq centimètres d'abord, il ne part jamais plus loin que nécessaire. */ const FINS = [...Array.from({ length: 41 }, (_, i) => i * 0.05), ...ANNEAUX.filter((r) => r > 2)];
/** Millisecondes par tour pour chercher une place. */ const PART = 2;
const tuile = (x: number, z: number) => Math.floor(x / TILE) + ',' + Math.floor(z / TILE);

export class Degagement {
  private objets = new Map<string, string[]>(); private modules = new Set<string>(); private gens = new WeakSet<Session>(); private avant = new Set<string>(); /** convois en attente d'une place au bord d'une route */ private file = new Map<string, { ids: string; de: Vec3; it: ReturnType<typeof placeProche> }>();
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
      if (this.modules.has(m.id)) continue; const c = this.p.sim.chain(m.id); if (!c.every((q) => this.p.sim.tuilesSous(q).every((k) => prets.has(k)))) continue; /* une roue sur la tuile d'à côté, encore absente, ferait croire au vide */
      for (const q of c) this.modules.add(q.id); if (!this.convoi(c)) for (const q of c) this.modules.delete(q.id); // sa place n'est pas prête : au prochain passage
    }
    for (const s of this.p.sessions.values()) { if (this.gens.has(s)) continue; if (s.siege || s.walk.aboard) { this.gens.add(s); continue; } if (!prets.has(tuile(s.walk.p[0], s.walk.p[2]))) continue; this.gens.add(s); this.joueur(s); }
  }

  /** À chaque tour, deux millisecondes au plus : une place au bord de la route la plus proche, pour ceux que rien de libre n'entourait. */
  chercher() {
    const [e] = this.file; if (!e) return; const P = this.p, [id, f] = e, c = P.sim.mods.has(id) ? P.sim.chain(id) : [], t = performance.now();
    // dételé, rangé, repris ou déplacé entre-temps : on le jugera de nouveau là où il est
    const change = () => c.map((m) => m.id).join() !== f.ids || c.some((m) => this.tenu(m)) || Math.hypot(...P.sim.pose(c[0]!).p.map((v, i) => v - f.de[i]!)) > 1; if (!c.length || change()) { this.file.delete(id); for (const m of c) this.modules.delete(m.id); return; }
    let r = f.it.next(); while (!r.done && !r.value && performance.now() - t < PART) r = f.it.next(); if (!r.done) { if (r.value) { this.file.delete(id); this.file.set(id, f); } /* il attend son sol : au suivant */ return; }
    this.file.delete(id); const mods = c.map((m) => P.etat.modules.get(m.id)!); P.poserConvoi(mods, r.value); this.noter('convoi', id, f.de, r.value[0]!.p); this.annoncer(mods, f.de, r.value[0]!.p);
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
  private tenu(m: Mod) { const P = this.p; return m.carried || !!P.ponts.tient(m.id) || P.bac.enTraversee(m.id) || P.bac.surLEau(P.sim.pose(m).p) || m.immerge > 0; }
  private convoi(c: Mod[]): boolean {
    const P = this.p; if (c.some((m) => this.tenu(m))) return true;
    const poses = c.map((m) => P.sim.pose(m)), mal = c.some((m, i) => { const q = poses[i]!; if (this.pris(m, q)) return true; if (!m.frozen) return false; const r = this.roues(m, q, 1.1, 1.2); return !r || Math.max(...r) > 0.3 || Math.max(...r) < -0.45; });
    if (!mal) return true;
    const mods = c.map((m) => P.etat.modules.get(m.id)!), siens = new Set(c.map((m) => m.id)), v = this.glisser(c, poses, P.emprises(siens));
    if (!v) { this.file.set(c[0]!.id, { ids: c.map((m) => m.id).join(), de: [...poses[0]!.p], it: placeProche(P, mods, poses, () => this.glisser(c, poses, P.emprises(siens))) }); return true; }
    if (!P.pretOuTard('degager:' + c[0]!.id, v[0]!.p)) return false; P.poserConvoi(mods, v); this.noter('convoi', c[0]!.id, poses[0]!.p, v[0]!.p); this.annoncer(mods, poses[0]!.p, v[0]!.p); return true;
  }
  /** Le mot aux personnes à bord et aux propriétaires, où qu'ils soient ; loin de sa place, il dit la distance et l'endroit, et le carnet le garde. */
  private annoncer(mods: Module[], de: Vec3, vers: Vec3) {
    const P = this.p, d = Math.hypot(vers[0] - de[0], vers[2] - de[2]), loin = d > 30, la = `${loin ? Math.round(d / 10) * 10 : Math.max(1, Math.round(d))} m`, texte = loin ? `Votre convoi était pris dans le décor. Il a été déplacé de ${la}. ${endroit(vers)}` : 'Votre convoi était pris dans le décor : le voilà dégagé', dits = new Set<string>();
    for (const id of new Set(mods.map((m) => m.e.owner))) { const f = P.etat.joueurs.get(id); if (!f) continue; dits.add(id); if (!P.present(id)) { if (loin) P.departs.noter(f, (b) => { (b.missions ??= []).push({ texte }); }); continue; } P.info(id, texte, undefined, d > 50 && !mods.some((m) => P.aBord(m.e.id).some((s) => s.f.id === id)) ? { nom: 'Votre convoi', p: [vers[0], vers[2]] } : undefined); if (loin && P.etat.noter(f, `convoi-${mods[0]!.e.id}-${Date.now().toString(36)}`, `${texte}.`)) P.moi(f); }
    for (const m of mods) for (const s of P.aBord(m.e.id)) if (!dits.has(s.f.id)) { dits.add(s.f.id); P.info(s.f.id, loin ? texte.replace('Votre', 'Le') : 'Le convoi était pris dans le décor : le voilà dégagé'); }
  }
  /** Tout le convoi d'un bloc, attelages intacts, au plus près : là où chaque roue porte et où rien ne touche. */
  private glisser(c: Mod[], poses: Pose[], autres: ReturnType<Partie['emprises']>): Pose[] | null {
    const P = this.p, t = poses[0]!.p, /* sous un pont, `surfaceY` rend le tablier : on n'y est pas enterré */ enfoui = Math.max(0, Math.min(surfaceY(t[0], t[2]), ground(t[0], t[2]).y) - t[1]), leve = enfoui > 1.5 && !nearestRoad(t[0], t[2], 12)?.sample.tunnel ? enfoui : 0;
    for (const r of ANNEAUX) for (let a = 0; a < (r ? DIRS : 1); a++) {
      const dx = Math.sin(a * 2 * Math.PI / DIRS) * r, dz = Math.cos(a * 2 * Math.PI / DIRS) * r, la = poses.map((q): Pose => ({ p: [q.p[0] + dx, q.p[1] + leve, q.p[2] + dz], q: q.q }));
      const h: number[] = []; if (!c.every((m, i) => { const l = this.roues(m, la[i]!, 2, 2.2); if (l) h.push(...l); return !!l; })) continue;
      const haut = Math.max(...h); if (haut - Math.min(...h) > 0.4 || haut > 1.6) continue; for (const q of la) q.p[1] += haut + 0.05;
      const sec = la.every((q) => { const n = P.sim.niveau(q.p[0], q.p[2]); return n === null || n < q.p[1] - 0.05; }), libre = la.every((q, i) => { const e = emprise(q, c[i]!.spec, 0.1), n = r > 0 || leve + haut > 0.25 /* remonté, il ne finit pas au milieu de la chaussée ou d'un pont */ ? nearestRoad(e.x, e.z, 12) : null; return !(n && n.dist < n.road.half + 1.2 && Math.abs(n.sample.y - q.p[1]) < 3) && !autres.some((o) => chevauche(e, o)) && !P.ponts.encombre(e); });
      if (sec && libre && !c.some((m, i) => this.pris(m, la[i]!))) return la;
    }
    return null;
  }

  // -------------------------------------------------------------- objets posés dehors
  private boite(i: ItemEnt) { const s = itemSize(i); return [s[0] / 2, s[1] / 2, s[2] / 2] as Vec3; }
  /** Le cœur de l'objet, la moitié de son volume, est-il dans un solide ? Un coin qui mord un mur se laisse tranquille. */
  private noye(p: Vec3, yaw: number, b: Vec3, k = 0.5) { return this.p.sim.touche([p[0], p[1] + b[1], p[2]], yawQuat(yaw), new RAPIER.Cuboid(Math.max(0.01, b[0] * k), Math.max(0.01, b[1] * k), Math.max(0.01, b[2] * k))); }
  /** Autour d'une entrée de tunnel reculée, et hors de la galerie : la colline y est creuse, un point sous le relief serait perdu pour tout le monde. */
  private entaille(p: Vec3): boolean {
    if (!actif || !versantEntaille(actif.gen as MondeGen, p[0] + actif.ox, p[2] + actif.oz)) return false; const n = nearestRoad(p[0], p[2], 12); return !(n?.sample.tunnel && n.dist < n.road.half + 1.3 && Math.abs(p[1] - n.sample.y - 2) < 4);
  }
  /** Au jour : pas sous le relief, rien par-dessus, et du sol tout autour, pas une fente entre roche et versant. */
  private auJour(x: number, y: number, z: number): boolean { const h = this.sol(x, y, z, 1.2, 0.3); return y > surfaceY(x, z) - 0.5 && h !== null && Math.abs(h - y) < 0.06 && [[0.15, 0], [-0.15, 0], [0, 0.15], [0, -0.15]].every(([a, b]) => { const v = this.sol(x + a!, y, z + b!, 0.8, 0.8); return v !== null && Math.abs(v - y) < 0.4; }); }
  /** `o` est-il posé sur `i` ? Le monde fixe seul est vu des rayons : un objet qui en porte un autre se cherche ici. */
  private sur(o: ItemEnt, i: ItemEnt): boolean { if (o === i || o.loc.at !== 'monde' || i.loc.at !== 'monde') return false; const p = i.loc.p, q = o.loc.p, b = this.boite(i), haut = p[1] + b[1] * 2; return q[1] >= haut - 0.12 && q[1] < haut + 1 && Math.hypot(q[0] - p[0], q[2] - p[2]) < Math.max(b[0], b[2]); }
  /** Tout ce qui est empilé sur `i`, d'étage en étage, même de l'autre côté d'une limite de tuile. */
  private pile(i: ItemEnt): ItemEnt[] { const out: ItemEnt[] = [], file = [i]; for (let k = file.pop(); k; k = file.pop()) for (const o of this.p.etat.objets.values()) if (o !== i && !o.butin && !out.includes(o) && this.sur(o, k)) { out.push(o); file.push(o); } return out; }
  private porte(i: ItemEnt): boolean { for (const o of this.p.etat.objets.values()) if (this.sur(i, o)) return true; return false; }
  /** Plus de place alentour : la consigne pour ce qui est à quelqu'un, le point sûr le plus proche pour le reste, jamais le dépôt de départ. */
  private ranger(i: ItemEnt, rang: number) {
    if (i.loc.at !== 'monde') return; const { p, yaw } = i.loc, de = [...p] as Vec3;
    if (i.owner) { this.p.rendre(i, null); this.noter('objet', i.id, de, de); const f = i.butin ? null : this.p.etat.joueurs.get(i.owner); if (f && this.p.etat.noter(f, `degage-${i.id}-${Date.now().toString(36)}`, `${i.nom ?? itemDef(i.def).label} : plus accessible là où vous l’aviez laissé, rangé à la consigne.`)) this.p.moi(f); return; }
    const w = this.p.placeSure([p[0], surfaceY(p[0], p[2]) + 0.1, p[2]]), v = this.placeObjet([w[0] + (rang % 3) * 0.7, w[1], w[2] + Math.floor(rang / 3) * 0.7], yaw, this.boite(i)) ?? w; this.p.deplacer(i, { at: 'monde', p: v, yaw }); this.noter('objet', i.id, de, v);
  }
  /** Resté en l'air là où le versant a été entaillé : ni sol, ni meuble, ni mur contre lui. */
  private enLAir(p: Vec3, yaw: number, b: Vec3): boolean {
    return this.entaille(p) && this.sol(p[0], p[1], p[2], 0.3, 0.6) === null && this.sol(p[0], p[1], p[2], 0.3, 40) !== null && !this.p.sim.touche([p[0], p[1] + b[1], p[2]], yawQuat(yaw), new RAPIER.Cuboid(b[0] + 0.05, b[1] + 0.05, b[2] + 0.05));
  }
  private poses(ids: string[]) {
    // du plus bas au plus haut : un support passe avant ce qu'il porte
    const y = (i: ItemEnt) => (i.loc.at === 'monde' ? i.loc.p[1] : 0), tous = ids.flatMap((id) => { const i = this.p.etat.objets.get(id); return i && i.loc.at === 'monde' ? [i] : []; }).sort((a, b) => y(a) - y(b)), faits = new Set<string>();
    for (const i of tous) {
      if (faits.has(i.id) || i.loc.at !== 'monde') continue; const { p, yaw } = i.loc, b = this.boite(i), perdu = p[1] < surfaceY(p[0], p[2]) - 0.6 && this.sol(p[0], p[1], p[2], 0.6, 3) === null, vide = !perdu && this.enLAir(p, yaw, b) && !this.porte(i); if (!perdu && !vide && !this.noye(p, yaw, b)) continue;
      // ce qui était posé dessus suit
      const dessus = this.pile(i).filter((o) => !faits.has(o.id));
      const v = this.placeObjet(perdu ? [p[0], surfaceY(p[0], p[2]) + 0.05, p[2]] : vide ? [p[0], Math.max(surfaceY(p[0], p[2]), this.sol(p[0], p[1], p[2], 0.3, 40)!) + 0.05, p[2]] : p, yaw, b, this.entaille(p)), de = [...p] as Vec3; faits.add(i.id);
      if (!v) { [i, ...dessus].forEach((o, n) => { faits.add(o.id); this.ranger(o, n); }); continue; }
      this.p.deplacer(i, { at: 'monde', p: v, yaw }); this.noter('objet', i.id, de, v); this.prevenir(i, Math.hypot(v[0] - de[0], v[1] - de[1], v[2] - de[2]), vide);
      for (const o of dessus) if (o.loc.at === 'monde') { faits.add(o.id); this.p.deplacer(o, { at: 'monde', p: [o.loc.p[0] + v[0] - de[0], o.loc.p[1] + v[1] - de[1], o.loc.p[2] + v[2] - de[2]], yaw: o.loc.yaw }); }
    }
  }
  /** Le bien d'un joueur a bougé de plus de trente centimètres : c'est écrit dans son carnet. */
  private prevenir(i: ItemEnt, d: number, vide = false) { const f = i.owner && !i.butin ? this.p.etat.joueurs.get(i.owner) : null; if (!f || d <= 0.3 || i.loc.at !== 'monde') return; const m = d.toFixed(1).replace('.', ','); if (this.p.etat.noter(f, `degage-${i.id}-${Date.now().toString(36)}`, `${i.nom ?? itemDef(i.def).label} : ${vide ? 'resté en l’air après des travaux sur le versant' : 'pris dans un mur ou sous le sol'}, déplacé de ${m} m pour rester accessible.`)) this.p.moi(f); }
  /** Point libre le plus proche ; monter de plus d'un demi-mètre compte comme un détour, pour ne pas finir sur le mur. */
  private placeObjet(p: Vec3, yaw: number, b: Vec3, jour = false): Vec3 | null {
    let mieux: Vec3 | null = null, cout = 1e9;
    for (const r of FINS) { if (r >= cout) break; for (let a = 0; a < (r ? 24 : 1); a++) {
      const x = p[0] + Math.sin(a * Math.PI / 12) * r, z = p[2] + Math.cos(a * Math.PI / 12) * r, y = this.sol(x, p[1], z, 1.3, 2.5); if (y === null || jour && !this.auJour(x, y, z)) continue; const v: Vec3 = [x, y + 0.01, z], k = r + Math.max(0, Math.abs(y - p[1]) - 0.5) * 5;
      if (k < cout && !this.noye([x, y + 0.04, z], yaw, b, 0.95)) { mieux = v; cout = k; }
    } }
    return mieux;
  }
}
