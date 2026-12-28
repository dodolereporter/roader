/**
 * Bâti d'un canton : maisons, repères, lieux de route, ouvrages, glissières, éclairage, panneaux, arbres.
 * Mêmes formes de données que statics.ts. Les repères locaux sont portés par des vecteurs, jamais par des sinus.
 * Portée : le canton seul (sol terrassé et routes déjà établis).
 */
import { fbm, hash2, rng, smooth } from '../noise.ts';
import type { Pont } from '../ponts.ts';
import type { Box, House, Mat, Roof, Sign, Tree } from '../statics.ts';
import { solCanton, type Canton, type Lieu, type Reseau } from './canton.ts';
import { batirAire, planAire } from './aires.ts';
import { batirBelvedere } from './belvederes.ts';
import { PAS, type Echantillon, type Route } from './chemin.ts';
import { boitesOuvrage, ouvragesDe, type Ouvrage } from './ouvrages.ts';
import { galeries } from './tunnels.ts';
import { sansParapet } from './voutes.ts';
import { BIOMES, FICHES, NB, type Biome } from './biomes.ts';
import { atan2D, graine, PI, sinCos } from './maths.ts';
import { pt } from './relief.ts';
import { dansQuad } from './treillis.ts';
import { planSite, varianteDe, type GenreSite } from '../batiments/site.ts';
import { silhouetteDe, varier, type Silhouette } from '../batiments/silhouettes.ts';
import { demandeDe, detaillee, gabarit, planMaison } from '../batiments/maison.ts';
import { coins, recouvre } from '../batiments/outils.ts';
import { planJardin, type DemandeJardin } from '../batiments/jardin.ts';
import { genreRepere, ouvrage } from '../batiments/repere.ts';
import type { Plan as PlanBati, Rect, Terrain } from '../batiments/types.ts';

export type Usage = 'maison' | 'commerce' | 'mairie' | 'eglise' | 'tour' | 'atelier' | 'ferme' | 'grange' | 'remise' | 'pension' | 'cafe' | 'cabane' | 'garage' | 'motel' | 'phare' | 'hangar' | 'abri' | 'poste';
/** Tailles réelles, en mètres. Repère : œil au volant à 1,7 m, fourgon de 2,3 m de haut. */
export const PROPORTIONS = { etage: [2.9, 3.1], rdcCommerce: [3.4, 3.8], maison: { w: [7, 11], d: [9, 13] }, ferme: { w: [14, 24], d: [8.5, 11] }, porte: [1.1, 2.2], fenetre: [1.1, 1.5] } as const;
/** Façade du côté -z local, tournée vers la rue. Mur : `socle` (rattrape la pente) + `hRdc` + (`etages` - 1) x `hEtage` = h. Le seuil est à y + socle. */
export interface Maison extends House { toit: 'tuile' | 'tole' | 'ardoise' | 'chaume' | 'terrasse'; /** hauteur du comble */ comble: number; /** sur pilotis : hauteur dégagée sous le plancher */ pilotis: number; role: 'maison' | 'repere' | 'activite'; usage: Usage; etages: number; /** marches devant la porte, de 17 cm */ marches: number; hRdc: number; hEtage: number; socle: number; /** mur commun avec la voisine : pas de fenêtre de ce côté */ mitoyen: { gauche: boolean; droite: boolean }; /** forme, murs et volets, toujours différents des voisins (batiments/silhouettes.ts) */ variante: number; /** région du canton et bord d'eau : décident des matériaux */ biome: string; presEau: boolean; /** clocher, nef ou ouvrage : « genre#nombre » (batiments/repere.ts) */ forme?: string; enseigne?: string; /** bourg, lieu ou jalon auquel elle appartient */ lieu: string }
/** Emprise d'un bâtiment, quel que soit son mode de construction (maison ou assemblage de boîtes). */
export interface Batiment { id: string; lieu: string; usage: Usage; x: number; y: number; z: number; yaw: number; w: number; d: number; h: number }
const PENTE = { terrasse: 0, tole: 0.18, tuile: 0.36, ardoise: 0.36, chaume: 0.36 };
export type GenreJalon = 'ferme' | 'hameau' | 'chapelle' | 'grange' | 'ruine' | 'silos' | 'station' | 'refuge' | 'citerne' | 'guet' | 'oratoire';
/** Ce qui se voit au bord d'une route entre deux lieux nommés. (dx, dz) s'éloigne de la route. */
export interface Jalon { id: string; genre: GenreJalon; label: string; x: number; y: number; z: number; r: number; dx: number; dz: number; route: string; /** abscisse le long de la route, en mètres */ s: number; cote: 1 | -1 }
/** Glissière, repérée par l'identifiant stable de la route. */
export interface Glissiere { route: string; from: number; to: number; side: 1 | -1 }
export interface Place { id: string; x: number; y: number; z: number; yaw: number; /** longueur de convoi admise, en mètres */ long: number; lieu: string }
/** `ouvert` : pré clos, ses arbres restent ; seule la clôture est dégagée. */
export type Clos = Rect & { ouvert?: true };
/** `nu` : solide mais jamais dessiné, un plan de bâtiment en porte l'image. */
export type Boite = Box & { nu?: true };
export interface Decor { /** parcelles closes : ni arbre ni rocher dedans, sauf dans un pré */ jardins: Clos[]; ouvrages: Ouvrage[]; boxes: Boite[]; /** bâtiments détaillés, en coordonnées du monde (batiments/README.md) */ plans: PlanBati[]; houses: Maison[]; batiments: Batiment[]; jalons: Jalon[]; roofs: Roof[]; signs: Sign[]; lamps: { id: string; x: number; y: number; z: number }[]; rails: Glissiere[]; places: Place[]; /** arbres plantés des vergers clos, hors semis */ vergers: { x: number; z: number }[]; /** pont élévateur de chaque garage */ ponts: Pont[]; /** point central de chaque silhouette repère */ reperes: { id: string; label: string; x: number; y: number; z: number; h: number }[] }

/** Repère au sol : f = devant (axe +z local), droite = (fz, -fx), comme `local` de statics.ts. */
export interface Cadre { x: number; y: number; z: number; fx: number; fz: number; yaw: number }
export const cadre = (x: number, y: number, z: number, fx: number, fz: number): Cadre => ({ x, y, z, fx, fz, yaw: atan2D(fx, fz) });
export const versMonde = (c: Cadre, x: number, z: number): [number, number] => [c.x + x * c.fz + z * c.fx, c.z - x * c.fx + z * c.fz];

const FOND: Record<Biome, string> = { haute: '#33434f', montagne: '#1f4e5f', bocage: '#3f6b2f', plaine: '#4c6b2f', foret: '#24452f', dunes: '#9a6a24', canyon: '#8a4a23', saline: '#4f6f7a', steppe: '#7a5a24', mediterranee: '#1f5f8a', falaises: '#2a4560', plages: '#1f4e7f', delta: '#2f6b57', volcan: '#33343a', toundra: '#7a1f24' };
/** Distance visée entre deux choses à voir, en mètres : 1 000 m font 51 s à 70 km/h. */
const PAS_JALON: Record<Biome, number> = { haute: 1900, montagne: 1150, bocage: 800, plaine: 950, foret: 1150, dunes: 2300, canyon: 1700, saline: 2600, steppe: 1300, mediterranee: 850, falaises: 1000, plages: 950, delta: 1000, volcan: 1300, toundra: 1900 };
const JALONS: Record<Biome, GenreJalon[]> = { haute: ['refuge', 'chapelle', 'oratoire', 'ruine'], montagne: ['hameau', 'ferme', 'chapelle', 'refuge', 'grange'], bocage: ['ferme', 'ferme', 'hameau', 'hameau', 'grange', 'chapelle'], plaine: ['ferme', 'silos', 'grange', 'hameau', 'citerne'], foret: ['guet', 'refuge', 'hameau', 'chapelle', 'grange'], dunes: ['ruine', 'citerne', 'station', 'hameau'], canyon: ['ruine', 'station', 'citerne', 'oratoire'], saline: ['citerne', 'ruine', 'station'], steppe: ['ferme', 'silos', 'citerne', 'station', 'ruine'], mediterranee: ['ferme', 'hameau', 'chapelle', 'ruine', 'station'], falaises: ['hameau', 'chapelle', 'ferme', 'ruine'], plages: ['hameau', 'station', 'ferme', 'chapelle'], delta: ['ferme', 'hameau', 'silos', 'guet'], volcan: ['refuge', 'hameau', 'chapelle', 'ruine'], toundra: ['refuge', 'station', 'hameau', 'citerne'] };
const NOMS_FERME = ['des Tilleuls', 'du Haut-Pré', 'des Trois Chênes', 'de la Source', 'du Vieux Puits', 'des Peupliers', 'de l’Étang', 'du Moulin', 'des Corneilles', 'de la Combe', 'du Bout du Monde', 'des Quatre Vents'];
const ENSEIGNES = ['Boulangerie', 'Épicerie', 'Quincaillerie', 'Café de la Place', 'Pharmacie', 'Tabac Presse', 'Pneus et Accessoires', 'Librairie', 'Boucherie', 'Tissus et Rideaux', 'Électricité', 'Cordonnerie', 'Salon de coiffure', 'Brocante', 'Auto-école', 'Laverie', 'Fleurs', 'Vins du pays', 'Photographe', 'Poste'];
/** Rampe pavée d'un quai, de `from` à `from + len` dans l'axe du lieu : son dessus est au niveau de la place. */
export function rampeBac(l: Lieu, b: Canton['bacs'][number]): { from: number; len: number } { const cote = l.genre === 'quai' ? b.a : b.b, d = Math.sqrt((cote.x - l.x) * (cote.x - l.x) + (cote.z - l.z) * (cote.z - l.z)), from = 17; return { from, len: d - b.len / 2 - 0.25 - from }; }
/** Dessus d'un ouvrage plein posé au ras du sol : le terrain dessiné s'arrête à son bord. (fx, fz) : axe, hz le long de lui. */
export interface Dalle { x: number; y: number; z: number; fx: number; fz: number; hx: number; hz: number }
/** Dalles des quais d'un canton, sans bâtir son décor : mêmes cotes que les boîtes posées par `batir`. */
export const dallesDe = (c: Pick<Canton, 'lieux' | 'bacs'>): Dalle[] => { const b = c.bacs[0]; return b ? c.lieux.filter((l) => l.genre === 'quai' || l.genre === 'embarcadere').map((l) => { const { from, len } = rampeBac(l, b), v = from + len / 2 - 2; return { x: l.x + l.dx * v, y: b.deckY, z: l.z + l.dz * v, fx: l.dx, fz: l.dz, hx: 7, hz: (len + 4) / 2 }; }) : []; };
export function batir(R: Reseau, c: Canton): Decor {
  const { T, pole, sig, plats, lieux, bacs, index } = c, D: Decor = { jardins: [], ouvrages: ouvragesDe(R, c), boxes: [], plans: [], houses: [], batiments: [], jalons: [], roofs: [], signs: [], lamps: [], rails: [], places: [], vergers: [], ponts: [], reperes: [] }, r = rng(graine(c.i, c.j, R.seed, 77)), sol = (x: number, z: number) => solCanton(c, x, z).y, bg = FOND[pole.biome], fg = '#f0e6cf';
  const ici = (x: number, z: number) => dansQuad(T.quad, x, z) >= 0;
  for (const o of D.ouvrages) { D.boxes.push(...boitesOuvrage(o)); o.eclairage.forEach((e, k) => D.lamps.push({ id: `lampe:${o.id}:${k}`, ...e })); if (o.repere) { const m = o.axe[o.axe.length >> 1]!; D.reperes.push({ id: `repere:${o.id}`, label: o.nom!, x: m.x, y: m.y + 8, z: m.z, h: o.hauteur }); } }
  if (pole.rang === 'aucun') return D;
  const bx = (k: Cadre, x: number, y: number, z: number, w: number, h: number, d: number, mat: Mat, ghost = false) => { const [a, b] = versMonde(k, x, z);
    if (((y <= 0 && y > -0.1) || (mat === 'pave' && y < 0)) && !ghost) { let lo = k.y + y; for (const [u, v] of [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]] as const) { const [p, q] = versMonde(k, x + u * w / 2, z + v * d / 2); lo = Math.min(lo, sol(p, q)); } const f = Math.max(0, k.y + y - lo + 0.15); y -= f; h += f; } // fondation : jamais de vide sous un mur
 D.boxes.push({ x: a, y: k.y + y + h / 2, z: b, hx: w / 2, hy: h / 2, hz: d / 2, yaw: k.yaw, mat, ghost }); };
  const toit = (k: Cadre, x: number, y: number, z: number, w: number, d: number, h: number, mat: Roof['mat']) => { const [a, b] = versMonde(k, x, z); D.roofs.push({ x: a, y: k.y + y, z: b, yaw: k.yaw, w, d, h, mat }); };
  const pan = (k: Cadre, x: number, y: number, z: number, w: number, h: number, text: string, sub?: string, retourne = false, fond = bg, encre = fg) => { const [a, b] = versMonde(k, x, z); D.signs.push({ x: a, y: k.y + y, z: b, yaw: k.yaw + (retourne ? PI : 0), w, h, text, ...(sub ? { sub } : {}), bg: fond, fg: encre }); };
  const lampe = (id: string, x: number, z: number) => { if (index.bord(x, z, 0.7)) return; D.lamps.push({ id: `lampe:${c.id}:${id}`, x, y: sol(x, z), z }); };
  // Places prises : disques (replats) et rectangles orientés (bâtiments)
  const occupe: [number, number, number, string][] = [], murs: { x: number; z: number; fx: number; fz: number; a: number; b: number; r: number }[] = [];
  const ville = pole.rang === 'bourg' || pole.rang === 'hameau', bourg = pole.rang === 'bourg', etage = () => 2.9 + r() * 0.2;
  /** Un rectangle est libre s'il ne mord ni sur une chaussée (marge de 1,5 m), ni sur l'eau, ni sur un voisin (mitoyenneté admise). */
  const libre = (x: number, z: number, fx: number, fz: number, w: number, d: number, lieu: string) => {
    if (!ici(x, z)) return false; const a = w / 2, b = d / 2, rad = Math.sqrt(a * a + b * b); T.nat(x, z); if (pt.eau < rad + 4) return false;
    if (occupe.some(([p, q, o, l]) => l !== lieu && (p - x) * (p - x) + (q - z) * (q - z) < (o + Math.min(a, b)) * (o + Math.min(a, b)))) return false;
    for (const m of murs) { const dx = m.x - x, dz = m.z - z; if (dx * dx + dz * dz > (m.r + rad) * (m.r + rad)) continue; const c = Math.abs(fx * m.fx + fz * m.fz), t = Math.abs(fx * m.fz - fz * m.fx), j = 0.35; // axes séparateurs
      if (Math.abs(dx * fz - dz * fx) < a + m.a * c + m.b * t - j && Math.abs(dx * fx + dz * fz) < b + m.a * t + m.b * c - j && Math.abs(dx * m.fz - dz * m.fx) < m.a + a * c + b * t - j && Math.abs(dx * m.fx + dz * m.fz) < m.b + a * t + b * c - j) return false; }
    const n0 = index.proche(x, z, 60); if (!n0 || n0.dist > rad + n0.route.half + 12) return true; const nu = Math.max(1, Math.ceil(w / 5)), nv = Math.max(1, Math.ceil(d / 5));
    for (let u = 0; u <= nu; u++) for (let v = 0; v <= nv; v++) { if (u && v && u < nu && v < nv) continue; const p = (u / nu - 0.5) * w, q = (v / nv - 0.5) * d, X = x + p * fz + q * fx, Z = z - p * fx + q * fz, n = index.proche(X, Z, 16, (e, o) => { const h = (o.x - X) * (o.x - X) + (o.z - Z) * (o.z - Z), g = e.half + 6; return h < g * g; }); if (n && n.dist < n.route.half + 1.5) return false; } return true;
  };
  const chute = (k: Cadre, w: number, d: number): [number, number, number] => { let lo = 1e9, hi = -1e9, f = 0; for (const [a, b] of [[0, -1], [-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0], [-1, 0], [1, 0], [0, 1]] as const) { const [x, z] = versMonde(k, a * w / 2, b * d / 2), y = sol(x, z); if (!a && b < 0) f = y; lo = Math.min(lo, y); hi = Math.max(hi, y); } return [lo, hi, f]; };
  interface Plan { role?: Maison['role']; usage?: Usage; etages?: number; hRdc?: number; mat?: Mat; tour?: boolean; lieu?: string; enseigne?: string; forme?: string; toit?: Maison['toit'] }
  const maison = (x: number, z: number, fx: number, fz: number, w: number, d: number, o: Plan = {}): Maison | null => {
    const lieu = o.lieu ?? pole.id; if (!libre(x, z, fx, fz, w, d, lieu)) return null; const k = cadre(x, 0, z, fx, fz), [lo, hi, fa] = chute(k, w, d), usage = o.usage ?? 'maison'; if (hi - lo > 4 || hi - fa > 2.4) return null; const dev = sol(...versMonde(k, 0, -d / 2 - 1.2)); if (Math.abs(dev - fa) > 0.9) return null; // la porte doit se rejoindre à pied
   
    const pil = pole.biome === 'delta' && usage === 'maison' ? 1.3 : 0, y = lo - 0.3, socle = fa + 0.15 - y + pil, etages = o.etages ?? 1, hEtage = etage(), hRdc = o.hRdc ?? hEtage, tour = !!o.tour, t = o.toit ?? sig.toit, h = socle + hRdc + (etages - 1) * hEtage;
    const m: Maison = { id: `maison:${c.id}:${D.houses.length}`, x, y, z, yaw: k.yaw, w, d, h, wall: o.mat ?? sig.murs[Math.floor(r() * sig.murs.length)]!, tower: tour, lit: r() < 0.7, toit: t, comble: tour ? w * 1.1 : Math.min(w, d) * PENTE[t], pilotis: pil, role: o.role ?? 'maison', usage, etages, marches: Math.max(0, Math.ceil((y + socle - sol(...versMonde(k, 0, -d / 2 - 1)) - 0.04) / 0.17)), hRdc, hEtage, socle, mitoyen: { gauche: false, droite: false }, variante: 0, biome: pole.biome, presEau: false, lieu, ...(o.enseigne ? { enseigne: o.enseigne } : {}), ...(o.forme ? { forme: o.forme } : {}) };
    murs.push({ x, z, fx, fz, a: w / 2, b: d / 2, r: Math.sqrt(w * w + d * d) / 2 }); D.houses.push(m); D.batiments.push({ id: m.id, lieu, usage, x, y, z, yaw: k.yaw, w, d, h }); return m;
  };
  /** Déclare l'emprise d'un bâtiment assemblé en boîtes. */
  const emp = (k: Cadre, x: number, z: number, w: number, d: number, h: number, usage: Usage, lieu: string) => { const [a, b] = versMonde(k, x, z); D.batiments.push({ id: `bati:${lieu}:${D.batiments.length}`, lieu, usage, x: a, y: k.y, z: b, yaw: k.yaw, w, d, h }); murs.push({ x: a, z: b, fx: k.fx, fz: k.fz, a: w / 2, b: d / 2, r: Math.sqrt(w * w + d * d) / 2 }); };
  const pres = (k: Cadre, x: number, z: number, w: number, d: number, o: Plan) => { const [a, b] = versMonde(k, x, z); return maison(a, b, k.fx, k.fz, w, d, o); };

  // les replats sont réservés à leurs bâtiments
  for (const f of plats) occupe.push([f.x, f.z, f.id.endsWith(':place') ? f.r + 1.5 : f.r - 3, f.id.replace('plat:', 'lieu:')]);
  for (const l of lieux) lieuBati(l);

  // --- Bourg : silhouette repère et activité d'abord, puis façades le long des rues
  const dist = (e: Echantillon) => { const dx = e.x - pole.x, dz = e.z - pole.z; return Math.sqrt(dx * dx + dz * dz); }, rm = bourg ? 330 : 175;
  if (ville) {
    const voies = c.routes.filter((rt) => (rt.rang === 'principale' && rt.classe < 4) || rt.rang === 'rue' || rt.rang === 'desserte'), TROT = 2.3; let nb = 0, ens = 0;
    /** Pose à l'alignement de la rue : la façade suit le trottoir. */
    const aligne = (rt: Route, k: number, s: number, w: number, d: number, o: Plan, recul = 0) => { const e = rt.samples[k]; if (!e || e.tunnel || e.pont) return null; const u = rt.half + TROT + recul + d / 2; return maison(e.x + e.tz * u * s, e.z - e.tx * u * s, e.tz * s, -e.tx * s, w, d, o); };
    const ordre: { rt: Route; k: number; n: number }[] = []; for (const rt of voies) for (let k = 8; k < rt.samples.length - 4; k += 3) { const n = dist(rt.samples[k]!); if (n < rm * 0.8) ordre.push({ rt, k, n: n + r() * 45 }); } ordre.sort((p, q) => p.n - q.n);
    // le repère domine la place ou la rue principale ; église et beffroi ont leur corps de bâtiment
    const rep = bourg ? sig.repere : 'clocher de hameau', nef = /clocher/.test(rep), hotel = /beffroi|horloge/.test(rep), halle = /halle|serre|arche/.test(rep), genre = genreRepere(rep), O = ouvrage(genre), num = Math.floor(hash2(c.i, c.j, R.seed + 611) * 997), tw = O ? O.w : nef || hotel ? 5.4 : 4.8, th = (bourg ? 23 + r() * 9 : 12 + r() * 3) * (genre === 'genoise' || genre === 'sel' ? 0.62 : 1), hr = O ? O.h - 0.6 : th;
    for (const { rt, k } of ordre) { const s = r() < 0.5 ? 1 : -1, o: Plan = { role: 'repere', mat: /silo|phare|éolienne|minaret|sel/.test(rep) ? 'blanc' : 'pierre' }, m = halle ? aligne(rt, k, s, 20, 13, { ...o, usage: 'commerce', hRdc: 6.5 }) : aligne(rt, k, s, tw, tw, { ...o, usage: 'tour', tour: true, hRdc: hr, forme: `${genre}#${num}` }, 1); if (!m) continue;
      D.reperes.push({ id: `repere:${c.id}`, label: bourg ? rep : 'clocheton', x: m.x, y: m.y + m.h, z: m.z, h: m.h }); const e = rt.samples[k]!, K = cadre(m.x, 0, m.z, e.tz * s, -e.tx * s); if (nef) pres(K, 0, tw / 2 + (bourg ? 11 : 6.5), bourg ? 10.5 : 7, bourg ? 22 : 13, { role: 'repere', usage: 'eglise', forme: `nef#${num}`, mat: m.wall, hRdc: bourg ? 8.5 : 5, toit: sig.toit === 'terrasse' ? 'tuile' : sig.toit }); else if (hotel) for (const g of [1, -1]) if (pres(K, g * (tw / 2 + 7.5), 3, 15, 11.4, { role: 'repere', usage: 'mairie', etages: 2, hRdc: 3.6, mat: m.wall })) break; break; }
    if (bourg) for (const { rt, k } of ordre.slice(Math.floor(ordre.length * 0.3))) { const m = aligne(rt, k, r() < 0.5 ? 1 : -1, 20 + r() * 5, 12.5, { role: 'activite', usage: 'atelier', hRdc: 4.2, etages: 2, mat: pole.biome === 'canyon' ? 'ocre' : 'beton', enseigne: sig.activite }, 1); if (m) break; }
    /** Une rangée : maisons mitoyennes au cœur, jardins et retraits en s'éloignant. */
    const rangee = (rt: Route, s: 1 | -1, r0: number, r1: number, max: number) => {
      const N = rt.samples.length; let prec: Maison | null = null; for (let k = 3; k < N - 3 && nb < max;) { const e = rt.samples[k]!, n = dist(e); if (n < r0 || n >= r1 || e.tunnel || e.pont) { k += 3; prec = null; continue; }
        const coeur = n < (bourg ? 125 : 45), w = 7 + r() * 4, d = 9 + r() * 3.6, shop = coeur && bourg && r() < 0.42, et = Math.min(w < 8.2 ? 2 : 3, 1 + Math.floor(r() * sig.etages + (coeur ? 0.75 : 0.3))), recul = coeur ? 0 : n < r1 * 0.75 ? Math.floor(r() * 2) * 2.5 : 2 + r() * 5;
        const m = aligne(rt, k + Math.round(w / 2 / PAS), s, w, d, { etages: et, ...(shop ? { usage: 'commerce' as const, hRdc: 3.4 + r() * 0.4, ...(ens < 16 ? { enseigne: ENSEIGNES[Math.floor(r() * ENSEIGNES.length)]! } : {}) } : {}) }, recul); if (!m) { k += 2; prec = null; continue; }
        nb++; if (m.enseigne) ens++; if (prec) { if (s > 0) { prec.mitoyen.droite = m.mitoyen.gauche = true; } else { prec.mitoyen.gauche = m.mitoyen.droite = true; } } const passage = r() < (coeur ? 0.16 : 0.85) ? (coeur ? 2.4 + r() * 2 : 3 + r() * (n < 230 ? 7 : 18)) : 0; k += Math.ceil((w + passage + 0.1) / PAS); prec = passage ? null : m; } };
    const max = Math.floor((bourg ? 140 : 22) * (0.5 + 0.6 * sig.densite)); // la place est encadrée de façades, puis les rues se remplissent du centre vers les bords
    if (bourg) for (let k = 0; k < 26 && nb < max; k++) { const [sn, cs] = sinCos(k / 26 * 2 * PI + r() * 0.1), w = 7.5 + r() * 2.5, d = 9 + r() * 2.5, u = 24 + TROT + d / 2, m = maison(pole.x + cs * u, pole.z + sn * u, cs, sn, w, d, { usage: 'commerce', hRdc: 3.4 + r() * 0.4, etages: 2, ...(ens < 8 ? { enseigne: ENSEIGNES[Math.floor(r() * ENSEIGNES.length)]! } : {}) }); if (m) { nb++; if (m.enseigne) ens++; } }
    for (const [a, b, p] of bourg ? [[0, 125, 0.7], [125, 230, 0.92], [230, 330, 1]] as const : [[0, 95, 0.8], [95, 175, 1]] as const) { const q = voies.flatMap((rt) => (rt.samples.some((e) => { const n = dist(e); return n >= a && n < b; }) ? ([[rt, 1], [rt, -1]] as [Route, 1 | -1][]) : [])); q.forEach(([rt, s], e) => rangee(rt, s, a, b, Math.min(max * p, nb + Math.ceil((max * p - nb) / (q.length - e) * 1.5)))); } // quota partagé : aucun côté de rue n'est oublié
    // --- Panneaux d'entrée et directions, au bord des routes entrantes
    for (const rt of c.routes) if (rt.rang === 'principale') {
      const s = rt.de === pole.id ? 1 : -1, at = (d: number) => rt.samples[s > 0 ? Math.floor(d / PAS) : rt.samples.length - 1 - Math.floor(d / PAS)]; const e = at(rm * 0.95), q = at(38); if (e && !e.tunnel && !e.pont) { const k = cadre(e.x, e.y, e.z, -e.tx * s, -e.tz * s); poteau(k, rt.half + 1.9, 2.1, 0.7, pole.nom, undefined, '#f4f0e6', '#22252b'); }
      const ds = R.N.destination(pole.i, pole.j, rt.id); if (q) { const v = { nom: R.nomPole(ds.i, ds.j) }, k = cadre(q.x, q.y, q.z, q.tx * s, q.tz * s); poteau(k, rt.half + 1.9, 2.4, 0.6, v.nom, `${rt.label} · ${Math.max(1, Math.round((rt.length + (ds.pas - 1) * 4700) / 1000))} km`); }
    }
    for (const rt of c.routes) if (rt.rang !== 'piste' && rt.rang !== 'acces') for (let k = 12; k < rt.samples.length - 6; k += 13) { const e = rt.samples[k]!, dx = e.x - pole.x, dz = e.z - pole.z; if (e.tunnel || e.pont || dx * dx + dz * dz > rm * rm) continue; const s = (k / 13) & 1 ? 1 : -1, x = e.x + e.tz * (rt.half + 1.2) * s, z = e.z - e.tx * (rt.half + 1.2) * s, n = index.proche(x, z, 12, (w) => w !== rt); if (n && n.dist < n.route.half + 0.8) continue; lampe(rt.id + ':' + k, x, z); }
  } else for (const rt of c.routes) if (rt.rang === 'principale') { const s = rt.de === pole.id ? 1 : -1, q = rt.samples[s > 0 ? 17 : rt.samples.length - 18]; if (!q || q.tunnel || q.pont) continue; const ds = R.N.destination(pole.i, pole.j, rt.id); poteau(cadre(q.x, q.y, q.z, q.tx * s, q.tz * s), rt.half + 1.9, 2.3, 0.6, R.nomPole(ds.i, ds.j), `${rt.label} · ${Math.max(1, Math.round((rt.length + (ds.pas - 1) * 4700) / 1000))} km`); }
  function poteau(k: Cadre, dx: number, w: number, h: number, t: string, sub?: string, fond?: string, encre?: string) { const [a, b] = versMonde(k, dx, 0), n = index.proche(a, b, 20, (w) => index.proche(a, b, w.half + 0.8, (e) => e === w) !== null); if (n) return; const y = sol(a, b); const l: Cadre = { ...k, x: a, y, z: b }; bx(l, 0, 0, 0.09, 0.12, 2.4, 0.12, 'metal'); pan(l, 0, 2.3, 0, w, h, t, sub, false, fond, encre); }

  // --- Lieux bâtis : plans détaillés, dont les solides passent dans `boxes` sans être dessinés
  function verser(L: PlanBati[]) { for (const P of L) { D.plans.push(P); for (const q of P.solides) D.boxes.push({ x: q.x, y: q.y, z: q.z, hx: q.hx, hy: q.hy, hz: q.hz, yaw: q.yaw, mat: 'beton', ghost: false, nu: true }); for (const q of P.ponts ?? []) { const e = P.objets.find((o) => o.modele === 'etabli_garage' && (o.x - q.x) * (o.x - q.x) + (o.z - q.z) * (o.z - q.z) < 196), [si, co] = sinCos(q.yaw); D.ponts.push({ id: `pont:${c.id}`, ...q, ...(e && { cote: (e.x - q.x) * co - (e.z - q.z) * si < 0 ? 1 as const : -1 as const }) }); } } }
  function routeIci(x: number, z: number, max: number): ReturnType<Terrain['route']> { const n = index.proche(x, z, max); if (!n) return null; const e = n.route.samples[n.i]!; return { id: n.route.id, dist: n.dist, demi: n.route.half, y: e.y, tx: e.tx, tz: e.tz, x: e.x, z: e.z }; }
  function bati(genre: GenreSite, l: Lieu, e: Echantillon | null, K = cadre(l.x, l.y, l.z, l.lx, l.lz)) {
    const terrain: Terrain = { sol, eau: (x, z) => { T.nat(x, z); return pt.eau; }, route: routeIci };
    verser(planSite({ id: l.id, genre, biome: pole.biome, graine: graine(c.i, c.j, R.seed, 7100 + genre.length), variante: varianteDe(c.i, c.j), x: K.x, y: l.y, z: K.z, lx: K.fx, lz: K.fz, dx: l.dx, dz: l.dz, allee: e && { x: e.x, y: e.y, z: e.z, tx: e.tx, tz: e.tz } }, terrain));
  }
  // --- Lieux de route
  function lieuBati(l: Lieu) {
    const k = cadre(l.x, l.y, l.z, l.dx, l.dz), K = cadre(l.x, l.y, l.z, l.lx, l.lz); // K : +z vers le côté bâti, à l'opposé de la route
    const rt = c.routes.find((e) => e.id === l.route)!; const stat = (long: number, n: number) => { // places le long de la contre-allée ou en travers du replat
      if (rt.rang === 'acces') { const m = Math.floor(rt.samples.length / 2); for (let q = 0; q < n; q++) { const e = rt.samples[m - 14 + q * 14]; if (!e) continue; const s = e.tz * l.lx - e.tx * l.lz > 0 ? -1 : 1, x = e.x - e.tz * (rt.half + 1.9) * -s * -1, z = e.z + e.tx * (rt.half + 1.9) * -s * -1; D.places.push({ id: `place:${c.id}:${l.genre}:${q}`, x, y: sol(x, z), z, yaw: atan2D(e.tx, e.tz), long, lieu: l.id }); } }
      else for (let q = 0; q < n; q++) { const [x, z] = versMonde(k, (q - (n - 1) / 2) * 5.4, -2); D.places.push({ id: `place:${c.id}:${l.genre}:${q}`, x, y: sol(x, z), z, yaw: k.yaw, long, lieu: l.id }); } };
    if (l.genre === 'garage') {
      // halle traversante de 16 m posée sur la contre-allée : un convoi entre et ressort sans marche arrière
      const e = rt.rang === 'acces' ? rt.samples[Math.floor(rt.samples.length / 2)]! : null, g = e ? cadre(e.x, e.y - 0.05, e.z, e.tx, e.tz) : k, cote = e ? (e.tz * l.lx - e.tx * l.lz > 0 ? 1 : -1) : 1;
      /* passage de 8 m, puis travée du pont élévateur : aucune colonne sur l'axe des convois */ const C = 1.8 * cote; bati('garage', l, e);
      emp(g, C, 0, 14, 16.4, 5.9, 'garage', l.id); { const v = varianteDe(c.i, c.j), m = v & 1 ? -1 : 1; emp(K, -6.5 * m, 18.9, 39.4, 21.4, 2.6, 'garage', `${l.id}:casse`); pres(K, 21.5 * m, 7 + (v % 3) * 1.5, 9 + (v % 2), 9, { usage: v % 3 === 1 ? 'remise' : 'maison', etages: v % 3 === 1 ? 1 : 1 + (v % 2), ...(v % 3 === 1 ? { hRdc: 3.6 } : {}), lieu: l.id }); }
      stat(30, 2);
    } else if (l.genre === 'motel') {
      const e = rt.rang === 'acces' ? rt.samples[Math.floor(rt.samples.length / 2)]! : null; bati('motel', l, e); emp(K, 0, e ? 11 : 18, 34, 15, 3.6, 'motel', l.id); pres(K, 4, e ? 30 : 34, 15, 8.5, { usage: 'pension', etages: 2, lieu: l.id }); stat(32, 3);
    } else if (l.genre === 'aire') { // un plan parmi dix-huit, jamais celui d'un canton voisin (aires.ts)
      let nv = 0; batirAire(planAire(R.A, c.i, c.j), { K, sol, bx, toit, pan, lampe, emp: (e, x, z, w, d, h, u) => emp(e, x, z, w, d, h, u, l.id), maison: (e, x, z, w, d, o) => pres(e, x, z, w, d, { ...o, lieu: l.id }),
        place: (u, v, a) => { const [x, z] = versMonde(K, u, v); if (index.bord(x, z, 1.2)) return; D.places.push({ id: `place:${c.id}:aire:v${nv++}`, x, y: sol(x, z), z, yaw: K.yaw + a, long: 6, lieu: l.id }); }, repere: (label, u, v, h) => { const [x, z] = versMonde(K, u, v); D.reperes.push({ id: `repere:${l.id}`, label, x, y: sol(x, z) + h, z, h }); } }, rt.rang === 'acces'); stat(35, 3);
    } else if (l.genre === 'poste') {
      const e = rt.rang === 'acces' ? rt.samples[Math.floor(rt.samples.length / 2)]! : null; bati('poste', l, e); emp(K, 0, e ? 5.5 : 15, 20, 18, 3.4, 'poste', l.id); stat(25, 1);
    } else if (l.genre === 'belvedere') { batirBelvedere(k, l.r, hash2(c.i, c.j, R.seed + 2399), planAire(R.A, c.i, c.j).palette, l.vue?.label ?? 'la vallée', { bx, pan, toit, sol, emp: (e, x, z, w, d, h, u) => emp(e, x, z, w, d, h, u, l.id) }); stat(12, 2);
    } else if (l.genre === 'phare') { pres(K, 0, 8, 6.4, 6.4, { usage: 'phare', tour: true, hRdc: 27.5, forme: `phare#${Math.floor(hash2(c.i, c.j, R.seed + 612) * 997)}`, lieu: l.id }); pres(K, -10, 9, 8, 6.4, { usage: 'cabane', lieu: l.id }); D.reperes.push({ id: `repere:${c.id}:phare`, label: l.label, x: l.x + l.lx * 8, y: l.y + 29, z: l.z + l.lz * 8, h: 29 });
    } else if (l.genre === 'hangar') { const b = rt.rang === 'acces' ? 20 : 10; emp(K, 0, b, 13, 11, 4.4, 'hangar', l.id); pres(K, -17, b + 1, 14, 9, { usage: 'ferme', etages: 2, lieu: l.id }); pres(K, 15.5, b + 1, 13, 10.5, { usage: 'grange', hRdc: 8.2, mat: 'bois', toit: 'tole', lieu: l.id }); { const [x, z] = versMonde(K, 0, b); bati('hangar', l, null, cadre(x, l.y, z, l.lx, l.lz)); } stat(28, 1);
    } else if (l.genre === 'epave') { bati('epave', l, null, k);
    } else if (l.genre === 'cabane') { if (!pres(k, 0, 8, 7.4, 6.8, { usage: 'cabane', lieu: l.id })) pres(k, 0, 11, 7, 6, { usage: 'cabane', lieu: l.id });
    } else if (l.genre === 'col') { const q = versMonde(k, rt.half + 2, 0); poteau(k, rt.half + 2, 2.6, 0.8, 'Col', `Altitude ${Math.round(l.y)} m`, '#f4f0e6', '#22252b'); void q; bati('col', l, null); for (const e of [1, -1]) if (pres(cadre(l.x, l.y, l.z, l.lx * e, l.lz * e), 0, rt.half + 10, 7, 6, { usage: 'cabane', lieu: l.id })) break;
    } else if (l.genre === 'port') { bx(k, 0, -2.6, 48, 7, 2.9, 62, 'pave'); bati('port', l, null, k); emp(k, (varianteDe(c.i, c.j) & 1 ? -1 : 1) * 14.5, 6.5, 16, 5, 3.6, 'abri', l.id); pres(k, -14, -9, 9, 7, { usage: 'remise', hRdc: 3.6, lieu: l.id }); pres(k, 15, -12, 10, 9.5, { usage: 'cafe', hRdc: 3.5, etages: 2, lieu: l.id }); pan(k, 6, 2.4, 14, 3.2, 0.8, 'Port', 'Cale de mise à l’eau'); bx(k, 6, 0, 14.1, 0.12, 2, 0.12, 'metal'); stat(25, 2);
    } else if (l.genre === 'plage') { bati('plage', l, null); emp(k, 0, 8.7, 32, 5, 3, 'abri', l.id); stat(12, 2);
    } else if (l.genre === 'oasis') { { const m = varianteDe(c.i, c.j) & 1 ? -1 : 1; bati('oasis', l, null); emp(K, m * 9.5, 12.8, 7.6, 10.4, 3.6, 'abri', l.id); emp(K, -m * 9.5, 16.5, 5, 5.6, 3.6, 'abri', l.id); } stat(14, 2);
    } else if (l.genre === 'quai' || l.genre === 'embarcadere') {
      const b = bacs[0]!, { from, len } = rampeBac(l, b); // rampe pavée jusqu'au bord du bac à quai
      bx(k, 0, b.deckY - l.y - 3, from + len / 2 - 2, 14, 3, len + 4, 'pave'); for (const s of [-6.6, 6.6]) for (let q = 0; q < 6; q++) bx(k, s, b.deckY - l.y, from + 3 + q * (len - 4) / 5, 0.36, 0.7, 0.36, 'metal'); pan(k, 9.5, 2.6, from, 3.2, 0.8, 'Bac', 'Convois jusqu’à 25 m'); bx(k, 9.6, 0, from + 0.1, 0.14, 2.3, 0.14, 'metal'); for (const [a, e] of [[-10, 10], [10, -8]] as const) { const [x, z] = versMonde(k, a, e); lampe(l.genre + a, x, z); }
      const sg = [-1, 1].find((e) => { const [x, z] = versMonde(k, 13.3 * e, -8); return !index.proche(x, z, 12); }); if (l.genre === 'quai' && sg) { emp(k, 13.3 * sg, -8, 7.6, 8.4, 3.6, 'abri', l.id); { const [x, z] = versMonde(k, 13.3 * sg, -8); bati('abri', l, null, cadre(x, l.y, z, k.fx, k.fz)); } } stat(25, 2);
    }
    if (l.sur && l.genre !== 'quai' && l.genre !== 'embarcadere') for (const x of [-12, 12]) { const [a, b] = versMonde(K, x, 14); lampe(l.genre + x, a, b); }
  }

  // --- Jalons : entre deux lieux, une ferme, un hameau, une chapelle... à un pas propre au pays ; déserts et hauts plateaux gardent leurs respirations
  for (const rt of c.routes) if (rt.rang === 'principale') {
    const S = rt.samples, N = S.length, pris = new Uint8Array(N), marque = (k: number, w = 0) => { for (let q = Math.max(0, k - w); q <= Math.min(N - 1, k + w); q++) pris[q] = 1; };
    for (const l of lieux) { const a = c.routes.find((w) => w.id === l.route), P = a && a !== rt ? [a.samples[0]!, a.samples[a.samples.length - 1]!, l] : [l]; for (const p of P) { let bd = 4900, bk = -1; for (let k = 0; k < N; k += 6) { const dx = S[k]!.x - p.x, dz = S[k]!.z - p.z, d = dx * dx + dz * dz; if (d < bd) { bd = d; bk = k; } } if (bk >= 0) marque(bk); } }
    for (let k = 0; k < N; k++) { if ((S[k]!.tunnel || S[k]!.pont) && S[Math.min(N - 1, k + 25)]!.pont === S[k]!.pont && S[Math.min(N - 1, k + 25)]!.tunnel === S[k]!.tunnel) pris[k] = 1; if (k % 6 === 0 && dist(S[k]!) < (ville ? rm * 0.8 : 25)) marque(k, 3); }
    const pas = PAS_JALON[pole.biome] / (0.75 + 0.5 * R.A.peuple(pole.x, pole.z)); let dern = -1; for (let k = 0; k < N; k++) { if (!ici(S[k]!.x, S[k]!.z)) { dern = -1; continue; } if (dern < 0) dern = k - Math.floor(pas / PAS * (0.35 + r() * 0.3)); if (pris[k]) { dern = k; continue; } if ((k - dern) * PAS < pas) continue;
      let suite = false; for (let q = k; q < Math.min(N, k + 90); q += 3) if (pris[q]) suite = true; if (suite) continue; const seuil = (k - dern) * PAS > pas * 1.25; if (k % 4 === 0 && jalon(rt, k, seuil)) dern = k; }
  }
  function jalon(rt: Route, k: number, urgent: boolean): boolean {
    const e = rt.samples[k]!; if (e.tunnel || e.pont || e.gue) return false; const T0 = JALONS[pole.biome], g = urgent && r() < 0.5 ? 'oratoire' : T0[Math.floor(r() * T0.length)]!, u0 = r() < 0.5 ? 1 : -1; for (const s of [u0, -u0] as (1 | -1)[]) {
      const id = `jalon:${c.id}:${D.jalons.length}`, fx = e.tz * s, fz = -e.tx * s, gros = rt.classe === 4, u = rt.half + (gros ? 34 : g === 'oratoire' ? 5 : g === 'hameau' ? 2.6 : 11), K = cadre(e.x + fx * u, 0, e.z + fz * u, fx, fz), o = { lieu: id }; let m: Maison | null = null, lab = '', ray = 16; const num = Math.floor(hash2(c.i * 31 + D.jalons.length, c.j, R.seed + 613) * 997);
      if (g === 'ferme') { const w = 14 + r() * 9, d = 8.5 + r() * 2; m = pres(K, 0, d / 2 + 6, w, d, { ...o, usage: 'ferme', etages: 2 }); lab = `Ferme ${NOMS_FERME[Math.floor(r() * NOMS_FERME.length)]!}`; ray = 26; if (m) { const t = r() < 0.5 ? 1 : -1, hg = Math.max(7.2, m.hRdc + m.hEtage + m.comble - 11 * PENTE[sig.toit] + 0.5 + r() * 0.6); pres(K, t * (w / 2 + 10), 9, 11, 15, { ...o, usage: 'grange', hRdc: hg, mat: 'bois' }) ?? pres(K, -t * (w / 2 + 10), 9, 11, 15, { ...o, usage: 'grange', hRdc: hg, mat: 'bois' }); pres(K, 0, d + 16, 12, 7, { ...o, usage: 'remise', hRdc: 3.6, toit: 'tole' }); } }
      else if (g === 'hameau') { lab = 'Hameau'; ray = 34; let n = 0; for (const [q, t] of [[0, s], [0, -s], [7, s], [7, -s], [14, s], [-7, s], [14, -s]] as const) { if (n >= 6) break; const v = rt.samples[k + q]; if (!v || v.tunnel || v.pont) continue; const w = 7.5 + r() * 3.2, d = 9 + r() * 3, U = rt.half + (gros ? 34 : 3 + r() * 3) + d / 2, h = maison(v.x + v.tz * U * t, v.z - v.tx * U * t, v.tz * t, -v.tx * t, w, d, { ...o, etages: 1 + Math.floor(r() * 1.7) }); if (h) { n++; m ??= h; } } }
      else if (g === 'chapelle') { lab = 'Chapelle'; m = pres(K, 0, 1.6, 3.2, 3.2, { ...o, usage: 'tour', tour: true, hRdc: 9.5, mat: 'pierre', forme: `clocher#${num}` }); if (m) { pres(K, 0, 3.2 + 6, 7, 12, { ...o, usage: 'eglise', hRdc: 5, mat: 'pierre', forme: `nef#${num}` }); D.reperes.push({ id: `repere:${id}`, label: lab, x: m.x, y: m.y + m.h, z: m.z, h: m.h }); } }
      else if (g === 'grange') { lab = 'Grange'; m = pres(K, 0, 6, 15, 10.5, { ...o, usage: 'grange', hRdc: 7 + r(), mat: 'bois' }); }
      else if (g === 'station') { lab = 'Station-service'; ray = 18; m = pres(K, 0, 12, 11, 8, { ...o, usage: 'commerce', hRdc: 3.6, enseigne: 'Station' }); }
      else if (g === 'refuge') { lab = 'Refuge'; m = pres(K, 0, 4, 9, 7.5, { ...o, usage: 'cabane', mat: 'bois', etages: 2 }); }
      else if (g === 'silos') { lab = 'Silos'; m = pres(K, 0, 7, 6.5, 6.5, { ...o, usage: 'tour', tour: true, hRdc: 15.1, mat: 'tole', forme: `cellule#${num}` }); if (m) { pres(K, 7.2, 7, 6.5, 6.5, { ...o, usage: 'tour', tour: true, hRdc: 15.1, mat: 'tole', forme: `cellule#${num}` }); pres(K, -13, 8, 15, 10, { ...o, usage: 'remise', hRdc: 5.5, mat: 'tole', toit: 'tole' }); } }
      else if (g === 'citerne' || g === 'guet') { lab = g === 'citerne' ? 'Château d’eau' : 'Tour de guet'; m = pres(K, 0, 6, 4.6, 4.6, { ...o, usage: 'tour', tour: true, hRdc: g === 'citerne' ? 14.4 : 12.5, mat: g === 'citerne' ? 'tole' : 'bois', forme: `${g}#${num}` }); if (m) D.reperes.push({ id: `repere:${id}`, label: lab, x: m.x, y: m.y + m.h, z: m.z, h: m.h }); }
      else { const ruine = g === 'ruine', f = (ruine ? 'ruine_' : 'oratoire_') + 'ab'[num % 2]!, w = ouvrage(f)!.w; lab = ruine ? 'Maison en ruine' : num % 2 ? 'Calvaire' : 'Oratoire'; ray = 6; m = pres(K, 0, w / 2, w, ruine ? 7.4 : w, { ...o, usage: 'tour', tour: true, hRdc: ouvrage(f)!.h - 0.6, mat: 'pierre', forme: `${f}#${num}` }); }
      if (m) { D.jalons.push({ id, genre: g, label: lab, x: m.x, y: sol(m.x, m.z), z: m.z, r: ray, dx: fx, dz: fz, route: rt.id, s: k * PAS, cote: s }); return true; }
    } return false;
  }

  // --- Ouvrages et glissières, pour la part des routes qui traverse ce canton
  for (const rt of c.routes) {
    if (rt.rang === 'rue' || rt.rang === 'acces' || rt.rang === 'bretelle') continue; if (rt.classe === 4) for (let k = 4; k + 4 < rt.samples.length; k += 4) { const a = rt.samples[k]!, b = rt.samples[k + 4]!, dx = b.x - a.x, dz = b.z - a.z, l = Math.sqrt(dx * dx + dz * dz) || 1, mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2; if (ici(mx, mz)) bx(cadre(mx, Math.min(a.y, b.y), mz, dx / l, dz / l), 0, -0.1, 0, 0.6, 0.95, l + 0.1, 'beton'); } const s = rt.samples;
    for (const side of [1, -1] as const) { let from = -1; for (let k = 0; k <= s.length; k++) {
      const q = s[k]; let need = false; if (q && k > 6 && k < s.length - 6 && !q.tunnel && ici(q.x, q.z)) { if ((rt.classe === 4 && k % 1 === 0) || q.pont || (q.mur && q.mur[side > 0 ? 0 : 1] > 0.5 && sol(q.x + q.tz * (rt.half + 8) * side, q.z - q.tx * (rt.half + 8) * side) < q.y - 2)) need = true; else if (k % 3 && from >= 0) need = true; else if (k % 3 === 0) { const o = rt.half + 15, y = sol(q.x + q.tz * o * side, q.z - q.tx * o * side); need = q.y - y > (rt.rang === 'piste' ? 5 : 3.2) || (pt.eau < 0 && pt.eau > -900); } if (need && index.proche(q.x + q.tz * 3 * side, q.z - q.tx * 3 * side, 14, (w) => w !== rt)) need = false; }
      if (need && from < 0) from = k; if (!need && from >= 0) { if (k - from > 5) D.rails.push({ route: rt.id, from, to: k - 1, side }); from = -1; } } }
  }
  D.rails = sansParapet(D.rails, D.ouvrages);
  // Ni lampe ni panneau dans un mur, ni sur une chaussée ajoutée après coup
  const dansMur = (x: number, z: number, m: number) => murs.some((q) => { const dx = x - q.x, dz = z - q.z; return Math.abs(dx * q.fz - dz * q.fx) < q.a + m && Math.abs(dx * q.fx + dz * q.fz) < q.b + m; }); D.lamps = D.lamps.filter((l) => l.id.startsWith('lampe:ouvrage') || !dansMur(l.x, l.z, 0.3));
  D.signs = D.signs.filter((s) => { const y = s.y - s.h / 2, t = sol(s.x, s.z); return y - t > 4.6 || !index.bord(s.x, s.z, 0.35, (_, q) => !q.prof && !q.tunnel && Math.abs(q.y - t) < 4); });
  // Formes et couleurs : chaque maison évite celles de ses six plus proches voisines ; ses collisions sont celles du plan détaillé
  let tetesT: { q: Echantillon; l: number }[] = [];
  { const T0: Terrain = { sol, eau: () => 999, route: () => null }, T1: Terrain = { ...T0, route: routeIci }; const vues: { m: Maison; variante: number; silhouette: Silhouette }[] = [], jardins: DemandeJardin[] = [];
    for (const m of D.houses) { if (!detaillee(m)) { D.boxes.push({ x: m.x, y: m.y + m.h / 2, z: m.z, hx: m.w / 2, hy: m.h / 2, hz: m.d / 2, yaw: m.yaw, mat: m.wall, ghost: false, nu: true }); continue; }
      T.nat(m.x, m.z); m.presEau = pt.eau < 120; const g = (v: number) => gabarit(m, v), q2 = (e: Maison) => (e.x - m.x) * (e.x - m.x) + (e.z - m.z) * (e.z - m.z), pr = vues.filter((e) => q2(e.m) < 1100).sort((a, b) => q2(a.m) - q2(b.m)).slice(0, 6); m.variante = varier(g(0), Math.floor(hash2(Math.floor(m.x), Math.floor(m.z), 41) * 9973), pr); const silhouette = silhouetteDe(g(m.variante)); vues.push({ m, variante: m.variante, silhouette });
      const pm = planMaison(demandeDe(m), T1), f0 = pm.corps[0]!; if (m.enseigne) { const [sn, cs] = sinCos(f0.yaw), g = m.usage === 'atelier' && m.etages > 1; pan(cadre(f0.x, f0.y, f0.z, sn, cs), 0, g ? 5.4 : m.hRdc - 0.3, -f0.d / 2 - 0.14, g ? Math.min(8, f0.w * 0.8) : Math.min(5, f0.w * 0.62), g ? 0.95 : 0.5, m.enseigne.toUpperCase()); }
      for (const s of pm.solides) if (s.genre !== 'sol' || silhouette === 'porche' || pm.pieces) D.boxes.push({ x: s.x, y: s.y, z: s.z, hx: s.hx, hy: s.hy, hz: s.hz, yaw: s.yaw, mat: 'beton', ghost: false, nu: true });
      if (ville && m.usage === 'maison') { const [sn, cs] = sinCos(m.yaw), po = pm.portes.filter((e) => e.fx * sn + e.fz * cs < -0.9).sort((a, b) => b.h - a.h)[0], n = index.proche(m.x - sn * m.d / 2, m.z - cs * m.d / 2, 20); if (!po || !n) continue; const bati = { x0: -m.w / 2, z0: -m.d / 2, x1: m.w / 2, z1: m.d / 2 };
        for (const e of pm.corps) for (const [u, v] of coins(e)) { const dx = u - m.x, dz = v - m.z, a = dx * cs - dz * sn, b = dx * sn + dz * cs; bati.x0 = Math.min(bati.x0, a); bati.x1 = Math.max(bati.x1, a); bati.z0 = Math.min(bati.z0, b); bati.z1 = Math.max(bati.z1, b); }
        jardins.push({ id: `jardin:${m.id}`, x: m.x, z: m.z, yaw: m.yaw, w: m.w, d: m.d, biome: m.biome, graine: Math.floor(hash2(Math.floor(m.x), Math.floor(m.z), 87) * 1e9), mitoyen: m.mitoyen, porte: (po.x - m.x) * cs - (po.z - m.z) * sn, bati, recul: n.dist - n.route.half - 2.3 }); } }
    tetesT = c.routes.flatMap((r) => galeries(r).flatMap((g) => [g.de, g.a].map((k) => ({ q: r.samples[k]!, l: r.half + 22 })))); const parcs: Clos[] = []; for (const q of jardins) { const [sn, cs] = sinCos(q.yaw), J = planJardin(q, T0, (e) => libre(e.x, e.z, sn, cs, e.w, e.d, pole.id) && !surTete(e), parcs.filter((e) => (e.x - q.x) * (e.x - q.x) + (e.z - q.z) * (e.z - q.z) < 3600)); if (J) { parcs.push(J.parcelle); verser([J.plan]); } } if (ville) terrains(parcs, T0); D.jardins = parcs; }
  /** Autour d'une entrée de tunnel, le relief tombe d'un coup : aucune clôture n'enjambe cette marche, un bout serait en l'air ou sous terre. */
  function surTete(o: Rect): boolean {
    const R = Math.sqrt(o.w * o.w + o.d * o.d) / 2; if (!tetesT.some(({ q, l }) => { const a = q.x - o.x, b = q.z - o.z; return a * a + b * b < (R + l) * (R + l); })) return false; const [sn, cs] = sinCos(o.yaw);
    for (const [ax, az, bx, bz] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]] as const) { const n = Math.ceil((ax === bx ? o.d : o.w) / 0.5); let y0 = 0;
      for (let k = 0; k <= n; k++) { const u = (ax + (bx - ax) * k / n) * o.w / 2, v = (az + (bz - az) * k / n) * o.d / 2, y = sol(o.x + u * cs + v * sn, o.z - u * sn + v * cs); if (k && Math.abs(y - y0) > 0.3) return true; y0 = y; } } return false;
  }
  /** Rues sans maison : potagers, vergers et prés clos. Tirage à part et posé en dernier : rien de l'existant ne bouge. */
  function terrains(parcs: Clos[], t: Terrain) {
    const q = rng(graine(c.i, c.j, R.seed, 9100)), dedans = (e: Rect, x: number, z: number, m: number) => { const [sn, cs] = sinCos(e.yaw), dx = x - e.x, dz = z - e.z; return Math.abs(dx * cs - dz * sn) < e.w / 2 + m && Math.abs(dx * sn + dz * cs) < e.d / 2 + m; };
    const garde = [...D.signs, ...D.lamps, ...D.places]; let n = 0;
    for (const rt of c.routes) if ((rt.rang === 'principale' && rt.classe < 4) || rt.rang === 'rue' || rt.rang === 'desserte') for (const s of [1, -1] as const) for (let k = 6; k < rt.samples.length - 6;) {
      const e = rt.samples[k]!, dx = e.x - pole.x, dz = e.z - pole.z, w = 4 + q() * 9, genre = q(), pose = q() < 0.3 + 0.3 * Math.min(1, sig.densite); if (!pose) { k += 16; continue; } k += 4; if (e.tunnel || e.pont || dx * dx + dz * dz > rm * rm) continue;
      const u = rt.half + 2.3 + 7, x = e.x + e.tz * u * s, z = e.z - e.tx * u * s, fx = e.tz * s, fz = -e.tx * s; if (D.batiments.some((o) => dedans({ x: o.x, z: o.z, yaw: o.yaw, w: o.w, d: o.d }, x, z, 5)) || parcs.some((o) => dedans(o, x, z, 1))) continue; if (!libre(x, z, fx, fz, w, 13, 'terrain')) continue;
      const pres = parcs.filter((o) => (o.x - x) * (o.x - x) + (o.z - z) * (o.z - z) < 3600), bat = D.batiments.filter((o) => (o.x - x) * (o.x - x) + (o.z - z) * (o.z - z) < 4900), pts = garde.filter((o) => (o.x - x) * (o.x - x) + (o.z - z) * (o.z - z) < 1600);
      // un bourg en compte jusqu'à soixante : clôtures légères (84 à 174 triangles de loin, contre 400 à 550), une haie ou des lattes sur rue de temps en temps
      const h = q(), l = (['cloture_lisses', 'cloture_grillage', 'muret_moellons'] as const)[Math.floor(q() * 3)]!, legeres = [h < 0.08 ? 'haie_b' : h < 0.2 ? 'cloture_lattes' : l, l === 'muret_moellons' ? 'cloture_lisses' : l] as const;
      const J = planJardin({ id: `terrain:${c.id}:${n}`, x, z, yaw: atan2D(fx, fz), w, d: 0, biome: pole.biome, graine: Math.floor(hash2(Math.floor(x), Math.floor(z), 91) * 1e9), mitoyen: { gauche: false, droite: false }, porte: 0, bati: { x0: -w / 2, z0: 0, x1: w / 2, z1: 0 }, recul: 7, clotures: legeres }, t,
        (o) => libre(o.x, o.z, fx, fz, o.w, o.d, 'terrain') && !surTete(o) && bat.every((b) => recouvre(o, { x: b.x, z: b.z, yaw: b.yaw, w: b.w + 2.4, d: b.d + 2.4 }) <= 0) && !pts.some((p) => dedans(o, p.x, p.z, 0.6)), pres);
      if (!J || J.parcelle.w < 9 || J.parcelle.d < 11) continue; n++; const { plan, parcelle: a } = J, clos = (m: string) => /^(cloture|muret|haie|portillon|portail)/.test(m);
      const sec = pole.biome === 'dunes' || pole.biome === 'canyon' || pole.biome === 'saline' || pole.biome === 'haute' || pole.biome === 'toundra' || pole.biome === 'volcan', verger = !sec && genre < 0.45, pre = !verger && genre > 0.7;
      plan.objets = plan.objets.filter((o) => clos(o.modele) || (!verger && !pre && o.modele !== 'boite_lettres_j')); if (verger || pre) plan.solides = plan.solides.filter((o) => o.genre === 'cloture');
      if (verger) { const [sn, cs] = sinCos(a.yaw), nu = Math.floor((a.w - 5) / 5.5), nv = Math.floor((a.d - 5) / 5.5); for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const p = (i - nu / 2) * 5.5, v = (j - nv / 2) * 5.5; D.vergers.push({ x: a.x + p * cs + v * sn, z: a.z - p * sn + v * cs }); } }
      parcs.push(pre ? { ...a, ouvert: true } : a); verser([plan]); k += Math.ceil((a.w / 2 + 3) / PAS); } }
  // Dernier filet : une boîte qui mordrait sur le gabarit d'une chaussée (0,3 à 4 m au-dessus du ruban) n'est pas posée ; un mur s'interrompt, le convoi passe
  D.boxes = D.boxes.filter((b) => { const rad = Math.sqrt(b.hx * b.hx + b.hz * b.hz); if (b.ghost || rad > 45 || (b.hx === 0.3 && b.hy === 0.475)) return true; const [fx, fz] = sinCos(b.yaw);
    if (b.mat !== 'beton' && b.mat !== 'pave' && b.hy < 1.5 && b.y + b.hy < sol(b.x, b.z) + 0.05 && c.index.bord(b.x, b.z, 12) === null) return false; // rien d'entièrement enterré
    for (const v of index.autour(b.x, b.z) ?? []) { const q = index.routes[Math.floor(v / 65536)]!, k0 = v & 65535, g = q.half - 0.15; for (let k = k0; k < Math.min(k0 + 4, q.samples.length); k++) { const e = q.samples[k]!; if (b.y - b.hy > e.y + 3.6 || b.y + b.hy < e.y + 0.3) continue; const dx = e.x - b.x, dz = e.z - b.z, u = Math.max(0, Math.abs(dx * fz - dz * fx) - b.hx), w = Math.max(0, Math.abs(dx * fx + dz * fz) - b.hz); if (u * u + w * w < g * g) return false; } } return true; });
  return D;
}
