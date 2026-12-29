/** Trouvailles : tout objet a une source, les places ne bloquent rien, et le serveur reste seul juge, à deux comme après une coupure. */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; process.env.RECOLTE = '1'; });
import { rareteObjet } from '../packages/content/src/raretes.ts';
import { boitesDe, contenuButin, ENSEMBLES, horsButin, itemDef, itemSize, LEVIERS, poidsButin, tirerButin, TOUS_OBJETS, UNIQUES, type ItemEnt, type ItemKey, type LieuButin, type SpotButin, type Vec3 } from '@roader/content';
import { RAPIER, yawQuat } from '@roader/physics';
import { actif } from '@roader/world';
import { butinAutour } from '../packages/world/src/butin.ts';
import { habillageDe } from '../packages/world/src/habillage.monde.ts';
import type { MondeGen } from '../packages/world/src/gen/index.ts';
import { banc, jusqua, Voyageur, type Banc } from './serveur.outils.ts';

const LIEUX: LieuButin[] = ['garage', 'hangar', 'quai', 'plage', 'motel', 'bourg', 'aire', 'hauteurs', 'phare', 'campagne', 'oasis', 'poste'], BIOMES = ['bocage', 'montagne', 'plaine', 'delta', 'mediterranee', 'plages', 'foret', 'falaises', 'steppe', 'canyon', 'toundra', 'dunes', 'haute', 'volcan', 'saline'];
const spot = (q: Partial<SpotButin>): SpotButin => ({ id: 'x~0', genre: 'sol', p: [0, 0, 0], yaw: 0, dim: [2.7, 2.4, 3.2], lieu: 'bourg', ou: 'Ici', biome: 'bocage', froid: false, loin: 0.5, ...q });
let b: Banc, A: Voyageur, B: Voyageur;
beforeAll(async () => { b = await banc(2593); A = await Voyageur.arriver(b.port); B = await Voyageur.arriver(b.port); }, 240_000); afterAll(() => b.fermer());
const butin = () => b.serveur.partie.butin, veiller = () => butin().veiller();
/** Amène A près d'une place qui convient et attend qu'elle se garnisse. */
async function trouver(ok: (s: SpotButin, i: ItemEnt) => boolean): Promise<{ s: SpotButin; i: ItemEnt }> {
  const g = actif!.gen as MondeGen, S = habillageDe(g), sp = b.serveur.partie.posMonde(b.serveur.partie.sessions.get(A.id)!);
  for (const e of S.autour(sp[0] + actif!.ox, sp[2] + actif!.oz, 2600).filter((q) => (S.lieu(q.id)?.butin?.length ?? 0) > 0)) {
    const L = butinAutour(g, e.x, e.z, e.r + 8, actif!.ox, actif!.oz); if (!L.length) continue; const q = L[0]!; devant(A, q, 1.6); await jusqua(() => { veiller(); return butin().spot(q.id); }, 'places lues', 30_000);
    for (let k = 0; k < 6; k++) { veiller(); await new Promise((r) => setTimeout(r, 30)); } for (const o of L) { const m = butin().materiel().get(o.id); if (m && ok(butin().spot(o.id)!, m.i)) { devant(A, o, 1.6); veiller(); return { s: butin().spot(o.id)!, i: m.i }; } }
  } throw new Error('aucune place');
}
function devant(v: Voyageur, s: SpotButin, d: number) { const p = b.serveur.partie, w = p.sessions.get(v.id)!, q: Vec3 = [s.p[0] + Math.sin(s.yaw) * d, s.p[1] + 0.1, s.p[2] + Math.cos(s.yaw) * d]; p.chargerSol(q); p.mettreAPied(w, q); }
const outil = (v: Voyageur) => b.serveur.partie.majObjet(b.serveur.etat.creerObjet('cle_croix' as ItemKey, v.id, { at: 'main', player: v.id }, '#888888', 'Essai'));

describe('ce que l’on peut trouver', () => {
  it('chaque objet du catalogue a une source, ou une raison écrite de ne pas en avoir', () => {
    const S = LIEUX.flatMap((lieu) => BIOMES.flatMap((biome) => [spot({ lieu, biome, dim: [2.7, 2.4, 3.7] }), spot({ lieu, biome, dim: [0.9, 3.4, 0.7] }), spot({ lieu, biome, genre: 'mur', dim: [2.45, 2.2, 0.9] }), ...boitesDe(lieu).map((boite) => spot({ lieu, biome, genre: 'boite', boite }))]));
    const sans = [...new Set(TOUS_OBJETS)].filter((k) => !horsButin(k) && !S.some((s) => poidsButin(s, k) > 0)); expect(sans).toEqual([]); });
  it('chaque lieu a de quoi ouvrir ; ensembles, pièces uniques et leviers existent', () => {
    for (const l of LIEUX) expect(boitesDe(l).length, l).toBeGreaterThan(1); for (const k of [...ENSEMBLES.flatMap((e) => e.pieces), ...UNIQUES.map((u) => u.def), ...LEVIERS]) { expect(TOUS_OBJETS, k).toContain(k); expect(horsButin(k as ItemKey), k).toBeNull(); } });
  it('chaque région a ses pièces rares, introuvables ailleurs, et l’éloignement les favorise', () => {
    const S = (biome: string, loin: number) => LIEUX.map((lieu) => spot({ lieu, biome, loin })), rare = (k: ItemKey) => !['commun', 'peu commun'].includes(rareteObjet(k) ?? 'commun');
    const vues = new Map(BIOMES.map((q) => [q, new Set(TOUS_OBJETS.filter((k) => rare(k) && S(q, 1).some((s) => poidsButin(s, k) > 0)))])); expect([...vues.values()].filter((v) => v.size > 0).length).toBe(BIOMES.length); expect(new Set([...vues.values()].map((v) => [...v].sort().join())).size).toBe(BIOMES.length);
    const part = (l: number) => { let n = 0, t = 0; for (const q of BIOMES) for (const s of S(q, l)) for (let i = 0; i < 25; i++) { const k = tirerButin(s, (i + 0.5) / 25); if (k) { t++; if (rare(k)) n++; } } return n / t; }, pres = part(0), loin = part(1); expect(loin).toBeGreaterThan(pres * 1.8); expect(loin).toBeLessThan(0.35); }, 60_000);
  it('un contenant n’est jamais vide, ne déborde pas, et se retrouve à l’identique', () => {
    for (const l of LIEUX) for (const boite of boitesDe(l)) for (let n = 0; n < 12; n++) { const s = spot({ lieu: l, genre: 'boite', boite }), c = contenuButin(s, `${l}|${n}`); expect(c.length, boite).toBeGreaterThan(0); expect(contenuButin(s, `${l}|${n}`)).toEqual(c); expect(new Set(c.map((q) => q.rang)).size).toBe(c.length); } });
});
describe('dans le monde', () => {
  it('les places ne changent pas, et rien ne s’y enfonce dans un mur', () => {
    const g = actif!.gen as MondeGen, a = g.premiereSoiree().arrivee.aire, P = b.serveur.partie, l = butinAutour(g, a.x, a.z, 900, actif!.ox, actif!.oz); expect(l.length).toBeGreaterThan(5); expect(butinAutour(g, a.x, a.z, 900, actif!.ox, actif!.oz)).toEqual(l); let gene = 0;
    for (const s of l.filter((q) => q.genre !== 'mur')) { P.chargerSol(s.p); const d = 0.3, y = P.sol([s.p[0] + Math.sin(s.yaw) * d, s.p[1], s.p[2] + Math.cos(s.yaw) * d], 0.9, 1.2); if (y === null || P.sim.touche([s.p[0] + Math.sin(s.yaw) * d, y + 0.4, s.p[2] + Math.cos(s.yaw) * d], yawQuat(s.yaw), new RAPIER.Cuboid(0.2, 0.28, 0.2))) gene++; } expect(gene / l.length).toBeLessThan(0.2); }, 120_000);
  it('un objet posé est partagé : visible des deux, un seul l’emporte, et la place se regarnit plus tard', async () => {
    const { s, i } = await trouver((q, o) => q.genre === 'sol' && itemDef(o.def).mass < 40); devant(B, s, 1.9); veiller(); await jusqua(() => A.items.get(i.id) && B.items.get(i.id), 'vu des deux');
    const [r1, r2] = await Promise.all([A.envoyer({ k: 'prendre', item: i.id }), B.envoyer({ k: 'prendre', item: i.id })]); expect([r1.ok, r2.ok].filter(Boolean).length, `${r1.why} / ${r2.why}`).toBe(1); const v = r1.ok ? A : B;
    expect(b.serveur.etat.objets.get(i.id)!.owner).toBe(v.id); expect(b.serveur.etat.objets.get(i.id)!.butin).toBeUndefined(); expect(b.serveur.etat.butin.pris[s.id]!.n).toBe(1); await v.faire({ k: 'consigne', item: i.id });
    veiller(); expect(butin().materiel().has(s.id)).toBe(false); const t = Date.now(); butin().maintenant = () => t + 80 * 3_600_000; veiller(); expect(butin().materiel().has(s.id), 'jamais sous les yeux').toBe(false); devant(A, s, 75); devant(B, s, 75); veiller(); expect(butin().materiel().has(s.id)).toBe(true); expect(butin().materiel().get(s.id)!.i.id).not.toBe(i.id); butin().maintenant = () => Date.now(); }, 120_000);
  it('un coffre s’ouvre pour tous, chacun y trouve le sien, une seule fois', async () => {
    const { s, i } = await trouver((q) => q.genre === 'boite' && !q.serrure); devant(B, s, 1.9); veiller(); expect((await A.envoyer({ k: 'prendre', item: i.id })).ok).toBe(false); await A.faire({ k: 'utiliser', item: i.id, set: { open: true } }); veiller();
    const dans = (v: Voyageur) => [...v.items.values()].filter((q) => q.butin?.pour && q.loc.at === 'meuble' && q.loc.meuble === i.id); await jusqua(() => dans(A).length && dans(B).length, 'contenus'); expect(dans(A).every((q) => q.butin!.pour === A.id)).toBe(true); expect(dans(B).every((q) => q.butin!.pour === B.id)).toBe(true);
    const n = dans(A).length, o = dans(A)[0]!, restent = dans(A).slice(1).map((q) => `${q.def} ${q.color} ${q.acquis ?? ''}`).sort(); expect((await B.envoyer({ k: 'prendre', item: o.id })).ok).toBe(false); await A.faire({ k: 'prendre', item: o.id }); expect(A.tenu()?.id).toBe(o.id); if (n > 1) expect((await A.envoyer({ k: 'prendre', item: dans(A)[0]!.id })).why).toMatch(/mains pleines/);
    await A.faire({ k: 'consigne', item: o.id }); await A.faire({ k: 'utiliser', item: i.id, set: { open: false } }); await jusqua(() => !dans(A).length, 'refermé'); /* une mise à jour change le tirage : le coffre déjà ouvert garde le sien */ const lieu = (butin() as unknown as { spots: Map<string, SpotButin> }).spots.get(s.id)!; Object.assign(lieu, { chance: 40, plus: 3, lieu: lieu.lieu === 'phare' ? 'hangar' : 'phare' }); await A.faire({ k: 'utiliser', item: i.id, set: { open: true } }); if (n > 1) await jusqua(() => dans(A).length, 'rouvert'); await new Promise((r) => setTimeout(r, 60)); expect(dans(A).length).toBe(n - 1); expect(dans(A).map((q) => `${q.def} ${q.color} ${q.acquis ?? ''}`).sort()).toEqual(restent); await A.faire({ k: 'utiliser', item: i.id, set: { open: false } }); }, 120_000);
  it('un couvercle coincé cède à deux ou avec un outil, jamais seul les mains vides', async () => {
    const { s, i } = await trouver((q) => q.genre === 'boite'); i.butin!.serrure = 'outil'; devant(B, s, 60); expect((await A.envoyer({ k: 'utiliser', item: i.id, set: { open: true } })).why).toMatch(/outil/); i.butin!.serrure = 'deux'; expect((await A.envoyer({ k: 'utiliser', item: i.id, set: { open: true } })).ok).toBe(false);
    devant(B, s, 2.2); expect((await A.faire({ k: 'utiliser', item: i.id, set: { open: true } })).why).toMatch(/deux/); await A.faire({ k: 'utiliser', item: i.id, set: { open: false } }); i.butin!.serrure = 'outil'; outil(A); expect((await A.faire({ k: 'utiliser', item: i.id, set: { open: true } })).why).toMatch(/cède/); await A.faire({ k: 'consigne', item: A.tenu()!.id }); await A.faire({ k: 'utiliser', item: i.id, set: { open: false } }); }, 120_000);
  it('une serrure à clé : la clé attend dans le contenant voisin, et reste dans la serrure', async () => {
    const { i } = await trouver((q) => q.genre === 'boite' && !q.serrure); i.butin!.serrure = 'cle'; outil(A); expect((await A.envoyer({ k: 'utiliser', item: i.id, set: { open: true } })).why).toMatch(/clé/); await A.faire({ k: 'consigne', item: A.tenu()!.id });
    const s = spot({ genre: 'boite', boite: 'glaciere' as ItemKey, cle: true }); expect(contenuButin(s, 'k')[0]!.def).toBe('cle_ancienne'); const k = b.serveur.etat.creerObjet('cle_ancienne' as ItemKey, A.id, { at: 'main', player: A.id }, '#888888', 'Essai'); b.serveur.partie.majObjet(k);
    // rangée au véhicule : trop loin, on dit où elle est ; véhicule garé à côté, elle sert de là
    const m = b.serveur.etat.modules.get(A.voiture().id)!; m.actif = true; b.serveur.partie.deplacer(k, { at: 'module', module: m.e.id, p: [0, 0.5, -1.5], yaw: 0, on: null }); const P = b.serveur.partie, vrai = P.posObjet.bind(P), w = P.posMonde(P.sessions.get(A.id)!); let d = 40; P.posObjet = (q) => (q === k ? [w[0] + d, w[1], w[2]] : vrai(q));
    try { expect((await A.envoyer({ k: 'utiliser', item: i.id, set: { open: true } })).why).toBe(`Fermé à clé : vous avez rangé une clé dans ${m.e.name}, allez la chercher`); d = 6; expect((await A.faire({ k: 'utiliser', item: i.id, set: { open: true } })).why).toMatch(/tourne/); } finally { P.posObjet = vrai; } expect(b.serveur.etat.objets.has(k.id)).toBe(false); await A.faire({ k: 'utiliser', item: i.id, set: { open: false } }); }, 120_000);
  it('rien n’est enregistré avant la prise ; après un redémarrage, l’objet pris reste à son propriétaire et la place reste vide', async () => {
    const { s, i } = await trouver((q, o) => q.genre === 'sol' && itemDef(o.def).mass < 40 && Math.max(...itemSize(o)) < 2), n = (b.serveur.etat.butin.pris[s.id]?.n ?? 0) + 1; await A.faire({ k: 'prendre', item: i.id }); const autres = [...b.serveur.etat.objets.values()].filter((q) => q.butin).map((q) => q.id); await b.serveur.partie.autosave(); await A.partir(); await B.partir(); await b.redemarrer();
    const e = b.serveur.etat; expect(e.objets.get(i.id)?.owner).toBe(A.id); for (const k of autres) expect(e.objets.has(k), k).toBe(false); expect(e.butin.pris[s.id]!.n).toBe(n); await A.entrer(); veiller(); await new Promise((r) => setTimeout(r, 400)); veiller(); expect(A.tenu()?.id).toBe(i.id); expect(butin().materiel().has(s.id)).toBe(false); }, 120_000);
  it('fermée, la récolte ne montre ni n’écrit rien', async () => {
    const e = b.serveur.etat as { recolteOuverte: boolean } & typeof b.serveur.etat, avant = JSON.stringify(e.butin); for (const m of [...butin().materiel().values()]) { e.effacer(m.i); } butin().materiel().clear(); (e as { recolteOuverte: boolean }).recolteOuverte = false; for (let k = 0; k < 4; k++) { veiller(); await new Promise((r) => setTimeout(r, 40)); } expect(butin().materiel().size).toBe(0); expect(JSON.stringify(e.butin)).toBe(avant); (e as { recolteOuverte: boolean }).recolteOuverte = true; });
});
