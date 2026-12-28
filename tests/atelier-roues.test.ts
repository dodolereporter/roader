import { expect, it } from 'vitest';
import { defaultSpec, etatRoues, monter, newParts, prixPlan, ROUES, RESTORE_STEP, restoreCost, validateSpec, type ModuleEnt, type ModuleSpec } from '@roader/content';
import { plan } from '../apps/server/src/valide.ts';
const base = defaultSpec('utilitaire'), avec = (roues?: ModuleSpec['roues']): ModuleSpec => ({ ...base, ...(roues && { roues }) });
const usee = (): Pick<ModuleEnt, 'spec' | 'parts' | 'acquis'> => { const parts = newParts('utilitaire'); parts.roues!.cond = 0.3; return { spec: base, parts }; };
it('des roues inconnues ou une teinte farfelue sont refusées', () => {
  expect(validateSpec(avec({ cle: 'sport' }))).toBe(null); expect(validateSpec(avec({ cle: 'route', jante: '#aabbcc' }))).toBe(null);
  expect(validateSpec(avec({ cle: 'toString' as never }))).toBe('Roues inconnues'); expect(validateSpec(avec({ cle: 'route', jante: 'rouge' }))).toBe('Roues inconnues');
  expect(() => plan({ ...base, roues: { cle: 'constructor' } })).toThrow(); expect(plan({ ...base, roues: { cle: 'neige' } }).roues).toEqual({ cle: 'neige' }); expect('roues' in plan(base)).toBe(false);
});
it('un achat pose du neuf, un jeu repris garde son usure et ne se repaie pas', () => {
  const m = usee(); expect(prixPlan(m, avec({ cle: 'crampons' }))).toBe(ROUES.crampons.prix); expect(prixPlan(m, base)).toBe(0);
  const n = monter(m, avec({ cle: 'crampons' })); expect(n.parts.roues!.cond).toBe(1); expect(n.acquis).toEqual({ origine: 0.3 }); expect(m.parts.roues!.cond).toBe(0.3);
  n.parts.roues!.cond = 0.8; const o = monter(n, base); expect(o.parts.roues!.cond).toBe(0.3); expect(o.acquis).toEqual({ crampons: 0.8 }); expect(prixPlan(o, avec({ cle: 'crampons' }))).toBe(0); expect(etatRoues(o, 'crampons')).toBe(0.8);
  expect(prixPlan(n, avec({ cle: 'crampons', jante: '#ffffff' }))).toBe(0); expect(monter(n, avec({ cle: 'crampons', jante: '#ffffff' })).parts.roues!.cond).toBe(0.8);
});
it('racheter un beau modèle n’est jamais moins cher que réparer', () => {
  let s = 0; for (let c = 0; c < 0.999; c = Math.min(1, c + RESTORE_STEP)) s += restoreCost('roues', { ...newParts('utilitaire').roues!, cond: c }).credits;
  for (const k of ['crampons', 'sport', 'camion'] as const) expect(ROUES[k].prix).toBeGreaterThanOrEqual(s);
});
