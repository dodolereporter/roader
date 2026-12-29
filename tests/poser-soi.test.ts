/** Un meuble posé contre soi n'enferme jamais : véhicule dans le dos, posé sur ses pieds, ou entouré de tous les côtés. */
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { itemDef, type ItemEnt, type ItemKey, type Vec3 } from '@roader/content';
import { BTN, type Cmd } from '@roader/protocol';
import { banc, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc, v: Voyageur; beforeAll(async () => { b = await banc(2638); v = await Voyageur.arriver(b.port); await v.faire({ k: 'descendre' }); await pause(1500); }, 60_000); afterAll(() => b.fermer());
const P = () => b.serveur.partie, S = () => P().sessions.get(v.id)!, ou = () => [...P().posMonde(S())] as Vec3;
/** à côté du fourgon : `d` mètres depuis la caisse, `z` vers l'avant */
function cote(d: number, z = 0): { p: Vec3; yaw: number } { const m = v.voiture(), q = P().sim.pose(P().corps(m.id)!), yaw = 2 * Math.atan2(q.q[1], q.q[3]), L = m.spec.wid / 2 + Math.max(0, m.spec.fender) + d, x = q.p[0] + Math.cos(yaw) * L + Math.sin(yaw) * z, y = q.p[2] - Math.sin(yaw) * L + Math.cos(yaw) * z; return { p: [x, (P().sol([x, q.p[1] + 0.5, y], 1, 2) ?? q.p[1]) + 0.03, y], yaw }; }
const donner = (def: string) => { const i = b.serveur.etat.creerObjet(def as ItemKey, v.id, { at: 'main', player: v.id }, '#808080', 'Essai'); P().majObjet(i); return i; }, oter = (l: ItemEnt[]) => { for (const i of l) P().deplacer(i, { at: 'consigne', player: v.id }); };
/** Marche dans les huit directions depuis là ; rend la plus grande distance atteinte. */
async function sortie(de: Vec3, btn = 0): Promise<number> { let m = 0; for (let n = 0; n < 8; n++) { P().mettreAPied(S(), de); await pause(100); let k = 0; await v.tenir((): Cmd => [btn && k++ % 12 < 6 ? btn : 0, 1, 0, 0, n * Math.PI / 4, 0], 1000); await pause(80); const w = ou(); m = Math.max(m, Math.hypot(w[0] - de[0], w[2] - de[2])); if (m > 1.6) break; } return m; }

test('table, siège ou bac posé contre soi, le fourgon dans le dos : on repart', async () => {
  for (const def of ['table_piquenique', 'siege_routier', 'bac_bois']) for (const d of [0.3, 0.7, 1.1]) { const a = cote(0.5); P().mettreAPied(S(), a.p); await pause(200); const i = donner(def), q = cote(0.5 + d); const r = await v.envoyer({ k: 'poser', item: i.id, module: null, p: q.p, yaw: a.yaw, on: null }); if (r.ok) { const m = await sortie(ou()); process.stderr.write(`>> ${def} à ${d} m : ${m.toFixed(2)} m\n`); expect(m, `${def} à ${d} m`).toBeGreaterThan(1.5); } else process.stderr.write(`>> ${def} à ${d} m : refusé, ${r.why}\n`); oter([i]); await pause(150); }
}, 150_000);
test('quatre tables autour de soi : on sort en sautant, ou en reprenant l’une d’elles', async () => {
  const c = cote(6), T = itemDef('table_piquenique' as ItemKey).size, l: ItemEnt[] = []; P().mettreAPied(S(), c.p); await pause(200); let n = 0; for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const i = donner('table_piquenique'), e = x ? T[0] / 2 + 0.4 : T[2] / 2 + 0.4, p: Vec3 = [c.p[0] + x * e, c.p[1], c.p[2] + z * e]; const r = await v.envoyer({ k: 'poser', item: i.id, module: null, p, yaw: 0, on: null }); if (r.ok) n++; l.push(i); if (!r.ok) oter([i]); await pause(120); }
  const a = await sortie(c.p), s = await sortie(c.p, BTN.jump); process.stderr.write(`>> ${n} tables : ${a.toFixed(2)} m en marchant, ${s.toFixed(2)} m en sautant\n`); expect(n).toBeGreaterThan(2);
  P().mettreAPied(S(), c.p); await pause(200); await v.faire({ k: 'prendre', item: l.find((i) => i.loc.at === 'monde')!.id }); expect(v.tenu() ?? l.find((i) => i.loc.at === 'main')).toBeTruthy(); oter(l); expect(Math.max(a, s), 'dehors sans aide').toBeGreaterThan(1.5);
}, 60_000);
test('quarante poses au hasard autour du fourgon, d’un ou deux meubles : jamais coincé', async () => {
  let g = 7; const u = () => (g = (g * 16807) % 2147483647) / 2147483647, defs = ['table_piquenique', 'bac_bois', 'siege_routier', 'caisse_bois', 'pot_fleuri']; let poses = 0; const mal: string[] = [];
  for (let n = 0; n < 40; n++) { const a = cote(0.3 + u() * 1.1, u() * 5 - 2.5), l: ItemEnt[] = [], dit: string[] = []; if (!P().debout(a.p, 0.3)) continue; P().mettreAPied(S(), a.p); await pause(130); for (let k = 0; k < 2; k++) { const i = donner(defs[Math.floor(u() * 5)]!), t = u() * 6.283, d = 0.2 + u() * 1.3, r = await v.envoyer({ k: 'poser', item: i.id, module: null, p: [a.p[0] + Math.sin(t) * d, a.p[1], a.p[2] + Math.cos(t) * d], yaw: u() * 6.283, on: null }); l.push(i); if (r.ok) { poses++; dit.push(`${i.def} à ${d.toFixed(2)} m, ${Math.round(t * 57.3)}°`); } else oter([l.pop()!]); await pause(90); }
    if (l.length) { const m = await sortie(ou()); if (m < 1.2) mal.push(`${n} : ${m.toFixed(2)} m, ${dit.join(' + ')}, à ${a.p.map((q) => q.toFixed(2)).join()}`); } oter(l); await pause(90); }
  process.stderr.write(`>> ${poses} meubles posés, ${mal.length} fois coincé ${mal.join(' | ')}\n`); expect(poses).toBeGreaterThan(25); expect(mal).toEqual([]);
}, 240_000);
