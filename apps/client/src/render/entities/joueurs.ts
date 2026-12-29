/** Vie des joueurs : gestes liés aux vraies actions (porte, capot, réparation, prendre, poser), endroit où chacun se trouve, animation d'une image. */
import { estFeuille } from './croquis.ts';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import type { Camera } from '@babylonjs/core';
import { itemDef, pieceMeca, type ItemEnt, type ModuleEnt, type Vec3 } from '@roader/content';
import type { ItemView } from './objets.ts';
import { deuxMains, PAR_LES_BORDS } from './prises.ts';
import { animerJoueurs, PlayerView, type PlayerPose } from './personnage.ts';
import type { Ctx, ModuleView } from './vehicule.ts';

export class Joueurs {
  constructor(private c: Ctx, private mods: Map<string, ModuleView>, private items: Map<string, ItemView>, private peds: Map<string, { v: PlayerView }>) {}
  pose(id: string, s: PlayerPose) { if (s.seated || s.ragdoll) this.debouts.delete(id); else this.debouts.set(id, s.p); }
  /** Une porte, un capot ou une réparation qui changent : la personne à côté fait le geste. */
  module(av: ModuleEnt, e: ModuleEnt) {
    const m = this.mods.get(e.id)!, W = m.root.getWorldMatrix(), au = (x: number, y: number, z: number): Vec3 => { const t = Vector3.TransformCoordinates(new Vector3(x, y, z), W); return [t.x, t.y, t.z]; }, s = e.spec, L = m.lay;
    if (av.state.door !== e.state.door && L.door) this.proche(L.door.side === 'droite' ? au(s.wid / 2, L.floorY + 0.95, L.door.at) : au(0, L.floorY + 0.8, -s.len / 2), 3.2, 'porte'); if (!!av.meca?.capot !== !!e.meca?.capot) this.proche(au(0, 1.05, s.len / 2), 3.4, 'capot');
    if (av.marks.length > e.marks.length) this.proche(au(0, 0.9, 0), s.len / 2 + 3, 'reparer');
  }
  /** Le joueur debout le plus proche fait ce geste. */
  proche(p: Vec3, rayon: number, geste: 'capot' | 'pont' | 'reparer' | 'porte' | 'pousser_porte' | 'bouton') {
    let v: PlayerView | null = null, b = rayon; for (const [id, q] of this.peds) { const o = this.debouts.get(id); if (!o) continue; const d = Math.hypot(o[0] - p[0], o[2] - p[2]); if (d < b && Math.abs(o[1] - p[1]) < 2.4) { b = d; v = q.v; } } if (!v) return; if (geste === 'porte' || geste === 'pousser_porte' || geste === 'bouton') v.jouer(geste, p); else v.tenir(geste, geste === 'reparer' ? 2.6 : 1.8, geste === 'reparer' ? null : p);
  }
  /** le joueur local pousse déjà une commande */ presse = false; /** hauteur du sol sous un point, donnée par la physique locale */ sol: ((x: number, y: number, z: number) => number | null) | null = null;
  /** pieds des joueurs debout */ readonly debouts = new Map<string, Vec3>();
  /** Prendre et poser se voient : la main va jusqu'à l'objet, ou jusqu'à l'endroit où il est posé. */
  objet(e: ItemEnt) {
    const v = this.items.get(e.id), av = v?.ent.loc; if (!v || !av || av.at === e.loc.at || pieceMeca(e.def)?.genre === 'moteur') return; const qui = e.loc.at === 'main' ? e.loc.player : av.at === 'main' ? av.player : null, p = qui ? this.peds.get(qui)?.v : null; if (!p) return; const s = itemDef(e.def).size, gros = deuxMains(e.def) ? '_gros' : '';
    if (e.loc.at === 'main') { const t = v.root.getAbsolutePosition(); p.jouer(`prendre${gros}` as 'prendre', av.at === 'module' || av.at === 'monde' ? [t.x, t.y + s[1] / 2, t.z] : null, s[0]); return; }
    const l = e.loc; if (l.at !== 'module' && l.at !== 'monde') return; let q: Vec3 = [l.p[0], l.p[1] + s[1] / 2, l.p[2]]; if (l.at === 'module') { const r = this.mods.get(l.module)?.root; if (!r) return; const t = Vector3.TransformCoordinates(new Vector3(...q), r.getWorldMatrix()); q = [t.x, t.y, t.z]; } p.jouer(`poser${gros}` as 'poser', q, s[0]);
  }
  /** Une fois par image, après le poste de conduite. */
  animer({ dt, oeil, camera, exposition, dedans, moi, siege, dans }: { dt: number; oeil: Vec3; camera: Camera; exposition: number; /** clarté de chaque habitacle */ dedans: Map<string, number>; moi: string | null; siege: { module: string; seat: number } | null; dans: (m: ModuleView, p: Vec3) => boolean }) {
    const mains = new Map<string, { taille: Vec3; moteur: boolean; largeur: number; deux: boolean; v: ItemView }>(); for (const v of this.items.values()) if (v.ent.loc.at === 'main') mains.set(v.ent.loc.player, { taille: itemDef(v.ent.def).size, moteur: pieceMeca(v.ent.def)?.genre === 'moteur', largeur: deuxMains(v.ent.def) ? Math.hypot(v.prises.d[0] - v.prises.g[0], v.prises.d[2] - v.prises.g[2]) * v.root.scaling.x : 0, deux: deuxMains(v.ent.def), v });
    for (const [id, p] of this.peds) {
      const soi = id === moi, pose = p.v.position; let m: ModuleView | null = null, ambiance = 1; if (soi && siege) m = this.mods.get(siege.module) ?? null; else if (id !== 'presentoir') { const q: Vec3 = soi && !p.v.dehors ? [oeil[0], oeil[1] - 0.6, oeil[2]] : [pose[0], pose[1] + 0.3, pose[2]]; for (const x of this.mods.values()) { const r = x.root.position; if ((r.x - q[0]) ** 2 + (r.z - q[2]) ** 2 < 40 && dans(x, q)) { m = x; break; } } }
      if (m) ambiance = dedans.get(m.ent.id) ?? 1; const o = mains.get(id) ?? null; p.v.tick(dt, { ami: this.peds.get(p.v.partenaire ?? '')?.v.h?.anim ?? null, oeil, camera, soi, ambiance, exposition, module: m, siege: soi && siege ? siege.seat : -1, sol: this.sol, presse: this.presse, objet: o, tenu: soi && o && !o.moteur ? this.coin(o.v, o.taille) : null, flancs: soi && o && !o.moteur ? this.flancs(o.v) : null, haut: soi && o && !o.moteur ? o.v.root.getDirection(Vector3.UpReadOnly) : null, feuille: soi && o && estFeuille(o.v.ent) ? o.v.root.getDirection(Vector3.LeftHandedForwardReadOnly) : null });
    }
    animerJoueurs(this.c.scene, dt, camera); for (const p of this.peds.values()) p.v.apres();
  }
  /** Centre de l'objet tenu au coin de l'œil. */
  private flancs(v: ItemView) {
    const M = v.root.getWorldMatrix(), p = v.prises, g = Vector3.TransformCoordinates(new Vector3(...p.g), M), d = Vector3.TransformCoordinates(new Vector3(...p.d), M);
    /* objet mince : jamais une paume dans l'autre ; le hamac, montré très réduit, se tient plus large que ses prises */ const e = Vector3.Distance(g, d), but = v.ent.def === 'hamac' ? 0.24 : PAR_LES_BORDS.has(v.ent.def) ? itemDef(v.ent.def).size[0] * v.root.scaling.x : 0.05;
    if (e > 0.01 && e < but) { const u = d.subtract(g).scaleInPlace((but / e - 1) / 2); g.subtractInPlace(u); d.addInPlace(u); } return { g, d };
  }
  private coin(v: ItemView, t: Vec3) { v.root.computeWorldMatrix(true); return Vector3.TransformCoordinates(new Vector3(0, t[1] / 2, 0), v.root.getWorldMatrix()); }
}
