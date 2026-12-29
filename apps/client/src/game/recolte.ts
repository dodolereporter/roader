/** Récolte côté joueur : gisements proches montrés, geste proposé, sac vidé dans un véhicule. Le serveur compte et décide. */
import { CATALOGUE, GISEMENT, MATIERE, poidsLot, SAC_KG, VRAC_KG, type GenreGisement, type ItemEnt, type ItemKey, type ModuleEnt, type Recolte, type Vec3 } from '@roader/content';
import type { Act } from '@roader/protocol';
import { actif, gisements, ground, type Gisement } from '@roader/world';
import type { Pick } from '../render/api.ts';
import type { Choice } from './interact.ts';

const existe = (k: string): k is ItemKey => Object.hasOwn(CATALOGUE, k);
/** Modèle qui dit ce qu'il reste : plein, entamé à la moitié, vide. */
function modeleDe(g: GenreGisement, reste: number): ItemKey | null { const n = 'gis_' + g + (!reste ? '_vide' : reste <= GISEMENT[g].charges / 2 ? '_entame' : ''); return existe(n) ? n : null; }
/** Ce que la vue sait déjà faire d'un objet : le montrer, l'oublier. */
export interface Etal { setItem(i: ItemEnt): void; coucher(id: string, px: number, pz: number): void; removeItem(id: string): void }
export interface Contexte { pick: Pick | null; at: Vec3; regard: ArrayLike<number>; pied: boolean; held: boolean; recolte: Recolte | undefined; modules: Map<string, ModuleEnt>; ecart: (module: string) => number; droit: (m: ModuleEnt) => boolean; vitesse: number }

export class Recoltes {
  private etats = new Map<string, number>(); private la = new Map<string, { g: Gisement; def: ItemKey }>(); private quand = 0; private vu: Vec3 = [1e9, 0, 0]; private sale = true; private geste: { id: string; fin: number } | null = null;
  constructor(private etal: Etal, private agir: (a: Act, son?: string) => void) {}
  /** le serveur dit si la récolte est allumée ; coupée, on ne montre et ne vise rien */ private ouverte = false;
  recevoir(ouverte: boolean, l: Record<string, number>) { this.ouverte = ouverte; if (!ouverte) { for (const id of this.la.keys()) this.etal.removeItem(id); this.la.clear(); } this.etats = new Map(Object.entries(l)); this.geste = null; this.sale = true; }
  etat(id: string, reste: number | null) { if (reste === null) this.etats.delete(id); else this.etats.set(id, reste); this.sale = true; }
  commence(id: string, ms: number) { this.geste = { id, fin: performance.now() + ms }; }
  finit() { this.geste = null; }
  ou(id: string): Vec3 | null { const g = this.la.get(id)?.g; return g ? [g.x, g.y + 0.3, g.z] : null; }
  private reste(g: Gisement) { return this.etats.get(g.id) ?? GISEMENT[g.genre].charges; }
  /** Au plus une fois par demi-seconde, et seulement si l'on a bougé de 6 m ou qu'un gisement a changé. */
  update(oeil: Vec3) {
    if (!this.ouverte) return;
    const t = performance.now(); if (t < this.quand) return; this.quand = t + 500; const loin = Math.hypot(oeil[0] - this.vu[0], oeil[2] - this.vu[2]); if (!this.sale && loin < 6) return; this.vu = [...oeil]; this.sale = !!actif && !actif.gisementsPrets(oeil[0], oeil[2], 95); // un canton encore en route : on repasse
    const ici = new Set<string>(); for (const g of gisements(oeil[0], oeil[2], 95)) {
      const def = modeleDe(g.genre, this.reste(g)), a = this.la.get(g.id); if (!def) continue; ici.add(g.id); if (a?.def === def) continue; this.la.set(g.id, { g, def });
      this.etal.setItem({ id: g.id, type: 'item', rev: 1, def, owner: null, loc: { at: 'monde', p: [g.x, g.y, g.z], yaw: g.yaw }, state: { on: false, open: false, feet: true }, color: CATALOGUE[def as keyof typeof CATALOGUE].color, tag: { origin: '', km: 0, restored: 0, signed: [] } });
      const D = 1.2; this.etal.coucher(g.id, (ground(g.x + D, g.z).y - ground(g.x - D, g.z).y) / (2 * D), (ground(g.x, g.z + D).y - ground(g.x, g.z - D).y) / (2 * D));
    }
    for (const id of [...this.la.keys()]) if (!ici.has(id)) { this.la.delete(id); this.etal.removeItem(id); }
  }
  /** Le gisement visé, ou celui contre lequel on se tient en regardant vers lui. */
  private vise(x: Contexte): Gisement | null { const p = x.pick; if (p?.t === 'item' && this.la.has(p.id)) return this.la.get(p.id)!.g; if (p && p.t !== 'sol') return null;
    // les gros gisements arrêtent aussi le regard : le volume répond « sol » avant le modèle
    let b: Gisement | null = null, m = 0.82; for (const { g } of this.la.values()) { const v = [g.x - x.at[0], g.y + 0.3 - x.at[1], g.z - x.at[2]], d = Math.hypot(v[0]!, v[1]!, v[2]!); if (Math.hypot(v[0]!, v[2]!) > 3) continue; const c = (v[0]! * x.regard[0]! + v[1]! * x.regard[1]! + v[2]! * x.regard[2]!) / d; if (c > m) { m = c; b = g; } } return b;
  }
  choisir(c: Choice, x: Contexte): Choice {
    if (!this.ouverte || !x.pied) return c; const g = this.vise(x);
    if (g) {
      if (x.held && (c.primary || c.secondary)) return { ...c, info: c.info ?? 'Il faut les mains libres' };
      const d = GISEMENT[g.genre], outil = x.recolte?.outil ?? 0, plein = poidsLot(x.recolte?.sac) + MATIERE[d.matiere].kg > SAC_KG, o: Choice = { primary: null, secondary: null, pick: x.pick, info: undefined };
      if (this.geste?.id === g.id && performance.now() < this.geste.fin + 600) return { ...o, info: `${d.verbe}…` }; if (Math.hypot(g.x - x.at[0], g.z - x.at[2]) > 3) return { ...o, info: d.label };
      if (!this.reste(g)) o.info = 'Plus rien ici pour le moment'; else if (x.held) o.info = 'Il faut les mains libres'; else if (outil < d.outil) o.info = d.outil === 1 ? 'Ça ne cède pas à mains nues : une épave cache peut-être de quoi faire' : 'Trop solide pour cette trousse : l’établi peut en faire une meilleure'; else if (plein) o.info = 'Sac plein : videz-le dans un véhicule';
      else o.primary = { label: d.verbe, run: () => this.agir({ k: 'recolter', gisement: g.id }) }; return o;
    }
    // le sac pèse : il se vide dans n'importe quel véhicule à portée où l'on a ses habitudes
    const kg = poidsLot(x.recolte?.sac), p = x.pick, m = kg && !x.held && x.vitesse < 0.6 && p && 'module' in p && (p.t === 'module' || p.t === 'porte') ? x.modules.get(p.module) : null;
    if (m && !m.travail && x.droit(m) && x.ecart(m.id) < 3 && poidsLot(m.vrac) < VRAC_KG[m.spec.kind] - 0.5) { const v = { label: `Vider le sac, ${String(kg).replace('.', ',')} kg`, run: () => this.agir({ k: 'vrac', module: m.id, sens: 'charger' }, 'poser') }; if (!c.primary) return { ...c, primary: v }; return { ...c, secondary: v }; }
    return c;
  }
}
