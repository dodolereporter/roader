import { NullEngine } from '../apps/client/node_modules/@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '../apps/client/node_modules/@babylonjs/core/scene.js';
import { describe, expect, it } from 'vitest';
import { Etoffes } from '../apps/client/src/render/entities/etoffes.ts';
import type { Materials } from '../apps/client/src/render/entities/matieres.ts';

describe('matières du catalogue', () => {
  it('crée sa série une seule fois, même quand le moteur interroge le matériau pendant la création', () => {
    const moteur = new NullEngine(), scene = new Scene(moteur), e = new Etoffes(scene, { famille: 'haut', all: [] } as unknown as Materials, '', 'haut'), m = e.matiere('catalogue');
    // Le moteur factice n'a pas de série de textures : on en rend une simple, après la question que pose le vrai moteur.
    let creees = 0; const simple = moteur.createRawTexture.bind(moteur);
    moteur.createRawTexture2DArray = ((_d: null, w: number, h: number) => { if (++creees > 5) throw new Error('création en boucle'); m.hasTexture(null as never); return simple(null, w, h, 5, false, false, 1); }) as never;
    const c = e.couches; expect(creees).toBe(1); expect(e.couches).toBe(c); expect(creees).toBe(1);
    expect(m.hasTexture(c)).toBe(true); expect(m.hasTexture(e.feuille)).toBe(true);
    expect(e.octets).toBeLessThan(60 * 2 ** 20); scene.dispose();
  });
});
