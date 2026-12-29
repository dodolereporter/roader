/**
 * Ciel physique : diffusion de Rayleigh, de Mie et ozone intégrées sur le processeur dans une petite table (azimut relatif au soleil × hauteur).
 * Cette table unique sert au dôme, à la perspective aérienne et à la sonde d'environnement : l'horizon et la brume s'accordent toujours.
 */
import { Constants } from '@babylonjs/core/Engines/constants';
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import '@babylonjs/core/Engines/Extensions/engine.renderTargetCube';
import '@babylonjs/core/Engines/Extensions/engine.cubeTexture';
import '@babylonjs/core/Materials/Textures/baseTexture.polynomial';
import '@babylonjs/core/Shaders/hdrFiltering.fragment';
import '@babylonjs/core/Shaders/hdrFiltering.vertex';
import { EffectRenderer, EffectWrapper } from '@babylonjs/core/Materials/effectRenderer';
import { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { SphericalHarmonics, SphericalPolynomial } from '@babylonjs/core/Maths/sphericalPolynomial';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { ToHalfFloat } from '@babylonjs/core/Misc/textureTools';
import type { RenderTargetWrapper } from '@babylonjs/core/Engines/renderTargetWrapper';
import type { Scene } from '@babylonjs/core/scene';
import { SKY_GLSL } from './glsl.ts';
import type { Air } from './air.ts';

const W = 64, H = 48, RG = 6371e3, RT = 6431e3, HR = 8000, HM = 1200;
const BR = [5.8e-6, 13.5e-6, 33.1e-6], BO = [0.65e-6, 1.881e-6, 0.085e-6], BM = 5e-6, G = 0.78, E0 = 11;
const TH = 24, TC = 48;
/** Transmittance vers l'espace, par altitude et cosinus. */
const trans = new Float32Array(TH * TC * 3);
for (let i = 0; i < TH; i++) for (let j = 0; j < TC; j++) {
  const h = ((i / (TH - 1)) ** 2) * (RT - RG), mu = -0.25 + 1.25 * (j / (TC - 1)), r = RG + h;
  const b = r * mu, d = -b + Math.sqrt(Math.max(0, b * b - r * r + RT * RT)), n = 40; let dr = 0, dm = 0, doz = 0, hit = false;
  for (let k = 0; k < n; k++) { const t = (d * (k + 0.5)) / n, y = Math.sqrt(r * r + t * t + 2 * r * t * mu) - RG; if (y < -2000) { hit = true; break; } const hh = Math.max(0, y); dr += Math.exp(-hh / HR); dm += Math.exp(-hh / HM); doz += Math.max(0, 1 - Math.abs(hh - 25000) / 15000); }
  for (let c = 0; c < 3; c++) trans[(i * TC + j) * 3 + c] = hit ? 0 : Math.exp(-(d / n) * (BR[c]! * dr + BM * 1.1 * dm + BO[c]! * doz));
}
function T(h: number, mu: number, c: number) {
  const i = Math.sqrt(Math.max(0, Math.min(1, h / (RT - RG)))) * (TH - 1), j = Math.max(0, Math.min(1, (mu + 0.25) / 1.25)) * (TC - 1);
  const i0 = Math.min(TH - 2, Math.floor(i)), j0 = Math.min(TC - 2, Math.floor(j)), u = i - i0, v = j - j0, a = (x: number, y: number) => trans[(x * TC + y) * 3 + c]!;
  return (a(i0, j0) * (1 - u) + a(i0 + 1, j0) * u) * (1 - v) + (a(i0, j0 + 1) * (1 - u) + a(i0 + 1, j0 + 1) * u) * v;
}
function scatter(az: number, el: number, sunEl: number, out: number[]) {
  const mu = Math.sin(el), sh = Math.sin(sunEl), cs = Math.cos(el) * Math.cos(az) * Math.cos(sunEl) + mu * sh;
  const r = RG + 200, b = r * mu, d = Math.min(-b + Math.sqrt(b * b - r * r + RT * RT), 400e3), n = 18;
  const pr = (3 / (16 * Math.PI)) * (1 + cs * cs), pm = ((3 / (8 * Math.PI)) * (1 - G * G) * (1 + cs * cs)) / ((2 + G * G) * Math.pow(1 + G * G - 2 * G * cs, 1.5));
  out[0] = out[1] = out[2] = 0; const od = [0, 0, 0]; let last = 0;
  for (let k = 0; k < n; k++) {
    const f = (k + 0.5) / n, t = d * f * f, e = d * ((k + 1) / n) ** 2, dt = e - last; last = e;
    const y = Math.sqrt(r * r + t * t + 2 * r * t * mu), h = y - RG, dr = Math.exp(-h / HR), dm = Math.exp(-h / HM), oz = Math.max(0, 1 - Math.abs(h - 25000) / 15000);
    const sm = (sh * r + cs * t) / y;
    for (let c = 0; c < 3; c++) {
      const s = BR[c]! * dr, m = BM * dm, x = (s + m * 1.1 + BO[c]! * oz) * dt, tr = Math.exp(-(od[c]! + x * 0.5)); od[c] = od[c]! + x;
      // diffusion multiple approchée : part isotrope, encore présente juste après le coucher
      const ms = T(h, Math.min(1, sm + 0.12), c) * 0.055;
      out[c] = out[c]! + tr * dt * ((s * pr + m * pm) * T(h, sm, c) + (s + m) * ms);
    }
  }
}
/** Sens du coucher : au-dessus du lac, vu de la corniche. C'est un choix de direction artistique. */
const SET = [Math.sin(0.42), Math.cos(0.42)] as const, NOON = [Math.cos(0.42), -Math.sin(0.42)] as const, MID = 12.5, HALF = 6.15, TILT = 0.92;
export function sunAt(hour: number): [number, number, number] {
  let h = hour - MID; if (h > 12) h -= 24; if (h < -12) h += 24;
  const p = Math.abs(h) <= HALF ? (h / HALF) * (Math.PI / 2) : Math.sign(h) * (Math.PI / 2) * (1 + (Math.abs(h) - HALF) / (12 - HALF));
  const c = Math.cos(p), s = Math.sin(p), ho = Math.cos(TILT) * c;
  return [SET[0] * s + NOON[0] * ho, Math.sin(TILT) * c, SET[1] * s + NOON[1] * ho];
}
const norm = (v: number[]) => { const l = Math.hypot(v[0]!, v[1]!, v[2]!) || 1; return v.map((x) => x / l); };

/** Repères des faces : identiques à ceux du filtre HDR de Babylon. */
const FACES = [[[0, 0, -1], [0, -1, 0], [1, 0, 0]], [[0, 0, 1], [0, -1, 0], [-1, 0, 0]], [[1, 0, 0], [0, 0, 1], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, -1, 0]], [[1, 0, 0], [0, -1, 0], [0, 0, 1]], [[-1, 0, 0], [0, -1, 0], [0, 0, -1]]]
  .map((f) => f.map((v) => new Vector3(v[0], v[1], v[2])));
const PROBE = 64, LODS = 7;

export class Sky {
  readonly env: BaseTexture; sunEl = 0; /** part d'heure dorée : soleil bas, sans nuit */ dore = 0; /** luminance moyenne du ciel */ avg = [0, 0, 0]; elapsed = 0;
  private raw = new Float32Array(W * H * 3); private half = new Uint16Array(W * H * 4); private row = 1e9; private key = '';
  private sunT = [0, 0, 0]; private engine: AbstractEngine; private src: RenderTargetWrapper; private dst: RenderTargetWrapper;
  private er: EffectRenderer; private skyFx: EffectWrapper; private filterFx: EffectWrapper; private step = -1; private dir: number[] = [0, 1, 0]; private real: number[] = [0, 1, 0]; private rain = 0; private wasMoon = false;
  constructor(private scene: Scene, private air: Air) {
    const e = this.engine = scene.getEngine() as AbstractEngine;
    air.sky = new RawTexture(this.half, W, H, Constants.TEXTUREFORMAT_RGBA, scene, false, false, Constants.TEXTURE_BILINEAR_SAMPLINGMODE, Constants.TEXTURETYPE_HALF_FLOAT);
    air.sky.wrapU = air.sky.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE; air.sky.name = 'tableCiel';
    const cube = (mips: boolean) => { const r = e.createRenderTargetCubeTexture(PROBE, { type: Constants.TEXTURETYPE_HALF_FLOAT, format: Constants.TEXTUREFORMAT_RGBA, createMipMaps: true, generateMipMaps: mips, generateDepthBuffer: false, generateStencilBuffer: false, samplingMode: Constants.TEXTURE_TRILINEAR_SAMPLINGMODE });
      e.updateTextureSamplingMode(Constants.TEXTURE_TRILINEAR_SAMPLINGMODE, r.texture!, true); return r; };
    this.src = cube(true); this.dst = cube(false);
    this.env = new BaseTexture(scene, this.dst.texture!); this.env.name = 'environnement'; this.env.gammaSpace = false; this.env.coordinatesMode = Constants.TEXTURE_CUBIC_MODE;
    this.env.lodGenerationScale = 0.8; this.env.lodGenerationOffset = 0; this.env.sphericalPolynomial = new SphericalPolynomial();
    this.er = new EffectRenderer(e);
    const vertexShader = 'attribute vec2 position; varying vec3 direction; uniform vec3 up,right,front; void main(){ direction=mat3(up,right,front)*vec3(position,1.); gl_Position=vec4(position,0.,1.); }';
    this.skyFx = new EffectWrapper({ engine: e, name: 'sondeCiel', vertexShader, fragmentShader: `precision highp float; varying vec3 direction; uniform vec4 uSun,uSunCol,uState,uFog,uGround; uniform sampler2D tSky,tNoise; ${SKY_GLSL}
      void main(){ vec3 d=normalize(direction); vec3 c=skyFull(normalize(vec3(d.x,abs(d.y),d.z)),0.); c=mix(uGround.rgb,c,smoothstep(-.12,.02,d.y)); gl_FragColor=vec4(min(c,vec3(60.)),1.); }`,
      uniformNames: ['up', 'right', 'front', 'uSun', 'uSunCol', 'uState', 'uFog', 'uGround'], samplerNames: ['tSky', 'tNoise'] });
    this.filterFx = new EffectWrapper({ engine: e, name: 'filtreCiel', vertexShader: 'hdrFiltering', fragmentShader: 'hdrFiltering', useShaderStore: true, defines: ['#define NUM_SAMPLES 48u'],
      uniformNames: ['up', 'right', 'front', 'vFilteringInfo', 'hdrScale', 'alphaG'], samplerNames: ['inputTexture'] });
  }
  isReady() { return this.skyFx.isReady() && this.filterFx.isReady() && this.elapsed > 0; }

  /** Clarté du ciel de nuit, sans lune ni ville : bien plus que dans la nature, comme un œil habitué au noir. */ static readonly NUIT = [0.0016, 0.0028, 0.0052] as const;
  /** Avance le ciel ; `now` force un calcul complet immédiat. */
  update(hour: number, rain: number, now = false) {
    this.real = norm(sunAt(hour)); const el = Math.asin(this.real[1]!), moon = el < -0.105, a = this.air; this.sunEl = el; this.rain = rain;
    // la nuit, la lune prend la place du soleil, assez haute pour modeler le relief
    this.dir = moon ? norm([-this.real[0]!, Math.max(0.35, -this.real[1]!), -this.real[2]!]) : this.real;
    const night = Math.max(0, Math.min(1, (-el - 0.03) / 0.16));
    for (let c = 0; c < 3; c++) this.sunT[c] = T(200, Math.sin(el), c) * E0;
    const cut = Math.max(0, Math.min(1, (el + 0.035) / 0.06)), k = moon ? 0 : cut, over = 1 - (moon ? 0.6 : 0.9) * rain /* la lune perce mieux que le soleil : sans elle, plus aucun relief */, m = moon ? Math.min(1, (-el - 0.105) / 0.08) * 0.036 : 0;
    // lumière dorée des heures basses
    const gold = moon ? 0 : 1 - Math.min(1, Math.max(0, (Math.sin(el) - 0.12) / 0.4)), tone = [1 + 0.22 * gold, 1 - 0.02 * gold, 1 - 0.26 * gold];
    a.sun = [this.dir[0]!, this.dir[1]!, this.dir[2]!, moon ? 0 : 1];
    this.dore = gold * k; a.sunCol = [(this.sunT[0]! * tone[0]! * k + 0.62 * m) * over, (this.sunT[1]! * tone[1]! * k + 0.78 * m) * over, (this.sunT[2]! * tone[2]! * k + 1.0 * m) * over, 0];
    { const l = a.sunCol[0]! * 0.2126 + a.sunCol[1]! * 0.7152 + a.sunCol[2]! * 0.0722, w = 0.7 * this.dore; [1.26, 0.98, 0.64].forEach((q, c) => { a.sunCol[c]! += (l * q - a.sunCol[c]!) * w; }); } // l'œil s'habitue au soleil rouge : même force, moins de couleur ; un bitume reste gris chaud et une feuille verte
    a.state[3] = night;
    const key = `${el.toFixed(3)}|${rain.toFixed(2)}`; if (key !== this.key && this.row >= H) { this.key = key; this.row = 0; }
    const flip = moon !== this.wasMoon; this.wasMoon = moon; if (flip) this.row = 0; // astre et table changent dans la même image
    const rows = now || flip ? H : 6; for (let i = 0; i < rows && this.row < H; i++) this.compute(this.row++);
    if (this.row === H) { this.row = 1e9; this.upload(); }
    if (now) { this.probe(0); for (let s = 1; s <= LODS; s++) this.probe(s); this.step = 0; } else if (this.skyFx.isReady() && this.filterFx.isReady()) { this.step = (this.step + 1) % 40; if (this.step <= LODS) this.probe(this.step); }
  }
  private compute(j: number) {
    const o = [0, 0, 0], v = j / (H - 1), el = Math.asin(Math.min(1, v * v)), sunEl = Math.asin(this.real[1]!);
    for (let i = 0; i < W; i++) {
      // la table s'oriente sur l'astre affiché ; la nuit le résidu solaire est isotrope
      const az = (i / (W - 1)) * Math.PI; scatter(this.air.sun[3]! > 0.5 ? az : Math.PI - az, el, sunEl, o);
      const night = this.air.state[3]!, r = this.rain, n = Sky.NUIT, g = (o[0]! + o[1]! + o[2]!) / 3;
      const or = Math.min(1, Math.exp(-v * v * 3.2) * (0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.cos(az), 2))) * this.dore * (1 - r); // horizon doré, du côté du soleil bas ; la brume lointaine lit la même table
      for (let c = 0; c < 3; c++) { let x = o[c]! * E0; const grey = g * E0 * [0.78, 0.86, 0.96][c]! * (0.42 + 0.46 * v); x = x + (grey - x) * r * 0.86; x *= 1 + ([1.12, 0.66, 0.26][c]! - 1) * or; this.raw[(j * W + i) * 3 + c] = x + n[c]! * night * (1.5 - 0.6 * v) * (1 - 0.15 * r); }
    }
  }
  private upload() {
    const sum = [0, 0, 0]; let w = 0;
    for (let j = 0; j < H; j++) { const dv = 2 * (j / (H - 1)) * (1 / (H - 1)); for (let i = 0; i < W; i++) { for (let c = 0; c < 3; c++) { const x = this.raw[(j * W + i) * 3 + c]!; this.half[(j * W + i) * 4 + c] = ToHalfFloat(x); sum[c] = sum[c]! + x * dv; } this.half[(j * W + i) * 4 + 3] = 15360; w += dv; } }
    this.avg = sum.map((x) => x / w); (this.air.sky as RawTexture).update(this.half);
    // éclairement diffus : harmoniques sphériques du ciel et du sol
    const a = this.air, gr = this.ground(), sh = new SphericalHarmonics(), d = new Vector3(), col = new Color3(), sa = Math.atan2(a.sun[0]!, a.sun[2]!), NE = 14, NA = 24; let tot = 0;
    for (let j = 0; j < NE; j++) { const y = -1 + (2 * (j + 0.5)) / NE, ho = Math.sqrt(1 - y * y); for (let i = 0; i < NA; i++) {
      const az = ((i + 0.5) / NA) * 2 * Math.PI; d.set(Math.sin(az + sa) * ho, y, Math.cos(az + sa) * ho);
      if (y > 0) { const u = Math.round((az > Math.PI ? 2 * Math.PI - az : az) / Math.PI * (W - 1)), k = (Math.round(Math.sqrt(y) * (H - 1)) * W + u) * 3; col.set(this.raw[k]!, this.raw[k + 1]!, this.raw[k + 2]!);
        // les nuages éclairés réchauffent un peu le ciel ; davantage égaliserait tout et les ombres perdraient leur bleu
        const cl = 0.1 + 0.08 * this.dore, s = 0.05 * (1 - this.rain); col.set(col.r * (1 - cl) + cl * (this.avg[0]! + a.sunCol[0]! * s), col.g * (1 - cl) + cl * (this.avg[1]! + a.sunCol[1]! * s), col.b * (1 - cl) + cl * (this.avg[2]! + a.sunCol[2]! * s));
      } else col.set(gr[0]!, gr[1]!, gr[2]!);
      const dw = (4 * Math.PI) / (NE * NA); sh.addLight(d, col, dw); tot += dw; } }
    sh.scaleInPlace((4 * Math.PI) / tot); sh.convertIncidentRadianceToIrradiance(); sh.convertIrradianceToLambertianRadiance();
    { const b = 0.45 * Math.min(1, Math.max(0, (Math.sin(this.sunEl) - 0.1) / 0.3)); // plein jour : l'œil s'habitue au bleu du ciel, une ombre lui paraît presque neutre ; le soir, elle reste bleue face au soleil doré
      for (const k of ['l00', 'l1_1', 'l10', 'l11', 'l2_2', 'l2_1', 'l20', 'l21', 'l22'] as const) { const v = sh[k], l = v.x * 0.2126 + v.y * 0.7152 + v.z * 0.0722; v.x += (l - v.x) * b; v.y += (l - v.y) * b; v.z += (l - v.z) * b; } }
    this.env.sphericalPolynomial = SphericalPolynomial.FromHarmonics(sh);
    a.amb = [this.avg[0]!, this.avg[1]!, this.avg[2]!, 0]; this.elapsed++;
  }
  private ground() { const a = this.air, y = Math.max(0, a.sun[1]!); return [0.19, 0.17, 0.125] /* sol et murs au soleil renvoient une lumière chaude dans les ombres */.map((g, c) => g * (this.avg[c]! + a.sunCol[c]! * y * 0.318)); }
  /** Étape 0 : dessine le ciel dans le cube source ; étapes 1 à 7 : préfiltre un niveau de rugosité. */
  private probe(step: number) {
    const e = this.engine, a = this.air, r = this.er; r.saveStates(); r.setViewport();
    if (step === 0) {
      const fx = this.skyFx.effect, g = this.ground();
      for (let f = 0; f < 6; f++) {
        e.bindFramebuffer(this.src, f, undefined, undefined, true, 0); r.applyEffectWrapper(this.skyFx); this.face(f);
        fx.setFloat4('uSun', a.sun[0]!, a.sun[1]!, a.sun[2]!, a.sun[3]!); fx.setFloat4('uSunCol', a.sunCol[0]!, a.sunCol[1]!, a.sunCol[2]!, 0); fx.setFloat4('uState', a.state[0]!, a.state[1]!, a.state[2]!, a.state[3]!); fx.setFloat4('uGround', g[0]!, g[1]!, g[2]!, 1);
        fx.setTexture('tSky', a.sky); fx.setTexture('tNoise', a.noise); r.draw(); e.unBindFramebuffer(this.src, true);
      }
      e.generateMipMapsForCubemap(this.src.texture!, true);
    } else {
      const lod = step - 1, fx = this.filterFx.effect;
      for (let f = 0; f < 6; f++) {
        e.bindFramebuffer(this.dst, f, undefined, undefined, true, lod); r.applyEffectWrapper(this.filterFx); this.face(f, true);
        fx.setFloat('hdrScale', 1); fx.setFloat2('vFilteringInfo', PROBE, LODS); fx._bindTexture('inputTexture', this.src.texture!); fx.setFloat('alphaG', lod === 0 ? 0 : Math.pow(2, lod / 0.8) / PROBE); r.draw(); e.unBindFramebuffer(this.dst, true);
      }
    }
    r.restoreStates(); e.restoreDefaultFramebuffer();
  }
  private face(f: number, filter = false) { const fx = (filter ? this.filterFx : this.skyFx).effect, v = FACES[f]!; fx.setVector3('up', v[0]!); fx.setVector3('right', v[1]!); fx.setVector3('front', v[2]!); }
  dispose() { this.er.dispose(); this.skyFx.dispose(); this.filterFx.dispose(); this.src.dispose(); this.env.dispose(); this.air.sky.dispose(); }
}
