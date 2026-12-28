import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
/** Serveur d'essai autonome : mêmes fichiers publics que le jeu, Babylon pris dans apps/client. */
const racine = fileURLToPath(new URL('../../../../', import.meta.url));
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)), publicDir: racine + 'apps/client/public', cacheDir: process.env.VEG_CACHE ?? '/tmp/essai-vegetation',
  resolve: { alias: { '@babylonjs/core': racine + 'apps/client/node_modules/@babylonjs/core' } },
  server: { port: 5191, strictPort: true, host: '127.0.0.1', fs: { allow: [racine] } },
});
