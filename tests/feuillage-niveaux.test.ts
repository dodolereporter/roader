import { expect, it } from 'vitest';
import { FRAG_SURFACE, VERT_WORLD } from '../apps/client/src/render/world/glsl.ts';
/* Passage d'un niveau de végétation à l'autre : une trame d'écran hachurait les arbres à 20 m, une demi-opacité tramait l'herbe à 8 m. */
it('aucun passage de niveau ne dépend de la place du point à l’écran', () => { const lignes = FRAG_SURFACE.slice(FRAG_SURFACE.indexOf('float hh=vLeaf.y')).split('\n').filter((l) => /\btrame\b/.test(l) && !/^\s*\/\/|float hh=vLeaf.y/.test(l)); expect(lignes).toHaveLength(1); expect(lignes[0]).toContain('uShelter'); });
it('l’herbe change de modèle par la taille, jamais par l’opacité', () => { const bloc = VERT_WORLD.slice(VERT_WORLD.indexOf('else if(c>11.5)'), VERT_WORLD.indexOf('if(voit<=0.)')); expect(bloc).not.toContain('fondu='); expect(bloc).toContain('min(1.,2.*voit)'); });
/** Le même calcul que le nuanceur : part de feuillage gardée par le niveau qui s'en va et par celui qui arrive. */
const n = (x: number, y: number, z: number) => Math.min(0.98, Math.max(0.02, 0.5 + 0.27 * (Math.sin(x + 1.7 * Math.sin(y * 0.61)) + Math.sin(y * 1.13 + 1.5 * Math.sin(z * 0.57)) + Math.sin(z * 0.93 + 1.6 * Math.sin(x * 0.67)))));
it('les plages couvrent tout l’arbre : rien ne manque au début ni à la fin, et la moitié a changé au milieu', () => {
  const N: number[] = []; for (let x = 0; x < 60; x += 1.7) for (let y = 0; y < 60; y += 1.9) for (let z = 0; z < 60; z += 2.3) N.push(n(x, y, z)); const part = (s: number) => N.filter((v) => v > s).length / N.length;
  expect(part(0)).toBe(1); expect(part(1)).toBe(0); expect(part(0.5)).toBeGreaterThan(0.42); expect(part(0.5)).toBeLessThan(0.58); expect(part(0.25)).toBeGreaterThan(0.65); expect(part(0.75)).toBeLessThan(0.35);
});
