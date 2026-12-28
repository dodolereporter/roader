import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const server = process.env.ROADER_SERVEUR ?? 'http://localhost:2567';
const proxy = {
  '/api': { target: server, changeOrigin: true },
  // Colyseus : réservation de place en HTTP puis salle en WebSocket, sous un seul préfixe
  '/salle': { target: server, changeOrigin: true, ws: true, rewrite: (p: string) => p.replace(/^\/salle/, '') },
};
export default defineConfig({
  plugins: [react()],
  // un second serveur de développement sur le même projet a besoin de son propre cache
  cacheDir: process.env.ROADER_CACHE || undefined,
  server: { port: 5173, strictPort: true, host: true, proxy },
  preview: { port: 4173, host: true, proxy },
  // @roader/world attend la mise en place du monde à l'import : il lui faut des Workers en modules
  worker: { format: 'es' },
  build: { target: 'es2022', chunkSizeWarningLimit: 4000 },
  optimizeDeps: { exclude: ['@dimforge/rapier3d-compat'] },
});
