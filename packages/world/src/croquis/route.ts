/** « La route effacée » : l'annonce et ses trois étapes, puis le dessin de chaque feuille. Uniquement dans le fil des annonces : cela lit des fichiers et coûte des secondes. */
import { createHash } from 'node:crypto';
import { deflateRawSync } from 'node:zlib';
import { ETAPES_ROUTE, primeQuete, type EtapeRoute, type Feuille, type FeuilleDessinee, type LieuTravail, type OffreRoute, type Vec3 } from '@roader/content';
import type { MondeGen } from '../gen/monde.ts';
import { aTableau } from '../place-livraison.ts';
import { chemin, tirage } from '../travaux.ts';
import { crayonner } from './crayon.ts';
import type { LireModele } from './modeles.ts';
import { regarder } from './regarder.ts';
import { CHAMP_CROQUIS, etapeDe, reperesDe } from './vues.ts';

/** papiers à plusieurs qui sont des croquis */ const PART_ROUTE = 0.45, /** d'une étape à la suivante, à vol d'oiseau */ SAUT = [900, 13_000] as const, /** étapes en dessous desquelles la quête n'existe pas */ MINI = 2, RAYON = 3, W = 900, H = 600;
const plat = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[2] - b[2]);
/** Avance d'un village à la fois : entre deux, le fil répond aux autres demandes. `toujours` : sans le tirage qui partage les papiers entre les deux quêtes. */
export async function* offreRoute(gen: MondeGen, lire: LireModele, l: LieuTravail, periode: number, ox: number, oz: number, /** connu du serveur seul : sans lui, qui a la graine et le code retrouverait la réponse */ secret: string, toujours = false): AsyncGenerator<void, OffreRoute | null> {
  const id = `${periode}|q|${l.id}`, u = tirage(createHash('sha256').update(`${secret}|${gen.graine}|${id}`).digest('hex')); if (u() > PART_ROUTE && !toujours || !aTableau(gen, l.id, l.p[0] + ox, l.p[2] + oz)) return null;
  const [ci, cj] = gen.coordsCanton(l.p[0] + ox, l.p[2] + oz), V: { r: ReturnType<typeof reperesDe>[number]; i: number; j: number; p: Vec3; label: string; h: number }[] = [];
  for (let b = -RAYON; b <= RAYON; b++) for (let a = -RAYON; a <= RAYON; a++) { const rang = gen.atlas.rang(ci + a, cj + b); if (rang !== 'bourg' && rang !== 'hameau') continue; const l = reperesDe(gen, ci + a, cj + b); yield; for (const r of l) V.push({ r, i: ci + a, j: cj + b, p: [r.x - ox, r.y, r.z - oz], label: r.label, h: u() }); }
  // la feuille dit la distance, au kilomètre : deux repères semblables et aussi loin l'un que l'autre ne se départageraient pas, ni l'un ni l'autre ne sert
  let reste = [...V]; const double = (v: (typeof V)[number], ou: Vec3) => V.some((w) => w !== v && w.label === v.label && Math.abs(plat(v.p, ou) - plat(w.p, ou)) < 2000), etapes: EtapeRoute[] = []; let ou = l.p, metres = 0, minutes = 0;
  while (etapes.length < ETAPES_ROUTE) {
    let pris = false; for (const v of reste.filter((q) => { const d = plat(q.p, ou); return d > SAUT[0] && d < SAUT[1] && !double(q, ou); }).sort((a, b) => a.h - b.h)) {
      reste = reste.filter((q) => q !== v); const e = yield* etapeDe(gen, v.i, v.j, v.r, lire, ox, oz, u); yield; if (!e) continue; const c = chemin(ou, e.a.oeil); yield; if (!c || c.metres > 20_000) continue;
      reste = reste.filter((q) => q.i !== v.i || q.j !== v.j); /* un seul endroit par village */ etapes.push(e); metres += c.metres; minutes += c.minutes; ou = e.a.oeil; pris = true; break;
    } if (!pris) break;
  }
  if (etapes.length < MINI) return null; // chercher prend du temps, et se paie comme la route
  minutes += etapes.length * 4; return { id, genre: 'route', de: l, metres, minutes, prime: primeQuete(minutes), titre: 'La route effacée', texte: 'Des croquis au crayon, sans un nom. Retrouver l’endroit de chaque dessin.', etapes };
}

/** Trait de crayon ajouté dans la marge. */
function trait(e: Uint8Array, x0: number, y0: number, x1: number, y1: number, fort = 200, gros = 1.5) { const l = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(l * 1.5)), o = Math.min(0.8, l / 45); for (let k = 0; k <= n; k++) { const t = k / n, x = x0 + (x1 - x0) * t + Math.sin(t * 9 + x0) * o, y = y0 + (y1 - y0) * t + Math.cos(t * 7 + y0) * o; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const d = Math.hypot(a, b); if (d > gros) continue; const X = Math.round(x + a), Y = Math.round(y + b); if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const i = Y * W + X; e[i] = Math.max(e[i]!, Math.round(fort * (1 - d / (gros + 1)))); } } }
/** Un bâton par kilomètre à vol d'oiseau, barrés par cinq, comme on compte à la main. */
function batons(e: Uint8Array, n: number) { for (let k = 0, x = 46; k < n; k++) { if (k % 5 === 4) { trait(e, x - 62, 556, x - 8, 528); x += 14; } else { trait(e, x, 524, x + 2, 560); x += 13; } } }
/** Rose sommaire : la flèche montre la direction depuis l'étape d'avant, le petit trait double le nord. */
function fleche(e: Uint8Array, cap: number) { const x = 826, y = 74, s = Math.sin(cap), c = -Math.cos(cap), r = 40; trait(e, x - s * r, y - c * r, x + s * r, y + c * r, 230, 2); for (const a of [2.6, -2.6]) trait(e, x + s * r, y + c * r, x + s * r + Math.sin(cap + a) * 17, y + c * r - Math.cos(cap + a) * 17, 230, 2); trait(e, x - 3, y - 60, x - 3, y - 50, 150); trait(e, x + 3, y - 60, x + 3, y - 50, 150); }
/** Petit soleil griffonné : cet endroit se cherche de jour. */
function soleil(e: Uint8Array) { const x = 74, y = 74; for (let k = 0; k < 18; k++) { const a = k * Math.PI / 9, b = a + Math.PI / 9; trait(e, x + Math.sin(a) * 19, y + Math.cos(a) * 19, x + Math.sin(b) * 19, y + Math.cos(b) * 19, 210); } for (let k = 0; k < 9; k++) { const a = k * Math.PI * 2 / 9 + 0.2, l = k % 2 ? 40 : 46; trait(e, x + Math.sin(a) * 27, y + Math.cos(a) * 27, x + Math.sin(a) * l, y + Math.cos(a) * l, 210); } }
/** Rues et maisons vues d'en haut ; le repère y est une croix, le point cherché n'y est pas. */
function plan(gen: MondeGen, E: EtapeRoute, ox: number, oz: number): Uint8Array {
  const e = new Uint8Array(W * H), cx = E.cible.p[0] + ox, cz = E.cible.p[2] + oz, m = 0.95 /* pixels par mètre */, X = (x: number) => W / 2 + (x - cx) * m, Y = (z: number) => H / 2 - (z - cz) * m, R = 480;
  for (const rt of gen.routesDans(cx - R, cz - R, cx + R, cz + R)) { if (rt.rang === 'chemin' || rt.rang === 'piste') continue; for (const c of [1, -1]) for (let k = 4; k < rt.samples.length; k += 4) { const a = rt.samples[k - 4]!, b = rt.samples[k]!; if (a.tunnel || b.tunnel) continue; trait(e, X(a.x + a.tz * rt.half * c), Y(a.z - a.tx * rt.half * c), X(b.x + b.tz * rt.half * c), Y(b.z - b.tx * rt.half * c), 170, 1); } }
  for (const c of gen.cantonsDans(cx - R, cz - R, cx + R, cz + R)) for (const b of gen.decor(c.i, c.j).batiments) { const s = Math.sin(b.yaw), o = Math.cos(b.yaw), q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => { const a = u! * b.w / 2, d = v! * b.d / 2; return [X(b.x + a * o + d * s), Y(b.z - a * s + d * o)] as const; }); q.forEach((p, k) => { const n = q[(k + 1) % 4]!; trait(e, p[0], p[1], n[0], n[1], 120, 1); }); }
  trait(e, W / 2 - 14, H / 2 - 14, W / 2 + 14, H / 2 + 14, 250, 2.4); trait(e, W / 2 - 14, H / 2 + 14, W / 2 + 14, H / 2 - 14, 250, 2.4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const b = Math.min(x, y, W - 1 - x, H - 1 - y); if (b < 60) e[y * W + x] = Math.round(e[y * W + x]! * Math.max(0, b - 8) / 52); } return e;
}
/** Encre d'une feuille, quatre bits par point, compressée : une trentaine de kilo-octets. `avant` : d'où part l'étape. */
export function dessiner(gen: MondeGen, lire: LireModele, E: EtapeRoute, f: Feuille, avant: Vec3, ox: number, oz: number): FeuilleDessinee | null {
  const v = f === 'a' ? E.a : f === 'b' ? E.b : null; if (f === 'b' && !v) return null; const g = Math.floor(Math.abs(E.cible.p[0] * 7 + E.cible.p[2] * 3)) + f.charCodeAt(0);
  const e = v ? crayonner(regarder(gen, { oeil: [v.oeil[0] + ox, v.oeil[1], v.oeil[2] + oz], cible: { x: E.cible.p[0] + ox, y: E.cible.p[1], z: E.cible.p[2] + oz, h: E.cible.h }, W, H, fov: CHAMP_CROQUIS }, lire), g) : plan(gen, E, ox, oz);
  if (f === 'a') batons(e, Math.max(1, Math.round(plat(avant, E.cible.p) / 1000))); else fleche(e, Math.atan2(E.cible.p[0] - avant[0], E.cible.p[2] - avant[2]));
  if (v?.jour) soleil(e); const p = new Uint8Array(W * H / 2); for (let i = 0; i < p.length; i++) p[i] = e[i * 2]! >> 4 | e[i * 2 + 1]! & 0xf0; const z = deflateRawSync(p, { level: 9 }); return { w: W, h: H, encre: z.toString('base64') };
}
