import { expect, it } from 'vitest';
import { VISAGES_DEPART } from '../packages/content/src/index.ts';
import { clesFace, NEZ } from '../apps/client/src/ui/habits.ts';

it('une forme de nez par image, franchement différente des autres et réglable au doigt', () => {
  const k = clesFace('Nez'); expect(NEZ.length).toBe(VISAGES_DEPART.length); expect(new Set(NEZ.map((n) => n[0])).size).toBe(NEZ.length);
  for (const [nom, r] of NEZ) for (const x of Object.keys(r)) { expect(k as string[], `${nom} : ${x}`).toContain(x); expect(Math.abs(r[x as keyof typeof r]!)).toBeLessThanOrEqual(1); }
  for (const [i, a] of NEZ.entries()) for (const b of NEZ.slice(i + 1)) expect(Math.sqrt(k.reduce((s, x) => s + ((a[1][x] ?? 0) - (b[1][x] ?? 0)) ** 2, 0)), `${a[0]} et ${b[0]}`).toBeGreaterThan(0.9);
});
