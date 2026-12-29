/** Habitacle changé par le joueur : sièges, volant et pommeau du catalogue à la place de ceux d'origine, et garnitures. La pièce d'origine n'est cachée qu'une fois l'autre prête. */
import { PROCHE } from './volume.ts';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { Ray } from '@babylonjs/core/Culling/ray.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import type { Mesh, ShadowGenerator } from '@babylonjs/core';
import { CATALOGUE, GARNITURES, REVETEMENTS, type Finition, type MotifRevetement, type Revetements, type ZoneRevetement, itemDef, MATIERES, montageHabitacle, SIEGES_DE, type CatalogueKey, type CleModele, type Habitacle, type ItemEnt, type ItemKey, type Layout, type ModuleSpec, type PlaceHabitacle, type PosteGarniture, type Vec3 } from '@roader/content';
import type { Pick } from '../api.ts';
import { Exemplaire, groupesCatalogue, prechargerObjet } from './catalogue.ts';
import { xf, type Grp } from './geo.ts';
import { metaOf, T, type Look, type Materials } from './matieres.ts';

/** Creux de l'assise d'origine, relevé sur les modèles : hauteur, puis plan du dossier 18 cm plus haut. Repère du véhicule. */
export const CREUX: Partial<Record<CleModele | 'origine', { av: [number, number]; ar?: [number, number] }>> = {
  origine: { av: [0.819, -0.167], ar: [0.827, -1.123] }, mini: { av: [0.567, -0.535], ar: [0.525, -1.176] }, pickup: { av: [0.822, -0.393] }, bus: { av: [0.87, -0.139], ar: [0.835, -0.942] }, sport: { av: [0.436, -0.781] }, camion: { av: [1.44, 0.081] },
};
/** Épaisseur de coussin que l'adaptation ne tasse pas : seuls les pieds se raccourcissent ou s'allongent. */
const COUSSIN = 0.14;
/** Hauteur d'une pièce dont l'assise passe de `a` à `b`. */
export function tasser(a: number, b: number): (y: number) => number { const c = Math.min(COUSSIN, a * 0.6, b * 0.75), k = (b - c) / (a - c); return (y) => (y < a - c ? y * k : y - a + b); }

/** Ce que le poste lit et règle dans le véhicule affiché. */
export interface Hote { spec: ModuleSpec; id: string; lay: Layout; corps: TransformNode; volant: TransformNode | null; levier: TransformNode | null; tige: { p: Vec3; dir: Vec3; /** levier sans pommeau, autour de son pivot */ g?: Grp[]; mesh?: Mesh | null } | null; dz: number; rayon: number; seats: Mesh[]; roue: Mesh | null; amb: number; ombres: ShadowGenerator | null; leger: boolean }
export type Cotes = { [k in 'spec' | 'lay' | 'tige' | 'dz' | 'rayon']: Hote[k] };
interface Montee { cle: string; n: TransformNode; x: Exemplaire; e: ItemEnt; vus: Mesh[]; pret: boolean; /** klaxon : place trouvée sur le toit, ou aucune */ ici?: { p: Vec3; r: Vec3 }; cache?: boolean }

/** Où et à quelle taille monter la pièce dans ce véhicule. */
export function ajuster(place: PlaceHabitacle, def: string, h: Cotes): { p: Vec3; r: Vec3; s: Vec3; assise?: [number, number]; rayon?: number } {
  const m = montageHabitacle(def)!, [mx, my, mz] = m.p as Vec3;
  if (place === 'volant') { const k = Math.max(0.85, Math.min(1, (h.rayon * 1.12) / m.rayon!)); /* couché dans son fichier, face vers le haut : on le relève face au conducteur, jante au centre du volant d'origine */ return { p: [-mx * k, -mz * k, my * k], r: [-Math.PI / 2, 0, 0], s: [k, k, k], rayon: m.rayon! * k }; }
  if (place === 'pommeau') { const t = h.tige ?? { p: [0, 0.3, 0] as Vec3, dir: [0, 1, 0] as Vec3 }; return { p: [t.p[0] - t.dir[0] * my, t.p[1] - t.dir[1] * my, t.p[2] - t.dir[2] * my], r: [Math.atan2(t.dir[2], t.dir[1]), 0, -Math.asin(Math.max(-1, Math.min(1, t.dir[0])))], s: [1, 1, 1] }; }
  if (place === 'avertisseur') return { p: [0, 0, 0], r: [0, 0, 0], s: [1, 1, 1] };
  const l = SIEGES_DE[place]!, S = l.map((i) => h.lay.seats[i]!), ar = l[0]! > 1, C = CREUX[h.spec.modele ?? 'origine'] ?? CREUX.origine!, [y, z] = (ar ? C.ar : C.av) ?? [S[0]!.y + 0.08, S[0]!.z - 0.28], sol = h.lay.floorY, x = S.length > 1 ? 0 : S[0]!.x, large = (LARGE[def] ??= largeur(def)), place1 = Math.abs(S[0]!.x);
  const w = S.length > 1 ? (2 * place1 + 0.5) / large : Math.min(1, (2 * place1 * 0.98) / large); return { p: [x - mx * w, sol, z + h.dz - mz], r: [0, 0, 0], s: [w, 1, 1], assise: [my, y - sol] };
}
const LARGE: Record<string, number> = {}, largeur = (d: string) => itemDef(d as ItemKey).size[0];

/** Places déjà cherchées : même caisse, même klaxon, même endroit. */ const TOITS = new Map<string, { p: Vec3; r: Vec3 } | null>();
/** Klaxon sur le toit, au-dessus du pare-brise : hauteur et pente lues sur la tôle affichée, galerie comprise. Null si rien ne le porte. */
export function surLeToit(h: { lay: Layout; corps: TransformNode }, def: string): { p: Vec3; r: Vec3 } | null {
  const [w, , l] = itemDef(def as ItemKey).size, H = h.lay.hull.reduce((a, b) => (b.c[1] + b.h[1] > a.c[1] + a.h[1] ? b : a)), haut = H.c[1] + H.h[1] + 1.2, W = h.corps.computeWorldMatrix(true), bas = Vector3.TransformNormal(new Vector3(0, -1, 0), W).normalize();
  const M = h.corps.getChildMeshes().filter((m) => m.visibility > 0 && m.isEnabled() && m.getTotalVertices() > 0 && !m.name.startsWith('habitacle-') && !(m.parent as TransformNode | null)?.name.startsWith('habitacle-')).map((m) => ({ m, i: m.computeWorldMatrix(true).clone().invert() })); 
  const y = (x: number, z: number) => { const R = new Ray(Vector3.TransformCoordinates(new Vector3(x, haut, z), W), bas, 2.4); let d = Infinity; for (const { m, i } of M) { const t = m.intersects(Ray.Transform(R, i), false); if (t.hit && t.distance < d) d = t.distance; } return haut - d; };
  // on recule depuis le pare-brise jusqu'à une tôle presque plate
  for (let z = H.c[2] + H.h[2] - l / 2; z > H.c[2] - H.h[2] + l / 2; z -= 0.06) {
    // trois points sur trois : la tôle porte partout, ni antenne, ni feu de gabarit, ni bord de toit dessous
    const c = [-1, 0, 1].map((k) => [-1, 0, 1].map((q) => y(q * w * 0.42, z + k * l * 0.4))), [ar, mi, av] = c.map((q) => Math.max(...q)) as Vec3; if (c.some((q) => !(Math.max(...q) - Math.min(...q) < 0.04)) || Math.min(ar, mi, av) < H.c[1]) continue;
    const pente = (av - ar) / (l * 0.8); if (Math.abs(pente) > 0.12 || Math.abs(mi - (ar + av) / 2) > 0.03) continue; return { p: [0, Math.max((ar + av) / 2, mi) + 0.002, z], r: [-Math.atan(pente), 0, 0] };
  }
  return null;
}

/** Objet factice d'une pièce montée, pour le catalogue. */
const objetDe = (q: { id: string; def: string; color: string }): ItemEnt => ({ id: q.id, type: 'item', rev: 0, def: q.def as ItemKey, owner: null, loc: { at: 'installe', site: 'habitacle' }, state: { on: false, open: false, feet: true }, color: q.color, tag: { origin: '', km: 0, restored: 0, signed: [] } });
export class Poste {
  /** En « bas », levier et pommeau ne font qu'un maillage : pas un dessin de plus qu'à l'origine. */ private soude: { cle: string; e: ItemEnt; mesh: Mesh | null } | null = null;
  private l = new Map<PlaceHabitacle, Montee>(); private version = -1; /** jante du volant monté ; 0 : celle d'origine */ rayon = 0;
  constructor(private mats: Materials) {}
  /** Suit la fiche du véhicule et ses reconstructions. */
  suivre(h: Hote, pieces: Habitacle['pieces'], version: number) {
    const refait = version !== this.version, cleDe = (q: { id: string; def: string; color: string }) => `${q.def}|${q.color}|${q.id}|${h.leger}`; this.version = version; // la finesse et l'ombre dépendent de la qualité : en changer refait la pièce
    for (const [k, m] of this.l) { const q = pieces?.[k]; if (!q || h.leger && k === 'pommeau' || cleDe(q) !== m.cle) { this.l.delete(k); this.lacher(m, h); if (!refait) this.montrer(h, k, true); } }
    for (const [place, q] of Object.entries(pieces ?? {}) as [PlaceHabitacle, NonNullable<NonNullable<Habitacle['pieces']>[PlaceHabitacle]>][]) {
      if (!montageHabitacle(q.def) || h.leger && place === 'pommeau') continue; let m = this.l.get(place); const a = ajuster(place, q.def, h);
      if (!m) {
        const n = new TransformNode('habitacle-' + place, this.mats.scene), e = objetDe(q);
        const N: Montee = m = { cle: cleDe(q), n, e, vus: [], pret: false, x: null as unknown as Exemplaire }; m.x = new Exemplaire(this.mats, n, () => this.equiper(N, place, h), h.leger ? 1 : 0, a.assise && { cle: a.assise.map((v) => v.toFixed(3)).join('/'), y: tasser(...a.assise) }); this.l.set(place, m); m.x.set(e);
      }
      if (place === 'avertisseur' && (refait || !m.pret && !m.vus.length)) { const cle = JSON.stringify([m.e.def, h.leger, { ...h.spec, paint: 0 }]), q = TOITS.has(cle) ? TOITS.get(cle)! : surLeToit(h, m.e.def); if (TOITS.size > 60) TOITS.clear(); TOITS.set(cle, q); m.cache = !q; if (q) { a.p = q.p; a.r = q.r; } m.ici = a; } else if (m.ici) Object.assign(a, m.ici);
      m.n.parent = place === 'volant' ? h.volant : place === 'pommeau' ? h.levier : h.corps; m.n.position.set(...a.p); m.n.rotation.set(...a.r); m.n.scaling.set(...a.s); if (place === 'volant') this.rayon = a.rayon!; if (refait) this.equiper(m, place, h); this.montrer(h, place, !m.pret);
    }
    if (!pieces?.volant) this.rayon = 0;
    const q = h.leger ? pieces?.pommeau : undefined, cle = q ? `${q.def}|${q.color}|${version}` : ''; if ((this.soude?.cle ?? '') !== cle) { this.dessouder(h); if (q) { prechargerObjet(q.def as ItemKey); this.soude = { cle, e: objetDe(q), mesh: null }; } }
  }
  /** Maillages arrivés ou refaits : désignation, ombre, lumière. */
  private equiper(m: Montee, place: PlaceHabitacle, h: Hote) {
    for (const x of m.vus) if (!m.x.meshes.includes(x)) h.ombres?.removeShadowCaster(x, false);
    const i = SIEGES_DE[place]?.[0], pick: Pick | null = i === undefined ? null : { t: 'siege', module: h.id, seat: i };
    for (const x of m.x.meshes) { const k = metaOf(x); if (pick) k.pick = pick; else x.isPickable = false; k.hab!.amb = place === 'avertisseur' ? 1 : h.amb; if (!m.vus.includes(x) && !h.leger && place !== 'pommeau') { PROCHE.set(x, true); /* ombre dans la zone proche seulement */ h.ombres?.addShadowCaster(x, false); } } m.vus = [...m.x.meshes];
  }
  /** Montre ou cache la pièce d'origine. */
  private montrer(h: Hote, place: PlaceHabitacle, on: boolean) {
    const l = place === 'volant' ? [h.roue] : place === 'pommeau' ? [] : (SIEGES_DE[place] ?? []).map((i) => h.seats[i]); for (const m of l) if (m) { m.isVisible = on; m.isPickable = on && place !== 'volant'; }
  }
  private dessouder(h: Hote | null) { this.soude?.mesh?.dispose(); this.soude = null; if (h?.tige?.mesh) h.tige.mesh.isVisible = true; }
  private souder(h: Hote) {
    const s = this.soude!, t = h.tige, l = t?.g && h.levier && groupesCatalogue(s.e); if (!l) return; const a = ajuster('pommeau', s.e.def, h), M = MATIERES as Record<string, { c: string; r: number; m?: number; alpha?: number }>, teinte = CATALOGUE[s.e.def as CatalogueKey];
    const g = [...t!.g!, ...l.filter((q) => M[q.mat]?.alpha === undefined).map((q) => xf({ ...q, mat: '~' + q.mat }, { r: a.r, p: a.p }))];
    const m = s.mesh = this.mats.mesh('levier', g, { look: (k) => { if (k[0] !== '~') return null; const q = M[k.slice(1)]; return q ? { c: k.slice(1) === (teinte as { teinte?: string }).teinte && s.e.color !== teinte.color ? s.e.color : q.c, r: q.r, m: q.m ?? 0, t: T.uni, e: 0 } : null; } }); m.parent = h.levier; m.isPickable = false; metaOf(m).hab!.amb = h.amb; if (t!.mesh) t!.mesh.isVisible = false;
  }
  tick(dt: number, h: Hote, dist: number, dedans: boolean) {
    const pres = dedans;
    if (this.soude) { if (!this.soude.mesh) this.souder(h); const m = this.soude.mesh; if (m) { metaOf(m).hab!.amb = h.amb; if (m.isEnabled(false) !== pres) m.setEnabled(pres); } }
    for (const [place, m] of this.l) {
      const dehors = place === 'avertisseur', pres = dehors ? !m.cache && dist < 90 : dedans; // dehors, il se voit de loin
      if (m.n.isEnabled(false) !== pres) { m.n.setEnabled(pres); m.x.tick(0, m.e, dist); } if (!pres) continue; m.x.tick(dt, m.e, dist); for (const x of m.vus) metaOf(x).hab!.amb = dehors ? 1 : h.amb;
      if (!m.pret && m.x.pret && m.x.meshes.length) { m.pret = true; this.montrer(h, place, false); }
    }
  }
  private lacher(m: Montee, h: Hote | null) { for (const x of m.vus) h?.ombres?.removeShadowCaster(x, false); m.x.dispose(); m.n.dispose(); }
  dispose(h: Hote | null) { this.dessouder(h); for (const m of this.l.values()) this.lacher(m, h); this.l.clear(); }
}

// ---------------------------------------------------------------- garnitures
const GRAIN: Record<string, { t: number; r: number }> = { velours: { t: T.velours, r: 0.92 }, toile: { t: T.toile, r: 0.95 }, cuir: { t: T.doublure, r: 0.52 }, skai: { t: T.doublure, r: 0.6 }, moquette: { t: T.toile, r: 1 }, laine: { t: T.maille, r: 0.97 }, caoutchouc: { t: T.gomme, r: 0.88 }, bois: { t: T.bois, r: 0.55 }, peinture: { t: T.uni, r: 0.55 }, vannerie: { t: T.vannerie, r: 0.8 } };
const BRILLE = { mat: 0.12, satine: -0.1, brillant: -0.34, use: 0.18, deux_tons: 0 } as const;
/** Matières d'origine que chaque garniture recouvre : la principale, puis celle du second ton. */
const COUVRE: Record<PosteGarniture, [RegExp, RegExp | null]> = { siege: [/^(velours|plastique)$/, /^(creme|ocre)$/], tapis: [/^(habitacle|caoutchouc|bois|velours)$/, null], ciel: [/^habitacle_clair$/, null], porte: [/^(velours|habitacle_clair)$/, /^(habitacle|ocre)$/], planche: [/^(habitacle|peinture|bois|plastique)$/, null], volant: [/^(plastique|noir|bois)$/, null] };
/** Aspect d'une matière d'origine sous la garniture posée, ou null si elle ne la recouvre pas. */
export function garniture(h: Habitacle | undefined, poste: PosteGarniture, mat: string): Partial<Look> | null {
  const g = h?.garnitures?.[poste] && GARNITURES[h.garnitures[poste]!]; if (!g) return null; const [a, b] = COUVRE[poste], un = a.test(mat), deux = !un && !!b?.test(mat); if (!un && !deux) return null;
  const q = poste === 'ciel' && g.matiere === 'velours' ? { t: T.doublure, r: 0.92 } /* tendu au plafond, le velours est ras : ses côtes serrées papilloteraient */ : GRAIN[deux && g.matiere === 'bois' ? 'toile' : g.matiere]!; return { c: deux ? g.couleurs[1] ?? g.couleurs[0] : g.couleurs[0], t: q.t, r: Math.max(0.12, Math.min(1, q.r + BRILLE[g.finition])), m: 0, e: 0 };
}
/** Une garniture usée se montre usée, une garniture posée reste propre : l'état de la pièce d'origine ne la tache pas. */
export const etatGarniture = (h: Habitacle | undefined, poste: PosteGarniture): number | null => { const k = h?.garnitures?.[poste]; return !k ? null : GARNITURES[k].finition === 'use' ? 0.45 : 0.95; };

// ---------------------------------------------------------------- revêtements d'habitation
const MOTIF: Record<MotifRevetement, number> = { rayures: T.rayures, fleurettes: T.fleurettes, cercles: T.cercles, feuillage: T.feuillage, deux_tons: T.deux_tons, lambris: T.lambris, metro: T.metro, carreaux: T.carreaux, damier: T.damier, tomettes: T.tomettes, granito: T.granito, hongrie: T.hongrie };
const GRAIN_PAROI: Record<string, { t: number; r: number }> = { ...GRAIN, papier: { t: T.uni, r: 0.86 }, peinture: { t: T.doublure, r: 0.62 }, carrelage: { t: T.uni, r: 0.42 }, lino: { t: T.uni, r: 0.5 } }, eclat = (r: number, f: Finition) => Math.max(0.12, Math.min(1, r + BRILLE[f]));
/** Matière de la caisse que recouvre chaque zone. */
const ZONE: Record<string, ZoneRevetement> = { paroi: 'mur', bois_clair: 'soubassement', parquet: 'sol', plafond: 'plafond' };
/** Aspect d'une paroi sous le revêtement choisi, ou null si elle garde le sien. */
export function revetement(l: Revetements | undefined, mat: string): (Partial<Look> & { etat: number }) | null {
  const k = ZONE[mat] && l?.[ZONE[mat]!]; if (!k) return null; const g = REVETEMENTS[k], q = GRAIN_PAROI[g.matiere]!; return { c: g.couleurs[0], c2: g.couleurs[1], t: g.motif ? MOTIF[g.motif] : g.zone === 'sol' && g.matiere === 'bois' ? T.parquet : q.t, r: eclat(q.r, g.finition), m: 0, e: 0, etat: g.finition === 'use' ? 0.45 : 0.95 };
}
