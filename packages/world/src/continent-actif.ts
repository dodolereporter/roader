/** Met le continent à la place de Rives : listes vidées et remplies sur place, lieux de départ, routes de la région pour la carte. */
import { activer, fabrique, type MondeActif } from './actif.ts';
import { decoderAtlas } from './gen/atlas.ts';
import type { Lieu } from './gen/canton.ts';
import type { Route } from './gen/chemin.ts';
import { collisions, type Collisions } from './gen/collisions.ts';
import { solidesDans } from './gen/cases.ts';
import { habillageDe, legersHabillage } from './habillage.monde.ts';
import { tasDe } from './habillage.ts';
import { MondeGen } from './gen/monde.ts';
import { deballer, deballerParts, epavesDe, litsDe, type CantonEnvoye } from './gen/envoi.ts';
import { preparerDepart, RAYON_DEPART, type Depart } from './gen/depart.ts';
import { depaqueter, empaqueter } from './gen/paquet.ts';
import type { Garage } from './garages.ts';
import { cachetteDe } from './cachettes.ts';
import { gisementsDe } from './gen/gisements.ts';
import type { Gisement } from './gisements.ts';
import { FERRY, FLATS, type FicheBac, type Flat } from './places.ts';
import { PONTS } from './ponts.ts';
import { ROADS, type Road } from './roads.ts';
import { BOXES, HOUSES, LAMPS, PARKING, RAILS, ROOFS, SAFE, SIGNS } from './statics.ts';

const ORIGINE = 4096, /** canton de la première soirée pour la graine 11 : évite deux secondes de recherche */ CONNU = { empreinte: '9022eb38', i: 103, j: -56 };
async function lire(): Promise<Uint8Array> {
  const u = new URL('./gen/atlas.bin.gz', import.meta.url), node = (globalThis as { process?: { versions?: { node?: string } } }).process?.versions?.node && u.protocol === 'file:'; let b: Uint8Array;
  if (node) { const nom = 'node:fs/promises', fs = (await import(/* @vite-ignore */ nom)) as typeof import('node:fs/promises'); b = new Uint8Array(await fs.readFile(u)); }
  else { const r = await fetch(u); if (!r.ok) throw new Error('Atlas du continent introuvable'); b = new Uint8Array(await r.arrayBuffer()); }
  if (b[0] !== 0x1f || b[1] !== 0x8b) return b; return new Uint8Array(await new Response(new Blob([b as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
/** Captures d'un paysage lointain : VITE_ORIGINE="x,z" (mètres du monde) y place l'origine locale, donc toute la précision. Jamais en jeu. */
function origineEssai(): [number, number] | null { const v = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_ORIGINE ?? (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.VITE_ORIGINE; if (!v) return null; /* « adresse » : l'origine vient de l'adresse de la page, pour enchaîner plusieurs lieux sans reconstruire */ const w = v === 'adresse' ? new URLSearchParams((globalThis as { location?: { search: string } }).location?.search ?? '').get('origine') : v; if (!w) return null; const [x, z] = w.split(',').map(Number) as [number, number]; if (!Number.isFinite(x) || !Number.isFinite(z)) throw new Error('VITE_ORIGINE attend « x,z »'); return [Math.round(x / ORIGINE) * ORIGINE, Math.round(z / ORIGINE) * ORIGINE]; }
/** Reconnaît l'atlas et le canton : un paquet fait pour un autre continent est refusé. */
const empreinte = (o: Uint8Array) => { let h = 2166136261; for (let i = 0; i < o.length; i += 61) h = Math.imul(h ^ o[i]!, 16777619); return `${o.length}.${(h >>> 0).toString(36)}.${CONNU.i}.${CONNU.j}.${RAYON_DEPART}`; };
/** Le serveur a déjà bâti le départ : il le donne tout fait. */
async function duServeur(octets: Uint8Array): Promise<Depart | null> {
  try { const r = await fetch('/api/depart'); if (!r.ok || !(r.headers.get('content-type') ?? '').includes('octet-stream') || !r.body) return null; return depaqueter(new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), empreinte(octets)); } catch { return null; }
}
/** Dans la page : paquet du serveur, ou calcul par un Worker s'il tarde ou manque ; ailleurs, sur place. */
async function depart(gen: MondeGen, octets: Uint8Array): Promise<Depart> {
  if (typeof document === 'undefined') return preparerDepart(gen, CONNU.i, CONNU.j);
  const s = duServeur(octets), d = await Promise.race([s, new Promise<null>((ok) => setTimeout(() => ok(null), 1200))]); if (d) return d;
  return Promise.race([calcule(gen, octets), s.then((e) => e ?? new Promise<never>(() => {}))]);
}
async function calcule(gen: MondeGen, octets: Uint8Array): Promise<Depart> {
  if (typeof document !== 'undefined' && typeof Worker !== 'undefined') try {
    const w = new Worker(new URL('./gen/depart.worker.ts', import.meta.url), { type: 'module' });
    try { return await new Promise<Depart>((ok, non) => { const t = setTimeout(() => non(new Error('délai dépassé')), 20000); w.onmessage = (e: MessageEvent<Depart>) => { clearTimeout(t); ok(e.data); }; w.onerror = (e) => { clearTimeout(t); non(new Error(e.message)); }; w.postMessage({ octets, i: CONNU.i, j: CONNU.j }); }); } finally { w.terminate(); }
  } catch (e) { console.warn('Départ calculé sur le fil principal :', (e as Error).message); }
  return preparerDepart(gen, CONNU.i, CONNU.j);
}
export async function demarrerContinent(): Promise<void> {
  const octets = await lire(), gen = new MondeGen({ atlas: decoderAtlas(octets) }), tot = await depart(gen, octets), d = tot.d, [ox, oz] = origineEssai() ?? [Math.round(d.aire.x / ORIGINE) * ORIGINE, Math.round(d.aire.z / ORIGINE) * ORIGINE];
  const locales = new Map<string, Road>(); /** route en coordonnées locales, une seule copie par tracé ; une entrée de tunnel reculée ne l'est que dans son canton, le voisin garde l'autre tracé */ const cleLocale = (r: Route) => (r.recule ? r.id + '*' : r.id), locale = (r: Route): Road => { const cle = cleLocale(r); let l = locales.get(cle); if (!l) { if (locales.size > 90) for (const k of [...locales.keys()].slice(0, 30)) if (!fixes.has(k)) locales.delete(k); locales.set(cle, l = { index: r.index, id: r.id, label: r.label, half: r.half, surface: r.surface, length: r.length, classe: r.classe, samples: r.samples.map((q) => ({ ...q, x: q.x - ox, z: q.z - oz })) }); } return l; }, fixes = new Set<string>();
  /** Tuiles prêtes d'avance : jusqu'à seize autour de chaque endroit suivi, et jamais plus de `PLEIN`. Trop petite, la réserve en chassait d'utiles, aussitôt redemandées : le fil recalculait sans fin. */
  const PETITE = 40, PLEIN = 280; let reserve = PETITE, suivis: readonly (readonly [number, number, number?, boolean?])[] = [], tri = 0;
  const pretes = new Map<string, Collisions>(), enCours = new Set<string>(), garder = (k: string, c: Collisions) => { if (pretes.size > reserve + 16) pretes.delete(pretes.keys().next().value!); pretes.set(k, c); };
  /** Quatre fois par seconde au plus, une réserve pleine rend ce qui n'est plus près de personne. Les tuiles en service n'y sont plus : aucune n'est touchée. */
  const trier = () => { if (pretes.size + enCours.size < reserve || Date.now() - tri < 250) return; tri = Date.now(); for (const k of pretes.keys()) { const [i, j] = k.split(',').map(Number) as [number, number]; if (!suivis.some(([x, z]) => Math.abs((i + 0.5) * 256 - x) < 640 && Math.abs((j + 0.5) * 256 - z) < 640)) pretes.delete(k); } };
  // changer de qualité ferme les Workers : leurs demandes en cours ne reviendront jamais, on les oublie pour les refaire avec les nouveaux
  /** tuiles manquées, redemandées après un repos */ const ratees = new Map<string, { e: Error; t: number }>(), REPOS = 30000;
  let ateliers = fabrique.collisions; const prevoir = (i: number, j: number, vite = false, /** posée dès qu'elle arrive, elle n'attend pas dans la réserve */ due = false) => { const k = i + ',' + j; if (!vite && !due && pretes.size + enCours.size >= reserve) return; /* réserve pleine d'utiles : la suite se calculera à son tour, plutôt que d'en chasser une */ if (ateliers !== fabrique.collisions) { ateliers = fabrique.collisions; enCours.clear(); ratees.clear(); } if (!fabrique.collisions || pretes.has(k) || enCours.has(k) || enCours.size > 12 && !vite || Date.now() - (ratees.get(k)?.t ?? 0) < REPOS) return; enCours.add(k); void fabrique.collisions(i, j).then((c) => { ratees.delete(k); garder(k, c); }, (e: Error) => { ratees.set(k, { e, t: Date.now() }); console.error('Collisions :', e); }).finally(() => enCours.delete(k)); };
  const murs = new Map<string, ReturnType<MondeActif['solides']>>(), mursDe = (i: number, j: number) => { const k = i + ',' + j; let l = murs.get(k); if (!l) { if (murs.size > 60) murs.delete(murs.keys().next().value!); const s = solidesDans(gen, ox + i * 64, oz + j * 64, ox + (i + 1) * 64, oz + (j + 1) * 64); l = []; for (let e = 0; e < s.length; e += 7) l.push({ x: s[e]! - ox, y: s[e + 1]!, z: s[e + 2]! - oz, yaw: s[e + 3]!, hx: s[e + 4]!, hy: s[e + 5]!, hz: s[e + 6]! }); const g = legersHabillage(gen, ox + i * 64, oz + j * 64, ox + (i + 1) * 64, oz + (j + 1) * 64); for (let e = 0; e < g.length; e += 10) l.push({ x: g[e]! - ox, y: g[e + 1]!, z: g[e + 2]! - oz, yaw: g[e + 3]!, hx: g[e + 4]!, hy: g[e + 5]!, hz: g[e + 6]! }); murs.set(k, l); } return l; };
  // cantons reçus d'un Worker : le jeu n'attend jamais leur construction. Sans Worker (serveur, essais, démarrage), tout se calcule sur place.
  type C = ReturnType<MondeGen['canton']>; const recus = new Map<string, Pick<CantonEnvoye, 'ponts' | 'epaves' | 'lits' | 'gisements'>>(), attendus = new Map<string, { p: Promise<void>; lancer: () => void }>();
  for (const e of tot.cantons) { if (!gen.R.vu(e.i, e.j)) gen.R.recevoir(deballer(gen.R, e)); recus.set(e.i + ',' + e.j, { ponts: e.ponts, epaves: e.epaves, lits: e.lits, gisements: e.gisements }); }
  let bureau = fabrique.canton; const demander = (i: number, j: number): Promise<void> => { if (bureau !== fabrique.canton) { bureau = fabrique.canton; if (bureau) for (const a of attendus.values()) a.lancer(); }
    const k = i + ',' + j; let a = attendus.get(k); if (!a) { let fini = () => {}; const p = new Promise<void>((ok) => { fini = ok; }), lancer = () => fabrique.canton!(i, j, (e) => { if (!gen.R.vu(i, j)) gen.R.recevoir(deballer(gen.R, e)); if (recus.size > 60) recus.delete(recus.keys().next().value!); recus.set(k, { ponts: e.ponts, epaves: e.epaves, lits: e.lits, gisements: e.gisements }); attendus.delete(k); fini(); }, /* sans ce canton, le jeu continue ; il sera redemandé après un repos */ (e) => { console.error('Canton :', e); fini(); setTimeout(() => attendus.delete(k), REPOS); }); attendus.set(k, a = { p, lancer }); lancer(); } return a.p; };
  // au serveur : ces cantons coûtent de 50 à 300 ms ; pris dans le pas de jeu, ils arrêtaient tous les joueurs. Un joueur qui arrive avant la fin les fait bâtir sur place, comme avant : mêmes nombres
  const AVANCE = 1800, PRES = 900, A_LA_FOIS = 2, commandes = new Set<string>(), voisinsDe = new Map<string, [number, number][]>(); let derniers: readonly (readonly [number, number, number?, boolean?])[] = [], presents: [number, number][] = [], gardes = 60; /** endroits où quelqu'un va être posé, gardés vingt secondes */ const vises = new Map<string, [number, number, number]>();
  const devancer = (points: readonly (readonly [number, number, number?, boolean?])[]) => {
    derniers = suivis = points; reserve = Math.min(PLEIN, Math.max(PETITE, (points.length + 1) * 16)); trier(); if (!fabrique.avance || fabrique.canton) return; const vus = new Map<string, [number, number, number]>(); for (const [k, v] of vises) if (Date.now() - v[2] > 20_000) vises.delete(k); presents = [...[...vises.values()].map(([x, z]): [number, number] => [x + ox, z + oz]), ...points.map(([x, z]): [number, number] => [x + ox, z + oz])];
    for (const [X, Z] of presents) { const a = Math.round(X / 128), b = Math.round(Z / 128), q = a + ',' + b; let l = voisinsDe.get(q); if (!l) { if (voisinsDe.size > 2000) voisinsDe.clear(); voisinsDe.set(q, l = gen.coordsDans(a * 128 - AVANCE, b * 128 - AVANCE, a * 128 + AVANCE, b * 128 + AVANCE)); }
      for (const [i, j] of l) { const k = i + ',' + j, c = gen.atlas.centre(i, j), d = Math.hypot(c[0] - X, c[1] - Z), v = vus.get(k); if (!v || d < v[2]) vus.set(k, [i, j, d]); } }
    gen.R.garder(vus.size * 2); gardes = Math.max(60, vus.size * 2); if (commandes.size >= A_LA_FOIS) return;
    // d'abord le nécessaire sous ceux qui attendent d'entrer, le premier arrivé servi en entier avant le suivant ; le reste après, au plus proche
    let rang = 0; for (const [x, z] of vises.values()) { rang++; for (const [i, j] of gen.coordsDans(x + ox - PRES, z + oz - PRES, x + ox + PRES, z + oz + PRES)) { const v = vus.get(i + ',' + j); if (v && v[2] >= 0) vus.set(i + ',' + j, [i, j, rang - 1e6]); } }
    for (const [k, [i, j]] of [...vus].sort((a, b) => a[1][2] - b[1][2])) { if (commandes.has(k) || gen.R.vu(i, j) && recus.has(k)) continue; commandes.add(k);
      fabrique.avance(i, j).then(async (e) => { const s = deballerParts(gen.R, e); let r = s.next(); while (!r.done) { await new Promise((ok) => setTimeout(ok, 1)); r = s.next(); } if (!gen.R.vu(i, j)) gen.R.recevoir(r.value); while (recus.size > gardes) recus.delete(recus.keys().next().value!); recus.set(k, { ponts: e.ponts, epaves: e.epaves, lits: e.lits, gisements: e.gisements }); })
        .then(() => commandes.delete(k), (e: Error) => { console.error('Canton préparé d’avance :', e.message); setTimeout(() => commandes.delete(k), REPOS).unref?.(); }); if (commandes.size >= A_LA_FOIS) return; }
  };
  const apprete = (x: number, z: number): boolean => {
    if (!fabrique.avance || fabrique.canton) return true; if (gen.coordsDans(x + ox - PRES, z + oz - PRES, x + ox + PRES, z + oz + PRES).every(([i, j]) => gen.R.vu(i, j))) return true;
    vises.set(Math.round(x / 64) + ',' + Math.round(z / 64), [x, z, Date.now()]); devancer(derniers); return false;
  };
  const la = (i: number, j: number) => !!gen.R.vu(i, j) && (recus.has(i + ',' + j) || i === d.i && j === d.j);
  /** Vrai si le canton de ce point peut répondre tout de suite ; sinon il est demandé. */ const pretEn = (x: number, z: number) => { if (!fabrique.canton) return true; const [i, j] = gen.coordsCanton(x, z); if (gen.R.vu(i, j)) return true; void demander(i, j); return false; };
  const dans = (x: number, z: number, r: number): C[] => { const X = x + ox, Z = z + oz; if (!fabrique.canton) return gen.cantonsDans(X - r, Z - r, X + r, Z + r); return gen.coordsDans(X - r, Z - r, X + r, Z + r).flatMap(([i, j]) => { if (la(i, j)) return [gen.canton(i, j)]; void demander(i, j); return []; }); };
  const libre = { zone: 0 as const, road: 999 };
  // un décor de canton ne se construit que si un garage est vraiment à portée
  const garages = new Map<string, Garage[]>(), garagesDe = (c: ReturnType<MondeGen['canton']>, x: number, z: number, r: number): Garage[] => { const k = c.i + ',' + c.j, vu = garages.get(k); if (vu) return vu; const L = c.lieux.filter((l) => l.genre === 'garage'); if (L.length && !L.some((l) => Math.hypot(l.x - ox - x, l.z - oz - z) < r + 60)) return [];
    const P = L.length ? recus.get(k)?.ponts ?? gen.decor(c.i, c.j).ponts : [], o = P.map((p, n): Garage => { const l = L.reduce((a, b) => (Math.hypot(b.x - p.x, b.z - p.z) < Math.hypot(a.x - p.x, a.z - p.z) ? b : a)), depart = c.i === d.i && c.j === d.j && n === 0; return { pont: { ...p, id: depart ? 'garage' : `pont:${k}${n ? ':' + n : ''}`, x: p.x - ox, z: p.z - oz }, lieu: depart ? FLATS.find((f) => f.id === 'garage')! : { id: l.id, label: l.label, x: l.x - ox, z: l.z - oz, y: l.y, r: l.r, blend: 20 } }; }); garages.set(k, o); return o; };
  // bacs des autres bourgs : même fiche que celui du départ, en coordonnées locales
  const bacs = new Map<string, FicheBac>(), bacDe = (b: ReturnType<MondeGen['canton']>['bacs'][number]): FicheBac => { let f = bacs.get(b.id); if (!f) { if (bacs.size > 40) bacs.delete(bacs.keys().next().value!); bacs.set(b.id, f = { id: b.id, nom: b.label, deckY: b.deckY, eau: gen.eau((b.a.x + b.b.x) / 2, (b.a.z + b.b.z) / 2)?.niveau ?? b.deckY - 2.2, len: b.len, wid: b.wid, yaw: b.yaw, speed: b.speed, dwell: b.dwell, west: { x: b.a.x - ox, z: b.a.z - oz }, east: { x: b.b.x - ox, z: b.b.z - oz }, reserve: [] }); } return f; };
  const recoltes = new Map<string, Gisement[]>(), recolteDe = (c: C): Gisement[] => { const k = c.i + ',' + c.j; let l = recoltes.get(k); if (!l) { if (recoltes.size > 80) recoltes.delete(recoltes.keys().next().value!); recoltes.set(k, l = (recus.get(k)?.gisements ?? gisementsDe(gen, c)).map((g) => ({ id: `g:${k}:${g.n}`, genre: g.genre, x: g.x - ox, y: g.y, z: g.z - oz, yaw: g.yaw }))); } return l; };
  const caches = new Map<string, ReturnType<typeof cachetteDe>>();
  let n = 0; const monde: MondeActif = { id: 'continent-11', ox, oz, gen, octets, prevoir, devancer, apprete, ratee: (x, z, r) => { for (const [k, q] of ratees) { const [i, j] = k.split(',').map(Number) as [number, number]; if (x + r > i * 256 && x - r < (i + 1) * 256 && z + r > j * 256 && z - r < (j + 1) * 256) return q.e; } return null; },
    preparer: async (x, z, r) => { if (fabrique.canton) await Promise.all(gen.coordsDans(x + ox - r, z + oz - r, x + ox + r, z + oz + r).map(([i, j]) => (la(i, j) ? null : demander(i, j)))); },
    epaves: (x, z, r) => dans(x, z, r + 400).flatMap((c) => recus.get(c.i + ',' + c.j)?.epaves ?? epavesDe(gen.decor(c.i, c.j))).filter((e) => e.cx >= x + ox - r && e.cx < x + ox + r && e.cz >= z + oz - r && e.cz < z + oz + r),
    lits: (x, z, r) => { const l = gen.coordsDans(x + ox - r, z + oz - r, x + ox + r, z + oz + r).map(([i, j]) => { const e = recus.get(i + ',' + j); if (e) return e.lits; if (!fabrique.canton) return litsDe(gen.decor(i, j)); void demander(i, j); return null; }); return l.includes(null) ? null : l.flatMap((q) => q!).filter((q) => Math.hypot(q.cx - ox - x, q.cz - oz - z) <= r); },
    tas: (x, z) => { if (fabrique.canton) return null; const S = habillageDe(gen); return S.autour(x + ox, z + oz, 70).filter((e) => /:garage$/.test(e.id)).flatMap((e) => { const H = S.lieu(e.id); return H ? tasDe(H).map((t) => ({ ...t, x: t.x - ox, z: t.z - oz })) : []; }); },
    ground: (x, z) => (pretEn(x + ox, z + oz) ? gen.ground(x + ox, z + oz) : { y: gen.naturel(x + ox, z + oz), ...libre }), surfaceY: (x, z) => (pretEn(x + ox, z + oz) ? gen.surfaceY(x + ox, z + oz) : gen.naturel(x + ox, z + oz)),
    nearestRoad: (x, z, max = 40) => { if (!pretEn(x + ox, z + oz)) return null; const q = gen.nearestRoad(x + ox, z + oz, max); if (!q) return null; const road = locale(q.road), i = q.road.samples.indexOf(q.sample); return { road, sample: road.samples[i]!, dist: q.dist, side: q.side }; },
    treesIn: (cx, cz) => gen.treesIn(cx + ox / 128, cz + oz / 128).map((t) => ({ ...t, x: t.x - ox, z: t.z - oz })),
    rive: (x, z) => gen.eau(x + ox, z + oz)?.dist ?? 999, niveau: (x, z) => { const e = gen.eau(x + ox, z + oz); return e && e.dist < 0 ? e.niveau : null; },
    tuile: (i, j, toutDeSuite = false) => { const k = i + ',' + j, c = pretes.get(k); if (c) { pretes.delete(k); return c; } if (!toutDeSuite && fabrique.collisions) { prevoir(i, j, false, true); return null; } if (++n % 200 === 0) gen.liberer([[ox + i * 256, oz + j * 256], ...presents], 14000); return collisions(gen, i, j, ox, oz); },
    garages: (x, z, r) => dans(x, z, r).flatMap((c) => garagesDe(c, x, z, r)).filter((g) => Math.hypot(g.pont.x - x, g.pont.z - z) < r),
    cachettes: (x, z, r) => dans(x, z, r).flatMap((c) => { const k = c.i + ',' + c.j; let q = caches.get(k); if (q === undefined) { if (caches.size > 200) caches.clear(); q = c.i === d.i && c.j === d.j ? null /* pas au départ : il se mérite */ : cachetteDe(gen.graine, c); if (q) q = { ...q, x: q.x - ox, z: q.z - oz }; caches.set(k, q); } return q && Math.hypot(q.x - x, q.z - z) < r ? [{ ...q, y: 0 }] : []; }),
    gisementsPrets: (x, z, r) => { if (!fabrique.canton) return true; let ok = true; for (const [i, j] of gen.coordsDans(x + ox - r, z + oz - r, x + ox + r, z + oz + r)) if (!la(i, j)) { void demander(i, j); ok = false; } return ok; }, gisements: (x, z, r) => dans(x, z, r).flatMap(recolteDe).filter((g) => (g.x - x) * (g.x - x) + (g.z - z) * (g.z - z) < r * r),
    bacs: (x, z, r) => dans(x, z, r).filter((c) => c.i !== d.i || c.j !== d.j).flatMap((c) => c.bacs.map(bacDe)),
    solides: (x, z, r) => { const o: ReturnType<MondeActif['solides']> = []; for (let i = Math.floor((x - r - 12) / 64); i <= Math.floor((x + r + 12) / 64); i++) for (let j = Math.floor((z - r - 12) / 64); j <= Math.floor((z + r + 12) / 64); j++) for (const b of mursDe(i, j)) if (Math.hypot(b.x - x, b.z - z) < r + Math.hypot(b.hx, b.hz)) o.push(b); return o; } };
  // les lieux du bourg de départ reprennent les rôles que connaissent les missions, la carte et le serveur
  const c = gen.canton(d.i, d.j), L = c.lieux, un = (...g: string[]): Lieu => { for (const q of g) { const l = L.find((e) => e.genre === q); if (l) return l; } return d.aire; }, poser = (id: string, l: Lieu) => { const f = FLATS.find((q) => q.id === id)!; Object.assign(f, { label: l.label, x: l.x - ox, z: l.z - oz, y: l.y, r: l.r, blend: 20 } satisfies Partial<Flat>); };
  poser('depart', d.aire); poser('garage', un('garage')); poser('quai', un('quai')); poser('est', un('embarcadere', 'quai')); poser('motel', un('motel')); poser('pension', un('pension', 'cafe', 'motel')); poser('poste', un('poste')); poser('belvedere', un('belvedere')); poser('col', un('col', 'belvedere'));
  const prises = new Set(['aire', 'garage', 'quai', 'embarcadere', 'motel', 'poste', 'belvedere', 'col'].map((g) => L.find((l) => l.genre === g)?.id)); const R = RAYON_DEPART, X = d.aire.x, Z = d.aire.z;
  for (const l of gen.lieuxDans(X - R, Z - R, X + R, Z + R)) if (!prises.has(l.id)) FLATS.push({ id: l.id, label: l.label, x: l.x - ox, z: l.z - oz, r: l.r, blend: 20, y: l.y });
  for (const l of [BOXES, HOUSES, ROOFS, SIGNS, LAMPS, RAILS, ROADS, PARKING] as unknown[][]) l.length = 0;
  // le véhicule de tête s'avance : sa remorque reste sur la place
  const places = [...d.places].sort((a, b) => b.long - a.long); for (const p of places) { const f = p.long > 12 ? 6 : 0; PARKING.push({ x: p.x - ox + Math.sin(p.yaw) * f, z: p.z - oz + Math.cos(p.yaw) * f, y: p.y, yaw: p.yaw }); }
  for (const r of gen.routesDans(X - R, Z - R, X + R, Z + R)) if (r.rang === 'principale' || r.half > 2.4) { fixes.add(cleLocale(r)); ROADS.push(locale(r)); } ROADS.forEach((r, i) => { r.index = i; });
  PONTS.length = 0; { const g = garagesDe(c, FLATS.find((f) => f.id === 'garage')!.x, FLATS.find((f) => f.id === 'garage')!.z, 1e6)[0]; if (g) PONTS.push(g.pont); }
  // le bac du bourg de départ, sur son axe ; sans bac dans ce canton, il reste au loin
  const b = c.bacs[0]; if (b) {
    Object.assign(FERRY, bacDe(b), { id: 'bac' });
    if (tot.reserve) FERRY.reserve = tot.reserve.map((q) => ({ x: q.x - ox, y: q.y, z: q.z - oz, yaw: q.yaw }));
  } else { Object.assign(FERRY, { deckY: -400, eau: -402.2 }); FERRY.west = { x: -60000, z: -60000 }; FERRY.east = { x: -59400, z: -60000 }; } void SAFE;
  if (typeof document === 'undefined') monde.depart = () => empaqueter(tot, empreinte(octets));
  activer(monde); await fil(octets, ox, oz);
}
/** Côté serveur, un fil à part prépare les tuiles ; sans lui, elles se calculent sur place. */
async function fil(octets: Uint8Array, ox: number, oz: number) {
  const P = (globalThis as { process?: { versions?: { node?: string }; env?: Record<string, string | undefined> } }).process; if (!P?.versions?.node || !import.meta.url.startsWith('file:')) return;
  try { const nom = 'node:worker_threads', { Worker } = (await import(/* @vite-ignore */ nom)) as typeof import('node:worker_threads'), f = './gen/collisions.fil.ts', w = new Worker(new URL(/* @vite-ignore */ f, import.meta.url), { workerData: { octets, ox, oz }, env: { ...P.env, MONDE: '' } }), attente = new Map<number, [(c: never) => void, (e: Error) => void]>(); let id = 0; w.unref();
    w.on('message', ([k, c]: [number, never]) => { attente.get(k)?.[0](c); attente.delete(k); }); w.on('error', (e: Error) => { console.error('Fil des collisions arrêté, calcul sur place :', e.message); fabrique.collisions = null; fabrique.avance = null; for (const [, non] of attente.values()) non(e); attente.clear(); });
    fabrique.collisions = (i, j) => new Promise((ok, non) => { attente.set(++id, [ok, non]); w.postMessage([id, i, j]); }); fabrique.avance = (i, j) => new Promise((ok, non) => { attente.set(++id, [ok, non]); w.postMessage([id, i, j, 'canton']); }); w.on('message', () => { fabrique.livre = Date.now(); });
  } catch (e) { console.warn('Collisions calculées sur le fil principal :', (e as Error).message); }
}
