/**
 * Ce qui revient et ce qui se range, hors trouvailles et décor. La lampe de l'aire et la banquette du motel reviennent pour les suivants.
 * Les biens oubliés dehors sont suivis par `departs.ts`.
 */
import { heureRetour, type ItemKey, type Vec3 } from '@roader/content';
import { lieu } from './lieux.ts';
import type { Partie } from './partie.ts';

const TEMOIN = 60;
interface Premier { cle: string; def: ItemKey; p: Vec3; yaw: number; color: string; ou: string }
/** Les deux premiers objets du voyage, à leur place d'origine. */
export function premiers(): Premier[] {
  const D = lieu('depart'), M = lieu('motel'), o: Premier[] = []; if (D) o.push({ cle: '#lampe', def: 'lampe', p: [D.x - 15.4, D.y + 0.77, D.z + 14], yaw: 0.4, color: '#2f5d50', ou: 'Aire des Tilleuls' }); if (M) o.push({ cle: '#banquette', def: 'banquette', p: [M.x + 16, M.y + 0.02, M.z + 1.4], yaw: -Math.PI / 2, color: '#c8601d', ou: 'Motel du kilomètre 17' }); return o;
}
export class Rangement {
  /** essais : horloge */ maintenant = () => Date.now();
  constructor(private p: Partie) {}
  /** Une fois par minute. */
  veiller(etale = false) {
    if (etale) this.p.departs.commencer(); else this.p.departs.veiller(); const P = this.p, e = P.etat; if (!e.recolteOuverte) return; const B = e.butin, t = this.maintenant(), l = [...P.sessions.values()].filter((s) => s.liaison).map((s) => ({ j: s.f.id, w: P.posMonde(s) })); const pres = (p: Vec3, r: number) => l.some((s) => Math.hypot(s.w[0] - p[0], s.w[2] - p[2]) < r); let sale = false;
    for (const q of premiers()) {
      if ([...e.objets.values()].some((i) => i.def === q.def && !i.owner && !i.butin && i.tag.origin === q.ou)) continue; const k = B.pris[q.cle]; if (!k || k.n % 2 === 0) { B.pris[q.cle] = { r: heureRetour(q.cle, k?.n ?? 0, t, 2, l.length, []), n: (k?.n ?? 0) + 1, t }; sale = true; continue; }
      if (k.r > t || pres(q.p, TEMOIN) || [...e.objets.values()].some((i) => i.loc.at === 'monde' && Math.hypot(i.loc.p[0] - q.p[0], i.loc.p[2] - q.p[2]) < 1)) continue; P.majObjet(e.creerObjet(q.def, null, { at: 'monde', p: q.p, yaw: q.yaw }, q.color, q.ou)); k.n++; sale = true;
    }
    if (sale) e.sale('monde', 'butin');
  }
}
