/** File d'envoi à la carte graphique : jamais plus d'un mégaoctet ni de quatre millisecondes par image, dans l'ordre des demandes. */
import { debit } from '../debit.ts';
export const PAR_IMAGE = 5.5e5;
type Etape = { o: number; f: () => void; vif?: (() => boolean) | undefined };
/** Ce que reçoit un bâtiment pour envoyer ses tampons : la file, à son rang. */
export type Voie = Pick<Envois, 'ajouter' | 'compter'>;
export class Envois {
  /** par rang : 0 ce que l'œil a sous le nez, 1 l'ordinaire, 2 le lointain. Dans un même rang, l'ordre des demandes. */
  private files: [Etape[], Etape[], Etape[]] = [[], [], []]; private deja = 0; /** images de suite où rien n'est parti */ private jeune = 0; /** plus gros envoi vu en une image, et total */ pire = 0; total = 0;
  get vide() { return this.files.every((f) => f.length === 0); }
  /** `o` : octets que `f` enverra ; une étape de calcul seule compte zéro. `vif` faux : l'objet a été retiré entre-temps, l'étape est sautée sans rien coûter. */
  ajouter(o: number, f: () => void, rang: 0 | 1 | 2 = 1, vif?: () => boolean) { this.files[rang].push({ o, f, vif }); }
  /** Même file, à un rang choisi une fois pour toutes. */
  voie(rang: 0 | 1 | 2): Voie { return { ajouter: (o, f, _r, vif) => this.ajouter(o, f, rang, vif), compter: (o) => this.compter(o) }; }
  /** Envoi fait sur-le-champ (échange de niveau) : il est retiré de la part de l'image. */
  compter(o: number) { this.deja += o; }
  vider() {
    let b = this.deja + debit.octets, n = 0, plein = false; this.deja = 0; const t = performance.now();
    for (const file of this.files) {
      let k = 0;
      while (k < file.length && !plein) {
        const e = file[k]!; if (e.vif && !e.vif()) { k++; continue; }
        if (b > 0 && b + e.o > PAR_IMAGE * debit.k && !(n === 0 && this.jeune >= 3)) { plein = true; break; } /* le relief ne doit pas affamer le bâti en vol rapide */
        k++; n++; b += e.o; e.f(); if (performance.now() - t > 4 * debit.k) plein = true;
      }
      if (k) file.splice(0, k); if (plein) break;
    }
    this.jeune = n || this.vide ? 0 : this.jeune + 1; b += this.deja; this.deja = 0; debit.octets = b; /* la flore, servie ensuite, en tient compte */ this.total += b; if (b > this.pire) this.pire = b;
  }
}
