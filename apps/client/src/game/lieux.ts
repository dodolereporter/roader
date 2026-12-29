/** Lieux à lire et petits secrets : panneau du bac, carte murale du garage, cachettes de Sherlock. Aucun texte de mission. */
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import type { Scene } from '@babylonjs/core/scene';
import { tenueCachee, type CollectionSherlock, type Vec3 } from '@roader/content';
import type { Bac } from '@roader/protocol';
import { actif, cachettes, duBac, FERRY, flat, lakeDistance, ROADS, withFlats } from '@roader/world';
import type { Quality } from '../render/api.ts';
import { SherlockCaches, type Cachette } from '../render/entities/sherlock.ts';

const G = flat('garage'), Q = flat('quai'), E = flat('est'), B = flat('belvedere');
export const SPOTS: Record<'carte-garage' | 'bac', { p: Vec3; yaw: number }> = {
  'carte-garage': { p: [G.x + 6 - 4.8, G.y + 1.75, G.z + 3], yaw: Math.PI / 2 },
  bac: { p: (([x, z]) => [x, FERRY.deckY + 1.55, z] as Vec3)(duBac(FERRY.west.x, FERRY.west.z, -23, 5.9)), yaw: Math.PI + FERRY.yaw },
};
const SANS = '"Roader Sans","Noto Sans",sans-serif';

function paintMap(t: DynamicTexture) {
  const g = t.getContext() as CanvasRenderingContext2D, W = 1024, H = 1024, x0 = -1040, x1 = 360, z0 = -900, z1 = 500, X = (x: number) => (x - x0) / (x1 - x0) * W, Y = (z: number) => H - (z - z0) / (z1 - z0) * H;
  g.fillStyle = '#e9dcb9'; g.fillRect(0, 0, W, H); const n = 128, c = W / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = x0 + (i + 0.5) / n * (x1 - x0), z = z1 - (j + 0.5) / n * (z1 - z0), h = withFlats(x, z); if (lakeDistance(x, z) < -20 || h < 0) g.fillStyle = '#8fbdb6'; else { const k = Math.floor(h / 28) % 2, l = Math.min(1, h / 420); g.fillStyle = `rgb(${226 - l * 60 - k * 9},${214 - l * 52 - k * 8},${176 - l * 60 - k * 10})`; } g.fillRect(i * c, j * c, c + 1, c + 1); }
  g.lineCap = g.lineJoin = 'round';
  for (const r of ROADS) { g.beginPath(); r.samples.forEach((s, i) => i ? g.lineTo(X(s.x), Y(s.z)) : g.moveTo(X(s.x), Y(s.z))); g.strokeStyle = '#5b4a35'; g.lineWidth = r.surface === 'gravier' ? 5 : 10; g.setLineDash(r.surface === 'gravier' ? [12, 9] : []); g.stroke(); if (r.surface !== 'gravier') { g.strokeStyle = '#f2ead3'; g.lineWidth = 6; g.stroke(); } }
  g.setLineDash([]); g.fillStyle = '#b23b22'; g.strokeStyle = '#b23b22'; g.lineWidth = 5; const label = (s: string, x: number, z: number, dx = 22, dy = 8, size = 27) => { g.font = `700 ${size}px ${SANS}`; g.fillText(s, X(x) + dx, Y(z) + dy); };
  const P = flat('poste'); g.beginPath(); g.arc(X(P.x), Y(P.z), 25, 0, 7); g.stroke(); label('Poste 3', P.x, P.z, -138, 10); label('Réserve de batteries', P.x, P.z, -236, 40, 20);
  g.fillStyle = '#3c3428'; label('Garage', G.x, G.z, -116); label('Quai', Q.x, Q.z, 10, 42); label('Belvédère', B.x, B.z, -164, 12); label('Portique, 2,1 m', B.x + 60, B.z - 105, -240, 0, 21); label('Route du Poste, poids lourds', -520, 420, 60, 0, 21); label('Embarcadère', E.x, E.z, -192, 46, 24);
  g.setLineDash([4, 10]); g.strokeStyle = '#4a7f86'; g.lineWidth = 4; g.beginPath(); g.moveTo(X(FERRY.west.x), Y(FERRY.west.z)); g.lineTo(X(FERRY.east.x), Y(FERRY.east.z)); g.stroke(); g.setLineDash([]);
  // la fissure suit un ancien tunnel de service, du poste vers le lac
  g.strokeStyle = 'rgba(50,38,26,.75)'; g.lineWidth = 2.5; g.beginPath(); let x = P.x + 12, z = P.z - 8; g.moveTo(X(x), Y(z)); for (let i = 0; i < 13; i++) { x += 18; z -= 14 + (i % 3 - 1) * 15; g.lineTo(X(x), Y(z)); } g.stroke();
  g.fillStyle = '#31443d'; g.fillRect(0, 0, W, 74); g.fillStyle = '#efe0bd'; g.font = `900 40px ${SANS}`; g.textAlign = 'center'; g.fillText(actif ? 'RÉSEAU ÉLECTRIQUE' : 'RÉSEAU DES RIVES', W / 2, 52); g.textAlign = 'left'; t.update();
}
export function paintBac(t: DynamicTexture, b: Bac | null) {
  const g = t.getContext() as CanvasRenderingContext2D; g.fillStyle = '#1b2a2c'; g.fillRect(0, 0, 1024, 640); g.fillStyle = '#1f4e5f'; g.fillRect(0, 0, 1024, 110); g.fillStyle = '#f0e6cf'; g.font = `900 58px ${SANS}`; g.textAlign = 'center'; g.fillText(FERRY.nom.toUpperCase(), 512, 76, 960);
  const s = b?.active ? 'EN SERVICE' : 'HORS TENSION', w = 72, x0 = 512 - s.length * w / 2; [...s].forEach((c, i) => { if (c === ' ') return; g.fillStyle = '#0c1213'; g.fillRect(x0 + i * w + 3, 160, w - 6, 104); g.fillStyle = b?.active ? '#8fd6a0' : '#f2b35d'; g.font = `700 74px ${SANS}`; g.fillText(c, x0 + i * w + w / 2, 239); g.fillStyle = '#1b2a2c'; g.fillRect(x0 + i * w + 3, 210, w - 6, 3); });
  g.font = `700 34px ${SANS}`; g.fillStyle = '#c9bfa4'; g.fillText('Batteries de secours', 512, 344);
  for (let i = 0; i < 2; i++) { const q = b?.slots[i], x = 262 + i * 500; g.strokeStyle = q ? '#8fd6a0' : '#66776f'; g.lineWidth = 5; g.strokeRect(x - 210, 376, 420, 130); g.fillStyle = q ? '#d2b62c' : '#26383a'; g.fillRect(x - 186, 398, 80, 86); g.fillStyle = '#f0e6cf'; g.textAlign = 'left'; g.font = `700 34px ${SANS}`; g.fillText(q ? (q.name || 'Installé').slice(0, 16) : 'Emplacement libre', x - 90, 452, 285); g.textAlign = 'center'; }
  g.fillStyle = '#c9bfa4'; g.font = `400 30px ${SANS}`; g.fillText(b?.active ? 'Traversée libre, convois jusqu’à 25 m' : 'Deux demi-modules nécessaires', 512, 575); t.update();
}
/** Peinture mate, éclairée comme le reste du décor. */
const paint = (name: string, hex: string, scene: Scene) => { const m = new PBRMaterial(name, scene); m.albedoColor = Color3.FromHexString(hex).toLinearSpace(); m.metallic = 0; m.roughness = 0.75; return m; };
export class Boards {
  private bac: DynamicTexture | null = null; private shown = '';
  constructor(private scene: Scene) {}
  /** Un autre lot peut fournir le même lieu : on ne le double pas. */
  private has(what: string) { return this.scene.meshes.some((m) => m.metadata?.pick?.t === 'lieu' && m.metadata.pick.what === what); }
  private board(what: 'bac' | 'carte-garage', w: number, h: number, tw: number, th: number, frame: string) {
    const s = SPOTS[what], t = new DynamicTexture(what, { width: tw, height: th }, this.scene, true), m = paint(what, '#ffffff', this.scene), b = CreateBox(what + '-cadre', { width: w + 0.08, height: h + 0.08, depth: 0.05 }, this.scene), k = paint(what + '-cadre', frame, this.scene), p = CreatePlane(what, { width: w, height: h }, this.scene);
    t.anisotropicFilteringLevel = 8; m.albedoTexture = t; b.material = k; p.material = m; b.position.set(...s.p); b.rotation.y = s.yaw + Math.PI; p.parent = b; p.position.z = -0.028; b.metadata = p.metadata = { pick: { t: 'lieu', what } }; b.freezeWorldMatrix(); return t;
  }
  build() {
    if (FERRY.deckY < -300) return; if (!actif /* carte murale dessinée pour Rives */ && !this.has('carte-garage')) paintMap(this.board('carte-garage', 1.5, 1.5, 1024, 1024, '#6b4a2e'));
    if (!this.has('bac')) { this.bac = this.board('bac', 1.75, 1.09, 1024, 640, '#24363a'); const s = SPOTS.bac, m = paint('pied', '#24363a', this.scene); for (const k of [-0.7, 0.7]) { const o = CreateBox('pied', { width: 0.07, height: 1.1, depth: 0.07 }, this.scene); o.position.set(s.p[0] + k * Math.cos(FERRY.yaw), FERRY.deckY + 0.5, s.p[2] - k * Math.sin(FERRY.yaw)); o.rotation.y = FERRY.yaw; o.material = m; o.isPickable = false; o.freezeWorldMatrix(); } this.setBac(null); }
  }
  setBac(b: Bac | null) { const k = JSON.stringify(b && [b.active, b.slots]); if (!this.bac || k === this.shown) return; this.shown = k; paintBac(this.bac, b); }
}

export interface PlacesState { eye: Vec3; quality: Quality; speed: number; /** cachettes vidées et tenues reçues par ce joueur */ trouves?: CollectionSherlock }
/** Panneaux et cachettes de Sherlock. Une fois trouvé, il devient un objet ordinaire, dans le rendu des entités. */
export class Places {
  boards: Boards; private hides: SherlockCaches; private pres: Cachette[] = []; private quand = 0;
  constructor(scene: Scene) { this.boards = new Boards(scene); this.boards.build(); this.hides = new SherlockCaches(scene); }
  found(what: string) { this.hides.saluer(what); }
  /** Vrai quand une cachette encore pleine pour ce joueur est toute proche. */
  clue(s: PlacesState) { return Math.abs(s.speed) < 0.6 && this.pres.some((q) => Math.hypot(s.eye[0] - q.p[0], s.eye[1] - q.p[1], s.eye[2] - q.p[2]) < 26); }
  update(dt: number, s: PlacesState) {
    // deux fois par seconde : seuls les cantons déjà là répondent
    if ((this.quand -= dt) <= 0) { this.quand = 0.5; const c = s.trouves; this.pres = cachettes(s.eye[0], s.eye[2], 90).flatMap((q) => { const tenue = c?.vus.includes(q.id) ? null : tenueCachee(q.id, q.froid, c); return tenue ? [{ what: q.id, p: [q.x, q.y, q.z] as Vec3, yaw: q.yaw, tenue }] : []; }); this.hides.regler(this.pres); }
    this.hides.update(dt, s.eye, s.quality);
  }
}
