/**
 * Panneaux « GARAGE » : un par sens, 60 à 90 m avant l'entrée, posés sur la vraie route. Couche ajoutée : rien d'autre n'en dépend, aucun volume du décor ne bouge.
 * Ce sont des objets légers de l'habillage : un convoi les couche au lieu de s'y arrêter.
 */
import type { Canton } from './canton.ts';
import type { Echantillon, Route } from './chemin.ts';
import { atan2D, sinCos } from './maths.ts';
import type { MondeGen } from './monde.ts';
import type { SiteADecorer } from './sites.ts';

export interface PanneauDe { id: string; x: number; y: number; z: number; yaw: number; cle: string; neige: boolean; /** le long de la route, jusqu'à l'entrée */ avant: number; /** ce qu'on en voit en arrivant, 0 à 1 */ vu: number }
const RANG: Record<string, number> = { principale: 0, rue: 1, desserte: 2, acces: 3, piste: 4, chemin: 5 }, ESSAIS = [75, 70, 80, 65, 85, 60, 90];
/** Du bord de la chaussée au milieu du panneau : l'accotement fait 3,2 m, le panneau 2,6 m. */ const ECART = 4.7;
const COTES = new Set(['falaises', 'plages', 'delta']), SECS = new Set(['dunes', 'canyon', 'saline', 'steppe']), BOISES = new Set(['foret', 'montagne', 'haute', 'toundra', 'volcan']);
const d2 = (a: { x: number; z: number }, x: number, z: number) => (a.x - x) * (a.x - x) + (a.z - z) * (a.z - z);

/** Route qui passe devant, et l'endroit où l'on tourne. */
function entree(c: Canton, s: SiteADecorer): { route: Route; k: number } | null {
  const e = s.emprise, L: { route: Route; k: number; note: number }[] = []; const pres = (r: Route, x: number, z: number) => { let b = 1e18, k = 0; r.samples.forEach((q, i) => { const d = d2(q, x, z); if (d < b) { b = d; k = i; } }); return { k, d: Math.sqrt(b) }; };
  for (const a of s.acces) { const v = c.routes.find((r) => r.id === a.route); if (!v) continue;
    // une allée : on tourne là où elle quitte la route
    if (v.rang === 'acces' || v.rang === 'desserte') for (const q of [v.samples[0]!, v.samples[v.samples.length - 1]!]) for (const r of c.routes) { if (r === v || (RANG[r.rang] ?? 9) > 1) continue; const p = pres(r, q.x, q.z); if (p.d < r.half + 6) L.push({ route: r, k: p.k, note: (RANG[r.rang] ?? 9) * 1000 + Math.sqrt(d2(q, e.x, e.z)) }); }
    else L.push({ route: v, k: pres(v, a.x, a.z).k, note: (RANG[v.rang] ?? 9) * 1000 + 500 + Math.sqrt(d2(a, e.x, e.z)) }); }
  if (!L.length) for (const r of c.routes) { if (r.rang === 'chemin' || r.rang === 'piste') continue; const p = pres(r, e.x, e.z); if (p.d < e.r + 40) L.push({ route: r, k: p.k, note: (RANG[r.rang] ?? 9) * 1000 + p.d }); }
  return L.sort((a, b) => a.note - b.note || (a.route.id < b.route.id ? -1 : 1))[0] ?? null;
}
/** Se calcule dans le fil qui bâtit le canton (`emballer`) : relire décor et arbres coûte trop cher pour le pas de jeu. */
export function panneauxDe(m: MondeGen, c: Canton, sites: readonly SiteADecorer[] = c.lieux.some((l) => l.genre === 'garage') ? m.sites(c.i, c.j) : []): PanneauDe[] {
  const out: PanneauDe[] = [];
  for (const s of sites) { if (s.role !== 'garage') continue; const E = entree(c, s); if (!E) continue; const { route: r, k } = E, S = r.samples, e = s.emprise, but = S[k]!;
    const am = m.ambiance(e.x, e.z, e.y), style = SECS.has(am.biome) ? 'desert' : COTES.has(am.biome) || r.classe === 3 ? 'beton' : BOISES.has(am.biome) ? 'bois' : 'emaille';
    const R = 150, st = m.statiquesDans(but.x - R, but.z - R, but.x + R, but.z + R), rects = [...st.boxes.filter((b) => !b.ghost).map((b) => ({ x: b.x, z: b.z, yaw: b.yaw, hx: b.hx, hz: b.hz, haut: b.y + b.hy })), ...st.houses.map((b) => ({ x: b.x, z: b.z, yaw: b.yaw, hx: b.w / 2, hz: b.d / 2, haut: b.y + 9 })), ...st.places.map((p) => ({ x: p.x, z: p.z, yaw: p.yaw, hx: 1.9, hz: p.long / 2 + 0.6, haut: -1e9 }))].map((b) => { const [sn, cs] = sinCos(b.yaw); return { ...b, s: sn, c: cs }; });
    const arbres: { x: number; z: number; bas: boolean }[] = []; for (let a = Math.floor((but.x - R) / 128); a <= Math.floor((but.x + R) / 128); a++) for (let b = Math.floor((but.z - R) / 128); b <= Math.floor((but.z + R) / 128); b++) for (const t of m.treesIn(a, b)) if (d2(t, but.x, but.z) < R * R) arbres.push({ x: t.x, z: t.z, bas: t.kind === 2 });
    const touche = (x: number, z: number, g: number, y = -1e9) => rects.some((b) => { if (b.haut < y) return false; const u = x - b.x, v = z - b.z; return Math.abs(u * b.c - v * b.s) < b.hx + g && Math.abs(u * b.s + v * b.c) < b.hz + g; });
    /** Vue du conducteur, de 65 à 25 m avant le panneau, sur sa voie. */
    const vue = (x: number, y: number, z: number, a: number, sens: number): number => { let bon = 0, n = 0; for (const d of [65, 55, 45, 35, 25]) { const q = S[a - sens * Math.round(d / 2)]; if (!q) continue; n++; const ox = q.x + q.tz * sens * r.half * 0.45, oz = q.z - q.tx * sens * r.half * 0.45, oy = q.y + 1.5, vx = x - ox, vz = z - oz, l2 = vx * vx + vz * vz; let ok = !q.tunnel;
      for (let t = 1; t < 12 && ok; t++) { const f = t / 12, h = oy + (y + 1.75 - oy) * f, u = ox + vx * f, w = oz + vz * f; if (m.ground(u, w).y > h - 0.4 || touche(u, w, 0.3, h - 0.5)) ok = false; }
      if (ok) for (const t of arbres) { const f = ((t.x - ox) * vx + (t.z - oz) * vz) / l2; if (f <= 0 || f >= 1) continue; const gx = t.x - ox - vx * f, gz = t.z - oz - vz * f, g = t.bas ? 1.5 : 1.1; if (gx * gx + gz * gz < g * g) { ok = false; break; } } if (ok) bon++; } return n ? bon / n : 0; };
    for (const sens of [1, -1]) { // dans le sens de la route, puis à contresens
      let mieux: (PanneauDe & { note: number }) | null = null;
      cherche: for (const cote of [1, -1]) for (const [rang, D] of ESSAIS.entries()) for (const plus of [0, 1, 2]) { const a = k - sens * Math.round(D / 2), q: Echantillon | undefined = S[a]; if (!q || q.tunnel || q.pont) continue; const tx = q.tx * sens, tz = q.tz * sens, o = (r.half + ECART + plus * 0.9) * cote, x = q.x + tz * o, z = q.z - tx * o, y = m.ground(x, z).y; // à droite du conducteur d'abord
        /* devant le garage, une longue rame coupe par l'herbe : là, le panneau passe de l'autre côté de la route */ if (((e.x - q.x) * tz - (e.z - q.z) * tx) * o > 0 && d2(e, x, z) < (e.r + 21) * (e.r + 21)) continue; const ici = m.cantonEn(x, z); if (ici.i !== c.i || ici.j !== c.j || y - q.y > 1.3 || y - q.y < -1.5) continue; const w = m.eau(x, z); if (w && w.dist < 3) continue;
        // les deux pieds sur un sol à peu près plat, loin de toute chaussée, cour, place de stationnement, mur et tronc
        const fx = -tx, fz = -tz; let ok = true; for (const u of [-1.1, 1.1]) { const px = x + fz * u, pz = z - fx * u; if (Math.abs(m.ground(px, pz).y - y) > 0.24) { ok = false; break; } } if (!ok || touche(x, z, 1.7)) continue;
        if (arbres.some((t) => d2(t, x, z) < (t.bas ? 4 : 5.3)) || c.plats.some((f) => d2(f, x, z) < (f.r + 2) * (f.r + 2)) || c.routes.some((v) => v !== r && v.samples.some((p) => d2(p, x, z) < (v.half + 4) * (v.half + 4))) || S.some((p) => d2(p, x, z) < (r.half + ECART - 0.3) * (r.half + ECART - 0.3))) continue;
        const vu = vue(x, y, z, a, sens), note = vu * 10 - (cote > 0 ? 0 : 3) - rang * 0.15 - plus * 0.3; if (mieux && note <= mieux.note) continue;
        const droite = (e.x - but.x) * (but.tz * sens) - (e.z - but.z) * (but.tx * sens) > 0; mieux = { id: `panneau:${s.id}:${sens > 0 ? 'a' : 'b'}`, x, y, z, yaw: atan2D(fx, fz), cle: `panneau_garage_${style}_${droite ? 'd' : 'g'}`, neige: am.neige > 0.4, avant: D, vu, note }; if (vu === 1) break cherche; }
      if (mieux) { const { note: _n, ...p } = mieux; out.push(p); } } }
  return out;
}
