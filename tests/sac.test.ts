/** Ce qu'on porte sur soi : poches, sac à dos, règles de prise, coupures ; aucun objet en double ni perdu. */
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { dedans, enPoche, itemDef, POCHES, surLeDos, type ItemKey, type ItemLoc } from '@roader/content';
import { banc, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc; beforeAll(async () => { b = await banc(2635); }, 60_000); afterAll(() => b.fermer());
const E = () => b.serveur.etat, P = () => b.serveur.partie, tous = () => E().objets.values(), poches = (v: Voyageur) => enPoche(tous(), v.id), dos = (v: Voyageur) => surLeDos(tous(), v.id);
const donner = (v: Voyageur, def: ItemKey, loc: ItemLoc = { at: 'main', player: v.id }) => { const i = E().creerObjet(def, v.id, loc, itemDef(def).color, 'Essai'); P().majObjet(i); return i; };
const auSol = (v: Voyageur, def: ItemKey) => { const [x, y, z] = P().posMonde(P().sessions.get(v.id)!); return donner(v, def, { at: 'monde', p: [x + 0.8, y, z], yaw: 0 }); };
async function pied() { const v = await Voyageur.arriver(b.port); if (P().sessions.get(v.id)!.siege) await v.faire({ k: 'descendre' }); await pause(200); return v; }

test('quatre poches pour tous, pas de sac au départ, puis un refus clair', async () => {
  const v = await pied(); expect(dos(v)).toBeNull(); for (let k = 0; k < POCHES; k++) { const i = donner(v, 'tasse'); await v.faire({ k: 'empocher', item: i.id }); expect(i.loc).toMatchObject({ at: 'poche', rang: k }); }
  const cinq = donner(v, 'tasse'), r = await v.envoyer({ k: 'empocher', item: cinq.id }); expect(r.ok).toBe(false); expect(r.why).toMatch(/poches sont pleines/); expect(cinq.loc.at, 'rien ne bouge').toBe('main');
  await v.faire({ k: 'consigne', item: cinq.id }); const gros = donner(v, 'banquette'); expect((await v.envoyer({ k: 'empocher', item: gros.id })).ok).toBe(false); await v.partir();
});
test('le sac se porte, se remplit les mains prises, s’ôte avec son contenu', async () => {
  const v = await pied(), sac = auSol(v, 'sac_dos'); await v.faire({ k: 'porter', item: sac.id }); expect(dos(v)?.id).toBe(sac.id); const tenu = donner(v, 'colis'); for (let k = 0; k < POCHES; k++) { const i = auSol(v, 'tasse'); await v.faire({ k: 'empocher', item: i.id }); }
  const t = auSol(v, 'tasse'); await v.faire({ k: 'empocher', item: t.id }); expect(t.loc).toMatchObject({ at: 'meuble', meuble: sac.id }); expect(E().tenu(v.id)?.id, 'les mains gardent le carton').toBe(tenu.id); expect((await v.envoyer({ k: 'oter' })).why).toMatch(/mains pleines/);
  expect((await v.envoyer({ k: 'prendre', item: t.id })).ok).toBe(false); await v.faire({ k: 'consigne', item: tenu.id }); await v.faire({ k: 'prendre', item: t.id }); expect(t.loc.at).toBe('main'); await v.faire({ k: 'empocher', item: t.id }); await v.faire({ k: 'oter' }); expect(sac.loc.at).toBe('main'); expect(dedans(tous(), sac.id).map((i) => i.id)).toEqual([t.id]);
  await v.faire({ k: 'porter', item: sac.id }); await v.faire({ k: 'consigne', item: t.id }); expect(t.loc.at, 'du sac porté au dépôt').toBe('consigne'); await v.partir();
});
test('les autres voient le sac, jamais ce qu’il contient, et n’y touchent pas, même amis', async () => {
  const v = await pied(), w = await Voyageur.arriver(b.port, v.hello.invite); if (P().sessions.get(w.id)!.siege) await w.faire({ k: 'descendre' }); const p = P().posMonde(P().sessions.get(v.id)!); b.placer(w, [p[0] + 1, p[1], p[2]]); await pause(300);
  const sac = donner(v, 'sac_dos'); await v.faire({ k: 'porter', item: sac.id }); for (let k = 0; k < POCHES; k++) donner(v, 'tasse', { at: 'poche', player: v.id, rang: k }); const t = donner(v, 'tasse'); await v.faire({ k: 'empocher', item: t.id }); expect(t.loc.at).toBe('meuble'); await pause(200);
  expect(w.items.has(sac.id)).toBe(true); expect(w.items.has(t.id)).toBe(false); expect([...w.items.values()].some((i) => i.loc.at === 'poche')).toBe(false); expect(v.items.has(t.id)).toBe(true);
  for (const item of [sac.id, t.id, poches(v)[0]!.id]) for (const k of ['prendre', 'empocher', 'porter', 'consigne'] as const) expect((await w.envoyer({ k, item })).ok, `${k} ${item}`).toBe(false); expect(poches(v)).toHaveLength(POCHES); expect(t.loc).toMatchObject({ meuble: sac.id }); await v.partir(); await w.partir();
});
test('deux joueurs prennent le même objet : un seul l’a', async () => {
  const v = await pied(), w = await Voyageur.arriver(b.port, v.hello.invite); if (P().sessions.get(w.id)!.siege) await w.faire({ k: 'descendre' }); const p = P().posMonde(P().sessions.get(v.id)!); b.placer(w, [p[0] + 1, p[1], p[2]]); await pause(300);
  const i = E().creerObjet('tasse', null, { at: 'monde', p: [p[0] + 0.5, p[1], p[2]], yaw: 0 }, '#fff', 'Essai'); P().majObjet(i); const r = await Promise.all([v.envoyer({ k: 'empocher', item: i.id }), w.envoyer({ k: 'empocher', item: i.id })]); expect(r.filter((q) => q.ok)).toHaveLength(1); expect(poches(v).length + poches(w).length).toBe(1); expect(i.owner).toBe(r[0].ok ? v.id : w.id); await v.partir(); await w.partir();
});
test('coupure et retour : poches et sac intacts, un seul sac porté, pas en conduisant', async () => {
  const v = await pied(), n0 = E().objets.size, sac = donner(v, 'sac_dos'); await v.faire({ k: 'porter', item: sac.id }); const a = donner(v, 'tasse'); await v.faire({ k: 'empocher', item: a.id }); const deux = donner(v, 'sac_dos'); expect((await v.envoyer({ k: 'porter', item: deux.id })).why).toMatch(/déjà un sac/); expect((await v.envoyer({ k: 'empocher', item: deux.id })).ok).toBe(false); await v.faire({ k: 'consigne', item: deux.id });
  await v.partir(); const w = await Voyageur.arriver(b.port, undefined, v.session); await pause(300); expect(w.id).toBe(v.id); expect(dos(w)?.id).toBe(sac.id); expect(poches(w).map((i) => i.id)).toEqual([a.id]); expect(w.items.get(a.id)?.loc.at).toBe('poche'); expect(E().objets.size).toBe(n0 + 3); await w.partir();
});
test('le troc prend aussi dans les poches et le sac ; rien ne se perd, le reste du sac revient à son propriétaire', async () => {
  const v = await pied(), w = await Voyageur.arriver(b.port, v.hello.invite); if (P().sessions.get(w.id)!.siege) await w.faire({ k: 'descendre' }); const p = P().posMonde(P().sessions.get(v.id)!); b.placer(w, [p[0] + 1, p[1], p[2]]); await pause(300);
  const sac = donner(v, 'sac_dos'); await v.faire({ k: 'porter', item: sac.id }); const enP = donner(v, 'tasse', { at: 'poche', player: v.id, rang: 0 }), garde = donner(v, 'tasse', { at: 'meuble', meuble: sac.id, rang: 0 }), n = E().objets.size;
  await v.faire({ k: 'troc', with: w.id }); await pause(300); const id = v.trade!.id; await v.faire({ k: 'offre', trade: id, offer: { items: [enP.id, sac.id], modules: [], credits: 0 } });
  for (const q of [v, w]) await q.faire({ k: 'verrou', trade: id, on: true }); for (const q of [v, w]) await q.faire({ k: 'confirmer', trade: id }); await pause(300);
  expect(E().objets.size).toBe(n); expect([enP.owner, sac.owner]).toEqual([w.id, w.id]); expect(enP.loc).toEqual({ at: 'consigne', player: w.id }); expect(sac.loc).toEqual({ at: 'consigne', player: w.id }); expect(garde.owner).toBe(v.id); expect(garde.loc).toEqual({ at: 'consigne', player: v.id }); await v.partir(); await w.partir();
});
test('un levier dans le sac sert autant qu’en main, celui d’un inconnu non', async () => {
  const v = await pied(), s = P().sessions.get(v.id)!, sac = donner(v, 'sac_dos'); await v.faire({ k: 'porter', item: sac.id }); expect(P().butin.levier(s)).toBe(false); donner(v, 'cle_croix', { at: 'meuble', meuble: sac.id, rang: 0 }); expect(P().butin.levier(s)).toBe(true); const w = await pied(); expect(P().butin.levier(P().sessions.get(w.id)!)).toBe(false); await v.partir(); await w.partir();
});
test('charge confiée et fret du bac : jamais en poche ni dans le sac', async () => {
  const v = await pied(), sac = donner(v, 'sac_dos'); await v.faire({ k: 'porter', item: sac.id }); const f = auSol(v, 'tasse'); f.owner = null; f.fret = { travail: 'essai' } as never; P().majObjet(f); expect((await v.envoyer({ k: 'empocher', item: f.id })).ok).toBe(false); expect(f.loc.at).toBe('monde');
  const d = auSol(v, 'demibatterie'); expect((await v.envoyer({ k: 'empocher', item: d.id })).ok).toBe(false); await v.envoyer({ k: 'ranger', item: d.id, meuble: sac.id }); expect(d.loc.at).toBe('monde'); await v.partir();
});
test('venu de loin, on découvre le sac porté, pas son contenu ; en s’éloignant il part', async () => {
  const v = await pied(), w = await pied(), p = P().posMonde(P().sessions.get(v.id)!), sac = donner(v, 'sac_dos'); b.placer(w, [p[0] + 900, p[1], p[2]]); await v.faire({ k: 'porter', item: sac.id }); const t = donner(v, 'tasse', { at: 'meuble', meuble: sac.id, rang: 0 }); await pause(900); expect(w.items.has(sac.id)).toBe(false);
  b.placer(w, [p[0] + 3, p[1], p[2]]); await pause(900); expect(w.items.get(sac.id)?.loc.at).toBe('dos'); expect(w.items.has(t.id)).toBe(false); b.placer(w, [p[0] + 900, p[1], p[2]]); await pause(900); expect(w.items.has(sac.id)).toBe(false); await v.partir(); await w.partir();
});
