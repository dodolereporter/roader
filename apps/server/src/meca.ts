/** Mécanique vivante : capot, pièces démontées et remontées à la main, moteur au palan, chauffe, batterie, boîte. Le serveur décide de tout. */
import { bruitEchappement, echappementDe, LIGNE_ECHAPPEMENT, MOTEURS, chauffer, chaud, boiteForcee, etatNeuf, froidDe, isCar, itemDef, mecaDe, montageDe, muet, nomPiece, objetDe, ORGANE_LABEL, ORGANES, pieceMeca, PORTES, recharge, verserEau, T_CHAUD, T_PANNE, prevenirBoite, type CleBoite, type CleMoteur, type CleRadiateur, type EtatPiece, type GenrePiece, type ItemEnt, type ItemKey, type Meca, type Montee, type Organe, type Vec3 } from '@roader/content';
import { driveSans, sousPont, toWorld } from '@roader/physics';
import { rainAt } from '@roader/protocol';
import type { Module } from './etat.ts';
import type { Partie, Session } from './partie.ts';
import { refuser } from './valide.ts';

const site = (m: Module) => 'capot:' + m.e.id;
const maj = (s: string) => s.replace(/^./, (c) => c.toUpperCase());
/** La mécanique du véhicule, inscrite dans sa fiche dès qu'on y touche. */
export const ouvrir = (m: Module): Meca => (m.e.meca ??= mecaDe(m.e));
const appliquer = (p: Partie, m: Module) => { p.sim.setParts(m.e.id, m.e.parts, m.e.meca); p.majModule(m, true); };

/** À pied, devant le nez du véhicule arrêté et posé au sol. */
function auCapot(p: Partie, s: Session, m: Module) {
  if (!isCar(m.e.spec.kind)) refuser('Il n’y a pas de moteur là-dedans'); if (s.siege || s.walk.aboard) refuser('Descendez d’abord'); if (p.vitesse(m.e.id) > 0.6) refuser('Arrêtez d’abord le véhicule'); if (p.bac.enTraversee(m.e.id)) refuser('Attendez l’accostage'); if (p.ponts.tient(m.e.id)) refuser('Baissez le pont : le capot est trop haut');
  const n = toWorld(p.sim.pose(p.corps(m.e.id)!), [0, 1, m.e.spec.len / 2 - 0.5]), w = p.posMonde(s); if (Math.hypot(n[0] - w[0], n[2] - w[2]) > 3.6 || Math.abs(n[1] - w[1]) > 2.6) refuser('Approchez-vous du capot');
}
export function capot(p: Partie, s: Session, m: Module, open: boolean) { auCapot(p, s, m); const k = ouvrir(m); if (k.capot === open) return; k.capot = open; p.majModule(m); }
const bras = (p: Partie, s: Session, m: Module) => { auCapot(p, s, m); const k = ouvrir(m); if (!k.capot) refuser('Ouvrez d’abord le capot'); return k; };

/** Remet une pièce au monde, dans les mains de qui la sort. Celle qui vient d'un objet redevient ce même objet. */
function sortir(p: Partie, s: Session, m: Module, def: ItemKey, q: Montee, etat: EtatPiece) {
  let i = q.id ? p.etat.objets.get(q.id) : undefined; if (!i) { i = p.etat.creerObjet(def, m.e.owner, { at: 'installe', site: site(m) }, itemDef(def).color, m.e.parts.moteur?.origin ?? 'Hérité'); p.majObjet(i); } // annoncé en place : on le voit quitter la baie
  i.owner = m.e.owner; i.meca = etat; s.origine = null; p.deplacer(i, { at: 'main', player: s.f.id }); return i;
}
const prises = (p: Partie, s: Session) => { if (p.etat.tenu(s.f.id)) refuser('Vous avez déjà les mains pleines'); };
export function deposer(p: Partie, s: Session, m: Module, g: GenrePiece, palan: () => void): string {
  const k = bras(p, s, m); prises(p, s);
  if (g === 'moteur') {
    const q = k.moteur ?? refuser('La baie est vide'); palan(); if (k.batterie) refuser('Déposez d’abord la batterie : un court-circuit au démarreur ferait des étincelles'); if (k.radiateur) refuser('Déposez d’abord le radiateur : le moteur sort par l’avant');
    const def = objetDe(k, 'moteur'), organes = Object.fromEntries(PORTES[q.cle].map((o) => [o, k[o]])) as EtatPiece['organes']; for (const o of PORTES[q.cle]) k[o] = null as never;
    sortir(p, s, m, def, q, { cond: m.e.parts.moteur!.cond, organes }); k.moteur = null; k.panne = false; k.t = 20; m.e.parts.moteur = { cond: 0, color: null, origin: 'Baie vide' }; appliquer(p, m); return `${itemDef(def).label} au bout du palan : ${itemDef(def).mass} kg. Poussez-le où vous voulez`;
  }
  if (g === 'boite') return refuser('La boîte se dépose par en dessous');
  const q = k[g] ?? refuser(`${maj(ORGANE_LABEL[g])} : rien à démonter, la place est vide`); if (g === 'alternateur' && k.courroie) refuser('Ôtez d’abord la courroie qui l’entraîne');
  sortir(p, s, m, objetDe(k, g), q, { cond: q.cond, ...(g === 'batterie' ? { charge: k.batterie!.charge } : {}) }); k[g] = null; appliquer(p, m); return `${maj(ORGANE_LABEL[g])} dans vos mains`;
}
export function reposer(p: Partie, s: Session, m: Module, i: ItemEnt, palan: () => void): string {
  const q = pieceMeca(i.def) ?? refuser('Ça ne se monte pas sous un capot'), k = bras(p, s, m), etat = i.meca ?? etatNeuf(i.def)!; if (i.loc.at !== 'main' || i.loc.player !== s.f.id) refuser('Prenez d’abord la pièce'); if (i.emprunt?.m) refuser('Cette pièce est prêtée : elle ne se monte pas'); if (i.owner !== m.e.owner && i.owner !== s.f.id) refuser('Cette pièce appartient à quelqu’un d’autre');
  const poser = () => { i.owner = m.e.owner; i.state.on = i.state.open = false; s.origine = null; p.deplacer(i, { at: 'installe', site: site(m) }); };
  if (q.genre === 'moteur') {
    if (k.moteur) refuser(`Sortez d’abord l’autre moteur : ${itemDef(objetDe(k, 'moteur')).label}`); palan(); const cle = q.cle as CleMoteur; poser(); k.moteur = { id: i.id, cle, cond: etat.cond }; k.t = 20; k.panne = false;
    for (const o of ['courroie', 'alternateur', 'bougies'] as const) k[o] = etat.organes?.[o] ?? null; m.e.parts.moteur = { cond: etat.cond, color: null, origin: i.tag.origin }; appliquer(p, m);
    const a = bilanPose(k); if (p.etat.noter(s.f, 'moteur-change', `${itemDef(i.def).label} posé dans ${m.e.name}, à la main.`)) p.moi(s.f); return `${itemDef(i.def).label} en place${a}`;
  }
  if (q.genre === 'boite') return refuser('La boîte se monte par en dessous');
  const g = q.genre; if (['courroie', 'alternateur', 'bougies'].includes(g)) { if (!k.moteur) refuser('Il faut d’abord un moteur sur lequel la fixer'); if (!PORTES[k.moteur!.cle].includes(g)) refuser(`${itemDef(objetDe(k, 'moteur')).label} : ce moteur n’a pas d’emplacement pour ça`); }
  if (g === 'courroie' && !k.alternateur) refuser('Reposez d’abord l’alternateur, la courroie passe dessus');
  // échange direct : l'ancienne pièce vient dans les mains, rien ne se perd
  const vieux = k[g], def = vieux && objetDe(k, g), charge = k.batterie?.charge; if (g === 'alternateur' && vieux && k.courroie) refuser('Ôtez d’abord la courroie'); poser(); const n: Montee = { id: i.id, cond: etat.cond };
  if (g === 'radiateur') k.radiateur = { ...n, cle: q.cle as CleRadiateur }; else if (g === 'batterie') k.batterie = { ...n, charge: etat.charge ?? 1 }; else k[g] = n;
  if (vieux) sortir(p, s, m, def!, vieux, { cond: vieux.cond, ...(g === 'batterie' ? { charge: charge! } : {}) }); appliquer(p, m); return `${nomPiece(i)} en place${vieux ? '. L’ancienne pièce est dans vos mains' : ''}`;
}
/** À pied sous le véhicule levé, ou à genoux à côté avec les crics d'une remorque atelier. */
function auPlancher(p: Partie, s: Session, m: Module, travail: () => void) {
  if (!isCar(m.e.spec.kind)) refuser('Il n’y a pas de boîte là-dessous'); if (s.siege || s.walk.aboard) refuser('Descendez d’abord'); if (p.vitesse(m.e.id) > 0.6) refuser('Arrêtez d’abord le véhicule'); if (p.bac.enTraversee(m.e.id)) refuser('Attendez l’accostage'); travail();
  const w = p.posMonde(s), l = p.ponts.tient(m.e.id); if (l) { if (!sousPont(l.p, l.h, w, 0.4)) refuser('Passez dessous : la boîte est au milieu'); return; }
  if (p.ponts.pose(m.e.id)) refuser('Montez d’abord le pont : la boîte se dépose par en dessous'); const c = p.sim.pose(p.corps(m.e.id)!).p; if (Math.hypot(c[0] - w[0], c[2] - w[2]) > 3.2) refuser('Approchez-vous du véhicule');
}
export function deposerBoite(p: Partie, s: Session, m: Module, travail: () => void): string {
  auPlancher(p, s, m, travail); prises(p, s); const k = ouvrir(m), q = k.boite ?? refuser('La boîte est déjà déposée'); if (k.t > 70) refuser(`Elle est brûlante : laissez le moteur refroidir (${k.t} °C)`);
  const def = objetDe(k, 'boite'); sortir(p, s, m, def, { id: q.id ?? null, cond: q.cond }, { cond: q.cond }); k.boite = null; appliquer(p, m); return `${itemDef(def).label} dans vos bras : ${itemDef(def).mass} kg. Sans elle, il ne roulera pas`;
}
export function reposerBoite(p: Partie, s: Session, m: Module, i: ItemEnt, travail: () => void): string {
  auPlancher(p, s, m, travail); if (i.loc.at !== 'main' || i.loc.player !== s.f.id) refuser('Prenez d’abord la pièce'); if (i.emprunt?.m) refuser('Cette pièce est prêtée : elle ne se monte pas'); if (i.owner !== m.e.owner && i.owner !== s.f.id) refuser('Cette pièce appartient à quelqu’un d’autre');
  const k = ouvrir(m), vieux = k.boite, def = vieux && objetDe(k, 'boite'), cle = pieceMeca(i.def)!.cle as CleBoite, dit = prevenirBoite(k, cle, m.e.spec.modele); i.owner = m.e.owner; i.state.on = i.state.open = false; s.origine = null; p.deplacer(i, { at: 'installe', site: site(m) }); k.boite = { id: i.id, cle, cond: i.meca?.cond ?? 0.9 };
  if (vieux) sortir(p, s, m, def!, { id: vieux.id ?? null, cond: vieux.cond }, { cond: vieux.cond }); appliquer(p, m); return `${itemDef(i.def).label} en place${dit ? ` : ${dit}` : ''}${vieux ? '. L’ancienne est dans vos bras' : ''}`;
}
/** À pied, derrière le véhicule arrêté : la ligne d'échappement s'atteint par l'arrière. */
function auPot(p: Partie, s: Session, m: Module) {
  if (!isCar(m.e.spec.kind)) refuser('Il n’y a pas d’échappement là-dessous'); if (s.siege || s.walk.aboard) refuser('Descendez d’abord'); if (p.vitesse(m.e.id) > 0.6) refuser('Arrêtez d’abord le véhicule'); if (p.bac.enTraversee(m.e.id)) refuser('Attendez l’accostage');
  const n = toWorld(p.sim.pose(p.corps(m.e.id)!), [0, 0.5, -m.e.spec.len / 2]), w = p.posMonde(s); if (Math.hypot(n[0] - w[0], n[2] - w[2]) > 3.2 || Math.abs(n[1] - w[1]) > 3) refuser('Approchez-vous de l’arrière');
}
export function deposerLigne(p: Partie, s: Session, m: Module): string {
  auPot(p, s, m); prises(p, s); const k = ouvrir(m), q = echappementDe(k) ?? refuser('La ligne d’échappement est déjà démontée'); if (k.t > 70) refuser(`Elle est brûlante : laissez le moteur refroidir (${k.t} °C)`);
  sortir(p, s, m, LIGNE_ECHAPPEMENT, q, { cond: q.cond }); k.echappement = null; appliquer(p, m); return 'Ligne d’échappement dans vos mains. Le moteur tournera en échappement libre';
}
export function reposerLigne(p: Partie, s: Session, m: Module, i: ItemEnt): string {
  auPot(p, s, m); if (i.loc.at !== 'main' || i.loc.player !== s.f.id) refuser('Prenez d’abord la pièce'); if (i.emprunt?.m) refuser('Cette pièce est prêtée : elle ne se monte pas'); if (i.owner !== m.e.owner && i.owner !== s.f.id) refuser('Cette pièce appartient à quelqu’un d’autre');
  const k = ouvrir(m), vieux = echappementDe(k); i.owner = m.e.owner; i.state.on = i.state.open = false; s.origine = null; p.deplacer(i, { at: 'installe', site: site(m) }); k.echappement = { id: i.id, cond: i.meca?.cond ?? 0.6 };
  if (vieux) sortir(p, s, m, LIGNE_ECHAPPEMENT, vieux, { cond: vieux.cond }); appliquer(p, m); return `Ligne d’échappement en place${vieux ? '. L’ancienne est dans vos mains' : ''}`;
}
/** Ce que ce mariage va coûter, dit une fois, au moment où l'on pose le moteur. */
function bilanPose(k: Meca) { const l: string[] = [], f = boiteForcee(k); const manque = ORGANES.filter((o) => !k[o] && (o === 'batterie' || o === 'radiateur' || PORTES[k.moteur!.cle].includes(o))).map((o) => ORGANE_LABEL[o]); if (f > 0) l.push('la boîte va souffrir'); if (manque.length) l.push(`il manque ${manque.join(', ')}`); return l.length ? ` : ${l.join(' ; ')}` : ''; }
const seaux = new WeakMap<Session, number>();
export function eau(p: Partie, s: Session, m: Module): string {
  const k = bras(p, s, m); if (k.t < 60) refuser('Le moteur est froid, il n’a pas besoin d’eau'); if (p.t - (seaux.get(s) ?? -1e9) < 4000) refuser('Laissez l’eau descendre'); seaux.set(s, p.t);
  const c = verserEau({ t: k.t, panne: k.panne, pannes: k.pannes }); k.t = Math.round(c.t); k.panne = c.panne; p.chaleur.set(m.e.id, c.t); appliquer(p, m); return c.panne ? `Encore ${k.t} °C : versez-en encore` : `${k.t} °C`;
}

/** Trois fois par seconde : le moteur chauffe, la batterie se charge ou se vide, une boîte trop faible s'use. */
export function vivre(p: Partie, dt: number) {
  for (const b of p.sim.mods.values()) {
    if (!isCar(b.spec.kind)) continue; const m = p.etat.modules.get(b.id)!, s = b.tow ? null : p.conducteur(b.id), dire = (t: string) => { for (const q of p.aBord(b.id)) p.info(q.f.id, t); };
    if (!m.e.meca && !s) continue; const v = p.sim.speed(b);
    if (m.e.meca?.capot && Math.abs(v) > 1.5) { m.e.meca.capot = false; p.majModule(m); dire('Le capot est retombé'); }
    const non = muet(m.e.meca ?? mecaDe(m.e)), pied = s ? Math.abs(s.cmd[1]) : 0, gaz = s ? Math.abs(driveSans(s.cmd, s.jeune, v, !!s.liaison).throttle) : 0 /* « arrière » en roulant freine : ni chauffe ni usure */, tourne = !!s && !non; if (!m.e.meca && !pied) continue; const k = ouvrir(m), avant = p.chaleur.get(b.id) ?? k.t, dehors = 20 - rainAt(p.t) * 6;
    if (s && non && pied > 0.3 && (p.muets.get(b.id) ?? -1e9) < p.t - 12_000) { p.muets.set(b.id, p.t); p.info(s.f.id, non); }
    if (!tourne && avant <= dehors + 0.5) continue; const q = montageDe(k, m.e.spec.modele); let t = dehors, panne = false, change = false;
    if (q) { const c = tourne ? chauffer(q, { t: avant, panne: k.panne, pannes: k.pannes }, gaz, v, dt, dehors, froidDe(k)) : { t: dehors + (avant - dehors) * Math.exp(-dt / 240), panne: k.panne && avant > 88, pannes: k.pannes }; t = c.t; panne = c.panne; if (c.pannes > k.pannes) { k.pannes = c.pannes; m.e.parts.moteur!.cond = Math.max(0.12, m.e.parts.moteur!.cond - 0.05); } }
    p.chaleur.set(b.id, t); const etaitChaud = chaud(k);
    if (panne !== k.panne) { k.panne = panne; change = true; dire(panne ? 'Le moteur a trop chauffé, il s’arrête. Ouvrez le capot et versez de l’eau, ou laissez-le refroidir' : 'Le moteur peut repartir'); }
    if (Math.abs(t - k.t) >= 3 || t > T_CHAUD && Math.round(t) !== k.t) { k.t = Math.min(T_PANNE + 3, Math.round(t)); change = true; } if (!etaitChaud && k.t > T_CHAUD && !k.panne) dire(`Le moteur chauffe, ${k.t} °C : levez le pied`);
    if (tourne && k.batterie) { const c0 = k.batterie.charge, r = recharge(k), c1 = Math.max(0, Math.min(1, c0 + dt * (r > 0 ? 1 / 240 : r / 420))); k.batterie.charge = c1; if (Math.floor(c1 * 10) !== Math.floor(c0 * 10) || c0 > 0.02 && c1 <= 0.02) { change = true; if (c1 < c0 && c1 < 0.3) dire(c1 <= 0.02 ? 'Batterie à plat' : 'La batterie se vide : rien ne la recharge'); } }
    const f = tourne ? boiteForcee(k) * gaz : 0; if (f > 0 && k.boite) { const c0 = k.boite.cond, c1 = k.boite.cond = Math.max(0.3, c0 - f * dt * 0.0007); if (Math.floor(c0 * 10) !== Math.floor(c1 * 10)) { change = true; dire(c1 < 0.5 ? 'La boîte craque à chaque rapport' : 'La boîte souffre : ce moteur est trop fort pour elle'); } }
    // la ligne rouille et se perce en une dizaine d'heures de route, plus vite sous la pluie ; elle ne tombe jamais seule
    if (tourne && k.moteur && MOTEURS[k.moteur.cle].energie !== 'electrique' && echappementDe(k)) { const l = k.echappement ??= echappementDe(k)!, c0 = l.cond, b0 = bruitEchappement(k); l.cond = Math.max(0.05, c0 - dt * (0.4 + gaz) * (1 + rainAt(p.t) * 0.8) / 42_000); if (Math.floor(c0 * 20) !== Math.floor(l.cond * 20)) { change = true; if (b0 < 0.2 && bruitEchappement(k) >= 0.2) dire('L’échappement est percé : on vous entend venir'); } }
    if (change) { p.sim.setParts(b.id, m.e.parts, k); p.majModule(m); }
  }
}
export type { Organe, Vec3 };
