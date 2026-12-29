/** Objets posés des haltes et bac. Les pièces viennent de decor.glb ; chacune a une version procédurale si le fichier manque. */
import { lampe } from './lampes.ts';
import { BACS, FERRY, flat, HOUSES, loinDuBac, type FicheBac, type Mat } from '@roader/world';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import type { Scene } from '@babylonjs/core/scene';
import { loadGlb, piecesOf } from '../entities/models.ts';
import { SKINS } from './bati.ts';
import { Builder, hex, type Skin } from './build.ts';
import type { Glow } from './routes.ts';

type Groups = { mat: string; pos: number[]; nor: number[]; uv: number[]; idx: number[] }[];
export type Pieces = Map<string, { groups: Groups }>;
const L: Record<string, Skin> = {
  creme: { l: -1, c: hex('#e9dcbb'), r: 0.45 }, vert: { l: -1, c: hex('#1f5a4c'), r: 0.4 }, orange: { l: -1, c: hex('#d9552b'), r: 0.4 }, ocre: { l: -1, c: hex('#d99a2b'), r: 0.45 }, vitre_maison: { l: -1, c: [0.03, 0.04, 0.045], r: 0.08 }, laiton: { l: -1, c: [0.6, 0.42, 0.14], r: 0.3, m: 0.9 },
  lampe: { l: -1, c: [1, 0.8, 0.5], g: 1 }, fonte: { l: -1, c: [0.05, 0.052, 0.055], r: 0.55, m: 0.5 }, noir: { l: -1, c: [0.02, 0.02, 0.022], r: 0.5 }, feu_rouge: { l: -1, c: [0.5, 0.03, 0.02], r: 0.2 }, feu_orange: { l: -1, c: [0.7, 0.25, 0.03], r: 0.2 }, optique: { l: -1, c: [0.6, 0.6, 0.55], r: 0.1, m: 0.4 },
  corde: { l: -1, c: [0.42, 0.31, 0.17], r: 0.95 }, acier: { l: -1, c: [0.3, 0.31, 0.31], r: 0.45, m: 0.7 }, bois: { l: 10, c: [0.3, 0.19, 0.1], s: 1.1, r: 1 }, bois_clair: { l: 10, c: [0.5, 0.35, 0.2], s: 1.1, r: 1 }, rouille: { l: 7, c: [0.25, 0.095, 0.04], s: 1.2, r: 1 }, pierre: { l: 8, c: [0.44, 0.39, 0.31], s: 2, r: 1 }, beton: { l: 7, c: [0.38, 0.36, 0.33], s: 2, r: 1 }, habitacle: { l: -1, c: [0.09, 0.085, 0.07], r: 0.8 },
  caoutchouc: { l: -1, c: [0.022, 0.022, 0.024], r: 0.85 }, chrome: { l: -1, c: [0.6, 0.6, 0.6], r: 0.2, m: 0.95 }, alu: { l: -1, c: [0.5, 0.51, 0.52], r: 0.4, m: 0.8 }, 'apprêt': { l: 7, c: [0.34, 0.33, 0.31], s: 1.6, r: 0.9 }, feuille: { l: 0, c: [0.07, 0.13, 0.03], s: 0.5, r: 1 }, fleur: { l: -1, c: hex('#d95d7a'), r: 0.7 }, terre: { l: 1, c: [0.06, 0.04, 0.025], s: 0.6 }, tissu: { l: -1, c: [0.35, 0.2, 0.12], r: 0.95 }, carton: { l: -1, c: [0.4, 0.28, 0.16], r: 0.95 }, cadran: { l: -1, c: [0.8, 0.76, 0.64], r: 0.6 }, email: { l: -1, c: [0.75, 0.73, 0.66], r: 0.25 }, papier: { l: -1, c: [0.7, 0.63, 0.48], r: 0.95 },
};
const skin = (m: string): Skin => L[m] ?? SKINS[m as Mat] ?? L['acier']!;
export async function loadPieces(): Promise<Pieces> { const g = await loadGlb(`${import.meta.env?.BASE_URL ?? '/'}models/decor.glb`); try { return g ? piecesOf(g) : new Map(); } catch (e) { console.warn('decor.glb illisible, décor procédural :', e); return new Map(); } }

/** Garde-corps, repris du GLB ou dessiné. */
function railing(b: Builder, P: Pieces, x: number, z: number, yaw: number) { const p = P.get('bac_garde_corps'); if (p) b.piece(p.groups, skin, x, 0, z, yaw); else { const c = Math.cos(yaw), s = Math.sin(yaw), at = (u: number, y: number): [number, number, number] => [x + u * c, y, z - u * s]; for (const y of [0.43, 0.76, 1.1]) b.tube(at(-1, y), at(1, y), 0.025, 0.025, 6, L['creme']!); for (const u of [-1, 0]) b.tube(at(u, 0), at(u, 1.1), 0.025, 0.025, 6, L['creme']!); } }
class Ferry {
  root: TransformNode; ramps: Mesh[] = []; meshes: Mesh[] = []; active = false; private goal = [0, 1]; private open = [0, 1];
  constructor(private scene: Scene, private mat: PBRMaterial, private P: Pieces, private f: FicheBac) { this.root = new TransformNode('bac', scene); }
  /** Montage par étapes : d'un seul tenant, il prenait trente millisecondes sur la route du quai. */
  *monter(): Generator<void, void, void> {
    const { scene, mat, P, f } = this, b = new Builder(), hl = f.len / 2, hw = f.wid / 2, hull: Skin = { l: -1, c: hex('#17463d'), r: 0.45 }, red: Skin = { l: -1, c: hex('#7d2a1c'), r: 0.7 }, deck: Skin = { l: 5, c: [0.12, 0.125, 0.12], s: 2.4, r: 1.1 }, cream = L['creme']!;
    // coque : flancs, étraves inclinées, liserés
    const D = f.deckY - f.eau; for (const s of [-1, 1]) { b.poly([[-hl, 0, s * hw], [hl, 0, s * hw], [hl, -0.95, s * hw], [-hl, -0.95, s * hw]], [0, 0, s], hull); b.poly([[-hl, -0.95, s * hw], [hl, -0.95, s * hw], [hl - 2.2, -D - 0.6, s * hw], [-hl + 2.2, -D - 0.6, s * hw]], [0, 0, s], red);
      b.box(0, -0.28, s * (hw + 0.03), hl * 2, 0.14, 0.08, cream); b.box(0, -0.46, s * (hw + 0.03), hl * 2, 0.09, 0.06, L['orange']!); b.box(0, -0.6, s * (hw + 0.03), hl * 2, 0.07, 0.06, L['ocre']!); for (let k = -5; k <= 5; k++) b.tube([k * 2.3, -0.5, s * (hw + 0.12)], [k * 2.3, -1.3, s * (hw + 0.12)], 0.13, 0.13, 8, L['caoutchouc']!, true);
      b.poly([[s * hl, 0, -hw], [s * hl, 0, hw], [s * hl, -0.95, hw], [s * hl, -0.95, -hw]], [s, 0, 0], hull); b.poly([[s * hl, -0.95, -hw], [s * hl, -0.95, hw], [s * (hl - 2.2), -D - 0.6, hw], [s * (hl - 2.2), -D - 0.6, -hw]], [s, -1, 0], red);
      yield; for (let k = -6; k < 6; k++) { railing(b, P, k * 2 + 1, s * (hw - 0.1), 0); if (k % 3 === 0) yield; } b.box(0, 0, s * (hw - 0.32), hl * 2 - 1, 0.16, 0.18, L['ocre']!); }
    yield; b.poly([[-hl, 0, -hw], [hl, 0, -hw], [hl, 0, hw], [-hl, 0, hw]], [0, 1, 0], deck);
    for (const z of [-1.5, 1.5]) for (let k = -5; k <= 5; k++) b.poly([[k * 2.3 - 0.7, 0.012, z - 0.06], [k * 2.3 + 0.7, 0.012, z - 0.06], [k * 2.3 + 0.7, 0.012, z + 0.06], [k * 2.3 - 0.7, 0.012, z + 0.06]], [0, 1, 0], { l: 7, c: [0.6, 0.57, 0.48], s: 1, r: 1 });
    for (const s of [-1, 1]) for (let k = 0; k < 12; k++) b.box(s * (hl - 0.25), 0, -hw + 0.6 + k * 0.71, 0.3, 0.02, 0.36, k % 2 ? L['noir']! : L['ocre']!, 'b');
    // passerelle en encorbellement, hors du passage des convois
    b.box(0, -0.3, hw + 1.25, 5.4, 0.3, 2.5, hull); b.box(0, -0.05, hw + 2.48, 5.4, 0.08, 0.1, cream); for (const k of [-2, 2]) b.tube([k, -0.3, hw + 2.2], [k, -1.6, hw], 0.08, 0.08, 6, hull);
    yield; const cab = P.get('bac_cabine'); if (cab) b.piece(cab.groups, skin, 0, 0, hw + 1.3, Math.PI / 2); else { b.box(0, 0, hw + 1.3, 2.2, 1, 2.2, cream); b.box(0, 1, hw + 1.3, 2.05, 0.95, 2.05, L['vitre_maison']!); b.box(0, 1.95, hw + 1.3, 2.6, 0.16, 2.6, cream); b.tube([0, 2.1, hw + 1.3], [0, 3.7, hw + 1.3], 0.05, 0.03, 8, cream); }
    for (const s of [-1, 1]) { yield; railing(b, P, s * 1.75, hw + 2.4, 0); railing(b, P, s * 2.65, hw + 1.45, Math.PI / 2); for (const z of [-1, 1]) { b.tube([s * (hl - 0.7), 0, z * (hw - 0.1)], [s * (hl - 0.7), 3.6, z * (hw - 0.1)], 0.09, 0.07, 8, cream); b.tube([s * (hl - 0.7), 2.2, z * (hw - 0.1)], [s * (hl - 0.7), 2.7, z * (hw - 0.1)], 0.1, 0.1, 8, L['orange']!); b.tube([s * (hl - 0.7), 3.6, z * (hw - 0.1)], [s * (hl - 0.7), 3.82, z * (hw - 0.1)], 0.14, 0.12, 8, { ...L['lampe']!, g: 1 }, true); }
      const buoy = P.get('bouee'); if (buoy) b.piece(buoy.groups, skin, s * 4, 0.35, hw - 0.02, 0, 0.8); }
    yield; const m = b.mesh('bac', scene, mat); m.parent = this.root; this.meshes.push(m);
    for (const s of [-1, 1]) { yield; const r = new Builder(), p = P.get('bac_rampe'); /* la tôle repose sur les pavés, deux centimètres au-dessus : à leur niveau exact, les deux se mêlaient par plaques */ if (p) r.piece(p.groups, skin, 0, 0.02, 0, 0); else { r.box(0, -0.1, 1.75, 6.4, 0.12, 3.5, L['acier']!); for (let i = 0; i < 11; i++) r.box(0, 0.02, 0.3 + i * 0.3, 6.1, 0.02, 0.05, L['fonte']!); }
      const q = r.mesh('rampe du bac', scene, mat); q.parent = this.root; q.position.x = s * (hl + 0.02); q.rotation.y = s * Math.PI / 2; this.ramps.push(q); this.meshes.push(q); }
    this.root.rotation.y = f.yaw; this.set(f.west, false);
  }
  set(p: { x: number; z: number }, active: boolean) { this.active = active; this.root.position.set(p.x, this.f.deckY, p.z); this.goal = [this.f.west, this.f.east].map((q) => (Math.hypot(p.x - q.x, p.z - q.z) < 0.4 ? 1 : 0)); }
  update(dt: number, time: number) { this.ramps.forEach((r, i) => { this.open[i] = this.open[i]! + (this.goal[i]! - this.open[i]!) * (1 - Math.exp(-dt * 1.4)); r.rotation.x = -(1 - this.open[i]!) * 0.95; }); this.root.position.y = this.f.deckY + (this.goal[0]! + this.goal[1]! ? 0 : Math.sin(time * 0.8) * 0.015); }
  glow(): Glow[] { const p = this.root.position, k = this.active ? 1 : 0.25; return [-1, 1].map((s) => { const g = lampe('projecteur', p.x + s * 8 * Math.cos(this.f.yaw), p.y + 3.6, p.z - s * 8 * Math.sin(this.f.yaw)); g.c = [g.c[0] * k, g.c[1] * k, g.c[2] * k]; return g; }); }
  dispose() { for (const m of this.meshes) m.dispose(); this.root.dispose(); }
}
/** Un bateau par bac de la région : chargé à l'approche d'un quai, rendu quand on s'en éloigne. */
export class BacsVue {
  meshes: Mesh[] = []; private vues = new Map<string, Ferry>(); private pieces: Pieces | null = null; private demande = false; private chantier: { id: string; v: Ferry; g: Generator<void, void, void> } | null = null;
  /** le décor inscrit ou retire ces maillages de ses ombres */ surOmbre: ((m: Mesh, on: boolean) => void) | null = null;
  constructor(private scene: Scene, private mat: PBRMaterial, private charger: () => Promise<Pieces>) {}
  /** À plus de 700 m, un bac n'est qu'un trait sur l'eau : ni bateau, ni modèles chargés. */
  private suivre(x: number, z: number) {
    for (const [id, v] of this.vues) { const b = BACS.find((q) => q.id === id); if (b && loinDuBac(b, x, z) < 1000) continue; for (const m of v.meshes) { this.surOmbre?.(m, false); this.meshes.splice(this.meshes.indexOf(m), 1); } v.dispose(); this.vues.delete(id); }
    if (this.chantier) { const c = this.chantier, t = performance.now(); let fini = false; do fini = !!c.g.next().done; while (!fini && performance.now() - t < 2); if (!fini) return; this.chantier = null; this.vues.set(c.id, c.v); for (const m of c.v.meshes) { this.meshes.push(m); this.surOmbre?.(m, true); } }
    for (const b of BACS) { if (b.deckY < -300 || this.vues.has(b.id) || loinDuBac(b, x, z) > 700) continue;
      if (!this.pieces) { if (!this.demande) { this.demande = true; void this.charger().then((p) => { this.pieces = p; }); } return; }
      const v = new Ferry(this.scene, this.mat, this.pieces, b); this.chantier = { id: b.id, v, g: v.monter() }; return; }
  }
  set(id: string, p: { x: number; z: number }, active: boolean) { this.vues.get(id)?.set(p, active); }
  update(dt: number, time: number, x: number, z: number) { this.suivre(x, z); for (const v of this.vues.values()) v.update(dt, time); }
  glow(): Glow[] { return [...this.vues.values()].flatMap((v) => v.glow()); }
  dispose() { this.chantier?.v.dispose(); this.chantier = null; for (const v of this.vues.values()) v.dispose(); this.vues.clear(); this.meshes.length = 0; }
}

/** Mobilier des haltes ; les éléments interactifs restent des maillages distincts, reconnus par `metadata.pick`. */
export function furnish(scene: Scene, mat: PBRMaterial, P: Pieces) {
  const all: Mesh[] = [], G = flat('garage'), Q = flat('quai'), E = flat('est'), B = flat('belvedere'), S = flat('poste'), D = flat('depart'), M = flat('motel'), gx = G.x + 6, still = new Map<string, Builder>();
  const put = (name: string, zone: string, x: number, y: number, z: number, yaw = 0, s = 1) => { const p = P.get(name); if (!p) return; let b = still.get(zone); if (!b) still.set(zone, (b = new Builder())); b.at(0, 0, 0).piece(p.groups, skin, x, y, z, yaw, s); };
  const place = (what: string, b: Builder) => { if (!b.idx.length) return; const m = b.mesh(what, scene, mat); m.metadata = { pick: { t: 'lieu', what } }; all.push(m); };
  const one = (what: string, name: string, x: number, y: number, z: number, yaw: number, fallback: (b: Builder) => void) => { const p = P.get(name), b = new Builder().at(x, y, z, yaw); if (p) b.piece(p.groups, skin); else fallback(b); place(what, b); };
  // casse : épaves inertes à fouiller
  const wreck = (b: Builder) => { b.box(0, 0.35, 0, 1.7, 0.8, 4, L['rouille']!); b.box(0, 1.15, -0.4, 1.5, 0.6, 1.9, L['habitacle']!); };
  one('epave_1', 'epave_1', gx - 19, G.y, G.z + 8.2, 0.35, wreck); one('epave_2', 'epave_2', gx - 15.4, G.y, G.z + 7.4, -0.2, wreck); one('epave_3', 'epave_3', gx - 18.6, G.y, G.z + 1.4, 1.2, wreck);
  { const b = new Builder().at(gx - 4.35, G.y, G.z - 4, 0), p = P.get('etabli'); for (const z of [-1, 1]) if (p) b.piece(p.groups, skin, 0, 0, z, Math.PI / 2); else b.box(0, 0, z, 0.8, 0.95, 2, L['bois']!); place('etabli', b); }
  { // vestiaire : armoire ouverte, cirés et bonnet ; puis casiers de consigne
    const b = new Builder().at(gx - 4.5, G.y, G.z + 5.05), w = L['bois_clair']!; b.box(0, 0, 0, 0.55, 0.12, 1.5, w); b.box(-0.24, 0, 0, 0.05, 2.05, 1.5, w); for (const z of [-0.73, 0.73]) b.box(0, 0, z, 0.55, 2.05, 0.05, w); b.box(0, 2.02, 0, 0.6, 0.06, 1.56, w); b.tube([0, 1.85, -0.7], [0, 1.85, 0.7], 0.015, 0.015, 6, L['laiton']!);
    ['#d99a2b', '#1f5a4c', '#d9552b', '#486581', '#e9dcbb'].forEach((c, i) => { const z = -0.5 + i * 0.25, k: Skin = { l: -1, c: hex(c), r: 0.9 }; b.tube([0, 1.72, z], [0, 1.55, z], 0.04, 0.17, 8, k); b.tube([0, 1.55, z], [0, 0.75 + (i % 2) * 0.12, z], 0.17, 0.2, 8, k); }); for (const z of [-0.35, 0.05, 0.42]) b.box(0.05, 0.12, z, 0.3, 0.1, 0.2, L['caoutchouc']!); place('vestiaire', b);
    const lockers = (x: number, y: number, z: number, yaw: number) => { const c = new Builder().at(x, y, z, yaw); c.box(0, 0, 0, 0.5, 1.9, 1.62, L['fonte']!); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const v = 0.1 + j * 0.6, u = -0.6 + i * 0.4, k = (i + j) % 3; c.box(0.26, v, u, 0.03, 0.55, 0.36, k ? L['vert']! : L['creme']!); c.box(0.285, v + 0.25, u + 0.12, 0.02, 0.08, 0.03, L['laiton']!); c.box(0.28, v + 0.42, u, 0.012, 0.06, 0.14, L['cadran']!); } place('consigne', c); };
    lockers(gx - 4.55, G.y, G.z + 6.8, 0); lockers(Q.x - 6 - 3.95, Q.y, Q.z + 28, 0);
  }
  one('longue-vue', 'longue_vue', B.x + 9.2, B.y, B.z, Math.PI / 2, (b) => { b.tube([0, 0, 0], [0, 1.2, 0], 0.05, 0.05, 8, L['vert']!); b.box(0, 1.2, 0, 0.16, 0.16, 0.6, L['vert']!); });
  { const b = new Builder(), p = P.get('transformateur'); [-3, 1, 5].forEach((k) => { b.at(S.x - 4, S.y, S.z + k, Math.PI / 2); if (p) b.piece(p.groups, skin); else { b.box(0, 0, 0, 1.4, 1.9, 1.8, L['fonte']!); for (const x of [-0.4, 0, 0.4]) b.tube([x, 1.9, 0], [x, 3, 0], 0.09, 0.05, 8, L['creme']!); } }); place('poste', b); }
  for (const [x, z, a] of [[Q.x + 6, Q.z + 15.2, Math.PI], [Q.x + 12, Q.z + 15.2, Math.PI], [Q.x + 9, Q.z - 19, 0]] as const) put('banc', 'quai', x, Q.y, z, a);
  for (const [x, z] of [[Q.x + 3, Q.z + 15.2], [Q.x + 15, Q.z + 15.2], [Q.x - 13, Q.z + 21.6], [Q.x + 1.2, Q.z + 21.6]] as const) put('jardiniere', 'quai', x, Q.y, z);
  for (const [f, d] of [[Q, 1], [E, -1]] as const) { const z = f === Q ? FERRY.west.z : FERRY.east.z; for (const k of [-6.1, 6.1]) { for (const o of [37, 45]) put('bitte', f.id, f.x + d * o, FERRY.deckY, z + k); put('cordage', f.id, f.x + d * 43, FERRY.deckY, z + k * 0.94, k); } put('bouee', f.id, f.x + d * 34, f.y + 0.9, f.z + 9.5, d > 0 ? Math.PI / 2 : -Math.PI / 2); }
  put('banc', 'est', E.x - 10, E.y, E.z + 19, 0); put('jardiniere', 'est', E.x - 7.4, E.y, E.z + 19); for (const z of [-4, 4]) put('banc', 'belvedere', B.x + 7.6, B.y, B.z + z, -Math.PI / 2);
  for (const k of [-1.35, 1.35]) put('banc', 'depart', D.x - 16, D.y, D.z + 14 + k, k > 0 ? 0 : Math.PI); put('jardiniere', 'depart', D.x - 11, D.y, D.z - 20); put('banc', 'motel', M.x + 16.6, M.y, M.z - 3, -Math.PI / 2); put('jardiniere', 'motel', M.x + 16.8, M.y, M.z + 3, Math.PI / 2);
  HOUSES.forEach((h, i) => { if (h.tower || i % 3) return; const s = Math.sin(h.yaw), c = Math.cos(h.yaw), u = h.w * 0.34, v = -h.d / 2 - 0.35; put('jardiniere', 'village' + Math.floor(h.z / 130), h.x + u * c + v * s, h.y + 0.32, h.z - u * s + v * c, h.yaw); });
  for (const [k, b] of still) if (b.idx.length) all.push(b.mesh('mobilier ' + k, scene, mat)); for (const m of all) m.freezeWorldMatrix(); return all;
}
