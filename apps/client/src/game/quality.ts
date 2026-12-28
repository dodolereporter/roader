/**
 * Qualité automatique. On baisse d'abord la résolution, puis le niveau : distances, densités, ombres lointaines, contours.
 * Les nuanceurs, eux, sont fixés au chargement : le niveau trouvé est donc retenu une semaine pour les chargements suivants.
 * Niveau choisi à la main : seule la résolution s'adapte. Si la baisser n'apporte rien, le processeur est en cause : on rend la netteté.
 * La résolution remonte quand tout va bien, de plus en plus prudemment ; jamais d'aller-retour sans fin.
 */
import type { Quality } from '../render/api.ts';
/** Netteté voulue : « nette » ne descend jamais sous la taille normale, « fluide » dessine toujours plus petit. */
export type Nettete = 'auto' | 'nette' | 'fluide';
const ORDER: Quality[] = ['bas', 'moyen', 'haut'], PAS = 0.2, DOUX = 1.4, MAX = 1.8;
export class AutoQuality {
  level: Quality; scale = 1; private t = 0; private n = 0; private bad = 0; private good = 0; private fell = false; private warm = 6; private top: number; private patience = 15; /** cadence avant la dernière baisse de résolution */ private avant = 0; private somme = 0; private vus = 0; /** secondes sans nouvel essai de baisse */ private vain = 0; private min = 1; private max = MAX;
  constructor(mobile: boolean, private target = mobile ? 30 : 58) { this.level = mobile ? 'bas' : 'haut'; this.top = mobile ? 1 : 2; }
  /** Repart du niveau trouvé la dernière fois. */
  reprendre(q: Quality | null) { const i = q ? ORDER.indexOf(q) : -1; if (i >= 0 && i <= this.top) { this.level = q!; this.fell = i < this.top; } }
  /** Applique la netteté voulue. Renvoie vrai si l'échelle change tout de suite. */
  nettete(n: Nettete): boolean { this.min = n === 'fluide' ? DOUX : 1; this.max = n === 'nette' ? 1 : MAX; const s = Math.min(this.max, Math.max(this.min, this.scale)); this.avant = this.vain = 0; return s !== this.scale && this.regler(s, 2); }
  private regler(s: number, repos: number) { this.scale = Math.round(Math.min(this.max, Math.max(this.min, s)) * 100) / 100; this.bad = this.good = 0; this.somme = this.vus = 0; this.warm = repos; return true; }
  /** Renvoie vrai quand le niveau ou l'échelle de rendu change. `fixe` : niveau choisi par le joueur, on n'y touche pas. */
  frame(dt: number, fixe = false): boolean {
    if (dt > 0.25) return false; if (this.warm > 0) { this.warm -= dt; return false; }
    this.t += dt; this.n++; if (this.t < 1) return false;
    const fps = this.n / this.t; this.t = this.n = 0; this.vain = Math.max(0, this.vain - 1);
    if (fps < this.target * 0.74) { this.bad++; this.good = 0; this.somme += fps; this.vus++; } else if (fps > this.target * 0.97) { this.good++; this.bad = Math.max(0, this.bad - 1); } else this.bad = Math.max(0, this.bad - 1);
    const i = ORDER.indexOf(this.level);
    if (this.bad >= 4) {
      const ici = this.somme / Math.max(1, this.vus), baisser = (repos: number) => { this.avant = ici; return this.regler(this.scale + PAS, repos); }, plusBas = !fixe && i > 0;
      if (!fixe) this.fell = true; this.patience = Math.min(240, this.patience * 2);
      const inutile = this.avant > 0 && ici < this.avant * 1.05; this.avant = 0;
      if (inutile) { this.vain = 90; if (plusBas) this.level = ORDER[i - 1]!; return this.regler(this.scale - PAS, plusBas ? 5 : 2); }
      if (!this.vain && this.scale < Math.min(DOUX, this.max) - 0.01) return baisser(2);
      if (plusBas) { this.level = ORDER[i - 1]!; return this.regler(this.scale, 5); }
      if (!this.vain && this.scale < this.max - 0.01) return baisser(2);
      this.bad = 0; this.somme = this.vus = 0;
    }
    if (this.good) this.avant = 0;
    if (this.good >= this.patience && this.scale > this.min + 0.01) return this.regler(this.scale - PAS, 2);
    if (!fixe && this.good >= 20 && !this.fell && i < this.top) { this.level = ORDER[i + 1]!; return this.regler(this.scale, 3); }
    return false;
  }
}
const CLE = 'roader.niveau', SEMAINE = 7 * 86400_000;
export const niveauTrouve = (): Quality | null => { try { const n = JSON.parse(localStorage.getItem(CLE) ?? 'null') as { q: Quality; t: number } | null; return n && Date.now() - n.t < SEMAINE ? n.q : null; } catch { return null; } };
export const retenirNiveau = (q: Quality) => { try { localStorage.setItem(CLE, JSON.stringify({ q, t: Date.now() })); } catch { /* navigation privée */ } };
