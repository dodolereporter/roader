/** Objets posés au sol et marcheurs : on ne les traverse pas, on n'y reste pas pris, et le client et le serveur sont d'accord. */
import { loadavg } from 'node:os';
import { beforeAll, describe, expect, it } from 'vitest';
import { defaultSpec, itemDef, itemSize, layoutOf, newParts, solDe, TOUS_OBJETS, type ItemEnt, type ItemKey, type ModuleEnt, type Vec3 } from '@roader/content';
import { BTN, type Cmd, type SelfState, type Snap } from '@roader/protocol';
import { initPhysics, RAPIER, Sim, WalkerCtl, yawQuat, type WalkState } from '@roader/physics';
import { surfaceY } from '@roader/world';
import { Local } from '../apps/client/src/game/local.ts';

const X = 345, Z = -200; let y = 0; beforeAll(async () => { await initPhysics(); y = surfaceY(X, Z); });
const objet = (def: ItemKey, yaw: number, p: Vec3 = [X, y, Z], id: string = def): ItemEnt => ({ id, type: 'item', rev: 1, def, owner: null, loc: { at: 'monde', p, yaw }, state: { on: false, open: false, feet: true }, color: '#ffffff', tag: { origin: '', km: 0, restored: 0, signed: [] } });
const scene = (...l: ItemEnt[]) => { const s = new Sim(); for (let k = 0; k < 40; k++) s.focus([[X, Z]], 60, 9); for (const i of l) s.objet(i.id, i); s.world.step(); return s; };
/** Les pieds sont-ils dans l'objet, plus bas que son dessus ? */
const dans = (p: Vec3, i: ItemEnt, marge = 0) => { if (i.loc.at !== 'monde') return false; const [w, h, d] = itemSize(i), x = p[0] - i.loc.p[0], z = p[2] - i.loc.p[2], c = Math.cos(i.loc.yaw), n = Math.sin(i.loc.yaw); return p[1] < i.loc.p[1] + h - 0.06 && Math.abs(x * c - z * n) < w / 2 + marge && Math.abs(x * n + z * c) < d / 2 + marge; };
type Pas = { fwd?: number; side?: number; run?: boolean; yaw?: number };
const avancer = (s: Sim, e: WalkState, n: number, i: Pas, vu: () => void = () => {}) => { const w = new WalkerCtl(s); for (let k = 0; k < n; k++) { w.step(e, { fwd: 0, side: 0, run: false, jump: false, crouch: false, yaw: 0, ...i }, [], () => undefined, () => []); s.world.step(); vu(); } w.free(); return e; };
const pieton = (x: number, z: number): WalkState => ({ p: [X + x, y + 0.05, Z + z], vy: 0, ground: true, crouch: false, aboard: null });

describe('objets posés au sol', () => {
  it('aucun objet bas ne se traverse, en marchant ni en courant', () => {
    const s = scene(), rates: string[] = []; let vus = 0; for (const def of TOUS_OBJETS) { if (itemSize(objet(def, 0))[1] > 0.6) continue; s.objet('o', objet(def, 0, undefined, 'o')); if (!s.obstacles.has('o')) continue; vus++;
      for (const yaw of [0, 0.6, 2]) { const i = objet(def, yaw, undefined, 'o'); s.objet('o', i); s.world.step(); for (const run of [false, true]) for (const cote of [0, 0.22]) { const e = pieton(cote, -1.6); let n = 0; avancer(s, e, run ? 50 : 90, { fwd: 1, run }, () => { if (dans(e.p, i)) n++; }); if (n) rates.push(`${def} ${yaw} ${run ? 'court' : 'marche'} ${cote} : ${n}`); } } }
    process.stderr.write(`${vus} objets bas à volume, ${rates.length} traversées\n`); expect(vus).toBeGreaterThan(20); expect(rates).toEqual([]);
  }, 120_000);
  it('lâché sur les pieds de quelqu’un, il l’écarte jusqu’au sol, sans saut ni tremblement', () => {
    for (const def of ['caisse_bois', 'colis', 'cuisine_frigo'] as const) for (const yaw of [0, 0.5, 1.2]) for (const [x, z] of [[0, 0], [0.1, 0.05], [-0.25, 0.1], [0.05, -0.15]] as const) { const i = objet(def, yaw), s = scene(i), e = pieton(x, z); let av = [...e.p], pas = 0; avancer(s, e, 90, {}, () => { pas = Math.max(pas, Math.hypot(e.p[0] - av[0]!, e.p[2] - av[2]!)); av = [...e.p]; }); const q = `${def} ${yaw} ${x} ${z}`;
      expect(dans(e.p, i, 0.2), q).toBe(false); expect(Math.abs(e.p[1] - surfaceY(e.p[0], e.p[2])), q + ' au sol').toBeLessThan(0.1); expect(pas, q + ' pas à pas').toBeLessThan(0.06); const p = [...e.p]; avancer(s, e, 60, {}); expect(Math.hypot(e.p[0] - p[0]!, e.p[2] - p[2]!), q + ' tremble').toBeLessThan(0.01); }
  });
  it('deux personnes prises sous le même objet en sortent toutes les deux', () => { const i = objet('colis', 0.3), s = scene(i), a = pieton(0.02, 0), b = pieton(-0.05, 0.02), A = new WalkerCtl(s), B = new WalkerCtl(s); for (let k = 0; k < 90; k++) { for (const [w, e] of [[A, a], [B, b]] as const) w.step(e, { fwd: 0, side: 0, run: false, jump: false, crouch: false, yaw: 0 }, [], () => undefined, () => []); s.world.step(); } expect(dans(a.p, i, 0.2)).toBe(false); expect(dans(b.p, i, 0.2)).toBe(false); });
  it('jamais coincé entre un objet et un mur, dans un angle, ni dans un passage de 90 cm', () => {
    const mur = (s: Sim, x: number, z: number, hx: number, hz: number) => s.world.createCollider(RAPIER.ColliderDesc.cuboid(hx, 1.5, hz).setTranslation(X + x, y + 1.5, Z + z).setCollisionGroups(0x0001_ffff));
    // [murs], objet, départ : il doit exister une direction qui éloigne de deux mètres
    const cas: [string, [number, number, number, number][], ItemEnt[], [number, number]][] = [
      ['mur derrière', [[0, 0.75, 3, 0.1]], [objet('caisse_bois', 0)], [0, 0.3]], ['angle', [[0, 0.75, 3, 0.1], [0.75, 0, 0.1, 3]], [objet('colis', 0.4)], [0.25, 0.25]],
      ['passage', [[-0.55, 0, 0.1, 3], [0.55, 0, 0.1, 3]], [objet('caisse_bois', 0)], [0, 0]], ['passage, frigo', [[-0.55, 0, 0.1, 3], [0.55, 0, 0.1, 3]], [objet('cuisine_frigo', 0.2)], [0, 0.1]],
      ['cul-de-sac bouché', [[-0.55, 0, 0.1, 3], [0.55, 0, 0.1, 3], [0, 1, 1, 0.1]], [objet('cuisine_frigo', 0)], [0, 0.4]]];
    for (const [nom, murs, objets, [x, z]] of cas) for (const libre of [0, 60]) { const s = scene(...objets); for (const m of murs) mur(s, ...m); s.world.step(); let loin = 0; for (let a = 0; a < 8; a++) { const e = pieton(x, z); if (libre) avancer(s, e, libre, {}); avancer(s, e, 150, { fwd: 1, yaw: a * Math.PI / 4 }); loin = Math.max(loin, Math.hypot(e.p[0] - X - x, e.p[2] - Z - z)); for (const [mx, mz, hx, hz] of murs) expect(Math.abs(e.p[0] - X - mx) < hx && Math.abs(e.p[2] - Z - mz) < hz, nom + ' : dans le mur').toBe(false); } expect(loin, `${nom} ${libre}`).toBeGreaterThan(2); }
  });
});

describe('à bord', () => {
  it('sur le plancher d’une caravane à l’arrêt ou qui roule, aucun objet ne se traverse et l’on n’y reste jamais pris', () => {
    const sp = defaultSpec('caravane'), L = layoutOf(sp), I = L.inside!, sol = solDe(L), cx = (I.x0 + I.x1) / 2, cz = (I.z0 + I.z1) / 2, ent = { id: 'c', type: 'module', spec: sp, state: { door: false, deployed: false } } as unknown as ModuleEnt; let vus = 0; const rates: string[] = [];
    const s = scene(), m = s.add('c', 'a', sp, { p: [X, y + 0.3, Z], q: yawQuat(0) }, newParts('caravane'));
    for (const def of TOUS_OBJETS) { const T = itemSize(objet(def, 0)); if (T[1] > 0.6 || T[1] < 0.08 || Math.max(T[0], T[2]) < 0.2 || Math.max(T[0], T[2]) > 1 || itemDef(def).wall) continue; vus++;
      for (const roule of [0, 14]) { m.body.setLinvel({ x: 0, y: 0, z: roule }, true); const i = { ...objet(def, 0), loc: { at: 'module', module: 'c', p: [cx, sol, cz], yaw: 0 } } as unknown as ItemEnt, w = new WalkerCtl(s), pas = (e: WalkState, n: number, q: Pas, vu = () => {}) => { for (let k = 0; k < n; k++) { w.step(e, { fwd: 0, side: 0, run: false, jump: false, crouch: false, yaw: 0, ...q }, [], (id) => (id === 'c' ? ent : undefined), () => [i]); vu(); } };
        const e: WalkState = { p: [cx, sol, I.z0 + 0.3], vy: 0, ground: true, crouch: false, aboard: 'c' }; let n = 0; pas(e, 120, { fwd: 1 }, () => { if (e.p[1] < sol + T[1] - 0.06 && Math.abs(e.p[0] - cx) < T[0] / 2 && Math.abs(e.p[2] - cz) < T[2] / 2) n++; }); if (n) rates.push(`${def} ${roule} : ${n}`);
        const f: WalkState = { p: [cx, sol, cz], vy: 0, ground: true, crouch: false, aboard: 'c' }; pas(f, 60, { fwd: 1 }); if (Math.abs(f.p[2] - cz) < T[2] / 2 && f.p[1] < sol + T[1] - 0.06) rates.push(`${def} ${roule} : pris dedans`); w.free(); } }
    expect(vus).toBeGreaterThan(20); expect(rates).toEqual([]); });
});

describe('à 150 ms de délai', () => {
  /** Client et serveur avec chacun son monde : le client marche tout de suite, le serveur neuf pas plus tard. L'objet arrive chez le client neuf pas après le serveur. */
  const jouer = (cmd: (t: number) => Cmd, depart: WalkState, i: ItemEnt, posee: number, /** un véhicule qui passe tout près : x au pas t, vu par le client avec retard */ passe?: (t: number) => number) => {
    const LAG = 9, srv = scene(), cli = new Local(); for (let k = 0; k < 40; k++) cli.sim.focus([[X, Z]], 60, 9); cli.sim.world.step(); const w = new WalkerCtl(srv), e: WalkState = { ...depart, p: [...depart.p] }; cli.walk = { ...depart, p: [...depart.p] };
    const up: { at: number; s: number; c: Cmd }[] = [], down: { at: number; ack: number; self: SelfState }[] = []; let pire = 0, saut = 0, av: Vec3 | null = null;
    for (let t = 0; t < 260; t++) { if (t === posee) srv.objet(i.id, i); if (t === (posee ? posee + LAG : 0)) { cli.items.set(i.id, i); cli.sim.objet(i.id, i); }
      if (passe) for (const [m, q] of [[srv, t], [cli.sim, t - LAG]] as const) { const p = { p: [X + 1.35, y + 0.1, Z + passe(q)] as Vec3, q: yawQuat(0) }, v = m.mods.get('v') ?? m.add('v', 'a', defaultSpec('utilitaire'), p, newParts('utilitaire'), true); m.setPose(v, p); } const c = cmd(t), s = cli.step(c, new Map(), () => {}); up.push({ at: t + LAG, s, c });
      while (up[0] && up[0].at <= t) { const q = up.shift()!, d = q.c; w.step(e, { fwd: d[1], side: d[2], run: !!(d[0] & BTN.run), jump: false, crouch: false, yaw: d[4] }, [], () => undefined, () => []); srv.world.step(); if (t % 3 === 0) down.push({ at: t + LAG, ack: q.s, self: { p: [...e.p], vy: e.vy, ground: e.ground, aboard: null, seat: null, yaw: 0 } }); }
      while (down[0] && down[0].at <= t) { const d = down.shift()!, p0 = [...cli.walk!.p]; cli.correct({ t: 0, ack: d.ack, self: d.self, mods: [], pl: [] } as unknown as Snap, () => null, new Map(), () => 0, () => {}); pire = Math.max(pire, Math.hypot(cli.walk!.p[0] - p0[0]!, cli.walk!.p[2] - p0[2]!)); }
      cli.tick(1 / 60); const p = cli.viewWalk(1); if (av) saut = Math.max(saut, Math.hypot(p[0] - av[0], p[2] - av[2])); av = [...p]; }
    return { pire, saut, fin: Math.hypot(cli.walk!.p[0] - e.p[0], cli.walk!.p[2] - e.p[2]) }; };
  it('marcher et courir contre une caisse ne donne aucun recalage', () => { for (const run of [0, BTN.run]) for (const cote of [0, 0.22, 0.35]) for (const yaw of [0, 0.6]) { const r = jouer((t) => [run, t < 200 ? 1 : 0, 0, 0, 0, 0], pieton(cote, -1.8), objet('caisse_bois', yaw), 0); expect(r.pire, `${run} ${cote} ${yaw}`).toBeLessThan(0.03); expect(r.fin).toBeLessThan(0.03); } });
  it('un objet lâché sur soi ne déplace que de quelques centimètres à la fois', () => { for (const yaw of [0, 0.6]) { const r = jouer(() => [0, 0, 0, 0, 0, 0], pieton(0.05, 0.02), objet('caisse_bois', yaw), 40); process.stderr.write(`lâché ${JSON.stringify(r)}\n`); expect(r.saut, 'à l’écran').toBeLessThan(0.08); expect(r.fin).toBeLessThan(0.03); } });
  it('à côté d’un véhicule qui bouge, client et serveur se retrouvent sans à-coup', () => { let pire = 0, saut = 0; for (let n = 0; n < 24; n++) { const v = 1 + (n % 4) * 3, r = jouer(() => [0, 0, 0, 0, 0, 0], pieton((n % 5) * 0.12 - 0.24, (n % 3) * 0.12 - 0.12), objet('caisse_bois', n * 0.26), 40, (t) => -4 + (t / 60) * v); pire = Math.max(pire, r.pire); saut = Math.max(saut, r.saut); expect(r.fin, String(n)).toBeLessThan(0.05); } process.stderr.write(`véhicule qui passe : écart ${pire.toFixed(2)} m, à l’écran ${(saut * 100).toFixed(1)} cm par image\n`); expect(saut).toBeLessThan(0.08); }, 60_000);
});

it('vingt-quatre marcheurs : le coût, au milieu de trois cents objets et loin de tout', () => {
  const l: ItemEnt[] = []; for (let k = 0; k < 300; k++) { const x = X - 20 + (k % 20) * 2, z = Z - 15 + Math.floor(k / 20) * 2; l.push(objet('caisse_bois', k, [x, surfaceY(x, z), z], 'o' + k)); } const s = scene(...l), vrai = s.sortie.bind(s), vraiPieds = s.surPieds.bind(s), md = (v: number[]) => [...v].sort((a, b) => a - b)[v.length >> 1]!;
  for (const [nom, dx] of [['parmi les objets', 0], ['loin des objets', 60]] as const) {
    const depart = () => Array.from({ length: 24 }, (_, k) => ({ w: new WalkerCtl(s), e: pieton(-15 + (k % 8) * 4 + 1 + dx, -8 + Math.floor(k / 8) * 6 + 1) }));
    // mêmes départs et mêmes gestes des deux côtés, dans un ordre qui alterne
    const passe = (avec: boolean) => { s.sortie = avec ? vrai : () => null; s.surPieds = avec ? vraiPieds : () => false; const W = depart(), t = performance.now(); for (let k = 0; k < 120; k++) W.forEach(({ w, e }, j) => w.step(e, { fwd: 1, side: 0, run: false, jump: false, crouch: false, yaw: j + k / 60 }, [], () => undefined, () => [])); const d = (performance.now() - t) / 120; W.forEach(({ w }) => w.free()); return d; };
    passe(true); passe(false); const A: number[] = [], S: number[] = []; for (let r = 0; r < 15; r++) for (const avec of r % 2 ? [true, false] : [false, true]) (avec ? A : S).push(passe(avec)); s.sortie = vrai; s.surPieds = vraiPieds;
    process.stderr.write(`24 marcheurs ${nom}, ms par pas : avec ${md(A).toFixed(3)}, sans ${md(S).toFixed(3)}, écart médian ${md(A.map((v, i) => v - S[i]!)).toFixed(3)}, charge ${loadavg()[0]!.toFixed(1)}\n`); expect(md(A.map((v, i) => v - S[i]!)), nom).toBeLessThan(0.3); }
});
