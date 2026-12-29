/** Repères, rectangles orientés et chantier : le carnet où un plan pose ses objets sans jamais en superposer deux. */
import { clamp, rng, smooth } from '../noise.ts';
import { atan2D, PI, sinCos } from '../gen/maths.ts';
import FICHES from './fiches.json' with { type: 'json' };
import type { Cadre, Corps, Enseigne, Epave, GenrePlan, Lampe, Objet, Place, Plan, Porte, Rect, Sol, Solide, Teinte, Terrain, Terrassement, Voie } from './types.ts';

export { PI, sinCos, atan2D };
interface Fiche { /** boîte min puis max */ b: number[]; f: string; /** charnière */ p?: number[]; /** ouverture totale, en radians */ o?: number }
export const fiche = (m: string): Fiche | undefined => (FICHES as unknown as Record<string, Fiche>)[m];
export const existe = (m: string) => fiche(m) !== undefined;
export const cadre = (x: number, y: number, z: number, fx: number, fz: number): Cadre => ({ x, y, z, fx, fz, yaw: atan2D(fx, fz) });
export const versMonde = (c: Pick<Cadre, 'x' | 'z' | 'fx' | 'fz'>, x: number, z: number): [number, number] => [c.x + x * c.fz + z * c.fx, c.z - x * c.fx + z * c.fz];
export const versLocal = (c: Pick<Cadre, 'x' | 'z' | 'fx' | 'fz'>, x: number, z: number): [number, number] => { const a = x - c.x, b = z - c.z; return [a * c.fz - b * c.fx, a * c.fx + b * c.fz]; };
/** Couleur sRVB en hexadécimal vers le linéaire, arithmétique exacte sur tous les moteurs : polynôme au lieu d'une puissance. */
export const teinte = (h: string): Teinte => [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878); }) as unknown as Teinte;
export const choix = <T>(r: () => number, l: readonly T[]): T => l[Math.floor(r() * l.length)]!;

/** Pénétration de deux rectangles orientés (axes séparateurs) : positive s'ils se recouvrent. */
export function recouvre(a: Rect, b: Rect): number {
  const dx = b.x - a.x, dz = b.z - a.z, [sa, ca] = sinCos(a.yaw), [sb, cb] = sinCos(b.yaw); let m = 1e9;
  for (const [ux, uz] of [[ca, -sa], [sa, ca], [cb, -sb], [sb, cb]] as const) { const p = (r: Rect, s: number, c: number) => Math.abs(ux * c - uz * s) * r.w / 2 + Math.abs(ux * s + uz * c) * r.d / 2; m = Math.min(m, p(a, sa, ca) + p(b, sb, cb) - Math.abs(dx * ux + dz * uz)); }
  return m;
}
export const coins = (r: Rect, marge = 0): [number, number][] => { const [s, c] = sinCos(r.yaw), a = r.w / 2 + marge, b = r.d / 2 + marge; return ([[-a, -b], [a, -b], [a, b], [-a, b]] as const).map(([x, z]) => [r.x + x * c + z * s, r.z - x * s + z * c]); };
/** Points d'un rectangle au pas donné, bords compris. */
export function trame(r: Rect, pas = 2): [number, number][] { const [s, c] = sinCos(r.yaw), n = Math.max(1, Math.ceil(r.w / pas)), m = Math.max(1, Math.ceil(r.d / pas)), o: [number, number][] = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const x = (i / n - 0.5) * r.w, z = (j / m - 0.5) * r.d; o.push([r.x + x * c + z * s, r.z - x * s + z * c]); } return o; }
export function distanceLigne(pts: Voie['pts'], x: number, z: number): number { let m = 1e18; for (let i = 1; i < pts.length; i++) { const [ax, az] = pts[i - 1]!, [bx, bz] = pts[i]!, ex = bx - ax, ez = bz - az, t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1), 0, 1), dx = ax + ex * t - x, dz = az + ez * t - z; m = Math.min(m, dx * dx + dz * dz); } return Math.sqrt(m); }
/** Arrondit une ligne brisée : congés circulaires de rayon r, points au pas d'un mètre environ. */
export function arrondir(p: readonly (readonly [number, number])[], r: number): [number, number][] {
  const o: [number, number][] = [[p[0]![0], p[0]![1]]]; const droit = (b: readonly [number, number]) => { const a = o[o.length - 1]!, dx = b[0] - a[0], dz = b[1] - a[1], n = Math.max(1, Math.round(Math.sqrt(dx * dx + dz * dz))); for (let k = 1; k <= n; k++) o.push([a[0] + dx * k / n, a[1] + dz * k / n]); };
  for (let i = 1; i < p.length - 1; i++) {
    const [bx, bz] = p[i]!, ax = p[i - 1]![0] - bx, az = p[i - 1]![1] - bz, cx = p[i + 1]![0] - bx, cz = p[i + 1]![1] - bz, la = Math.sqrt(ax * ax + az * az), lc = Math.sqrt(cx * cx + cz * cz), u = [ax / la, az / la] as const, v = [cx / lc, cz / lc] as const, cos = u[0] * v[0] + u[1] * v[1];
    if (cos < -0.999) { droit([bx, bz]); continue; } const t = Math.sqrt((1 + cos) / (1 - cos)), l = Math.min(r * t, la * 0.49, lc * 0.49), R = l / t, h = Math.sqrt((1 + cos) / 2), k = R / Math.sqrt(1 - h * h), mx = u[0] + v[0], mz = u[1] + v[1], ml = Math.sqrt(mx * mx + mz * mz), ox = bx + mx / ml * k, oz = bz + mz / ml * k;
    const s: [number, number] = [bx + u[0] * l, bz + u[1] * l], e: [number, number] = [bx + v[0] * l, bz + v[1] * l]; droit(s); let a0 = atan2D(s[1] - oz, s[0] - ox), da = atan2D(e[1] - oz, e[0] - ox) - a0; if (da > PI) da -= 2 * PI; if (da < -PI) da += 2 * PI; const n = Math.max(2, Math.ceil(Math.abs(da) * R));
    for (let q = 1; q <= n; q++) { const [sn, cs] = sinCos(a0 + da * q / n); o.push([ox + cs * R, oz + sn * R]); }
  }
  droit(p[p.length - 1]!); return o;
}

/** Altitude après terrassement. À appliquer au sol naturel par le générateur ; `y` est l'altitude avant travaux. */
export function terrasser(t: Terrassement, x: number, z: number, y: number): number {
  const [lx, lz] = versLocal(t, x, z), dx = Math.max(0, Math.abs(lx) - t.hw), av = Math.max(0, t.z0 - lz) * t.fondu / t.fonduAvant, dz = Math.max(av, lz - t.z1), d = Math.sqrt(dx * dx + dz * dz); if (d >= t.fondu) return y;
  const p = t.y + t.px * clamp(lx, -t.hw, t.hw) + t.pz * clamp(lz, t.z0, t.z1), k = smooth(0, t.fondu, d); return p + (y - p) * k;
}

interface Pose { yaw?: number; dy?: number; teinte?: Teinte; usure?: number; ech?: readonly [number, number, number]; /** suit la pente du sol */ suit?: boolean; tangage?: number; roulis?: number; /** collisions : boîte de la fiche par défaut */ solide?: boolean; /** ne réserve pas la place */ libre?: boolean; genre?: Solide['genre']; /** altitude absolue */ y?: number; marge?: number }

/** Chantier : tout se pose en repère local de la parcelle, `miroir` inverse la gauche et la droite. */
export class Chantier {
  readonly plan: Plan; readonly r: () => number; readonly pris: (Rect & { nom: string })[] = []; private voies: { pts: [number, number][]; demi: number }[] = [];
  readonly c: Cadre; readonly t: Terrain; readonly sens: 1 | -1;
  constructor(c: Cadre, t: Terrain, id: string, genre: GenrePlan, graine: number, sens: 1 | -1 = 1) { this.c = c; this.t = t; this.sens = sens; this.r = rng(graine); this.plan = { id, genre, graine, cadre: c, emprise: { x0: 0, z0: 0, x1: 0, z1: 0 }, objets: [], corps: [], epaves: [], solides: [], voies: [], sols: [], portes: [], lampes: [], enseignes: [], places: [], terrassement: null }; }
  m(x: number, z: number): [number, number] { return versMonde(this.c, x * this.sens, z); }
  yaw(a: number) { return this.c.yaw + a * this.sens; }
  sol(x: number, z: number) { const [a, b] = this.m(x, z); return this.t.sol(a, b); }
  /** Pente du sol au point, exprimée en tangage et roulis pour un lacet du monde. */
  pente(X: number, Z: number, yaw: number, e = 1): [number, number] { const [s, c] = sinCos(yaw), f = (this.t.sol(X + s * e, Z + c * e) - this.t.sol(X - s * e, Z - c * e)) / (2 * e), l = (this.t.sol(X + c * e, Z - s * e) - this.t.sol(X - c * e, Z + s * e)) / (2 * e); return [-atan2D(f, 1), atan2D(l, 1)]; }
  rect(x: number, z: number, w: number, d: number, a = 0): Rect { const [X, Z] = this.m(x, z); return { x: X, z: Z, yaw: this.yaw(a), w, d }; }
  /** Emprise au sol d'un modèle posé là. */
  empreinte(modele: string, x: number, z: number, a = 0, ech: readonly [number, number, number] = [1, 1, 1]): Rect { const b = fiche(modele)?.b ?? [-0.5, 0, -0.5, 0.5, 1, 0.5], cx = (b[0]! + b[3]!) / 2 * ech[0], cz = (b[2]! + b[5]!) / 2 * ech[2], [X, Z] = this.m(x, z), y = this.yaw(a), [s, c] = sinCos(y); return { x: X + cx * c + cz * s, z: Z - cx * s + cz * c, yaw: y, w: (b[3]! - b[0]!) * ech[0], d: (b[5]! - b[2]!) * ech[2] }; }
  libre(q: Rect, marge = 0.15, epave = false): boolean { const g = (m: number): Rect => ({ ...q, w: q.w + m * 2, d: q.d + m * 2 }), a = g(marge); /* le tour d'une épave reste libre */ for (const p of this.pris) if (recouvre(a, !epave && p.nom.startsWith('epave_') ? { ...p, w: p.w + 2.4, d: p.d + 2.4 } : p) > 0) return false; for (const v of this.voies) for (const [x, z] of trame(q, 0.8)) if (distanceLigne(v.pts, x, z) < v.demi + 0.25) return false; return true; }
  reserver(q: Rect, nom: string) { this.pris.push({ ...q, nom }); }
  voie(pts: readonly (readonly [number, number])[], demi: number, rayon: number, genre: Voie['genre'] = 'allee') { const l = arrondir(pts, rayon).map(([x, z]) => this.m(x, z)); if (genre !== 'pieton') this.voies.push({ pts: l, demi }); this.plan.voies.push({ pts: l, demi, genre }); }
  /** Pose un modèle s'il existe et si la place est libre ; renvoie l'objet, ou null. */
  poser(modele: string, x: number, z: number, o: Pose = {}): Objet | null {
    const f = fiche(modele); if (!f) return null; const a = o.yaw ?? 0, e = this.empreinte(modele, x, z, a, o.ech); if (!o.libre && !this.libre(e, o.marge)) return null;
    const [X, Z] = this.m(x, z), yaw = this.yaw(a), y = (o.y ?? this.t.sol(X, Z)) + (o.dy ?? 0), [tg, rl] = o.suit ? this.pente(X, Z, yaw) : [0, 0], q: Objet = { modele, x: X, y, z: Z, yaw, usure: o.usure ?? 0.5 + this.r() * 0.35, ...(o.ech ? { ech: o.ech } : {}), ...(o.teinte ? { teinte: o.teinte } : {}) };
    if (tg + (o.tangage ?? 0)) q.tangage = tg + (o.tangage ?? 0); if (rl + (o.roulis ?? 0)) q.roulis = rl + (o.roulis ?? 0);
    this.plan.objets.push(q); if (!o.libre) this.reserver(e, modele); if (o.solide !== false) { const h = (f.b[4]! - Math.max(0, f.b[1]!)) * (o.ech?.[1] ?? 1); this.solide(e, y + Math.max(0, f.b[1]!), h, o.genre ?? 'objet'); } return q;
  }
  solide(q: Rect, y: number, h: number, genre: Solide['genre']) { this.plan.solides.push({ x: q.x, y: y + h / 2, z: q.z, hx: q.w / 2, hy: h / 2, hz: q.d / 2, yaw: q.yaw, genre }); }
  /** Boîte de collision en repère d'un objet : décalages selon ses axes. */
  boite(o: Objet, x: number, y: number, z: number, w: number, h: number, d: number, genre: Solide['genre'] = 'mur') { const [s, c] = sinCos(o.yaw); this.plan.solides.push({ x: o.x + x * c + z * s, y: o.y + y + h / 2, z: o.z - x * s + z * c, hx: w / 2, hy: h / 2, hz: d / 2, yaw: o.yaw, genre }); }
  porte(x: number, z: number, a: number, w: number, h: number, y?: number) { const [X, Z] = this.m(x, z), [s, c] = sinCos(this.yaw(a)); this.plan.portes.push({ x: X, y: y ?? this.t.sol(X, Z), z: Z, fx: s, fz: c, w, h }); this.reserver({ x: X + s * 0.75, z: Z + c * 0.75, yaw: this.yaw(a), w, d: 1.4 }, 'porte'); }
  /** Porte d'un modèle : position et seuil en repère de l'objet, sortie vers son avant. */
  porteDe(o: Objet, x: number, y: number, z: number, w: number, h: number) { const [s, c] = sinCos(o.yaw), X = o.x + x * c + z * s, Z = o.z - x * s + z * c; this.plan.portes.push({ x: X, y: o.y + y, z: Z, fx: s, fz: c, w, h }); this.reserver({ x: X + s * 0.75, z: Z + c * 0.75, yaw: o.yaw, w, d: 1.4 }, 'porte'); }
  lampe(x: number, z: number, h: number, portee = 14, c: Teinte = [1, 0.72, 0.42], toujours = false, s?: Lampe['s']) { const [X, Z] = this.m(x, z); const l: Lampe = { x: X, y: this.t.sol(X, Z) + h, z: Z, portee, c }; if (toujours) l.toujours = true; if (s) l.s = s; this.plan.lampes.push(l); }
  surface(genre: Sol['genre'], x: number, z: number, w: number, d: number, a = 0) { this.plan.sols.push({ genre, ...this.rect(x, z, w, d, a) }); }
  place(x: number, z: number, a: number, long: number) { const [X, Z] = this.m(x, z); const p: Place = { x: X, y: this.t.sol(X, Z), z: Z, yaw: this.yaw(a), long }; this.plan.places.push(p); }
  enseigne(x: number, z: number, h: number, a: number, w: number, haut: number, texte: string, sous?: string) { const [X, Z] = this.m(x, z); const e: Enseigne = { x: X, y: this.t.sol(X, Z) + h, z: Z, yaw: this.yaw(a), w, h: haut, texte }; if (sous) e.sous = sous; this.plan.enseignes.push(e); }
  corps(c: Corps) { this.plan.corps.push(c); }
  epave(e: Epave) { this.plan.epaves.push(e); }
}
/** Terrain vu à travers une plate-forme : ce que rendra le générateur une fois le terrassement appliqué. */
export const avecTerrassement = (t: Terrain, q: Terrassement): Terrain => ({ ...t, route: t.route.bind(t), eau: t.eau.bind(t), sol: (x, z) => terrasser(q, x, z, t.sol(x, z)) });
/** Au-dessus du sol, en mètres : assez pour le couvrir, trop peu pour que les roues s'y enfoncent à l'œil (2 cm au plus). */
export const LEVEE_COUR = 0.01, LEVEE_GRAVIER = 0.003;
/** Mailles d'un sol de cour, en long et en large : 80 cm sur du plat, plus fines là où le relief se casse sous elles. */
export function mailleCour(s: { x: number; z: number; w: number; d: number; yaw: number }, sol: (x: number, z: number) => number): [number, number] {
  const c = Math.cos(s.yaw), k = Math.sin(s.yaw), H = (x: number, z: number) => sol(s.x + x * c + z * k, s.z - x * k + z * c);
  for (let pas = 0.8; ; pas /= 2) {
    const n = Math.max(2, Math.ceil(s.w / pas)), m = Math.max(2, Math.ceil(s.d / pas)); if (pas < 0.25) return [n, m]; let e = 0;
    for (let j = 0; j < m && e < 0.006; j++) for (let a = 0; a < n; a++) { const x0 = (a / n - 0.5) * s.w, x1 = ((a + 1) / n - 0.5) * s.w, z0 = (j / m - 0.5) * s.d, z1 = ((j + 1) / m - 0.5) * s.d; e = Math.max(e, Math.abs((H(x1, z0) + H(x0, z1)) / 2 - H((x0 + x1) / 2, (z0 + z1) / 2))); }
    if (e < 0.006) return [n, m];
  }
}
