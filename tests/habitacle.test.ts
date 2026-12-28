/** Habitacle de bout en bout, par le réseau : monter, échanger, déposer, garnir ; deux joueurs, coupure, reconnexion, anciennes parties. */
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { CATALOGUE, FINITION_LABEL, GARNITURES, MODELES, montageHabitacle, placesPour, POSTE_LABEL, REVETEMENTS, ZONE_LABEL, zonesRevetement, defaultSpec, specModele, type CatalogueKey, type CleModele, type ItemKey, type PlaceHabitacle } from '@roader/content';
import { PONTS, pontMonde } from '@roader/world';
import { banc, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc; beforeAll(async () => { b = await banc(2593); }, 60_000); afterAll(() => b.fermer());
const P = () => b.serveur.partie, E = () => b.serveur.etat;
async function chantier() {
  const a = await Voyageur.arriver(b.port), id = a.voiture().id, c = a.caravane().id, m = () => E().modules.get(id)!; await a.faire({ k: 'descendre' }); b.pres(a, id, [1.6, 0, -2.3]); await pause(1200); await a.faire({ k: 'deteler', rear: c });
  const caler = async () => { b.surPont(id); await pause(900); b.pres(a, id, [1.7, 0, 0.6]); }; await caler();
  const donner = (def: ItemKey, v: Voyageur = a) => { const i = E().creerObjet(def, v.id, { at: 'main', player: v.id }, '#8a4f2a', 'Essai'); P().majObjet(i); return i; };
  return { a, id, c, m, caler, donner, tenu: (v: Voyageur = a) => E().tenu(v.id), auDepot: (v: Voyageur = a) => { const i = E().tenu(v.id)!; P().deplacer(i, { at: 'consigne', player: v.id }); return i; }, monter: (place: PlaceHabitacle, item: string | null, v: Voyageur = a) => v.envoyer({ k: 'equiper', module: id, place, item }) };
}
/** Rien de perdu, rien en double : chaque pièce affichée est un objet installé à cette place, et réciproquement. */
function coherent() {
  const vus = new Set<string>();
  for (const m of E().modules.values()) for (const [place, q] of Object.entries(m.e.habitacle?.pieces ?? {})) { const i = E().objets.get(q!.id)!; expect(i, place).toBeTruthy(); expect(i.loc).toEqual({ at: 'installe', site: `habitacle:${m.e.id}:${place}` }); expect(i.def).toBe(q!.def); expect(vus.has(i.id)).toBe(false); vus.add(i.id); }
  for (const i of E().objets.values()) if (i.loc.at === 'installe' && i.loc.site.startsWith('habitacle:')) expect(vus.has(i.id), `${i.def} installé nulle part`).toBe(true);
}
const couper = async () => { E().sauver = async () => {}; await b.redemarrer(); };

test('tables : noms courts, couleurs lisibles, clés uniques par menu', () => {
  for (const [k, g] of Object.entries(GARNITURES)) { expect(g.nom.length, k).toBeLessThanOrEqual(20); expect(POSTE_LABEL).toHaveProperty(g.poste); expect(FINITION_LABEL).toHaveProperty(g.finition); for (const c of g.couleurs) expect(c).toMatch(/^#[0-9a-f]{6}$/); expect(g.couleurs.length === 2, k).toBe(g.finition === 'deux_tons' || g.couleurs.length === 2); expect(g.prix).toBeGreaterThan(0); }
});
test('tout se monte sur tout : chaque pièce a une place dans chaque véhicule', () => {
  const pieces = (Object.keys(CATALOGUE) as CatalogueKey[]).filter((k) => ['siege', 'banquette', 'volant', 'pommeau'].includes(montageHabitacle(k)?.poste ?? '')); expect(pieces.length).toBe(54);
  for (const k of Object.keys(MODELES) as CleModele[]) if (MODELES[k].auto) for (const d of pieces) expect(placesPour(specModele(k), d), `${d} sur ${k}`).not.toEqual([]);
});

test('revêtements : tables propres, toute caisse fermée ordinaire s’habille', () => {
  for (const [k, g] of Object.entries(REVETEMENTS)) { expect(g.nom.length, k).toBeLessThanOrEqual(24); expect(ZONE_LABEL).toHaveProperty(g.zone); expect(FINITION_LABEL).toHaveProperty(g.finition); for (const c of g.couleurs) expect(c).toMatch(/^#[0-9a-f]{6}$/); if (g.motif && !['lambris', 'hongrie'].includes(g.motif)) expect(g.couleurs.length, `${k} : dessin sans seconde couleur`).toBe(2); }
  for (const k of ['caravane', 'cuisine', 'atelier'] as const) expect(zonesRevetement(defaultSpec(k)).length).toBe(4); expect(zonesRevetement(defaultSpec('utilitaire'))).toEqual([]);
});
describe('montage par le réseau', () => {
  test('monter, échanger, déposer ; la pièce quitte les mains et y revient', async () => {
    const h = await chantier(), { a, id, m, monter } = h, n = () => [...E().objets.values()].filter((i) => i.owner === a.id).length; expect(m().e.habitacle).toBeUndefined();
    const v1 = h.donner('volant_bois'), total = n() + 1; expect((await monter('conducteur', v1.id)).why).toMatch(/se monte ici : volant/); expect((await monter('volant', v1.id)).ok).toBe(true); expect(h.tenu()).toBeFalsy(); expect(a.modules.get(id)!.habitacle!.pieces!.volant!.def).toBe('volant_bois'); coherent();
    const v2 = h.donner('volant_chaine'); expect(n()).toBe(total); expect((await monter('volant', v2.id)).why).toMatch(/dans vos mains/); expect(h.tenu()!.id).toBe(v1.id); coherent();
    expect((await monter('volant', null)).why).toMatch(/mains pleines/); h.auDepot(); expect((await monter('volant', null)).ok).toBe(true); expect(h.tenu()!.id).toBe(v2.id); expect(m().e.habitacle).toBeUndefined(); expect((await a.envoyer({ k: 'equiper', module: id, place: 'volant', item: null })).why).toMatch(/d’origine/); expect(n()).toBe(total); coherent(); await a.partir();
  }, 60_000);
  test('banquette et sièges se partagent les mêmes places', async () => {
    const h = await chantier(), { a, monter } = h, s1 = h.donner('siege_plisse'); await monter('conducteur', s1.id); const s2 = h.donner('siege_rotin'); await monter('passager', s2.id); const q = h.donner('banquette_avant');
    expect((await monter('avant', q.id)).why).toMatch(/Déposez d’abord : siège conducteur et siège passager/); expect(h.tenu()!.id).toBe(q.id); h.auDepot(); await monter('passager', null); h.auDepot(); P().deplacer(q, { at: 'main', player: a.id });
    expect((await monter('avant', q.id)).ok).toBe(true); expect(h.tenu()!.id).toBe(s1.id); expect(Object.keys(h.m().e.habitacle!.pieces!)).toEqual(['avant']); coherent(); expect((await monter('passager', s1.id)).ok).toBe(true); expect(h.tenu()!.id).toBe(q.id); coherent(); await a.partir();
  }, 60_000);
  test('refus : hors du pont, pièce d’un autre, véhicule d’un autre, siège occupé, objet quelconque ; rien ne bouge', async () => {
    const h = await chantier(), { a, id, monter } = h, c = await Voyageur.arriver(b.port, a.hello.invite); await c.faire({ k: 'descendre' }); b.pres(c, id, [-1.7, 0, 0.6]);
    const v = h.donner('volant_cuir', c); expect((await monter('volant', v.id, c)).why).toMatch(/Seul/); expect((await monter('volant', v.id)).ok).toBe(false); expect(v.loc).toEqual({ at: 'main', player: c.id });
    const bol = h.donner('faitout' as ItemKey); expect((await monter('volant', bol.id)).why).toMatch(/ne se monte pas/); h.auDepot(); expect((await a.envoyer({ k: 'equiper', module: h.c, place: 'volant', item: null })).ok).toBe(false); expect((await a.envoyer({ k: 'equiper', module: id, place: 'toit', item: null })).ok).toBe(false);
    const s = h.donner('siege_plisse'); await c.envoyer({ k: 'assoir', module: id, seat: 1 }); if (P().sessions.get(c.id)!.siege) { expect((await monter('passager', s.id)).why).toMatch(/assis/); }
    P().sessions.get(c.id)!.siege = null; P().poserConvoi(E().convoi(id), [{ p: pontMonde(PONTS[0]!, 0, 0.1, 40), q: [0, 0, 0, 1] }]); await pause(900); b.pres(a, id, [1.7, 0, 0.6]); expect((await monter('conducteur', s.id)).why).toMatch(/pont élévateur/); expect(h.tenu()!.id).toBe(s.id); expect(h.m().e.habitacle).toBeUndefined(); coherent(); await a.partir(); await c.partir();
  }, 60_000);
  test('deux demandes en même temps : une seule pièce en place, l’autre dans les mains', async () => {
    const h = await chantier(), { a, monter } = h, v = h.donner('volant_nacre'), r = await Promise.all([monter('volant', v.id), monter('volant', v.id), monter('volant', null)]); expect(r[0]!.ok).toBe(true); expect(r[1]!.ok).toBe(false); expect(r[2]!.ok).toBe(true); expect(h.tenu()!.id).toBe(v.id); coherent(); await a.partir();
  }, 60_000);
  test('coupure sèche pendant le montage, puis reconnexion : une seule place pour chaque pièce', async () => {
    const h = await chantier(), { a, id, m, monter } = h, s = h.donner('siege_capitonne'); await monter('conducteur', s.id); const p = h.donner('pommeau_huit'); await E().sauver();
    const vrai = monter('pommeau', p.id).catch(() => null); await couper(); await vrai; coherent(); expect(m().e.habitacle!.pieces!.conducteur!.id).toBe(s.id); expect(E().objets.has(p.id)).toBe(true); expect(E().objets.get(p.id)!.loc.at).toBe(m().e.habitacle!.pieces!.pommeau ? 'installe' : E().objets.get(p.id)!.loc.at);
    await a.entrer(); await pause(400); expect(a.modules.get(id)!.habitacle!.pieces!.conducteur!.def).toBe('siege_capitonne'); if (P().sessions.get(a.id)!.siege) await a.faire({ k: 'descendre' }); await h.caler(); const t = h.tenu(); if (t) h.auDepot(); expect((await monter('conducteur', null)).ok).toBe(true); expect(h.tenu()!.id).toBe(s.id); coherent(); await a.partir();
  }, 90_000);
  test('véhicule cédé : la pièce suit, et revient à son nouveau propriétaire', async () => {
    const h = await chantier(), { a, monter, m } = h, v = h.donner('volant_fils'); await monter('volant', v.id); const c = await Voyageur.arriver(b.port, a.hello.invite); await c.faire({ k: 'descendre' }); m().e.owner = c.id; P().majModule(m(), true); b.pres(c, h.id, [-1.7, 0, 0.6]);
    expect((await monter('volant', null)).ok).toBe(false); expect((await monter('volant', null, c)).ok).toBe(true); expect(E().objets.get(v.id)!.owner).toBe(c.id); expect(h.tenu(c)!.id).toBe(v.id); coherent(); await a.partir(); await c.partir();
  }, 60_000);
  test('garnitures : payées une fois, refusées sans le sou, gardées après une coupure, gratuites à ôter', async () => {
    const h = await chantier(), { a, id, m } = h, f = b.fiche(a), g = GARNITURES.planche_noyer; f.credits = 10; f.mat = 9; const va = (poste: string, cle: string | null) => a.envoyer({ k: 'garnir', module: id, poste, cle });
    expect((await va('planche', 'planche_noyer')).why).toMatch(/crédits/); expect(m().e.habitacle).toBeUndefined(); f.credits = 100; expect((await va('siege', 'planche_noyer')).why).toMatch(/ailleurs/); expect((await va('planche', 'inconnue')).ok).toBe(false); expect(f.credits).toBe(100);
    expect((await va('planche', 'planche_noyer')).ok).toBe(true); expect([f.credits, f.mat]).toEqual([100 - g.prix, 9 - g.mat]); expect((await va('planche', 'planche_noyer')).ok).toBe(false); expect(f.credits).toBe(100 - g.prix);
    await couper(); expect(m().e.habitacle).toEqual({ garnitures: { planche: 'planche_noyer' } }); await a.entrer(); await pause(400); if (P().sessions.get(a.id)!.siege) await a.faire({ k: 'descendre' }); await h.caler(); const reste = b.fiche(a).credits; /* la halle découverte a pu rapporter sa prime */ expect((await va('planche', null)).ok).toBe(true); expect(m().e.habitacle).toBeUndefined(); expect(b.fiche(a).credits).toBe(reste); await a.partir();
  }, 90_000);
  test('revêtements : la caravane s’habille sur le pont, un ami le voit, un tiers ne peut pas, tout survit à une coupure', async () => {
    const h = await chantier(), { a, id, c } = h, f = b.fiche(a), g = REVETEMENTS.mur_feuillage, k = () => E().modules.get(c)!; f.credits = 100; f.mat = 9; const va = (module: string, zone: string, cle: string | null, v = a) => v.envoyer({ k: 'revetir', module, zone, cle } as never);
    expect((await va(id, 'mur', 'mur_feuillage')).why).toMatch(/paroi/); { const v = h.m(), q = v.e.pose; P().poserConvoi([v], [{ p: [q.p[0] + 14, q.p[1] + 0.3, q.p[2] + 14], q: q.q }]); } b.surPont(c); await pause(900); b.pres(a, c, [1.7, 0, 0.6]); await pause(300); f.credits = 100; // la halle découverte a pu rapporter sa prime
    expect((await va(c, 'sol', 'mur_feuillage')).why).toMatch(/ailleurs/); expect((await va(c, 'mur', 'inconnu')).ok).toBe(false); expect(f.credits).toBe(100);
    const ami = await Voyageur.arriver(b.port, a.hello.invite); await ami.faire({ k: 'descendre' }); b.pres(ami, c, [1.7, 0, 0.2]); expect((await va(c, 'mur', 'mur_feuillage', ami)).ok).toBe(false);
    const r = await va(c, 'mur', 'mur_feuillage'); expect(r.ok, r.why).toBe(true); expect([f.credits, f.mat]).toEqual([100 - g.prix, 9 - g.mat]); expect((await va(c, 'mur', 'mur_feuillage')).ok).toBe(false); await pause(300); expect(ami.modules.get(c)!.revetements).toEqual({ mur: 'mur_feuillage' });
    await ami.partir(); await couper(); expect(k().e.revetements).toEqual({ mur: 'mur_feuillage' }); await a.entrer(); await pause(400); if (P().sessions.get(a.id)!.siege) await a.faire({ k: 'descendre' }); b.surPont(c); await pause(900); b.pres(a, c, [1.7, 0, 0.6]); expect((await va(c, 'mur', null)).ok).toBe(true); expect(k().e.revetements).toBeUndefined(); await a.partir();
  }, 90_000);
});
