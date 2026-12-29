/** Interaction par le regard : une cible, une action principale, une action secondaire, annoncées avant d'agir. */
import { casierDe, nonCasier, dansCasier, placeCasier, masseDe, type Casier, type CleCasier, estSac, fitsThrough, itemSize, deplie, placeSurSoi, posteBord, aPorte, surLeDos } from '@roader/content';
import { LIGNE_ECHAPPEMENT, echappementDe, couchagesDe, estFixe, seBoit, dedans, placeLibre, rangeDe, mecaDe, objetDe, ORGANE_LABEL, pieceMeca, placeOrgane, prevenir, prevenirBoite, type CleBoite, type CleMoteur, eclaireEnOuvrant, isBox, isCar, itemDef, sAllume, KIND_LABEL, layoutOf, SLOT_LABEL, slotsOf, type ItemEnt, type ModuleEnt, type Pose, type Vec3 } from '@roader/content';
import type { Act, Bac } from '@roader/protocol';
import { FOUILLABLES, GUIDE, pontLocal, PONTS } from '@roader/world';
import { toLocal, toWorld } from '@roader/physics';
import type { Pick } from '../render/api.ts';
import { aLaSoute } from './placement.ts';
import { casierVise, ui, type Panel, type PontVu } from '../ui/store.ts';

export interface Option { label: string; run: () => void; /** Pose de l'objet tenu : la silhouette reste visible. */ place?: boolean; /** s'asseoir, entrer, ouvrir : les bras pris, cela passe après le rangement */ passage?: boolean; /** action de quête : le rangement ne prend pas sa place */ garde?: boolean }
export interface Choice { primary: Option | null; secondary: Option | null; pick: Pick | null; info?: string; /** ce que l'on propose parce qu'une personne est en face, et sa distance : un objet visé devant elle passe avant */ personne?: { o: Option; d: number } }
export interface Ctx {
  /** allongé */ couche: boolean; me: string; pick: Pick | null; at: Vec3; seated: boolean; aboard: string | null; speed: number; held: ItemEnt | null; /** pont élévateur proche */ pont: PontVu | null; /** même règle que le serveur : sur le pont, ou près d'une remorque atelier */ travail: (module: string) => boolean; /** comme `travail`, et au sol quand un autre occupe le pont : remettre en état, monter une pièce */ reparable: (module: string) => boolean; /** module levé sous lequel on se tient : le capot et le moteur s'y attraperont par en dessous */ dessous: string | null; radio: boolean; seat: { module: string; seat: number } | null;
  modules: Map<string, ModuleEnt>; items: Map<string, ItemEnt>; bac: Bac | null; pose: (id: string) => Pose | null; occupied: (module: string, seat: number) => string | null; read: Set<string>;
  /** point regardé, dans le monde */ vise?: Vec3 | null; /** tête tournée par rapport au siège, en radians, négatif à gauche */ tete?: number;
  /** ce véhicule m'est ouvert : à moi, à un ami qui le permet, ou à tous */ droit?: (m: ModuleEnt) => boolean; /** regard levé vers le plafond : seul endroit d'où l'on commande le plafonnier */ haut?: boolean; /** remet l'objet tenu là où il a été pris */ retour?: (() => void) | null;
  act: (a: Act, sound?: string) => void; open: (p: Panel) => void; place: () => void; canPlace: string | null | undefined; toggleRadio: () => void; pet: () => void; note: (what: string) => void;
}
/** Clés des lieux à examiner et leur intitulé. */
export const PLACES: Record<string, string> = {
  bac: 'Lire le panneau du bac', 'carte-garage': 'Étudier la carte murale', 'carte-postale': 'Lire la carte postale',
  'longue-vue': 'Regarder dans la longue-vue', poste: 'Examiner le poste électrique',
};
/** Vrai si le joueur se tient devant la porte d'une cellule, même s'il vise la paroi, l'embrasure ou le marchepied. */
function devantPorte(x: Ctx, m: ModuleEnt): boolean {
  const q = x.pose(m.id), l = layoutOf(m.spec), d = l.door; if (!q || !d) return false; const c = toLocal(q, x.at);
  return d.side === 'droite' ? c[0] > 0 && Math.abs(c[2] - d.at) < 1 : c[2] < l.inside!.z0 && Math.abs(c[0] - (d.x ?? 0)) < 1;
}
/** Capot ouvert, le regard tombe entre deux pièces : la plus proche de l'axe du regard répond. */
function organeProche(x: Ctx, m: ModuleEnt): 'batterie' | 'radiateur' | 'moteur' { const q = x.pose(m.id); if (!q || !x.vise) return 'radiateur'; const e = toLocal(q, x.at), v = toLocal(q, x.vise), dir = (p: ArrayLike<number>) => { const d = [0, 1, 2].map((i) => p[i]! - e[i]!), n = Math.hypot(...d) || 1; return d.map((c) => c / n); }, r = dir(v); return (['batterie', 'radiateur', 'moteur'] as const).map((g) => { const k = dir(placeOrgane(g, m.spec.len)); return [g, k[0]! * r[0]! + k[1]! * r[1]! + k[2]! * r[2]!] as const; }).reduce((a, b) => (b[1] > a[1] ? b : a))[0]; }
/** Debout devant le nez du véhicule. */
/** Sous l'essuie-glace : laisser un mot sur le véhicule garé d'un autre, lire ceux qu'on a reçus sur le sien. */
function motPour(x: Ctx, m: ModuleEnt): Option | null {
  const mien = m.owner === x.me, n = m.mots?.length ?? 0; if (!isCar(m.spec.kind) || x.aboard || (mien ? !n : !m.state.parked)) return null;
  return { label: mien ? n > 1 ? `Lire les ${n} mots` : 'Lire le mot' : 'Laisser un mot', run: () => { ui.set({ motSur: m.id }); x.open('mots'); } };
}
function auNez(x: Ctx, m: ModuleEnt): boolean { const q = x.pose(m.id); if (!q) return false; const c = toLocal(q, x.at); return c[2] > m.spec.len / 2 - 0.3 && Math.abs(c[0]) < m.spec.wid / 2 + 1.2; }
/** Debout derrière le véhicule. */
function auCul(x: Ctx, m: ModuleEnt): boolean { const q = x.pose(m.id); if (!q) return false; const c = toLocal(q, x.at); return c[2] < 0.3 - m.spec.len / 2 && Math.abs(c[0]) < m.spec.wid / 2 + 0.8; }
/** « la lampe », « l’affiche », « le placard » : article défini d'un intitulé du catalogue. */
export function avecArticle(label: string) {
  const m = label.toLowerCase(), t = m.split(/[ ,]/)[0]!; if (/^(arceaux|outils)$/.test(t)) return `les ${m}`; if (/^(hache|housse|huche)$/.test(t)) return `la ${m}`; if (/^(hamac)$/.test(t)) return `le ${m}`; if (/^[aeiouyhéèêâîô]/.test(t)) return `l’${m}`;
  if (/^(ballots|bornes|bouteilles|bouées|caisses|cônes|fûts|jambons|journaux|palettes|perches|planches|pneus|rebuts|rondins|ruches|valises|bacs|bâtons|bavettes|bagages|bocaux|boules|câbles|casseroles|cubes|patères|poupées|chaussures|dés|jumelles|lits|patins|raquettes|sacs|sangles|toilettes|tôles|trois)$/.test(t)) return `les ${m}`;
  return `${/^(barrière|benne|charrette|clôture|couronne|croix|ferraille|grande|pancarte|suspension|terrasse|tôle|trousse|voiture|balance|balise|baratte|barque|barre|batterie|bicyclette|bitte|borne|botte|bouée|boule|boussole|bouteille|brouette|cabine|calandre|casquette|chèvre|cloche|collection|contrebasse|corde|courroie|figurine|flamme|fontaine|fougère|fourche|frange|girouette|gourde|gravure|hache|harpe|housse|jardinière|ligne|loupe|luge|lunette|machine|mangeoire|marmite|meule|pagaie|paire|palette|patère|peau|pelle|perceuse|petite|pile|plaque|pompe|portière|poubelle|rangée|réglette|ruche|servante|télévision|tente|tête|torche|tresse|trompe|trompette|vieille|vitrine|lampe|lanterne|banquette|table|tablette|chaise|tasse|plante|radio|carte|pièce|bouilloire|quille|caisse|malle|commode|cafetière|guitare|pendule|horloge|glacière|couverture|corbeille|cuisine|guirlande|figurine|roue|bibliothèque|desserte|console|théière|casserole|poêle|bougie|valise|boîte|photo|planche|burette|canne|chauffeuse|cigale|clarine|clé|cocotte|lanière|liseuse|marche|médaille|passoire|pendulette|piñata|râpe|rose|salière|scie|soupe)$/.test(t) ? 'la' : 'le'} ${m}`;
}
const dist = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Module qui pourrait s'atteler au bout visé : libre, proche, hors du même convoi. */
export function hitchMate(x: { modules: Ctx['modules']; pose: Ctx['pose'] }, id: string, end: 'avant' | 'arriere', max = 2.2): ModuleEnt | null {
  const e = x.modules.get(id), pose = x.pose(id); if (!e || !pose) return null; const l = layoutOf(e.spec), here = end === 'arriere' ? l.rear : l.front; if (!here) return null;
  const root = (m: ModuleEnt) => { let q = m; for (let i = 0; i < 12 && q.tow; i++) q = x.modules.get(q.tow) ?? { ...q, tow: null }; return q.id; }, h = toWorld(pose, here); let best: ModuleEnt | null = null, bd = max;
  for (const o of x.modules.values()) {
    if (o.id === id || root(o) === root(e)) continue; const p = x.pose(o.id); if (!p) continue; const k = layoutOf(o.spec);
    if (end === 'arriere' ? o.tow || !k.front : [...x.modules.values()].some((q) => q.tow === o.id)) continue;
    const d = dist(h, toWorld(p, end === 'arriere' ? k.front! : k.rear)); if (d < bd) { bd = d; best = o; }
  }
  return best;
}
/** Commandes du boîtier : ce qui est possible maintenant, sinon la marche à suivre. */
function commande(x: Ctx, out: Choice) {
  const k = x.pont, atelier: Option = { label: 'Ouvrir l’atelier', run: () => x.open('garage') }; if (!k) { out.primary = atelier; return; }
  const ordre = (label: string, o: 'monter' | 'baisser' | 'arreter'): Option => ({ label, run: () => x.act({ k: 'pont', pont: k.id, ordre: o }, 'attelage') }), m = k.module ? x.modules.get(k.module) : null;
  if (k.mouvement) { out.primary = ordre('Arrêter le pont', 'arreter'); out.secondary = atelier; return; }
  if (k.leve) { const bas = ordre('Baisser le pont', 'baisser'); if (k.haut || !m) { out.primary = bas; out.secondary = atelier; } else { out.primary = ordre('Monter le pont', 'monter'); out.secondary = bas; } return; }
  if (!m) { out.primary = atelier; const a = k.approche && x.modules.get(k.approche.id); out.info = a ? `${a.name} : ${k.approche!.why}` : 'Le pont est vide : avancez un véhicule entre les colonnes'; return; }
  const suite = m.tow ? m : [...x.modules.values()].find((q) => q.tow === m.id); out.secondary = atelier;
  out.primary = suite ? { label: `Dételer ${suite.name}`, run: () => x.act({ k: 'deteler', rear: suite.id }, 'attelage') } : ordre('Monter le pont', 'monter');
}
/** Véhicule dont le plancher est à portée : levé au-dessus de nous, ou visé près d'une remorque atelier. */
function sousLaMain(x: Ctx): ModuleEnt | null { const p = x.pick, id = x.dessous ?? (p && 'module' in p && p.module !== x.pont?.module && x.travail(p.module) ? p.module : null), m = id ? x.modules.get(id) : null; return m && isCar(m.spec.kind) && Math.abs(x.speed) < 0.6 ? m : null; }
function deposerBoite(x: Ctx, out: Choice) { const m = sousLaMain(x); if (!m) return; const b = mecaDe(m).boite; if (!b) { out.info = 'Pas de boîte de vitesses : n’importe laquelle se monte ici'; return; } out.secondary = { label: 'Déposer la boîte de vitesses', run: () => x.act({ k: 'deposer', module: m.id, quoi: 'boite' }, 'outil') }; out.info = `${itemDef(objetDe(mecaDe(m), 'boite')).label}, ${Math.round(b.cond * 100)} %`; }
const COINCE = { outil: 'Coincé : il faudrait un outil solide', deux: 'Coincé : à deux, ou avec un outil solide', cle: 'Fermé à clé : elle ne doit pas être loin' };
const ouvrirBoite = (x: Ctx, i: ItemEnt): Option => { const o = itemDef(i.def).open!; return { label: i.state.open ? o.unverb : o.verb, run: () => x.act({ k: 'utiliser', item: i.id, set: { open: !i.state.open } }, 'poser') }; };
/** Contenant trouvé dehors, ou ce qu'il renferme : on prend ce que l'on regarde. Rend faux pour un objet simplement posé. */
function trouvaille(x: Ctx, i: ItemEnt, out: Choice): boolean {
  const prendre = (q: ItemEnt): Option => ({ label: `Prendre ${avecArticle(itemDef(q.def).label)}`, run: () => x.act({ k: 'prendre', item: q.id }, 'prendre') }); if (i.butin!.pour) { out.primary = prendre(i); const b = i.loc.at === 'meuble' ? x.items.get(i.loc.meuble) : null; if (b) out.secondary = ouvrirBoite(x, b); return true; }
  if (!i.butin!.boite || i.loc.at !== 'monde') return false; out.primary = ouvrirBoite(x, i); if (!i.state.open) { if (i.butin!.serrure) out.info = COINCE[i.butin!.serrure]; return true; }
  const l = i.loc, P = rangeDe(i.def)?.places, c = Math.cos(l.yaw), s = Math.sin(l.yaw); let mieux: ItemEnt | null = null, bd = 1e9; for (const q of dedans(x.items.values(), i.id)) { const k = q.loc.at === 'meuble' ? P?.[q.loc.rang] : null; if (!k) continue; const d = x.vise ? dist(x.vise, [l.p[0] + k[0] * c + k[2] * s, l.p[1] + k[1], l.p[2] - k[0] * s + k[2] * c]) : 0; if (d < bd) { bd = d; mieux = q; } }
  if (mieux) { out.secondary = out.primary; out.primary = prendre(mieux); out.pick = { t: 'item', id: mieux.id }; } else out.info = 'Plus rien à prendre'; return true;
}
/** Même règle que le serveur : l'objet passe-t-il par une ouverture ? */
export const tientPorte = (i: ItemEnt, s: ModuleEnt['spec']) => { const d = layoutOf(s).door, v = itemSize(i); return !d || d.side === 'arriere' && !aPorte(s) || fitsThrough(v, d.w, d.h) || s.openings.some((o) => fitsThrough(v, o.w, o.h)); };
/** Les bras chargés, à côté d'un véhicule qui a la place : on range d'abord. S'asseoir ou entrer reste possible, en second ; une place visée où l'objet tient passe avant tout. */
export function versLeBord(c: Choice, m: ModuleEnt | null, h: ItemEnt, act: (a: Act, son?: string) => void): Choice {
  if (!m) return c; const o: Option = { label: `Ranger à bord : ${m.name}`, run: () => act({ k: 'embarquer', item: h.id, module: m.id }, 'poser') };
  if (!c.primary) return { ...c, primary: o, info: c.info?.startsWith('Avancez') ? c.info : undefined }; if (c.primary.passage) return c.secondary?.garde ? c : { ...c, primary: o, secondary: c.primary };
  return !c.secondary || c.secondary.label === 'Remettre à sa place' ? { ...c, secondary: o } : c;
}
/** Cet objet tient dans une poche ou dans le sac porté. */
const surSoi = (x: Ctx, i: ItemEnt) => (!i.owner || i.owner === x.me) && !('non' in placeSurSoi(x.items.values(), x.me, i));
const empocher = (x: Ctx, i: ItemEnt): Option => { const p = placeSurSoi(x.items.values(), x.me, i); return { label: `${'at' in p && p.at === 'poche' ? 'Mettre en poche' : 'Mettre dans le sac'} ${avecArticle(itemDef(i.def).label)}`, run: () => x.act({ k: 'empocher', item: i.id }, 'prendre') }; };
/** Casier ouvrable d'ici : même règle que le serveur. */
function casierIci(x: Ctx, m: ModuleEnt | undefined, cle: CleCasier): Casier | null { const c = m && casierDe(m.spec, cle), q = c && x.pose(m.id); if (!c || !q || x.droit && !x.droit(m)) return null; return nonCasier(c, m.spec, { siege: x.seat?.module === m.id ? x.seat.seat : null, dehors: !x.seated && !x.aboard, p: toLocal(q, x.at), vitesse: Math.abs(x.speed) }) ? null : c; }
const nomCasier = (c: Casier) => (c.cle === 'gants' ? 'la boîte à gants' : 'le coffre');
const ouvrirCasier = (x: Ctx, m: ModuleEnt, c: Casier): Option => { const n = dansCasier(x.items.values(), m.id, c.cle).length; return { label: `${m.state[c.cle] ? 'Regarder dans' : 'Ouvrir'} ${nomCasier(c)}${n ? ` (${n})` : ''}`, run: () => { casierVise.id = `${m.id}:${c.cle}`; x.open('consigne'); } }; };
export function choose(x: Ctx): Choice {
  if (x.pick?.t === 'casier' && x.pick.module !== x.seat?.module) return choose({ ...x, pick: { t: 'module', module: x.pick.module } }); // vue de dehors, la planche n'est que le véhicule
  const out: Choice = { primary: null, secondary: null, pick: x.pick }, p = x.pick, opt = (label: string, a: Act, sound?: string): Option => ({ label, run: () => x.act(a, sound) });
  if (x.held) {
    const h = x.held, d = itemDef(h.def);
    if (estFixe(h.def)) out.info = 'Trop lourd pour un véhicule : posez-le dehors, il y restera';
    if (h.def === 'demibatterie' && p?.t === 'lieu' && p.what === 'bac') { out.primary = opt(x.bac?.active ? 'Ranger la batterie de rechange' : 'Installer la batterie', { k: 'batterie', item: h.id }, 'attelage'); return out; }
    if (h.def === LIGNE_ECHAPPEMENT && p && 'module' in p && Math.abs(x.speed) < 0.6) { const m = x.modules.get(p.module); if (m && isCar(m.spec.kind) && auCul(x, m)) { out.pick = { t: 'module', module: m.id }; out.primary = opt(echappementDe(mecaDe(m)) ? 'Échanger la ligne d’échappement' : 'Monter la ligne d’échappement', { k: 'reposer', module: m.id, item: h.id }, 'outil'); return out; } }
    const piece = pieceMeca(h.def); if (piece?.genre === 'boite') { const m = sousLaMain(x); if (m) { const k = mecaDe(m), c = prevenirBoite(k, piece.cle as CleBoite, m.spec.modele); out.pick = { t: 'module', module: m.id }; out.primary = opt(k.boite ? 'Échanger la boîte de vitesses' : 'Monter la boîte de vitesses', { k: 'reposer', module: m.id, item: h.id }, 'outil'); if (c) out.info = c.replace(/^./, (q) => q.toUpperCase()); return out; } if (p && 'module' in p && isCar(x.modules.get(p.module)?.spec.kind ?? 'plateau')) out.info = 'Une boîte se monte par en dessous : levez le véhicule sur le pont'; }
    if (piece && piece.genre !== 'boite' && p && 'module' in p && isCar(x.modules.get(p.module)?.spec.kind ?? 'plateau')) {
      const m = x.modules.get(p.module)!, k = mecaDe(m); if (!k.capot && (p.t === 'capot' || p.t === 'module' && auNez(x, m))) { out.primary = opt('Ouvrir le capot', { k: 'capot', module: m.id, open: true }, 'porte'); out.pick = { t: 'capot', module: m.id }; return out; }
      if (k.capot && (p.t === 'organe' || p.t === 'capot' || auNez(x, m))) {
        out.pick = { t: 'organe', module: m.id, quoi: piece.genre }; const g = piece.genre, vieux = g === 'moteur' ? null : k[g]; out.primary = opt(g === 'moteur' ? 'Descendre le moteur dans la baie' : vieux ? `Échanger ${ORGANE_LABEL[g]}` : `Remonter ${ORGANE_LABEL[g]}`, { k: 'reposer', module: m.id, item: h.id }, 'outil');
        if (g === 'moteur') { if (k.moteur) { out.primary = null; out.info = 'La baie est occupée : sortez d’abord l’autre moteur'; } else if (!x.travail(m.id)) { out.primary = null; out.info = `Le palan travaille au garage : avancez ${m.name} sur le pont élévateur`; } else { const c = prevenir(k, piece.cle as CleMoteur, m.spec.modele); if (c) out.info = c.replace(/^./, (q) => q.toUpperCase()); } }
        return out;
      }
    }
    if (h.part && p && 'module' in p) { const m = x.modules.get(p.module); if (m && slotsOf(m.spec.kind).includes(h.part.slot) && m.owner === x.me && !x.reparable(m.id)) out.info = `Avancez ${m.name} sur le pont élévateur pour y monter cette pièce`; else if (m && slotsOf(m.spec.kind).includes(h.part.slot)) { const o = opt(`Monter : ${SLOT_LABEL[h.part.slot].toLowerCase()}`, { k: 'monter', module: m.id, slot: h.part.slot, item: h.id }, 'outil'); /* celle qu'on vient d'ôter passe après : on la range, on ne la remonte pas d'un geste distrait */ if ((m.parts[h.part.slot]?.cond ?? 0) > h.part.cond) out.secondary = o; else out.primary = o; return out; } }
    // un meuble de rangement visé, ouvert ou sans porte : l'objet tenu va dedans
    const meuble = p?.t === 'item' ? x.items.get(p.id) : null; if (meuble?.butin?.boite && !meuble.state.open && !x.seated) { out.primary = ouvrirBoite(x, meuble); if (meuble.butin.serrure) out.info = COINCE[meuble.butin.serrure]; if (x.canPlace === null) out.secondary = { label: 'Poser à côté', run: x.place, place: true }; return out; }
    if (meuble && !meuble.butin && rangeDe(meuble.def) && (meuble.state.open || !itemDef(meuble.def).open)) { const autre = !!meuble.owner && !!h.owner && h.owner !== meuble.owner, groupe = autre && !!meuble.partage?.groupe && (h.owner === x.me || h.emprunt?.m === meuble.id), r = autre && !groupe || meuble.owner !== x.me && meuble.partage?.a === 'moi' ? { non: 'Ce meuble n’est pas à vous' } : placeLibre(meuble, h, dedans(x.items.values(), meuble.id)); if ('non' in r) out.info = r.non; else { out.primary = opt(groupe && h.owner === x.me ? 'Déposer pour le groupe' : `Ranger dans ${avecArticle(itemDef(meuble.def).label)}`, { k: 'ranger', item: h.id, meuble: meuble.id }, 'poser'); if (x.canPlace === null) out.secondary = { label: 'Poser à côté', run: x.place, place: true }; return out; } }
    { const m = p && 'module' in p ? x.modules.get(p.module) : undefined, c = p?.t === 'casier' ? casierIci(x, m, 'gants') : m && auCul(x, m) ? casierIci(x, m, 'coffre') : null; if (m && c && h.owner === m.owner) {
      const r = placeCasier(c, h, dansCasier(x.items.values(), m.id, c.cle), (q) => [q, ...dedans(x.items.values(), q.id)].reduce((a, o) => a + masseDe(o), 0)); if ('non' in r) out.info = r.non; else { out.primary = opt(`Ranger dans ${nomCasier(c)}`, { k: 'caser', item: h.id, module: m.id, casier: c.cle }, 'poser'); if (x.canPlace === null) out.secondary = { label: 'Poser à côté', run: x.place, place: true }; else if (estSac(h.def) && !x.seated && !surLeDos(x.items.values(), x.me)) out.secondary = opt('Mettre sur le dos', { k: 'porter', item: h.id }, 'poser'); return out; } } }
    // les mains pleines, on ouvre encore une porte, on tire un rideau et on s'assied
    const other = x.canPlace !== null && !x.seated && p && (p.t === 'porte' || p.t === 'rideau' || p.t === 'siege') ? choose({ ...x, held: null }) : null;
    if (other?.primary) out.primary = { ...other.primary, passage: true }; else if (x.canPlace === null) out.primary = { label: h.def === 'sherlock' ? x.seated ? 'Poser Sherlock sur le tableau de bord' : 'Poser Sherlock' : x.seated && posteBord(h.def) === 'retro' ? 'Accrocher au rétroviseur' : x.seated && posteBord(h.def) ? 'Poser sur le tableau de bord' : `Poser ${h.fret?.feuille ? 'la feuille' : avecArticle(d.label)}`, run: x.place, place: true }; else if (x.canPlace) out.info ??= x.canPlace;
    if (d.light && !eclaireEnOuvrant(h.def)) out.secondary = opt(h.state.on ? 'Éteindre' : 'Allumer', { k: 'utiliser', item: h.id, set: { on: !h.state.on } }, 'lampe');
    else if (seBoit(h.def)) out.secondary = opt('Boire', { k: 'emote', emote: 'boire' });
    else if (d.feet) out.secondary = opt(h.state.feet ? 'Démonter les pieds' : 'Remonter les pieds', { k: 'utiliser', item: h.id, set: { feet: !h.state.feet } }, 'outil');
    if (x.seated && Math.abs(x.speed) < 0.6) { const sortir = opt('Descendre', { k: 'descendre' }, 'porte'); if (!out.primary) out.primary = sortir; else out.secondary ??= sortir; }
    // une main de plus : le petit objet visé va droit sur soi, sinon c'est celui qu'on tient
    if (meuble && !meuble.butin?.boite && meuble.id !== h.id && surSoi(x, meuble)) out.secondary = empocher(x, meuble); else if (estSac(h.def)) { if (!x.seated && !surLeDos(x.items.values(), x.me)) out.secondary = opt('Mettre sur le dos', { k: 'porter', item: h.id }, 'poser'); } else if (!out.secondary && surSoi(x, h)) out.secondary = empocher(x, h);
    // une pose refusée laisse toujours une sortie
    if (x.retour) { const rendre: Option = { label: 'Remettre à sa place', run: x.retour }; if (!out.secondary) out.secondary = rendre; else if (!out.primary) out.primary = rendre; }
    return out;
  }
  if (x.couche) { out.primary = opt('Se lever', { k: 'lever' }); out.pick = null; return out; }
  const still = Math.abs(x.speed) < 0.6;
  if (x.seated) {
    if (p?.t === 'item' && x.items.get(p.id)?.def === 'sherlock') { out.primary = { label: 'Gratter Sherlock derrière l’oreille', run: x.pet }; if (still) { out.secondary = opt('Prendre Sherlock', { k: 'prendre', item: p.id }, 'prendre'); return out; } }
    else if (still) out.primary = opt('Descendre', { k: 'descendre' }, 'porte');
    // ce qui est posé sur la planche ou pend au rétroviseur s'allume et se reprend depuis son siège
    { const i = p?.t === 'item' ? x.items.get(p.id) : null; if (i && i.loc.at === 'module' && posteBord(i.def)) { if (sAllume(i.def)) out.primary = opt(i.state.on ? 'Éteindre' : 'Allumer', { k: 'utiliser', item: i.id, set: { on: !i.state.on } }, 'lampe'); if (still) out.secondary = opt(`Prendre ${avecArticle(itemDef(i.def).label)}`, { k: 'prendre', item: i.id }, 'prendre'); if (still || out.primary) return out; } }
    { const m = p?.t === 'casier' ? x.modules.get(p.module) : undefined, c = casierIci(x, m, 'gants'); if (m && c) { out.secondary = out.primary; out.primary = ouvrirCasier(x, m, c); return out; } }
    // la manivelle se tourne en regardant sa portière, en roulant comme à l'arrêt
    const S = x.seat, tete = x.tete ?? 0, cote = p?.t === 'porte' && p.cote && p.module === S?.module ? p.cote : /* vitre baissée : le regard passe au travers */ S && p?.t !== 'item' && (S.seat === 0 ? tete < -0.75 && tete > -2 : S.seat === 1 && tete > 0.75 && tete < 2) ? (S.seat ? 'D' : 'G') : null;
    if (S && cote) { const m = x.modules.get(S.module), k = cote === 'G' ? 'vitreG' : 'vitreD'; if (m && isCar(m.spec.kind)) { const bas = !!m.state[k]; out.secondary = opt(bas ? 'Remonter la vitre' : 'Baisser la vitre', { k: 'module', module: m.id, set: { [k]: !bas } }); return out; } }
    out.secondary = { label: x.radio ? 'Éteindre la radio' : 'Allumer la radio', run: x.toggleRadio };
    // au volant, on ne voit pas ses roues : le véhicule bien calé propose l'atelier, mal calé il dit ce qui manque
    const k = x.pont, ici = still && x.seat?.seat === 0 && (k?.pres || k?.sol === x.seat.module) ? x.seat.module : null; if (ici && (k!.module === ici || k!.sol === ici) && x.reparable(ici)) out.secondary = { label: 'Ouvrir l’atelier', run: () => x.open('garage') }; else if (ici && k!.approche?.id === ici) out.info = `Pont élévateur : ${k!.approche.why}`;
    // en convoi, près du pont : où laisser la remorque avant d'y monter
    const pt = k && !k.leve && x.seat?.seat === 0 && Math.abs(x.speed) < 5 ? PONTS.find((q) => q.id === k.id) : null, suite = pt && [...x.modules.values()].find((q) => q.tow === x.seat!.module), ou = suite && x.pose(suite.id), l = ou && pontLocal(pt!, ou.p); if (l && !out.info && Math.hypot(l[0], l[2]) < 34) { const z = Math.abs(l[2]); out.info = still && Math.abs(l[0]) < 1.2 && z > GUIDE.remorque.z0 && z < GUIDE.remorque.z1 ? `${suite!.name} est dans le cadre : descendez la dételer, puis avancez tout droit sur le pont` : `Pour le pont élévateur, laissez d’abord ${suite!.name} dans le cadre peint « Remorque »`; }
    return out;
  }
  if (!p) return out;
  if ((p.t === 'capot' || p.t === 'organe') && x.pont?.leve && x.pont.module === p.module) { if (x.travail(p.module)) out.primary = { label: 'Ouvrir l’atelier', run: () => x.open('garage') }; out.info = 'Baissez le pont pour atteindre le capot'; if (x.dessous === p.module) deposerBoite(x, out); return out; }
  // véhicule en l'air : on y travaille, on n'y monte pas
  if ((p.t === 'porte' || p.t === 'siege' || p.t === 'attelage' || p.t === 'module') && x.pont?.leve && x.pont.module === p.module) { if (x.travail(p.module)) out.primary = { label: 'Ouvrir l’atelier', run: () => x.open('garage') }; if (x.dessous !== p.module) out.info = 'Baissez le pont pour monter à bord'; else deposerBoite(x, out); return out; }
  switch (p.t) {
    case 'item': {
      if (x.items.get(p.id)?.butin && trouvaille(x, x.items.get(p.id)!, out)) break;
      const i = x.items.get(p.id); if (!i) break; { const q = i.loc.at === 'meuble' ? x.items.get(i.loc.meuble) ?? i : i; if (q.loc.at === 'main') break; /* dans les mains de quelqu'un : rien à proposer */ } const d = itemDef(i.def); let take: Choice['primary'] = opt(i.nom ? `Prendre : ${i.nom}` : `Prendre ${avecArticle(d.label)}`, { k: 'prendre', item: i.id }, 'prendre'); if (i.def === 'sherlock') take.label = 'Prendre Sherlock'; if (pieceMeca(i.def)?.genre === 'moteur') take.label = `Accrocher au palan : ${d.label.replace(/^./, (c) => c.toLowerCase())}`;
      { const l = i.loc.at === 'meuble' ? x.items.get(i.loc.meuble)?.loc : i.loc, m = l?.at === 'module' ? x.modules.get(l.module) : null; if (m && x.droit && !x.droit(m)) { take = null; out.info = d.label; } } // chez quelqu'un d'autre, on regarde sans se servir
      if (i.def === 'carte' && !x.read.has('carte-postale')) { out.primary = opt(PLACES['carte-postale']!, { k: 'examiner', what: 'carte-postale' }, 'page'); out.secondary = take; }
      else if (sAllume(i.def) && i.def !== 'radio' && !eclaireEnOuvrant(i.def)) { out.primary = opt(i.state.on ? (d.light ? 'Éteindre' : 'Arrêter') : d.light ? 'Allumer' : 'Mettre en marche', { k: 'utiliser', item: i.id, set: { on: !i.state.on } }, 'lampe'); out.secondary = take; }
      else if (d.open) { out.primary = opt(i.state.open ? d.open.unverb : d.open.verb, { k: 'utiliser', item: i.id, set: { open: !i.state.open } }, 'poser'); if (!i.state.open) out.secondary = take; else if (rangeDe(i.def)) { const n = dedans(x.items.values(), i.id).length; out.secondary = { label: n ? `Voir dedans (${n})` : 'Voir dedans', run: () => { casierVise.id = i.id; x.open('consigne'); } }; } }
      else if (i.fret) { if (take) take.label = `Prendre : ${i.fret.nom}`; out.primary = take; } // charge confiée : on l'emporte, on ne fouille pas dedans
      else if (estSac(i.def) && !surLeDos(x.items.values(), x.me) && (!i.owner || i.owner === x.me)) { const n = dedans(x.items.values(), i.id).length; out.primary = opt('Mettre sur le dos', { k: 'porter', item: i.id }, 'prendre'); out.secondary = n ? { label: `Voir dedans (${n})`, run: () => { casierVise.id = i.id; x.open('consigne'); } } : take; }
      else if (rangeDe(i.def)) { const n = dedans(x.items.values(), i.id).length; out.primary = { label: n ? `Voir dedans (${n})` : 'Voir dedans', run: () => { casierVise.id = i.id; x.open('consigne'); } }; out.secondary = take; }
      else if (i.def === 'radio') { out.primary = opt(i.state.on ? 'Éteindre la radio' : 'Allumer la radio', { k: 'utiliser', item: i.id, set: { on: !i.state.on } }, 'lampe'); out.secondary = take; }
      else { out.primary = take; if (take && surSoi(x, i) && !deplie(i)) out.secondary = empocher(x, i); }
      // un lit prêt : s'allonger passe avant, le replier ou l'emporter reste possible
      if (couchagesDe(i).length && (i.loc.at === 'module' ? i.loc.module : null) === x.aboard) { out.secondary = out.primary; out.primary = opt('S’allonger', { k: 'coucher', item: i.id }, 'poser'); }
      if (estFixe(i.def) && i.loc.at === 'monde') { if (out.primary === take) out.primary = null; if (out.secondary === take) out.secondary = null; out.info = `${d.label}, scellé au sol`; }
      // prendre un support déplace ce qu'il porte : on l'annonce avant
      if (out.primary === take || out.secondary === take) { const dessus = [...x.items.values()].filter((q) => q.loc.at === 'module' && q.loc.on === i.id); if (dessus.length) out.info = dessus.length === 1 ? `${avecArticle(itemDef(dessus[0]!.def).label).replace(/^./, (c) => c.toUpperCase())} restera à bord, au plancher` : `${dessus.length} objets resteront à bord, au plancher`; }
      break;
    }
    case 'porte': { const m = x.modules.get(p.module); if (!m) break;
      if (isCar(m.spec.kind) && (p.cote || !aPorte(m.spec))) { const s = x.occupied(m.id, 0) ? 1 : 0; out.primary = opt(s ? 'Monter à côté' : 'Prendre le volant', { k: 'assoir', module: m.id, seat: s }, 'porte'); if (!s) out.secondary = opt('Monter côté passager', { k: 'assoir', module: m.id, seat: 1 }, 'porte'); }
      else {
        const battant = opt(m.state.door ? 'Fermer la porte' : 'Ouvrir la porte', { k: 'porte', module: m.id, open: !m.state.door }, m.state.door ? 'porte-fin' : 'porte');
        if (x.aboard === m.id) out.primary = opt('Sortir', { k: 'descendre' }, 'porte'); else if (still) out.primary = opt('Entrer', { k: 'entrer', module: m.id }, 'porte');
        if (out.primary) out.secondary = battant; else out.primary = battant;
      }
      break; }
    case 'siege': { const m = x.modules.get(p.module), s = m && layoutOf(m.spec).seats[p.seat]; if (!s) break; const who = x.occupied(p.module, p.seat); if (who) out.info = `Place occupée par ${who}`; else out.primary = opt(s.driver ? 'Prendre le volant' : `S’asseoir : ${s.label.toLowerCase()}`, { k: 'assoir', module: p.module, seat: p.seat }, 'porte'); break; }
    case 'capot': case 'organe': {
      const m = x.modules.get(p.module); if (!m) break; const mot = motPour(x, m); if (mot && p.t === 'capot' && !mecaDe(m).capot) { out.pick = p; out.primary = opt('Ouvrir le capot', { k: 'capot', module: m.id, open: true }, 'porte'); out.secondary = mot; break; } const k = mecaDe(m), ferme = opt('Fermer le capot', { k: 'capot', module: m.id, open: false }, 'porte'), eau = k.t > 98 || k.panne ? opt(`Verser de l’eau (${Math.round(k.t)} °C)`, { k: 'eau', module: m.id }, 'poser') : null;
      if (p.t === 'capot' || !k.capot) { out.pick = { t: 'capot', module: m.id }; out.primary = k.capot ? ferme : opt('Ouvrir le capot', { k: 'capot', module: m.id, open: true }, 'porte'); if (x.reparable(m.id) && m.owner === x.me) out.secondary = { label: 'Ouvrir l’atelier', run: () => x.open('garage') }; break; }
      const g = p.quoi; if (g === 'boite') break; out.secondary = eau && (g === 'radiateur' || g === 'moteur') ? eau : ferme;
      if (!k[g]) { out.info = g === 'moteur' ? 'Baie vide : poussez-y un moteur, n’importe lequel' : `Il manque ${ORGANE_LABEL[g]}`; break; }
      const etat = `${Math.round((g === 'moteur' ? m.parts.moteur?.cond ?? 1 : k[g]!.cond) * 100)} %`;
      if (g !== 'moteur') { if (g === 'alternateur' && k.courroie) out.info = `Alternateur, ${etat}. La courroie passe avant`; else { out.primary = opt(`Démonter ${ORGANE_LABEL[g]}`, { k: 'deposer', module: m.id, quoi: g }, 'outil'); out.info = `État ${etat}${g === 'batterie' ? `, chargée à ${Math.round(k.batterie!.charge * 100)} %` : ''}`; } break; }
      const d = itemDef(objetDe(k, 'moteur')); if (k.batterie || k.radiateur) out.info = `${d.label}, ${etat}. Pour le sortir, ôtez ${[k.batterie && 'la batterie', k.radiateur && 'le radiateur'].filter(Boolean).join(' et ')}`; else if (!x.travail(m.id)) out.info = `${d.label}, ${etat}. Le palan travaille au garage, véhicule sur le pont`; else { out.primary = opt('Sortir le moteur au palan', { k: 'deposer', module: m.id, quoi: 'moteur' }, 'attelage'); out.info = `${d.label}, ${etat}, ${d.mass} kg`; }
      break;
    }
    case 'rideau': { const m = x.modules.get(p.module); if (m) out.primary = opt(m.state.curtain ? 'Ouvrir le rideau' : 'Tirer le rideau', { k: 'module', module: m.id, set: { curtain: !m.state.curtain } }, 'rideau'); break; }
    case 'attelage': {
      const m = x.modules.get(p.module); if (!m) break; const rear = p.end === 'avant' ? (m.tow ? m : null) : [...x.modules.values()].find((q) => q.tow === m.id) ?? null;
      if (rear) { out.primary = opt(`Dételer ${rear.name}`, { k: 'deteler', rear: rear.id }, 'attelage'); break; }
      const o = hitchMate(x, m.id, p.end); if (o) out.primary = opt(`Atteler ${p.end === 'arriere' ? o.name : m.name}`, p.end === 'arriere' ? { k: 'atteler', front: m.id, rear: o.id } : { k: 'atteler', front: o.id, rear: m.id }, 'attelage'); else out.info = 'Approchez un autre attelage à moins de deux mètres';
      break;
    }
    case 'module': {
      const m = x.modules.get(p.module); if (!m) break; const mine = m.owner === x.me;
      if (x.aboard === m.id) { if (isBox(m.spec.kind) && x.haut !== false) out.primary = opt(m.state.lamp ? 'Éteindre le plafonnier' : 'Allumer le plafonnier', { k: 'module', module: m.id, set: { lamp: !m.state.lamp } }, 'lampe'); break; } // le rideau se commande en le visant
      if (isCar(m.spec.kind) && auNez(x, m) && Math.abs(x.speed) < 0.6) { const o = mecaDe(m).capot; if (o) return choose({ ...x, pick: { t: 'organe', module: m.id, quoi: organeProche(x, m) } }); out.pick = { t: 'capot', module: m.id }; out.primary = opt('Ouvrir le capot', { k: 'capot', module: m.id, open: true }, 'porte'); const mot = motPour(x, m); if (mot) out.secondary = mot; else if (mine && x.travail(m.id)) out.secondary = { label: 'Ouvrir l’atelier', run: () => x.open('garage') }; break; }
      // soute : on reprend par l'arrière ce qu'on y a chargé, le plus proche du regard
      const q = x.pose(m.id), charge = q && Math.abs(x.speed) < 0.6 && aLaSoute(m, q, x.at) ? [...x.items.values()].filter((i) => i.loc.at === 'module' && i.loc.module === m.id && !i.loc.on) : []; if (charge.length) { const vx = toLocal(q!, x.vise ?? x.at)[0], bx = (i: ItemEnt) => i.loc.at === 'module' ? Math.abs(i.loc.p[0] - vx) : 9, i = charge.reduce((a, b) => bx(b) < bx(a) ? b : a); out.primary = opt(`Prendre ${avecArticle(itemDef(i.def).label)}`, { k: 'prendre', item: i.id }, 'prendre'); out.info = charge.length > 1 ? `${charge.length} objets dans la soute` : undefined; }
      { const c = auCul(x, m) ? casierIci(x, m, 'coffre') : null; if (c) out.primary = ouvrirCasier(x, m, c); }
      if (mine && x.reparable(m.id)) {
        const o: Option = { label: 'Ouvrir l’atelier', run: () => x.open('garage') }; if (out.primary) out.secondary = o; else out.primary = o;
        // une pièce meilleure attend dans le convoi : on la monte d'ici, sans aller la chercher derrière l'attelage
        const de = (id: string) => id === m.id || m.tow === id || x.modules.get(id)?.tow === m.id, neuve = [...x.items.values()].find((i) => i.part && i.owner === x.me && i.loc.at === 'module' && de(i.loc.module) && slotsOf(m.spec.kind).includes(i.part.slot) && (m.parts[i.part.slot]?.cond ?? 1) < i.part.cond);
        if (neuve) { out.primary = opt(`Monter : ${SLOT_LABEL[neuve.part!.slot].toLowerCase()}`, { k: 'monter', module: m.id, slot: neuve.part!.slot, item: neuve.id }, 'outil'); out.secondary = o; out.info = 'Pièce rangée à bord'; }
      }
      if (isCar(m.spec.kind) && !aPorte(m.spec) && auCul(x, m) && Math.abs(x.speed) < 0.6) { const l = echappementDe(mecaDe(m)); if (l) { const o = opt('Démonter la ligne d’échappement', { k: 'deposer', module: m.id, quoi: 'echappement' }, 'outil'); if (out.primary) out.secondary = o; else out.primary = o; out.info ??= `Échappement : ${Math.round(l.cond * 100)} %${l.cond < 0.45 ? ', percé' : ''}`; } else out.info = 'Pas de ligne d’échappement : le moteur souffle à l’air libre'; break; }
      if (aPorte(m.spec) && devantPorte(x, m)) { const entrer = opt('Entrer', { k: 'entrer', module: m.id }, 'porte'); if (out.primary) out.secondary = entrer; else out.primary = entrer; }
      const deploy = isCar(m.spec.kind) ? null : opt(m.state.deployed ? 'Replier' : m.spec.kind === 'plateau' ? 'Abaisser les rampes' : `Déployer : ${KIND_LABEL[m.spec.kind].toLowerCase()}`, { k: 'module', module: m.id, set: { deployed: !m.state.deployed } }, 'attelage');
      const fix = mine && m.marks.length && x.reparable(m.id) ? opt('Tout redresser', { k: 'reparer', module: m.id, mark: null }, 'outil') : null;
      for (const o of [fix, deploy]) if (o) { if (!out.primary) out.primary = o; else if (!out.secondary) out.secondary = o; }
      break;
    }
    case 'lieu':
      if (p.what === 'pont') commande(x, out);
      else if (p.what === 'garage' || p.what === 'etabli' || p.what === 'pont-colonne') out.primary = { label: 'Ouvrir l’atelier', run: () => x.open('garage') };
      else if (p.what === 'vestiaire') out.primary = { label: 'Changer de tenue', run: () => x.open('vestiaire') };
      else if (p.what === 'consigne') out.primary = { label: 'Ouvrir le dépôt', run: () => x.open('consigne') };
      else if (p.what.startsWith('lit:')) out.primary = opt('S’allonger', { k: 'coucher', lit: p.what.slice(4) }, 'poser');
      else if (/^tas:/.test(p.what)) out.primary = opt(FOUILLABLES[p.what.split(':')[1]!] ?? 'Fouiller', { k: 'fouiller', spot: p.what }, 'outil');
      else if (/^epave/.test(p.what)) out.primary = opt('Fouiller l’épave', { k: 'fouiller', spot: p.what.replace(/^epave_/, 'epave-') }, 'outil');
      else { out.primary = { label: p.what.startsWith('sherlock') ? 'Tendre la main' : PLACES[p.what] ?? 'Examiner', run: () => { x.act({ k: 'examiner', what: p.what }, 'page'); x.note(p.what); } }; if (p.what === 'bac' && x.bac?.active) out.info = 'Le bac est en service'; }
      break;
    case 'sol': break;
  }
  return out;
}
