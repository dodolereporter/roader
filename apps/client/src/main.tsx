/** Point d'entrée : moteur, interface React, puis la route. */
import './avance.ts';
import { service } from './render/continent/trajets.ts';
import { guide } from './ui/suivi.ts';
import type { GameApi } from './ui/store.ts';
import { ui } from './ui/store.ts';
import { mountUi } from './ui/index.tsx';
import { createEngine } from './game/engine.ts';
import { Game } from './game/game.ts';
import { voulu } from './avance.ts';
import { renderers } from './game/rendu.ts';

async function run() {
  let api: GameApi | null = null;
  // l'interface s'affiche tout de suite ; ses commandes attendent que le jeu existe
  const later = new Proxy({} as GameApi, { get: (_t, k: keyof GameApi) => (...a: unknown[]) => api ? (api[k] as (...q: unknown[]) => unknown)(...a) : Promise.resolve({ n: 0, ok: false, why: 'La route se prépare' }) });
  mountUi(document.getElementById('ui')!, later);
  ui.set({ progress: 'Allumage des phares' });
  const { engine, canvas, api: gpu } = await createEngine(document.getElementById('vue') as HTMLCanvasElement, /* sinon la chaîne finale lisse déjà */ voulu() === 'bas'), game = new Game(engine, canvas, renderers, gpu); api = game.bridge();
  if (import.meta.env.DEV || new URLSearchParams(location.search).has('essai')) (window as unknown as { __roader: unknown }).__roader = { etat: () => game.debug(), ui: () => ui.get(), guide: () => guide(), trajets: () => service.trajets, agir: (a: Parameters<GameApi['act']>[0]) => game.send(a), regarder: (yaw: number, pitch: number) => { game.rig.yaw = yaw; game.rig.pitch = pitch; }, couper: () => game.net.drop(), jeu: game };
  await game.start();
}
run().catch((e: Error) => { console.error(e); ui.set({ status: 'erreur', error: e.message }); });
