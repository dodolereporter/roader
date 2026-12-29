/** Aucune paroi dans une chaussée : tout solide est à cinquante centimètres au moins de toute voie, la sienne comme celle d'à côté, et la roche d'une tête de tunnel ne déborde sur aucune. */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, test } from 'vitest';
import * as G from '../packages/world/src/gen/index.ts';
const atlas = G.decoderAtlas(gunzipSync(readFileSync(new URL('../packages/world/src/gen/atlas.bin.gz', import.meta.url)))), m = new G.MondeGen({ atlas }), D: [number, number] = [421888, -233472];
type Q = { x: number; y: number; z: number; h: number; id: string };

type V = readonly [number, number, number, number, number, number, number];
/** Trottoirs des ponts de béton d'une zone : ils longent la chaussée par construction. Chacun est tenu à la hauteur vraie du tablier à sa place, pente comprise, plus celle d'un trottoir. */
const trottoirsDePont = (X: number, Z: number, R: number) => { const T = new Set<string>(); for (const c of m.cantonsDans(X - R, Z - R, X + R, Z + R)) for (const o of m.ouvrages(c.i, c.j)) if (G.DESSINES.has(o.genre) && (o.genre === 'beton' || o.genre === 'superieur')) { const A = G.axeDe(o), h = G.cotesBeton(o).trottoir; for (const b of G.boitesOuvrage(o)) if (b.y + b.hy > A.en(A.s(b.x, b.z)).y - 0.1 && b.y + b.hy < A.en(A.s(b.x, b.z)).y + h + 0.01) T.add(place(b.x, b.y, b.z)); } return T; };
const place = (x: number, y: number, z: number) => `${x.toFixed(2)},${y.toFixed(2)},${z.toFixed(2)}`;
/** Marge entre un volume et le bord d'une voie, ou null s'il passe dessous ou dessus. */
const marge = ([bx, by, bz, w, hx, hy, hz]: V, p: Q): number | null => { if (by + hy < p.y + 0.25 || by - hy > p.y + 2.8) return null; const c = Math.cos(w), s = Math.sin(w), dx = p.x - bx, dz = p.z - bz; return Math.hypot(Math.max(0, Math.abs(dx * c - dz * s) - hx), Math.max(0, Math.abs(dx * s + dz * c) - hz)) - p.h; };
const admise = ([bx, by, bz, , hx, hy]: V, T: Set<string>) => (Math.abs(hy - 0.35) < 0.01 && Math.abs(hx - G.RETRAIT / 2) < 0.01 ? -0.05 /* trottoir de tunnel */ : T.has(place(bx, by, bz)) ? 0 : 0.5);

test('5 km autour du départ et trois bourgs : aucun solide à moins de 50 cm d’une voie', () => {
  const fautes = new Set<string>(); let n = 0; for (const [X, Z, R] of [[D[0], D[1], 5000], [410395, -239441, 600], [435018, -229255, 600], [412872, -221263, 600]] as const) {
    const T = trottoirsDePont(X, Z, R), P = new Map<number, Q[]>(), cle = (a: number, b: number) => a * 1e6 + b; for (const r of m.routesDans(X - R, Z - R, X + R, Z + R)) for (const e of r.samples) if (!e.pont) { const k = cle(Math.floor(e.x / 16), Math.floor(e.z / 16)), l = P.get(k), q = { x: e.x, y: e.y, z: e.z, h: r.half, id: r.id }; if (l) l.push(q); else P.set(k, [q]); }
    for (let x = X - R; x < X + R; x += 250) for (let z = Z - R; z < Z + R; z += 250) { const S = G.solidesDans(m, x, z, x + 250, z + 250); for (let e = 0; e < S.length; e += 7) { const B = S.slice(e, e + 7) as unknown as V, [bx, by, bz, , hx, , hz] = B, t = Math.ceil((Math.hypot(hx, hz) + 6) / 16), I = Math.floor(bx / 16), J = Math.floor(bz / 16); n++;
      for (let i = -t; i <= t; i++) for (let j = -t; j <= t; j++) for (const p of P.get(cle(I + i, J + j)) ?? []) { const d = marge(B, p); if (d !== null && d < admise(B, T)) fautes.add(`${p.id} à ${d.toFixed(2)} m, en ${(bx - D[0]).toFixed(0)}, ${by.toFixed(0)}, ${(bz - D[1]).toFixed(0)}`); } } } }
  console.log(n, 'volumes'); expect(n).toBeGreaterThan(10_000); expect([...fautes]).toEqual([]);
}, 240_000);

test('la tolérance ne vaut que pour un trottoir de pont : une paroi de 30 cm à la même place reste une faute', () => {
  const X = D[0] + 3872, Z = D[1] - 4530, T = trottoirsDePont(X, Z, 100), S = G.solidesDans(m, X - 40, Z - 40, X + 40, Z + 40), r = m.routesDans(X - 40, Z - 40, X + 40, Z + 40).find((q) => q.id === 'desserte:104,-57:cabane')!, k = r.samples.findIndex((e) => e.pont), e = r.samples[k - 1]!, p: Q = { x: e.x, y: e.y, z: e.z, h: r.half, id: r.id }; let vus = 0;
  // sur le pont : chaque trottoir, rehaussé à trente centimètres au-dessus du tablier
  for (let i = 0; i < S.length; i += 7) { const b = S.slice(i, i + 7) as unknown as V; if (!T.has(place(b[0], b[1], b[2])) || b[4] < 0.6 || b[4] > 0.7) continue; vus++; expect(admise(b, T)).toBe(0); const mur: V = [b[0], b[1] + 0.16, b[2], b[3], b[4], b[5], b[6]]; expect(admise(mur, T)).toBe(0.5); } expect(vus).toBeGreaterThan(8);
  // au bord de la même route, avant le pont : un muret de 30 cm, à 20 cm de la voie
  const muret: V = [e.x + e.tz * (r.half + 0.3), e.y + 0.15, e.z - e.tx * (r.half + 0.3), Math.atan2(e.tx, e.tz), 0.1, 0.15, 2], d = marge(muret, p); expect(d).not.toBeNull(); expect(d!).toBeCloseTo(0.2, 1); expect(d!).toBeLessThan(admise(muret, T));
});

test('la tête reculée : visible, assez loin, et la même quel que soit le canton interrogé', () => {
  const c = m.canton(103, -56), r = c.routes.find((q) => q.id === 'route:103,-56,0')!, g = G.galeries(r)[0]!, v = m.canton(104, -56).routes.find((q) => q.id === r.id)!, g0 = G.galeries(v)[0]!; expect(r.recule).toBe(true); expect([g.de - g0.de, g.a - g0.a]).toEqual([6, 0]);
  // le voisin garde le tracé d'origine : la zone commune doit rendre la tête reculée, dans les deux ordres de construction
  const autre = new G.MondeGen({ atlas }); autre.canton(104, -56); for (const w of [m, autre]) { const q = r.samples[g.de]!, l = w.routesDans(q.x - 4000, q.z - 1500, q.x + 4000, q.z + 1500).find((e) => e.id === r.id)!; expect(G.galeries(l)[0]!.de).toBe(g.de); expect(new Set(w.cantonsDans(q.x - 4000, q.z - 1500, q.x + 4000, q.z + 1500).map((e) => e.id)).has('104,-56')).toBe(true); }
  // reçue du serveur, la route dit la même chose
  const recu = new G.MondeGen({ atlas }); for (const [i, j] of [[103, -56], [104, -56]] as const) recu.R.recevoir(G.deballer(recu.R, structuredClone(G.emballer(m, i, j)))); const e = recu.canton(103, -56).routes.find((q) => q.id === r.id)!; expect(e.recule).toBe(true); expect(e.samples.map((q) => [q.tunnel, !!q.prof])).toEqual(r.samples.map((q) => [q.tunnel, !!q.prof]));
});

const CAS = [[103, -56], [100, -49], [111, -65], [102, -66], [100, -68], [110, -44], [-141, -129], [-24, -140], [57, 157]] as const;
test('partout où une tête est reculée : ni roche ni mur sur une chaussée, et l’entrée dans le canton qui la recule', () => {
  const fautes: string[] = []; let n = 0, tetes = 0; for (const [ci, cj] of CAS) for (const r of m.canton(ci, cj).routes) if (r.recule) for (const g of G.galeries(r)) for (const k of [g.de, g.a]) { const t = r.samples[k]!; if (m.canton(ci, cj).index.bord(t.x, t.z, 40, (w, q) => w !== r && !q.tunnel) === null) continue; tetes++; for (const d of [-30, 0, 30]) { const q = r.samples[k + d / 2]!; if (m.cantonEn(q.x, q.z).id !== `${ci},${cj}`) fautes.push(`${r.id} : entrée chez ${m.cantonEn(q.x, q.z).id}`); }
    const S = G.solidesDans(m, t.x - 45, t.z - 45, t.x + 45, t.z + 45); for (let e = 0; e < S.length; e += 7) { if (Math.abs(S[e + 4]! - 0.4) > 0.01 || S[e + 5]! < 3.1) continue; for (const w of m.canton(ci, cj).routes) if (w !== r) for (const q of w.samples) { if (q.tunnel || q.pont || Math.abs(q.y - S[e + 1]!) > 6) continue; const dx = q.x - S[e]!, dz = q.z - S[e + 2]!, c = Math.cos(S[e + 3]!), s = Math.sin(S[e + 3]!), v = Math.hypot(Math.max(0, Math.abs(dx * c - dz * s) - S[e + 4]!), Math.max(0, Math.abs(dx * s + dz * c) - S[e + 6]!)) - w.half; if (v < 0.5) fautes.push(`${w.id} mur à ${v.toFixed(2)}`); } }
    const A = Math.floor(t.x / 256), B = Math.floor(t.z / 256), T: number[][] = []; for (let i = A - 1; i <= A + 1; i++) for (let j = B - 1; j <= B + 1; j++) { const { pos, idx } = G.tuile(m, 256, i, j, 0, 0); for (let e = 0; e < idx.length; e += 3) { const p = [0, 1, 2].flatMap((u) => [0, 1, 2].map((w) => pos[idx[e + u]! * 3 + w]!)); if (Math.hypot(p[0]! - t.x, p[2]! - t.z) < 50) T.push(p); } }
    for (const w of m.canton(ci, cj).routes) for (const q of w.samples) { if (q.tunnel || q.pont || Math.hypot(q.x - t.x, q.z - t.z) > 36) continue; if (w === r && Math.abs(r.samples.indexOf(q) - k) < 2) continue; for (let o = -w.half; o <= w.half; o += 0.4) { const x = q.x + q.tz * o, z = q.z - q.tx * o; n++; for (const [ax, ay, az, bx, by, bz, cx, cy, cz] of T as [number, number, number, number, number, number, number, number, number][]) { const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(d) < 1e-9) continue; const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d; if (u < 0 || v < 0 || u + v > 1) continue; const h = u * ay + v * by + (1 - u - v) * cy - q.y; if (h > 0.05 && h < 4) { fautes.push(`${ci},${cj} ${w.id} près de ${k} : dépasse de ${h.toFixed(2)}`); break; } } } } }
  console.log(tetes, 'têtes', n, 'points de chaussée'); expect(tetes).toBeGreaterThan(8); expect(n).toBeGreaterThan(200); expect([...new Set(fautes)]).toEqual([]);
}, 180_000);
