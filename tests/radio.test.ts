import { describe, expect, it } from 'vitest';
import { receptionDe } from '../apps/client/src/audio/calculs.ts';

describe('réception de la radio', () => {
  it('est nette en plaine par beau temps', () => expect(receptionDe(false, 0, 'plaine')).toBe(1));
  it('se perd sous un tunnel et faiblit sous l’orage ou en altitude', () => { expect(receptionDe(true, 0, 'plaine')).toBeLessThan(0.1); expect(receptionDe(false, 0.8, 'plaine')).toBeLessThan(0.7); expect(receptionDe(false, 0, 'haute')).toBeLessThan(0.8); });
  it('ne tombe jamais tout à fait hors tunnel', () => expect(receptionDe(false, 1, 'haute')).toBeGreaterThanOrEqual(0.2 - 1e-9));
});
