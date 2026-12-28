/** Règles des objets : qui peut les manier, où ils peuvent aller, ce qu'ils portent. */
import { aPorte, solDe, estFixe, fitsThrough, itemDef, itemSize, layoutOf, placeLibre, planDe, surPlanche, type ItemEnt, type ModuleSpec, type Vec3 } from '@roader/content';
import { genePassage } from '@roader/world';
import { checkPlace, glisser, placeABord, placeVehicule, poserDehors, RAPIER, toWorld, yawQuat } from '@roader/physics';
import { chevauche, type Emprise } from './lieux.ts';
import type { Partie, Session } from './partie.ts';
import { refuser } from './valide.ts';

const auSol = (i: ItemEnt, p: Vec3, yaw: number): Emprise => { const s = itemSize(i); return { x: p[0], z: p[2], hx: s[0] / 2 - 0.02, hz: s[2] / 2 - 0.02, yaw }; };
/** Objets posés, directement ou non, sur celui-ci. */
export function portes(p: Partie, i: ItemEnt): ItemEnt[] {
  if (i.loc.at === 'module') { const l = p.etat.objetsDe(i.loc.module), out: ItemEnt[] = [], file = [i.id]; while (file.length) { const k = file.pop()!; for (const q of l) if (q.loc.at === 'module' && q.loc.on === k && !out.includes(q)) { out.push(q); file.push(q.id); } } return out; }
  if (i.loc.at !== 'monde' || !itemDef(i.def).surface) return []; const de = i.loc, haut = de.p[1] + planDe(i), e = auSol(i, de.p, de.yaw), out: ItemEnt[] = [];
  for (const q of p.etat.objets.values()) if (q !== i && q.loc.at === 'monde' && Math.abs(q.loc.p[1] - haut) < 0.08 && chevauche(e, { x: q.loc.p[0], z: q.loc.p[2], hx: 0.01, hz: 0.01, yaw: 0 })) out.push(q);
  return out;
}
/** Avant de retirer ou de replier un support : ce qu'il porte descend d'autant, sans jamais flotter ni disparaître. */
export function descendre(p: Partie, i: ItemEnt, hauteur = 0) {
  // une tablette murale rend ce qu'elle porte au plancher, pas au vide
  const avant = !hauteur && i.loc.at === 'module' && !i.loc.on ? i.loc.p[1] + planDe(i) - solDe(layoutOf(p.etat.modules.get(i.loc.module)!.e.spec)) : planDe(i);
  for (const q of portes(p, i)) {
    if (q.loc.at === 'module' && i.loc.at === 'module') { const direct = q.loc.on === i.id; p.deplacer(q, { ...q.loc, p: [q.loc.p[0], q.loc.p[1] - avant + hauteur, q.loc.p[2]], on: direct && !hauteur ? i.loc.on : q.loc.on }); }
    else if (q.loc.at === 'monde') p.deplacer(q, { ...q.loc, p: [q.loc.p[0], q.loc.p[1] - avant + hauteur, q.loc.p[2]] });
  }
}
export const nomDe = (p: Partie, id: string | null) => id ? p.etat.joueurs.get(id)?.name ?? 'quelqu’un' : 'personne';
/** Manier n'est pas posséder : les amis peuvent déplacer un meuble, jamais l'emporter. */
export function maniable(p: Partie, joueur: string, i: ItemEnt): boolean {
  if (i.fret) return p.travaux.peutPorter(joueur, i);
  if (!i.owner || i.owner === joueur || p.etat.joueurs.get(i.owner)?.friends.includes(joueur)) return true;
  const l = p.etat.porteur(i).loc, m = l.at === 'module' ? p.etat.modules.get(l.module) : null; return !!m && m.e.owner === i.owner && m.e.access === 'tous' && p.droit(joueur, m);
}
/** Décor scellé : il ne bouge plus du sol. Un exemplaire déjà acquis avant cette règle peut encore quitter les mains, le dépôt ou un véhicule, pour être posé dehors. */
export function descelle(i: ItemEnt) { if (estFixe(i.def) && i.loc.at === 'monde') refuser(`${itemDef(i.def).label} : scellé au sol, il reste ici`); }
export function aPortee(p: Partie, s: Session, i: ItemEnt, reach: number) {
  const q = p.posObjet(i); if (!q) return false; const w = p.posMonde(s); return Math.hypot(q[0] - w[0], q[2] - w[2]) <= reach && Math.abs(q[1] - w[1]) < 3;
}
/** L'objet entre ou sort par la porte, une baie assez grande, ou librement sur un plateau. */
export function passe(i: ItemEnt, spec: ModuleSpec): boolean {
  const d = layoutOf(spec).door, s = itemSize(i); return !d || d.side === 'arriere' && !aPorte(spec) || fitsThrough(s, d.w, d.h) || spec.openings.some((o) => fitsThrough(s, o.w, o.h));
}

/** Range un objet tenu ou à portée dans un meuble. Le contenu appartient toujours au propriétaire du meuble : rien ne change de mains ainsi. */
export function ranger(p: Partie, s: Session, i: ItemEnt, m: ItemEnt) {
  if (i.fret) refuser('La charge confiée ne se range pas dans un meuble'); if (!i.owner || !m.owner) refuser('Prenez-le d’abord'); if (i.owner !== m.owner) refuser(`Ce meuble est à ${nomDe(p, m.owner)}, l’objet à ${nomDe(p, i.owner)}`);
  if (i.loc.at === 'meuble' && i.loc.meuble === m.id) return; const r = placeLibre(m, i, p.etat.objetsDe(m.id)); if ('non' in r) return refuser(r.non);
  i.state.open = false; i.state.on = false; descendre(p, i); if (i.loc.at === 'main') s.origine = null; p.deplacer(i, { at: 'meuble', meuble: m.id, rang: r.rang });
}

/** Du bras au véhicule d'à côté, sans avoir à viser : la première place libre, porte ouverte et refermée au passage. */
export function embarquer(p: Partie, s: Session, i: ItemEnt, module: string) {
  if (i.loc.at !== 'main' || i.loc.player !== s.f.id) refuser('Vous ne tenez pas cet objet'); const d = itemDef(i.def); if (estFixe(i.def)) refuser(`${d.label} : trop lourd pour un véhicule, posez-le dehors`);
  const m = p.etat.modules.get(module), b = m?.actif ? p.corps(module) : null; if (!m || !b) return refuser('Ce véhicule n’est plus là'); if (!p.droit(s.f.id, m)) refuser(`${m.e.name} appartient à ${nomDe(p, m.e.owner)}`);
  if (i.owner !== s.f.id && !i.fret && m.e.owner !== i.owner) refuser(`C’est à ${nomDe(p, i.owner)} : reposez-le chez lui, ou proposez un échange`);
  if (s.siege || s.walk.aboard) refuser('Posez-le à la main, vous êtes à bord'); if (p.distModule(p.posMonde(s), b) > 4) refuser('Approchez-vous'); if (p.vitesse(module) > 0.6) refuser('Attendez l’arrêt'); if (p.ponts.tient(module)) refuser('Baissez d’abord le pont');
  if (!passe(i, m.e.spec)) refuser(d.feet && i.state.feet ? 'Ça ne passe pas la porte. Démontez les pieds' : 'Ça ne passe pas la porte');
  const q = placeABord(m.e.spec, p.etat.objetsDe(module), i); if (!q) return refuser(`Plus de place pour ça à bord de ${m.e.name}`); p.deplacer(i, { at: 'module', module, p: q.p, yaw: q.yaw, on: null }); s.origine = null; return `Rangé à bord : ${m.e.name}`;
}
export function poser(p: Partie, s: Session, i: ItemEnt, a: { module: string | null; p: Vec3; yaw: number; on: string | null; exact?: true }) {
  const reach = 4.2, w = p.posMonde(s), d = itemDef(i.def), source = s.origine?.at === 'meuble' ? p.etat.objets.get(s.origine.meuble)?.loc ?? null : s.origine, venu = source?.at === 'module' ? source.module : null, autrui = i.owner !== s.f.id && !i.fret;
  if (venu && venu !== a.module) { const m = p.etat.modules.get(venu); if (m?.actif && !passe(i, m.e.spec)) refuser(d.feet && i.state.feet ? 'Ça ne passe pas la porte. Démontez les pieds' : 'Ça ne passe pas la porte'); }
  if (a.module) {
    if (estFixe(i.def)) refuser(`${d.label} : trop lourd pour un véhicule, posez-le dehors`);
    const m = p.etat.modules.get(a.module), b = m?.actif ? p.corps(a.module) : null; if (!m || !b) return refuser('Ce module n’est plus là');
    if (!p.droit(s.f.id, m)) refuser(`${m.e.name} appartient à ${nomDe(p, m.e.owner)}`);
    if (autrui && m.e.owner !== i.owner && venu !== a.module) refuser(`C’est à ${nomDe(p, i.owner)} : reposez-le chez lui, ou proposez un échange`);
    const dedans = s.walk.aboard === a.module && !s.siege, monde = toWorld(p.sim.pose(b), a.p);
    if (Math.hypot(monde[0] - w[0], monde[2] - w[2]) > reach) refuser('Trop loin');
    const planche = surPlanche(m.e.spec.kind, i.def, a.p); if (planche && (s.siege?.module !== a.module || s.siege.seat > 1)) refuser('Asseyez-vous d’abord à l’avant');
    if (!planche && !dedans && aPorte(m.e.spec) && !m.e.state.door) refuser('La porte est fermée');
    if (venu !== a.module && !passe(i, m.e.spec)) refuser(d.feet && i.state.feet ? 'Ça ne passe pas la porte. Démontez les pieds' : 'Ça ne passe pas la porte');
    const non = checkPlace(m.e.spec, p.etat.objetsDe(a.module), i, a.p, a.yaw, planche ? null : a.on); if (non) refuser(non);
    p.deplacer(i, { at: 'module', module: a.module, p: a.p, yaw: a.yaw, on: planche ? null : a.on }); return;
  }
  if (d.wall) refuser('À fixer contre une paroi');
  if (Math.hypot(a.p[0] - w[0], a.p[2] - w[2]) > reach || Math.abs(a.p[1] - w[1]) > 2.6) refuser('Trop loin');
  if (s.walk.aboard || s.siege) refuser('Descendez pour le poser dehors');
  if (autrui && i.owner) { const o = source?.at === 'monde' ? source.p : venu && p.corps(venu) ? p.sim.pose(p.corps(venu)!).p : w; if (Math.hypot(o[0] - a.p[0], o[2] - a.p[2]) > 30) refuser(`C’est à ${nomDe(p, i.owner)} : ne l’emportez pas si loin`); }
  if (p.bac.surUnBac(a.p)) refuser('Rien ne se pose sur le pont du bac : rangez-le dans un véhicule');
  let n = 0; for (const q of p.etat.objets.values()) if (q.owner === i.owner && q.loc.at === 'monde') n++; if (i.owner && n >= 40) refuser('Vous avez déjà quarante objets dehors');
  const pos: Vec3 = [...a.p], sol = p.sol(pos, 0.5, 1.6); if (sol === null) return refuser('Il n’y a pas de sol ici'); pos[1] = sol;
  if (sol < 0.1 || p.bac.surLEau(pos)) refuser('Pas dans le lac');
  const libre = a.exact ? placeExacte(p, i, a.p, a.yaw) : placeDehors(p, i, pos, a.p[1], a.yaw); if ('non' in libre) return refuser(libre.non);
  const T = itemSize(i), gene = genePassage(libre.p[0], libre.p[1], libre.p[2], a.yaw, T[0] / 2, T[1], T[2] / 2); if (gene) refuser(gene);
  const ici = p.departs.compter(i, libre.p); p.deplacer(i, { at: 'monde', p: libre.p, yaw: a.yaw }); return p.departs.annonce(ici);
}

/** Dehors, à la place que le joueur a vue : le même calcul que sur son écran, plus l'eau. Elle convient ou elle est refusée. */
export function placeExacte(p: Partie, i: ItemEnt, voulu: Vec3, yaw: number): { p: Vec3 } | { non: string } {
  const r = poserDehors(p.sim, i, voulu, yaw, p.etat.objets.values(), [...p.sim.mods.values()].map((m) => placeVehicule(p.sim.pose(m), m.spec))); if ('non' in r) return r;
  return r.p[1] < 0.1 || p.bac.surLEau(r.p) ? { non: 'Pas dans le lac' } : r;
}
/** Dehors : la place demandée, ou la plus proche où l'objet ne traverse ni décor, ni objet, ni véhicule. `vise` : hauteur visée, pour poser sur un meuble. */
export function placeDehors(p: Partie, i: ItemEnt, voulu: Vec3, vise: number, yaw: number): { p: Vec3 } | { non: string } {
  const taille = itemSize(i), demi = new RAPIER.Cuboid(Math.max(0.02, taille[0] / 2 - 0.01), Math.max(0.02, taille[1] / 2 - 0.06), Math.max(0.02, taille[2] / 2 - 0.01)), rot = yawQuat(yaw), vehicules = p.emprises(new Set(), -0.05, false), pres = [...p.etat.objets.values()].filter((q) => q !== i && q.loc.at === 'monde' && Math.abs(q.loc.p[0] - voulu[0]) < 4 && Math.abs(q.loc.p[2] - voulu[2]) < 4); let bon: Vec3 = voulu;
  const non = (v: Vec3): string | null => {
    const decale = v !== voulu, sol = decale ? p.sol([v[0], voulu[1], v[2]], 0.5, 1.6) : voulu[1]; if (sol === null || Math.abs(sol - voulu[1]) > 0.25 || sol < 0.1 || p.bac.surLEau([v[0], sol, v[2]])) return 'Pas assez de place ici'; const pos: Vec3 = [v[0], sol, v[2]], e = auSol(i, pos, yaw);
    for (const q of pres) { if (q.loc.at !== 'monde' || !chevauche(e, auSol(q, q.loc.p, q.loc.yaw))) continue; const plan = q.loc.p[1] + planDe(q); if (itemDef(q.def).surface && Math.abs(vise - plan) < 0.12) { pos[1] = Math.max(pos[1], plan); continue; } if (pos[1] < q.loc.p[1] + itemSize(q)[1] - 0.02 && pos[1] + taille[1] > q.loc.p[1] + 0.02) return `${itemDef(q.def).label} gêne`; }
    if (taille[1] > 0.2 && vehicules.some((w) => chevauche(w, e))) return 'Un véhicule gêne';
    // un dénivelé de quelques centimètres sous l'objet n'est pas un obstacle
    if (p.sim.touche([pos[0], pos[1] + taille[1] / 2 + 0.07, pos[2]], rot, demi)) return 'Pas assez de place ici';
    bon = pos; return null;
  };
  const why = non(voulu); if (!why) return { p: bon }; return glisser(voulu, non, 0.6, 0.1) ? { p: bon } : { non: why };
}
