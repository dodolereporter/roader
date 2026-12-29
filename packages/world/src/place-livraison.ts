/** Où ranger ce que l'on livre : près du tableau du lieu, jamais sur la route, devant une porte, sur un stationnement ou dans le décor. Lent la première fois : à demander au fil des annonces. */
import type { MondeGen } from './gen/monde.ts';
import { sinCos } from './gen/maths.ts';
import { croise, emprise, enMonde, habiller, surPassage, surVoie, type Rect } from './habillage.ts';
import { habillageDe, rect } from './habillage.monde.ts';

export type PlaceSol = [x: number, y: number, z: number, yaw: number];
/** Longueur dégagée à un bout au moins, pour entrer et repartir. */
const ENTREE = 7, MARGE = 0.45, LACETS = Array.from({ length: 12 }, (_, k) => k * Math.PI / 6);
/** Places possibles, les plus proches du tableau d'abord, assez écartées pour qu'un véhicule garé n'en bloque qu'une. Coordonnées locales. */
export function placesLivraison(gen: MondeGen, id: string, x: number, z: number, hx: number, hz: number, ox: number, oz: number): PlaceSol[] {
  const S = habillageDe(gen); S.autour(x + ox, z + oz, 60); const L = S.decrit(id), H = S.lieu(id); if (!L || !H) return []; const M = H.manoeuvre ?? habiller(L).manoeuvre;
  const decor = S.autour(x + ox, z + oz, 60).flatMap((e) => S.lieu(e.id)?.objets ?? []).flatMap((o) => { if (o.src === 'vegetation') return [rect(o.x, o.z, 0, 0.7, 0.7)]; const q = o.solide ? emprise(o) : null; return q ? [q] : []; }), durs = (L.durs ?? []).filter((d) => d.y + d.hy > L.sol(d.x, d.z) + 0.25 && d.y - d.hy < L.sol(d.x, d.z) + 3).map((d) => rect(d.x, d.z, d.yaw, d.hx, d.hz)), pleins = [...L.pleins, ...decor, ...durs];
  const panneau = H.objets.filter((o) => o.cle === 'panneau_affichage').sort((a, b) => (a.x - L.x) ** 2 + (a.z - L.z) ** 2 - (b.x - L.x) ** 2 - (b.z - L.z) ** 2)[0], [px, pz] = panneau ? [panneau.x, panneau.z] : [L.x, L.z], lire: Rect[] = []; if (panneau) { const [s, c] = sinCos(panneau.yaw); lire.push({ x: px + s * 1.4, z: pz + c * 1.4, fx: s, fz: c, hx: 1.4, hz: 1.4 }); }
  const plat = (q: Rect) => { let bas = Infinity, haut = -Infinity; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) { const [u, v] = enMonde(q, a * q.hx, b * q.hz), y = L.sol(u, v); if (L.eau !== null && y < L.eau + 0.3) return false; if (y < bas) bas = y; if (y > haut) haut = y; } return haut - bas < 0.3; };
  const R = L.r - 2, pts: [number, number, number][] = []; for (let a = -R; a <= R; a += 1.5) for (let b = -R; b <= R; b += 1.5) if (a * a + b * b < R * R) { const u = L.x + a, v = L.z + b; pts.push([u, v, (u - px) * (u - px) + (v - pz) * (v - pz)]); } pts.sort((a, b) => a[2] - b[2]);
  const out: PlaceSol[] = []; for (const large of [false, true]) { // d'abord hors du passage des convois ; à défaut, dessus, mais jamais sur une voie
    for (const [u, v] of pts) { if (out.length >= 5) return out; if (out.some((p) => (p[0] + ox - u) ** 2 + (p[2] + oz - v) ** 2 < (2 * hz + 2) ** 2)) continue;
      for (const yaw of LACETS) {
        const q = rect(u, v, yaw, hx + MARGE, hz + MARGE); if (L.voies.some((w) => surVoie(q, w, 1.2)) || L.reserves.some((e) => croise(q, e)) || lire.some((e) => croise(q, e)) || L.prives?.some((e) => croise(q, e)) || pleins.some((e) => croise(q, e)) || !large && surPassage(q, M) || !plat(q)) continue;
        const bout = (s: 1 | -1) => { const [a, b] = enMonde(q, 0, s * (q.hz + ENTREE / 2)), e: Rect = { ...q, x: a, z: b, hx: hx + 0.2, hz: ENTREE / 2 }; return !pleins.some((w) => croise(e, w)); }, av = bout(1), ar = bout(-1); if (!av && !ar) continue;
        out.push([u - ox, L.sol(u, v), v - oz, av ? yaw : yaw + Math.PI]); break;
      } }
    if (out.length) return out; }
  return out;
}
/** Un vrai tableau d'affichage se lit-il dans ce lieu ? Sans lui, un papier existerait sans que personne puisse le décrocher. */
export function aTableau(gen: MondeGen, id: string, x: number, z: number): boolean { const S = habillageDe(gen); S.autour(x, z, 60); return !!S.lieu(id)?.objets.some((o) => o.cle === 'panneau_affichage'); }
