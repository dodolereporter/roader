/** Les comptes d'avant les humains réalistes gardent leur apparence. */
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { defaultAvatar, humainDepuisAvatar, humainValide, lou, PIECES_HUMAIN, PIECES_REMPLACEES, validerHumain } from '@roader/content';
import { apparence, graineDe } from '../apps/server/src/etat.ts';
import { acte } from '../apps/server/src/valide.ts';

describe('comptes existants', () => {
  it('convertit chaque ancien personnage sans rien perdre, toujours de la même façon', () => {
    for (let n = 0; n < 24; n++) {
      const a = defaultAvatar(n), q = apparence('j_' + n, a), d = q.avatar; expect(q.ancienne).toEqual(a); expect(humainValide(d)).toBe(true); expect(apparence('j_' + n, a)).toEqual(q);
      expect([d.tenue.haut!.c, d.tenue.bas!.c, d.tenue.chaussureG!.c, d.tenue.chaussureD!.c, d.tenue.chapeau!.c, d.cheveux.c]).toEqual([a.top, a.bottom, a.shoeL, a.shoeR, a.hatColor, a.hair]); expect(d.pilosite.id).toBe(a.beard); expect(d.tenue.haut!.id).toBe(a.tie ? 'chemise_cravate' : 'tshirt');
    }
    expect(graineDe('j_a')).not.toBe(graineDe('j_b')); expect(humainDepuisAvatar(defaultAvatar(0), 1)).not.toEqual(humainDepuisAvatar(defaultAvatar(0), 2));
  });
  it('laisse intact un compte déjà converti, et répare un compte sans apparence', () => { const d = lou(); expect(apparence('x', d)).toEqual({ avatar: d }); expect(humainValide(apparence('x', undefined as never).avatar)).toBe(true); });
  it('remplace les pièces retirées du catalogue par une pièce valable du même genre', () => {
    const P = PIECES_HUMAIN as Record<string, { cat: string }>, ou: Record<string, string> = { mitaines: 'gants', pull_use: 'haut', bottes_pluie: 'chaussureG', ballerines: 'chaussureG', lunettes_rectangle: 'lunettes', lunettes_fines: 'lunettes', lunettes_3d: 'lunettes' };
    for (const [a, b] of Object.entries(PIECES_REMPLACEES)) { expect(P[a]).toBeUndefined(); expect(P[b]).toBeDefined(); const e = ou[a] ?? 'chapeau', d = lou(), v = validerHumain({ ...d, tenue: { ...d.tenue, [e]: { id: a, c: '#334455' } } }); expect(v.tenue[e as 'chapeau']).toEqual({ id: b, c: '#334455' }); expect(existsSync(new URL(`../apps/client/public/models/humains/habits/${b}.bin`, import.meta.url))).toBe(true); }
    expect(humainDepuisAvatar({ ...defaultAvatar(0), hat: 'melon', hatColor: '#112233' }, 3).tenue.chapeau).toEqual({ id: 'chapeau_melon', c: '#112233' });
  });
  it('nettoie ce qui vient du réseau et refuse l’ancien format', () => {
    const d = lou(); expect(acte({ k: 'avatar', avatar: { ...d, taille: 9, pirate: 1 }, name: 'Lou' })).toEqual({ k: 'avatar', avatar: { ...d, taille: 2.1 }, name: 'Lou' }); expect(() => acte({ k: 'avatar', avatar: defaultAvatar(1), name: 'Lou' })).toThrow(/Rechargez/); expect(() => acte({ k: 'avatar', avatar: {}, name: 'x' })).toThrow();
  });
});
