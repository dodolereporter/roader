/**
 * Jardin d'une maison : clôture sur rue avec portillon dans l'axe de la porte, côtés, fond, allée, potager, abri.
 * Le générateur dit seulement où l'on a le droit d'aller (`permis`) ; la parcelle grandit jusqu'à la première gêne. Repère : +z vers le fond, façade à z = -d/2.
 */
import { atan2D, fiche, PI, recouvre, sinCos, teinte, versMonde } from './outils.ts';
import { rng } from '../noise.ts';
import { familleDe, type Famille } from './maison.ts';
import type { Cadre, Objet, Plan, Rect, Teinte, Terrain } from './types.ts';

type Cloture = 'cloture_lattes' | 'cloture_lisses' | 'cloture_grillage' | 'muret_moellons' | 'muret_enduit' | 'haie_a' | 'haie_b';
const HAUT: Record<Cloture, [number, number]> = { cloture_lattes: [1.08, 0.1], cloture_lisses: [1.2, 0.14], cloture_grillage: [1.3, 0.08], muret_moellons: [0.88, 0.4], muret_enduit: [1.2, 0.3], haie_a: [1.55, 0.7], haie_b: [0.95, 0.6] };
/** [sur rue, entre voisins], du plus courant au plus rare. */
const GENRES: Record<Famille, [Cloture[], Cloture[]]> = {
  montagne: [['cloture_lisses', 'muret_moellons', 'cloture_lattes'], ['cloture_lisses', 'muret_moellons']], lac: [['cloture_lattes', 'muret_enduit', 'haie_b', 'cloture_grillage'], ['haie_a', 'cloture_grillage', 'cloture_lattes']],
  mediterranee: [['muret_moellons', 'muret_enduit'], ['muret_moellons', 'cloture_grillage', 'haie_a']], plaine: [['muret_enduit', 'cloture_lattes', 'haie_b', 'cloture_grillage'], ['haie_a', 'cloture_grillage', 'cloture_lisses']],
  desert: [['muret_enduit', 'muret_moellons'], ['muret_moellons', 'cloture_lisses']], littoral: [['cloture_lattes', 'muret_moellons', 'haie_b'], ['cloture_lattes', 'haie_a', 'muret_moellons']], nord: [['cloture_lattes', 'cloture_lisses'], ['cloture_lisses', 'cloture_lattes']],
};
const BOIS = ['#e8e4d8', '#8a6a48', '#a9a294', '#5f7f7a', '#c9b48e', '#6b4c33'], VERTS = ['#5b7a36', '#6f8c42', '#4c6c38', '#7a8a48'];

export interface DemandeJardin { id: string; x: number; z: number; yaw: number; w: number; d: number; biome: string; graine: number; mitoyen: { gauche: boolean; droite: boolean }; /** abscisse de la porte d'entrée, repère de la maison */ porte: number; /** emprise réelle, annexes comprises, repère de la maison */ bati: { x0: number; z0: number; x1: number; z1: number }; /** de la façade au bord de la voie publique */ recul: number; /** [sur rue, entre voisins], imposées */ clotures?: readonly [Cloture, Cloture] }
/** Une bande de terrain est-elle libre de tout bâtiment, voie et eau ? */
export type Permis = (r: Rect) => boolean;

export function planJardin(q: DemandeJardin, t: Terrain, permis: Permis, voisins: readonly Rect[]): { plan: Plan; parcelle: Rect } | null {
  const r = rng(q.graine), [s, c] = sinCos(q.yaw), F = familleDe(q.biome, false), C: Cadre = { x: q.x, y: 0, z: q.z, fx: s, fz: c, yaw: q.yaw }, M = (x: number, z: number) => versMonde(C, x, z), sol = (x: number, z: number) => { const [a, b] = M(x, z); return t.sol(a, b); };
  const rect = (x0: number, z0: number, x1: number, z1: number): Rect => { const [x, z] = M((x0 + x1) / 2, (z0 + z1) / 2); return { x, z, yaw: q.yaw, w: x1 - x0, d: z1 - z0 }; };
  const doux = (x0: number, z0: number, x1: number, z1: number) => { for (const x of [x0, x1]) for (const z of [z0, (z0 + z1) / 2, z1]) { if (Math.abs(sol(x + 0.6, z) - sol(x - 0.6, z)) > 0.36 || Math.abs(sol(x, z + 0.6) - sol(x, z - 0.6)) > 0.36) return false; } return true; };
  const ok = (x0: number, z0: number, x1: number, z1: number) => { const e = rect(x0, z0, x1, z1); return doux(x0, z0, x1, z1) && permis(e) && voisins.every((v) => recouvre({ ...e, w: Math.max(0.1, e.w - 0.1), d: Math.max(0.1, e.d - 0.1) }, v) <= 0); };
  // La parcelle : jardin de devant s'il y a la place, puis chaque côté, puis le fond, mètre par mètre
  const G = q.bati, hw = q.w / 2, fac = -q.d / 2, devant = q.recul >= 2.4 && ok(-hw, fac - Math.min(q.recul, 7), hw, fac - 0.5) ? Math.min(q.recul, 7) : 0, z0 = fac - devant, zf = Math.max(q.d / 2, G.z1);
  const zl = devant ? z0 : fac + 0.4; let g = 0, dr = 0; const vg = 3 + r() * 5, vd = 3 + r() * 5, vf = 6 + r() * 8;
  const gx = Math.min(-hw, G.x0), dx = Math.max(hw, G.x1); // une aile qui déborde repousse le côté
  if (!q.mitoyen.gauche) while (g < vg + (-hw - gx) && ok(-hw - g - 1.5, zl, -hw - g - 0.05, zf + 0.5)) g++; if (!q.mitoyen.droite) while (dr < vd + (dx - hw) && ok(hw + dr + 0.05, zl, hw + dr + 1.5, zf + 0.5)) dr++;
  if (-hw - g > gx - 0.9) g = 0; if (hw + dr < dx + 0.9) dr = 0; if ((gx < -hw - 0.05 && !g) || (dx > hw + 0.05 && !dr)) return null;
  const x0 = -hw - g + 0.3 * +!g, x1 = hw + dr - 0.3 * +!dr; let f = 0; while (f < vf && ok(x0, zf + f + 0.6, x1, zf + f + 2.1)) f++; if (f < 3) f = 0; if (!f && !devant && g < 2 && dr < 2) return null;
  const zb = f ? zf + 0.6 + f : q.d / 2 - 0.4;

  const O: Objet[] = [], P: Plan = { id: q.id, genre: 'jardin', graine: q.graine, cadre: C, emprise: { x0, z0: zl, x1, z1: zb }, objets: O, corps: [], epaves: [], solides: [], voies: [], sols: [], portes: [], lampes: [], enseignes: [], places: [], terrassement: null };
  const [rue, cote] = GENRES[F], sur0 = rue[Math.floor(r() * r() * rue.length)]!, entre0 = cote[Math.floor(r() * cote.length)]!, [sur, entre] = q.clotures ?? [sur0, entre0], bois: Teinte = teinte(F === 'littoral' && r() < 0.6 ? '#e8e4d8' : BOIS[Math.floor(r() * BOIS.length)]!), vert = teinte(VERTS[Math.floor(r() * VERTS.length)]!), us = 0.2 + r() * 0.5;
  const couleur = (m: string): Teinte | undefined => (m.startsWith('haie') ? vert : m === 'cloture_grillage' || m === 'muret_moellons' ? undefined : m === 'muret_enduit' ? teinte(F === 'desert' ? '#d8ab7c' : '#e2d6bd') : bois);
  const poser = (modele: string, x: number, z: number, a: number, o: Partial<Objet> = {}) => { const [X, Z] = M(x, z), e: Objet = { modele, x: X, y: sol(x, z), z: Z, yaw: q.yaw + a, usure: us, ...o }, k = couleur(modele); if (k && /^(cloture|haie|muret|portillon_bois|portail)/.test(modele)) e.teinte = k; O.push(e); return e; };
  const mur = (xa: number, za: number, xb: number, zb_: number, y: number, h: number, ep: number) => { const L = Math.sqrt((xb - xa) * (xb - xa) + (zb_ - za) * (zb_ - za)), [X, Z] = M((xa + xb) / 2, (za + zb_) / 2), long = Math.abs(xb - xa) > Math.abs(zb_ - za); P.solides.push({ x: X, y: y + h / 2 - 0.2, z: Z, hx: long ? L / 2 : ep / 2, hy: h / 2 + 0.2, hz: long ? ep / 2 : L / 2, yaw: q.yaw, genre: 'cloture' }); };
  const pris = (x: number, z: number) => { const [X, Z] = M(x, z); return voisins.some((v) => { const [vs, vc] = sinCos(v.yaw), a = X - v.x, b = Z - v.z; return Math.abs(a * vc - b * vs) < v.w / 2 + 0.05 && Math.abs(a * vs + b * vc) < v.d / 2 + 0.05; }); };
  /** Suite de travées de (xa, za) à (xb, zb) ; `ext` : direction du dehors, où un voisin a peut-être déjà clos. */
  const suite = (m: Cloture, xa: number, za: number, xb: number, zc: number, ex: number, ez: number) => {
    const L = Math.sqrt((xb - xa) * (xb - xa) + (zc - za) * (zc - za)); if (L < 0.5) return; const n = Math.max(1, Math.round(L / 2.4)), l = L / n, ux = (xb - xa) / L, uz = (zc - za) / L, [h, ep] = HAUT[m]; let a0 = -1, lo = 0, hi = 0;
    const clore = (k: number) => { if (a0 < 0) return; mur(xa + ux * l * a0, za + uz * l * a0, xa + ux * l * k, za + uz * l * k, lo, hi - lo + h, ep); a0 = -1; };
    for (let k = 0; k < n; k++) { const pa = xa + ux * l * k, qa = za + uz * l * k, pb = pa + ux * l, qb = qa + uz * l, mx = (pa + pb) / 2, mz = (qa + qb) / 2; if (pris(mx + ex * 0.7, mz + ez * 0.7)) { clore(k); continue; } const ya = sol(pa, qa), yb = sol(pb, qb), e = poser(m, mx, mz, 0, { ech: [l / 2.4, 1, 1] });
      // l'axe x du modèle suit la travée, de xa vers xb ; le dehors est du côté +z du modèle
      e.yaw = q.yaw + atan2D(-uz, ux); e.y = (ya + yb) / 2; e.roulis = atan2D(yb - ya, l); if (Math.abs(e.roulis) < 0.004) delete e.roulis;
      const y0 = Math.min(ya, yb), y1 = Math.max(ya, yb); if (a0 >= 0 && Math.max(hi, y1) - Math.min(lo, y0) > 0.3) clore(k); if (a0 < 0) { a0 = k; lo = y0; hi = y1; } else { lo = Math.min(lo, y0); hi = Math.max(hi, y1); } }
    clore(n);
  };
  const passage = (modele: string, x: number, z: number, larg: number) => { const e = poser(modele, x, z, PI, { usure: us }); const [X, Z] = [e.x, e.z]; P.portes.push({ x: X, y: e.y, z: Z, fx: -s, fz: -c, w: larg - 0.3, h: 2.1 }); const p = larg / 2 + 0.12; for (const k of [-1, 1]) mur(x + k * p - 0.12, z, x + k * p + 0.12, z, e.y, 1.4, 0.24); return e; };
  const pierre = sur.startsWith('muret'), portillon = pierre && F !== 'montagne' ? 'portillon_fer' : 'portillon_bois', lp = portillon === 'portillon_fer' ? 0.87 : 0.68;
  // Sur rue. Les travées vont de droite à gauche pour que leur dehors regarde la voie.
  const large = Math.max(g, dr) >= 4 && (devant > 0 || f > 0) && r() < 0.55, cx = dr >= g ? (hw + x1) / 2 + 0.1 : (x0 - hw) / 2 - 0.1;
  if (devant) {
    const trous: [number, number, string][] = [[Math.max(x0 + 1, Math.min(x1 - 1, q.porte)), lp, portillon]]; if (large && Math.abs(cx - trous[0]![0]) > 3.2) trous.push([cx, 1.96, 'portail_large']); trous.sort((a, b) => b[0] - a[0]);
    let x = x1; for (const [p, l, m] of trous) { suite(sur, x, zl, p + l, zl, 0, -1); passage(m, p, zl, l * 2 - (m === 'portail_large' ? 0.76 : m === 'portillon_fer' ? 0.6 : 0.24)); x = p - l; } suite(sur, x, zl, x0, zl, 0, -1);
    const px = trous.find((e) => e[2] === portillon)![0]; for (let z = zl + 1.3; z < fac - 1.5; z += 2.4) poser('dalles_allee', px + (q.porte - px) * (z - zl) / devant, z + 0.05, 0); const lb = px + (px + lp + 1 < x1 ? lp + 0.55 : -lp - 0.55); poser('boite_lettres_j', lb, zl + 0.42, PI, { teinte: teinte(['#a83f33', '#3f5f7a', '#4a5a48', '#c9a23a'][Math.floor(r() * 4)]!) });
  } else for (const [a, b, e] of [[-hw - 0.06, x0, g], [x1, hw + 0.06, dr]] as const) if (e) { // entre la maison et la limite : passage vers le jardin
    if (e >= 4.4 && large && Math.abs((a + b) / 2 - cx) < 2) { const p = (a + b) / 2; suite(sur, a, zl, p + 1.96, zl, 0, -1); passage('portail_large', p, zl, 3.16); suite(sur, p - 1.96, zl, b, zl, 0, -1); }
    else if (Math.abs(a - b) > 2.2) { const p = (a + b) / 2; suite(sur, a, zl, p + lp, zl, 0, -1); passage(portillon, p, zl, 1.1); suite(sur, p - lp, zl, b, zl, 0, -1); } else suite(sur, a, zl, b, zl, 0, -1);
  }
  // Côtés et fond ; sans jardin sur un flanc, la clôture repart de l'angle de la maison
  if (g) suite(entre, x0, zl, x0, zb, -1, 0); else { if (devant) suite(entre, x0, zl, x0, fac - 0.1, -1, 0); if (f) suite(entre, x0, q.d / 2 + 0.1, x0, zb, -1, 0); }
  if (dr) suite(entre, x1, zb, x1, zl, 1, 0); else { if (devant) suite(entre, x1, fac - 0.1, x1, zl, 1, 0); if (f) suite(entre, x1, zb, x1, q.d / 2 + 0.1, 1, 0); }
  if (f) suite(entre, x0, zb, x1, zb, 0, 1); else { if (g) suite(entre, x0, zb, -hw - 0.06, zb, 0, 1); if (dr) suite(entre, hw + 0.06, zb, x1, zb, 0, 1); }
  // Le fond : abri dans un angle, potager au soleil, bûcher, compost, puits. Rien à moins de 1,2 m de la clôture ni de 2,1 m des murs.
  if (f) { const occ: { x: number; z: number; w: number; d: number }[] = [], essai = (m: string, a: number, cotes: readonly number[], fond: readonly number[], teint?: Teinte) => { const b = fiche(m)?.b; if (!b) return; const tr = Math.abs(sinCos(a)[0]) > 0.5, w = tr ? b[5]! - b[2]! : b[3]! - b[0]!, d = tr ? b[3]! - b[0]! : b[5]! - b[2]!; for (const v of fond) for (const u of cotes) { const x = u < 0 ? x0 + 0.75 + w / 2 : u > 0 ? x1 - 0.75 - w / 2 : (x0 + x1) / 2, z = zb - 0.75 - d / 2 - v; if (z - d / 2 < zf + 2.1 || x - w / 2 < x0 + 0.5 || x + w / 2 > x1 - 0.5) continue; if (occ.some((e) => Math.abs(e.x - x) < (e.w + w) / 2 + 0.7 && Math.abs(e.z - z) < (e.d + d) / 2 + 0.7)) continue; const ys = [sol(x - w / 2, z - d / 2), sol(x + w / 2, z - d / 2), sol(x - w / 2, z + d / 2), sol(x + w / 2, z + d / 2)]; if (Math.max(...ys) - Math.min(...ys) > 0.42) continue;
        const e = poser(m, x, z, a, teint ? { teinte: teint } : {}); e.y = m.startsWith('potager_a') ? ys.reduce((p, h) => p + h, 0) / 4 : Math.min(...ys) + (Math.max(...ys) - Math.min(...ys)) * 0.4; if (m === 'potager_a') { const gz = (ys[2]! + ys[3]! - ys[0]! - ys[1]!) / 2 / d, gx_ = (ys[1]! + ys[3]! - ys[0]! - ys[2]!) / 2 / w; e.tangage = atan2D(-gz, 1); e.roulis = atan2D(gx_, 1); } else { const [X, Z] = [e.x, e.z], h = m === 'potager_b' ? 0.35 : b[4]!; P.solides.push({ x: X, y: e.y + h / 2, z: Z, hx: (b[3]! - b[0]!) / 2, hy: h / 2, hz: (b[5]! - b[2]!) / 2, yaw: e.yaw, genre: 'objet' }); } occ.push({ x, z, w, d }); return; } };
    const k = r() < 0.5 ? -1 : 1, bt = teinte(['#8a7358', '#6f5a43', '#5f6f63', '#9a8f7c'][Math.floor(r() * 4)]!), v = r(), sec = F === 'desert' || F === 'nord';
    essai(v < 0.55 ? 'abri_jardin' : v < 0.75 && !sec ? 'serre_jardin' : 'tas_buches', PI, [k, -k], [0], v < 0.75 ? bt : undefined); if (!sec || r() < 0.3) essai(r() < 0.6 ? 'potager_a' : 'potager_b', 0, [-k, 0, k], [0, 1.5, 3.5]); if (r() < 0.45) essai('composteur', 0, [-k, k, 0], [0, 3, 5], bt); if (r() < 0.2) essai('puits', 0, [0, -k], [2, 0]); if (v < 0.55 && r() < 0.5) essai('tas_buches', PI, [k, 0, -k], [3, 0]); }
  return { plan: P, parcelle: rect(x0, zl, x1, zb) };
}
