/**
 * Premier message d'accueil du serveur, partagé par tous ceux qui l'attendent au chargement.
 * Chacun guettait avant la même case, et le premier servi la vidait : sur une machine lente, le décor attendait alors pour toujours à 30 %.
 */
export function premierAccueil<T>(joint: Promise<unknown>, lire: () => T | null, pas = 15): Promise<T> {
  const p = joint.then(async () => { for (;;) { const v = lire(); if (v !== null) return v; await new Promise((r) => setTimeout(r, pas)); } });
  p.catch(() => {}); // l'échec de connexion est rendu à ceux qui attendent, jamais perdu dans la console
  return p;
}

/** Écran arrêté : le décor qui avance encore derrière ne doit recouvrir ni l'erreur, ni « Reprendre ici ». */
export const arrete = (statut: string) => statut === 'erreur' || statut === 'ailleurs';

/** Le parcours d'arrivée attend derrière l'écran de chargement (même clé que ui/accueil.ts). */
export const premiereFois = () => { try { return localStorage.getItem('roader.accueil') !== 'fini'; } catch { return false; } };
