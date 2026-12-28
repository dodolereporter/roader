/** L'allègement des textes de nuanceurs ne doit rien changer à ce que reçoit la carte graphique. */
import '../apps/client/node_modules/@babylonjs/core/Shaders/pbr.fragment.js';
import '../apps/client/node_modules/@babylonjs/core/Shaders/pbr.vertex.js';
import { ShaderStore } from '../apps/client/node_modules/@babylonjs/core/Engines/shaderStore.js';
import { Initialize, Process } from '../apps/client/node_modules/@babylonjs/core/Engines/Processors/shaderProcessor.js';
import { WebGL2ShaderProcessor } from '../apps/client/node_modules/@babylonjs/core/Engines/WebGL/webGL2ShaderProcessors.js';
import { expect, test } from 'vitest';
import { alleger, elaguer, JAMAIS, reclame } from '../apps/client/src/render/elagage.ts';
const V = 'pbrVertexShader', F = 'pbrPixelShader', LUMIERE = (i: number, s: string) => [`LIGHT${i}`, `${s}${i}`];
const base = ['PBR', 'NORMAL', 'UV1', 'MAINUV1', 'NUM_SAMPLES 0', 'NUM_BONE_INFLUENCERS 0', 'NUM_MORPH_INFLUENCERS 0', 'ENVIRONMENTBRDF', 'ENVIRONMENTBRDF_RGBD', 'SPECULARTERM', 'SPECULAROVERALPHA', 'RADIANCEOVERALPHA', 'LODBASEDMICROSFURACE', 'MICROSURFACEFROMREFLECTIVITYMAP', 'USEPHYSICALLIGHTFALLOFF', 'ALBEDODIRECTUV 0', 'DEBUGMODE 0', 'LIGHTCOUNT 4', ...LUMIERE(0, 'DIRLIGHT'), ...LUMIERE(1, 'SPOTLIGHT'), ...LUMIERE(2, 'POINTLIGHT')];
const CAS: string[][] = [base, [...base, 'REFLECTION', 'REFLECTIONMAP_CUBIC', 'REFLECTIONMAP_3D', 'USESPHERICALFROMREFLECTIONMAP', 'SPHERICAL_HARMONICS', 'GAMMAREFLECTION', 'LINEARSPECULARREFLECTION', 'FOG', 'SHADOWS', 'SHADOW0', 'SHADOWCSM0', 'SHADOWCSMNUM_CASCADES0 4', 'SHADOWPCF0', 'SHADOWCSMUSESHADOWMAXZ0'], [...base, 'BUMP', 'BUMPDIRECTUV 0', 'ALBEDO', 'ALPHATEST', 'ALPHATESTVALUE 0.4', 'INSTANCES', 'THIN_INSTANCES', 'VERTEXCOLOR', 'TWOSIDEDLIGHTING', 'IMAGEPROCESSING', 'TONEMAPPING 2', 'EXPOSURE', 'CONTRAST'], [...base, 'CLEARCOAT', 'CLEARCOAT_REMAP_F0', 'CLEARCOAT_DEFAULTIOR', 'ALPHABLEND', 'RADIANCEOCCLUSION', 'HORIZONOCCLUSION', 'SPECULARAA', 'IMAGEPROCESSINGPOSTPROCESS']];
const options = (d: string[], frag: boolean) => ({ defines: d.map((x) => '#define ' + x), indexParameters: { maxSimultaneousLights: 4, maxSimultaneousMorphTargets: 0 }, isFragment: frag, shouldUseHighPrecisionShader: true, processor: new WebGL2ShaderProcessor(), supportsUniformBuffers: true, shadersRepository: '', includesShadersStore: ShaderStore.IncludesShadersStore, version: '300', platformName: 'WEBGL2', processingContext: null, isNDCHalfZRange: false, failOnMissingInclude: true, useReverseDepthBuffer: false }) as never;
const passer = () => CAS.flatMap((d) => [false, true].map((f) => { const o = options(d, f) as { processor: unknown }; let r = ''; Initialize(o as never); Process(ShaderStore.ShadersStore[f ? F : V]!, o as never, (x: string) => { r = x; }, null as never); return r.split('\n').map((l) => l.trim()).filter(Boolean).join('\n'); }));
test('même texte final, bien moins de lignes à relire', () => {
  const t0 = performance.now(), avant = passer(), t1 = performance.now(), n0 = Object.values(ShaderStore.IncludesShadersStore).join('').length + ShaderStore.ShadersStore[F]!.length; alleger(); const n1 = Object.values(ShaderStore.IncludesShadersStore).join('').length + ShaderStore.ShadersStore[F]!.length, t2 = performance.now(), apres = passer(), t3 = performance.now();
  expect(avant.every((a) => a.length > 2000)).toBe(true); apres.forEach((a, i) => expect(a === avant[i], `cas ${i}`).toBe(true)); console.log(`texte ${n0} → ${n1}, élagage ${(t2 - t1).toFixed(0)} ms, passage ${(t1 - t0).toFixed(0)} → ${(t3 - t2).toFixed(0)} ms pour ${avant.length}`); expect(n1).toBeLessThan(n0 * 0.8);
});
test('les branches se réduisent sans se mélanger', () => {
  const J = new Set(['X', 'Y']), r = (s: string) => elaguer(s, J);
  expect(r('#ifdef X\na\n#else\nb\n#endif')).toBe('b'); expect(r('#ifndef X\na\n#else\nb\n#endif')).toBe('a'); expect(r('#ifdef A\na\n#ifdef X\nx\n#endif\n#else\nb\n#endif')).toBe('#ifdef A\na\n#else\nb\n#endif');
  expect(r('#if defined(X) || defined(A)\na\n#endif')).toBe('#if defined(X) || defined(A)\na\n#endif'); expect(r('#if defined(X) && N>3\na\n#elif defined(B)\nb\n#else\nc\n#endif')).toBe('#if defined(B)\nb\n#else\nc\n#endif'); expect(r('#if defined(X)\na\n#elif !defined(Y)\nb\n#else\nc\n#endif')).toBe('b'); expect(JAMAIS.has('CLEARCOAT')).toBe(false);
});
test('ce que Babylon définit toujours, même à zéro, n’annule pas l’allègement', () => {
  const toujours = ['AREALIGHTSUPPORTED', 'CLUSTLIGHT_BATCH 0', 'CLUSTLIGHT_SLICES 0', 'SHEEN', 'CLEARCOAT_TEXTUREDIRECTUV 0', 'SS_THICKNESSANDMASK_TEXTUREDIRECTUV 0', 'DETAIL_NORMALBLENDMETHOD 0', 'REFLECTANCEDIRECTUV 0', 'PREPASS_COLOR_INDEX -1'];
  for (const d of [...CAS, toujours]) expect(reclame(d.map((x) => '#define ' + x).join('\n'))).toBeNull(); expect(reclame('#define PBR\n#define ANISOTROPIC')).toBe('ANISOTROPIC');
});
