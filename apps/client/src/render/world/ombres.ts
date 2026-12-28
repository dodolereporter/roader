/**
 * Contournement d'un défaut de Chromium 161 (ANGLE sur OpenGL, le cas courant sous Linux) : un tableau de plus de 32 éléments
 * passé en paramètre fait échouer la compilation (« sampler count is above the per-stage limit »), même sans aucune texture.
 * Babylon inclut dans tout matériau ombré deux fonctions PCSS à paramètre `vec3[64]` : on y lit directement la table constante.
 * Sans effet sur le rendu : le jeu utilise le filtrage PCF.
 */
import '@babylonjs/core/Shaders/ShadersInclude/shadowsFragmentFunctions';
import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
const store = ShaderStore.IncludesShadersStore, src = store['shadowsFragmentFunctions'];
if (src?.includes(',vec3[64] poissonSamplers')) store['shadowsFragmentFunctions'] = src.replaceAll(',vec3[64] poissonSamplers', '').replaceAll('poissonSamplers[', 'PoissonSamplers64[').replace(/(return computeShadowWith(?:CSM)?PCSS\([^;]*?),PoissonSamplers(?:32|64)/g, '$1');
else console.warn('Fonctions d’ombre de Babylon modifiées : contournement ANGLE non appliqué.');
