/** Objets des environs : chacun reçoit ce qui l'entoure et toujours ses affaires, jamais toute la carte. */
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import type { Vec3 } from '@roader/content';
import { surfaceY } from '@roader/world';
import { ENTREE, LOT, SORTIE } from '../apps/server/src/portee.ts';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc; beforeAll(async () => { b = await banc(2591); }, 60_000); afterAll(() => b.fermer());
const P = () => b.serveur.partie, E = () => b.serveur.etat;
const la = (v: Voyageur, d: number): Vec3 => { const p = P().posMonde(P().sessions.get(v.id)!), x = p[0] + d, z = p[2]; return [x, surfaceY(x, z), z]; };
const chaise = (p: Vec3, owner: string | null = null) => { const i = E().creerObjet('chaise', owner, { at: 'monde', p, yaw: 0 }, '#8f2d2d', 'Essai'); P().majObjet(i); return i; };
const aller = (v: Voyageur, p: Vec3) => { b.placer(v, [p[0], p[1] + 0.05, p[2]]); };
const pied = async (invite?: string) => { const v = await Voyageur.arriver(b.port, invite); await v.faire({ k: 'descendre' }); return v; };

test('loin : rien ; en approchant, avant d’être visible ; en s’éloignant, retiré plus loin seulement', async () => {
  const v = await pied(), i = chaise(la(v, ENTREE + 60)), [x, , z] = la(v, 0); await pause(700); expect(v.items.has(i.id)).toBe(false);
  aller(v, [x + 90, surfaceY(x + 90, z), z]); await jusqua(() => v.items.has(i.id), 'arrivée'); expect(ENTREE).toBeGreaterThan(200);
  const milieu = x + ENTREE + 60 - (ENTREE + SORTIE) / 2; for (const d of [0, 3, -3, 2]) { aller(v, [milieu + d, surfaceY(milieu + d, z), z]); await pause(600); expect(v.items.has(i.id), 'entre les deux limites, il reste').toBe(true); }
  const loin = x + ENTREE + 60 - SORTIE - 25; aller(v, [loin, surfaceY(loin, z), z]); await jusqua(() => !v.items.has(i.id), 'départ');
  // il change pendant qu'on est loin : au retour, on a le dernier état, une seule fois
  i.color = '#112233'; P().majObjet(i); await pause(300); expect(v.items.has(i.id)).toBe(false); aller(v, [x + 90, surfaceY(x + 90, z), z]); await jusqua(() => v.items.get(i.id)?.color === '#112233', 'dernier état'); await v.partir();
}, 60000);
test('ses affaires sont connues de partout, celles d’un autre non ; un second joueur a sa propre vue', async () => {
  const v = await pied(), w = await pied(), p = la(v, 1500), mien = chaise(p, v.id), autre = chaise([p[0] + 1, p[1], p[2]]); await jusqua(() => v.items.has(mien.id), 'le sien'); await pause(700); expect(v.items.has(autre.id)).toBe(false); expect(w.items.has(mien.id)).toBe(false);
  aller(w, p); await jusqua(() => w.items.has(mien.id) && w.items.has(autre.id), 'sur place, tout'); expect(v.items.has(autre.id)).toBe(false);
  await v.partir(); await v.entrer(); expect(v.items.has(mien.id), 'après reconnexion').toBe(true); expect(v.items.has(autre.id)).toBe(false); await w.partir(); await w.entrer(); expect(w.items.has(autre.id)).toBe(true); await v.partir(); await w.partir();
}, 60000);
test('le chargement suit son véhicule, meubles garnis compris ; déplacé d’un coup, tout est là avant l’image suivante', async () => {
  const v = await pied(), w = await pied(), c = v.caravane(), dedans = [...v.items.values()].filter((i) => i.loc.at === 'module' && i.loc.module === c.id); expect(dedans.length).toBeGreaterThan(2);
  const p = la(v, 3000); aller(w, p); await jusqua(() => dedans.every((i) => !w.items.has(i.id)), 'loin du convoi'); const l = Array.from({ length: LOT * 3 }, (_, k) => chaise([p[0] - 700 + (k % 20) * 3, p[1], p[2] + Math.floor(k / 20) * 3]));
  const m = E().convoi(c.id), y = surfaceY(p[0] + 40, p[2]); P().poserConvoi(m, m.map((_, k) => ({ p: [p[0] + 40 + k * 9, y + 0.6, p[2]] as Vec3, q: [0, 0, 0, 1] as const as never }))); await jusqua(() => dedans.every((i) => w.items.has(i.id)), 'le convoi arrive avec son chargement'); expect(dedans.every((i) => v.items.has(i.id))).toBe(true);
  let avant = -1; const s = P().sessions.get(w.id)!, envoyer = s.liaison!.envoyer.bind(s.liaison); s.liaison!.envoyer = ((k: never, q: never) => { if ((k as string) === 'snap' && avant < 0 && P().posMonde(s)[0] < p[0] - 600) avant = l.filter((i) => vus.has(i.id)).length; if ((k as string) === 'lot') for (const i of (q as { plus: { id: string }[] }).plus) vus.add(i.id); envoyer(k, q); }) as never; const vus = new Set<string>();
  aller(w, [p[0] - 680, surfaceY(p[0] - 680, p[2]), p[2]]); await jusqua(() => l.every((i) => w.items.has(i.id)), 'tout le lot'); expect(avant, 'envoyés avant la première image de l’arrivée').toBe(l.length); await v.partir(); await w.partir();
}, 60000);
test('l’objet pris par un autre passe de main en main ; échange : ce qui est proposé se voit', async () => {
  const v = await pied(), w = await pied(v.hello.invite), i = E().creerObjet('lampe', v.id, { at: 'main', player: v.id }, '#8f2d2d', 'Essai'); P().majObjet(i); aller(w, la(v, 1)); await jusqua(() => w.items.get(i.id)?.loc.at === 'main', 'tenu, vu de près');
  aller(w, la(v, 900)); await jusqua(() => !w.items.has(i.id), 'loin de celui qui le tient'); aller(w, la(v, 1.2)); await jusqua(() => w.items.has(i.id), 'revenu');
  const loin = chaise(la(v, 2000), v.id); await v.faire({ k: 'troc', with: w.id }); const t = await jusqua(() => v.trade, 'échange'); expect(w.items.has(loin.id)).toBe(false); const r = await v.envoyer({ k: 'offre', trade: t.id, offer: { items: [loin.id], modules: [], credits: 0 } }); if (r.ok) await jusqua(() => w.items.has(loin.id), 'proposé, donc connu'); expect(r.ok, r.why).toBe(true); await v.partir(); await w.partir();
}, 60000);
test('à 130 km/h : un véhicule plein de meubles et un objet porté sont complets avant d’être visibles, latence comprise', async () => {
  // le plus grand objet se voit à 191 m ; 0,2 s de réseau et 0,5 s pour tout afficher font 25 m de plus
  const VU = 191 + 36.2 * 0.7, v = await pied(), w = await pied(), c = v.caravane().id, base = la(w, 0), m = E().convoi(c), lampe = E().creerObjet('lampe', v.id, { at: 'main', player: v.id }, '#8f2d2d', 'Essai'); P().majObjet(lampe);
  for (let k = 0; k < 220; k++) E().creerObjet('tasse', v.id, { at: 'module', module: c, p: [0, 0.6, 0], yaw: 0, on: null }, '#8f2d2d', 'Essai'); const l = E().toutDe(c).map((i) => i.id), y = surfaceY(base[0], base[2]) + 0.6; let complet = 0, tenu = 0;
  const la2 = (d: number) => { P().poserConvoi(m, m.map((_, k) => ({ p: [base[0] + d + k * 8, y, base[2]] as Vec3, q: [0, 0, 0, 1] as const as never }))); b.placer(v, [base[0] + d, y + 1, base[2] + 8]); };
  la2(460); await jusqua(() => l.every((k) => !w.items.has(k)) && !w.items.has(lampe.id), 'hors de portée'); const t0 = performance.now(); for (let d = 460; d > 150;) { d = 460 - 36.2 * (performance.now() - t0) / 1000; la2(d); await pause(50); if (!complet && l.every((k) => w.items.has(k))) complet = d; if (!tenu && w.items.has(lampe.id)) tenu = d; }
  expect(complet, 'véhicule complet').toBeGreaterThan(VU); expect(tenu, 'objet porté').toBeGreaterThan(VU); await v.partir(); await w.partir();
}, 60000);
