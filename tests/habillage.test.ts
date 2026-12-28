/** L'habillage ne gêne jamais un convoi, ne change pas d'un appel à l'autre, et ne pose rien sur ce qui sert à rouler, entrer ou stationner. */
import { describe, expect, it } from 'vitest';
import { MondeGen } from '../packages/world/src/gen/index.ts';
import { BIOMES } from '../packages/world/src/gen/biomes.ts';
import { boitesHabillage, CONVOI, croise, ecart, emprise, FICHES_DECOR, habiller, SCENES, type HabillageLieu, type Lieu3, type P2D, type Piece, type Rect, type RoleLieu } from '../packages/world/src/habillage.ts';
import { MondeHabille, RegionHabillee } from '../packages/world/src/habillage.region.ts';

const solides = (H: HabillageLieu) => H.objets.filter((o) => o.solide).map((o) => ({ cle: o.cle, scene: H.scenes[o.scene]?.cle, r: emprise(o)! }));
/** Entrée, tour complet du disque, sortie par un autre accès : trajectoire du crochet du tracteur, un point tous les 25 cm. */
function trajet(a: P2D, b: P2D, d: { x: number; z: number; r: number }): P2D[] {
  const R = d.r - CONVOI.demi - 0.9, out: P2D[] = [], tan = (p: P2D, s: number) => { const dx = p.x - d.x, dz = p.z - d.z, D = Math.max(Math.hypot(dx, dz), R + 0.01), t = Math.atan2(dz, dx) + s * Math.acos(R / D); return t; }, ligne = (p: P2D, q: P2D) => { const l = Math.hypot(q.x - p.x, q.z - p.z), n = Math.ceil(l * 4); for (let k = 0; k <= n; k++) out.push({ x: p.x + (q.x - p.x) * k / Math.max(1, n), z: p.z + (q.z - p.z) * k / Math.max(1, n) }); };
  const t0 = tan(a, -1); let t1 = tan(b, 1); while (t1 < t0 + Math.PI) t1 += 2 * Math.PI; const pt = (t: number) => ({ x: d.x + R * Math.cos(t), z: d.z + R * Math.sin(t) }); ligne(a, pt(t0)); for (let t = t0; t < t1; t += 0.25 / R) out.push(pt(t)); ligne(pt(t1), b); return out;
}
/** Remorques tirées : chacune suit l'attelage de la précédente (tractrice). Rend le premier objet touché. */
function rouler(ch: P2D[], obst: ReturnType<typeof solides>, longueurs = [4.6, 5.5, 5.5, 5.5]): string | null {
  const [p, q] = [ch[0]!, ch[1]!], l0 = Math.hypot(q.x - p.x, q.z - p.z) || 1, ux = (q.x - p.x) / l0, uz = (q.z - p.z) / l0, X: P2D[] = [p]; for (const l of longueurs) { const e = X[X.length - 1]!; X.push({ x: e.x - ux * l, z: e.z - uz * l }); }
  let parcouru = 0; for (let k = 1; k < ch.length; k++) { parcouru += Math.hypot(ch[k]!.x - ch[k - 1]!.x, ch[k]!.z - ch[k - 1]!.z); X[0] = ch[k]!; longueurs.forEach((l, i) => { const a = X[i]!, b = X[i + 1]!, d = Math.hypot(b.x - a.x, b.z - a.z) || 1; X[i + 1] = { x: a.x + (b.x - a.x) / d * l, z: a.z + (b.z - a.z) / d * l }; });
    if (k % 2) continue; let recul = 0; for (let i = 0; i < longueurs.length; i++) { recul += longueurs[i]!; if (parcouru < recul) break; const a = X[i]!, b = X[i + 1]!, l = longueurs[i]!, r: Rect = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, fx: (a.x - b.x) / l, fz: (a.z - b.z) / l, hx: 1.15, hz: l / 2 - 0.2 }; for (const o of obst) if (croise(r, o.r)) return `${o.cle} (${o.scene}) touché par l'élément ${i}`; } }
  return null;
}
function verifier(L: Lieu3, H: HabillageLieu) {
  const O = solides(H), M = H.manoeuvre; for (const o of O) {
    for (const v of L.voies) for (const p of v.pts) if (Math.abs(p.x - o.r.x) < 9 && Math.abs(p.z - o.r.z) < 9 && ecart(o.r, p.x, p.z) < v.half + 0.5) throw new Error(`${L.id} : ${o.cle} (${o.scene}) mord sur une voie`);
    for (const r of L.reserves) if (croise(o.r, r)) throw new Error(`${L.id} : ${o.cle} (${o.scene}) dans une réserve`); }
  let essais = 0; if (M.disque) { const P = M.passages.map((p) => p.a); for (let i = 0; i < P.length; i++) { const a = P[i]!, b = P[(i + 1) % P.length]!, t = rouler(trajet(a, b, M.disque), O); if (t) throw new Error(`${L.id} : ${t}`); essais++; } } return essais;
}
/** Lieu inventé de toutes pièces : routes et bâtiments au hasard, pour sortir des cas connus. */
function lieuFictif(s: number): Lieu3 {
  let q = s * 7919 + 13; const h = () => ((q = (q * 1103515245 + 12345) % 2147483648) / 2147483648), roles: RoleLieu[] = ['quai', 'port', 'garage', 'hangar', 'aire', 'motel', 'poste', 'pension', 'plage', 'oasis', 'phare', 'col'], r = 24 + h() * 30, a = h() * 6.28, c = Math.cos(a), n = Math.sin(a), off = (h() - 0.5) * r, pts: P2D[] = [], pleins: Rect[] = [], murs: Lieu3['murs'] = [];
  for (let k = -r - 20; k < r + 20; k += 2) pts.push({ x: c * k - n * off, z: n * k + c * off });
  for (let k = 0; k < 5; k++) { const t = h() * 6.28, d = r * (0.45 + h() * 0.6), yaw = h() * 6.28, m: Rect = { x: Math.cos(t) * d, z: Math.sin(t) * d, fx: Math.sin(yaw), fz: Math.cos(yaw), hx: 3 + h() * 4, hz: 3 + h() * 4 }; if (pts.some((p) => ecart(m, p.x, p.z) < 6) || pleins.some((e) => croise(m, e, 1))) continue; pleins.push(m); for (const [u, w, l, e] of [[0, 1, m.hx, m.hz], [0, -1, m.hx, m.hz], [1, 0, m.hz, m.hx], [-1, 0, m.hz, m.hx]] as const) { const fx = u * m.fz + w * m.fx, fz = -u * m.fx + w * m.fz; murs.push({ x: m.x + fx * e, z: m.z + fz * e, fx, fz, l: l * 2, h: 3, y: 2 }); } }
  const eau = h() < 0.5, bord = r * (0.8 + h() * 0.3); return { id: 'fictif' + s, role: roles[s % roles.length]!, x: 0, z: 0, y: 2, r, biome: BIOMES[s % BIOMES.length]!, graine: s, voies: [{ pts, half: 3.4 }], murs, pleins, reserves: [], acces: [], bords: [], sol: (x) => (eau && x > bord ? 2 - (x - bord) * 0.35 : 2), eau: eau ? 0 : null };
}

describe('habillage des lieux', () => {
  it('chaque scène ne pose que des objets de la bibliothèque', () => { expect(Object.keys(FICHES_DECOR).length).toBeGreaterThan(60); const vus = new Set<string>(); for (let s = 0; s < 400; s++) for (const o of habiller(lieuFictif(s)).objets) if (o.src === 'habillage') { expect(FICHES_DECOR[o.cle], o.cle).toBeDefined(); vus.add(o.cle); } expect(vus.size).toBeGreaterThan(45); });
  it('un convoi de quatre éléments entre, tourne et sort : région des Rives, 60 graines', () => { let n = 0; for (let g = 1; g <= 60; g++) { const R = new RegionHabillee(g * 101); for (const e of R.autour(0, 0, 1e6)) n += verifier(R.decrire(e.id)!, R.lieu(e.id)!); } expect(n).toBeGreaterThan(1000); }, 180_000);
  it('un convoi de quatre éléments entre, tourne et sort : 600 lieux inventés', () => { let n = 0; for (let s = 0; s < 600; s++) { const L = lieuFictif(s); n += verifier(L, habiller(L)); } expect(n).toBeGreaterThan(900); }, 180_000);
  it('le quai et le garage gardent toujours leur disque de manœuvre', () => { for (let g = 1; g <= 20; g++) { const R = new RegionHabillee(g); for (const id of ['quai', 'garage', 'motel', 'est', 'depart']) expect(R.lieu(id)!.manoeuvre.disque?.r ?? 0, id).toBeGreaterThan(9); } });
  it('même graine, même résultat ; autre graine, autre lieu', () => { const a = new RegionHabillee(5), b = new RegionHabillee(5), c = new RegionHabillee(6); for (const id of ['quai', 'garage', 'motel']) { expect(JSON.stringify(a.lieu(id))).toBe(JSON.stringify(b.lieu(id))); expect(JSON.stringify(a.lieu(id))).not.toBe(JSON.stringify(c.lieu(id))); } });
  it('les lieux sont garnis, variés, et proposent des gestes', () => { const R = new RegionHabillee(); for (const id of ['quai', 'garage']) { const H = R.lieu(id)!; expect(H.objets.length).toBeGreaterThan(50); expect(new Set(H.scenes.map((s) => s.cle)).size).toBeGreaterThan(12); expect(H.objets.filter((o) => o.action).length).toBeGreaterThan(10); const ids = H.objets.flatMap((o) => (o.action ? [o.action.id] : [])); expect(new Set(ids).size).toBe(ids.length); expect(boitesHabillage(H).every((b) => [b.x, b.y, b.z, b.hx, b.hy, b.hz].every(Number.isFinite) && b.hx > 0 && b.hy > 0)).toBe(true); } expect(new Set(SCENES.map((s) => s.cle)).size).toBe(SCENES.length); });
  it('monde généré : mêmes garanties sur des cantons variés', () => { const m = new MondeGen(), H = new MondeHabille(m), z = m.zoneInitiale(); let lieux = 0, essais = 0, objets = 0; for (let k = 0; k < 24; k++) { const i = z.i + (k * 7) % z.n, j = z.j + (k * 3) % z.n; for (const s of m.sites(i, j)) { const e = H.autour(s.emprise.x, s.emprise.z, 5).find((q) => q.id === s.id); if (!e) continue; const L = H.decrire(s), h = H.lieu(s.id)!; essais += verifier(L, h); lieux++; objets += h.objets.length; } } console.log(`monde généré : ${lieux} lieux, ${objets} objets, ${essais} manœuvres`); expect(lieux).toBeGreaterThan(20); expect(objets / lieux).toBeGreaterThan(8); }, 240_000);
});

describe('pièces visitables', () => {
  const lieu = (p: Piece): Lieu3 => ({ id: 'essai', role: 'rue', x: 0, z: 0, y: 0, r: 12, biome: 'bocage', graine: 5, voies: [], murs: [], pleins: [{ x: p.x, z: p.z, fx: 0, fz: 1, hx: 30, hz: 30 }], reserves: [], acces: [], bords: [], sol: () => 0, eau: null, pieces: [p] });
  const MIN = { cafe: 28, epicerie: 20, poste: 22, chapelle: 16 } as const, PLAT = /^(tapis|estrade)/;
  for (const usage of ['cafe', 'epicerie', 'poste', 'chapelle'] as const) it(`${usage} : meublé, entrée libre, rien dans les murs ni l'un dans l'autre`, () => {
    for (const [w, d] of [[4.5, 4.7], [5.8, 5.4], [8.7, 6.2]] as const) for (const caractere of [0, 1, 2, 3] as const) for (const nuance of [0, 1, 2] as const) for (const porteU of [0, -w / 2 + 1, w / 2 - 1]) {
      const yaw = [0, 1.1, -2.4][nuance]!, O: Piece['ouvertures'] = [{ cote: 0, u: porteU, w: 1.1, bas: 0, h: 2.2 }, { cote: 1, u: 0.4, w: 1, bas: 0.9, h: 1.3 }, { cote: 2, u: -0.8, w: 1, bas: 0.9, h: 1.3 }, { cote: 3, u: -1, w: 1, bas: 0.9, h: 1.3 }].filter((q) => usage !== 'chapelle' || q.cote !== 2) as unknown as Piece['ouvertures'];
      const p: Piece = { usage, x: 3, y: 0.3, z: -7, yaw, w, d, h: 2.7, porteU, caractere, nuance, ouvertures: O }, H = habiller(lieu(p)), i = H.scenes.findIndex((e) => e.cle === 'piece:' + usage), S = H.objets.filter((o) => o.scene === i), c = Math.cos(yaw), s = Math.sin(yaw), R = S.filter((o) => o.y < 0.6 && !PLAT.test(o.cle) && !FICHES_DECOR[o.cle]!.m).map((o) => ({ cle: o.cle, r: emprise(o)! }));
      expect(S.length, `${w}x${d}`).toBeGreaterThanOrEqual(MIN[usage]);
      // rien d'accroché devant une fenêtre ou la porte, sauf ses propres rideaux
      for (const o of S) { const f = FICHES_DECOR[o.cle]!; if (!f.m || /^(rideau|brise)/.test(o.cle)) continue; const dx = o.x - p.x, dz = o.z - p.z, X = dx * c - dz * s, Z = dx * s + dz * c, m = [Z < -d / 2 + 0.03, X > w / 2 - 0.03, Z > d / 2 - 0.03, X < -w / 2 + 0.03].indexOf(true); expect(m, `${o.cle} loin des murs`).toBeGreaterThanOrEqual(0); const t = m % 2 ? Z : X, l = (f.b[3]! - f.b[0]!) / 2 * o.ech[0], y0 = o.y - p.y + f.b[1]! * o.ech[1], y1 = o.y - p.y + f.b[4]! * o.ech[1]; for (const q of O) if (q.cote === m) expect(t + l > q.u - q.w / 2 && t - l < q.u + q.w / 2 && y1 > q.bas && y0 < q.bas + q.h, `${o.cle} devant un percement`).toBe(false); expect(y1, o.cle).toBeLessThan(p.h + 0.02); }
      const porte: Rect = { x: p.x + porteU * c - (d / 2 - 0.6) * s, z: p.z - porteU * s - (d / 2 - 0.6) * c, fx: s, fz: c, hx: 0.45, hz: 0.6 };
      for (const [k, a] of R.entries()) { expect(croise(a.r, porte), `${a.cle} dans l'entrée, ${w}x${d} ${yaw} ${porteU}`).toBe(false); for (const b of R.slice(k + 1)) expect(croise(a.r, b.r, -0.01), `${a.cle} dans ${b.cle}`).toBe(false);
        for (const [u, v] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) { const X = a.r.x + u * a.r.hx * a.r.fz + v * a.r.hz * a.r.fx - p.x, Z = a.r.z - u * a.r.hx * a.r.fx + v * a.r.hz * a.r.fz - p.z; expect(Math.abs(X * c - Z * s), a.cle).toBeLessThan(w / 2 + 0.03); expect(Math.abs(X * s + Z * c), a.cle).toBeLessThan(d / 2 + 0.03); } } }
  });
});
