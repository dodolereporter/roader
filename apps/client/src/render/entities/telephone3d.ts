/** Téléphone : un vrai objet. Le sien se tient devant l'œil, autour de l'écran dessiné par l'interface ; celui des autres luit dans leur main. */
import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import type { Mesh } from '@babylonjs/core';
import { box, cyl, plate, rrect, xf, type Grp } from './geo.ts';
import { metaOf } from './matieres.ts';
import type { Ctx } from './vehicule.ts';

/** Écran visible, en mètres, et bord autour. */
const L = 0.071, H = 0.142, B = 0.0042, E = 0.0092;
/** Cadre brossé, dos émaillé, touches, écouteur ; l'écran est du côté de l'œil, vers −z. */
const corps = (l = L, h = H): Grp[] => { const w = l + B * 2, k = h + B * 2; return [plate('alu', rrect(w, k, 0.0105, 8), E, [0, 0, E / 2 + 0.0006], 'xy', 0.0016), plate('noir', rrect(w - 0.0016, k - 0.0016, 0.0098, 8), 0.0012, [0, 0, 0.0002], 'xy', 0.0004), plate('vert', rrect(w - 0.002, k - 0.002, 0.0095, 8), 0.0012, [0, 0, E + 0.001], 'xy', 0.0004), box('alu', [0.0016, 0.017, 0.0032], [w / 2 + 0.0005, h * 0.2, E / 2], 0.0006), ...[0.27, 0.17].map((y) => box('alu', [0.0016, 0.012, 0.0032], [-w / 2 - 0.0005, h * y, E / 2], 0.0006)), box('noir', [0.026, 0.026, 0.0016], [w / 2 - 0.021, k / 2 - 0.021, E + 0.002], 0.004), cyl('chrome', 0.0065, 0.0012, [w / 2 - 0.021, k / 2 - 0.021, E + 0.0032], 'z', 20)]; };

export class Telephone3d {
  private racine: TransformNode | null = null; private boitier: Mesh | null = null; private large = false; private autres = new Map<string, { n: TransformNode; hote: TransformNode; m: Mesh[] }>(); private lueur: StandardMaterial;
  constructor(private c: Ctx) { const m = this.lueur = new StandardMaterial('telephone-lueur', c.scene); m.disableLighting = true; m.emissiveColor = new Color3(0.75, 0.86, 0.78); m.diffuseColor = m.specularColor = Color3.Black(); }
  /** `r` : écran voulu, en pixels de la page. Le boîtier s'ajuste autour, quelle que soit la focale. */
  tenir(r: { x: number; y: number; w: number; h: number } | null, camera: FreeCamera) {
    if (!r || r.w < 20) { this.boitier?.setEnabled(false); return; } const large = r.w > r.h;
    if (!this.boitier || this.large !== large) { this.boitier?.dispose(); this.racine ??= new TransformNode('telephone', this.c.scene); this.racine.parent = camera; this.large = large; const g = corps(), m = this.boitier = this.c.mats.mesh('telephone', large ? g.map((q) => xf(q, { r: [0, 0, Math.PI / 2] })) : g, {}); m.parent = this.racine; m.isPickable = false; m.receiveShadows = false; metaOf(m).hab!.dust = 0; metaOf(m).soi = true; }
    this.boitier.setEnabled(true); const t = Math.tan(camera.fov / 2), W = innerWidth, Y = innerHeight, ratio = large ? H / L : L / H, vu = r.w / r.h; let d = (large ? L : H) * Y / (2 * t * r.h); const g = Math.max(1, camera.minZ * 1.8 / d); /* assez loin pour ne pas être coupé par le premier plan de la caméra */ d *= g; this.boitier.scaling.set(vu / ratio * g, g, g); this.racine!.position.set(((r.x + r.w / 2) - W / 2) / (Y / 2) * t * d, -((r.y + r.h / 2) - Y / 2) / (Y / 2) * t * d, d);
  }
  /** Téléphones sortis par les autres, posés dans leurs mains. */
  mains(l: ReadonlySet<string>, corpsDe: (id: string) => TransformNode | null) {
    for (const [id, a] of this.autres) if (!l.has(id) || a.hote.isDisposed() || corpsDe(id) !== a.hote) { for (const m of a.m) m.dispose(); a.n.dispose(); this.autres.delete(id); }
    for (const id of l) { const h = corpsDe(id); if (!h || this.autres.has(id)) continue; const n = new TransformNode('telephone-main', this.c.scene), b = this.c.mats.mesh('telephone-main', corps(), {}), e = CreatePlane('telephone-ecran', { width: L, height: H }, this.c.scene); const main = h.getDescendants(false, (q) => q.name === 'mainD')[0] as TransformNode | undefined; /* sans main nommée, devant le buste */ n.parent = main ?? h; if (main) { n.position.set(-0.035, -0.1, 0.075); n.rotation.set(2.25, 0, 0); } else { n.position.set(0, 1.1, 0.47); n.rotation.set(0.75, 0, 0); } for (const m of [b, e]) { m.parent = n; m.isPickable = false; } e.material = this.lueur; e.position.z = -0.0016; this.autres.set(id, { n, hote: h, m: [b, e] }); }
  }
  dispose() { this.boitier?.dispose(); this.racine?.dispose(); for (const a of this.autres.values()) { for (const m of a.m) m.dispose(); a.n.dispose(); } this.lueur.dispose(); }
}
