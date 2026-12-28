/** Aire d'exposition (./jouer.sh expo) : tous les modèles livrés, à taille réelle, y compris ceux que le jeu n'utilise pas encore. À regarder seulement. */
import '@babylonjs/loaders/glTF/2.0';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import type { Vec3 } from '@roader/content';
import type { WorldView } from './api.ts';

const X0 = 331, X1 = 376, Z0 = -172, Y = 2.24, ALLEE = 1.5;
const MOTEURS = ['bicylindre', 'quatre11', 'quatre16', 'diesel21', 'six30', 'turbo25', 'camion60', 'electro60'], VOITURES: [string, string][] = [['mini', 'roue_mini'], ['sport', 'roue_sport'], ['camion', 'roue_camion'], ['remorque_goutte', 'roue_mini']];
interface Vitrine { nom: string; racine: TransformNode; niveaux: AbstractMesh[][]; montre: number; l: number; p: number; x: number; z: number }
const beau = (k: string) => { const t = k.replace(/_/g, ' '); return t[0]!.toUpperCase() + t.slice(1); };

export class Exposition {
  private v: Vitrine[] = []; private n = 0;
  constructor(private scene: Scene, private monde: WorldView) {}
  async charger(dire: (t: string) => void) {
    let z = Z0; const poser = (r: Vitrine[]) => { let x = X0, fond = 0; for (const e of r) { this.mesurer(e); if (x + e.l > X1) { x = X0; z += fond + ALLEE; fond = 0; } this.placer(e, x + e.l / 2, z + e.p / 2); x += e.l + 0.45; fond = Math.max(fond, e.p); } z += fond + ALLEE; for (const e of r) for (const g of e.niveaux) for (const m of g) m.setEnabled(false); this.v.push(...r); };
    // les meubles et objets du catalogue sont de vrais objets du jeu (Partie.exposer) : ici, seulement ce qui ne se prend pas encore
    dire('Exposition : pièces et moteurs'); const roues = await this.fichier('garage/', 'roues.glb', beau);
    const voit: Vitrine[] = [], mot: Vitrine[] = []; for (const m of MOTEURS) mot.push(...await this.fichier('garage/', `moteur_${m}.glb`, () => 'Moteur ' + m, true)); poser(mot);
    for (const [f, r] of VOITURES) { dire('Exposition : ' + f); const [e] = await this.fichier('garage/', f + '.glb', () => beau(f), true); if (e) { this.chausser(e, roues.find((q) => q.nom === beau(r))); voit.push(e); } }
    poser([...roues, ...await this.fichier('garage/', 'accessoires.glb', beau), ...await this.fichier('garage/', 'mini_capots.glb', (k) => beau(k) + ', mini'), ...await this.fichier('garage/', 'sport_capots.glb', (k) => beau(k) + ', sport')]); poser(voit);
  }
  /** Un fichier, une vitrine par objet ; `entier` : tout le fichier ne forme qu'un objet. */
  private async fichier(dossier: string, f: string, nom: (k: string) => string, entier = false): Promise<Vitrine[]> {
    const c = await LoadAssetContainerAsync('/models/' + dossier + f, this.scene).catch((e) => { console.warn('Exposition :', f, e); return null; }); if (!c) return []; c.addAllToScene();
    const out = new Map<string, Vitrine>(), haut = c.rootNodes[0] as TransformNode;
    for (const n of haut.getChildren(undefined, true) as TransformNode[]) {
      if (/__allume/.test(n.name)) { n.setEnabled(false); continue; } const niv = Number(/_l(\d)$/.exec(n.name)?.[1] ?? 0), k = entier ? f : n.name.replace(/_l\d$/, '').split('__')[0]!;
      let e = out.get(k); if (!e) { const racine = new TransformNode('expo ' + k, this.scene); racine.rotationQuaternion = haut.rotationQuaternion?.clone() ?? null; racine.scaling.copyFrom(haut.scaling); out.set(k, e = { nom: nom(k), racine, niveaux: [], montre: -2, l: 0, p: 0, x: 0, z: 0 }); }
      n.parent = e.racine; (e.niveaux[niv] ??= []).push(...(n instanceof AbstractMesh ? [n] : []), ...n.getChildMeshes(false));
    }
    haut.dispose(true); for (const m of c.materials) { m.freeze(); (m as { maxSimultaneousLights?: number }).maxSimultaneousLights = 2; } for (const e of out.values()) for (const m of e.niveaux.flat()) { m.isPickable = false; m.receiveShadows = true; }
    return [...out.values()];
  }
  private chausser(e: Vitrine, r?: Vitrine) {
    if (!r) return; for (const a of e.racine.getChildTransformNodes(true).filter((n) => /^ancre_roue/.test(n.name))) for (const m of r.niveaux[0] ?? []) if ((m as Mesh).getTotalVertices() > 0) { const q = (m as Mesh).clone('expo roue', a); if (a.position.x < 0) q.rotationQuaternion = null, q.rotation = new Vector3(0, Math.PI, 0); q.isPickable = false; e.niveaux[0]!.push(q); }
  }
  private mesurer(e: Vitrine) {
    e.racine.position.set(0, 0, 0); e.racine.computeWorldMatrix(true); const lo = new Vector3(1e9, 1e9, 1e9), hi = lo.negate(); for (const m of e.niveaux[0] ?? []) { m.computeWorldMatrix(true); if (!m.getTotalVertices()) continue; m.refreshBoundingInfo({}); const b = m.getBoundingInfo().boundingBox; lo.minimizeInPlace(b.minimumWorld); hi.maximizeInPlace(b.maximumWorld); }
    if (lo.x > hi.x) { lo.setAll(0); hi.setAll(0.1); } e.l = hi.x - lo.x; e.p = hi.z - lo.z; e.racine.metadata = { cx: (lo.x + hi.x) / 2, cz: (lo.z + hi.z) / 2, y: lo.y };
  }
  private placer(e: Vitrine, x: number, z: number) { const m = e.racine.metadata as { cx: number; cz: number; y: number }; e.x = x; e.z = z; e.racine.position.set(x - m.cx, Y - m.y, z - m.cz); for (const q of e.niveaux.flat()) { q.computeWorldMatrix(true); q.freezeWorldMatrix(); } }
  tick(o: Vec3) {
    if (++this.n % 8) return; const ombres = this.monde.shadows?.getShadowMap()?.renderList;
    for (const e of this.v) {
      const d = Math.hypot(e.x - o[0], e.z - o[2]) - Math.max(e.l, e.p) / 2, plus = e.niveaux.length - 1, veut = d > (Math.max(e.l, e.p) < 0.6 ? 22 : 60) ? -1 : Math.min(plus, d < 2.6 ? 0 : d < 9 ? 1 : 2); if (veut === e.montre) continue; e.montre = veut;
      e.niveaux.forEach((g, i) => { for (const m of g) { m.setEnabled(i === veut); if (!ombres) continue; const k = ombres.indexOf(m), on = i === veut && d < 9; if (on && k < 0) ombres.push(m); else if (!on && k >= 0) ombres.splice(k, 1); } });
    }
  }
  /** Nom de l'objet regardé de près, pour pouvoir en parler. */
  nom(o: Vec3, f: Vec3): string | null {
    let mieux = 0.8, out: string | null = null; for (const e of this.v) { const dx = e.x - o[0], dz = e.z - o[2], d = Math.hypot(dx, dz); if (d > 3.2 + Math.max(e.l, e.p) / 2) continue; const c = (dx * f[0] + dz * f[2]) / (d * Math.hypot(f[0], f[2]) || 1) - d * 0.04; if (c > mieux) { mieux = c; out = e.nom; } } return out;
  }
}
