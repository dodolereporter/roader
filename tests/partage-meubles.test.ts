/** Meubles partagés : qui se sert, dépôt de groupe, prêts et retours, qui a pris quoi ; jamais un objet perdu ni doublé. */
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import type { TradeOffer } from '@roader/protocol';
import { dedans, itemDef, PASSAGES_MAX, RANGEMENTS, type ItemEnt, type ItemKey, type ItemLoc } from '@roader/content';
import { GRACE_PRET, veillerPrets } from '../apps/server/src/prets.ts';
import { OBJETS_SECRETS } from '../apps/server/src/secrets.ts';
import { empreinteDe } from '../apps/server/src/etat.ts';
import { fautes } from './regle.outils.ts';
import { placeABord } from '@roader/physics';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc; beforeAll(async () => { b = await banc(2638); }, 60_000); afterAll(() => b.fermer());
const E = () => b.serveur.etat, P = () => b.serveur.partie, S = (v: Voyageur) => P().sessions.get(v.id)!, tete = (v: Voyageur) => [...E().modules.values()].find((m) => m.e.owner === v.id && !m.e.tow)!;
const donner = (v: Voyageur, def: ItemKey, loc: ItemLoc = { at: 'main', player: v.id }) => { const i = E().creerObjet(def, v.id, loc, itemDef(def).color, 'Essai'); P().majObjet(i); return i; };
const MEUBLE = (Object.keys(RANGEMENTS) as ItemKey[]).filter((k) => !['sac_dos', 'cache'].includes(k) && RANGEMENTS[k]!.places.length >= 4 && RANGEMENTS[k]!.dim.every((d) => d > 0.12))[0]!;
type Passage = { nom: string; objet: string; sens: 1 | -1 }; const passages = async (v: Voyageur, m: ItemEnt) => (await v.faire({ k: 'passages', meuble: m.id })).data as Passage[], ranges = (m: ItemEnt) => dedans(E().objets.values(), m.id);
/** Un hôte, son ami, un inconnu, tous à pied près d'un meuble de l'hôte qui contient une tasse. */
async function scene() {
  const v = await Voyageur.arriver(b.port), ami = await Voyageur.arriver(b.port, v.hello.invite), x = await Voyageur.arriver(b.port), id = tete(v).e.id; for (const [q, d] of [[v, 9], [ami, 9.6], [x, 10.2]] as const) { S(q).siege = null; b.pres(q, id, [d, 0, 0]); }
  const p = P().posMonde(S(ami)), m = donner(v, MEUBLE, { at: 'monde', p: [p[0], p[1], p[2] + 1], yaw: 0 }), t = donner(v, 'tasse', { at: 'meuble', meuble: m.id, rang: 0 }); await pause(500); return { v, ami, x, m, t, fin: async () => { for (const q of [x, ami, v]) await q.partir(); } };
}
test('moi, amis, tous : chacun prend ce qu’il a le droit de prendre, et un emprunt se rend', async () => {
  const { v, ami, x, m, t, fin } = await scene(), regler = (a: 'moi' | 'amis' | 'tous') => v.faire({ k: 'partage', meuble: m.id, a, groupe: false }), prendre = (q: Voyageur) => q.envoyer({ k: 'prendre', item: t.id });
  expect((await ami.envoyer({ k: 'partage', meuble: m.id, a: 'tous', groupe: false })).ok, 'un ami ne décide pas').toBe(false); await regler('moi'); expect((await prendre(ami)).ok).toBe(false); expect((await prendre(x)).ok).toBe(false); await regler('amis'); expect((await prendre(x)).ok).toBe(false); expect((await prendre(ami)).ok).toBe(true); expect(t.owner, 'emprunté, pas donné').toBe(v.id); await ami.faire({ k: 'ranger', item: t.id, meuble: m.id });
  await regler('tous'); expect((await prendre(x)).ok).toBe(true); await partir(x); absent(x, GRACE_PRET + 1000); expect(t.loc, 'parti avec : il revient à sa place').toMatchObject({ at: 'meuble', meuble: m.id }); expect(t.owner).toBe(v.id); await fin();
});
const groupe = (v: Voyageur, m: ItemEnt) => v.faire({ k: 'partage', meuble: m.id, a: 'amis', groupe: true }), mettre = (q: Voyageur, i: ItemEnt, m: ItemEnt) => q.envoyer({ k: 'ranger', item: i.id, meuble: m.id }), prend = (q: Voyageur, i: ItemEnt) => q.envoyer({ k: 'prendre', item: i.id });
const partir = async (q: Voyageur) => { const s = S(q); await q.partir(); await pause(200); if (P().sessions.get(q.id) === s) (P() as unknown as { liberer(s: unknown): void }).liberer(s); };
/** Fait passer du temps depuis le départ, puis la ronde du serveur. */ const absent = (q: Voyageur, ms: number) => { P().absents.set(q.id, P().t - ms); veillerPrets(P()); };
test('dépôt de groupe : déposer n’est pas donner, on sait qui l’a, on le fait revenir', async () => {
  const { v, ami, x, m, t, fin } = await scene(), g = donner(ami, 'tasse'), n = E().objets.size; expect((await mettre(ami, g, m)).ok, 'pas encore un dépôt de groupe').toBe(false); expect(g.loc.at).toBe('main'); expect((await v.envoyer({ k: 'partage', meuble: m.id, a: 'moi', groupe: true })).ok).toBe(false);
  await groupe(v, m); expect((await mettre(ami, g, m)).ok).toBe(true); expect(g.owner, 'déposé, toujours à soi').toBe(ami.id); const c = donner(x, 'tasse'); expect((await mettre(x, c, m)).ok, 'pas un inconnu').toBe(false);
  expect((await prend(v, g)).ok).toBe(true); expect(g.owner).toBe(ami.id); expect(g.emprunt).toMatchObject({ q: v.id, m: m.id }); expect((await v.envoyer({ k: 'consigne', item: g.id })).ok, 'pas dans son dépôt').toBe(false); expect((await v.envoyer({ k: 'empocher', item: g.id })).ok).toBe(false); expect((await v.envoyer({ k: 'rappeler', item: g.id })).ok).toBe(false);
  expect((await ami.envoyer({ k: 'rappeler', item: g.id })).ok).toBe(true); expect(g.loc).toEqual({ at: 'consigne', player: ami.id }); expect(g.emprunt).toBeUndefined(); expect(g.owner).toBe(ami.id);
  expect((await prend(ami, t)).ok).toBe(true); expect((await mettre(ami, t, m)).ok, 'un emprunt se rend').toBe(true); expect(t.emprunt).toBeUndefined(); expect(t.owner).toBe(v.id); expect(E().objets.size).toBe(n + 1); expect((await passages(v, m)).map((q) => [q.nom === 'Vous', q.sens])).toEqual([[false, 1], [false, -1], [true, -1], [false, 1]]); expect((await ami.envoyer({ k: 'passages', meuble: m.id })).ok, 'le registre est au propriétaire').toBe(false); await fin();
});
test('emprunteur déconnecté : ce qu’il tenait et ce qu’il a posé rentrent dans le meuble', async () => {
  const { v, ami, m, t, fin } = await scene(); await groupe(v, m); const g = donner(v, 'tasse', { at: 'meuble', meuble: m.id, rang: 1 }), n = E().objets.size; await ami.faire({ k: 'prendre', item: t.id }); const w = P().posMonde(S(ami)); P().deplacer(t, { at: 'monde', p: [w[0] + 1, w[1], w[2]], yaw: 0 }); expect(t.emprunt).toMatchObject({ q: ami.id }); await ami.faire({ k: 'prendre', item: g.id });
  await partir(ami); absent(ami, GRACE_PRET - 5000); expect(g.loc, 'cinq minutes pour revenir').toEqual({ at: 'main', player: ami.id }); expect(t.loc.at).toBe('monde'); expect((await v.envoyer({ k: 'prendre', item: g.id })).ok, 'gardé pour lui').toBe(false); absent(ami, GRACE_PRET + 1000); for (const i of [t, g]) { expect(i.loc).toMatchObject({ at: 'meuble', meuble: m.id }); expect(i.owner).toBe(v.id); expect(i.emprunt).toBeUndefined(); } expect(new Set(ranges(m).map((i) => (i.loc as { rang: number }).rang)).size).toBe(2); expect(E().objets.size).toBe(n); await fin();
});
test('emprunteur déconnecté, meuble plein : l’objet rentre au dépôt de son propriétaire', async () => {
  const { v, ami, m, t, fin } = await scene(); await groupe(v, m); await ami.faire({ k: 'prendre', item: t.id }); for (let k = 0; k < RANGEMENTS[MEUBLE]!.places.length; k++) donner(v, 'tasse', { at: 'meuble', meuble: m.id, rang: k }); await partir(ami); absent(ami, GRACE_PRET + 1000); expect(t.loc).toEqual({ at: 'consigne', player: v.id }); await fin();
});
test('coupure courte : de retour, l’emprunteur a toujours l’outil en main ; absent, le propriétaire peut le faire revenir', async () => {
  const { v, ami, m, t, fin } = await scene(); await groupe(v, m); await ami.faire({ k: 'prendre', item: t.id }); await partir(ami); veillerPrets(P()); const b2 = await Voyageur.arriver(b.port, undefined, ami.session); expect(b2.id).toBe(ami.id); await pause(400); expect(t.loc).toEqual({ at: 'main', player: ami.id }); expect(t.emprunt).toMatchObject({ q: ami.id }); absent(ami, GRACE_PRET * 2); expect(t.loc, 'présent : rien ne lui est repris').toEqual({ at: 'main', player: ami.id });
  await partir(b2); expect((await v.envoyer({ k: 'rappeler', item: t.id })).ok).toBe(true); expect(t.loc).toEqual({ at: 'consigne', player: v.id }); await fin();
});
test('un emprunt ne se vend pas et ne se monte pas', async () => {
  const { v, ami, m, fin } = await scene(); await groupe(v, m); const def = 'mec_batterie' as ItemKey, k = donner(v, def); k.emprunt = { q: ami.id, m: m.id, t: 0 }; P().deplacer(k, { at: 'main', player: ami.id }); const voiture = tete(ami).e.id, chezLui = tete(v).e.id;
  for (const id of [voiture, chezLui]) { b.pres(ami, id, [0, 0, 3.2]); await jusqua(() => P().vitesse(id) < 0.05, 'véhicule calé'); await pause(300); await ami.envoyer({ k: 'capot', module: id, open: true }); const r = await ami.envoyer({ k: 'reposer', module: id, item: k.id }); expect(r.ok).toBe(false); expect(r.why).toContain('prêtée'); } expect(k.loc).toEqual({ at: 'main', player: ami.id }); expect(k.owner).toBe(v.id);
  expect(() => (P().trocs as unknown as { verifier(j: string, o: unknown): unknown }).verifier(ami.id, { items: [k.id], modules: [], credits: 0 })).toThrow(); await fin();
});
test('propriétaire absent : le groupe s’en sert, tout reste à lui, et chacun reprend le sien', async () => {
  const { v, ami, m, t, fin } = await scene(); await groupe(v, m); const g = donner(ami, 'tasse'); await mettre(ami, g, m); await partir(v); expect(E().objets.get(m.id)!.loc.at).toBe('monde'); { const r = await prend(ami, t); expect(r.ok, r.why).toBe(true); } expect(t.owner).toBe(v.id); expect((await mettre(ami, t, m)).ok).toBe(true);
  expect((await ami.envoyer({ k: 'rappeler', item: g.id })).ok).toBe(true); expect(g.loc).toEqual({ at: 'consigne', player: ami.id }); await fin();
});
test('objet rare : fermé au groupe tant que son propriétaire ne l’ouvre pas', async () => {
  const { v, ami, m, fin } = await scene(); await groupe(v, m); const g = donner(ami, 'tasse'); g.nom = 'La tasse de Marthe'; await mettre(ami, g, m); const r = await prend(v, g); expect(r.ok, 'même le propriétaire du meuble').toBe(false); expect(r.why).toContain('rare'); expect((await v.envoyer({ k: 'preter', item: g.id, on: true })).ok).toBe(false);
  await ami.faire({ k: 'preter', item: g.id, on: true }); expect((await prend(v, g)).ok).toBe(true); expect(g.owner).toBe(ami.id); await fin();
});
test('donner est un geste à part ; meuble refermé ou rangé : les objets des autres rentrent chez eux', async () => {
  const { v, ami, m, fin } = await scene(); await groupe(v, m); const g = donner(ami, 'tasse'); await mettre(ami, g, m); expect((await v.envoyer({ k: 'donner', item: g.id, meuble: m.id })).ok).toBe(false); await ami.faire({ k: 'donner', item: g.id, meuble: m.id }); expect(g.owner).toBe(v.id); expect(g.loc.at).toBe('meuble'); expect((await ami.envoyer({ k: 'rappeler', item: g.id })).ok).toBe(false);
  const h = donner(ami, 'tasse'); await mettre(ami, h, m); await v.faire({ k: 'partage', meuble: m.id, a: 'amis', groupe: false }); expect(h.loc).toEqual({ at: 'consigne', player: ami.id }); await groupe(v, m); P().deplacer(h, { at: 'meuble', meuble: m.id, rang: 3 }); await v.faire({ k: 'consigne', item: m.id }); expect(m.loc.at).toBe('consigne'); expect(h.loc).toEqual({ at: 'consigne', player: ami.id }); expect(g.loc.at, 'le sien suit son meuble').toBe('meuble'); await fin();
});
test('deux amis sur le même objet : un seul l’a, un seul passage noté', async () => {
  const { v, ami, m, t, fin } = await scene(); await groupe(v, m); const n = E().objets.size, r = await Promise.all([prend(v, t), prend(ami, t)]); expect(r.filter((q) => q.ok)).toHaveLength(1); expect(E().objets.size).toBe(n); expect(t.owner).toBe(v.id); expect(await passages(v, m)).toHaveLength(1); await fin();
});
test('meuble échangé : l’objet déposé par un autre lui revient, jamais au vendeur', async () => {
  const { v, ami, x, m, t, fin } = await scene(); await groupe(v, m); const g = donner(ami, 'tasse'), n = E().objets.size; await mettre(ami, g, m); await v.faire({ k: 'troc', with: x.id }); await pause(300); const trade = v.trade!.id; await v.faire({ k: 'offre', trade, offer: { items: [m.id], modules: [], credits: 0 } });
  for (const q of [v, x]) await q.faire({ k: 'verrou', trade, on: true }); for (const q of [v, x]) await q.faire({ k: 'confirmer', trade }); await pause(300); expect(m.owner).toBe(x.id); expect(m.partage).toBeUndefined(); expect(g.owner).toBe(ami.id); expect(g.loc).toEqual({ at: 'consigne', player: ami.id }); expect(t.loc).toEqual({ at: 'consigne', player: v.id }); expect(E().objets.size).toBe(n); await fin();
});
const echanger = async (a: Voyageur, c: Voyageur, oa: Partial<TradeOffer>, oc: Partial<TradeOffer>) => { const o = { items: [], modules: [], credits: 0 }; await a.faire({ k: 'troc', with: c.id }); await jusqua(() => a.trade && c.trade, 'échange'); const trade = a.trade!.id; await a.faire({ k: 'offre', trade, offer: { ...o, ...oa } }); await c.faire({ k: 'offre', trade, offer: { ...o, ...oc } }); for (const q of [a, c]) await q.faire({ k: 'verrou', trade, on: true }); for (const q of [a, c]) await q.faire({ k: 'confirmer', trade }); await pause(200); };
test.each([['V', false], ['AMI', false], ['V', true], ['AMI', true]])('meuble contre l’objet qu’il contient, proposé par %s, meuble livré à bord : %s : chacun a ce qu’il a reçu', async (premier, abord) => {
  const { v, ami, m, t, fin } = await scene(); await groupe(v, m); const g = donner(ami, 'tasse'), h = donner(ami, 'gourde', { at: 'consigne', player: ami.id }), c = v.caravane().id; await mettre(ami, g, m); if (abord) P().deplacer(m, { at: 'module', module: c, p: [0, 0.5, 0], yaw: 0, on: null }); const n = E().objets.size, dv = { items: [m.id], modules: abord ? [c] : [] }, da = { items: [g.id, h.id] };
  if (premier === 'V') await echanger(v, ami, dv, da); else await echanger(ami, v, da, dv); expect(m.owner).toBe(ami.id); expect(g.owner).toBe(v.id); expect(g.loc, 'sorti du meuble vendu').toEqual({ at: 'consigne', player: v.id }); expect(h.loc).toEqual({ at: 'consigne', player: v.id }); expect(t.loc).toEqual({ at: 'consigne', player: v.id }); expect(E().objets.size).toBe(n); expect(fautes(P(), [])).toEqual([]); await fin();
});
test('véhicule acheté avec son propre objet prêté à bord : le prêt est fini, l’objet y reste', async () => {
  const { v, ami, m, t, fin } = await scene(); await groupe(v, m); const c = ami.caravane().id; await prend(ami, t); P().deplacer(t, { at: 'module', module: c, p: [0, 0.6, 0.4], yaw: 0, on: null }); expect(t.emprunt).toBeTruthy(); await echanger(v, ami, { credits: 5 }, { modules: [c] }); expect(t.emprunt).toBeUndefined(); await partir(ami); absent(ami, GRACE_PRET * 2); expect(t.loc).toMatchObject({ at: 'module', module: c }); await fin();
});
test('objet pris dans le décor puis prêté : reposé à sa place par l’emprunteur, il n’est pas supprimé', async () => {
  const { v, ami, m, fin } = await scene(); await groupe(v, m); const t = donner(v, 'tasse', { at: 'meuble', meuble: m.id, rang: 2 }); t.ramasse = 'essai'; const D = P().decor, avant = D.rendre; const rendus: string[] = []; D.rendre = (i) => { rendus.push(i.id); E().oublier('objets', i.id); return 'Remis à sa place'; };
  try { await prend(ami, t); const w = P().posMonde(S(ami)); await ami.faire({ k: 'poser', item: t.id, module: null, p: [w[0] + 0.8, w[1], w[2]], yaw: 0, on: null }); expect(rendus).toEqual([]); expect(E().objets.get(t.id)).toBe(t); await prend(v, t); expect(t.loc).toEqual({ at: 'main', player: v.id }); await v.faire({ k: 'poser', item: t.id, module: null, p: [w[0] + 0.8, w[1], w[2]], yaw: 0, on: null }); expect(rendus, 'le sien : il redevient du décor').toEqual([t.id]); } finally { D.rendre = avant; } await fin();
});
test('ce qui se trouve ne se donne pas : Sherlock, objets secrets', async () => {
  const { v, ami, m, fin } = await scene(); await groupe(v, m); for (const def of ['sherlock', ...OBJETS_SECRETS] as ItemKey[]) { const i = donner(ami, def, { at: 'meuble', meuble: m.id, rang: 2 }); expect((await ami.envoyer({ k: 'donner', item: i.id, meuble: m.id })).ok, def).toBe(false); expect(i.owner).toBe(ami.id); P().deplacer(i, { at: 'consigne', player: ami.id }); } await fin();
});
test('pris dans la boîte à gants d’un ami : il ne s’emporte pas plus loin que s’il était à bord', async () => {
  const { v, ami, fin } = await scene(), c = tete(v).e.id, i = donner(v, 'tasse', { at: 'casier', module: c, casier: 'gants', rang: 0 }); for (const loc of [i.loc, { at: 'module', module: c, p: [0, 0.6, 0], yaw: 0, on: null } as ItemLoc]) {
    P().deplacer(i, { at: 'main', player: ami.id }); S(ami).origine = loc; const q = P().corps(c)!, p = P().sim.pose(q).p; let w: [number, number, number] = [p[0] + 60, p[1], p[2]]; P().chargerSol(w); w = P().placeSure(w) as typeof w; P().mettreAPied(S(ami), w); await pause(300); const o = P().posMonde(S(ami)); expect(Math.hypot(o[0] - p[0], o[2] - p[2])).toBeGreaterThan(35); const r = await ami.envoyer({ k: 'poser', item: i.id, module: null, p: [o[0] + 0.8, o[1], o[2]], yaw: 0, on: null }); expect(r.ok, loc.at).toBe(false); expect(r.why).toContain('si loin'); }
  await fin();
});
test('véhicule de l’emprunteur rangé : le propriétaire voit toujours son objet et le fait revenir', async () => {
  const { v, ami, m, t, fin } = await scene(); await groupe(v, m); const c = tete(ami).e.id; await prend(ami, t); P().deplacer(t, { at: 'module', module: c, p: [0, 0.6, 0], yaw: 0, on: null }); await pause(400); expect(v.items.get(t.id)!.loc.at).toBe('module'); P().ranger(E().convoi(c)); await pause(600); expect(E().modules.get(c)!.actif).toBe(false); expect(v.items.get(t.id)?.emprunt, 'toujours chez lui').toMatchObject({ q: ami.id }); expect(ami.items.has(t.id), 'plus pour les autres').toBe(false);
  await v.partir(); await v.entrer(); expect(v.items.get(t.id)?.emprunt, 'et à son retour').toMatchObject({ q: ami.id }); expect((await v.envoyer({ k: 'rappeler', item: t.id })).ok).toBe(true); expect(t.loc).toEqual({ at: 'consigne', player: v.id }); await fin();
});
test('prêt simple à un ami, sans dépôt de groupe : noté, visible, rappelable ; absent, il retourne d’où il vient', async () => {
  const { v, ami, m, t, fin } = await scene(), de = structuredClone(t.loc); await prend(ami, t); expect(t.emprunt).toMatchObject({ q: ami.id }); await partir(ami); await pause(200); expect(v.items.get(t.id)?.loc, 'coupé : son propriétaire le voit encore').toEqual({ at: 'main', player: ami.id }); absent(ami, GRACE_PRET - 5000); expect(t.loc.at).toBe('main'); absent(ami, GRACE_PRET + 1000); expect(t.loc).toEqual(de); expect(t.emprunt).toBeUndefined(); void m; await fin();
});
test('partie effacée pendant des prêts, puis rendue : rien ne disparaît, chacun retrouve et rappelle les siens', async () => {
  const { v, ami, m, t, fin } = await scene(); await groupe(v, m); const g = donner(ami, 'tasse'), h = donner(ami, 'tasse', { at: 'meuble', meuble: m.id, rang: 2 }); await mettre(ami, g, m); await prend(ami, t); await prend(v, g); const ids = [m, t, g, h].map((i) => i.id), C = b.serveur.comptes.corbeille, jeter = (q: Voyageur) => C.jeter(E().joueurs.get(q.id)!, {} as never, null, { liens: [] }); expect(fautes(P(), ids)).toEqual([]);
  jeter(ami); await pause(200); expect(t.loc, 'l’emprunteur parti pour de bon : rendu tout de suite').toMatchObject({ at: 'meuble', meuble: m.id }); expect(g.owner, 'le sien reste le sien').toBe(ami.id); expect(fautes(P(), ids)).toEqual([]); expect((await v.envoyer({ k: 'rappeler', item: g.id })).ok).toBe(false); expect((await v.envoyer({ k: 'consigne', item: g.id })).ok, 'l’emprunt d’un absent ne se garde pas').toBe(false);
  E().changerCle(C.rendre(ami.id)!, empreinteDe(ami.session.token)); await C.finir(ami.id); await ami.entrer(); await pause(300); for (const i of [g, h]) { expect(ami.items.has(i.id), i.id).toBe(true); expect((await ami.envoyer({ k: 'rappeler', item: i.id })).ok).toBe(true); expect(i.loc).toEqual({ at: 'consigne', player: ami.id }); } expect(fautes(P(), ids)).toEqual([]); await fin();
});
test('redémarrage : l’emprunteur garde l’objet en main cinq minutes, puis il rentre', async () => {
  const { v, ami, m, t } = await scene(); await groupe(v, m); await prend(ami, t); await b.redemarrer(); const i = () => E().objets.get(t.id)!; expect(i().loc).toEqual({ at: 'main', player: ami.id }); veillerPrets(P()); expect(i().loc.at).toBe('main'); await ami.entrer(); await pause(300); expect(ami.items.get(t.id)?.loc).toEqual({ at: 'main', player: ami.id }); await ami.partir(); await b.redemarrer(); P().ouvert = P().t - GRACE_PRET - 1000; veillerPrets(P()); expect(i().loc).toMatchObject({ at: 'meuble', meuble: m.id }); expect(i().owner).toBe(v.id); void v;
});
test('le registre reste court ; relancé, tout est là', async () => {
  const { v, m, t, fin } = await scene(); await v.faire({ k: 'partage', meuble: m.id, a: 'tous', groupe: false }); for (let k = 0; k < PASSAGES_MAX / 2 + 2; k++) { await v.faire({ k: 'prendre', item: t.id }); await v.faire({ k: 'ranger', item: t.id, meuble: m.id }); } expect(m.partage!.vus).toHaveLength(PASSAGES_MAX); await fin(); const n = E().objets.size; await b.redemarrer(); expect(E().objets.size).toBe(n); expect(E().objets.get(m.id)!.partage).toMatchObject({ a: 'tous' }); expect(E().objets.get(m.id)!.partage!.vus).toHaveLength(PASSAGES_MAX);
});
test('registre des passages : au propriétaire seul, par tous les chemins', async () => {
  const { v, ami, x, m, t, fin } = await scene(), vu = (q: Voyageur) => q.items.get(m.id)?.partage; await v.faire({ k: 'partage', meuble: m.id, a: 'amis', groupe: false }); await ami.faire({ k: 'prendre', item: t.id }); await ami.faire({ k: 'ranger', item: t.id, meuble: m.id }); P().majObjet(m); await pause(300);
  const net = (d: string) => { for (const q of [ami, x]) { expect(vu(q), d).toMatchObject({ a: 'amis' }); expect(vu(q)!.vus, d).toBeUndefined(); } expect(vu(v)!.vus, d).toHaveLength(2); }; net('changement');
  for (const q of [ami, x, v]) { await q.partir(); await q.entrer(); } await pause(300); net('arrivée'); for (const q of [ami, x, v]) { q.items.delete(m.id); P().portee.oter(S(q), m.id); P().portee.voir(S(q), true); } await pause(300); net('approche'); expect(m.partage!.vus).toHaveLength(2); await fin();
});
test('véhicule vendu pendant un prêt : l’objet rentre au dépôt de son propriétaire, pas chez l’acheteur', async () => {
  const { v, ami, x, fin } = await scene(), c = E().modules.get(v.caravane().id)!; for (const vendu of [false, true]) {
    const i = donner(v, 'tasse', { at: 'consigne', player: v.id }), q = placeABord(c.e.spec, E().objetsDe(c.e.id), i)!; P().deplacer(i, { at: 'module', module: c.e.id, p: q.p, yaw: q.yaw, on: null }); P().deplacer(i, { at: 'main', player: ami.id }); expect(i.emprunt).toMatchObject({ q: ami.id }); if (vendu) c.e.owner = x.id;
    await partir(ami); absent(ami, GRACE_PRET + 1000); expect(i.loc, vendu ? 'vendu' : 'encore à lui').toMatchObject(vendu ? { at: 'consigne', player: v.id } : { at: 'module', module: c.e.id }); expect(i.owner).toBe(v.id); await ami.entrer(); P().deplacer(i, { at: 'consigne', player: v.id }); } c.e.owner = v.id; await fin();
});
test('« empocher » refusé : l’objet reste allumé, pour tous', async () => {
  const { v, fin } = await scene(), c = E().modules.get(v.caravane().id)!, i = donner(v, 'lampe', { at: 'consigne', player: v.id }), q = placeABord(c.e.spec, E().objetsDe(c.e.id), i)!; P().deplacer(i, { at: 'module', module: c.e.id, p: q.p, yaw: q.yaw, on: null }); i.state.on = true; P().majObjet(i); donner(v, 'sac_dos', { at: 'dos', player: v.id }); c.e.state.door = false; b.pres(v, c.e.id, [1.8, 0, q.p[2]]); await pause(300);
  const r = await v.envoyer({ k: 'empocher', item: i.id }); expect(r.ok).toBe(false); expect(r.why).toMatch(/porte/); expect(i.state.on).toBe(true); await pause(200); expect(v.items.get(i.id)!.state.on).toBe(true); c.e.state.door = true; await v.faire({ k: 'empocher', item: i.id }); expect(i.state.on, 'rangé : éteint').toBe(false); await fin();
});
