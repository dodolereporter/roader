/** L'écran « Rangement » s'ouvre sur ce qu'on vient d'ouvrir, un contenant à la fois, avec un seul geste principal. */
// @ts-expect-error React n'est installé que pour le client
import { createElement } from '../apps/client/node_modules/react';
// @ts-expect-error idem
import { renderToString } from '../apps/client/node_modules/react-dom/server';
import { beforeEach, expect, test, vi } from 'vitest';
vi.hoisted(() => { (globalThis as Record<string, unknown>).Path2D = class { moveTo() {} lineTo() {} }; });
import { defaultSpec, newParts, RANGEMENTS, itemDef, specModele, type ItemEnt, type ItemKey, type ItemLoc, type ModuleEnt } from '@roader/content';
import { Api } from '../apps/client/src/ui/commun';
import { Consigne } from '../apps/client/src/ui/rangement';
import { casierVise, ui, type GameApi } from '../apps/client/src/ui/store';

// rendu sans navigateur : l'état se lit directement
vi.mock('../apps/client/node_modules/react', async (vrai) => ({ ...(await vrai<object>()), useSyncExternalStore: (_: unknown, lire: () => unknown) => lire() }));
const api = new Proxy({}, { get: (_, k) => (k === 'casier' ? () => null : k === 'ecart' ? () => 1 : k === 'lieu' ? () => null : () => Promise.resolve({ ok: true, data: [] })) }) as GameApi;
let n = 0; const o = (def: ItemKey, loc: ItemLoc, plus: Partial<ItemEnt> = {}): ItemEnt => ({ type: 'item', id: `${def}_${n++}`, rev: 1, def, color: '#884422', owner: 'moi', loc, state: { on: false, open: false, feet: true }, tag: { origin: 'Essai', km: 0, restored: 0, signed: [] }, ...plus }) as ItemEnt;
const MEUBLE = (Object.keys(RANGEMENTS) as ItemKey[]).find((k) => !['sac_dos', 'cache'].includes(k) && RANGEMENTS[k]!.places.length >= 4)!;
const auto = { type: 'module', id: 'v', rev: 1, owner: 'moi', name: 'La Bosselée', spec: specModele('mini'), parts: newParts(specModele('mini').kind), pose: { p: [0, 0, 0], q: [0, 0, 0, 1] }, tow: null, state: { door: false, curtain: false, deployed: false, lamp: false, parked: true }, access: 'moi', marks: [], km: 0 } as unknown as ModuleEnt; void defaultSpec;
const vue = (items: ItemEnt[], vise: string | null = null, soi = false) => { ui.set({ me: { id: 'moi', name: 'Essai', credits: 50, mat: 2 } as never, items, modules: [auto], players: [{ id: 'ami', name: 'Camille' }] as never }); casierVise.id = vise; casierVise.soi = soi; return renderToString(createElement(Api.Provider, { value: api }, createElement(Consigne))).replace(/<!-- -->/g, ''); };
const texte = (h: string) => h.replace(/<style[^]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), enfonces = (h: string) => [...h.matchAll(/aria-pressed="true"[^>]*><span>([^]*?)<\/span>/g)].map((m) => texte(m[1]!).trim());
beforeEach(() => { n = 0; });
const gants = (rang: number, def: ItemKey = 'tasse') => o(def, { at: 'casier', module: 'v', casier: 'gants', rang }), poche = (rang: number) => o('gourde', { at: 'poche', player: 'moi', rang });

test('la boîte à gants ouverte montre la boîte à gants, et rien d’autre', () => {
  const h = vue([gants(0), gants(1), gants(2), o('radio', { at: 'casier', module: 'v', casier: 'coffre', rang: 0 }), poche(0)], 'v:gants');
  expect(enfonces(h)[0]).toBe('Boîte à gants 3/4'); expect(texte(h)).toMatch(/Coffre 1\//); expect(h.match(/role="radio"/g)).toHaveLength(1); expect(texte(h)).toContain('× 3, '); expect(h).not.toContain('Radio</b>');
});
test('vide, elle le dit et reste ouverte sur elle', () => { const h = vue([poche(0)], 'v:coffre'); expect(enfonces(h)[0]).toMatch(/^Coffre 0\//); expect(texte(h)).toContain('Vide'); expect(texte(h)).not.toContain('Coffre : vide'); expect(h).not.toContain('role="radio"'); });
test('sur soi : poches et sac, avec leur remplissage', () => {
  const sac = o('sac_dos', { at: 'dos', player: 'moi' }), h = vue([sac, poche(0), poche(1), o('tasse', { at: 'meuble', meuble: sac.id, rang: 0 })], null, true), t = texte(h);
  expect(t).toMatch(/Poches 2\/4/); expect(t).toMatch(/Sac 1\/12/); expect(t).toContain('Tout ranger'); expect(h.match(/btn vif/g), 'un seul geste orange').toHaveLength(1);
});
test('rubrique vide : cachée, sauf « Sur vous » ; meuble ouvert : son contenu', () => {
  const m = o(MEUBLE, { at: 'monde', p: [1, 0, 0], yaw: 0 }), h = vue([m, o('tasse', { at: 'meuble', meuble: m.id, rang: 0 })], m.id), t = texte(h); expect(enfonces(h)[0]).toContain(itemDef(MEUBLE).label); expect(t).toContain('Sur vous'); expect(t).not.toContain('Prêtés'); expect(t).toContain('Au sol');
});
test('un objet prêté se voit et se fait revenir', () => {
  const l = [o('radio', { at: 'main', player: 'ami' }, { emprunt: { q: 'ami', t: Date.now() - 60_000 } })], t = texte(vue(l)); expect(t).toContain('Prêtés');
});
test('trop léger pour un chiffre : jamais « 0 kg »', () => {
  const l = ['sapin_odeur', 'tasse', 'gourde'].map((d, r) => gants(r, d as ItemKey)), h = vue(l, 'v:gants'), t = texte(h); expect(t).not.toMatch(/(^| )0 kg(?! sur)/); expect(t).toContain('moins de 0,1 kg'); expect(h).toContain('aria-label="Trier : par rangement"'); expect(t).not.toContain('Tri :');
});
test('pickup, camion : la benne et la caisse ont leur inventaire, même vides', () => {
  const benne = (m: 'pickup' | 'camion') => ({ ...auto, id: 'b', name: 'Le Baudet', spec: specModele(m) }) as ModuleEnt, voir = (m: ModuleEnt, items: ItemEnt[]) => { ui.set({ me: { id: 'moi', name: 'Essai', credits: 50, mat: 2 } as never, items, modules: [m], players: [] as never }); casierVise.id = null; casierVise.soi = false; return texte(renderToString(createElement(Api.Provider, { value: api }, createElement(Consigne))).replace(/<!-- -->/g, '')); };
  for (const k of ['pickup', 'camion'] as const) { const dix = Array.from({ length: 10 }, (_, i) => o((['radio', 'gourde', 'duvet', 'cales', 'boite_peche', 'colis', 'tasse', 'lampe', 'bidon_robinet', 'chaise'] as ItemKey[])[i]!, { at: 'module', module: 'b', p: [0, 0.6, -1], yaw: 0, on: null })), t = voir(benne(k), dix); expect(t).toContain('À bord'); expect(t).toMatch(/Le Baudet 10/); expect(t).toMatch(/plancher pris à \d+ %/); expect(voir(benne(k), [])).toContain('À bord'); }
});
test('véhicule attelé : son chargement passe avant celui de la caravane', () => {
  const b = { ...auto, id: 'b', name: 'Le Baudet', spec: specModele('pickup') } as ModuleEnt, c = { ...auto, id: 'c', name: 'La Bosselée', spec: defaultSpec('caravane'), tow: 'b' } as unknown as ModuleEnt, dans = (module: string): ItemLoc => ({ at: 'module', module, p: [0, 0.6, 0], yaw: 0, on: null });
  for (const [mode, premier] of [['pied', 'Le Baudet'], ['bord', 'La Bosselée']] as const) { ui.set({ mode, me: { id: 'moi', name: 'Essai', credits: 50, mat: 2 } as never, items: [o('tasse', dans('c')), o('radio', dans('b'))], modules: [c, b], players: [] as never }); casierVise.id = null; casierVise.soi = false; const t = texte(renderToString(createElement(Api.Provider, { value: api }, createElement(Consigne))).replace(/<!-- -->/g, '')); const [i, j] = ['Le Baudet', 'La Bosselée'].map((n) => t.indexOf(n + ' 1')); expect(i! < j! ? 'Le Baudet' : 'La Bosselée', mode).toBe(premier); }
});
