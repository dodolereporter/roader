/**
 * Végétation ligneuse d'une cellule de 128 m : bois denses à lisières franches et clairières, haies des parcelles, alignements au bord des routes,
 * ripisylve, vergers, bosquets et arbres isolés. Même semis pour le serveur (troncs) et le client (image).
 * Seules opérations permises : + - * / sqrt floor (voir maths.ts).
 */
import { fbm, hash2, smooth, vnoise } from '../noise.ts';
import type { Tree } from '../statics.ts';
import { solCanton, type Canton } from './canton.ts';
import type { Echantillon } from './chemin.ts';
import type { Decor } from './decor.ts';
import { BIOMES, NB, type Biome } from './biomes.ts';
import { sinCos } from './maths.ts';
import { pt } from './relief.ts';

/** Espèces semées. L'ordre est un contrat : le rendu les associe à ses modèles par leur nom. */
export const FLORE = ['epicea', 'pin', 'cypres', 'hetre', 'chene', 'platane', 'noisetier', 'saule_buisson', 'cornouiller', 'buis', 'meleze', 'bouleau', 'peuplier', 'saule', 'olivier', 'pin_parasol', 'palmier', 'acacia', 'mort', 'genevrier', 'roseau', 'garrigue', 'cactus', 'fruitier', 'vigne', 'epicea_jeune', 'pin_jeune', 'hetre_jeune', 'chene_jeune'] as const;
export type EspeceFlore = (typeof FLORE)[number];
/** Hauteur adulte en mètres et silhouette de référence : 0 résineux (taille 1 = 13,2 m), 1 feuillu (9,3 m), 2 buisson sans tronc (1,7 m). */
export const PORT: Record<EspeceFlore, [number, 0 | 1 | 2]> = { epicea: [19, 0], pin: [15, 0], cypres: [11, 0], hetre: [18, 1], chene: [13.5, 1], platane: [16, 1], noisetier: [2.6, 2], saule_buisson: [2, 2], cornouiller: [1.7, 2], buis: [1.2, 2], meleze: [18, 0], bouleau: [13, 1], peuplier: [21, 1], saule: [10, 1], olivier: [5, 1], pin_parasol: [13, 0], palmier: [10, 0], acacia: [6.5, 1], mort: [8, 0], genevrier: [2.2, 2], roseau: [2.2, 2], garrigue: [0.9, 2], cactus: [2.4, 2], fruitier: [4.6, 1], vigne: [1.3, 2], epicea_jeune: [4.4, 0], pin_jeune: [4.6, 0], hetre_jeune: [5.2, 1], chene_jeune: [4.8, 1] };
/** Espèces semées mais encore sans modèle : ni image ni tronc solide, sinon on heurterait un arbre invisible. Les ôter d'ici en les branchant (docs/ESPECES.md). */
export const SANS_IMAGE: ReadonlySet<EspeceFlore> = new Set<EspeceFlore>();
const REF = [13.2, 9.3, 1.7];
export interface Arbre extends Tree { espece: EspeceFlore }

// ------------------------------------------------------------- parcellaire
/** Parcelles : trame tournée et ondulée, partagée avec la peinture des champs (render/continent). */
export const PARCELLE = { a: 256, b: 160, cos: 0.8, sin: 0.6, onde: 18, periode: 2048 } as const;
export interface Parcelle { i: number; j: number; /** distance à la limite la plus proche */ bord: number; /** position dans la parcelle */ u: number; v: number; h: number }
export function parcelleEn(x: number, z: number, seed: number): Parcelle {
  const P = PARCELLE, p0 = x * P.cos + z * P.sin, q0 = z * P.cos - x * P.sin, p = p0 + sinCos(q0 / P.periode * 6.283185307179586 * 3)[0] * P.onde, q = q0 + sinCos(p0 / P.periode * 6.283185307179586 * 2)[0] * P.onde;
  const i = Math.floor(p / P.a), j = Math.floor(q / P.b), u = p - i * P.a, v = q - j * P.b; return { i, j, u, v, bord: Math.min(u, P.a - u, v, P.b - v), h: hash2(i, j, seed + 1901) };
}

interface Peuplement { /** arbres par hectare au cœur des bois */ bois: number; /** part du pays couverte par les bois, clairières déduites */ part: number; /** arbres isolés par hectare hors des bois */ isoles: number; /** buissons par hectare : sous bois, à découvert */ sous: number; landes: number; /** part de jeunes arbres dans les bois */ jeunes: number; haies: number; allees: number; rives: number; essences: [EspeceFlore, number][]; ouvertes?: [EspeceFlore, number][]; buissons: [EspeceFlore, number][]; rive: [EspeceFlore, number][]; /** taille relative */ t: number }
const pe = (o: Partial<Peuplement> & Pick<Peuplement, 'essences' | 'buissons'>): Peuplement => ({ bois: 0, part: 0, isoles: 0, sous: 0, landes: 0, jeunes: 0.2, haies: 0, allees: 0, rives: 0.5, rive: [['saule', 3], ['peuplier', 2], ['saule_buisson', 3]], t: 1, ...o });
export const PEUPLEMENTS: Record<Biome, Peuplement> = {
  foret: pe({ bois: 370, part: 0.86, isoles: 14, sous: 90, landes: 60, jeunes: 0.27, essences: [['epicea', 5], ['hetre', 4], ['pin', 1.5], ['chene', 1.5]], buissons: [['noisetier', 3], ['cornouiller', 1], ['buis', 1]] }),
  montagne: pe({ bois: 285, part: 0.74, isoles: 10, sous: 50, landes: 40, jeunes: 0.24, essences: [['epicea', 6], ['hetre', 2.4], ['pin', 1.2], ['meleze', 1.2]], ouvertes: [['epicea', 2], ['hetre', 2], ['bouleau', 1]], buissons: [['noisetier', 2], ['buis', 2], ['genevrier', 1]] }),
  haute: pe({ bois: 210, part: 0.42, isoles: 5, sous: 26, landes: 26, jeunes: 0.3, essences: [['epicea', 4], ['meleze', 3], ['pin', 2]], buissons: [['genevrier', 3], ['buis', 1]], t: 0.82 }),
  bocage: pe({ bois: 260, part: 0.17, isoles: 1.6, sous: 80, landes: 3, haies: 0.92, allees: 0.12, rives: 0.8, essences: [['chene', 5], ['hetre', 3], ['bouleau', 1]], buissons: [['noisetier', 3], ['cornouiller', 2]] }),
  plaine: pe({ bois: 240, part: 0.05, isoles: 0.45, sous: 60, landes: 1, haies: 0.1, allees: 0.45, rives: 0.85, essences: [['chene', 4], ['peuplier', 2], ['hetre', 1]], buissons: [['noisetier', 2], ['cornouiller', 2]] }),
  mediterranee: pe({ bois: 190, part: 0.36, isoles: 13, sous: 130, landes: 120, haies: 0.16, allees: 0.28, rives: 0.6, essences: [['pin', 3], ['pin_parasol', 3], ['chene', 2]], ouvertes: [['olivier', 3], ['cypres', 1.6], ['pin_parasol', 1.4], ['chene', 1]], buissons: [['garrigue', 5], ['buis', 2], ['genevrier', 1]], t: 0.82 }),
  falaises: pe({ bois: 150, part: 0.07, isoles: 1.6, sous: 60, landes: 26, haies: 0.3, rives: 0.4, essences: [['pin', 3], ['chene', 2]], buissons: [['garrigue', 3], ['buis', 2], ['cornouiller', 1]], t: 0.6 }),
  plages: pe({ bois: 220, part: 0.36, isoles: 4, sous: 50, landes: 46, haies: 0.05, allees: 0.1, essences: [['pin', 5], ['pin_parasol', 2]], buissons: [['garrigue', 3], ['genevrier', 1]], t: 0.85 }),
  delta: pe({ bois: 200, part: 0.16, isoles: 3, sous: 70, landes: 60, haies: 0.35, allees: 0.2, rives: 1, essences: [['saule', 4], ['peuplier', 3], ['bouleau', 1]], buissons: [['roseau', 5], ['saule_buisson', 3]] }),
  steppe: pe({ bois: 60, part: 0.1, isoles: 1.7, sous: 24, landes: 13, rives: 0.4, essences: [['acacia', 1]], buissons: [['genevrier', 1], ['garrigue', 3]], rive: [['acacia', 2], ['saule_buisson', 2]] }),
  toundra: pe({ bois: 130, part: 0.15, isoles: 1.5, sous: 34, landes: 22, rives: 0.25, essences: [['bouleau', 2], ['epicea', 3]], buissons: [['saule_buisson', 3], ['genevrier', 1]], rive: [['bouleau', 1], ['saule_buisson', 4]], t: 0.48 }),
  volcan: pe({ bois: 200, part: 0.3, isoles: 4, sous: 40, landes: 22, essences: [['pin', 4], ['hetre', 1.5], ['mort', 1]], ouvertes: [['mort', 3], ['pin', 1]], buissons: [['garrigue', 3], ['genevrier', 2]], t: 0.75 }),
  dunes: pe({ bois: 0, part: 0, isoles: 0.05, landes: 1.4, rives: 0.8, essences: [['acacia', 1]], buissons: [['garrigue', 1]], rive: [['palmier', 5], ['garrigue', 2]] }),
  canyon: pe({ bois: 40, part: 0.04, isoles: 0.9, landes: 14, sous: 10, rives: 0.55, essences: [['genevrier', 1], ['pin', 1]], ouvertes: [['pin', 1], ['mort', 0.6]], buissons: [['garrigue', 4], ['genevrier', 2], ['cactus', 1]], rive: [['peuplier', 3], ['saule_buisson', 3]], t: 0.6 }),
  saline: pe({ landes: 0.6, rives: 0.1, essences: [['mort', 1]], buissons: [['garrigue', 1]], rive: [['roseau', 1]] }),
};
const tire = (l: [EspeceFlore, number][], u: number): EspeceFlore => { let s = 0; for (const e of l) s += e[1]; u *= s; for (const e of l) if ((u -= e[1]) < 0) return e[0]; return l[l.length - 1]![0]; };
/** Vrai si une cime à l'altitude `cime` couperait la vue d'un belvédère : éventail de 35° de part et d'autre de l'axe, sous la ligne qui va de l'œil au sujet. */
function masque(c: Canton, x: number, z: number, cime: number): boolean { for (const l of c.lieux) if (l.vue && l.genre === 'belvedere') { const dx = x - l.x, dz = z - l.z, a = dx * l.dx + dz * l.dz, d2 = dx * dx + dz * dz; if (a <= 0 || d2 > 810000 || a * a < d2 * 0.671 || a > l.vue.dist) continue; const oeil = l.y + 1.6; if (cime > oeil - 0.8 + (l.vue.y + 2 - oeil) * a / l.vue.dist) return true; } return false; }
const JEUNE: Partial<Record<EspeceFlore, EspeceFlore>> = { epicea: 'epicea_jeune', pin: 'pin_jeune', meleze: 'epicea_jeune', hetre: 'hetre_jeune', chene: 'chene_jeune' };

export const MAILLE_ARBRES = 128;
/** Rang d'un arbre dans l'éclaircissage lointain, 0..1 : les sous-ensembles s'emboîtent, rien ne change de place en approchant. */
export const tirage = (x: number, z: number) => hash2(Math.floor(x * 8), Math.floor(z * 8), 55);
type Cantons = (x: number, z: number) => { c: Canton; d: Decor };
export function planter(cx: number, cz: number, seed: number, cantonEn: Cantons, poids: (x: number, z: number, o: Float64Array) => number, temperature: (x: number, z: number, y: number) => number, /** au loin : seulement cette part des arbres, tirée par `tirage`, sans buissons ni bord de route */ part = 1): Arbre[] {
  const out: Arbre[] = [], M = MAILLE_ARBRES, x0 = cx * M, z0 = cz * M, W = new Float64Array(NB), dom = poids(x0 + M / 2, z0 + M / 2, W), sel = W[BIOMES.indexOf('saline')]!;
  // une frontière de biome se mélange arbre par arbre : chaque candidat tire son biome selon les poids
  const melange = (u: number): Peuplement => { for (let k = 0; k < NB; k++) if ((u -= W[k]!) < 0) return PEUPLEMENTS[BIOMES[k]!]; return PEUPLEMENTS[BIOMES[dom]!]; };
  if (![...W].some((w, k) => { const p = PEUPLEMENTS[BIOMES[k]!]; return w > 0.02 && p.bois + p.isoles + p.landes + p.rives > 0; })) return out;
  /** Contrôles communs : route, eau, replats, murs, pente. Rend l'altitude, ou NaN. */
  const place = (x: number, z: number, marge: number, pente: number, tronc: boolean): number => {
    const { c, d } = cantonEn(x, z), g = solCanton(c, x, z), eau = pt.eau; if (g.road < 24 + marge && c.index.bord(x, z, marge, (_, q) => !q.tunnel && Math.abs(q.y - g.y) < 14)) return NaN; if (g.zone && g.road < 6.5) return NaN;
    if (eau < 1.4) return NaN; if (masque(c, x, z, g.y + (tronc ? 17 : 2.6))) return NaN; if (tronc && temperature(x, z, g.y) < -3.5) return NaN;
    for (const p of c.plats) if ((x - p.x) * (x - p.x) + (z - p.z) * (z - p.z) < (p.r + 2) * (p.r + 2)) return NaN;
    // fenêtre de vue : du côté de l'aire, pas de grand arbre entre la chaussée et son signal, sur 140 m de part et d'autre
    if (tronc) for (const p of c.plats) if (p.aire) { const dx = x - p.x, dz = z - p.z, u = Math.abs(dx * p.aire.lz - dz * p.aire.lx - p.aire.p.sens * 3.6), v = dx * p.aire.lx + dz * p.aire.lz; if (u < 140 && v > -36 - u * 0.05 && v < -20 + Math.min(4, u * 0.05)) return NaN; }
    if (tronc) for (const q of d.jardins) { const dx = x - q.x, dz = z - q.z; if (Math.abs(dx) + Math.abs(dz) > q.w + q.d + 2) continue; const [s, k] = sinCos(q.yaw); const u = Math.abs(dx * k - dz * s) - q.w / 2, v = Math.abs(dx * s + dz * k) - q.d / 2; if (u < 1 && v < 1 && !(q.ouvert && u < -1.2 && v < -1.2)) return NaN; }
    for (const q of d.batiments) { const m = tronc ? 3 : 1, dx = x - q.x, dz = z - q.z, r = q.w + q.d; if (dx * dx + dz * dz > r * r) continue; const [s, k] = sinCos(q.yaw); if (Math.abs(dx * k - dz * s) < q.w / 2 + m && Math.abs(dx * s + dz * k) < q.d / 2 + m) return NaN; }
    const sl = Math.abs(solCanton(c, x + 3, z).y - g.y) + Math.abs(solCanton(c, x, z + 3).y - g.y); return sl > pente ? NaN : g.y;
  };
  /** Route du rivage : entre la chaussée et la mer, le bois s'efface par longues fenêtres ; quelques troncs restent en premier plan. */
  let cotieres: { q: Echantillon; d: number; o: number }[] | null = null;
  const large = (x: number, z: number, arbre: boolean): boolean => {
    if (!cotieres) { cotieres = []; const vus = new Set<Canton>(); for (const [a, b] of [[0, 0], [M, 0], [0, M], [M, M]] as const) vus.add(cantonEn(x0 + a, z0 + b).c); for (const c of vus) if (c.T.H.A.littoral(c.i, c.j)) for (const r of c.routes) if (r.rang === 'principale') for (let k = 0; k < r.samples.length; k += 5) { const q = r.samples[k]!; if (q.tunnel || q.x < x0 - 260 || q.x > x0 + M + 260 || q.z < z0 - 260 || q.z > z0 + M + 260) continue; const d = c.T.H.rivage(q.x, q.z); if (d < 430) cotieres.push({ q, d, o: Math.floor(r.samples[0]!.x) }); } }
    if (!cotieres.length) return false; let bd = 260 * 260, n: { q: Echantillon; d: number; o: number } | null = null; for (const e of cotieres) { const dx = e.q.x - x, dz = e.q.z - z, d = dx * dx + dz * dz; if (d < bd) { bd = d; n = e; } }
    if (!n || (!arbre && bd > 256) || vnoise(n.q.s / 260 + n.o, 0.5, seed + 1913) < 0.26 || hash2(Math.floor(x * 4), Math.floor(z * 4), seed + 1914) < 0.012) return false; const c = cantonEn(x, z).c; return c.T.H.rivage(x, z) < n.d - 3;
  };
  const poser = (x: number, y: number, z: number, e: EspeceFlore, taille: number, a: number, b: number) => { const [h, k] = PORT[e]; if (large(x, z, k !== 2)) return; out.push({ x, y: y - (k === 2 ? 0.05 : 0.15), z, s: h / REF[k]! * taille * (0.78 + hash2(a, b, seed + 65) * 0.46), yaw: hash2(a, b, seed + 61) * 6.28, kind: k, espece: e }); };
  /** Une route sur quelques-unes s'ouvre : tous les 420 m environ, 110 m de lisière reculée d'un seul côté, vers la vallée. */
  const vue = (c: Canton, x: number, z: number): boolean => { const n = c.index.proche(x, z, 46); if (!n || n.route.rang !== 'principale') return false; const q = n.route.samples[n.i]!, k = Math.floor(q.s / 420), h = hash2(k, Math.floor(n.route.samples[0]!.x), seed + 1911); if (h < 0.3 || q.s - k * 420 > 110) return false; const cote = (x - q.x) * q.tz - (z - q.z) * q.tx > 0 ? 1 : -1, sol = (s: number) => solCanton(c, q.x + q.tz * 40 * s, q.z - q.tx * 40 * s).y; return cote === (sol(1) < sol(-1) ? 1 : -1); };

  // --- Bois, sous-bois, landes : trame de 4 m
  const n = 32, st = M / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const a = cx * n + i, b = cz * n + j, x = x0 + (i + hash2(a, b, seed + 71)) * st, z = z0 + (j + hash2(a, b, seed + 62)) * st, P = part < 1 && tirage(x, z) >= part ? null : melange(hash2(a, b, seed + 72)), u = hash2(a, b, seed + 64), HA = st * st / 1e4;
    if (!P) continue;
    // le masque des bois vaut 0 ou 1 à 8 m près : lisières nettes ; clairières de 40 à 90 m à l'intérieur
    let dedans = 0; if (P.part > 0) { const f = fbm(x / 260, z / 260, 3, seed + 63), s = 0.5 + (0.5 - P.part) * 0.44, l = 0.012; dedans = P.part > 0.84 ? 1 : smooth(s - l, s + l, f); if (dedans > 0 && clairiere(x, z, seed)) dedans = 0; }
    const coeur = P.bois * (0.72 + 0.56 * vnoise(x / 33, z / 33, seed + 74)), arbres = dedans * coeur + (1 - dedans) * P.isoles, bas = dedans * P.sous + (1 - dedans) * P.landes * (0.2 + 2.2 * smooth(0.45, 0.72, vnoise(x / 27, z / 27, seed + 75))), pa = arbres * HA, pb = pa + bas * HA; if (u >= (part < 1 ? pa : pb)) continue;
    const arbre = u < pa, h = hash2(a, b, seed + 66), par = P.haies > 0 && dedans < 0.5 ? parcelleEn(x, z, seed) : null; if (arbre && par && par.bord > 9 && par.h < 0.8 && P.isoles < 3) continue; // les champs restent libres : l'arbre isolé se tient près des limites
    const jeune = arbre && dedans > 0.5 && hash2(a, b, seed + 76) < P.jeunes, y = place(x, z, arbre ? (jeune ? 3.4 : 4.6) : 2.7, arbre ? 4.4 /* guère plus de 45° : au-delà, la roche est nue */ : 6.6, arbre); if (y !== y) continue;
    if (arbre && vue(cantonEn(x, z).c, x, z)) continue; if (arbre && hash2(a, b, seed + 1921) < smooth(0.08, 0.45, sel)) continue; // le sel gagne : le bois s'éclaircit, puis ne laisse que des troncs secs
    let e = arbre ? tire(dedans > 0.5 ? P.essences : P.ouvertes ?? P.essences, (hash2(Math.floor(x / 19), Math.floor(z / 19), seed + 77) * 0.6 + h * 0.4 + vnoise(x / 150, z / 150, seed + 78)) % 1) : tire(P.buissons, h);
    // étagement : le feuillu cède au résineux en montant, puis tout rapetisse à la limite des arbres
    let t = P.t; if (arbre) { const T = temperature(x, z, y); if (T < 4.5 && (e === 'hetre' || e === 'chene')) e = T < 2.5 || h < 0.7 ? 'epicea' : 'bouleau'; if (T < 1 && e === 'epicea' && h > 0.55) e = 'meleze'; t *= 0.42 + 0.58 * smooth(-3.6, 1.2, T); if (dedans > 0.5 && dedans < 1) t *= 0.8; }
    if (arbre && hash2(a, b, seed + 1922) < smooth(0.1, 0.34, sel)) e = 'mort';
    if (jeune && JEUNE[e]) { e = JEUNE[e]!; t = Math.max(0.6, t) * (0.7 + 0.6 * hash2(a, b, seed + 79)); } poser(x, y, z, e, t, a, b);
  }

  // --- Limites de parcelles, vergers, vignes : trame suivie le long des axes des champs
  const Pd = PEUPLEMENTS[BIOMES[dom]!], b0 = BIOMES[dom]!; const L = PARCELLE, na = 3; // pas de 3 m
  if (Pd.haies > 0) for (let i = 0; i < Math.floor(M / na) + 1; i++) for (let j = 0; j < Math.floor(M / na) + 1; j++) {
    const gx = Math.floor(x0 / na) + i, gz = Math.floor(z0 / na) + j, x = gx * na + hash2(gx, gz, seed + 81) * 2.2, z = gz * na + hash2(gx, gz, seed + 82) * 2.2; if (x < x0 || x >= x0 + M || z < z0 || z >= z0 + M) continue; const q = parcelleEn(x, z, seed);
    const r = hash2(gx, gz, seed + 83); if (part < 1 && (r >= 0.17 || tirage(x, z) >= part)) continue;
    if (q.bord < 1.7) { // une limite porte ou non sa haie, sur toute sa longueur ; quelques passages
      const v = Math.min(q.v, L.b - q.v) < Math.min(q.u, L.a - q.u), lim = v ? hash2(q.i, q.j + (q.v > L.b / 2 ? 1 : 0), seed + 84) : hash2(q.i + (q.u > L.a / 2 ? 1 : 0), q.j, seed + 85); if (lim > Pd.haies || vnoise(x / 31, z / 31, seed + 86) > 0.8) continue;
      if (r > 0.8) continue; const y = place(x, z, 2.6, 6, r < 0.17); if (y !== y) continue; const e = r < 0.17 ? tire(b0 === 'mediterranee' ? [['cypres', 1]] : b0 === 'delta' ? [['peuplier', 2], ['saule', 2]] : Pd.essences, hash2(gx, gz, seed + 87)) : tire(Pd.buissons, hash2(gx, gz, seed + 88)); poser(x, y, z, e, r < 0.17 ? Pd.t * 0.85 : 1.05, gx + 7e5, gz);
    }
  }
  if (Pd.haies > 0) { // rangs réguliers : oliviers et vignes au sud, fruitiers au bocage
    const [pas, part, esp, tl]: [number, number, EspeceFlore, number] = b0 === 'mediterranee' ? [7, 0.36, 'olivier', 1] : [7, b0 === 'bocage' ? 0.09 : 0.025, 'fruitier', 1]; const vus = new Set<number>();
    for (let sx = 0; sx <= 4; sx++) for (let sz = 0; sz <= 4; sz++) { const q = parcelleEn(x0 + sx * 32, z0 + sz * 32, seed), k = q.i * 100003 + q.j; if (vus.has(k)) continue; vus.add(k); if (q.h < 0.8 || q.h > 0.8 + part * 0.2 * 2.6) continue;
      // la trame suit la parcelle : on inverse son ondulation, faible, par deux pas de point fixe
      for (let u = 7; u < L.a - 6; u += pas) for (let v = 7; v < L.b - 6; v += pas) { const p = q.i * L.a + u, w = q.j * L.b + v; let p0 = p, q0 = w; for (let k2 = 0; k2 < 3; k2++) { p0 = p - sinCos(q0 / L.periode * 6.283185307179586 * 3)[0] * L.onde; q0 = w - sinCos(p0 / L.periode * 6.283185307179586 * 2)[0] * L.onde; } const x = p0 * L.cos - q0 * L.sin, z = p0 * L.sin + q0 * L.cos; if (x < x0 || x >= x0 + M || z < z0 || z >= z0 + M) continue; const ga = Math.floor(p), gb = Math.floor(w); if (hash2(ga, gb, seed + 89) < 0.05 || (part < 1 && tirage(x, z) >= part)) continue; const y = place(x, z, 4, 4.5, true); if (y === y) poser(x, y, z, esp, tl, ga, gb + 5e5); } }
  }

  // --- Ripisylve : bande de 14 m au bord des eaux
  const cc = cantonEn(x0 + M / 2, z0 + M / 2).c; cc.T.nat(x0 + M / 2, z0 + M / 2);
  if (pt.eau < 150 && Pd.rives > 0) for (let i = 0; i < 40; i++) for (let j = 0; j < 40; j++) { const a = cx * 40 + i, b = cz * 40 + j, r = hash2(a, b, seed + 91), x = x0 + (i + hash2(a, b, seed + 92)) * 3.2, z = z0 + (j + hash2(a, b, seed + 93)) * 3.2; if (r > Pd.rives * 0.42 || (part < 1 && tirage(x, z) >= part)) continue; const c = cantonEn(x, z).c; c.T.nat(x, z); const e0 = pt.eau; if (e0 < 1.4 || e0 > 15 || r > Pd.rives * 0.42 * (1 - e0 / 18)) continue; if (vnoise(x / 60, z / 60, seed + 94) > (pt.lac < 30 ? 0.48 : 0.7)) continue; // berges ouvertes par endroits, surtout au bord des lacs
    const e = tire(Pd.rive, hash2(a, b, seed + 95)), y = place(x, z, 4, 5, PORT[e][1] !== 2); if (y === y) poser(x, y, z, e, Pd.t > 0.7 ? 0.95 : Pd.t * 1.2, a + 9e5, b); }

  // --- Vergers clos des bourgs, plantés par le décor
  { const vus = new Set<Decor>(); for (const [a, b] of [[0, 0], [M, 0], [0, M], [M, M]] as const) { const { d } = cantonEn(x0 + a * 0.999, z0 + b * 0.999); if (vus.has(d)) continue; vus.add(d);
    for (const q of d.vergers) { if (q.x < x0 || q.x >= x0 + M || q.z < z0 || q.z >= z0 + M || (part < 1 && tirage(q.x, q.z) >= part)) continue; const y = solCanton(cantonEn(q.x, q.z).c, q.x, q.z).y; poser(q.x, y, q.z, b0 === 'mediterranee' ? 'olivier' : 'fruitier', 1, Math.floor(q.x), Math.floor(q.z)); } } }

  // --- Alignements : platanes ou peupliers, des deux côtés, sur des kilomètres entiers
  if (Pd.allees > 0) { const vus = new Set<string>(); for (const { c } of [[0, 0], [M, 0], [0, M], [M, M]].map(([a, b]) => cantonEn(x0 + a! * 0.999, z0 + b! * 0.999))) for (const r of c.index.routes) { if (vus.has(r.id) || r.rang !== 'principale' || r.classe === 4 || r.bb[0] > x0 + M + 12 || r.bb[2] < x0 - 12 || r.bb[1] > z0 + M + 12 || r.bb[3] < z0 - 12) continue; vus.add(r.id); const S = r.samples, g = Math.floor(S[0]!.x) + Math.floor(S[0]!.z) * 3;
      for (let k = 3; k < S.length; k += 6) { const q = S[k]!; if (q.x < x0 - 12 || q.x > x0 + M + 12 || q.z < z0 - 12 || q.z > z0 + M + 12 || q.tunnel || q.pont) continue; if (hash2(Math.floor(q.s / 700), g, seed + 96) > Pd.allees) continue; for (const s of [1, -1]) { const o = s * (r.half + 3.1), x = q.x + q.tz * o, z = q.z - q.tx * o; if (x < x0 || x >= x0 + M || z < z0 || z >= z0 + M || hash2(k, g + s, seed + 97) < 0.08 || (part < 1 && tirage(x, z) >= part)) continue; const y = place(x, z, 2.7, 4, true); if (y === y) poser(x, y, z, b0 === 'mediterranee' && hash2(Math.floor(q.s / 700), g, seed + 98) < 0.4 ? 'cypres' : b0 === 'delta' ? 'peuplier' : 'platane', 0.9, k + 3e6, g + s); } } } }
  return out;
}
/** Clairières de 40 à 90 m : bruit tourné puis tordu, sans quoi leurs bords suivent la trame. */
function clairiere(x: number, z: number, seed: number): boolean { const u = (x * 0.8 + z * 0.6) / 74, v = (z * 0.8 - x * 0.6) / 74; if (vnoise(u, v, seed + 73) < 0.6) return false; return vnoise(u, v, seed + 73) * 0.72 + vnoise(u * 2.7 + 5.3, v * 2.7 + 1.9, seed + 70) * 0.28 > 0.755; }
/** Part boisée 0..1 en un point, sans arbres isolés : peint le sous-bois et la canopée lointaine. `st` : mètres par maille ; au loin, lisières plus douces et clairières fondues dans la moyenne. */
export function boise(x: number, z: number, seed: number, W: Float64Array, st = 4): number { let o = 0; const l = 0.012 + Math.max(0, st - 4) * 0.0012, cl = st > 8 ? 0.94 : clairiere(x, z, seed) ? 0.15 : 1; for (let k = 0; k < NB; k++) { const w = W[k]!; if (w < 0.02) continue; const P = PEUPLEMENTS[BIOMES[k]!]; if (!P.part) continue; const s = 0.5 + (0.5 - P.part) * 0.44; o += w * Math.min(1, P.bois / 220) * (P.part > 0.84 ? 1 : smooth(s - l, s + l, fbm(x / 260, z / 260, 3, seed + 63))) * cl; } return o; }
