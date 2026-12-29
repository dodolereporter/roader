/** Points de la route d'où un repère se remarque, avec de quoi s'y arrêter ; et les trois étapes d'une « route effacée ». */
import type { EtapeRoute, VueCroquis } from '@roader/content';
import type { Canton } from '../gen/canton.ts';
import type { MondeGen } from '../gen/monde.ts';
import type { LireModele } from './modeles.ts';
import { regarder } from './regarder.ts';

type Route = Canton['routes'][number]; type Repere = ReturnType<MondeGen['decor']>['reperes'][number]; type Decor = ReturnType<MondeGen['decor']>;
/** Champ de vision vertical du jeu, et celui du dessin : à peine plus serré que ce que l'on voit en s'arrêtant. */
const CHAMP = 72 * Math.PI / 180, TAN = 2 * Math.tan(CHAMP / 2); export const CHAMP_CROQUIS = 2 * Math.atan(Math.tan(CHAMP / 2) / 1.5);
/** part de la hauteur de l'image : en dessous, le repère se perd au bout de la rue */ const PART = 0.18, OEIL = 1.6;
const cadre = (q: { x: number; z: number; yaw: number }, w: number, d: number, x: number, z: number, m: number) => { const a = x - q.x, b = z - q.z, n = Math.sin(q.yaw), o = Math.cos(q.yaw); return Math.abs(a * o - b * n) < w + m && Math.abs(a * n + b * o) < d + m; };
/** Rien de bâti, de clos ni de planté sur ces points. */
function libre(gen: MondeGen, D: Decor, pts: readonly (readonly [number, number])[], arbres: number): boolean {
  const [x, z] = pts[0]!; if (pts.some(([a, b]) => D.batiments.some((q) => cadre(q, q.w / 2, q.d / 2, a, b, 1.6)) || D.boxes.some((q) => cadre(q, q.hx, q.hz, a, b, 1.2)) || D.jardins.some((q) => cadre(q, q.w / 2, q.d / 2, a, b, 1.2)) || D.ouvrages.some((q) => q.axe.some((e) => Math.hypot(e.x - a, e.z - b) < q.largeur / 2 + 3)))) return false;
  const a0 = Math.floor(x / 128), b0 = Math.floor(z / 128); for (let a = a0 - 1; a <= a0 + 1; a++) for (let b = b0 - 1; b <= b0 + 1; b++) for (const t of gen.treesIn(a, b)) if (Math.hypot(t.x - x, t.z - z) < arbres) return false; return true;
}
/** Une place plate où laisser un convoi, hors de la chaussée, à moins de 60 m. */
function garer(gen: MondeGen, rt: Route, k0: number): boolean {
  for (let e = 0; e <= 26; e += 3) for (const k of e ? [k0 + e, k0 - e] : [k0]) { const s = rt.samples[k]; if (!s || s.tunnel || s.pont) continue; for (const c of [1, -1]) {
    const u = rt.half + 2.1, x = s.x + s.tz * u * c, z = s.z - s.tx * u * c, pts = [[x, z]] as [number, number][]; let plat = true; for (const a of [-4.5, -1.5, 1.5, 4.5]) for (const b of [-1.5, 1.5]) { const X = x + s.tx * a + s.tz * b, Z = z + s.tz * a - s.tx * b; pts.push([X, Z]); if (Math.abs(gen.ground(X, Z).y - s.y) > 0.55 || (gen.eau(X, Z)?.dist ?? 99) < 2) plat = false; }
    if (plat && libre(gen, gen.decor(...gen.coordsCanton(x, z)), pts, 5)) return true;
  } } return false;
}
export const reperesDe = (gen: MondeGen, i: number, j: number): Repere[] => gen.decor(i, j).reperes.filter((r) => r.h >= 12 && !/^(Tunnel|Viaduc|Grand pont|Pont|bosquet)/.test(r.label));
interface Vue { oeil: [number, number, number]; route: string; note: number; jour: boolean }
/** Un lampadaire tout proche, dans l'axe : la nuit, il éblouit et le repère n'est plus qu'une ombre. */
const ebloui = (gen: MondeGen, x: number, z: number, r: Repere) => gen.cantonsDans(x - 45, z - 45, x + 45, z + 45).some((c) => gen.decor(c.i, c.j).lamps.some((q) => { const a = q.x - x, b = q.z - z, d = Math.hypot(a, b), u = r.x - x, v = r.z - z; return d < 18 && d > 0.1 && (a * u + b * v) / d / Math.hypot(u, v) > 0.78; }));
/** Meilleures vues d'un repère, la meilleure d'abord. `max` images calculées au plus : c'est ce qui coûte. */
export function* vuesDe(gen: MondeGen, c: Canton, r: Repere, lire: LireModele, max = 60): Generator<void, Vue[]> {
  const S: { rt: Route; k: number; s: Route['samples'][number]; d: number; note: number }[] = [], L: Vue[] = [];
  for (const rt of c.routes) { if (rt.rang === 'piste' || rt.rang === 'chemin') continue; for (let k = 6; k < rt.samples.length - 6; k += 7) { const s = rt.samples[k]!; if (s.tunnel || s.pont) continue; const dx = r.x - s.x, dz = r.z - s.z, d = Math.hypot(dx, dz), p = r.h / d / TAN; if (d < 28 || p < PART) continue; S.push({ rt, k, s, d, note: Math.abs(s.tx * dx + s.tz * dz) / d - Math.abs(p - 0.24) * 1.5 }); } }
  S.sort((a, b) => b.note - a.note || a.k - b.k); let n = 0; const par = new Map<string, number>(); for (const p of S) {
    if (n >= max || L.length >= 8) break; /* une autre route montre le repère sous un autre jour : aucune ne prend toute la place */ if ((par.get(p.rt.id) ?? 0) >= 4) continue; n++; yield;
    const oeil: Vue['oeil'] = [p.s.x, p.s.y + OEIL, p.s.z], v = regarder(gen, { oeil, cible: r, W: 120, H: 80 }, lire), part = Math.min(1, v.haut) * r.h / p.d / TAN; if (part < PART || v.haut < 0.45 || v.ciel < 0.25 || !garer(gen, p.rt, p.k)) continue;
    par.set(p.rt.id, (par.get(p.rt.id) ?? 0) + 1); const jour = v.ciel < 0.5 || ebloui(gen, p.s.x, p.s.z, r); L.push({ oeil, route: p.rt.id, jour, note: p.note + Math.min(0.24, part) * 3 + v.ciel - v.mur * 1.6 - (jour ? 0.35 : 0) });
  } return L.sort((a, b) => b.note - a.note);
}
const angle = (a: Vue, b: Vue, r: Repere) => { const u = Math.atan2(a.oeil[0] - r.x, a.oeil[2] - r.z) - Math.atan2(b.oeil[0] - r.x, b.oeil[2] - r.z); return Math.abs(Math.atan2(Math.sin(u), Math.cos(u))); };
/** Vue tirée parmi celles qui valent la meilleure, de préférence lisibles de nuit : le même village ne redemande pas toujours le même endroit. */
function choisir(l: Vue[], u: () => number): Vue | undefined { const m = (l[0]?.note ?? 0) - 0.5, bonnes = l.filter((v) => v.note >= m), nuit = bonnes.filter((v) => !v.jour), q = nuit.length ? nuit : bonnes; return q[Math.floor(u() * q.length)]; }
/** Un village de la quête : ce repère et ses deux vues, ou rien. Coûte de 0,3 à 2 s la première fois : jamais dans le fil du jeu. */
export function* etapeDe(gen: MondeGen, i: number, j: number, r: Repere, lire: LireModele, ox: number, oz: number, u: () => number): Generator<void, EtapeRoute | null> {
  const c = gen.canton(i, j); yield; const l = yield* vuesDe(gen, c, r, lire), a = choisir(l, u); if (!a) return null; const b = choisir(l.filter((v) => angle(a, v, r) > 0.7 && Math.hypot(v.oeil[0] - a.oeil[0], v.oeil[2] - a.oeil[2]) > 45), u), vue = (v: Vue): VueCroquis => ({ oeil: [v.oeil[0] - ox, v.oeil[1], v.oeil[2] - oz], cap: Math.atan2(r.x - v.oeil[0], r.z - v.oeil[2]), ...(v.jour && { jour: true as const }) });
  return { repere: r.id, cible: { p: [r.x - ox, r.y, r.z - oz], h: r.h }, a: vue(a), b: b ? vue(b) : null };
}
