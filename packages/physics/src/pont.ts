/** Pont élévateur : hauteur, calage et zones. Le serveur, la prédiction et l'écran d'atelier posent ici les mêmes questions. */
import type { Layout, ModuleSpec, Pose, Vec3 } from '@roader/content';
import { PONT, pontLocal, pontMonde, type Pont } from '@roader/world';
import { toWorld, wrap, yawOf, yawQuat } from './sim.ts';

/** Mouvement en cours ou hauteur tenue (`de` = `vers`) ; hauteurs en mètres, `t0` sur l'horloge du serveur. */
export interface PontPhase { id: string; de: number; vers: number; t0: number; /** module porté, tant que le pont n'est pas revenu au sol */ module: string | null }
const DEPART = 0.12; // part du trajet passée à démarrer, puis à s'arrêter
export const pontDuree = (d: number) => Math.max(500, Math.abs(d) / PONT.vitesse * 1000 / (1 - DEPART));
/** Hauteur du plateau déduite de l'horloge : 0 au sol. */
export function pontA(f: PontPhase, now: number): { h: number; fini: boolean } {
  if (f.de === f.vers) return { h: f.vers, fini: true };
  const u = Math.max(0, Math.min(1, (now - f.t0) / pontDuree(f.vers - f.de))), a = DEPART, k = 1 / (1 - a), e = u < a ? u * u * k / (2 * a) : u > 1 - a ? 1 - (1 - u) ** 2 * k / (2 * a) : (u - a / 2) * k;
  return { h: u >= 1 ? f.vers : f.de + (f.vers - f.de) * e, fini: u >= 1 };
}
export const hautDe = (s: ModuleSpec) => s.hei + (s.carrosserie?.galerie === 'expedition' ? 0.5 : s.rack ? 0.25 : 0);
/** Levée permise à ce module sous cette charpente ; négative ou nulle s'il ne peut pas monter. */
export const courseDe = (p: Pont, s: ModuleSpec) => Math.min(PONT.course, p.libre - PONT.bas - PONT.jeu - hautDe(s));

/** Écarts admis avant de lever : le pont recentre ensuite le véhicule sur ses chemins. */
const BIAIS = 0.2, DECALE = 0.55;
/** Pose d'un véhicule mal centré, ramené dans l'axe à la même avance ; la sienne s'il l'est déjà. */
export function recentrer(p: Pont, pose: Pose): Pose {
  const l = pontLocal(p, pose.p), a = wrap(yawOf(pose.q) - p.yaw), sens = Math.abs(a) > Math.PI / 2 ? Math.PI : 0; if (Math.abs(l[0]) < 0.2 && Math.abs(wrap(a - sens)) < 0.06) return pose;
  const w = pontMonde(p, 0, 0, l[2]); return { p: [w[0], pose.p[1], w[2]], q: yawQuat(p.yaw + sens) };
}
/** Position d'un module par rapport au plateau. `why` dit comment corriger, du point de vue de qui conduit. */
export function calage(p: Pont, h: number, pose: Pose, lay: Layout): { ok: boolean; /** au moins en partie sur le pont */ touche: boolean; why: string | null } {
  const l = pontLocal(p, pose.p), a = wrap(yawOf(pose.q) - p.yaw), sens = Math.abs(a) > Math.PI / 2 ? -1 : 1, biais = sens > 0 ? a : wrap(a - Math.PI), niveau = Math.abs(l[1] - h - PONT.bas) < 0.4;
  const lz = lay.hull[0]!.h[2], touche = niveau && Math.abs(l[0]) < PONT.px && Math.abs(l[2]) < PONT.len / 2 + lz - 0.4;
  if (!touche) return { ok: false, touche, why: null };
  const r = lay.wheels.map((w) => pontLocal(p, toWorld(pose, [w.x, 0, w.z]))), non = (why: string) => ({ ok: false, touche, why });
  if (Math.abs(biais) > BIAIS) return non('il est de travers. Reprenez-le bien dans l’axe');
  const bout = PONT.len / 2 - 0.1, trop = Math.max(...r.map((w) => w[2])) - bout, peu = -bout - Math.min(...r.map((w) => w[2])), cm = (v: number) => v < 0.995 ? `${Math.max(5, Math.ceil(v * 20 - 1e-6) * 5)} cm` : `${(Math.ceil(v * 10) / 10).toFixed(1).replace('.', ',')} m`;
  if (trop > 0 || peu > 0 || Math.abs(l[2]) > 1.6) { const d = trop > 0 ? trop : peu > 0 ? -peu : l[2] - Math.sign(l[2]) * 1.6; return non(`il faut ${d * sens > 0 ? 'reculer' : 'avancer'} de ${cm(Math.abs(d))}`); }
  if (Math.abs(l[0]) > DECALE || lay.wheels.some((w) => Math.abs(w.x) < PONT.int + 0.03 || Math.abs(w.x) > PONT.ext - 0.03)) return non(`il faut le décaler de ${cm(Math.abs(l[0]))} vers la ${l[0] * sens > 0 ? 'gauche' : 'droite'}`);
  return { ok: true, touche, why: null };
}
/** Module bien posé sur le pont, ou à défaut celui qui s'en approche le plus et ce qui lui manque. */
export function surPont(p: Pont, h: number, mods: Iterable<{ id: string; pose: Pose; lay: Layout }>): { module: string | null; approche: { id: string; why: string } | null } {
  let approche: { id: string; why: string } | null = null, d = Infinity;
  for (const m of mods) { if (Math.abs(m.pose.p[0] - p.x) > 12 || Math.abs(m.pose.p[2] - p.z) > 12) continue; const c = calage(p, h, m.pose, m.lay); if (c.ok) return { module: m.id, approche: null }; const e = Math.hypot(m.pose.p[0] - p.x, m.pose.p[2] - p.z); if (c.touche && e < d) { d = e; approche = { id: m.id, why: c.why! }; } }
  return { module: null, approche };
}
/** Pieds posés sur le plateau, qui montent et descendent avec lui. */
export function montePont(p: Pont, h: number, w: Vec3) { const l = pontLocal(p, w), x = Math.abs(l[0]); return x > PONT.int - 0.15 && x < PONT.ext + 0.15 && Math.abs(l[2]) < PONT.len / 2 + 0.15 && Math.abs(l[1] - h - PONT.bas) < 0.2; }
/** Quelqu'un ou quelque chose se tient sous le plateau : on ne descend pas. */
export function sousPont(p: Pont, h: number, w: Vec3, marge = 0.3) { const l = pontLocal(p, w); return h > 0.02 && Math.abs(l[0]) < PONT.ext + marge && Math.abs(l[2]) < PONT.len / 2 + marge && l[1] > -1 && l[1] < h + PONT.bas - 0.12 && !montePont(p, h, w); }
