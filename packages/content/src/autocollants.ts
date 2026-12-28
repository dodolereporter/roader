/** Motifs posés à la main sur la carrosserie, n'importe où et à n'importe quelle taille. */
export const AUTOCOLLANTS = { soleil: 'Soleil', montagne: 'Montagne', sapin: 'Sapin', vague: 'Vague', etoile: 'Étoile', eclair: 'Éclair', fleche: 'Flèche', coeur: 'Cœur', fleur: 'Fleur', boussole: 'Boussole', roue: 'Engrenage', feu: 'Feu de camp', lune: 'Lune', damier: 'Damier', patte: 'Patte', trefle: 'Trèfle' } as const;
export type MotifAutocollant = keyof typeof AUTOCOLLANTS;
export type Flanc = 'gauche' | 'droite' | 'avant' | 'arriere';
/** `at` : le long du flanc ; `y` : hauteur du centre ; `s` : taille, en mètres ; `r` : angle, en degrés. */
export interface Autocollant { motif: MotifAutocollant; cote: Flanc; at: number; y: number; s: number; r: number; color: string; color2: string }
export const MAX_AUTOCOLLANTS = 16, TAILLE_AUTOCOLLANT = [0.08, 1.4] as const;
const hex = /^#[0-9a-f]{6}$/i, FLANCS: Flanc[] = ['gauche', 'droite', 'avant', 'arriere'];
export function verifierAutocollants(l: unknown): string | null {
  if (l === undefined) return null; if (!Array.isArray(l) || l.length > MAX_AUTOCOLLANTS) return `Pas plus de ${MAX_AUTOCOLLANTS} autocollants`;
  for (const a of l as Autocollant[]) if (!a || !Object.hasOwn(AUTOCOLLANTS, a.motif) || !FLANCS.includes(a.cote) || ![a.at, a.y, a.s, a.r].every(Number.isFinite) || Math.abs(a.at) > 5 || a.y < 0 || a.y > 4 || a.s < TAILLE_AUTOCOLLANT[0] || a.s > TAILLE_AUTOCOLLANT[1] || Math.abs(a.r) > 360 || !hex.test(a.color) || !hex.test(a.color2)) return 'Autocollant invalide';
  return null;
}
