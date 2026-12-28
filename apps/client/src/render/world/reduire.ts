/**
 * Réduction de moitié faite par la carte graphique. Firefox perd l'opacité quand `createImageBitmap` change la taille d'une image : tout devient
 * opaque, et chaque touffe d'herbe se voit en rectangle plein. On décode donc à la taille d'origine et l'on garde le deuxième niveau de réduction.
 */
export type MoteurGL = { _gl: WebGL2RenderingContext; _bindTextureDirectly(cible: number, t: unknown, envoi?: boolean, force?: boolean): unknown; _unpackFlipY(v: boolean): void };

/** Remplit `t` avec l'image à demi-taille, réductions comprises. */
export function envoyerDemi(e: MoteurGL, t: unknown, b: ImageBitmap): void {
  const gl = e._gl, T = gl.TEXTURE_2D, avant = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING) as WebGLFramebuffer | null, x = gl.createTexture(), f = gl.createFramebuffer();
  const envoyer = () => gl.texImage2D(T, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, b);
  e._bindTextureDirectly(T, t, true); e._unpackFlipY(false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  try {
    gl.bindTexture(T, x); envoyer(); gl.generateMipmap(T); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f); gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, T, x, 1);
    const lisible = gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; e._bindTextureDirectly(T, t, true, true); // forcé : Babylon la croit encore liée
    if (lisible) gl.copyTexImage2D(T, 0, gl.RGBA8, 0, 0, b.width >> 1, b.height >> 1, 0); else envoyer(); // sinon l'image entière : plus lourde, mais juste
    gl.generateMipmap(T);
  } finally { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, avant); gl.deleteFramebuffer(f); gl.deleteTexture(x); e._bindTextureDirectly(T, null, true, true); }
}
