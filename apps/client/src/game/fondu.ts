/** Changement de place décidé par le serveur : l'image passe par le noir, puis revient en une demi-seconde. Rien à voir avec un pas ou un cahot. */
let toile: HTMLDivElement | null = null;
export function fondu(ms = 520) {
  if (!toile) { toile = document.createElement('div'); toile.setAttribute('aria-hidden', 'true'); toile.style.cssText = 'position:fixed;inset:0;background:#050403;opacity:0;pointer-events:none;z-index:5'; document.body.append(toile); }
  toile.getAnimations().forEach((a) => a.cancel()); toile.animate([{ opacity: 1 }, { opacity: 1, offset: 0.22 }, { opacity: 0 }], { duration: ms, easing: 'ease-out' });
}
/** Plus loin que ce qu'un véhicule lancé parcourt entre deux états, même en retard. */
export const saute = (a: readonly number[], b: readonly number[], ms: number) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!) > 6 + Math.max(0, ms) * 0.06;
