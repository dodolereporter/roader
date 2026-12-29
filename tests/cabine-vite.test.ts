import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { IMAGES_FIXES } from '../apps/client/src/ui/images-fixes.ts';
import { RUBRIQUES, TENUE_DEPART, type Contexte } from '../apps/client/src/ui/rubriques.ts';
import { humainParDefaut, validerHumain } from '../apps/client/src/render/humains/donnees.ts';

const AVATAR = validerHumain(humainParDefaut());

// Une image absente se photographie sur place : un personnage entier à rebâtir, sur la machine du joueur, à chaque case.
describe('la cabine s’ouvre avec des images toutes faites', () => {
  const faites = new Set(IMAGES_FIXES.split(' ')), c: Contexte = { d: AVATAR, base: AVATAR, cote: 'deux', graine: 0 };
  it('au plus une photo sur place par rubrique : celle du joueur lui-même', () => {
    const manque: string[] = [];
    for (const r of [...Object.values(RUBRIQUES).flat(), TENUE_DEPART]) { let n = 0; for (const i of r.images(c)) if (i.flou) n++; else if (!faites.has('h-' + i.fixe)) manque.push(i.fixe); expect(n, r.id).toBeLessThanOrEqual(1); }
    expect(manque).toEqual([]);
  });
  it('chaque image annoncée est livrée avec le jeu', () => { for (const n of faites) expect(existsSync(join(import.meta.dirname, '../apps/client/public/vignettes', n + '.webp')), n).toBe(true); });
  it('derrière la cabine fermée ou la grande carte, le monde ne se dessine plus mais se tient prêt', () => {
    const g = readFileSync(join(import.meta.dirname, '../apps/client/src/game/game.ts'), 'utf8'); expect(g).toMatch(/if \(suit\) this\.world\.update\(pas, env\)/); expect(g).toMatch(/!this\.presentoir\.clos && ui\.get\(\)\.panel !== 'carte' \|\| this\.images % 4 === 0/);
  });
});
