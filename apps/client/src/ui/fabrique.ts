/** Liste de toutes les images préparées d'avance : même sujet et même cadre qu'à l'écran, dans la teinte d'origine. Sert à scripts/vignettes.ts, jamais au jeu. */
import { CARROSSERIE, CATALOGUE, defaultSpec, GARNITURES, itemDef, MODELES, montageHabitacle, newParts, noeudCarrosserie, placesCarrosserie, placesHabitacle, POSTE_LABEL, REVETEMENTS, ROUES, slotsOf, specModele, zonesRevetement, type CleModele, type ItemKey, type ModuleEnt, type ModuleKind, type ModuleSpec, type PlaceCarrosserie } from '@roader/content';
import { EMOTES } from '@roader/protocol';
import { humainParDefaut, piecesPour } from '../render/humains/donnees.ts';
import { avecPiece, avecRoues, corpsDe, FEUX, FINIS, LIVREES, VISE } from './plans.ts';
import { barber, CACHE, CADRE, coiffer, contraste, CORPS, CADRES_FACE, FACE, greffer, HABITS, net, OPTIONS, sans, silhouette, TEINTS, teinter, tenueDe, TENUES_PRETES, vetir, type D, type E } from './habits.ts';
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
    for (const [id, , f] of LIVREES) met(`livree-${c}-${id}`, { ...m, spec: { ...m.spec, paint: { ...m.spec.paint, ...f(m.spec) } } }, 'livree'); for (const [id] of FINIS) met(`fini-${c}-${id}`, { ...m, spec: { ...m.spec, paint: { ...m.spec.paint, finish: id } } }, 'livree'); }
  for (const d of Object.keys(CATALOGUE)) if (montageHabitacle(d)) met(`objet-${d}`, { type: 'item', id: 'photo-' + d, def: d, color: itemDef(d as ItemKey).color, owner: null, loc: { at: 'monde', p: [0, 0, 0], yaw: 0 }, state: {} } as unknown as Sujet, 'entier');
  // personnage
  const base: D = humainParDefaut(), h = (nom: string, avatar: D, cadre: Cadre) => met('h-' + nom, { type: 'humain', avatar }, cadre), choix = (k: string) => OPTIONS.find((o) => o.cle === k)?.choix ?? [], tete = sans(['chapeau', 'lunettes']), coupe = sans(['chapeau']), nu = sans(['veste', 'combinaison', 'sac']);
  for (const e of EMOTES) met(`h-geste-${e}`, { type: 'humain', avatar: base, geste: e }, 'geste');
  FACE.forEach((f, q) => { for (let i = 0; i < 12; i++) h(`visage-${q}-${i}`, tete(net(greffer(f, i)(base))), CADRES_FACE[q]!); });
  for (const c of choix('cheveux.id')) h(`cheveux-${c.id}`, coupe(coiffer(c.id)(base)), 'tete'); for (const c of choix('pilosite.id')) h(`barbe-${c.id}`, coupe(barber(c.id)({ ...base, traits: 1 })), 'tete');
  for (const [id] of CORPS) h(`corps-${id}`, nu(silhouette(id)(base)), 'silhouette'); TEINTS.forEach((t, i) => h(`teint-${i}`, nu(teinter(String(t))(base)), 'buste'));
  for (let g = 0; g < TENUES_PRETES; g++) for (let i = 0; i < 10; i++) h(`tenue-${g}-${i}`, { ...base, tenue: tenueDe(g, i) }, 'corps');
  for (const e of Object.values(HABITS).flat() as E[]) {
    const c = CADRE[e] ?? 'buste', n = sans(CACHE[e] ?? []), l0 = piecesPour(e), un = l0[0]?.id; if (e !== 'chaussureG') h(`${e}-rien`, n(vetir(e, null)(base)), c); for (const q of l0) h(`${e}-${q.id}`, n(vetir(e, { id: q.id })(base)), c);
    const porte = base.tenue[e] ? base : un ? vetir(e, { id: un })(base) : null; if (porte) { h(`motif-${e}-`, n(porte), c); for (const m of choix(`tenue.${e}.m`)) h(`motif-${e}-${m.id}`, n(vetir(e, { m: m.id, ...(m.id !== 'uni' && { c2: contraste(porte.tenue[e]?.c) }) })(porte)), c); }
  }
  return l;
}
