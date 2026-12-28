/** Récolte : un gisement pour tous, le serveur seul juge, rien en double, rien de perdu. */
import { afterAll, beforeAll, expect, test } from 'vitest';
import { CASE_CARTE, GISEMENT, MATIERE, poidsLot, RECETTES, SAC_KG, VRAC_KG, type GenreGisement } from '@roader/content';
import { FLATS, flat, type Gisement } from '@roader/world';
import { ajouterSac, outiller } from '../apps/server/src/recolte.ts';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';

const G = flat('garage'), O = { x: G.x - 14, y: G.y, z: G.z + 10 };
const g = (n: number, genre: GenreGisement, dx = 0): Gisement => ({ id: `g:0,0:${n}`, genre, x: O.x + dx, y: O.y, z: O.z, yaw: 0 });
const L = [g(1, 'rebuts'), g(2, 'ballots', 1), g(3, 'transfo', -1), g(4, 'cables', 0.5), g(5, 'carcasse', -0.5)];
let b: Banc; const brancher = () => { b.serveur.partie.recolte.autour = (x, z, r) => L.filter((q) => Math.hypot(q.x - x, q.z - z) < r); };
beforeAll(async () => { process.env.RECOLTE = '1'; b = await banc(2748); brancher(); }, 30000); afterAll(() => b.fermer());
const venir = async (v: Voyageur) => { await v.envoyer({ k: 'descendre' }); b.placer(v, [O.x, O.y, O.z]); await pause(300); };
const fin = (v: Voyageur, depuis: number, joueur = v.id) => jusqua(() => v.evs.slice(depuis).find((e) => e.k === 'recolte-fin' && e.player === joueur) as { ok: boolean; n: number } | undefined, 'fin du geste', 10_000);
const cueillir = async (v: Voyageur, id: string) => { const d = v.evs.length; await v.faire({ k: 'recolter', gisement: id }); return fin(v, d); };

test('un geste mené au bout donne, un geste interrompu ne donne rien, une demande répétée ne compte qu’une fois', async () => {
  const a = await Voyageur.arriver(b.port); expect(a.me.recolte).toBeUndefined(); await a.faire({ k: 'descendre' }); b.placer(a, [G.x + 30, G.y, G.z]); await pause(200); expect((await a.envoyer({ k: 'recolter', gisement: 'g:0,0:1' })).ok).toBe(false); await venir(a);
  const d = a.evs.length; await a.faire({ k: 'recolter', gisement: 'g:0,0:1' }); await a.faire({ k: 'recolter', gisement: 'g:0,0:1' }); expect((await fin(a, d)).ok).toBe(true); await pause(300); expect(a.evs.slice(d).filter((e) => e.k === 'recolte-fin').length).toBe(1);
  const n = a.me.recolte!.sac.ferraille!; expect(n).toBeGreaterThanOrEqual(1); expect(n).toBeLessThanOrEqual(2); expect(b.serveur.etat.gisements['g:0,0:1']!.r).toBe(GISEMENT.rebuts.charges - 1);
  const e = a.evs.length; await a.faire({ k: 'recolter', gisement: 'g:0,0:1' }); b.placer(a, [O.x + 2.5, O.y, O.z]); expect((await fin(a, e)).ok).toBe(false); expect(a.me.recolte!.sac.ferraille).toBe(n); expect(b.serveur.etat.gisements['g:0,0:1']!.r).toBe(GISEMENT.rebuts.charges - 1); await a.partir();
}, 30000);
test('coupure en plein geste : rien de gagné, rien d’ôté, puis tout survit au redémarrage', async () => {
  const a = await Voyageur.arriver(b.port); await venir(a); expect((await cueillir(a, 'g:0,0:2')).ok).toBe(true); const sac = { ...a.me.recolte!.sac }, r = b.serveur.etat.gisements['g:0,0:2']!.r; await a.faire({ k: 'recolter', gisement: 'g:0,0:2' }); await a.partir(); await pause(2200);
  expect(b.serveur.etat.gisements['g:0,0:2']!.r).toBe(r); expect(b.fiche(a).recolte!.sac).toEqual(sac); await b.redemarrer(); brancher(); await a.entrer(); expect(a.me.recolte!.sac).toEqual(sac); expect(a.hello.gisements['g:0,0:2']).toBe(r); expect(a.hello.carte.length).toBeGreaterThan(0); await a.partir();
}, 30000);
test('deux personnes sur le même gisement : le total donné ne dépasse jamais les charges', async () => {
  const a = await Voyageur.arriver(b.port), c = await Voyageur.arriver(b.port); await venir(a); await venir(c); const D = GISEMENT.cables, E = b.serveur.etat; for (const v of [a, c]) b.fiche(v).recolte = { sac: {}, outil: 2 };
  let oks = 0; for (let i = 0; i < 4; i++) { const da = a.evs.length, dc = c.evs.length, r = await Promise.all([a.envoyer({ k: 'recolter', gisement: 'g:0,0:4' }), c.envoyer({ k: 'recolter', gisement: 'g:0,0:4' })]); if (!r.some((q) => q.ok)) break; if (r[0].ok) oks += +(await fin(a, da)).ok; if (r[1].ok) oks += +(await fin(c, dc)).ok; }
  expect(oks).toBe(D.charges); expect(E.gisements['g:0,0:4']!.r).toBe(0); expect((await a.envoyer({ k: 'recolter', gisement: 'g:0,0:4' })).ok).toBe(false);
  // il ne repousse pas sous les yeux de quelqu'un, puis revient une fois seul
  E.gisements['g:0,0:4']!.t -= 100 * 3600_000; E.gisements['g:0,0:4']!.p! -= 100 * 3600_000; b.serveur.partie.recolte.repousser(); expect(E.gisements['g:0,0:4']).toBeDefined(); for (const v of [a, c]) b.placer(v, [G.x + 400, G.y, G.z]); await pause(200); b.serveur.partie.recolte.repousser(); expect(E.gisements['g:0,0:4']).toBeUndefined(); await a.partir(); await c.partir();
}, 40000);
test('outil exigé, sac plein, bacs du véhicule, établi, et les anciens matériaux intacts', async () => {
  const a = await Voyageur.arriver(b.port), v = a.voiture(), f = b.fiche(a); await venir(a); const mat = a.me.mat; expect((await a.envoyer({ k: 'recolter', gisement: 'g:0,0:5' })).ok).toBe(false); expect((await a.envoyer({ k: 'transformer', quoi: 'trousse', n: 1 })).ok).toBe(false);
  f.recolte = { sac: { cuivre: SAC_KG }, outil: 1 }; expect((await a.envoyer({ k: 'recolter', gisement: 'g:0,0:1' })).ok).toBe(false); expect((await a.envoyer({ k: 'recolter', gisement: 'g:0,0:3' })).ok).toBe(false);
  b.pres(a, v.id); await pause(300); await a.faire({ k: 'vrac', module: v.id, sens: 'charger' }); await pause(150); expect(a.modules.get(v.id)!.vrac).toEqual({ cuivre: SAC_KG }); expect(poidsLot(a.me.recolte!.sac)).toBe(0); expect(b.serveur.partie.corps(v.id)!.load).toBeGreaterThanOrEqual(SAC_KG * MATIERE.cuivre.kg);
  f.recolte!.sac = { ferraille: 30 }; await a.faire({ k: 'vrac', module: v.id, sens: 'charger' }); await pause(150); expect(poidsLot(a.modules.get(v.id)!.vrac)).toBeLessThanOrEqual(VRAC_KG.utilitaire); expect(f.recolte!.sac.ferraille! + a.modules.get(v.id)!.vrac!.ferraille!).toBe(30);
  // établi : le sac d'abord, puis les bacs du véhicule garé à côté
  b.surPont(v.id); await pause(300); b.pres(a, v.id); await pause(300); f.recolte!.sac = { ferraille: 4, bois: 2, tissu: 2 }; const credits = a.me.credits, avant = { ...b.serveur.etat.modules.get(v.id)!.e.vrac! }; await a.faire({ k: 'transformer', quoi: 'trousse', n: 1 }); await pause(150);
  const apres = a.modules.get(v.id)!.vrac!; expect([avant.ferraille! - apres.ferraille!, avant.cuivre! - apres.cuivre!]).toEqual([2, 3]); expect(poidsLot(a.me.recolte!.sac)).toBe(0); expect(a.me.recolte!.outil).toBe(2); expect(a.me.credits).toBe(credits - RECETTES.trousse.credits); expect((await a.envoyer({ k: 'transformer', quoi: 'trousse', n: 1 })).ok).toBe(false);
  f.recolte!.sac = { bois: 10 }; await a.faire({ k: 'transformer', quoi: 'materiaux_bois', n: 2 }); await pause(150); expect(a.me.mat).toBe(mat + 4); expect(a.me.recolte!.sac.bois).toBeUndefined(); expect((await a.envoyer({ k: 'transformer', quoi: 'materiaux_bois', n: 20 })).ok).toBe(false); await a.partir();
}, 30000);
test('partie d’avant le voile : lieux du carnet, garage et véhicules dévoilés à la première connexion, une seule fois', async () => {
  const a = await Voyageur.arriver(b.port), v = a.voiture(), f = b.fiche(a), cle = (x: number, z: number) => `${Math.floor(x / CASE_CARTE)},${Math.floor(z / CASE_CARTE)}`; await a.partir(); await pause(200);
  const loin = [...FLATS].sort((p, q) => Math.hypot(q.x - G.x, q.z - G.z) - Math.hypot(p.x - G.x, p.z - G.z))[0]!, k = cle(loin.x, loin.z); expect(f.carte).not.toContain(k);
  // la fiche telle qu'elle était enregistrée avant : un carnet, aucune carte
  delete f.carte; delete f.carteReprise; f.journal.push({ key: 'lieu-' + loin.id, text: loin.label, done: true, at: 1 }, { key: 'lieu-disparu', text: 'Lieu disparu', done: true, at: 1 }); b.serveur.etat.sale('joueurs', f.id); const credits = f.credits; await b.redemarrer(); brancher(); await a.entrer();
  const m = b.serveur.etat.modules.get(v.id)!.e.pose.p; for (const q of [k, cle(G.x, G.z), cle(m[0], m[2])]) expect(a.hello.carte).toContain(q); expect(new Set(a.hello.carte).size).toBe(a.hello.carte.length); expect(a.me.credits).toBe(credits);
  // une seule fois : ce qui manque ensuite ne revient pas tout seul, et la marque survit au redémarrage
  await a.partir(); const g2 = b.fiche(a); expect(g2.carteReprise).toBe(true); g2.carte = g2.carte!.filter((q) => q !== k); b.serveur.etat.sale('joueurs', g2.id); await b.redemarrer(); brancher(); await a.entrer(); expect(a.hello.carte).not.toContain(k); await a.partir();
}, 40000);
test('récolte coupée, le réglage par défaut : rien de montré, rien d’accepté, rien d’écrit ; rallumée, tout revient', async () => {
  const a = await Voyageur.arriver(b.port), v = a.voiture(), f = b.fiche(a); f.recolte = { sac: { bois: 3 }, outil: 1 }; b.serveur.etat.sale('joueurs', f.id); await a.partir(); delete process.env.RECOLTE;
  try {
    await b.redemarrer(); brancher(); const E = b.serveur.etat, avant = JSON.stringify(E.gisements); expect(E.recolteOuverte).toBe(false); await a.entrer(); const n = await Voyageur.arriver(b.port), fn = b.fiche(n), carte = JSON.stringify(b.fiche(a).carte);
    expect([n.hello.recolte, n.hello.gisements, n.hello.carte]).toEqual([false, {}, []]); expect(a.me.recolte).toBeUndefined(); await venir(n); await pause(1500);
    for (const q of [{ k: 'recolter', gisement: 'g:0,0:1' }, { k: 'transformer', quoi: 'materiaux_bois', n: 1 }]) expect((await n.envoyer(q)).ok).toBe(false); b.pres(a, v.id); await pause(300); expect((await a.envoyer({ k: 'vrac', module: v.id, sens: 'charger' })).ok).toBe(false);
    expect(outiller(b.serveur.partie, fn)).toBe(''); expect(ajouterSac(b.serveur.partie, fn, { bois: 2 })).toEqual({}); b.serveur.partie.recolte.repousser();
    expect([fn.recolte, fn.carte, fn.carteReprise]).toEqual([undefined, undefined, undefined]); expect(JSON.stringify(E.gisements)).toBe(avant); expect(JSON.stringify(b.fiche(a).carte)).toBe(carte); expect(b.fiche(a).recolte).toEqual({ sac: { bois: 3 }, outil: 1 }); await n.partir(); await a.partir();
  } finally { process.env.RECOLTE = '1'; }
  await b.redemarrer(); brancher(); await a.entrer(); expect(a.hello.recolte).toBe(true); expect(a.me.recolte).toEqual({ sac: { bois: 3 }, outil: 1 }); await a.partir();
}, 40000);
