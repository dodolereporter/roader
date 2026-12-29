/** Où remettre un convoi qui ne peut pas rester là où il est : la route accessible la plus proche, une aire ou un garage en dernier recours. */
import type { Pose, Vec3 } from '@roader/content';
import { alongRoad, yawOf, yawQuat } from '@roader/physics';
import { ground, nearestRoad, passagesAutour } from '@roader/world';
import type { Module } from './etat.ts';
import { barre, caler, chercherAccotement, chercherBord, chevauche, emprise, enLigne, type Emprise } from './lieux.ts';
import type { Partie } from './partie.ts';

/** Recherche d'un bord de route : du plus à plat au plus penché (dénivelé avec la chaussée, dévers, pas de côté), d'abord tout près, puis plus loin. */
const TOURS = [160, 400, 900], RANGS = [[0.8, 0.12, [0, 1, 2, 2.8, 3.8, 5]], [1.8, 0.24, [0, 1, 2, 3.8, 5, 6.5]], [2.4, 0.3, [0, 1, 2, 3.8, 5, 6.5, 8, 10]]] as const, /** places refusées avant de passer au palier suivant */ ESSAIS = 5, /** jamais plus loin, tant qu'une route existe */ MAX = 1000, /** sans route, jusqu'où chercher un terrain plat */ HORS = 300, /** attente d'un sol, en millisecondes */ PATIENCE = 30_000;
/** Points de départ sur chaque route des environs, du plus proche au plus loin : `nearestRoad` ne voit qu'à 64 m, on sonde en couronnes. Ni pont ni tunnel. */
export function* routesAutour(p: Vec3, loin: number): Generator<void, { d: number; q: Vec3 }[]> {
  const vus = new Set<string>(), L: { d: number; q: Vec3 }[] = [];
  for (let r = 0; r <= loin; r += 40) for (let a = 0, n = r ? Math.ceil((r * 2 * Math.PI) / 45) : 1; a < n; a++) {
    yield; const u = (a * 2 * Math.PI) / n, k = nearestRoad(p[0] + Math.sin(u) * r, p[2] + Math.cos(u) * r, 45); if (!k || k.sample.tunnel || (k.sample as { pont?: boolean }).pont) continue; const e = k.sample, c = k.road.id + ':' + Math.round(e.s / 24); if (vus.has(c)) continue; vus.add(c); L.push({ d: Math.hypot(e.x - p[0], e.z - p[2]), q: [e.x, e.y, e.z] });
  }
  return L.sort((a, b) => a.d - b.d);
}
/**
 * Place libre pour un convoi au bord de la route la plus proche : au sec, hors chaussée, hors pont et tunnel, loin des portes et des gens.
 * Rend vrai tant qu'il faut laisser le sol se préparer, rien s'il reste du calcul. La réponse est jugée sur le sol réel : à poser dans le même tour.
 */
export function* placeProche(P: Partie, mods: Module[], poses: Pose[], /** essayé d'abord, une fois tout le sol des environs en place */ autour?: () => Pose[] | null): Generator<boolean | void, Pose[]> {
  const de = poses[0]!.p, g = P.gabarits(mods), siens = new Set(mods.map((m) => m.e.id)), refus: Emprise[] = [], /* un sol qui tarde n'est pas un refus : on l'attend, le convoi reste figé ; passé la limite, il est calculé ici. Puis un tour : rayons et formes ne voient une tuile qu'au pas suivant */ pret = function* (p: Vec3) { const t = P.t; while (!P.pret(p) && P.t - t < PATIENCE) yield true; P.chargerSol(p); yield true; P.chargerSol(p); }, /* là où les collisions sont en place : ni arbre ni mur calculé dans le tour ; plus loin, `juger` tranche une fois le sol arrivé */ sol = (p: Vec3) => P.sol(p, 1.5, 2.5); let portes: Emprise[] = [];
  const autres = () => [...P.emprises(siens), ...portes, ...refus, ...[...P.sessions.values()].filter((s) => !s.siege && !s.walk.aboard).map((s): Emprise => ({ x: s.walk.p[0], z: s.walk.p[2], hx: 0.9, hz: 0.9, yaw: 0 }))];
  /** La place trouvée d'après le relief, remesurée sur le sol réel ; null si elle ne tient pas. */
  const juger = function* (l: Pose[]): Generator<boolean | void, Pose[] | null> {
    yield* pret(l[0]!.p); const h = autres(), sec = (q: Pose) => { const v = P.sim.niveau(q.p[0], q.p[2]); return v === null || v < q.p[1] - 0.2; };
    if (caler(l, g, sol) && l.every((q, i) => { const e = emprise(q, g[i]!.spec, 0.1), k = nearestRoad(q.p[0], q.p[2], 20), s = k?.sample as { pont?: boolean; tunnel: boolean } | undefined; return sec(q) && !s?.pont && !s?.tunnel && !h.some((o) => chevauche(e, o)) && !P.ponts.encombre(e) && !P.heurte(q, g[i]!.spec) && !barre(q, g[i]!.spec); })) return l;
    refus.push(...l.map((q, i) => emprise(q, g[i]!.spec, 0.1))); return null;
  };
  yield* pret(de); const pres = autour?.(); if (pres) return pres; const R = yield* routesAutour(de, TOURS.at(-1)!); let n = 0;
  for (const loin of TOURS) for (const [pente, devers, ecarts] of RANGS) { const n0 = n; for (const { d, q } of R) { if (d > loin) break; while (n - n0 < ESSAIS) { const l = yield* chercherAccotement(q, g, autres(), 12, pente, P.heurte, devers, ecarts, sol); if (!l) break; n++; portes = yield* passagesAutour(l[0]!.p[0], l[0]!.p[2], 60); const v = yield* juger(l); if (v) return v; } } }
  // rien au bord des routes voisines : les mêmes, plus loin, de tous côtés
  for (let k = 0; k < ESSAIS; k++) { const l = yield* chercherBord(R[Math.floor((k * R.length) / ESSAIS)]?.q ?? de, g, autres(), sol, P.heurte); if (l && Math.hypot(l[0]!.p[0] - de[0], l[0]!.p[2] - de[2]) < MAX) { const v = yield* juger(l); if (v) return v; } }
  // aucun bord ne convient : sur la route la plus proche, côté droit, avant ou après l'ouvrage
  const large = Math.max(...g.map((q) => q.spec.wid / 2 + Math.max(0, q.spec.fender))), long = g.reduce((a, q) => a + q.spec.len + 1.3, 0);
  for (const { q } of R) { const k = nearestRoad(q[0], q[2], 12); if (!k) continue; for (const dir of [1, -1] as const) { const s = k.sample.s; if (dir > 0 ? s < long + 4 : s > k.road.length - long - 4) continue; const v = yield* juger(alongRoad(k.road, s, dir, g.map((o) => o.lay), Math.max(0, k.road.half - large - 0.1))); if (v) return v; } }
  // pas une route à moins de 900 m : un terrain dégagé et presque plat, au plus près, le long de la pente ou dans le sens d'avant
  if (!R.length) { const y = (x: number, z: number) => ground(x, z).y, y0 = yawOf(poses[0]!.q); let essais = 0; for (let r = 12; r <= HORS && essais < 40; r += 12) for (let a = 0, n = Math.ceil((r * 2 * Math.PI) / 24); a < n && essais < 40; a++) {
    yield; const u = (a * 2 * Math.PI) / n, x = de[0] + Math.sin(u) * r, z = de[2] + Math.cos(u) * r, px = (y(x + 3, z) - y(x - 3, z)) / 6, pz = (y(x, z + 3) - y(x, z - 3)) / 6; if (Math.hypot(px, pz) > 0.22) continue;
    for (const cap of [Math.atan2(pz, -px), y0]) { const s = Math.sin(cap), c = Math.cos(cap), H = [3, 0, -3, -6, -9, -12].slice(0, 2 + Math.ceil(long / 3)).map((d) => y(x + s * d, z + c * d)); if (H.some((h, i) => i > 0 && Math.abs(h - H[i - 1]!) > 0.5 || i > 1 && Math.abs(h - 2 * H[i - 1]! + H[i - 2]!) > 0.35)) continue; essais++; const v = yield* juger(enLigne({ p: [x, y(x, z) + 0.05, z], q: yawQuat(cap) }, g)); if (v) return v; } } }
  // rien de tout cela : l'aire ou le garage le plus proche
  const v = P.trouver(g, autres(), de); yield* pret(v[0]!.p); return v;
}
