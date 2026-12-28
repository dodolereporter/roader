import { describe, expect, it } from 'vitest';
import { defaultSpec, FRESQUES, MOTIFS_BANDE, validateSpec, type MotifBande, type MotifFresque } from '@roader/content';
import { plan } from '../apps/server/src/valide.ts';
import { bande, fresque } from '../apps/client/src/render/entities/motifs.ts';

/** Contexte de dessin qui note les tracés sans rien peindre. */
function carnet() {
  const o: string[] = []; const g = new Proxy({ o } as Record<string, unknown>, { get: (t, k) => (k in t ? t[k as string] : (...a: unknown[]) => { o.push(String(k) + a.map((x) => (typeof x === 'number' ? x.toFixed(5) : '')).join(',')); }), set: (t, k, v) => { t[k as string] = v; return true; } });
  return { o, g: g as unknown as CanvasRenderingContext2D };
}
describe('motifs de la livrée extérieure', () => {
  it('traverse le contrôle du serveur, et refuse un motif ou une couleur inconnus', () => {
    const s = defaultSpec('caravane'); s.paint.stripes = (Object.keys(MOTIFS_BANDE) as MotifBande[]).slice(0, 6).map((motif, i) => ({ y: 0.5 + i * 0.2, h: 0.1, color: '#d9552b', motif, color2: '#e0a030' }));
    for (const motif of Object.keys(FRESQUES) as MotifFresque[]) { s.paint.mural = { motif, colors: ['#1f5a4c', '#d9552b', '#e8dcc0'], phase: 0, total: 9 }; const r = plan(JSON.parse(JSON.stringify(s))); expect(r.paint).toEqual(s.paint); expect(validateSpec(r)).toBeNull(); }
    const faux = JSON.parse(JSON.stringify(s)); faux.paint.stripes[0].motif = 'toString'; expect(() => plan(faux)).toThrow(); faux.paint.stripes[0].motif = 'damier'; faux.paint.stripes[0].color2 = 'rouge'; expect(() => plan(faux)).toThrow();
  });
  it('garde les livrées anciennes telles quelles', () => { const s = defaultSpec('utilitaire'); expect(plan(JSON.parse(JSON.stringify(s))).paint).toEqual(s.paint); });
  it('dessine toujours la même chose, et rend la main avant cent formes', () => {
    const tours = (f: (g: CanvasRenderingContext2D) => Generator<void, void, void>) => { const c = carnet(); let av = 0, pire = 0; const forme = () => c.o.filter((x) => /^(fill|fillRect|stroke)\b/.test(x)).length; for (const _ of f(c.g)) { const n = forme(); pire = Math.max(pire, n - av); av = n; } pire = Math.max(pire, forme() - av); return { trace: c.o.join('|'), pire, n: forme() }; };
    for (const m of Object.keys(MOTIFS_BANDE) as MotifBande[]) { const f = (g: CanvasRenderingContext2D) => bande(g, m, -1, 6, 0.4, 0.06, '#d9552b', '#e0a030'), a = tours(f); expect(a.trace, m).toBe(tours(f).trace); expect(a.n, m).toBeGreaterThan(0); expect(a.pire, m).toBeLessThanOrEqual(120); expect(a.trace, m).not.toContain('NaN'); }
    for (const m of ['sapins', 'dunes', 'prairie'] as const) { const f = (g: CanvasRenderingContext2D) => fresque(g, m, ['#1f5a4c', '#d9552b', '#e8dcc0'], 3, 8, 14, 0.6, 1.3, (y) => 2 - y), a = tours(f); expect(a.trace, m).toBe(tours(f).trace); expect(a.pire, m).toBeLessThanOrEqual(120); expect(a.trace, m).not.toContain('NaN'); }
  });
});
