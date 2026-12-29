import { describe, expect, it } from 'vitest';
import { arrete, premierAccueil } from '../apps/client/src/game/accueil.ts';

const pause = (t: number) => new Promise((r) => setTimeout(r, t));
describe('accueil du serveur au chargement', () => {
  it('sert le décor et le jeu, même quand le jeu vide la case en premier', async () => {
    const parties = await Promise.all(Array.from({ length: 200 }, async (_, k) => {
      let boite: { n: number } | null = null; const p = premierAccueil(pause(k % 20), () => boite);
      const decor = p.then((h) => h.n), jeu = p.then((h) => { boite = null; return h.n; });
      setTimeout(() => { boite = { n: k }; }, 20 + (k * 7) % 90); return [await decor, await jeu, k];
    }));
    for (const [d, j, k] of parties) { expect(d).toBe(k); expect(j).toBe(k); }
  });
  it("sert encore celui qui n'arrive qu'après que la case a été vidée", async () => {
    let boite: string | null = 'a'; const p = premierAccueil(Promise.resolve(), () => boite); await p; boite = null; expect(await p).toBe('a');
  });
  it("rend l'échec de la connexion", async () => { await expect(premierAccueil(Promise.reject(new Error('complet')), () => null)).rejects.toThrow('complet'); });
  it("ne recouvre ni l'erreur ni l'arrêt sur un autre écran, quand le décor avance encore", () => {
    let statut = 'chargement', mot = ''; const say = (m: string) => { if (!arrete(statut)) { statut = 'chargement'; mot = m; } };
    say('Matières'); for (const s of ['ailleurs', 'erreur']) { statut = s; say('Véhicules et personnages'); expect(statut).toBe(s); } expect(mot).toBe('Matières'); expect(arrete('coupure')).toBe(false); expect(arrete('chargement')).toBe(false);
  });
});
