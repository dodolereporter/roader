import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { layoutOf, defaultSpec, SPEC_LIMITS, START_CREDITS, type Vec3 } from '@roader/content';
import { flat, FERRY, RAILS, ROADS } from '@roader/world';
import { FERRY_MS, toWorld, yawOf } from '@roader/physics';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc; beforeAll(async () => { b = await banc(2571); }); afterAll(() => b.fermer());
const D = flat('depart'), auvent: Vec3 = [D.x - 15.4, D.y, D.z + 12.6];

describe('arrivée', () => {
  test('un nouveau joueur reçoit un utilitaire fatigué attelé à une caravane usée, au volant', async () => {
    const a = await Voyageur.arriver(b.port), u = a.voiture(), c = a.caravane();
    expect(a.hello.spawn.seat).toEqual({ module: u.id, seat: 0 }); expect(c.tow).toBe(u.id); expect(a.me.credits).toBe(START_CREDITS);
    expect(u.parts.siege!.cond).toBeLessThan(0.2); expect(u.parts.aileD!.color).toBeTruthy(); expect(u.parts.porteG!.color).toBeTruthy(); expect(c.parts.coque!.cond).toBeLessThan(0.6);
    const monde = [...b.serveur.etat.objets.values()].filter((i) => !i.owner); expect(monde.some((i) => i.def === 'lampe')).toBe(true); expect(monde.filter((i) => i.def === 'demibatterie').length).toBe(2); const motel = monde.find((i) => i.def === 'banquette')!; expect(motel).toBeTruthy(); expect(a.items.has(motel.id), 'à l’autre bout : on ne le reçoit pas').toBe(false);
    expect((await fetch(`http://localhost:${b.port}/api/etat`).then((r) => r.json())).ok).toBe(true); await a.partir();
  });
  test('seule l’empreinte du jeton est stockée, un jeton faux est refusé', async () => {
    const s = await Voyageur.profil(b.port), l = await b.serveur.etat.bd.lire<{ t: string }>('select joueurs::text as t from joueurs'); expect(l.length).toBeGreaterThan(0); for (const r of l) expect(r.t).not.toContain(s.token);
    await expect(Voyageur.arriver(b.port, undefined, { player: s.player, token: 'x'.repeat(43) })).rejects.toThrow(/jeton/i);
  });
  test('l’invitation fait arriver près de l’hôte et rend les deux joueurs amis', async () => {
    const a = await Voyageur.arriver(b.port), c = await Voyageur.arriver(b.port, a.hello.invite); await jusqua(() => a.me.friends.includes(c.id), 'amitié');
    expect(c.me.friends).toEqual([a.id]); const p = a.snap.self.p, q = c.snap.self.p; expect(Math.hypot(p[0] - q[0], p[2] - q[2])).toBeLessThan(60); expect(a.modules.has(c.voiture().id)).toBe(true); await a.partir(); await c.partir();
  });
  test('invité sur la route : la place est au bord de la chaussée, à portée de vue', async () => {
    const a = await Voyageur.arriver(b.port), j = b.serveur.partie, r = ROADS[0]!.samples[2000]!; await a.faire({ k: 'descendre' }); b.placer(a, [r.x, r.y, r.z]); const w = j.posMonde(j.sessions.get(a.id)!); expect(Math.hypot(w[0] - r.x, w[2] - r.z)).toBeLessThan(20);
    const c = await Voyageur.arriver(b.port, a.hello.invite), q = c.snap.self.p; expect(Math.hypot(w[0] - q[0], w[2] - q[2])).toBeLessThan(120); await a.partir(); await c.partir();
  });
});

describe('objets et droits', () => {
  test('à pied, à travers le réseau : descendre et marcher', async () => {
    const a = await Voyageur.arriver(b.port); await a.faire({ k: 'descendre' }); await jusqua(() => !a.snap.self.seat, 'descente'); const p = a.snap.self.p, yaw = a.snap.self.yaw; await a.tenir([0, 0, -1, 0, yaw, 0], 500); await a.tenir([0, -1, 0, 0, yaw, 0], 1500); await pause(200);
    const q = a.snap.self.p, d = Math.hypot(p[0] - q[0], p[2] - q[2]); expect(d).toBeGreaterThan(2.5); expect(d).toBeLessThan(7); expect(a.snap.ack).toBeGreaterThan(100); await a.partir();
  });
  test('deux prises simultanées de la lampe : une seule réussit, puis elle s’allume dans la caravane', async () => {
    const a = await Voyageur.arriver(b.port), c = await Voyageur.arriver(b.port, a.hello.invite), l = a.objet('lampe')!; b.placer(a, auvent); b.placer(c, [auvent[0] + 1, auvent[1], auvent[2]]);
    const r = await Promise.all([a.envoyer({ k: 'prendre', item: l.id }), c.envoyer({ k: 'prendre', item: l.id })]); expect(r.filter((x) => x.ok).length).toBe(1); expect(r.find((x) => !x.ok)!.why).toMatch(/mains de/);
    const [g, p] = r[0]!.ok ? [a, c] : [c, a]; expect([...g.items.values()].filter((i) => i.def === 'lampe').length).toBe(1); await jusqua(() => p.items.get(l.id)?.loc.at === 'main', 'vue par l’autre');
    const m = g.caravane(), tab = [...g.items.values()].find((i) => i.def === 'tablette' && i.loc.at === 'module' && i.loc.module === m.id)!, i = layoutOf(m.spec).inside!, pose = { k: 'poser', item: l.id, module: m.id, p: [i.x0 + 0.134, 1.07, 0.95] as Vec3, yaw: 0, on: tab.id } as const;
    expect((await g.envoyer(pose)).why).toMatch(/Trop loin/); b.pres(g, m.id, [1.6, 0, layoutOf(m.spec).door!.at]); expect((await g.envoyer(pose)).ok).toBe(false);
    await g.faire({ k: 'porte', module: m.id, open: true }); b.aBord(g, m.id); await g.faire(pose); await g.faire({ k: 'utiliser', item: l.id, set: { on: true } }); await g.faire({ k: 'module', module: m.id, set: { curtain: true } });
    await jusqua(() => p.items.get(l.id)?.state.on && p.modules.get(m.id)?.state.curtain, 'lumière et rideau chez l’ami'); await a.partir(); await c.partir();
  });
  test('entrer dans la caravane porte fermée, marcher dedans, ressortir', async () => {
    const a = await Voyageur.arriver(b.port), m = a.caravane(), d = layoutOf(m.spec).door!; await a.faire({ k: 'descendre' }); expect(m.state.door).toBe(false);
    b.pres(a, m.id, [2, 0, d.at]); await a.faire({ k: 'entrer', module: m.id }); await jusqua(() => a.snap.self.aboard === m.id && a.modules.get(m.id)!.state.door, 'à bord, porte ouverte');
    await a.tenir([0, 0, 0, 0, a.snap.self.yaw, 0], 400); expect(a.snap.self.aboard).toBe(m.id);
    await a.faire({ k: 'descendre' }); await jusqua(() => !a.snap.self.aboard, 'dehors');
    const c = await Voyageur.arriver(b.port); await c.faire({ k: 'descendre' }); expect((await c.envoyer({ k: 'entrer', module: m.id })).ok).toBe(false); await a.partir(); await c.partir();
  });
  test('un inconnu ne peut ni entrer, ni prendre, ni dételer, ni modifier', async () => {
    const a = await Voyageur.arriver(b.port), x = await Voyageur.arriver(b.port), u = a.voiture(), c = a.caravane(), t = [...a.items.values()].find((i) => i.def === 'tasse' && i.owner === a.id)!; b.pres(x, c.id);
    for (const q of [{ k: 'assoir', module: u.id, seat: 1 }, { k: 'porte', module: c.id, open: true }, { k: 'deteler', rear: c.id }, { k: 'prendre', item: t.id }, { k: 'nommer', module: c.id, name: 'Volée' }, { k: 'acces', module: c.id, access: 'tous' }, { k: 'plan', module: c.id, rev: 999, spec: c.spec }, { k: 'restaurer', module: u.id, slot: 'moteur' }, { k: 'consigne', item: t.id }] as const) { const r = await x.envoyer(q); expect(r.ok, q.k).toBe(false); expect(r.why).toBeTruthy(); }
    await a.faire({ k: 'acces', module: c.id, access: 'tous' }); await x.faire({ k: 'porte', module: c.id, open: true }); expect((await x.envoyer({ k: 'nommer', module: c.id, name: 'Volée' })).ok).toBe(false); await a.partir(); await x.partir();
  });
  test('un siège n’a jamais deux occupants, et on peut dételer puis réatteler', async () => {
    const a = await Voyageur.arriver(b.port), c = await Voyageur.arriver(b.port, a.hello.invite), u = a.voiture(), r = a.caravane(); await a.faire({ k: 'descendre' }); b.pres(a, u.id, [-1.6, 0, 0]); b.pres(c, u.id, [1.6, 0, 0]);
    const s = await Promise.all([a.envoyer({ k: 'assoir', module: u.id, seat: 1 }), c.envoyer({ k: 'assoir', module: u.id, seat: 1 })]); expect(s.filter((q) => q.ok).length).toBe(1);
    b.pres(a, u.id, [1.6, 0, -2.3]); await a.faire({ k: 'deteler', rear: r.id }); await jusqua(() => c.modules.get(r.id)!.tow === null, 'dételage vu'); expect((await a.envoyer({ k: 'atteler', front: r.id, rear: r.id })).ok).toBe(false); await a.faire({ k: 'atteler', front: u.id, rear: r.id }); expect((await a.envoyer({ k: 'atteler', front: r.id, rear: u.id })).ok).toBe(false); await a.partir(); await c.partir();
  });
  test('la banquette ne passe la porte qu’une fois ses pieds démontés', async () => {
    const a = await Voyageur.arriver(b.port), q = [...b.serveur.etat.objets.values()].find((i) => i.def === 'banquette' && !i.owner)!, M = flat('motel'); b.placer(a, [M.x + 14.6, M.y, M.z + 1.4]); const o = await a.faire({ k: 'utiliser', item: q.id, set: { open: true } }); expect(o.why).toMatch(/carte postale/); await a.faire({ k: 'examiner', what: 'carte-postale' });
    expect((await a.envoyer({ k: 'prendre', item: q.id })).why).toMatch(/Repliez/); await a.faire({ k: 'utiliser', item: q.id, set: { open: false } }); await a.faire({ k: 'prendre', item: q.id }); expect(a.items.get(q.id)!.owner).toBe(a.id);
    const m = a.caravane(), lit = [...a.items.values()].find((i) => i.def === 'lit' && i.owner === a.id)!; await a.faire({ k: 'consigne', item: q.id }); b.aBord(a, m.id, [0, 0.52, 1]); await a.faire({ k: 'consigne', item: lit.id }); b.pres(a, m.id, [1.7, 0, -1.2]); await a.faire({ k: 'sortir', item: q.id }); await a.faire({ k: 'porte', module: m.id, open: true });
    const pose = { k: 'poser', item: q.id, module: m.id, p: [0.15, 0.52, 1.39] as Vec3, yaw: Math.PI, on: null } as const; b.aBord(a, m.id, [0, 0.52, 0]); expect((await a.envoyer(pose)).why).toMatch(/pieds/); await a.faire({ k: 'utiliser', item: q.id, set: { feet: false } }); await a.faire(pose); await a.partir();
  });
  test('le lit livré contre la paroi s’ouvre vers la pièce', async () => {
    const a = await Voyageur.arriver(b.port), m = a.caravane(), lit = [...a.items.values()].find((i) => i.def === 'lit' && i.owner === a.id)!, z = (lit.loc as { p: Vec3 }).p[2]; b.aBord(a, m.id, [0, 0.52, 0]);
    await a.faire({ k: 'utiliser', item: lit.id, set: { open: true } }); await jusqua(() => a.items.get(lit.id)!.state.open === true, 'lit ouvert'); expect((a.items.get(lit.id)!.loc as { p: Vec3 }).p[2]).toBeLessThan(z); await a.partir();
  });
  test('messages invalides : refusés sans dommage, une rafale coupe la liaison', async () => {
    const a = await Voyageur.arriver(b.port); for (const q of [{ k: 'assoir', module: { a: 1 }, seat: 0 }, { k: 'poser', item: 'x', module: null, p: [NaN, 0, 0], yaw: 0, on: null }, { k: 'inconnu' }, null, { k: 'avatar', avatar: {}, name: 'x' }, { k: 'construire', kind: '__proto__', name: 'x', color: '#000000' }, { k: 'examiner', what: 'constructor' }, { k: 'nommer', module: a.voiture().id, name: 'x'.repeat(500) }]) expect((await a.envoyer(q as object)).ok).toBe(false);
    a.room.send('input', { s: 1, c: [[1, Infinity, 0, 0, 0, 0]] }); a.room.send('input', 'n’importe quoi'); await pause(100); expect(a.clos).toBe(false); expect(a.snap.self.p.every(Number.isFinite)).toBe(true);
    for (let i = 0; i < 40; i++) a.room.send('input', { s: 'x' }); await jusqua(() => a.clos, 'coupure');
  });
});

describe('ensemble', () => {
  test('rejoindre un ami, passager, puis revenir exactement à son convoi', async () => {
    const a = await Voyageur.arriver(b.port), c = await Voyageur.arriver(b.port, a.hello.invite), x = await Voyageur.arriver(b.port), G = flat('garage'), P = b.serveur.partie, cv = b.serveur.etat.convoi(a.voiture().id); P.poserConvoi(cv, P.trouver(P.gabarits(cv), P.emprises(new Set(cv.map((m) => m.e.id))), [G.x, G.y, G.z], 'garage')); await pause(800);
    expect((await x.envoyer({ k: 'rejoindre', player: a.id })).ok).toBe(false); await c.faire({ k: 'rejoindre', player: a.id }); await jusqua(() => c.snap.self.seat?.module === a.voiture().id && c.snap.self.seat.seat !== 0, 'à bord'); await c.faire({ k: 'revenir' }); await jusqua(() => c.snap.self.seat?.module === c.voiture().id, 'retour'); expect(c.snap.self.seat!.seat).toBe(0); expect((await c.envoyer({ k: 'revenir' })).ok).toBe(false); await a.partir(); await c.partir(); await x.partir();
  });
  test('radio, geste, apparence, réglages, étiquette, teinte et dégagement', async () => {
    const a = await Voyageur.arriver(b.port), c = await Voyageur.arriver(b.port, a.hello.invite); await a.faire({ k: 'radio', text: 'Je vous attends' }); await a.faire({ k: 'emote', emote: 'salut' }); await jusqua(() => c.evs.some((e) => e.k === 'radio' && e.text === 'Je vous attends') && c.evs.some((e) => e.k === 'emote'), 'radio et geste');
    await a.faire({ k: 'pseudo', name: 'Nadia' }); await jusqua(() => c.joueurs.get(a.id)?.name === 'Nadia', 'nom'); await a.faire({ k: 'reglage', set: { calm: true, stunt: false } }); expect(b.fiche(a).calm).toBe(true);
    const t = a.objet('tasse', a.id)!; b.aBord(a, a.caravane().id); await a.faire({ k: 'teinter', item: t.id, color: '#112233' }); await a.faire({ k: 'signer', item: t.id }); await jusqua(() => c.items.get(t.id)?.color === '#112233' && c.items.get(t.id)!.tag.signed.includes('Nadia'), 'objet vu par l’ami');
    await a.faire({ k: 'acces', module: a.caravane().id, access: 'moi' }); await jusqua(() => c.modules.get(a.caravane().id)?.access === 'moi', 'accès'); b.pres(a, a.voiture().id, [-1.7, 0, 0]); await a.faire({ k: 'assoir', module: a.voiture().id, seat: 0 }); await a.faire({ k: 'degager' }); expect((await a.envoyer({ k: 'degager' })).ok).toBe(false); expect(a.voiture().pose.p.every(Number.isFinite)).toBe(true); await a.partir(); await c.partir();
  });
});

describe('garage', () => {
  test('plan validé : révision, meuble derrière une baie, dimensions, fresque continue', async () => {
    const a = await Voyageur.arriver(b.port), u = a.voiture(), c = a.caravane(), P = b.serveur.partie, convoi = b.serveur.etat.convoi(u.id); const large = { ...u.spec, fender: 0.2 }; await pause(1000);
    expect((await a.envoyer({ k: 'plan', module: u.id, rev: u.rev, spec: large })).why).toMatch(/garage/); b.surPont(u.id); await pause(1200);
    await a.faire({ k: 'plan', module: u.id, rev: a.voiture().rev, spec: large }); expect(a.voiture().spec.fender).toBe(0.2); expect((await a.envoyer({ k: 'plan', module: u.id, rev: 1, spec: large })).why).toMatch(/changé/); expect((await a.envoyer({ k: 'plan', module: u.id, rev: 1e6, spec: { ...large, len: SPEC_LIMITS.utilitaire.len[1] + 1 } })).ok).toBe(false);
    // la fresque se peint élément par élément, chacun à son tour sur le pont, sans rupture du motif
    const fresque = { k: 'fresque' as const, module: u.id, motif: 'sommets' as const, colors: ['#d9552b', '#1f5a4c', '#e8dcc0'] as [string, string, string] }; await a.faire(fresque); expect(a.voiture().spec.paint.mural!.phase).toBe(0); expect(a.caravane().spec.paint.mural).toBeFalsy(); b.surPont(c.id); await pause(1200);
    const baie = { id: 'neuve', side: 'gauche' as const, z: 0.75, y: 1.1, w: 0.5, h: 0.4 }, sp = { ...c.spec, openings: [c.spec.openings[1]!, baie] }; b.aBord(a, c.id); expect((await a.envoyer({ k: 'plan', module: c.id, rev: 1e6, spec: sp })).why).toMatch(/masque/);
    await a.faire({ k: 'plan', module: c.id, rev: 1e6, spec: { ...c.spec, wid: 2.3, len: 4.5 } }); const j = b.serveur.partie, h = toWorld(j.sim.pose(j.corps(u.id)!), j.corps(u.id)!.lay.rear), t = toWorld(j.sim.pose(j.corps(c.id)!), j.corps(c.id)!.lay.front!); expect(Math.hypot(h[0] - t[0], h[1] - t[1], h[2] - t[2])).toBeLessThan(0.08); expect(a.items.size).toBeGreaterThan(2);
    await a.faire({ ...fresque, module: c.id }); const mu = a.voiture().spec, mc = a.caravane().spec; expect(mu.paint.mural!.phase).toBe(0); expect(mc.paint.mural!.phase).toBeCloseTo(mu.len + 1.21, 5); expect(mc.paint.mural!.total).toBeCloseTo(mu.len + 1.21 + 4.5, 5); await a.partir();
  });
  test('restaurer coûte des matériaux, la casse en donne et une pièce se monte sans rien perdre', async () => {
    const a = await Voyageur.arriver(b.port), u = a.voiture(), G = flat('garage'); b.surPont(u.id); await pause(1200); await a.faire({ k: 'descendre' }); b.placer(a, [G.x - 12, G.y, G.z + 6]);
    const m0 = a.me.mat; await a.faire({ k: 'fouiller', spot: 'epave-1' }); expect(a.me.mat).toBeGreaterThan(m0); expect((await a.envoyer({ k: 'fouiller', spot: 'epave-1' })).why).toMatch(/Revenez/); const i = a.tenu()!; expect(i.part!.slot).toBe('aileD'); const vieille = u.parts.aileD!; b.pres(a, u.id, [1.7, 0, 1]); await a.faire({ k: 'monter', module: u.id, slot: 'aileD', item: i.id });
    expect(a.voiture().parts.aileD!.cond).toBe(i.part!.cond); expect(a.items.get(i.id)!.part!.cond).toBe(vieille.cond); const mat = a.me.mat, av = a.voiture().parts.siege!.cond; await a.faire({ k: 'restaurer', module: u.id, slot: 'siege' }); expect(a.voiture().parts.siege!.cond).toBeCloseTo(av + 0.2, 5); expect(a.me.mat).toBeLessThan(mat); await a.partir();
  });
});

describe('collisions', () => {
  const degage = () => { for (const s of b.serveur.partie.sessions.values()) if (!s.liaison) s.depart = -1e9; };
  /** Terrain plat hors aire protégée : un tronçon droit de la corniche. */
  const scene = async (rang: number) => { degage(); const { alongRoad } = await import('@roader/physics'); return (v: Voyageur, s: number, dir: 1 | -1 = 1, cote = 0) => { const P = b.serveur.partie, c = b.serveur.etat.convoi(v.voiture().id); const poses = alongRoad(ROADS[0]!, rang + s, dir, c.map((m) => layoutOf(m.e.spec)), cote); P.poserConvoi(c, poses); return c; }; };
  const lancer = (id: string, v: number) => { const P = b.serveur.partie; for (const m of P.sim.chain(id)) { P.sim.freeze(m, false); const y = yawOf(P.sim.pose(m).q); m.body.setLinvel({ x: Math.sin(y) * v, y: 0, z: Math.cos(y) * v }, true); } };
  test('choc entre joueurs : aucun dégât, puis transparence après deux contacts', async () => {
    const poser = await scene(640), a = await Voyageur.arriver(b.port), c = await Voyageur.arriver(b.port); poser(a, 0); poser(c, 9, -1); await pause(1800);
    lancer(a.voiture().id, 9); await jusqua(() => a.evs.find((e) => e.k === 'choc') && c.evs.find((e) => e.k === 'choc'), 'choc annoncé'); const e = a.evs.find((q) => q.k === 'choc')!; expect(e.k === 'choc' && e.kept).toBe(false);
    b.serveur.partie.chocs.traverser(a.id, c.id); await jusqua(() => a.evs.some((q) => q.k === 'fantome' && q.on), 'fantôme'); await pause(1700); for (const v of [a, c]) for (const m of v.modules.values()) expect(m.marks.length).toBe(0); await a.partir(); await c.partir();
  });
  test('posé par le serveur contre une glissière : aucune marque ; lancé aussitôt dans un mur ou poussé, il en prend', async () => {
    degage(); const a = await Voyageur.arriver(b.port), P = b.serveur.partie, G = flat('garage'), c = b.serveur.etat.convoi(a.voiture().id), { alongRoad } = await import('@roader/physics'), { enLigne } = await import('../apps/server/src/lieux.ts'), id = c[0]!.e.id, marques = () => c.reduce((n, m) => n + m.e.marks.length, 0);
    const g = RAILS.find((q) => { const u = ROADS[q.road]!.samples[q.from]!, v = ROADS[q.road]!.samples[q.to]!; return q.to - q.from > 24 && u.tx * v.tx + u.tz * v.tz > 0.99; })!, r = ROADS[g.road]!, larg = c[0]!.e.spec.wid / 2;
    P.poserConvoi(c, alongRoad(r, (g.to - 3) * 2, 1, P.gabarits(c).map((q) => q.lay), g.side * (r.half + 0.75 - larg + 0.12))); a.evs = []; await pause(2600); expect(marques(), 'posé contre la glissière').toBe(0); expect(a.evs.some((e) => e.k === 'choc')).toBe(false);
    P.poserConvoi(c, enLigne({ p: [G.x - 7, G.y + 0.04, G.z], q: [0, Math.SQRT1_2, 0, Math.SQRT1_2] }, P.gabarits(c))); lancer(id, 9); await jusqua(() => marques() > 0, 'marque du mur', 6000); await a.partir();
  });
  test('à peine posé : tracté, poussé par un autre véhicule ou conduit, il prend de nouveau des dégâts', async () => {
    degage(); const a = await Voyageur.arriver(b.port), P = b.serveur.partie, G = flat('garage'), c = b.serveur.etat.convoi(a.voiture().id), u = c[0]!, r = c[1]!, { enLigne } = await import('../apps/server/src/lieux.ts'), reste = (id: string) => (P.chocs as unknown as { tassement: Map<string, number> }).tassement.has(id), t0 = () => P.t;
    const est: [number, number, number, number] = [0, Math.SQRT1_2, 0, Math.SQRT1_2], ouest: [number, number, number, number] = [0, -Math.SQRT1_2, 0, Math.SQRT1_2], en = (x: number, q = est) => ({ p: [G.x + x, G.y + 0.04, G.z] as Vec3, q });
    P.poserConvoi(c, enLigne(en(-10, ouest), P.gabarits(c))); let t = t0(); lancer(u.e.id, -9); await jusqua(() => r.e.marks.length > 0, 'la caravane tractée est marquée', 5000); expect(t0() - t, 'choc pendant la période protégée').toBeLessThan(1500 + 1300);
    P.poserConvoi(c, enLigne(en(-14), P.gabarits(c))); await pause(1800); await a.faire({ k: 'deteler', rear: r.e.id }); r.e.marks = []; P.poserConvoi([u], [en(-14)]); P.poserConvoi([r], [en(-4)]); t = t0(); expect(reste(r.e.id)).toBe(true); lancer(u.e.id, 11); await jusqua(() => !reste(r.e.id), 'touchée, la caravane n’est plus protégée', 1400); expect(t0() - t).toBeLessThan(1400); await jusqua(() => r.e.marks.length > 0, 'la caravane poussée est marquée', 5000);
    P.poserConvoi([r], [en(-30)]); P.poserConvoi([u], [en(-14)]); expect(reste(u.e.id)).toBe(true); await a.tenir([0, 1, 0, 0, 0, 0], 300); expect(reste(u.e.id), 'dès l’accélérateur').toBe(false); await a.partir();
  });
  test('rangé au bord de la route : jamais dans une glissière ni un mur', async () => {
    degage(); const a = await Voyageur.arriver(b.port), P = b.serveur.partie, c = b.serveur.etat.convoi(a.voiture().id), g = P.gabarits(c), { placeAccotement } = await import('../apps/server/src/lieux.ts'), { RAPIER } = await import('@roader/physics'); let n = 0; const dedans: string[] = [];
    for (const r of ROADS) for (let k = 60; k < r.samples.length - 60; k += 45) { const s = r.samples[k]!, v: Vec3 = [s.x, s.y, s.z], q = placeAccotement(v, g, [], 90, 0.4, P.heurte) ?? placeAccotement(v, g, [], 300, 0.8, P.heurte); if (!q) continue; n++; q.forEach((p, i) => { const e = g[i]!.spec, f = new RAPIER.Cuboid(e.wid / 2, 0.3, e.len / 2); if (P.sim.touche([p.p[0], p.p[1] + 0.95, p.p[2]], p.q, f)) dedans.push(`${p.p.map((v) => v.toFixed(1))}`); }); }
    process.stderr.write(`>> rangés ${n}, dans un obstacle ${dedans.length} ${dedans.slice(0, 5).join(' ; ')}\n`); expect(n).toBeGreaterThan(20); expect(dedans).toEqual([]); await a.partir();
  });
  test('accident solo : une seule annonce, une marque, réparation gratuite', async () => {
    degage(); const a = await Voyageur.arriver(b.port), P = b.serveur.partie, G = flat('garage'), c = b.serveur.etat.convoi(a.voiture().id), { enLigne } = await import('../apps/server/src/lieux.ts'); // droit sur le mur du garage
    P.poserConvoi(c, enLigne({ p: [G.x - 7, G.y + 0.04, G.z], q: [0, Math.SQRT1_2, 0, Math.SQRT1_2] }, P.gabarits(c))); await pause(1500); a.evs = []; const cr = a.me.credits; lancer(a.voiture().id, 9); await jusqua(() => a.evs.some((e) => e.k === 'choc'), 'choc'); await jusqua(() => a.voiture().marks.length, 'marque', 6000);
    expect(a.evs.filter((e) => e.k === 'choc').length).toBe(1); expect(a.voiture().marks[0]!.side).toBe('avant'); await pause(800); await a.faire({ k: 'garder', module: a.voiture().id, mark: a.voiture().marks[0]!.id }); /* pont libre : les convois des partants quittent la halle, et l’on ne répare pas au sol */ for (const o of P.convoisActifs()) if (o[0] !== c[0] && !P.present(o[0]!.e.owner)) P.ranger(o); expect((await a.envoyer({ k: 'reparer', module: a.voiture().id, mark: a.voiture().marks[0]!.id })).why).toMatch(/Avancez .* sur le pont élévateur/); b.surPont(a.voiture().id); await pause(900); expect(a.voiture().marks.length).toBe(1); expect((await a.envoyer({ k: 'reparer', module: a.voiture().id, mark: null })).ok).toBe(false); await a.faire({ k: 'reparer', module: a.voiture().id, mark: a.voiture().marks[0]!.id }); expect(a.voiture().marks.length).toBe(0); expect(a.me.credits).toBe(cr); await a.partir();
  });
  test('un ami renversé tombe une fois, se relève hors des roues, et le mode tranquille l’épargne', async () => {
    const poser = await scene(760), a = await Voyageur.arriver(b.port), c = await Voyageur.arriver(b.port, a.hello.invite); await c.faire({ k: 'descendre' }); poser(a, 0); await pause(1500); const P = b.serveur.partie, s = P.sessions.get(c.id)!, devant = () => { const q = toWorld(P.sim.pose(P.corps(a.voiture().id)!), [0.1, 0.1, 6]); P.mettreAPied(s, [q[0], q[1], q[2]]); s.immun.clear(); s.immunTous = 0; };
    await c.faire({ k: 'reglage', set: { calm: true } }); devant(); lancer(a.voiture().id, 8); await pause(1500); expect(c.evs.some((e) => e.k === 'chute')).toBe(false);
    await c.faire({ k: 'reglage', set: { calm: false } }); poser(a, 0); await pause(1500); devant(); lancer(a.voiture().id, 8); const e = await jusqua(() => c.evs.find((q) => q.k === 'chute'), 'chute'); if (e.k !== 'chute') throw new Error(); expect(e.player).toBe(c.id); expect(Math.hypot(...e.v)).toBeLessThan(13); await jusqua(() => !s.chute, 'redressement', 6000); expect(P.debout(s.walk.p)).toBe(true); await pause(800); expect(c.evs.filter((q) => q.k === 'chute').length).toBe(1); await a.partir(); await c.partir();
  });
  test('liaison coupée en roulant : le convoi ralentit et s’arrête, la place se retrouve', async () => {
    const poser = await scene(900), a = await Voyageur.arriver(b.port); poser(a, 0); await pause(1200); const id = a.voiture().id, P = b.serveur.partie; await a.tenir([0, 1, 0, 0, 0, 0], 3500); const v = P.vitesse(id); expect(v).toBeGreaterThan(3); await a.room.leave(false); await pause(700); expect(P.vitesse(id)).toBeGreaterThan(0.5); await jusqua(() => P.vitesse(id) < 0.3, 'arrêt', 9000);
    const pose = P.sim.pose(P.corps(id)!); await a.entrer(); expect(a.hello.spawn.seat).toEqual({ module: id, seat: 0 }); const q = P.sim.pose(P.corps(id)!); expect(Math.hypot(pose.p[0] - q.p[0], pose.p[2] - q.p[2])).toBeLessThan(0.2); await a.partir();
  });
});

describe('bac', () => {
  test('un joueur seul répare le bac, garde l’excédent, traverse, et le bac survit au redémarrage', async () => {
    const a = await Voyageur.arriver(b.port), S = flat('poste'), quai: Vec3 = [flat('quai').x + 30, flat('quai').y, flat('quai').z + 7]; await jusqua(() => b.serveur.partie.vitesse(a.voiture().id) < 0.5, 'convoi posé'); await a.faire({ k: 'descendre' });
    /** Le quai découvert rapporte 10 crédits : on compte après. */ const quaiVu = (v: Voyageur) => jusqua(() => v.me.journal.some((j) => j.key === 'lieu-quai'), 'quai découvert');
    const prendre = async () => { b.placer(a, [S.x + 2.8, S.y, S.z + 1.2]); const i = await jusqua(() => [...a.items.values()].find((q) => q.def === 'demibatterie' && q.loc.at === 'monde'), 'réserve', 30000); await a.faire({ k: 'prendre', item: i.id }); return i.id; };
    const un = await prendre(); expect((await a.envoyer({ k: 'batterie', item: un })).ok).toBe(false); b.placer(a, quai); await a.faire({ k: 'examiner', what: 'bac' }); await a.faire({ k: 'batterie', item: un }); expect(a.bac.slots[0]!.by).toBe(a.id); expect(a.bac.active).toBe(false);
    await b.redemarrer(); await a.entrer(); expect(a.bac.slots[0]!.by).toBe(a.id); expect(a.bac.active).toBe(false); // la première contribution a survécu
    const deux = await prendre(), P = b.serveur.partie; b.placer(a, quai); await quaiVu(a); const cr = a.me.credits; await a.faire({ k: 'batterie', item: deux }); await jusqua(() => a.bac.active, 'mise en service'); expect(a.me.credits).toBe(cr + 60); expect(a.me.journal.find((j) => j.key === 'bac')!.done).toBe(true);
    const c = await Voyageur.arriver(b.port); await c.faire({ k: 'descendre' }); const trois = P.etat.creerObjet('demibatterie', c.id, { at: 'main', player: c.id }, '#d2b62c', 'Essai'); b.placer(c, quai); await quaiVu(c); const cr2 = c.me.credits, r = await c.envoyer({ k: 'batterie', item: trois.id }); expect(r.ok).toBe(true); expect(c.me.credits).toBe(cr2 + 60); expect(c.me.batteries).toBe(1); // bac déjà réparé : le nouveau venu a sa part, au même salaire
    const plus = P.etat.creerObjet('demibatterie', c.id, { at: 'main', player: c.id }, '#d2b62c', 'Essai'); await c.faire({ k: 'batterie', item: plus.id }); expect(c.me.credits).toBe(cr2 + 120); expect(c.me.journal.find((j) => j.key === 'rechange-bac')!.done).toBe(true);
    for (const v of [c, a]) { const e = P.etat.creerObjet('demibatterie', v.id, { at: 'main', player: v.id }, '#d2b62c', 'Essai'); b.placer(v, quai); const avant = v.me.credits, q = await v.envoyer({ k: 'batterie', item: e.id }); expect(q.why).toMatch(/déjà apporté/); expect(v.me.credits).toBe(avant); expect(P.etat.objets.get(e.id)!.loc.at).toBe('main'); expect(P.bac.peutPrendre(v.id)).toBe(false); P.deplacer(P.etat.objets.get(e.id)!, { at: 'consigne', player: v.id }); } // deux par personne, jamais plus, réparation comprise
    // convoi sur le pont, second joueur à pied à côté
    const cv = P.etat.convoi(a.voiture().id); P.poserConvoi(cv, [[5, 0], [0, 0]].map((_, k) => ({ p: [FERRY.west.x + 5 - k * 5.31, FERRY.deckY + 0.05, FERRY.west.z] as Vec3, q: [0, Math.SQRT1_2, 0, Math.SQRT1_2] as [number, number, number, number] }))); P.mettreAPied(P.sessions.get(c.id)!, [FERRY.west.x - 3, FERRY.deckY + 0.04, FERRY.west.z + 3.2]);
    await pause(1500); P.bac.phase.t0 -= FERRY.dwell * 1000; await jusqua(() => a.ferry.moving, 'départ'); const x0 = P.corps(cv[0]!.e.id)!.body.translation().x, e0 = x0 - P.bac.x, w0 = P.sessions.get(c.id)!.walk.p[0] - P.bac.x; P.bac.phase.t0 -= FERRY_MS * 0.4; await pause(100); // saut d'horloge : tout reste solidaire
    for (let k = 0; k < 5; k++) { await pause(400); expect(Math.abs(P.corps(cv[0]!.e.id)!.body.translation().x - P.bac.x - e0)).toBeLessThan(0.3); expect(Math.abs(P.sessions.get(c.id)!.walk.p[0] - P.bac.x - w0)).toBeLessThan(0.3); } expect(P.corps(cv[0]!.e.id)!.body.translation().x - x0).toBeGreaterThan(20);
    await b.redemarrer(); await a.entrer(); expect(a.bac.active).toBe(true); expect(a.ferry.moving).toBe(false); const p = a.voiture().pose.p; expect(Math.abs(p[0] - FERRY.east.x)).toBeLessThan(14); expect(p[1]).toBeGreaterThan(1.5); await a.partir();
  }, 60000);
});

test('mesure : durée d’un pas avec huit convois de six modules en mouvement', async () => {
  const { Etat } = await import('../apps/server/src/etat.ts'), { Partie } = await import('../apps/server/src/partie.ts'), { alongRoad } = await import('@roader/physics');
  const muet = { genre: 'pglite' as const, lire: async () => [], lot: async () => {}, fermer: async () => {} }, e = new Etat(muet), P = new Partie(e), kinds = ['utilitaire', 'plateau', 'cuisine', 'atelier', 'caravane', 'terrasse'] as const;
  for (let k = 0; k < 8; k++) {
    const { fiche } = e.creerJoueur(); fiche.dote = true; const poses = alongRoad(ROADS[0]!, 700 + k * 60, 1, kinds.map((q) => layoutOf(defaultSpec(q)))), mods = kinds.map((q, i) => P.creerModule(q, fiche.id, q, poses[i]!, {})); mods.forEach((m, i) => { if (i) m.e.tow = mods[i - 1]!.e.id; });
    const s = P.entrer(fiche, { envoyer: () => {}, fermer: () => {} }); s.siege = { module: mods[0]!.e.id, seat: 0 }; let n = 1; for (const m of mods) P.sim.freeze(P.corps(m.e.id)!, false); (s as unknown as { nourrir: () => void }).nourrir = () => P.recevoir(s, { s: n++, c: [[0, 0.7, 0, 0, 0, 0]] });
  }
  const d: number[] = []; for (let i = 0; i < 600; i++) { for (const s of P.sessions.values()) (s as unknown as { nourrir: () => void }).nourrir(); const t = performance.now(); P.pas(); d.push(performance.now() - t); } d.sort((x, y) => x - y);
  const m = { modules: P.sim.mods.size, moyenne: +(d.reduce((x, y) => x + y) / d.length).toFixed(2), p95: +d[570]!.toFixed(2), max: +d[599]!.toFixed(2), bouge: P.vitesse([...P.sim.mods.keys()][0]!) }; console.log('8 convois :', m); expect(m.modules).toBe(48); expect(m.bouge).toBeGreaterThan(1); expect(m.moyenne).toBeLessThan(16.6);
});
