/** Aide au volant, facultative (réglage `assist`) : elle ne retouche que les commandes de ce joueur, jamais la physique ni la conduite des autres. */
const borne = (x: number, m: number) => Math.max(-m, Math.min(m, x));
/** Vitesse à laquelle la touche tourne le volant : vif au pas pour manœuvrer, plus posé sur la route, où un appui court ne doit pas jeter dans le bas-côté. */
export const cadenceVolant = (vitesse: number, aide: boolean) => 1.9 / (1 + Math.abs(vitesse) * (aide ? 0.09 : 0.035));
/** angle où l'on n'aide plus à plier davantage ; le portefeuille est à 0,95 */ const PLI = 0.6;
/**
 * Marche arrière avec une remorque. `pli` : cap de la remorque moins celui du véhicule, en radians.
 * Volant lâché, on garde la remorque dans l'axe. Touche tenue, on laisse faire jusqu'à bien plier, puis on tient l'angle au lieu de la mettre en portefeuille.
 */
export function aiderRecul(volant: number, touche: boolean, vitesse: number, gaz: number, pli: number | null): number {
  if (pli === null || !(gaz < 0 || vitesse < -0.3) || vitesse > 0.5) return volant;
  const droit = borne(-pli * 2.6, 1); if (!touche) return droit; const d = Math.abs(pli) - PLI + 0.2; if (d <= 0 || volant * pli < 0) return volant;
  const k = Math.min(1, d / 0.2); return volant + (droit - volant) * k;
}
/** Avec une remorque, on recule au pas : plus vite, aucun coup de volant ne rattrape le pli. Plus elle plie, plus on ralentit. Rend les gaz et le frein à donner. */
export function gazRecul(gaz: number, vitesse: number, pli: number | null): { throttle: number; brake: number } {
  if (pli === null || gaz >= 0 || vitesse > 0.3) return { throttle: gaz, brake: 0 };
  const trop = -vitesse - (2.6 - 1.2 * Math.min(1, Math.abs(pli) / PLI)); return { throttle: gaz * /* jamais nuls : les feux de recul restent allumés */ Math.max(0.06, Math.min(1, -trop / 0.5)), brake: Math.max(0, Math.min(0.5, (trop - 0.3) * 0.6)) };
}
