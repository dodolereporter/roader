/** Aide au volant, facultative (réglage `assist`) : elle ne retouche que les commandes de ce joueur, jamais la physique ni la conduite des autres. */
const borne = (x: number, m: number) => Math.max(-m, Math.min(m, x));
/** Sans l'aide, la touche tourne le volant presque aussi vite à toute allure. */
export const cadenceVolant = (vitesse: number) => 1.9 / (1 + Math.abs(vitesse) * 0.035);
/** Avec l'aide, commande tenue depuis `tenu` secondes : sur la route le volant part doucement puis accélère. Un appui court corrige, un appui long braque à fond ; au pas, il est vif tout de suite. */
export const cadenceAidee = (vitesse: number, tenu: number, dose = false) => { const lent = Math.max(0, Math.min(1, (8 - Math.abs(vitesse)) / 5)); return (dose ? 0.36 : 0.18) + 1.7 * lent + 3.4 * tenu / (1 + Math.abs(vitesse) * 0.025); };
/** Part du volant utile à cette vitesse : au-delà, les pneus glissent et le nez part tout droit. À fond en manœuvre ; sur la route, tenir plus d'une demi-seconde rouvre peu à peu tout le braquage, pour l'urgence. */
export const butee = (vitesse: number, tenu: number) => { const v2 = vitesse * vitesse, g = v2 * 0.23 / (1 + v2 / 105); return Math.min(1, 5.5 / Math.max(0.1, g) + Math.max(0, tenu - 0.5) * 0.9); };
/** Retour au centre, touche lâchée ou opposée. */ export const RETOUR = 6;
/** Doigt ou manche : autour du centre, le geste pèse moins quand on roule ; à fond, il braque toujours à fond. */
export const doser = (an: number, vitesse: number) => { const k = 0.6 * Math.min(1, Math.abs(vitesse) / 11); return an * (1 - k) + an ** 3 * k; };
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
