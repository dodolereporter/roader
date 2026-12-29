/** Poste de conduite local : volant, aiguilles et trois rétroviseurs réellement rendus. */
import '@babylonjs/core/Engines/Extensions/engine.renderTarget.js';
import '@babylonjs/core/Rendering/renderingManager.js';
import type { Camera } from '@babylonjs/core';
import type { Env, Quality } from '../api.ts';
import { Glaces, type Retros } from './glaces.ts';
import type { Ctx, ModuleView } from './vehicule.ts';

export class Cockpit {
  module: ModuleView | null = null; seat = 0; private built = -1; private g: Glaces; private d = { speed: 0, rpm: 0, steer: 0, fuel: 0.7, temp: 0.4 }; private vit = 0; private tr = 0; private angle = 0;
  constructor(c: Ctx, train: (m: ModuleView) => ModuleView[]) { this.g = new Glaces(c, train); }
  set(m: ModuleView | null, seat: number, d: Cockpit['d']) { this.d = d; if (m !== this.module || seat !== this.seat) { this.g.rendre(); this.module = m; this.seat = seat; this.built = -1; } }
  setQuality(q: Quality) { this.g.setQuality(q); }
  regler(c: Retros, echelle: number) { this.g.regler(c, echelle); }
  update(dt: number, env: Env, camera: Camera) {
    const m = this.module; if (!m || !m.built || !m.volant) return; if (this.built !== m.version) { this.built = m.version; if (this.seat > 1) this.g.rendre(); else this.g.equiper(m); }
    const d = this.d, to = 1 - Math.exp(-dt * 7); this.vit += (Math.abs(d.speed) * 3.6 - this.vit) * to; this.tr += (d.rpm - this.tr) * to; this.angle += (d.steer * 4.3 - this.angle) * (1 - Math.exp(-dt * 13)); const tremble = Math.sin(env.time * 41) * 0.004 * (d.rpm > 200 ? 1 : 0);
    m.aiguilles(this.vit, this.tr / 1000, d.fuel, d.temp); m.volant.rotation.z = -this.angle + tremble * 0.3;
    this.g.animer(dt, camera, this.vit, env.day);
  }
  get glaces() { return this.g.liste; }
  dispose() { this.g.dispose(); }
}
