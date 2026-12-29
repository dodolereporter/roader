/** Faisceau de croisement : coupure nette juste sous l'horizon, relevée du côté du bas-côté, premier plan adouci. Le jeu n'a qu'un projecteur, les phares : on change sa forme pour toutes les matières à la fois, sans texture ni calcul de plus par lampe. */
import '@babylonjs/core/Shaders/ShadersInclude/pbrDirectLightingFalloffFunctions.js';
import { ShaderStore } from '@babylonjs/core/Engines/shaderStore.js';

const NOM = 'pbrDirectLightingFalloffFunctions', ICI = 'falloff=max(0.,pow(cosAngle,exponent));';
/** Hauteur de la coupure au-dessus de l'axe, qui plonge de 0,055 ; part de lumière diffuse qui passe au-dessus. */
export const COUPURE = 0.047, DIFFUS = 0.55;
const FORME = `${ICI} vec3 vf=-directionToLightCenterW; float ha=vf.y-lightDirection.y*cosAngle; vec2 dr=normalize(vec2(lightDirection.z,-lightDirection.x)+vec2(1e-6)); float co=${COUPURE}+clamp(dot(vf.xz,dr)*.26,0.,.07); falloff*=mix(1.,${DIFFUS},smoothstep(co-.004,co+.014,ha))*mix(1.,.85,smoothstep(.08,.45,-ha));`;
/** À appeler avant la première matière. Rend faux si Babylon a changé : les phares gardent alors leur forme ronde. */
export function faisceau(): boolean { const l = ShaderStore.IncludesShadersStore, s = l[NOM]; if (!s) return false; if (s.includes('float co=')) return true; if (!s.includes(ICI)) return false; l[NOM] = s.replace(ICI, FORME); return true; }
export const texte = () => ShaderStore.IncludesShadersStore[NOM] ?? '';
