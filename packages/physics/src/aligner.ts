/**
 * Pose alignée : du point visé à une place accrochée au voisin le plus logique. Calcul pur, dans un plan (x, z), sans moteur physique ni affichage.
 * Le repère est celui du véhicule à bord, celui du monde dehors. `yaw` tourne autour de la verticale, l'avant d'un objet est vers +z.
 */
import type { Vec3 } from '@roader/content';

export interface Boite { id: string; x: number; z: number; yaw: number; hx: number; hz: number; y0: number; y1: number }
/** Paroi verticale : un de ses points et sa normale, tournée vers la place libre. */
export interface Paroi { id: string; x: number; z: number; nx: number; nz: number }
export type Repere = [Vec3, Vec3];
export interface Accroche { x: number; z: number; yaw: number; /** ce qui tient l'objet : à redonner à l'image suivante pour ne pas trembler */ cle: string; reperes: Repere[] }
export interface Demande {
  x: number; z: number; y: number; /** demi-largeur, hauteur, demi-profondeur */ demi: readonly [number, number, number];
  /** lacet voulu quand rien ne le dicte */ base: number; /** quarts de tour choisis par le joueur */ tour: number; /** petit angle ajouté à la main : l'objet reste collé, par son coin */ ecart?: number | undefined;
  voisins: readonly Boite[]; parois: readonly Paroi[]; /** meuble qui porte l'objet */ support?: Boite | undefined; /** `cle` de l'image précédente */ avant?: string | undefined;
}
/** À moins de `PRISE` l'objet s'accroche, au-delà de `LACHE` il se libère : entre les deux, il garde ce qu'il a. */
export const PRISE = 0.12, LACHE = 0.155;
const Q = Math.PI / 2, EPS = 1e-4, tourner = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Écart à la normale du quart de tour le plus proche : nul quand deux objets sont d'équerre. */
const equerre = (a: number, b: number) => { const d = (a - b) / Q; return Math.abs(d - Math.round(d)) * Q; };
const axes = (yaw: number) => { const c = Math.cos(yaw), s = Math.sin(yaw); return { ux: c, uz: -s, vx: s, vz: c }; };
/** Deux boîtes tournées se mordent-elles de plus de `jeu` ? */
export function mord(a: Pick<Boite, 'x' | 'z' | 'yaw' | 'hx' | 'hz'>, b: Pick<Boite, 'x' | 'z' | 'yaw' | 'hx' | 'hz'>, jeu: number): boolean {
  const dx = b.x - a.x, dz = b.z - a.z, A = axes(a.yaw), B = axes(b.yaw);
  for (const [x, z] of [[A.ux, A.uz], [A.vx, A.vz], [B.ux, B.uz], [B.vx, B.vz]] as const) {
    const ra = a.hx * Math.abs(A.ux * x + A.uz * z) + a.hz * Math.abs(A.vx * x + A.vz * z), rb = b.hx * Math.abs(B.ux * x + B.uz * z) + b.hz * Math.abs(B.vx * x + B.vz * z);
    if (Math.abs(dx * x + dz * z) > ra + rb - jeu) return false;
  }
  return true;
}
/** Cote possible sur un axe. `a`, `b` : ce que couvre le trait de repère sur l'autre axe ; `t` : où il passe sur celui-ci. */
interface Cote { v: number; k: string; t: number; a: number; b: number; /** bord franc, plus fort qu'un centrage */ franc: boolean }
/** La cote la plus proche, avec un avantage à celle qu'on tenait déjà. */
function choisir(v: number, l: readonly Cote[], tenue: string | undefined): Cote | null {
  let b: Cote | null = null, d = Infinity; for (const c of l) { const tient = c.k === tenue, e = Math.abs(c.v - v); if (e > (tient ? LACHE : PRISE)) continue; const s = e - (tient ? LACHE - PRISE + 0.02 : 0) + (c.franc ? 0 : 0.02); if (s < d) { d = s; b = c; } } return b;
}

/** Places accrochées, de la plus logique à la moins logique. L'appelant garde la première que ses règles acceptent. */
export function accroches(d: Demande): Accroche[] {
  const e0 = d.ecart ?? 0, ce = Math.abs(Math.cos(e0)), se = Math.abs(Math.sin(e0)), haut = d.demi[1], /* place prise une fois penché */ hx = d.demi[0] * ce + d.demi[2] * se, hz = d.demi[2] * ce + d.demi[0] * se, out: (Accroche & { s: number })[] = [], avant = d.avant?.split('/') ?? [], y0 = d.y + 0.012;
  const pousser = (R: ReturnType<typeof axes>, ox: number, oz: number, u: number, v: number, yaw: number, cle: string, s: number, traits: [number, number, number, number, number][]) => {
    const w = (a: number, b: number, y: number): Vec3 => [ox + R.ux * a + R.vx * b, y, oz + R.uz * a + R.vz * b], reperes: Repere[] = []; for (const [a0, b0, a1, b1, y] of traits) { reperes.push([w(a0, b0, y0), w(a1, b1, y0)]); if (y > y0 + 0.05) reperes.push([w(a0, b0, y), w(a1, b1, y)]); }
    out.push({ x: ox + R.ux * u + R.vx * v, z: oz + R.uz * u + R.vz * v, yaw: tourner(yaw + e0), cle, reperes, s });
  };
  /** Cotes offertes sur l'axe demandé (`k` 0 : u, 1 : v) par les autres objets d'équerre et par les parois, dans le repère `R` d'origine (ox, oz). */
  const cotes = (R: ReturnType<typeof axes>, phi: number, ox: number, oz: number, k: 0 | 1, e: number, autre: number, eAutre: number, sauf: string, portee: number): Cote[] => {
    const l: Cote[] = [];
    for (const q of d.voisins) { if (q.id === sauf || equerre(q.yaw, phi) > 0.01) continue; const dx = q.x - ox, dz = q.z - oz, pair = Math.round((q.yaw - phi) / Q) % 2 === 0, qu = dx * R.ux + dz * R.uz, qv = dx * R.vx + dz * R.vz, hu = pair ? q.hx : q.hz, hv = pair ? q.hz : q.hx, [c, h, o, ho] = k ? [qv, hv, qu, hu] : [qu, hu, qv, hv];
      const ecart = Math.abs(o - autre) - ho - eAutre; if (ecart > portee) continue; const a = Math.min(o - ho, autre - eAutre), b = Math.max(o + ho, autre + eAutre);
      if (ecart < -0.02) for (const s of [-1, 1]) l.push({ v: c + s * (h + e), k: `c${s}:${q.id}`, t: c + s * h, a, b, franc: true });
      else { for (const s of [-1, 1]) l.push({ v: c + s * (h - e), k: `b${s}:${q.id}`, t: c + s * h, a, b, franc: true }); l.push({ v: c, k: `m:${q.id}`, t: c, a, b, franc: false }); } }
    for (const p of d.parois) { const n = k ? p.nx * R.vx + p.nz * R.vz : p.nx * R.ux + p.nz * R.uz; if (Math.abs(n) < 0.9995) continue; const s = Math.sign(n), t = (p.x - ox) * (k ? R.vx : R.ux) + (p.z - oz) * (k ? R.vz : R.uz); l.push({ v: t + s * e, k: `p:${p.id}`, t, a: autre - eAutre, b: autre + eAutre, franc: true }); }
    return l;
  };
  const dessus = d.y + haut;

  if (d.support) { // posé ou empilé : bords et milieu du plateau, puis ses voisins sur le même plateau
    const S = d.support, yaw = S.yaw + Math.round((d.base - S.yaw) / Q + d.tour) * Q, R = axes(S.yaw), pair = Math.round((yaw - S.yaw) / Q) % 2 === 0, a = pair ? hx : hz, b = pair ? hz : hx, dx = d.x - S.x, dz = d.z - S.z, mu = Math.max(0, S.hx - a), mv = Math.max(0, S.hz - b);
    const u0 = Math.max(-mu, Math.min(mu, dx * R.ux + dz * R.uz)), v0 = Math.max(-mv, Math.min(mv, dx * R.vx + dz * R.vz));
    // sur un petit plateau, bords et milieu se touchent : l'accroche se resserre pour les laisser tous accessibles
    const bords = (m: number, h: number, o: number): Cote[] => (m < EPS ? [{ v: 0, k: 's0', t: 0, a: -o, b: o, franc: true }] : [{ v: -m, k: 's-', t: -h, a: -o, b: o, franc: true }, { v: m, k: 's+', t: h, a: -o, b: o, franc: true }, { v: 0, k: 's0', t: 0, a: -o, b: o, franc: false }]);
    const V = choisir(v0, [...bords(mv, S.hz, S.hx), ...cotes(R, S.yaw, S.x, S.z, 1, b, u0, a, S.id, 0.4).filter((c) => Math.abs(c.v) <= mv + EPS && !c.k.startsWith('p:'))], avant[2]), v = V?.v ?? v0;
    const U = choisir(u0, [...bords(mu, S.hx, S.hz), ...cotes(R, S.yaw, S.x, S.z, 0, a, v, b, S.id, 0.4).filter((c) => Math.abs(c.v) <= mu + EPS && !c.k.startsWith('p:'))], avant[1]), u = U?.v ?? u0;
    const t: [number, number, number, number, number][] = []; if (U) t.push([U.t, U.a, U.t, U.b, 0]); if (V) t.push([V.a, V.t, V.b, V.t, 0]);
    pousser(R, S.x, S.z, u, v, yaw, `s:${S.id}/${U?.k ?? ''}/${V?.k ?? ''}`, 0, t); if (V || U) pousser(R, S.x, S.z, u0, v0, yaw, `s:${S.id}//`, 1, []); return out;
  }

  for (const N of d.voisins) { // contre un voisin : bord à bord, à son angle
    if (Math.hypot(N.x - d.x, N.z - d.z) > Math.hypot(N.hx, N.hz) + Math.hypot(hx, hz) + LACHE) continue;
    const yaw = N.yaw + d.tour * Q, R = axes(N.yaw), pair = d.tour % 2 === 0, a = pair ? hx : hz, b = pair ? hz : hx, dx = d.x - N.x, dz = d.z - N.z, u0 = dx * R.ux + dz * R.uz, v0 = dx * R.vx + dz * R.vz;
    for (const [cote, k, s] of [['d', 0, 1], ['g', 0, -1], ['f', 1, 1], ['r', 1, -1]] as const) {
      const [p0, q0, hp, hq, ep, eq] = k ? [v0, u0, N.hz, N.hx, b, a] : [u0, v0, N.hx, N.hz, a, b], cle = `${cote}:${N.id}`, tenu = avant[0] === cle, p = s * (hp + ep), vide = s * p0 - hp - ep; if (vide > (tenu ? LACHE : PRISE)) continue; const recul = Math.abs(p - p0); if (recul > ep + hp + 0.05 || Math.abs(q0) > hq + eq + (tenu ? LACHE : PRISE)) continue;
      // le long du voisin : ses bords, son milieu, puis tout autre objet ou mur d'équerre
      const l: Cote[] = [{ v: hq - eq, k: 'n+', t: hq, a: 0, b: 0, franc: true }, { v: eq - hq, k: 'n-', t: -hq, a: 0, b: 0, franc: true }, { v: 0, k: 'n0', t: 0, a: 0, b: 0, franc: false }].map((c) => ({ ...c, a: Math.min(-hp, p - ep), b: Math.max(hp, p + ep) }));
      const Z = choisir(q0, [...l, ...cotes(R, N.yaw, N.x, N.z, k ? 0 : 1, eq, p, ep, N.id, 0.05)], tenu ? avant[1] : undefined), lim = hq + eq - 0.03, q = Z?.v ?? Math.max(-lim, Math.min(lim, q0));
      const f = s * hp, m0 = Math.max(-hq, q - eq), m1 = Math.min(hq, q + eq), y = Math.min(N.y1, dessus), t: [number, number, number, number, number][] = [k ? [m0, f, m1, f, y] : [f, m0, f, m1, y]];
      if (Z) for (const c of l.some((c) => Math.abs(c.v - q) < EPS) ? l.filter((c) => Math.abs(c.v - q) < EPS) : [Z]) t.push(k ? [c.t, c.a, c.t, c.b, y] : [c.a, c.t, c.b, c.t, y]);
      pousser(R, N.x, N.z, k ? q : p, k ? p : q, yaw, `${cle}/${Z?.k ?? ''}`, recul + Math.abs(q - q0) * 0.6 - (tenu ? 0.05 : 0) - (Z ? 0.06 : 0), t);
    }
  }
  for (const P of d.parois) { // dos au mur, et dans l'angle
    const phi = Math.atan2(P.nx, P.nz), yaw = phi + d.tour * Q, R = axes(phi), pair = d.tour % 2 === 0, a = pair ? hx : hz, b = pair ? hz : hx, cle = `w:${P.id}`, tenu = avant[0] === cle, v0 = (d.x - P.x) * R.vx + (d.z - P.z) * R.vz, u0 = (d.x - P.x) * R.ux + (d.z - P.z) * R.uz; if (v0 - b > (tenu ? LACHE : PRISE) || v0 < -0.6) continue;
    const Z = choisir(u0, cotes(R, phi, P.x, P.z, 0, a, b, b, '', 0.05), tenu ? avant[1] : undefined), u = Z?.v ?? u0, t: [number, number, number, number, number][] = [[u - a, 0, u + a, 0, dessus]]; if (Z) t.push([Z.t, 0, Z.t, 2 * b, dessus]);
    pousser(R, P.x, P.z, u, b, yaw, `${cle}/${Z?.k ?? ''}`, Math.abs(b - v0) + Math.abs(u - u0) * 0.6 + 0.02 - (tenu ? 0.05 : 0) - (Z ? 0.06 : 0), t);
  }
  return out.sort((a, b) => a.s - b.s);
}

/** Objet mural : le long de sa paroi (`s`) et en hauteur (`y`). Les autres objets de la même paroi, et ce qui se trouve dessous, donnent les alignements. */
export interface Mural { id: string; s: number; e: number; y0: number; y1: number; /** meuble au sol : seulement ses bords, à l'aplomb */ sol?: boolean }
export interface AccrocheMurale { s: number; y: number; cle: string; /** en (s, y) */ traits: [number, number, number, number][] }
export function accrochesMurales(d: { s: number; y: number; e: number; h: number; voisins: readonly Mural[]; s0: number; s1: number; avant?: string | undefined }): AccrocheMurale[] {
  const avant = d.avant?.split('/') ?? [], murs = d.voisins.filter((q) => !q.sol && Math.abs(q.s - d.s) < q.e + d.e + 1.2), Y = choisir(d.y, murs.flatMap((q): Cote[] => [{ v: q.y0, k: `b:${q.id}`, t: q.y0, a: q.s - q.e, b: q.s + q.e, franc: true }, { v: q.y1 - d.h, k: `h:${q.id}`, t: q.y1, a: q.s - q.e, b: q.s + q.e, franc: true }, { v: (q.y0 + q.y1 - d.h) / 2, k: `m:${q.id}`, t: (q.y0 + q.y1) / 2, a: q.s - q.e, b: q.s + q.e, franc: false }]), avant[1]);
  const out: (AccrocheMurale & { r: number })[] = [];
  for (const [y, K] of Y ? [[Y.v, Y], [d.y, null]] as const : [[d.y, null]] as const) {
    const l: Cote[] = [{ v: d.s0 + d.e, k: 'p0', t: d.s0, a: y, b: y + d.h, franc: true }, { v: d.s1 - d.e, k: 'p1', t: d.s1, a: y, b: y + d.h, franc: true }]; let force: Cote[] = [];
    for (const q of d.voisins) { const a = Math.min(q.y0, y), b = Math.max(q.y1, y + d.h), meme = !q.sol && q.y0 < y + d.h - 0.01 && q.y1 > y + 0.01;
      if (meme) { const c = [-1, 1].map((s): Cote => ({ v: q.s + s * (q.e + d.e), k: `c${s}:${q.id}`, t: q.s + s * q.e, a, b, franc: true })); l.push(...c); if (Math.abs(q.s - d.s) < q.e + d.e - 0.005) force.push(...c); }
      else l.push({ v: q.s - q.e + d.e, k: `g:${q.id}`, t: q.s - q.e, a, b, franc: true }, { v: q.s + q.e - d.e, k: `d:${q.id}`, t: q.s + q.e, a, b, franc: true }, { v: q.s, k: `m:${q.id}`, t: q.s, a, b, franc: false }); }
    const S = choisir(d.s, l, avant[0]), lim = (s: number) => (d.s1 - d.s0 > d.e * 2 ? Math.max(d.s0 + d.e, Math.min(d.s1 - d.e, s)) : (d.s0 + d.s1) / 2), pose = (c: Cote | null, r: number) => { const s = lim(c?.v ?? d.s), t: [number, number, number, number][] = []; if (c) t.push([c.t, c.a, c.t, c.b]); if (K) t.push([Math.min(K.a, s - d.e), K.t, Math.max(K.b, s + d.e), K.t]); out.push({ s, y, cle: `${c?.k ?? ''}/${K?.k ?? ''}`, traits: t, r }); };
    force = force.sort((a, b) => Math.abs(a.v - d.s) - Math.abs(b.v - d.s)); if (force.length) for (const c of force) pose(c, Math.abs(c.v - d.s) + (K ? 0 : 0.1) - (c.k === avant[0] ? 0.05 : 0)); else { pose(S, S ? K ? 0 : 0.1 : K ? 0.01 : 0.11); if (S) pose(null, 0.3); }
  }
  return out.sort((a, b) => a.r - b.r);
}
