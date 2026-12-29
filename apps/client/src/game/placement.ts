/** Pose d'un objet tenu : du point visé à une position valide. Le serveur refait la même vérification. */
import { footprint, isBox, itemDef, itemSize, hautA, layoutOf, volumeDe, planDe, solDe, type ItemEnt, type ModuleEnt, type Pose, type Vec3 } from '@roader/content';
import { accroches, accrochesMurales, boiteDe, checkPlace, glisser, mord, placerPres, placeVehicule, poserDehors, RAPIER, WALK_GROUPS, yawQuat, type Boite, type Mural, type Paroi, type Repere, type Sim, toLocal, rot, conj, yawOf } from '@roader/physics';
import { clamp, wrapAngle } from './sync.ts';

export interface Aim { p: Vec3; n: Vec3; dist: number; pick: { t: string; id?: string; module?: string; seat?: number; what?: string } | null }
export interface Spot { module: string | null; p: Vec3; yaw: number; on: string | null; why: string | null; /** bords alignés, dans le repère du véhicule ou du monde : dessinés pendant la pose */ reperes?: Repere[] }
const SNAP = Math.PI / 2;
/** Rien à poser là où l'on regarde : on le dit, sans dessiner l'objet en rouge devant le joueur. */
export const VISER_SOL = 'Regardez par terre pour poser', VEHICULE = 'Un véhicule gêne', SANS_SOUTE = 'Rien ne se charge ici : il faut une remorque', PAR_L_ARRIERE = 'La soute se charge par l’arrière';
export const sansFantome = (why: string | null) => why === VISER_SOL || why === VEHICULE || why === SANS_SOUTE || why === PAR_L_ARRIERE || why === 'La soute est pleine';
/** Debout derrière un fourgon à soute : `at`, le joueur, dans le monde. */
export function aLaSoute(e: ModuleEnt, pose: Pose, at: Vec3): boolean { const l = layoutOf(e.spec), c = toLocal(pose, at); return !!l.soute && c[2] < l.soute.z0 + 0.1 && c[2] > l.soute.z0 - 2.9 && Math.abs(c[0]) < e.spec.wid / 2 + 0.5; }
/** Première place libre de la soute, la plus proche du point visé : on ne vise pas à travers la tôle. */
export function placeInSoute(e: ModuleEnt, pose: Pose, items: ItemEnt[], it: ItemEnt, aim: Vec3): Spot {
  const l = layoutOf(e.spec), v = volumeDe(l)!, s = itemSize(it), x = toLocal(pose, aim)[0]; let b: Spot | null = null, d = Infinity, why = 'La soute est pleine';
  for (const yaw of [0, SNAP]) {
    const [fx, fz] = footprint(s, yaw); if (fx * 2 > v.x1 - v.x0 || fz * 2 > v.z1 - v.z0) { if (!b) why = 'Trop grand pour la soute'; continue; } why = 'La soute est pleine';
    for (let i = 0; i <= 12; i++) for (let k = 0; k <= 4; k++) { const p: Vec3 = [v.x0 + fx + (v.x1 - v.x0 - fx * 2) * i / 12, l.soute!.y, v.z0 + fz + (v.z1 - v.z0 - fz * 2) * k / 4], c = Math.abs(p[0] - x) + (i % 12 ? 1 : 0) /* contre un bord d'abord : l'autre moitié reste libre */ + k * 0.4 + (yaw ? 0.3 : 0); if (c >= d) continue; const non = checkPlace(e.spec, items, it, p, yaw, null); if (non) { if (/haut/.test(non)) why = non; continue; } b = { module: e.id, p, yaw, on: null, why: null }; d = c; }
    if (b) break;
  }
  return b ?? { module: e.id, p: [0, l.soute!.y, (v.z0 + v.z1) / 2], yaw: 0, on: null, why };
}

/** Pose en cours : libre ou alignée, rotation choisie, et ce qui tient l'objet d'une image à l'autre. */
export class Poseur {
  constructor(public libre = false) {}
  /** quarts de tour, en aligné */ tour = 0; memo: Memo = {};
  private rel = 0; private cadre: string | null = null; private cap = 0; private reste = 0; private dernier = 0; private tenu: string | null = null; private neuf = true;
  /** Un nouvel objet en main repart droit ; `true` s'il vient de changer. */
  tenir(id: string | null) { if (id === this.tenu) return; this.tenu = id; this.tour = 0; this.memo = {}; this.reste = 0; this.neuf = true; }
  /** Aligné : un quart de tour par cran, sans s'emballer sur un pavé tactile ; touche de pas fin tenue, un degré par cran sans perdre l'accroche. Libre : cinq degrés par cran, un seul avec la touche tenue. */
  tourner(w: number, fin: boolean, t: number) {
    if (!w) { if (t - this.dernier > 400) this.reste = 0; return; }
    if (this.libre) { this.rel = wrapAngle(this.rel + w * Math.PI / (fin ? 540 : 108)); return; }
    if (fin) { this.memo.ecart = wrapAngle((this.memo.ecart ?? 0) + w * Math.PI / 540); return; }
    this.reste += w; if (Math.abs(this.reste) >= 2.5 && t - this.dernier > 170) { this.tour = (this.tour + Math.sign(this.reste) + 4) % 4; this.reste = 0; this.dernier = t; this.memo.ecart = 0; }
  }
  /** On garde l'angle qu'avait l'objet : la bascule ne le fait pas sauter. */
  basculer(spot: Spot | null) { this.libre = !this.libre; this.memo = {}; if (this.libre && spot) { this.rel = spot.yaw; this.cadre = spot.module; this.neuf = false; } }
  /** Angle libre dans le repère demandé ; il suit le véhicule qui tourne, et reste le même en passant de l'un à l'autre. */
  angle(cadre: string | null, cap: number, regard: number) { if (this.neuf) { this.rel = wrapAngle(regard + Math.PI - cap); this.neuf = false; } else if (cadre !== this.cadre) this.rel = wrapAngle(this.rel + this.cap - cap); this.cadre = cadre; this.cap = cap; return this.rel; }
}
export interface Memo { avant?: string | undefined; quart?: number | undefined; /** petit angle réglé au pas fin */ ecart?: number; /** murs relevés dehors, gardés trois images si l'on vise presque au même endroit */ murs?: { o: Vec3; n: number; l: Paroi[] } }
/** Quart de tour le plus proche de ce que veut le regard ; il ne change qu'une fois la diagonale nettement passée. */
const quart = (a: number, m: Memo) => { const k = m.quart; if (k !== undefined && Math.abs(wrapAngle(a - k * SNAP)) < SNAP * 0.58) return k * SNAP; m.quart = Math.round(a / SNAP); return m.quart * SNAP; };
const dansMur = (def: ReturnType<typeof itemDef>, e: ModuleEnt, l: ReturnType<typeof layoutOf>) => !!def.wall && (isBox(e.spec.kind) || !!l.piece?.murs);
type Cadre = NonNullable<ReturnType<typeof layoutOf>['inside']>;
/** Paroi visée : 0 gauche, 1 droite, 2 arrière, 3 avant. */
const paroiVisee = (p: Vec3, n: Vec3, i: Cadre) => { const d = [p[0] - i.x0, i.x1 - p[0], p[2] - i.z0, i.z1 - p[2]]; return Math.abs(n[1]) > 0.7 ? d.indexOf(Math.min(...d)) : Math.abs(n[0]) > Math.abs(n[2]) ? (p[0] < 0 ? 0 : 1) : (p[2] < 0 ? 2 : 3); };
/** Meuble qui porte ce qu'on pose là : un objet, ou un meuble scellé du véhicule. */
function porteur(e: ModuleEnt, items: ItemEnt[], it: ItemEnt, aim: Aim, p: Vec3, n: Vec3): { b: Boite; y: number; on: string | null } | null {
  const sup = aim.pick?.t === 'item' ? items.find((q) => q.id === aim.pick!.id) : undefined;
  if (sup && sup.loc.at === 'module' && sup.loc.module === e.id && itemDef(sup.def).surface && sup.id !== it.id && n[1] > 0.4) return { b: boiteDe(sup)!, y: sup.loc.p[1] + planDe(sup), on: sup.id };
  const f = layoutOf(e.spec).piece?.fixes.find((q) => q.plan && p[1] > q.y1 - 0.12 && p[1] < q.y1 + 0.3 && p[0] > q.x0 - 0.03 && p[0] < q.x1 + 0.03 && p[2] > q.z0 && p[2] < q.z1);
  return f ? { b: { id: 'f', x: (f.x0 + f.x1) / 2, z: (f.z0 + f.z1) / 2, yaw: 0, hx: (f.x1 - f.x0) / 2, hz: (f.z1 - f.z0) / 2, y0: f.y0, y1: f.y1 }, y: f.y1, on: null } : null;
}

/** Pose alignée à bord. `turn` : quarts de tour choisis à la molette ; `heading` : lacet du regard dans le monde ; `memo` : ce qui tenait l'objet à l'image d'avant. */
export function placeInModule(e: ModuleEnt, pose: Pose, items: ItemEnt[], it: ItemEnt, aim: Aim, heading: number, turn: number, memo: Memo = {}): Spot {
  const l = layoutOf(e.spec), i = l.inside!, def = itemDef(it.def), s = itemSize(it), local = toLocal(pose, aim.p), n = rot(conj(pose.q), aim.n), autres = items.filter((q) => q.id !== it.id && q.loc.at === 'module' && q.loc.module === e.id);
  if (dansMur(def, e, l)) return auMur(e, items, autres, it, s, local, paroiVisee(local, n, i), memo);
  const tour = Math.round(turn / SNAP), base = quart(wrapAngle(heading - yawOf(pose.q) + Math.PI), memo), sup = porteur(e, items, it, aim, local, n), y = sup?.y ?? solDe(l);
  const voisins = autres.map((q) => boiteDe(q)!).filter((b) => b.y0 < y + s[1] - 0.02 && b.y1 > y + 0.02), v = volumeDe(l) ?? i;
  if (!sup) for (const [k, f] of (l.piece?.fixes ?? []).entries()) if (f.y0 < y + s[1] - 0.02 && f.y1 > y + 0.05) voisins.push({ id: 'f' + k, x: (f.x0 + f.x1) / 2, z: (f.z0 + f.z1) / 2, yaw: 0, hx: (f.x1 - f.x0) / 2, hz: (f.z1 - f.z0) / 2, y0: f.y0, y1: f.y1 });
  const parois: Paroi[] = [{ id: '0', x: v.x0, z: 0, nx: 1, nz: 0 }, { id: '1', x: v.x1, z: 0, nx: -1, nz: 0 }, { id: '2', x: 0, z: v.z0, nx: 0, nz: 1 }, { id: '3', x: 0, z: v.z1, nx: 0, nz: -1 }], on = sup?.on ?? null;
  for (const a of accroches({ x: local[0], z: local[2], y, demi: [s[0] / 2, s[1], s[2] / 2], base, tour, ecart: memo.ecart, voisins, parois, support: sup?.b, avant: memo.avant }).slice(0, 24)) { const p: Vec3 = [a.x, y, a.z]; if (checkPlace(e.spec, items, it, p, a.yaw, on)) continue; memo.avant = a.cle; return { module: e.id, p, yaw: a.yaw, on, why: null, reperes: a.reperes }; }
  // rien à quoi s'accrocher : droit dans le véhicule, là où l'on vise ou juste à côté
  memo.avant = undefined; const yaw = wrapAngle(base + tour * SNAP + (memo.ecart ?? 0)), [fx, fz] = footprint(s, yaw), p: Vec3 = [local[0], y, local[2]]; if (fx * 2 <= i.x1 - i.x0) p[0] = clamp(p[0], i.x0 + fx, i.x1 - fx); if (fz * 2 <= i.z1 - i.z0) p[2] = clamp(p[2], i.z0 + fz, i.z1 - fz);
  const g = placerPres(e.spec, items, it, p, yaw, on, !!def.wall); return { module: e.id, p: g.p, yaw, on, why: g.why };
}
/** Contre la paroi `k`, à la hauteur visée : aligné sur ce qui y est déjà fixé et sur les meubles d'en dessous. */
function auMur(e: ModuleEnt, items: ItemEnt[], autres: ItemEnt[], it: ItemEnt, s: Vec3, vise: Vec3, k: number, memo: Memo | null): Spot {
  const l = layoutOf(e.spec), i = l.inside!, yaw = [SNAP, -SNAP, 0, Math.PI][k]!, g = s[2] / 2 + 0.004, c = k < 2 ? 2 : 0, bas = solDe(l) + 0.02, haut = (l.piece ? hautA(l.piece.toit, i.x1) : e.spec.hei - 0.1) - s[1], place = (a: number, y: number): Vec3 => k === 0 ? [i.x0 + g, y, a] : k === 1 ? [i.x1 - g, y, a] : k === 2 ? [a, y, i.z0 + g] : [a, y, i.z1 - g];
  const s0 = k < 2 ? i.z0 : i.x0, s1 = k < 2 ? i.z1 : i.x1, e2 = s[0] / 2, y = vise[1] - s[1] / 2; if (!memo) { const p = place(vise[c]!, y); return { module: e.id, p, yaw, on: null, why: checkPlace(e.spec, items, it, p, yaw, null) }; }
  const voisins: Mural[] = []; for (const q of autres) { const t = itemSize(q), b = boiteDe(q)!, [fx, fz] = footprint(t, b.yaw), d = k === 0 ? b.x - fx - i.x0 : k === 1 ? i.x1 - b.x - fx : k === 2 ? b.z - fz - i.z0 : i.z1 - b.z - fz; if (d > 0.1 || Math.abs(Math.sin(2 * b.yaw)) > 0.02) continue; voisins.push({ id: q.id, s: k < 2 ? b.z : b.x, e: k < 2 ? fz : fx, y0: b.y0, y1: b.y1, sol: !itemDef(q.def).wall }); }
  const y1 = clamp(y, bas, haut); for (const a of accrochesMurales({ s: vise[c]!, y: y1, e: e2, h: s[1], voisins, s0, s1, avant: memo.avant })) {
    const p = place(a.s, clamp(a.y, bas, haut)); if (checkPlace(e.spec, items, it, p, yaw, null)) continue; memo.avant = a.cle; const f = (v: number, h: number): Vec3 => { const q = place(v, h), d = g - 0.012; return k === 0 ? [q[0] - d, h, v] : k === 1 ? [q[0] + d, h, v] : k === 2 ? [v, h, q[2] - d] : [v, h, q[2] + d]; };
    return { module: e.id, p, yaw, on: null, why: null, reperes: a.traits.map(([a0, b0, a1, b1]): Repere => [f(a0, b0), f(a1, b1)]) };
  }
  memo.avant = undefined; const p = place(s1 - s0 > s[0] ? clamp(vise[c]!, s0 + e2, s1 - e2) : (s0 + s1) / 2, y1), r = placerPres(e.spec, items, it, p, yaw, null, true); return { module: e.id, p: r.p, yaw, on: null, why: r.why };
}
/** Pose libre à bord : le point visé, l'angle choisi. Si la place est prise, on le dit, sans déplacer l'objet. */
export function placeLibreInModule(e: ModuleEnt, pose: Pose, items: ItemEnt[], it: ItemEnt, aim: Aim, yaw: number): Spot {
  const l = layoutOf(e.spec), local = toLocal(pose, aim.p), n = rot(conj(pose.q), aim.n); if (dansMur(itemDef(it.def), e, l)) return auMur(e, items, [], it, itemSize(it), local, paroiVisee(local, n, l.inside!), null);
  const sup = porteur(e, items, it, aim, local, n), p: Vec3 = [local[0], sup?.y ?? solDe(l), local[2]], on = sup?.on ?? null; return { module: e.id, p, yaw, on, why: checkPlace(e.spec, items, it, p, yaw, on) };
}
/** Ce qui entoure une pose dehors. */
export interface Autour { sim: Sim; items: ItemEnt[]; vehicules: { pose: Pose; spec: ModuleEnt['spec'] }[] }
const refusDehors = (it: ItemEnt, aim: Aim, mur: boolean) => itemDef(it.def).wall ? 'À fixer contre une paroi' : aim.pick && aim.pick.t !== 'item' && aim.pick.module ? VEHICULE : aim.n[1] < 0.35 && !mur ? VISER_SOL : aim.n[1] < 0.75 && aim.n[1] >= 0.35 ? 'Trop en pente' : null;
/** Murs autour d'un point : des rayons à hauteur de genou, et au moins deux qui tombent sur le même plan. Un tronc ou un rocher n'en donnent qu'un. */
function murs(sim: Sim, o: Vec3, r: number): Paroi[] {
  const l: (Paroi & { n: number })[] = []; for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2, d: Vec3 = [Math.sin(a), 0, Math.cos(a)], h = sim.rayon(o, d, r); if (!h || Math.abs(h.n[1]) > 0.2 || h.t < 1e-3) continue; const m = Math.hypot(h.n[0], h.n[2]), nx = h.n[0] / m, nz = h.n[2] / m, x = o[0] + d[0] * h.t, z = o[2] + d[2] * h.t, q = l.find((q) => q.nx * nx + q.nz * nz > 0.9995 && Math.abs((x - q.x) * nx + (z - q.z) * nz) < 0.01); if (q) q.n++; else l.push({ id: `${Math.round(Math.atan2(nx, nz) * 50)}:${Math.round((x * nx + z * nz) * 20)}`, x, z, nx, nz, n: 1 }); }
  return l.filter((q) => q.n > 1);
}
/** Relever les murs coûte vingt-quatre rayons : une image sur trois suffit, sauf si la visée saute. */
function mursGardes(sim: Sim, o: Vec3, r: number, m: Memo): Paroi[] {
  const g = m.murs; if (g && g.n < 3 && Math.hypot(g.o[0] - o[0], g.o[1] - o[1], g.o[2] - o[2]) < 0.12) { g.n++; return g.l; }
  const l = murs(sim, o, r); m.murs = { o, n: 1, l }; return l;
}
/** Pose dehors. Sans `autour`, seul le point visé est jugé ; avec, l'objet s'aligne sur ses voisins et sur les murs, et la place rendue est celle que le serveur acceptera. */
export function placeOnGround(it: ItemEnt, aim: Aim, heading: number, turn: number, autour?: Autour, memo: Memo = {}): Spot {
  const vise = aim.pick?.t === 'item' ? autour?.items.find((q) => q.id === aim.pick!.id && q.loc.at === 'monde') : undefined, mur = !!autour && aim.n[1] < 0.35 && (aim.pick?.t === 'sol' || !!vise), regard = wrapAngle(heading + Math.PI), why = refusDehors(it, aim, mur), tour = Math.round(turn / SNAP), yaw = wrapAngle(regard + tour * SNAP);
  if (why || !autour) return { module: null, p: aim.p, yaw, on: null, why };
  const { sim } = autour, s = itemSize(it), r = Math.hypot(s[0], s[2]) / 2, bv = vise && boiteDe(vise), lots = !!vise && !!it.fret && !!vise.fret /* deux caisses confiées se posent côte à côte : chacune reste visible et à portée */, surface = !!vise && !lots && itemDef(vise.def).surface && aim.n[1] > 0.4; let y = surface ? vise.loc.at === 'monde' ? vise.loc.p[1] + planDe(vise) : 0 : bv ? bv.y0 : aim.p[1];
  if (mur && !bv) { const h = sim.rayon([aim.p[0] + aim.n[0] * 0.08, aim.p[1], aim.p[2] + aim.n[2] * 0.08], [0, -1, 0], 2.2); if (!h || h.n[1] < 0.75) return { module: null, p: aim.p, yaw, on: null, why: VISER_SOL }; y = aim.p[1] - h.t; }
  const rects = autour.vehicules.map((v) => placeVehicule(v.pose, v.spec)), pres = autour.items.filter((q) => q.id !== it.id && q.loc.at === 'monde' && Math.hypot(q.loc.p[0] - aim.p[0], q.loc.p[2] - aim.p[2]) < 7), voisins = pres.map((q) => boiteDe(q)!).filter((b) => surface ? b.y0 < y + s[1] - 0.02 && b.y1 > y + 0.02 : b.y0 < y + Math.max(0.3, s[1]) && b.y1 > y + 0.02 && b.y0 > y - 0.35);
  const pris = pres.filter((q) => !itemDef(q.def).surface || q.loc.at !== 'monde' || Math.abs(y - q.loc.p[1] - planDe(q)) > 0.4).map((q) => boiteDe(q)!).filter((b) => y + 0.25 < b.y1 - 0.02 && y - 0.25 + s[1] > b.y0 + 0.02);
  const o: Vec3 = [aim.p[0] + aim.n[0] * 0.06, y + 0.35, aim.p[2] + aim.n[2] * 0.06], essai = (x: number, z: number, a: number) => {
    // place sûrement prise : on l'écarte sans interroger le sol
    const m = { x, z, yaw: a, hx: s[0] / 2, hz: s[2] / 2 }; if (pris.some((b) => mord(m, b, 0.004)) || (s[1] > 0.2 && rects.some((v) => mord(m, v, 0)))) return null; const q = poserDehors(sim, it, [x, y, z], a, pres, rects); return 'non' in q ? null : Math.abs(q.p[1] - y) < 0.25 ? q.p : null; };
  for (const a of accroches({ x: aim.p[0], z: aim.p[2], y, demi: [s[0] / 2, s[1], s[2] / 2], base: surface ? bv!.yaw + quart(wrapAngle(regard - bv!.yaw), memo) : yaw, tour, ecart: memo.ecart, voisins, parois: surface ? [] : mursGardes(sim, o, r + 0.17, memo), support: surface ? bv! : undefined, avant: memo.avant }).slice(0, 12)) { const p = essai(a.x, a.z, a.yaw); if (!p) continue; memo.avant = a.cle; const d = p[1] - y; return { module: null, p, yaw: a.yaw, on: null, why: null, reperes: a.reperes.map(([u, v]): Repere => [[u[0], u[1] + d, u[2]], [v[0], v[1] + d, v[2]]]) }; }
  memo.avant = undefined; const penche = wrapAngle(yaw + (memo.ecart ?? 0)); let bon: Vec3 | null = null; glisser([aim.p[0], y, aim.p[2]], (v) => (bon = essai(v[0], v[2], penche)) ? null : 'gêne', lots ? 1.4 : 0.6, 0.1); if (bon) return { module: null, p: bon, yaw: penche, on: null, why: null };
  const q = poserDehors(sim, it, [aim.p[0], y, aim.p[2]], yaw, pres, rects); return { module: null, p: [aim.p[0], y, aim.p[2]], yaw, on: null, why: 'non' in q ? q.non : 'Pas assez de place ici' };
}
/** Pose libre dehors : le point visé et l'angle choisi, ou la raison du refus. */
export function placeLibreOnGround(it: ItemEnt, aim: Aim, yaw: number, autour: Autour): Spot {
  const vise = aim.pick?.t === 'item' ? autour.items.find((q) => q.id === aim.pick!.id && q.loc.at === 'monde') : undefined, why = refusDehors(it, aim, false); if (why) return { module: null, p: aim.p, yaw, on: null, why };
  const y = vise?.loc.at === 'monde' && itemDef(vise.def).surface ? vise.loc.p[1] + planDe(vise) : aim.p[1], q = poserDehors(autour.sim, it, [aim.p[0], y, aim.p[2]], yaw, autour.items, autour.vehicules.map((v) => placeVehicule(v.pose, v.spec))); return { module: null, p: 'p' in q ? q.p : [aim.p[0], y, aim.p[2]], yaw, on: null, why: 'non' in q ? q.non : null };
}
