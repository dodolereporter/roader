/**
 * Où l'on trouve quelque chose : contre un mur, au pied d'un tas, sous un auvent, jamais sur un passage. Seules les places sont décidées
 * ici, avec l'habillage ; ce qu'elles donnent vient de content/butin.ts, et le serveur vérifie encore que la place est libre.
 */
import { boitesDe, type LieuButin, type SerrureButin } from '@roader/content';
import type { MondeGen } from './gen/monde.ts';
import { sinCos } from './gen/maths.ts';
import { croise, emprise, enMonde, surPassage, surVoie, type HabillageLieu, type Lieu3, type Manoeuvre, type Rect, type RoleLieu } from './habillage.ts';
import { habillageDe } from './habillage.monde.ts';
import { rng } from './noise.ts';
import type { SpotButin } from '@roader/content';

/** Place telle que l'habillage la décrit : `p` au pied du dos, (fx, fz) vers l'avant. */
export interface PlaceButin { genre: 'sol' | 'mur' | 'boite'; x: number; y: number; z: number; fx: number; fz: number; dim: [number, number, number]; lieu: LieuButin; boite?: string; serrure?: SerrureButin; cle?: true }
const VERS: Record<RoleLieu, LieuButin> = { quai: 'quai', port: 'quai', garage: 'garage', hangar: 'hangar', rue: 'bourg', aire: 'aire', motel: 'motel', belvedere: 'hauteurs', poste: 'poste', pension: 'bourg', plage: 'plage', oasis: 'oasis', cabane: 'hauteurs', col: 'hauteurs', phare: 'phare', campagne: 'campagne' };
/** Combien par lieu : au sol, au mur, à ouvrir (nombres moyens). */
const DOSE: Partial<Record<RoleLieu, [number, number, number]>> = { garage: [3.4, 1, 2.2], hangar: [4, 1.2, 2.2], quai: [3, 1, 2], port: [3.2, 1, 2], motel: [3, 1.4, 1.6], aire: [2.6, 0.6, 1.8], plage: [2.8, 0, 1.8], campagne: [0.7, 0, 0.4], rue: [1.1, 0.9, 0.4], pension: [2.2, 1.2, 1] }, AUTRE: [number, number, number] = [2.4, 0.8, 1.5];
/** Tailles de place : la plupart petites, de loin en loin de quoi laisser un lit, un établi ou un kayak. */
const TAILLES: [number, [number, number, number]][] = [[0.3, [0.7, 1.3, 0.6]], [0.34, [0.9, 3.4, 0.7]], [0.7, [1.15, 1.7, 0.8]], [0.93, [2.05, 2.1, 1.05]], [1, [2.7, 2.4, 3.7]]];
export const tailleDe = (u: number) => TAILLES.find((t) => u <= t[0])![1];
export const serrureDe = (u: number): SerrureButin | undefined => (u < 0.1 ? 'outil' : u < 0.17 ? 'deux' : undefined);
const nombre = (moyen: number, u: number) => Math.floor(moyen + u);

export function placesDehors(L: Lieu3, M: Manoeuvre, H: HabillageLieu): PlaceButin[] {
  const r = rng((L.graine ^ 0x51ed2701) >>> 0), o: PlaceButin[] = [], [ns, nm, nb] = DOSE[L.role] ?? AUTRE, lieu = VERS[L.role], poses = H.objets.filter((e) => e.src === 'habillage').flatMap((e) => { const q = emprise(e); return q ? [{ q, solide: e.solide, y: e.y, pompe: /^(pompe|gonfleur)/.test(e.cle) }] : []; }), pris: Rect[] = [], boites = boitesDe(lieu);
  const libre = (q: Rect, mur: boolean) => !L.voies.some((v) => surVoie(q, v, 1)) && !surPassage(q, M) && !L.reserves.some((e) => croise(q, e)) && !pris.some((e) => croise(q, e, 0.3)) && !L.pleins.some((e) => croise(q, e, mur ? -0.04 : 0.2)) && !poses.some((e) => croise(q, e.q, /* on fait le plein devant une pompe */ e.pompe ? 2.5 : 0.04)) && !L.prives?.some((e) => croise(q, e));
  const plat = (q: Rect) => { const y = L.sol(q.x, q.z); if (L.eau !== null && y < L.eau + 0.25) return null; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { const [x, z] = enMonde(q, a * q.hx, b * q.hz); if (Math.abs(L.sol(x, z) - y) > 0.11) return null; } return y; };
  const murs = L.murs.filter((m) => !m.dedans && m.l > 1.6), hotes = poses.filter((e) => e.solide && !e.pompe && e.q.hx > 0.25 && e.q.hx < 4);
  /** Dos au mur, ou adossé à ce qui traîne déjà là. */
  const poser = (dim: [number, number, number], devant: number): PlaceButin | null => { for (let t = 0; t < 60; t++) {
    let x: number, z: number, fx: number, fz: number, mur = false; if (murs.length && (t & 1 || !hotes.length)) { const m = murs[Math.floor(r() * murs.length)]!; if (m.l < dim[0] + 0.3) continue; const u = (r() - 0.5) * (m.l - dim[0] - 0.2), [a, b] = enMonde(m, u, 0.07); x = a; z = b; fx = m.fx; fz = m.fz; mur = true; }
    else if (hotes.length) { const h = hotes[Math.floor(r() * hotes.length)]!.q, c = Math.floor(r() * 3), [a, b] = c === 0 ? enMonde(h, 0, h.hz + 0.08) : enMonde(h, (c === 1 ? 1 : -1) * (h.hx + 0.1 + dim[0] / 2), -h.hz); x = a; z = b; fx = h.fx; fz = h.fz; }
    else { const [s, c] = sinCos(r() * 6.283), d = L.r * (0.3 + r() * 0.5); x = L.x + s * d; z = L.z + c * d; fx = -s; fz = -c; }
    const q: Rect = { x: x + fx * (dim[2] + devant) / 2, z: z + fz * (dim[2] + devant) / 2, fx, fz, hx: dim[0] / 2, hz: (dim[2] + devant) / 2 }; if ((q.x - L.x) * (q.x - L.x) + (q.z - L.z) * (q.z - L.z) > (L.r + 6) * (L.r + 6) || !libre(q, mur)) continue; const y = plat(q); if (y === null) continue; pris.push(q); return { genre: 'sol', x, y, z, fx, fz, dim, lieu }; } return null; };
  for (let n = nombre(nb, r()); n > 0 && boites.length; n--) { const k = boites[Math.floor(r() * boites.length)]!, s = serrureDe(r()), p = poser([1.15, 1.9, 0.75], 0.65); if (p) o.push({ ...p, genre: 'boite', boite: k, ...(s ? { serrure: s } : {}) }); }
  // deux contenants au même endroit : parfois l'un garde la clé de l'autre
  if (o.length > 1 && !o[0]!.serrure && r() < 0.45) { o[0]!.cle = true; o[1]!.serrure = 'cle'; }
  for (let n = nombre(ns, r()); n > 0; n--) { const p = poser(tailleDe(r()), 0.1); if (p) o.push(p); }
  // au mur : loin des portes et des fenêtres, à hauteur d'œil
  const nus = murs.filter((m) => m.baies || m.maison && !m.trav && !m.trous); /* jamais sur une palissade : la tôle ondulée avalerait l'objet */ for (let n = nombre(nm, r()), t = 0; n > 0 && nus.length && t < 60; t++) { const m = nus[Math.floor(r() * nus.length)]!, large = m.l > 4 && r() < 0.4 ? 2.45 : 1.2; if (m.l < large + 0.3 || m.h < 2.3) continue; const u = (r() - 0.5) * (m.l - large - 0.2); if (m.baies?.some((b) => Math.abs(b.u - u) < large / 2 + b.w / 2 + b.volets + 0.12)) continue;
    const [x, z] = enMonde(m, u, 0.02), q: Rect = { x: x + m.fx * 0.3, z: z + m.fz * 0.3, fx: m.fx, fz: m.fz, hx: large / 2, hz: 0.3 }; if (pris.some((e) => croise(q, e)) || poses.some((e) => croise(q, e.q, 0.02)) || L.prives?.some((e) => croise(q, e))) continue; pris.push(q); o.push({ genre: 'mur', x, y: L.sol(q.x, q.z), z, fx: m.fx, fz: m.fz, dim: [large, 2.2, 0.9], lieu }); n--; }
  return o;
}

const LOIN = 60000;
/** Places à moins de `r` mètres d'un point du monde, décalées de l'origine locale. Coûteux au premier passage : à faire hors du fil principal. */
export function butinAutour(gen: MondeGen, x: number, z: number, r: number, /** origine locale, à deux kilomètres du départ au plus */ ox: number, oz: number): SpotButin[] {
  const S = habillageDe(gen), o: SpotButin[] = []; for (const e of S.autour(x, z, r)) { const H = S.lieu(e.id); if (!H?.butin?.length) continue; const c = gen.cantonEn(e.x, e.z), nom = c.lieux.find((l) => l.id === e.id)?.label ?? c.pole.nom;
    H.butin.forEach((p, i) => { if ((p.x - x) * (p.x - x) + (p.z - z) * (p.z - z) > r * r) return; const am = gen.ambiance(p.x, p.z, p.y), dx = p.x - ox, dz = p.z - oz; o.push({ id: `${e.id}~${i}`, genre: p.genre, p: [p.x - ox, p.y, p.z - oz], yaw: Math.atan2(p.fx, p.fz), dim: p.dim, lieu: p.lieu, ou: nom, biome: am.biome, froid: am.neige > 0.3 || am.biome === 'haute' || am.biome === 'toundra', loin: Math.min(1, Math.sqrt(dx * dx + dz * dz) / LOIN), ...(p.boite ? { boite: p.boite as SpotButin['boite'] } : {}), ...(p.serrure ? { serrure: p.serrure } : {}), ...(p.cle ? { cle: true as const } : {}) } as SpotButin); }); }
  return o;
}
