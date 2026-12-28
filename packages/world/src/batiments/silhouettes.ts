/**
 * Silhouettes de maisons : une emprise imposée, plusieurs volumes. Calcul pur, partagé par le générateur (collisions) et le rendu.
 * Repère local : centre de l'emprise, -z côté rue. `variante` est choisie pour différer de tous les voisins (voir `varier`).
 */
import type { Corps } from './types.ts';

export type Silhouette = 'bloc' | 'equerre' | 'appentis' | 'annexe' | 'pignon' | 'decale' | 'porche' | 'croupe' | 'lucarnes';
export const SILHOUETTES: Silhouette[] = ['bloc', 'annexe', 'pignon', 'equerre', 'porche', 'decale', 'lucarnes', 'croupe', 'appentis'];
export interface Volume { role: 'principal' | 'aile' | 'appentis' | 'porche'; x: number; z: number; /** quart de tour ajouté au lacet de la maison */ yaw: number; /** le long de sa façade 0, et en profondeur */ w: number; d: number; etages: number; /** part de la hauteur du rez-de-chaussée */ k: number; toit: Corps['toit']['genre']; faite: 'x' | 'z'; /** façade plaquée contre le corps principal */ contre: number; /** profondeur engagée dans le corps principal, pour que les toits se rejoignent */ prise: number }
export interface GabaritMaison { w: number; d: number; etages: number; usage: string; mitoyen?: { gauche: boolean; droite: boolean }; terrasse: boolean; variante: number }
const FAITS = new Set(['maison', 'pension', 'cafe', 'commerce', 'ferme', 'cabane']);
/** Formes qui tiennent dans l'emprise sans mordre sur un voisin accolé. */
export function possibles(q: GabaritMaison): Silhouette[] {
  const l = !!(q.mitoyen?.gauche || q.mitoyen?.droite), o: Silhouette[] = ['bloc']; if (!FAITS.has(q.usage)) return q.usage === 'mairie' ? ['croupe', 'lucarnes'] : q.w > 11 && !l ? ['bloc', 'annexe', 'decale', 'pignon', 'appentis'] : ['bloc', 'pignon', 'appentis'];
  if (!q.terrasse) { o.push('pignon'); if (!l) o.push('croupe'); if (q.w >= 6.4) o.push('lucarnes'); } if (q.d >= 7) o.push('equerre'); if (q.d >= 6.8) o.push('appentis');
  if (!l) { if (q.w >= 8.6) o.push('annexe'); if (q.w >= 8) o.push('decale'); if (q.d >= 7.4 && q.w >= 6 && q.usage !== 'commerce') o.push('porche'); } return SILHOUETTES.filter((s) => o.includes(s));
}
export const silhouetteDe = (q: GabaritMaison): Silhouette => { const p = possibles(q); return p[q.variante % 16 % p.length]!; };
const QUART = 1.5707963267948966;
/** Volumes de la maison ; le premier porte l'entrée. */
export function volumes(q: GabaritMaison): Volume[] {
  const { w, d, etages: n } = q, sil = silhouetteDe(q), s = Math.floor(q.variante / 16) % 2 ? 1 : -1, l = !!(q.mitoyen?.gauche || q.mitoyen?.droite), T = q.terrasse ? 'terrasse' as const : 'pignon' as const, f = l || w >= d * 0.8 ? 'x' as const : 'z' as const, P = (o: Partial<Volume> = {}): Volume => ({ role: 'principal', x: 0, z: 0, yaw: 0, w, d, etages: n, k: 1, toit: T, faite: f, contre: -1, prise: 0, ...o }), bas = q.terrasse ? 'terrasse' as const : 'appentis' as const, e = 0.12;
  switch (sil) {
    case 'pignon': return [P({ faite: 'z' })]; case 'croupe': return [P({ toit: 'croupe' })]; case 'lucarnes': return [P({ faite: 'x' })];
    case 'equerre': { const p = Math.min(3.6, d * 0.36), a = Math.min(w * 0.46, 5.4), g2 = n > 1 || q.terrasse ? e : Math.min(2.4, (d - p) * 0.5), g = q.mitoyen?.gauche ? -1 : q.mitoyen?.droite ? 1 : s; return [P({ z: -p / 2, d: d - p }), { role: 'aile', x: g * ((w - a) / 2 - 0.2), z: d / 2 - (p + g2) / 2, yaw: 0, w: a, d: p + g2, etages: Math.max(1, n - 1), k: n > 1 ? 0.97 : 0.86, toit: T, faite: 'z', contre: 0, prise: g2 }]; }
    case 'appentis': { const p = Math.min(2.6, d * 0.32), a = w * 0.72; return [P({ z: -p / 2, d: d - p }), { role: 'appentis', x: s * (w - a) / 2 * 0.7, z: d / 2 - p / 2 - e / 2, yaw: 2 * QUART, w: a, d: p + e, etages: 1, k: 0.76, toit: bas, faite: 'x', contre: 2, prise: e }]; }
    case 'annexe': { const p = Math.min(3.3, w * 0.3), a = d * 0.68; return [P({ x: -s * p / 2, w: w - p }), { role: 'appentis', x: s * (w / 2 - p / 2 - e / 2), z: d * 0.08, yaw: -s * QUART, w: a, d: p + e, etages: 1, k: 0.78, toit: bas, faite: 'x', contre: 2, prise: e }]; }
    case 'decale': { const p = w * 0.42, r = Math.min(1.8, d * 0.2); return [P({ x: -s * p / 2, w: w - p, faite: 'x' }), { role: 'aile', x: s * (w / 2 - p / 2 - e / 2), z: r / 2, yaw: 0, w: p + e, d: d - r - 0.3, etages: Math.max(1, n - 1), k: n > 1 ? 1 : 0.84, toit: T, faite: 'x', contre: s > 0 ? 3 : 1, prise: e }]; }
    case 'porche': { const p = 1.9, a = Math.max(4.2, w * 0.56); return [P({ z: p / 2, d: d - p }), { role: 'porche', x: 0, z: -d / 2 + p / 2, yaw: 0, w: a, d: p, etages: 1, k: 0.84, toit: bas, faite: 'x', contre: 2, prise: e }]; }
    default: return [P()];
  }
}
/** Choisit la variante d'un bâtiment : ni la silhouette, ni le mur, ni les volets d'un voisin. `prises` : variantes voisines, la plus proche d'abord. */
export function varier(q: Omit<GabaritMaison, 'variante'>, depart: number, prises: readonly { variante: number; silhouette: Silhouette }[]): number {
  const n = possibles({ ...q, variante: 0 }).length; let best = 0, note = 1e9;
  for (let k = 0; k < n; k++) { const s = (depart + k) % n, sil = silhouetteDe({ ...q, variante: s }); let c = 0; prises.forEach((p, i) => { if (p.silhouette === sil) c += i ? 1 : 3; }); if (c < note) { note = c; best = s; } }
  let mur = 0; note = 1e9; for (let k = 0; k < 8; k++) { const m = (Math.floor(depart / 7) + k * 3) % 8; let c = 0; prises.forEach((p, i) => { if (Math.floor(p.variante / 32) % 8 === m) c += i ? 1 : 3; }); if (c < note) { note = c; mur = m; } }
  let vol = 0; note = 1e9; for (let k = 0; k < 6; k++) { const m = (Math.floor(depart / 61) + k) % 6; let c = 0; prises.forEach((p, i) => { if (Math.floor(p.variante / 256) % 6 === m) c += i ? 1 : 3; }); if (c < note) { note = c; vol = m; } }
  return best + 16 * (Math.floor(depart / 5) % 2) + 32 * mur + 256 * vol;
}
