import { expect, test } from 'vitest';
import { AutoQuality } from '../apps/client/src/game/quality.ts';
/** Joue s secondes à une cadence donnée ; compte les changements de niveau, qui figent l'image. */
const jouer = (a: AutoQuality, s: number, fps: number | ((a: AutoQuality) => number)) => { let niveaux = 0, tours = 0; for (let t = 0; t < s;) { const dt = 1 / (typeof fps === 'number' ? fps : fps(a)), l = a.level; if (a.frame(dt)) tours++; if (a.level !== l) niveaux++; t += dt; } return { niveaux, tours }; };
test('un ralentissement passager baisse la résolution sans toucher au niveau, puis tout revient', () => {
  const a = new AutoQuality(false); expect(jouer(a, 13, 35).niveaux).toBe(0); expect(a.level).toBe('haut'); expect(a.scale).toBeGreaterThan(1);
  expect(jouer(a, 200, 60).niveaux).toBe(0); expect(a.scale).toBe(1);
});
test('une machine trop faible finit par baisser de niveau', () => { const a = new AutoQuality(false); jouer(a, 90, 25); expect(a.level).toBe('bas'); expect(a.scale).toBeLessThanOrEqual(1.8); });
test('une machine juste ne fait pas d’aller-retour sans fin', () => {
  const a = new AutoQuality(false), r = jouer(a, 1200, (q) => q.scale < 1.1 ? 38 : 60); expect(r.niveaux).toBe(0); expect(r.tours).toBeLessThan(14);
});
test('les images isolées très longues ne font rien baisser', () => { const a = new AutoQuality(false); for (let k = 0; k < 40; k++) { a.frame(0.9); jouer(a, 1, 60); } expect(a.level).toBe('haut'); expect(a.scale).toBe(1); });
test('niveau choisi à la main : la résolution baisse si la carte graphique sature, jamais le niveau', () => {
  const a = new AutoQuality(false), avant = a.level; let r = 0; for (let t = 0; t < 60;) { const dt = 1 / (22 * a.scale ** 1.6); if (a.frame(dt, true)) r++; t += dt; } expect(a.level).toBe(avant); expect(a.scale).toBeGreaterThan(1.3); expect(r).toBeGreaterThan(1);
});
test('processeur trop lent : baisser la résolution ne sert à rien, on garde une image nette', () => {
  const a = new AutoQuality(false); let flou = 0, total = 0; for (let t = 0; t < 300;) { a.frame(1 / 25, true); t += 1 / 25; total++; if (a.scale > 1.01) flou++; } expect(a.scale).toBeLessThanOrEqual(1.2); expect(flou / total).toBeLessThan(0.25);
});
/** Cadence qui suit la taille de l'image : `f` images par seconde à l'échelle donnée. */
const tenir = (q: AutoQuality, f: (s: number) => number, secondes: number, fixe: boolean) => { let lo = 9, hi = 0; for (let t = 0; t < secondes;) { const dt = 1 / f(q.scale); t += dt; q.frame(dt, fixe); lo = Math.min(lo, q.scale); hi = Math.max(hi, q.scale); } return [lo, hi]; };
test('« Nette » ne descend jamais sous la taille normale', () => { const q = new AutoQuality(false); q.nettete('nette'); expect(tenir(q, () => 15, 300, true)).toEqual([1, 1]); expect(tenir(q, () => 15, 120, false)).toEqual([1, 1]); expect(q.level).toBe('bas'); });
test('« Nette » choisie en cours de partie rend tout de suite la taille normale', () => { const q = new AutoQuality(false); tenir(q, (s) => 25 * s * s, 60, true); expect(q.scale).toBeGreaterThan(1); expect(q.nettete('nette')).toBe(true); expect(q.scale).toBe(1); });
test('« Fluide » dessine plus petit d’emblée et ne remonte pas au-dessus', () => { const q = new AutoQuality(false); expect(q.nettete('fluide')).toBe(true); expect(q.scale).toBe(1.4); expect(tenir(q, () => 60, 400, true)).toEqual([1.4, 1.4]); expect(q.nettete('auto')).toBe(false); expect(tenir(q, () => 60, 400, true)[0]).toBe(1); });
