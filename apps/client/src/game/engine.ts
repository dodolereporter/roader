/** Création du moteur : WebGL 2 par défaut. WebGPU s'essaie avec `?gpu=1`, s'il s'initialise et a les capacités voulues.
 *  Les nuanceurs du décor sont en GLSL : sous WebGPU, Babylon irait chercher un traducteur sur un site externe, et le décor ne s'affiche pas encore. */
import { Engine } from '@babylonjs/core/Engines/engine';
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';

export async function createEngine(canvas: HTMLCanvasElement, /** lissage du canevas lui-même : seulement si l’image y est dessinée directement */ lisse = true): Promise<{ engine: AbstractEngine; canvas: HTMLCanvasElement; api: 'WebGPU' | 'WebGL 2' }> {
  const q = new URLSearchParams(location.search);
  if (q.get('gpu') === '1' && q.get('gl') !== '1') try {
    const { WebGPUEngine } = await import('@babylonjs/core/Engines/webgpuEngine');
    if (await WebGPUEngine.IsSupportedAsync) {
      const e = new WebGPUEngine(canvas, { antialias: true, adaptToDeviceRatio: false, powerPreference: 'high-performance', setMaximumLimits: true });
      await Promise.race([e.initAsync(), new Promise((_, no) => setTimeout(() => no(new Error('délai dépassé')), 8000))]);
      const c = e.getCaps(); if (c.maxTextureSize < 8192 || !c.textureHalfFloatRender) { e.dispose(); throw new Error('capacités insuffisantes'); }
      return { engine: e, canvas, api: 'WebGPU' };
    }
  } catch (err) {
    console.info('WebGPU écarté :', (err as Error).message);
    // un canevas déjà lié à WebGPU ne peut plus servir à WebGL
    const n = canvas.cloneNode() as HTMLCanvasElement; canvas.replaceWith(n); canvas = n;
  }
  const engine = new Engine(canvas, lisse, { preserveDrawingBuffer: false, stencil: true, powerPreference: 'high-performance', audioEngine: false, adaptToDeviceRatio: false, /* matrices en double précision et origine flottante : voir render/world/repere.ts */ useLargeWorldRendering: true }, false);
  if (engine.version < 2) throw new Error('Ce navigateur ne propose ni WebGPU ni WebGL 2');
  return { engine, canvas, api: 'WebGL 2' };
}
