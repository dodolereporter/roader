import { expect, test } from 'vitest';
import { faisceau, texte } from '../apps/client/src/render/world/faisceau.ts';
test('la coupure des phares se pose dans le code de Babylon, une seule fois', () => {
  expect(faisceau()).toBe(true); expect(faisceau()).toBe(true); expect(texte().split('float co=').length).toBe(2);
});
