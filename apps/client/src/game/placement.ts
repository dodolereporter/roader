/** Pose d'un objet tenu : du point visé à une position valide. Le serveur refait la même vérification. */
import { footprint, isBox, itemDef, itemSize, hautA, layoutOf, volumeDe, planDe, solDe, type ItemEnt, type ModuleEnt, type Pose, type Vec3 } from '@roader/content';
import { checkPlace, glisser, placerPres, RAPIER, WALK_GROUPS, yawQuat, type Sim, toLocal, rot, conj, yawOf } from '@roader/physics';
import { clamp, wrapAngle } from './sync.ts';

export interface Aim { p: Vec3; n: Vec3; dist: number; pick: { t: string; id?: string; module?: string; seat?: number; what?: string } | null }
export interface Spot { module: string | null; p: Vec3; yaw: number; on: string | null; why: string | null }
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

/** `turn` est la rotation choisie à la molette, `heading` le lacet du regard dans le monde. */
export function placeInModule(e: ModuleEnt, pose: Pose, items: ItemEnt[], it: ItemEnt, aim: Aim, heading: number, turn: number): Spot {
  const l = layoutOf(e.spec), i = l.inside!, def = itemDef(it.def), s = itemSize(it), local = toLocal(pose, aim.p), n = rot(conj(pose.q), aim.n);
  let yaw: number, p: Vec3, on: string | null = null;
  if (def.wall && (isBox(e.spec.kind) || l.piece?.murs)) {
    // la paroi la plus proche du point visé, la face tournée vers l'intérieur
    const d = [local[0] - i.x0, i.x1 - local[0], local[2] - i.z0, i.z1 - local[2]], k = Math.abs(n[1]) > 0.7 ? d.indexOf(Math.min(...d)) : Math.abs(n[0]) > Math.abs(n[2]) ? (local[0] < 0 ? 0 : 1) : (local[2] < 0 ? 2 : 3);
    yaw = [SNAP, -SNAP, 0, Math.PI][k]!; const g = s[2] / 2 + 0.004;
    p = k === 0 ? [i.x0 + g, local[1], local[2]] : k === 1 ? [i.x1 - g, local[1], local[2]] : k === 2 ? [local[0], local[1], i.z0 + g] : [local[0], local[1], i.z1 - g];
    p[1] = clamp(p[1] - s[1] / 2, solDe(l) + 0.02, (l.piece ? hautA(l.piece.toit, i.x1) : e.spec.hei - 0.1) - s[1]);
    const [fx, fz] = footprint(s, yaw); if (k < 2) p[2] = clamp(p[2], i.z0 + fz, i.z1 - fz); else p[0] = clamp(p[0], i.x0 + fx, i.x1 - fx);
  } else {
    // aligné sur les parois quand on en est proche, de biais sinon à la molette
    const free = wrapAngle(heading - yawOf(pose.q) + Math.PI); yaw = wrapAngle(Math.round(free / SNAP) * SNAP + turn);
    const [fx, fz] = footprint(s, yaw), sup = aim.pick?.t === 'item' ? items.find((q) => q.id === aim.pick!.id) : undefined;
    if (sup && sup.loc.at === 'module' && sup.loc.module === e.id && itemDef(sup.def).surface && sup.id !== it.id && n[1] > 0.4) {
      const b = itemSize(sup), [bx, bz] = footprint(b, sup.loc.yaw); on = sup.id;
      p = [clamp(local[0], sup.loc.p[0] - bx + Math.min(fx, bx), sup.loc.p[0] + bx - Math.min(fx, bx)), sup.loc.p[1] + planDe(sup), clamp(local[2], sup.loc.p[2] - bz + Math.min(fz, bz), sup.loc.p[2] + bz - Math.min(fz, bz))];
    } else { const f = l.piece?.fixes.find((q) => q.plan && local[1] > q.y1 - 0.12 && local[1] < q.y1 + 0.3 && local[0] > q.x0 - 0.03 && local[0] < q.x1 + 0.03 && local[2] > q.z0 && local[2] < q.z1), dans = (v: number, a: number, b: number, d: number) => b - a > d * 2 ? clamp(v, a + d, b - d) : (a + b) / 2; /* sur un meuble scellé, l'objet se range entre ses bords */ p = f ? [dans(local[0], f.x0, f.x1, fx), f.y1, dans(local[2], f.z0, f.z1, fz)] : [local[0], solDe(l), local[2]]; }
    // au contact d'une paroi, l'objet s'y adosse au lieu d'être refusé
    if (fx * 2 <= i.x1 - i.x0) p[0] = clamp(p[0], i.x0 + fx, i.x1 - fx); if (fz * 2 <= i.z1 - i.z0) p[2] = clamp(p[2], i.z0 + fz, i.z1 - fz);
  }
  // la place visée est prise : l'objet glisse vers la plus proche qui soit libre
  const g = placerPres(e.spec, items, it, p, yaw, on, !!def.wall); return { module: e.id, p: g.p, yaw, on, why: g.why };
}
/** `sim`, s'il est donné, décale l'objet vers la place libre la plus proche : le fantôme montre où le serveur le posera. */
export function placeOnGround(it: ItemEnt, aim: Aim, heading: number, turn: number, sim?: Sim): Spot {
  const yaw = wrapAngle(heading + Math.PI + turn), why = itemDef(it.def).wall ? 'À fixer contre une paroi' : aim.pick && aim.pick.t !== 'item' && aim.pick.module ? VEHICULE : aim.n[1] < 0.35 ? VISER_SOL : aim.n[1] < 0.75 ? 'Trop en pente' : null, s = itemSize(it);
  if (why || !sim || aim.pick?.t === 'item' /* posé sur un meuble */) return { module: null, p: aim.p, yaw, on: null, why };
  const demi = new RAPIER.Cuboid(Math.max(0.02, s[0] / 2 - 0.01), Math.max(0.02, s[1] / 2 - 0.06), Math.max(0.02, s[2] / 2 - 0.01)), q = yawQuat(yaw); let bon = aim.p;
  const non = (v: Vec3) => { let y = aim.p[1]; if (v !== aim.p) { const h = sim.rayon([v[0], y + 0.5, v[2]], [0, -1, 0], 1.6); if (!h || Math.abs(h.t - 0.5) > 0.25) return 'sol'; y += 0.5 - h.t; } if (sim.touche([v[0], y + s[1] / 2 + 0.07, v[2]], q, demi, WALK_GROUPS)) return 'gêne'; bon = [v[0], y, v[2]]; return null; };
  return { module: null, p: glisser(aim.p, non, 0.6, 0.1) ? bon : aim.p, yaw, on: null, why: null }; // sans place, le serveur dira ce qui gêne
}
