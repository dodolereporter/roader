/**
 * Qualité automatique. On baisse d'abord la résolution, puis le niveau : distances, densités, ombres lointaines, contours.
 * Les nuanceurs, eux, sont fixés au chargement : le niveau trouvé est donc retenu une semaine pour les chargements suivants.
 * La résolution remonte quand tout va bien, de plus en plus prudemment ; jamais d'aller-retour sans fin.
 */
import type { Quality } from '../render/api.ts';
const ORDER: Quality[] = ['bas', 'moyen', 'haut'], PAS = 0.2, DOUX = 1.4, MAX = 1.8;
export class AutoQuality {
  level: Quality; scale = 1; private t = 0; private n = 0; private bad = 0; private good = 0; private fell = false; private warm = 6; private top: number; private patience = 15;
  constructor(mobile: boolean, private target = mobile ? 30 : 58) { this.level = mobile ? 'bas' : 'haut'; this.top = mobile ? 1 : 2; }
  /** Repart du niveau trouvé la dernière fois. */
  reprendre(q: Quality | null) { const i = q ? ORDER.indexOf(q) : -1; if (i >= 0 && i <= this.top) { this.level = q!; this.fell = i < this.top; } }
  private regler(s: number, repos: number) { this.scale = Math.round(s * 100) / 100; this.bad = this.good = 0; this.warm = repos; return true; }
  /** Renvoie vrai quand le niveau ou l'échelle de rendu change. */
  frame(dt: number): boolean {
    if (dt > 0.25) return false; if (this.warm > 0) { this.warm -= dt; return false; }
    this.t += dt; this.n++; if (this.t < 1) return false;
    const fps = this.n / this.t; this.t = this.n = 0;
    if (fps < this.target * 0.74) { this.bad++; this.good = 0; } else if (fps > this.target * 0.97) { this.good++; this.bad = Math.max(0, this.bad - 1); } else this.bad = Math.max(0, this.bad - 1);
    const i = ORDER.indexOf(this.level);
    if (this.bad >= 4) {
      this.fell = true; this.patience = Math.min(240, this.patience * 2);
      if (this.scale < DOUX - 0.01) return this.regler(this.scale + PAS, 2);
      if (i > 0) { this.level = ORDER[i - 1]!; return this.regler(this.scale, 5); }
      if (this.scale < MAX - 0.01) return this.regler(this.scale + PAS, 2);
      this.bad = 0;
    }
    if (this.good >= this.patience && this.scale > 1.01) return this.regler(this.scale - PAS, 2);
    if (this.good >= 20 && !this.fell && i < this.top) { this.level = ORDER[i + 1]!; return this.regler(this.scale, 3); }
    return false;
  }
}
const CLE = 'roader.niveau', SEMAINE = 7 * 86400_000;
export const niveauTrouve = (): Quality | null => { try { const n = JSON.parse(localStorage.getItem(CLE) ?? 'null') as { q: Quality; t: number } | null; return n && Date.now() - n.t < SEMAINE ? n.q : null; } catch { return null; } };
export const retenirNiveau = (q: Quality) => { try { localStorage.setItem(CLE, JSON.stringify({ q, t: Date.now() })); } catch { /* navigation privée */ } };
