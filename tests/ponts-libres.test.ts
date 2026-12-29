/** Passage libre sur les ouvrages dessinés : aucune boîte de collision dans le gabarit de la chaussée, à aucun genre. */
import { beforeAll, describe, expect, it } from 'vitest';
(globalThis as { __PONTS_TOUS__?: boolean }).__PONTS_TOUS__ = true;
type Gen = typeof import('../packages/world/src/gen/index.ts');
let G: Gen, m: InstanceType<Gen['MondeGen']>, L: ReturnType<InstanceType<Gen['MondeGen']>['ouvrages']>;
/** autour du départ, puis un pont de chaque genre rare */
const LIEUX = [[421888, -233472, 12000], [409801, -171179, 600], [396515, -208003, 600], [421217, -283348, 600], [429768, -274444, 600], /* deux ponts d'autoroute au milieu d'un échangeur */ [410640, -212085, 700], [434660, -210147, 700]] as const;
beforeAll(async () => { G = await import('../packages/world/src/gen/index.ts'); m = new G.MondeGen(); const vu = new Map<string, (typeof L)[number]>(); for (const [x, z, r] of LIEUX) for (const c of m.cantonsDans(x - r, z - r, x + r, z + r)) for (const o of m.ouvrages(c.i, c.j)) if (G.DESSINES.has(o.genre) && !o.pans) vu.set(o.id, o); L = [...vu.values()]; }, 90_000);

describe('passage libre', () => {
  it('voit tous les genres dessinés', () => { const g = new Set(L.map((o) => o.genre)); for (const k of ['pierre', 'ponceau', 'beton', 'superieur', 'viaduc', 'treillis', 'bois', 'suspendu', 'haubans', 'levant']) expect(g.has(k as never), k).toBe(true); });
  it('ne met rien au-dessus de la chaussée, jusqu’à la hauteur annoncée', () => {
    const fautes: string[] = []; for (const o of L) { const A = G.axeDe(o), H = (o.gabarit ?? 5) - 0.1, half = o.largeur / 2 - 1.3, B = G.boitesOuvrage(o); let n = 0;
      for (let s = 0; s <= A.long; s += 1) { const q = A.en(s); for (const l of [-half + 0.05, -half / 2, 0, half / 2, half - 0.05]) { const x = q.x + q.tz * l, z = q.z - q.tx * l; for (const b of B) { if (Math.abs(b.x - x) > 60 || Math.abs(b.z - z) > 60) continue; const dx = x - b.x, dz = z - b.z, si = Math.sin(b.yaw), co = Math.cos(b.yaw); if (Math.abs(dx * co - dz * si) < b.hx && Math.abs(dx * si + dz * co) < b.hz && b.y + b.hy > q.y + 0.12 && b.y - b.hy < q.y + H) n++; } } }
      if (n) fautes.push(`${o.id} ${n}`); }
    expect(fautes).toEqual([]);
  });
  it('fait monter au trottoir en pente douce : aucune marche de plus de quatre centimètres sur la rampe', () => {
    const fautes: string[] = []; let vus = 0; for (const o of L.filter((q) => q.genre === 'beton' || q.genre === 'superieur')) { const A = G.axeDe(o), B = G.boitesOuvrage(o), half = o.largeur / 2 - 1.3; if (o.jours) continue; for (const c of [1, -1]) for (const [e, d] of [[0, 1], [A.long, -1]] as const) { let avant = 0; vus++;
      for (let u = 0.03; u < 2.6; u += 0.05) { const q = A.en(e + d * u), l = c * (half + 0.4), x = q.x + q.tz * l, z = q.z - q.tx * l; let h = 0; for (const b of B) { const dx = x - b.x, dz = z - b.z, si = Math.sin(b.yaw), co = Math.cos(b.yaw); if (Math.abs(dx * co - dz * si) < b.hx && Math.abs(dx * si + dz * co) < b.hz && b.y + b.hy < q.y + 1) h = Math.max(h, b.y + b.hy - q.y); } if (Math.abs(h - avant) > (u < 2 ? 0.04 : 0.08) + (Math.abs(A.en(e + d * (u + 0.45)).y - q.y))) fautes.push(`${o.id} ${u.toFixed(2)} ${avant.toFixed(3)} ${h.toFixed(3)}`); avant = h; } if (Math.abs(avant - 0.14) > 0.12) fautes.push(`${o.id} fin ${avant.toFixed(3)}`); } }
    expect(vus).toBeGreaterThan(20); expect(fautes).toEqual([]);
  });
  it('laisse passer les autres chaussées, bretelles et croisements compris', () => {
    const fautes: string[] = []; let vues = 0; for (const o of L) { const A = G.axeDe(o), B = G.boitesOuvrage(o), q = A.en(A.long / 2), R = A.long / 2 + 15;
      for (const r of m.routesDans(q.x - R, q.z - R, q.x + R, q.z + R)) { if (r.id === o.route) continue; let n = 0, voit = false; for (const e of r.samples) { if (e.prof || Math.abs(e.x - q.x) > R || Math.abs(e.z - q.z) > R) continue; for (const l of [-r.half + 0.05, -r.half / 2, 0, r.half / 2, r.half - 0.05]) { const x = e.x + e.tz * l, z = e.z - e.tx * l; for (const b of B) { const dx = x - b.x, dz = z - b.z, si = Math.sin(b.yaw), co = Math.cos(b.yaw); if (Math.abs(dx * co - dz * si) >= b.hx || Math.abs(dx * si + dz * co) >= b.hz) continue; voit = true; if (b.y + b.hy > e.y + 0.2 && b.y - b.hy < e.y + 3.5) n++; } } } if (voit) vues++; if (n) fautes.push(`${o.id} ${r.id} ${n}`); } }
    expect(vues).toBeGreaterThan(3); expect(L.some((o) => o.jours), 'un parapet ouvert devant une bretelle').toBe(true); expect(fautes).toEqual([]);
  });
});
