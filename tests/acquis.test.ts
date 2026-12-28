/** Rien ne se personnalise sans prix ni source ; ce qui se trouve seulement ne se devine pas ; les premiers gains suffisent vite. */
import { expect, test } from 'vitest';
import { cleTeinte, DEPART, REGISTRE, statut } from '../packages/content/src/acquis.ts';
import { A_TROUVER, CACHES, COMPLET, repriseDe, SEULS, SKINS_TOUS } from '../apps/server/src/acquis-monde.ts';
import { CHANCES, RARETES, RAYON, rareteObjet, tirerRarete } from '../packages/content/src/raretes.ts';
import { AUTOCOLLANTS, CARROSSERIE, FRESQUES, GARNITURES, MOTIFS_BANDE, MOTIFS_HUMAIN, PIECES_HUMAIN, REVETEMENTS, ROUES, suiteButin, TOUS_OBJETS } from '@roader/content';

test('chaque entrée s’achète, se trouve, se paie à la pose ou vient avec le départ', () => {
  for (const q of COMPLET.values()) { expect(RARETES, q.cle).toContain(q.rarete); expect(CACHES.includes(q) || q.depart || q.prix !== null || q.monde || q.a === 'pose' && q.mat > 0, q.cle).toBeTruthy(); if (q.prix !== null) { expect(q.prix, q.cle).toBeGreaterThan(0); expect(repriseDe(q.cle), q.cle).toBeLessThan(q.prix); } }
});
test('aucun oubli : tout ce que le jeu sait poser est au registre, et rien d’inventé', () => {
  const de = (f: string, t: object) => (Array.isArray(t) ? t as string[] : Object.keys(t)).map((k) => `${f}:${k}`), l = [...de('habit', PIECES_HUMAIN), ...de('tissu', MOTIFS_HUMAIN), ...de('bande', MOTIFS_BANDE), ...de('fresque', FRESQUES), ...de('autocollant', AUTOCOLLANTS), ...de('garniture', GARNITURES), ...de('revetement', REVETEMENTS), ...de('roue', ROUES), ...Object.entries(CARROSSERIE).flatMap(([p, t]) => Object.keys(t).map((k) => `carrosserie:${p}:${k}`)), ...['email', 'nacre', 'alu', 'satin', 'mat'].map((k) => 'finition:' + k)];
  expect(l.filter((k) => !COMPLET.has(k))).toEqual([]); const connus = new Set(l); expect([...COMPLET.values()].filter((q) => !['teinte', 'lettrage', 'forme'].includes(q.famille) && q.cle !== 'bande:uni' && !connus.has(q.cle)).map((q) => q.cle)).toEqual([]);
});
test('ce qui se trouve seulement est absent du registre public ; son statut est celui d’une clé inconnue', () => {
  const rien = new Set<string>(); for (const q of [...SEULS, ...CACHES]) { expect(REGISTRE.has(q.cle), q.cle).toBe(false); expect(statut(rien, new Set([q.cle]), q.cle), q.cle).toBe(null); expect(statut(new Set([q.cle]), rien, q.cle)).toEqual({ a: 'moi' }); }
  expect(statut(rien, rien, 'habit:parka')).toBe(null); expect(statut(rien, new Set(['habit:parka']), 'habit:parka')).toMatchObject({ a: 'acheter' });
});
test('départ : de quoi se couvrir ; rien d’offert n’est à trouver', () => { for (const k of ['habit:tshirt', 'habit:jean_use', 'habit:baskets_toile', 'habit:chaussettes', 'tissu:uni', 'finition:email']) expect(DEPART.has(k), k).toBe(true); expect(A_TROUVER.some((q) => DEPART.has(q.cle))).toBe(false); });
test('au moins cinq habits et cinq teintes à quinze minutes de paie (140 crédits par heure)', () => { for (const f of ['habit', 'teinte']) expect([...REGISTRE.values()].filter((q) => q.famille === f && q.prix !== null && q.prix <= 35).length, f).toBeGreaterThan(4); });
test('une rareté sur chaque objet du jeu', () => { expect((TOUS_OBJETS as readonly string[]).filter((k) => !rareteObjet(k) && k !== 'sherlock')).toEqual([]); });
test('chances : le tableau tombe juste sur 200 000 tirages, chaque rareté a de quoi tirer', () => {
  const h = suiteButin('raretes'), n = 200_000, c: Record<string, number> = {}; for (let i = 0; i < n; i++) { const r = tirerRarete(h()); c[r] = (c[r] ?? 0) + 1; } expect(Object.values(CHANCES).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9); expect(Object.values(RAYON).reduce((a, b) => a + b, 0)).toBeCloseTo(20, 9);
  for (const r of RARETES) { expect(Math.abs((c[r] ?? 0) / n - CHANCES[r]), r).toBeLessThan(0.003); expect(A_TROUVER.some((q) => q.rarete === r), r).toBe(true); expect((TOUS_OBJETS as readonly string[]).some((k) => rareteObjet(k) === r), r).toBe(true); }
});
test('skins : toutes les pièces existent, ce qui est posé est ce qui se possède, un skin en vente ne contient rien de caché', () => {
  for (const k of SKINS_TOUS) { expect(k.pieces.every((c) => COMPLET.has(c)), k.cle).toBe(true); if (k.vente) expect(k.pieces.filter((c) => COMPLET.get(c)!.prix === null), k.cle).toEqual([]);
    const pose = new Set<string>(), t = (h?: string) => { if (h) pose.add(cleTeinte(h)); }; for (const q of Object.values(k.tenue ?? {})) if (q) { pose.add('habit:' + q.id); if (q.m) pose.add('tissu:' + q.m); t(q.c); t(q.c2); } const p = k.peinture; if (p) { t(p.base); t(p.roof); if (p.finish) pose.add('finition:' + p.finish); for (const b of p.stripes ?? []) { t(b.color); t(b.color2); if (b.motif) pose.add('bande:' + b.motif); } } if (k.roues) pose.add('roue:' + k.roues.cle);
    expect([...pose].filter((c) => !DEPART.has(c) && !k.pieces.includes(c as never)), k.cle).toEqual([]); expect(k.pieces.filter((c) => !pose.has(c)), k.cle).toEqual([]); }
});
