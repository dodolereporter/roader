process.env['MONDE'] = 'continent';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
type Monde = typeof import('@roader/world'); let M: Monde, avant: Monde['fabrique'];
beforeAll(async () => { M = await import('@roader/world'); avant = { ...M.fabrique }; }, 120000);
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); }); afterAll(() => { Object.assign(M.fabrique, avant); });
describe('sol ou canton impossible à calculer', () => {
  it("signale la tuile ratée au lieu de l'attendre, et la redemande après un repos", async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {}); vi.useFakeTimers(); let n = 0, panne = true; const A = M.actif!, bon = { sol: null } as never;
    M.fabrique.collisions = () => { n++; return panne ? Promise.reject(new Error('boum')) : Promise.resolve(bon); };
    expect(A.tuile(3, 3)).toBeNull(); expect(A.ratee(900, 900, 150)).toBeNull(); await vi.advanceTimersByTimeAsync(1); expect(A.ratee(900, 900, 150)?.message).toBe('boum'); expect(A.ratee(-900, -900, 150)).toBeNull();
    for (let i = 0; i < 50; i++) A.tuile(3, 3); expect(n).toBe(1); panne = false; await vi.advanceTimersByTimeAsync(31000); A.tuile(3, 3); await vi.advanceTimersByTimeAsync(1); expect(n).toBe(2); expect(A.ratee(900, 900, 150)).toBeNull(); expect(A.tuile(3, 3)).toBe(bon);
  });
  it("ne retient pas le jeu quand un canton manque, et ne le redemande qu'après un repos", async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {}); vi.useFakeTimers(); let n = 0; M.fabrique.canton = (_i, _j, _recu, rate) => { n++; rate(new Error('boum')); };
    await M.actif!.preparer(30000, 30000, 10); expect(n).toBeGreaterThan(0); const v = n; await M.actif!.preparer(30000, 30000, 10); expect(n).toBe(v); await vi.advanceTimersByTimeAsync(31000); await M.actif!.preparer(30000, 30000, 10); expect(n).toBe(v * 2);
  });
});
