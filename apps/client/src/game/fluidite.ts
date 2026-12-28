/**
 * Test de fluidité : la même vue, véhicule arrêté, dessinée de jour et de nuit en alternance, puis la nuit en coupant une chose à la fois.
 * La vue de jour ouvre et ferme le test : plus lente à la fin, c'est la machine qui baisse (chaleur, batterie), pas la nuit.
 * En roulant, on ne coupe que ce qui se coupe d'un coup : la finition et le ciel obligeraient à figer l'image pour refaire des programmes.
 * Tout se passe dans cette fenêtre : l'heure du monde partagé ne bouge pas et rien n'est envoyé. Deux mesures :
 * la cadence réelle, puis la durée d'une image entière, relue jusqu'à la fin du travail de la carte (l'écran ne la limite donc pas).
 */
import type { AbstractEngine, AbstractMesh, Camera, Light, RenderTargetTexture, Scene } from '@babylonjs/core';
import type { Env, Quality } from '../render/api.ts';

const JOUR = 15.5, NUIT = 22, CADENCE = 2000, REPOS = 800, PRISE = 700, PASSES = 2, ATTENTE = 6000, PREPARATION = 25000, NIVEAU: Record<Quality, string> = { bas: 'légère', moyen: 'équilibrée', haut: 'détaillée' };
interface Monde { update(dt: number, env: Env): void; first: boolean; dome: AbstractMesh; lights: Light[]; air: { lampC: number[]; lampV?: number[] }; post: { pipe: unknown }; shadows?: { getShadowMap(): RenderTargetTexture | null } }
interface Jeu {
  engine: AbstractEngine; scene: Scene; quality: Quality; self: { seat?: unknown } | null; vol: unknown; auto: { frame(dt: number, fixe?: boolean): boolean }; 
  world: Monde; ents: { update(dt: number, env: Env, camera: Camera): void; spot: Light }; speed(): number;
  /** programmes graphiques en attente */ nuanceurs: { retard: number; actif: boolean };
}
interface Cas { nom: string; jour?: boolean; pose?: () => () => void; /** comme `pose`, sans programme graphique à refaire */ fige?: () => () => void; apres?: () => void }
/** Écart avec la nuit mesurée juste avant et juste après, une valeur par passage. */
export interface Ecart { nom: string; ecarts: number[] }
export interface Releve { carte: string; /** nom du programme servi, propre à chaque version */ version: string; roule: boolean; niveau: string; largeur: number; hauteur: number; /** durée d'une image, et sa part de préparation par le processeur */ jour: { ms: number; proc: number }; nuit: { ms: number; proc: number }; /** nuit moins jour */ nuitJour: number[]; /** nuit moins nuit sans la chose */ sans: Ecart[]; /** même vue de jour, au tout début et à la toute fin */ debut: number; fin: number; /** nuits, dans l'ordre où elles ont été mesurées */ nuits: number[]; cadence: { jour: Cadence; nuit: Cadence } }
export interface Cadence { ips: number; pire: number }

const moyenne = (l: number[]) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);
const ips = (l: number[]): Cadence => ({ ips: 1000 / moyenne(l), pire: Math.max(...l) });
const nb = (x: number, d = 1) => x.toFixed(d).replace('.', ',');
const milieu = (l: number[], p = 0.5) => { const t = [...l].sort((a, b) => a - b); return t.length ? t[Math.min(t.length - 1, Math.floor(t.length * p))]! : NaN; };
/** Un écart n'est retenu que si tous les passages le montrent, dans le même sens. */
const sur = (l: number[], seuil: number) => { const m = moyenne(l); return Math.abs(m) >= seuil && l.every((v) => Math.sign(v) === Math.sign(m) && Math.abs(v) >= seuil * 0.4); };
/** Le compte rendu, cause d'abord. Séparé de la mesure pour être vérifié sans carte graphique. */
export function compteRendu(r: Releve): string {
  const seuil = Math.max(0.4, r.nuit.ms * 0.05), ecart = moyenne(r.nuitJour), plusLente = ecart > 0 && sur(r.nuitJour, Math.max(1, r.jour.ms * 0.1));
  const gains = r.sans.map((m) => ({ nom: m.nom, g: moyenne(m.ecarts), net: sur(m.ecarts, seuil), flou: Math.abs(moyenne(m.ecarts)) >= seuil })).sort((a, b) => b.g - a.g), un = gains.find((x) => x.nom !== 'Résolution' && x.net && x.g > 0);
  const cette = r.roule ? 'ce trajet' : 'cette vue';
  const tiers = Math.max(1, Math.floor(r.nuits.length / 3)), baisse = !r.roule && r.fin - r.debut > Math.max(0.5, r.debut * 0.12) && milieu(r.nuits.slice(-tiers)) > milieu(r.nuits.slice(0, tiers)) * 1.08; // la vue de jour ET les nuits ralentissent en cours de test
  const lente = r.nuit.ms > 16.7 ? r.nuit.proc > r.nuit.ms * 0.6 ? ' L’image est lente aux deux heures, surtout à cause du processeur.' : ' L’image est lente aux deux heures, surtout à cause de la carte graphique.' : '';
  const tient = r.cadence.nuit.ips > r.cadence.jour.ips * 0.95 ? ' La cadence à l’écran, elle, ne baisse pas.' : '';
  const nuit = plusLente ? un ? `La nuit ralentit ${cette}. Ce qui pèse le plus sur l’image : ${un.nom.toLowerCase()}.${tient}` : `La nuit ralentit ${cette}, sans qu’un seul réglage l’explique.${tient}` : `${r.roule ? 'Ce trajet n’est pas nettement plus lent' : 'Cette vue n’est pas nettement plus lente'} la nuit que le jour.${lente}`;
  const cause = baisse ? `Votre appareil a ralenti pendant le test : la même vue de jour demandait ${nb(r.debut)} ms au début et ${nb(r.fin)} ms à la fin. Causes possibles : chaleur, batterie, mode économie, ou un autre programme ouvert.\n${plusLente ? nuit.replace('La nuit ralentit', 'En plus, la nuit ralentit') : nuit}` : nuit;
  const c = (n: string, x: Cadence, m: { ms: number; proc: number }) => `${n} : ${Math.round(x.ips)} images/s, pire image ${nb(x.pire, 0)} ms ; une image demande ${nb(m.ms)} ms, dont ${nb(m.proc)} ms de préparation`;
  return [cause, `Carte graphique : ${r.carte}`, `Qualité ${r.niveau}, rendu en ${r.largeur} × ${r.hauteur}, version ${r.version}`, c('15 h 30', r.cadence.jour, r.jour), c('22 h', r.cadence.nuit, r.nuit), r.roule ? 'Test fait en roulant : les ombres ne sont pas testées' : `Même vue de jour, début puis fin du test : ${nb(r.debut)} ms, ${nb(r.fin)} ms`, 'Temps gagné la nuit en coupant :', ...gains.map((x) => `- ${x.nom} : ${x.net && x.g > 0 ? `${nb(x.g)} ms` : x.flou ? 'mesure incertaine' : 'rien de net'}`)].join('\n');
}

let enCours = false;
export async function testerFluidite(jeu: unknown, avance: (part: number, etape: string) => void, arret: AbortSignal): Promise<string> {
  if (enCours) throw new Error('Un test est déjà en cours.');
  const j = jeu as Jeu, W = j.world, A = j.ents, s = j.scene, e = j.engine, gl = (e as unknown as { _gl?: WebGL2RenderingContext })._gl;
  if (!gl) throw new Error('Ce navigateur ne permet pas ce test.');
  if (!j.self?.seat || j.vol) throw new Error('Installez-vous d’abord dans un véhicule.');
  const roule = Math.abs(j.speed()) > 0.5; // lancé en roulant : on compare des vues voisines, pas la même

  let heure = JOUR, apres: (() => void) | null = null, note: ((debut: number, prepare: number) => void) | null = null, remettre: (() => void) | null = null;
  const env = (v: Env): Env => ({ ...v, hour: heure, day: Math.min(1, Math.max(0, Math.sin((heure - 6.2) / 24 * 2 * Math.PI) * 2.2 + 0.18)) }), maj = W.update, majA = A.update, rendu = s.render, cadre = j.auto.frame, echelle = e.getHardwareScalingLevel(), point = new Uint8Array(4);
  const actif = j.nuanceurs.actif, propre = { W: Object.hasOwn(W, 'update'), A: Object.hasOwn(A, 'update'), s: Object.hasOwn(s, 'render'), q: Object.hasOwn(j.auto, 'frame') };
  const attendre = (ms: number) => new Promise<void>((ok, non) => {
    const t0 = performance.now(), pas = () => { try { if (arret.aborted) return non(new DOMException('Test arrêté', 'AbortError')); if (!roule && Math.abs(j.speed()) > 0.5) return non(new Error('Le véhicule a bougé : test arrêté. Pour tester en roulant, lancez-le une fois parti.')); if (document.hidden) return non(new Error('La fenêtre a été cachée : test arrêté.')); if (performance.now() - t0 >= ms) ok(); else setTimeout(pas, 40); } catch (x) { non(x); } /* sinon l'erreur se perdrait dans la minuterie et le test resterait en plan, réglages coupés */ }; pas();
  });
  const poser = (h: number) => { if (heure !== h) { heure = h; W.first = true; } };
  // éteindre les phares ou les ombres change les programmes de toutes les matières et l'ancien sert entre-temps avec de mauvaises lampes : on ne coupe pas les phares, et les ombres restent affichées sans être redessinées
  const cas: Cas[] = [{ nom: 'jour', jour: true },
    { nom: 'Lampes du décor', apres: () => { W.air.lampC.fill(0); W.air.lampV?.fill(0); for (const l of W.lights) l.intensity = 0; } },
    ...(roule ? [] : [{ nom: 'Dessin des ombres', fige: () => { const m = W.shadows?.getShadowMap(); if (!m) return () => {}; const o = m.refreshRate; m.refreshRate = 1e9 /* « une fois », 0, ferait recontrôler toutes les matières */; return () => { m.refreshRate = o; }; } }]),
    { nom: 'jour', jour: true }, // deux fois par passage : quatre comparaisons jour-nuit, qui doivent toutes s'accorder pour accuser la nuit
    ...(!roule && W.post.pipe && s.postProcessesEnabled ? [{ nom: 'Halos et finition', pose: () => { s.postProcessesEnabled = false; return () => { s.postProcessesEnabled = true; }; } }] : []),
    { nom: 'Rétroviseurs', apres: () => { const l = s.customRenderTargets; for (let i = l.length - 1; i >= 0; i--) if ((l[i] as RenderTargetTexture).name.startsWith('retro-')) l.splice(i, 1); } },
    { nom: 'Ciel', pose: () => { const o = W.dome.isEnabled(false); W.dome.setEnabled(false); return () => W.dome.setEnabled(o); } },
    { nom: 'Résolution', pose: () => { e.setHardwareScalingLevel(echelle * 1.5); return () => e.setHardwareScalingLevel(echelle); } }];
  const total = 4 * (REPOS + CADENCE) + (PASSES * (2 * cas.length + 1) + 2) * (REPOS + PRISE); let fait = 0; const phase = async (ms: number, etape: string) => { avance(Math.min(1, fait / total), etape); await attendre(ms); fait += ms; };
  enCours = true;
  try {
    j.auto.frame = () => false; W.update = function (dt, v) { maj.call(W, dt, env(v)); apres?.(); }; A.update = function (dt, v, c) { majA.call(A, dt, env(v), c); apres?.(); };
    /** L'écran et chaque rétroviseur ont leurs propres programmes, rangés par passage de dessin : on les vérifie tous. */
    const complet = () => {
      const avant = e.currentRenderPassId, passages = new Map<number, AbstractMesh[]>([[s.activeCamera?.renderPassId ?? 0, s.meshes]]); let ok = true;
      for (const t of s.textures as unknown as RenderTargetTexture[]) if (t.isRenderTarget && /^(retro-|reflet)/.test(t.name)) for (const id of t.renderPassIds) passages.set(id, t.renderList ?? s.meshes);
      try { for (const [id, l] of passages) { e.currentRenderPassId = id; for (const m of l) if (m.isEnabled() && m.isVisible && m.subMeshes?.length && !m.isReady(true)) ok = false; } } finally { e.currentRenderPassId = avant; } return ok;
    };
    let suspendu = false, calmes = 0, derniere = 0, images: number[] | null = null;
    s.render = function (...a: Parameters<Scene['render']>) {
      if (suspendu) { calmes = complet() && j.nuanceurs.retard === 0 ? calmes + 1 : 0; return; }
      const t = performance.now(); if (images && derniere) images.push(t - derniere); derniere = t; rendu.apply(s, a);
      if (!note) return; const p = performance.now(); e.restoreDefaultFramebuffer(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, point); note(t, p); // relire un point oblige la carte à finir l'image
    };
    const J: number[] = [], N: number[] = [], cadence = async (h: number, vers: number[]) => { const etape = h === JOUR ? 'Vue de jour' : 'Vue de nuit'; poser(h); W.first = true; await phase(REPOS, etape); images = []; derniere = 0; await phase(CADENCE, etape); vers.push(...images); images = null; };
    /** Durée médiane d'une image, sa part de préparation, et la moyenne, seule à voir les rétroviseurs, redessinés une fois de temps en temps. */
    const prise = async (h: number, etape: string) => { const ms: number[] = [], proc: number[] = []; poser(h); await phase(REPOS, etape); note = (t, p) => { ms.push(performance.now() - t); proc.push(p - t); }; await phase(PRISE, etape); note = null; if (ms.length < 3) throw new Error('Trop peu d’images pour mesurer.'); const haut = milieu(ms, 0.97); return { ms: milieu(ms), proc: milieu(proc), moy: moyenne(ms.filter((v) => v <= haut)) }; };
    type Prise = Awaited<ReturnType<typeof prise>>;
    // la première coupure du ciel ou de la finition refait des programmes graphiques pendant plusieurs secondes : on les prépare tous d'abord, image figée, sinon cette fabrication serait comptée comme un coût
    // une matière se dit prête tant que son ancien programme peut servir, avec des lampes qui ne sont plus les siennes : seul le compte des programmes en attente est sûr
    const pret = async () => { suspendu = true; calmes = 0; const t0 = performance.now(); do await attendre(40); while (calmes < 3 && performance.now() - t0 < ATTENTE); suspendu = false; return calmes >= 3; };
    if (!roule) {
      const t0 = performance.now(), bons: Cas[] = []; j.nuanceurs.actif = false; // image figée : les programmes se font par paquets, comme derrière l'écran de chargement
      for (const c of cas) { if (!c.pose) { bons.push(c); continue; } if (performance.now() - t0 > PREPARATION) continue; avance(0, 'Préparation'); remettre = c.pose(); const ok = await pret(); remettre(); remettre = null; await pret(); if (ok) bons.push(c); } // une coupure trop longue à préparer n'est pas mesurée
      cas.splice(0, cas.length, ...bons); j.nuanceurs.actif = actif;
    }
    const debut = await prise(JOUR, 'Vue de jour, départ');
    for (const h of [JOUR, NUIT, JOUR, NUIT]) await cadence(h, h === JOUR ? J : N);
    if (J.length < 3 || N.length < 3) throw new Error('Trop peu d’images pour mesurer.');
    const nuits: Prise[] = [], jours: Prise[] = [], ecarts = cas.map((): number[] => []);
    for (let k = 0; k < PASSES; k++) {
      let avant = await prise(NUIT, 'Détail de nuit'); nuits.push(avant);
      for (let n = 0; n < cas.length; n++) {
        const i = k % 2 ? cas.length - 1 - n : n, c = cas[i]!; apres = c.apres ?? null; remettre = (c.pose ?? c.fige)?.() ?? null; if (c.pose) await pret();
        const m = await prise(c.jour ? JOUR : NUIT, c.jour ? 'Détail de jour' : `Nuit, sans : ${c.nom.toLowerCase()}`); apres = null; remettre?.(); remettre = null; if (c.pose) await pret(); W.first = true; if (c.jour) jours.push(m);
        const suite = await prise(NUIT, 'Détail de nuit'), cle = c.nom === 'Rétroviseurs' ? 'moy' : 'ms'; ecarts[i]!.push((avant[cle] + suite[cle]) / 2 - m[cle]); nuits.push(suite); avant = suite; // encadrée par deux nuits : un ralentissement de la machine en cours de route ne passe pas pour un coût
      }
    }
    const fin = await prise(JOUR, 'Vue de jour, retour');
    const info = gl.getExtension('WEBGL_debug_renderer_info'), vue = (l: Prise[]) => ({ ms: milieu(l.map((p) => p.ms)), proc: milieu(l.map((p) => p.proc)) }); avance(1, 'Terminé');
    return compteRendu({ version: /([^/]+)\.js/.exec(document.querySelector<HTMLScriptElement>('script[type=module][src]')?.src ?? '')?.[1] ?? 'inconnue', roule, carte: String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)), niveau: NIVEAU[j.quality], largeur: e.getRenderWidth(), hauteur: e.getRenderHeight(), jour: vue(jours), nuit: vue(nuits), nuitJour: cas.flatMap((c, i) => c.jour ? ecarts[i]! : []), sans: cas.flatMap((c, i) => c.jour ? [] : [{ nom: c.nom, ecarts: ecarts[i]! }]), debut: debut.ms, fin: fin.ms, nuits: nuits.map((p) => p.ms), cadence: { jour: ips(J), nuit: ips(N) } });
  } finally {
    enCours = false; note = apres = null; j.nuanceurs.actif = actif;
    // on rend les fonctions d'origine : celles du prototype redeviennent visibles quand la nôtre s'en va
    const rendre = (o: object, n: string, f: unknown, a: boolean) => { if (a) (o as Record<string, unknown>)[n] = f; else delete (o as Record<string, unknown>)[n]; };
    rendre(W, 'update', maj, propre.W); rendre(A, 'update', majA, propre.A); rendre(s, 'render', rendu, propre.s); rendre(j.auto, 'frame', cadre, propre.q); W.first = true;
    try { (remettre as (() => void) | null)?.(); } finally { e.setHardwareScalingLevel(echelle); }
  }
}
