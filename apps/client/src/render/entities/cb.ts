/** Poste de CB sous la planche de bord, et antenne sur le toit. Seul le poste du véhicule occupé est construit. */
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { clarte } from './gps.ts';
import type { Mesh } from '@babylonjs/core';
import type { PosteCb } from '@roader/protocol';
import type { Vec3 } from '@roader/content';
import { formeAntenne } from './antenne.ts';
import { box, cyl, tube, type Grp } from './geo.ts';
import { metaOf } from './matieres.ts';
import type { Ctx, ModuleView } from './vehicule.ts';

const W = 0.176, H = 0.05, P = 0.13;
export interface EtatPoste { poste: PosteCb; /** quelqu'un émet sur le canal */ recoit: boolean; /** micro local ouvert */ emet: boolean }

export class PosteVue {
  private racine: TransformNode | null = null; private meshes: Mesh[] = []; private ecran: Mesh | null = null; private tex: DynamicTexture | null = null; private mat: StandardMaterial | null = null; private module: ModuleView | null = null; private version = -1; private poste = ''; private vu = '';
  private mats = new Map<string, { mesh: Mesh; hab: ModuleView; poste: string }>();
  constructor(private c: Ctx) {}
  poser(m: ModuleView | null) {
    if (m === this.module && (!m || m.version === this.version)) return; if (m && m === this.module && m.built && this.racine && m.poste === this.poste) { this.version = m.version; return; } this.poste = m?.poste ?? ''; this.retirer(); this.module = m; if (!m?.built || !m.forme) { if (m) this.module = null; return; } this.version = m.version;
    const r = this.racine = new TransformNode('cb', this.c.scene), p = m.forme.bord(0.285, 0.93, 0.7); r.parent = m.root; r.position.set(...p); r.rotation.set(0.42, 0.5, 0); r.scaling.setAll(1.25); const f = -P / 2, reg = (n: string, g: Grp[]) => { const q = this.c.mats.mesh(n, g, {}); q.parent = r; const k = metaOf(q); k.pick = { t: 'lieu', what: 'cb' }; k.hab!.amb = Math.max(0.55, m.amb); k.hab!.dust = 0; this.meshes.push(q); return q; };
    const fente = Array.from({ length: 7 }, (_, i) => box('caoutchouc', [W - 0.05, 0.0012, 0.006], [0, H / 2 + 0.0004, -0.03 + i * 0.012], 0.0004)), rail = [-1, 1].flatMap((k) => [box('acier', [0.004, 0.034, 0.05], [k * (W / 2 + 0.004), H / 2 + 0.004, 0], 0.001), cyl('noir', 0.0085, 0.009, [k * (W / 2 + 0.009), 0, 0], 'x', 16)]);
    // micro à main sur son crochet, et son cordon torsadé
    const mx = W / 2 + 0.052, spire = Array.from({ length: 150 }, (_, i) => { const t = i / 149, a = i * 0.95; return [mx - (mx - 0.07) * t + Math.cos(a) * 0.0055, -0.05 - Math.sin(t * Math.PI) * 0.075 + t * 0.045 + Math.sin(a) * 0.0055, f - 0.004 + Math.sin(a) * 0.004] as Vec3; });
    reg('cb', [box('noir', [W, H, P], [0, 0, 0], 0.004), box('alu', [W - 0.006, H - 0.006, 0.004], [0, 0, f - 0.001], 0.002), box('noir', [0.054, 0.031, 0.004], [-0.012, 0.002, f - 0.003], 0.0015), ...fente, ...rail,
      cyl('noir', 0.0135, 0.016, [0.057, 0.001, f - 0.009], 'z', 28, 0.0125), cyl('chrome', 0.0142, 0.003, [0.057, 0.001, f - 0.003], 'z', 28), box('creme', [0.0015, 0.008, 0.001], [0.057, 0.008, f - 0.0172], 0.0003), cyl('noir', 0.009, 0.013, [-0.064, 0.005, f - 0.008], 'z', 22), cyl('chrome', 0.0096, 0.002, [-0.064, 0.005, f - 0.003], 'z', 22), cyl('chrome', 0.006, 0.006, [-0.064, -0.014, f - 0.004], 'z', 14),
      box('noir', [0.046, 0.066, 0.026], [mx, -0.012, f + 0.02], 0.009), box('caoutchouc', [0.006, 0.032, 0.016], [mx - 0.024, -0.004, f + 0.02], 0.002), ...Array.from({ length: 5 }, (_, i) => box('acier', [0.026, 0.0018, 0.002], [mx, 0.01 - i * 0.0052, f + 0.0068], 0.0005)), box('acier', [0.02, 0.012, 0.012], [mx, 0.014, f + 0.038], 0.002), tube('caoutchouc', spire, 0.0021, 6)]);
    this.tex ??= new DynamicTexture('cb', { width: 192, height: 104 }, this.c.scene, true); if (!this.mat) { this.mat = new StandardMaterial('cb', this.c.scene); this.mat.disableLighting = true; this.mat.emissiveTexture = this.tex; this.mat.diffuseColor = this.mat.specularColor = Color3.Black(); }
    const e = this.ecran = CreatePlane('cb-cadran', { width: 0.048, height: 0.026 }, this.c.scene); e.material = this.mat; e.parent = r; e.position.set(-0.012, 0.002, f - 0.0056); e.isPickable = false; this.vu = '';
  }
  /** Redessine le cadran seulement quand il change. */
  afficher(s: EtatPoste | null, exposition: number) {
    if (!this.ecran || !this.tex || !s) return; this.tex.level = clarte(0.95, exposition); const p = s.poste, sig = `${p.allume}${p.canal}${s.recoit}${s.emet}`; if (sig === this.vu) return; this.vu = sig; const g = this.tex.getContext() as CanvasRenderingContext2D; g.fillStyle = p.allume ? '#190a02' : '#070605'; g.fillRect(0, 0, 192, 104); if (p.allume) {
      g.fillStyle = '#ff9a2e'; g.textAlign = 'right'; g.textBaseline = 'middle'; g.font = '700 92px "Roader Tampon",monospace'; g.fillText(String(p.canal).padStart(2, '0'), 134, 60); for (const [i, on, c] of [[0, s.emet, '#ff3b1f'], [1, s.recoit, '#7dff6a']] as const) { g.beginPath(); g.arc(165, 30 + i * 44, 12, 0, 7); g.fillStyle = on ? c : '#3a2413'; g.fill(); } }
    this.tex.update(true);
  }
  /** Antennes des véhicules présents. */
  antennes(l: Iterable<string>, vue: (id: string) => ModuleView | null) {
    const veut = new Set(l); for (const [id, a] of this.mats) if (!veut.has(id) || a.mesh.isDisposed() || vue(id) !== a.hab || a.poste !== a.hab.poste) { this.c.shadows?.removeShadowCaster(a.mesh, false); a.mesh.dispose(); this.mats.delete(id); }
    for (const id of veut) { const m = vue(id); if (this.mats.has(id) || !m?.built) continue; const s = m.ent.spec, q = this.c.mats.mesh('antenne', formeAntenne(), {}); q.parent = m.root; q.position.set(-s.wid / 2 + 0.34, s.hei - 0.028, -s.len / 2 + 0.55); metaOf(q).pick = { t: 'lieu', what: 'antenne:' + id }; this.c.shadows?.addShadowCaster(q, false); this.mats.set(id, { mesh: q, hab: m, poste: m.poste }); }
  }
  private retirer() { for (const m of this.meshes) m.dispose(); this.meshes = []; this.ecran?.dispose(); this.racine?.dispose(); this.ecran = this.racine = null; }
  dispose() { this.retirer(); for (const a of this.mats.values()) a.mesh.dispose(); this.mats.clear(); this.mat?.dispose(); this.tex?.dispose(); }
}
