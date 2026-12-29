/** Liste de toutes les images préparées d'avance : même sujet et même cadre qu'à l'écran, dans la teinte d'origine. Sert à scripts/vignettes.ts, jamais au jeu. */
import { CARROSSERIE, CATALOGUE, defaultSpec, GARNITURES, itemDef, MODELES, montageHabitacle, newParts, noeudCarrosserie, placesCarrosserie, placesHabitacle, POSTE_LABEL, REVETEMENTS, ROUES, slotsOf, specModele, zonesRevetement, type CleModele, type ItemKey, type ModuleEnt, type ModuleKind, type ModuleSpec, type PlaceCarrosserie } from '@roader/content';
import { EMOTES } from '@roader/protocol';
import { humainParDefaut, piecesPour } from '../render/humains/donnees.ts';
import { avecPiece, avecRoues, avecSkin, corpsDe, FEUX, FINIS, LIVREES, VISE } from './plans.ts';
import { OPTIONS, TENUES_PRETES, type D, type E } from './habits.ts';
import { enlever, porter, RUBRIQUES, TENUE_DEPART, type Contexte, type Rubrique } from './rubriques.ts';
import { SKINS } from '../../../../packages/content/src/skins.ts';
import type { Cadre, Matiere, Sujet } from './store.ts';

export interface Image { nom: string; de: Sujet; cadre: Cadre }
const neuf = (s: ModuleSpec): ModuleEnt => ({ id: 'fabrique-' + corpsDe(s), type: 'module', rev: 0, owner: '', name: '', spec: s, pose: { p: [0, 0, 0], q: [0, 0, 0, 1] }, tow: null, state: { door: false, curtain: false, deployed: false, lamp: false, parked: true }, access: 'moi', marks: [], km: 0, parts: newParts(s.kind, 1, 'Atelier') });
const MODES: ModuleKind[] = ['utilitaire', 'caravane', 'plateau', 'cuisine', 'atelier', 'terrasse'];

export function fabrique(): Image[] {
  const l: Image[] = [], vus = new Set<string>(), met = (nom: string, de: Sujet, cadre: Cadre) => { if (!vus.has(nom)) { vus.add(nom); l.push({ nom, de, cadre }); } };
  const corps = [...MODES.map((k) => neuf(defaultSpec(k))), ...(Object.keys(MODELES) as CleModele[]).map((k) => neuf(specModele(k)))], fourgon = corps[0]!;
  // pièces seules, puis celles d'origine sur chaque modèle
  for (const place of Object.keys(CARROSSERIE) as PlaceCarrosserie[]) for (const id of Object.keys(CARROSSERIE[place])) met(`piece-${noeudCarrosserie(place, id)}`, { ...fourgon, spec: avecPiece(fourgon.spec, place, id) }, `seule-${place}`);
  for (const id of Object.keys(FEUX)) met(id, { ...fourgon, spec: avecPiece(fourgon.spec, 'phares', id) }, 'piece-phares');
  for (const m of corps) for (const p of placesCarrosserie(m.spec)) if (p !== 'phares' || m.spec.modele) met(`origine-${corpsDe(m.spec)}-${p}`, { ...m, spec: avecPiece(m.spec, p, 'origine') }, `piece-${VISE[p]}`);
  for (const id of Object.keys(ROUES)) met(`roue-${id}`, { ...fourgon, spec: avecRoues(fourgon.spec, id) }, 'roue'); for (const m of corps) met(`roue-origine-${corpsDe(m.spec)}`, m, 'roue');
  // matières de l'intérieur
  const mat = (m: ModuleEnt, ou: Matiere['ou'], cle: string | null) => met(`mat-${ou}-${cle ?? 'origine'}`, { type: 'matiere', module: m, ou, cle }, 'matiere');
  for (const ou of Object.keys(POSTE_LABEL) as (keyof typeof POSTE_LABEL)[]) { mat(fourgon, ou, null); for (const [k, g] of Object.entries(GARNITURES)) if (g.poste === ou) mat(fourgon, ou, k); }
  for (const m of corps) if (!placesHabitacle(m.spec).length) for (const ou of zonesRevetement(m.spec)) { mat(m, ou, null); for (const [k, g] of Object.entries(REVETEMENTS)) if (g.zone === ou) mat(m, ou, k); }
  // pièces à réparer, flancs et bouts, livrées et finitions, véhicules entiers
  for (const m of corps) { const c = corpsDe(m.spec); met(`entier-${c}`, m, 'entier'); for (const q of slotsOf(m.spec.kind)) if (m.parts[q]) met(`etat-${c}-${q}`, m, `piece-${q}`); for (const q of ['arriere', 'pareChocs', 'porteG', 'porteD'] as const) met(`vue-${c}-${q}`, m, `piece-${q}`);
    for (const k of SKINS) if (k.peinture) met(`skin-${c}-${k.cle.replace('skin:', '')}`, { ...m, spec: avecSkin(m.spec, k) }, 'livree');
    for (const [id, , f] of LIVREES) met(`livree-${c}-${id}`, { ...m, spec: { ...m.spec, paint: { ...m.spec.paint, ...f(m.spec) } } }, 'livree'); for (const [id] of FINIS) met(`fini-${c}-${id}`, { ...m, spec: { ...m.spec, paint: { ...m.spec.paint, finish: id } } }, 'livree'); }
  for (const d of Object.keys(CATALOGUE)) if (montageHabitacle(d)) met(`objet-${d}`, { type: 'item', id: 'photo-' + d, def: d, color: itemDef(d as ItemKey).color, owner: null, loc: { at: 'monde', p: [0, 0, 0], yaw: 0 }, state: {} } as unknown as Sujet, 'entier');
  // personnage
  const base: D = humainParDefaut(), h = (nom: string, avatar: D, cadre: Cadre) => met('h-' + nom, { type: 'humain', avatar }, cadre);
  for (const e of EMOTES) met(`h-geste-${e}`, { type: 'humain', avatar: base, geste: e }, 'geste');
  for (const k of SKINS) if (k.tenue) h(`skin-${k.cle.replace('skin:', '')}`, { ...base, tenue: structuredClone(k.tenue) }, 'corps');
  // les mêmes rubriques que la cabine : une image par choix, dans le même cadre
  const vues = new Set<string>(), prendre = (r: Rubrique, c: Contexte) => { for (const i of r.images(c)) { if (i.flou && r.id !== 'visage-0' || vues.has(i.fixe)) continue; vues.add(i.fixe); const q = i.f(c.d); h(i.fixe, enlever((i.vue ?? r.vue).cache)(r.image ? r.image(q) : q), i.cadre ?? r.cadre); } };
  for (const l of Object.values(RUBRIQUES)) for (const r of l) {
    const m = /^motif-(\w+)$/.exec(r.id)?.[1] as E | undefined, b = m && !base.tenue[m] ? porter([m], { id: piecesPour(m)[0]!.id })(base) : r.id === 'barbe' ? { ...base, traits: 1 } : base;
    for (let graine = 0; graine < (r.id === 'tenue' ? TENUES_PRETES : 1); graine++) prendre(r, { d: b, base: b, cote: 'deux', graine });
  }
  prendre(TENUE_DEPART, { d: base, base, cote: 'deux', graine: 0 });
  return l;
}
