/** Règles des objets : qui peut les manier, où ils peuvent aller, ce qu'ils portent. */
import { estSecret } from './secrets.ts';
import { precieux, PASSAGES_MAX, casierDe, casiersDe, dansCasier, dedans, enPoche, rangeDe, surLeDos, type ItemLoc, estSac, masseDe, nonCasier, placeCasier, vehiculeDe, type Casier, type CleCasier, aPorte, solDe, estFixe, fitsThrough, itemDef, itemSize, layoutOf, placeLibre, planDe, surPlanche, type ItemEnt, type ModuleSpec, type Vec3 } from '@roader/content';
import { genePassage } from '@roader/world';
import { checkPlace, glisser, placeABord, placeVehicule, poserDehors, RAPIER, toLocal, toWorld, yawQuat } from '@roader/physics';
import { chevauche, type Emprise } from './lieux.ts';
import type { Module } from './etat.ts';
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
/** Le meuble au partage réglé où se trouve cet objet, ou null. */
export const meublePartage = (p: Partie, i: ItemEnt): ItemEnt | null => { const m = i.loc.at === 'meuble' ? p.etat.objets.get(i.loc.meuble) : null; return m?.partage && m.owner && !m.butin ? m : null; };
/** Ce joueur a-t-il le droit de se servir dans ce meuble ? */
export function seSert(p: Partie, joueur: string, m: ItemEnt): boolean { const a = m.partage?.a ?? 'amis'; return m.owner === joueur || a === 'tous' || a === 'amis' && !!m.owner && !!p.etat.joueurs.get(m.owner)?.friends.includes(joueur); }
/** Note qui a pris (-1) ou mis (1) quoi dans un meuble partagé. */
export function passage(p: Partie, m: ItemEnt, joueur: string, i: ItemEnt, s: 1 | -1) { const l = (m.partage!.vus ??= []); l.push({ q: joueur, o: i.nom ?? itemDef(i.def).label, s, t: Date.now() }); if (l.length > PASSAGES_MAX) l.splice(0, l.length - PASSAGES_MAX); p.majObjet(m); }
/** Ce qui ne passe jamais d'une personne à l'autre : fret du bac, décor scellé, et ce qui ne s'obtient qu'en le trouvant. */
export const incessible = (i: ItemEnt) => i.def === 'demibatterie' || i.def === 'sherlock' || estSecret(i.def) || estFixe(i.def) || i.loc.at === 'installe';
/** Rare et pas ouvert au groupe : son propriétaire seul y touche. */
export const reserve = (i: ItemEnt) => precieux(i) && !i.prete;
/** Manier n'est pas posséder : les amis peuvent déplacer un meuble, jamais l'emporter. */
export function maniable(p: Partie, joueur: string, i: ItemEnt): boolean {
  if (i.owner === joueur && !i.fret) return true;
  const g = !i.fret && meublePartage(p, i); if (g && g.partage!.groupe) return seSert(p, joueur, g) && !reserve(i); if (g && g.owner !== joueur) return seSert(p, joueur, g);
  if (i.emprunt) { const m = p.etat.objets.get(i.emprunt.m ?? ''); if (i.emprunt.q === joueur || m?.partage && seSert(p, joueur, m)) return true; }
  if (i.fret) return p.travaux.peutPorter(joueur, i);
  if (!i.owner || i.owner === joueur || p.etat.joueurs.get(i.owner)?.friends.includes(joueur)) return true;
  const v = vehiculeDe(p.etat.porteur(i).loc), m = v ? p.etat.modules.get(v) : null; return !!m && m.e.owner === i.owner && m.e.access === 'tous' && p.droit(joueur, m);
}
/** Décor scellé : il ne bouge plus du sol. Un exemplaire déjà acquis avant cette règle peut encore quitter les mains, le dépôt ou un véhicule, pour être posé dehors. */
export function descelle(i: ItemEnt) { if (estFixe(i.def) && i.loc.at === 'monde') refuser(`${itemDef(i.def).label} : scellé au sol, il reste ici`); }
export function aPortee(p: Partie, s: Session, i: ItemEnt, reach: number) {
  const q = p.posObjet(i); if (!q) return false; const w = p.posMonde(s); return Math.hypot(q[0] - w[0], q[2] - w[2]) <= reach && Math.abs(q[1] - w[1]) < 3;
}
/** Le casier s'ouvre-t-il d'ici ? Boîte à gants depuis les sièges avant, coffre à pied derrière le véhicule. */
export function ouvrable(p: Partie, s: Session, m: Module, cle: CleCasier): Casier {
  const c = casierDe(m.e.spec, cle) ?? refuser('Ce véhicule n’en a pas'), b = p.corps(m.e.id) ?? refuser('Ce module n’est plus là'); if (!p.droit(s.f.id, m)) refuser(`${m.e.name} appartient à ${nomDe(p, m.e.owner)}`);
  const non = nonCasier(c, m.e.spec, { siege: s.siege?.module === m.e.id ? s.siege.seat : null, dehors: !s.siege && !s.walk.aboard, p: toLocal(p.sim.pose(b), p.posMonde(s)), vitesse: p.vitesse(m.e.id) }); if (non) refuser(non); return c;
}
/** Range un objet tenu ou à portée dans la boîte à gants ou le coffre. Comme pour un meuble, rien ne change de mains. */
export function caser(p: Partie, s: Session, i: ItemEnt, m: Module, cle: CleCasier): string {
  const c = ouvrable(p, s, m, cle); if (i.fret) refuser('La charge confiée se pose à bord, bien en vue'); if (!i.owner) refuser('Prenez-le d’abord'); if (i.owner !== m.e.owner) refuser(`${m.e.name} est à ${nomDe(p, m.e.owner)}, l’objet à ${nomDe(p, i.owner)}`);
  if (i.loc.at === 'dos') refuser('Ôtez d’abord le sac'); if (i.loc.at === 'casier' && i.loc.module === m.e.id && i.loc.casier === cle) return 'Il y est déjà'; const r = placeCasier(c, i, dansCasier(p.etat.objetsDe(m.e.id), m.e.id, cle), (q) => [q, ...p.etat.objetsDe(q.id)].reduce((a, o) => a + masseDe(o), 0)); if ('non' in r) return refuser(r.non);
  i.state.open = false; i.state.on = false; descendre(p, i); if (i.loc.at === 'main') s.origine = null; p.deplacer(i, { at: 'casier', module: m.e.id, casier: cle, rang: r.rang }); return cle === 'gants' ? 'Dans la boîte à gants' : 'Dans le coffre';
}
/** L'objet entre ou sort par la porte, une baie assez grande, ou librement sur un plateau. */
export function passe(i: ItemEnt, spec: ModuleSpec): boolean {
  const d = layoutOf(spec).door, s = itemSize(i); return !d || d.side === 'arriere' && !aPorte(spec) || fitsThrough(s, d.w, d.h) || spec.openings.some((o) => fitsThrough(s, o.w, o.h));
}

/** Range un objet tenu ou à portée dans un meuble. Rien ne change de mains ainsi : dans un dépôt de groupe, chacun garde ses objets. */
export function ranger(p: Partie, s: Session, i: ItemEnt, m: ItemEnt) {
  if (i.fret) refuser('La charge confiée ne se range pas dans un meuble'); if (!i.owner || !m.owner) refuser('Prenez-le d’abord'); if (!seSert(p, s.f.id, m)) refuser(`${nomDe(p, m.owner)} garde ce meuble pour soi`); const autre = i.owner !== m.owner; if (autre && !(m.partage?.groupe && (i.owner === s.f.id || i.emprunt?.m === m.id))) refuser(`Ce meuble est à ${nomDe(p, m.owner)}, l’objet à ${nomDe(p, i.owner)}`);
  if (i.def === 'demibatterie' && (autre || estSac(m.def))) refuser('Le fret du bac voyage par la route'); if (i.loc.at === 'meuble' && i.loc.meuble === m.id) return; const r = placeLibre(m, i, p.etat.objetsDe(m.id)); if ('non' in r) return refuser(r.non);
  i.state.open = false; i.state.on = false; descendre(p, i); if (i.loc.at === 'main') s.origine = null; p.deplacer(i, { at: 'meuble', meuble: m.id, rang: r.rang }); if (m.partage) passage(p, m, s.f.id, i, 1);
}

/** À l'intérieur d'un véhicule dont la porte est fermée, vu de dehors. */
export const derrierePorte = (p: Partie, s: Session, l: ItemLoc) => { if (l.at !== 'module' || s.walk.aboard === l.module || s.siege?.module === l.module) return false; const m = p.etat.modules.get(l.module)!.e; return aPorte(m.spec) && !m.state.door; };
/** Vide poches et sac dans les rangements à portée, les siens seulement : d'abord là où se trouve déjà le même objet, puis au plus près. Ce qui n'y tient pas reste sur soi. */
export function toutRanger(p: Partie, s: Session, reach: number): string {
  const e = p.etat, f = s.f, tous = [...e.objets.values()], sac = surLeDos(tous, f.id), sur = [...enPoche(tous, f.id), ...(sac ? dedans(tous, sac.id) : [])].filter((i) => i.owner === f.id && !i.fret); if (!sur.length) refuser('Vous n’avez rien à ranger sur vous');
  const w = p.posMonde(s), loin = (i: ItemEnt) => { const q = p.posObjet(i)!; return Math.hypot(q[0] - w[0], q[2] - w[2]); };
  const la = tous.filter((m) => m.owner === f.id && rangeDe(m.def) && !m.butin && (m.loc.at === 'monde' || m.loc.at === 'module' && e.modules.get(m.loc.module)?.actif) && aPortee(p, s, m, reach) && !derrierePorte(p, s, m.loc)).sort((a, b) => loin(a) - loin(b)), cas: { m: Module; c: Casier }[] = [];
  for (const m of e.modules.values()) if (m.actif && m.e.owner === f.id) { const b = p.corps(m.e.id); if (b) for (const c of casiersDe(m.e.spec)) if (!nonCasier(c, m.e.spec, { siege: s.siege?.module === m.e.id ? s.siege.seat : null, dehors: !s.siege && !s.walk.aboard, p: toLocal(p.sim.pose(b), w), vitesse: p.vitesse(m.e.id) })) cas.push({ m, c }); }
  if (!la.length && !cas.length) refuser('Aucun de vos rangements n’est à portée'); let n = 0; const mis = new Map<string, { nom: string; n: number }>();
  for (const i of sur) {
    const ou = [...la.map((m) => ({ id: m.id, nom: itemDef(m.def).label, l: () => e.objetsDe(m.id), va: () => ranger(p, s, i, m), ok: () => !('non' in placeLibre(m, i, e.objetsDe(m.id))) })), ...cas.map(({ m, c }) => ({ id: `${m.e.id}:${c.cle}`, nom: c.cle === 'gants' ? 'la boîte à gants' : 'le coffre', l: () => dansCasier(e.objetsDe(m.e.id), m.e.id, c.cle), va: () => { caser(p, s, i, m, c.cle); }, ok: () => !('non' in placeCasier(c, i, dansCasier(e.objetsDe(m.e.id), m.e.id, c.cle), (q) => [q, ...e.objetsDe(q.id)].reduce((a, o) => a + masseDe(o), 0))) }))].filter((r) => r.ok());
    const r = ou.find((q) => q.l().some((o) => o.def === i.def)) ?? ou[0]; if (r) { r.va(); n++; const q = mis.get(r.id); if (q) q.n++; else mis.set(r.id, { nom: r.nom, n: 1 }); }
  }
  if (!n) refuser('Rien ne tient dans les rangements à portée'); const reste = sur.length - n, l = [...mis.values()], mot = (k: number) => `${k} objet${k > 1 ? 's' : ''}`; return `${l.length > 2 ? `${mot(n)} dans ${l.length} rangements` : l.map((q, k) => `${k ? q.n : mot(q.n)} dans ${q.nom}`).join(', ')}${reste ? `, ${reste} rest${reste > 1 ? 'ent' : 'e'} sur vous` : ''}`;
}

/** Du bras au véhicule d'à côté, sans avoir à viser : la première place libre, porte ouverte et refermée au passage. */
export function embarquer(p: Partie, s: Session, i: ItemEnt, module: string) {
  if (i.loc.at !== 'main' || i.loc.player !== s.f.id) refuser('Vous ne tenez pas cet objet'); const d = itemDef(i.def); if (estFixe(i.def)) refuser(`${d.label} : trop lourd pour un véhicule, posez-le dehors`);
  const m = p.etat.modules.get(module), b = m?.actif ? p.corps(module) : null; if (!m || !b) return refuser('Ce véhicule n’est plus là'); if (!p.droit(s.f.id, m)) refuser(`${m.e.name} appartient à ${nomDe(p, m.e.owner)}`);
  if (i.owner !== s.f.id && !i.fret && !i.emprunt?.m && m.e.owner !== i.owner) refuser(`C’est à ${nomDe(p, i.owner)} : reposez-le chez lui, ou proposez un échange`);
  if (s.siege || s.walk.aboard) refuser('Posez-le à la main, vous êtes à bord'); if (p.distModule(p.posMonde(s), b) > 4) refuser('Approchez-vous'); if (p.vitesse(module) > 0.6) refuser('Attendez l’arrêt'); if (p.ponts.tient(module)) refuser('Baissez d’abord le pont');
  if (!passe(i, m.e.spec)) refuser(d.feet && i.state.feet ? 'Ça ne passe pas la porte. Démontez les pieds' : 'Ça ne passe pas la porte');
  const q = placeABord(m.e.spec, p.etat.objetsDe(module), i); if (!q) return refuser(`Plus de place pour ça à bord de ${m.e.name}`); p.deplacer(i, { at: 'module', module, p: q.p, yaw: q.yaw, on: null }); s.origine = null; return `Rangé à bord : ${m.e.name}`;
}
export function poser(p: Partie, s: Session, i: ItemEnt, a: { module: string | null; p: Vec3; yaw: number; on: string | null; exact?: true }) {
  const reach = 4.2, w = p.posMonde(s), d = itemDef(i.def), source = s.origine?.at === 'meuble' ? p.etat.objets.get(s.origine.meuble)?.loc ?? null : s.origine, venu = vehiculeDe(source), autrui = i.owner !== s.f.id && !i.fret;
  if (venu && venu !== a.module && source!.at === 'module') { const m = p.etat.modules.get(venu); if (m?.actif && !passe(i, m.e.spec)) refuser(d.feet && i.state.feet ? 'Ça ne passe pas la porte. Démontez les pieds' : 'Ça ne passe pas la porte'); }
  if (a.module) {
    if (estFixe(i.def)) refuser(`${d.label} : trop lourd pour un véhicule, posez-le dehors`);
    const m = p.etat.modules.get(a.module), b = m?.actif ? p.corps(a.module) : null; if (!m || !b) return refuser('Ce module n’est plus là');
    if (!p.droit(s.f.id, m)) refuser(`${m.e.name} appartient à ${nomDe(p, m.e.owner)}`);
    if (autrui && !i.emprunt?.m && m.e.owner !== i.owner && venu !== a.module) refuser(`C’est à ${nomDe(p, i.owner)} : reposez-le chez lui, ou proposez un échange`);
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
  if (autrui && i.owner && !i.emprunt?.m) { const o = source?.at === 'monde' ? source.p : venu && p.corps(venu) ? p.sim.pose(p.corps(venu)!).p : w; if (Math.hypot(o[0] - a.p[0], o[2] - a.p[2]) > 30) refuser(`C’est à ${nomDe(p, i.owner)} : ne l’emportez pas si loin`); }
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
