/**
 * Traceur de routes : recherche de chemin pondérée dans un repère tourné selon le trajet, lissage à rayon minimal,
 * profil en long à pente bornée, puis reconnaissance des tunnels et des ponts. Tout dépend de la paire de points et du relief naturel.
 */
import { clamp } from '../noise.ts';
import { Tas } from './maths.ts';

export type RangRoute = 'principale' | 'rue' | 'desserte' | 'piste' | 'chemin' | 'acces' | 'bretelle';
/** Même forme que RoadSample de roads.ts, plus `pont` : le tablier ne remblaie pas le terrain. */
export interface Echantillon { x: number; y: number; z: number; tx: number; tz: number; s: number; tunnel: boolean; pont?: boolean; /** tunnel à plus de 28 m d'une tête : sans effet sur le sol */ prof?: boolean; /** chaussée immergée d'un gué */ gue?: boolean; /** mur ou corniche à droite, à gauche, 0..1 : le talus y devient presque vertical */ mur?: [number, number] }
/** Même forme que Road de roads.ts. `index` (0 à 11) ne sert qu'à décaler les rubans superposés aux carrefours : l'identité est `id`. */
export interface Route { index: number; id: string; label: string; half: number; surface: 'asphalte' | 'gravier'; length: number; samples: Echantillon[]; rang: RangRoute; de: string; vers: string; /** 4 autoroute, 3 nationale, 2 départementale, 1 communale ou piste, 0 hors réseau principal */ classe: 0 | 1 | 2 | 3 | 4; bb: [number, number, number, number]; /** entrée de tunnel reculée ici, dans le canton où une autre voie la longe */ recule?: true }
export const PAS = 2;
/** Relief lu par le traceur : renvoie la hauteur et laisse dans `eau` la distance à l'eau et dans `niveau` celui-ci. */
export interface Sol { y: number; eau: number; niveau: number }
export type LireSol = (x: number, z: number, o: Sol) => void;

export interface Consigne {
  a: [number, number]; b: [number, number]; pente: number; rayon: number; maille: number;
  /** Marge au bord de la zone autorisée : négative ou nulle, le point est interdit. */ permis: (x: number, z: number) => boolean;
  sol: LireSol; /** autorise les longs franchissements directs, tunnels et viaducs */ ouvrages: boolean;
  /** Arrivée multiple : la recherche s'arrête au premier point accepté. `b` ne sert alors que d'orientation. */ but?: (x: number, z: number) => boolean;
  /** Poids de la pente (1 par défaut) : les variantes l'augmentent. */ rigueur?: number;
  /** Aversion aux virages : 1 par défaut, plus pour les grands axes. */ virage?: number;
  /** Agrément du terrain, 0..1 : fait serpenter une petite route en pays plat. */ gene?: (x: number, z: number) => number;
  /** Étendue de la fenêtre au-delà de a et b, en mètres. */ marge: number;
}
const VOIS: [number, number, number][] = [], VOIS2: typeof VOIS = [], LONG: [number, number, number][] = [];
const pgcd = (a: number, b: number): number => (b ? pgcd(b, a % b) : Math.abs(a));
for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) if ((a || b) && pgcd(a, b) === 1) { const l = Math.sqrt(a * a + b * b); VOIS.push([a, b, l]); if (Math.max(Math.abs(a), Math.abs(b)) <= 2) { VOIS2.push([a, b, l]); if (a >= 0) for (const k of [5, 9, 14, 19]) if (l * k <= 27) LONG.push([a * k, b * k, l * k]); } }
const tas = new Tas();
export interface Sommet { x: number; z: number; ouvrage: boolean }
/** Renvoie le tracé brut de a vers b (ou vers le but), ou null si la fenêtre est épuisée. */
export function chercher(c: Consigne): Sommet[] | null {
  const dx = c.b[0] - c.a[0], dz = c.b[1] - c.a[1], L = Math.sqrt(dx * dx + dz * dz), nb = Math.max(1, Math.floor(L / c.maille + 0.5)), g = L > c.maille ? L / nb : c.maille, ux = L > 0 ? dx / L : 1, uz = L > 0 ? dz / L : 0;
  const me = Math.ceil(c.marge / g), W = nb + 2 * me + 1, D = 2 * me + 1, M = W * D, a0 = me * W + me, b0 = me * W + me + nb;
  const H = new Float64Array(M).fill(NaN), E = new Float64Array(M), N = new Float64Array(c.gene ? M : 0), dist = new Float64Array(M).fill(Infinity), prev = new Int32Array(M).fill(-1), ok = new Uint8Array(M), clos = new Uint8Array(M), o: Sol = { y: 0, eau: 0, niveau: 0 };
  const px = (k: number) => { const u = (k % W - me) * g, v = (Math.floor(k / W) - me) * g; return c.a[0] + ux * u - uz * v; }, pz = (k: number) => { const u = (k % W - me) * g, v = (Math.floor(k / W) - me) * g; return c.a[1] + uz * u + ux * v; };
  const lire = (k: number): boolean => { if (ok[k]) return ok[k] === 1; const x = px(k), z = pz(k); if (k !== a0 && k !== b0 && !c.permis(x, z)) { ok[k] = 2; return false; } c.sol(x, z, o); H[k] = o.eau < 0 ? o.niveau + 3 : o.y; E[k] = o.eau; if (c.gene) N[k] = c.gene(x, z); ok[k] = 1; return true; };
  const VI = c.virage ?? 1, G = c.pente, rig = c.rigueur ?? 1, vois = c.but ? VOIS2 : VOIS; tas.vider(); lire(a0); dist[a0] = 0; tas.pousser(0, a0); let fin = -1;
  while (tas.n) {
    const u = tas.tirer(); if (tas.cout === Infinity) break; if (c.but ? u !== a0 && c.but(px(u), pz(u)) : u === b0) { fin = u; break; }
    const du = dist[u]!, ui = u % W, uj = Math.floor(u / W); if (clos[u]) continue; clos[u] = 1; const hu = H[u]!, p = prev[u]!; let pi = 0, pj = 0, pl = 0; if (p >= 0) { pi = ui - p % W; pj = uj - Math.floor(p / W); pl = Math.sqrt(pi * pi + pj * pj); }
    let dur = E[u]! < 70;
    for (let e = 0; e < vois.length; e++) {
      const t = vois[e]!, a = t[0], b = t[1], l = t[2], vi = ui + a, vj = uj + b; if (vi < 0 || vj < 0 || vi >= W || vj >= D) continue; const v = vj * W + vi, lg = l * g; if (du + lg >= dist[v]! || !lire(v)) continue;
      const pe = Math.abs(H[v]! - hu) / lg, ex = Math.max(0, pe - G * 0.8) / G, eau = E[v]!; if (pe > G * 0.9) dur = true;
      let nd = du + lg * (1 + 0.5 * rig * pe / G + rig * (9 * ex * ex + 5 * ex) + (eau < 3 ? 7 : eau < 30 ? 0.5 : 0) + (c.gene ? N[v]! : 0));
      if (pl) { const cos = (a * pi + b * pj) / (pl * l); nd += VI * ((1 - cos) * 55 + (cos < -0.3 ? 130 : 0)); }
      if (nd < dist[v]!) { dist[v] = nd; prev[v] = u; const hx = vi - me - nb, hz = vj - me; tas.pousser(c.but ? nd : nd + Math.sqrt(hx * hx + hz * hz) * g * 1.18, v); }
    }
    // franchissement direct, vers l'avant : tunnel sous une crête, viaduc au-dessus d'un creux ou d'une rivière
    if (c.ouvrages && dur && E[u]! > 8 && !(ui + uj & 1)) for (let f = 0; f < LONG.length; f++) {
      const t0 = LONG[f]!, a = t0[0], b = t0[1], l = t0[2], vi = ui + a, vj = uj + b; if (vj < 0 || vi >= W || vj >= D) continue; const v = vj * W + vi, lg = l * g; if (du + lg * 1.3 >= dist[v]! || !lire(v) || E[v]! < 8) continue;
      const hv = H[v]!, pe = Math.abs(hv - hu) / lg; if (pe > G * 0.75) continue; const max = dist[v]! - du;
      const n = Math.ceil(l / 1.9); let s = 0, bon = true;
      for (let k = 1; k < n; k++) { const t = k / n, q = Math.floor(uj + b * t + 0.5) * W + Math.floor(ui + a * t + 0.5); if (!lire(q)) { bon = false; break; } const e = H[q]! - (hu + (hv - hu) * t); s += E[q]! < 2 ? 2.4 : e > 11 ? 3.1 : e > 0 ? 1 + e * 0.2 : e > -4 ? 1 - e * 0.15 : 2.7 - e * 0.022; if (lg / n * s >= max) { bon = false; break; } }
      if (!bon) continue; let nd = du + lg / n * (s + 1) + 110; if (pl) { const cos = (a * pi + b * pj) / (pl * l); nd += VI * ((1 - cos) * 82 + (cos < -0.3 ? 195 : 0)); }
      if (nd < dist[v]!) { dist[v] = nd; prev[v] = u; const hx = vi - me - nb, hz = vj - me; tas.pousser(nd + Math.sqrt(hx * hx + hz * hz) * g * 1.18, v); }
    }
  }
  if (fin < 0) return null;
  const out: Sommet[] = []; for (let u = fin; u >= 0; u = prev[u]!) { const p = prev[u]!; let long = false; if (p >= 0) { const a = u % W - p % W, b = Math.floor(u / W) - Math.floor(p / W); long = a * a + b * b > 18.5; } out.push({ x: px(u), z: pz(u), ouvrage: long }); if (u === a0) break; }
  out.reverse(); if (!c.but) { out[out.length - 1]!.x = c.b[0]; out[out.length - 1]!.z = c.b[1]; }
  return out; // `ouvrage` marque l'arrivée d'un franchissement direct
}

type Q = [number, number, number]; // x, z, dans un franchissement
function repartir(p: Q[], pas: number): Q[] {
  const out: Q[] = [p[0]!]; let acc = 0, next = pas;
  for (let i = 0; i < p.length - 1; i++) { const a = p[i]!, b = p[i + 1]!, dx = b[0] - a[0], dz = b[1] - a[1], l = Math.sqrt(dx * dx + dz * dz); while (l > 0 && next <= acc + l) { const t = (next - acc) / l; out.push([a[0] + dx * t, a[1] + dz * t, b[2]]); next += pas; } acc += l; }
  const e = p[p.length - 1]!, q = out[out.length - 1]!, dx = e[0] - q[0], dz = e[1] - q[1]; if (Math.sqrt(dx * dx + dz * dz) > pas * 0.5 || out.length === 1) out.push(e); else out[out.length - 1] = e; return out;
}
export function rayonEn(a: ArrayLike<number>, b: ArrayLike<number>, c: ArrayLike<number>): number {
  const x1 = b[0]! - a[0]!, z1 = b[1]! - a[1]!, x2 = c[0]! - b[0]!, z2 = c[1]! - b[1]!, x3 = c[0]! - a[0]!, z3 = c[1]! - a[1]!, ar = Math.abs(x1 * z3 - x3 * z1) / 2;
  return ar < 1e-6 ? 1e9 : Math.sqrt((x1 * x1 + z1 * z1) * (x2 * x2 + z2 * z2) * (x3 * x3 + z3 * z3)) / 4 / ar;
}
/** Lisse un tracé et relâche les courbes trop serrées ; extrémités fixes. `fixe` protège les premiers et derniers mètres. */
export function lisser(s: Sommet[], rayon: number, fixe = 0, fixeFin = fixe): Q[] {
  const P = rayon > 100 ? 26 : 12; let p = repartir(s.map((q): Q => [q.x, q.z, q.ouvrage ? 1 : 0]), P); const f = Math.floor(fixe / P), f2 = Math.floor(fixeFin / P);
  const passe = (ou: (i: number) => boolean) => { let a = p[0]!; for (let i = 1; i < p.length - 1; i++) { const b = p[i]!, c = p[i + 1]!; if (ou(i)) p[i] = [(a[0] + 2 * b[0] + c[0]) / 4, (a[1] + 2 * b[1] + c[1]) / 4, b[2]]; a = b; } };
  for (let k = 0; k < (rayon > 60 ? 70 : 16); k++) passe((i) => i > f && i < p.length - 1 - f2);
  p = repartir(p, P); const chaud = new Uint8Array(p.length + 8);
  for (let k = 0; k < 700; k++) {
    let n = 0; chaud.fill(0); for (let i = 1; i < p.length - 1; i++) if (rayonEn(p[i - 1]!, p[i]!, p[i + 1]!) < rayon) { n++; for (let j = Math.max(1, i - 4); j <= Math.min(p.length - 2, i + 4); j++) chaud[j] = 1; }
    if (!n) break; passe((i) => chaud[i] === 1 && i > f - 2 && i < p.length + 1 - f2); if (k % 8 === 7) p = repartir(p, P);
  }
  return p;
}
const cr = (a: number, b: number, c: number, d: number, t: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
/** Échantillons tous les deux mètres, tangentes lissées, altitude nulle. */
export function echantillonner(p: ArrayLike<number>[]): { s: Echantillon[]; ouvrage: Uint8Array } {
  const s: Echantillon[] = [], ou: number[] = [], P = (i: number) => p[clamp(i, 0, p.length - 1)]!; let acc = 0, next = 0, ax = p[0]![0]!, az = p[0]![1]!;
  const pousser = (bx: number, bz: number, w: number) => { const dx = bx - ax, dz = bz - az, l = Math.sqrt(dx * dx + dz * dz); while (next <= acc + l && l > 1e-9) { const t = (next - acc) / l; s.push({ x: ax + dx * t, y: 0, z: az + dz * t, tx: dx / l, tz: dz / l, s: next, tunnel: false }); ou.push(w); next += PAS; } acc += l; ax = bx; az = bz; };
  for (let i = 0; i < p.length - 1; i++) { const a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2); for (let k = 1; k <= 8; k++) { const t = k / 8; pousser(cr(a[0]!, b[0]!, c[0]!, d[0]!, t), cr(a[1]!, b[1]!, c[1]!, d[1]!, t), c[2] ?? 0); } }
  const e = p[p.length - 1]!, z = s[s.length - 1]!; const ex = e[0]! - z.x, ez = e[1]! - z.z; if (ex * ex + ez * ez > 1.7) s.push({ ...z, x: e[0]!, z: e[1]!, s: next }); else { z.x = e[0]!; z.z = e[1]!; } if (ou.length < s.length) ou.push(ou[ou.length - 1] ?? 0);
  const raw = s.map((q) => [q.tx, q.tz] as const);
  s.forEach((q, i) => { let x = 0, zz = 0; for (let k = -2; k <= 2; k++) { const r = raw[clamp(i + k, 0, raw.length - 1)]!; x += r[0]; zz += r[1]; } const l = Math.sqrt(x * x + zz * zz) || 1; q.tx = x / l; q.tz = zz / l; });
  return { s, ouvrage: Uint8Array.from(ou) };
}

function flou(y: Float64Array, w: number): Float64Array { // moyenne glissante, bords prolongés par symétrie impaire : les extrémités ne bougent pas
  const n = y.length, c = new Float64Array(n + 2 * w + 1), v = (i: number) => i < 0 ? 2 * y[0]! - y[Math.min(n - 1, -i)]! : i >= n ? 2 * y[n - 1]! - y[Math.max(0, 2 * n - 2 - i)]! : y[i]!;
  for (let i = 0; i < n + 2 * w; i++) c[i + 1] = c[i]! + v(i - w); const o = new Float64Array(n); for (let i = 0; i < n; i++) o[i] = (c[i + 2 * w + 1]! - c[i]!) / (2 * w + 1); return o;
}
function majorant(y: Float64Array, L: number) { const o = y.slice(); for (let i = 1; i < o.length; i++) o[i] = Math.max(o[i]!, o[i - 1]! - L); for (let i = o.length - 2; i >= 0; i--) o[i] = Math.max(o[i]!, o[i + 1]! - L); return o; }
function minorant(y: Float64Array, L: number) { const o = y.slice(); for (let i = 1; i < o.length; i++) o[i] = Math.min(o[i]!, o[i - 1]! + L); for (let i = o.length - 2; i >= 0; i--) o[i] = Math.min(o[i]!, o[i + 1]! + L); return o; }
/**
 * Profil en long. La moyenne du plus petit majorant et du plus grand minorant de pente L est elle-même de pente L :
 * la borne est tenue par construction, sans itération. `impose` fixe des altitudes (raccords), NaN ailleurs.
 */
export function profiler(but: Float64Array, bas: Float64Array, impose: Float64Array, pente: number): { y: Float64Array; ok: boolean } {
  const n = but.length, L = PAS * pente * 0.96, t = flou(but, Math.min(24, Math.floor((n - 1) / 2))), up = majorant(t, L), dn = minorant(t, L); let y: Float64Array = new Float64Array(n); for (let i = 0; i < n; i++) y[i] = (up[i]! + dn[i]!) / 2;
  y = flou(y, Math.min(16, Math.floor((n - 1) / 2))); for (let i = 0; i < n; i++) y[i] = Math.max(y[i]!, bas[i]!); y = flou(majorant(y, L), Math.min(8, Math.floor((n - 1) / 2)));
  const hi = new Float64Array(n), lo = new Float64Array(n); for (let i = 0; i < n; i++) { const v = impose[i]!; hi[i] = v === v ? v : 1e9; lo[i] = v === v ? v : -1e9; }
  const h = minorant(hi, L), l = majorant(lo, L); let ok = true; for (let i = 0; i < n; i++) { if (l[i]! > h[i]! + 1e-6) ok = false; y[i] = clamp(y[i]!, Math.min(l[i]!, h[i]!), h[i]!); }
  // adoucit les cassures sans toucher aux raccords
  const loin = new Float64Array(n); for (let i = 0; i < n; i++) loin[i] = impose[i]! === impose[i]! ? 0 : 9; for (let i = 1; i < n; i++) loin[i] = Math.min(loin[i]!, loin[i - 1]! + 1); for (let i = n - 2; i >= 0; i--) loin[i] = Math.min(loin[i]!, loin[i + 1]! + 1);
  const net = y.slice(); for (let k = 0; k < 2; k++) { const z = y.slice(); for (let i = 1; i < n - 1; i++) { const w = Math.min(loin[i]!, i, n - 1 - i, 6); if (!w) continue; let s = 0; for (let q = -w; q <= w; q++) s += z[i + q]!; y[i] = s / (2 * w + 1); } }
  // une moyenne à fenêtre variable peut raidir un raccord : dans ce cas on garde le profil borné
  for (let i = 1; i < n; i++) if (Math.abs(y[i]! - y[i - 1]!) > PAS * pente) { y = net; break; }
  return { y, ok };
}

const COUVERT0 = 6.6;
export interface Fabrique { id: string; label: string; index: number; half: number; surface: Route['surface']; rang: RangRoute; de: string; vers: string; classe?: 0 | 1 | 2 | 3 | 4; pente: number; sol: LireSol; /** altitude imposée à l'échantillon i, NaN sinon */ impose: (s: Echantillon[], i: number) => number; sansOuvrage?: boolean; /** remblai toléré avant de poser un pont, et couverture exigée d'un tunnel : plus grands dans le sable */ remblai?: number; couvert?: number; /** pas de tunnel à cet échantillon : abords d'un échangeur */ ouvert?: (i: number, n: number) => boolean; /** altitude de la chaussée à franchir par-dessus, ou null */ dessus?: (x: number, z: number) => number | null }
/** Assemble une route à partir de points de contrôle : échantillons, profil, tunnels et ponts. */
export function fabriquer(p: ArrayLike<number>[], f: Fabrique): { route: Route; ok: boolean } {
  const { s, ouvrage } = echantillonner(p), n = s.length, but = new Float64Array(n), bas = new Float64Array(n), imp = new Float64Array(n), nat = new Float64Array(n), eau = new Float64Array(n), o: Sol = { y: 0, eau: 0, niveau: 0 };
  const lu = (i: number) => { const q = s[i]!; f.sol(q.x, q.z, o); nat[i] = o.y; eau[i] = o.eau; bas[i] = o.eau < 3 ? o.niveau + 3.4 : o.eau < 30 ? o.niveau + 1.3 : -1e9; };
  for (let i = 0; i < n; i += 2) lu(i); if ((n - 1) % 2) lu(n - 1); for (let i = 1; i < n - 1; i += 2) { nat[i] = (nat[i - 1]! + nat[i + 1]!) / 2; eau[i] = Math.min(eau[i - 1]!, eau[i + 1]!); bas[i] = Math.max(bas[i - 1]!, bas[i + 1]!); }
  // gué : une piste traverse à fleur d'eau un ruisseau de moins de dix mètres
  const gue = new Uint8Array(n), saut = new Uint8Array(n); if (f.rang === 'piste' || f.rang === 'chemin') for (let i = 0; i < n; i++) if (eau[i]! < 3) { let j = i, bas0 = 0; while (j < n && eau[j]! < 3) bas0 = Math.min(bas0, eau[j++]!); if (bas0 > -5 && j - i < 14) { f.sol(s[(i + j) >> 1]!.x, s[(i + j) >> 1]!.z, o); for (let k = Math.max(0, i - 14); k < Math.min(n, j + 14); k++) { bas[k] = k >= i && k < j ? o.niveau - 0.2 : -1e9; if (k >= i && k < j) { gue[k] = 1; nat[k] = o.niveau - 0.2; } } } i = j; }
  if (f.dessus) for (let i = 0; i < n; i++) { const v = f.dessus(s[i]!.x, s[i]!.z); if (v !== null) { bas[i] = v + 6.7; saut[i] = 1; } }
  for (let i = 0; i < n; i++) { but[i] = nat[i]!; imp[i] = f.impose(s, i); }
  for (let i = 0; i < n; i++) if (ouvrage[i]) { let j = i; while (j < n && ouvrage[j]) j++; const a = nat[Math.max(0, i - 1)]!, b = nat[Math.min(n - 1, j)]!; for (let k = i; k < j; k++) but[k] = a + (b - a) * (k - i + 1) / (j - i + 1); i = j; }
  const { y, ok } = profiler(but, bas, imp, f.pente); for (let i = 0; i < n; i++) s[i]!.y = y[i]!;
  if (!f.sansOuvrage) { const COUVERT = f.couvert ?? COUVERT0;
    // pont : au-dessus de l'eau ou remblai de plus de cinq mètres, prolongé jusqu'à des culées de trois mètres
    const pont = new Uint8Array(n); for (let i = 0; i < n; i++) if (saut[i] || (!gue[i] && (eau[i]! < 3 || y[i]! - nat[i]! > (f.remblai ?? 5)))) pont[i] = 1;
    for (const d of [1, -1]) for (let i = d > 0 ? 1 : n - 2, r = 0; i >= 0 && i < n; i += d) { if (pont[i] === 1) r = 0; else if (pont[i - d] && r < 60 && (y[i]! - nat[i]! > 2.6 || (r < 7 && eau[i]! < 14))) { pont[i] = 2; r++; } }
    // tunnel : couverture suffisante sur toute la largeur, au moins quarante mètres
    const tun = new Uint8Array(n); for (let i = 3; i < n - 3; i++) if (nat[i]! - y[i]! >= COUVERT) { let plein = true; for (const k of [-1, -0.5, 0.5, 1]) { const q = s[i]!, w = k * (f.half + 2.6); f.sol(q.x + q.tz * w, q.z - q.tx * w, o); if (o.y - y[i]! < COUVERT) { plein = false; break; } } if (plein) tun[i] = 1; }
    for (let i = 0; i < n; i++) if (tun[i]) { let j = i; while (j < n && tun[j]) j++; if (j - i < 20 || (f.ouvert && (f.ouvert(i, n) || f.ouvert(j - 1, n)) && j - i < 60)) tun.fill(0, i, j); else if (f.ouvert) for (let k = i; k < j; k++) if (f.ouvert(k, n)) tun[k] = 0; i = j; }
    for (let i = 0; i < n; i++) if (pont[i]) for (let k = Math.max(0, i - 9); k <= Math.min(n - 1, i + 9); k++) if (tun[k]) { pont[i] = 0; break; }
    // murs : là où le terrain fuit ou se dresse à dix mètres de la chaussée, un talus ordinaire dévorerait le versant
    if (f.rang === 'principale' || f.rang === 'desserte') for (const c of [0, 1]) { const a = new Uint8Array(n); for (let i = 6; i < n - 6; i += 2) { if (tun[i] || pont[i] || eau[i]! < 24 || Math.abs(nat[i]! - y[i]!) > 9) continue; const q = s[i]!, w = (f.half + 10) * (c ? -1 : 1); f.sol(q.x + q.tz * w, q.z - q.tx * w, o); if (Math.abs(o.y - y[i]!) > 6 && o.eau > 14) a[i] = a[i + 1] = 1; }
      for (let i = 1, v = 0; i < n; i++) if (a[i]) { if (i - v > 1 && i - v < 7 && a[v]) a.fill(1, v, i); v = i; } for (let i = 0; i < n; i++) if (a[i]) { let j = i; while (j < n && a[j]) j++; if (j - i < 14) a.fill(0, i, j); i = j; }
      for (let i = 0; i < n; i++) { let v = 0; for (let k = -7; k <= 7; k++) v += a[i + k] ?? 0; if (v) (s[i]!.mur ??= [0, 0])[c] = v / 15; } }
    for (let i = 14; i < n - 14; i++) if (tun[i] && tun[i - 14] && tun[i + 14]) { let v = true; for (let k = i - 14; k <= i + 14; k++) if (!tun[k]) { v = false; break; } if (v) s[i]!.prof = true; }
    for (let i = 0; i < n; i++) if (gue[i]) s[i]!.gue = true;
    for (let i = 0; i < n; i++) { if (tun[i]) s[i]!.tunnel = true; if (pont[i] && i > 4 && i < n - 5) s[i]!.pont = true; }
  }
  const bb: Route['bb'] = [1e12, 1e12, -1e12, -1e12]; for (const q of s) { bb[0] = Math.min(bb[0], q.x); bb[1] = Math.min(bb[1], q.z); bb[2] = Math.max(bb[2], q.x); bb[3] = Math.max(bb[3], q.z); }
  return { ok, route: { index: f.index, id: f.id, label: f.label, half: f.half, surface: f.surface, length: (n - 1) * PAS, samples: s, rang: f.rang, de: f.de, vers: f.vers, classe: f.classe ?? 0, bb } };
}
/** Mesures d'une route : pente la plus forte, rayon le plus petit (corde de 12 m), rapprochement avec elle-même. */
export function mesurer(r: Route) {
  const q = r.samples; let pente = 0, rayon = 1e9, boucle = 0;
  for (let i = 1; i < q.length; i++) { const dx = q[i]!.x - q[i - 1]!.x, dz = q[i]!.z - q[i - 1]!.z, l = Math.sqrt(dx * dx + dz * dz); if (l > 0.5) pente = Math.max(pente, Math.abs(q[i]!.y - q[i - 1]!.y) / l); }
  for (let i = 6; i < q.length - 6; i += 2) rayon = Math.min(rayon, rayonEn([q[i - 6]!.x, q[i - 6]!.z], [q[i]!.x, q[i]!.z], [q[i + 6]!.x, q[i + 6]!.z]));
  for (let i = 0; i < q.length; i += 6) for (let k = i + 48; k < q.length; k += 6) { const dx = q[i]!.x - q[k]!.x, dz = q[i]!.z - q[k]!.z, d = dx * dx + dz * dz; if (d < 196) boucle++; else k += Math.max(0, Math.floor((Math.sqrt(d) - 30) / 12) * 6); }
  return { pente, rayon, boucle };
}
