/** Lampes du décor : chacune prend flux, teinte, forme et portée dans la table commune (@roader/content, lumieres.ts). */
import { type NomSource, lumiere, rebond, source } from '@roader/content';
import type { Corps, Lampe, Plan } from '../../../../../packages/world/src/batiments/types.ts';

/** Salle d'une lampe : rien ne passe ses murs, sauf par une grande ouverture. */
export interface Salle { x: number; z: number; yaw: number; /** demi-largeur, demi-profondeur intérieures */ hw: number; hd: number; y0: number; y1: number; /** demi-largeur de l'ouverture de chaque côté : -z, +x, +z, -x ; 0 = mur plein */ o: readonly [number, number, number, number] }
export interface Glow { x: number; y: number; z: number; /** teinte × éclat, éclairement à un mètre */ c: [number, number, number]; r: number; /** allumée aussi le jour */ always: boolean; /** nom, pour une lampe qui se déplace */ cle?: string; /** cap de la ligne (x, z), demi-longueur, part de lumière vers le haut */ axe: [number, number, number, number]; /** lumière rendue par les murs ; 0 dehors */ rebond: number; salle?: Salle }
interface Options { /** nombre de lampes réunies en une */ n?: number; /** cap d'une ligne */ yaw?: number; demi?: number; always?: boolean; salle?: Salle; /** galerie sans murs définis : largeur, profondeur, hauteur */ galerie?: readonly [number, number, number]; /** verre coloré */ teinte?: readonly [number, number, number] }
const lum = (c: readonly number[]) => c[0]! * 0.2126 + c[1]! * 0.7152 + c[2]! * 0.0722;
export function lampe(nom: NomSource, x: number, y: number, z: number, o: Options = {}): Glow {
  const s = source(nom), c = lumiere(nom, o.n ?? 1), t = o.teinte, demi = o.demi ?? s.demi ?? 0, a = o.yaw ?? 0, k = t ? lum(c) / lum(t) : 1, S = o.salle;
  return { x, y, z, c: t ? [t[0] * k, t[1] * k, t[2] * k] : c, r: s.portee + demi, always: !!o.always, axe: demi ? [Math.cos(a), -Math.sin(a), demi, s.haut] : [0, 0, 0, s.haut], rebond: S ? rebond(S.hw * 2, S.hd * 2, S.y1 - S.y0) : o.galerie ? rebond(...o.galerie) : 0, ...(S ? { salle: S } : {}) };
}
/** Part de la lumière d'une lampe de salle qui atteint un point : 1 dedans, 0 derrière un mur, un tiers à travers une ouverture. Même calcul que dans glsl.ts. */
export function passe(g: Glow, x: number, y: number, z: number): number {
  const S = g.salle; if (!S) return 1; const s = Math.sin(S.yaw), c = Math.cos(S.yaw), loc = (X: number, Z: number) => [(X - S.x) * c - (Z - S.z) * s, (X - S.x) * s + (Z - S.z) * c] as const, q = loc(x, z), l = loc(g.x, g.z);
  if (Math.abs(q[0]) < S.hw && Math.abs(q[1]) < S.hd) return y > S.y0 && y < S.y1 ? 1 : 0;
  const d = [q[0] - l[0], q[1] - l[1]] as const, tx = ((d[0] < 0 ? -S.hw : S.hw) - l[0]) / (d[0] || 1e-4), tz = ((d[1] < 0 ? -S.hd : S.hd) - l[1]) / (d[1] || 1e-4);
  const parX = tx < tz, o = parX ? (d[0] < 0 ? S.o[3] : S.o[1]) : d[1] < 0 ? S.o[0] : S.o[2], u = Math.abs(parX ? l[1] + d[1] * tx : l[0] + d[0] * tz);
  return o > 0 ? 0.35 * Math.min(1, Math.max(0, (o + 0.4 - u) / 0.8)) : 0;
}
const dans = (c: Corps, x: number, z: number) => { const s = Math.sin(c.yaw), k = Math.cos(c.yaw), dx = x - c.x, dz = z - c.z; return Math.abs(dx * k - dz * s) < c.w / 2 && Math.abs(dx * s + dz * k) < c.d / 2; };
export function salleDe(c: Corps, y: number): Salle {
  let y0 = c.y, n = 0; while (n < c.niveaux.length - 1 && y > y0 + c.niveaux[n]!) y0 += c.niveaux[n++]!; const bas = y0 - c.y, h = c.niveaux[n]!;
  const ouvre = (i: number) => c.facades[i]!.ouvertures.reduce((m, o) => (o.genre === 'vide' || o.modele === 'porte_ouverte' || o.modele === 'vitrine') && o.v < bas + h && o.v + o.h > bas + 1.4 ? Math.max(m, o.w / 2 + Math.abs(o.u)) : m, 0);
  return { x: c.x, z: c.z, yaw: c.yaw, hw: c.w / 2 - c.ep + 0.03, hd: c.d / 2 - c.ep + 0.03, y0: y0 - 0.1, y1: y0 + h + 0.05, o: [ouvre(0), ouvre(1), ouvre(2), ouvre(3)] };
}
/** Sans nom donné par le plan, la source se devine à son usage et à sa portée. */
const nomDe = (l: Lampe): NomSource => l.s ?? (l.toujours ? (l.portee > 11 ? 'tube' : 'ampoule') : l.portee >= 24 ? 'projecteur' : 'applique');
export function lampesDuPlan(p: Plan): Glow[] {
  const o: Glow[] = [], equipes = new Set<Corps>(), creux = p.corps.filter((c) => c.visitable), sous = (x: number, y: number, z: number) => creux.find((c) => dans(c, x, z) && y > c.y - 0.5 && y < c.y + c.niveaux.reduce((a, b) => a + b, 0) + 0.3);
  // tubes bout à bout dans une halle : une seule ligne de lumière par rangée, à la place exacte des tubes
  for (const c of creux) {
    const rangs = new Map<string, { x: number; y: number; z: number; u: number }[]>(); let yaw = 0;
    for (const q of p.objets) if (q.modele === 'neon' && dans(c, q.x, q.z)) { yaw = q.yaw; const u = q.x * Math.cos(yaw) - q.z * Math.sin(yaw), v = q.x * Math.sin(yaw) + q.z * Math.cos(yaw), k = String(Math.round(v)), e = { x: q.x, y: q.y, z: q.z, u }, l = rangs.get(k); if (l) l.push(e); else rangs.set(k, [e]); }
    if (!rangs.size) continue; equipes.add(c);
    for (const l of rangs.values()) { const m = (k: 'x' | 'y' | 'z') => l.reduce((a, q) => a + q[k], 0) / l.length, u = l.map((q) => q.u), y = m('y') - 0.03; o.push(lampe('tube', m('x'), y, m('z'), { n: l.length, yaw, demi: (Math.max(...u) - Math.min(...u)) / 2 + 0.7, always: true, salle: salleDe(c, y) })); }
  }
  for (const l of p.lampes) { const c = sous(l.x, l.y, l.z); if (c && equipes.has(c)) continue; o.push(lampe(nomDe(l), l.x, l.y, l.z, { always: !!l.toujours, yaw: p.cadre.yaw, ...(c ? { salle: salleDe(c, l.y) } : {}), ...(l.c[0] > l.c[1] * 2.2 ? { teinte: l.c } : {}) })); }
  return o;
}
/** Lumière rendue par les parois de la salle où se trouve l'œil. En « bas », véhicules et objets n'acceptent que trois lampes et ignorent celles du décor : celle-ci prend alors la place de la lampe d'objet la plus proche. */
export const salle = { p: [0, 0, 0] as [number, number, number], c: [0, 0, 0] as [number, number, number], force: 0 };
