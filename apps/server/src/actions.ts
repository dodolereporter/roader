/** Toutes les actions des joueurs. Chacune vérifie droits, portée et état, puis modifie le monde d'un seul tenant : pas d'attente au milieu, donc pas de course. */
import { randomInt } from 'node:crypto';
import { estSecret } from './secrets.ts';
import { deplie, rangeDe, casierDe, estSac, placeSurSoi, surLeDos, surSoi, type ItemLoc, tirerButin, teinteButin, aPorte, solDe, surPlanche, TENUE_LABEL, tenueCachee, volumeDe, monter, prixPlan } from '@roader/content';
import { estAvertisseur, pieceMeca, LIGNE_ECHAPPEMENT, couchagesDe, estFixe, eclaireEnOuvrant, etatNeuf, MOTEURS, planDe, sAllume, craftCost, defaultSpec, isBox, isCar, itemDef, itemSize, KIND_LABEL, layoutOf, MAX_TRAILERS, newParts, nomSpec, openingConflict, prixSpec, RESTORE_STEP, restoreCost, SLOT_LABEL, slotsOf, specModele, validateSpec, type ItemEnt, type ItemKey, type ModuleSpec, type Slot, type Vec3 } from '@roader/content';
import { REACH, type Act, type ActResult } from '@roader/protocol';
import { actif, auGarage, cachettes, carcasses, distCarcasse, FERRY, litsBatis, surfaceY } from '@roader/world';
import { checkPlace, courseDe, toWorld, wrap, yawOf } from '@roader/physics';
import type { Fiche, Module } from './etat.ts';
import { aireSure, airesParDistance, chaussee, chevauche, dansLieu, emprise, lieu, murs, placeDans, placeRoute, quais } from './lieux.ts';
import { donner, rappeler, rendreAuxAutres } from './prets.ts';
import { reserve, meublePartage, passage, aPortee, caser, derrierePorte, toutRanger, ouvrable, descelle, descendre, embarquer, maniable, nomDe, portes, poser, ranger } from './objets.ts';
import { comDe } from './communication.ts';
import { capot, deposer, eau, deposerBoite, deposerLigne, reposer, reposerBoite, reposerLigne } from './meca.ts';
import { equiper, garnir, revetir } from './habitacle.ts';
import { COUPS_KLAXON, PasPret, type Partie, type Session } from './partie.ts';
import { bordDeRoute, redresser } from './redresser.ts';
import { choisirPseudo } from './pseudos.ts';
import { outiller } from './recolte.ts';
import { acte, Refus, refuser } from './valide.ts';

const PORTEE = REACH + 0.8, DELAI_FOUILLE = 5 * 60_000;
type Suite = { why?: string; data?: unknown } | string | void;
/** Actions sans effet durable : on répond sans attendre la base. */
const LEGERES = new Set<Act['k']>(['dehors', 'recolter', 'capot', 'assoir', 'descendre', 'porte', 'module', 'pont', 'radio', 'emote', 'inviter', 'repondre', 'invitations', 'klaxon', 'troc', 'offre', 'verrou', 'annuler']);

/** m/s au-delà desquels un convoi roule pour de bon */ const LANCE = 5;
/** Celles qui peuvent emmener loin. */
const LOINTAINES = new Set<Act['k']>(['degager', 'rejoindre', 'revenir']);

export async function agir(p: Partie, s: Session, n: number, brut: unknown): Promise<ActResult> {
  const deja = s.actes.get(n); if (deja) return deja; // requête répétée : même réponse, aucun second effet
  const r = executer(p, s, n, brut); s.actes.set(n, r); if (s.actes.size > 256) s.actes.delete(s.actes.keys().next().value!); return r;
}
async function executer(p: Partie, s: Session, n: number, brut: unknown): Promise<ActResult> {
  s.credit = Math.min(30, s.credit + Math.max(0, p.t - s.creditA) * 0.012); s.creditA = p.t; if (s.credit < 1) return { n, ok: false, why: 'Doucement, une chose à la fois' }; s.credit--;
  try {
    const a = acte(brut), vu = a.k === 'ramasser' ? await p.decor.chercher(a) : null, x = a.k === 'ramasser' ? p.decor.prendre(s, vu) : await auSec(p, s, a), r: ActResult = { n, ok: true, ...(typeof x === 'string' ? { why: x } : x ?? {}) };
    if (!LEGERES.has(a.k)) try { await p.etat.sauver(); } catch (e) { console.error('Sauvegarde en échec, nouvel essai à venir :', (e as Error).message); r.why ??= 'C’est fait, mais la sauvegarde a du retard'; }
    if (a.k === 'confirmer' && r.data) p.trocs.livrer(r.data as never); return r;
  } catch (e) { if (e instanceof Refus) return { n, ok: false, why: e.message, ...(e.data !== undefined && { data: e.data }) }; console.error('Action en erreur :', e); return { n, ok: false, why: 'Le serveur n’a pas pu faire ça' }; }
}

/** Une action qui emmène loin attend que le sol y soit prêt, puis se refait en entier : elle est rejugée au moment où elle a lieu. */
async function auSec(p: Partie, s: Session, a: Act): Promise<Suite> {
  if (a.k === 'quete' && a.ordre === 'feuille') return p.quetes.regarder(s, a.id, a.item);
  if (!LOINTAINES.has(a.k)) return faire(p, s, a);
  const fin = Date.now() + 4500;
  // pris dans une paroi, un convoi est rejeté à toute vitesse un court instant : on le laisse se calmer avant de juger s'il roule
  if (a.k === 'degager' && s.siege?.seat === 0) for (const t = Date.now(), id = s.siege.module; p.allure(id) > LANCE && Date.now() - t < 800;) await new Promise((ok) => setTimeout(ok, 30));
  if (p.sessions.get(s.f.id) !== s || !s.liaison) refuser('Vous êtes parti entre-temps');
  for (let n = 0; ; n++) try { p.patient = n < 2; p.accepte = n > 0; return faire(p, s, a); } catch (e) { if (!(e instanceof PasPret)) throw e; p.patient = false; const L = e.ou; if (!await p.auPret(() => L.map((q) => p.pret(q)).every(Boolean), Math.max(0, fin - Date.now()))) n = 2; /* avant que le client ne cesse d'attendre sa réponse, à six secondes */ if (p.sessions.get(s.f.id) !== s || !s.liaison) refuser('Vous êtes parti entre-temps'); } finally { p.patient = p.accepte = false; }
}

// ---------------------------------------------------------------- aides
const module = (p: Partie, id: string): Module => { const m = p.etat.modules.get(id); return m?.actif ? m : refuser('Ce module n’est plus là'); };
function usage(p: Partie, s: Session, id: string) { const m = module(p, id); if (!p.droit(s.f.id, m)) refuser(`${m.e.name} appartient à ${nomDe(p, m.e.owner)}`); return m; }
function mien(p: Partie, s: Session, id: string) { const m = module(p, id); if (m.e.owner !== s.f.id) refuser(`Seul ${nomDe(p, m.e.owner)} peut faire ça`); if (m.e.travail) refuser(`${m.e.name} vous est confiée : elle se ramène telle quelle`); return m; }
const pres = (p: Partie, s: Session, m: Module, r = PORTEE) => { if (s.siege?.module !== m.e.id && s.walk.aboard !== m.e.id && p.distModule(p.posMonde(s), p.corps(m.e.id)!) > r) refuser('Approchez-vous'); };
const arrete = (p: Partie, m: Module, quoi = 'Arrêtez d’abord le convoi') => { if (p.vitesse(m.e.id) > 0.6) refuser(quoi); if (p.bac.enTraversee(m.e.id)) refuser('Attendez l’accostage'); };
const objet = (p: Partie, id: string): ItemEnt => { const i = p.etat.objets.get(id) ?? refuser('Cet objet n’est plus là'); p.departs.arrive(p.etat.porteur(i).id); return i; };
/** Sur soi : dans une poche, sur le dos ou dans le sac qu'on porte. */
const surMoi = (p: Partie, i: ItemEnt, j: string) => surSoi(p.etat.porteur(i), j);
const enMain = (i: ItemEnt, s: Session) => i.loc.at === 'main' && i.loc.player === s.f.id;
/** Objet tenu, ou posé à portée et qu'on a le droit de manier. */
function saisissable(p: Partie, s: Session, id: string) {
  const i = objet(p, id); if (enMain(i, s)) return i; if (i.loc.at === 'main') refuser(`${i.fret?.feuille ? 'La feuille' : itemDef(i.def).label} est dans les mains de ${nomDe(p, i.loc.player)}`); const l = p.etat.porteur(i).loc; if (l.at === 'poche' || l.at === 'dos') return l.player === s.f.id ? i : refuser(`C’est dans les affaires de ${nomDe(p, l.player)}`); if (l.at === 'main') refuser('Posez d’abord le meuble'); if (l.at === 'consigne' || l.at === 'installe') refuser('Cet objet n’est pas à portée');
  if (l.at === 'module') { const m = module(p, l.module); if (!p.droit(s.f.id, m)) refuser(`${m.e.name} appartient à ${nomDe(p, m.e.owner)}`); }
  if (l.at === 'casier') ouvrable(p, s, module(p, l.module), l.casier); else if (!aPortee(p, s, i, PORTEE)) refuser('Trop loin'); if (!maniable(p, s.f.id, i)) refuser(i.owner && reserve(i) && meublePartage(p, i)?.partage!.groupe ? `${nomDe(p, i.owner)} garde cet objet rare pour soi` : `C’est à ${nomDe(p, i.owner)}`); return i;
}
/** Un établi : le garage, ou une remorque atelier garée à côté. */
function atelier(p: Partie, s: Session) {
  return !!auGarage(p.posMonde(s), 12) || remorqueAtelier(p, s);
}
/** Un atelier roulant garé à côté vaut un garage complet, pont compris : on dépanne un ami au bord de la route. */
function remorqueAtelier(p: Partie, s: Session) {
  const w = p.posMonde(s); for (const m of p.etat.modules.values()) if (m.actif && m.e.spec.kind === 'atelier' && p.droit(s.f.id, m) && p.distModule(w, p.corps(m.e.id)!) < 25 && p.vitesse(m.e.id) < 0.5) return true; return false;
}
const auSol = (p: Partie, m: Module) => { if (p.ponts.tient(m.e.id)) refuser(`${m.e.name} est sur le pont élévateur : baissez-le d’abord`); };
/** Forme, peinture, pièces, restauration et redressage : seulement sur le véhicule posé sur le pont élévateur, ou près d'une remorque atelier. */
function travail(p: Partie, s: Session, m: Module, /** remettre en état ou monter une pièce : seul cas permis au sol, quand un autre occupe le pont */ reparer = false) {
  const w = p.posMonde(s), l = p.ponts.pose(m.e.id), nom = m.e.name; if (l && Math.hypot(w[0] - l.p.x, w[2] - l.p.z) < 14 || remorqueAtelier(p, s) || reparer && p.ponts.prisParAutrui(s, m)) return;
  if (l) refuser(`${nom} est sur le pont : approchez-vous pour y travailler`); const q = p.ponts.proche(w, 60); if (!q) return refuser(`Il faut poser ${nom} sur le pont élévateur d’un garage, ou travailler près d’une remorque atelier`);
  const c = p.ponts.charge(q); if (!reparer && p.ponts.prisParAutrui(s, m)) refuser('Le pont est pris : au sol, on répare et on remonte une pièce. Peinture, forme et intérieur attendent le pont'); if (c.module) refuser(c.module === m.e.id ? 'Attendez l’arrêt complet' : `Le pont du garage porte ${p.etat.modules.get(c.module)!.e.name} : libérez-le, puis avancez-y ${nom}`);
  refuser(c.approche?.id === m.e.id ? `${nom} n’est pas bien posé sur le pont : ${c.approche.why}` : `Avancez ${nom} sur le pont élévateur du garage, roues sur les deux chemins`);
}
const payer = (p: Partie, f: Fiche, credits: number, mat: number, genre: string, reference: string) => { if (f.credits < credits) refuser(`Il faut ${credits} crédits, vous en avez ${f.credits}`); if (f.mat < mat) refuser(`Il faut ${mat} matériaux, vous en avez ${f.mat}. La casse en regorge`); if (credits || mat) p.etat.solde(f, -credits, -mat, { genre, reference }); p.moi(f); };
const recevoir = (p: Partie, s: Session, i: ItemEnt) => { if (!p.etat.tenu(s.f.id) && !(s.siege?.seat === 0)) { s.origine = null; p.deplacer(i, { at: 'main', player: s.f.id }); return ''; } p.deplacer(i, { at: 'consigne', player: s.f.id }); return ', rangé au dépôt'; };

/** Prend un objet à portée. `vers` : droit dans une poche ou sur le dos, les mains gardent ce qu'elles tiennent. */
function saisir(p: Partie, s: Session, id: string, vers?: ItemLoc): string | void {
  const e = p.etat, f = s.f;
  const secret = p.secrets.prendre(s, id, refuser, (i) => recevoir(p, s, i)); if (secret !== false) return secret || undefined;
  const i = saisissable(p, s, id); if (enMain(i, s)) return; if (i.loc.at === 'dos') refuser('Ôtez d’abord le sac'); if (surMoi(p, i, f.id)) { if (e.tenu(f.id)) refuser('Vous avez déjà les mains pleines'); s.origine = null; p.deplacer(i, { at: 'main', player: f.id }); return; } descelle(i); if (!vers && e.tenu(f.id)) refuser('Vous avez déjà les mains pleines'); const ou = e.porteur(i).loc, m = ou.at === 'module' ? e.modules.get(ou.module)! : null;
  if (deplie(i)) refuser('Repliez-le d’abord'); if (s.siege?.seat === 0 && Math.max(...itemSize(i)) > 0.53) refuser('Trop encombrant au volant');
  if (m && s.walk.aboard !== m.e.id && aPorte(m.e.spec) && !m.e.state.door) refuser('La porte est fermée');
  if (i.def === 'demibatterie' && !i.owner && !p.bac.peutPrendre(f.id)) refuser('Laissez-en pour les autres : deux par personne');
  if (m && i.loc.at === 'module' && surPlanche(m.e.spec.kind, i.def, i.loc.p) && p.vitesse(m.e.id) > 1.5) refuser('Attendez l’arrêt');
  if (i.butin) p.butin.peutPrendre(s, i); if (vers) { i.state.open = false; i.state.on = false; } // plus rien ne refuse : ce qui se range s'éteint
  let dit: string | void = undefined; if (i.butin) { const dans = i.loc.at === 'meuble'; dit = p.butin.pris(s, i); if (dans) { i.owner = f.id; e.mouvement({ genre: 'trouvaille', joueur: f.id, bien: i.id, vers: f.id }); p.deplacer(i, vers ?? { at: 'main', player: f.id }); if (!vers) s.origine = null; return dit; } }
  const g = meublePartage(p, i); if (g) passage(p, g, f.id, i, -1);
  if (!i.fret && i.owner && i.owner !== f.id && g) i.emprunt = { q: f.id, t: Date.now(), m: g.id }; // il s'y rendra ; `deplacer` note le reste
  if (!vers) s.origine = i.loc; descendre(p, i); if (!i.owner && !i.fret) { i.owner = f.id; e.mouvement({ genre: 'trouvaille', joueur: f.id, bien: i.id, vers: f.id }); } p.deplacer(i, vers ?? { at: 'main', player: f.id }); return dit;
}

function faire(p: Partie, s: Session, a: Act): Suite {
  const f = s.f, e = p.etat; if (s.chute && !['radio', 'emote', 'reglage', 'avatar', 'pseudo', 'annuler', 'degager'].includes(a.k)) refuser('Relevez-vous d’abord');
  switch (a.k) {
    // ------------------------------------------------------------ se déplacer
    case 'assoir': {
      const m = usage(p, s, a.module), b = p.corps(a.module)!, q = b.lay.seats[a.seat] ?? refuser('Ce siège n’existe pas'), o = p.occupant(a.module, a.seat); if (o === s) return; auSol(p, m); if (o) refuser(o.liaison ? `Place occupée par ${o.f.name}` : `${o.f.name} revient peut-être, un instant`); if (q.driver && !p.volant(f.id, m)) refuser(`${nomDe(p, m.e.owner)} garde le volant : montez côté passager`);
      if (s.siege?.module !== a.module) { if (p.vitesse(a.module) > 1.5) refuser('Attendez l’arrêt'); const w = p.posMonde(s), d = p.poseSiege(b, a.seat); if (Math.hypot(w[0] - d[0], w[2] - d[2]) > PORTEE && p.distModule(w, b) > 1.6) refuser('Trop loin'); }
      const i = e.tenu(f.id); if (q.driver && i && Math.max(...itemSize(i)) > 0.53) refuser('Posez d’abord ce que vous tenez');
      s.siege = { module: a.module, seat: a.seat }; s.walk.aboard = null; s.walk.vy = 0; s.yaw = 0; s.cmd = [q.driver && p.vitesse(a.module) < 0.3 ? 8 : 0, 0, 0, 0, 0, 0]; if (q.driver && (m.e.state.coffre || m.e.state.gants)) { delete m.e.state.coffre; delete m.e.state.gants; p.majModule(m); } if (q.driver) p.dernierPilote.set(p.sim.head(a.module)!.id, f.id); e.sale('joueurs', f.id); void m; return;
    }
    case 'descendre': {
      const k = s.siege?.module ?? s.walk.aboard ?? refuser('Vous êtes déjà à pied'); if (p.vitesse(k) > 1.5 && !p.bac.enTraversee(k)) refuser('Attendez l’arrêt'); const etait = s.siege;
      if (!p.sortir(s)) refuser('Pas la place de descendre ici'); e.sale('joueurs', f.id); if (etait?.seat === 0) { const m = e.modules.get(k)!; if (!m.e.state.parked) { m.e.state.parked = true; p.majModule(m); } } return;
    }
    case 'entrer': {
      const m = usage(p, s, a.module), b = p.corps(a.module)!, d = b.lay.door, ins = b.lay.inside; if (!aPorte(m.e.spec) || !d || !ins) return refuser('On n’entre pas là-dedans'); if (s.walk.aboard === m.e.id) return; if (s.siege) refuser('Descendez d’abord'); auSol(p, m);
      pres(p, s, m); if (p.vitesse(a.module) > 0.6) refuser('Attendez l’arrêt'); if (!m.e.state.door) { m.e.state.door = true; p.majModule(m); }
      s.walk = { p: d.side === 'droite' ? [ins.x1 - 0.42, solDe(b.lay), d.at] : [d.x ?? 0, solDe(b.lay), ins.z0 + 0.42], vy: 0, ground: true, crouch: false, aboard: m.e.id }; s.yaw = wrap(s.yaw - yawOf(p.sim.pose(b).q)); e.sale('joueurs', f.id); return;
    }
    case 'degager': return degager(p, s);
    case 'voler': return seposer(p, s, a.p);
    case 'rejoindre': return rejoindre(p, s, a.player);
    case 'revenir': {
      const r = f.retour ?? refuser('Vous êtes déjà chez vous'); if (s.siege && p.vitesse(s.siege.module) > 1.5) refuser('Attendez l’arrêt'); lacherAutrui(p, s); { const m = e.modules.get(r.s.seat?.module ?? ''); p.exiger(m?.actif ? p.sim.pose(p.corps(m.e.id)!).p : r.monde); } f.retour = null; f.hosted = null; const w = r.s;
      const m = w.seat ? e.modules.get(w.seat.module) : null; if (m?.actif && p.droit(f.id, m) && !p.ponts.tient(m.e.id) && !p.occupant(m.e.id, w.seat!.seat)) { s.siege = { ...w.seat! }; s.walk.aboard = null; s.yaw = w.yaw; } else p.mettreAPied(s, p.placeSure(r.monde), r.cap);
      p.chargerSol(p.posMonde(s)); p.moi(f); return 'Retour à votre convoi';
    }
    // ------------------------------------------------------------ modules
    case 'porte': { const m = usage(p, s, a.module); pres(p, s, m); if (a.open && p.vitesse(a.module) > 1.2) refuser('Pas en roulant'); if (m.e.state.door !== a.open) { m.e.state.door = a.open; p.majModule(m); } return; }
    case 'module': {
      const m = usage(p, s, a.module), st = m.e.state; pres(p, s, m); if (a.set.deployed !== undefined) { if (isCar(m.e.spec.kind)) refuser('Rien à déployer ici'); if (a.set.deployed) { arrete(p, m); auSol(p, m); } st.deployed = a.set.deployed; }
      if (a.set.curtain !== undefined) { if (!isBox(m.e.spec.kind)) refuser('Il n’y a pas de rideau'); st.curtain = a.set.curtain; } if (a.set.lamp !== undefined) st.lamp = a.set.lamp;
      if (a.set.vitreG !== undefined || a.set.vitreD !== undefined) { if (!isCar(m.e.spec.kind)) refuser('Il n’y a pas de vitre à baisser'); if (s.siege?.module !== m.e.id) refuser('La manivelle est à l’intérieur : montez à bord'); if (a.set.vitreG !== undefined) st.vitreG = a.set.vitreG; if (a.set.vitreD !== undefined) st.vitreD = a.set.vitreD; }
      // ouvrir demande d'être à la bonne place ; refermer, seulement d'être encore à côté
      for (const cle of ['gants', 'coffre'] as const) { const v = a.set[cle]; if (v === undefined) continue; if (v) { ouvrable(p, s, m, cle); st[cle] = true; } else delete st[cle]; }
      p.majModule(m); return;
    }
    case 'atteler': return atteler(p, s, a.front, a.rear);
    case 'deteler': {
      const r = module(p, a.rear), av = r.e.tow ? e.modules.get(r.e.tow) : null; if (!av) return refuser('Cette remorque est déjà libre'); if (!p.droit(f.id, r) && av.e.owner !== f.id) refuser(`${r.e.name} appartient à ${nomDe(p, r.e.owner)}`);
      arrete(p, r); pres(p, s, r, PORTEE + 1.5); p.sim.unhitch(r.e.id); r.e.tow = null; r.e.state.parked = true; p.sim.wake(av.e.id); p.sim.wake(r.e.id); p.majModule(r); return `${r.e.name} est dételée`;
    }
    case 'pont': return p.ponts.commander(s, a.pont, a.ordre);
    case 'amener': return p.ponts.amener(s, a.pont, mien(p, s, a.module));
    case 'plan': return plan(p, s, a.module, a.rev, a.spec);
    case 'fresque': {
      // près d'un atelier roulant, tout le convoi d'un coup ; sur le pont, l'élément posé, à sa place dans la fresque : on fait avancer le suivant
      const cible = module(p, a.module), c = e.convoi(a.module), tout = remorqueAtelier(p, s); if (tout ? !c.some((m) => m.e.owner === f.id) : cible.e.owner !== f.id) refuser('Ce convoi n’est pas à vous'); arrete(p, c[0]!); if (!tout) travail(p, s, cible); let x = 0; const debuts = c.map((m, i) => { const d = x; x += m.e.spec.len + (i < c.length - 1 ? 1.21 : 0); return d; }); let n = 0;
      c.forEach((m, i) => { if (m.e.owner !== f.id || m.e.travail || !tout && m !== cible) return; n++; m.e.spec.paint.mural = a.motif && { motif: a.motif, colors: [...a.colors], phase: debuts[i]!, total: x }; p.majModule(m, true); }); return !a.motif ? 'Fresque effacée' : tout || c.length === 1 ? `Fresque peinte sur ${n} module${n > 1 ? 's' : ''}` : `Fresque peinte sur ${cible.e.name}. Avancez l’élément suivant sur le pont pour la continuer`;
    }
    case 'construire': return construire(p, s, a);
    case 'acces': {
      const m = mien(p, s, a.module); m.e.access = a.access; if (a.conduite && isCar(m.e.spec.kind)) { if (a.conduite === a.access) delete m.e.conduite; else m.e.conduite = a.conduite; } const intrus = p.aBord(m.e.id).filter((q) => !p.droit(q.f.id, m)); if (intrus.length && p.vitesse(m.e.id) > 0.6) refuser('Arrêtez-vous pour laisser descendre vos passagers');
      for (const q of intrus) { p.sortir(q); p.info(q.f.id, `${f.name} referme ${m.e.name}`); } p.majModule(m); for (const i of e.toutDe(m.e.id)) if (e.porteur(i).loc.at === 'casier') p.portee.dire(i); return { moi: 'Réservé à vous', amis: 'Ouvert à vos amis', tous: 'Ouvert à tous' }[a.access];
    }
    case 'nommer': { const m = mien(p, s, a.module); m.e.name = a.name; p.majModule(m); return; }
    // ------------------------------------------------------------ restaurer
    case 'restaurer': {
      const m = mien(p, s, a.module), q = m.e.parts[a.slot] ?? refuser('Pas de pièce à cet endroit'); if (a.slot === 'moteur' && m.e.meca && !m.e.meca.moteur) refuser('La baie moteur est vide'); pres(p, s, m, 6); arrete(p, m); travail(p, s, m, true); if (q.cond >= 0.995) refuser(`${SLOT_LABEL[a.slot]} : comme neuf`);
      const c = restoreCost(a.slot, q); payer(p, f, c.credits, c.mat, 'restauration', `${m.e.id} ${a.slot}`); q.cond = Math.min(1, Math.round((q.cond + RESTORE_STEP) * 100) / 100);
      if (p.etat.noter(f, 'retape', 'Premier coup de clé sur le fourgon hérité.')) p.moi(f);
      const fini = q.cond >= 0.85 && q.color && !q.peinte; if (fini) q.color = null; if (a.slot === 'moteur' && m.e.meca) { const k = m.e.meca; k.moteur!.cond = q.cond; if (k.boite) k.boite.cond = Math.min(1, k.boite.cond + RESTORE_STEP); } p.sim.setParts(m.e.id, m.e.parts); p.majModule(m, true); return `${SLOT_LABEL[a.slot]} : ${Math.round(q.cond * 100)} %${fini ? ', remis à la teinte du véhicule' : ''}`;
    }
    case 'monter': {
      const m = mien(p, s, a.module), o = objet(p, a.item), i = /* rangée dans son propre convoi : à portée d'atelier, sans aller la chercher derrière l'attelage */ o.owner === f.id && o.loc.at === 'module' && e.convoi(m.e.id).some((c) => c.e.owner === f.id && o.loc.at === 'module' && c.e.id === o.loc.module) ? o : saisissable(p, s, a.item), q = i.part ?? refuser('Ça ne se monte pas'); pres(p, s, m, 6); arrete(p, m); travail(p, s, m, true); if (i.owner !== f.id) refuser(`C’est à ${nomDe(p, i.owner)}`);
      if (q.slot !== a.slot || !slotsOf(m.e.spec.kind).includes(a.slot)) refuser(`Cette pièce est faite pour : ${SLOT_LABEL[q.slot].toLowerCase()}`); const v = m.e.parts[a.slot]!; if (a.slot === 'moteur' && m.e.meca && !m.e.meca.moteur) refuser('La baie moteur est vide');
      // échange standard : l'ancienne pièce prend la place de la nouvelle, rien ne se perd
      m.e.parts[a.slot] = { cond: q.cond, color: q.color, origin: i.tag.origin }; i.part = { slot: a.slot, cond: v.cond, color: v.color ?? m.e.spec.paint.base }; i.color = i.part.color; i.tag.origin = v.origin; if (p.etat.noter(f, 'retape', 'Premier coup de clé sur le fourgon hérité.')) p.moi(f); p.sim.setParts(m.e.id, m.e.parts); p.majModule(m, true); p.majObjet(i); return `${SLOT_LABEL[a.slot]} en place. L’ancienne pièce vous reste`;
    }
    case 'fouiller': return fouiller(p, s, a.spot);
    case 'reparer': {
      const m = module(p, a.module); if (m.e.owner !== f.id && !(p.droit(f.id, m) && e.joueurs.get(m.e.owner)?.friends.includes(f.id))) refuser(`${m.e.name} appartient à ${nomDe(p, m.e.owner)}`); pres(p, s, m, 6); arrete(p, m); travail(p, s, m, true); const n = m.e.marks.length;
      if (a.mark === null) m.e.marks = m.e.marks.filter((k) => k.keep); else m.e.marks = m.e.marks.filter((k) => k.id !== a.mark); if (n === m.e.marks.length) return refuser(n ? 'Il ne reste que des marques gardées exprès' : 'Rien à redresser'); p.majModule(m); return 'C’est redressé';
    }
    case 'garder': { const m = mien(p, s, a.module), k = m.e.marks.find((q) => q.id === a.mark) ?? refuser('Cette marque a disparu'); k.keep = !k.keep; p.majModule(m); return k.keep ? 'C’était déjà là' : 'Cette marque pourra être redressée'; }
    // ------------------------------------------------------------ objets
    case 'prendre': return saisir(p, s, a.item);
    case 'poser': { const i = objet(p, a.item); if (!enMain(i, s)) refuser('Vous ne tenez pas cet objet'); const mot = poser(p, s, i, a); s.origine = null; const rendu = i.ramasse && i.owner === f.id ? p.decor.rendre(i) : undefined; return rendu ?? mot; }
    case 'empocher': {
      const i = saisissable(p, s, a.item); if (surMoi(p, i, f.id)) return refuser('C’est déjà sur vous'); if (i.fret || i.def === 'demibatterie') return refuser(i.fret ? 'La charge confiée se porte à la main ou en véhicule' : 'Le fret du bac voyage par la route'); if (i.owner && i.owner !== f.id) return refuser(`C’est à ${nomDe(p, i.owner)}`); const place = placeSurSoi(e.objets.values(), f.id, i); if ('non' in place) return refuser(place.non);
      const vers: ItemLoc = place.at === 'poche' ? { at: 'poche', player: f.id, rang: place.rang } : { at: 'meuble', meuble: place.sac.id, rang: place.rang }; let dit: string | void = undefined;
      if (enMain(i, s)) { s.origine = null; i.state.open = false; i.state.on = false; p.deplacer(i, vers); } else dit = saisir(p, s, i.id, vers); return dit ?? (place.at === 'poche' ? 'Dans votre poche' : 'Dans votre sac');
    }
    case 'porter': {
      const i = saisissable(p, s, a.item); if (!estSac(i.def)) refuser('Ça ne se porte pas sur le dos'); if (i.loc.at === 'dos') return; if (i.owner && i.owner !== f.id) refuser(`C’est à ${nomDe(p, i.owner)}`); if (surLeDos(e.objets.values(), f.id)) refuser('Vous portez déjà un sac'); if (s.siege) refuser('Levez-vous d’abord');
      const vers: ItemLoc = { at: 'dos', player: f.id }; if (enMain(i, s)) { s.origine = null; p.deplacer(i, vers); return 'Sac sur le dos'; } return saisir(p, s, i.id, vers) ?? 'Sac sur le dos';
    }
    case 'toutranger': return toutRanger(p, s, PORTEE);
    case 'oter': { const i = surLeDos(e.objets.values(), f.id) ?? refuser('Vous ne portez pas de sac'); if (e.tenu(f.id)) refuser('Vous avez déjà les mains pleines'); if (s.siege?.seat === 0) refuser('Pas en conduisant'); s.origine = null; p.deplacer(i, { at: 'main', player: f.id }); return; }
    case 'ramasser': return refuser('Action inconnue'); // traitée plus haut : la graine se consulte hors de la simulation
    case 'embarquer': return embarquer(p, s, objet(p, a.item), a.module);
    case 'utiliser': return utiliser(p, s, a.item, a.set);
    case 'teinter': { const i = saisissable(p, s, a.item); if (i.owner !== f.id) refuser(i.owner ? `C’est à ${nomDe(p, i.owner)}` : 'Prenez-le d’abord'); if (i.def === 'demibatterie' || i.def === 'sherlock') refuser('Ça ne se teinte pas'); if (i.color === a.color) return; i.color = a.color; if (i.part) i.part.color = a.color; i.tag.restored++; p.majObjet(i); return; }
    case 'consigne': {
      const i = objet(p, a.item); if (i.owner !== f.id) refuser(i.owner ? `C’est à ${nomDe(p, i.owner)}` : 'Prenez-le d’abord'); if (i.def === 'demibatterie') refuser('Le fret du bac voyage par la route'); if (i.loc.at === 'consigne') return; descelle(i); if (i.loc.at === 'installe') refuser('Il est installé'); if (i.loc.at === 'main' && i.loc.player !== f.id) refuser(`${nomDe(p, i.loc.player)} l’a en main`);
      const moi = surMoi(p, i, f.id); if (!moi && i.loc.at === 'meuble' && !p.posObjet(i)) refuser('Son meuble est déjà au dépôt, ou dans des mains'); { const l = e.porteur(i).loc; if (l.at === 'casier') { p.departs.arrive(l.module); const m = e.modules.get(l.module); if (m?.actif) ouvrable(p, s, m, l.casier); } } if (!moi && (i.loc.at === 'module' || i.loc.at === 'meuble') && !aPortee(p, s, i, PORTEE)) refuser('Trop loin'); if (i.state.open) i.state.open = false; descendre(p, i); if (enMain(i, s)) s.origine = null; p.deplacer(i, { at: 'consigne', player: f.id }); return 'Rangé au dépôt';
    }
    case 'dehors': return { data: p.departs.lister(s) };
    case 'ramener': return p.departs.ramener(s, a.biens, a.payer, !!aireSure(p.posMonde(s), 6) || atelier(p, s));
    case 'sortir': { const i = objet(p, a.item), l = e.porteur(i).loc; if (l.at !== 'consigne' || l.player !== f.id) refuser('Cet objet n’est pas dans votre dépôt'); if (e.tenu(f.id)) refuser('Vous avez déjà les mains pleines'); if (!aireSure(p.posMonde(s), 6) && !atelier(p, s)) refuser('Le dépôt se retire sur une aire, au garage, au motel ou au quai'); s.origine = null; p.deplacer(i, { at: 'main', player: f.id }); return; }
    case 'ranger': {
      const q = saisissable(p, s, a.meuble), i = saisissable(p, s, a.item); if (q.loc.at === 'main') refuser('Posez d’abord le meuble');
      for (const l of [e.porteur(i).loc, q.loc]) if (derrierePorte(p, s, l)) refuser('La porte est fermée');
      ranger(p, s, i, q); return;
    }
    case 'partage': {
      const m = objet(p, a.meuble); if (!rangeDe(m.def) || estSac(m.def)) refuser('Seul un meuble de rangement se partage'); if (m.owner !== f.id) refuser('Seul son propriétaire en décide'); if (a.groupe && a.a === 'moi') refuser('Un dépôt de groupe s’ouvre au moins aux amis');
      const vus = m.partage?.vus; m.partage = { a: a.a, ...(a.groupe && { groupe: true as const }), ...(vus && { vus }) }; p.majObjet(m); if (!a.groupe) rendreAuxAutres(p, m); return a.groupe ? 'Dépôt de groupe : chacun garde ses objets et les prête' : a.a === 'moi' ? 'Vous seul pouvez vous servir' : a.a === 'tous' ? 'Tout le monde peut se servir, et rend ce qu’il emprunte' : 'Vos amis peuvent se servir, et rendent ce qu’ils empruntent';
    }
    case 'rappeler': return rappeler(p, s, objet(p, a.item));
    case 'preter': { const i = objet(p, a.item); if (i.owner !== f.id) refuser(`C’est à ${nomDe(p, i.owner)}`); if (a.on) i.prete = true; else delete i.prete; p.majObjet(i); return a.on ? 'Le groupe peut s’en servir' : 'Vous seul pouvez vous en servir'; }
    case 'donner': { const i = saisissable(p, s, a.item); return donner(p, s, i, objet(p, a.meuble)); }
    case 'passages': { const m = objet(p, a.meuble); if (m.owner !== f.id) refuser('Seul son propriétaire peut le savoir'); return { data: (m.partage?.vus ?? []).map((q) => ({ nom: q.q === f.id ? 'Vous' : nomDe(p, q.q), objet: q.o, sens: q.s, le: q.t })).reverse() }; }
    case 'caser': return caser(p, s, saisissable(p, s, a.item), module(p, a.module), a.casier);
    case 'signer': { const i = saisissable(p, s, a.item); if (i.owner !== f.id) refuser('Seul son propriétaire signe l’étiquette'); const t = i.tag, l = (t.signataires ??= t.signed.map(() => '')), k = l.findIndex((q, n) => q === f.id || !q && t.signed[n] === f.name); if (k >= 0) { t.signed.splice(k, 1); l.splice(k, 1); } else { if (l.length >= 12) { t.signed.shift(); l.shift(); } t.signed.push(f.name); l.push(f.id); } p.majObjet(i); return k >= 0 ? 'Votre nom est effacé' : 'Étiquette signée'; }
    case 'fabriquer': {
      if (a.def === 'demibatterie' || a.def === 'sherlock' || a.def === 'piece' || estSecret(a.def) || estAvertisseur(a.def) || estFixe(a.def)) refuser('Ça ne se fabrique pas'); if (!atelier(p, s)) refuser('Il faut un établi : au garage, ou près d’une remorque atelier'); let n = 0; for (const i of e.objets.values()) if (i.owner === f.id && !i.ramasse) n++; if (n >= 200) refuser('Vous avez déjà deux cents objets');
      const c = craftCost(a.def); payer(p, f, c.credits, c.mat, 'fabrication', a.def); const d = itemDef(a.def), piece = etatNeuf(a.def), i = e.creerObjet(a.def, f.id, { at: 'consigne', player: f.id }, d.color, piece ? 'Échange standard' : 'Fait main', piece ? { meca: piece } : {}); return `${d.label} : ${c.credits} crédits, ${c.mat} matériaux${recevoir(p, s, i)}`;
    }
    case 'batterie': { const i = saisissable(p, s, a.item); if (i.owner && i.owner !== f.id) refuser(`C’est à ${nomDe(p, i.owner)}`); return p.bac.installer(s, i); }
    case 'examiner': return examiner(p, s, a.what);
    // ------------------------------------------------------------ soi et les autres
    case 'avatar': f.avatar = a.avatar; p.moi(f); p.diffuser('player', e.public(f, true), (q) => q !== s); return;
    case 'pseudo': { const v = choisirPseudo(e, f, a.name); if (!v) return; p.montrerNoms(v); p.moi(f); p.diffuser('player', e.public(f, true), (q) => q !== s); comDe(p)?.renommer(f.id); return `Vous voilà ${f.name}`; }
    case 'reglage': if (a.set.calm !== undefined) f.calm = a.set.calm; if (a.set.stunt !== undefined) f.stunt = a.set.stunt; p.moi(f); p.diffuser('player', e.public(f, true), (q) => q !== s); p.chocs.regler(); return;
    case 'mot': {
      const m = module(p, a.module), l = m.e.mots ?? [];
      if (a.t === null) { if (m.e.owner !== f.id) refuser('Ces mots ne sont pas pour vous'); if (l.length) { m.e.mots = []; p.majModule(m); } return; }
      if (m.e.owner === f.id) refuser('C’est votre propre convoi'); if (s.siege || s.walk.aboard) refuser('Descendez laisser un mot'); if (!isCar(m.e.spec.kind)) refuser('Un mot se glisse sous un essuie-glace'); pres(p, s, m); arrete(p, m, 'Attendez qu’il soit garé'); if (comDe(p)?.bloque(f.id, m.e.owner)) refuser('Vous ne pouvez pas laisser de mot ici');
      const autres = l.filter((q) => q.de !== f.id); m.e.mots = [...autres.slice(-7), { de: f.id, nom: f.name, t: a.t, le: Date.now() }]; p.majModule(m); if (autres.length === l.length) p.info(m.e.owner, `${f.name} a laissé un mot sur ${m.e.name}`); return l.length > autres.length ? 'Votre mot est remplacé' : 'Mot glissé sous l’essuie-glace';
    }
    case 'radio': comDe(p)?.radio(s, a.text); return;
    case 'klaxon': { // on salue, on prévient, on n'assourdit pas : cinq coups d'affilée, puis un par seconde. Le coup de trop reste chez celui qui le donne
      const h = s.klaxon; if (!a.on) { if (h.module) p.evenement({ k: 'klaxon', module: h.module, on: false }, p.posMonde(s), 300); h.module = null; return; }
      if (s.siege?.seat !== 0) return; h.n = Math.min(COUPS_KLAXON, h.n + (p.t - h.a) / 1000); h.a = p.t; if (h.n < 1) return; h.n--; h.module = s.siege.module; p.evenement({ k: 'klaxon', module: h.module, on: true }, p.posMonde(s), 300); return;
    }
    case 'lever': s.lit = null; return;
    case 'coucher': {
      if (s.siege) refuser('Levez-vous du siège d’abord'); if (e.tenu(f.id)) refuser('Posez d’abord ce que vous tenez'); if (p.couche(s)) return;
      const pris = (cle: string) => [...p.sessions.values()].find((o) => o !== s && p.couche(o) && o.lit!.cle === cle), prendre = (cle: string, item: ItemEnt | null, q: Vec3, yaw: number, creux?: true) => { s.lit = { cle, item: item?.id ?? null, loc: item ? JSON.stringify(item.loc) : '', p: q, yaw: wrap(yaw), aboard: s.walk.aboard, de: [...s.walk.p], libre: false, ...(creux && { creux }) }; };
      if (a.item) {
        const i = objet(p, a.item), l = i.loc, places = couchagesDe(i); if (!places.length) refuser(itemDef(i.def).open ? 'Dépliez-le d’abord' : 'On ne dort pas là-dessus'); if (l.at !== 'module' && l.at !== 'monde') return refuser('Posez-le d’abord'); if (!aPortee(p, s, i, PORTEE)) refuser('Trop loin');
        if ((l.at === 'module' ? l.module : null) !== s.walk.aboard) refuser(l.at === 'module' ? 'Montez d’abord à bord' : 'Descendez d’abord'); const n = places.findIndex((_, k) => !pris(`${i.id}/${k}`)); if (n < 0) return refuser(`${pris(`${i.id}/0`)!.f.name} y est déjà`);
        const { p: c, yaw, creux } = places[n]!, k = Math.cos(l.yaw), z = Math.sin(l.yaw); prendre(`${i.id}/${n}`, i, [l.p[0] + c[0] * k + c[2] * z, l.p[1] + c[1], l.p[2] - c[0] * z + c[2] * k], l.yaw + yaw, creux); return;
      }
      if (s.walk.aboard) refuser('Descendez d’abord'); const w = p.posMonde(s), l = litsBatis(w[0], w[2]).find((q) => q.id === a.lit) ?? refuser('Ce lit n’est plus là'); if (Math.hypot(l.p[0] - w[0], l.p[2] - w[2]) > PORTEE || Math.abs(l.p[1] - w[1]) > 1.6) refuser('Trop loin'); const o = pris(l.id); if (o) refuser(`${o.f.name} y est déjà`); prendre(l.id, null, l.p, l.yaw); return;
    }
    case 'emote': s.emote = p.t + 3000; p.evenement({ k: 'emote', player: f.id, emote: a.emote }, p.posMonde(s), 250); return;
    case 'inviter': return { data: p.duos.inviter(s, a.joueur, a.geste) };
    case 'repondre': p.duos.repondre(s, a.invitation, a.oui); return;
    case 'invitations': p.duos.recevoir(s, a.recevoir); return;
    case 'troc': return { data: p.trocs.proposer(s, a.with) };
    case 'offre': p.trocs.offrir(a.trade, f.id, a.offer); return;
    case 'verrou': p.trocs.verrouiller(a.trade, f.id, a.on); return;
    case 'confirmer': { const r = p.trocs.confirmer(a.trade, f.id); return r ? { why: 'Échange conclu', data: r } : 'On attend la confirmation de l’autre'; }
    case 'annuler': p.trocs.annuler(a.trade, f.id); return;
    // ------------------------------------------------------------ récolte
    case 'recolter': return p.recolte.commencer(s, a.gisement);
    case 'vrac': { const m = usage(p, s, a.module); pres(p, s, m); return p.recolte.vrac(s, m, a.sens); }
    case 'transformer': if (!atelier(p, s)) refuser('Il faut un établi : au garage, ou près d’une remorque atelier'); return p.recolte.transformer(s, a.quoi, a.n);
    // ------------------------------------------------------------ sous le capot
    case 'capot': { const m = usage(p, s, a.module); return capot(p, s, m, a.open); }
    case 'deposer': { const m = usage(p, s, a.module); return a.quoi === 'echappement' ? deposerLigne(p, s, m) : a.quoi === 'boite' ? deposerBoite(p, s, m, () => travail(p, s, m)) : deposer(p, s, m, a.quoi, () => travail(p, s, m)); }
    case 'reposer': { const m = usage(p, s, a.module); const i = objet(p, a.item); return i.def === LIGNE_ECHAPPEMENT ? reposerLigne(p, s, m, i) : pieceMeca(i.def)?.genre === 'boite' ? reposerBoite(p, s, m, i, () => travail(p, s, m)) : reposer(p, s, m, i, () => travail(p, s, m)); }
    // ------------------------------------------------------------ habitacle
    case 'equiper': { const m = mien(p, s, a.module); pres(p, s, m, 6); arrete(p, m); travail(p, s, m); return equiper(p, s, m, a.place, a.item); }
    case 'teindre': { const m = mien(p, s, a.module), q = m.e.parts[a.slot] ?? refuser('Pas de pièce à cet endroit'); pres(p, s, m, 6); arrete(p, m); travail(p, s, m); q.color = a.color; if (a.color) q.peinte = true; else delete q.peinte; p.majModule(m, true); return `${SLOT_LABEL[a.slot]} : ${a.color ? 'repeint' : 'à la teinte du véhicule'}`; }
    case 'garnir': { const m = mien(p, s, a.module); pres(p, s, m, 6); arrete(p, m); travail(p, s, m); return garnir(p, m, a.poste, a.cle, (credits, mat) => payer(p, f, credits, mat, 'garniture', `${m.e.id} ${a.cle}`)); }
    case 'revetir': { const m = mien(p, s, a.module); pres(p, s, m, 6); arrete(p, m); travail(p, s, m); return revetir(p, m, a.zone, a.cle, (credits, mat) => payer(p, f, credits, mat, 'garniture', `${m.e.id} ${a.cle}`)); }
    case 'eau': return eau(p, s, usage(p, s, a.module));
    case 'travail': return a.ordre === 'prendre' ? p.travaux.prendre(s, a.id) : a.ordre === 'finir' ? p.travaux.finir(s, a.id) : a.ordre === 'refaire' ? p.travaux.refaire(s, a.id) : p.travaux.rendre(s, a.id);
    case 'quete': return a.ordre === 'prendre' ? p.quetes.prendre(s, a.id) : a.ordre === 'inviter' ? p.quetes.inviter(s, a.id, a.joueur) : a.ordre === 'geste' ? p.quetes.geste(s, a.id, a.item) : a.ordre === 'comparer' ? p.quetes.comparer(s, a.id, a.item) : a.ordre === 'feuille' ? refuser('Action inconnue') : a.ordre === 'quitter' ? p.quetes.quitter(s, a.id) : a.ordre === 'refaire' ? p.quetes.refaire(s, a.id) : p.quetes.repondre(s, a.id, a.ordre === 'rejoindre');
    default: { const oubli: never = a; void oubli; refuser('Action inconnue'); } // une action ajoutée au contrat sans traitement ne compile pas
  }
}

// ---------------------------------------------------------------- actions détaillées
const lacherAutrui = (p: Partie, s: Session) => { const i = p.etat.tenu(s.f.id); if (i) refuser('Posez d’abord ce que vous tenez'); };

function seposer(p: Partie, s: Session, v: Vec3): Suite {
  if (!p.etat.volOuvert) refuser('Le vol libre est réservé aux parties d’essai'); if (s.siege) refuser('Descendez d’abord'); const y = surfaceY(v[0], v[2]), n = p.sim.niveau(v[0], v[2]); s.chute = null; p.chargerSol([v[0], y, v[2]]); if (n !== null && n > y) { p.mettreAPied(s, [v[0], Math.max(y + 0.04, n - 1.3), v[2]]); s.walk.ground = false; } else p.mettreAPied(s, p.placeSure([v[0], y + 0.1, v[2]]));
}
/** Au-delà, un convoi laissé seul reste où il est : le rappeler de loin serait un raccourci, chargement compris. */
const PRES_DU_CONVOI = 150;
function degager(p: Partie, s: Session): Suite {
  if (p.t - s.dernierDegagement < 5000) refuser('Un instant, on vient de vous déplacer'); const m = s.siege ? p.etat.modules.get(s.siege.module) : null, w = p.posMonde(s), porte = m?.e.id ?? s.walk.aboard, bac = p.bac.elan(w);
  if (porte && p.bac.enTraversee(porte) || !porte && (bac?.x || bac?.z)) refuser('Attendez l’accostage');
  // hors de la route, un convoi coincé peut être secoué fort : on l'aide quand même
  if (!p.accepte && m && s.siege!.seat === 0 && p.allure(m.e.id) > LANCE && chaussee(p.sim.pose(p.corps(m.e.id)!).p)) refuser('Arrêtez-vous d’abord');
  // à pied ou passager : on ne déplace que soi, jamais le convoi d'un autre
  const c = m && s.siege!.seat === 0 ? p.etat.convoi(m.e.id) : !m ? p.etat.convoi(p.etat.possede(s.f.id).find((q) => isCar(q.e.spec.kind) && q.actif)?.e.id ?? '') : [], b = c[0] && p.corps(c[0].e.id), la = b ? p.sim.pose(b) : null;
  if (c.some((q) => p.bac.enTraversee(q.e.id)) && s.siege) refuser('Attendez l’accostage');
  if (!la || !s.siege && (Math.hypot(la.p[0] - w[0], la.p[2] - w[2]) > PRES_DU_CONVOI || c.some((q) => p.bac.enTraversee(q.e.id) || p.vitesse(q.e.id) > 1.5 || p.aBord(q.e.id).some((o) => o !== s)))) {
    const r = bordDeRoute(w), f = airesParDistance(w)[0]!; p.exiger(r ?? [f.x, f.y + 0.1, f.z]); s.chute = null; s.dernierDegagement = p.t; s.siege = null; p.mettreAPied(s, p.placeSure(r ?? [f.x, f.y + 0.1, f.z])); return r ? 'Vous voilà au bord de la route' : `Aucune route près d’ici : vous voilà à ${f.label}`;
  }
  const g = p.gabarits(c), fixes = p.emprises(new Set(c.map((q) => q.e.id))), tout = [...fixes, ...p.dangers(c, s)], cap = yawOf(la.q), route = redresser(la.p, cap, g, tout);
  // la place existe, quelqu'un y passe : on attend plutôt que de poser le convoi devant lui
  if (!route && redresser(la.p, cap, g, fixes)) { s.dernierDegagement = p.t - 3500; refuser('Quelqu’un occupe la route à côté : réessayez dans un instant'); }
  const poses = route ?? placeRoute(la.p, g, tout) ?? p.trouver(g, tout, la.p); p.exiger(poses[0]!.p); s.chute = null; s.dernierDegagement = p.t; p.poserConvoi(c, poses);
  if (!s.siege) { const u = c[0]!; p.mettreAPied(s, p.placeSure(toWorld(u.e.pose, [-u.e.spec.wid / 2 - 0.8, 0.1, 0]))); }
  if (route || chaussee(poses[0]!.p)) return 'Convoi replacé sur la route'; return `Aucune place sur une route près d’ici : votre convoi est à ${airesParDistance(poses[0]!.p)[0]!.label}`;
}
function rejoindre(p: Partie, s: Session, id: string): Suite {
  const o = p.sessions.get(id); if (!o?.liaison || o === s) return refuser('Ce joueur n’est pas là'); if (!s.f.friends.includes(id)) refuser('Il faut être amis : partagez votre lien d’invitation'); if (!p.partage.voit(s.f.id, id)) refuser(`${o.f.name} ne partage pas sa position`); if (s.siege && p.vitesse(s.siege.module) > 1.5) refuser('Arrêtez-vous d’abord'); lacherAutrui(p, s);
  const w = p.posMonde(o), pos = p.positionDe(s); p.exiger(w); p.chargerSol(w); const m = o.siege ? p.etat.modules.get(o.siege.module) : null; let siege = -1;
  if (m && p.droit(s.f.id, m)) for (const q of p.corps(m.e.id)!.lay.seats) if (!q.driver && !p.occupant(m.e.id, q.id)) { siege = q.id; break; }
  if (siege < 0 && m && p.vitesse(m.e.id) > 1.5) refuser(`Plus de place à bord. Attendez que ${o.f.name} s’arrête`);
  if (siege < 0) { const l = p.placeLibre(w); if (!l) return refuser('Pas de place libre à côté'); if (!s.f.retour) s.f.retour = pos; p.mettreAPied(s, l); } else { if (!s.f.retour) s.f.retour = pos; s.siege = { module: m!.e.id, seat: siege }; s.walk.aboard = null; s.yaw = 0; }
  s.f.hosted = id; p.moi(s.f); p.info(id, `${s.f.name} vous rejoint`); return 'Votre convoi reste garé, vous le retrouverez en revenant';
}
function atteler(p: Partie, s: Session, avant: string, arriere: string): Suite {
  const a = usage(p, s, avant), r = usage(p, s, arriere), ba = p.corps(avant)!, br = p.corps(arriere)!; if (!br.lay.front) return refuser(`${r.e.name} n’a pas de timon`);
  if (r.e.tow) refuser(`${r.e.name} est déjà attelée`); if (p.etat.suivant(avant)) refuser(`Le crochet de ${a.e.name} est pris`); const c = p.etat.convoi(avant), q = p.etat.convoi(arriere); if (c.some((m) => q.includes(m))) refuser('Un convoi ne peut pas se mordre la queue');
  if (c.length + q.length > MAX_TRAILERS + 1) refuser(`Pas plus de ${MAX_TRAILERS} remorques`); arrete(p, a); arrete(p, r); auSol(p, a); auSol(p, r); const h = toWorld(p.sim.pose(ba), ba.lay.rear), t = toWorld(p.sim.pose(br), br.lay.front), w = p.posMonde(s);
  if (Math.hypot(h[0] - t[0], h[2] - t[2]) > 2.6 || Math.abs(h[1] - t[1]) > 1.2) refuser('Approchez l’attelage à moins de deux mètres'); if (!s.siege && Math.hypot(h[0] - w[0], h[2] - w[2]) > 5 || s.siege && !c.some((m) => m.e.id === s.siege!.module)) refuser('Approchez-vous de l’attelage');
  // le groupe arrière glisse d'un bloc jusqu'au crochet
  const d: Vec3 = [h[0] - t[0], h[1] - t[1], h[2] - t[2]]; for (const m of q) { const b = p.corps(m.e.id)!, v = p.sim.pose(b); p.sim.freeze(b, false); p.sim.setPose(b, { p: [v.p[0] + d[0], v.p[1] + d[1], v.p[2] + d[2]], q: v.q }); }
  p.sim.hitch(avant, arriere); r.e.tow = avant; p.sim.wake(avant); for (const m of q) p.majModule(m); p.chocs.regler(); return `${r.e.name} est attelée`;
}
function plan(p: Partie, s: Session, id: string, rev: number, spec: ModuleSpec): Suite {
  const m = mien(p, s, id), v = m.e.spec, b = p.corps(id)!; pres(p, s, m, 12); arrete(p, m); travail(p, s, m); if (rev < m.revPlan) refuser('Le véhicule a changé entre-temps. Reprenez le plan'); if (spec.kind !== v.kind || spec.modele !== v.modele) refuser('On ne change pas un fourgon en remorque');
  const { paint: _a, roues: ra, ...neuf } = spec, { paint: _b, roues: rb, ...vieux } = v; void _a; void _b; const forme = JSON.stringify(ordonne(neuf)) !== JSON.stringify(ordonne(vieux)); const non = validateSpec(spec); if (non) refuser(non);
  // on ne paie qu'une fois tout vérifié ; un jeu déjà acheté se remonte sans frais, dans l'état où on l'a laissé
  const prix = prixPlan(m.e, spec), regler = () => { if (prix) payer(p, s.f, prix, 0, 'atelier', `${id} pièces`); const n = monter(m.e, spec); m.e.parts = n.parts; if (n.acquis) m.e.acquis = n.acquis; };
  if (!forme) { const change = rb?.cle !== ra?.cle, pieces = JSON.stringify(v.carrosserie) !== JSON.stringify(spec.carrosserie); regler(); m.e.spec = spec; b.spec = spec; p.majModule(m, true); return change || pieces ? `${pieces ? 'Pièces' : 'Roues'} montées${prix ? ` : ${prix} crédits` : ''}` : 'Peinture appliquée'; }
  const l = p.ponts.tient(id); if (l && courseDe(l.p, spec) < l.h) refuser('Plus haut, il toucherait la charpente : baissez d’abord le pont'); const tout = p.etat.objetsDe(id), items = tout.filter((i) => i.loc.at === 'module'); for (const i of tout) if (i.loc.at === 'casier' && !casierDe(spec, i.loc.casier)) refuser('Videz d’abord le coffre : il disparaît à cette longueur');
  for (const o of spec.openings) if (!v.openings.some((q) => JSON.stringify(q) === JSON.stringify(o))) { const g = openingConflict(spec, o, items, id); if (g) refuser(`${itemDef(g.def).label} masque la baie`); }
  // ce qui est fixé aux parois suit la paroi ; tout le reste doit encore tenir
  const ia = volumeDe(layoutOf(v)), ib = volumeDe(layoutOf(spec)), places = new Map<string, Vec3>();
  if (ia && !ib && items.length) refuser('Videz d’abord la soute : elle disparaît à cette longueur');
  if (ia && ib) {
    const suivi = items.map((i): ItemEnt => { if (i.loc.at !== 'module') return i; const q: Vec3 = [...i.loc.p], fixe = itemDef(i.def).wall ? i : portee(items, i); if (fixe?.loc.at === 'module') { const w = fixe.loc.p; if (Math.abs(w[0]) > ia.x1 * 0.6) q[0] += Math.sign(w[0]) * (ib.x1 - ia.x1); else if (w[2] > ia.z1 - 0.3) q[2] += ib.z1 - ia.z1; else if (w[2] < ia.z0 + 0.3) q[2] += ib.z0 - ia.z0; } places.set(i.id, q); return { ...i, loc: { ...i.loc, p: q } }; });
    for (const i of suivi) if (i.loc.at === 'module') { const x = checkPlace(spec, suivi, i, i.loc.p, i.loc.yaw, i.loc.on); if (x) refuser(`${itemDef(i.def).label} : ${x.toLowerCase()}`); }
  }
  const pose = p.sim.pose(b), e = emprise(pose, spec, -0.05); if (murs(e.x, e.z, 8, pose.p[1]).some((o) => chevauche(e, o))) refuser('Pas la place ici : avancez un peu');
  regler(); m.e.spec = spec; for (const [k, q] of places) { const i = p.etat.objets.get(k)!; if (i.loc.at === 'module' && (i.loc.p[0] !== q[0] || i.loc.p[2] !== q[2])) p.deplacer(i, { ...i.loc, p: q }); } p.reconstruire(m); recoller(p, m); p.majModule(m, true); p.chocs.menager([id]); return 'Le plan est appliqué';
}
const ordonne = (s: Omit<ModuleSpec, 'paint'>) => [s.kind, s.modele, s.len, s.wid, s.hei, s.roof, s.fender, s.nose, s.wheelR, s.lights, s.rack, s.openings.map((o) => [o.id, o.side, o.z, o.y, o.w, o.h])];
/** Meuble mural qui soutient, directement ou non, cet objet. */
const portee = (items: ItemEnt[], i: ItemEnt): ItemEnt | null => { let q: ItemEnt | undefined = i; for (let k = 0; k < 8 && q; k++) { if (itemDef(q.def).wall) return q; const on: string | null = q.loc.at === 'module' ? q.loc.on : null; q = on ? items.find((x) => x.id === on) : undefined; } return null; };
/** Les attelages ont bougé avec la forme : on resserre la chaîne de proche en proche. */
function recoller(p: Partie, m: Module) {
  const c = p.etat.convoi(m.e.id), k = c.indexOf(m); for (let i = Math.max(1, k); i < c.length; i++) { const a = p.corps(c[i - 1]!.e.id)!, b = p.corps(c[i]!.e.id)!, h = toWorld(p.sim.pose(a), a.lay.rear), v = p.sim.pose(b), t = toWorld(v, b.lay.front!); p.sim.freeze(b, false); p.sim.setPose(b, { p: [v.p[0] + h[0] - t[0], v.p[1] + h[1] - t[1], v.p[2] + h[2] - t[2]], q: v.q }); if (i !== k) p.majModule(c[i]!); }
  p.sim.wake(m.e.id);
}
function construire(p: Partie, s: Session, a: Extract<Act, { k: 'construire' }>): Suite {
  const f = s.f, auto = isCar(a.kind), miens = p.etat.possede(f.id).filter((m) => !m.e.travail), w = p.posMonde(s), n = miens.filter((m) => isCar(m.e.spec.kind) === auto).length; if (n >= (auto ? 3 : MAX_TRAILERS)) refuser(auto ? 'Trois véhicules, c’est déjà beaucoup' : `Pas plus de ${MAX_TRAILERS} remorques`);
  const aire = aireSure(w, 10); if (!aire && !atelier(p, s)) refuser('Il faut de la place : construisez au garage ou sur une aire');
  const plan = a.modele ? specModele(a.modele, a.color) : defaultSpec(a.kind, a.color); if (plan.kind !== a.kind) refuser('Modèle inconnu'); const prix = auto && n === 0 ? 0 : prixSpec(plan); if (f.credits < prix) refuser(`Il faut ${prix} crédits, vous en avez ${f.credits}`);
  const spec = plan, g = [{ spec, lay: layoutOf(spec) }], autres = p.emprises(), poses = aire ? placeDans(aire, g, autres, [w[0], w[2]]) : placeRoute(w, g, autres);
  if (!poses) return refuser('Aucune place libre ici. Dégagez un peu ou changez d’aire');
  payer(p, f, prix, 0, 'construction', a.kind); const m = p.creerModule(a.kind, f.id, [nomSpec(spec), KIND_LABEL[a.kind]].includes(a.name) ? p.nommer(a.kind) : a.name, poses[0]!, newParts(a.kind), a.color, undefined, a.modele); p.activer([m]); p.sim.wake(m.e.id); return { why: `${nomSpec(spec)} : ${prix ? prix + ' crédits' : 'offert, on ne laisse personne à pied'}`, data: m.e.id };
}
function utiliser(p: Partie, s: Session, id: string, set: Partial<{ on: boolean; open: boolean; feet: boolean }>): Suite {
  const i = saisissable(p, s, id), d = itemDef(i.def), l = i.loc; if (l.at === 'meuble' || l.at === 'poche' || l.at === 'dos' || l.at === 'casier') return refuser(l.at === 'casier' ? 'Sortez-le d’abord' : l.at === 'meuble' && !surMoi(p, i, s.f.id) ? 'Sortez-le d’abord du meuble' : 'Prenez-le d’abord en main'); if (set.on !== undefined && !sAllume(i.def)) refuser('Rien à allumer'); if (set.open !== undefined && eclaireEnOuvrant(i.def)) set = { ...set, on: set.open }; if (set.open !== undefined && !d.open) refuser('Rien à ouvrir'); if (set.feet !== undefined && !d.feet) refuser('Pas de pieds à démonter');
  const dit = i.butin && set.open !== undefined ? p.butin.avantOuvrir(s, i, set.open) : undefined; if (set.open && l.at === 'main') refuser('Posez-le d’abord'); if (set.feet !== undefined && i.state.open && set.open !== false) refuser('Repliez-le d’abord'); const futur = { ...i.state, ...set }, avant = itemSize(i), apres = itemSize({ def: i.def, state: futur });
  if (avant.some((v, k) => v !== apres[k])) {
    const dessus = portes(p, i); if (l.at === 'module') {
      const m = p.etat.modules.get(l.module)!, autres = p.etat.objetsDe(l.module).filter((q) => !dessus.includes(q)), essai = (q: Vec3) => checkPlace(m.e.spec, autres, { ...i, state: futur }, q, l.yaw, l.on, futur.open), non = essai(l.p);
      if (non) { // contre une paroi, le meuble s'ouvre vers la pièce : on le décale du strict nécessaire
        const jeu = Math.max(Math.abs(apres[0] - avant[0]), Math.abs(apres[2] - avant[2])) / 2 + 0.02, c = Math.cos(l.yaw), n = Math.sin(l.yaw); let mieux: Vec3 | null = null;
        for (let k = 1; k <= 8 && !mieux; k++) for (const e of [1, -1]) { const d = e * jeu * k / 8, q: Vec3 = apres[2] !== avant[2] ? [l.p[0] + n * d, l.p[1], l.p[2] + c * d] : [l.p[0] + c * d, l.p[1], l.p[2] - n * d]; if (!essai(q)) { mieux = q; break; } }
        if (!mieux) refuser(`Pas la place : ${non.toLowerCase()}`); l.p = mieux!;
      }
    }
    descendre(p, i, planDe({ def: i.def, state: futur }));
  }
  i.state = futur; p.majObjet(i); if (i.butin && set.open !== undefined) { p.butin.apresOuvrir(s, i); return dit; }
  if (set.open && i.def === 'banquette' && i.tag.origin.startsWith('Motel') && !(p.etat.recolteOuverte ? !!s.f.uniques?.includes('carte-sommier') : p.etat.drapeaux.carte) && l.at !== 'consigne' && l.at !== 'installe' && l.at !== 'main') { // sous le sommier du kilomètre 17
    p.etat.drapeaux.carte = true; p.etat.sale('monde', 'drapeaux'); if (p.etat.recolteOuverte) { (s.f.uniques ??= []).push('carte-sommier'); p.etat.sale('joueurs', s.f.id); } const pos: Vec3 = [l.p[0], l.p[1] + apres[1], l.p[2]], c = p.etat.creerObjet('carte', null, l.at === 'module' ? { at: 'module', module: l.module, p: pos, yaw: l.yaw, on: i.id } : { at: 'monde', p: pos, yaw: l.yaw }, '#efe4c8', 'Sous le sommier'); p.majObjet(c); return 'Une carte postale glisse de sous le sommier';
  }
}
/** Provenance écrite sur l'étiquette : le vrai pays du garage, dans le monde en service. */
const casse = () => (lieu('garage')?.label ?? 'Casse').replace(/^Garage/, 'Casse'), pays = () => (lieu('garage')?.label ?? '').replace(/^Garage (de la |de l’|des |du |de |d’)?/, '') || 'Trouvé en route';
function fouiller(p: Partie, s: Session, spot: string): Suite {
  const w = p.posMonde(s), f = s.f, e = carcasses(w[0], w[2]).find((k) => k.id === spot); if (!e && (actif || !/^epave-[1-3]$/.test(spot))) refuser('Rien à fouiller ici'); if (s.siege || (e ? distCarcasse(e, w) > 3.2 || Math.abs(w[1] - e.y) > 3 : !dansLieu('garage', w, 4))) refuser(e && /^tas:/.test(spot) ? 'Approchez-vous à pied' : 'Approchez-vous à pied de l’épave'); const reste = (f.fouilles[spot] ?? 0) + DELAI_FOUILLE - Date.now();
  if (reste > 0) refuser(`Déjà fouillée. Revenez dans ${Math.ceil(reste / 60_000)} min`); const premiere = !f.journal.some((j) => j.key === 'premiere-epave'), leger = /^tas:(ferraille_tas|benne):/.test(spot), rare = (e ? /^epave:.*:2$/.test(spot) && dansLieu('garage', w, 40) : spot === 'epave-3') && f.journal.some((j) => j.key === 'plaque-ponton') && !f.journal.some((j) => j.key === 'carrosserie-rare');
  for (const [k, t] of Object.entries(f.fouilles)) if (Date.now() - t > DELAI_FOUILLE) delete f.fouilles[k]; // tant de carcasses sur le continent : la fiche ne garde que l'utile
  f.fouilles[spot] = Date.now(); const mat = leger ? randomInt(2, 5) : randomInt(3, 7); p.etat.solde(f, 0, mat, { genre: 'fouille', reference: spot }); let texte = `${mat} matériaux récupérés`;
  const tirage = randomInt(100);
  if (!leger && !rare && !premiere && tirage >= 35 && tirage < 62) { // sous le capot de l'épave : un organe, parfois le moteur entier
    const bloc = tirage >= 56, moteurs = Object.keys(MOTEURS).filter((k) => k !== 'quatre16'), def = (bloc ? 'moteur_' + moteurs[randomInt(moteurs.length)]! : ['mec_batterie', 'mec_alternateur', 'mec_courroie', 'mec_bougies', 'mec_radiateur_moyen', 'mec_radiateur_grand', 'mec_boite_quatre', 'mec_boite_cinqCourte', 'mec_boite_six'][randomInt(9)]!) as ItemKey, cond = 0.35 + randomInt(45) / 100, q = etatNeuf(def)!; q.cond = cond; for (const o of Object.values(q.organes ?? {})) if (o) o.cond = cond;
    texte += `, et une pièce : ${itemDef(def).label.toLowerCase()}${recevoir(p, s, p.etat.creerObjet(def, f.id, { at: 'consigne', player: f.id }, itemDef(def).color, casse(), { meca: q }))}`;
  }
  if (p.etat.recolteOuverte && !leger && !rare && !premiere && tirage >= 62 && tirage < 82) { // dans le coffre : ce que ses gens emportaient
    const def = tirerButin({ id: spot, genre: 'boite', boite: 'coffre_toit' as ItemKey, p: w, yaw: 0, dim: [1, 1, 1], lieu: 'campagne', ou: '', biome: '', froid: false, loin: 0.3 }, randomInt(1e6) / 1e6); if (def) texte += `, et dans le coffre : ${itemDef(def).label.toLowerCase()}${recevoir(p, s, p.etat.creerObjet(def, f.id, { at: 'consigne', player: f.id }, teinteButin(def, randomInt(1000) / 1000), casse(), etatNeuf(def) ? { meca: etatNeuf(def)! } : {}))}`;
  }
  if (rare || premiere || !leger && tirage < 35) {
    const slots: Slot[] = ['aileD', 'porteG', 'capot', 'aileG', 'porteD', 'pareChocs'], slot = rare ? 'capot' : premiere ? 'aileD' : slots[randomInt(slots.length)]!, cond = rare ? 1 : 0.5 + randomInt(40) / 100, color = rare ? '#1f5a4c' : ['#8fb8ad', '#a34a34', '#c9b48a', '#1f5a4c', '#8c8f8c', '#d9a441'][randomInt(6)]!;
    const i = p.etat.creerObjet('piece', f.id, { at: 'consigne', player: f.id }, color, rare ? 'Carrosserie rare' : casse(), { part: { slot, cond, color } }); texte += `, et une pièce : ${SLOT_LABEL[slot].toLowerCase()}${recevoir(p, s, i)}`; if (rare) p.etat.noter(f, 'carrosserie-rare', 'La troisième épave cachait un capot intact, comme le disait la plaque du ponton.');
  }
  texte += outiller(p, f); p.etat.noter(f, 'premiere-epave', 'Première épave fouillée derrière le garage. Rien ne se perd.'); p.moi(f); return texte;
}
/** Indices : où l'on doit se trouver, et ce qu'on y lit. */
const INDICES: Record<string, { ici: (p: Partie, w: Vec3) => boolean; texte: string; fait?: boolean }> = {
  bac: { ici: (_p, w) => quais().some((q) => Math.hypot(q[0] - w[0], q[2] - w[2]) < 80), texte: `Le ${FERRY.nom.replace(/^Bac/, 'bac')} est hors tension. Il lui faut deux demi-modules de batterie, en réserve au poste électrique.`, fait: false },
  'carte-garage': { ici: (_p, w) => dansLieu('garage', w, 6), texte: 'La carte du garage montre le poste électrique et deux chemins : la route du poste, large, et la piste du belvédère, sous un portique de 2,1 m. Une fissure dessine un ancien tunnel de service.' },
  poste: { ici: (_p, w) => dansLieu('poste', w, 8), texte: 'Poste 3, réserve de batteries. Un demi-module pèse 34 kg et passe par n’importe quelle porte.' },
  'longue-vue': { ici: (_p, w) => dansLieu('belvedere', w, 6), texte: 'Dans la longue-vue : le motel, son auvent, et quelque chose d’orange dessous.' },
  'carte-postale': { ici: (p, w) => [...p.etat.objets.values()].some((i) => { const q = i.def === 'carte' ? p.posObjet(i) : null; return !!q && Math.hypot(q[0] - w[0], q[2] - w[2]) < 5 || i.loc.at === 'main' && i.def === 'carte'; }), texte: 'La carte postale montre un belvédère et l’ancienne route du lac. Au dos : « On voit tout depuis la longue-vue. »' },
};
/** Un Sherlock débusqué : il passe dans les mains de qui l'a trouvé. À deux, chacun repart avec le sien ; la même cachette ne donne qu'une fois à chacun. */
function debusquer(p: Partie, s: Session, quoi: string): Suite {
  const w = p.posMonde(s), f = s.f, c = cachettes(w[0], w[2], 12).find((q) => q.id === quoi); if (!c || s.siege || s.walk.aboard || Math.hypot(c.x - w[0], c.z - w[2]) > PORTEE || Math.abs(c.y - w[1]) > 3) return refuser('Approchez-vous');
  if (f.sherlock?.vus.includes(c.id)) refuser('Plus personne ici'); const premier = !f.sherlock, t = tenueCachee(c.id, c.froid, f.sherlock), S = f.sherlock ??= { vus: [], tenues: [] }; S.vus.push(c.id); p.etat.solde(f, 5, 0, { genre: 'decouverte', reference: c.id });
  if (!t) { p.moi(f); return { why: 'Il vous salue de sa loupe et file. Vous les avez déjà tous' }; }
  S.tenues.push(t); const i = p.etat.creerObjet('sherlock', f.id, { at: 'consigne', player: f.id }, itemDef('sherlock').color, c.lieu || 'Les Rives', t === 'base' ? {} : { tenue: t }), ou = recevoir(p, s, i);
  p.etat.noter(f, premier ? 'sherlock' : `sherlock-tenue-${t}`, premier ? `Quelqu’un se cachait là, la loupe à l’œil : ${c.lieu}. Il s’appelle Sherlock, et il a l’air de vouloir voir du pays.` : `Encore lui, à ${c.lieu}, dans une autre tenue : ${TENUE_LABEL[t].toLowerCase()}.`); p.moi(f);
  return { why: premier ? `Sherlock vient avec vous${ou}. Posez-le où vous voulez, même sur un tableau de bord` : `Sherlock, ${TENUE_LABEL[t].toLowerCase()}${ou}` };
}
function examiner(p: Partie, s: Session, quoi: string): Suite {
  if (quoi.startsWith('sherlock')) return debusquer(p, s, quoi);
  const i = Object.hasOwn(INDICES, quoi) ? INDICES[quoi]! : refuser('Rien à examiner ici'); if (!i.ici(p, p.posMonde(s))) refuser('Approchez-vous'); const f = s.f, bac = p.etat.bac;
  if (quoi === 'bac' && bac.active) return { why: `Bac en service grâce à ${[...new Set(bac.slots.map((q) => q?.name))].join(' et ')}` };
  const neuf = p.etat.noter(f, quoi, i.texte, i.fait ?? true); if (neuf && quoi !== 'bac') p.etat.solde(f, 5, 0, { genre: 'decouverte', reference: quoi });
  p.moi(f); return { why: i.texte };
}
