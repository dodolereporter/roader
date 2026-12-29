import { expect, test } from 'vitest';
import { relancer, SECONDES } from '../apps/client/src/game/relance.ts';
const banc = () => { const m = new Map<string, string>(), file: (() => void)[] = [], b = { t: 1e12, occupe: false, vus: [] as (number | string)[], recharges: 0, casse: false, tour() { b.t += 1000; file.shift()?.(); }, go() { relancer({ patienter: () => b.vus.push('attend'), compter: (n) => b.vus.push(n), arreter: () => b.vus.push('bouton') }, { ici: { getItem: (k) => { if (b.casse) throw new Error('bloqué'); return m.get(k) ?? null; }, setItem: (k, v) => void m.set(k, v) }, heure: () => b.t, occupe: () => b.occupe, recharger: () => { b.recharges++; }, dans: (f) => file.push(f) }); } }; return b; };
test('page périmée : compte à rebours, une relance, jamais en boucle', () => {
  const b = banc(); b.go(); for (let k = 0; k < 9; k++) b.tour(); expect(b.vus).toEqual([4, 3, 2, 1]); expect(SECONDES).toBe(4); expect(b.recharges).toBe(1);
  b.go(); for (let k = 0; k < 9; k++) b.tour(); expect(b.vus.at(-1)).toBe('bouton'); expect(b.recharges).toBe(1); b.t += 3e6; b.go(); for (let k = 0; k < 9; k++) b.tour(); expect(b.recharges).toBe(2);
});
test('elle attend la fin d’un message ou d’un envoi, même commencé pendant le compte', () => {
  const b = banc(); b.occupe = true; b.go(); for (let k = 0; k < 20; k++) b.tour(); expect(b.recharges).toBe(0); expect(new Set(b.vus)).toEqual(new Set(['attend'])); b.occupe = false; b.tour(); b.tour(); expect(b.vus.slice(-2)).toEqual([4, 3]);
  b.occupe = true; b.tour(); expect(b.vus.at(-1)).toBe('attend'); b.occupe = false; for (let k = 0; k < 6; k++) b.tour(); expect(b.vus.slice(-4)).toEqual([4, 3, 2, 1]); expect(b.recharges).toBe(1);
});
test('mémoire du navigateur bloquée : le bouton, pas de relance', () => { const b = banc(); b.casse = true; b.go(); for (let k = 0; k < 9; k++) b.tour(); expect(b.vus).toEqual(['bouton']); expect(b.recharges).toBe(0); });
