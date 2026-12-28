/**
 * Contrôle des photos reçues. Aucun décodeur extérieur : on n'accepte que le JPEG simple (baseline, 8 bits) que produit la toile d'un navigateur,
 * on relit tout le flux compressé pour vérifier qu'il décrit exactement l'image annoncée, puis on reconstruit un fichier neuf
 * sans commentaire, sans métadonnée et sans rien après la fin de l'image.
 */
import { PHOTO_MAX } from '@roader/protocol';

export interface PhotoSaine { image: Uint8Array; w: number; h: number }
class Mauvaise extends Error {}
const non = (m: string): never => { throw new Mauvaise(m); };
interface Table { max: Int32Array; min: Int32Array; val: Int32Array; sym: Uint8Array }
function huffman(d: Uint8Array): Table {
  const max = new Int32Array(18).fill(-1), min = new Int32Array(17), val = new Int32Array(17); let code = 0, k = 0;
  for (let l = 1; l <= 16; l++) { val[l] = k; min[l] = code; k += d[l - 1]!; code += d[l - 1]!; if (code > 1 << l) non('table'); max[l] = d[l - 1]! ? code - 1 : -1; code <<= 1; }
  return { max, min, val, sym: d.subarray(16) };
}
/** Rend l'image nettoyée, ou `null` si ce n'est pas une photo acceptable. */
export function verifierPhoto(b: Uint8Array): PhotoSaine | null { try { return lire(b); } catch (e) { if (e instanceof Mauvaise || e instanceof RangeError) return null; throw e; } }
function lire(b: Uint8Array): PhotoSaine {
  if (b.length > PHOTO_MAX.octets || b.length < 200 || b[0] !== 0xff || b[1] !== 0xd8) non('format');
  const garde: Uint8Array[] = [Uint8Array.of(0xff, 0xd8)], quant = new Set<number>(), dc: Table[] = [], ac: Table[] = []; let i = 2, w = 0, h = 0, pas = 0, comps: { id: number; h: number; v: number; q: number; dc: number; ac: number }[] = [];
  for (;;) {
    if (b[i] !== 0xff) non('marqueur'); const m = b[i + 1]!, n = b[i + 2]! << 8 | b[i + 3]!, d = b.subarray(i + 4, i + 2 + n); if (n < 2 || i + 2 + n > b.length) non('longueur'); const seg = b.subarray(i, i + 2 + n); i += 2 + n;
    if (m >= 0xe0 && m <= 0xef || m === 0xfe) continue; // métadonnées et commentaires : écartés
    if (m === 0xdb) { for (let k = 0; k < d.length;) { const p = d[k]! >> 4, id = d[k]! & 15; if (p || id > 3 || k + 65 > d.length) non('quantification'); quant.add(id); k += 65; } garde.push(seg); }
    else if (m === 0xc4) { for (let k = 0; k < d.length;) { const c = d[k]! >> 4, id = d[k]! & 15; if (c > 1 || id > 1) non('table'); let s = 0; for (let q = 1; q <= 16; q++) s += d[k + q] ?? non('table'); if (s > 256 || k + 17 + s > d.length) non('table'); (c ? ac : dc)[id] = huffman(d.subarray(k + 1, k + 17 + s)); k += 17 + s; } garde.push(seg); }
    else if (m === 0xdd) { if (d.length !== 2) non('reprise'); pas = d[0]! << 8 | d[1]!; garde.push(seg); }
    else if (m === 0xc0) {
      if (w || d[0] !== 8 || (d[5] !== 3 && d[5] !== 1) || d.length !== 6 + 3 * d[5]!) non('image'); h = d[1]! << 8 | d[2]!; w = d[3]! << 8 | d[4]!;
      if (Math.max(w, h) > PHOTO_MAX.cote || Math.min(w, h) < PHOTO_MAX.coteMin) non('dimensions');
      for (let k = 0; k < d[5]!; k++) { const o = 6 + k * 3, c = { id: d[o]!, h: d[o + 1]! >> 4, v: d[o + 1]! & 15, q: d[o + 2]!, dc: 0, ac: 0 }; if (c.h < 1 || c.h > 2 || c.v < 1 || c.v > 2 || comps.some((x) => x.id === c.id)) non('composante'); comps.push(c); } garde.push(seg);
    } else if (m === 0xda) {
      if (!w || d[0] !== comps.length || d.length !== 4 + 2 * comps.length) non('balayage');
      comps.forEach((c, k) => { if (d[1 + k * 2] !== c.id || !quant.has(c.q)) non('balayage'); c.dc = d[2 + k * 2]! >> 4; c.ac = d[2 + k * 2]! & 15; if (!dc[c.dc] || !ac[c.ac]) non('table'); });
      if (d[d.length - 3] !== 0 || d[d.length - 2] !== 63 || d[d.length - 1] !== 0) non('balayage'); garde.push(seg); break;
    } else non('marqueur'); // progressif, arithmétique, sans perte : refusés
  }
  // relecture complète du flux : chaque bloc doit se décoder, ni plus ni moins que l'image annoncée
  const debut = i; let acc = 0, bits = 0;
  const bit = () => { if (!bits) { const o = b[i++]; if (o === undefined) return non('fin'); if (o === 0xff && b[i++] !== 0) return non('flux'); acc = o; bits = 8; } return acc >> --bits & 1; };
  const symbole = (t: Table) => { let c = 0; for (let l = 1; l <= 16; l++) { c = c << 1 | bit(); if (t.max[l]! >= 0 && c <= t.max[l]! && c >= t.min[l]!) return t.sym[t.val[l]! + c - t.min[l]!]!; } return non('code'); };
  const seul = comps.length === 1, H = seul ? 1 : Math.max(...comps.map((c) => c.h)), V = seul ? 1 : Math.max(...comps.map((c) => c.v)), total = Math.ceil(w / (8 * H)) * Math.ceil(h / (8 * V));
  for (let u = 0, r = 0; u < total; u++) {
    if (pas && u && u % pas === 0) { bits = 0; if (b[i] !== 0xff || b[i + 1] !== 0xd0 + (r++ & 7)) non('reprise'); i += 2; }
    for (const c of comps) for (let k = seul ? 1 : c.h * c.v; k > 0; k--) {
      const s = symbole(dc[c.dc]!); if (s > 11) non('coefficient'); for (let q = 0; q < s; q++) bit();
      for (let z = 1; z < 64;) { const x = symbole(ac[c.ac]!), t = x & 15; if (!t) { if (x >> 4 === 15) { z += 16; if (z > 64) non('coefficient'); continue; } if (x) non('coefficient'); break; } z += (x >> 4) + 1; if (z > 64 || t > 10) non('coefficient'); for (let q = 0; q < t; q++) bit(); }
    }
  }
  if (b[i] !== 0xff || b[i + 1] !== 0xd9) non('fin'); garde.push(b.subarray(debut, i + 2)); // ce qui suit la fin est abandonné
  const image = new Uint8Array(garde.reduce((a, q) => a + q.length, 0)); let o = 0; for (const q of garde) { image.set(q, o); o += q.length; } return { image, w, h };
}
