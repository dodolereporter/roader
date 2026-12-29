/** Prêts : ce qu'on met au dépôt de groupe reste à soi. On sait qui l'a, on le fait revenir, et il rentre seul quand l'emprunteur ne revient pas. */
import { itemDef, placeLibre, PLAFOND_DECOR, rangeDe, vehiculeDe, type ItemEnt, type ItemLoc } from '@roader/content';
import { descendre, incessible, nomDe, passage, seSert } from './objets.ts';
import type { Partie, Session } from './partie.ts';
import { refuser } from './valide.ts';

const nomObjet = (i: ItemEnt) => i.nom ?? itemDef(i.def).label;
/** Cette place met-elle fin au prêt ? Chez son propriétaire, dans ses mains, ou de retour dans un meuble. Reposé dehors par un ami qui aidait, aussi. */
function finDuPret(p: Partie, i: ItemEnt, l: ItemLoc): boolean {
  switch (l.at) { case 'main': case 'poche': case 'dos': return l.player === i.owner; case 'module': return !i.emprunt!.m || p.etat.modules.get(l.module)?.e.owner === i.owner; case 'monde': return !i.emprunt!.m && !p.partage.cache(i.owner!, i.emprunt!.q, l.p); default: return true; }
}
/** Mon bien, posé au loin par quelqu'un qui se cache : on dit qui l'a, pas où. */
export function poseCache(p: Partie, i: ItemEnt): string | null { return i.loc.at === 'monde' && i.owner && i.emprunt && p.partage.cache(i.owner, i.emprunt.q, i.loc.p) ? i.emprunt.q : null; }
/** À chaque changement de place : dès qu'un bien passe dans les mains d'un autre, on sait à qui, et d'où il vient. */
export function noterPret(p: Partie, i: ItemEnt, l: ItemLoc) {
  if (i.emprunt && finDuPret(p, i, l)) delete i.emprunt; if (l.at !== 'main' || !i.owner || i.owner === l.player || i.fret || i.butin || i.emprunt?.q === l.player) return;
  const { m, de } = i.emprunt ?? {}, d = de ?? (i.loc.at === 'main' || i.loc.at === 'installe' ? undefined : i.loc); i.emprunt = { q: l.player, t: Date.now(), ...(m ? { m } : d && { de: d }) };
}
/** Hors de chez soi : prêté, ou dans les mains, le véhicule ou le meuble d'un autre. Son propriétaire le voit toujours et peut le rappeler. */
export function chezAutrui(p: Partie, i: ItemEnt): boolean {
  if (!i.owner || i.fret || i.butin || i.loc.at === 'installe') return false; if (i.emprunt) return true; if (i.loc.at === 'meuble' && p.etat.objets.get(i.loc.meuble)?.owner !== i.owner) return true;
  const l = p.etat.porteur(i).loc, v = vehiculeDe(l); return v ? p.etat.modules.get(v)?.e.owner !== i.owner : (l.at === 'main' || l.at === 'poche' || l.at === 'dos') && l.player !== i.owner;
}
/** Au dépôt de son propriétaire : la seule place qui ne manque jamais. */
function auDepot(p: Partie, i: ItemEnt) {
  if (i.loc.at === 'main') { const s = p.sessions.get(i.loc.player); if (s) s.origine = null; } i.state.open = false; i.state.on = false; descendre(p, i); p.deplacer(i, { at: 'consigne', player: i.owner! });
}
/** L'emprunteur ne revient pas : retour d'où l'objet vient, sinon au dépôt de son propriétaire. */
function rendrePret(p: Partie, i: ItemEnt) {
  const { q, m: d, de } = i.emprunt!, m = d && p.etat.objets.get(d), r = m && m.partage && p.etat.porteur(m).loc.at !== 'consigne' && (m.owner === i.owner || m.partage.groupe && seSert(p, i.owner!, m)) ? placeLibre(m, i, p.etat.objetsDe(m.id)) : null;
  if (i.loc.at === 'main') { const s = p.sessions.get(i.loc.player); if (s) s.origine = null; } i.state.open = false; i.state.on = false; descendre(p, i);
  if (m && r && 'rang' in r) { p.deplacer(i, { at: 'meuble', meuble: m.id, rang: r.rang }); passage(p, m, q, i, 1); } else { const v = de && vehiculeDe(de); p.rendre(i, v && p.etat.modules.get(v)?.e.owner !== i.owner ? null : de ?? null); } // le véhicule d'origine n'est pas, ou plus, à lui : au dépôt
  const f = p.etat.joueurs.get(i.owner!); if (f) p.departs.rendu(f, q, i);
}
export function rendrePrets(p: Partie, parti: (joueur: string) => boolean) { for (const i of [...p.etat.objets.values()]) if (i.emprunt && parti(i.emprunt.q)) rendrePret(p, i); }
/** Une coupure ne fait pas tomber l'outil des mains : l'emprunteur a ce temps pour revenir et tout retrouver en place. */
export const GRACE_PRET = 300_000;
/** Après un arrêt du serveur, le temps compte depuis sa réouverture. */
export function veillerPrets(p: Partie) { rendrePrets(p, (j) => !p.present(j) && p.t - (p.absents.get(j) ?? p.ouvert) > GRACE_PRET); }
/** Un meuble rentre au dépôt ou se referme : les objets des autres retournent chacun chez soi. */
export function rendreAuxAutres(p: Partie, m: ItemEnt) {
  if (!rangeDe(m.def)) return; for (const i of [...p.etat.objetsDe(m.id)]) if (i.owner && i.owner !== m.owner && !i.butin) { auDepot(p, i); const f = p.etat.joueurs.get(i.owner); if (f) p.departs.rendu(f, m.owner ?? '', i); }
}
/** Son propriétaire le fait revenir, où qu'il soit et même si l'emprunteur ou le propriétaire du meuble est absent. */
export function rappeler(p: Partie, s: Session, i: ItemEnt): string {
  const f = s.f; if (i.owner !== f.id) refuser(`C’est à ${nomDe(p, i.owner)}`); if (!chezAutrui(p, i)) refuser('Il n’est prêté à personne'); const m = i.loc.at === 'meuble' ? p.etat.objets.get(i.loc.meuble) : null, q = i.emprunt?.q;
  if (m?.partage) passage(p, m, f.id, i, -1); auDepot(p, i); if (q) p.info(q, `${f.name} a fait revenir : ${nomObjet(i).toLowerCase()}`); return `${nomObjet(i)} : de retour à votre dépôt`;
}
/** Don au groupe, à part et voulu : l'objet passe au propriétaire du meuble et reste au service de tous. */
export function donner(p: Partie, s: Session, i: ItemEnt, m: ItemEnt): string {
  const f = s.f; if (i.owner !== f.id) refuser(`C’est à ${nomDe(p, i.owner)}`); if (i.loc.at !== 'meuble' || i.loc.meuble !== m.id || !m.partage?.groupe) refuser('Mettez-le d’abord dans un dépôt de groupe'); if (!m.owner || m.owner === f.id) refuser('Ce dépôt est déjà à vous'); if (incessible(i)) refuser(`${nomObjet(i)} ne se donne pas`);
  if (i.ramasse) { let n = 0; for (const q of p.etat.objets.values()) if (q.ramasse && q.owner === m.owner) n++; if (n >= PLAFOND_DECOR) refuser(`${nomDe(p, m.owner)} a déjà trop d’objets pris dans le décor`); }
  p.etat.mouvement({ genre: 'groupe', joueur: f.id, bien: i.id, de: f.id, vers: m.owner! }); i.owner = m.owner; delete i.prete; p.majObjet(i); return `${nomObjet(i)} : donné au groupe`;
}
