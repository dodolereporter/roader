/** Rendu final de la vue principale : plage dynamique étendue, halo des sources vives, ombres dans les recoins et lissage des contours. Les passes sont dans finition.ts. */
import '@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipelineManagerSceneComponent';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration';
import { ColorCurves } from '@babylonjs/core/Materials/colorCurves';
import type { Camera } from '@babylonjs/core/Cameras/camera';
import type { Scene } from '@babylonjs/core/scene';
import type { Quality } from '../api.ts';
import { Finition } from './finition.ts';
export class Post {
  /** passes en place ; `null` : l'image va droit à l'écran */ pipe: Finition | null = null; private cam: Camera | null = null; /** partie commencée sans chaîne */ private sans: boolean;
  private courbes = new ColorCurves(); /** réglage du joueur */ recoins = true;
  constructor(private scene: Scene, private q: Quality) {
    const c = scene.imageProcessingConfiguration; c.toneMappingEnabled = true; c.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES; c.exposure = 1.01; c.contrast = 1.06;
    this.sans = q === 'bas' || !scene.getEngine().getCaps().textureHalfFloatRender; if (!this.sans) { c.applyByPostProcess = true; c.colorCurves = this.courbes; c.colorCurvesEnabled = true; } // annoncé tout de suite : les matières préparées pendant le chargement sont déjà les bonnes
  }
  /** Ambiance de l'heure et du temps : soir doré, nuit bleutée, pluie plus grise, froid plus pâle. Neutre si `sobre`. */
  ambiance(day: number, rain: number, froid: number, sobre: boolean, region: readonly [number, number] = [0, 0]) {
    const c = this.courbes, k = sobre ? 0 : 1, or = 4 * day * (1 - day) * (1 - rain) * k, nuit = (1 - day) ** 2 * k;
    c.globalSaturation = or * 8 - k * rain * 16 * (1 - nuit * 0.7) - nuit * 6 - k * froid * 8; c.highlightsHue = 32; c.highlightsDensity = or * 26; c.midtonesHue = region[0] > 0 ? 36 : 212; c.midtonesDensity = Math.abs(region[0]) * 46 * k * day * (1 - rain * 0.6); c.midtonesSaturation = region[1] * k * day; c.shadowsHue = 222; c.shadowsDensity = nuit * 30 + or * 10 + k * rain * 8;
  }
  /** Chaîne fixée au chargement, réglée ensuite sans la refaire : la refaire salit toutes les matières et arrête l'image. */
  setQuality(q: Quality) { this.q = q; }
  private drop() { this.pipe?.dispose(); this.pipe = null; this.cam = null; const c = this.scene.imageProcessingConfiguration; if (c.colorCurvesEnabled) c.colorCurvesEnabled = false; if (c.applyByPostProcess) c.applyByPostProcess = false; }
  /** `plein` : 1 sous un soleil haut, où seul un vrai reflet doit déborder ; un toit blanc ne luit pas. */
  update(exposure: number, pluie = 0, plein = 0) {
    const s = this.scene, cam = s.activeCamera; // le mutateur public invaliderait tous les matériaux à chaque image ; la valeur est relue à chaque liaison
    (s.imageProcessingConfiguration as unknown as { _exposure: number })._exposure = exposure;
    if (this.sans || !cam) return;
    if (this.cam !== cam) { this.pipe?.dispose(); this.cam = cam; this.pipe = new Finition(cam, s); }
    const p = this.pipe!, h = this.q === 'haut'; p.exposition = exposure; p.seuil = Math.min(Math.pow(1.5 / exposure, 1 / 2.2), 1.5 / exposure) * (1 + 0.4 * plein); p.plafond = (6 + 34 * Math.exp(-((exposure / 1.5) ** 2))) / exposure; p.halo = 0.42 - 0.22 * plein + 0.25 * pluie; p.nettete = h ? 0.16 : 0; p.regler(h ? 4 : 1, h && this.recoins);
  }
  dispose() { this.drop(); }
}
