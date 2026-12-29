/** Ce que le jeu propose pour ranger sur soi, et ce qu'il ne propose jamais. */
import { beforeAll, expect, test, vi } from 'vitest';
import { calage, itemDef, placeSurSoi, RANGEMENTS, type ItemEnt, type ItemKey, type ItemLoc } from '@roader/content';
type I = typeof import('../apps/client/src/game/interact.ts'); let G: I;
beforeAll(async () => { vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} }); vi.stubGlobal('window', globalThis); vi.stubGlobal('Path2D', class { moveTo() {} lineTo() {} closePath() {} }); vi.stubGlobal('document', { createElement: () => ({ getContext: () => null, style: {} }), addEventListener() {}, documentElement: { style: {} } }); G = await import('../apps/client/src/game/interact.ts'); }, 60_000);
const objet = (id: string, def: ItemKey, loc: ItemLoc, owner: string | null = 'moi') => ({ type: 'item', id, rev: 1, def, color: '#fff', owner, loc, state: { on: false, open: false, feet: true }, tag: { origin: '', km: 0, restored: 0, signed: [] } }) as ItemEnt, sol: ItemLoc = { at: 'monde', p: [0, 0, 1], yaw: 0 }, main: ItemLoc = { at: 'main', player: 'moi' };
function choix(l: ItemEnt[], vise: string | null, canPlace: string | null = null) { const actes: { k: string; item?: string }[] = [], x = { me: 'moi', pick: vise ? { t: 'item', id: vise } : null, items: new Map(l.map((i) => [i.id, i])), modules: new Map(), held: l.find((i) => i.loc.at === 'main') ?? null, seated: false, aboard: null, speed: 0, canPlace, place() {}, retour: null, act: (a: { k: string; item?: string }) => actes.push(a), open() {}, read: new Set(), travail: () => false, dessous: null, pont: null, at: [0, 0, 0], eye: [0, 1.7, 0], players: [], friends: [] } as unknown as Parameters<I['choose']>[0]; const c = G.choose(x); return { c, faire: (o: 'primary' | 'secondary') => { c[o]!.run(); return actes.at(-1); } }; }
test('un petit objet visé : le prendre, ou droit en poche ; un gros : seulement le prendre', () => {
  const t = choix([objet('t', 'tasse', sol)], 't'); expect(t.c.primary!.label).toMatch(/^Prendre/); expect(t.c.secondary!.label).toMatch(/^Mettre en poche/); expect(t.faire('secondary')).toEqual({ k: 'empocher', item: 't' }); expect(choix([objet('c', 'colis', sol)], 'c').c.secondary).toBeNull(); expect(choix([objet('t', 'tasse', sol, 'autre')], 't').c.secondary).toBeNull();
});
test('les mains prises : le petit objet visé va sur soi, celui tenu reste en main', () => { const t = choix([objet('c', 'colis', main), objet('t', 'tasse', sol)], 't', 'Pas de place'); expect(t.faire('secondary')).toEqual({ k: 'empocher', item: 't' }); });
test('le sac : sur le dos une fois, puis il se range comme un meuble', () => {
  const s = choix([objet('s', 'sac_dos', sol)], 's'); expect(s.faire('primary')).toEqual({ k: 'porter', item: 's' }); expect(choix([objet('s', 'sac_dos', main)], null).faire('secondary')).toEqual({ k: 'porter', item: 's' });
  expect(choix([objet('s', 'sac_dos', sol), objet('d', 'sac_dos', { at: 'dos', player: 'moi' })], 's').c.primary!.label).toMatch(/^Voir dedans/);
});
test('poches d’abord, puis le sac ; aucun rangement d’avant n’acceptait le sac, rien n’est perdu', () => {
  const d = objet('d', 'sac_dos', { at: 'dos', player: 'moi' }), p = [0, 1, 2, 3].map((rang) => objet('p' + rang, 'tasse', { at: 'poche', player: 'moi', rang })), t = objet('t', 'tasse', main); expect(placeSurSoi([d], 'moi', t)).toMatchObject({ at: 'poche', rang: 0 }); expect(placeSurSoi([d, ...p], 'moi', t)).toMatchObject({ at: 'sac', rang: 0 }); expect(placeSurSoi(p, 'moi', t)).toEqual({ non: 'Vos poches sont pleines' });
  for (const [k, r] of Object.entries(RANGEMENTS)) if (k !== 'sac_dos') expect(calage(d, r!.dim), k).toBeNull(); expect(itemDef('sac_dos').value).toBeGreaterThan(0);
});
test('la touche du sac ouvre l’écran, et le referme', async () => {
  const L: Record<string, ((e: unknown) => void)[]> = {}; vi.stubGlobal('window', Object.assign(Object.create(globalThis), { addEventListener: (k: string, f: (e: unknown) => void) => (L[k] ??= []).push(f) })); vi.stubGlobal('matchMedia', () => ({ matches: false }));
  const { Input } = await import('../apps/client/src/game/input.ts'), vu: string[] = [], i = new Input({ addEventListener() {}, style: {} } as never, (k) => vu.push(k), () => {}), appui = () => { for (const [n, e] of [['keydown', { code: 'KeyI', target: null, preventDefault() {} }], ['keyup', { code: 'KeyI' }]] as const) for (const f of L[n]!) f(e); };
  appui(); expect(vu).toEqual(['sac']); i.blocked = true; appui(); expect(vu).toEqual(['sac', 'sac']);
});
