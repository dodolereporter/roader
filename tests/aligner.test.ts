/** Pose d'un objet, libre ou alignée : bord à bord, de biais, au mur, dans l'angle, empilé, en hauteur ; et le serveur accepte exactement ce que montre l'écran. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { defaultSpec, footprint, itemDef, itemSize, layoutOf, planDe, solDe, TOUS_OBJETS, type ItemEnt, type ItemKey, type ModuleEnt, type Vec3 } from '@roader/content';
import { accroches, boiteDe, checkPlace, conj, LACHE, mord, PRISE, rot, Sim, toLocal, toWorld, yawOf, yawQuat, type Boite, type Demande, type Paroi } from '@roader/physics';
import { placeInModule, placeLibreInModule, placeLibreOnGround, placeOnGround, Poseur, type Aim, type Autour, type Memo } from '../apps/client/src/game/placement.ts';
import { acte } from '../apps/server/src/valide.ts';
import { banc, pause, Voyageur, type Banc } from './serveur.outils.ts';

let g = 7; const alea = () => { g = (g * 1103515245 + 12345) % 2147483648; return g / 2147483648; }, entre = (a: number, b: number) => a + (b - a) * alea();
const boite = (id: string, x: number, z: number, yaw: number, hx: number, hz: number, h = 0.8): Boite => ({ id, x, z, yaw, hx, hz, y0: 0, y1: h });
const demande = (o: Partial<Demande>): Demande => ({ x: 0, z: 0, y: 0, demi: [0.25, 0.8, 0.25], base: 0, tour: 0, voisins: [], parois: [], ...o });
/** Vide entre deux boîtes d'équerre, le long de la direction qui les sépare ; négatif si elles se mordent. */
const vide = (a: Boite, b: Boite) => { let m = -Infinity; for (const y of [a.yaw, a.yaw + Math.PI / 2]) { const x = Math.sin(y), z = Math.cos(y), r = (q: Boite) => q.hx * Math.abs(Math.cos(q.yaw) * x - Math.sin(q.yaw) * z) + q.hz * Math.abs(Math.sin(q.yaw) * x + Math.cos(q.yaw) * z); m = Math.max(m, Math.abs((b.x - a.x) * x + (b.z - a.z) * z) - r(a) - r(b)); } return m; };
const equerre = (a: number, b: number) => Math.abs(Math.sin(2 * (a - b)));

describe('le calcul', () => {
  it('bord à bord à moins de 5 mm, pour 3 000 tailles, angles et visées', () => {
    let n = 0; for (let k = 0; k < 3000; k++) {
      const N = boite('n', entre(-3, 3), entre(-3, 3), entre(-3.1, 3.1), entre(0.06, 1.1), entre(0.06, 1.1)), demi = [entre(0.05, 0.9), 0.7, entre(0.05, 0.9)] as const, tour = Math.floor(entre(0, 4)), a = entre(0, 6.28), r = Math.hypot(N.hx, N.hz) + entre(-0.2, 0.6), v = accroches(demande({ x: N.x + Math.sin(a) * r, z: N.z + Math.cos(a) * r, demi, tour, voisins: [N] }))[0]; if (!v) continue;
      n++; const b = boite('t', v.x, v.z, v.yaw, demi[0], demi[2]); expect(Math.abs(vide(b, N))).toBeLessThan(0.005); expect(equerre(v.yaw, N.yaw)).toBeLessThan(1e-6); expect(mord(b, N, 0.001)).toBe(false); expect(v.reperes.length).toBeGreaterThan(0);
    } expect(n).toBeGreaterThan(1500);
  });
  it('penché de quelques degrés au pas fin, il touche encore son voisin par un coin, sans le mordre', () => {
    let n = 0, colle = 0; for (let k = 0; k < 800; k++) { const N = boite('n', entre(-2, 2), entre(-2, 2), entre(-3, 3), entre(0.2, 1), entre(0.2, 1)), demi = [entre(0.1, 0.7), 0.7, entre(0.1, 0.7)] as const, ecart = entre(-0.4, 0.4), a = entre(0, 6.28), r = Math.hypot(N.hx, N.hz) + 0.3, v = accroches(demande({ x: N.x + Math.sin(a) * r, z: N.z + Math.cos(a) * r, demi, voisins: [N], ecart }))[0]; if (!v) continue; n++; const b = boite('t', v.x, v.z, v.yaw, demi[0], demi[2]); expect(Math.abs(Math.sin(v.yaw - N.yaw - ecart))).toBeLessThan(1e-6); expect(mord(b, N, 0.001)).toBe(false); if (mord({ ...b, hx: b.hx + 0.004, hz: b.hz + 0.004 }, N, 0)) colle++; } expect(n).toBeGreaterThan(300); /* le reste : le coin penché dépasse le bout du voisin */ expect(colle / n).toBeGreaterThan(0.55);
    const P = new Poseur(); P.tenir('b'); P.tourner(3, true, 1000); expect(P.memo.ecart).toBeCloseTo(Math.PI / 180, 9); expect(P.tour).toBe(0); P.tourner(3, false, 1400); expect(P.memo.ecart).toBe(0); expect(P.tour).toBe(1);
  });
  it('faces avant, faces arrière et milieux s’alignent', () => {
    const N = boite('n', 1, 2, 0.4, 0.6, 0.3), R = (u: number, v: number) => [N.x + Math.cos(0.4) * u + Math.sin(0.4) * v, N.z - Math.sin(0.4) * u + Math.cos(0.4) * v] as const;
    for (const [v0, v] of [[0.06, 0.1], [-0.13, -0.1], [0.02, 0]] as const) { const [x, z] = R(0.6 + 0.25 + 0.07, v0), [ex, ez] = R(0.85, v), s = accroches(demande({ x, z, demi: [0.25, 0.8, 0.2], voisins: [N] }))[0]!; expect(Math.hypot(s.x - ex, s.z - ez)).toBeLessThan(0.001); expect(s.yaw).toBeCloseTo(0.4, 6); }
  });
  it('entre deux meubles, il touche les deux quand il a juste la place', () => { const s = accroches(demande({ x: 0.03, z: 0.05, voisins: [boite('a', -0.75, 0, 0, 0.5, 0.3), boite('b', 0.75, 0, 0, 0.5, 0.3)] }))[0]!; expect(s.x).toBeCloseTo(0, 6); });
  it('dos au mur, puis dans l’angle', () => {
    const a = 0.7, P: Paroi[] = [{ id: 'a', x: 0, z: 0, nx: Math.sin(a), nz: Math.cos(a) }, { id: 'b', x: 0, z: 0, nx: Math.cos(a), nz: -Math.sin(a) }], w = (u: number, v: number) => [Math.cos(a) * u + Math.sin(a) * v, -Math.sin(a) * u + Math.cos(a) * v] as const;
    { const [x, z] = w(2, 0.35), s = accroches(demande({ x, z, demi: [0.4, 1, 0.25], parois: P }))[0]!, [ex, ez] = w(2, 0.25); expect(Math.hypot(s.x - ex, s.z - ez)).toBeLessThan(1e-6); expect(s.yaw).toBeCloseTo(a, 6); }
    { const [x, z] = w(0.47, 0.3), s = accroches(demande({ x, z, demi: [0.4, 1, 0.25], parois: P }))[0]!, [ex, ez] = w(0.4, 0.25); expect(Math.hypot(s.x - ex, s.z - ez)).toBeLessThan(1e-6); }
  });
  it('s’accroche à 12 cm, tient jusqu’à 15 cm, et ne tremble pas entre deux voisins', () => {
    const N = boite('n', 0, 0, 0, 0.5, 0.5), au = (d: number, avant?: string) => accroches(demande({ x: 0.75 + d, voisins: [N], avant }))[0]; expect(PRISE).toBeLessThan(LACHE); expect(au(0.11)!.x).toBeCloseTo(0.75, 6); expect(au(0.14)).toBeUndefined(); const tenu = au(0.1)!.cle; expect(au(0.15, tenu)!.x).toBeCloseTo(0.75, 6); expect(au(0.16, tenu)).toBeUndefined();
    const V = [boite('a', -1, 0, 0, 0.5, 0.5), boite('b', 0.62, 0, 0.3, 0.5, 0.5)]; let avant: string | undefined, change = 0, ref = ''; for (let k = 0; k < 400; k++) { const s = accroches(demande({ x: -0.2 + 0.012 * Math.sin(k * 1.7), z: 0.01 * Math.cos(k * 2.3), voisins: V, avant }))[0]; avant = s?.cle; if (k && (avant ?? '') !== ref) change++; ref = avant ?? ''; } expect(change).toBeLessThanOrEqual(1);
  });
});

const module = (kind: 'caravane' | 'plateau' | 'cuisine', yaw = 0.6): ModuleEnt => ({ id: 'm', type: 'module', owner: 'x', spec: defaultSpec(kind), pose: { p: [100, 5, 40], q: yawQuat(yaw) }, state: { door: true } }) as unknown as ModuleEnt;
const objet = (def: ItemKey, id: string, p: Vec3 = [0, 0, 0], yaw = 0, on: string | null = null): ItemEnt => ({ id, type: 'item', def, owner: 'x', color: '#888888', state: { on: false, open: false, feet: true }, loc: { at: 'module', module: 'm', p, yaw, on } }) as unknown as ItemEnt;
/** Regard posé sur un point du véhicule. */
const vers = (e: ModuleEnt, p: Vec3, n: Vec3 = [0, 1, 0], pick: Aim['pick'] = { t: 'module', module: 'm' }): Aim => ({ p: toWorld(e.pose, p), n: rot(e.pose.q, n), dist: 1.5, pick });

describe('à bord', () => {
  const e = module('caravane'), l = layoutOf(e.spec), i = l.inside!, y = solDe(l);
  it('voisin droit ou de biais : collé, à son angle, et la règle commune l’accepte', () => {
    const plat = module('plateau'), lp = layoutOf(plat.spec), yp = solDe(lp); let n = 0;
    for (const [q, yq] of [[e, y], [plat, yp]] as const) for (let k = 0; k < 300; k++) {
      const a = objet('table', 'a', [entre(-0.2, 0.2), yq, entre(-0.6, 0.4)], q === e && k % 2 ? 0 : entre(-3, 3)); if (checkPlace(q.spec, [], a, a.loc.at === 'module' ? a.loc.p : [0, 0, 0], a.loc.at === 'module' ? a.loc.yaw : 0, null)) continue;
      const b = objet((['chaise', 'placard', 'plante'] as ItemKey[])[k % 3]!, 'b'), A = boiteDe(a)!, d = entre(0, 6.28), tient: Memo = {}, s = placeInModule(q, q.pose, [a], b, vers(q, [A.x + Math.sin(d) * 0.6, yq, A.z + Math.cos(d) * 0.6]), 1, 0, tient); if (s.why || !s.reperes || !/^[dgfr]:a/.test(tient.avant ?? '')) continue; expect(checkPlace(q.spec, [a], b, s.p, s.yaw, null)).toBeNull();
      const t = itemSize(b), B = { ...A, id: 'b', x: s.p[0], z: s.p[2], yaw: s.yaw, hx: t[0] / 2, hz: t[2] / 2 }; expect(equerre(s.yaw, A.yaw)).toBeLessThan(1e-6); expect(Math.abs(vide(B, A))).toBeLessThan(0.005); n++;
    } expect(n).toBeGreaterThan(150);
  });
  it('dos à la paroi et dans l’angle', () => { const b = objet('placard', 'b'), t = itemSize(b), s = placeInModule(e, e.pose, [], b, vers(e, [i.x0 + 0.3, y, i.z0 + 0.3]), 0, 0), [fx, fz] = footprint(t, s.yaw); expect(s.why).toBeNull(); expect(s.p[0] - fx).toBeCloseTo(i.x0, 3); expect(s.p[2] - fz).toBeCloseTo(i.z0, 3); });
  it('posé sur un plan : aligné à ses bords, à son angle, sans dépasser', () => {
    const plat = module('plateau'), yp = solDe(layoutOf(plat.spec)), a = objet('table', 'a', [0, yp, 0], 0.5), A = boiteDe(a)!, b = objet('radio', 'b'), t = itemSize(b), c = Math.cos(0.5), si = Math.sin(0.5), u = A.hx - t[0] / 2, v = A.hz - t[2] / 2, w = (p: number, q: number): Vec3 => [c * p + si * q, yp + planDe(a), -si * p + c * q];
    const s = placeInModule(plat, plat.pose, [a], b, vers(plat, w(u - 0.05, v - 0.04), [0, 1, 0], { t: 'item', id: 'a' }), yawOf(plat.pose.q) + 0.5 + Math.PI, 0); expect(s.on).toBe('a'); expect(s.why).toBeNull(); const f = w(u, v); expect(Math.hypot(s.p[0] - f[0], s.p[2] - f[2])).toBeLessThan(0.001); expect(equerre(s.yaw, 0.5)).toBeLessThan(1e-6); expect(s.p[1]).toBeCloseTo(yp + planDe(a), 6);
  });
  it('meubles muraux : même hauteur que le voisin, et bord à bord', () => {
    const b = objet('tablette', 'b'), un = placeInModule(e, e.pose, [], objet('tablette', 'a'), vers(e, [i.x0, 1.45, i.z0 + 0.6], [1, 0, 0]), 0, 0); expect(un.why).toBeNull(); const a = objet('tablette', 'a', un.p, un.yaw), L = itemSize(a)[0];
    const s = placeInModule(e, e.pose, [a], b, vers(e, [i.x0, un.p[1] + itemSize(b)[1] / 2 + 0.08, un.p[2] + L + 0.07], [1, 0, 0]), 0, 0); expect(s.why).toBeNull(); expect(s.p[1]).toBeCloseTo(un.p[1], 6); expect(s.p[2] - un.p[2]).toBeCloseTo(L, 4); expect(s.reperes!.length).toBeGreaterThan(0);
  });
  it('libre : le point visé et l’angle choisi, au millimètre ; prise, la place est refusée sans déplacer l’objet', () => {
    const a = objet('table', 'a', [0, y, 0], 0), b = objet('chaise', 'b'); for (const [x, z, r] of [[0.1, 1.1, 0.33], [0.05, 0.1, 1.2]] as const) { const s = placeLibreInModule(e, e.pose, [a], b, vers(e, [x, y, z]), r); expect(Math.hypot(s.p[0] - x, s.p[2] - z)).toBeLessThan(0.001); expect(s.yaw).toBe(r); expect(s.why === null).toBe(z > 1); }
  });
  it('la bascule garde l’angle, l’objet suivant repart droit, et la molette va par quarts puis en continu', () => {
    const P = new Poseur(); P.tenir('b'); P.tourner(3, false, 1000); P.tourner(3, false, 1050); expect(P.tour).toBe(1); P.tourner(3, false, 1300); expect(P.tour).toBe(2); P.basculer({ module: 'm', p: [0, 0, 0], yaw: 0.8, on: null, why: null }); expect(P.libre).toBe(true); expect(P.angle('m', 0.6, 2)).toBeCloseTo(0.8, 9);
    P.tourner(3, false, 2000); expect(P.angle('m', 0.6, 2)).toBeCloseTo(0.8 + Math.PI / 36, 6); P.tourner(3, true, 2001); expect(P.angle('m', 0.6, 2)).toBeCloseTo(0.8 + Math.PI / 30, 6); expect(P.angle(null, 0, 2)).toBeCloseTo(1.4 + Math.PI / 30, 6); P.basculer(null); expect(P.libre).toBe(false); P.tenir('c'); expect(P.tour).toBe(0);
  });
  it('une pose que l’ancienne règle acceptait reste acceptée', () => {
    const vieux = (it: ItemEnt, p: Vec3, yaw: number, a: ItemEnt) => { const s = itemSize(it), q = a.loc as { p: Vec3; yaw: number }, t = itemSize(a), [fx, fz] = footprint(s, yaw), [qx, qz] = footprint(t, q.yaw); return !(Math.abs(p[0] - q.p[0]) < fx + qx - 0.01 && Math.abs(p[2] - q.p[2]) < fz + qz - 0.01 && p[1] < q.p[1] + t[1] - 0.01 && p[1] + s[1] > q.p[1] + 0.01); };
    let n = 0; for (let k = 0; k < 6000; k++) { const def = TOUS_OBJETS[Math.floor(alea() * TOUS_OBJETS.length)]!; if (itemDef(def).wall) continue; const it = objet(def, 'b'), p: Vec3 = [entre(-0.9, 0.9), y, entre(-1.5, 1.5)], r = entre(-3, 3), a = objet('table', 'a', [entre(-0.5, 0.5), y, entre(-1, 1)], entre(-3, 3)); if (checkPlace(e.spec, [], it, p, r, null) || !vieux(it, p, r, a)) continue; n++; expect(checkPlace(e.spec, [a], it, p, r, null)).toBeNull(); } expect(n).toBeGreaterThan(200);
  });
});

describe('avec le serveur', () => {
  let b: Banc, A: Voyageur; beforeAll(async () => { b = await banc(2599); A = await Voyageur.arriver(b.port); await A.faire({ k: 'descendre' }); }, 240_000); afterAll(() => b.fermer());
  const creer = (def: ItemKey, loc: ItemEnt['loc']) => { const i = b.serveur.etat.creerObjet(def, A.id, loc, itemDef(def).color, 'Essai'); b.serveur.partie.majObjet(i); return i; };
  const dire = async (a: object) => { for (;;) { const r = await A.envoyer(a); if (!/^Doucement/.test(r.why ?? '')) return r; await pause(120); } };
  it('dehors : ce que montre l’écran est accepté tel quel, au millimètre, dans les deux modes', async () => {
    const P = b.serveur.partie, w = P.posMonde(P.sessions.get(A.id)!), s = new Sim(); while (!s.focus([[w[0], w[2], w[1]]], 150, 99)); s.step(() => null); const poses: string[] = []; let colles = 0, libres = 0, refus = 0;
    // l'écran a sa propre simulation, nourrie de ce que le serveur annonce
    const autour = (): Autour => { const items = [...P.etat.objets.values()].filter((i) => i.loc.at === 'monde' && Math.hypot(i.loc.p[0] - w[0], i.loc.p[2] - w[2]) < 20); for (const i of items) s.objet(i.id, i); return { sim: s, items, vehicules: [...P.sim.mods.values()].map((m) => ({ pose: P.sim.pose(m), spec: m.spec })) }; };
    const viser = (x: number, z: number): Aim | null => { const h = s.rayon([x, w[1] + 1.6, z], [0, -1, 0], 4); return h && { p: [x, w[1] + 1.6 - h.t, z], n: h.n, dist: 2, pick: { t: 'sol' } }; }; const defs = ['table', 'chaise', 'placard', 'plante', 'caisse', 'chaise'].filter((d) => TOUS_OBJETS.includes(d as ItemKey)) as ItemKey[], memo: Memo = {};
    for (let k = 0; k < 60; k++) {
      const i = creer(defs[k % defs.length]!, { at: 'main', player: A.id }), a = viser(w[0] + entre(-2.6, 2.6), w[2] + entre(-2.6, 2.6)), libre = k % 3 === 2; if (!a) { P.deplacer(i, { at: 'consigne', player: A.id }); continue; } const q = libre ? placeLibreOnGround(i, a, entre(-3, 3), autour()) : placeOnGround(i, a, entre(-3, 3), 0, autour(), memo), loin = Math.hypot(q.p[0] - w[0], q.p[2] - w[2]) > 4;
      const r = await dire({ k: 'poser', item: i.id, module: null, p: q.p, yaw: q.yaw, on: null, exact: true }); expect(r.ok, `${i.def} ${q.why} / ${r.why}`).toBe(!q.why && !loin);
      if (process.env.VOIR) console.log(i.def, libre, q.why, r.why, !!q.reperes, q.p.map((v, n) => +(v - w[n]!).toFixed(2)).join()); if (!r.ok) { refus++; P.deplacer(i, { at: 'consigne', player: A.id }); continue; } if (i.loc.at !== 'monde') throw new Error('pas posé'); expect(Math.hypot(...i.loc.p.map((v, n) => v - q.p[n]!))).toBeLessThan(0.002); if (libre) libres++; else if (q.reperes) colles++; poses.push(i.id); i.owner = null; // sans propriétaire, la limite d'affaires par coin ne joue pas : ce n'est pas elle qu'on mesure ici
      for (const o of poses) if (o !== i.id) { const v = P.etat.objets.get(o)!; if (Math.abs((v.loc as { p: Vec3 }).p[1] - q.p[1]) < 0.3) expect(mord(boiteDe(i)!, boiteDe(v)!, 0.006), `${i.def} dans ${v.def}`).toBe(false); }
    } if (process.env.VOIR) process.stderr.write(`collés ${colles}, libres ${libres}, refus ${refus}\n`); expect(colles).toBeGreaterThan(8); expect(libres).toBeGreaterThan(2); expect(refus).toBeGreaterThan(0); for (const o of poses) P.deplacer(P.etat.objets.get(o)!, { at: 'consigne', player: A.id });
  }, 120_000);
  it('à bord : même accord, et les triches sont refusées', async () => {
    const P = b.serveur.partie, id = A.caravane().id, m = P.etat.modules.get(id)!.e, l = layoutOf(m.spec), i = l.inside!, y = solDe(l); b.aBord(A, id, [0, y, 0]); for (const q of P.etat.objetsDe(id)) P.deplacer(q, { at: 'consigne', player: A.id });
    const t = creer('table', { at: 'module', module: id, p: [i.x0 + 0.6, y, -0.6], yaw: 0, on: null }), c = creer('chaise', { at: 'main', player: A.id }), pose = P.sim.pose(P.corps(id)!), s = placeInModule(m, pose, P.etat.objetsDe(id), c, { p: toWorld(pose, [boiteDe(t)!.x, y, boiteDe(t)!.z + boiteDe(t)!.hz + 0.3]), n: [0, 1, 0], dist: 1, pick: { t: 'module', module: id } }, 0, 0); expect(s.why).toBeNull(); expect(s.reperes).toBeTruthy();
    const base = { k: 'poser', item: c.id, module: id, p: s.p, yaw: s.yaw, on: null }; for (const triche of [{ p: [boiteDe(t)!.x, y, boiteDe(t)!.z] }, { p: [s.p[0], y + 0.4, s.p[2]] }, { p: [i.x1 + 0.5, y, 0] }, { p: [s.p[0], y - 0.2, s.p[2]] }, { on: t.id }, { p: [NaN, y, 0] }, { module: null, p: toWorld(pose, [6, 0, 0]), exact: true }]) expect((await dire({ ...base, ...triche })).ok, JSON.stringify(triche)).toBe(false);
    expect(c.loc.at).toBe('main'); expect((await dire(base)).ok).toBe(true); expect(Math.hypot(...(c.loc as { p: Vec3 }).p.map((v, n) => v - s.p[n]!))).toBeLessThan(0.001); expect(acte({ ...base, exact: 'oui' })).not.toHaveProperty('exact'); void conj; void toLocal;
  }, 60_000);
});
