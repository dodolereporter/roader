import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
/** Serveur d'essai autonome des bâtiments : fichiers publics du jeu, port et cache à part. */
const racine = fileURLToPath(new URL('../../../../../../', import.meta.url));
export default defineConfig({ root: fileURLToPath(new URL('.', import.meta.url)), publicDir: racine + 'apps/client/public', cacheDir: process.env.BAT_CACHE ?? '/tmp/essai-batiments', resolve: { alias: { '@roader/world': racine + 'packages/world/src/index.ts', '@roader/content': racine + 'packages/content/src/index.ts' } }, server: { port: 5231, strictPort: true, host: '127.0.0.1', hmr: false, watch: { ignored: ['**'] }, fs: { allow: [racine, ...(process.env.BAT_FS ? [process.env.BAT_FS] : [])] } } });
