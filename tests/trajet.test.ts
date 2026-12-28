import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, test } from 'vitest';
import * as G from '@roader/world/gen';
const m = new G.MondeGen({ atlas: G.decoderAtlas(new Uint8Array(gunzipSync(readFileSync(new URL('../packages/world/src/gen/atlas.bin.gz', import.meta.url))))) });
const saut = (p: G.Pt[]) => p.slice(1).reduce((s, q, k) => Math.max(s, Math.hypot(q[0] - p[k]![0], q[1] - p[k]![1])), 0);
test('un trajet d’un bout à l’autre se planifie sans bâtir de géométrie', () => { const t = performance.now(), p = G.planTrajet(m, [-144, -166], [177, 134], 'rapide')!; expect(p.etapes.length).toBeGreaterThan(500); expect(p.long).toBeGreaterThan(2e6); expect(performance.now() - t).toBeLessThan(1500); });
test('les tronçons s’enchaînent sans trou, bretelles comprises', () => {
  const p = G.planTrajet(m, [103, -56], [115, -50], 'court')!; let l: G.Pt[] = []; for (let k = 0; k < 12; k++) { const t = G.tronconTrajet(m, p, k)!; expect(saut(t.points)).toBeLessThan(25); l = [...l.slice(0, -900), ...G.raccorder(l.slice(-900), t.points)]; } expect(saut(l)).toBeLessThan(25); expect(G.tronconTrajet(m, p, p.etapes.length - 1)).toBeNull();
}, 60000);
test('chaque lieu rejoint le pôle de son canton par les routes', () => { for (let i = 102; i < 105; i++) for (const l of m.canton(i, -56).lieux) { const r = G.accesTrajet(m, l.x, l.z); expect(r, l.id).not.toBeNull(); const c = m.canton(r!.i, r!.j), e = r!.points.at(-1)!; expect(Math.hypot(e[0] - c.pole.x, e[1] - c.pole.z)).toBeLessThan(60); } }, 60000);
