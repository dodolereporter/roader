/** Qui reçoit la place de quelqu'un : tout est écouté sur le fil d'un vrai client, pas seulement ce qu'il affiche. */
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; process.env.RECOLTE = '1'; });
import type { Vec3 } from '@roader/content';
import { PARTAGE_DEFAUT, type ComDemande, type ComReponse, type PartagePosition, type Snap } from '@roader/protocol';
import { comDe } from '../apps/server/src/communication.ts';
import { DISCRET, PERTE, VUE } from '../apps/server/src/partage.ts';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc; beforeAll(async () => { b = await banc(2671); }, 60_000); afterAll(async () => { await b.fermer(); });
const P = () => b.serveur.partie, ou = (v: Voyageur): Vec3 => P().posMonde(P().sessions.get(v.id)!);
/** Tout ce qui arrive, sauf l'annonce d'un départ de véhicule, qui n'en dit que le retrait. */
class Oreille {
  recu: { k: string; m: unknown }[] = []; private n = 9000; private att = new Map<number, (r: ComReponse) => void>();
  constructor(public v: Voyageur) { this.brancher(); }
  brancher() { this.v.room.onMessage('*', (k, m) => { this.recu.push({ k: String(k), m }); }); for (const k of ['snap', 'mod', 'ev', 'pont', 'com']) this.v.room.onMessage(k, (m: unknown) => { this.recu.push({ k, m }); }); this.v.room.onMessage('comres', (m: ComReponse) => this.att.get(m.n)?.(m)); }
  com(c: ComDemande) { const n = ++this.n; return new Promise<ComReponse>((ok) => { this.att.set(n, ok); this.v.room.send('com', { n, c }); }); }
  async partage(qui: PartagePosition) { const r = await this.com({ k: 'partage', qui }); expect(r.ok, r.why).toBe(true); }
  /** Ce qui trahit l'un de ces identifiants pendant ce temps. */
  async fuites(ms: number, ...ids: string[]) { await pause(300); this.recu = []; await pause(ms); expect(this.recu.filter((r) => r.k === 'snap').length).toBeGreaterThan(5); return this.recu.filter((r) => ids.some((i) => JSON.stringify(r.m).includes(i))).map((r) => r.k); }
  joueur(id: string) { const s = this.recu.findLast((r) => r.k === 'snap' && (r.m as Snap).pl.some((q) => q[0] === id))?.m as Snap | undefined; return s?.pl.find((q) => q[0] === id) ?? null; }
}
const aller = (v: Voyageur, de: Voyageur, d: number) => { const w = ou(de); b.placer(v, [w[0] + d, w[1], w[2]]); };
async function deux() {
  const a = await Voyageur.arriver(2671), z = await Voyageur.arriver(2671), oa = new Oreille(a), oz = new Oreille(z), u = a.voiture().id; await oa.com({ k: 'bonjour' }); await oz.com({ k: 'bonjour' }); if (!P().sessions.get(a.id)!.siege) { b.pres(a, u); await a.faire({ k: 'monter', module: u, seat: 0 } as never); }
  return { a, z, oa, oz, u, async fin() { await a.partir(); await z.partir(); } };
}

test.runIf(PARTAGE_DEFAUT === 'tous')('par défaut, tout est partagé : un inconnu lointain voit le joueur et son véhicule', async () => {
  const { a, z, oz, u, fin } = await deux(); aller(z, a, 5000); const f = await oz.fuites(2600, a.id, u); expect(f).toContain('snap'); expect(oz.joueur(a.id)![8] & DISCRET).toBe(0); expect(z.modules.has(u)).toBe(true); await fin();
}, 60_000);

test('« personne » : plus rien ne part au loin, ni le joueur ni son véhicule, et tout revient à portée de vue', async () => {
  const { a, z, oa, oz, u, fin } = await deux(); aller(z, a, 5000); await oa.partage('tous'); await jusqua(() => z.modules.has(u), 'connu'); await oa.partage('personne'); await jusqua(() => !z.modules.has(u), 'véhicule retiré'); expect(await oz.fuites(2600, a.id, u)).toEqual([]);
  // le véhicule change au loin : toujours rien
  const m = P().etat.modules.get(u)!; P().majModule(m); await a.faire({ k: 'klaxon', on: true } as never); await a.faire({ k: 'klaxon', on: false } as never); expect(await oz.fuites(600, a.id, u)).toEqual([]);
  // tout près : visible dans le monde, avec la mention « hors de la carte »
  aller(z, a, 120); await jusqua(() => z.modules.has(u), 'véhicule de retour'); await oz.fuites(500, a.id); expect(oz.joueur(a.id)![8] & DISCRET).toBe(DISCRET);
  // pas de clignotement à la limite
  aller(z, a, (VUE + PERTE) / 2); await pause(300); expect(z.modules.has(u)).toBe(true); aller(z, a, PERTE + 60); await jusqua(() => !z.modules.has(u), 'perdu de vue'); aller(z, a, (VUE + PERTE) / 2); await pause(300); expect(z.modules.has(u)).toBe(false);
  // son propre véhicule reste connu, et le choix se retire
  expect(a.modules.has(u)).toBe(true); await oa.partage('tous'); await jusqua(() => z.modules.has(u), 'partagé de nouveau'); expect(await oz.fuites(2600, a.id)).toContain('snap'); await fin();
}, 90_000);

test('« personne » : l’arrivée d’un inconnu et sa reconnexion n’en disent pas plus', async () => {
  const { a, z, oa, u, fin } = await deux(); await oa.partage('personne'); aller(z, a, 5000); await jusqua(() => !z.modules.has(u), 'retiré'); await z.partir(); await z.entrer(); expect(ou(z)[0] - ou(a)[0]).toBeGreaterThan(PERTE); expect(JSON.stringify(z.hello.modules)).not.toContain(u); expect(JSON.stringify(z.hello.ponts)).not.toContain(u); await fin();
}, 60_000);

test('« mes amis » : l’ami et le contact voient, l’inconnu non ; « Rejoindre » suit la même règle', async () => {
  const { a, z, oa, oz, u, fin } = await deux(), c = await Voyageur.arriver(2671, a.hello.invite), oc = new Oreille(c); await oc.com({ k: 'bonjour' }); await oa.partage('amis'); aller(z, a, 5000); aller(c, a, 5000);
  expect(await oz.fuites(1500, a.id, u)).toEqual([]); expect(await oc.fuites(2600, a.id, u)).toContain('snap'); expect(c.modules.has(u)).toBe(true);
  // c'est le carnet de celui qui partage qui compte, pas celui du curieux
  const n = (id: string) => comDe(P())!.tels.get(id)!.numero; expect((await oz.com({ k: 'contact', numero: n(a.id) })).ok).toBe(true); expect(await oz.fuites(1500, a.id, u)).toEqual([]);
  expect((await oa.com({ k: 'contact', numero: n(z.id) })).ok).toBe(true); expect(await oz.fuites(2600, a.id, u)).toContain('snap');
  await oa.partage('personne'); expect(await oc.fuites(1500, a.id, u)).toEqual([]); const r = await c.envoyer({ k: 'rejoindre', player: a.id }); expect(r.ok).toBe(false); expect(r.why).toMatch(/ne partage pas/); await c.partir(); await fin();
}, 90_000);

test('un joueur bloqué ne voit rien, dans les deux sens, même ami et même si tout est partagé', async () => {
  const { a, z, oa, oz, u, fin } = await deux(); await oa.partage('tous'); await oz.partage('tous'); b.fiche(a).friends.push(z.id); b.fiche(z).friends.push(a.id); aller(z, a, 5000); expect(await oz.fuites(1500, a.id)).toContain('snap');
  await oa.com({ k: 'bloquer', id: z.id, on: true }); expect((await oz.fuites(1800, a.id, u))).toEqual([]); expect(await oa.fuites(1800, z.id)).toEqual([]); expect((await z.envoyer({ k: 'rejoindre', player: a.id })).ok).toBe(false);
  await oa.com({ k: 'bloquer', id: z.id, on: false }); expect(await oz.fuites(1800, a.id)).toContain('snap'); await fin();
}, 90_000);

test('un passager qui ne partage pas cache aussi le convoi où il se trouve, sauf à son propriétaire', async () => {
  const { a, z, oz, u, fin } = await deux(), c = await Voyageur.arriver(2671), oc = new Oreille(c); await oc.com({ k: 'bonjour' }); const s = P().sessions.get(c.id)!, q = P().corps(u)!.lay.seats.find((x) => !x.driver)!; s.siege = { module: u, seat: q.id }; s.walk.aboard = null; aller(z, a, 5000);
  await oc.partage('personne'); expect(await oz.fuites(1800, a.id, c.id, u)).toEqual([]); expect(a.modules.has(u)).toBe(true); await c.partir(); await fin();
}, 60_000);

test('la récolte et l’appel à la CB ne disent pas où l’on est', async () => {
  const { a, z, oa, oz, fin } = await deux(); await oa.partage('personne'); aller(z, a, 2500); await pause(300); oz.recu = [];
  P().evenement({ k: 'recolte-fin', player: a.id, id: 'x', ok: false, matiere: null, n: 0 }, ou(a), 300); await pause(200); expect(oz.recu.filter((r) => r.k === 'ev')).toEqual([]);
  // au volant tous les deux, sur le même canal : l'appel s'entend, sans la place
  const v = z.voiture().id, w = ou(a); P().sim.setPose(P().corps(v)!, { p: [w[0] + 1200, w[1] + 60, w[2]], q: [0, 0, 0, 1] }); const s = P().sessions.get(z.id)!; s.walk.aboard = null; s.siege = { module: v, seat: 0 }; await pause(200); oz.recu = []; await a.faire({ k: 'radio', text: 'Quelqu’un dans le coin ?' } as never).catch(() => {}); comDe(P())!.radio(P().sessions.get(a.id)!, 'Merci !' as never); await pause(400);
  const l = oz.recu.filter((r) => r.k === 'ev').map((r) => r.m as { k: string; from?: string; p?: Vec3 }).filter((e) => e.k === 'radio' && e.from === a.id); for (const e of l) expect(e.p).toBeUndefined(); expect(l.length).toBeGreaterThan(0); await fin();
}, 60_000);

test('le choix est gardé au redémarrage, et un choix inconnu est refusé', async () => {
  const { a, z, oa, fin } = await deux(); await oa.partage('personne'); expect((await oa.com({ k: 'partage', qui: 'tout' as never })).ok).toBe(false); await fin(); await b.redemarrer(); expect(comDe(P())!.partage(a.id)).toBe('personne'); expect(comDe(P())!.partage(z.id)).toBe(PARTAGE_DEFAUT); expect(P().partage.voit(z.id, a.id)).toBe(false);
}, 60_000);

test('un inconnu, un ami et une personne bloquée écoutent ensemble : chacun ne reçoit que ce que le choix permet', async () => {
  const { a, z, oa, oz, u, fin } = await deux(), ami = await Voyageur.arriver(2671, a.hello.invite), exclu = await Voyageur.arriver(2671, a.hello.invite), om = new Oreille(ami), ox = new Oreille(exclu);
  for (const o of [om, ox]) await o.com({ k: 'bonjour' }); await oa.com({ k: 'bloquer', id: exclu.id, on: true }); for (const v of [z, ami, exclu]) aller(v, a, 5000);
  for (const [qui, inconnu, lie] of [['tous', true, true], ['amis', false, true], ['personne', false, false]] as const) {
    await oa.partage(qui); const [i, m, x] = await Promise.all([oz, om, ox].map((o) => o.fuites(2600, a.id, u))); expect([qui, i!.includes('snap'), m!.includes('snap'), x]).toEqual([qui, inconnu, lie, []]); if (!inconnu) expect(i).toEqual([]); if (!lie) expect(m).toEqual([]);
    expect([z, ami, exclu].map((v) => v.modules.has(u))).toEqual([inconnu, lie, false]);
  }
  await ami.partir(); await exclu.partir(); await fin();
}, 90_000);

test('ni le prix de retour, ni un gisement qui baisse, ni la qualité de la radio ne donnent une distance', async () => {
  const { a, z, oa, oz, u, fin } = await deux(), E = b.serveur.etat; await oa.partage('personne'); const i = E.creerObjet('tasse', z.id, { at: 'module', module: u, p: [0, 0.5, 0], yaw: 0, on: null }, '#ffffff', 'Essai'), prix = new Set<number | undefined>();
  for (const d of [2000, 9900, 10100, 25000]) { aller(z, a, d); const l = P().departs.lister(P().sessions.get(z.id)!).find((q) => q.id === i.id)!; expect(l.chez).toBeTruthy(); expect(l.p).toBeUndefined(); prix.add(l.prix); } expect(prix.size).toBe(1);
  // un gisement baisse près de la personne cachée : rien au loin, à jour en approchant, oublié en repartant
  const w = ou(a), g = 'g:essai:1'; aller(z, a, 5000); await pause(700); oz.recu = []; E.gisements[g] = { r: 0, t: P().t, h: 50, x: w[0], z: w[2] } as never; const dits = () => oz.recu.filter((r) => r.k === 'gisement').map((r) => r.m).filter((m) => (m as { id: string }).id === g); await pause(1200); expect(dits()).toEqual([]);
  await z.partir(); await z.entrer(); expect(z.hello.gisements[g]).toBeUndefined(); oz.brancher(); aller(z, a, 300); await jusqua(() => dits().length, 'gisement appris'); expect(dits()).toContainEqual({ id: g, reste: 0 }); oz.recu = []; aller(z, a, 5000); await jusqua(() => dits().length, 'gisement oublié'); expect(dits()).toContainEqual({ id: g, reste: null });
  delete E.gisements[g]; const com = comDe(P())! as unknown as { jauge(e: string, p: string, f: number): number }; expect(new Set([0.83, 0.88, 0.96].map((f) => com.jauge(z.id, a.id, f))).size).toBe(1); expect(com.jauge(a.id, z.id, 0.83)).toBe(0.83); await fin();
}, 90_000);

test('mon objet posé au loin par une personne cachée : je sais chez qui, pas où, et je peux le rappeler', async () => {
  const { a, z, oa, oz, fin } = await deux(), E = b.serveur.etat, s = P().sessions.get(a.id)!; await oa.partage('personne'); aller(z, a, 5000); s.siege = null; const w = ou(a), i = E.creerObjet('tasse', z.id, { at: 'monde', p: [w[0], w[1], w[2]], yaw: 0 } as never, '#ffffff', 'Essai'); P().deplacer(i, { at: 'main', player: a.id });
  oz.recu = []; const X = Math.round(w[0] + 3); P().deplacer(i, { at: 'monde', p: [X, w[1], w[2]], yaw: 0 } as never); P().majObjet(i); await pause(900); const l = z.items.get(i.id)!; expect(l.loc).toMatchObject({ at: 'poche', player: a.id }); expect(l.emprunt?.q).toBe(a.id); expect(oz.recu.filter((r) => JSON.stringify(r.m).includes(`[${X},`)).map((r) => r.k)).toEqual([]);
  const d = P().departs.lister(P().sessions.get(z.id)!).find((q) => q.id === i.id)!; expect([d.p, d.lieu, d.chez]).toEqual([undefined, undefined, b.fiche(a).name]); await z.partir(); await z.entrer(); oz.brancher(); expect(z.hello.items.find((q) => q.id === i.id)!.loc.at).toBe('poche');
  // elle partage de nouveau, ou l'on arrive sur place : l'objet est là
  await oa.partage('tous'); await jusqua(() => z.items.get(i.id)?.loc.at === 'monde', 'place rendue'); await oa.partage('personne'); await jusqua(() => z.items.get(i.id)?.loc.at === 'poche', 'place cachée'); aller(z, a, 200); await jusqua(() => z.items.get(i.id)?.loc.at === 'monde', 'vu sur place'); aller(z, a, 5000); await jusqua(() => z.items.get(i.id)?.loc.at === 'poche', 'reparti');
  expect((await z.envoyer({ k: 'rappeler', item: i.id } as never)).ok).toBe(true); expect(i.loc.at).toBe('consigne'); await fin();
}, 90_000);

test('le bac dit qu’un demi-module est installé, sans nommer qui se cache', async () => {
  const { a, z, oa, oz, fin } = await deux(), E = b.serveur.etat, avant = structuredClone(E.bac); await oa.partage('personne'); aller(z, a, 5000); E.bac.slots = [{ item: 'x', by: a.id, name: b.fiche(a).name }, null]; oz.recu = []; P().bac.montrer(); await pause(300); expect(z.bac.slots[0]).toMatchObject({ by: '', name: '' }); expect(a.bac.slots[0]!.name).toBe(b.fiche(a).name); Object.assign(E.bac, avant); P().bac.montrer(); await fin();
}, 60_000);

test('vingt joueurs tous cachés, avec amis et contacts : un instantané reste léger', async () => {
  const l: Voyageur[] = []; for (let i = 0; i < 20; i++) l.push(await Voyageur.arriver(2671)); const com = comDe(P())! as unknown as { tel(id: string): { partage?: string; contacts: Set<string>; bloques: Set<string> }; secret: boolean | null }, w = ou(l[0]!); const ids = l.map((v) => v.id);
  l.forEach((v, i) => { b.placer(v, [w[0] + i * 260, w[1], w[2]]); b.fiche(v).friends.push(...ids.filter((_, k) => k % 3 === i % 3 && k !== i)); }); const mesure = async () => { await pause(1500); const j = P() as unknown as { instantane(): void }, t: number[] = []; for (let k = 0; k < 120; k++) { const d = performance.now(); j.instantane(); t.push(performance.now() - d); if (k % 10 === 9) await pause(5); } t.sort((x, y) => x - y); return [t[60]!, t[108]!].map((x) => +x.toFixed(2)); };
  const ouvert = await mesure(); for (const [i, id] of ids.entries()) { const t = com.tel(id); t.partage = i % 2 ? 'amis' : 'personne'; for (const k of ids) if (k !== id) t.contacts.add(k); t.bloques.add(ids[(i + 1) % 20]!); } com.secret = null; const cache = await mesure();
  console.log(`COÛT médiane et neuf sur dix, en ms : tous partagent ${ouvert.join(' / ')}, tous cachés ${cache.join(' / ')}`); expect(cache[0]!).toBeLessThan(8); for (const v of l) await v.partir();
}, 120_000);
