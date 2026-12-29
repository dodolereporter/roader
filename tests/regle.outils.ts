/** La règle des biens, écrite une seule fois : un objet durable a un seul propriétaire, une seule place, n'est jamais supprimé, et son propriétaire peut toujours le voir et le rappeler. */
import { casierDe, POCHES, rangeDe, type ItemEnt } from '@roader/content';
import { chezAutrui } from '../apps/server/src/prets.ts';
import type { Partie } from '../apps/server/src/partie.ts';

/** Ce qui manque à la règle, en clair ; vide : tout va bien. `durables` : les biens connus avant. */
export function fautes(p: Partie, durables: Iterable<string>): string[] {
  const e = p.etat, l: string[] = [], pris = new Map<string, string>(), place = (cle: string, i: ItemEnt) => { const q = pris.get(cle); if (q) l.push(`${i.def} ${i.id} et ${q} à la même place : ${cle}`); pris.set(cle, i.id); };
  for (const id of durables) if (!e.objets.has(id)) l.push(`${id} a disparu`);
  for (const [id, i] of e.objets) {
    if (id !== i.id) l.push(`${id} rangé sous un autre nom`); if (!i.owner || i.butin || i.fret) continue; const q = i.loc, dit = (t: string) => l.push(`${i.def} ${i.id} (${q.at}) : ${t}`); if (!e.joueurs.has(i.owner)) dit('sans propriétaire connu');
    if (q.at === 'main' || q.at === 'dos') place(`${q.at} ${q.player}`, i); else if (q.at === 'poche') { place(`poche ${q.player} ${q.rang}`, i); if (q.rang >= POCHES) dit('poche inconnue'); if (q.player !== i.owner) dit('dans la poche d’un autre'); }
    else if (q.at === 'consigne') { if (q.player !== i.owner) dit('au dépôt d’un autre'); } else if (q.at === 'module') { if (!e.modules.has(q.module)) dit('véhicule inconnu'); }
    else if (q.at === 'casier') { place(`casier ${q.module} ${q.casier} ${q.rang}`, i); const m = e.modules.get(q.module); if (!m || !casierDe(m.e.spec, q.casier)) dit('casier inconnu'); }
    else if (q.at === 'meuble') { place(`meuble ${q.meuble} ${q.rang}`, i); const m = e.objets.get(q.meuble), r = m && rangeDe(m.def); if (!m || !r) dit('meuble inconnu'); else if (q.rang >= r.places.length) dit('place inconnue'); else if (m.owner !== i.owner && !m.partage?.groupe) dit('dans le meuble d’un autre, qui n’est pas un dépôt de groupe'); else if (m.owner !== i.owner && m.loc.at === 'consigne') dit('au dépôt d’un autre, dans son meuble'); }
    if (i.emprunt && i.emprunt.q === i.owner) dit('prêté à soi-même'); if (q.at === 'main' && q.player !== i.owner && !i.emprunt) dit('dans les mains d’un autre, sans prêt noté');
    if (chezAutrui(p, i) && !p.visible(i, i.owner)) dit('invisible à son propriétaire');
  }
  return l;
}
