/** Défauts d'interface trouvés au contrôle : repère du joueur effacé, teinte libre sans effet, commandes qui se recouvrent en portrait. */
import { chromium, expect, test } from '@playwright/test';
import { NAVIGATEUR } from '../../playwright.config.ts';
import { Joueur } from './outils.ts';
import { ServeurDeJeu } from './serveur.ts';

test('repère gardé, teinte libre appliquée, écran de téléphone vertical sans recouvrement, rangement au doigt', async () => {
  const serveur = new ServeurDeJeu(2594), nav = await chromium.launch(NAVIGATEUR);
  try {
    await serveur.demarrer(); const a = await Joueur.arriver(await nav.newContext({ viewport: { width: 1280, height: 720 } }), serveur.url), ouvrir = (j: Joueur, p: string | null) => j.page.evaluate((q) => (window as any).__roader.jeu.open(q), p);
    await test.step('le repère posé par le joueur survit à l’ouverture d’un panneau', async () => {
      await a.page.waitForFunction(() => !!(window as any).__roader.ui().waypoint); await a.page.evaluate(() => (window as any).__roader.jeu.bridge().waypoint([123, 456])); await ouvrir(a, 'carte'); await expect(a.page.locator('.sheet, .atlas').first()).toBeVisible(); await ouvrir(a, null); await expect(a.page.locator('.hud')).toBeVisible();
      await a.page.waitForTimeout(400); expect(await a.page.evaluate(() => (window as any).__roader.ui().waypoint)).toEqual([123, 456]);
    });
    await test.step('une teinte hors palette arrive jusqu’au serveur', async () => {
      const r = await a.page.evaluate(() => (window as any).__roader.agir({ k: 'descendre' })); expect(r.ok).toBe(true); await a.jusqua('à pied', (e) => e.mode === 'pied'); const e = await a.etat(), c = e.modules.find((m) => m.owner === e.you && m.spec.kind === 'caravane')!; await a.contourner(c.id, [c.spec.wid / 2 + 0.75, 0, 0], 0.5);
      await ouvrir(a, 'consigne'); await a.page.getByRole('tab', { name: /À bord/ }).click(); await a.page.getByRole('button', { name: 'Personnaliser' }).first().click(); const soin = a.page.locator('.soin'), nuances = await soin.locator('.nuancier button[aria-label]:not(.libre)').evaluateAll((l) => l.map((q) => (q as HTMLElement).style.getPropertyValue('--c').toLowerCase())); expect(nuances.length).toBeGreaterThan(3);
      await soin.getByRole('button', { name: /mélanger une autre teinte/ }).click(); const avant = new Set(e.items.filter((i) => i.owner === e.you).map((i) => i.color.toLowerCase()));
      for (const [nom, touche, fois] of [['Teinte', 'ArrowRight', 9], ['Vivacité', 'ArrowLeft', 7], ['Clarté', 'ArrowRight', 5]] as const) { const r = soin.getByRole('slider', { name: nom }); await r.focus(); for (let k = 0; k < fois; k++) await r.press(touche); }
      const voulue = await soin.locator('.godet').evaluate((q) => '#' + getComputedStyle(q).backgroundColor.match(/\d+/g)!.slice(0, 3).map((n) => (+n).toString(16).padStart(2, '0')).join('')); expect(nuances).not.toContain(voulue); expect(avant.has(voulue)).toBe(false);
      await a.jusqua(`la teinte ${voulue}`, (q) => q.items.some((i) => i.owner === e.you && i.color.toLowerCase() === voulue), 5000);
    });
    await test.step('au vestiaire, tout se choisit en images, et Échap prévient', async () => {
      await ouvrir(a, 'vestiaire'); const rayons = a.page.locator('.studio-rayons button'); await expect(rayons.first()).toBeVisible(); expect(await rayons.count()).toBe(10); await expect(a.page.locator('.penderie, .feuille [role=tab]')).toHaveCount(0);
      for (const nom of ['Haut', 'Chaussures', 'Visage', 'Maquillage', 'Tatouages', 'Corps']) { await rayons.filter({ hasText: nom }).click({ timeout: 3000 }); expect(await a.page.locator('.studio-rail > button').count(), nom).toBeGreaterThan(1); }
      await a.page.locator('.studio-rail > button[aria-checked=false]').first().click(); await a.page.keyboard.press('Escape'); const alerte = a.page.getByRole('alertdialog'); await expect(alerte).toBeVisible(); await alerte.getByRole('button', { name: 'Les laisser' }).click(); await expect(rayons.first()).toBeHidden();
      await ouvrir(a, null);
    });
    await test.step('téléphone vertical', async () => {
      for (const [width, height] of [[390, 844], [360, 640]] as const) {
        const b = await Joueur.arriver(await nav.newContext({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }), serveur.url), boite = async (s: string) => { const l = b.page.locator(s).first(); await expect(l, s).toBeVisible(); return (await l.boundingBox())!; };
        await b.jusqua('l’aide affichée', (e) => e.hints.length > 0); const z = await boite('.touches .direction'), touche = (q: { x: number; y: number; width: number; height: number }) => Math.min(z.x + z.width, q.x + q.width) - Math.max(z.x, q.x) > 3 && Math.min(z.y + z.height, q.y + q.height) - Math.max(z.y, q.y) > 3;
        for (const s of ['.hints button', '.coin-d']) expect(touche(await boite(s)), `${s} sous le volant tactile, ${width} px`).toBe(false);
        const pedales = () => Promise.all(['.pedale.gaz', '.pedale.stop'].map(boite)), avant = await pedales(); await b.page.evaluate(() => (window as any).__roader.jeu.bridge().touch({ hand: false })); await b.page.waitForTimeout(500);
        await expect(b.page.locator('.pedales > .rond')).toBeVisible(); expect(await pedales(), 'frein à main proposé : les pédales ne bougent pas').toEqual(avant);
        for (const p of ['menu', 'carte', 'garage', 'vestiaire', 'troc', 'consigne', 'reglages']) { await ouvrir(b, p); await b.page.waitForTimeout(250); expect(await b.page.evaluate(() => document.documentElement.scrollWidth), p).toBeLessThanOrEqual(width); }
        expect(b.erreurs).toEqual([]); await b.page.context().close();
      }
    });
    await test.step('rangement au doigt : expliqué assis, réussi debout', async () => {
      const b = await Joueur.arriver(await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }), serveur.url), moi = (await b.etat()).you;
      const doigt = async (j: Joueur, de: string, vers: string) => { // appui long sur la vignette, puis glisser jusqu'au bac
        const cdp = await j.page.context().newCDPSession(j.page), v = j.page.getByRole('option', { name: de }).first(); await v.scrollIntoViewIfNeeded(); const q = (await v.boundingBox())!, p = { x: q.x + q.width / 2, y: q.y + q.height / 2 }; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p] }); await j.page.waitForTimeout(420);
        const leve = await j.page.locator('.fantome').count(); if (leve) { const c = (await j.page.locator('.bacs > div', { hasText: vers }).boundingBox())!; for (let k = 1; k <= 8; k++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: p.x + (c.x + c.width / 2 - p.x) * k / 8, y: p.y + (c.y + c.height / 2 - p.y) * k / 8 }] }); await j.page.waitForTimeout(30); } }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); return leve > 0;
      };
      const t = (await b.etat()).items.find((i) => i.owner === moi && i.def === 'tasse')!;
      await ouvrir(b, 'consigne'); await b.page.getByRole('tab', { name: /À bord/ }).click(); expect(await doigt(b, 'Tasse émaillée', 'En dépôt'), 'assis, l’objet ne se soulève pas').toBe(false); await expect(b.page.getByText(/^Levez-vous/).first()).toBeVisible(); expect((await b.etat()).items.find((i) => i.id === t.id)!.loc.at).toBe('module');
      // l'autre joueur est déjà à pied près de sa caravane : même geste, sur le même format d'écran
      const e = await a.etat(), c = e.modules.find((m) => m.owner === e.you && m.spec.kind === 'caravane')!, agir = (q: object) => a.page.evaluate((o) => (window as any).__roader.agir(o), q), mienne = e.items.find((i) => i.owner === e.you && i.def === 'tasse')!, ou = (id: string) => (q: typeof e) => q.items.find((i) => i.id === id)?.loc;
      await ouvrir(a, null); expect(await agir({ k: 'entrer', module: c.id })).toMatchObject({ ok: true }); await a.jusqua('dans la caravane', (q) => q.mode === 'bord'); await a.page.setViewportSize({ width: 390, height: 844 }); await (await a.page.context().newCDPSession(a.page)).send('Emulation.setTouchEmulationEnabled', { enabled: true });
      await ouvrir(a, 'consigne'); await a.page.getByRole('tab', { name: /À bord/ }).click(); expect(await doigt(a, 'Tasse émaillée', 'En dépôt'), 'debout, l’objet se soulève').toBe(true); await a.jusqua('la tasse au dépôt', (q) => ou(mienne.id)(q)?.at === 'consigne', 5000);
      expect(b.erreurs).toEqual([]); await b.page.context().close();
    });
    expect(a.erreurs).toEqual([]);
  } finally { await nav.close(); await serveur.fermer(); }
});
