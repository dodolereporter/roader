/** Habitacle : pièces montées à la main sur le pont, garnitures payées à l'atelier. Le serveur décide de tout. */
import { REVETEMENTS, ZONE_LABEL, zonesRevetement, type CleRevetement, type ZoneRevetement, dessous, GARNITURES, itemDef, PLACE_LABEL, placesHabitacle, placesPour, POSTE_LABEL, SIEGES_DE, type CleGarniture, type ItemEnt, type PlaceHabitacle, type PosteGarniture } from '@roader/content';
import type { Module } from './etat.ts';
import type { Partie, Session } from './partie.ts';
import { refuser } from './valide.ts';

export const siteHabitacle = (m: Module, place: PlaceHabitacle) => `habitacle:${m.e.id}:${place}`;
/** On ne démonte pas le siège de quelqu'un, ni le volant de qui conduit. */
function libre(p: Partie, m: Module, place: PlaceHabitacle) {
  const l = SIEGES_DE[place] ?? [0]; for (const q of p.sessions.values()) if (q.siege?.module === m.e.id && l.includes(q.siege.seat)) refuser(`${q.f.name} est assis là`);
}
/** Vide une place : l'objet revient dans les mains de qui travaille. */
function oter(p: Partie, s: Session, m: Module, place: PlaceHabitacle): ItemEnt {
  const l = m.e.habitacle!.pieces!, i = p.etat.objets.get(l[place]!.id) ?? refuser('Cette pièce est introuvable'); delete l[place]; i.owner = m.e.owner; s.origine = null; p.deplacer(i, { at: 'main', player: s.f.id }); return i;
}
/** Plus rien de changé : la fiche redevient celle d'un véhicule d'origine. */
function ranger(m: Module) { const h = m.e.habitacle; if (!h) return; if (h.pieces && !Object.keys(h.pieces).length) delete h.pieces; if (h.garnitures && !Object.keys(h.garnitures).length) delete h.garnitures; if (!h.pieces && !h.garnitures) delete m.e.habitacle; }

/** Monte la pièce tenue, ou rend celle qui est en place si `item` est nul. Droits, distance et pont sont vérifiés par l'appelant. */
export function equiper(p: Partie, s: Session, m: Module, place: PlaceHabitacle, item: string | null): string {
  if (!placesHabitacle(m.e.spec).includes(place)) refuser(`${m.e.name} n’a pas cette place`); libre(p, m, place);
  if (item === null) {
    if (!m.e.habitacle?.pieces?.[place]) refuser('C’est déjà la pièce d’origine'); if (p.etat.tenu(s.f.id)) refuser('Vous avez déjà les mains pleines');
    const i = oter(p, s, m, place); ranger(m); p.majModule(m, true); return `${itemDef(i.def).label} dans vos mains. La pièce d’origine reprend sa place`;
  }
  const i = p.etat.objets.get(item) ?? refuser('Cet objet n’est plus là'), nom = itemDef(i.def).label; if (i.loc.at !== 'main' || i.loc.player !== s.f.id) refuser('Prenez d’abord la pièce'); if (i.owner !== s.f.id) refuser('Cette pièce appartient à quelqu’un d’autre');
  const ou = placesPour(m.e.spec, i.def); if (!ou.length) refuser(`${nom} ne se monte pas dans l’habitacle`); if (!ou.includes(place)) refuser(`${nom} se monte ici : ${ou.map((k) => PLACE_LABEL[k].toLowerCase()).join(', ')}`);
  // une seule pièce tient dans les mains : deux sièges à la fois se déposent d'abord
  const vieux = dessous(m.e.habitacle, place); if (vieux.length > 1) refuser(`Déposez d’abord : ${vieux.map((k) => PLACE_LABEL[k].toLowerCase()).join(' et ')}`); for (const k of vieux) libre(p, m, k);
  if (vieux.length && !p.etat.objets.has(m.e.habitacle!.pieces![vieux[0]!]!.id)) refuser('Cette pièce est introuvable');
  i.state.on = i.state.open = false; s.origine = null; p.deplacer(i, { at: 'installe', site: siteHabitacle(m, place) }); const rendu = vieux.length ? oter(p, s, m, vieux[0]!) : null;
  ((m.e.habitacle ??= {}).pieces ??= {})[place] = { id: i.id, def: i.def, color: i.color }; p.majModule(m, true); return `${nom} en place${rendu ? `. ${itemDef(rendu.def).label} dans vos mains` : ''}`;
}
/** Pose une garniture, ou revient à celle d'origine : `regler` encaisse, seulement quand tout le reste est bon. */
export function garnir(p: Partie, m: Module, poste: PosteGarniture, cle: CleGarniture | null, regler: (credits: number, mat: number) => void): string {
  if (!placesHabitacle(m.e.spec).length) refuser('Il n’y a pas d’habitacle là-dedans'); const avant = m.e.habitacle?.garnitures?.[poste] ?? null; if (avant === cle) refuser('C’est déjà ainsi');
  if (cle === null) { delete m.e.habitacle!.garnitures![poste]; ranger(m); p.majModule(m, true); return `${POSTE_LABEL[poste]} : comme à l’origine`; }
  const g = GARNITURES[cle]; if (g.poste !== poste) refuser(`${g.nom} se pose ailleurs : ${POSTE_LABEL[g.poste].toLowerCase()}`);
  regler(g.prix, g.mat); ((m.e.habitacle ??= {}).garnitures ??= {})[poste] = cle; p.majModule(m, true); return `${POSTE_LABEL[poste]} : ${g.nom.toLowerCase()}`;
}
/** Change le revêtement d'une paroi d'habitation, ou rend celui d'origine. Mêmes règles que les garnitures. */
export function revetir(p: Partie, m: Module, zone: ZoneRevetement, cle: CleRevetement | null, regler: (credits: number, mat: number) => void): string {
  if (!zonesRevetement(m.e.spec).includes(zone)) refuser(`${m.e.name} n’a pas de paroi à habiller`); const avant = m.e.revetements?.[zone] ?? null; if (avant === cle) refuser('C’est déjà ainsi');
  if (cle === null) { delete m.e.revetements![zone]; if (!Object.keys(m.e.revetements!).length) delete m.e.revetements; p.majModule(m, true); return `${ZONE_LABEL[zone]} : comme à l’origine`; }
  const g = REVETEMENTS[cle]; if (g.zone !== zone) refuser(`${g.nom} se pose ailleurs : ${ZONE_LABEL[g.zone].toLowerCase()}`);
  regler(g.prix, g.mat); (m.e.revetements ??= {})[zone] = cle; p.majModule(m, true); return `${ZONE_LABEL[zone]} : ${g.nom.toLowerCase()}`;
}
