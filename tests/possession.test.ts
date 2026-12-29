/** Rien de ce qu'on n'a ni trouvé, ni acheté, ni sous les yeux en rayon ne s'affiche : ni image, ni nom, ni prix, ni nombre. */
import { expect, test, vi } from 'vitest';
import { DEPART, REGISTRE, statut } from '../packages/content/src/acquis.ts';
import { SKINS } from '../packages/content/src/skins.ts';
import { emplacement, montrer, skinsVus, usine, type Regle } from '../apps/client/src/ui/possession.ts';

const regle = (moi: string[], rayon: string[] = []): Regle => (cle) => statut(new Set(moi), new Set(rayon), cle), tout = [...REGISTRE.keys()].filter((k) => REGISTRE.get(k)!.a === 'joueur'), choix = tout.map((k) => ({ id: k, nom: 'Nom de ' + k, note: '99 crédits' })), voir = (r: Regle | null, credits = 0) => montrer(choix as never, r, (id) => [id], credits);

test('un nouveau venu ne voit que ce qu’il a au départ', () => { const l = voir(regle([])); expect(l.map((q) => q.id).sort()).toEqual(tout.filter((k) => DEPART.has(k)).sort()); expect(JSON.stringify(l)).not.toMatch(/crédits/); expect(l.every((q) => !q.prix && q.note === undefined && q.etat === 'pose')).toBe(true); /* rien à vendre : « À vous » ne dirait rien */ });
test('une trouvaille apparaît seule, une chose secrète aussi, sans rien dire des autres', () => {
  const avant = voir(regle([])).length, l = voir(regle(['habit:cire'])); expect(l.length).toBe(avant + 1); expect(l.find((q) => q.id === 'habit:cire')).toMatchObject({ etat: 'pose', rarete: 'rare' }); expect(voir(regle(['habit:cire'], ['habit:parka'])).find((q) => q.id === 'habit:cire')!.note).toBe('À vous');
  const secret = [{ id: 'habit:inconnu_du_navigateur', nom: 'Secret' }] as never; expect(montrer(secret, regle([]), (id) => [id], 0)).toEqual([]); expect(montrer(secret, regle(['habit:inconnu_du_navigateur']), (id) => [id], 0)).toHaveLength(1);
});
test('en rayon : le prix ; ailleurs, plus rien', () => { const q = voir(regle([], ['habit:cire']), 500).find((v) => v.id === 'habit:cire')!; expect([q.prix, q.etat]).toEqual([REGISTRE.get('habit:cire')!.prix, undefined]); expect(voir(regle([], ['habit:cire']), 1).find((v) => v.id === 'habit:cire')!.etat).toBe('cher'); expect(voir(regle([])).some((v) => v.id === 'habit:cire')).toBe(false); });
test('un ensemble incomplet ne dit jamais ce qui lui manque', () => {
  for (const genre of ['tenue', 'peinture'] as const) { expect(skinsVus(regle([]), genre).every((v) => v.complet)).toBe(true); for (const s of SKINS.filter((q) => q[genre])) { const p = s.pieces.filter((k) => !DEPART.has(k)); if (!p.length) continue; expect(skinsVus(regle(p.slice(1)), genre).some((v) => v.skin === s), s.cle).toBe(false); expect(skinsVus(regle(p), genre).find((v) => v.skin === s)?.complet, s.cle).toBe(true); } }
});
test('sans règle du serveur, l’écran reste celui d’avant', () => { expect(voir(null)).toBe(choix); expect(skinsVus(null, 'tenue')).toEqual([]); expect(skinsVus(null, 'peinture')).toEqual([]); });
test('la règle est éteinte tant qu’ACQUIS ne vaut pas 1, et rien ne se gagne', async () => { const { Etat } = await import('../apps/server/src/etat.ts'); const avant = process.env.ACQUIS; delete process.env.ACQUIS; try { expect(new (Etat as unknown as new () => { acquisOuverts: boolean })().acquisOuverts).toBe(false); } finally { if (avant !== undefined) process.env.ACQUIS = avant; } });
test('plusieurs trouvailles passent l’une après l’autre', async () => {
  const { ui } = await import('../apps/client/src/ui/store.ts'), noms = () => ui.get().toast.map((t) => t.text); vi.useFakeTimers(); try { for (const n of ['A', 'B', 'C']) ui.gagne('teinte:ocre', n, 'rare'); expect(noms()).toEqual(['A']); ui.toast('un avis'); const vus = new Set<string>(); for (let i = 0; i < 160; i++) { vi.advanceTimersByTime(100); const l = noms().filter((n) => n.length === 1); expect(l.length).toBeLessThan(2); l.forEach((n) => vus.add(n)); } expect([...vus]).toEqual(['A', 'B', 'C']); expect(noms()).toEqual([]); ui.gagne('teinte:ocre', 'D', 'rare'); expect(noms()).toEqual(['D']); } finally { vi.useRealTimers(); }
});

const module_ = (spec: object, acquis?: object) => ({ spec: { rack: false, lights: 'rondes', ...spec }, acquis }) as never, emp = (m: never, r = regle([])) => (['avant', 'galerie', 'phares'] as const).filter((k) => emplacement(m, k, r));
test('une pièce d’usine ne se propose qu’à qui l’a', () => {
  const s = (q: object) => ({ rack: false, lights: 'rondes', ...q }) as never; expect(usine(s({}), 'origine', 'galerie')).toBe(false); expect(usine(s({ rack: true }), 'origine', 'galerie')).toBe(true); expect(usine(s({}), 'sans', 'galerie')).toBe(true); expect(usine(s({}), 'origine', 'avant')).toBe(true);
  expect(['feux_rondes', 'feux_carrees', 'feux_escamotables'].filter((id) => usine(s({ lights: 'carrees' }), id, 'phares'))).toEqual(['feux_carrees']);
});
test('un emplacement sans choix reste fermé ; monté, possédé ou en rayon, il s’ouvre', () => {
  expect(emp(module_({}))).toEqual([]); expect(emp(module_({ rack: true }))).toEqual(['galerie']); expect(emp(module_({ carrosserie: { avant: 'tole' } }))).toEqual(['avant']); expect(emp(module_({}), regle([], ['carrosserie:avant:tole']))).toEqual(['avant']);
});
