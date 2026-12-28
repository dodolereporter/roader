/** Ce que le Worker du continent sème et bâtit, en coordonnées locales : arbres, herbe, rochers, bâti, glissières, choix d'un point de vue. */
import { hash2, smooth, fbm, rng } from '@roader/world/noise';
import * as G from '@roader/world/gen';
import { corpsMaison, demandeDe, deplacer, detaillee, planMaison, routeDe, type Corps, type Plan, type Terrain } from '@roader/world/batiments';
import type { Roof } from '@roader/world';
import { Geometrie, hex, type Skin, type V3 } from '../world/geometrie.ts';
import { house, lampadaire, roof, SKINS } from '../world/bati-formes.ts';
import { formerCoque, type GeoCoque } from '../batiments/coque-geo.ts';
import { cables } from './cables.ts';
import { cellules, CELLULE, ponts } from './ponts.ts';
import { tunnels } from './tunnels.ts';
import { trottoirs } from './trottoirs.ts';
import type { Glow } from '../world/routes.ts';
import type { Geo, Lieu, Panneau } from './sol.ts';

/** Modèles de la bibliothèque de végétation : nom, hauteur de référence de vegetation.ts, rang. Une espèce sans modèle prend la silhouette la plus proche ; '' : rien plutôt qu'un contresens. */
const MODELE: Record<G.EspeceFlore, [string, number]> = { epicea: ['epicea', 13.2], pin: ['pin', 13.2], cypres: ['cypres', 13.2], hetre: ['hetre', 9.3], chene: ['chene', 9.3], platane: ['platane', 9.3], noisetier: ['buisson_noisetier', 1.7], saule_buisson: ['buisson_saule', 1.7], cornouiller: ['buisson_cornouiller', 1.7], buis: ['buisson_buis', 1.7], meleze: ['meleze', 13.2], bouleau: ['bouleau', 9.3], peuplier: ['peuplier', 9.3], saule: ['saule', 9.3], olivier: ['olivier', 9.3], pin_parasol: ['pinparasol', 13.2], palmier: ['palmier', 13.2], acacia: ['acacia', 9.3], mort: ['mort', 13.2], genevrier: ['genevrier', 1.7], roseau: ['roseau', 1.7], garrigue: ['garrigue', 1.7], cactus: ['cactus', 1.7], fruitier: ['fruitier', 9.3], vigne: ['vigne', 1.7], epicea_jeune: ['epicea_jeune', 13.2], pin_jeune: ['pin_jeune', 13.2], hetre_jeune: ['hetre_jeune', 9.3], chene_jeune: ['chene_jeune', 9.3] };
export const SANS_MODELE = (Object.keys(MODELE) as G.EspeceFlore[]).filter((e) => !MODELE[e][0].endsWith(e));
const REF = [13.2, 9.3, 1.7];

export class Semeur {
  private grilles = new Map<string, G.Grille>(); private cailloux = new Map<string, number[]>(); private rang: Map<string, number>;
  constructor(readonly m: G.MondeGen, public ox: number, public oz: number, especes: readonly string[]) { this.rang = new Map(especes.map((e, i) => [e, i])); }
  grille(ix: number, iz: number): G.Grille { const k = ix + ',' + iz; let g = this.grilles.get(k); if (!g) { if (this.grilles.size > 12) this.grilles.delete(this.grilles.keys().next().value!); this.grilles.set(k, g = G.grilleSol(this.m, G.FEUILLE, ix, iz)); } return g; }
  /** Altitude affichée au plus près, en coordonnées du monde. */
  y(x: number, z: number) { return G.hauteurGrille(this.grille(Math.floor(x / G.FEUILLE), Math.floor(z / G.FEUILLE)), x, z); }

  /** Bloc de n × n cellules : arbres dans le désordre, puis buissons. La vue n'en dessine que le début au loin, sans trier. */
  arbres(cx: number, cz: number, n: number, part = 1): { d: Float32Array<ArrayBuffer>; troncs: number } {
    const A: [number, G.Arbre][] = [], B: G.Arbre[] = [], bx = this.ox / 128, bz = this.oz / 128; for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) for (const t of this.m.treesIn(cx * n + a + bx, cz * n + b + bz, part)) { if (!MODELE[t.espece][0]) continue; if (t.kind === 2) B.push(t); else A.push([G.tirage(t.x, t.z), t]); }
    A.sort((p, q) => p[0] - q[0]); const L = [...A.map((e) => e[1]), ...B], d = new Float32Array(L.length * 6); L.forEach((t, i) => { const [nom, ref] = MODELE[t.espece], h = t.s * REF[t.kind]!; d.set([t.x - this.ox, t.y, t.z - this.oz, h / ref, t.yaw, 10 + (this.rang.get(nom) ?? 0)], i * 6); }); return { d, troncs: Math.round(A.length / part) };
  }

  /** Éperons au pied des pentes raides et grèves des lacs ; aucun sur le sable ni le sel. */
  rochers(cx: number, cz: number): number[] {
    const k = cx + ',' + cz, vu = this.cailloux.get(k); if (vu) return vu; if (this.cailloux.size > 60) this.cailloux.clear(); const m = this.m, o: number[] = [], n = 18, st = 128 / n, x0 = cx * 128, z0 = cz * 128, W = new Float64Array(G.NB), b = G.BIOMES[m.atlas.poids(x0 + 64, z0 + 64, W)]!, R = G.MATIERES_SOL[b].roche; this.cailloux.set(k, o); if (R < 0.15) return o;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = cx * n + i, c = cz * n + j, r = hash2(a, c, m.graine + 301), x = x0 + (i + hash2(a, c, m.graine + 302)) * st, z = z0 + (j + hash2(a, c, m.graine + 303)) * st; if (r > 0.9 * R) continue; const g = m.ground(x, z); if (g.road < 8.5 || g.zone === 2) continue;
      const sx = m.ground(x + 2.5, z).y - m.ground(x - 2.5, z).y, sz = m.ground(x, z + 2.5).y - m.ground(x, z - 2.5).y, sl = Math.sqrt(sx * sx + sz * sz) / 5, e = m.eau(x, z), greve = e !== null && e.dist > -2.5 && e.dist < 7, erratique = b === 'haute' || b === 'toundra' || b === 'canyon' || b === 'volcan' ? 0.045 : 0, p = greve ? (b === 'delta' || b === 'plages' ? 0.03 : 0.3) : Math.max(erratique, smooth(0.62, 1.0, sl) * (1 - smooth(1.1, 1.5, sl)) /* un bloc ne tient pas sur une paroi */ * (g.road < 60 ? 0.9 : 0.35)); if (r > p * R) continue; if (e && e.dist < -2.5) continue;
      if (m.cantonEn(x, z).plats.some((f) => (x - f.x) ** 2 + (z - f.z) ** 2 < (f.r + 3) ** 2)) continue; if (sl > 1.5) continue; const s = greve ? 0.3 + hash2(a, c, 41) * 0.8 : Math.min(0.7 + hash2(a, c, 42) ** 2 * 2.6, (g.road - 6) * 0.6); o.push(x, g.y - s * 0.28, z, s, r * 60, hash2(a, c, 43)); }
    return o;
  }

  /** Touffes d'un carré : x, y, z, échelle, lacet, tirage (0,92 à 0,96 : herbe sèche). */
  herbe(cx: number, cz: number, size: number): Float32Array<ArrayBuffer> {
    const m = this.m, o: number[] = [], n = Math.round(size / 0.62), x0 = cx * size, z0 = cz * size, W = new Float64Array(G.NB); m.atlas.poids(x0 + size / 2, z0 + size / 2, W); let dens = 0, sec = 0, grand = 0; G.BIOMES.forEach((b, k) => { const w = W[k]!, S = G.MATIERES_SOL[b]; dens += w * S.herbe; sec += w * smooth(1.0, 1.35, S.pre[0]! / S.pre[1]!); grand += w * (b === 'steppe' ? 0.5 : b === 'delta' ? 0.35 : b === 'toundra' ? -0.25 : 0); }); if (dens < 0.04) return new Float32Array(0);
    const h = G.herbier(m, x0, z0, x0 + size, z0 + size), pierres: number[][] = []; for (let a = Math.floor((x0 - 4) / 128); a <= Math.floor((x0 + size + 4) / 128); a++) for (let b = Math.floor((z0 - 4) / 128); b <= Math.floor((z0 + size + 4) / 128); b++) { const q = this.rochers(a, b); for (let i = 0; i < q.length; i += 6) if (Math.abs(q[i]! - x0 - size / 2) < size / 2 + 4 && Math.abs(q[i + 2]! - z0 - size / 2) < size / 2 + 4) pierres.push([q[i]!, q[i + 2]!, (q[i + 3]! * 1.15 + 0.25) ** 2]); }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = cx * n + i, b = cz * n + j, r = hash2(a, b, 903), x = x0 + ((i + hash2(a, b, 901)) * size) / n, z = z0 + ((j + hash2(a, b, 902)) * size) / n, t = fbm(x / 130, z / 130, 2, m.graine + 1703), loc = dens > 0.97 ? 1 : Math.max(0, Math.min(1, dens + (t - 0.5) * 1.5 * Math.min(1, dens * 4))); if (r > smooth(0.2, 0.55, fbm(x / 23, z / 23, 3, 77)) * 0.95 * loc + 0.12 * loc) continue; const e = h(x, z); if (r > e * 1.6) continue;
      const y = this.y(x, z); if (Math.hypot(this.y(x + 1, z) - y, this.y(x, z + 1) - y) > 0.55 + r * 0.14) continue; if (pierres.some((p) => (p[0]! - x) ** 2 + (p[1]! - z) ** 2 < p[2]!)) continue; const v = hash2(a, b, 905); o.push(x - this.ox, y - 0.04, z - this.oz, 0.42 + 0.5 * hash2(a, b, 904) + grand, r * 40, hash2(a, b, 906) < sec * 0.86 ? 0.925 + v * 0.035 : v); }
    return Float32Array.from(o);
  }

  // ------------------------------------------------------------------ bâti
  /** qualité « bas » : coques sans leur niveau le plus fin */ leger = false;
  bati(ix: number, iz: number, cote: number, fin: boolean): { geo: Geo | null; glows: Glow[]; panneaux: Panneau[]; plans: Plan[]; coques: (GeoCoque | null)[]; toits: Roof[]; ouvrages: number[] } {
    const m = this.m, x0 = ix * cote, z0 = iz * cote, S = m.statiquesDans(x0, z0, x0 + cote, z0 + cote), b = new Geometrie(), glows: Glow[] = [], plans: Plan[] = [], L = <T extends { x: number; z: number }>(e: T): T => ({ ...e, x: e.x - this.ox, z: e.z - this.oz });
    const corps = new Set(S.houses.map((h) => h.x + ',' + h.z)); /* boîtes de collision des maisons : jamais dessinées, elles se confondent avec les façades */ for (const e of S.boxes) { if (e.nu || corps.has(e.x + ',' + e.z)) continue; const q = L(e), k = SKINS[q.mat]; b.at(q.x, q.y, q.z, q.yaw).box(0, -q.hy, 0, q.hx * 2, q.hy * 2, q.hz * 2, k); if (q.mat === 'lumiere') glows.push({ x: q.x, y: q.y - 0.15, z: q.z, c: [1, 0.7, 0.4], r: 12, always: true }); }
    for (const p of S.plans) if (fin) plans.push(deplacer(p, -this.ox, -this.oz)); else for (const c of p.corps) simple(b, lointain(c, this.ox, this.oz)); /* lieux bâtis : détail de près, volume et toit de loin */
    for (const e of S.houses) { const q = L(e), g = Math.floor(hash2(Math.floor(e.x), Math.floor(e.z), 77) * 1e6);
      if (detaillee(e)) { if (fin) plans.push(deplacer(planMaison(demandeDe(e), { sol: (x, z) => m.ground(x, z).y, route: (x, z, d) => routeDe(m, x, z, d), eau: () => 999 }), -this.ox, -this.oz)); else for (const c of corpsMaison({ ...demandeDe(e), plancher: e.y + e.socle - (e.pilotis || 0) }, SANS_SOL, rng(1)).corps) simple(b, lointain(c, this.ox, this.oz)); continue; }
      if (fin) house(b, q, g % 9973 + 1); else simple(b, q); }
    for (const e of S.roofs) roof(b, L(e)); if (fin) for (const e of S.lamps) { const n = m.nearestRoad(e.x, e.z, 16); if (/:(tunnel|tunnelcol|galerie):/.test(e.id)) continue; glows.push(lampadaire(b, L(e), n ? Math.atan2(n.sample.x - e.x, n.sample.z - e.z) : 0)); }
    if (fin) for (const { g, road } of m.glissieresDans(x0, z0, x0 + cote, z0 + cote)) for (let i = g.from; i < g.to; i++) { const q = road.samples[i]!; if (q.x < x0 || q.x >= x0 + cote || q.z < z0 || q.z >= z0 + cote || !road.samples[i + 1]) continue; glissiere(b, road, i, g.side, i === g.from, i === g.to - 1, this.ox, this.oz, m.voirie(road).genre === 'autoroute' || road.classe >= 3); }
    for (const p of plans) for (const l of p.lampes) { const f = l.toujours ? 0.4 : 1; glows.push({ x: l.x, y: l.y, z: l.z, r: l.portee, c: [l.c[0] * f, l.c[1] * f, l.c[2] * f], always: !!l.toujours, ...(l.toujours && p.pieces?.length ? { salle: true } : {}) }); } /* néons, chevets, projecteurs des lieux bâtis */
    if (fin) trottoirs(b, m, x0, z0, x0 + cote, z0 + cote, this.ox, this.oz);
    cables(b, m, x0, z0, x0 + cote, z0 + cote, this.ox, this.oz, fin); ponts(b, m, x0, z0, x0 + cote, z0 + cote, this.ox, this.oz, fin ? 'corps' : 'loin', this.leger); const plaques = tunnels(b, m, x0, z0, x0 + cote, z0 + cote, this.ox, this.oz, fin, glows);
    return { ouvrages: fin && !this.leger ? cellules(m, x0, z0, x0 + cote, z0 + cote).map((v, k) => v - (k & 1 ? this.oz : this.ox) / CELLULE) : [], geo: versGeo(b), glows, panneaux: fin ? [...S.signs.map((e) => L(e)), ...plaques] : [], plans, coques: plans.map((p) => (p.corps.length ? formerCoque(p, this.leger) : null)), toits: fin ? [...S.roofs.map((e) => L(e)), ...plans.flatMap((p) => [...p.corps.filter((c) => c.visitable).map(couvert), ...p.objets.filter((o) => AUVENTS[o.modele]).map((o): Roof => { const [w, d, h] = AUVENTS[o.modele]!; return { x: o.x, y: o.y + 7.5, z: o.z, yaw: o.yaw, w, d, h: h - 7.5, mat: 'tole' }; })])] : [] };
  }

  /** Pierres en relief des ponts d'une cellule de 32 m. */
  peau(ix: number, iz: number): Geo | null { const b = new Geometrie(), c = CELLULE; ponts(b, this.m, ix * c, iz * c, (ix + 1) * c, (iz + 1) * c, this.ox, this.oz, 'peau', false); return versGeo(b); }

  // ------------------------------------------------------------ point de vue
  /** Lieu représentatif d'un biome, vu depuis une route : panorama dégagé, relief étagé, eau là où elle fait le pays, soleil de côté. `soleil` : azimut (rad). */
  lieu(biome: G.Biome, rang: number, soleil: [number, number]): Lieu | null {
    const m = this.m, A = m.atlas, W = new Float64Array(G.NB), k = G.BIOMES.indexOf(biome), P = G.PEUPLEMENTS[biome], eauVoulue = { delta: 1, plages: 1.4, falaises: 1.4, mediterranee: 0.6, foret: 0.25, montagne: 0.35, haute: 0.2 }[biome as string] ?? 0.15, notes: Lieu[] = [], /** pays de bord de mer : la mer doit se voir */ marin = biome === 'plages' || biome === 'falaises'; let g = 4001 + k * 97, essais = 0, vus = 0; const r = () => (g = (g * 16807) % 2147483647) / 2147483647;
    while (essais++ < 60000 && vus < (marin ? 26 : 16)) { const x = (r() - 0.5) * 2e6, z = (r() - 0.5) * 2e6; A.poids(x, z, W); if (W[k]! < 0.93) continue; const [ci, cj] = A.T.canton(x, z); if (A.rang(ci, cj) === 'aucun' || marin && ![[1, 0], [0, 1], [-1, 0], [0, -1]].some(([a, b]) => A.mer(ci + a!, cj + b!))) continue; vus++; const c = m.canton(ci, cj), R = c.routes.filter((e) => e.rang === 'principale' && e.classe < 4); let best: Lieu | null = null;
      for (const rt of R) for (let i = 20; i < rt.samples.length - 60; i += 18) { const q = rt.samples[i]!; A.poids(q.x, q.z, W); if (W[k]! < 0.8 || m.cantonEn(q.x, q.z) !== c) continue; const S = rt.samples.slice(i - 20, i + 60); if (S.some((e) => e.tunnel) || S.slice(10, 40).some((e) => e.pont)) continue;
        for (const sens of [1, -1]) { const X = q.x + q.tz * rt.half * 0.5 * sens, Z = q.z - q.tx * rt.half * 0.5 * sens, Y = q.y + 1.95, cap = Math.atan2(q.tx * sens, q.tz * sens); let vue = 0, ciel = 0, eau = 0, mur = 0; const crete: number[] = [];
          for (let a = -4; a <= 4; a++) { const t = cap + a * 0.11, sx = Math.sin(t), sz = Math.cos(t); let pente = -1, loin = 0; for (let d = 14; d < 5200; d *= 1.32) { const px = X + sx * d, pz = Z + sz * d, e = m.eau(px, pz), h = m.ground(px, pz).y, s = (h - Y) / d; if (e && e.dist < 0 && (e.niveau - Y) / d > pente) eau += d > 60 ? marin && e.niveau > 1 ? 0 : 0.02 : 0; if (s > pente) { pente = s; loin = d; } if (d < 40 && s > 0.05) mur++; } vue += Math.log(loin / 14) / 6 / 9; crete.push(pente); }
          const moy = crete.reduce((p, e) => p + e, 0) / 9; ciel = Math.sqrt(crete.reduce((p, e) => p + (e - moy) ** 2, 0) / 9); let foret = 0; if (P.part < 0.8) for (let d = 20; d < 160; d += 20) for (const a of [-0.35, -0.12, 0.12, 0.35]) { const px = X + Math.sin(cap + a) * d, pz = Z + Math.cos(cap + a) * d; A.poids(px, pz, W); foret += G.boise(px, pz, m.graine, W) / 28; }
          const v = S.slice(20)[sens > 0 ? 40 : 0]!, tourne = Math.abs(Math.atan2(v.tx * q.tz - v.tz * q.tx, v.tx * q.tx + v.tz * q.tz)), contre = Math.sin(cap) * soleil[0] + Math.cos(cap) * soleil[1];
          const note = vue * 1.6 + Math.min(1, ciel * 9) * 0.9 + Math.min(1, eau * 1.2) * eauVoulue - mur * 0.12 - foret * 0.9 + Math.min(0.5, tourne) * 0.5 - Math.max(0, contre) * 0.7 - (moy > 0.22 ? 0.4 : 0) - Math.max(0, -m.atlas.temperature(q.x, q.z, q.y) - (biome === 'haute' || biome === 'toundra' ? 3 : 0)) * 0.1;
          if (!best || note > best.note) { const ox = Math.round(X / 4096) * 4096, oz = Math.round(Z / 4096) * 4096; best = { x: X - ox, y: Y, z: Z - oz, cap, note, route: rt.id, canton: c.id, ox, oz, details: `vue ${vue.toFixed(2)} crête ${ciel.toFixed(3)} eau ${eau.toFixed(2)} bois ${foret.toFixed(2)} soleil ${contre.toFixed(2)} pente ${moy.toFixed(2)}` }; } } }
      if (best) notes.push(best); m.liberer([], 0); }
    notes.sort((a, b) => b.note - a.note); return notes[rang] ?? notes[0] ?? null;
  }
}
/** Volume lointain d'une maison : murs, toit à deux pans, rien d'autre. */
/** Corps d'un plan détaillé réduit à son volume : mêmes hauteurs, même toit, même famille de mur. */
/** Intérieur d'un corps creux, du plancher à mi-comble, sous la forme d'un préau : world/index.ts abrite de 8 m sous `y` à `h` au-dessus. */
/** Auvents posés comme objets : largeur, profondeur, hauteur abritée. */
const AUVENTS: Record<string, [number, number, number]> = { auvent_station: [9, 6.4, 5], auvent_pieces: [6.4, 3, 3.2] };
function couvert(c: Corps): Roof { const y = c.y + 7.5, g = c.toit.debord > 1 ? c.toit.debord * 2 : 0; /* un débord de plus d'un mètre est une galerie : on s'y abrite */ return { x: c.x, y, z: c.z, yaw: c.yaw, w: c.w + (c.toit.faite === 'z' ? g : 0), d: c.d + (c.toit.faite === 'x' ? g : 0), h: c.y + c.niveaux.reduce((a, e) => a + e, 0) + c.toit.h / 2 - y, mat: 'tuile' }; }
function lointain(c: Corps, ox: number, oz: number): Lointaine { const h = c.niveaux.reduce((a, e) => a + e, 0), m = c.murs; return { x: c.x - ox, y: c.y, z: c.z - oz, yaw: c.yaw, w: c.w, d: c.d, h, comble: c.toit.h, wall: m === 'brique' || m === 'moellons' ? 'pierre' : m === 'bardage' ? 'bois' : m === 'tole' ? 'tole' : m === 'beton' ? 'beton' : 'creme', toit: c.toit.genre === 'terrasse' ? 'terrasse' : c.toit.couverture === 'tole' ? 'tole' : c.toit.couverture === 'ardoise' ? 'ardoise' : 'tuile' }; }
const SANS_SOL: Terrain = { sol: () => 0, route: () => null, eau: () => 999 };
type Lointaine = Pick<G.Maison, 'x' | 'y' | 'z' | 'yaw' | 'w' | 'd' | 'h' | 'comble' | 'wall' | 'toit'>;
function simple(b: Geometrie, H: Lointaine) { b.at(H.x, H.y, H.z, H.yaw); const w: Skin = { ...SKINS[H.wall] }, c: V3 = H.toit === 'ardoise' ? [0.07, 0.075, 0.085] : H.toit === 'tole' ? [0.2, 0.2, 0.19] : H.toit === 'chaume' ? [0.24, 0.19, 0.11] : [0.36, 0.145, 0.072], k: Skin = { l: H.toit === 'tuile' ? 9 : -1, c, s: 1.9, r: 0.9 }; b.box(0, -1, 0, H.w, H.h + 1, H.d, w, H.toit === 'terrasse' ? 'b' : 'hb'); if (H.toit === 'terrasse') return; const h = Math.max(0.8, H.comble || Math.min(H.w, H.d) * 0.3), x = H.w / 2 + 0.35, z = H.d / 2 + 0.35, y = H.h;
  if (H.w >= H.d) { b.poly([[-x, y, -z], [x, y, -z], [x, y + h, 0], [-x, y + h, 0]], [0, z, -h], k); b.poly([[-x, y, z], [x, y, z], [x, y + h, 0], [-x, y + h, 0]], [0, z, h], k); for (const e of [-1, 1]) b.poly([[e * H.w / 2, y, -H.d / 2], [e * H.w / 2, y, H.d / 2], [e * H.w / 2, y + h * 0.93, 0]], [e, 0, 0], w); }
  else { b.poly([[-x, y, -z], [-x, y, z], [0, y + h, z], [0, y + h, -z]], [-h, x, 0], k); b.poly([[x, y, -z], [x, y, z], [0, y + h, z], [0, y + h, -z]], [h, x, 0], k); for (const e of [-1, 1]) b.poly([[-H.w / 2, y, e * H.d / 2], [H.w / 2, y, e * H.d / 2], [0, y + h * 0.93, e * H.d / 2]], [0, 0, e], w); } }
/** Glissière d'acier sur les grands axes, lisse en rondin ailleurs. */
const ACIER: Skin = { l: -1, c: [0.33, 0.34, 0.34], r: 0.5, m: 0.55 }, REFL: Skin = { l: -1, c: hex('#d9571a'), r: 0.25 };
const versGeo = (b: Geometrie): Geo | null => { const f = (a: number[]) => Float32Array.from(a); return b.idx.length ? { pos: f(b.pos), nor: f(b.nor), uv: f(b.uv), tint: f(b.tint), data: f(b.data), idx: Uint32Array.from(b.idx) } : null; };
function glissiere(b: Geometrie, r: G.Route, i: number, side: number, premier: boolean, dernier: boolean, ox: number, oz: number, acier: boolean) {
  const a = r.samples[i]!, c = r.samples[i + 1]!, o = (r.half + 0.8) * side; b.at(0, 0, 0); const P = (q: G.Echantillon, w: number, y: number): V3 => [q.x - ox + q.tz * (o + w * side), q.y + y, q.z - oz - q.tx * (o + w * side)], b0 = premier ? 0.5 : 0, b1 = dernier ? 0.5 : 0;
  if (acier) { const p: [number, number][] = [[0, 0.44], [-0.05, 0.5], [0, 0.57], [0, 0.6], [-0.05, 0.67], [0, 0.74]]; for (let k = 0; k < p.length - 1; k++) { const [w0, y0] = p[k]!, [w1, y1] = p[k + 1]!, n: V3 = [-a.tz * side * (y1 - y0), (w1 - w0) * -1, a.tx * side * (y1 - y0)]; b.poly([P(a, w0, y0 - b0), P(c, w0, y0 - b1), P(c, w1, y1 - b1), P(a, w1, y1 - b0)], n, ACIER); b.poly([P(a, w0 + 0.012, y0 - b0), P(c, w0 + 0.012, y0 - b1), P(c, w1 + 0.012, y1 - b1), P(a, w1 + 0.012, y1 - b0)], [-n[0], -n[1], -n[2]], ACIER); } }
  else { const v = hash2(i >> 1, r.index, 5), k: Skin = { l: 10, c: [0.34 + v * 0.16, 0.29 + v * 0.13, 0.225 + v * 0.1], r: 0.95 }; b.tube(P(a, 0, 0.62 - b0), P(c, 0, 0.62 - b1), 0.115, 0.115, 8, k); }
  if (i % 2 === 0) { const [x, y, z] = P(a, 0.16, 0); b.at(x, y, z, Math.atan2(a.tx, a.tz)); if (acier) b.box(0, -0.6, 0, 0.06, 1.32, 0.12, ACIER); else b.tube([0, -0.7, 0], [0, 0.78, 0], 0.1, 0.09, 7, { l: 10, c: [0.4, 0.34, 0.26], r: 0.95 }, true); if (i % 12 === 0) b.box(-0.24 * side, 0.6, 0, 0.02, 0.09, 0.07, REFL); }
}
