/** Le décor se prend : chaque modèle est prenable ou nommé dans les exceptions, un seul exemplaire existe, et la place se regarnit loin des regards. */
import { readdirSync, readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; process.env.RECOLTE = '1'; });
import { CATALOGUE, DECOR, estFixe, itemDef, PLAFOND_DECOR, lieuDecor, prenable, RESTE, TEINTABLES, type ItemKey, type Vec3 } from '@roader/content';
import { RAPIER, Sim, WALK_GROUPS } from '@roader/physics';
import { actif } from '@roader/world';
import { centreDecor, cleDecor, poseDessus } from '../packages/world/src/decor-pris.ts';
import { emprise, FICHES_DECOR, type Objet } from '../packages/world/src/habillage.ts';
import { habillageDe, LEGERS } from '../packages/world/src/habillage.monde.ts';
import type { MondeGen } from '../packages/world/src/gen/index.ts';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc, A: Voyageur, B: Voyageur;
beforeAll(async () => { b = await banc(2597); A = await Voyageur.arriver(b.port); B = await Voyageur.arriver(b.port); }, 240_000); afterAll(() => b.fermer());
const D = () => b.serveur.partie.decor, J = 24 * 3_600_000;
interface But { lieu: string; o: Objet; p: Vec3; k: string; r: number }
let liste: But[] | null = null; const servis = new Set<string>();
/** Objets de décor autour du départ, en coordonnées locales. */
function autour(): But[] {
  if (liste) return liste; const g = actif!.gen as MondeGen, S = habillageDe(g), a = g.premiereSoiree().arrivee.aire; return liste = S.autour(a.x, a.z, 900).flatMap((e) => { const H = S.lieu(e.id); return (H?.objets ?? []).flatMap((o): But[] => { if (o.src !== 'habillage' || !prenable(o.cle) || poseDessus(o, H!.objets).length) return []; const c = centreDecor(o)!, T = itemDef(prenable(o.cle)!).size; return [{ lieu: e.id, o, p: [c[0] - actif!.ox, c[1], c[2] - actif!.oz], k: cleDecor(o, actif!.ox, actif!.oz)!, r: Math.hypot(T[0], T[2]) / 2 }]; }); });
}
/** Un objet encore à sa place, que l'on peut approcher à pied. */
function but(ok: (q: But) => boolean): But { const P = b.serveur.partie, q = autour().find((e) => !servis.has(e.k) && ok(e) && (P.chargerSol(e.p), Math.abs((P.sol([e.p[0] + e.r + 1, e.p[1] + 0.5, e.p[2]], 1, 2) ?? 1e9) - e.p[1]) < 0.8)); if (!q) throw new Error('aucun objet de décor ici'); servis.add(q.k); return q; }
function devant(v: Voyageur, q: But, d = 1) { const P = b.serveur.partie, p: Vec3 = [q.p[0] + q.r + d, q.p[1] + 0.15, q.p[2]]; P.chargerSol(p); P.mettreAPied(P.sessions.get(v.id)!, p); }
const acte = (q: But) => ({ k: 'ramasser' as const, lieu: q.lieu, cle: q.o.cle, x: q.p[0], y: q.p[1], z: q.p[2] });
const annonces = (v: Voyageur, la: boolean) => v.evs.flatMap((e) => (e.k === 'retires' && e.la === la ? e.l : []));
const leger = (q: But) => itemDef(q.o.cle as ItemKey).mass < 25 && !(DECOR as Record<string, readonly unknown[]>)[q.o.cle]?.[3];
const plein = (s: Sim, q: But) => s.touche([q.p[0], q.p[1] + Math.min(0.45, FICHES_DECOR[q.o.cle]!.b[4]! * q.o.ech[1] * 0.6), q.p[2]], [0, 0, 0, 1], new RAPIER.Cuboid(0.03, 0.03, 0.03), WALK_GROUPS);

describe('ce qui se prend', () => {
  it('chaque modèle de décor est prenable, ou reste en place pour une raison écrite', () => {
    const sans = Object.keys(FICHES_DECOR).filter((k) => !prenable(k) && !(k in RESTE) && !(k in CATALOGUE && estFixe(k as ItemKey))); expect(sans).toEqual([]);
    expect(Object.keys(RESTE).filter((k) => prenable(k))).toEqual([]); expect(Object.keys({ ...DECOR, ...RESTE }).filter((k) => !FICHES_DECOR[k])).toEqual([]); expect(Object.keys(RESTE).length).toBeLessThan(35); });
  it('un objet pris garde la couleur qu’il avait dans le décor : seuls les modèles teintables prennent une teinte', () => {
    const D0 = new URL('../apps/client/public/models/habillage/', import.meta.url), oui = new Set<string>(); for (const f of readdirSync(D0).filter((e) => e.endsWith('.glb'))) { const d = readFileSync(new URL(f, D0)), n = d.readUInt32LE(12), j = JSON.parse(d.subarray(20, 20 + n).toString()), pal: number[][] | undefined = j.extras?.palette; if (!pal) continue; for (const nd of j.nodes) { const k = /^(.*)_l0$/.exec(nd.name ?? '')?.[1]; if (!k) continue; const a = j.accessors[j.meshes[nd.mesh].primitives[0].attributes.POSITION], o = 28 + n + (j.bufferViews[a.bufferView].byteOffset ?? 0) + (a.byteOffset ?? 0); for (let e = 0; e < a.count; e++) if (pal[d.readInt16LE(o + e * 8 + 6)]![8]! > 0) { oui.add(k); break; } } }
    expect([...TEINTABLES].sort()).toEqual([...oui].sort());
  });
  it('chaque fiche a les dimensions de son modèle, un nom, un poids, et ne vaut rien', () => {
    for (const [k, [label, kg, bo]] of Object.entries(DECOR)) { const f = FICHES_DECOR[k]!.b; bo.forEach((v, i) => expect(Math.abs(v - f[i]!), k).toBeLessThan(0.002)); expect(label.length, k).toBeGreaterThan(2); expect(kg, k).toBeGreaterThan(0); if (!(k in CATALOGUE)) { const d = itemDef(k as ItemKey); expect(d.value, k).toBe(0); expect(Math.min(...d.size), k).toBeGreaterThan(0); } } });
});
describe('volumes retirés, sur des tuiles complétées pour l’essai', () => {
  const T = 256, H = 900, /* haut dans le ciel : rien d'autre n'y touche */ pas = (s: Sim) => s.step(() => null), la = (s: Sim, x: number, y: number, z: number) => s.touche([x, y, z], [0, 0, 0, 1], new RAPIER.Cuboid(0.02, 0.02, 0.02), WALK_GROUPS);
  const voir = (s: Sim, x: number, z: number) => { while (!s.focus([[x, z]], 40, 99)); pas(s); };
  /** Volumes ajoutés aux vraies tuiles : sept nombres pour un solide, dix pour un léger. */
  function avec(l: number[][], f: () => void) {
    const A = actif as unknown as { tuile(i: number, j: number, v?: boolean): { solides: Float32Array; legers: Float32Array } | null }, de = A.tuile;
    A.tuile = (i, j, v) => { const t = de.call(A, i, j, v); if (!t) return t; const ici = (n: number) => l.filter((e) => e.length === n && Math.floor(e[0]! / T) === i && Math.floor(e[2]! / T) === j).flatMap((e) => e.map((q, k) => (k === 0 || k === 8 ? q - i * T : k === 2 || k === 9 ? q - j * T : q))); return { ...t, solides: Float32Array.from([...t.solides, ...ici(7)]), legers: Float32Array.from([...t.legers, ...ici(10)]) }; };
    try { f(); } finally { A.tuile = de; }
  }
  it('deux objets empilés de même centre : un seul part, l’autre reste, à chaud comme au rechargement', () => avec([[100, H + 0.5, 100, 0.3, 0.4, 0.5, 0.4], [100, H + 1.4, 100, 0.3, 0.3, 0.4, 0.3]], () => {
    for (const avant of [false, true]) { const s = new Sim(); if (!avant) voir(s, 100, 100); s.retirer('haut', 100, H + 1, 100); if (avant) voir(s, 100, 100); else pas(s); expect(la(s, 100, H + 1.4, 100)).toBe(false); expect(la(s, 100, H + 0.5, 100)).toBe(true); s.retirer('bas', 100, H, 100); pas(s); expect(la(s, 100, H + 0.5, 100)).toBe(false); s.remettre('haut'); s.remettre('bas'); pas(s); expect(la(s, 100, H + 0.5, 100) && la(s, 100, H + 1.4, 100)).toBe(true); } }), 60_000);
  it('tout près d’un bord de tuile, même si la clé arrondie tombe de l’autre côté', () => avec([[T - 0.002, H + 0.5, 100, 0, 0.4, 0.5, 0.4], [T + 0.2, H + 0.5, 104, 0, 0.4, 0.5, 0.4]], () => {
    for (const avant of [false, true]) { const s = new Sim(); if (!avant) voir(s, T, 100); s.retirer('a', T, H, 100); s.retirer('b', T + 0.2, H, 104); if (avant) voir(s, T, 100); else pas(s); expect(la(s, T, H + 0.5, 100) || la(s, T + 0.2, H + 0.5, 104)).toBe(false); s.remettre('a'); s.remettre('b'); pas(s); expect(la(s, T, H + 0.5, 100) && la(s, T + 0.2, H + 0.5, 104)).toBe(true); } }), 60_000);
  it('retiré puis remis avant l’arrivée de la tuile : rien ne manque', () => avec([[100, H + 0.5, 100, 0, 0.4, 0.5, 0.4]], () => { const s = new Sim(); s.retirer('a', 100, H, 100); s.remettre('a'); voir(s, 100, 100); expect(la(s, 100, H + 0.5, 100)).toBe(true); }), 60_000);
  it('renversé, puis pris, puis revenu : de nouveau debout, une seule fois', () => avec([[100, H + 0.4, 100, 0, 0.3, 0.4, 0.3, 12, 100, 100]], () => {
    const s = new Sim(); voir(s, 100, 100); expect(la(s, 100, H + 0.4, 100)).toBe(true); s.coucher({ x: 100, z: 100, vx: 3, vz: 0, kg: 12 }); pas(s); expect(la(s, 100, H + 0.4, 100)).toBe(false); s.retirer('a', 100, H, 100); pas(s); s.remettre('a'); pas(s); expect(la(s, 100, H + 0.4, 100)).toBe(true); expect(s.couches.size).toBe(0); s.retirer('a', 100, H, 100); pas(s); expect(la(s, 100, H + 0.4, 100), 'un seul volume').toBe(false); }), 60_000);
});
describe('dans le monde partagé', () => {
  it('à deux sur le même objet, un seul l’emporte ; il disparaît pour tous, et pour qui arrive après', async () => {
    const q = but(leger); devant(A, q); devant(B, q, 1.3); const [r1, r2] = await Promise.all([A.envoyer(acte(q)), B.envoyer(acte(q))]); expect([r1.ok, r2.ok].filter(Boolean).length, `${r1.why} / ${r2.why}`).toBe(1); const v = r1.ok ? A : B;
    const i = v.tenu()!; expect(i.def).toBe(q.o.cle); expect(i.ramasse).toBe(q.k); await jusqua(() => annonces(A, true).includes(q.k) && annonces(B, true).includes(q.k), 'annoncé aux deux'); expect([...b.serveur.etat.objets.values()].filter((e) => e.ramasse === q.k).length).toBe(1);
    const C = await Voyageur.arriver(b.port); devant(C, q, 2); await jusqua(() => annonces(C, true).includes(q.k), 'annoncé à qui arrive après'); expect((await C.envoyer(acte(q))).ok).toBe(false); await C.partir(); await v.faire({ k: 'consigne', item: i.id }); }, 120_000);
  it('le serveur ne croit pas un objet inventé, trop loin, ou qui porte autre chose', async () => {
    const q = but(leger); devant(A, q, 12); expect((await A.envoyer(acte(q))).why).toMatch(/loin/); devant(A, q); expect((await A.envoyer({ ...acte(q), x: q.p[0] + 0.7 })).ok).toBe(false); expect((await A.envoyer({ ...acte(q), cle: 'corniche' })).ok).toBe(false); expect(A.tenu()).toBeUndefined();
    const g = actif!.gen as MondeGen, S = habillageDe(g); for (const e of S.autour(g.premiereSoiree().arrivee.aire.x, g.premiereSoiree().arrivee.aire.z, 900)) { const H = S.lieu(e.id), o = H?.objets.find((k) => k.src === 'habillage' && prenable(k.cle) && poseDessus(k, H.objets).length); if (!o) continue; const c = emprise(o)!, y = centreDecor(o)![1], T: But = { lieu: e.id, o, p: [c.x - actif!.ox, y, c.z - actif!.oz], k: '', r: Math.hypot(c.hx, c.hz) }; devant(A, T, 0.6); expect((await A.envoyer(acte(T))).why).toMatch(/Débarrassez|loin/); return; } }, 120_000);
  it('un objet plein n’arrête plus personne une fois pris, même après rechargement, et redevient plein à son retour', async () => {
    const q = but((e) => leger(e) && e.o.solide && FICHES_DECOR[e.o.cle]!.b[4]! > 0.5), P = b.serveur.partie; devant(A, q); expect(plein(P.sim, q), q.o.cle).toBe(true); await A.faire(acte(q)); expect(plein(P.sim, q)).toBe(false);
    const n = new Sim(); n.retirer(q.k, ...lieuDecor(q.k)); while (!n.focus([[q.p[0], q.p[2]]], 60, 99)); n.step(() => null); /* un volume neuf ne se voit qu'après un pas */ const sol = n.rayon([q.p[0] + q.r + 0.6, q.p[1] + 2, q.p[2]], [0, -1, 0], 4); expect(sol, 'tuile bien chargée').toBeTruthy(); expect(plein(n, q), 'tuile chargée après').toBe(false); n.remettre(q.k); n.step(() => null); expect(plein(n, q), 'remis').toBe(true); await A.faire({ k: 'consigne', item: A.tenu()!.id });
    // un banc, une table : ils arrêtent aussi les véhicules, et passent par l'autre canal
    const g = but((e) => e.o.solide && !LEGERS[e.o.cle] && FICHES_DECOR[e.o.cle]!.b[4]! > 0.5 && /^(banc_fonte|table_piquenique|futs_palette|servante|jardiniere_pierre|bac_bois|palettes_pile)$/.test(e.o.cle)), avant = plein(P.sim, g); expect(avant, g.o.cle).toBe(true); P.sim.retirer(g.k, ...lieuDecor(g.k)); await pause(60); expect(plein(P.sim, g)).toBe(false); P.sim.remettre(g.k); await jusqua(() => plein(P.sim, g), 'banc de nouveau plein'); }, 120_000);
  it('un objet de joueur posé sur un meuble du décor : le meuble ne part pas de dessous', async () => {
    const q = but((e) => leger(e) && itemDef(e.o.cle as ItemKey).size[1] > 0.35); devant(A, q); const v = b.serveur.etat.creerObjet('valise' as ItemKey, B.id, { at: 'monde', p: [q.p[0], q.p[1] + itemDef(q.o.cle as ItemKey).size[1], q.p[2]], yaw: 0 }, '#888888', 'Essai');
    expect((await A.envoyer(acte(q))).ok).toBe(false); expect(A.tenu()).toBeFalsy(); b.serveur.etat.oublier('objets', v.id); expect((await A.envoyer(acte(q))).ok).toBe(true); await A.faire({ k: 'consigne', item: A.tenu()!.id });
  });
  it('deux joueurs vident un lieu ensemble : chaque objet part une fois, rien ne se perd ni ne se double, même après un redémarrage', async () => {
    const e0 = b.serveur.etat, libres = autour().filter((q) => leger(q) && !servis.has(q.k)), n = new Map<string, number>(); for (const q of libres) n.set(q.lieu, (n.get(q.lieu) ?? 0) + 1); const lieu = [...n].sort((p, q) => q[1] - p[1])[0]![0], tous = libres.filter((q) => q.lieu === lieu).slice(0, 24), avant = new Set([...e0.objets.values()].filter((i) => i.ramasse).map((i) => i.id)); let pris = 0, doubles = 0;
    for (const q of tous) { servis.add(q.k); if (e0.decor[q.k]) continue; devant(A, q); devant(B, q); const [r, s] = await Promise.all([A.envoyer(acte(q)), B.envoyer(acte(q))]); if (r.ok && s.ok) doubles++; if (r.ok || s.ok) pris++; for (const v of [A, B]) if (v.tenu()) await v.faire({ k: 'consigne', item: v.tenu()!.id }); await pause(500); /* au rythme d'un vrai joueur : le serveur refuse les rafales */ }
    expect(doubles).toBe(0); expect(pris).toBeGreaterThan(5); const neufs = () => [...b.serveur.etat.objets.values()].filter((i) => i.ramasse && !avant.has(i.id)); expect(neufs().length).toBe(pris); expect(new Set(neufs().map((i) => i.ramasse)).size).toBe(pris);
    const sA = A.session, sB = B.session; await b.redemarrer(); A = await Voyageur.arriver(b.port, undefined, sA); B = await Voyageur.arriver(b.port, undefined, sB); expect(neufs().length).toBe(pris); expect(neufs().every((i) => b.serveur.etat.decor[i.ramasse!])).toBe(true); await pause(3000);
  }, 90_000);
  it('reposé à sa place, il redevient du décor', async () => {
    const q = but((e) => leger(e) && e.o.depot !== 4 && Math.max(...itemDef(e.o.cle as ItemKey).size) < 1.2 && e.o.y - (b.serveur.partie.chargerSol(e.p), b.serveur.partie.sol(e.p, 0.9, 1.2) ?? 1e9) < 0.05); devant(A, q); await A.faire(acte(q)); const id = A.tenu()!.id, y = b.serveur.partie.sol(q.p, 0.9, 1.2)!, r = await A.envoyer({ k: 'poser', item: id, module: null, p: [q.p[0], y, q.p[2]], yaw: q.o.yaw, on: null });
    expect(r.why, `${q.o.cle} ${r.ok}`).toMatch(/Remis/); expect(b.serveur.etat.objets.has(id)).toBe(false); expect(b.serveur.etat.decor[q.k]).toBeUndefined(); await jusqua(() => annonces(B, false).includes(q.k) || annonces(A, false).includes(q.k), 'retour annoncé'); }, 120_000);
  it('le plafond refuse d’en prendre un de plus, et n’enlève rien', async () => {
    const q = but(leger), l = Array.from({ length: PLAFOND_DECOR }, () => b.serveur.etat.creerObjet('valise' as ItemKey, B.id, { at: 'consigne', player: B.id }, '#888888', 'Essai', { ramasse: 'x@0,0,0' })); devant(B, q); expect((await B.envoyer(acte(q))).why).toMatch(/déjà 60/); for (const i of l) { expect(b.serveur.etat.objets.has(i.id)).toBe(true); b.serveur.etat.oublier('objets', i.id); } }, 60_000);
  it('prendre, redémarrer, attendre le retour : un seul exemplaire à cette place, et l’objet pris reste au joueur', async () => {
    const q = but((e) => leger(e) && e.o.solide), t = Date.now(); devant(A, q); await A.faire(acte(q)); const id = A.tenu()!.id; await A.faire({ k: 'consigne', item: id }); const sA = A.session, sB = B.session; await b.redemarrer(); A = await Voyageur.arriver(b.port, undefined, sA); B = await Voyageur.arriver(b.port, undefined, sB);
    expect(b.serveur.etat.decor[q.k]).toBeTruthy(); devant(A, q); expect(plein(b.serveur.partie.sim, q), 'toujours absent').toBe(false); expect((await A.envoyer(acte(q))).ok).toBe(false); D().maintenant = () => t + 4 * J; const tour = () => { for (let k = 0; k < 21; k++) D().veiller(); };
    tour(); expect(b.serveur.etat.decor[q.k], 'jamais sous les yeux de quelqu’un').toBeTruthy(); const P = b.serveur.partie, loin = (v: Voyageur) => { const p: Vec3 = [q.p[0] + 900, 0, q.p[2] + 900]; P.chargerSol(p); P.mettreAPied(P.sessions.get(v.id)!, [p[0], (P.sol([p[0], 400, p[2]], 1, 800) ?? 60) + 0.1, p[2]]); }; loin(A); loin(B);
    const pose = b.serveur.etat.creerObjet('valise' as ItemKey, A.id, { at: 'monde', p: [...q.p], yaw: 0 }, '#888888', 'Essai'); tour(); expect(b.serveur.etat.decor[q.k], 'jamais sur un objet posé').toBeTruthy(); b.serveur.etat.oublier('objets', pose.id);
    tour(); expect(b.serveur.etat.decor[q.k]).toBeUndefined(); tour(); for (const v of [A, B]) { await pause(60); const e = v.evs.filter((w) => w.k === 'retires' && w.l.includes(q.k)).pop(); expect(!e || e.k === 'retires' && !e.la, 'parti loin puis revenu : l’objet ne reste pas caché chez ce joueur').toBe(true); } expect(b.serveur.etat.objets.get(id)!.owner).toBe(A.id); expect([...b.serveur.etat.objets.values()].filter((e) => e.ramasse === q.k).length).toBe(1); await pause(30); }, 180_000);
});
