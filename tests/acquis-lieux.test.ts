/** Habits, peintures et pièces : trouvables au bon endroit, les plus belles loin du départ ; chaque village a ses rayons. */
import { describe, expect, it } from 'vitest';
import { suiteButin, type LieuButin } from '@roader/content';
import { poidsAcquis, tirerAcquis } from '../apps/server/src/acquis-lieux.ts';
import { A_TROUVER, SEULS } from '../apps/server/src/acquis-monde.ts';
import { rayonDe, ROTATION, type Boutique } from '../apps/server/src/rayons.ts';
import { VILLAGES } from '../apps/server/src/habits-lieux.ts';
import { REGISTRE } from '../packages/content/src/acquis.ts';

const LIEUX: LieuButin[] = ['garage', 'hangar', 'quai', 'plage', 'motel', 'bourg', 'aire', 'hauteurs', 'phare', 'campagne', 'oasis', 'poste'], BIOMES = ['bocage', 'canyon', 'delta', 'dunes', 'falaises', 'foret', 'haute', 'mediterranee', 'montagne', 'plages', 'plaine', 'saline', 'steppe', 'toundra', 'volcan'];
const place = (lieu: LieuButin, biome = 'plaine', loin = 0.5, genre: 'sol' | 'mur' | 'boite' = 'sol', ou = 'Village') => ({ lieu, biome, loin, genre, ou });
const tirages = (s: ReturnType<typeof place>, n = 400) => { const h = suiteButin(JSON.stringify(s)), l: string[] = []; for (let i = 0; i < n; i++) { const k = tirerAcquis(s, h()); if (k) l.push(k.cle); } return l; };

describe('dans le monde', () => {
  it('chaque chose à trouver a au moins un lieu, lots à venir compris', () => { expect(A_TROUVER.filter((q) => !LIEUX.some((l) => BIOMES.some((b) => (['sol', 'boite'] as const).some((g) => poidsAcquis(place(l, b, 0.8, g), q) > 0)))).map((q) => q.cle)).toEqual([]); });
  it('rien de rare près du départ, davantage au loin', () => { const rare = new Set<string>(A_TROUVER.filter((q) => !['commun', 'peu commun'].includes(q.rarete)).map((q) => q.cle)), part = (loin: number) => { const l = LIEUX.flatMap((x) => tirages(place(x, 'plaine', loin))); return l.filter((k) => rare.has(k)).length / l.length; }; expect(part(0.05)).toBe(0); expect(part(0.9)).toBeGreaterThan(part(0.2)); expect(part(0.9)).toBeLessThan(0.45); });
  it('pas de pare-chocs au motel, pas de roue dans une commode', () => { const piece = (k: string) => /^(roue|carrosserie):/.test(k); expect(tirages(place('motel')).some(piece)).toBe(false); expect(tirages(place('garage', 'plaine', 0.5, 'boite')).some(piece)).toBe(false); expect(tirages(place('garage')).some(piece)).toBe(true); });
  it('les habits suivent le pays', () => { const n = (b: string, k: string) => Array.from({ length: 12 }, (_, i) => tirages(place('bourg', b, 0.5, 'sol', 'V' + i))).flat().filter((q) => q === 'habit:' + k).length; expect(n('toundra', 'parka')).toBeGreaterThan(n('plages', 'parka') * 3); expect(n('plages', 'tongs')).toBeGreaterThan(n('toundra', 'tongs') * 3); });
  it('jamais deux fois la même chose tant qu’il en reste d’autres', () => { const eu = new Set<string>(), s = place('bourg'); for (let i = 0; i < 30; i++) { const k = tirerAcquis(s, (i * 0.137) % 1, eu)!.cle; expect(eu.has(k)).toBe(false); eu.add(k); } });
});
describe('en rayon', () => {
  const M = (i: number, sorte: Boutique['sorte'], biome = BIOMES[i % 15]!): Boutique => ({ id: `${sorte}-${i}`, sorte, village: 'V' + i, biome, activite: biome === 'montagne' ? 'montagne' : biome === 'plages' ? 'port' : VILLAGES[i % 6]! }), cles = (m: Boutique, t = 0) => new Set(rayonDe(m, t).map((a) => a.cle)), commun = (a: Set<string>, b: Set<string>) => [...a].filter((k) => b.has(k)).length;
  it('la bonne taille, sans doublon, au prix du registre, et rien de ce qui se trouve seulement', () => { const seuls = new Set<string>(SEULS.map((q) => q.cle)); for (let i = 0; i < 60; i++) for (const s of ['habits', 'auto'] as const) for (const t of [0, ROTATION * 5.5]) { const l = rayonDe(M(i, s), t); expect(l.length).toBeGreaterThanOrEqual(s === 'habits' ? 14 : 16); expect(l.length).toBeLessThanOrEqual(s === 'habits' ? 20 : 24); expect(new Set(l.map((a) => a.cle)).size).toBe(l.length); for (const a of l) { expect(a.prix).toBe(REGISTRE.get(a.cle)!.prix); expect(seuls.has(a.cle)).toBe(false); } } });
  it('après une rotation, la moitié au moins reste, le reste change', () => { let change = 0; for (let i = 0; i < 30; i++) { const m = M(i, 'habits'), a = cles(m, 1e12), b = cles(m, 1e12 + ROTATION); expect(cles(m, 1e12)).toEqual(a); expect(commun(a, b)).toBeGreaterThanOrEqual(a.size / 2); change += a.size - commun(a, b); } expect(change / 30).toBeGreaterThan(2); });
  it('deux villages d’un même pays ne vendent pas la même chose', () => { let t = 0; for (let i = 0; i < 40; i++) { const a = cles(M(i, 'habits', 'montagne')), b = cles(M(i + 1, 'habits', 'montagne')); expect(commun(a, b) / a.size).toBeLessThan(0.85); t += commun(a, b) / a.size; } expect(t / 40).toBeLessThan(0.65); });
  it('la montagne vend du chaud, la plage du léger', () => { const n = (b: string, k: string) => Array.from({ length: 60 }, (_, i) => cles(M(i, 'habits', b))).filter((s) => s.has('habit:' + k)).length; expect(n('montagne', 'parka')).toBeGreaterThan(n('plages', 'parka') * 3); expect(n('plages', 'tongs')).toBeGreaterThan(n('montagne', 'tongs') * 3); });
  it('trente magasins de chaque sorte vendent tout ce qui est à vendre en un mois', () => { const vu = new Set<string>(); for (let i = 0; i < 30; i++) for (const s of ['habits', 'auto'] as const) for (let k = 0; k < 10; k++) for (const c of cles(M(i, s), k * ROTATION)) vu.add(c); expect([...REGISTRE.values()].filter((q) => q.prix !== null && !vu.has(q.cle)).map((q) => q.cle)).toEqual([]); });
});
