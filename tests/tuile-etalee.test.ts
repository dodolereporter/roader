/** Une tuile de collisions se monte et se démonte par morceaux : jamais d'image arrêtée, jamais de sol à moitié là, et au bout le même sol qu'en une fois. */
import { beforeAll, expect, test, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { actif, fabrique } from '@roader/world';
import { collisions, decoderAtlas, deballer, deballerParts, emballer, MondeGen } from '@roader/world/gen';
import { alongRoad, bandes, initPhysics, RAPIER, Sim, WalkerCtl, type WalkState } from '@roader/physics';
import { defaultSpec, layoutOf, type ItemEnt } from '@roader/content';
beforeAll(() => initPhysics());
type Vue = readonly [number, number, number];
const A = actif!, faits = new Map<string, ReturnType<typeof collisions>>(), calcul = (i: number, j: number) => { const k = `${i},${j}`; let c = faits.get(k); if (!c) faits.set(k, c = collisions(A.gen, i, j, A.ox, A.oz)); return c; };
fabrique.collisions = (i, j) => Promise.resolve(calcul(i, j)); const souffler = () => new Promise((r) => setImmediate(r));
/** du bourg de départ vers la campagne : la tuile la plus chargée des environs est sur le chemin */
const Y = (x: number, z: number) => A.surfaceY(x, z), trajet: Vue[] = []; for (let k = 0; k <= 900; k++) { const x = -1700 + k * 3.1, z = -1860 + k * 0.4; trajet.push([x, z, Y(x, z)]); }
const tuile = (v: Vue) => `${Math.floor(v[0] / 256)},${Math.floor(v[1] / 256)}`;

test('les bandes redonnent exactement les mêmes triangles, dans l’ordre', () => {
  for (const m of [calcul(-7, -8).sol, calcul(-7, -8).dur, calcul(-3, -7).sol]) { if (!m) continue; const lu = (q: { pos: Float32Array; idx: Uint32Array }) => [...q.idx].flatMap((v) => [q.pos[v * 3]!, q.pos[v * 3 + 1]!, q.pos[v * 3 + 2]!]), L = [...bandes(m)]; expect(L.flatMap(lu)).toEqual(lu(m)); for (const b of L) expect(b.idx.length).toBeLessThanOrEqual(2048 * 3); }
});
test('en roulant : sol toujours prêt, travail borné par image, même monde qu’en une fois', async () => {
  const un = new Sim(), deux = new Sim(), annexes = un.world.bodies.len(); for (const s of [un, deux]) for (;;) { if (s.focus([trajet[0]!], 130, 1)) break; await souffler(); }
  let pire = 0, morceaux = 0, compares = 0; const durees: number[] = [];
  for (const [n, v] of trajet.entries()) {
    for (let e = 0; e < 6; e++) { un.focus([v], 130, 1); const c = deux.world.colliders.len(), t = performance.now(); deux.focus([v], 130, 1, undefined, 1); durees.push(performance.now() - t); const d = Math.abs(deux.world.colliders.len() - c); if (d) morceaux++; pire = Math.max(pire, d); await souffler(); }
    un.step(() => null); deux.step(() => null); expect(deux.tuilesEnPlace().has(tuile(v)), `sol absent sous le joueur, point ${n}`).toBe(true);
    if (n % 5) continue; for (const [a, b] of [[0, 0], [9, -14], [-21, 6], [2, 30]] as const) { const o: [number, number, number] = [v[0] + a, v[2] + 40, v[1] + b]; if (!un.tuilesEnPlace().has(tuile([o[0], o[2], 0])) || !deux.tuilesEnPlace().has(tuile([o[0], o[2], 0]))) continue; const p = un.rayon(o, [0, -1, 0], 90), q = deux.rayon(o, [0, -1, 0], 90); expect(!!q).toBe(!!p); if (p && q) { compares++; expect(q.t).toBeCloseTo(p.t, 3); } }
  }
  durees.sort((a, b) => a - b); process.stderr.write(`\n${morceaux} morceaux, ${pire} volumes au plus d'un coup, ${compares} sols comparés ; 99,9 % des images sous ${durees[Math.floor(durees.length * 0.999)]!.toFixed(2)} ms\n`);
  expect(morceaux).toBeGreaterThan(60); expect(compares).toBeGreaterThan(400); expect(pire, 'volumes posés ou retirés en une image').toBeLessThanOrEqual(500);
  for (let e = 0; e < 60; e++) { un.focus([trajet[900]!], 130, 1); deux.focus([trajet[900]!], 130, 1, undefined, 1); await souffler(); }
  expect([...deux.tuilesEnPlace()].sort()).toEqual([...un.tuilesEnPlace()].sort()); expect(deux.world.colliders.len(), 'aucun volume oublié').toBe(un.world.colliders.len()); for (const q of [un, deux]) expect(q.world.bodies.len(), 'aucun corps oublié').toBe((q as unknown as { groupes: { tuiles: Map<string, { corps: unknown[] }> }[] }).groupes.reduce((n, g) => n + [...g.tuiles.values()].reduce((m, t) => m + t.corps.length, 0), 0) + (q as unknown as { libres: unknown[] }).libres.length + annexes); 
}, 170_000);
test('un joueur jeté loin sur une tuile inconnue a son sol d’un seul coup', async () => {
  const s = new Sim(), v = trajet[600]!; for (let e = 0; e < 40 && !s.tuilesEnPlace().has(tuile(v)); e++) { const c = s.world.colliders.len(); s.focus([v], 130, 1, undefined, 1); if (s.world.colliders.len() > c) expect(s.tuilesEnPlace().size).toBeGreaterThan(0); await souffler(); } expect(s.tuilesEnPlace().has(tuile(v))).toBe(true);
}, 60_000);
test('la durée d’un morceau reste loin d’une image', () => {
  // le plus court de cinq passages : la charge de la machine ne compte pas, seulement le travail
  const c = calcul(-3, -7), t = [...Array(5)].map(() => { const s = new Sim() as unknown as { monter(...a: unknown[]): Generator<void>; corpsDe(...a: unknown[]): unknown }, G = { dx: 0, dy: 0, dz: 0, tuiles: new Map() }, g = s.monter(G, { k: '-3,-7', i: -3, j: -7, b: s.corpsDe(G, -3, -7), legers: new Map() }, c), l: number[] = []; for (;;) { const a = performance.now(), r = g.next(); l.push(performance.now() - a); if (r.done) return l; } });
  const m = t[0]!.map((_, k) => Math.min(...t.map((l) => l[k]!))); process.stderr.write(`\n${m.length} morceaux, le plus long ${Math.max(...m).toFixed(2)} ms, la tuile entière ${m.reduce((a, b) => a + b, 0).toFixed(1)} ms\n`); expect(m.length).toBeGreaterThan(6); expect(Math.max(...m)).toBeLessThan(4);
}, 60_000);
test('un canton reçu par morceaux est le même qu’en une fois', () => {
  const [i, j] = A.gen.coordsCanton(A.ox, A.oz), neuf = () => new MondeGen({ atlas: decoderAtlas(A.octets) }), P = neuf(), Q = neuf(); let parts = 0;
  for (const [a, b] of [[0, 0], [1, 0], [0, 1], [-1, 0]] as const) { const e = emballer(A.gen, i + a, j + b), s = deballerParts(P.R, structuredClone(e)); let r = s.next(); while (!r.done) { parts++; r = s.next(); } const c = deballer(Q.R, structuredClone(e)); expect(r.value.routes).toEqual(c.routes); expect(r.value.index).toEqual(c.index); expect(r.value.lieux).toEqual(c.lieux); } expect(parts).toBeGreaterThan(3);
}, 60_000);

/** Sol sous un point, vu d'assez haut pour passer au-dessus de tout ce qui pend. */
const sous = (s: Sim, x: number, z: number, y: number) => { const h = s.rayon([x, y + 3, z], [0, -1, 0], 30); return h ? y + 3 - h.t : null; };
const montee = (s: Sim) => (s as unknown as { chantier: unknown }).chantier !== null, restes = (s: Sim) => (s as unknown as { adieux: unknown[] }).adieux.length;
test('téléportation, réapparition et vol rapide : jamais de sol à moitié là', async () => {
  const s = new Sim(), v0 = trajet[0]!; let vus = 0;
  // sauts d'un bout à l'autre pendant qu'une tuile se monte ; la réapparition charge d'un coup, par-dessus un montage en cours
  for (let n = 0; n < 24; n++) { const v = trajet[[0, 420, 890, 150, 700, 300][n % 6]!]!; for (let e = 0; e < 3 + n % 4; e++) { s.focus([v], 130, 1, undefined, 1); s.step(() => null); await souffler(); } if (montee(s)) vus++;
    if (n % 2) { s.focus([v], 90, 99); expect(montee(s)).toBe(false); expect(restes(s)).toBe(0); } for (let e = 0; e < 4; e++) { s.focus([v], 130, 1, undefined, 1); s.step(() => null); await souffler(); } expect(s.tuilesEnPlace().has(tuile(v)), `saut ${n}`).toBe(true); const y = sous(s, v[0], v[1], v[2]); expect(y, `saut ${n}`).not.toBeNull(); expect(Math.abs(y! - v[2])).toBeLessThan(0.6); }
  expect(vus, 'des sauts ont bien coupé un montage').toBeGreaterThan(3);
  // vol à 300 m/s, soixante images par seconde : une fois la tuile sous l'œil en service, elle est entière
  const entier = new Map<string, number>(), compte = (k: string) => { const T = [...(s as unknown as { groupes: { tuiles: Map<string, { corps: { numColliders(): number }[] }> }[] }).groupes].map((g) => g.tuiles.get(k)).find(Boolean); return T ? T.corps.reduce((a, b) => a + b.numColliders(), 0) : -1; };
  for (let e = 0; e < 60; e++) { s.focus([v0], 130, 1, undefined, 1); s.step(() => null); await souffler(); }
  for (let d = 0; d < 2700; d += 5) { const x = v0[0] + d, z = v0[1] + d * 0.13, v: Vue = [x, z, Y(x, z)]; s.focus([v], 130, 1, undefined, 1); s.step(() => null); await souffler(); for (const k of s.tuilesEnPlace()) { const n = compte(k), a = entier.get(k); if (a === undefined) entier.set(k, n); else if (a !== n) expect(n, 'une tuile en service ne grandit plus').toBe(a); } expect(s.tuilesEnPlace().has(tuile(v)), `vol, ${d} m`).toBe(true); }
  expect(entier.size).toBeGreaterThan(8);
}, 170_000);
test('une tuile incomplète ne répond ni aux rayons ni aux essais de place', async () => {
  // le serveur pose et dégage d'après ces réponses : un sol sans ses rochers ferait croire la place libre
  const s = new Sim(), P = s as unknown as { chantier: { t: { k: string; i: number; j: number } } | null; adieux: unknown[] }; let muets = 0, partis = 0, vus = 0; const nu = Object.assign(Object.create(s), { entiere: () => undefined }) as Sim;
  for (const v of trajet.filter((_, n) => n % 2 === 0)) { s.focus([v], 130, 1, undefined, 1); s.step(() => null); await souffler(); const c = P.chantier?.t; if (P.adieux.length) partis++; if (!c) continue; muets++; for (const [a, b] of [[40, 40], [128, 100], [200, 215]] as const) { const x = c.i * 256 + a, z = c.j * 256 + b, y = Y(x, z); if (nu.rayon([x, y + 3, z], [0, -1, 0], 30)) vus++; expect(s.rayon([x, y + 3, z], [0, -1, 0], 30)).toBeNull(); expect(s.touche([x, y - 0.2, z], [0, 0, 0, 1], new RAPIER.Cuboid(2, 2, 2))).toBe(false); } }
  expect(vus, 'sans la garde, ces rayons touchaient').toBeGreaterThan(10); expect(muets).toBeGreaterThan(20); expect(partis).toBeGreaterThan(5);
}, 90_000);
test('à 130 km/h, comme le serveur : jamais une roue sans sol', async () => {
  const { gen, ox, oz } = A, R = gen.routesDans(ox - 4000, oz - 4000, ox + 4000, oz + 4000).filter((r) => r.length > 2500).sort((a, b) => b.length - a.length)[0]!, r = { ...R, samples: R.samples.map((q) => ({ ...q, x: q.x - ox, z: q.z - oz })) }, s = new Sim(), l = defaultSpec('utilitaire'), en = (m: number) => alongRoad(r as never, m, 1, [layoutOf(l)])[0]!; const p0 = en(60); s.focus([[p0.p[0], p0.p[2], p0.p[1]]], 130, 99); const m = s.add('m', 'a', l, p0); let pas = 0, montages = 0;
  for (let d = 60; d < r.length - 160; d += 36 / 60, pas++) { const q = en(d), av = en(d + 90); s.setPose(m, q); if (pas % 4 === 0) { s.focus([[q.p[0], q.p[2], q.p[1]], [av.p[0], av.p[2], av.p[1]]], 130, 1, undefined, 4); if (montee(s)) montages++; await souffler(); } expect(s.solPret(m), `à ${Math.round(d)} m`).toBe(true); } expect(pas).toBeGreaterThan(3000); expect(montages).toBeGreaterThan(5);
}, 120_000);
test('à la limite de deux bandes de relief : on y marche, on y pose, on n’y tombe pas', async () => {
  // une bande compte seize rangées de quatre mètres : les limites tombent tous les 64 m de la tuile
  const un = new Sim(), deux = new Sim(), z0 = -7 * 256 + 64; let x0 = 0; for (let x = -760; x < -520; x += 6) { const l = [-6, -3, 0, 3, 6].map((e) => A.ground(x + A.ox * 0, z0 + e)); if (l.every((g) => g.zone === 0 && g.road > 14)) { x0 = x; break; } } expect(x0).not.toBe(0);
  const v: Vue = [x0, z0, Y(x0, z0)]; for (let e = 0; e < 90; e++) { un.focus([v], 130, 1); deux.focus([v], 130, 1, undefined, 1); await souffler(); } un.step(() => null); deux.step(() => null); // un volume neuf n'est vu des rayons qu'au pas suivant
  // le sol, au ras de la limite, est le même qu'à côté
  for (let e = -200; e <= 200; e++) { const z = z0 + e / 1000, a = sous(un, x0 + 0.37, z, v[2]), b = sous(deux, x0 + 0.37, z, v[2]); expect(b, `trou à ${e} mm`).not.toBeNull(); expect(b!).toBeCloseTo(a!, 3); }
  const marche = (s: Sim) => { const w = new WalkerCtl(s), e: WalkState = { p: [x0, v[2] + 0.3, z0 - 5], vy: 0, ground: false, crouch: false, aboard: null }, l: number[] = []; for (let k = 0; k < 480; k++) { w.step(e, { fwd: k < 60 || k > 420 ? 0 : 1, side: 0, run: false, jump: false, crouch: false, yaw: k < 240 ? 0 : Math.PI }, [], () => undefined, () => []); s.step(() => null); l.push(e.p[1] - Y(e.p[0], e.p[2])); } return { l, fin: e.p }; };
  const a = marche(un), b = marche(deux); process.stderr.write(`\nmarche sur la limite : écart au sol de ${Math.min(...b.l.slice(60)).toFixed(3)} à ${Math.max(...b.l.slice(60)).toFixed(3)} m\n`); expect(Math.min(...b.l.slice(60))).toBeGreaterThan(-0.15); for (let k = 0; k < 3; k++) expect(b.fin[k]!).toBeCloseTo(a.fin[k]!, 2);
  for (const s of [un, deux]) s.objet('c', { id: 'c', def: 'comptoir_bar', state: {}, loc: { at: 'monde', p: [x0, v[2], z0], yaw: 0 } } as unknown as ItemEnt); un.step(() => null); deux.step(() => null); const o = [un, deux].map((s) => s.rayon([x0, v[2] + 4, z0], [0, -1, 0], 8, 0xffffffff)!.t); expect(o[1]!).toBeCloseTo(o[0]!, 3); expect(4 - o[1]!, 'l’objet est posé, pas enfoncé').toBeGreaterThan(0.3);
}, 90_000);
test('un convoi à deux joueurs écartés de 200 m : chacun son sol, le convoi ne décolle ni ne s’enfonce', async () => {
  const { gen, ox, oz } = A, R = gen.routesDans(ox - 9000, oz - 9000, ox + 9000, oz + 9000).find((r) => r.surface === 'asphalte' && r.length > 900 && !r.samples.some((q) => q.tunnel || q.pont) && r.samples[0]!.y > 2)!, r = { ...R, samples: R.samples.map((q) => ({ ...q, x: q.x - ox, z: q.z - oz })) };
  const s = new Sim(), L = [defaultSpec('utilitaire'), defaultSpec('caravane')], P = alongRoad(r as never, 60, 1, L.map(layoutOf)); s.focus([[P[0]!.p[0], P[0]!.p[2], P[0]!.p[1]]], 130, 99); const M = L.map((l, i) => s.add('m' + i, 'a', l, P[i]!)); s.hitch('m0', 'm1');
  let bas = 9, haut = -9, seuls = 0, montages = 0; const S = r.samples, i0 = 30; for (let k = 0; k < 2400; k++) { const p = s.pose(M[0]!).p; let b = 0, d = 1e18; S.forEach((q, i) => { const e = (q.x - p[0]) ** 2 + (q.z - p[2]) ** 2; if (e < d) { d = e; b = i; } }); const c = S[Math.min(S.length - 1, b + 8)]!, second = S[Math.min(S.length - 1, b + 100)]!; if (b > S.length - 40) break; void i0;
    s.focus([[p[0], p[2], p[1]], [second.x, second.z, second.y]], 130, 1, undefined, 1); if (montee(s)) montages++; await souffler(); const q = s.pose(M[0]!).q, cap = Math.atan2(2 * (q[0] * q[2] + q[3] * q[1]), 1 - 2 * (q[0] * q[0] + q[1] * q[1])); let e = Math.atan2(c.x - p[0], c.z - p[2]) - cap; e = Math.atan2(Math.sin(e), Math.cos(e)); s.step((h) => (h === M[0] ? { steer: Math.max(-1, Math.min(1, e * 2.4)), throttle: s.speed(h) < 16 ? 0.8 : 0, brake: 0, hand: false } : null));
    if (!s.tuilesEnPlace().has(tuile([second.x, second.z, 0]))) seuls++; if (k > 120) for (const m of M) { const w = s.pose(m).p, y = w[1] - Y(w[0], w[2]); bas = Math.min(bas, y); haut = Math.max(haut, y); } }
  process.stderr.write(`\nconvoi : ${montages} images en montage, caisse de ${bas.toFixed(2)} à ${haut.toFixed(2)} m au-dessus du sol\n`); expect(montages).toBeGreaterThan(10); expect(seuls, 'second joueur sans sol').toBeLessThan(3); expect(bas).toBeGreaterThan(-0.4); expect(haut).toBeLessThan(1.4);
}, 170_000);
test('demi-tour sur une tuile à moitié démontée : elle revient entière, sans volume en double', async () => {
  const s = new Sim(), t = new Sim(), a = trajet[0]!, k = tuile(a); for (let e = 0; e < 90; e++) { s.focus([a], 130, 1, undefined, 1); t.focus([a], 130, 1); await souffler(); } const n = s.world.colliders.len(); expect(n).toBe(t.world.colliders.len());
  // jusqu'à ce que la tuile du bourg parte, puis deux images de démontage seulement
  let d = 0; while (s.tuilesEnPlace().has(k)) { d += 8; expect(d).toBeLessThan(1500); const x = a[0] + d, z = a[1]; s.focus([[x, z, Y(x, z)]], 130, 1, undefined, 1); await souffler(); } for (let e = 0; e < 2; e++) { const x = a[0] + d; s.focus([[x, a[1], Y(x, a[1])]], 130, 1, undefined, 1); await souffler(); } expect(restes(s), 'encore des volumes à retirer').toBeGreaterThan(0);
  for (; d >= 0; d -= 8) { const x = a[0] + d, z = a[1], v: Vue = [x, z, Y(x, z)]; s.focus([v], 130, 1, undefined, 1); s.step(() => null); await souffler(); expect(s.tuilesEnPlace().has(tuile(v)), `retour, ${d} m`).toBe(true); } for (let e = 0; e < 120; e++) { s.focus([a], 130, 1, undefined, 1); s.step(() => null); await souffler(); }
  const communs = [...s.tuilesEnPlace()].filter((q) => t.tuilesEnPlace().has(q)); expect(communs).toContain(k); expect(restes(s)).toBe(0); const vols = (q: Sim) => { const g = (q as unknown as { groupes: { tuiles: Map<string, { corps: { numColliders(): number }[] }> }[] }).groupes; return communs.map((c) => g.map((e) => (e.tuiles.get(c)?.corps ?? []).reduce((a, b) => a + b.numColliders(), 0)).reduce((x, y) => x + y, 0)); }; expect(vols(s)).toEqual(vols(t)); const y = sous(s, a[0], a[1], a[2]); expect(Math.abs(y! - a[2])).toBeLessThan(0.6);
}, 120_000);
test('étaler le montage ne renchérit pas le pas : un petit corps par morceau', async () => {
  // un volume ajouté à un corps le fait recompter en entier au pas suivant : à un seul corps par tuile, chaque image du montage payait la tuile entière
  const s = new Sim(), P = s as unknown as { groupes: { tuiles: Map<string, { corps: { numColliders(): number }[] }> }[] }; let gros = 0, n = 0; for (const v of trajet.filter((_, k) => k % 2 === 0)) { s.focus([v], 60, 1, undefined, 1); s.step(() => null); await souffler(); for (const g of P.groupes) for (const t of g.tuiles.values()) if (t.corps.length > 1) { n++; for (const b of t.corps) gros = Math.max(gros, b.numColliders()); } }
  expect(n).toBeGreaterThan(50); expect(gros, 'volumes dans un même corps').toBeLessThanOrEqual(300);
}, 90_000);
