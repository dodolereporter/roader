/** Départ mis en paquet par le serveur, qui l'a déjà calculé : le client le lit en quelques millisecondes au lieu de le refaire. Mêmes nombres au bit près. */
import type { Depart } from './depart.ts';

const MAGIE = 0x52444550, VERSION = 3;
/** Entête, objets en JSON, puis les points des routes, alignés sur huit octets. */
export function empaqueter(d: Depart, empreinte: string): Uint8Array<ArrayBuffer> {
  const texte = new TextEncoder().encode(JSON.stringify({ empreinte, tailles: d.cantons.map((c) => c.points.length), d: { ...d, cantons: d.cantons.map(({ points: _p, ...c }) => c) } })), debut = Math.ceil((12 + texte.length) / 8) * 8;
  const o = new Uint8Array(debut + d.cantons.reduce((s, c) => s + c.points.byteLength, 0)), v = new DataView(o.buffer); v.setUint32(0, MAGIE); v.setUint32(4, VERSION, true); v.setUint32(8, texte.length, true); o.set(texte, 12);
  let a = debut; for (const c of d.cantons) { o.set(new Uint8Array(c.points.buffer, c.points.byteOffset, c.points.byteLength), a); a += c.points.byteLength; } return o;
}
/** Null si le paquet n'est pas entier, vient d'une autre version ou d'un autre continent. */
export function depaqueter(o: Uint8Array<ArrayBuffer>, empreinte: string): Depart | null {
  if (o.byteLength < 12 || o.byteOffset % 8) return null; const v = new DataView(o.buffer, o.byteOffset, o.byteLength), n = v.getUint32(8, true); if (v.getUint32(0) !== MAGIE || v.getUint32(4, true) !== VERSION || 12 + n > o.byteLength) return null;
  const e = JSON.parse(new TextDecoder().decode(o.subarray(12, 12 + n))) as { empreinte: string; tailles: number[]; d: Depart }; let a = Math.ceil((12 + n) / 8) * 8; if (e.empreinte !== empreinte || a + e.tailles.reduce((s, t) => s + t * 8, 0) !== o.byteLength) return null;
  e.d.cantons.forEach((c, i) => { const t = e.tailles[i]!; c.points = new Float64Array(o.buffer, o.byteOffset + a, t); a += t * 8; }); return e.d;
}
