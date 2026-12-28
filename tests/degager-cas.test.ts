/** « Me dégager », les cas tordus : du monde sur la route, ouvrages, pentes, appuis répétés, grand convoi, pleine nature. */
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { newParts, type Vec3 } from '@roader/content';
import { rot, yawOf, yawQuat } from '@roader/physics';
import { actif, FLATS, ground, nearestRoad, niveauEau, surfaceY, type Road } from '@roader/world';
import { chevauche, emprise, murs } from '../apps/server/src/lieux.ts';
import type { Module } from '../apps/server/src/etat.ts';
import { banc, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc; beforeAll(async () => { b = await banc(2633); }, 60_000); afterAll(() => b.fermer());
const G = () => FLATS.find((f) => f.id === 'garage')!, P = () => b.serveur.partie, S = (v: Voyageur) => P().sessions.get(v.id)!, pose = (m: Module) => P().sim.pose(P().corps(m.e.id)!), plat = (a: Vec3, c: Vec3) => Math.hypot(a[0] - c[0], a[2] - c[2]);
async function volant() { const v = await Voyageur.arriver(b.port), u = v.voiture(); await pause(500); if (!S(v).siege) { b.pres(v, u.id, [-1.7, 0, 0]); await v.faire({ k: 'assoir', module: u.id, seat: 0 }); } return { v, c: b.serveur.etat.convoi(u.id) }; }
/** Convoi posé de travers, en l'air au besoin. */
const jeter = (c: Module[], x: number, y: number, z: number, cap = 0.7) => { P().chargerSol([x, y, z]); P().poserConvoi(c, c.map((_, i) => ({ p: [x - Math.sin(cap) * i * 5.6, y, z - Math.cos(cap) * i * 5.6] as Vec3, q: yawQuat(cap) }))); };
const presser = (v: Voyageur) => { S(v).dernierDegagement = -1e9; return v.envoyer({ k: 'degager' }); };
/** La plus longue route des environs du garage. */
const route = () => { let l = nearestRoad(G().x, G().z, 64)!.road; for (let a = 0; a < 200; a++) { const n = nearestRoad(G().x + Math.cos(a * 2.399) * a * 5, G().z + Math.sin(a * 2.399) * a * 5, 64); if (n && n.road.length > l.length) l = n.road; } expect(l.length).toBeGreaterThan(500); return l; };
const bord = (r: Road, s: number, d = 3) => { const q = r.samples[Math.round(s / 2)]!, h = r.half + d; return [q.x + q.tz * h, q.z - q.tx * h] as const; };
/** Bien posé : sur une chaussée, au sec, à l'air libre, droit, hors des murs. */
function fautes(c: Module[]): string[] {
  const o: string[] = []; for (const m of c) { const q = pose(m), n = nearestRoad(q.p[0], q.p[2], 30), e = niveauEau(q.p[0], q.p[2]); if (!n || n.dist > n.road.half) o.push('hors chaussée'); else { if (n.sample.tunnel) o.push('dans un tunnel'); if (Math.abs(n.sample.y - q.p[1]) > 1.6) o.push(`à ${(q.p[1] - n.sample.y).toFixed(1)} m de la route`); } if (e !== null && e > q.p[1]) o.push('dans l’eau'); if (rot(q.q, [0, 1, 0])[1] < 0.9) o.push('couché'); const k = emprise(q, m.e.spec, -0.1); if (murs(k.x, k.z, 8, q.p[1]).some((w) => chevauche(k, w))) o.push('dans un mur'); } return o;
}

test('jamais sur quelqu’un ni juste devant : arrêté, à pied, ou lancé à 90 km/h', async () => {
  const A = await volant(), B = await volant(), pieton = await Voyageur.arriver(b.port), r = route(), vus: string[] = []; await pieton.faire({ k: 'descendre' }).catch(() => null); let essais = 0, attentes = 0;
  for (const s of [0.25, 0.5, 0.75].map((k) => r.length * k)) {
    const [x, z] = bord(r, s), y = surfaceY(x, z) + 0.6, loin = () => jeter(B.c, G().x, G().y + 0.6, G().z); loin(); jeter(A.c, x, y, z); if (!(await presser(A.v)).ok) continue; const place = A.c.map(pose), t = place[0]!, cap = yawOf(t.q); essais++;
    // arrêté pile à la place choisie, puis nez contre elle
    for (const recul of [0, 14]) { jeter(A.c, x, y, z); P().poserConvoi(B.c, place.map((q) => ({ p: [q.p[0] - Math.sin(cap) * recul, q.p[1] + 0.05, q.p[2] - Math.cos(cap) * recul] as Vec3, q: q.q }))); const m = await presser(A.v); if (!m.ok) { attentes++; expect(m.why).toMatch(/réessayez/); continue; }
      const E = A.c.map((k) => emprise(pose(k), k.e.spec)), F = B.c.map((k) => emprise(pose(k), k.e.spec)); if (E.some((e) => F.some((f) => chevauche(e, f)))) vus.push(`${Math.round(s)} posé dessus`); const f = F[0]!, nez = { ...f, x: f.x + Math.sin(f.yaw) * (f.hz + 4), z: f.z + Math.cos(f.yaw) * (f.hz + 4), hz: 4 }; if (E.some((e) => chevauche(e, nez))) vus.push(`${Math.round(s)} posé devant le nez`); }
    // à pied au même endroit
    loin(); jeter(A.c, x, y, z); b.placer(pieton, [t.p[0], t.p[1], t.p[2]]); { const m = await presser(A.v), w = P().posMonde(S(pieton)); if (m.ok && A.c.some((k) => chevauche(emprise(pose(k), k.e.spec), { x: w[0], z: w[2], hx: 0.3, hz: 0.3, yaw: 0 }))) vus.push(`${Math.round(s)} posé sur un piéton`); } b.placer(pieton, [G().x, G().y, G().z]);
    // lancé vers la place, dans les deux sens
    for (const d of [1, -1]) { const k = Math.round((s + d * -70) / 2), q = r.samples[k]!; jeter(A.c, x, y, z); const yaw = Math.atan2(q.tx * d, q.tz * d); P().poserConvoi(B.c, B.c.map((_, i) => ({ p: [q.x - q.tx * d * i * 5.3 , q.y + 0.1, q.z - q.tz * d * i * 5.3] as Vec3, q: yawQuat(yaw) }))); for (const m of B.c) P().corps(m.e.id)!.body.setLinvel({ x: q.tx * d * 25, y: 0, z: q.tz * d * 25 }, true);
      const m = await presser(A.v); if (!m.ok) { attentes++; continue; } const w = nearestRoad(pose(A.c[0]!).p[0], pose(A.c[0]!).p[2], 30)!, f = pose(B.c[0]!).p; if (w.road.id === r.id) { const devant = (w.sample.s - k * 2) * d; if (devant > -4 && devant < 100) vus.push(`${Math.round(s)} posé ${Math.round(devant)} m devant un véhicule lancé`); } else if (plat(pose(A.c[0]!).p, f) < 25) vus.push(`${Math.round(s)} trop près`); }
  }
  console.log(`${essais} endroits, ${attentes} fois prié d’attendre`, vus); expect(essais).toBeGreaterThanOrEqual(2); expect(vus).toEqual([]); await A.v.partir(); await B.v.partir(); await pieton.partir();
}, 120_000);

test('pont, tunnel, virage serré, falaise, eau, toit : une place sûre, et on y reste', async () => {
  const { v, c } = await volant(), lieux: [string, number, number, number][] = [], vues = new Map<string, number>(), deja = new Set<string>();
  const noter = (nom: string, x: number, y: number, z: number) => { const n = vues.get(nom) ?? 0; if (n < 3) { vues.set(nom, n + 1); lieux.push([nom, x, y, z]); } };
  for (let a = 0; a < 2400; a++) { const r = 60 + a * 2, x = G().x + Math.cos(a * 2.399) * r, z = G().z + Math.sin(a * 2.399) * r, n = (a % 40 || P().chargerSol([x, 0, z]), nearestRoad(x, z, 64)), e = niveauEau(x, z); if (e !== null && e > surfaceY(x, z) + 0.8) noter('eau', x, e + 0.5, z); const k = n && murs(x, z, 3, surfaceY(x, z))[0]; if (k && k.hx > 3 && k.hz > 3) noter('toit', k.x, surfaceY(k.x, k.z) + 9, k.z);
    if (!n || deja.has(n.road.id)) continue; deja.add(n.road.id); const l = n.road.samples;
    for (let i = 20; i < l.length - 20; i += 5) { const q = l[i]!, w = l[Math.min(l.length - 1, i + 16)]!; if (q.tunnel) noter('tunnel', q.x, q.y + 0.6, q.z); if (!q.tunnel && q.y > ground(q.x, q.z).y + 3) noter('pont', q.x, q.y + 0.6, q.z); if (q.tx * w.tx + q.tz * w.tz < 0.5) noter('virage serré', q.x, q.y + 0.6, q.z); for (const g of [1, -1]) { const h = n.road.half + 6, X = q.x + q.tz * h * g, Z = q.z - q.tx * h * g; if (surfaceY(X, Z) < q.y - 5) noter('falaise', X, surfaceY(X, Z) + 0.6, Z); } } }
  // ponts et virages serrés : lus dans le plan des cantons voisins, de plus en plus loin
  const M = actif!, c0 = M.gen.cantonEn(G().x + M.ox, G().z + M.oz); for (let k = 0; k <= 5; k++) for (let i = -k; i <= k; i++) for (let j = -k; j <= k; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== k || (vues.get('pont') ?? 0) > 2 && (vues.get('virage serré') ?? 0) > 2) continue; for (const r of M.gen.canton(c0.i + i, c0.j + j).routes) for (let n = 20, l = r.samples; n < l.length - 36; n += 5) { const q = l[n]!, w = l[n + 16]!, nom = q.pont ? 'pont' : !q.tunnel && q.tx * w.tx + q.tz * w.tz < 0.5 ? 'virage serré' : null; if (nom) { noter(nom, q.x - M.ox, q.y + 0.6, q.z - M.oz); break; } } }
  const o: string[] = []; let pire = 0; for (const [nom, x, y, z] of lieux) { jeter(c, x, y, z); const t = performance.now(), m = await presser(v); const ms = performance.now() - t; pire = Math.max(pire, ms); if (ms > 200) console.log(nom, Math.round(ms), 'ms'); if (!m.ok) { o.push(`${nom} refusé : ${m.why}`); continue; } const la = pose(c[0]!).p; await pause(1200); const f = /sur la route/.test(m.why ?? '') ? fautes(c) : [`${m.why}`], g = plat(la, pose(c[0]!).p); if (g > 1.5) f.push(`glisse de ${g.toFixed(1)} m`); if (f.length) o.push(`${nom} ${Math.round(x)},${Math.round(z)} : ${f.join(', ')}`); }
  console.log([...vues].map(([k, n]) => `${k} ${n}`).join(', '), `au pire ${Math.round(pire)} ms`, o); expect(vues.size).toBeGreaterThanOrEqual(5); expect(o).toEqual([]); await v.partir();
}, 240_000);

test('pas de raccourci : on ne monte pas, on n’avance pas, on ne rappelle pas son convoi de loin', async () => {
  const { v, c } = await volant(), r = route(); let raide = 30, pente = 0; for (let i = 30; i < r.samples.length - 40; i++) { const d = Math.abs(r.samples[i + 10]!.y - r.samples[i]!.y); if (d > pente && !r.samples[i]!.tunnel) { pente = d; raide = i; } }
  const q = r.samples[raide]!, haut = r.samples[raide + 10]!.y > q.y ? 1 : -1; jeter(c, q.x, q.y + 0.5, q.z, Math.atan2(q.tx * haut, q.tz * haut)); expect((await presser(v)).ok).toBe(true); const un = pose(c[0]!).p; expect(un[1] - q.y, 'pas plus haut').toBeLessThan(2);
  expect((await v.envoyer({ k: 'degager' })).why).toMatch(/Un instant/); for (let k = 0; k < 6; k++) expect((await presser(v)).ok).toBe(true); expect(plat(un, pose(c[0]!).p), 'sept appuis, même place').toBeLessThan(4);
  for (const m of c) P().corps(m.e.id)!.body.setLinvel({ x: q.tx * 15, y: 0, z: q.tz * 15 }, true); expect((await presser(v)).why).toMatch(/Arrêtez-vous/); jeter(c, q.x, q.y + 0.5, q.z); await v.faire({ k: 'descendre' }); const ici = pose(c[0]!).p, [x, z] = bord(r, r.length - 80, 20); expect(plat(ici, [x, 0, z])).toBeGreaterThan(200);
  b.placer(v, [x, surfaceY(x, z) + 0.1, z]); expect((await presser(v)).why).toMatch(/Vous voilà au bord/); expect(plat(ici, pose(c[0]!).p), 'le convoi est resté').toBeLessThan(6); expect(plat(P().posMonde(S(v)), [x, 0, z])).toBeLessThan(90); await v.partir();
}, 90_000);

test('trois remorques, un passager, une amie sur le plateau, un objet en main : tout le monde suit', async () => {
  const { v, c: deux } = await volant(), ami = await Voyageur.arriver(b.port, v.hello.invite), debout = await Voyageur.arriver(b.port, v.hello.invite), u = deux[0]!; let bout = deux[1]!; const neufs = (['plateau', 'atelier'] as const).map((k) => { const m = P().creerModule(k, v.id, k, { p: [G().x, G().y + 40, G().z], q: [0, 0, 0, 1] }, newParts(k), undefined, 'tous'); m.e.tow = bout.e.id; bout = m; return m; });
  { const p = pose(deux[0]!).p; neufs.forEach((m, i) => { m.e.pose = { p: [p[0], p[1] + 0.2, p[2] - 14 - i * 6], q: [0, 0, 0, 1] }; }); } P().activer(neufs); const c = b.serveur.etat.convoi(u.e.id); expect(c.length).toBe(4); u.e.access = 'tous';
  const siege = P().corps(u.e.id)!.lay.seats.find((q) => !q.driver)!; S(ami).siege = { module: u.e.id, seat: siege.id }; b.aBord(debout, neufs[0]!.e.id, [0, 0.9, 0]); const tasse = b.serveur.etat.creerObjet('tasse', debout.id, { at: 'main', player: debout.id }, '#ffffff', 'Essai'), pose0 = b.serveur.etat.toutDe(neufs[0]!.e.id).length, r = route(); await pause(200);
  for (const s of [0.3, 0.6]) { const [x, z] = bord(r, r.length * s); jeter(c, x, surfaceY(x, z) + 0.8, z); b.aBord(debout, neufs[0]!.e.id, [0, 0.9, 0]); const m = await presser(v); expect(m.why).toMatch(/sur la route/); await pause(1200); expect(fautes(c)).toEqual([]); expect(b.serveur.etat.convoi(u.e.id).map((q) => q.e.id)).toEqual(c.map((q) => q.e.id));
    for (let i = 1; i < c.length; i++) expect(plat(pose(c[i]!).p, pose(c[i - 1]!).p), 'attelage tenu').toBeLessThan(9); expect(S(v).siege?.module).toBe(u.e.id); expect(S(ami).siege?.module).toBe(u.e.id); expect(S(debout).walk.aboard).toBe(neufs[0]!.e.id); expect(plat(P().posMonde(S(debout)), pose(neufs[0]!).p)).toBeLessThan(4); expect(tasse.loc).toMatchObject({ at: 'main', player: debout.id }); }
  expect(b.serveur.etat.toutDe(neufs[0]!.e.id).length).toBe(pose0);
  // le conducteur à pied : le convoi où l'on est encore à bord ne bouge pas
  await v.faire({ k: 'descendre' }); const avant = pose(u).p; expect((await presser(v)).why).toMatch(/Vous voilà/); expect(plat(avant, pose(u).p)).toBeLessThan(1); await v.partir(); await ami.partir(); await debout.partir();
}, 90_000);

test('en pleine nature : la piste ou la route la plus proche, sinon une phrase claire', async () => {
  const { v, c } = await volant(), o: string[] = []; let faits = 0, loin = 0; const dire: string[] = [];
  for (let a = 0; a < 4000 && faits < 5; a += 7) { const r = 300 + a, x = G().x + Math.cos(a * 2.399) * r, z = G().z + Math.sin(a * 2.399) * r; if (niveauEau(x, z) !== null) continue; P().chargerSol([x, 0, z]); let vide = true; for (let k = 0; k < 12 && vide; k++) for (const d of [0, 60, 120]) if (nearestRoad(x + Math.cos(k * 0.524) * d, z + Math.sin(k * 0.524) * d, 64)) vide = false; if (!vide) continue; faits++;
    jeter(c, x, surfaceY(x, z) + 0.8, z); const m = await presser(v), d = plat([x, 0, z], pose(c[0]!).p); loin = Math.max(loin, d); dire.push(`${Math.round(d)} m : ${m.why}`); if (!m.ok) { o.push(m.why ?? ''); continue; } await pause(800); if (/sur la route/.test(m.why ?? '')) { const f = fautes(c); if (f.length) o.push(f.join(', ')); if (d > 1500) o.push(`à ${Math.round(d)} m`); } else if (!/Aucune place sur une route près d’ici : votre convoi est à /.test(m.why ?? '')) o.push(`phrase : ${m.why}`); }
  console.log(faits, 'endroits perdus', dire, o); expect(faits).toBeGreaterThanOrEqual(1); expect(o).toEqual([]); await v.partir();
}, 120_000);
