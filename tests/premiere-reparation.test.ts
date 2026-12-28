/** Premier trajet guidé : une réparation aboutit toujours, pont libre, pris par quelqu'un de présent, ou laissé en l'air par un absent. */
import { afterAll, beforeAll, expect, test } from 'vitest';
import { defaultSpec, itemDef, layoutOf, TOUS_OBJETS, type ItemEnt } from '@roader/content';
import { checkPlace, placeABord } from '@roader/physics';
import type { Act } from '@roader/protocol';
import { flat, PONT, PONTS } from '@roader/world';
import { nomLibre } from '../apps/server/src/noms.ts';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc; beforeAll(async () => { b = await banc(2583); }); afterAll(() => b.fermer());
const P = () => b.serveur.partie, G = flat('garage'), K = PONTS[0]!, h = () => P().ponts.hauteur('garage');
/** Le convoi arrive dans la cour, comme après une dépanneuse. */
const cour = (v: Voyageur) => { const c = b.serveur.etat.convoi(v.voiture().id); P().poserConvoi(c, P().trouver(P().gabarits(c), P().emprises(new Set(c.map((q) => q.e.id))), [G.x, G.y, G.z], 'garage')); };
const fouille = async (v: Voyageur) => { b.placer(v, [G.x, G.y, G.z]); const r = await v.faire({ k: 'fouiller', spot: 'epave-1' }); expect(r.why).toMatch(/pièce/); return v.tenu()!; };

test('occupant présent, puis absent et pont en l’air', async () => {
  const a = await Voyageur.arriver(b.port), n = await Voyageur.arriver(b.port); expect(n.voiture().name).not.toBe(a.voiture().name); expect(n.caravane().name).not.toBe(a.caravane().name);
  await a.faire({ k: 'descendre' }); await a.faire({ k: 'deteler', rear: a.caravane().id }); b.surPont(a.voiture().id); await pause(900); b.auBoitier(a); await a.faire({ k: 'pont', pont: 'garage', ordre: 'monter' }); await jusqua(() => h() === PONT.course, 'pont en haut', 14000);
  // le nouveau venu : fouille, garde la pièce, la range à bord, la reprend et la monte au sol
  await n.faire({ k: 'descendre' }); cour(n); await pause(900); const aile = await fouille(n), u = n.voiture().id, avant = n.voiture().parts.aileD!.cond; expect(aile.part?.slot).toBe('aileD');
  expect((await n.envoyer({ k: 'embarquer', item: aile.id, module: a.voiture().id })).ok).toBe(false); expect(n.tenu()?.id).toBe(aile.id);
  b.pres(n, n.caravane().id); const r = await n.faire({ k: 'embarquer', item: aile.id, module: n.caravane().id }); expect(r.why).toMatch(/Rangé à bord/); await jusqua(() => n.items.get(aile.id)?.loc.at === 'module', 'pièce à bord'); expect(n.tenu()).toBeUndefined();
  await n.faire({ k: 'entrer', module: n.caravane().id }); await n.faire({ k: 'prendre', item: aile.id }); await n.faire({ k: 'descendre' });
  expect((await n.envoyer({ k: 'amener', pont: 'garage', module: u })).why).toMatch(/à côté/); b.pres(n, u); await n.faire({ k: 'monter', module: u, slot: 'aileD', item: aile.id });
  await jusqua(() => n.voiture().parts.aileD!.cond !== avant, 'aile montée'); expect(n.me.journal.some((j) => j.key === 'retape' && j.done)).toBe(true); expect(P().ponts.tient(a.voiture().id)).toBeTruthy();
  // pont pris : remise en état et montage au sol, jamais peinture, forme ni intérieur
  const avantS = n.voiture().parts.siege!.cond; await n.faire({ k: 'restaurer', module: u, slot: 'siege' }); await jusqua(() => n.voiture().parts.siege!.cond !== avantS, 'siège repris au sol'); const spec = n.voiture().spec, credits = n.me.credits;
  for (const q of [{ k: 'plan', module: u, rev: 1e6, spec: { ...spec, fender: 0.2 } }, { k: 'teindre', module: u, slot: 'aileD', color: '#d9552b' }, { k: 'fresque', module: u, motif: 'sommets', colors: ['#d9552b', '#1f5a4c', '#e8dcc0'] }, { k: 'garnir', module: u, poste: 'siege', cle: null }, { k: 'revetir', module: u, zone: 'sol', cle: null }, { k: 'equiper', module: u, place: 'conducteur', item: null }] as Act[]) { const r = await n.envoyer(q); expect(r.ok, q.k).toBe(false); expect(r.why, q.k).toMatch(/pont est pris/); }
  expect(n.voiture().spec).toEqual(spec); expect(n.me.credits).toBe(credits);
  // l'occupant s'en va, véhicule en l'air : le pont redescend et le suivant y monte sans rien redemander
  await a.partir(); b.pres(n, u); expect((await n.faire({ k: 'amener', pont: 'garage', module: u })).why).toMatch(/redescend/); await jusqua(() => P().ponts.pose(u), 'fourgon sur le pont', 20000); const q = P().corps(a.voiture().id); if (q) { const w = P().sim.pose(q).p; expect(Math.hypot(w[0] - K.x, w[2] - K.z)).toBeGreaterThan(3); }
  await n.partir();
}, 90000);
test('seul : fouiller, amener, monter ; hors du garage, toujours refusé', async () => {
  for (const s of P().sessions.values()) if (!s.liaison) s.depart = -1e9; const n = await Voyageur.arriver(b.port), u = n.voiture().id; await n.faire({ k: 'descendre' }); expect((await n.envoyer({ k: 'restaurer', module: u, slot: 'siege' })).why).toMatch(/pont élévateur/);
  cour(n); await pause(900); const aile = await fouille(n); await n.faire({ k: 'amener', pont: 'garage', module: u }); await pause(900); b.pres(n, u, [1.6, 0, 0]); await n.faire({ k: 'monter', module: u, slot: 'aileD', item: aile.id }); await jusqua(() => n.me.journal.some((j) => j.key === 'retape' && j.done), 'réparé'); await n.partir();
}, 60000);
test('place à bord : toujours une pose que les règles acceptent', () => {
  let ok = 0; for (const kind of ['utilitaire', 'caravane', 'plateau'] as const) for (const def of TOUS_OBJETS) { const s = defaultSpec(kind), i = { id: 'x', def, state: { open: false, on: false, feet: true }, loc: { at: 'consigne', player: 'j' } } as unknown as ItemEnt, q = placeABord(s, [], i); if (!q) continue; ok++; expect(checkPlace(s, [], i, q.p, q.yaw, null), `${kind} ${def}`).toBe(null); }
  expect(ok).toBeGreaterThan(50); expect(layoutOf(defaultSpec('caravane')).inside).toBeTruthy(); expect(itemDef('piece').label).toBeTruthy();
});
test('deux mille véhicules, deux mille noms', () => { const pris = new Set<string>(); for (let n = 0; n < 1000; n++) for (const k of ['utilitaire', 'caravane'] as const) { const s = nomLibre(k, n, pris); expect(pris.has(s)).toBe(false); expect(s.length).toBeLessThan(40); pris.add(s); } });
