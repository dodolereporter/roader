/** Parcours réels : le jeu compilé, servi par le vrai serveur, joué au clavier, à la souris et au doigt. */
import { defineConfig } from '@playwright/test';

/** Rendu par le vrai processeur graphique, même sans écran. ROADER_VOIR=1 ouvre les fenêtres. */
export const NAVIGATEUR = { headless: !process.env.ROADER_VOIR, args: ['--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] };
export default defineConfig({
  testDir: 'tests/e2e', testMatch: '**/*.e2e.ts', outputDir: 'test-results', globalSetup: './tests/e2e/preparer.ts',
  // une seule partie à la fois : le processeur graphique est partagé et les parcours mesurent des temps réels
  workers: 1, fullyParallel: false, retries: 0, timeout: 240_000, reporter: [['list']],
  use: { launchOptions: NAVIGATEUR, viewport: { width: 1280, height: 720 }, trace: 'off' },
});
