import { expect, it } from 'vitest';
import { CARROSSERIE, defaultSpec, monter, newParts, noeudCarrosserie, placesCarrosserie, prixPlan, specModele, validateSpec, MODELES, type CleModele, type ModuleEnt, type ModuleSpec, type PlaceCarrosserie } from '@roader/content';
import { readFileSync } from 'node:fs';
import { acte, plan } from '../apps/server/src/valide.ts';
const base = defaultSpec('utilitaire'), avec = (carrosserie: ModuleSpec['carrosserie'], s = base): ModuleSpec => ({ ...s, rack: true, carrosserie }), m0 = (): Pick<ModuleEnt, 'spec' | 'parts' | 'acquis'> => ({ spec: base, parts: newParts('utilitaire') });
it('chaque choix du menu existe dans le fichier des pièces', () => {
  const p = JSON.parse(readFileSync(new URL('../apps/client/public/models/garage/manifeste.json', import.meta.url), 'utf8')).familles.carrosserie.pieces;
  for (const [place, l] of Object.entries(CARROSSERIE)) for (const k of Object.keys(l)) expect(p).toHaveProperty(noeudCarrosserie(place as PlaceCarrosserie, k));
});
it('tous les véhicules les acceptent ; une pièce inconnue est refusée', () => {
  for (const k of [null, ...Object.keys(MODELES)] as (CleModele | null)[]) { const s = k ? specModele(k, '#336655') : base; for (const p of placesCarrosserie(s)) for (const c of Object.keys(CARROSSERIE[p])) expect(validateSpec(avec({ [p]: c }, s))).toBe(null); }
  expect(validateSpec(avec({ avant: 'toString' }))).not.toBe(null); expect(validateSpec(avec({ arriere: 'chrome' }, specModele('camion', '#336655')))).not.toBe(null); expect(validateSpec(avec({ avant: 'chrome' }, defaultSpec('plateau')))).not.toBe(null);
  expect(() => plan({ ...base, carrosserie: { avant: 'constructor' } })).toThrow(); expect(plan({ ...base, carrosserie: { avant: 'bois', pirate: 1 } }).carrosserie).toEqual({ avant: 'bois' });
});
it('une pièce se paie une fois et reste à soi, même en changeant de roues', () => {
  const m = m0(), a = avec({ avant: 'treuil', phares: 'jaune' }); expect(prixPlan(m, a)).toBe(185); const n = monter(m, a); expect(prixPlan(n, a)).toBe(0);
  const o = monter(n, { ...base, roues: { cle: 'neige' } }); expect(prixPlan(o, a)).toBe(0); expect(prixPlan(o, avec({ avant: 'treuil', arriere: 'bois' }))).toBe(25); expect(monter(m, base).acquis).toBeUndefined();
});
it('un panneau prend sa couleur, le reste est refusé', () => {
  const id = 'm_abcdefgh1234'; expect(acte({ k: 'teindre', module: id, slot: 'porteG', color: '#aa3322' })).toEqual({ k: 'teindre', module: id, slot: 'porteG', color: '#aa3322' }); expect(acte({ k: 'teindre', module: id, slot: 'capot', color: null })).toMatchObject({ color: null });
  expect(() => acte({ k: 'teindre', module: id, slot: 'moteur', color: '#aa3322' })).toThrow(); expect(() => acte({ k: 'teindre', module: id, slot: 'porteG', color: 'rouge' })).toThrow();
});
it('les autocollants sont bornés', () => {
  const c = { motif: 'soleil', cote: 'gauche', at: -0.4, y: 0.9, s: 0.4, r: 15, color: '#e0a030', color2: '#e8dcc0' } as const, s = (l: unknown) => ({ ...base, paint: { ...base.paint, autocollants: l } }) as ModuleSpec;
  expect(validateSpec(s([c]))).toBe(null); expect(plan(s([c])).paint.autocollants).toEqual([c]); expect('autocollants' in plan(base).paint).toBe(false);
  for (const faux of [{ ...c, motif: 'toString' }, { ...c, s: 9 }, { ...c, color: 'rouge' }, { ...c, cote: 'toit' }, { ...c, at: NaN }]) { expect(validateSpec(s([faux]))).not.toBe(null); expect(() => plan(s([faux]))).toThrow(); }
  expect(validateSpec(s(Array(17).fill(c)))).not.toBe(null);
});
