/** Tentatives de mise en défaut par de vrais clients réseau. Chaque essai correspond à un défaut trouvé ou à une triche plausible. */
import { GRACE_PRET, veillerPrets } from '../apps/server/src/prets.ts';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { layoutOf, powerOf, type Vec3 } from '@roader/content';
import { alongRoad, yawOf } from '@roader/physics';
import { FERRY, flat, ROADS } from '@roader/world';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc; beforeAll(async () => { b = await banc(2574); }); afterAll(() => b.fermer());
const D = flat('depart'), P = () => b.serveur.partie, E = () => b.serveur.etat;
const poserSur = (v: Voyageur, s: number, dir: 1 | -1 = 1, cote = 0) => { const c = E().convoi(v.voiture().id); P().poserConvoi(c, alongRoad(ROADS[0]!, s, dir, c.map((m) => layoutOf(m.e.spec)), cote)); return c; };
const liberer = () => { for (const s of P().sessions.values()) if (!s.liaison) s.depart = -1e9; };
/** Bac en service, à quai à l'ouest, tout juste accosté. */
const bacEnMarche = () => { const e = E(); if (!e.bac.active) { e.bac.active = true; e.bac.since = P().t; } P().bac.phase.moving = false; P().bac.phase.from = 'ouest'; P().bac.phase.t0 = P().t; };

describe('biens prêtés et perdus', () => {
  test('objet emprunté en main pendant un arrêt du serveur : son propriétaire le retrouve même si l’emprunteur ne revient jamais', async () => {
    const a = await Voyageur.arriver(b.port), c = await Voyageur.arriver(b.port, a.hello.invite); await jusqua(() => a.me.friends.includes(c.id), 'amitié'); await c.faire({ k: 'descendre' });
    const t = a.objet('tasse', a.id)!, m = a.caravane(); b.aBord(c, m.id, [0, 0.52, 0.4]); await c.faire({ k: 'prendre', item: t.id }); expect(E().objets.get(t.id)!.loc).toEqual({ at: 'main', player: c.id });
    await b.redemarrer(); await a.entrer(); const i = E().objets.get(t.id)!; expect(i.owner).toBe(a.id); veillerPrets(P()); expect(i.loc, 'cinq minutes pour revenir').toEqual({ at: 'main', player: c.id }); expect(a.items.has(t.id), 'visible de son propriétaire').toBe(true);
    P().ouvert = P().t - GRACE_PRET - 1000; veillerPrets(P()); expect(i.owner).toBe(a.id); expect(i.loc.at, 'jamais revenu : il est rentré').not.toBe('main'); expect(i.emprunt).toBeUndefined(); await pause(200); expect(a.items.get(t.id)?.loc.at, 'toujours visible').toBe(i.loc.at); await a.partir();
  });
  test('rien ne se pose sur le pont du bac : l’objet resterait suspendu au-dessus du lac', async () => {
    const a = await Voyageur.arriver(b.port), i = E().creerObjet('chaise', a.id, { at: 'main', player: a.id }, '#8f2d2d', 'Essai'); await a.faire({ k: 'descendre' }); bacEnMarche(); const p: Vec3 = [FERRY.west.x, FERRY.deckY, FERRY.west.z]; P().mettreAPied(P().sessions.get(a.id)!, [p[0], p[1] + 0.04, p[2]]);
    const r = await a.envoyer({ k: 'poser', item: i.id, module: null, p: [p[0] + 1, p[1], p[2]], yaw: 0, on: null }); expect(r.ok).toBe(false); expect(r.why).toMatch(/bac/); expect(E().objets.get(i.id)!.loc.at).toBe('main'); await a.partir();
  });
  test('un meuble déplacé dehors par un ami : le propriétaire le récupère à distance', async () => {
    const a = await Voyageur.arriver(b.port), c = await Voyageur.arriver(b.port, a.hello.invite), i = E().creerObjet('chaise', a.id, { at: 'monde', p: [D.x - 14, D.y + 0.02, D.z + 10], yaw: 0 }, '#8f2d2d', 'Essai'); await c.faire({ k: 'descendre' }); b.placer(c, [D.x - 13, D.y, D.z + 10]); await c.faire({ k: 'prendre', item: i.id });
    b.placer(c, [D.x + 10, D.y, D.z - 5]); const p = P().posMonde(P().sessions.get(c.id)!); await c.faire({ k: 'poser', item: i.id, module: null, p: [p[0] + 0.9, p[1], p[2]], yaw: 0, on: null }); await a.faire({ k: 'consigne', item: i.id }); expect(E().objets.get(i.id)!.loc).toEqual({ at: 'consigne', player: a.id }); await a.partir(); await c.partir();
  });
});

describe('sur le bac', () => {
  test('pendant la traversée : descendre, se rasseoir au volant, ouvrir sa caravane', async () => {
    liberer(); const a = await Voyageur.arriver(b.port), cv = E().convoi(a.voiture().id); bacEnMarche();
    P().poserConvoi(cv, cv.map((_, k) => ({ p: [FERRY.west.x + 5 - k * 5.31, FERRY.deckY + 0.05, FERRY.west.z] as Vec3, q: [0, Math.SQRT1_2, 0, Math.SQRT1_2] as [number, number, number, number] }))); await pause(1500);
    P().bac.phase.t0 -= FERRY.dwell * 1000; await jusqua(() => a.ferry.moving, 'départ'); P().bac.phase.t0 -= 20_000; await jusqua(() => P().bac.enTraversee(cv[0]!.e.id), 'à bord'); await pause(300);
    const u = cv[0]!.e, r = cv[1]!.e; await a.faire({ k: 'descendre' }); expect(P().bac.sur(P().posMonde(P().sessions.get(a.id)!)), 'descendu sur le pont').toBe(true);
    await a.faire({ k: 'assoir', module: u.id, seat: 0 }); await a.faire({ k: 'descendre' }); b.pres(a, r.id, [1.6, 0, layoutOf(r.spec).door!.at]); await a.faire({ k: 'entrer', module: r.id }); expect((await a.envoyer({ k: 'deteler', rear: r.id })).ok, 'pas de dételage en pleine traversée').toBe(false); await a.partir();
  });
});

describe('triches et maladresses', () => {
  test('recul de l’horloge du système : les actions passent toujours', async () => {
    const a = await Voyageur.arriver(b.port), t = P().t; E().epoque += 3_600_000; await pause(400); expect((await a.envoyer({ k: 'descendre' })).ok).toBe(true); expect(P().t, 'l’horloge du monde ne recule pas').toBeGreaterThanOrEqual(t); await a.partir();
  });
  test('cent actions d’un coup : refus expliqués, aucun effet en double, la partie continue', async () => {
    const a = await Voyageur.arriver(b.port); b.serveur.etat.solde(b.fiche(a), 500 - b.fiche(a).credits, 0, { genre: 'essai' }); const r = await Promise.all(Array.from({ length: 100 }, () => a.envoyer({ k: 'construire', kind: 'plateau', name: 'P', color: '#2f5f73' }))), ok = r.filter((q) => q.ok).length;
    expect(a.me.credits).toBe(500 - 40 * ok + 0); expect(ok).toBeLessThanOrEqual(7); expect(E().possede(a.id).length).toBe(2 + ok); for (const q of r) if (!q.ok) expect(q.why).toBeTruthy(); await pause(400); expect((await a.envoyer({ k: 'emote', emote: 'salut' })).ok).toBe(true); await a.partir();
  });
  test('commandes de marche truquées : jamais plus vite que la course', async () => {
    liberer(); const a = await Voyageur.arriver(b.port); await a.faire({ k: 'descendre' }); const s = P().sessions.get(a.id)!; b.placer(a, [D.x - 14, D.y, D.z + 6]); const p = [...s.walk.p], t = P().t; let n = 5000; for (let k = 0; k < 40; k++) { a.room.send('input', { s: n, c: Array.from({ length: 12 }, () => [1, 1, 1, 0, 3.1, 0]) }); n += 12; await pause(25); }
    const d = Math.hypot(s.walk.p[0] - p[0]!, s.walk.p[2] - p[2]!), sec = (P().t - t) / 1000; expect(d / sec).toBeLessThan(11); await a.partir();
  });
  test('un placard derrière la baie : refusé avec le nom du meuble, et la même baie passe une fois le placard ôté', async () => {
    liberer(); const a = await Voyageur.arriver(b.port), c = a.caravane(); b.surPont(c.id); await pause(1500); b.aBord(a, c.id, [0, 0.52, 0]);
    const i = layoutOf(c.spec).inside!, pl = E().creerObjet('placard', a.id, { at: 'main', player: a.id }, '#b98a56', 'Essai'); await a.faire({ k: 'poser', item: pl.id, module: c.id, p: [i.x0 + 0.212, 0.52, -1.1], yaw: Math.PI / 2, on: null });
    const spec = { ...c.spec, openings: [...c.spec.openings, { id: 'neuve', side: 'gauche' as const, z: -1.1, y: 1.65, w: 0.5, h: 0.5 }] }, r = await a.envoyer({ k: 'plan', module: c.id, rev: a.caravane().rev, spec }); expect(r.ok).toBe(false); expect(r.why).toMatch(/Placard/);
    await a.faire({ k: 'consigne', item: pl.id }); const vieux = a.caravane().rev; await a.faire({ k: 'plan', module: c.id, rev: vieux, spec }); expect((await a.envoyer({ k: 'plan', module: c.id, rev: vieux, spec: c.spec })).why).toMatch(/changé/); await a.partir();
  });
});

describe('route', () => {
  test('moteur restauré : la puissance change vraiment, mesurée au volant', async () => {
    liberer(); const a = await Voyageur.arriver(b.port), id = a.voiture().id; const essai = async () => { poserSur(a, 700); await pause(1500); const d = P().sim.pose(P().corps(id)!).p; await a.tenir([0, 1, 0, 0, 0, 0], 4000); const f = P().sim.pose(P().corps(id)!).p; await a.tenir([8, 0, 0, 1, 0, 0], 2500); return Math.hypot(f[0] - d[0], f[2] - d[2]); };
    const avant = await essai(), p0 = powerOf(a.voiture().parts); b.fiche(a).mat = 60; b.fiche(a).credits = 500; b.surPont(id); await pause(1200); for (let k = 0; k < 6 && a.voiture().parts.moteur!.cond < 0.995; k++) await a.faire({ k: 'restaurer', module: id, slot: 'moteur' }); expect(a.voiture().parts.moteur!.cond).toBe(1); expect(powerOf(a.voiture().parts)).toBeGreaterThan(p0); const apres = await essai(); expect(apres / avant).toBeGreaterThan(1.1); await a.partir();
  });
  test('choc frontal conduit par deux vrais clients : aucune marque, aucun bien touché', async () => {
    liberer(); const a = await Voyageur.arriver(b.port), c = await Voyageur.arriver(b.port); poserSur(a, 640); poserSur(c, 690, -1); await pause(1500); const etat = (v: Voyageur) => JSON.stringify([v.voiture().parts, v.caravane().parts, v.voiture().marks, v.caravane().marks]), sa = etat(a), sc = etat(c);
    await Promise.all([a.tenir([0, 1, 0, 0, 0, 0], 6000), c.tenir([0, 1, 0, 0, 0, 0], 6000)]); expect(a.evs.some((e) => e.k === 'choc')).toBe(true); await pause(1800); expect(etat(a)).toBe(sa); expect(etat(c)).toBe(sc);
    for (const e of a.evs) if (e.k === 'choc') expect(e.kept).toBe(false); expect(E().convoi(a.voiture().id).length).toBe(2); await a.partir(); await c.partir();
  });
  test('l’ami qui conduit mon fourgon dans un mur n’y laisse aucune marque', async () => {
    liberer(); const a = await Voyageur.arriver(b.port), c = await Voyageur.arriver(b.port, a.hello.invite), G = flat('garage'), cv = E().convoi(a.voiture().id), { enLigne } = await import('../apps/server/src/lieux.ts'), id = a.voiture().id; await jusqua(() => a.me.friends.includes(c.id), 'amitié'); await a.faire({ k: 'descendre' }); await c.faire({ k: 'descendre' });
    P().poserConvoi(cv, enLigne({ p: [G.x - 7, G.y + 0.04, G.z], q: [0, Math.SQRT1_2, 0, Math.SQRT1_2] }, P().gabarits(cv))); await pause(1500); b.pres(c, id, [-1.6, 0, 0]); await c.faire({ k: 'assoir', module: id, seat: 0 }); const marques = () => cv.map((m) => m.e.marks.length), av = marques(); c.evs = []; for (const m of cv) { P().sim.freeze(P().corps(m.e.id)!, false); const b2 = P().corps(m.e.id)!.body; b2.setLinvel({ x: 9, y: 0, z: 0 }, true); }
    await jusqua(() => c.evs.some((e) => e.k === 'choc'), 'choc'); await pause(1800); expect(marques()).toEqual(av); await a.partir(); await c.partir();
  });
  test('un convoi de cinq remorques se construit, s’attelle, se prête et se dételle par le réseau', async () => {
    liberer(); const a = await Voyageur.arriver(b.port), c = await Voyageur.arriver(b.port, a.hello.invite); b.fiche(a).credits = 1000; const kinds = ['plateau', 'cuisine', 'atelier', 'terrasse'] as const, ids: string[] = [a.caravane().id];
    for (const kind of kinds) { const r = await a.faire({ k: 'construire', kind, name: kind, color: '#2f5f73' }); ids.push(r.data as string); }
    await a.faire({ k: 'descendre' }); await pause(1200); let queue = ids[0]!;
    for (const id of ids.slice(1)) { const { behind } = await import('@roader/physics'), av = P().corps(queue)!, r = P().corps(id)!, pose = behind(P().sim.pose(av), av.lay, r.lay), y = yawOf(pose.q); P().sim.freeze(r, false); P().sim.setPose(r, { p: [pose.p[0] - Math.sin(y) * 0.8, pose.p[1], pose.p[2] - Math.cos(y) * 0.8], q: pose.q }); const h = P().sim.pose(av).p, l = av.spec.len / 2 + 0.5; P().mettreAPied(P().sessions.get(a.id)!, [h[0] - Math.sin(y) * l + Math.cos(y) * 1.4, h[1] + 0.1, h[2] - Math.cos(y) * l - Math.sin(y) * 1.4]); await a.faire({ k: 'atteler', front: queue, rear: id }); queue = id; }
    expect(E().convoi(a.voiture().id).length).toBe(6); poserSur(a, 1400); await pause(1200); b.pres(a, a.voiture().id, [-1.6, 0, 0]); await a.faire({ k: 'assoir', module: a.voiture().id, seat: 0 }); const p = P().sim.pose(P().corps(a.voiture().id)!).p; await a.tenir([0, 1, 0, 0, 0, 0], 4000); const q = P().sim.pose(P().corps(a.voiture().id)!).p; expect(Math.hypot(p[0] - q[0], p[2] - q[2])).toBeGreaterThan(5); await a.tenir([8, 0, 0, 1, 0, 0], 2500);
    const l = ids[2]!; await a.faire({ k: 'acces', module: l, access: 'amis' }); await c.faire({ k: 'descendre' }); b.pres(c, l, [1.7, 0, 1]); await c.faire({ k: 'deteler', rear: l }); expect(E().convoi(a.voiture().id).length).toBe(3); expect(E().convoi(l).length).toBe(3); expect(E().modules.get(l)!.e.owner).toBe(a.id); const f = P().sim.pose(P().corps(l)!).p; await pause(2500); const g = P().sim.pose(P().corps(l)!).p; expect(Math.hypot(f[0] - g[0], f[2] - g[2]), 'la remorque libre ne dévale pas').toBeLessThan(0.6); await a.partir(); await c.partir();
  });
});
