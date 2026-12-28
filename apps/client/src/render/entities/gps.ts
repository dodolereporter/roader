/** Navigateur de bord : un vrai boîtier posé sur la planche, dont l'écran reçoit l'image dessinée par l'interface. */
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { Vector2, Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { CreateRibbon } from '@babylonjs/core/Meshes/Builders/ribbonBuilder.js';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import type { Camera, Mesh } from '@babylonjs/core';
import { modeleDe, type Vec3 } from '@roader/content';
import { box, cyl } from './geo.ts';
import { metaOf } from './matieres.ts';
import type { Ctx, ModuleView } from './vehicule.ts';

/** Image à afficher ; `n` change à chaque nouveau dessin. */
export interface EcranGps { toile: HTMLCanvasElement; n: number; /** feuille de route sous le pare-soleil */ papier?: { toile: HTMLCanvasElement; n: number; montre: boolean; leve?: boolean }; /** champ de vision vertical réglé, en degrés */ readonly champ?: number }
const L = 0.212, H = 0.135; /* assez grand pour lire la mission sans se pencher */
/** Force d'une image lumineuse pour qu'elle garde sa clarté quelle que soit l'exposition. La matière standard l'applique avant de repasser en lumière linéaire, d'où la puissance. */
export const clarte = (v: number, exposition: number) => (v / Math.max(0.02, exposition)) ** (1 / 2.2);
/** Pare-soleil du conducteur dans chaque cabine modelée : centre, inclinaison (bord avant plus haut), puis recul de la feuille devant la traverse du toit. */
const VISIERES: Record<string, [number, number, number, number, number]> = { mini: [-0.285, 1.268, 0.275, 0.42, 0.02], pickup: [-0.27, 1.545, 0.435, 0.4, 0], camion: [-0.4, 2.345, 0.93, 0.3, -0.055], sport: [-0.235, 1.135, 0.03, 0.36, -0.02], bus: [-0.34, 1.745, 0.625, 0.4, -0.055] };
/** Feuille pendue juste sous le pare-soleil, là où l'œil commence à la voir : elle couvre la traverse du toit plutôt que la vitre. Largeur selon la distance, pour rester lisible sans grossir dans une petite cabine. */
function sousVisiere(v: [number, number, number, number, number], siege: { y: number; z: number }): { p: Vec3; a: number; l: number } {
  const ey = siege.y + 0.66, ez = siege.z + 0.06, C = Math.cos(v[3]), S = Math.sin(v[3]), ry = v[1] - S * 0.065 - C * 0.008, rz = v[2] - C * 0.065, z = v[2] + v[4], y = Math.min(ey + (ry - ey) / (rz - ez) * (z - ez), v[1] + S * v[4] - C * 0.008 - 0.02) + 0.012, d = Math.hypot(y - ey, z - ez);
  return { p: [v[0], y, z], a: -0.6 * Math.atan2(y - ey, z - ez), l: Math.min(0.26, d * 0.44) };
}
export class Gps {
  private root: TransformNode | null = null; private corps: Mesh | null = null; private ecran: Mesh | null = null; private tex: DynamicTexture | null = null; private mat: StandardMaterial | null = null; private vu = -1; private module: ModuleView | null = null; private version = -1; private poste = '';
  source: EcranGps | null = null;
  constructor(private c: Ctx) {}
  /** Suit le véhicule conduit ; reconstruit si sa forme change. */
  poser(m: ModuleView | null) {
    if (m === this.module && (!m || m.version === this.version)) return; if (m && m === this.module && m.built && this.root && m.poste === this.poste) { this.version = m.version; return; } this.poste = m?.poste ?? ''; this.retirer(); this.module = m; if (!m?.built || !this.source) { this.version = -1; if (m && !m.built) this.module = null; return; } this.version = m.version;
    const p: Vec3 = m.forme ? m.forme.bord(0.02, 1.288, 0.862) : [0.02, 1.288, 0.862], r = this.root = new TransformNode('gps', this.c.scene); r.parent = m.root; r.position.set(...p); r.rotation.set(0.2, 0.3, 0); // tourné vers le conducteur, assis à gauche
    const pb = m.ent.spec.modele ? modeleDe(m.ent.spec.modele).pareBrise : null; if (pb) r.position.y = Math.max(p[1], pb.bas[0] - 0.055); /* jamais enfoncé dans la planche */ if (pb) r.scaling.setAll(Math.min(1, (pb.haut[0] - pb.bas[0]) / 0.32)); // pare-brise bas : boîtier réduit, la route reste visible
    const y = 0.028 + H / 2; this.corps = this.c.mats.mesh('gps-boitier', [box('noir', [L + 0.022, H + 0.022, 0.02], [0, y, 0.012], 0.007), cyl('noir', 0.011, 0.045, [0, 0.016, 0.02], 'y', 16), cyl('caoutchouc', 0.036, 0.012, [0, 0.004, 0.02], 'y', 24), ...[-1, 0, 1].map((k) => box('noir', [0.02, 0.005, 0.006], [k * 0.032, y + H / 2 + 0.0125, 0.012], 0.0015))], {});
    this.corps.parent = r; this.corps.isPickable = false; const h = metaOf(this.corps).hab; if (h) { h.amb = m.amb; h.dust = 0; }
    this.tex ??= new DynamicTexture('gps', { width: this.source.toile.width, height: this.source.toile.height }, this.c.scene, true); if (!this.mat) { this.mat = new StandardMaterial('gps', this.c.scene); this.mat.disableLighting = true; this.mat.emissiveTexture = this.tex; this.mat.diffuseColor = this.mat.specularColor = Color3.Black(); }
    const e = this.ecran = CreatePlane('gps-ecran', { width: L, height: H }, this.c.scene); e.material = this.mat; e.parent = r; e.position.set(0, y, -0.003); e.isPickable = false;
  }
  /** Champ réglé et forme de l'écran : ce qui est posé dans la cabine tient entier dans l'image, regard droit. */
  private champ = ''; private vues = { v: 0.73, h: 1.29 }; private base: { x: number; y: number; z: number; e: number } | null = null;
  private cadrer(camera: Camera) {
    const m = this.module, r = this.root; if (!m || !r) return; const g = camera.getEngine(), a = g.getRenderWidth() / Math.max(1, g.getRenderHeight()), f = this.source?.champ ?? 72, cle = `${f}|${a.toFixed(2)}|${r.uniqueId}`; if (cle === this.champ) return; this.champ = cle;
    const v = Math.tan(f * Math.PI / 360), h = v * a, o = m.oeil(0), b = this.base ??= { x: r.position.x, y: r.position.y, z: r.position.z, e: r.scaling.x }; this.vues = { v, h }; this.feuille?.dispose(); this.feuille = null;
    // bord droit du boîtier tourné vers le conducteur : on le glisse vers lui d'abord, on le réduit s'il le faut encore
    const c = Math.cos(0.3), s = Math.sin(0.3), demi = L / 2 + 0.013, tient = (x: number, e: number) => (x + demi * e * c - o[0]) / (b.z - demi * e * s - o[2]) <= h * 0.95; let x = b.x, e = b.e; while (!tient(x, e) && x > b.x - 0.1) x -= 0.005; while (!tient(x, e) && e > b.e * 0.6) e -= 0.02; r.position.x = x; r.scaling.setAll(e);
  }
  update(exposition: number, camera: Camera) {
    this.cadrer(camera); { const p = this.source?.papier, m = this.module; if (p) { let k = 0; if (m) { const d = camera.getForwardRay(1).direction, u = m.root.getWorldMatrix().m; k = d.x * u[4]! + d.y * u[5]! + d.z * u[6]!; } p.leve = p.leve ? k > 0.24 : k > 0.32; } }
    const s = this.source; if (!this.ecran || !this.tex || !s) return; this.tex.level = clarte(0.8, exposition); // un écran garde sa clarté, de jour comme de nuit
    this.papier(exposition); if (s.n !== this.vu) { this.vu = s.n; this.tex.getContext().drawImage(s.toile, 0, 0); this.tex.update(true); }
  }
  // ---- la feuille de route : du papier légèrement cintré, pendu au pare-soleil
  private feuille: Mesh | null = null; private fTex: DynamicTexture | null = null; private fMat: StandardMaterial | null = null; private fVu = -1; private pli = 0; private ample = 1;
  private papier(expo: number) {
    const p = this.source?.papier, m = this.module; if (!p || !m || !this.root) return; const but = p.montre ? 1 : 0; this.pli += (but - this.pli) * 0.14; if (this.pli < 0.02 && !but) { this.feuille?.setEnabled(false); return; }
    if (!this.feuille) {
      this.fTex ??= new DynamicTexture('feuille', { width: p.toile.width, height: p.toile.height }, this.c.scene, true); if (!this.fMat) { this.fMat = new StandardMaterial('feuille', this.c.scene); this.fMat.disableLighting = true; this.fMat.emissiveTexture = this.fTex; this.fMat.diffuseColor = this.fMat.specularColor = Color3.Black(); this.fMat.backFaceCulling = false; }
      const modele = (m.ent.spec as { modele?: string }).modele, v = modele ? VISIERES[modele] : undefined; if (modele && !v) { this.pli = 0; return; }
      const place = v ? sousVisiere(v, m.lay.seats[0]!) : null, q0: Vec3 = [-0.415, 1.665, 0.6], P = place?.p ?? (m.forme ? m.forme.bord(...q0) : q0), o = m.oeil(0), { v: V, h: Hz } = this.vues, dz = P[2] - o[2];
      // petite, au-dessus de la route, et toujours entière : un cinquième de la hauteur de l'image en largeur, contre le montant gauche, sous le bord haut de l'écran
      const l = Math.min(0.44 * V * dz, (place?.l ?? 0.3) * 0.75), h = l * p.toile.height / p.toile.width, haut = o[1] + dz * Math.tan(Math.atan(V * 0.95) - 0.035), blanc = Math.min(0.3, Math.max(place ? 0 : 0.02, P[1] - haut)), gauche = Math.max(-0.48, -Hz * 0.93) * dz + o[0], X = Math.min(P[0], Math.max(gauche, place ? P[0] - 0.1 : -9) + l / 2), N = 10, rangs = Array.from({ length: N + 1 }, (_, i) => { const t = i / N, y = -blanc - h * t, z = (v ? -0.006 : -0.014) * Math.sin(t * Math.PI * 0.8); return [new Vector3(-l / 2, y, z), new Vector3(l / 2, y, z)]; }), pince = blanc > 0.004; if (pince) rangs.unshift([new Vector3(-l / 2, 0, 0), new Vector3(l / 2, 0, 0)]); /* le papier descend du pare-soleil : sa marge haute reste vierge */
      const f = this.feuille = CreateRibbon('feuille', { pathArray: rangs, uvs: rangs.flatMap((_, k) => { const t = pince ? Math.max(0, k - 1) : k, w = k || !pince ? 1 - t / N : 0.995; return [new Vector2(0, w), new Vector2(1, w)]; }) }, this.c.scene); f.material = this.fMat; f.parent = m.root; f.isPickable = false; f.position.set(X, P[1], P[2]); f.rotation.set(place ? Math.max(-0.12, place.a) : 0.04, 0, -0.02); this.fVu = -1;
    }
    this.feuille.setEnabled(true); this.ample += ((p.leve ? 1.5 : 1) - this.ample) * 0.14; /* regard levé : on l'approche pour lire */ this.feuille.scaling.x = this.ample; this.feuille.scaling.y = Math.max(0.02, this.pli) * this.ample; this.fTex!.level = Math.min(clarte(0.55, expo), 1.6); if (p.n !== this.fVu) { this.fVu = p.n; this.fTex!.getContext().drawImage(p.toile, 0, 0); this.fTex!.update(true); }
  }
  private retirer() { this.feuille?.dispose(); this.feuille = null; this.corps?.dispose(); this.ecran?.dispose(); this.root?.dispose(); this.corps = this.ecran = this.root = null; this.base = null; this.champ = ''; this.vu = -1; }
  dispose() { this.retirer(); this.mat?.dispose(); this.tex?.dispose(); this.fMat?.dispose(); this.fTex?.dispose(); }
}
