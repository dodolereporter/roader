/** Règles communes au serveur et à la prédiction du client : les deux doivent calculer exactement la même chose. */
import { aPorte, footprint, gene, hautA, isBox, itemDef, planDe, itemSize, layoutOf, solDe, surPlanche, volumeDe, WALL, type ItemEnt, type ModuleSpec, type Vec3 } from '@roader/content';
import { FERRY, type FicheBac } from '@roader/world';
import { mord } from './aligner.ts';
import type { Drive } from './sim.ts';

/** Commande réseau vers commande de conduite. Reculer en roulant freine d'abord ; accélérer en reculant aussi. */
export function driveOf(c: readonly [number, number, number, number, number, number], speed: number): Drive {
  const lim = (v: number, a: number, b: number) => Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : 0;
  let throttle = lim(c[1], -1, 1), brake = lim(c[3], 0, 1); const steer = lim(c[2], -1, 1);
  if (throttle < 0 && speed > 0.8) { brake = Math.max(brake, -throttle); throttle = 0; }
  else if (throttle > 0 && speed < -0.8) { brake = Math.max(brake, throttle); throttle = 0; }
  return { throttle, brake, steer, hand: (c[0] & 8) !== 0 };
}

/** Marche arrière engagée : les feux de recul s'allument, chez soi comme chez les autres. */
export const engage = (c: readonly [number, number, number, number, number, number], speed: number) => driveOf(c, speed).throttle < -0.05;

/** Commandes qui n'arrivent plus depuis `n` pas : la dernière tient un quart de seconde, puis on relâche les gaz, on garde le cap un instant et on freine de plus en plus. */
export function driveSans(c: readonly [number, number, number, number, number, number], n: number, speed: number, lie = true): Drive {
  if (lie && n < 15) return driveOf(c, speed); const k = Math.max(0, n - 15); return { throttle: 0, steer: c[2] * (k < 90 ? 1 : 0.4), brake: Math.min(0.6, k / 150), hand: Math.abs(speed) < 0.4 };
}

/** Durée d'une traversée du bac, en millisecondes. Départ et accostage progressifs. */
export const ferryMs = (b: FicheBac) => Math.hypot(b.east.x - b.west.x, b.east.z - b.west.z) / b.speed * 1250;
export const FERRY_MS = ferryMs(FERRY);
/** Position du bac déduite de l'horloge serveur. À quai : x fixe. */
export function ferryAt(f: { from: 'ouest' | 'est'; moving: boolean; t0: number }, now: number, fiche: FicheBac = FERRY): { x: number; z: number; done: boolean } {
  const a = f.from === 'ouest' ? fiche.west : fiche.east, b = f.from === 'ouest' ? fiche.east : fiche.west;
  if (!f.moving) return { x: a.x, z: a.z, done: true };
  const t = Math.max(0, Math.min(1, (now - f.t0) / ferryMs(fiche))), e = t * t * (3 - 2 * t);
  return { x: a.x + (b.x - a.x) * e, z: a.z + (b.z - a.z) * e, done: t >= 1 };
}

/** Première place libre à bord, contre une paroi et loin de la porte. Même calcul des deux côtés : on ne propose que ce qui aboutira. */
export function placeABord(spec: ModuleSpec, items: ItemEnt[], it: ItemEnt): { p: Vec3; yaw: number } | null {
  const l = layoutOf(spec), v = volumeDe(l); if (!v) return null; const s = itemSize(it), mural = !!itemDef(it.def).wall, porte = l.door && isBox(spec.kind) ? l.door.at : null, y0 = solDe(l) + (mural ? 1.1 : 0); let b: { p: Vec3; yaw: number } | null = null, d = Infinity;
  for (const yaw of mural ? [Math.PI / 2, -Math.PI / 2] : [0, Math.PI / 2]) {
    const [fx, fz] = footprint(s, yaw), X = v.x1 - v.x0 - fx * 2, Z = v.z1 - v.z0 - fz * 2; if (X < 0 || Z < 0) continue; const nx = mural ? 1 : Math.min(12, Math.ceil(X / 0.12)), nz = Math.min(24, Math.ceil(Z / 0.12));
    for (let i = 0; i <= nx; i++) { if (mural && (i === 0) !== (yaw > 0)) continue; for (let k = 0; k <= nz; k++) { const x = v.x0 + fx + (nx ? X * i / nx : 0), z = v.z0 + fz + (nz ? Z * k / nz : 0), c = Math.min(i, nx - i) + Math.min(k, nz - k) * 0.4 + (porte === null ? 0 : Math.max(0, 1.4 - Math.abs(z - porte)) * 3) + (yaw && !mural ? 0.3 : 0); if (c >= d) continue; const p: Vec3 = [x, y0, z]; if (checkPlace(spec, items, it, p, yaw, null)) continue; b = { p, yaw }; d = c; } }
  }
  return b;
}
const TOL = 0.01;
/** Pose d'un objet dans un module : renvoie l'explication du refus, ou null. `p` est le dessous de l'objet, au centre, dans le repère du module. */
export function checkPlace(spec: ModuleSpec, items: ItemEnt[], it: ItemEnt, p: Vec3, yaw: number, on: string | null, open = it.state.open): string | null {
  if (surPlanche(spec.kind, it.def, p)) return !Number.isFinite(yaw) ? 'Position invalide' : items.some((q) => q.id !== it.id && q.loc.at === 'module' && surPlanche(spec.kind, q.def, q.loc.p) && gene(q.loc.p, p)) ? 'La place est prise' : null;
  const l = layoutOf(spec), i = volumeDe(l); if (!i) return 'Rien ne tient ici';
  const def = itemDef(it.def), s = itemSize({ def: it.def, state: { ...it.state, open } }), [fx, fz] = footprint(s, yaw), box = isBox(spec.kind), P = l.piece, sol = solDe(l);
  if (![...p, yaw].every(Number.isFinite)) return 'Position invalide';
  if (p[0] - fx < i.x0 - TOL || p[0] + fx > i.x1 + TOL || p[2] - fz < i.z0 - TOL || p[2] + fz > i.z1 + TOL) return 'Ça dépasse de la paroi';
  if (p[1] < sol - TOL) return 'Ça passe sous le plancher';
  if (box && p[1] + s[1] > spec.hei - WALL) return 'Le plafond est trop bas';
  if (l.soute && p[1] + s[1] > l.soute.y + l.soute.haut) return 'Trop haut pour la soute';
  if (P && p[1] + s[1] > hautA(P.toit, Math.abs(p[0]) + fx * 0.8)) return P.porte ? 'Le plafond est trop bas' : 'Trop haut pour rouler';
  if (def.wall) {
    if (Math.min(p[0] - fx - i.x0, i.x1 - p[0] - fx, p[2] - fz - i.z0, i.z1 - p[2] - fz) > 0.07) return 'À fixer contre une paroi';
    if (!box && !P?.murs) return 'Il faut une paroi droite'; for (const v of P?.murs ?? []) if ((v.cote === 'gauche' ? p[0] - fx - i.x0 : i.x1 - p[0] - fx) < 0.07 && p[2] + fz > v.z0 && p[2] - fz < v.z1) return 'La baie est derrière';
    for (const o of spec.openings) { const side = o.side === 'gauche' ? p[0] - fx - i.x0 : i.x1 - p[0] - fx; if (side < 0.07 && Math.abs(p[2] - o.z) < fz + o.w / 2 - TOL && p[1] < o.y + o.h / 2 - TOL && p[1] + s[1] > o.y - o.h / 2 + TOL) return 'La baie est derrière'; }
  } else if (on) {
    const b = items.find((q) => q.id === on); if (!b || b.loc.at !== 'module' || !itemDef(b.def).surface) return 'Ce support ne porte rien';
    const bs = itemSize(b), [bx, bz] = footprint(bs, b.loc.yaw);
    if (Math.abs(p[1] - b.loc.p[1] - planDe(b)) > 0.05) return 'L’objet ne touche pas son support';
    if (Math.abs(p[0] - b.loc.p[0]) > bx || Math.abs(p[2] - b.loc.p[2]) > bz) return 'Trop près du bord';
  } else if (p[1] > sol + 0.05 && !P?.fixes.some((f) => f.plan && Math.abs(p[1] - f.y1) < 0.03 && p[0] > f.x0 && p[0] < f.x1 && p[2] > f.z0 && p[2] < f.z1)) return 'L’objet flotte';
  // de biais, c'est la vraie boîte tournée qui compte, pas le rectangle droit qui l'entoure : deux meubles de biais se touchent sans trou
  const moi = { x: p[0], z: p[2], yaw, hx: s[0] / 2, hz: s[2] / 2 };
  for (const f of P?.fixes ?? []) if (p[0] + fx > f.x0 + TOL && p[0] - fx < f.x1 - TOL && p[2] + fz > f.z0 + TOL && p[2] - fz < f.z1 - TOL && p[1] < f.y1 - TOL - 0.02 && p[1] + s[1] > f.y0 + TOL && mord(moi, { x: (f.x0 + f.x1) / 2, z: (f.z0 + f.z1) / 2, yaw: 0, hx: (f.x1 - f.x0) / 2, hz: (f.z1 - f.z0) / 2 }, TOL)) return `${f.nom} gêne`;
  if (P?.porte && aPorte(spec) && s[1] > 0.2 && p[1] < sol + 0.4 && l.door && (l.door.side === 'arriere' ? spec.modele !== 'camion' && p[2] - fz < i.z0 + 0.45 && Math.abs(p[0] - (l.door.x ?? 0)) < fx + l.door.w / 2 - 0.12 : p[0] + fx > i.x1 - 0.3 && Math.abs(p[2] - l.door.at) < fz + l.door.w / 2 - 0.12)) return 'La porte doit rester libre';
  if (l.door && box && s[1] > 0.2 && p[1] < l.floorY + 1.2 && p[0] + fx > i.x1 - 0.5 && Math.abs(p[2] - l.door.at) < fz + l.door.w / 2 - 0.12) return 'La porte doit rester libre';
  for (const q of items) {
    if (q.id === it.id || q.id === on || q.loc.at !== 'module') continue;
    const qs = itemSize(q), [qx, qz] = footprint(qs, q.loc.yaw);
    if (Math.abs(p[0] - q.loc.p[0]) < fx + qx - TOL && Math.abs(p[2] - q.loc.p[2]) < fz + qz - TOL && p[1] < q.loc.p[1] + qs[1] - TOL && p[1] + s[1] > q.loc.p[1] + TOL && mord(moi, { x: q.loc.p[0], z: q.loc.p[2], yaw: q.loc.yaw, hx: qs[0] / 2, hz: qs[2] / 2 }, TOL)) return `${itemDef(q.def).label} gêne`;
  }
  return null;
}
