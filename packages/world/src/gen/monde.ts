/** Façade du générateur : un seul monde, interrogé par zone. Tout est paresseux, mis en cache et libérable. */
import { hash2 } from '../noise.ts';
import type { Box, Roof, Sign } from '../statics.ts';
import { construireAtlas, GRAINE_PRODUCTION, type Atlas, type Classe } from './atlas.ts';
import { solCanton, Reseau, type Canton, type Lieu, type Pole, type SolTerrasse } from './canton.ts';
import type { Echantillon, Route } from './chemin.ts';
import { BIOMES, FICHES, NB, R, type Biome, type Fiche } from './biomes.ts';
import { type Decor, type Glissiere, type Maison, type Place } from './decor.ts';
import { decorDe } from './greffe.ts';
import { planter, type Arbre } from './flore.ts';
import { type Ouvrage } from './ouvrages.ts';
import { sitesDe, type SiteADecorer } from './sites.ts';
import { voirieDe, type Voirie } from './voirie.ts';
import { chausseesDe, type Chaussees } from './chaussees.ts';
import { composer, type Quetes } from './quetes.ts';
import { Cache, Tas } from './maths.ts';
import { pt, type Terrain } from './relief.ts';

/** Distance à la chaussée sous laquelle `nearestRoad` répond toujours exactement. */
const MAILLE = 128;
export interface Proche { road: Route; sample: Echantillon; dist: number; side: number }
export interface Itineraire { poles: Pole[]; routes: { id: string; long: number; classe: Classe }[]; /** aux échangeurs : bretelles et pont à emprunter, dans l'ordre et dans le sens de la marche */ bretelles: { pole: string; ids: string[] }[]; long: number; /** minutes à la vitesse usuelle de chaque classe */ minutes: number }

/** Allure usuelle en km/h, par classe : —, communale ou piste, départementale, nationale, autoroute. */
const ALLURE = [1, 42, 62, 80, 108], POIDS = { court: [1, 1, 1, 1, 1], rapide: ALLURE.map((v) => 60 / v), tranquille: [1, 1, 1.05, 1.9, 6] };
export interface Arrivee { id: string; i: number; j: number; aire: Lieu; places: Place[]; decouverte: { id: string; label: string; dist: number }; missions: string[] }

export class MondeGen {
  readonly atlas: Atlas; readonly R: Reseau; readonly graine: number;
  /** Canton par maille de 128 m ; null = maille partagée entre plusieurs cantons. */
  private carte = new Map<number, Canton | null>(); private arbres = new Cache<Arbre[]>(260); private decors = new Cache<Decor>(48); private quetesC = new Cache<Quetes>(48); private rubans = new Cache<Chaussees>(40);
  constructor(o: { graine?: number; atlas?: Atlas; cote?: number } = {}) { this.atlas = o.atlas ?? construireAtlas(o.graine ?? GRAINE_PRODUCTION, o.cote); this.graine = this.atlas.seed; this.R = new Reseau(this.atlas); }

  // ------------------------------------------------------------- repérage
  coordsCanton(x: number, z: number): [number, number] { return this.atlas.T.canton(x, z); }
  canton(i: number, j: number): Canton { return this.R.canton(i, j); }
  cantonEn(x: number, z: number): Canton {
    const a = Math.floor(x / MAILLE), b = Math.floor(z / MAILLE), k = (a + 1048576) * 2097152 + b + 1048576, c = this.carte.get(k); if (c) return c;
    if (c === null) { const [i, j] = this.atlas.T.canton(x, z); return this.R.canton(i, j); }
    const T = this.atlas.T, e = 0.01, p = T.canton(a * MAILLE + e, b * MAILLE + e), un = [[1, 0], [0, 1], [1, 1]].every(([u, v]) => { const q = T.canton((a + u!) * MAILLE - (u ? e : -e), (b + v!) * MAILLE - (v ? e : -e)); return q[0] === p[0] && q[1] === p[1]; });
    if (this.carte.size > 60000) this.carte.clear(); if (un) { const n = this.R.canton(p[0], p[1]); this.carte.set(k, n); return n; } this.carte.set(k, null); const [i, j] = T.canton(x, z); return this.R.canton(i, j);
  }
  /** Cantons dont l'emprise touche une zone. */
  cantonsDans(x0: number, z0: number, x1: number, z1: number): Canton[] { return this.coordsDans(x0, z0, x1, z1).map(([i, j]) => this.R.canton(i, j)); }
  coordsDans(x0: number, z0: number, x1: number, z1: number): [number, number][] {
    const m = new Map<string, [number, number]>(), P = 1200; for (let z = z0; ; z = Math.min(z1, z + P)) { for (let x = x0; ; x = Math.min(x1, x + P)) { const c = this.atlas.T.canton(x, z); m.set(c[0] + ',' + c[1], c); if (x >= x1) break; } if (z >= z1) break; }
    return [...m.values()].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  }

  /** Terrain naturel, sans construire routes ni bourgs : pour l'horizon. Remplit `pt`. */
  naturel(x: number, z: number): number { return this.terrainEn(x, z).nat(x, z); }
  private terrainEn(x: number, z: number): Terrain { const [i, j] = this.atlas.T.canton(x, z), d = this.dernier; if (!d || d.i !== i || d.j !== j) return (this.dernier = { i, j, T: this.R.socle(i, j).T }).T; return d.T; }
  private dernier: { i: number; j: number; T: Terrain } | null = null;

  // ------------------------------------------------------------- sol
  /** Terrain terrassé : la surface que l'on voit et que l'on touche. Même contrat que ground() de roads.ts. */
  ground(x: number, z: number): SolTerrasse { return solCanton(this.cantonEn(x, z), x, z); }
  /** Altitude carrossable : dessus du ruban sur la route, terrain ailleurs. */
  surfaceY(x: number, z: number): number { const g = this.ground(x, z), r = this.nearestRoad(x, z, 8); return r && r.dist < r.road.half && !r.sample.tunnel ? Math.max(g.y, r.sample.y) : g.y; }
  /** Route la plus proche, à 64 m au plus. Donner `y` lève l'ambiguïté entre deux chaussées superposées. */
  nearestRoad(x: number, z: number, max = 40, y?: number): Proche | null { const n = this.cantonEn(x, z).index.proche(x, z, Math.min(64, max), y === undefined ? undefined : (_, q) => Math.abs(q.y - y) < 4); if (!n) return null; const q = n.route.samples[n.i]!; return { road: n.route, sample: q, dist: n.dist, side: (x - q.x) * q.tz - (z - q.z) * q.tx }; }
  /** Toutes les surfaces roulables superposées en un point, de bas en haut : tunnel, chaussée, tablier. `ground` reste le terrain. */
  surfacesEn(x: number, z: number): { y: number; route: Route; sample: Echantillon }[] { const c = this.cantonEn(x, z), o: { y: number; route: Route; sample: Echantillon }[] = []; for (const r of new Set((c.index.autour(x, z) ?? []).map((v) => c.index.routes[Math.floor(v / 65536)]!))) { const n = c.index.proche(x, z, r.half, (w) => w === r); if (n) { const q = r.samples[n.i]!; o.push({ y: q.y, route: r, sample: q }); } } return o.sort((a, b) => a.y - b.y); }
  /** Eau au point : niveau de la surface et distance signée au bord (négative dans l'eau). Lit le terrain nu : ni route ni bourg à construire. */
  eau(x: number, z: number): { niveau: number; dist: number; profondeur: number } | null { const y = this.terrainEn(x, z).nat(x, z); return pt.eau < 900 ? { niveau: pt.niveau, dist: pt.eau, profondeur: pt.eau < 4 ? Math.max(0, pt.niveau - y) : 0 } : null; }
  biome(x: number, z: number): Biome { return this.atlas.biome(x, z); }
  poidsBiomes(x: number, z: number): Record<Biome, number> { const w = new Float64Array(NB); this.atlas.poids(x, z, w); return Object.fromEntries(BIOMES.map((c, k) => [c, w[k]!])) as Record<Biome, number>; }

  /** Ambiance d'un point, pour le rendu, la météo et le son : mélange des fiches selon les poids. Rien n'est à deviner côté client. */
  ambiance(x: number, z: number, y = this.ground(x, z).y): { biome: Biome; teinte: [number, number, number]; temperature: number; humidite: number; /** neige au sol, 0..1 */ neige: number; meteo: Fiche['meteo']; vegetation: Fiche['vegetation'] } {
    const w = new Float64Array(NB), b = BIOMES[this.atlas.poids(x, z, w)]!, t = this.atlas.temperature(x, z, y), o = { teinte: [0, 0, 0] as [number, number, number], meteo: { pluie: 0, brume: 0, neige: 0, vent: 0, poussiere: 0, orage: 0 }, vegetation: { arbres: 0, buissons: 0, feuillus: 0 } };
    BIOMES.forEach((e, k) => { const p = w[k]!; if (!p) return; const f = FICHES[e]; for (let q = 0; q < 3; q++) o.teinte[q]! += p * f.teinte[q]!; for (const q of Object.keys(o.meteo) as (keyof Fiche['meteo'])[]) o.meteo[q] += p * f.meteo[q]; for (const q of Object.keys(o.vegetation) as (keyof Fiche['vegetation'])[]) o.vegetation[q] += p * f.vegetation[q]; });
    return { biome: b, temperature: t, humidite: this.atlas.humidite(x, z), neige: Math.max(0, Math.min(1, (1 - t) / 4)), ...o };
  }

  // ------------------------------------------------------------- contenu par zone
  routesDans(x0: number, z0: number, x1: number, z1: number): Route[] {
    const m = new Map<string, Route>(); for (const c of this.cantonsDans(x0, z0, x1, z1)) for (const r of c.routes) if (r.bb[0] <= x1 && r.bb[2] >= x0 && r.bb[1] <= z1 && r.bb[3] >= z0 && !(m.get(r.id)?.recule && !r.recule)) m.set(r.id, r); return [...m.values()];
  }
  lieuxDans(x0: number, z0: number, x1: number, z1: number): Lieu[] { return this.cantonsDans(x0, z0, x1, z1).flatMap((c) => c.lieux).filter((l) => l.x >= x0 && l.x < x1 && l.z >= z0 && l.z < z1); }

  /** Bâti, ouvrages, panneaux, lampes, glissières et stationnement d'un canton. */
  decor(i: number, j: number): Decor { return this.decors.get(i + ',' + j, () => decorDe(this.R, this.R.canton(i, j))); }
  /** Ponts, tunnels, galeries, corniches, murs, lacets, gués et passages dont le milieu est dans le canton. */
  ouvrages(i: number, j: number): Ouvrage[] { return this.decor(i, j).ouvrages; }
  /** Surface de chaussée d'un canton, découpée aux croisements : une seule surface par endroit. `pas` : 1 de près, 2, 4 ou 8 de loin. */
  chaussees(i: number, j: number, pas = 1): Chaussees { return this.rubans.get(`${i},${j},${pas}`, () => chausseesDe(this.R.canton(i, j), this.graine, pas)); }
  /** Fiches des lieux, jalons et bourg d'un canton, pour l'habillage. Lecture seule, non mises en cache. */
  sites(i: number, j: number): SiteADecorer[] { return sitesDe(this.R.canton(i, j), this.decor(i, j), this.graine); }
  /** Classe, voies, revêtement, marquage, vitesse conseillée d'un tronçon. */
  voirie(r: Route): Voirie { const m = r.samples[r.samples.length >> 1]!; return voirieDe(r, this.atlas.biome(m.x, m.z), this.graine); }
  /** Trouvailles, cachettes, indices, missions et état initial des bacs d'un canton. */
  quetes(i: number, j: number): Quetes { return this.quetesC.get(i + ',' + j, () => composer(this.R, this.R.fondation(i, j))); }
  /** Tout le contenu fixe d'une zone, chaque élément rendu par une seule zone d'un pavage : bornes basses comprises, hautes exclues. */
  statiquesDans(x0: number, z0: number, x1: number, z1: number): { boxes: Decor['boxes']; houses: Maison[]; roofs: Roof[]; signs: Sign[]; lamps: Decor['lamps']; places: Place[]; ponts: Decor['ponts']; plans: Decor['plans'] } {
    const f = <T extends { x: number; z: number }>(l: T[]) => l.filter((e) => e.x >= x0 && e.x < x1 && e.z >= z0 && e.z < z1), d = this.cantonsDans(x0 - 400, z0 - 400, x1 + 400, z1 + 400).map((c) => this.decor(c.i, c.j));
    return { boxes: d.flatMap((e) => f(e.boxes)), houses: d.flatMap((e) => f(e.houses)), roofs: d.flatMap((e) => f(e.roofs)), signs: d.flatMap((e) => f(e.signs)), lamps: d.flatMap((e) => f(e.lamps)), places: d.flatMap((e) => f(e.places)), ponts: d.flatMap((e) => f(e.ponts)), plans: d.flatMap((e) => e.plans.filter((p) => p.cadre.x >= x0 && p.cadre.x < x1 && p.cadre.z >= z0 && p.cadre.z < z1)) };
  }
  /** Glissières des cantons d'une zone, avec leur route. */
  glissieresDans(x0: number, z0: number, x1: number, z1: number): { g: Glissiere; road: Route }[] { return this.cantonsDans(x0, z0, x1, z1).flatMap((c) => this.decor(c.i, c.j).rails.map((g) => ({ g, road: c.routes.find((r) => r.id === g.route)! }))); }
  /** Arbres d'une cellule de 128 m, même contrat que treesIn(). */
  treesIn(cx: number, cz: number, part = 1): Arbre[] { const f = () => planter(cx, cz, this.graine, (x, z) => { const c = this.cantonEn(x, z); return { c, d: this.decor(c.i, c.j) }; }, (x, z, o) => this.atlas.poids(x, z, o), (x, z, y) => this.atlas.temperature(x, z, y), part); return part < 1 ? f() : this.arbres.get(cx + ',' + cz, f); }

  // ------------------------------------------------------------- arrivées
  /** Coin (en cantons) de la zone initiale, 20 x 20 cantons (environ 80 x 80 km) : la plus variée du continent, choisie d'après l'atlas. */
  zoneInitiale(): { i: number; j: number; n: number } {
    if (this.zone) return this.zone; const A = this.atlas, n = 20; let best = -1, bi = 0, bj = 0;
    for (let j = -A.h; j + n < A.n - A.h; j += 5) for (let i = -A.h; i + n < A.n - A.h; i += 5) { const vu = new Map<Biome, number>(); let hab = 0, b = 0; for (let q = 1; q < n; q += 3) for (let p = 1; p < n; p += 3) if (A.rang(i + p, j + q) !== 'aucun' && !A.littoral(i + p, j + q)) { hab++; const c = A.centre(i + p, j + q), k = A.biome(c[0], c[1]); vu.set(k, (vu.get(k) ?? 0) + 1); if (A.rang(i + p, j + q) === 'bourg') b++; } if (hab < 20) continue; let v = hash2(i, j, A.seed + 1601) * 0.8 + b * 0.05; for (const e of vu.values()) v += Math.min(1, e / 4); if (v > best) { best = v; bi = i; bj = j; } }
    return this.zone = { i: bi, j: bj, n };
  }
  private zone: { i: number; j: number; n: number } | null = null;
  /** Cantons de la zone initiale où une aire est attendue (bourgs), dans un ordre stable, dispersé dans l'espace. Ne génère aucun détail. */
  arriveesPossibles(): { i: number; j: number }[] { const z = this.zoneInitiale(), A = this.atlas, o: { i: number; j: number; h: number }[] = []; for (let q = 0; q < z.n; q++) for (let p = 0; p < z.n; p++) if (A.rang(z.i + p, z.j + q) === 'bourg') o.push({ i: z.i + p, j: z.j + q, h: hash2(z.i + p, z.j + q, A.seed + 1602) }); return o.sort((a, b) => a.h - b.h).map(({ i, j }) => ({ i, j })); }
  /** Détail d'une arrivée : aire praticable, places, première découverte proche. null si le canton n'a pas pu loger d'aire. */
  arrivee(i: number, j: number): Arrivee | null {
    const c = this.R.canton(i, j), aire = c.lieux.find((l) => l.genre === 'aire'); if (!aire) return null; const places = this.decor(i, j).places.filter((p) => p.lieu === aire.id), q = this.quetes(i, j); let dec: Arrivee['decouverte'] | null = null, bd = 1e12;
    for (const l of c.lieux) if (l !== aire) { const dx = l.x - aire.x, dz = l.z - aire.z, d = Math.sqrt(dx * dx + dz * dz); if (d < bd) { bd = d; dec = { id: l.id, label: l.label, dist: d }; } }
    return dec && places.length ? { id: `arrivee:${c.id}`, i, j, aire, places, decouverte: dec, missions: q.missions.map((m) => m.id) } : null;
  }
  /** Canton de la première soirée : bourg au bord d'un lac, garage, bac à réparer, motel, col et aire réunis, choisi par la graine seule. */
  premiereSoiree(): { i: number; j: number; arrivee: Arrivee } {
    if (this.soiree) return this.soiree; const z = this.zoneInitiale(), A = this.atlas, L: { i: number; j: number; n: number }[] = [];
    for (let j = z.j - 40; j < z.j + z.n + 40; j++) for (let i = z.i - 40; i < z.i + z.n + 40; i++) if (A.rang(i, j) === 'bourg') { const s = this.R.S.de(i, j); if (s.site !== 'rive') continue; const dx = i - z.i - z.n / 2, dz = j - z.j - z.n / 2; L.push({ i, j, n: Math.sqrt(dx * dx + dz * dz) }); } L.sort((a, b) => a.n - b.n || a.i - b.i || a.j - b.j);
    let repli: { i: number; j: number; arrivee: Arrivee; v: number } | null = null, vus = 0;
    for (const { i, j } of L) { if (!this.R.socle(i, j).pole.lac) continue; const c = this.R.canton(i, j); if (!c.bacs.length) continue; if (++vus > 60) break; const a = this.arrivee(i, j); if (!a || !this.quetes(i, j).missions.some((m) => m.genre === 'bac')) continue; const g = new Set(c.lieux.map((l) => l.genre)), v = +g.has('garage') + +g.has('motel') + +g.has('col'); if (v === 3) return this.soiree = { i, j, arrivee: a }; if (!repli || v > repli.v) repli = { i, j, arrivee: a, v }; }
    if (!repli) throw new Error('Aucun bourg de départ : graine à écarter'); return this.soiree = repli;
  }
  private soiree: { i: number; j: number; arrivee: Arrivee } | null = null;

  // ------------------------------------------------------------- itinéraires
  /** Itinéraire entre deux cantons par les routes principales : le plus court, le plus rapide (autoroutes et nationales) ou le plus tranquille (petites routes). Longueurs mesurées le long de la chaussée. */
  itineraire(a: [number, number], b: [number, number], mode: 'court' | 'rapide' | 'tranquille' = 'court', limite = 60000, /** suite de cantons imposée, voisins deux à deux : pas de recherche */ suivie?: [number, number][]): Itineraire | null {
    const A = this.atlas, W = POIDS[mode], wm = Math.min(...W.slice(1)), M = A.m, h = A.h, id = (i: number, j: number) => (j + h) * M + i + h, but = id(b[0], b[1]), dist = new Map<number, number>([[id(a[0], a[1]), 0]]), prev = new Map<number, number>(), t = new Tas(), cb = A.centre(b[0], b[1]), clos = new Set<number>();
    const vol = (i: number, j: number) => { const p = A.centre(i, j), dx = p[0] - cb[0], dz = p[1] - cb[1]; return Math.sqrt(dx * dx + dz * dz) * wm; }; t.pousser(vol(a[0], a[1]), id(a[0], a[1])); let n = 0; if (suivie) suivie.forEach((q, k) => { if (!k) return; dist.set(id(q[0], q[1]), k); prev.set(id(q[0], q[1]), id(suivie[k - 1]![0], suivie[k - 1]![1])); });
    while (!suivie && t.n) { const u = t.tirer(); if (u === but) break; if (clos.has(u)) continue; clos.add(u); if (++n > limite) return null; const i = u % M - h, j = Math.floor(u / M) - h, r = A.routes(i, j), du = dist.get(u)!, p = A.centre(i, j);
      [[1, 0], [0, 1], [-1, 0], [0, -1]].forEach(([x, z], k) => { if (!r[k]) return; const v = id(i + x!, j + z!), c = A.centre(i + x!, j + z!), dx = c[0] - p[0], dz = c[1] - p[1], nd = du + Math.sqrt(dx * dx + dz * dz) * W[A.classe(i + Math.min(0, x!), j + Math.min(0, z!), x ? 0 : 1)]!; if (nd < (dist.get(v) ?? Infinity)) { dist.set(v, nd); prev.set(v, u); t.pousser(nd + vol(i + x!, j + z!), v); } }); }
    if (!dist.has(but)) return null; const suite: number[] = []; for (let u: number | undefined = but; u !== undefined; u = prev.get(u)) suite.push(u); suite.reverse();
    const c = suite.map((u): [number, number] => [u % M - h, Math.floor(u / M) - h]), routes: Itineraire['routes'] = []; let long = 0, minutes = 0;
    for (let k = 1; k < c.length; k++) { const [i, j] = c[k - 1]!, [i2, j2] = c[k]!, e = this.R.arete(Math.min(i, i2), Math.min(j, j2), i === i2 ? 1 : 0)!; const cl = A.classe(Math.min(i, i2), Math.min(j, j2), i === i2 ? 1 : 0); routes.push({ id: e.r.id, long: e.r.length, classe: cl }); long += e.r.length; minutes += e.r.length / 1000 / ALLURE[cl]! * 60; }
    const bretelles: Itineraire['bretelles'] = []; for (let k = 1; k + 1 < c.length; k++) { const [i, j] = c[k]!, s = this.R.socle(i, j), n = s.noeud; if (!n.echangeur || !n.axe) continue; const [e1, e2] = [n.axe.e1, n.axe.e2], g = n.echangeur.g, ids: string[] = [], nom = (t: string, v: number) => `bretelle:${s.pole.id.slice(5)}:${t}${v > 0 ? 'D' : 'G'}`;
      const bras = ([a, b]: [number, number]) => (a > i ? 0 : b > j ? 1 : a < i ? 2 : 3), va = bras(c[k - 1]!), vb = bras(c[k + 1]!), gir = (v: number) => { const [a, b] = v === 0 ? [i, j] : v === 1 ? [i, j] : v === 2 ? [i - 1, j] : [i, j - 1], r = this.R.arete(a, b, (v & 1) as 0 | 1)!.r, q = r.samples[v < 2 ? 0 : r.samples.length - 1]!, d = (o: { x: number; z: number }) => (o.x - q.x) * (o.x - q.x) + (o.z - q.z) * (o.z - q.z); return d(g[0]) < d(g[1]) ? 0 : 1; }, sur = (v: number) => v === e1 || v === e2;
      if (sur(va) && sur(vb)) continue; let de: number, a: number; if (sur(va)) { const w = va === e1 ? -1 : 1; ids.push(nom('sortie', w)); de = w > 0 ? 0 : 1; } else de = gir(va); const w2 = vb === e1 ? 1 : -1; a = sur(vb) ? (w2 > 0 ? 0 : 1) : gir(vb); if (de !== a) ids.push(`bretelle:${s.pole.id.slice(5)}:pont`); if (sur(vb)) ids.push(nom('entree', w2)); if (ids.length) bretelles.push({ pole: s.pole.id, ids }); long += ids.length * 300; minutes += ids.length * 0.3; }
    return { poles: c.map(([i, j]) => this.R.socle(i, j).pole), routes, bretelles, long, minutes };
  }

  // ------------------------------------------------------------- mémoire
  /** Libère tout ce qui est à plus de `rayon` mètres des points donnés. */
  liberer(points: [number, number][], rayon = 12000) {
    const n = Math.ceil(rayon / R) + 1, cs = points.map(([x, z]) => this.atlas.T.canton(x, z)); const g = (i: number, j: number) => cs.some(([a, b]) => Math.abs(a - i) <= n && Math.abs(b - j) <= n), t = (k: string) => { const [i, j] = k.split(',').map(Number) as [number, number]; return g(i, j); };
    this.R.liberer(g); this.decors.filtrer(t); this.quetesC.filtrer(t); this.rubans.filtrer(t); this.arbres.vider(); this.carte.clear();
  }
}
