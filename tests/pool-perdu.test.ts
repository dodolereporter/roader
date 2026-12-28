import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MUET, Pool } from '../apps/client/src/render/world/pool.ts';

/** Réponse après tant de ms, erreur, ou silence. */
type Suite = number | 'erreur' | 'muet';
class Faux {
  onmessage: ((e: { data: unknown }) => void) | null = null; onerror: ((e: { message: string }) => void) | null = null; onmessageerror: (() => void) | null = null; fini = false;
  constructor(private suite: Suite[], private de: number) {}
  postMessage(m: { id: number }) { const r = this.suite.shift() ?? 5, dire = (f: () => void, t: number) => setTimeout(() => { if (!this.fini) f(); }, t); dire(() => this.onmessage?.({ data: { debut: m.id } }), 1); if (r === 'erreur') dire(() => this.onerror?.({ message: 'boum' }), 5); else if (r !== 'muet') dire(() => this.onmessage?.({ data: { t: 'collisions', id: m.id, de: this.de } }), r); }
  terminate() { this.fini = true; }
}
const monter = (suite: Suite[], n = 1) => { const nes: Faux[] = [], recus: number[] = [], pool = new Pool(n, () => { const w = new Faux(suite, nes.length); nes.push(w); return w as unknown as Worker; }); return { nes, recus, pool, demander: () => new Promise<{ de: number }>((ok, non) => pool.ask({ t: 'collisions' } as never, () => 0, (r) => { recus.push((r as unknown as { de: number }).de); ok(r as never); }, undefined, non)) }; };
const passer = (t: number) => vi.advanceTimersByTimeAsync(t);
describe('demande perdue par un Worker', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.spyOn(console, 'warn').mockImplementation(() => {}); vi.spyOn(console, 'error').mockImplementation(() => {}); }); afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
  it('repart une fois après une erreur, sur un Worker neuf', async () => { const { nes, pool, demander } = monter(['erreur']), p = demander(); await passer(20); expect((await p).de).toBe(1); expect(nes[0]!.fini).toBe(true); expect(pool.pending).toBe(0); });
  it("un Worker lent n'est pas arrêté : première réponse gardée, une seule pose, équipe au complet", async () => {
    const { nes, recus, pool, demander } = monter([MUET + 4000, 20000]), p = demander(); await passer(MUET - 1000); expect(nes.length).toBe(1); await passer(3000); expect(nes.length).toBe(2); expect(nes[0]!.fini).toBe(false); await passer(4000); expect((await p).de).toBe(0); expect(nes[0]!.fini).toBe(true);
    await passer(60000); expect(recus).toEqual([0]); expect(pool.pending).toBe(0); void demander(); void demander(); await passer(20); expect(recus).toEqual([0, 1, 1]); expect(nes.length).toBe(2);
  });
  it('le second essai peut gagner aussi, le premier est alors arrêté', async () => { const { nes, recus, demander } = monter([MUET * 1.9, 50]); void demander(); await passer(MUET * 3); expect(recus).toEqual([1]); expect(nes[0]!.fini).toBe(true); });
  it("le délai part du début du calcul, pas de l'attente en file", async () => { const { nes, recus, demander } = monter([MUET * 0.8, MUET * 0.8, MUET * 0.8]); void demander(); void demander(); void demander(); await passer(MUET * 2.5); expect(recus.length).toBe(3); expect(nes.length).toBe(1); });
  it('page cachée : le délai repart de zéro au retour', async () => { const d = { hidden: false }; vi.stubGlobal('document', d); const { nes, demander } = monter(['muet']); void demander(); await passer(MUET * 0.9); d.hidden = true; await passer(MUET * 5); expect(nes.length).toBe(1); d.hidden = false; await passer(MUET * 0.9); expect(nes.length).toBe(1); await passer(MUET * 0.2); expect(nes.length).toBe(2); });
  it("ordinateur en veille : le trou dans l'horloge ne compte pas", async () => { const { nes, demander } = monter(['muet']); void demander(); await passer(MUET * 0.9); const t = performance.now(); vi.spyOn(performance, 'now').mockImplementation(() => t + 3600000 + Date.now() - d0); const d0 = Date.now(); await passer(MUET * 0.9); expect(nes.length).toBe(1); await passer(MUET * 0.2); expect(nes.length).toBe(2); });
  for (const r of ['erreur', 'muet'] as const) it(`rend une erreur claire après deux échecs (${r}), puis sert la suite`, async () => {
    const { nes, pool, demander } = monter([r, r]), p = demander(), q = expect(p).rejects.toThrow(r === 'erreur' ? 'Calcul du décor en échec (collisions) : boum' : 'aucune réponse'); await passer(2 * MUET + 5000); await q; expect(pool.pending).toBe(0); expect(nes.slice(0, 2).every((w) => w.fini)).toBe(true); const s = demander(); await passer(20); expect((await s).de).toBe(2);
  });
  it('lent puis en erreur pendant le second essai : on attend le second', async () => { const { recus, nes, demander } = monter(['muet', 5000]); void demander(); await passer(MUET + 2500); nes[0]!.onerror!({ message: 'boum' }); await passer(6000); expect(recus).toEqual([1]); });
  it('ne recrée pas sans fin un Worker qui échoue sans rien faire', async () => { const { nes } = monter([]); nes[0]!.onerror!({ message: '' }); await passer(MUET * 3); expect(nes.length).toBe(1); });
  it('ne relance rien une fois fermé', async () => { const { nes, pool, demander } = monter(['muet']); void demander(); pool.dispose(); await passer(MUET * 3); expect(nes.length).toBe(1); });
});
