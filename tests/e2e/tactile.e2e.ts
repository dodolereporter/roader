/** Le début au doigt, sur un téléphone émulé tenu à l'horizontale : vrais points de contact, plusieurs à la fois. */
import { chromium, expect, test } from '@playwright/test';
import { NAVIGATEUR } from '../../playwright.config.ts';
import { Joueur } from './outils.ts';
import { ServeurDeJeu } from './serveur.ts';

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

test('au doigt : rouler en braquant, s’arrêter, descendre, marcher et regarder', async () => {
  const serveur = new ServeurDeJeu(), nav = await chromium.launch(NAVIGATEUR);
  try {
    await serveur.demarrer(); const contexte = await nav.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const a = await Joueur.arriver(contexte, serveur.url), cdp = await contexte.newCDPSession(a.page), poses = new Map<number, { x: number; y: number }>();
    const envoyer = (type: 'touchStart' | 'touchMove' | 'touchEnd') => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...poses].map(([id, p]) => ({ id, ...p })) });
    const appuyer = async (id: number, x: number, y: number) => { poses.set(id, { x, y }); await envoyer('touchStart'); };
    const glisser = async (id: number, dx: number, dy: number) => { const p = poses.get(id)!, x = p.x, y = p.y; for (let k = 1; k <= 8; k++) { poses.set(id, { x: x + dx * k / 8, y: y + dy * k / 8 }); await envoyer('touchMove'); await pause(25); } };
    const lever = async (id: number) => { poses.delete(id); await envoyer('touchEnd'); };
    const milieu = async (nom: string | RegExp) => { const b = await a.page.getByLabel(nom, typeof nom === 'string' ? { exact: true } : {}).first().boundingBox(); if (!b) throw new Error(`« ${nom} » introuvable à l’écran`); expect(b.x).toBeGreaterThanOrEqual(0); expect(b.y).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(844); expect(b.y + b.height).toBeLessThanOrEqual(390); return [b.x + b.width / 2, b.y + b.height / 2] as const; };
    let e = await a.jusqua('le convoi complet', (q) => q.convoy.length === 2); expect(e.mode).toBe('volant'); const depart = e.eye;

    await test.step('gaz et direction tenus ensemble', async () => {
      await appuyer(1, ...await milieu('Accélérer')); await a.jusqua('plus de 10 km/h', (q) => q.speed > 2.8, 12_000);
      const cap = (await a.etat()).poses[e.convoy[0]!]!.q; await appuyer(2, ...await milieu('Direction')); await glisser(2, 45, 0); await pause(700); const r = await a.etat(), q = r.poses[e.convoy[0]!]!.q;
      expect(r.speed, 'le gaz reste tenu pendant le braquage').toBeGreaterThan(2); expect(Math.abs(cap[1] * q[3] - cap[3] * q[1]), 'le fourgon a tourné').toBeGreaterThan(0.01); await lever(2); await lever(1);
    });
    await test.step('freiner jusqu’à l’arrêt', async () => {
      await appuyer(1, ...await milieu('Freiner')); e = await a.jusqua('l’arrêt', (q) => Math.abs(q.speed) < 0.15, 10_000); await lever(1); expect(Math.hypot(e.eye[0] - depart[0], e.eye[2] - depart[2])).toBeGreaterThan(3); expect(e.resets).toBe(0);
    });
    await test.step('descendre par le bouton affiché', async () => { await a.page.getByRole('button', { name: /Descendre/ }).tap(); e = await a.jusqua('à pied', (q) => q.mode === 'pied'); await pause(700); });
    await test.step('marcher au manche et tourner la tête en même temps', async () => {
      const u = await a.etat(); await appuyer(1, ...await milieu(/^Marcher/)); await glisser(1, 0, 50); await appuyer(2, 520, 150); await glisser(2, 90, 0); await pause(900); const v = await a.etat();
      expect(Math.hypot(v.eye[0] - u.eye[0], v.eye[2] - u.eye[2]), 'le joueur a marché').toBeGreaterThan(0.5); expect(Math.abs(v.yaw - u.yaw), 'le regard a tourné').toBeGreaterThan(0.1);
      await lever(1); await lever(2); await pause(500); const w = await a.etat(); await pause(500); const z = await a.etat(); expect(Math.hypot(z.eye[0] - w.eye[0], z.eye[2] - w.eye[2]), 'doigts levés, on s’arrête').toBeLessThan(0.05);
    });
    expect(a.erreurs).toEqual([]);
  } finally { await nav.close(); await serveur.fermer(); }
});
