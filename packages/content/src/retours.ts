/**
 * Quand une place vidée se regarnit : trouvailles, décor emporté et gisements suivent la même règle.
 * Aucune horloge ni état ici : chaque service donne ce qu'il sait et garde ses propres conditions (personne tout près, place libre).
 * Il n'y a jamais de grand retour général : chaque place a son heure, tirée de sa clé.
 */
export const H_MS = 3_600_000;
/** Écart autour de la durée de base, part minimale de cette durée quand il y a du monde, et avant laquelle le plancher ne rend rien. */
export const ETALE = 0.35, RACCOURCI = 0.4, REPOS = 0.3;
/** Au plus tôt, deux retours d'un même secteur se suivent d'autant. */
export const ECART_MS = 4 * 60_000;
export interface Vide { id: string; /** quand la place a été vidée, quand elle revient d'elle-même */ depuis: number; r: number }

/** Tirage régulier de 0 à 1, stable pour une clé et un cycle. */
export function tirageRetour(id: string, cycle: number): number {
  let h = 2166136261 ^ Math.imul(cycle + 1, 0x9e3779b1); for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Heures avant le retour. `presents` : joueurs différents passés par le secteur ces dernières 24 heures, au-delà du premier ils raccourcissent l'attente. */
export function delaiRetour(id: string, cycle: number, heures: number, presents = 1): number {
  const vite = Math.max(RACCOURCI, 1 / (1 + 0.12 * Math.max(0, presents - 1))); return Math.max(RACCOURCI * heures, heures * vite * (1 + ETALE * (2 * tirageRetour(id, cycle) - 1)));
}
/** Heure de retour, décalée s'il le faut pour ne pas tomber avec une voisine. */
export function heureRetour(id: string, cycle: number, t: number, heures: number, presents: number, voisines: readonly number[]): number {
  let r = t + delaiRetour(id, cycle, heures, presents) * H_MS; const l = [...voisines].sort((a, b) => a - b); for (const v of l) if (Math.abs(v - r) < ECART_MS) r = v + ECART_MS; return Math.round(r);
}
/**
 * Le plancher : ce qu'il faut rendre tout de suite pour que le secteur garde au moins `plancher` (0 à 1) de ses places garnies.
 * Le plus ancien d'abord, et jamais une place vidée il y a moins de `REPOS` fois sa durée : on ne vide pas un secteur en boucle.
 */
export function aRendre(vides: readonly Vide[], total: number, plancher: number, t: number): string[] {
  const l = vides.filter((v) => v.r > t).sort((a, b) => a.depuis - b.depuis || (a.id < b.id ? -1 : 1)), faut = Math.ceil(total * plancher) - (total - l.length); if (faut <= 0) return [];
  return l.filter((v) => t - v.depuis >= REPOS * (v.r - v.depuis)).slice(0, faut).map((v) => v.id);
}
/** Après un arrêt du serveur : un retour tombé pendant l'arrêt est redonné dans l'heure et demie, chacun à son moment, au lieu de revenir avec tous les autres. */
export const apresArret = (id: string, cycle: number, r: number, arret: number, t: number) => (r > arret && r <= t ? Math.round(t + tirageRetour(id + '|arret', cycle) * Math.min(1.5 * H_MS, t - arret)) : r);
/** Part toujours garnie d'un secteur : plus haute là où l'on passe le plus. */
export const plancherDe = (lieu: string, loin: number) => (loin < 0.05 || /garage|motel|bourg|^rue:|^salle:/.test(lieu) ? 0.6 : 0.4);
/** Joueurs différents passés dans un secteur ces dernières 24 heures. */
export const presentsDe = (l: readonly { j?: string | undefined; t?: number | undefined }[], t: number) => new Set(l.filter((v) => v.j && t - (v.t ?? 0) < 24 * H_MS).map((v) => v.j)).size;
