/** Lieux posés à la main dans la région des Rives. y est l'altitude du replat. */
export interface Flat { id: string; label: string; x: number; z: number; r: number; blend: number; y: number }
export const FLATS: Flat[] = [
  { id: 'depart', label: 'Aire des Tilleuls', x: -440, z: -1080, r: 48, blend: 60, y: 30 },
  { id: 'garage', label: 'Garage des Rives', x: -520, z: -230, r: 46, blend: 45, y: 27 },
  { id: 'pension', label: 'Pension du Lac', x: -420, z: -130, r: 22, blend: 26, y: 15 },
  { id: 'quai', label: 'Quai des Rives', x: -330, z: -230, r: 52, blend: 32, y: 2.2 },
  { id: 'motel', label: 'Motel du kilomètre 17', x: -420, z: 1500, r: 40, blend: 50, y: 34 },
  { id: 'poste', label: 'Poste électrique', x: -640, z: 230, r: 26, blend: 40, y: 104 },
  { id: 'belvedere', label: 'Belvédère', x: -670, z: 20, r: 20, blend: 34, y: 98 },
  { id: 'est', label: 'Embarcadère de l’Est', x: 350, z: -200, r: 46, blend: 34, y: 2.2 },
  { id: 'col', label: 'Col du Silence', x: 830, z: 1650, r: 26, blend: 60, y: 286 },
];
export const flat = (id: string) => FLATS.find((f) => f.id === id)!;

export interface RoadPlan { id: string; label: string; half: number; surface: 'asphalte' | 'gravier'; maxGrade: number;
  /** Ancres successives ; `t` marque un tronçon droit en tunnel jusqu'à l'ancre suivante. */
  via: { x: number; z: number; t?: boolean; straight?: boolean }[] }
export const ROAD_PLANS: RoadPlan[] = [
  { id: 'corniche', label: 'Route de la Corniche', half: 3.6, surface: 'asphalte', maxGrade: 0.085, via: [
    { x: -470, z: -1560 }, { x: -430, z: -1130, straight: true }, { x: -425, z: -1030 }, { x: -560, z: -300, straight: true }, { x: -556, z: -160 },
    { x: -470, z: 700 }, { x: -560, z: 780, t: true }, { x: -560, z: 1090 }, { x: -455, z: 1440, straight: true }, { x: -450, z: 1545 },
    { x: 60, z: 2080 }, { x: 800, z: 1690, straight: true }, { x: 850, z: 1610 }, { x: 420, z: -120, straight: true }, { x: 385, z: -200 } ] },
  { id: 'quai', label: 'Descente du Quai', half: 3.2, surface: 'asphalte', maxGrade: 0.12, via: [
    { x: -556, z: -160 }, { x: -470, z: -60 }, { x: -380, z: -190, straight: true }, { x: -355, z: -215 } ] },
  { id: 'poids-lourds', label: 'Contournement', half: 3.4, surface: 'asphalte', maxGrade: 0.09, via: [
    { x: -560, z: -300 }, { x: -440, z: -400 }, { x: -350, z: -255 } ] },
  { id: 'piste', label: 'Piste du Belvédère', half: 2.2, surface: 'gravier', maxGrade: 0.13, via: [
    { x: -556, z: -160 }, { x: -670, z: 5 }, { x: -650, z: 210 } ] },
  { id: 'poste', label: 'Route du Poste', half: 2.8, surface: 'asphalte', maxGrade: 0.095, via: [
    { x: -470, z: 700 }, { x: -635, z: 250 } ] },
];
/** Portique bas de la piste : hauteur libre 2,1 m. */
export const FERRY = { id: 'bac', nom: 'Bac des Rives', deckY: 2.2, /** niveau de l'eau sous la coque */ eau: 0, len: 26, wid: 9, west: { x: -266, z: -230 }, east: { x: 287, z: -200 }, speed: 7, dwell: 25,
  /** cap de la coque : son avant (x local) regarde (cos yaw, -sin yaw) */ yaw: 0, /** où attendent les demi-modules ; vide : au poste électrique */ reserve: [] as { x: number; y: number; z: number; yaw: number }[] };
export type FicheBac = typeof FERRY;
/** Point du pont, `u` le long de la coque et `v` en travers, le bac étant centré en (x, z). */
export function duBac(x: number, z: number, u: number, v: number, b: FicheBac = FERRY): [number, number] { const c = Math.cos(b.yaw), s = Math.sin(b.yaw); return [x + u * c + v * s, z - u * s + v * c]; }
/** Vrai si `p` se tient sur le pont du bac centré en (x, z). */
export function surLeBac(p: readonly number[], x: number, z: number, b: FicheBac = FERRY): boolean {
  const c = Math.cos(b.yaw), s = Math.sin(b.yaw), dx = p[0]! - x, dz = p[2]! - z;
  return Math.abs(dx * c - dz * s) < b.len / 2 && Math.abs(dx * s + dz * c) < b.wid / 2 && p[1]! > b.deckY - 0.8 && p[1]! < b.deckY + 3;
}
