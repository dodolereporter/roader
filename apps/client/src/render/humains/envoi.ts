/** Envois à la carte graphique étalés : jamais plus d'un mégaoctet par image, textures par bandes, géométries à tour de rôle. */
import { Constants } from '@babylonjs/core/Engines/constants';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { Scene } from '@babylonjs/core/scene';
import { debit } from '../debit.ts';

export const PAR_IMAGE = 1 << 20;
interface MoteurGL { _gl?: WebGL2RenderingContext; _bindTextureDirectly(cible: number, t: unknown, force?: boolean): boolean }

export class Envois {
  private file: { n: number; ok(): void }[] = []; private part = PAR_IMAGE; private reste = PAR_IMAGE; private image = -1; private quand = 0; private minuterie: ReturnType<typeof setTimeout> | null = null; private fini = false;
  /** relevé pour les mesures : plus gros envoi d'une image, total */ pic = 0; total = 0;
  constructor(private scene: Scene) {}
  /** Se résout quand l'image en cours peut encore recevoir `n` octets. Un envoi trop gros passe seul. */
  place(n: number): Promise<void> { return new Promise((ok) => { this.file.push({ n, ok }); this.minuterie ??= setTimeout(() => this.tour(), 0); }); }
  private tour() {
    this.minuterie = null; const i = this.scene.getFrameId(), t = performance.now(); if (i !== this.image || t - this.quand > 60) { this.image = i; this.quand = t; this.reste = this.part = PAR_IMAGE * debit.k; }
    while (this.file.length && (this.fini || this.file[0]!.n <= this.reste || this.reste === this.part)) { const q = this.file.shift()!; this.reste -= q.n; this.total += q.n; this.pic = Math.max(this.pic, this.part - this.reste); q.ok(); }
    if (this.file.length) this.minuterie = setTimeout(() => this.tour(), 4);
  }
  /** Texture décodée hors du fil principal, réduite à `max`, envoyée par bandes. Elle ne se dit prête qu'entière. */
  texture(url: string, max: number): Texture {
    const e = this.scene.getEngine(), gl = (e as unknown as MoteurGL)._gl; if (!gl || typeof createImageBitmap !== 'function') return new Texture(url, this.scene, false, true);
    const t = new Texture(null, this.scene, false, true); t.name = url; void this.remplir(t, url, max, gl).catch((x: unknown) => { console.warn('Humains : texture illisible', url, x); if (!mort(t)) this.unie(t); }); return t;
  }
  /** Repli : une texture absente ne doit pas empêcher le personnage d'apparaître. */
  private unie(t: Texture) { t._texture = this.scene.getEngine().createRawTexture(new Uint8Array([128, 128, 128, 255]), 1, 1, Constants.TEXTUREFORMAT_RGBA, false, false, Constants.TEXTURE_BILINEAR_SAMPLINGMODE); }
  private async remplir(t: Texture, url: string, max: number, gl: WebGL2RenderingContext) {
    const r = await fetch(url); if (!r.ok) throw new Error(String(r.status)); const b = await r.blob(), o: ImageBitmapOptions = { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }; let im = await createImageBitmap(b, o);
    if (Math.max(im.width, im.height) > max) { const k = max / Math.max(im.width, im.height), w = Math.round(im.width * k), h = Math.round(im.height * k); im.close(); im = await createImageBitmap(b, { ...o, resizeWidth: w, resizeHeight: h, resizeQuality: 'high' }); }
    try {
      if (mort(t)) return; const e = this.scene.getEngine(), W = im.width, H = im.height, it = e.createRawTexture(null, W, H, Constants.TEXTUREFORMAT_RGBA, true, false, Constants.TEXTURE_TRILINEAR_SAMPLINGMODE), pas = Math.max(16, Math.floor(PAR_IMAGE / 2 / (W * 4))), x = e as unknown as MoteurGL; it.isReady = false;
      const lie = (f: () => void) => { x._bindTextureDirectly(gl.TEXTURE_2D, it, true); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); f(); x._bindTextureDirectly(gl.TEXTURE_2D, null, true); };
      for (let y = 0; y < H; y += pas) { const h = Math.min(pas, H - y); await this.place(W * h * 4); if (mort(t)) { it.dispose(); return; } lie(() => { gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, W, h, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0); }); }
      lie(() => gl.generateMipmap(gl.TEXTURE_2D)); it.isReady = true; t._texture = it; t.anisotropicFilteringLevel = 8;
    } finally { im.close(); }
  }
  dispose() { this.fini = true; if (this.minuterie) clearTimeout(this.minuterie); this.tour(); }
}
const mortes = new WeakSet<Texture>();
const mort = (t: Texture) => mortes.has(t);
/** À appeler avant `dispose` : un chargement en cours s'arrête au lieu de fabriquer une texture orpheline. */
export const abandonner = (t: Texture) => { mortes.add(t); t.dispose(); };
