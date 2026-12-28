/** Serveur qui prend du retard : la voiture du conducteur ne doit jamais être tirée en arrière. Vraie partie, vraie prédiction, temps virtuel. */
import { beforeAll, describe, expect, test } from 'vitest';
import { defaultSpec, layoutOf, type ModuleKind, type Vec3 } from '@roader/content';
import type { Cmd, Hello, Snap } from '@roader/protocol';
import { alongRoad, initPhysics, rot, wrap, yawOf } from '@roader/physics';
import { ROADS } from '@roader/world';
import { Etat } from '../apps/server/src/etat.ts';
import { Partie, type Liaison } from '../apps/server/src/partie.ts';
import { Local } from '../apps/client/src/game/local.ts';
import { Allure, compareConvoy, type Body } from '../apps/client/src/game/sync.ts';
beforeAll(() => initPhysics());

/** `cout` : durée d'un pas du serveur, en ms, à l'instant t. Mêmes règles que la salle : un minuteur, cinq pas de rattrapage au plus. */
function rouler(kinds: ModuleKind[], sec: number, cout: (t: number) => number, rtt = 80, /** images figées, en ms : début et durée */ fige: [number, number] = [-1, 0]) {
  let t = 0, g = 7; const alea = () => (g = (g * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff, e = new Etat({ genre: 'pglite', lire: async () => [], lot: async () => {}, fermer: async () => {} } as never), P = new Partie(e), t0 = P.t; P.reel = () => t0 + t;
  const r = ROADS[0]!, { fiche } = e.creerJoueur(); fiche.dote = true; const poses = alongRoad(r, 500, 1, kinds.map((k) => layoutOf(defaultSpec(k)))), M = kinds.map((k, i) => P.creerModule(k, fiche.id, k, poses[i]!, {})), id = M[0]!.e.id, p0 = poses[0]!.p; M.forEach((m, i) => { if (i) m.e.tow = M[i - 1]!.e.id; });
  const fil = () => { const l: { a: number; f: () => void }[] = []; let d = 0; return { dire(f: () => void, de = t) { d = Math.max(d, de + rtt / 2 + alea() * 20); l.push({ a: d, f }); }, livrer() { while (l.length && l[0]!.a <= t) l.shift()!.f(); } }; }, monte = fil(), descend = fil();
  const L = new Local(), corps = new Map<string, { t: number; b: Body }>(); let pret = false, sortis: (() => void)[] = [], heure = 0, sautHeure = 0; const auth = (k: string, u?: number) => { const m = corps.get(k); return !m || u !== undefined && m.t !== u ? null : m.b; };
  const li: Liaison = { fermer: () => {}, envoyer: (k, m0) => { const m = structuredClone(m0) as never; sortis.push(() => {
    if (k === 'hello') { const h = m as Hello; for (const i of h.items) { L.items.set(i.id, i); L.sim.objet(i.id, i); } for (const w of h.modules) { L.setModule(w); L.load(w.id); } L.sim.focus([[p0[0], p0[2]]], 220, 99); pret = true; }
    if (k === 'mod' && pret) { const w = m as Hello['modules'][number]; if ((L.ents.get(w.id)?.rev ?? -1) <= w.rev) { L.setModule(w); L.load(w.id); } }
    if (k === 'snap' && pret) { const s = m as Snap; if (heure && t > 1000) sautHeure = Math.max(sautHeure, s.t - heure); heure = s.t; for (const w of s.mods) corps.set(w[0], { t: s.t, b: { p: [w[1], w[2], w[3]], q: [w[4], w[5], w[6], w[7]], v: [w[8], w[9], w[10]], w: [w[11], w[12], w[13]] } }); const ids = L.chain(id); if (ids.every((i) => corps.has(i))) L.predict(ids, (i) => auth(i)); L.hist.seq = Math.max(L.hist.seq, s.ack); { const c = L.resets, h = performance.now(); L.correct(s, (i) => auth(i, s.t), new Map(), () => 0, () => {}); if (L.resets > c) rejeu = Math.max(rejeu, performance.now() - h); attente = Math.max(attente, L.hist.length); } if (t > 3000) ecart = Math.max(ecart, L.lastError); }
  }); } };
  const S = P.entrer(fiche, li); S.siege = { module: id, seat: 0 }; S.walk.aboard = null; for (const m of M) P.sim.freeze(P.corps(m.e.id)!, false);
  let dort = 0, rejeu = 0, attente = 0, ici = 240, lot: Cmd[] = [], acc = 0, avant: Vec3 | null = null, reculs = 0, pire = 0, ecart = 0, dist = 0, libre = 0, minut = 16, dern = 0, du = 0, img = 0; const N = r.samples.length, DT = 1 / 60;
  const image = () => {
    if (!pret) return; acc = Math.min(acc + ((L as { allure?: Allure }).allure?.pas(DT) ?? DT), 0.1);
    while (acc >= DT - 1e-9) { acc -= DT; let c: Cmd = [0, 0, 0, 0, 0, 0]; const m = L.sim.mods.get(id)!; if (L.convoy.length) { const p = L.sim.pose(m), v = L.sim.speed(m); let b = 1e9; for (let i = Math.max(0, ici - 8); i < Math.min(N, ici + 30); i++) { const s = r.samples[i]!, d = Math.hypot(s.x - p.p[0], s.z - p.p[2]); if (d < b) { b = d; ici = i; } } const w = r.samples[Math.min(N - 1, ici + 5 + Math.round(v * 0.45))]!, k = r.half * 0.5, a = wrap(Math.atan2(w.x + w.tz * k - p.p[0], w.z - w.tx * k - p.p[2]) - yawOf(p.q)); c = [0, Math.max(0, Math.min(1, (15 - v) * 0.5)), Math.max(-1, Math.min(1, a * 1.7)), 0, 0, 0].map((x) => Math.round(x * 1e4) / 1e4) as Cmd; } const n = L.step(c, new Map(), () => {}); lot.push(c); if (lot.length === 3) { const k = lot; lot = []; monte.dire(() => P.recevoir(S, { s: n - 2, c: k })); } }
    L.tick(DT); const v = L.convoy.length ? L.view(id, Math.max(0, acc / DT)) : null; if (!v) return; L.sim.focus([[v.p[0], v.p[2]]], 150, 2); if (avant && t > 3000) { const f = rot(v.q, [0, 0, 1]), d = (v.p[0] - avant[0]) * f[0] + (v.p[1] - avant[1]) * f[1] + (v.p[2] - avant[2]) * f[2]; dist += d; if (d < -0.002) { reculs++; pire = Math.max(pire, -d); } } avant = [...v.p];
  };
  for (t = 0; t < sec * 1000; t++) {
    if (t >= libre) monte.livrer(); if (t >= minut && t >= libre) { du += t - dern; dern = t; let n = 0, c = 0; while (du >= 1000 / 60 && n < 5) { du -= 1000 / 60; n++; P.pas(); c += cout(t); } if (n === 5) du = 0; libre = t + Math.round(c); minut = Math.max(t + 16, libre); const l = sortis; sortis = []; for (const f of l) descend.dire(f, libre); }
    if (t >= img * 1000 / 60) { img++; if (t >= fige[0] && t < fige[0] + fige[1]) { dort++; continue; } if (dort > 5 && L.convoy.length) { L.rattraper(dort - 5, lot.length); acc = 5 / 60; image(); } else if (!dort) { descend.livrer(); image(); } dort = 0; }
  }
  return { rejeu: +rejeu.toFixed(1), attente, reculs, pire: +pire.toFixed(3), recalages: L.resets, ecart: +ecart.toFixed(3), dist: Math.round(dist), sautHeure: Math.round(sautHeure) };
}
describe('serveur en retard', () => {
  test.each([['voiture seule', ['utilitaire']], ['avec caravane', ['utilitaire', 'caravane']]] as [string, ModuleKind[]][])('pas toujours trop longs, %s : la voiture ne recule jamais', (n, k) => {
    const r = rouler(k, 25, (t) => 19 + (t * 7) % 5); console.log(`trop lent, ${n} :`, r); expect(r.dist).toBeGreaterThan(150); expect(r.reculs).toBe(0); expect(r.ecart).toBeLessThan(0.6); expect(r.sautHeure).toBeLessThan(180);
  });
  test.each([200, 350])('avec caravane et %i ms de délai aussi : l’attelage ne rebondit pas', (rtt) => { const r = rouler(['utilitaire', 'caravane'], 25, (t) => 19 + (t * 7) % 5, rtt); console.log(rtt, 'ms :', r); expect(r.dist).toBeGreaterThan(150); expect(r.reculs).toBe(0); expect(r.recalages).toBe(0); expect(r.ecart).toBeLessThan(0.3); });
  test('image figée d’une demi-seconde : rattrapée sans recalage', () => { const r = rouler(['utilitaire', 'caravane'], 14, () => 1, 80, [8000, 500]); console.log('figée :', r); expect(r.recalages).toBe(0); expect(r.ecart).toBeLessThan(1.2); });
  test('blocages de 300 ms : ni recul, ni commandes jetées', () => {
    let der = 0; const r = rouler(['utilitaire'], 25, (t) => t - der > 5000 ? (der = t, 300) : 1); console.log('blocages :', r); expect(r.dist).toBeGreaterThan(200); expect(r.reculs).toBe(0); expect(r.recalages).toBe(0);
  });
  test('serveur à l’heure : rien ne change', () => { const r = rouler(['utilitaire', 'caravane'], 15, () => 1); console.log('à l’heure :', r); expect(r.reculs + r.recalages).toBe(0); expect(r.ecart).toBeLessThan(0.02); });
  test('à l’arrêt, un écart de hauteur se corrige ; en roulant, les ressorts s’en chargent', () => {
    const c = (y: number, v: number): Body => ({ p: [0, y, 0], q: [0, 0, 0, 1], v: [0, 0, v], w: [0, 0, 0] }), dy = (v: number) => { const r = compareConvoy(new Map([['a', c(0.15, v)]]), new Map([['a', c(0, v)]])); return r.kind === 'doux' ? r.fixes.get('a')!.dp[1] : NaN; };
    expect(dy(0)).toBeLessThan(-0.02); expect(dy(10)).toBeCloseTo(0, 9);
  });
  test('l’allure ne baisse que si la file reste longue', () => {
    const a = new Allure(); for (let i = 0; i < 60; i++) { a.recevoir(i % 4 ? 3 : 14); a.pas(0.05); } expect(a.v).toBe(1); // paquets groupés
    for (let i = 0; i < 60; i++) { a.recevoir(13); a.pas(0.05); } expect(a.v).toBeCloseTo(0.75, 2); for (let i = 0; i < 60; i++) { a.recevoir(200); a.pas(0.05); } expect(a.v).toBeGreaterThanOrEqual(0.5);
    for (let i = 0; i < 60; i++) { a.recevoir(undefined); a.pas(0.05); } expect(a.v).toBe(1);
  });
});
