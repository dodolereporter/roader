/** Changer de moteur de bout en bout, par le réseau : le payer en jouant, sortir l'ancien, poser le nouveau, démarrer ; et tout ce qui peut mal tourner en route. */
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { craftCost, muet, pieceMeca, type ItemKey } from '@roader/content';
import { flat, PONTS, pontMonde } from '@roader/world';
import { GRACE_PRET, veillerPrets } from '../apps/server/src/prets.ts';
import { banc, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc; beforeAll(async () => { b = await banc(2587); }, 60_000); afterAll(() => b.fermer());
const P = () => b.serveur.partie, E = () => b.serveur.etat, ATTENTE = 5 * 60_000;
/** Un voyageur à pied, fourgon dételé et calé sur le pont, capot ouvert. */
async function atelier() {
  const a = await Voyageur.arriver(b.port), u = a.voiture(), c = a.caravane(), id = u.id, m = () => E().modules.get(id)!.e.meca!; await a.faire({ k: 'descendre' }); b.pres(a, id, [1.6, 0, -2.3]); await pause(1500); await a.faire({ k: 'deteler', rear: c.id });
  const devant = (v: Voyageur = a, x = 0) => b.pres(v, id, [x, 0, u.spec.len / 2 + 0.9]), caler = async () => { b.surPont(id); await pause(1000); devant(); if (!m()?.capot) await a.faire({ k: 'capot', module: id, open: true }); }; await caler();
  return { a, id, m, devant, caler, tenu: (v: Voyageur = a) => E().tenu(v.id), auSol: async (v: Voyageur = a) => { const i = E().tenu(v.id)!; P().deplacer(i, { at: 'consigne', player: v.id }); await E().sauver(); return i; } };
}
type Chantier = Awaited<ReturnType<typeof atelier>>;
const liberer = async (h: Chantier) => { const l = []; for (const quoi of ['batterie', 'radiateur'] as const) { await h.a.faire({ k: 'deposer', module: h.id, quoi }); l.push(await h.auSol()); } return l; };
/** Rien de perdu, rien en double : chaque pièce posée est un objet installé dans cette baie, et réciproquement. */
function coherent() {
  const vus = new Set<string>();
  for (const m of E().modules.values()) { const k = m.e.meca; if (!k) continue; for (const [g, q] of Object.entries({ moteur: k.moteur, radiateur: k.radiateur, batterie: k.batterie, courroie: k.courroie, alternateur: k.alternateur, bougies: k.bougies })) if (q?.id) { const i = E().objets.get(q.id)!; expect(i, `${g} sans objet`).toBeTruthy(); expect(i.loc).toEqual({ at: 'installe', site: 'capot:' + m.e.id }); expect(vus.has(q.id), `${g} posé deux fois`).toBe(false); vus.add(q.id); } }
  for (const i of E().objets.values()) if (i.loc.at === 'installe' && i.loc.site.startsWith('capot:')) expect(vus.has(i.id), `${i.def} installé nulle part`).toBe(true);
}
const moteurs = (joueur: string) => [...E().objets.values()].filter((i) => i.owner === joueur && pieceMeca(i.def)?.genre === 'moteur');
/** Coupure sèche : plus rien ne s'écrit, seul ce qui était déjà en base revient. */
const couper = async () => { E().sauver = async () => {}; await b.redemarrer(); };

describe('changement de moteur complet', () => {
  test('payé en jouant : épaves, établi, dépose, pose, puis il roule', async () => {
    const h = await atelier(), { a, id, m } = h, f = b.fiche(a), g = flat('garage'); f.credits = 500; /* quelques annonces déjà honorées */
    const liste: ItemKey[] = ['moteur_camion60', 'mec_radiateur_grand', 'mec_batterie'], prix = liste.map(craftCost).reduce((x, y) => ({ credits: x.credits + y.credits, mat: x.mat + y.mat }), { credits: 0, mat: 0 }); expect(prix.credits, 'payable après quelques annonces').toBeLessThanOrEqual(f.credits);
    b.auBoitier(a); expect((await a.envoyer({ k: 'fabriquer', def: 'moteur_camion60' })).why).toMatch(/matériaux/);
    let tours = 0; while (f.mat < prix.mat) { tours++; expect(tours).toBeLessThan(6); for (const spot of ['epave-1', 'epave-2', 'epave-3']) { b.placer(a, [g.x, g.y, g.z]); await a.faire({ k: 'fouiller', spot }); if (h.tenu()) await h.auSol(); expect((await a.envoyer({ k: 'fouiller', spot })).why).toMatch(/Déjà fouillée/); f.fouilles[spot]! -= ATTENTE; await pause(150); } }
    console.log(`Prix : ${prix.credits} crédits, ${prix.mat} matériaux ; ${tours} tournées des épaves, soit ${(tours - 1) * 5} minutes d'attente`);
    const avant = { credits: f.credits, mat: f.mat }, neufs: string[] = []; b.auBoitier(a); for (const def of liste) { await a.faire({ k: 'fabriquer', def }); neufs.push((await h.auSol()).id); } expect({ credits: avant.credits - f.credits, mat: avant.mat - f.mat }).toEqual(prix);
    h.devant(); await liberer(h); await a.faire({ k: 'deposer', module: id, quoi: 'moteur' }); const vieux = await h.auSol(); expect(vieux.def).toBe('moteur_quatre16');
    for (const i of neufs) { P().deplacer(E().objets.get(i)!, { at: 'main', player: a.id }); await a.faire({ k: 'reposer', module: id, item: i }); } expect(m().moteur!.id).toBe(neufs[0]); expect(muet(m())).toBe(null); coherent();
    await a.faire({ k: 'capot', module: id, open: false }); b.pres(a, id, [-1.4, 0, 0.3]); await a.faire({ k: 'assoir', module: id, seat: 0 }); const p0 = P().sim.pose(P().corps(id)!).p; await a.tenir([0, 1, 0, 0, 0, 0], 2500); const p1 = P().sim.pose(P().corps(id)!).p; expect(Math.hypot(p1[0] - p0[0], p1[2] - p0[2])).toBeGreaterThan(2); await a.partir();
  }, 90_000);

  test('refus : moteur encore branché, pas de palan, baie occupée, mains pleines ; rien ne bouge', async () => {
    const h = await atelier(), { a, id, m } = h, r = async (o: object) => { const q = await a.envoyer(o); expect(q.ok).toBe(false); return q.why!; }; const moteur = { k: 'deposer', module: id, quoi: 'moteur' };
    expect(await r(moteur)).toMatch(/batterie/); await a.faire({ k: 'deposer', module: id, quoi: 'batterie' }); expect(await r(moteur)).toMatch(/mains pleines/); await h.auSol(); expect(await r(moteur)).toMatch(/radiateur/); await a.faire({ k: 'deposer', module: id, quoi: 'radiateur' }); await h.auSol();
    // hors du pont, pas de palan
    P().poserConvoi(E().convoi(id), [{ p: pontMonde(PONTS[0]!, 0, 0.1, 40), q: [0, 0, 0, 1] }]); await pause(900); h.devant(); if (!m().capot) await a.faire({ k: 'capot', module: id, open: true }); expect(await r(moteur)).toMatch(/pont élévateur/); expect(m().moteur).toBeTruthy(); await h.caler();
    const gros = E().creerObjet('moteur_six30', a.id, { at: 'main', player: a.id }, '#777b7d', 'Essai'); P().majObjet(gros); expect(await r({ k: 'reposer', module: id, item: gros.id })).toMatch(/Sortez d’abord/); expect(gros.loc.at).toBe('main'); await h.auSol();
    await a.faire({ k: 'deposer', module: id, quoi: 'moteur' }); expect(await r(moteur)).toMatch(/mains pleines/); const i = h.tenu()!; await a.faire({ k: 'reposer', module: id, item: i.id }); expect(m().moteur!.id).toBe(i.id); expect(await r({ k: 'reposer', module: id, item: i.id })).toMatch(/Prenez d’abord|Sortez d’abord/); coherent(); await a.partir();
  }, 60_000);

  test('deux voyageurs sur le même moteur : un seul l’emporte, à la dépose comme à la pose', async () => {
    const h = await atelier(), { a, id, m } = h, c = await Voyageur.arriver(b.port, a.hello.invite); await c.faire({ k: 'descendre' }); await liberer(h); h.devant(a, -0.4); h.devant(c, 0.4); const avant = moteurs(a.id).length;
    const d = await Promise.all([a, c].map((v) => v.envoyer({ k: 'deposer', module: id, quoi: 'moteur' }))); expect(d.filter((q) => q.ok).length, d.map((q) => q.why).join(' / ')).toBe(1); expect(d.find((q) => !q.ok)!.why).toMatch(/baie est vide/); expect(m().moteur).toBe(null); expect(moteurs(a.id).length).toBe(avant + 1);
    const gagne = d[0]!.ok ? a : c, perd = gagne === a ? c : a, i = h.tenu(gagne)!; expect(h.tenu(perd)).toBeFalsy(); expect((await perd.envoyer({ k: 'prendre', item: i.id })).ok).toBe(false); expect((await perd.envoyer({ k: 'reposer', module: id, item: i.id })).ok).toBe(false);
    const autre = E().creerObjet('moteur_diesel21', perd.id, { at: 'main', player: perd.id }, '#6b6f70', 'Essai'); P().majObjet(autre); const p = await Promise.all([gagne.envoyer({ k: 'reposer', module: id, item: i.id }), perd.envoyer({ k: 'reposer', module: id, item: autre.id })]);
    expect(p.filter((q) => q.ok).length, p.map((q) => q.why).join(' / ')).toBe(1); const pose = p[0]!.ok ? i : autre, reste = p[0]!.ok ? autre : i; expect(m().moteur!.id).toBe(pose.id); expect(reste.loc.at).toBe('main'); coherent(); await a.partir(); await c.partir();
  }, 60_000);

  test('coupure sèche au milieu : le moteur est au palan ou dans la baie, jamais les deux, jamais nulle part', async () => {
    const h = await atelier(), { a, id, m } = h; const pieces = (await liberer(h)).map((i) => i.id); await a.faire({ k: 'deposer', module: id, quoi: 'moteur' }); const vieux = h.tenu()!.id, n = moteurs(a.id).length;
    await couper(); coherent(); expect(m().moteur).toBe(null); expect(moteurs(a.id).length).toBe(n); expect(E().objets.get(vieux)).toBeTruthy(); expect(E().objets.get(vieux)!.meca!.organes!.bougies).toBeTruthy(); for (const q of pieces) expect(E().objets.get(q)!.loc.at).toBe('consigne');
    await a.entrer(); await pause(400); if (P().sessions.get(a.id)!.siege) await a.faire({ k: 'descendre' }); await h.caler(); const v = E().objets.get(vieux)!; if (v.loc.at !== 'main') P().deplacer(v, { at: 'main', player: a.id }); await a.faire({ k: 'reposer', module: id, item: vieux });
    await couper(); coherent(); expect(m().moteur!.id).toBe(vieux); expect(moteurs(a.id).length).toBe(n); await a.entrer(); await pause(400); if (P().sessions.get(a.id)!.siege) await a.faire({ k: 'descendre' }); await h.caler(); for (const q of pieces) { P().deplacer(E().objets.get(q)!, { at: 'main', player: a.id }); await a.faire({ k: 'reposer', module: id, item: q }); } expect(muet(m())).toBe(null); coherent(); await a.partir();
  }, 90_000);

  test('coupure pendant qu’un ami tient le moteur : il revient à son propriétaire', async () => {
    const h = await atelier(), { a, id, m } = h, c = await Voyageur.arriver(b.port, a.hello.invite); await c.faire({ k: 'descendre' }); await liberer(h); h.devant(c); await c.faire({ k: 'deposer', module: id, quoi: 'moteur' }); const i = h.tenu(c)!.id, n = moteurs(a.id).length; expect(E().objets.get(i)!.owner).toBe(a.id);
    await couper(); coherent(); const v = E().objets.get(i)!, P = b.serveur.partie; expect(v.owner).toBe(a.id); veillerPrets(P); expect(v.loc, 'cinq minutes pour revenir').toEqual({ at: 'main', player: c.id }); P.ouvert = P.t - GRACE_PRET - 1000; veillerPrets(P); coherent(); expect(v.owner).toBe(a.id); expect(v.loc.at, 'jamais revenu : il est rentré').not.toBe('main'); expect(m().moteur).toBe(null); expect(moteurs(a.id).length).toBe(n);
  }, 60_000);
});
