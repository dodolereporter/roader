/** Les onze pièces retirées faute de licence sûre ne reviennent ni au catalogue, ni dans les fichiers servis, ni sur un ancien personnage. */
import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import { humainAleatoire, optionsHumain, PIECES_HUMAIN, PIECES_REMPLACEES, validerHumain } from '../packages/content/src/humain.ts';

const RETIREES = ['ballerines', 'sorcier', 'mitaines', 'lunettes_rectangle', 'lunettes_fines', 'lunettes_3d', 'casquette_gavroche', 'melon', 'paille', 'bottes_pluie', 'pull_use'], DOSSIER = fileURLToPath(new URL('../apps/client/public/models/humains', import.meta.url));

test('absentes du catalogue et du vestiaire', () => {
  for (const r of RETIREES) expect(Object.keys(PIECES_HUMAIN)).not.toContain(r);
  const choix = optionsHumain().flatMap((o) => o.choix?.map((c) => c.id) ?? []); expect(choix.length).toBeGreaterThan(50); for (const r of RETIREES) expect(choix).not.toContain(r);
});
test('aucun de leurs fichiers n’est servi, et chaque pièce proposée a le sien', () => {
  expect(existsSync(DOSSIER)).toBe(true); const noms = (readdirSync(DOSSIER, { recursive: true }) as string[]).map((f) => f.split('/').pop()!);
  expect(noms.filter((n) => RETIREES.some((r) => new RegExp(`^${r}(_[a-z])?\\.`).test(n)))).toEqual([]); for (const id of Object.keys(PIECES_HUMAIN)) expect(noms, id).toContain(`${id}.bin`);
});
test('un ancien personnage qui en portait reçoit une pièce existante', () => {
  for (const r of RETIREES) expect(Object.keys(PIECES_HUMAIN), r).toContain(PIECES_REMPLACEES[r]);
  for (let k = 0; k < 40; k++) { const h = humainAleatoire(), t = Object.values(validerHumain(h).tenue).map((p) => p!.id); for (const r of RETIREES) expect(t).not.toContain(r); }
  const h = humainAleatoire(), [place] = Object.keys(h.tenue).filter((e) => e === 'chaussureG'); if (place) { (h.tenue as Record<string, { id: string }>)[place]!.id = 'ballerines'; expect(validerHumain(h).tenue.chaussureG!.id).toBe(PIECES_REMPLACEES.ballerines); }
});
