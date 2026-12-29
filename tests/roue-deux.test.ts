/** Page « à deux » de la roue : ouverte d'office face à quelqu'un, absente sinon, refermée quand la personne s'en va. */
import { afterEach, beforeAll, expect, test, vi } from 'vitest';
import { CLES_DUO } from '@roader/content';
import { EMOTES } from '@roader/protocol';
beforeAll(() => { vi.stubGlobal('window', globalThis); vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} }); });
const { gestes, liste, pages, PAR_PAGE, parts, rang, secteur } = await import('../apps/client/src/ui/gestes.ts'); const lou = { id: 'a', nom: 'Lou' };
afterEach(() => { gestes.fermer(); gestes.cible = () => null; });
test('seul, la roue ne montre que ses propres gestes', () => { gestes.ouvrir(false); expect(gestes.get().deux).toBe(false); expect(liste(gestes.get())).toEqual([...EMOTES]); expect(pages(gestes.get()).some((q) => q.deux)).toBe(false); });
test('face à quelqu’un, la page « à deux » vient d’abord et la molette mène aux autres', () => {
  gestes.cible = () => lou; gestes.ouvrir(false); expect(gestes.get().deux).toBe(true); expect(liste(gestes.get())).toEqual([...CLES_DUO]); expect(rang(gestes.get())).toBe(0);
  gestes.tourner(1); expect(gestes.get().deux).toBe(false); expect(liste(gestes.get())).toEqual([...EMOTES]); gestes.tourner(1); expect(gestes.get().deux).toBe(true); gestes.aller(1); expect(gestes.get().deux).toBe(false);
});
test('la personne s’éloigne : la page se referme sur les gestes seuls', () => { gestes.cible = () => lou; gestes.ouvrir(true); gestes.verifier(); expect(gestes.get().deux).toBe(true); gestes.cible = () => null; gestes.verifier(); expect(gestes.get().deux).toBe(false); });
test('relâcher sur un geste à deux envoie l’invitation, sans devenir le geste de l’appui bref', () => { const inviter = vi.fn(), jouer = vi.fn(); gestes.cible = () => lou; gestes.inviter = inviter; gestes.jouer = jouer; gestes.ouvrir(false); gestes.glisse(0, -200); gestes.relache(); expect(inviter).toHaveBeenCalledWith(CLES_DUO[0]); expect(jouer).not.toHaveBeenCalled(); });
test('à deux, autant de parts que de gestes ; seul, huit places fixes', () => {
  gestes.ouvrir(false); expect(parts(gestes.get())).toBe(PAR_PAGE); const v = { ...gestes.get(), deux: true, page: 0, ordre: [...EMOTES, ...CLES_DUO] }; expect(parts(v)).toBe(CLES_DUO.length);
  for (const [x, y] of [[0, -1], [1, 0], [0, 1], [-1, 0]] as const) expect(secteur({ ...v, x, y })).toBeLessThan(CLES_DUO.length); expect(secteur({ ...v, x: 0, y: -1 })).toBe(0); expect(secteur({ ...v, x: 0, y: 0 })).toBeNull();
});
