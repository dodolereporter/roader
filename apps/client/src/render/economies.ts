/**
 * Travail que Babylon refait à chaque image alors que rien n'a changé : on garde la réponse.
 * Sur un portable simple, c'est le processeur qui limite, bien avant la carte graphique.
 */
import type { Scene } from '@babylonjs/core/scene';
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh';
import type { Effect } from '@babylonjs/core/Materials/effect';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { PBRBaseMaterial } from '@babylonjs/core/Materials/PBR/pbrBaseMaterial';
import type { CascadedShadowGenerator } from '@babylonjs/core/Lights/Shadows/cascadedShadowGenerator';


interface Enveloppe { effect: Effect | null; _wasPreviouslyReady: boolean; _wasPreviouslyUsingInstances: boolean | null; /** matière, réglages et image du dernier contrôle complet */ _vuM?: unknown; _vuE?: unknown; _vuC?: number; _vuT?: number }
type Pret = (this: PBRBaseMaterial, m: AbstractMesh, s: SubMesh, i?: boolean) => boolean;
/** images entre deux contrôles complets : un changement que Babylon n'annonce pas est vu au plus tard un quart de seconde après */
const REVOIR = 16;

/**
 * Une matière déjà prête et que rien n'a salie le reste. Babylon recompose sinon toutes ses options pour chaque morceau dessiné.
 * Les contrôles complets sont étalés : jamais tous dans la même image.
 */
export function garderMatieres(scene: Scene): () => void {
  const P = PBRBaseMaterial.prototype as unknown as { isReadyForSubMesh: Pret }, base = P.isReadyForSubMesh, moteur = scene.getEngine(); let rang = 0;
  P.isReadyForSubMesh = function (m, s, inst) {
    if (this.getScene() !== scene) return base.call(this, m, s, inst);
    const w = (s as unknown as { _drawWrapper: Enveloppe })._drawWrapper, t = scene.getFrameId(), c = (scene.clipPlane ? 1 : 0) + (moteur.getColorWrite() ? 2 : 0);
    if (w.effect && w._vuT !== undefined && t < w._vuT && w._vuM === this && w._vuE === w.effect && w._vuC === c && w._wasPreviouslyReady && w._wasPreviouslyUsingInstances === !!inst && !(s.materialDefines as unknown as { _isDirty: boolean } | null)?._isDirty) return true;
    const ok = base.call(this, m, s, inst); if (ok) { w._vuM = this; w._vuE = w.effect; w._vuC = c; w._vuT = t + REVOIR - (rang++ & 7); } else w._vuT = undefined; return ok;
  };
  return () => { P.isReadyForSubMesh = base; };
}

interface Zones { _transformMatricesAsArray: Float32Array; _viewSpaceFrustumsZ: number[]; _frustumLengths: number[]; _light: { _uniformBuffer: { updateFloat4(n: string, a: number, b: number, c: number, d: number, s: string): void; updateFloat2(n: string, a: number, b: number, s: string): void } } }
/** Les zones d'ombre sont les mêmes pour tous les objets d'une passe : un programme les reçoit une fois, pas à chaque objet. */
export function garderOmbres(g: CascadedShadowGenerator, scene: Scene) {
  const base = g.bindShadowLight, z = g as unknown as Zones, vus = new WeakMap<Effect, { t: number; i: string }>(); let tour = 0, image = -1, x = NaN, y = NaN, h = NaN, carte: unknown = null;
  g.bindShadowLight = function (this: CascadedShadowGenerator, i: string, e: Effect) {
    const map = g.getShadowMap(), o = scene.floatingOriginOffset, f = scene.getFrameId(), cam = scene.activeCamera;
    if (map && map !== carte) { carte = map; tour++; map.onAfterUnbindObservable.add(() => { tour++; }); }
    if (f !== image || o.x !== x || o.y !== y || o.z !== h) { image = f; x = o.x; y = o.y; h = o.z; tour++; }
    const v = vus.get(e); if (!map || !cam || !v || v.t !== tour || v.i !== i || !scene.shadowsEnabled || !g.getLight().shadowEnabled || g.usePercentageCloserFiltering !== true) { base.call(this, i, e); if (v) { v.t = tour; v.i = i; } else vus.set(e, { t: tour, i }); return; }
    const l = map.getSize().width, d = g.getLight(), a = d.getDepthMinZ(cam); e.setDepthStencilTexture('shadowTexture' + i, map);
    z._light._uniformBuffer.updateFloat4('shadowsInfo', this.getDarkness(), l, 1 / l, g.frustumEdgeFalloff, i); z._light._uniformBuffer.updateFloat2('depthValues', a, a + d.getDepthMaxZ(cam), i);
  };
}
