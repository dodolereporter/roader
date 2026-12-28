/**
 * Allège une fois pour toutes le texte des nuanceurs de Babylon : les blocs réservés à des fonctions que le jeu n'emploie jamais
 * (anisotropie, irisation, diffusion sous la peau, parallaxe…) partent avant que chaque variante ne relise tout le fichier.
 * Le code envoyé à la carte reste identique au caractère près. Si une matière réclame un jour l'une de ces fonctions, le texte d'origine revient.
 */
import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
export const JAMAIS = new Set(['ANISOTROPIC', 'ANISOTROPIC_TEXTURE', 'ANISOTROPIC_LEGACY', 'IRIDESCENCE', 'IRIDESCENCE_TEXTURE', 'IRIDESCENCE_THICKNESS_TEXTURE', 'SUBSURFACE', 'SS_REFRACTION', 'SS_TRANSLUCENCY', 'SS_SCATTERING', 'SS_DISPERSION', 'SS_THICKNESSANDMASK_TEXTURE', 'SS_REFRACTIONINTENSITY_TEXTURE', 'SS_TRANSLUCENCYINTENSITY_TEXTURE', 'SS_TRANSLUCENCYCOLOR_TEXTURE', 'CLEARCOAT_TEXTURE', 'CLEARCOAT_TEXTURE_ROUGHNESS', 'CLEARCOAT_BUMP', 'CLEARCOAT_TINT', 'CLEARCOAT_TINT_TEXTURE',
  'MULTIVIEW', 'LIGHTMAP', 'DECAL', 'PREPASS', 'ORDER_INDEPENDENT_TRANSPARENCY', 'ORDER_INDEPENDENT_TRANSPARENCY_16BITS', 'PARALLAX', 'PARALLAXOCCLUSION', 'DETAIL', 'AREALIGHTUSED', 'REALTIME_FILTERING', 'BAKED_VERTEX_ANIMATION_TEXTURE', 'LOGARITHMICDEPTH', 'METALLIC_REFLECTANCE', 'METALLIC_REFLECTANCE_USE_ALPHA_ONLY', 'REFLECTANCE', 'COLORGRADING', 'COLORCURVES', 'IESLIGHTTEXTURE0', 'POINTSIZE', 'CLIPPLANE2', 'CLIPPLANE3', 'CLIPPLANE4', 'CLIPPLANE5', 'CLIPPLANE6', 'IBL_CDF_FILTERING', 'AMBIENTINGRAYSCALE', 'SHADOWCSMDEBUG0', 'DEBUGMODE_NEVER']);
/** Vrai, faux, ou inconnu (null) d'après les seules macros jamais définies. */
function juger(e: string, jamais: ReadonlySet<string>): boolean | null {
  let i = 0; const J = e.match(/\|\||&&|!=|==|>=|<=|[!()<>]|[\w.]+/g) ?? [];
  const ou = (): boolean | null => { let a = et(); while (J[i] === '||') { i++; const b = et(); a = a === true || b === true ? true : a === false && b === false ? false : null; } return a; };
  const et = (): boolean | null => { let a = un(); while (J[i] === '&&') { i++; const b = un(); a = a === false || b === false ? false : a === true && b === true ? true : null; } return a; };
  const un = (): boolean | null => {
    if (J[i] === '!') { i++; const a = un(); return a === null ? null : !a; }
    if (J[i] === '(') { i++; const a = ou(); if (J[i] !== ')') throw new Error(e); i++; return a; }
    if (J[i] === 'defined') { i++; const p = J[i] === '('; if (p) i++; const n = J[i++]!; if (p && J[i++] !== ')') throw new Error(e); return jamais.has(n) ? false : null; }
    if (!/^[\w.]+$/.test(J[i] ?? '')) throw new Error(e); i++; if (/^(!=|==|>=|<=|<|>)$/.test(J[i] ?? '')) i += 2; return null;
  };
  try { const r = ou(); return i === J.length ? r : null; } catch { return null; }
}
interface Bloc { garde: boolean; ecrit: boolean; fini: boolean; parent: boolean }
export function elaguer(source: string, jamais: ReadonlySet<string> = JAMAIS): string {
  const out: string[] = [], pile: Bloc[] = []; let vif = true;
  for (const l of source.split('\n')) {
    const m = /#(ifdef|ifndef|if|elif|else|endif)\b(.*)$/.exec(l); /* n'importe où dans la ligne, même en commentaire : Babylon lit ainsi */ if (!m) { if (vif) out.push(l); continue; }
    const k = m[1]!, x = m[2]!.replace(/\/\/.*/, '').trim();
    if (k === 'ifdef' || k === 'ifndef' || k === 'if') { const v = k === 'if' ? juger(x, jamais) : jamais.has(x) ? k === 'ifndef' : null; pile.push({ garde: v === null, ecrit: v === null, fini: v === true, parent: vif }); if (vif && v === null) out.push(l); vif &&= v !== false; continue; }
    const b = pile[pile.length - 1]; if (!b) return source;
    if (k === 'endif') { pile.pop(); if (b.parent && b.ecrit) out.push(l); vif = b.parent; continue; }
    if (b.fini) { vif = false; continue; } // une branche toujours vraie a déjà servi
    const v = k === 'else' ? true : juger(x, jamais); if (v === false) { vif = false; continue; }
    if (b.ecrit) { if (b.parent) out.push(k === 'elif' && v === true ? '#else' : l); if (k === 'elif' && v === true) b.fini = true; } else if (v === true) b.fini = true; else { b.ecrit = true; if (b.parent) out.push('#if ' + x); }
    vif = b.parent;
  }
  return pile.length ? source : out.join('\n');
}
type Magasin = Record<string, string>; const origine: [Magasin, string, string][] = [];
/** Allège les textes déjà chargés ; à rappeler quand d'autres arrivent, ce qui est fait ne l'est pas deux fois. */
export function alleger() {
  const I = ShaderStore.IncludesShadersStore as Magasin, S = ShaderStore.ShadersStore as Magasin, faits = new Set(origine.map(([m, k]) => (m === I ? 'i' : 's') + k));
  for (const [M, t] of [[I, 'i'], [S, 's']] as const) for (const k in M) { if (faits.has(t + k) || M === S && !k.startsWith('pbr')) continue; const a = M[k]!, b = elaguer(a); origine.push([M, k, a]); M[k] = b || '\n'; } // vide, Babylon croirait le fichier absent
}
export const reclame = (defines: string) => { for (const l of defines.split('\n')) { const m = /^#define (\w+)/.exec(l); if (m && JAMAIS.has(m[1]!)) return m[1]!; } return null; };
export function retablir() { for (const [m, k, a] of origine) m[k] = a; }
