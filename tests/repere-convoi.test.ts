/** Convoi déplacé par le serveur : le GPS y mène, puis rend la main une fois sur place. */
import { beforeAll, expect, test, vi } from 'vitest';
let S: typeof import('../apps/client/src/ui/suivi.ts'), U: typeof import('../apps/client/src/ui/store.ts');
beforeAll(async () => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} }); vi.stubGlobal('window', globalThis); vi.stubGlobal('Path2D', class { moveTo() {} lineTo() {} closePath() {} });
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => null, style: {} }), addEventListener() {}, documentElement: { style: {} } }); S = await import('../apps/client/src/ui/suivi.ts'); U = await import('../apps/client/src/ui/store.ts');
}, 60_000);
const attendre = (f: () => boolean) => vi.waitFor(() => { if (!f()) throw new Error('pas encore'); }, 8000);
test('le repère porte son nom, tient tant qu’on est loin, s’efface à l’arrivée ; un autre repère passe devant', async () => {
  const { ui } = U; ui.set({ pos: [100, 5, 100] }); const fin = S.demarrerSuivi({ waypoint: (p: [number, number] | null) => ui.set({ waypoint: p }) } as never);
  S.guiderVers('Votre convoi', [300, 100]); expect(ui.get().waypoint).toEqual([300, 100]); expect(S.nomDe([300, 100])).toBe('Votre convoi');
  ui.set({ pos: [150, 5, 100] }); await new Promise((ok) => setTimeout(ok, 1500)); expect(ui.get().waypoint).toEqual([300, 100]);
  ui.set({ pos: [290, 5, 100] }); await attendre(() => ui.get().waypoint === null);
  S.guiderVers('Votre convoi', [600, 100]); ui.set({ waypoint: [900, 900] }); await new Promise((ok) => setTimeout(ok, 1500)); ui.set({ pos: [600, 5, 100] }); await new Promise((ok) => setTimeout(ok, 1500)); expect(ui.get().waypoint).toEqual([900, 900]); fin();
}, 30_000);
