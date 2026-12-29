/** Boîte à gants et coffre : ce que le jeu propose selon l'endroit où l'on est, jamais un geste que le serveur refuserait. */
import { beforeAll, expect, test, vi } from 'vitest';
import { itemDef, placeLibre, RANGEMENTS, defaultSpec, specModele, type ItemEnt, type ItemKey, type ItemLoc, type ModuleEnt, type ModuleSpec, type Vec3 } from '@roader/content';
type I = typeof import('../apps/client/src/game/interact.ts'); let G: I;
beforeAll(async () => { vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} }); vi.stubGlobal('window', globalThis); vi.stubGlobal('Path2D', class { moveTo() {} lineTo() {} closePath() {} }); vi.stubGlobal('document', { createElement: () => ({ getContext: () => null, style: {} }), addEventListener() {}, documentElement: { style: {} } }); G = await import('../apps/client/src/game/interact.ts'); }, 60_000);
const objet = (id: string, def: ItemKey, loc: ItemLoc) => ({ type: 'item', id, rev: 1, def, color: '#fff', owner: 'moi', loc, state: { on: false, open: false, feet: true }, tag: { origin: '', km: 0, restored: 0, signed: [] } }) as ItemEnt, main: ItemLoc = { at: 'main', player: 'moi' }, gants = (rang: number): ItemLoc => ({ at: 'casier', module: 'v', casier: 'gants', rang });
function choix(spec: ModuleSpec, o: { pick: 'casier' | 'module'; seat?: number; at?: Vec3; speed?: number; l?: ItemEnt[]; droit?: boolean; vise?: string }) {
  const actes: unknown[] = [], ouvre: string[] = [], l = o.l ?? [], m = { id: 'v', type: 'module', name: 'Lou', owner: 'moi', spec, tow: null, state: { parked: true }, parts: {}, marks: [], mots: [] } as unknown as ModuleEnt, assis = o.seat !== undefined;
  const c = G.choose({ me: 'moi', pick: o.vise ? { t: 'item', id: o.vise } : { t: o.pick, module: 'v' }, items: new Map(l.map((i) => [i.id, i])), modules: new Map([['v', m]]), held: l.find((i) => i.loc.at === 'main') ?? null, seated: assis, seat: assis ? { module: 'v', seat: o.seat } : null, aboard: null, speed: o.speed ?? 0, canPlace: undefined, place() {}, retour: null, act: (a: unknown) => actes.push(a), open: (p: string) => ouvre.push(p), pose: () => ({ p: [0, 0, 0], q: [0, 0, 0, 1] }), droit: () => o.droit ?? true, read: new Set(), travail: () => false, reparable: () => false, dessous: null, pont: null, at: o.at ?? [0, 1, 0], radio: false } as unknown as Parameters<I['choose']>[0]); return { c, actes, ouvre };
}
const F = defaultSpec('utilitaire'), M = specModele('mini'), cul: Vec3 = [0, 1.6, -M.len / 2 - 0.8];
test('assis à l’avant, la boîte à gants s’ouvre, « Descendre » reste ; à l’arrière ou en conduisant, non', () => {
  const a = choix(F, { pick: 'casier', seat: 0, l: [objet('t', 'tasse', gants(0))] }); expect(a.c.primary!.label).toBe('Ouvrir la boîte à gants (1)'); expect(a.c.secondary!.label).toBe('Descendre'); a.c.primary!.run(); expect(a.ouvre).toEqual(['consigne']);
  expect(choix(F, { pick: 'casier', seat: 2 }).c.primary!.label).toBe('Descendre'); expect(choix(F, { pick: 'casier', seat: 0, speed: 9 }).c.primary).toBeNull(); expect(choix(F, { pick: 'casier', seat: 1, speed: 9 }).c.primary!.label).toMatch(/^Ouvrir/);
});
test('objet en main : il va dans la boîte à gants visée ; pleine ou trop petite, on le dit', () => {
  const t = objet('t', 'tasse', main), a = choix(F, { pick: 'casier', seat: 1, l: [t] }); a.c.primary!.run(); expect(a.actes).toEqual([{ k: 'caser', item: 't', module: 'v', casier: 'gants' }]);
  const plein = choix(F, { pick: 'casier', seat: 1, l: [t, ...[0, 1, 2, 3].map((k) => objet('g' + k, 'tasse', gants(k)))] }); expect(plein.c.info).toMatch(/pleine/); expect(choix(F, { pick: 'casier', seat: 1, l: [objet('s', 'sac_dos', main)] }).c.info).toMatch(/trop grand/);
});
test('le coffre s’ouvre de derrière, à l’arrêt, chez qui a le droit ; le fourgon garde sa soute', () => {
  expect(choix(M, { pick: 'module', at: cul }).c.primary!.label).toBe('Ouvrir le coffre'); for (const o of [{ at: [2, 1.6, 0] as Vec3 }, { at: cul, droit: false }, { at: cul, speed: 3 }]) expect(choix(M, { pick: 'module', ...o }).c.primary?.label ?? '').not.toMatch(/coffre/); expect(choix(F, { pick: 'module', at: [0, 1.6, -F.len / 2 - 0.8] }).c.primary?.label ?? '').not.toMatch(/coffre/);
  const s = choix(M, { pick: 'module', at: cul, l: [objet('s', 'sac_dos', main)] }); s.c.primary!.run(); expect(s.actes).toEqual([{ k: 'caser', item: 's', module: 'v', casier: 'coffre' }]);
});
test('vue par la vitre, la boîte à gants n’est que le véhicule', () => { expect(choix(F, { pick: 'casier', at: [2, 1.6, 0.6] }).c.primary?.label ?? '').not.toMatch(/gants/); });
test('meuble d’un ami : on n’y range pas le sien, sauf dépôt de groupe où l’on dépose', () => {
  const g = objet('g', 'gourde', main), k = (Object.keys(RANGEMENTS) as ItemKey[]).find((q) => q !== 'sac_dos' && !itemDef(q).open && !('non' in placeLibre(objet('m', q, { at: 'monde', p: [0, 0, 0], yaw: 0 }), g, [])))!;
  const voir = (partage?: ItemEnt['partage']) => choix(F, { pick: 'module', vise: 'm', l: [g, { ...objet('m', k, { at: 'monde', p: [0, 0, 0], yaw: 0 }), owner: 'ami', ...(partage && { partage }) }] }).c;
  expect(voir().primary?.label ?? '').not.toMatch(/Ranger|Donner/); expect(voir().info).toMatch(/pas à vous/); expect(voir({ a: 'amis', groupe: true }).primary!.label).toBe('Déposer pour le groupe');
});
