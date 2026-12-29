/**
 * Table unique des sources de lumière : bâtiments, routes, véhicules et objets y prennent leurs valeurs.
 * Flux en lumens et température en kelvins, comme sur l'emballage d'une vraie lampe ; le rendu en déduit couleur, éclat et décroissance.
 */
export interface Source {
  /** flux, en lumens */ lm: number;
  /** température de couleur, en kelvins */ k: number;
  /** teinte imposée (verre coloré, sodium, écran), linéaire ; remplace la température */ teinte?: readonly [number, number, number];
  forme: 'point' | 'ligne' | 'surface' | 'faisceau';
  /** demi-longueur d'une ligne ou d'une surface, en mètres */ demi?: number;
  /** demi-angle d'un faisceau, en degrés */ angle?: number;
  /** part de lumière envoyée au-dessus de la lampe : 1 ampoule nue, 0 réflecteur fermé */ haut: number;
  /** distance où l'éclairage devient nul, en mètres */ portee: number;
  /** ampleur du halo dans l'air clair, 0 à 1 ; pluie et brume l'augmentent */ halo: number;
}
export const SOURCES = {
  tube: { lm: 5000, k: 5200, forme: 'ligne', demi: 0.6, haut: 0.12, portee: 16, halo: 0.25 },
  tube_marquise: { lm: 6500, k: 5200, forme: 'surface', demi: 1.2, haut: 0, portee: 18, halo: 0.25 },
  ampoule: { lm: 800, k: 2700, forme: 'point', haut: 1, portee: 9, halo: 0.3 },
  abat_jour: { lm: 450, k: 2700, forme: 'point', haut: 0.45, portee: 6, halo: 0.15 },
  applique: { lm: 900, k: 3000, forme: 'point', haut: 0.05, portee: 11, halo: 0.3 },
  lanterne: { lm: 600, k: 2600, forme: 'point', haut: 0.35, portee: 9, halo: 0.3 },
  projecteur: { lm: 12000, k: 4000, forme: 'point', haut: 0, portee: 28, halo: 0.45 },
  enseigne: { lm: 2600, k: 4500, forme: 'surface', demi: 1.2, haut: 0.4, portee: 7, halo: 0.2 },
  phare_croisement: { lm: 1500, k: 3200, forme: 'faisceau', angle: 32, haut: 0, portee: 65, halo: 0.6 },
  phare_route: { lm: 3000, k: 3200, forme: 'faisceau', angle: 16, haut: 0.5, portee: 160, halo: 0.8 },
  feu: { lm: 60, k: 2400, teinte: [1, 0.03, 0.015], forme: 'point', haut: 0.5, portee: 5, halo: 0.25 },
  plafonnier: { lm: 350, k: 3000, forme: 'surface', demi: 0.12, haut: 0.05, portee: 5, halo: 0.1 },
  guirlande: { lm: 150, k: 2300, forme: 'ligne', demi: 1, haut: 1, portee: 4, halo: 0.2 },
  lampadaire_sodium: { lm: 7000, k: 2000, teinte: [1, 0.5, 0.14], forme: 'point', haut: 0, portee: 28, halo: 0.45 },
  lampadaire_led: { lm: 5500, k: 4000, forme: 'point', haut: 0, portee: 28, halo: 0.35 },
  bougie: { lm: 13, k: 1900, forme: 'point', haut: 1, portee: 3, halo: 0.2 },
  braise: { lm: 60, k: 1500, forme: 'point', haut: 0.8, portee: 4, halo: 0.1 },
  ecran: { lm: 120, k: 7000, forme: 'surface', demi: 0.2, haut: 0.5, portee: 3, halo: 0.05 },
} as const satisfies Record<string, Source>;
export type NomSource = keyof typeof SOURCES;
export const source = (n: NomSource): Source => SOURCES[n];

/** Teinte linéaire d'un corps chauffé (approximation de Tanner Helland, 1 000 à 40 000 K), à luminance 1. L'œil s'accoutume à l'éclairage du soir : on n'en garde qu'un peu moins de la moitié. */
export function teinteDe(s: Source): [number, number, number] {
  let c: [number, number, number];
  if (s.teinte) c = [...s.teinte];
  else {
    const t = s.k / 100, b = (v: number) => (Math.min(255, Math.max(0, v)) / 255) ** 2.2;
    c = t <= 66 ? [1, b(99.4708 * Math.log(t) - 161.1196), t <= 19 ? 0 : b(138.5177 * Math.log(t - 10) - 305.0448)] : [b(329.6987 * (t - 60) ** -0.1332), b(288.1222 * (t - 60) ** -0.0755), 1];
    c = c.map((v) => v ** 0.45) as [number, number, number];
  }
  const l = c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722; return [c[0] / l, c[1] / l, c[2] / l];
}
/** Unités du rendu : la pupille ne suit pas mille fois plus de lumière, le flux est donc comprimé, une ampoule de 800 lm servant de repère. */
const REPERE = 800, ECLAT = 1.5, PUPILLE = 0.65;
/** Éclat d'une source dans l'unité du décor : éclairement à un mètre, face à la lampe. */
export const eclatDe = (lm: number) => ECLAT * (lm / REPERE) ** PUPILLE;
/** Couleur et éclat ensemble, prêts pour une lampe du décor ; `n` = nombre de lampes réunies en une. */
export function lumiere(nom: NomSource, n = 1): [number, number, number] { const s = SOURCES[nom], e = eclatDe(s.lm * n); return teinteDe(s).map((v) => v * e) as [number, number, number]; }
/** Lumière rendue par les parois d'une salle fermée, partout la même : flux × réflexion / (surface × (1 − réflexion)), rapportée à l'éclat de la lampe. */
export function rebond(w: number, d: number, h: number, reflexion = 0.45) { const a = 2 * (w * d + (w + d) * h); return (4 * Math.PI * reflexion) / (a * (1 - reflexion)); }
