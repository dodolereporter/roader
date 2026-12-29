/** Vieille sauvegarde : quelqu'un s'était arrêté dans un objet. Au retour il en sort, au sol, et l'objet n'a pas bougé. */
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { itemSize, type ItemKey, type Vec3 } from '@roader/content';
import { FLATS, surfaceY } from '@roader/world';
import { banc, jusqua, pause, Voyageur, type Banc } from './serveur.outils.ts';
let b: Banc; beforeAll(async () => { b = await banc(2637); }, 180_000); afterAll(() => b.fermer());
test('revenu dans une caisse, un frigo ou une pile de colis : dehors en deux secondes', async () => {
  const v = await Voyageur.arriver(b.port); await v.faire({ k: 'descendre' }); const f = FLATS.find((q) => q.id === 'garage')!, E = () => b.serveur.etat, P = () => b.serveur.partie; b.placer(v, [f.x + 9, surfaceY(f.x + 9, f.z + 9) + 0.05, f.z + 9]); await pause(500); const la = [...P().sessions.get(v.id)!.walk.p] as Vec3;
  for (const def of ['caisse_bois', 'cuisine_frigo', 'colis'] as ItemKey[]) {
    const p: Vec3 = [la[0], surfaceY(la[0], la[2]), la[2]], i = E().creerObjet(def, null, { at: 'monde', p, yaw: 0.4 }, '#888888', 'Essai'); await v.partir(); await pause(200); for (const s of P().sessions.values()) s.depart = -1e9; await jusqua(() => !P().sessions.has(v.id), 'parti');
    E().joueurs.get(v.id)!.position = { s: { p: [...p], vy: 0, ground: true, aboard: null, seat: null, yaw: 0 }, monde: [...p], cap: 0 }; E().sale('joueurs', v.id); await E().sauver(); await b.redemarrer(); await v.entrer(); /* un vrai client envoie ses commandes sans arrêt, même immobile */ for (let k = 0; k < 40; k++) { const s = P().sessions.get(v.id)!; P().recevoir(s, { s: Math.max(0, s.recu) + 1, c: Array.from({ length: 6 }, () => [0, 0, 0, 0, 0, 0] as [number, number, number, number, number, number]) }); await pause(100); }
    const q = P().sessions.get(v.id)!.walk.p, T = itemSize(i), x = q[0] - p[0], z = q[2] - p[2], c = Math.cos(0.4), n = Math.sin(0.4), dans = q[1] < p[1] + T[1] - 0.06 && Math.abs(x * c - z * n) < T[0] / 2 + 0.2 && Math.abs(x * n + z * c) < T[2] / 2 + 0.2; process.stderr.write(`${def} : ${x.toFixed(2)} ${z.toFixed(2)}, ${(q[1] - surfaceY(q[0], q[2])).toFixed(2)} m du sol\n`);
    expect(dans, def).toBe(false); expect(Math.abs(q[1] - surfaceY(q[0], q[2])), def).toBeLessThan(0.15); const l = E().objets.get(i.id)!.loc; expect(l.at === 'monde' && Math.hypot(l.p[0] - p[0], l.p[2] - p[2]) < 0.05, 'objet en place').toBe(true); P().deplacer(E().objets.get(i.id)!, { at: 'consigne', player: v.id });
  } await v.partir();
}, 120_000);
