/** Les caisses de quête et le rangement : elles se portent, se posent, se chargent à bord, et ne disparaissent dans aucune affaire personnelle. */
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { itemDef, periodeTravaux, RANGEMENTS, specModele, type ItemEnt, type ItemKey, type ItemLoc, type OffreQuete, type Vec3 } from '@roader/content';
import type { Act } from '@roader/protocol';
import { actif, FLATS, lieuAutour, queteDe, surfaceY } from '@roader/world';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';

/** L'autre papier à plusieurs n'a pas de caisses, il a ses propres essais ; à refaire après un redémarrage. */ const ligne = () => { b.serveur.partie.travaux.lireGroupe = async (l, per) => queteDe(l, per); };
let b: Banc; beforeAll(async () => { b = await banc(2647); ligne(); }, 180_000); afterAll(() => b.fermer());
const P = () => b.serveur.partie, E = () => b.serveur.etat, G = () => FLATS.find((f) => f.id === 'garage')!, S = (v: Voyageur) => P().sessions.get(v.id)!;
function trouver(): OffreQuete { const g = actif!.gen, x = G().x + actif!.ox, z = G().z + actif!.oz, per = periodeTravaux(P().t); for (const l of g.lieuxDans(x - 9000, z - 9000, x + 9000, z + 9000)) { const q = lieuAutour([l.x - actif!.ox, l.y, l.z - actif!.oz], 5), o = q && queteDe(q, per); if (o && !P().quetes.prises.includes(o.id)) return o; } throw new Error('aucune quête'); }
const aller = (v: Voyageur, p: Vec3) => b.placer(v, [p[0], surfaceY(p[0], p[2]) + 0.1, p[2]]);
const donner = (v: Voyageur, def: ItemKey, loc: ItemLoc): ItemEnt => { const i = E().creerObjet(def, v.id, loc, itemDef(def).color, 'Essai'); P().majObjet(i); return i; };
const MEUBLE = (Object.keys(RANGEMENTS) as ItemKey[]).filter((k) => !['sac_dos', 'cache'].includes(k) && !itemDef(k).wall && RANGEMENTS[k]!.dim.every((d) => d > 0.12))[0]!;
/** Deux personnes de la même équipe, une caisse dans les bras de la première, sac sur le dos et poches vides. */
async function scene() {
  const v = await Voyageur.arriver(b.port), w = await Voyageur.arriver(b.port); for (const q of [v, w]) await q.faire({ k: 'descendre' });
  const o = trouver(); aller(v, o.de.p); await jusqua(() => v.travaux?.tableau?.quete?.id === o.id, 'papier lu', 15_000); await v.faire({ k: 'quete', ordre: 'prendre', id: o.id });
  const q = P().quetes.de(v.id)!, i = E().objets.get(q.caisses[0]!.id)!, l = i.loc as { p: Vec3 }; aller(w, l.p); await v.faire({ k: 'quete', ordre: 'inviter', id: o.id, joueur: w.id }); await jusqua(() => w.travaux?.invitations?.some((k) => k.id === o.id), 'invitation'); await w.faire({ k: 'quete', ordre: 'rejoindre', id: o.id });
  const sac = donner(v, 'sac_dos', { at: 'dos', player: v.id }), p: Vec3 = [...l.p]; aller(v, p); await pause(100); await v.faire({ k: 'prendre', item: i.id }); expect(i.loc).toEqual({ at: 'main', player: v.id }); const n = q.caisses.length;
  return { v, w, q, i, sac, p, entier: () => { expect(q.caisses.length).toBe(n); for (const c of q.caisses) expect(E().objets.has(c.id), 'aucune caisse perdue').toBe(true); expect([...E().objets.values()].filter((k) => k.fret?.travail === o.id), 'aucune en double').toHaveLength(n); }, fin: async () => { await v.partir(); await w.partir(); } };
}
/** Le geste est refusé avec une raison lisible, et la caisse n'a pas bougé. */
async function refus(v: Voyageur, i: ItemEnt, a: Act, mot: RegExp) { const avant = JSON.stringify(i.loc); S(v).credit = 30; const r = await v.envoyer(a); expect(r.ok, a.k).toBe(false); expect(r.why, a.k).toMatch(mot); expect(JSON.stringify(i.loc), a.k).toBe(avant); }

test('ni poche, ni sac, ni meuble, ni dépôt, ni atelier : la caisse reste dans les bras', async () => {
  const { v, i, sac, p, entier, fin } = await scene(), m = donner(v, MEUBLE, { at: 'monde', p: [p[0] + 1, p[1], p[2]], yaw: 0 }), t = donner(v, 'tasse', { at: 'poche', player: v.id, rang: 0 });
  await refus(v, i, { k: 'empocher', item: i.id }, /./); await refus(v, i, { k: 'ranger', item: i.id, meuble: m.id }, /charge confiée/); await refus(v, i, { k: 'ranger', item: i.id, meuble: sac.id }, /./); await refus(v, i, { k: 'porter', item: i.id }, /./); await refus(v, i, { k: 'consigne', item: i.id }, /./);
  m.partage = { a: 'tous', groupe: true }; P().majObjet(m); await refus(v, i, { k: 'ranger', item: i.id, meuble: m.id }, /charge confiée/); for (const a of [{ k: 'preter', item: i.id, on: true }, { k: 'donner', item: i.id, meuble: m.id }, { k: 'rappeler', item: i.id }] as Act[]) await refus(v, i, a, /./);
  // « tout ranger » ne touche qu'à ce qu'on a sur soi
  await v.envoyer({ k: 'toutranger' }); expect(t.loc).toMatchObject({ at: 'meuble', meuble: m.id }); expect(i.loc).toEqual({ at: 'main', player: v.id }); expect(i.owner).toBeNull(); expect(i.emprunt).toBeUndefined(); entier(); await fin();
}, 60_000);
test('ni boîte à gants, ni coffre fermé : elle se pose à bord, puis se reprend', async () => {
  const { v, i, p, entier, fin } = await scene(), m = [...E().modules.values()].find((k) => k.e.owner === v.id && !k.e.tow)!, c = [...E().modules.values()].find((k) => k.e.owner === v.id && k.e.spec.kind === 'caravane')!;
  m.e.spec = specModele('mini'); P().reconstruire(m); P().majModule(m, true); b.pres(v, m.e.id, [0, 0, -m.e.spec.len / 2 - 0.8]); await refus(v, i, { k: 'caser', item: i.id, module: m.e.id, casier: 'coffre' }, /charge confiée/);
  S(v).siege = { module: m.e.id, seat: 1 }; await refus(v, i, { k: 'caser', item: i.id, module: m.e.id, casier: 'gants' }, /charge confiée/); S(v).siege = null;
  c.e.state.door = true; P().majModule(c); b.pres(v, c.e.id, [c.e.spec.wid / 2 + 0.9, 0, 0]); await v.faire({ k: 'embarquer', item: i.id, module: c.e.id }); expect(i.loc).toMatchObject({ at: 'module', module: c.e.id }); entier(); void p; await fin();
}, 60_000);
test('échange : la caisse ne se propose pas, et celle qu’on porte ne part pas avec le reste', async () => {
  const { v, w, i, sac, p, entier, fin } = await scene(); aller(w, [p[0] + 1, p[1], p[2]]); await pause(100); await v.faire({ k: 'troc', with: w.id }); await jusqua(() => v.trade && w.trade, 'échange ouvert'); const trade = v.trade!.id;
  await refus(v, i, { k: 'offre', trade, offer: { items: [i.id], modules: [], credits: 0 } }, /./); await refus(w, i, { k: 'offre', trade, offer: { items: [i.id], modules: [], credits: 0 } }, /./);
  await v.faire({ k: 'offre', trade, offer: { items: [sac.id], modules: [], credits: 0 } }); for (const q of [v, w]) await q.faire({ k: 'verrou', trade, on: true }); for (const q of [v, w]) await q.faire({ k: 'confirmer', trade }); expect(sac.owner).toBe(w.id); expect(i.loc).toEqual({ at: 'main', player: v.id }); expect(i.owner).toBeNull(); entier(); await fin();
}, 60_000);
test('coupure en la portant : elle reste ou se pose là, et l’équipe la reprend une seule fois', async () => {
  const { v, w, q, i, p, entier, fin } = await scene(); const s = S(v); await v.partir(); await pause(100); (P() as unknown as { liberer(s: unknown): void }).liberer(s); await pause(200); entier(); expect(i.loc.at).toBe('monde'); const l = (i.loc as { p: Vec3 }).p; expect(Math.hypot(l[0] - p[0], l[2] - p[2]), 'posée sur place').toBeLessThan(6);
  await v.entrer(); aller(v, l); aller(w, l); await pause(150); const r = await Promise.all([v.envoyer({ k: 'prendre', item: i.id }), w.envoyer({ k: 'prendre', item: i.id })]); expect(r.filter((k) => k.ok), 'une seule prise').toHaveLength(1); expect(i.loc.at).toBe('main'); entier(); expect(q.caisses.some((c) => c.id === i.id)).toBe(true); await fin();
}, 60_000);
test('redémarrage pendant le port : toutes les caisses sont là, une fois chacune', async () => {
  const { v, w, q, i } = await scene(), id = q.o.id, ids = q.caisses.map((c) => c.id).sort(); await v.partir(); await w.partir(); await b.redemarrer(); ligne(); const l = [...E().objets.values()].filter((k) => k.fret?.travail === id); expect(l.map((k) => k.id).sort()).toEqual(ids); 
  // il la garde le temps de revenir ; passé ce délai, elle se pose où il était
  const k = E().objets.get(i.id)!; expect(k.loc).toEqual({ at: 'main', player: v.id }); (P().departs as unknown as { charges: number }).charges = P().t - 1; await jusqua(() => k.loc.at === 'monde', 'posée au sol', 20_000); expect([...E().objets.values()].filter((o) => o.fret?.travail === id)).toHaveLength(ids.length); await v.entrer(); await w.entrer(); expect(P().quetes.de(v.id)?.o.id).toBe(id); await v.partir(); await w.partir();
}, 90_000);
