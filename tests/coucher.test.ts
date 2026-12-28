import { afterAll, beforeAll, expect, test } from 'vitest';
import { couchagesDe, TOUS_OBJETS, itemDef, type Vec3 } from '@roader/content';
import { litsBatis } from '@roader/world';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc; beforeAll(async () => { b = await banc(2647); }); afterAll(() => b.fermer());

test('chaque lit du catalogue a une place posée sur lui', () => {
  const lits = TOUS_OBJETS.filter((d) => couchagesDe({ def: d, state: { on: false, open: true, feet: false } }).length); expect(lits).toEqual(expect.arrayContaining(['lit', 'banquette', 'lit_double', 'lits_superposes', 'lit_mural', 'matelas_mousse', 'duvet', 'hamac']));
  for (const d of lits) for (const c of couchagesDe({ def: d, state: { on: false, open: true, feet: false } })) { const s = itemDef(d).open?.size ?? itemDef(d).size; expect(c.p[1], d).toBeLessThan(s[1] + 0.02); expect(c.p[1], d).toBeGreaterThan(0.04); }
});
test('s’allonger dans la caravane : vu par l’ami, une seule personne par lit, et l’on se relève en marchant', async () => {
  const a = await Voyageur.arriver(b.port), c = await Voyageur.arriver(b.port, a.hello.invite), m = a.caravane(), lit = [...a.items.values()].find((i) => i.def === 'lit' && i.owner === a.id)!; b.aBord(a, m.id, [0, 0.52, 0]); b.aBord(c, m.id, [0.1, 0.52, -0.3]);
  if (!lit.state.open) { expect((await a.envoyer({ k: 'coucher', item: lit.id })).why).toMatch(/Dépliez/); await a.faire({ k: 'utiliser', item: lit.id, set: { open: true } }); await jusqua(() => a.items.get(lit.id)!.state.open, 'lit ouvert'); }
  await a.faire({ k: 'coucher', item: lit.id }); await jusqua(() => a.snap.self.lit, 'allongé'); const l = a.items.get(lit.id)!.loc as { p: Vec3 }; expect(a.snap.self.lit!.p[1] - l.p[1]).toBeCloseTo(0.37, 2); expect(a.snap.self.aboard).toBe(m.id);
  const vu = await jusqua(() => c.snap.pl.find((q) => q[0] === a.id && q[8] & 128), 'vu allongé'); expect(vu[2]).toBeCloseTo(a.snap.self.lit!.p[1], 2); expect((await c.envoyer({ k: 'coucher', item: lit.id })).why).toMatch(/y est déjà/);
  const debout = a.snap.self.p; await a.tenir([0, 0, 0, 0, 0, 0], 300); expect(a.snap.self.lit).toBeTruthy(); await a.tenir([0, 0.6, 0, 0, 0, 0], 200); await jusqua(() => !a.snap.self.lit, 'relevé'); expect(Math.hypot(a.snap.self.p[0] - debout[0], a.snap.self.p[2] - debout[2])).toBeLessThan(1.2);
  // replier le lit réveille qui s'y trouve
  await c.faire({ k: 'coucher', item: lit.id }); await jusqua(() => c.snap.self.lit, 'l’ami allongé'); await a.faire({ k: 'utiliser', item: lit.id, set: { open: false } }); await jusqua(() => !c.snap.self.lit, 'réveillé'); await a.partir(); await c.partir();
});
test('lit inconnu, hors de portée ou mains pleines : refusé', async () => {
  const a = await Voyageur.arriver(b.port), lit = [...a.items.values()].find((i) => i.def === 'lit' && i.owner === a.id)!; expect((await a.envoyer({ k: 'coucher', item: lit.id })).ok).toBe(false); await a.faire({ k: 'descendre' });
  for (const q of [{ k: 'coucher' }, { k: 'coucher', lit: 'x' }, { k: 'coucher', lit: '../<' }, { k: 'coucher', item: 'rien' }]) expect((await a.envoyer(q)).ok).toBe(false); expect(litsBatis(0, 0)).toEqual(expect.any(Array)); await pause(50); await a.partir();
});
