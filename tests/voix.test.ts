/** Codage de repli des voix, essayé hors du navigateur. */
import { expect, test } from 'vitest';
import { deMulaw, reduire, versMulaw } from '../apps/client/src/audio/voix.ts';

test('µ-law : aller et retour fidèles, silence muet, écrêtage propre', () => {
  expect(Math.abs(deMulaw(versMulaw(0)))).toBeLessThan(0.001);
  for (const v of [-0.9, -0.5, -0.1, -0.01, 0.01, 0.1, 0.5, 0.9]) expect(Math.abs(deMulaw(versMulaw(v)) - v)).toBeLessThan(Math.abs(v) * 0.05 + 0.0005);
  expect(deMulaw(versMulaw(3))).toBeGreaterThan(0.95); expect(deMulaw(versMulaw(-3))).toBeLessThan(-0.95);
});
test('réduction de 48 à 8 kHz : six fois moins d’échantillons, une voix grave reste entière', () => {
  const x = Float32Array.from({ length: 2880 }, (_, i) => 0.5 * Math.sin(2 * Math.PI * 300 * i / 48000)), o = reduire(x); expect(o.length).toBe(480); let crete = 0; for (const q of o) crete = Math.max(crete, Math.abs(deMulaw(q))); expect(crete).toBeGreaterThan(0.45); expect(crete).toBeLessThan(0.55);
});
