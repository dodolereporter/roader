/** Assemblage des couches de matières : décodage, mise à la taille, moyenne et rangement. Aucun accès à la page : sert dans un Worker comme sur place. */
/** `r` : rugosité (et occlusion) à part. `inverse` : relief dont le vert pointe vers le bas. `moyenne` : couleur divisée par sa moyenne. */
export interface Couche { c: string; n: string | null; r: string | null; moyenne: boolean; inverse: boolean; /** canal de la rugosité dans `r` ; sans `r`, 'relief' la lit dans le bleu du relief */ rugueux: 0 | 1 | 'relief'; occlusion: boolean; /** rugosité par défaut */ defaut: number; /** occlusion tirée de la couleur */ creux: boolean }
export interface Plan { S: number; R: number; couches: Couche[] }
export interface Lot { alb: Uint8Array; nrm: Uint8Array }

const LIN = new Float32Array(256).map((_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
async function pixels(url: string, n: number): Promise<Uint8ClampedArray | null> {
  try {
    const r = await fetch(url); if (!r.ok || (r.headers.get('content-type') ?? '').includes('html')) throw new Error(String(r.status));
    const b = await createImageBitmap(await r.blob(), { resizeWidth: n, resizeHeight: n, resizeQuality: 'high', colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), g = new OffscreenCanvas(n, n).getContext('2d', { willReadFrequently: true })!;
    g.drawImage(b, 0, 0); b.close(); return g.getImageData(0, 0, n, n).data;
  } catch (e) { console.warn('Texture indisponible, teinte unie utilisée :', url, e); return null; }
}
/** alb.rgb = couleur linéaire divisée par sa moyenne, sur 2 ; nrm = normale xy, rugosité, occlusion. Quatre couches à la fois : la mémoire reste bornée. */
export async function assembler({ S, R, couches }: Plan): Promise<Lot> {
  const px = S * S, pr = R * R, L = couches.length, alb = new Uint8Array(px * 4 * L).fill(128), nrm = new Uint8Array(pr * 4 * L).fill(128); let suivante = 0;
  const une = async (l: number) => {
    const q = couches[l]!, [d, no, ru] = await Promise.all([pixels(q.c, S), q.n ? pixels(q.n, R) : null, q.r ? pixels(q.r, R) : null]), o = l * px * 4, p = l * pr * 4, moy = [1, 1, 1];
    if (d) {
      if (q.moyenne) for (let c = 0; c < 3; c++) { let s = 0, k = 0; for (let e = 0; e < px; e += 7, k++) s += LIN[d[e * 4 + c]!]!; moy[c] = Math.max(1e-3, s / k); }
      const [a, b, v] = moy.map((m) => Uint8Array.from(LIN, (e) => Math.min(255, Math.round((e / m) * 127.5)))) as [Uint8Array, Uint8Array, Uint8Array];
      for (let e = 0; e < px * 4; e += 4) { alb[o + e] = a[d[e]!]!; alb[o + e + 1] = b[d[e + 1]!]!; alb[o + e + 2] = v[d[e + 2]!]!; }
    }
    for (let e = 3; e < px * 4; e += 4) alb[o + e] = 255;
    const canal = q.rugueux === 'relief' ? 2 : q.rugueux, src = q.rugueux === 'relief' ? no : ru;
    for (let e = 0; e < pr * 4; e += 4) {
      if (no) { nrm[p + e] = no[e]!; nrm[p + e + 1] = q.inverse ? 255 - no[e + 1]! : no[e + 1]!; }
      nrm[p + e + 2] = src ? src[e + canal]! : q.defaut; nrm[p + e + 3] = q.occlusion && ru ? ru[e]! : q.creux && d ? Math.min(255, 90 + alb[o + e + 1]! * 1.15) : 255;
    }
  };
  await Promise.all([0, 1, 2, 3].map(async () => { while (suivante < L) await une(suivante++); })); return { alb, nrm };
}
