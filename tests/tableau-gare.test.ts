/** Un nouveau tableau ne coince rien : ni livraison perdue, ni vieille sauvegarde garée à cet endroit. */
import { afterAll, beforeAll, expect, test, vi } from 'vitest'; vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { actif, surfaceY } from '@roader/world';
import type { Vec3 } from '@roader/content';
import type { MondeGen } from '../packages/world/src/gen/monde.ts';
import { surPassage } from '../packages/world/src/habillage.ts';
import { emprise, habiller, type HabillageLieu } from '../packages/world/src/habillage.ts';
import { A_TABLEAU, habillageDe } from '../packages/world/src/habillage.monde.ts';
import { placesLivraison } from '../packages/world/src/place-livraison.ts';
import { yawQuat } from '@roader/physics';
import { enLigne } from '../apps/server/src/lieux.ts';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';
let b: Banc; beforeAll(async () => { b = await banc(2599); }, 60_000); afterAll(() => b.fermer());
const neufs = (rayon: number) => { const g = actif!.gen as MondeGen, S = habillageDe(g), L: { id: string; H: HabillageLieu; o: HabillageLieu['objets'][number] }[] = []; for (const c of g.cantonsDans(actif!.ox - rayon, actif!.oz - rayon, actif!.ox + rayon, actif!.oz + rayon)) for (const s of g.sites(c.i, c.j)) { if (!A_TABLEAU.has(s.role)) continue; S.autour(s.emprise.x, s.emprise.z, 60); const H = S.lieu(s.id), o = H?.objets.find((q) => q.action?.id.endsWith(':tableau')); if (o) L.push({ id: s.id, H: H!, o }); } return L; };
test('la manœuvre reste libre et les livraisons gardent leurs places', () => {
  const g = actif!.gen as MondeGen, S = habillageDe(g) as unknown as { decrit(id: string): Parameters<typeof habiller>[0] | null; avecTableau(id: string, h: HabillageLieu): HabillageLieu; tries: Map<string, HabillageLieu> }, N = neufs(9000); let perdues = 0; expect(N.length).toBeGreaterThan(3);
  for (const { id, H, o } of N) { const L = S.decrit(id)!; expect(surPassage(emprise(o)!, H.manoeuvre ?? habiller(L).manoeuvre), id).toBe(false); const lx = L.x - actif!.ox, lz = L.z - actif!.oz, apres = placesLivraison(g, id, lx, lz, 1.1, 2.4, actif!.ox, actif!.oz).length, vrai = S.avecTableau; S.tries.delete(id); S.avecTableau = (_i, h) => h; const avant = placesLivraison(g, id, lx, lz, 1.1, 2.4, actif!.ox, actif!.oz).length; S.avecTableau = vrai; S.tries.delete(id); if (avant && !apres) perdues++; }
  process.stderr.write(`${N.length} tableaux ajoutés, livraisons perdues ${perdues}\n`); expect(perdues).toBe(0);
}, 120_000);
test('vieille sauvegarde garée pile là : après redémarrage, rien de perché, rien de perdu', async () => {
  const E = () => b.serveur.etat, P = () => b.serveur.partie, { o } = neufs(9000)[0]!, la: Vec3 = [o.x - actif!.ox, o.y, o.z - actif!.oz], a = await Voyageur.arriver(b.port), w = await Voyageur.arriver(b.port), u = a.voiture(), c = a.caravane(); for (const v of [a, w]) await v.faire({ k: 'descendre' });
  const essayer = async (cote: 'voiture' | 'caravane') => {
    const g = P().gabarits(E().convoi(u.id)), droit = enLigne({ p: [0, 0, 0], q: yawQuat(o.yaw) }, g), k = cote === 'voiture' ? 0 : 1, d = droit[k]!.p, poses = droit.map((q) => ({ p: [la[0] + q.p[0] - d[0], la[1] + 0.1, la[2] + q.p[2] - d[2]] as Vec3, q: q.q }));
    const lampe = E().creerObjet('lampe', a.id, { at: 'monde', p: [...la], yaw: 0 }, '#888888', 'Essai'), n = E().objets.size; await a.partir(); await w.partir(); await pause(300);
    { const p = P(); for (const s of p.sessions.values()) s.depart = -1e9; await jusqua(() => !P().sessions.has(a.id) && !P().sessions.has(w.id), 'partis'); for (const l of p.convoisActifs()) if (l.some((m) => m.e.owner === a.id)) p.ranger(l); }
    E().convoi(u.id).forEach((m, i) => { m.e.pose = poses[i]!; E().sale('modules', m.e.id); }); const f = E().joueurs.get(w.id)!; f.position = { s: { p: [...la], vy: 0, ground: true, aboard: null, seat: null, yaw: 0 }, monde: [...la], cap: 0 }; E().sale('joueurs', w.id); { const h = E().joueurs.get(a.id)!; h.position = { s: { p: [0, 0.52, 0], vy: 0, ground: true, aboard: c.id, seat: null, yaw: 0 }, monde: [...la], cap: 0 }; E().sale('joueurs', a.id); } /* a, debout dans sa caravane */ await E().sauver();
    await b.redemarrer(); await a.entrer(); await w.entrer(); await pause(6000);
    for (const id of [u.id, c.id]) { const q = P().sim.pose(P().corps(id)!), e = Math.hypot(q.p[0] - la[0], q.p[2] - la[2]), D = P() as unknown as { degagement: { pris(m: unknown, q: unknown): boolean } }; process.stderr.write(`${cote} : ${id === u.id ? 'voiture' : 'caravane'} à ${e.toFixed(1)} m, ${(q.p[1] - surfaceY(q.p[0], q.p[2])).toFixed(2)} m du sol\n`); expect(D.degagement.pris(P().corps(id)!, q), `${cote}, ${id} pris`).toBe(false); expect(Math.abs(q.p[1] - surfaceY(q.p[0], q.p[2])), 'pas perché').toBeLessThan(0.9); }
    expect(E().modules.get(c.id)!.e.tow, 'attelage gardé').toBe(u.id); expect(E().objets.size, 'aucun objet perdu').toBe(n); const l = E().objets.get(lampe.id)!.loc; expect(l.at).toBe('monde'); if (l.at === 'monde') { process.stderr.write(`objet : ${Math.hypot(l.p[0] - la[0], l.p[2] - la[2]).toFixed(2)} m, ${(l.p[1] - surfaceY(l.p[0], l.p[2])).toFixed(2)} m du sol\n`); expect(Math.abs(l.p[1] - surfaceY(l.p[0], l.p[2]))).toBeLessThan(0.3); }
    const bord = P().sessions.get(a.id)!; process.stderr.write(`à bord : ${bord.walk.aboard === c.id}, ${bord.walk.p.map((n) => n.toFixed(2)).join(' ')}\n`); expect(bord.walk.aboard, 'toujours dans sa caravane').toBe(c.id); expect(Math.abs(bord.walk.p[0])).toBeLessThan(1); expect(bord.walk.p[1]).toBeGreaterThan(0.2); expect(bord.walk.p[1]).toBeLessThan(1); await a.faire({ k: 'descendre' }); await pause(300); { const p = P().posMonde(bord); expect(bord.walk.aboard, 'sorti').toBe(null); expect(Math.abs(p[1] - surfaceY(p[0], p[2])), 'au sol en sortant').toBeLessThan(0.4); }
    const s = P().sessions.get(w.id)!; expect(P().debout([s.walk.p[0], s.walk.p[1] + 0.02, s.walk.p[2]])).toBe(true); expect(s.walk.p[1] - surfaceY(s.walk.p[0], s.walk.p[2]), 'à pied, au sol').toBeLessThan(0.4); P().deplacer(E().objets.get(lampe.id)!, { at: 'consigne', player: a.id });
  };
  await essayer('voiture'); await essayer('caravane'); await a.partir(); await w.partir();
}, 120_000);
