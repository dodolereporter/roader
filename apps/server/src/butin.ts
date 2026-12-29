/**
 * Trouvailles du monde. Ce qui est posé dehors est partagé : le premier qui le prend l'emporte, la place se regarnit plus tard.
 * Un contenant s'ouvre pour tous, mais chacun y trouve son propre contenu : qui passe après n'arrive jamais devant un coffre vidé.
 * Rien n'existe tant que personne n'approche, et rien n'est enregistré tant que rien n'est pris : seules les prises se retiennent.
 */
import { CATALOGUE, apresArret, aRendre, delaiRetour, heureRetour, plancherDe, presentsDe, MATIERE, RECOLTABLES, type Lot, CLE, contenuButin, ENSEMBLES, horsButin, itemDef, itemSize, TOUS_OBJETS, LEVIERS, masseDe, PRIME_ENSEMBLE, suiteButin, surSoi, teinteButin, tientLa, tirerButin, UNIQUES, etatNeuf, type ItemEnt, type ItemKey, type SpotButin, type Vec3 } from '@roader/content';
import { RAPIER, yawQuat } from '@roader/physics';
import { butinAilleurs } from '@roader/world/annonces';
import { rareteObjet } from '../../../packages/content/src/raretes.ts';
import { PART_ACQUIS, porteurDe, teintePorteur, tirerAcquis } from './acquis-lieux.ts';
import { acquisDe } from './acquis.ts';
import type { Fiche } from './etat.ts';
import { chevauche } from './lieux.ts';
import { descendre } from './objets.ts';
import type { Partie, Session } from './partie.ts';
import { ajouterSac } from './recolte.ts';
import { refuser } from './valide.ts';

const H = 3_600_000, VUE = 90, OUBLI = 135, LECTURE = 170, PAS_LECTURE = 45, PRES = 14, /** au-delà, il faut des bras ou un véhicule tout près */ LOURD = 50, PLEIN = 400, GRAINE = 11;
/** Durées de base ; l'heure exacte de chaque place vient de la règle commune (content/retours.ts). */
export const RETOUR = { depart: 2 * H, commun: 20 * H, rare: 72 * H };
/** Une place vidée ne se regarnit pas sous les yeux de quelqu'un ; un nouveau venu, ou qui roule depuis un quart d'heure sans rien trouver, a la prochaine pour lui, dix minutes. */
const TEMOIN = 60, DISETTE = 900, RESERVE = 10 * 60_000;
/** Près du départ, tout revient vite : c'est là que passent les nouveaux venus. */
export const retourDe = (s: Pick<SpotButin, 'loin'>, def: ItemKey) => { const r = rareteObjet(def) ?? 'commun'; return s.loin < 0.05 ? RETOUR.depart : r !== 'commun' && r !== 'peu commun' ? RETOUR.rare : RETOUR.commun; };
export interface Prises { /** place : quand elle se regarnit, et combien de fois elle a servi */ pris: Record<string, { r: number; n: number; /** vidée quand, par qui */ t?: number; j?: string }>; /** parties d'avant : une pièce unique est maintenant trouvable une fois par chacun */ uniques: Record<string, string>; /** dernier passage du serveur, pour étaler les retours tombés pendant un arrêt */ vu?: number; /** biens laissés dehors : depuis quand */ dehors?: Record<string, number> }

export class Butin {
  /** places connues autour des joueurs */ private spots = new Map<string, SpotButin>(); private la = new Map<string, { i: ItemEnt; vus: Set<string>; contenu: Set<string> }>(); private lus = new WeakMap<Session, Vec3>(); private occupe = false; private refus = new Map<string, number>(); /** essais : horloge, lecture des places */ maintenant = () => Date.now(); lire = butinAilleurs;
  /** par joueur : secondes de route sans rien trouver, et où il était */ private quetes = new Map<string, { s: number; p: Vec3; d: [number, number] }>(); /** place gardée un moment pour quelqu'un */ private gardes = new Map<string, { j: string; fin: number }>();
  constructor(private p: Partie) {}
  private get e() { return this.p.etat; }
  voit(i: ItemEnt, joueur: string) { const b = i.butin!; return b.pour ? b.pour === joueur : !!this.la.get(b.s)?.vus.has(joueur); }
  spot(id: string) { return this.spots.get(id) ?? null; }
  materiel() { return this.la; }

  /** Une fois par seconde environ. */
  veiller() {
    if (!this.e.recolteOuverte) return; // ni place, ni objet, ni écriture tant que la récolte est fermée
    const P = this.p, l = [...P.sessions.values()].filter((s) => s.liaison).map((s) => ({ s, w: P.posMonde(s) }));
    this.reprendre(); for (const { s, w } of l) this.chercher(s, w, l);
    if (!this.occupe) for (const { s, w } of l) { const d = this.lus.get(s); if (d && Math.hypot(d[0] - w[0], d[2] - w[2]) < PAS_LECTURE) continue; this.lus.set(s, [...w]); this.occupe = true; void this.lire(w, LECTURE).then((r) => { for (const q of r ?? []) this.spots.set(q.id, q); if (!r) this.lus.delete(s); }).catch((e: Error) => console.error('Trouvailles illisibles :', e.message)).finally(() => { this.occupe = false; }); break; }
    const pres = (p: Vec3, r: number) => l.filter(({ w }) => Math.hypot(w[0] - p[0], w[2] - p[2]) < r); let neufs = 0;
    for (const [id, s] of this.spots) {
      const q = this.la.get(id); if (!q) { if (!pres(s.p, 400).length) { this.spots.delete(id); this.refus.delete(id); continue; } if (neufs < 4 && pres(s.p, VUE).length && this.poser(s, pres(s.p, VUE).map((e) => e.s.f), pres(s.p, TEMOIN).length > 0)) neufs++; continue; }
      const autour = new Set(pres(s.p, OUBLI).map(({ s }) => s.f.id)); if (!autour.size) { this.retirer(q.i); continue; }
      for (const { s: v } of pres(s.p, VUE)) if (!q.vus.has(v.f.id)) { q.vus.add(v.f.id); P.portee.donner(v, q.i); } for (const j of q.vus) if (!autour.has(j)) { q.vus.delete(j); const o = P.sessions.get(j); if (o) P.portee.oter(o, q.i.id); }
      if (s.genre === 'boite' && q.i.state.open) { const la = pres(s.p, PRES); if (!la.length) { if (!pres(s.p, 25).length) { this.vider(q); q.i.state.open = false; q.i.state.on = false; P.majObjet(q.i); } } else for (const { s: v } of la) this.garnir(s, q, v); }
    }
  }

  // ---------------------------------------------------------------- apparition
  /** Après un arrêt, les retours en retard se répartissent. Ensuite, l'heure est notée toutes les dix minutes, s'il y a de quoi. */
  private repris = false;
  private reprendre() {
    const B = this.e.butin, t = this.maintenant(); if (!this.repris) { this.repris = true; if (B.vu && t - B.vu > 20 * 60_000) for (const k in B.pris) { const q = B.pris[k]!; q.r = apresArret(k, q.n, q.r, B.vu, t); } B.vu = t; return; }
    if (t - (B.vu ?? 0) < 10 * 60_000) return; for (const _ in B.pris) { B.vu = t; this.e.sale('monde', 'butin'); break; }
  }
  /** Prises connues du même lieu : le petit secteur sur lequel se comptent plancher et affluence. */
  private secteur(s: SpotButin) { const L = s.id.slice(0, s.id.indexOf('~') + 1), l: { id: string; q: Prises['pris'][string] }[] = []; let total = 0; for (const [id, o] of this.spots) if (o.genre !== 'boite' && id.startsWith(L)) { total++; const q = this.e.butin.pris[id]; if (q && !this.la.has(id)) l.push({ id, q }); } return { total, l }; }
  /** Avant son heure, une place revient si le lieu est trop vide, le plus ancien d'abord ; jamais pour celui-là seul qui vient de la vider. */
  private avance(s: SpotButin, k: Prises['pris'][string], pour: readonly Fiche[]) {
    const g = this.gardes.get(s.id); if (g && pour.some((f) => f.id === g.j)) return true; if (k.t === undefined || !pour.some((f) => f.id !== k.j)) return false;
    const { total, l } = this.secteur(s); return aRendre(l.filter((e) => e.q.t !== undefined).map((e) => ({ id: e.id, depuis: e.q.t!, r: e.q.r })), total, plancherDe(s.id, s.loin), this.maintenant()).includes(s.id);
  }
  /** Trouvé : le compteur repart, et ce qui était gardé pour lui ne l'est plus. */
  private servi(f: Fiche) { const q = this.quetes.get(f.id); if (q) q.s = 0; for (const [k, g] of this.gardes) if (g.j === f.id) this.gardes.delete(k); if (!f.trouve) { f.trouve = true; this.e.sale('joueurs', f.id); } }
  /** Compte le temps de route sans rien trouver ; au bout, garde pour ce joueur la place la mieux située devant lui. */
  private chercher(s: Session, w: Vec3, l: { s: Session; w: Vec3 }[]) {
    const f = s.f, t = this.maintenant(); let q = this.quetes.get(f.id); if (!q) { this.quetes.set(f.id, q = { s: f.trouve ? 0 : DISETTE, p: [...w], d: [0, 0] }); return; }
    const dx = w[0] - q.p[0], dz = w[2] - q.p[2], d = Math.hypot(dx, dz); q.p = [...w]; if (d > 1 && d < 90) { q.s++; q.d = [dx / d, dz / d]; } if (q.s < DISETTE) return;
    for (const [k, g] of this.gardes) if (g.j === f.id) { if (g.fin > t) return; this.gardes.delete(k); q.s = DISETTE - 120; return; }
    let mieux: SpotButin | null = null, note = -1e9; for (const o of this.spots.values()) { if (o.genre === 'boite' || this.gardes.has(o.id) || (this.refus.get(o.id) ?? 0) > t) continue; const ex = o.p[0] - w[0], ez = o.p[2] - w[2], e = Math.hypot(ex, ez), k = this.e.butin.pris[o.id]; if (e < 30 || e > LECTURE || k && k.r > t && k.j === f.id && t - (k.t ?? 0) < 0.65 * RETOUR.depart) continue; if (!this.la.has(o.id) && l.some((v) => Math.hypot(v.w[0] - o.p[0], v.w[2] - o.p[2]) < TEMOIN)) continue; const n = (ex * q.d[0] + ez * q.d[1]) / e * 60 - e + (this.la.has(o.id) ? 40 : 0); if (n > note) { note = n; mieux = o; } }
    if (mieux) this.gardes.set(mieux.id, { j: f.id, fin: t + RESERVE });
  }
  private poser(s: SpotButin, pour: readonly Fiche[], vu: boolean): boolean {
    const t = this.maintenant(); if ((this.refus.get(s.id) ?? 0) > t) return false; const k = this.e.butin.pris[s.id]; if (k && (vu || k.r > t && !this.avance(s, k, pour))) return false; const h = suiteButin(`${GRAINE}|${s.id}|${k?.n ?? 0}`); let def: ItemKey | null, nom: string | undefined, color = '';
    if (s.genre === 'boite') { def = s.boite!; color = teinteButin(def, h()); } else {
      const u = h(), v = h(), c = h(), rare = UNIQUES.filter((q) => q.lieux.includes(s.lieu) && pour.some((f) => !this.aEu(f, q.cle)) && tientLa(s, q.def as ItemKey) && ![...this.la.values()].some((o) => o.i.nom === q.nom)); def = tirerButin(s, u); if (def) color = teinteButin(def, c);
      if (rare.length && v < 0.012) { const q = rare[Math.floor(v / 0.012 * rare.length)]!; def = q.def as ItemKey; nom = q.nom; color = q.color; }
    }
    const a = nom || s.genre === 'boite' ? null : this.acquerable(s, `${GRAINE}|${s.id}|${k?.n ?? 0}`); if (a) { def = a.def; color = a.color; } if (!def || !a && horsButin(def)) return this.plusTard(s.id); const T = itemSize({ def, state: { on: false, open: false, feet: true } }), d = T[2] / 2 + 0.01, x = s.p[0] + Math.sin(s.yaw) * d, z = s.p[2] + Math.cos(s.yaw) * d, mur = s.genre === 'mur'; let y = this.p.sol([x, s.p[1], z], 0.9, 1.2); if (y === null) return this.plusTard(s.id, 5000);
    if (mur) y = s.p[1] + Math.max(0.35, Math.min(1.55 - T[1] / 2, 2.25 - T[1])); const pos: Vec3 = [x, y, z], e = { x, z, hx: T[0] / 2, hz: T[2] / 2, yaw: s.yaw };
    // le décor calculé peut avoir changé : la place se vérifie toujours dans la simulation
    if (T[1] > 0.12 && this.p.sim.touche([x, y + T[1] / 2 + 0.06, z], yawQuat(s.yaw), new RAPIER.Cuboid(Math.max(0.02, T[0] / 2 - 0.06), Math.max(0.02, T[1] / 2 - 0.09), Math.max(0.02, T[2] / 2 - 0.06)))) return this.plusTard(s.id);
    if (this.p.emprises(new Set(), 0.1).some((v) => chevauche(v, e))) return this.plusTard(s.id, 60_000);
    const i: ItemEnt = { id: 'b_' + this.neuf(), type: 'item', rev: 1, def, owner: null, loc: { at: 'monde', p: pos, yaw: s.yaw }, state: { on: false, open: false, feet: true }, color, tag: { origin: s.ou, km: 0, restored: 0, signed: [] }, ...this.meca(def, h()), ...(nom ? { nom } : {}), ...(a && { acquis: a.acquis }), butin: { s: s.id, ...(s.genre === 'boite' ? { boite: true as const } : {}), ...(s.serrure ? { serrure: s.serrure } : {}) } };
    this.la.set(s.id, { i, vus: new Set(), contenu: new Set() }); this.e.ajouterObjet(i, false); this.p.sim.objet(i.id, i); return true;
  }
  /** Habit, pot ou pièce à la place de l'objet ordinaire, une fois sur quelques-unes. Rien tant que l'interrupteur est coupé ou que l'objet qui le porte n'existe pas. */
  private acquerable(s: SpotButin, cle: string, eu?: () => ReadonlySet<string>): { def: ItemKey; acquis: string; color: string } | null {
    if (!this.e.acquisOuverts) return null; const h = suiteButin(cle + '|acquis'); if (h() >= PART_ACQUIS[s.genre]) return null; const q = tirerAcquis(s, h(), eu?.()), def = q && porteurDe(q.famille) as ItemKey; return def && def in CATALOGUE && tientLa(s, def) ? { def, acquis: q.cle, color: teintePorteur(q.cle, h()) } : null;
  }
  private aEu(f: Fiche, cle: string) { return this.e.butin.uniques[cle] === f.id || !!f.uniques?.includes(cle); }
  private meca(def: ItemKey, u: number): Partial<ItemEnt> { const m = etatNeuf(def); if (!m) return {}; m.cond = Math.round((0.45 + u * 0.45) * 100) / 100; return { meca: m }; }
  private neuf() { return Math.random().toString(36).slice(2, 12) + Date.now().toString(36); }
  private plusTard(id: string, ms = 20 * 60_000) { this.refus.set(id, this.maintenant() + ms); return false; }
  private retirer(i: ItemEnt) { const q = this.la.get(i.butin!.s); if (q) this.vider(q); descendre(this.p, i); this.la.delete(i.butin!.s); this.effacer(i); }
  private effacer(i: ItemEnt) { this.e.effacer(i); this.p.sim.objet(i.id, null); this.p.portee.effacer(i.id); }

  // ---------------------------------------------------------------- contenants
  private cle(s: SpotButin, f: Fiche) { const k = f.butin?.[s.id]; return `${GRAINE}|${s.id}|${f.id}|${k?.n ?? 0}`; }
  private vider(q: { contenu: Set<string> }) { for (const k of q.contenu) { const i = this.e.objets.get(k); if (i?.butin) this.effacer(i); } q.contenu.clear(); }
  /** Crée ce que ce joueur trouve dans ce contenant ouvert, une fois par ouverture. */
  private garnir(s: SpotButin, q: { i: ItemEnt; contenu: Set<string> }, v: Session) {
    if ([...q.contenu].some((k) => this.e.objets.get(k)?.butin?.pour === v.f.id) || this.fait.get(q.i)?.has(v.f.id)) return; let vu = this.fait.get(q.i); if (!vu) this.fait.set(q.i, vu = new Set()); vu.add(v.f.id);
    const f = v.f, t = this.maintenant(), T = f.butin ??= {}, k = T[s.id], neuf = !k || k.r <= t; if (neuf) { T[s.id] = { r: t + delaiRetour(`${s.id}|${f.id}`, (k?.n ?? -1) + 1, (s.loin < 0.05 ? RETOUR.depart : RETOUR.commun) / H) * H, n: (k?.n ?? -1) + 1, p: [] }; this.servi(f); const l = Object.entries(T); if (l.length > PLEIN) for (const [c] of l.sort((a, b) => a[1].r - b[1].r).slice(0, l.length - PLEIN)) delete T[c]; this.e.sale('joueurs', f.id); }
    const cle = this.cle(s, f), e = T[s.id]!, u = suiteButin(cle + '|mat');
    // tiré une fois, puis gardé : ni le catalogue ni les chances d'une nouvelle version ne changent un coffre déjà ouvert
    // ouvert par une version qui n'enregistrait pas le contenu : ce qui a été pris ne revient pas, le reste est tiré une dernière fois
    if (!e.c) { const dejaPris = new Set<ItemKey>(); if (!neuf) { for (const i of this.e.objets.values()) if (i.owner === f.id && !i.butin && i.tag.origin === s.ou) dejaPris.add(i.def); console.log(`Coffre ${s.id} ouvert avant cette version : contenu fixé, ${e.p.length} place(s) déjà vidée(s)`); }
      e.c = contenuButin(s, cle).filter((o) => !e.p.includes(o.rang) && !dejaPris.has(o.def)).map((o) => { const a = o.def === CLE ? null : this.acquerable(s, `${cle}|${o.rang}`, () => new Set(acquisDe(this.p, f))); return a ? [o.rang, a.def, a.color, a.acquis] : [o.rang, o.def, o.color]; }); this.e.sale('joueurs', f.id); }
    for (const [rang, def, color, acquis] of e.c) { if (!TOUS_OBJETS.includes(def)) continue; const i: ItemEnt = { id: 'b_' + this.neuf(), type: 'item', rev: 1, def, owner: null, loc: { at: 'meuble', meuble: q.i.id, rang }, state: { on: false, open: false, feet: true }, color, tag: { origin: s.ou, km: 0, restored: 0, signed: [] }, ...this.meca(def, suiteButin(`${cle}|etat|${rang}`)()), ...(acquis && { acquis }), butin: { s: s.id, pour: f.id } }; q.contenu.add(i.id); this.e.ajouterObjet(i, false); this.p.dire(f.id, 'item', i); }
    // un peu de matière au fond, parfois ; ce que le sac ne prend pas attend là
    if (neuf && u() < 0.35) e.l = { [u() < 0.5 ? 'cuivre' : 'tissu']: 1 + Math.floor(u() * 4) }; if (!e.l) return; const eu = ajouterSac(this.p, f, e.l), dit: string[] = [], reste: Lot = {}; for (const m of RECOLTABLES) { const n = eu[m] ?? 0, r = (e.l[m] ?? 0) - n; if (n) dit.push(`${n} de ${MATIERE[m].label.toLowerCase()}`); if (r > 0) reste[m] = r; }
    if (Object.keys(reste).length) e.l = reste; else delete e.l; this.p.moi(f); this.p.info(f.id, dit.length ? `Au fond : ${dit.join(', ')}` : 'Il reste de la matière au fond, mais votre sac est plein');
  }
  private fait = new WeakMap<ItemEnt, Set<string>>();
  /** Un outil de récupération, ou un objet solide sous la main. */
  levier(v: Session) { if ((v.f.recolte?.outil ?? 0) > 0) return true; const w = this.p.posMonde(v); for (const i of this.e.objets.values()) if (LEVIERS.includes(i.def) && !i.butin && i.owner && (i.owner === v.f.id || v.f.friends.includes(i.owner))) { if (i.loc.at === 'main') { if (i.loc.player === v.f.id) return true; continue; } if (surSoi(this.e.porteur(i), v.f.id)) return true; const q = this.p.posObjet(i); if (q && Math.hypot(q[0] - w[0], q[2] - w[2]) < 15) return true; } return false; }
  private aide(v: Session, r: number) { const w = this.p.posMonde(v); return [...this.p.sessions.values()].some((q) => { if (q === v || !q.liaison || q.siege) return false; const o = this.p.posMonde(q); return Math.hypot(o[0] - w[0], o[2] - w[2]) < r && Math.abs(o[1] - w[1]) < 3; }); }
  /** Avant d'ouvrir ou de refermer. Rend ce qu'il y a à dire. */
  avantOuvrir(v: Session, i: ItemEnt, open: boolean): string | void {
    const b = i.butin!; if (!b.boite || !open || !b.serrure) return;
    if (b.serrure === 'cle') { const w = this.p.posMonde(v), L = [...this.e.objets.values()].filter((q) => q.def === CLE && q.owner === v.f.id && !q.butin), loin = (q: ItemEnt) => { const c = this.p.posObjet(q); return c ? Math.hypot(c[0] - w[0], c[2] - w[2]) : Infinity; }, k = L.find((q) => q.loc.at === 'main' ? q.loc.player === v.f.id : surSoi(this.e.porteur(q), v.f.id) || loin(q) < (q.loc.at === 'monde' ? 4 : /* rangée au véhicule d'à côté : on tend le bras, comme pour un outil */ 15)); if (!k) { const q = L.sort((a, b) => loin(a) - loin(b))[0], o = q && this.e.porteur(q).loc, m = o && (o.at === 'module' || o.at === 'casier') ? this.e.modules.get(o.module) : null; return refuser(m ? `Fermé à clé : vous avez rangé une clé dans ${m.e.name}, allez la chercher` : q && loin(q) < 200 ? `Fermé à clé : vous avez posé une clé à ${Math.round(loin(q))} m d’ici` : 'Fermé à clé : elle ne doit pas être loin'); } this.e.oublier('objets', k.id); this.p.sim.objet(k.id, null); this.p.portee.effacer(k.id); if (k.loc.at === 'main') v.origine = null; delete b.serrure; return 'La clé tourne, et reste dans la serrure'; }
    const outil = this.levier(v), deux = b.serrure === 'deux' && this.aide(v, 4);
    if (!outil && !deux) refuser(b.serrure === 'deux' ? 'Coincé : à deux, ça viendrait. Ou avec un outil solide' : 'Coincé : il faudrait un outil solide, en main ou dans un véhicule tout près'); delete b.serrure; return deux && !outil ? 'À deux, le couvercle cède' : 'Le couvercle cède';
  }
  apresOuvrir(v: Session, i: ItemEnt) { const b = i.butin!, q = this.la.get(b.s), s = this.spots.get(b.s); if (!b.boite || !q || !s) return; if (i.state.open) this.garnir(s, q, v); else { this.vider(q); this.fait.delete(i); } }

  // ---------------------------------------------------------------- prise
  /** Vérifie la prise ; aucun effet. */
  peutPrendre(v: Session, i: ItemEnt) {
    const b = i.butin!; if (b.boite) refuser('Trop bien calé pour l’emporter : ouvrez-le'); const g = this.gardes.get(b.s); if (!b.pour && g && g.j !== v.f.id && g.fin > this.maintenant() && [...this.p.sessions.values()].some((s) => s.liaison && s.f.id === g.j)) refuser('Quelqu’un l’a repéré avant vous : laissez-lui quelques minutes'); const un = i.nom && UNIQUES.find((o) => o.nom === i.nom); if (un && this.aEu(v.f, un.cle)) refuser('Vous avez déjà trouvé le vôtre : celui-ci attend quelqu’un d’autre'); if (b.pour) { if (b.pour !== v.f.id) refuser('Cet objet n’est plus là'); if (!this.la.get(b.s)?.i.state.open) refuser('Ouvrez d’abord'); }
    this.assezForts(v, masseDe(i));
  }
  /** Lourd : à deux, ou avec un véhicule à portée pour le charger. */
  assezForts(v: Session, kg: number) {
    if (kg > LOURD && !this.aide(v, 5)) { const w = this.p.posMonde(v), pres = [...this.e.modules.values()].some((m) => m.actif && this.p.droit(v.f.id, m) && this.p.distModule(w, this.p.corps(m.e.id)!) < 15); if (!pres) refuser('Trop lourd pour aller loin : approchez un véhicule, ou venez à deux'); }
  }
  /** L'objet devient un bien comme un autre, enregistré avec la prise dans la même écriture. */
  pris(v: Session, i: ItemEnt): string | void {
    const b = i.butin!, s = this.spots.get(b.s), q = this.la.get(b.s), f = v.f; delete i.butin;
    if (b.pour) { q?.contenu.delete(i.id); const e = f.butin?.[b.s], rang = i.loc.at === 'meuble' ? i.loc.rang : -1; if (e && rang >= 0) { e.p.push(rang); if (e.c) e.c = e.c.filter((o) => o[0] !== rang); } this.e.sale('joueurs', f.id); }
    else { this.la.delete(b.s); const B = this.e.butin, n = (B.pris[b.s]?.n ?? 0) + 1; const t = this.maintenant(), { l: ici } = s ? this.secteur(s) : { l: [] }; B.pris[b.s] = { r: heureRetour(b.s, n, t, (s ? retourDe(s, i.def) : RETOUR.commun) / H, presentsDe([...ici.map((e) => e.q), { j: f.id, t }], t), ici.filter((e) => e.id !== b.s).map((e) => e.q.r)), n, t, j: f.id }; this.servi(f); const l = Object.keys(B.pris); if (l.length > 6000) { for (const k of l) if (B.pris[k]!.r < t - 30 * 24 * H) delete B.pris[k]; }
      const u = i.nom && UNIQUES.find((o) => o.nom === i.nom); if (u) { (f.uniques ??= []).push(u.cle); this.e.sale('joueurs', f.id); this.e.noter(f, 'unique-' + u.cle, `${u.nom}, trouvé à ${i.tag.origin}. Chacun ne le trouve qu’une fois.`); this.p.moi(f); } this.e.sale('monde', 'butin'); }
    return this.ensemble(f, i.def);
  }
  private ensemble(f: Fiche, def: ItemKey): string | void {
    let dit: string | undefined; for (const E of ENSEMBLES) { if (!E.pieces.includes(def)) continue; const T = f.ensembles ??= {}, l = T[E.cle] ??= []; if (l.includes(def)) continue; l.push(def); this.e.sale('joueurs', f.id); if (l.length < E.pieces.length) { dit ??= `${E.nom} : ${l.length} sur ${E.pieces.length}`; continue; }
      if (this.e.noter(f, 'ensemble-' + E.cle, `${E.nom} : l’ensemble est complet.`)) { this.e.solde(f, PRIME_ENSEMBLE, 0, { genre: 'ensemble', reference: E.cle }); this.p.moi(f); return `${E.nom} : ensemble complet, ${PRIME_ENSEMBLE} crédits`; } }
  }
}
