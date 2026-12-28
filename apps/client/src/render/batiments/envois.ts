/** File d'envoi à la carte graphique : jamais plus d'un mégaoctet ni de quatre millisecondes par image, dans l'ordre des demandes. */
import { debit } from '../debit.ts';
export const PAR_IMAGE = 5.5e5;
export class Envois {
  private file: { o: number; f: () => void }[] = []; private deja = 0; /** images de suite où rien n'est parti */ private jeune = 0; /** plus gros envoi vu en une image, et total */ pire = 0; total = 0;
  get vide() { return this.file.length === 0; }
  /** `o` : octets que `f` enverra ; une étape de calcul seule compte zéro. */
  ajouter(o: number, f: () => void) { this.file.push({ o, f }); }
  /** Envoi fait sur-le-champ (échange de niveau) : il est retiré de la part de l'image. */
  compter(o: number) { this.deja += o; }
  vider() {
    let b = this.deja + debit.octets, n = 0; this.deja = 0; const t = performance.now();
    while (n < this.file.length) { const e = this.file[n]!; if (b > 0 && b + e.o > PAR_IMAGE * debit.k && !(n === 0 && this.jeune >= 3)) break; /* le relief ne doit pas affamer le bâti en vol rapide */ n++; b += e.o; e.f(); if (performance.now() - t > 4 * debit.k) break; }
    this.jeune = n || !this.file.length ? 0 : this.jeune + 1; if (n) this.file.splice(0, n); b += this.deja; this.deja = 0; debit.octets = b; /* la flore, servie ensuite, en tient compte */ this.total += b; if (b > this.pire) this.pire = b;
  }
}
