/**
 * Habillage du monde généré : il traduit les sites du générateur en lieux à habiller, sans rien modifier. N'importe rien de la région
 * provisoire, pour pouvoir tourner dans un Worker. `deBoites` sert aussi à celle-ci : les deux mondes décrivent leur bâti par des boîtes.
 */
import { mursDe } from './batiments/facades.ts';
import { demandeDe, detaillee, planMaison } from './batiments/maison.ts';
import { routeDe } from './batiments/monde.ts';
import type { Ouverture, Plan } from './batiments/types.ts';
import { batirAire, planAire, type PlanCle } from './gen/aires.ts';
import { atan2D, graine as grainer, sinCos } from './gen/maths.ts';
import type { Maison } from './gen/decor.ts';
import type { MondeGen } from './gen/monde.ts';
import type { SiteADecorer } from './gen/sites.ts';
import { LES_AMES, type Ame, type Piece, THEMES, type Theme, boitesHabillage, croise, ecart, emprise, enMonde, FICHES_DECOR, habiller, surPassage, surVoie, type Bord, type HabillageLieu, type Lieu3, type Mur, type PlanLieu, type Rect, salle, type RoleLieu, type Voie } from './habillage.ts';
import { hash2 } from './noise.ts';
import { panneauxDe, type PanneauDe } from './gen/panneaux.ts';
import { corpsMeubles, detailsAbri, garnirRecoin, type Recoin, recoinsDe } from './recoins.ts';
import type { Box, House, Roof } from './statics.ts';

export type Sol = (x: number, z: number) => number;
export const rect = (x: number, z: number, yaw: number, hx: number, hz: number): Rect => { const [s, c] = sinCos(yaw); return { x, z, fx: s, fz: c, hx, hz }; };
/** Murs, obstacles et réserves tirés des boîtes proches : un linteau signale une porte, une boîte haute offre ses faces. */
export function deBoites(boxes: readonly Box[], houses: readonly House[], roofs: readonly Roof[], sol: Sol, x: number, z: number, r: number, dedans: boolean): { murs: Mur[]; pleins: Rect[]; reserves: Rect[] } {
  const murs: Mur[] = [], pleins: Rect[] = [], reserves: Rect[] = [], pres = boxes.filter((b) => { const R = r + b.hx + b.hz; return !b.ghost && Math.abs(b.x - x) < R && Math.abs(b.z - z) < R; }), rs = pres.map((b) => rect(b.x, b.z, b.yaw, b.hx, b.hz)), toits = roofs.filter((t) => Math.abs(t.x - x) < r + 20 && Math.abs(t.z - z) < r + 20).map((t) => rect(t.x, t.z, t.yaw, t.w / 2 - 0.9, t.d / 2 - 0.9));
  pres.forEach((b, i) => {
    const g = sol(b.x, b.z), bas = b.y - b.hy - g, haut = b.y + b.hy - g, q = rs[i]!; if (haut < 0.12) return;
    if (bas > 1.9) { // linteau, auvent : passage dessous, à laisser libre devant et derrière
      const long = Math.max(b.hx, b.hz), mince = Math.min(b.hx, b.hz); if (bas < 4.6 && mince < 0.25 && long > 0.45 && b.hy > 0.2) { const large = b.hx > b.hz ? { fx: q.fx, fz: q.fz } : { fx: q.fz, fz: -q.fx }; reserves.push({ x: b.x, z: b.z, ...large, hx: long + 0.15, hz: long > 2.4 ? 11 : 2.4 }); } return; }
    if (bas > 1.2) return; pleins.push(q); if (haut < 2.2 || Math.max(b.hx, b.hz) < 0.7) return;
    for (const [ax, az, l, d] of [[0, 1, b.hx, b.hz], [0, -1, b.hx, b.hz], [1, 0, b.hz, b.hx], [-1, 0, b.hz, b.hx]] as const) { if (l < 0.7) continue; const fx = ax * q.fz + az * q.fx, fz = -ax * q.fx + az * q.fz, mx = b.x + fx * d, mz = b.z + fz * d, p = [mx + fx * 0.7, mz + fz * 0.7] as const;
      if (rs.some((o, k) => k !== i && pres[k]!.y + pres[k]!.hy - g > 1 && pres[k]!.y - pres[k]!.hy - g < 1 && ecart(o, p[0], p[1]) <= 0)) continue; const int = toits.some((t) => ecart(t, p[0], p[1]) <= 0); if (int && !dedans) continue;
      const y = sol(mx + fx * 0.4, mz + fz * 0.4); murs.push({ x: mx, z: mz, fx, fz, l: l * 2 - (int ? 0.5 : 0), h: Math.min(6, haut), y: int ? Math.max(y, g) : y, ...(int ? { dedans: true } : {}) }); }
  });
  for (const h of houses) { if (Math.abs(h.x - x) > r + 12 || Math.abs(h.z - z) > r + 12) continue; const c = rect(h.x, h.z, h.yaw, h.w / 2, h.d / 2); pleins.push({ ...c, hx: c.hx + 0.02, hz: c.hz + 0.02 });
    // une porte sur chacune des deux façades, dans la travée du milieu : elles restent dégagées
    const n = Math.max(1, Math.floor((h.w - 1.2) / 2.35)), u = -h.w / 2 + h.w / n * (Math.floor(n / 2) + 0.5); for (const k of [-1, 1]) { const [px, pz] = enMonde(c, -k * u, k * (c.hz + 1.1)); reserves.push({ ...c, x: px, z: pz, hx: 0.85, hz: 1.1 }); }
    for (const [ax, az, l, d] of [[0, -1, c.hx, c.hz], [0, 1, c.hx, c.hz], [1, 0, c.hz, c.hx], [-1, 0, c.hz, c.hx]] as const) { const fx = ax * c.fz + az * c.fx, fz = -ax * c.fx + az * c.fz, mx = h.x + fx * (d + 0.09), mz = h.z + fz * (d + 0.09); murs.push({ x: mx, z: mz, fx, fz, l: l * 2 - 0.4, h: 2.2, y: sol(mx + fx * 0.5, mz + fz * 0.5), maison: true, trav: l * 2 / Math.max(1, Math.floor((l * 2 - 1.2) / 2.35)), base: h.y + 0.3, porte: ax === 0 }); } }
  return { murs, pleins, reserves };
}
/** Façades réelles des bâtiments détaillés : elles remplacent les murs devinés d'après les boîtes, percements compris. */
export function dePlans(plans: readonly Plan[], sol: Sol): { murs: Mur[]; reserves: Rect[]; corps: Rect[] } {
  const murs: Mur[] = [], reserves: Rect[] = [], corps: Rect[] = [];
  for (const p of plans) { const C = p.corps.map((c) => rect(c.x, c.z, c.yaw, c.w / 2, c.d / 2)); corps.push(...C); for (const o of p.portes) reserves.push({ x: o.x + o.fx * (o.w > 2.2 ? 5.5 : 1.1), z: o.z + o.fz * (o.w > 2.2 ? 5.5 : 1.1), fx: o.fx, fz: o.fz, hx: o.w / 2 + 0.25, hz: o.w > 2.2 ? 5.5 : 1.1 }); for (const o of p.volees ?? []) reserves.push(rect(o.x, o.z, o.yaw, o.w / 2, o.d / 2));
    for (const m of mursDe(p)) { if (m.mitoyen || m.l < 1.4) continue; const x = m.x + m.fx * 0.05, z = m.z + m.fz * 0.05; if (C.some((c, k) => k !== m.corps && ecart(c, x + m.fx * 0.4, z + m.fz * 0.4) <= 0)) continue;
      // `u` d'un percement se lit de gauche à droite vu de dehors ; l'ancre compte dans l'autre sens
      const lire = (l: readonly Ouverture[]) => l.map((o) => ({ u: -o.u, v: o.v, w: o.w, h: o.h, porte: o.genre !== 'fenetre', volets: o.volets ? o.w / 2 : 0, jardiniere: !!o.jardiniere })), baies = lire(m.origine ?? m.percements);
      murs.push({ x, z, fx: m.fx, fz: m.fz, l: m.l - 0.3, h: baies.length ? 2.2 : Math.min(6, m.h), y: sol(m.x + m.fx * 0.5, m.z + m.fz * 0.5), maison: true, base: m.y, haut: m.h, baies, ...(m.origine ? { vues: lire(m.percements) } : {}), gouttieres: p.corps[m.corps]!.gouttieres, trous: baies.filter((b) => b.v < 0.5).map((b): [number, number] => [b.u - b.w / 2 - 0.15, b.u + b.w / 2 + 0.15]) }); } }
  return { murs, reserves, corps };
}
/** Volumes pleins autour d'un lieu : l'habillage ne s'y enfonce pas. */
const dursPres = (l: readonly Box[], x: number, z: number, r: number) => l.filter((b) => !b.ghost && Math.abs(b.x - x) < r + b.hx + b.hz && Math.abs(b.z - z) < r + b.hx + b.hz);
/** Du lieu le plus important au moins important. */ const RANGS = ['lieu', 'pole', 'jalon', 'rue', 'bord'], avant = (a: string, b: string) => { const p = RANGS.indexOf(a.slice(0, a.indexOf(':'))), q = RANGS.indexOf(b.slice(0, b.indexOf(':'))); return p === q ? a < b : p < q; };
export const pas2 = (s: readonly { x: number; z: number }[], x: number, z: number, r: number, a = 0, b = s.length) => { const o: { x: number; z: number }[] = []; for (let k = a; k < b; k++) { const p = s[k]!; if (Math.abs(p.x - x) < r && Math.abs(p.z - z) < r) o.push({ x: p.x, z: p.z }); } return o; };
export interface Repere { id: string; x: number; z: number; r: number }
/** Même forme que SourceHabillage côté client : le moteur de rendu ne connaît que ces trois fonctions. */
export interface SourceLieux { autour(x: number, z: number, rayon: number): Repere[]; lieu(id: string): HabillageLieu | null; sol(x: number, z: number): number }
export const proches = (l: readonly Repere[], x: number, z: number, R: number) => l.map((e) => ({ e, d: Math.sqrt((e.x - x) * (e.x - x) + (e.z - z) * (e.z - z)) - e.r })).filter((q) => q.d < R).sort((a, b) => a.d - b.d).map((q) => q.e);

// ------------------------------------------------------------------ monde généré
const DE_SITE: Partial<Record<SiteADecorer['role'], RoleLieu>> = { garage: 'garage', station: 'garage', aire: 'aire', bourg: 'aire', motel: 'motel', belvedere: 'belvedere', poste: 'poste', hangar: 'hangar', silos: 'hangar', grange: 'hangar', ferme: 'hangar', phare: 'phare', quai: 'quai', embarcadere: 'quai', col: 'col', cabane: 'cabane', refuge: 'cabane', port: 'port', plage: 'plage', oasis: 'oasis', hameau: 'pension', chapelle: 'pension' };
const CH = { cle: 'borne_chaine', pas: 2.26 }, BP = { cle: 'borne_pierre', pas: 2.4 }, JP = { cle: 'jardiniere_pierre', pas: 2.9 }, BB = { cle: 'bac_bois', pas: 2.6 }, CB = { cle: 'cloture_bois', pas: 3.5 }, MU = { cle: 'muret', pas: 2.8 }, PN = { cle: 'piquet_neige', pas: 6 }, CC = { cle: 'cloture_cassee', pas: 3.6 };
/** Ce qui va avec chaque plan d'aire : scènes favorites, densité, bornes le long des voies. */
const VA_AVEC: Record<PlanCle, [Record<string, number>, number, PlanLieu['bornes'] & object]> = {
  halle: [{ velos: 3, affichage: 2, bacs_fleuris: 3, fontaine: 1, boite_livres: 1 }, 0.7, [BP, JP]], bosquet: [{ table_pause: 2, pique_nique: 3, arbre_banc: 2, boite_livres: 1 }, 0.8, [BB]], terrasses: [{ muret: 6, pots: 3, table_pause: 1, bacs_fleuris: 2 }, 0.6, [MU]], source: [{ pique_nique: 2, muret: 2, pots: 2, grand_arbre: 1 }, 0.6, [BP]],
  belvedere: [{ pancarte: 2, pique_nique: 2, croix: 1, depart_manque: 1 }, 0.5, [BP, CB]], relais: [{ pots: 4, bacs_fleuris: 2, grand_arbre: 1, velos: 1 }, 0.6, [BP, CH]], abandon: [{ travaux: 4, voiture_bachee: 3, virevoltants: 3, depart_manque: 2, cabine: 1 }, 0.8, [CC]], routiers: [{ travaux: 2, cabine: 3, affichage: 3, depart_manque: 2 }, 0.5, []],
  camping: [{ camping_route: 4, feu_camp: 3, bivouac: 4, pique_nique: 3, velos: 1 }, 1, [CB]], marche: [{ marche: 6, velos: 2, affichage: 2, bacs_fleuris: 1 }, 0.8, [CH]], wagon: [{ depart_manque: 4, affichage: 2, velos: 1, voiture_bachee: 1 }, 0.6, [CB]], oratoire: [{ croix: 3, muret: 3, pots: 2, arbre_banc: 1 }, 0.5, [MU, BP]],
  verger: [{ pique_nique: 2, marche: 2, table_pause: 1, voiture_bachee: 1 }, 0.6, [CB]], puits: [{ cactus: 4, virevoltants: 4, pompe_vent: 0.5, pancarte: 2, feu_camp: 1 }, 0.8, []], refuge: [{ feu_camp: 2, bivouac: 1, pancarte: 2, croix: 1 }, 0.4, [PN]], pecheurs: [{ cabines: 2, pique_nique: 1, depart_manque: 1, roseaux: 2 }, 0.6, [CH]],
  pierres: [{ bivouac: 2, muret: 3, feu_camp: 1, pancarte: 1 }, 0.4, [MU]], cinema: [{ affichage: 2, depart_manque: 2, voiture_bachee: 2, virevoltants: 1 }, 0.4, []],
};
/** Lieux habités ou de passage ; jamais un lieu abandonné ou sauvage. */
export const A_TABLEAU: ReadonlySet<string> = new Set(['aire', 'motel', 'garage', 'port', 'quai', 'embarcadere', 'bourg']);
const dist2 = (a: { x: number; z: number }, b: { x: number; z: number }) => (a.x - b.x) * (a.x - b.x) + (a.z - b.z) * (a.z - b.z);
export class MondeHabille implements SourceLieux {
  private memo = new Map<string, HabillageLieu | null>(); /** panneaux d'approche, un petit lieu chacun */ private panneaux = new Map<string, PanneauDe>(); private sites = new Map<string, SiteADecorer>(); private routiers = new Map<string, { x: number; z: number; y: number }>(); private cantons = new Map<string, Repere[]>(); private rues = new Map<string, Maison[]>(); private salles = new Map<string, Piece>(); /** petits intérieurs que le bâti laisse nus */ private recoins = new Map<string, Recoin>();
  private m: MondeGen; constructor(m: MondeGen) { this.m = m; }
  sol(x: number, z: number) { return this.m.ground(x, z).y; }
  /** Un bourg par canton, une âme par bourg : jamais celle de ses voisins directs. */
  private ame(x: number, z: number): Ame { const c = this.m.cantonEn(x, z), n = LES_AMES.length, u = Math.floor(hash2(Math.floor(c.i / 3), Math.floor(c.j / 3), this.m.graine + 177) * n); return LES_AMES[(((c.i % 3 + 3) % 3) * 3 + (c.j % 3 + 3) % 3 + u) % n]!; }
  private canton(i: number, j: number): Repere[] { const k = i + ',' + j; let l = this.cantons.get(k); if (!l) { if (this.cantons.size > 40) { const v = this.cantons.keys().next().value!; for (const e of this.cantons.get(v)!) { this.sites.delete(e.id); this.routiers.delete(e.id); this.rues.delete(e.id); this.salles.delete(e.id); this.recoins.delete(e.id); this.panneaux.delete(e.id); this.memo.delete(e.id); this.tries.delete(e.id); } this.cantons.delete(v); } l = this.m.sites(i, j).filter((s) => DE_SITE[s.role]).map((s) => { this.sites.set(s.id, s); return { id: s.id, x: s.emprise.x, z: s.emprise.z, r: s.emprise.r }; }); 
    // maisons hors de tout lieu nommé : un petit lieu par pâté, pour que la rue et les façades aient leur vie
    const pates = new Map<string, Maison[]>(); for (const h of this.m.decor(i, j).houses) { if (l.some((s) => (h.x - s.x) * (h.x - s.x) + (h.z - s.z) * (h.z - s.z) < (s.r + 6) * (s.r + 6))) continue; const g = Math.floor(h.x / 44) + ':' + Math.floor(h.z / 44), p = pates.get(g); if (p) p.push(h); else pates.set(g, [h]); }
    for (const [g, p] of pates) { let x = 0, z = 0; for (const h of p) { x += h.x / p.length; z += h.z / p.length; } let r = 0; for (const h of p) r = Math.max(r, Math.sqrt((h.x - x) * (h.x - x) + (h.z - z) * (h.z - z)) + Math.max(h.w, h.d) / 2 + 5); const id = `rue:${i}:${j}:${g}`; this.rues.set(id, p); l.push({ id, x, z, r: Math.min(38, r) }); }
    // bords de route : seulement là où le terrain s'y prête, loin des lieux nommés
    const c = this.m.canton(i, j); for (const q of c.routes) { if (q.rang === 'rue' || q.rang === 'desserte' || q.rang === 'acces') continue; for (let a = 30; a < q.samples.length - 30; a += 140) { const u = hash2(a, Math.floor(q.samples[0]!.x), this.m.graine + 71), p = q.samples[a + Math.floor(u * 70)]; if (!p || p.tunnel || this.m.cantonEn(p.x, p.z) !== c) continue; const s = u * 97 % 1 < 0.5 ? 1 : -1, d = q.half + 11, x = p.x + p.tz * d * s, z = p.z - p.tx * d * s; if (l.some((f) => (f.x - x) * (f.x - x) + (f.z - z) * (f.z - z) < (f.r + 14) * (f.r + 14))) continue; const y = this.sol(x, z); if (Math.abs(this.sol(x + 5, z) - y) + Math.abs(this.sol(x, z + 5) - y) > 1.6) continue; const e = this.m.eau(x, z); if (e && e.dist < 4) continue; const id = `bord:${q.id}:${a}`; this.routiers.set(id, { x, z, y }); l.push({ id, x, z, r: 14 }); } }
    this.m.decor(i, j).plans.forEach((p, a) => ((p as { pieces?: Piece[] }).pieces ?? []).forEach((q, b) => { const id = `salle:${i}:${j}:${a}:${b}`; this.salles.set(id, q); l!.push({ id, x: q.x, z: q.z, r: Math.max(q.w, q.d) * 0.72 }); }));
    this.m.decor(i, j).plans.forEach((p, a) => { const am = this.m.ambiance(p.cadre.x, p.cadre.z, p.cadre.y); recoinsDe(p, am.biome, am.neige).forEach((q, b) => { const id = `coin:${i}:${j}:${a}:${b}`; this.recoins.set(id, q); l!.push({ id, x: q.x, z: q.z, r: Math.max(q.w, q.d) * 0.72 }); }); });
    // vus de loin : leur rayon les fait préparer et garder bien avant le mobilier ordinaire
    for (const p of c.panneaux ??= panneauxDe(this.m, c)) { this.panneaux.set(p.id, p); l.push({ id: p.id, x: p.x, z: p.z, r: 70 }); }
    this.cantons.set(k, l); } return l; }
  autour(x: number, z: number, rayon: number) { return proches(this.m.cantonsDans(x - rayon, z - rayon, x + rayon, z + rayon).flatMap((c) => this.canton(c.i, c.j)), x, z, rayon); }
  /** Troncs du générateur : des obstacles comme les autres. */
  private troncs(x: number, z: number, r: number): Rect[] { const o: Rect[] = []; for (let i = Math.floor((x - r) / 128); i <= Math.floor((x + r) / 128); i++) for (let j = Math.floor((z - r) / 128); j <= Math.floor((z + r) / 128); j++) for (const t of this.m.treesIn(i, j)) if (t.kind !== 2 && (t.x - x) * (t.x - x) + (t.z - z) * (t.z - z) < r * r) o.push(rect(t.x, t.z, 0, 0.6, 0.6)); return o; }
  private buissons(x: number, z: number, r: number): Rect[] { const o: Rect[] = []; for (let i = Math.floor((x - r) / 128); i <= Math.floor((x + r) / 128); i++) for (let j = Math.floor((z - r) / 128); j <= Math.floor((z + r) / 128); j++) for (const t of this.m.treesIn(i, j)) if (t.kind === 2 && (t.x - x) * (t.x - x) + (t.z - z) * (t.z - z) < r * r) o.push(rect(t.x, t.z, 0, 0.8, 0.8)); return o; }
  private bord(id: string, { x, z, y }: { x: number; z: number; y: number }): Lieu3 {
    const m = this.m, R = 40, st = m.statiquesDans(x - R, z - R, x + R, z + R), b = deBoites(st.boxes, st.houses, st.roofs, (u, v) => m.ground(u, v).y, x, z, 18, false), a = m.ambiance(x, z, y); return { id, role: 'campagne', x, z, y, r: 14, biome: a.biome, graine: grainer(Math.floor(x), Math.floor(z), m.graine, 9000), durs: dursPres(st.boxes, x, z, 22), voies: m.routesDans(x - R, z - R, x + R, z + R).map((q) => ({ pts: pas2(q.samples, x, z, R), half: q.half })).filter((v) => v.pts.length > 0), murs: [], pleins: b.pleins.concat(this.troncs(x, z, 18)), reserves: b.reserves.concat(st.places.map((p) => rect(p.x, p.z, p.yaw, 1.9, p.long / 2 + 0.6))), acces: [], bords: [], sol: (u, v) => m.ground(u, v).y, eau: null, neige: a.neige };
  }
  /** Un pâté de maisons : seules ses propres façades sont garnies, chacune selon son humeur ; tout le reste du voisinage fait obstacle, jardins compris. */
  /** Pièces visitables d'un lieu déjà annoncé par `autour` ou `canton`. */
  pieces(id: string): Piece[] { const o = this.salles.get(id), H = this.rues.get(id); return o ? [o] : H ? this.rue(id, H).pieces ?? [] : []; }
  private rue(id: string, H: Maison[]): Lieu3 {
    const m = this.m, L = this.cantons.get(id.split(':').slice(1, 3).join(','))!.find((e) => e.id === id)!, { x, z, r } = L, R = r + 26, y = m.ground(x, z).y, st = m.statiquesDans(x - R, z - R, x + R, z + R), sol: Sol = (a, b) => m.ground(a, b).y, T = { sol, eau: () => 999, route: (a: number, b: number, d: number) => routeDe(m, a, b, d) }, am = m.ambiance(x, z, y);
    const base = deBoites(st.boxes, H.filter((h) => !detaillee(h)), [], sol, x, z, r + 6, false), nus = base.murs.filter((w) => w.maison); base.murs = [];
    const theme = (h: Maison): Theme => { if (h.usage === 'commerce') return 'commerce'; const u = hash2(Math.floor(h.x), Math.floor(h.z), m.graine + 77), f = am.neige > 0.4, mer = h.presEau || am.biome === 'plages' || am.biome === 'falaises', l = THEMES.filter((t) => t !== 'commerce' && (t !== 'mer' || mer) && (t !== 'repos' || !f) && (t !== 'jardin' || !(f || am.biome === 'dunes' || am.biome === 'saline' || am.biome === 'canyon'))); return l[Math.floor(u * l.length)]!; };
    const proche = (w: Mur) => { let b = 1e12, o = H[0]!; for (const h of H) { const d = (h.x - w.x) * (h.x - w.x) + (h.z - w.z) * (h.z - w.z); if (d < b) { b = d; o = h; } } return o; };
    const pieces: Piece[] = [], jardins = (p: Plan) => { for (const s of p.sols) base.pleins.push(rect(s.x, s.z, s.yaw, s.w / 2, s.d / 2)); };
    for (const h of H) if (detaillee(h)) { const p = planMaison(demandeDe(h), T), F = dePlans([p], sol), t = theme(h); jardins(p); pieces.push(...((p as { pieces?: Piece[] }).pieces ?? [])); base.murs.push(...F.murs.map((w) => ({ ...w, theme: t }))); base.pleins.push(...F.corps); base.reserves.push(...F.reserves); } for (const w of nus) base.murs.push({ ...w, theme: theme(proche(w)) }); for (const p of st.plans) { jardins(p); base.reserves.push(...dePlans([p], sol).reserves); }
    for (const h of st.houses) base.pleins.push(rect(h.x, h.z, h.yaw, h.w / 2, h.d / 2)); for (const l of st.lamps) base.pleins.push(rect(l.x, l.z, 0, 0.3, 0.3)); for (const q of st.signs) if (q.y - sol(q.x, q.z) < 3.5) base.pleins.push(rect(q.x, q.z, q.yaw, q.w / 2, 0.3)); for (const p of st.places) base.reserves.push(rect(p.x, p.z, p.yaw, 1.9, p.long / 2 + 0.6)); base.pleins.push(...this.troncs(x, z, r + 8));
    // ce qu'un autre lieu habille déjà lui reste
    for (const e of this.autour(x, z, r + 4)) if (!e.id.startsWith('rue:') && !e.id.startsWith('bord:') && !e.id.startsWith('salle:') && !e.id.startsWith('coin:')) base.murs = base.murs.filter((w) => (w.x - e.x) * (w.x - e.x) + (w.z - e.z) * (w.z - e.z) > e.r * e.r);
    return { id, role: 'rue', x, z, y, r, biome: am.biome, graine: grainer(Math.floor(x), Math.floor(z), m.graine, 9000), durs: dursPres(st.boxes, x, z, r + 6), voies: m.routesDans(x - R, z - R, x + R, z + R).map((q) => ({ pts: pas2(q.samples, x, z, R), half: q.half })).filter((v) => v.pts.length > 0), ...base, ...(pieces.length ? { pieces } : {}), arbres: this.arbres(x, z, r + 13), acces: [], bords: [], sol, eau: null, neige: am.neige, ame: this.ame(x, z), prives: m.cantonsDans(x - R, z - R, x + R, z + R).flatMap((c) => m.decor(c.i, c.j).jardins).filter((q) => Math.abs(q.x - x) < R + 30 && Math.abs(q.z - z) < R + 30).map((q) => rect(q.x, q.z, q.yaw, q.w / 2, q.d / 2)) };
  }
  /** Lieu nommé tel que le décor le reçoit ; null s'il n'est pas connu ici. */
  decrit(id: string): Lieu3 | null { const s = this.sites.get(id); return s ? this.decrire(s) : null; }
  decrire(s: SiteADecorer): Lieu3 {
    const m = this.m, { x, z, y, r } = s.emprise, R = r + 34, role = DE_SITE[s.role]!, st = m.statiquesDans(x - R, z - R, x + R, z + R), sol: Sol = (a, b) => m.ground(a, b).y, base = deBoites(st.boxes, st.houses.filter((h) => !detaillee(h)), st.roofs, sol, x, z, r + 6, role === 'quai' || role === 'port');
    const T = { sol, eau: () => 999, route: (a: number, b: number, d: number) => routeDe(m, a, b, d) }, pres = (a: number, b: number) => Math.abs(a - x) < r + 14 && Math.abs(b - z) < r + 14, F = dePlans([...st.plans.filter((p) => pres(p.cadre.x, p.cadre.z)), ...st.houses.filter((h) => detaillee(h) && pres(h.x, h.z)).map((h) => planMaison(demandeDe(h), T))], sol);
    { const M = corpsMeubles(st.plans); if (M.length) base.murs = base.murs.filter((q) => !M.some((c) => ecart(c, q.x + q.fx * 0.4, q.z + q.fz * 0.4) <= 0)); } // la face intérieure d'un mur n'est pas une façade
    base.murs = base.murs.filter((q) => q.dedans || !F.murs.some((w) => { const dx = q.x - w.x, dz = q.z - w.z; return q.fx * w.fx + q.fz * w.fz > 0.9 && Math.abs(dx * w.fx + dz * w.fz) < 0.6 && Math.abs(dx * w.fz - dz * w.fx) < w.l / 2 + 0.4; })).concat(F.murs); base.pleins.push(...F.corps); base.reserves.push(...F.reserves);
    // toute emprise de bâtiment et toute lampe sont pleines, quelle que soit leur construction
    for (const b of st.houses) base.pleins.push(rect(b.x, b.z, b.yaw, b.w / 2, b.d / 2)); for (const l of st.lamps) base.pleins.push(rect(l.x, l.z, 0, 0.3, 0.3));
    for (const p of st.places) base.reserves.push(rect(p.x, p.z, p.yaw, 1.9, p.long / 2 + 0.6));
    base.pleins.push(...this.troncs(x, z, r + 8));
    const rs = m.routesDans(x - R, z - R, x + R, z + R), entrees = new Set(s.acces.map((a) => a.route)), voies: Voie[] = rs.map((q) => ({ pts: pas2(q.samples, x, z, R), half: q.half, entree: entrees.has(q.id) })).filter((v) => v.pts.length > 0), acces = s.acces.map((a) => ({ x: a.x, z: a.z })), bords: Bord[] = [];
    const c = m.cantonEn(x, z); for (const b of c.bacs) for (const e of [b.a, b.b]) if ((e.x - x) * (e.x - x) + (e.z - z) * (e.z - z) < R * R) { base.reserves.push({ x: e.x, z: e.z, fx: b.dx, fz: b.dz, hx: b.wid / 2 + 0.8, hz: b.len / 2 + 14 }); for (const q of st.signs) if ((q.x - e.x) * (q.x - e.x) + (q.z - e.z) * (q.z - e.z) < 900 && q.y - sol(q.x, q.z) < 3.5) base.reserves.push(rect(q.x, q.z, q.yaw, q.w / 2 + 0.6, 1.6)); /* panneau du bac */ const dd = Math.sqrt((e.x - x) * (e.x - x) + (e.z - z) * (e.z - z)) || 1; acces.push({ x: x + (e.x - x) / dd * r * 0.8, z: z + (e.z - z) / dd * r * 0.8 }); }
    // bande peinte vers le pont élévateur, aux deux bouts de la halle (`GUIDE` de garages.ts), avec de quoi y arriver droit : rien ne s'y pose
    if (role === 'garage') for (const p of st.plans) for (const q of p.ponts ?? []) base.reserves.push(rect(q.x, q.z, q.yaw, 2.7, 40));
    if (role === 'belvedere') base.reserves.push({ x: x + s.axe.dx * 20, z: z + s.axe.dz * 20, fx: s.axe.dx, fz: s.axe.dz, hx: 11, hz: 20 }); // rien entre l'œil et l'horizon
    const am = m.ambiance(x, z, y); let plan: PlanLieu | undefined; if (s.role === 'aire') { const p = planAire(m.atlas, c.i, c.j), [aime, densite, bornes] = VA_AVEC[p.cle], bord = rs.some((q) => q.rang === 'acces' && s.acces.some((e) => e.route === q.id)); plan = { cle: p.cle, recit: p.fiche.recit, fx: s.axe.lx, fz: s.axe.lz, poses: batirAire(p, null, bord), coins: detailsAbri(p, am.neige, bord), bati: 4.4, aime, densite, bornes, sol: p }; }
    return { ...(plan ? { plan } : {}), id: s.id, role, x, z, y, r, biome: s.biome, graine: s.graine, voies, durs: dursPres(st.boxes, x, z, r + 30), ...base, acces, bords, sol, eau: s.eau ? s.eau.niveau : null, neige: am.neige, ...(s.role === 'bourg' ? { ame: this.ame(x, z) } : {}) };
  }
  private arbres(x: number, z: number, r: number) { const l: { x: number; z: number; bas: boolean }[] = []; for (let a = Math.floor((x - r) / 128); a <= Math.floor((x + r) / 128); a++) for (let b = Math.floor((z - r) / 128); b <= Math.floor((z + r) / 128); b++) for (const t of this.m.treesIn(a, b)) if (Math.abs(t.x - x) < r && Math.abs(t.z - z) < r) l.push({ x: t.x, z: t.z, bas: t.kind === 2 }); return l; }
  /**
   * Deux lieux voisins composent chacun de leur côté : là où leurs objets se rencontrent, le lieu le plus important garde les siens.
   * On compare à ce que le voisin a composé avant ce tri, pour que l'ordre de visite n'y change rien.
   */
  lieu(id: string): HabillageLieu | null {
    const d = this.tries.get(id); if (d) return d; const H = this.brut(id); if (!H || /^(salle|coin|panneau):/.test(id)) return H; const e = this.repere(id); if (!e) return H;
    const V = this.autour(e.x, e.z, e.r + 4).filter((q) => q.id !== id && !/^(salle|coin):/.test(q.id) && (q.x - e.x) * (q.x - e.x) + (q.z - e.z) * (q.z - e.z) < (q.r + e.r + 4) * (q.r + e.r + 4)), autres: { q: Rect; y0: number; y1: number; prime: boolean; facade: boolean }[] = [];
    const vol = (o: HabillageLieu['objets'][number]) => { const b = FICHES_DECOR[o.cle]?.b, q = b && o.src === 'habillage' && !/^(cable|plaque_egout|grille_eau)/.test(o.cle) ? emprise(o) : null; return q && b ? { q, y0: o.y + Math.max(0, b[1]!) * o.ech[1], y1: o.y + b[4]! * o.ech[1] } : null; };
    for (const q of V) for (const o of this.brut(q.id)?.objets ?? []) { if ((o.x - e.x) * (o.x - e.x) + (o.z - e.z) * (o.z - e.z) > (e.r + 8) * (e.r + 8)) continue; const v = vol(o), prime = avant(q.id, id), facade = !!o.facade; if (v && (prime || !facade)) autres.push({ ...v, prime, facade }); } // une décoration de façade ne chasse jamais un objet posé, et lui cède même s'il est au voisin le moins important
    let R = H; if (autres.length) { const l = H.objets.filter((o) => { const v = vol(o); return !v || !autres.some((w) => (o.facade ? w.prime || !w.facade : w.prime && !w.facade) && Math.abs(w.q.x - v.q.x) < 4 && Math.abs(w.q.z - v.q.z) < 4 && v.y0 < w.y1 - 0.02 && w.y0 < v.y1 - 0.02 && croise(v.q, w.q, -0.01)); }); if (l.length < H.objets.length) { const g = new Set(l), partis = H.objets.filter((o) => !g.has(o) && !o.facade).map((o) => emprise(o)!); // ce qui était posé dessus et l'ombre de contact partent avec
      R = { ...H, objets: l.filter((o) => !partis.some((p) => ecart(p, o.x, o.z) <= 0)), traces: H.traces.filter((t) => t.genre !== 'contact' || !partis.some((p) => Math.abs(t.x - p.x) < 0.02 && Math.abs(t.z - p.z) < 0.02)) }; } }
    R = this.avecTableau(id, R); this.tries.set(id, R); return R;
  }
  /**
   * Un tableau d'annonces dans chaque lieu habité ou de passage qui n'en a pas : au bord de la cour, face à la chaussée ou à la place, sous un lampadaire si possible.
   * Posé en tout dernier, après le décor : rien ne bouge, rien ne change de numéro. Aucune place franche : pas de tableau.
   */
  private avecTableau(id: string, H: HabillageLieu): HabillageLieu {
    const s = this.sites.get(id), aUn = (h: HabillageLieu | null) => !!h?.objets.some((o) => o.cle === 'panneau_affichage'); if (!s || !A_TABLEAU.has(s.role) || aUn(H)) return H; const L = this.decrire(s), M = H.manoeuvre ?? habiller(L).manoeuvre, V = this.autour(L.x, L.z, L.r + 4).filter((q) => q.id !== id && !/^(salle|coin):/.test(q.id));
    if (s.role === 'bourg' && V.some((q) => this.brut(q.id)?.objets.some((o) => o.cle === 'panneau_affichage' && dist2(o, L) < 45 * 45))) return H; // la place du village a déjà le sien, dans la rue
    const pres = (o: { x: number; z: number }) => dist2(o, L) < (L.r + 8) * (L.r + 8), decor = [H, ...V.map((q) => this.brut(q.id))].flatMap((h) => h?.objets ?? []).filter(pres).flatMap((o) => { if (o.src === 'vegetation') return [rect(o.x, o.z, 0, 0.5, 0.5)]; const q = /^(cable|plaque_egout|grille_eau)/.test(o.cle) ? null : emprise(o); return q ? [q] : []; });
    const durs = (L.durs ?? []).filter((d) => d.y + d.hy > L.sol(d.x, d.z) + 0.25 && d.y - d.hy < L.sol(d.x, d.z) + 3).map((d) => rect(d.x, d.z, d.yaw, d.hx, d.hz)), murs = L.murs.map((w) => ({ x: w.x, z: w.z, fx: w.fx, fz: w.fz, hx: w.l / 2, hz: 0.15 })), pleins = [...L.pleins, ...decor, ...durs, ...murs], haies = this.buissons(L.x, L.z, L.r + 9), lampes = this.m.statiquesDans(L.x - L.r - 9, L.z - L.r - 9, L.x + L.r + 9, L.z + L.r + 9).lamps, axes = L.voies.flatMap((v) => v.pts.map((p) => ({ x: p.x, z: p.z, h: v.half })));
    let mieux: { x: number; z: number; yaw: number } | null = null, note = Infinity; const R = L.r + (s.role === 'bourg' ? 8 : 2);
    for (let a = -R; a <= R; a += 1.25) for (let b = -R; b <= R; b += 1.25) {
      if (a * a + b * b > R * R) continue; const x = L.x + a, z = L.z + b; let bord = 1e9, vx = L.x, vz = L.z; for (const p of axes) { const d = Math.sqrt((p.x - x) * (p.x - x) + (p.z - z) * (p.z - z)) - p.h; if (d < bord) { bord = d; vx = p.x; vz = p.z; } } if (bord < 1.6) continue;
      let lampe = 9; for (const l of lampes) { const d = Math.sqrt((l.x - x) * (l.x - x) + (l.z - z) * (l.z - z)); if (d < lampe) lampe = d; }
      const cote = (tx: number, tz: number): number | null => { const l = Math.sqrt((tx - x) * (tx - x) + (tz - z) * (tz - z)); return l < 0.5 ? null : Math.round(atan2D(tx - x, tz - z) / (Math.PI / 12)) * (Math.PI / 12); };
      for (const [k, yaw] of [cote(vx, vz), cote(L.x, L.z)].entries()) {
        if (yaw === null) continue; const n = Math.abs(bord - 3.5) * 0.7 + (lampe < 2 ? 2 : lampe) * 1.1 + Math.sqrt(a * a + b * b) * 0.12 + k * 1.5; if (n >= note) continue;
        const q = rect(x, z, yaw, 1.15, 0.45), devant = { ...q, x: x + q.fx * 1.35, z: z + q.fz * 1.35, hx: 0.9, hz: 0.9 }; if (L.voies.some((v) => surVoie(q, v, 1.2) || surVoie(devant, v, 0.2)) || [q, devant].some((e) => L.reserves.some((w) => croise(e, w)) || L.prives?.some((w) => croise(e, w)) || pleins.some((w) => croise(e, w)) || haies.some((w) => croise(e, w))) || surPassage(q, M)) continue;
        let bas = Infinity, haut = -Infinity, sec = true; for (const u of [-1, 0, 1]) for (const w of [-1, 0, 3]) { const [X, Z] = enMonde(q, u * q.hx, w * q.hz), y = L.sol(X, Z); if (L.eau !== null && y < L.eau + 0.3) sec = false; if (y < bas) bas = y; if (y > haut) haut = y; } if (!sec || haut - bas > 0.35) continue;
        mieux = { x, z, yaw }; note = n;
      }
    }
    if (!mieux) return H; const { x, z, yaw } = mieux, y = L.sol(x, z); return { ...H, objets: [...H.objets, { cle: 'panneau_affichage', src: 'habillage', x, y, z, yaw, ech: [1, 1, 1], usure: 0.3, depot: (L.neige ?? 0) > 0.4 ? 1 : 0, solide: true, scene: -1, action: { geste: 'lire', texte: 'Lire les affiches', id: `${id}:tableau` } }], traces: [...H.traces, { genre: 'contact', x, y, z, yaw, w: 2.3, l: 0.6, g: 0.5 }] };
  }
  private tries = new Map<string, HabillageLieu>();
  private repere(id: string): Repere | null { const s = this.sites.get(id); if (s) return { id, x: s.emprise.x, z: s.emprise.z, r: s.emprise.r }; const b = this.routiers.get(id); for (const l of this.cantons.values()) { const e = l.find((q) => q.id === id); if (e) return e; } return b ? { id, x: b.x, z: b.z, r: 14 } : null; }
  private brut(id: string): HabillageLieu | null { const d = this.memo.get(id); if (d !== undefined) return d; const w = this.panneaux.get(id); if (w) { const h: HabillageLieu = { id, objets: [{ cle: w.cle, src: 'habillage', x: w.x, y: w.y, z: w.z, yaw: w.yaw, ech: [1, 1, 1], usure: 0.35, depot: w.neige ? 1 : 0, solide: true, scene: -1 }], traces: [{ genre: 'contact', x: w.x, y: w.y, z: w.z, yaw: w.yaw, w: 2.4, l: 0.5, g: 0.5 }], scenes: [], manoeuvre: { disque: null, passages: [], balaye: [] } }; this.memo.set(id, h); return h; } const o = this.salles.get(id); if (o) { const h = salle(id, o, this.m.graine, this.m.ambiance(o.x, o.z, o.y).biome); this.memo.set(id, h); return h; } const n = this.recoins.get(id); if (n) { const h = garnirRecoin(id, n); this.memo.set(id, h); return h; } const s = this.sites.get(id), b = this.routiers.get(id), q = this.rues.get(id); if (!s && !b && !q) return null; const h = habiller(s ? this.decrire(s) : q ? this.rue(id, q) : this.bord(id, b!)); this.memo.set(id, h); return h; }
}

const parMonde = new WeakMap<MondeGen, MondeHabille>();
/** Habillage d'un monde, un seul par fil d'exécution : l'affichage et les collisions relisent les mêmes lieux. */
export function habillageDe(m: MondeGen): MondeHabille { let h = parMonde.get(m); if (!h) parMonde.set(m, h = new MondeHabille(m)); return h; }
/** Ce qu'un véhicule renverse au lieu de s'y arrêter, en kilos. À pied, tout cela arrête, sauf ce qui s'enjambe. */
export const LEGERS: Record<string, number> = {
  panneau_garage_emaille_d: 28, panneau_garage_emaille_g: 28, panneau_garage_bois_d: 40, panneau_garage_bois_g: 40, panneau_garage_beton_d: 60, panneau_garage_beton_g: 60, panneau_garage_desert_d: 24, panneau_garage_desert_g: 24,
  chaise_pliante: 4, cones: 6, valise: 12, skis: 5, surf: 6, sac_poubelle: 8, transat: 5, fauteuil_toile: 5, echelle: 9, caisse_bois: 7, pelle_neige: 3, outils_jardin: 8, velo: 14, diable: 12, marmite_trepied: 14, cric: 15, poubelle_rue: 18, barriere_chantier: 16, panneau_bois: 15, portiere: 20,
  casiers_pile: 30, tonneau: 25, fut_couche: 22, brasero: 15, brasero_fut: 20, epouvantail: 10, kayak: 22, parasol_ferme: 14, table_pliante: 8, terrasse: 25, terrasse_rangee: 40, billot: 45, servante: 45,
  sac_dos: 8, jerrican: 10, glaciere: 8, bidon_huile: 5, boite_outils: 10, bobine_cable: 15, caisses_poisson: 8, casier: 9, pot_fleuri: 12, crane: 6, filet_tas: 25, bouees_grappe: 10, virevoltant: 1, tas_neige: 60, piquenique: 6, piquet_neige: 4, lanterne_tempete: 2, bouteilles: 3, casier_bouteilles: 8, kiosque_menu: 10,
  chaise_terrasse: 4, gueridon: 14, ardoise_menu: 7, tabouret_bar: 6, cageot: 5, colis: 9, valises: 14, chariot_bagages: 32, etendoir: 8, lutrin: 13, porte_cierges: 8, boulier: 5, pupitre_ecole: 24, tableau_noir: 32, objets_trouves: 20, bacs_tri: 34, presentoir_huile: 14, presentoir_pain: 28, etal_marche: 46, casier_tri: 22, banc_chapelle: 28,
};
/** Objets que l'on renverse, dans un rectangle : x, y, z du centre, lacet, demi-tailles, masse. `x` et `z` de l'objet suivent, pour le retrouver à l'écran. */
export function legersHabillage(m: MondeGen, x0: number, z0: number, x1: number, z1: number): number[] {
  const S = habillageDe(m), o: number[] = [], cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, dx = x1 - x0, dz = z1 - z0;
  for (const e of S.autour(cx, cz, Math.sqrt(dx * dx + dz * dz) / 2 + 6)) { const H = S.lieu(e.id); if (!H) continue; for (const a of H.objets) { const kg = a.src === 'habillage' ? LEGERS[a.cle] : 0; if (!kg) continue; const q = emprise(a), b = FICHES_DECOR[a.cle]?.b; if (!q || !b || q.x < x0 || q.x >= x1 || q.z < z0 || q.z >= z1) continue;
    const bas = b[1]! * a.ech[1], haut = b[4]! * a.ech[1]; if (haut - Math.max(0, bas) < 0.12 || a.y + bas - m.ground(a.x, a.z).y > 0.5) continue; /* posé sur un meuble, il tombe avec lui */ const y0 = Math.max(-0.1, bas); o.push(q.x, a.y + (y0 + haut) / 2, q.z, a.yaw, Math.max(0.06, q.hx), (haut - y0) / 2, Math.max(0.06, q.hz), kg, a.x, a.z); } }
  return o;
}
const TRONC = /^(platane|chene|hetre|epicea|pin|cypres)_/;
/** Ce que l'habillage pose de solide dans un rectangle, troncs compris, sous la forme de `solidesDans` : x, y, z, lacet, hx, hy, hz. */
export function solidesHabillage(m: MondeGen, x0: number, z0: number, x1: number, z1: number): number[] {
  const S = habillageDe(m), o: number[] = [], cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, dx = x1 - x0, dz = z1 - z0, dans = (x: number, z: number) => x >= x0 && x < x1 && z >= z0 && z < z1;
  for (const e of S.autour(cx, cz, Math.sqrt(dx * dx + dz * dz) / 2 + 6)) { const H = S.lieu(e.id); if (!H) continue; for (const b of boitesHabillage({ ...H, objets: H.objets.filter((a) => !LEGERS[a.cle]) })) if (dans(b.x, b.z)) o.push(b.x, b.y, b.z, b.yaw, b.hx, b.hy, b.hz); for (const a of H.objets) if (a.src === 'vegetation' && TRONC.test(a.cle) && dans(a.x, a.z)) o.push(a.x, a.y + 1.5, a.z, a.yaw, 0.26 * a.ech[0], 1.5, 0.26 * a.ech[0]); }
  return o;
}

/** Même source, vue depuis une origine locale (`vueLocale` du générateur) : le rendu et la physique restent précis loin du zéro du monde. */
export function decaler(s: SourceLieux, ox: number, oz: number): SourceLieux {
  const d = <T extends { x: number; z: number }>(e: T): T => ({ ...e, x: e.x - ox, z: e.z - oz });
  return { autour: (x, z, r) => s.autour(x + ox, z + oz, r).map(d), sol: (x, z) => s.sol(x + ox, z + oz), lieu: (id) => { const H = s.lieu(id); return H && { ...H, ...(H.cour ? { cour: { ...H.cour, x0: H.cour.x0 - ox, z0: H.cour.z0 - oz, cx: H.cour.cx - ox, cz: H.cour.cz - oz } } : {}), objets: H.objets.map(d), traces: H.traces.map(d), scenes: H.scenes.map((e) => ({ ...d(e), ...(e.pied ? { pied: d(e.pied) } : {}) })), manoeuvre: { disque: H.manoeuvre.disque && d(H.manoeuvre.disque), passages: H.manoeuvre.passages.map((p) => ({ ...p, a: d(p.a), b: d(p.b) })), balaye: H.manoeuvre.balaye.map(d) } }; } };
}
