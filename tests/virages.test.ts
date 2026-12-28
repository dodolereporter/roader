/** Les annonces du GPS : un carrefour, une annonce ; une voiture à contresens est prévenue. */
import { beforeAll, expect, test, vi } from 'vitest';
let S: typeof import('../apps/client/src/ui/suivi.ts');
beforeAll(async () => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} }); vi.stubGlobal('window', globalThis); vi.stubGlobal('Path2D', class { moveTo() {} lineTo() {} closePath() {} });
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => null, style: {} }), addEventListener() {}, documentElement: { style: {} } }); S = await import('../apps/client/src/ui/suivi.ts');
}, 60_000);
type P = [number, number]; const N = 40, PAS = 2.5;
/** Tout droit vers le nord, puis à droite ; `raccord` met un petit tronçon d'une troisième route dans l'angle. */
const coude = (raccord: number) => { const points: P[] = [], voies: number[] = []; for (let k = 0; k < N; k++) { points.push([0, k * PAS]); voies.push(1); } for (let k = 1; k <= raccord; k++) { points.push([k * PAS * 0.7, (N - 1 + k * 0.7) * PAS]); voies.push(2); } const [x, z] = points[points.length - 1]!; for (let k = 1; k < N; k++) { points.push([x + k * PAS, z]); voies.push(3); } return { points, voies, meters: 200, seconds: 20, ferry: false, off: 0 } as never; };
test('un carrefour ne s’annonce qu’une fois, même quand le tracé y change deux fois de route', () => { for (const n of [0, 6, 10, 14]) { const v = S.virages(coude(n)); expect(v.length, `raccord de ${n} points`).toBe(1); expect(v[0]!.sens).toBe('droite'); expect(v[0]!.i).toBeGreaterThan(N - 5); } });
test('deux vrais virages rapprochés restent deux annonces', () => { const r = coude(0) as unknown as { points: P[]; voies: number[] }, [x, z] = r.points[N + 11]!; r.points.length = r.voies.length = N + 12; for (let k = 1; k < N; k++) { r.points.push([x, z + k * PAS]); r.voies.push(4); } expect(S.virages(r as never).map((v) => v.sens)).toEqual(['droite', 'gauche']); });
test('à contresens, demi-tour ; dans un virage normal, rien', () => { const p = (coude(0) as unknown as { points: P[] }).points; expect(S.aRebours(p, 10, Math.PI)).toBe(true); expect(S.aRebours(p, 10, 0)).toBe(false); expect(S.aRebours(p, 10, 1.4)).toBe(false); expect(S.aRebours(p, p.length - 1, 0)).toBe(false); });
