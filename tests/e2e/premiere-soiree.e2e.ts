/** La plus petite aventure du cahier des charges, jouée par deux navigateurs indépendants. */
import { chromium, expect, test, type Browser } from '@playwright/test';
import { NAVIGATEUR } from '../../playwright.config.ts';
import { Joueur, type Etat } from './outils.ts';
import { ServeurDeJeu } from './serveur.ts';

const lampe = (e: Etat) => e.items.find((i) => i.def === 'lampe' && i.tag.origin === 'Aire des Tilleuls')!;
const module = (e: Etat, id: string) => e.modules.find((m) => m.id === id)!;

test('au volant, à pied, la lampe posée, un ami qui tire le rideau, puis tout retrouver', async () => {
  const serveur = new ServeurDeJeu(), navs: Browser[] = [];
  try {
    await serveur.demarrer(); for (let i = 0; i < 2; i++) navs.push(await chromium.launch(NAVIGATEUR));
    const contexte = await navs[0]!.newContext({ viewport: { width: 1280, height: 720 } }), a = await Joueur.arriver(contexte, serveur.url);
    let e = await a.jusqua('le convoi complet', (q) => q.convoy.length === 2); const fourgon = e.convoy[0]!, caravane = e.convoy[1]!, vue = (q: Etat, id: string, p: [number, number, number]) => a.dans(q, id, p);

    await test.step('démarrer au volant et voir le rétroviseur vivre', async () => {
      expect(e.mode).toBe('volant'); expect(module(e, caravane).tow).toBe(fourgon); await a.clic();
      const relief = () => a.page.evaluate(async () => { // écart-type des pixels réellement rendus dans la glace centrale
        const t = (window as any).__roader.jeu.scene.textures.find((q: any) => q.name === 'retro-C'); if (!t) return 0; const p = await t.readPixels() as ArrayLike<number>; let n = 0, s = 0, c = 0;
        for (let i = 0; i < p.length; i += 4) { const v = p[i]! + p[i + 1]! + p[i + 2]!; n++; s += v; c += v * v; } return Math.sqrt(Math.max(0, c / n - (s / n) ** 2)) / Math.max(1e-6, s / n);
      });
      await expect.poll(relief, { timeout: 8000 }).toBeGreaterThan(0.1);
    });
    await test.step('rouler, tourner, s’arrêter', async () => {
      const d = e.eye, k = a.page.keyboard; await k.down('KeyW'); await a.jusqua('plus de 10 km/h', (q) => q.speed > 2.8, 12_000); await k.down('KeyD'); await new Promise((r) => setTimeout(r, 500)); await k.up('KeyD'); await k.up('KeyW');
      await k.down('Space'); e = await a.jusqua('l’arrêt', (q) => Math.abs(q.speed) < 0.15, 10_000); await k.up('Space'); await a.touche('KeyX');
      expect(Math.hypot(e.eye[0] - d[0], e.eye[2] - d[2])).toBeGreaterThan(3); expect(e.resets).toBe(0); await new Promise((r) => setTimeout(r, 600));
    });
    await test.step('descendre et prendre la lampe sous l’auvent', async () => {
      await a.agir(/Descendre/); e = await a.jusqua('à pied', (q) => q.mode === 'pied'); const l = lampe(e); if (l.loc.at !== 'monde') throw new Error('La lampe devrait attendre sur la table');
      const p = l.loc.p; for (const [dx, dz] of [[4, -1], [1.4, 0.1]] as const) await a.marcher(p[0] + dx, p[2] + dz); await a.viser([p[0], p[1] + 0.15, p[2]]); await a.agir(/Prendre la lampe/, 'KeyF'); await a.jusqua('la lampe en main', (q) => q.held === l.id);
    });
    const spec = module(e, caravane).spec, hw = spec.wid / 2, dz = -spec.len / 2 + 0.75;
    await test.step('entrer dans la caravane et poser la lampe sur la tablette', async () => {
      e = await a.etat(); await a.contourner(caravane, [hw + 1.6, 0, dz]);
      await a.viser(vue(e, caravane, [hw, 1.5, dz])); await a.agir(/^Entrer/); await a.jusqua('à bord, porte ouverte', (q) => q.mode === 'bord' && module(q, caravane).state.door); await new Promise((r) => setTimeout(r, 700));
      const t = e.items.find((i) => i.def === 'tablette' && i.loc.at === 'module' && i.loc.module === caravane)!.loc as { p: [number, number, number] }; { const q = vue(e, caravane, [-0.1, 0, t.p[2] - 0.4]); await a.marcher(q[0], q[2], 0.25); }
      expect((await a.etat()).mode).toBe('bord'); await a.viser(vue(e, caravane, [t.p[0] + 0.02, t.p[1] + 0.05, t.p[2] + 0.12])); await a.agir(/Poser la lampe/); e = await a.jusqua('lampe posée', (q) => !q.held);
      const l = lampe(e); expect(l.loc).toMatchObject({ at: 'module', module: caravane }); const o = l.loc as { p: [number, number, number] }; await a.viser(vue(e, caravane, [o.p[0], o.p[1] + 0.15, o.p[2]])); await a.agir(/Allumer/); e = await a.jusqua('lampe allumée', (q) => lampe(q).state.on);
    });
    const posee = lampe(e);

    const b = await Joueur.arriver(await navs[1]!.newContext({ viewport: { width: 1280, height: 720 } }), (await a.etat()).invite);
    await test.step('un ami arrive par le lien, voit la lampe, monte à bord et tire le rideau', async () => {
      let f = await b.etat(); expect(f.you).not.toBe(e.you); expect(lampe(f)).toMatchObject({ id: posee.id, loc: posee.loc, state: { on: true } }); expect(f.items.filter((i) => i.def === 'lampe')).toHaveLength(1);
      await b.clic(); if (f.mode !== 'pied') { await b.agir(/Descendre/); f = await b.jusqua('l’ami à pied', (q) => q.mode === 'pied'); }
      expect(Math.hypot(f.eye[0] - e.eye[0], f.eye[2] - e.eye[2])).toBeLessThan(90);
      await b.contourner(caravane, [hw + 1.6, 0, dz]); const q = b.dans(f, caravane, [0.35, 0, dz]); await b.marcher(q[0], q[2], 0.3); f = await b.jusqua('l’ami à bord', (g) => g.walk?.aboard === caravane);
      await b.viser(b.dans(f, caravane, [0, 1.75, dz - 0.5])); await b.agir(/Tirer le rideau/, 'KeyF'); await b.jusqua('rideau tiré chez l’ami', (g) => module(g, caravane).state.curtain); await a.jusqua('rideau tiré chez l’hôte', (g) => module(g, caravane).state.curtain);
      expect((await a.etat()).joueurs.find((j) => j.id === f.you)?.pos).toBeTruthy();
    });
    await test.step('recharger la page : tout est à sa place', async () => {
      await a.page.reload(); await a.pret(); const r = await a.etat(); expect(r.you).toBe(e.you); expect(lampe(r)).toMatchObject({ id: posee.id, loc: posee.loc, state: { on: true } }); expect(module(r, caravane).state.curtain).toBe(true);
    });
    expect(a.erreurs, 'console de l’hôte').toEqual([]); expect(b.erreurs, 'console de l’ami').toEqual([]);
    await test.step('arrêter puis relancer le serveur : le monde n’a pas bougé', async () => {
      await serveur.arreter(); await a.jusqua('coupure annoncée', (g) => g.status === 'coupure', 20_000); await serveur.demarrer(); const r = await a.jusqua('retour en jeu', (g) => g.status === 'jeu', 40_000);
      expect(lampe(r)).toMatchObject({ id: posee.id, loc: posee.loc, state: { on: true } }); expect(module(r, caravane).state.curtain).toBe(true); expect(r.items.filter((i) => i.def === 'lampe')).toHaveLength(1);
    });
  } finally { for (const n of navs) await n.close(); await serveur.fermer(); }
});
