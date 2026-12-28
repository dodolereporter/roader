/** Pont élévateur : on ne travaille que sur ce qui est posé dessus, et ce qu'il lève n'est jamais perdu ni abîmé. */
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { defaultSpec, layoutOf, type ModuleSpec, type Vec3 } from '@roader/content';
import { calage, courseDe, hautDe, pontA, pontDuree, recentrer, Sim, yawOf, yawQuat, type PontPhase } from '@roader/physics';
import { flat, PONT, pontLocal, pontMonde, PONTS } from '@roader/world';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';

const K = PONTS[0]!, spec = (kind: 'utilitaire' | 'caravane' | 'plateau', p: Partial<ModuleSpec> = {}) => ({ ...defaultSpec(kind), ...p });

describe('règles pures', () => {
  test('calage : au centre, dans les deux sens de marche, et chaque écart dit comment corriger', () => {
    const l = layoutOf(spec('utilitaire')), en = (x: number, z: number, a = 0) => calage(K, 0, { p: pontMonde(K, x, PONT.bas, z), q: yawQuat(K.yaw + a) }, l);
    expect(en(0, 0).ok).toBe(true); expect(en(0.1, 0.4, Math.PI).ok).toBe(true);
    expect(en(0.6, 0).why).toMatch(/60 cm vers la gauche/); expect(en(0.6, 0, Math.PI).why).toMatch(/60 cm vers la droite/); expect(en(0, 3).why).toMatch(/reculer/); expect(en(0, 3, Math.PI).why).toMatch(/avancer/); expect(en(0, 0, 0.3).why).toMatch(/travers/);
    expect(en(0.5, 0, 0.18).ok).toBe(true); const droit = recentrer(K, { p: pontMonde(K, 0.5, PONT.bas, 0.4), q: yawQuat(K.yaw + Math.PI + 0.18) }), dl = pontLocal(K, droit.p); expect(dl[0]).toBeCloseTo(0, 6); expect(dl[2]).toBeCloseTo(0.4, 6); expect(Math.abs(Math.cos(yawOf(droit.q) - K.yaw))).toBeCloseTo(1, 6);
    expect(en(9, 0)).toEqual({ ok: false, touche: false, why: null });
  });
  test('tous les gabarits permis tiennent sur les chemins, du plus étroit au camion', () => {
    for (const kind of ['utilitaire', 'caravane', 'plateau'] as const) for (const wid of kind === 'utilitaire' ? [1.62, 2] : [1.7, 2.4]) for (const len of kind === 'utilitaire' ? [3.7, 5.4] : [2.6, 5.6]) for (const fender of [0, 0.28]) {
      const s = spec(kind, { wid, len, fender }); expect(calage(K, 0, { p: pontMonde(K, 0, PONT.bas, 0), q: yawQuat(K.yaw) }, layoutOf(s)), `${kind} ${wid} ${len} ${fender}`).toMatchObject({ ok: true });
    }
    // camion : 3,47 m d'empattement, voie de 1,72 m, roues de 0,48 m
    const c = { ...layoutOf(spec('utilitaire', { len: 5.4 })), wheels: [-0.86, 0.86].flatMap((x) => [1.85, -1.62].map((z) => ({ x, z, r: 0.48, steer: z > 0, drive: z < 0 }))) }; expect(calage(K, 0, { p: pontMonde(K, 0, PONT.bas, 0), q: yawQuat(K.yaw) }, c).ok).toBe(true);
  });
  test('la course s’arrête sous la charpente', () => {
    const bas = { ...K, libre: 4 }, haute = spec('caravane', { hei: 2.9, rack: true }); expect(courseDe(K, haute)).toBe(PONT.course); expect(bas.y + PONT.bas + courseDe(bas, haute) + hautDe(haute)).toBeLessThanOrEqual(bas.y + bas.libre - PONT.jeu + 1e-9); expect(courseDe({ ...K, libre: 3 }, haute)).toBeLessThan(0);
  });
  test('hauteur : départ et arrivée exacts, jamais de saut ni de retour', () => {
    const f: PontPhase = { id: 'garage', de: 0, vers: 1.8, t0: 1000, module: null }, T = pontDuree(1.8); expect(pontA(f, 500).h).toBe(0); expect(pontA(f, 1000 + T)).toEqual({ h: 1.8, fini: true }); let v = 0;
    for (let t = 0; t <= T; t += 1000 / 60) { const h = pontA(f, 1000 + t).h; expect(h - v).toBeGreaterThanOrEqual(0); expect(h - v).toBeLessThan(PONT.vitesse / 60 * 1.3); v = h; } expect(pontA({ ...f, de: 0.7, vers: 0.7 }, 9e9).h).toBe(0.7);
  });
  test('un mètre au moins pour marcher tout autour, entre les colonnes et les murs ou l’établi', async () => {
    const { BOXES } = await import('@roader/world'), hx = PONT.px + PONT.pc + 1, hz = PONT.len / 2 + PONT.rampe + 1; expect(-PONT.cx + 0.08 + 1).toBeLessThan(3.9);
    for (const b of BOXES) { if (b.ghost || b.y + b.hy < K.y + 0.02 || b.y - b.hy > K.y + 2) continue; const l = pontLocal(K, [b.x, 0, b.z]); expect(Math.abs(l[0]) - b.hx < hx && Math.abs(l[2]) - b.hz < hz && Math.abs(b.yaw) < 0.01, JSON.stringify(b)).toBe(false); }
  });
});

describe('au garage', () => {
  let b: Banc; beforeAll(async () => { b = await banc(2577); }); afterAll(() => b.fermer());
  const P = () => b.serveur.partie, y = (id: string) => P().sim.pose(P().corps(id)!).p[1], h = () => P().ponts.hauteur('garage');
  // chaque essai repart d'un pont vide : les convois des essais précédents quittent le monde
  beforeEach(async () => { for (const s of P().sessions.values()) if (!s.liaison) s.depart = -1e9; for (const k of [...P().absents.keys()]) P().absents.set(k, -1e9); await jusqua(() => { for (const c of P().convoisActifs()) if (!c.some((m) => P().present(m.e.owner))) P().ranger(c); return h() === 0 && !P().ponts.phases()[0]!.module; }, 'pont libre', 20000); });
  /** Voyageur à pied au boîtier, fourgon dételé et calé sur le pont. */
  const pret = async (invite?: string) => { const a = await Voyageur.arriver(b.port, invite), u = a.voiture(), c = a.caravane(); await a.faire({ k: 'descendre' }); b.pres(a, u.id, [1.6, 0, -2.3]); await a.faire({ k: 'deteler', rear: c.id }); b.surPont(u.id); await pause(900); b.auBoitier(a); return a; };
  const lever = async (a: Voyageur) => { await a.faire({ k: 'pont', pont: 'garage', ordre: 'monter' }); await jusqua(() => h() === PONT.course, 'pont en haut', 14000); };

  test('hors du pont : forme, peinture, restauration et redressage refusés, avec la marche à suivre', async () => {
    const a = await Voyageur.arriver(b.port), u = a.voiture(), G = flat('garage'), c = b.serveur.etat.convoi(u.id), peint = { ...u.spec, paint: { ...u.spec.paint, base: '#112233' } }, tout = () => [{ k: 'plan', module: u.id, rev: 1e6, spec: { ...u.spec, fender: 0.2 } }, { k: 'plan', module: u.id, rev: 1e6, spec: peint }, { k: 'restaurer', module: u.id, slot: 'siege' }, { k: 'reparer', module: u.id, mark: null }, { k: 'fresque', module: u.id, motif: 'vagues', colors: ['#111111', '#222222', '#333333'] }] as const;
    await pause(800); for (const q of tout()) expect((await a.envoyer(q)).why, q.k).toMatch(/pont élévateur d’un garage/); const m = a.me.mat;
    P().poserConvoi(c, P().trouver(P().gabarits(c), P().emprises(new Set(c.map((q) => q.e.id))), [G.x, G.y, G.z], 'garage')); await pause(1000); expect(P().ponts.pose(u.id)).toBe(null); // garé d'autorité au garage : jamais sur le pont
    for (const q of tout()) expect((await a.envoyer(q)).why, q.k).toMatch(/Avancez .* sur le pont/); b.surPont(u.id, 0.7); await pause(900); expect((await a.envoyer(tout()[2])).why).toMatch(/mal|bien posé/); expect((await a.envoyer(tout()[2])).why).toMatch(/cm vers la gauche/);
    expect(a.me.mat).toBe(m); expect(a.voiture().spec).toEqual(u.spec); await a.partir();
  });
  test('sur le pont, attelé ou non : tout est permis, au sol comme en haut ; la caravane derrière ne l’est pas', async () => {
    const a = await Voyageur.arriver(b.port), u = a.voiture(), c = a.caravane(); b.surPont(u.id); await pause(900); b.fiche(a).mat = 20;
    await a.faire({ k: 'plan', module: u.id, rev: a.voiture().rev, spec: { ...u.spec, fender: 0.15 } }); await a.faire({ k: 'restaurer', module: u.id, slot: 'siege' }); expect((await a.envoyer({ k: 'plan', module: c.id, rev: 1e6, spec: { ...c.spec, wid: 2.3 } })).why).toMatch(/pont du garage porte/);
    await a.faire({ k: 'descendre' }); b.auBoitier(a); const r = await a.envoyer({ k: 'pont', pont: 'garage', ordre: 'monter' }); expect(r.why).toMatch(/attelé à .*dételez/); expect(h()).toBe(0);
    await a.faire({ k: 'deteler', rear: c.id }); const z = P().sim.pose(P().corps(c.id)!).p[2]; await lever(a); expect(y(u.id)).toBeGreaterThan(K.y + 1.8); expect(P().sim.pose(P().corps(c.id)!).p[2]).toBeLessThan(z); // la flèche mordait sur le plateau : la caravane a reculé
    await a.faire({ k: 'plan', module: u.id, rev: a.voiture().rev, spec: { ...u.spec, fender: 0.05, len: u.spec.len + 0.2 } }); await a.faire({ k: 'restaurer', module: u.id, slot: 'siege' }); await pause(300); expect(P().corps(u.id)!.carried).toBe(true); expect(y(u.id)).toBeGreaterThan(K.y + 1.8); await a.partir();
  });
  test('levé : ni s’asseoir, ni atteler, ni rouler ; redescendu, il repart où il était', async () => {
    const a = await pret(), u = a.voiture(), av = P().sim.pose(P().corps(u.id)!); await lever(a);
    expect((await a.envoyer({ k: 'assoir', module: u.id, seat: 0 })).why).toMatch(/baissez/); expect((await a.envoyer({ k: 'pont', pont: 'garage', ordre: 'monter' })).why).toMatch(/au plus haut/); expect(P().vitesse(u.id)).toBe(0);
    await a.faire({ k: 'pont', pont: 'garage', ordre: 'baisser' }); await pause(1500); await a.faire({ k: 'pont', pont: 'garage', ordre: 'arreter' }); const mi = h(); expect(mi).toBeGreaterThan(0.5); await pause(300); expect(h()).toBe(mi); await a.faire({ k: 'pont', pont: 'garage', ordre: 'baisser' }); await jusqua(() => h() === 0 && !P().corps(u.id)!.carried, 'au sol', 14000); await pause(600);
    const ap = P().sim.pose(P().corps(u.id)!); expect(Math.hypot(ap.p[0] - av.p[0], ap.p[1] - av.p[1], ap.p[2] - av.p[2])).toBeLessThan(0.03); expect(a.voiture().marks.length).toBe(0); b.pres(a, u.id, [-1.6, 0, 0.5]); await a.faire({ k: 'assoir', module: u.id, seat: 0 }); await a.tenir([0, 1, 0, 0, 0, 0], 2500); expect(P().sim.pose(P().corps(u.id)!).p[2]).toBeGreaterThan(av.p[2] + 2); await a.partir();
  });
  test('posé de travers et décalé : le pont le recentre en montant, et le rend droit', async () => {
    const a = await pret(), u = a.voiture(); b.surPont(u.id, 0.45, 0.3); await pause(900); b.auBoitier(a); await lever(a); const p = P().sim.pose(P().corps(u.id)!), l = pontLocal(K, p.p); expect(Math.abs(l[0])).toBeLessThan(0.02); expect(l[2]).toBeCloseTo(0.3, 1); expect(P().vitesse(u.id)).toBe(0);
    await a.faire({ k: 'pont', pont: 'garage', ordre: 'baisser' }); await jusqua(() => h() === 0, 'au sol', 14000); await pause(600); expect(Math.abs(pontLocal(K, P().sim.pose(P().corps(u.id)!).p)[0])).toBeLessThan(0.05); expect(a.voiture().marks.length).toBe(0); await a.partir();
  });
  test('personne à bord ni dessous : on ne monte pas un passager, on ne descend pas sur un ami', async () => {
    const a = await pret(), c = await Voyageur.arriver(b.port, a.hello.invite), u = a.voiture(), S = () => P().sessions.get(c.id)!; await jusqua(() => a.me.friends.includes(c.id), 'amitié'); await c.faire({ k: 'descendre' }); S().siege = { module: u.id, seat: 1 };
    expect((await a.envoyer({ k: 'pont', pont: 'garage', ordre: 'monter' })).why).toMatch(/encore à bord/); await c.faire({ k: 'descendre' }); await lever(a);
    const sous = pontMonde(K, 0, 0.02, 0) as Vec3; P().mettreAPied(S(), sous); expect((await a.envoyer({ k: 'pont', pont: 'garage', ordre: 'baisser' })).why).toMatch(/sous le pont/); b.placer(c, pontMonde(K, 3, 0, 0)); await a.faire({ k: 'pont', pont: 'garage', ordre: 'baisser' }); await pause(1200); P().mettreAPied(S(), sous); await pause(400); const s = h(); expect(s).toBeGreaterThan(0.8); await pause(500); expect(h()).toBe(s); expect(a.evs.some((e) => e.k === 'info' && /arrêté/.test(e.text))).toBe(true);
    b.placer(c, pontMonde(K, 3, 0, 0)); await a.faire({ k: 'pont', pont: 'garage', ordre: 'baisser' }); await jusqua(() => h() === 0, 'au sol', 14000); await a.partir(); await c.partir();
  });
  test('plafond bas : la levée s’arrête sous la charpente, et un toit relevé en l’air est refusé', async () => {
    const libre = K.libre; try { K.libre = 3.4; const a = await pret(), u = a.voiture(), r = await a.faire({ k: 'pont', pont: 'garage', ordre: 'monter' }); expect(r.why).toMatch(/charpente est basse/); const c = courseDe(K, u.spec); expect(c).toBeLessThan(PONT.course); await jusqua(() => h() === c, 'butée', 14000);
      expect(y(u.id) + hautDe(u.spec)).toBeLessThan(K.y + K.libre - PONT.jeu + 0.06); expect((await a.envoyer({ k: 'plan', module: u.id, rev: 1e6, spec: { ...u.spec, rack: !u.spec.rack, hei: 2.4 } })).why).toMatch(/charpente/); await a.partir(); } finally { K.libre = libre; }
  });
  test('deux ordres au même instant : un seul est suivi, l’autre dit qui commande ; un inconnu n’a pas la main', async () => {
    const a = await pret(), c = await Voyageur.arriver(b.port, a.hello.invite), x = await Voyageur.arriver(b.port); await jusqua(() => a.me.friends.includes(c.id), 'amitié'); await c.faire({ k: 'descendre' }); await x.faire({ k: 'descendre' }); b.auBoitier(c); b.auBoitier(x);
    expect((await x.envoyer({ k: 'pont', pont: 'garage', ordre: 'monter' })).why).toMatch(/appartient/); const r = await Promise.all([a.envoyer({ k: 'pont', pont: 'garage', ordre: 'monter' }), c.envoyer({ k: 'pont', pont: 'garage', ordre: 'monter' })]); expect(r.filter((q) => q.ok).length).toBe(1); expect(r.find((q) => !q.ok)!.why).toMatch(/monte déjà/);
    await jusqua(() => [a, c, x].every((v) => v.ponts.get('garage')?.vers === PONT.course), 'même phase chez tous'); await jusqua(() => h() === PONT.course, 'en haut', 14000); expect((await x.envoyer({ k: 'pont', pont: 'garage', ordre: 'baisser' })).why).toMatch(/voyez avec/);
    const q = await Voyageur.arriver(b.port); expect(q.hello.ponts[0]).toMatchObject({ id: 'garage', vers: PONT.course, module: a.voiture().id }); for (const v of [a, c, x, q]) await v.partir();
  });
  test('véhicule rangé ou dégagé pendant qu’il est levé : le pont redescend à vide', async () => {
    const a = await pret(), u = a.voiture(), sol = y(u.id); await lever(a); P().ranger(b.serveur.etat.convoi(u.id)); expect(b.serveur.etat.modules.get(u.id)!.e.pose.p[1]).toBeCloseTo(sol, 2); await jusqua(() => h() === 0, 'retour à vide', 14000); await a.partir();
  });
  test('redémarrage en position haute : rien de perdu, véhicule au sol à sa place, pont baissé', async () => {
    const a = await pret(), u = a.voiture(), av = P().sim.pose(P().corps(u.id)!), miens = () => [...a.items.values()].filter((i) => i.owner === a.id).map((i) => i.id).sort(), objets = miens(); await a.faire({ k: 'plan', module: u.id, rev: a.voiture().rev, spec: { ...u.spec, fender: 0.1 } }); await lever(a); await b.serveur.partie.autosave();
    await b.redemarrer(); expect(b.serveur.etat.ponts).toEqual({}); await a.entrer(); expect(a.hello.ponts).toEqual([expect.objectContaining({ id: 'garage', de: 0, vers: 0, module: null })]); await pause(500); const ap = P().sim.pose(P().corps(u.id)!); expect(Math.hypot(ap.p[0] - av.p[0], ap.p[1] - av.p[1], ap.p[2] - av.p[2])).toBeLessThan(0.05);
    expect(a.voiture().spec.fender).toBe(0.1); expect(a.voiture().marks.length).toBe(0); expect(miens()).toEqual(objets); expect(P().ponts.pose(u.id)).toBeTruthy(); expect(P().debout(P().sessions.get(a.id)!.walk.p)).toBe(true); await a.partir();
  });
  test('jamais bloqué : véhicule à bout, accidenté loin de tout, il roule encore ; au garage, on le pousse sur le pont', async () => {
    const a = await Voyageur.arriver(b.port), u = a.voiture(), m = b.serveur.etat.modules.get(u.id)!, { alongRoad } = await import('@roader/physics'), { ROADS } = await import('@roader/world'), c = b.serveur.etat.convoi(u.id); for (const q of Object.values(m.e.parts)) q!.cond = 0; m.e.marks = [{ id: 1, side: 'avant', at: 0, y: 0.6, force: 1, keep: false }]; P().majModule(m, true); P().sim.setParts(u.id, m.e.parts);
    P().poserConvoi(c, alongRoad(ROADS[0]!, 900, 1, c.map((q) => layoutOf(q.e.spec)), 0)); await pause(1200); const d = P().sim.pose(P().corps(u.id)!).p; await a.tenir([0, 1, 0, 0, 0, 0], 4000); const f = P().sim.pose(P().corps(u.id)!).p; expect(Math.hypot(f[0] - d[0], f[2] - d[2])).toBeGreaterThan(10); await a.tenir([8, 0, 0, 1, 0, 0], 3000); expect((await a.envoyer({ k: 'reparer', module: u.id, mark: 1 })).why).toMatch(/remorque atelier/); expect((await a.envoyer({ k: 'amener', pont: 'garage', module: u.id })).why).toMatch(/Revenez/);
    const G = flat('garage'); P().poserConvoi(c, P().trouver(P().gabarits(c), P().emprises(new Set(c.map((q) => q.e.id))), [G.x, G.y, G.z], 'garage')); await pause(1200); await a.faire({ k: 'amener', pont: 'garage', module: u.id }); await pause(900); expect(P().ponts.pose(u.id)).toBeTruthy(); await a.faire({ k: 'reparer', module: u.id, mark: 1 }); expect(a.voiture().marks.length).toBe(0);
    expect((await a.envoyer({ k: 'amener', pont: 'garage', module: u.id })).why).toMatch(/déjà/); await a.faire({ k: 'amener', pont: 'garage', module: a.caravane().id }); await pause(900); expect(P().ponts.pose(a.caravane().id)).toBeTruthy(); await a.partir();
  });
  test('véhicule abandonné sur le pont : rangé dans la cour si son propriétaire est loin, intouchable s’il est là', async () => {
    const a = await pret(), c = await Voyageur.arriver(b.port), u = a.voiture().id, v = c.voiture().id, cv = b.serveur.etat.convoi(v), G = flat('garage'); P().poserConvoi(cv, P().trouver(P().gabarits(cv), P().emprises(new Set(cv.map((q) => q.e.id))), [G.x, G.y, G.z], 'garage')); await pause(1200);
    expect((await c.envoyer({ k: 'amener', pont: 'garage', module: v })).why).toMatch(/occupe le pont : garez-vous à côté/); const D = flat('depart'); b.placer(a, [D.x, D.y, D.z]); await c.faire({ k: 'amener', pont: 'garage', module: v }); await pause(900); expect(P().ponts.pose(v)).toBeTruthy(); const q = P().sim.pose(P().corps(u)!).p; expect(Math.hypot(q[0] - K.x, q[2] - K.z)).toBeLessThan(60); expect(a.voiture().marks.length).toBe(0); await a.partir(); await c.partir();
  });
  test('au bord de la route, une remorque atelier garde son usage : on y travaille sans pont', async () => {
    const a = await Voyageur.arriver(b.port), u = a.voiture(); await pause(800); const p = P().sim.pose(P().corps(u.id)!).p, m = P().creerModule('atelier', a.id, 'Atelier', { p: [p[0] + 6, p[1], p[2]], q: [0, 0, 0, 1] }, {}); P().activer([m]); await pause(300); await a.faire({ k: 'plan', module: u.id, rev: 1e6, spec: { ...u.spec, fender: 0.12 } }); expect(a.voiture().spec.fender).toBe(0.12); await a.partir();
  });
});

test('pont baissé : un convoi traverse la halle d’un bout à l’autre sans s’accrocher', async () => {
  const s = new Sim(); s.focus([[K.x, K.z]], 60, 99); s.world.step(); const a = spec('utilitaire'), c = spec('caravane'), la = layoutOf(a), lc = layoutOf(c), z0 = -12, u = s.add('u', 'j', a, { p: pontMonde(K, 0.25, 0.05, z0), q: yawQuat(K.yaw) }); s.add('c', 'j', c, { p: pontMonde(K, 0.25, 0.05, z0 + la.rear[2] - lc.front![2]), q: yawQuat(K.yaw) }); s.hitch('u', 'c'); let secousse = 0;
  for (let i = 0; i < 60 * 14 && pontLocal(K, s.pose(u).p)[2] < 14; i++) { s.step(() => ({ throttle: s.speed(u) < 3 ? 0.6 : 0, brake: 0, steer: 0, hand: false })); if (i > 60) secousse = Math.max(secousse, Math.abs(u.body.linvel().y)); }
  expect(pontLocal(K, s.pose(u).p)[2]).toBeGreaterThan(13); expect(Math.abs(pontLocal(K, s.pose(u).p)[0])).toBeLessThan(0.8); expect(secousse).toBeLessThan(1);
});
