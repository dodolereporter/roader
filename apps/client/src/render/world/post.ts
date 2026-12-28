/** Rendu final de la vue principale : plage dynamique étendue, halo des sources vives et lissage des contours. */
import '@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipelineManagerSceneComponent';
import { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration';
import type { PostProcess } from '@babylonjs/core/PostProcesses/postProcess';
import { ColorCurves } from '@babylonjs/core/Materials/colorCurves';
import type { Camera } from '@babylonjs/core/Cameras/camera';
import type { Scene } from '@babylonjs/core/scene';
import type { Quality } from '../api.ts';
import { Recoins } from './recoins.ts';
export class Post {
  pipe: DefaultRenderingPipeline | null = null; private cam: Camera | null = null; /** partie commencée sans chaîne */ private sans: boolean;
  private courbes = new ColorCurves(); /** ombres dans les recoins, préparées seulement pour une partie commencée en « haut » */ coins: Recoins | null = null; /** réglage du joueur */ recoins = true;
  constructor(private scene: Scene, private q: Quality) {
    const c = scene.imageProcessingConfiguration; c.toneMappingEnabled = true; c.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES; c.exposure = 1.01; c.contrast = 1.06;
    this.sans = q === 'bas' || !scene.getEngine().getCaps().textureHalfFloatRender; if (!this.sans) { c.applyByPostProcess = true; c.colorCurves = this.courbes; c.colorCurvesEnabled = true; } // annoncé tout de suite : les matières préparées pendant le chargement sont déjà les bonnes
  }
  /** Ambiance de l'heure et du temps : soir doré, nuit bleutée, pluie plus grise, froid plus pâle. Neutre si `sobre`. */
  ambiance(day: number, rain: number, froid: number, sobre: boolean, region: readonly [number, number] = [0, 0]) {
    const c = this.courbes, k = sobre ? 0 : 1, or = 4 * day * (1 - day) * (1 - rain) * k, nuit = (1 - day) ** 2 * k;
    c.globalSaturation = or * 8 - k * rain * 16 - nuit * 14 - k * froid * 8; c.highlightsHue = 32; c.highlightsDensity = or * 26; c.midtonesHue = region[0] > 0 ? 36 : 212; c.midtonesDensity = Math.abs(region[0]) * 46 * k * day * (1 - rain * 0.6); c.midtonesSaturation = region[1] * k * day; c.shadowsHue = 222; c.shadowsDensity = nuit * 30 + or * 10 + k * rain * 8;
  }
  /** Chaîne fixée au chargement, réglée ensuite sans la refaire : la refaire salit toutes les matières et arrête l'image. */
  setQuality(q: Quality) { if (q === this.q) return; this.q = q; if (this.pipe) this.regler(this.pipe); }
  private regler(p: DefaultRenderingPipeline) { const h = this.q === 'haut', un = (this.cam as unknown as { _getFirstPostProcess(): PostProcess | null })._getFirstPostProcess(); if (un) un.samples = h ? 4 : 1; if (this.coins && !this.coins.pose && this.recoins && h) { this.coins.poser(true, 4); if (un) un.samples = 1; } if (p.sharpenEnabled) p.sharpen.edgeAmount = h ? 0.16 : 0; }
  private drop() { this.coins?.dispose(); this.coins = null; this.pipe?.dispose(); this.pipe = null; this.cam = null; const c = this.scene.imageProcessingConfiguration; if (c.colorCurvesEnabled) c.colorCurvesEnabled = false; if (c.applyByPostProcess) c.applyByPostProcess = false; }
  update(exposure: number) {
    const s = this.scene, cam = s.activeCamera; // le mutateur public invaliderait tous les matériaux à chaque image ; la valeur est relue à chaque liaison
    (s.imageProcessingConfiguration as unknown as { _exposure: number })._exposure = exposure;
    if (this.sans || !cam) return;
    if (this.cam !== cam) { this.coins?.dispose(); this.coins = null; this.pipe?.dispose(); this.cam = cam; const p = this.pipe = new DefaultRenderingPipeline('image', true, s, [cam]); p.fxaaEnabled = true; p.imageProcessingEnabled = true; p.bloomScale = 0.5; p.bloomWeight = 0.22; const h = this.q === 'haut'; p.samples = h ? 4 : 1; p.bloomEnabled = true; p.bloomKernel = h ? 72 : 48; p.sharpenEnabled = h; if (h && !s.getEngine().isWebGPU) this.coins = new Recoins(cam); this.regler(p); }
    if (this.coins) { this.coins.exposition = exposure; const oui = this.recoins && this.q === 'haut'; if (oui !== this.coins.pose) { if (!oui) this.coins.poser(false, 4); this.regler(this.pipe!); } }
    this.pipe!.bloomThreshold = 1.5 / exposure;
  }
  dispose() { this.drop(); }
}
