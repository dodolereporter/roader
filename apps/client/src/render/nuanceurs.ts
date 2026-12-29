/**
 * Prépare les nuanceurs un par un pendant le jeu. Babylon en lance sinon des dizaines dans la même image, puis interroge
 * le premier : le navigateur attend alors que la carte ait traité toute la file (2,5 à 3 s mesurées au changement de qualité).
 * Tant que le nouveau n'est pas prêt, l'ancien continue de servir ; un objet neuf attend son tour, invisible.
 */
import { PBRBaseMaterial } from '@babylonjs/core/Materials/PBR/pbrBaseMaterial';
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import { Effect } from '@babylonjs/core/Materials/effect';
import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import { alleger, reclame, retablir } from './elagage.ts';

type Defs = { isDirty: boolean; markAsUnprocessed(): void; /** nuanceur attendu ; le soulignement évite que Babylon en fasse une définition */ _cle?: string };
type Prep = (this: Interne, a: unknown, b: unknown, d: Defs, ...r: unknown[]) => Effect | null;
interface Interne { _prepareEffect: Prep; _prepareDefines(a: unknown, b: unknown, d: Defs, i: unknown, c: unknown): void }
type Moteur = AbstractEngine & { _compiledEffects: Record<string, Effect>; _getGlobalDefines(): string | null; _isRenderingStateCompiled(c: Contexte): boolean; _gl: WebGL2RenderingContext };
interface Contexte { program?: WebGLProgram | null; _isDisposed?: boolean }
const pret = (e: Effect | undefined) => !!e && (e as unknown as { _isReady: boolean })._isReady;
/** en jeu : au plus deux nuanceurs entre les mains de la carte, un nouveau par image, et quelques millisecondes pour redistribuer les anciens */
const JEU = { vol: 2, neufs: 1, ms: 3 };
/** part de ces millisecondes laissée au décor tant qu'une pièce proche attend */
const DECOR = 1;
/** derrière l'écran de chargement : par paquets, mais sans jamais figer la page */
const CHARGE = { vol: 16, neufs: 6, ms: 22 }, PATIENCE = 4000;

/** Définitions sans effet sur le programme, mais qui en faisaient compiler un double. */
const vaines = (d: string) => { if (!/#define USE_VERTEX_PULLING\b/.test(d)) d = d.replace(/^#define VERTEX_PULLING_\w+.*\n/gm, ''); if (!/#define IMAGEPROCESSING\b/.test(d)) d = d.replace(/^#define (SAMPLER3D|VIGNETTEBLENDMODE)\w+.*\n/gm, ''); return d; };

export class Nuanceurs {
  /** faux tant que toutes les lampes ne sont pas posées : ce qui se compile avant est à refaire ensuite */ ouvert = false; /** vrai une fois la partie commencée */ actif = false; private debut = 0; private get regle() { return this.actif ? JEU : CHARGE; } /** en attente depuis la dernière image : zéro quand tout est à jour */ retard = 0;
  /** Ce qui passe devant le décor : véhicules et personnages. */ premier: (m: unknown) => boolean = () => false; private attendu = false; private presse = false; private devant = true;
  /** Plus de temps pour cette pièce dans l'image. Le total ne change pas : c'est le décor qui s'arrête plus tôt. */
  private get plein() { return this.passe > (this.devant || !this.presse || !this.actif ? this.regle.ms : DECOR); }
  /** Plus de programme neuf pour elle : le décor laisse son tour. */
  private get complet() { const r = this.regle; return this.neuf >= r.neufs || this.vol.size >= r.vol || !this.devant && this.presse && this.actif; }
  /** Pièce remise à plus tard. */
  private remettre(): null { this.retard++; if (this.devant) this.attendu = true; return null; }
  private vol = new Map<string, number>(); private neuf = 0; private passe = 0; private cle = ''; private refus = false; private dedans = false; private rendre: () => void;
  /** dernier programme confié à la carte : tant qu'elle n'en est pas venue à bout, l'interroger sur un autre ferait attendre toute la file */ private dernier: { c: Contexte; t: number } | null = null; private leger: boolean | null = null; /** effets créés, pour les mesures */ crees = 0; private vu = -1;
  constructor(engine: AbstractEngine) {
    const moi = this, m = engine as Moteur, P = PBRBaseMaterial.prototype as unknown as Interne, base = P._prepareEffect, creer = m.createEffect;
    Effect.PersistentMode = true; // un programme lâché par son dernier objet resservira : le détruire ferait recompiler le même quelques secondes plus tard
    const KHR = m._gl?.getExtension('KHR_parallel_shader_compile') as { COMPLETION_STATUS_KHR: number } | null, etat = m._isRenderingStateCompiled, neuf = (...a: unknown[]): Effect => {
      if (this.leger !== false) { const d = (a[1] as { defines?: string })?.defines; if (d && reclame(d)) { retablir(); this.leger = false; } else if (!this.leger && ShaderStore.ShadersStore['pbrPixelShader']) { alleger(); this.leger = true; } }
      const e = (creer as (...q: unknown[]) => Effect).apply(m, a), c = (e as unknown as { _pipelineContext: Contexte | null })._pipelineContext; if (c && e.uniqueId > this.vu) { this.vu = e.uniqueId; this.crees++; this.dernier = { c, t: performance.now() }; } return e;
    };
    if (KHR && etat) m._isRenderingStateCompiled = (c) => {
      const d = this.dernier; if (d && d.c !== c) { if (!d.c.program || d.c._isDisposed || performance.now() - d.t > PATIENCE || m._gl.getProgramParameter(d.c.program, KHR.COMPLETION_STATUS_KHR)) this.dernier = null; else return false; }
      return etat.call(m, c);
    };
    m.createEffect = function (this: Moteur, ...a: unknown[]) {
      const o = a[1] as { defines?: string }; if (typeof o?.defines === 'string' && typeof a[0] === 'string' && a[0].startsWith('pbr')) o.defines = vaines(o.defines); if (!moi.dedans || typeof a[0] !== 'string') return neuf(...a);
      const cle = moi.cle = `${a[0]}+${a[0]}@${o.defines ?? ''}${m._getGlobalDefines() ?? ''}`;
      if (!m._compiledEffects[cle]) { if (moi.complet) { moi.refus = true; return null; } moi.neuf++; moi.vol.set(cle, performance.now()); }
      return neuf(...a);
    } as unknown as typeof m.createEffect;
    P._prepareEffect = function (this: Interne, a, b, d, ...r) {
      if (m !== (this as unknown as { getScene(): { getEngine(): unknown } }).getScene().getEngine()) return base.call(this, a, b, d, ...r);
      if (!moi.ouvert) { moi.retard++; return null; }
      if (!moi.actif && performance.now() - moi.debut > 60) moi.image(); // pendant le chargement, personne ne compte les images
      if (!d.isDirty) { this._prepareDefines(a, b, d, r[2] ?? null, r[3] ?? null); if (!d.isDirty) return null; }
      moi.devant = moi.actif && moi.premier(a);
      if (d._cle !== undefined) { const e = m._compiledEffects[d._cle]; if (e ? !pret(e) : moi.complet) return moi.remettre(); }
      if (moi.plein) return moi.remettre();
      const t = performance.now(); moi.dedans = true; moi.refus = false; let e: Effect | null;
      try { e = base.call(this, a, b, d, ...r); } finally { moi.dedans = false; moi.passe += performance.now() - t; }
      if (moi.refus) { d._cle = moi.cle; d.markAsUnprocessed(); return moi.remettre(); }
      d._cle = e && !pret(e) ? moi.cle : undefined; return e;
    };
    this.rendre = () => { Effect.PersistentMode = false; P._prepareEffect = base; m.createEffect = creer; if (etat) m._isRenderingStateCompiled = etat; };
    this.suivi = () => { for (const [k, t] of this.vol) { const e = m._compiledEffects[k]; if (!e || e.isReady() || e.getCompilationError() || performance.now() - t > PATIENCE) { this.vol.delete(k); break; } if (!pret(e)) break; } };
  }
  private suivi: () => void;
  /** Au début de chaque image. */
  image() { this.debut = performance.now(); this.neuf = this.passe = this.retard = 0; this.presse = this.attendu; this.attendu = false; this.suivi(); }
  dispose() { this.rendre(); }
}
