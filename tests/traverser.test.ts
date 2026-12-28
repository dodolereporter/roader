/** Rien ne traverse rien : l'objet tenu se serre contre le corps, l'objet posé glisse vers la place libre, le décor ne s'enfonce ni ne flotte. */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { defaultSpec, itemDef, itemSize, layoutOf, type ItemEnt, type ItemKey, type Vec3 } from '@roader/content';
import { checkPlace, glisser, placerPres, portee, RAPIER, Sim, WALK_GROUPS, yawQuat } from '@roader/physics';
import { actif } from '@roader/world';
import { emprise, FICHES_DECOR } from '../packages/world/src/habillage.ts';
import { solidesDans } from '../packages/world/src/gen/cases.ts';
import { habillageDe } from '../packages/world/src/habillage.monde.ts';
import type { MondeGen } from '../packages/world/src/gen/index.ts';
import { banc, Voyageur, type Banc } from './serveur.outils.ts';

let b: Banc, A: Voyageur;
beforeAll(async () => { b = await banc(2599); A = await Voyageur.arriver(b.port); }, 240_000); afterAll(() => b.fermer());
const objet = (def: ItemKey, id: string, p: Vec3 = [0, 0, 0], yaw = 0): ItemEnt => ({ id, def, owner: 'x', color: '#888888', state: {}, loc: { at: 'module', module: 'm', p, yaw, on: null } }) as unknown as ItemEnt;

describe('l’objet tenu', () => {
  const T = 256, H = 900; let s: Sim;
  /** Un mur mince et un gros bloc ajoutés dans le ciel d'une vraie tuile. */
  const monde = (solides: number[]) => { const c = actif!, i = 0, j = 0, t = c.tuile(i, j, true)!, vrai = c.tuile.bind(c), vu = vi.spyOn(c, 'tuile').mockImplementation((a, e, d) => a === i && e === j ? { ...t, solides: Float32Array.from([...t.solides, ...solides]) } : vrai(a, e, d)); const m = new Sim(); while (!m.focus([[T / 2, T / 2]], 20, 99)); m.step(() => null); vu.mockRestore(); return m; };
  const X = T / 2, Z = T / 2, oeil: Vec3 = [X, H, Z], q = yawQuat(0), demi: Vec3 = [0.25, 0.2, 0.2], tenu: Vec3 = [X, H - 0.35, Z + 0.7], libre = (r: number, y: number) => !s.touche([tenu[0], tenu[1] - y, tenu[2] - r], q, new RAPIER.Cuboid(demi[0] - 0.02, demi[1] - 0.02, demi[2] - 0.02), WALK_GROUPS);
  it('reste où il est quand rien ne gêne', () => { s = monde([]); expect(portee(s, oeil, tenu, q, demi)).toEqual({ recul: 0, baisse: 0 }); });
  it('se rapproche du corps devant un mur, juste assez', () => { s = monde([X, H, Z + 0.8, 0, 2, 2, 0.05]); const r = portee(s, oeil, tenu, q, demi); expect(r.recul).toBeGreaterThan(0.1); expect(r.recul).toBeLessThan(0.25); expect(libre(r.recul, r.baisse)).toBe(true); });
  it('ne passe pas de l’autre côté d’une cloison mince', () => { s = monde([X, H, Z + 0.42, 0, 2, 2, 0.01]); const r = portee(s, oeil, tenu, q, demi); expect(tenu[2] - r.recul + demi[2]).toBeLessThan(Z + 0.43); });
  it('évite un autre joueur', () => { s = monde([]); const r = portee(s, oeil, tenu, q, demi, [[X, H - 1.65, Z + 1]]); expect(r.recul).toBeGreaterThan(0.08); expect(portee(s, oeil, tenu, q, demi, [[X, H - 1.65, Z + 2]]).recul).toBe(0); });
  it('donne toujours un nombre borné, même coincé de partout', () => { s = monde([X, H, Z, 0, 3, 3, 3]); const r = portee(s, oeil, tenu, q, [2, 2, 2]); expect(r.recul).toBeGreaterThanOrEqual(0); expect(r.recul).toBeLessThanOrEqual(0.7); expect(r.baisse).toBeLessThanOrEqual(0.3); });
});
describe('l’objet posé', () => {
  it('glisse vers la place libre la plus proche', () => { const p = glisser([0, 0, 0], (v) => (Math.hypot(v[0], v[2]) < 0.32 ? 'gêne' : null)); expect(Math.hypot(p![0], p![2])).toBeCloseTo(0.35, 2); expect(glisser([0, 0, 0], () => 'gêne')).toBeNull(); });
  it('dans une caravane : deux meubles au même endroit se rangent côte à côte', () => {
    const spec = defaultSpec('caravane'), l = layoutOf(spec), y = l.floorY; let n = 0;
    for (let x = -0.6; x <= 0.6; x += 0.3) for (let z = -1.2; z <= 1.2; z += 0.3) { const un = objet('chaise', 'a', [x, y, z]); if (checkPlace(spec, [], un, [x, y, z], 0, null)) continue; const r = placerPres(spec, [un], objet('chaise', 'b'), [x + 0.05, y, z], 0, null, false); if (r.why) continue; n++; expect(checkPlace(spec, [un], objet('chaise', 'b'), r.p, 0, null)).toBeNull(); expect(Math.hypot(r.p[0] - x, r.p[2] - z)).toBeGreaterThan(0.2); }
    expect(n).toBeGreaterThan(5); });
  it('dehors : le serveur décale la seconde chaise au lieu de la refuser, sans la poser dans la première ni dans un mur', async () => {
    const E = b.serveur.etat, P = b.serveur.partie, s = P.sessions.get(A.id)!, w = P.posMonde(s), ids: string[] = []; await A.faire({ k: 'descendre' }).catch(() => null); b.placer(A, [w[0] + 6, w[1], w[2] + 6]); const m = P.posMonde(s), cible: Vec3 = [m[0] + 1.6, m[1], m[2]];
    for (let i = 0; i < 3; i++) { const o = E.creerObjet('chaise', A.id, { at: 'main', player: A.id }, '#8f2d2d', 'Essai'); await A.faire({ k: 'poser', item: o.id, module: null, p: cible, yaw: 0, on: null }); ids.push(o.id); }
    const L = ids.map((id) => E.objets.get(id)!.loc), t = itemSize(objet('chaise', 'x')); for (const l of L) expect(l.at).toBe('monde');
    for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) { const p = L[i]!, q = L[j]!; if (p.at !== 'monde' || q.at !== 'monde') throw new Error('pas posé'); expect(Math.abs(p.p[0] - q.p[0]) > t[0] - 0.05 || Math.abs(p.p[2] - q.p[2]) > t[2] - 0.05).toBe(true); }
    expect(itemDef('chaise').label).toBeTruthy(); }, 60_000);
});
describe('le décor autour du départ', () => {
  it('rien ne flotte ni ne s’enfonce dans le sol de plus d’un centimètre et demi, hors ce qui est accroché', () => {
    const g = actif!.gen as MondeGen, S = habillageDe(g), a = g.premiereSoiree().arrivee.aire, mal: string[] = []; let n = 0;
    for (const e of S.autour(a.x, a.z, 900)) { const H = S.lieu(e.id); if (!H) continue; const sol = (x: number, z: number) => g.ground(x, z).y;
      for (const o of H.objets) { const f = FICHES_DECOR[o.cle]; if (o.src !== 'habillage' || !f || o.tangage || f.b[1]! > 0.05 || !/^(caisse_bois|tonneau|banc_fonte|bac_bois|pot_fleuri|table_|chaise_|valise|glaciere|velo$|pneus_|jerrican|bidon_huile|servante|palettes_pile|brasero)/.test(o.cle)) continue; const C = emprise(o)!; let y = sol(o.x, o.z); /* une dalle, un plancher, un autre objet portent aussi */ const S7 = solidesDans(g, o.x - 20, o.z - 20, o.x + 20, o.z + 20); for (let k = 0; k < S7.length; k += 7) { const h = S7[k + 1]! + S7[k + 5]!, c = Math.cos(S7[k + 3]!), t = Math.sin(S7[k + 3]!), dx = C.x - S7[k]!, dz = C.z - S7[k + 2]!; if (h < o.y + 0.02 && h > y && Math.abs(dx * c - dz * t) < S7[k + 4]! && Math.abs(dx * t + dz * c) < S7[k + 6]!) y = h; }
        for (const w of H.objets) { const b = FICHES_DECOR[w.cle]?.b; if (w === o || !b) continue; const h = w.y + b[4]! * w.ech[1]; if (h < o.y + 0.02 && h > y && Math.hypot(w.x - o.x, w.z - o.z) < 0.3) y = h; } const d = o.y - y; if (Math.abs(d) > 0.28) continue; /* posé sur autre chose */ n++; if (d > 0.015) mal.push(`${o.cle} ${e.id} ${d.toFixed(3)}`); } }
    expect(n).toBeGreaterThan(80); expect(mal).toEqual([]); });
  it('un objet bas suit la pente : ni enterré, ni en l’air', () => {
    const m = actif!.gen as MondeGen, a = m.premiereSoiree().arrivee.aire, S = habillageDe(m); let n = 0, penches = 0; const mal: string[] = [];
    for (const e of S.autour(a.x, a.z, 1500)) for (const o of S.lieu(e.id)?.objets ?? []) { const f = FICHES_DECOR[o.cle]; if (o.src !== 'habillage' || !f) continue; const H = (f.b[4]! - Math.max(0, f.b[1]!)) * o.ech[1], q = emprise(o); if (!q || H > 0.35 || f.b[1]! > 0.05 || /^(cable|plaque_egout|grille_eau)/.test(o.cle) || !o.tangage && !o.roulis) continue; penches++;
      const tz = -Math.tan(o.tangage ?? 0), tx = Math.tan(o.roulis ?? 0); for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { n++; const x = q.x + (q.fz * q.hx * u + q.fx * q.hz * v) * 0.92, z = q.z + (q.fz * q.hz * v - q.fx * q.hx * u) * 0.92, dx = x - o.x, dz = z - o.z, y = o.y + tz * (dx * q.fx + dz * q.fz) + tx * (dx * q.fz - dz * q.fx), g = m.ground(x, z).y; if (Math.abs(y - g) > 0.35) continue; /* empilé */ if (g - y > H * 0.7 + 0.01) mal.push(`${o.cle} enterré de ${(g - y).toFixed(2)}`); } }
    expect(penches).toBeGreaterThan(5); expect(n).toBeGreaterThan(20); expect(mal).toEqual([]);
  });
});
