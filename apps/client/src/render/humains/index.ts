/**
 * Humains réalistes de ROADER. Voir README.md.
 *   const humains = await creerHumains(scene, { qualite: 'haut' });
 *   const lou = await humains.creer(donnees);          // DonneesHumain
 *   lou.placer(x, y, z, cap); lou.etat.vitesse = 1.4;  // puis, à chaque image :
 *   humains.animer(dt, camera);
 */
import { changerIndices } from '../indices.ts';
import type { Camera } from '@babylonjs/core/Cameras/camera';
import { coiffer } from './coiffe.ts';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo';
import type { Material } from '@babylonjs/core/Materials/material';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import type { ProceduralTexture } from '@babylonjs/core/Materials/Textures/Procedurals/proceduralTexture';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import { Animateur, Clips, type Coup, type EtatHumain, etatNeutre } from './anim.ts';
import { Chaine } from './chaine.ts';
import { Corps, normales } from './corps.ts';
import { Envois } from './envoi.ts';
import { type DonneesHumain, type EmplacementHumain, type PieceHumain, validerHumain } from './donnees.ts';
import { Piece } from './habit.ts';
import { borne, doux, hex, lin, type Q, rotQ, type V } from './math.ts';
import { matiereCornee, matiereOeil, matierePoil, matiereSimple, matiereTissu, matiereVerre, Textures } from './matieres.ts';
import { lingeDe, sansBretelles, Peaux, PluginPeau, tonPeau } from './peau.ts';
import { Poupee } from './poupee.ts';
import { Squelette } from './squelette.ts';

export type { EtatHumain, Geste, Volant } from './anim.ts';
/** Visage d'un geste à deux : on se sourit, les sourcils vivent. */
const visageDuo = (n: string, t: number): Record<string, number> => { const s = 0.5 + 0.1 * Math.sin(t * 1.7 + (n.endsWith('_b') ? 2 : 0)); return { mouthSmileLeft: s, mouthSmileRight: s * 0.94, cheekSquintLeft: s * 0.75, cheekSquintRight: s * 0.7, eyeSquintLeft: s * 0.35, eyeSquintRight: s * 0.35, browInnerUp: 0.15 }; };
export * from './donnees.ts';
export type QualiteHumain = 'mobile' | 'bas' | 'moyen' | 'haut';
export interface OptionsHumains { url?: string; qualite?: QualiteHumain }
export interface OptionsHumain { /** Personnage du joueur local : la tête passe sur `calqueTete`, que l'œil ne voit pas mais que les rétroviseurs voient. */ premierePersonne?: boolean; calqueTete?: number; /** Texture de peau en 2048 (vestiaire, gros plan). */ detail?: boolean; nom?: string }

type Mat = Material;
interface Partie { mesh: Mesh; piece: Piece | null; pos: Float32Array; carte: Uint16Array; topo: Uint16Array; n: Float32Array; visage: boolean; cote: 0 | 1 | 2; dessus: Piece[]; mat: Mat; tete: boolean; couche: number; /** par sommet : mèche entièrement sous le couvre-chef, qu'on ne dessine pas */ cachee?: Uint8Array; /** emplacement, forme et matière : une partie inchangée est gardée telle quelle */ slot?: string; cle?: string; cleMat?: string }
/** Sans les mèches entièrement couvertes : au-dessus du bord, un couvre-chef est fermé. */
const visibles = (t: Uint16Array, p: Partie) => trierTri(t, (a, b, d) => !(p.cachee![p.carte[a]!] && p.cachee![p.carte[b]!] && p.cachee![p.carte[d]!]));
const CHEMIN = '/models/humains';
interface CatPoil { cheveux: Record<string, { nom: string; rase: number; ligne?: number; simple?: boolean; tex?: string }>; pilosites: Record<string, { nom: string; tex?: string }> }

export class Humains {
  readonly liste = new Set<Humain>(); readonly envois: Envois; readonly tx: Textures; readonly peaux: Peaux; private pieces = new Map<string, Promise<Piece>>(); qualite: QualiteHumain; /** distance du maillage fondu, en qualité haute */ seuil = 15;
  readonly loin: PBRMaterial; readonly cornee: PBRMaterial; private temps = 0; private tri = 0;
  private constructor(readonly scene: Scene, readonly url: string, q: QualiteHumain, readonly corps: Corps, readonly clips: Clips, readonly poils: CatPoil) {
    this.qualite = q; this.envois = new Envois(scene); const fin = q === 'mobile' || q === 'bas' ? 512 : 1024; this.tx = new Textures(this.envois, url, fin); this.peaux = new Peaux(scene, this.envois, url, { fond: fin, relief: q === 'haut' ? 2048 : fin }); this.loin = new PBRMaterial('humain_loin', scene); this.loin.metallic = 0; this.loin.roughness = 0.82; this.loin.backFaceCulling = false; this.loin.twoSidedLighting = true; this.cornee = matiereCornee(scene);
  }
  static async charger(scene: Scene, o: OptionsHumains = {}) {
    const url = o.url ?? CHEMIN, js = async (f: string) => { const r = await fetch(`${url}/${f}`); if (!r.ok) throw new Error(`Humains : ${f} introuvable`); return r.json(); };
    const [c, a, m, p] = await Promise.all([Corps.charger(`${url}/corps.bin`), Clips.charger(`${url}/anims.bin`), js('peau/marques.json'), js('cheveux/catalogue.json')]); const h = new Humains(scene, url, o.qualite ?? 'haut', c, a, p); h.peaux.defs = m; return h;
  }
  piece(id: string, dossier = 'habits') { const k = `${dossier}/${id}`; let p = this.pieces.get(k); if (!p) { p = Piece.charger(`${this.url}/${k}.bin`); this.pieces.set(k, p); p.catch(() => this.pieces.delete(k)); } return p; }
  /** Crée un personnage prêt à être affiché. Les données sont validées : aucune valeur du réseau ne peut casser le rendu. */
  async creer(d: DonneesHumain, o: OptionsHumain = {}) { const h = new Humain(this, o); this.liste.add(h); await h.modifier(d); return h; }
  /** À appeler une fois par image. */
  animer(dt: number, camera?: Camera | null) { this.temps += dt; const c = (camera ?? this.scene.activeCamera)?.globalPosition; 
    // en groupe, seuls les plus proches gardent le détail complet : le coût d'une foule reste borné
    if (c && (this.tri -= dt) < 0) { this.tri = 0.4; const m = this.qualite === 'mobile' ? 0.4 : this.qualite === 'bas' ? 0.6 : 1, l = [...this.liste].map((h) => [Vector3.DistanceSquared(c, h.racine.absolutePosition), h] as const).sort((a, b) => a[0] - b[0]); l.forEach(([, h], i) => { h.plancher = i < 6 * m ? 0 : i < 14 * m ? 1 : 2; }); }
    for (const h of this.liste) h.animer(dt, c ?? null);
  }
  dispose() { for (const h of [...this.liste]) h.dispose(); this.envois.dispose(); this.tx.dispose(); this.peaux.dispose(); this.loin.dispose(); this.cornee.dispose(); this.pieces.clear(); }
}
export const creerHumains = (scene: Scene, o?: OptionsHumains) => Humains.charger(scene, o);

/** Description partielle ; `null` retire une pièce de la tenue. */
export type Changement<T> = { [K in keyof T]?: T[K] extends readonly unknown[] | string | number | undefined ? T[K] | null : Changement<NonNullable<T[K]>> | null };
function fusionner(a: unknown, b: unknown): unknown { if (!b || typeof b !== 'object' || Array.isArray(b)) return b; const r: Record<string, unknown> = { ...(a && typeof a === 'object' ? (a as object) : {}) }; for (const [k, v] of Object.entries(b)) { if (v === null) delete r[k]; else if (v !== undefined) r[k] = fusionner(r[k], v); } return r; }

export class Humain {
  readonly racine: TransformNode; readonly sq: Squelette; readonly etat: EtatHumain = etatNeutre(); donnees!: DonneesHumain; readonly anim: Animateur;
  /** Appelé quand les maillages changent (ombres : voir `ombres`, sélection). */ surMaillages: ((l: Mesh[]) => void) | null = null;
  private parties: Partie[] = []; private B: Float32Array = new Float32Array(0); private Bv: Float32Array = new Float32Array(0); private N: Float32Array = new Float32Array(0); private loin: Mesh | null = null; private lod = -1; private peau: ProceduralTexture | null = null; private jeton = 0; private chaine: Chaine | null = null; private poupee: Poupee | null = null; private plat = 0; private platBut = 0;
  private expr = new Map<string, number>(); private exprDite = ''; private cligne = 1 + Math.random() * 4; private humeurs: Record<string, number> = {}; private forcees: Record<string, number> = {}; private repos = 0; private fini = false; echelle = 0.1; /** niveau de détail minimal imposé par le groupe */ plancher: 0 | 1 | 2 = 0; private semelle = 0; private semelleRef = 0;
  constructor(readonly usine: Humains, readonly options: OptionsHumain) { this.racine = new TransformNode(options.nom ?? 'humain', usine.scene); this.racine.rotationQuaternion = null; this.sq = new Squelette('humain', usine.scene, usine.corps.os); this.anim = new Animateur(this.sq, usine.clips); }
  get maillages(): Mesh[] { return [...this.parties.map((p) => p.mesh), ...(this.tete ? [this.tete] : []), ...(this.loin ? [this.loin] : [])]; }
  /** Ce qui porte ombre : le maillage fondu, à toute distance. Un appel par cascade au lieu d'un par pièce. */ get ombres(): Mesh[] { return this.loin ? [this.loin] : []; }
  /** La peau de la tête, séparée du corps à la première personne. */ private tete: Mesh | null = null; private dehors = false; private bouche = false; private gros = -1; /** taille relative : le corps du joueur local se met à la hauteur de l'œil du jeu */ taille = 1; /** lumière ambiante reçue, moindre dans un habitacle */ ambiance = 1;
  /** Assis bien droit : du siège au sommet du crâne ; ce que le couvre-chef ajoute au-dessus. */ hauteurAssise = 0.86; hautChapeau = 0;
  /** Yeux au-dessus du sol, debout, quelle que soit la pose en cours. */ get yeuxDebout() { return this.hautSommet - this.anim.crane + this.semelle; }
  get hauteurYeux() { return this.sq.pos[this.sq.idx['eye.L']! * 3 + 1]! + this.semelle; }
  /** Position monde des yeux, pour la caméra à la première personne. */
  yeux(): Vector3 { const s = this.sq, a = s.p(s.idx['eye.L']!), b = s.p(s.idx['eye.R']!); return Vector3.TransformCoordinates(new Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + this.semelle, (a[2] + b[2]) / 2), this.racine.computeWorldMatrix(true)); }
  /** Milieu des yeux dans le repère du personnage, pose en cours. */ yeuxLocaux(): V { const s = this.sq, a = s.p(s.idx['eye.L']!), b = s.p(s.idx['eye.R']!); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + (this.etat.assis ? 0 : this.semelle * this.anim.debout), (a[2] + b[2]) / 2]; }
  placer(x: number, y: number, z: number, cap = 0) { this.racine.position.set(x, y, z); this.racine.rotation.y = cap; }

  /** Change l'apparence à chaud. Rapide si seules les couleurs ou une pièce changent ; les textures absentes se chargent en arrière-plan. */
  modifier(brut: DonneesHumain): Promise<void> { this.voulu = validerHumain(brut); return (this.chantier ??= this.enchainer().finally(() => { this.chantier = null; })); }
  /** Change une partie de la description : `changer({ cheveux: { c: '#a03020' }, tenue: { chapeau: null } })`. `null` retire une pièce. */
  changer(q: Changement<DonneesHumain>): Promise<void> { return this.modifier(fusionner(this.voulu ?? this.donnees, q) as DonneesHumain); }
  private voulu: DonneesHumain | null = null; private chantier: Promise<void> | null = null; private clePeau = ''; private matPeau: { m: PBRMaterial; pl: PluginPeau } | null = null; /** durée du dernier changement, ms de calcul */ cout = 0;
  /** Les demandes rapprochées (curseur que l'on glisse) se remplacent : seule la dernière compte. */
  private async enchainer() { while (this.voulu && !this.fini) { const d = this.voulu; this.voulu = null; if (this.donnees && JSON.stringify(d) === JSON.stringify(this.donnees)) continue; await this.batir(d); } }
  private async batir(d: DonneesHumain) {
    const u = this.usine, j = ++this.jeton, t = d.tenue, val = <T>(p: Promise<T>) => p.catch((e: unknown) => { console.warn('Humains : pièce ignorée', e); return null; });
    const paire = !!t.chaussureG && JSON.stringify(t.chaussureG) === JSON.stringify(t.chaussureD), porte = (Object.entries(t) as [EmplacementHumain, PieceHumain][]).filter(([e]) => !(paire && e === 'chaussureD')), ch = u.poils.cheveux[d.cheveux.id], ba = u.poils.pilosites[d.pilosite.id];
    const [oeil, cornee, langue, dents, cils, sg, sd, cheveux, barbe, ...habits] = await Promise.all([val(u.piece('yeux')), val(u.piece('cornee')), val(u.piece('langue')), val(u.piece(`dents${d.dents}`)), val(u.piece(`cils${d.cils}`)), val(u.piece(`sourcils${d.sourcils.g.f}`)), val(u.piece(`sourcils${d.sourcils.d.f}`)),
      d.cheveux.id !== 'chauve' && ch ? val(u.piece(d.cheveux.id, 'cheveux')) : null, d.pilosite.id !== 'aucune' && ba ? val(u.piece(d.pilosite.id, 'cheveux')) : null, ...porte.map(([, p]) => val(u.piece(p.id)))]);
    if (j !== this.jeton || this.fini) return; const t0 = performance.now(), premier = !this.parties.length, F = JSON.stringify([d.taille, d.traits, d.age, d.muscle, d.poids, d.morpho, d.r]);
    // curseur de forme : mêmes pièces, mêmes matières ; seuls les sommets sont réécrits, sur place
    const reste = (x: DonneesHumain) => JSON.stringify({ ...x, taille: 0, traits: 0, age: 0, muscle: 0, poids: 0, morpho: 0, r: 0 }), souple1 = !premier && reste(d) === reste(this.donnees);
    // l'ancien personnage reste affiché et animé jusqu'à l'échange : son état est mis de côté
    const etat = () => ({ donnees: this.donnees, B: this.B, Bv: this.Bv, N: this.N, echelle: this.echelle, caches: this.caches, rentre: this.rentre, semelle: this.semelle, semelleRef: this.semelleRef, repos: this.sq.repos, bout: this.sq.bout, ecart: this.anim.ecartBras, demarche: this.anim.demarche }), rendre = (e: ReturnType<typeof etat>) => { this.donnees = e.donnees; this.B = e.B; this.Bv = e.Bv; this.N = e.N; this.echelle = e.echelle; this.caches = e.caches; this.rentre = e.rentre; this.semelle = e.semelle; this.semelleRef = e.semelleRef; this.sq.forme(e.repos, e.bout); this.anim.forme(); this.anim.ecartBras = e.ecart; this.anim.demarche = e.demarche; }, avant = premier ? null : etat();
    const garde = (slot: string, cle: string, cleMat: string, mat: () => Mat, geo: (m: Mat) => Partie) => { const v = this.parties.find((x) => x.slot === slot); if (v && v.cle === cle && v.cleMat === cleMat) { neuves.push(v); return v; } if (souple1 && v) { this.refaire = v; try { geo(v.mat); } finally { this.refaire = null; } v.cle = cle; neuves.push(v); return v; } const n = geo(v && v.cleMat === cleMat ? v.mat : mat()); n.slot = slot; n.cle = cle; n.cleMat = cleMat; neuves.push(n); return n; };
    // rend la main pour de bon entre deux morceaux : d'une traite, un habit essayé figeait l'image
    let main = performance.now(); const pause = async (n: number) => { if (souple1) return; const tour = async () => { if (n) await u.envois.place(n); if (performance.now() - main > 12) await new Promise((k) => setTimeout(k, 0)); main = performance.now(); }; if (!n && performance.now() - main < 12) return; if (!avant) { await tour(); return; } const e = etat(); rendre(avant); await tour(); rendre(e); };
    await pause(1); if (this.fini) return; this.donnees = d; const c = u.corps, f = c.former(d); this.B = f.pos; this.Bv = Float32Array.from(f.pos); this.echelle = f.echelle; this.N = c.normales(this.B); this.sq.forme(c.articulations(this.B), c.articulations(this.B, 'q')); this.anim.forme();
    this.anim.ecartBras = borne((d.poids - 0.5) * 0.28 + Math.max(0, d.r.ventre ?? 0) * 0.1 + Math.max(0, d.muscle - 0.6) * 0.2, 0, 0.3) + (t.veste ? 0.05 : 0); this.anim.demarche = d.demarche;
    // épaisseur du dos derrière la colonne : les mains d'une accolade s'y posent, quelle que soit la carrure
    for (const [i, os] of [[0, 'spine01'], [1, 'spine03']] as const) { const r = this.sq.r(this.sq.idx[os]!); let z = r[2]; for (let k = 0; k < c.nCorps; k++) if (Math.abs(this.B[k * 3]!) < 0.07 && Math.abs(this.B[k * 3 + 1]! - r[1]) < 0.05) z = Math.min(z, this.B[k * 3 + 2]!); this.anim.dosE[i] = r[2] - z + (t.veste ? 0.022 : 0.006); /* demi-largeur du tronc, bras exclus d'après les poids de la peau */ let l = 0.12; for (let v = 0; v < c.nCorps; v++) { if (Math.abs(this.B[v * 3 + 1]! - r[1]) > 0.03 || Math.abs(this.B[v * 3]!) <= l) continue; let bras = 0; for (let q = 0; q < 4; q++) if (/arm|clav|shoulder|wrist|finger|metac/.test(c.os[c.jo[v * 4 + q]!]!.n)) bras += c.jw[v * 4 + q]!; if (bras < 60) l = Math.abs(this.B[v * 3]!); } this.anim.flancE[i] = l + (t.veste ? 0.022 : 0.006); }
    // ---- habits, du plus proche de la peau au plus extérieur
    const haute = (h: Piece) => ['bottes_fourrees', 'bottes_cavalier', 'bottes_caoutchouc'].includes(h.m.id); // large fourrure : c'est le pantalon qui rentre dans la botte
    const tige = (h: Piece) => haute(h) && h.m.id !== 'bottes_fourrees'; // cuir ou caoutchouc raide : il serre le pantalon au lieu de gonfler avec lui
    const rang = (h: Piece) => haute(h) ? h.m.couche + 0.5 : h.m.couche - (h.m.cat === 'chaussures' && h.m.couche < 5 ? 0.5 : 0); // le pantalon tombe sur la botte
    const vus = porte.map(([e, p], i) => ({ e, p, h: habits[i] as Piece | null })).filter((x): x is { e: EmplacementHumain; p: PieceHumain; h: Piece } => !!x.h).sort((a, b) => rang(a.h) - rang(b.h)), ep = new Float32Array(c.nCorps), neuves: Partie[] = [], sc = u.scene;
    const chapeau = vus.find((x) => x.e === 'chapeau')?.h ?? null, vetements = vus.filter((x) => !['lunettes', 'chapeau', 'montre', 'sac'].includes(x.e)), px = this.options.premierePersonne;
    { let y = 0; for (let i = 1; i < c.nCorps * 3; i += 3) y = Math.max(y, this.B[i]!); const q = this.sq, o = q.idx['eye.L']! * 3 + 1; this.anim.crane = y - q.repos[o]!; this.hauteurAssise = y - q.repos[1]! + 0.095 * (q.repos[1]! / 0.95); this.hautSommet = y; }
    this.semelleRef = 0; const jeter = () => { for (const p of neuves) if (!this.parties.includes(p)) p.mesh.dispose(false, false); };
    const souliers = vus.filter((x) => x.h.m.cat === 'chaussures'), fermees = souliers.length > 0 && (paire || souliers.length > 1) && souliers.every((x) => !['tongs', 'palmes'].includes(x.h.m.id)); // la chaussette ne traverse jamais une chaussure fermée
    for (const x of vus) {
      await pause(x.h.carte.length * 40); if (this.fini) return jeter(); const m = x.h.m, cote: 0 | 1 | 2 = paire ? 0 : x.e === 'chaussureG' ? 1 : x.e === 'chaussureD' ? 2 : 0, souple = vetements.includes(x), pos = x.h.ajuster(c, this.B, this.N, souple && (m.cat !== 'chaussures' || (/^bott(es|ines_)/.test(m.id) && !tige(x.h))) ? ep : null, m.couche >= 4 ? 0.0055 : m.cat === 'haut' || m.cat === 'bas' ? 0.004 : m.cat === 'chaussettes' ? 0.0008 : haute(x.h) ? 0.011 : 0.0022, vus.slice(vus.indexOf(x) + 1).map((y) => y.h).filter((h) => h.m.cat !== 'gants'));
      // pantalon rentré : l'étoffe se resserre sur le mollet en arrivant à la tige, sinon elle déborde autour de la botte
      if (m.cat === 'bas' || m.cat === 'combinaison') for (const b of vus) if (tige(b.h) && (b.e === 'chaussureG' || b.e === 'chaussureD')) {
        const t = b.h.ajuster(c, this.B, this.N, null, 0), g = paire ? 0 : b.e === 'chaussureG' ? -1 : 1; let haut = 0; for (let i = 1; i < t.length; i += 3) haut = Math.max(haut, t[i]!);
        for (let i = 0; i < x.h.pv.length; i++) { const j = i * 3; if (g && pos[j]! * g < 0) continue; const k = 1 - doux(haut + 0.012, haut + 0.15, pos[j + 1]!); if (k <= 0) continue; const v = x.h.pv[i]! * 3; for (const n of [0, 2]) pos[j + n]! += (this.B[v + n]! + this.N[v + n]! * 0.0015 - pos[j + n]!) * k; }
        if (paire) break;
      }
      if (m.cat === 'chaussettes' && fermees) this.coller(x.h, pos); await pause(0); if (this.fini) return jeter();
      if (x.e === 'chapeau') { let y = 0; for (let i = 1; i < pos.length; i += 3) y = Math.max(y, pos[i]!); this.hautChapeau = Math.max(0, y - this.hautSommet); }
      if (x.e === 'chaussureG' || x.e === 'chaussureD') { if (m.id !== 'palmes') asseoir(pos); let b = 0; for (let i = 1; i < pos.length; i += 3) b = Math.min(b, pos[i]!); this.semelleRef = Math.max(this.semelleRef, -b); }
      const dessus = souple ? vetements.filter((y) => ((y.h.m.couche > m.couche && !(haute(x.h) && y.h.m.cat === 'combinaison')) || ((m.cat === 'bas' || m.cat === 'combinaison') && haute(y.h)) || (m.cat === 'chaussures' && !haute(x.h) && y.h.m.cat === 'bas')) && y.e !== 'gants' && (y.h.m.cat !== 'chaussures' || y.h.m.id.startsWith('bottes') || (m.cat === 'chaussettes' && fermees))).map((y) => y.h) : [], mat = () => m.verre ? matiereVerre(sc) : m.dom || m.alpha !== undefined ? matiereTissu(sc, u.tx, m, x.p) : matiereSimple(sc, m.id, null, m.rug, x.p.c ? lin(hex(x.p.c)) : [0.5, 0.5, 0.5]);
      const sous = souple ? vetements.slice(0, vetements.indexOf(x)).map((y) => y.p.id).join() : ''; garde(x.e, `${F}|${m.id}|${cote}|${sous}|${dessus.map((y) => y.m.id).join()}`, JSON.stringify(x.p), mat, (k) => this.partie(x.h, pos, k, cote, dessus, false, ['chapeau', 'lunettes'].includes(x.e)));
    }
    this.semelle = this.semelleRef; await pause(0); if (this.fini) return jeter();
    // partie vitrée du couvre-chef (casque-aquarium)
    if (chapeau?.m.double) { const v = await val(u.piece(`${chapeau.m.id}_verre`)); if (this.fini) return; if (v) garde('verre', `${F}|${v.m.id}`, 'verre', () => matiereVerre(sc, [0.55, 0.8, 0.85], 0.16), (k) => { const q = this.partie(v, v.ajuster(c, this.B, this.N, null, 0), k, 0, [], false, true); q.mesh.alphaIndex = 20; return q; }); }
    // ---- corps : la peau couverte est retirée
    const fait = !this.matPeau, mp = this.matPeau?.m ?? new PBRMaterial('peau', sc); mp.metallic = 0; mp.roughness = 0.5; mp.maxSimultaneousLights = 4; mp.enableSpecularAntiAliasing = true; mp.indexOfRefraction = 1.42; const pl = this.matPeau?.pl ?? new PluginPeau(mp, u.peaux.fixe); if (fait) this.matPeau = { m: mp, pl }; pl.fonce = borne((d.peau.teint - 0.6) / 0.3); pl.age = borne(d.peau.rides * 0.8 + d.age * 0.2); pl.diffusion = u.qualite === 'mobile' ? 0 : 1; pl.relief = 0.7 + d.peau.relief * 0.6;
    const taille = u.qualite === 'mobile' ? 512 : this.options.detail ? 2048 : u.qualite === 'bas' ? 512 : 1024; const rase = ch?.rase ?? (d.cheveux.id === 'chauve' ? 0.18 : 0), cp = JSON.stringify([taille, rase, d.traits, d.age, d.peau, d.maquillage, d.marques, d.pilosite.id, d.pilosite.ombre, d.pilosite.c, d.cheveux.c, d.cheveux.gris, lingeDe(d), sansBretelles(d), /^dreads/.test(d.cheveux.id)]); if (cp !== this.clePeau) { this.clePeau = cp; this.peau = u.peaux.composer(d, taille, rase, this.peau); mp.albedoTexture = this.peau; }
    await pause(c.carte.length * 40); if (this.fini) return jeter(); if (!souple1) this.masquer(vetements.map((x) => ({ h: x.h, cote: x.e === 'chaussureG' ? (paire ? 3 : 1) : x.e === 'chaussureD' ? 2 : 0 }))); await pause(0); if (this.fini) return jeter(); garde('corps', `${F}|${vetements.map((x) => x.h.m.id).join()}`, 'peau', () => mp, (k) => this.partieCorps(k)); await pause(0); if (this.fini) return jeter();
    // ---- visage
    const visage = (slot: string, cm: string, p: Piece | null, m: () => Mat, exp = true) => (p ? garde(slot, `${F}|${p.m.id}`, `${p.m.id}|${cm}`, m, (k) => this.partie(p, p.ajuster(c, this.B, this.N, null, 0), k, 0, [], exp, true)) : null);
    visage('oeil', d.yeux.g + d.yeux.d, oeil, () => matiereOeil(sc, u.tx, d.yeux.g, d.yeux.d), false); visage('cornee', '', cornee, () => u.cornee, false); visage('langue', '', langue, () => matiereSimple(sc, 'langue', u.tx.prendre('habits/langue_c.webp'), 0.4));
    visage('dents', String(d.dentsTeinte), dents, () => { const q = 1 - d.dentsTeinte; const m = matiereSimple(sc, 'dents', u.tx.prendre(`habits/dents${d.dents}_c.webp`), 0.25); m.albedoColor.set(1.15, 1.0 + q * 0.13, 0.78 + q * 0.33); return m; });
    // cils : de la couleur du poil, en plus sombre, et clairsemés sur un visage masculin ; noirs et pleins, ils maquillaient tout le monde
    const cil = '#' + [1, 3, 5].map((i) => Math.round(parseInt(d.sourcils.c.slice(i, i + 2), 16) * 0.42 + 8).toString(16).padStart(2, '0')).join(''), fin = Math.round((0.5 + 0.3 * d.traits) * 20) / 20; visage('cils', cil + fin, cils, () => matierePoil(sc, u.tx.prendre(`habits/cils${d.cils}_c.webp`), cil, 0, { simple: true, coupe: fin, brillance: 0.05 }));
    const so = (p: Piece | null, q: { f: number; h: number; a: number }, k: 0 | 1 | 2) => { const r = visage('sourcil' + k, d.sourcils.c + d.cheveux.gris, p, () => matierePoil(sc, u.tx.prendre(`habits/sourcils${q.f}_c.webp`), d.sourcils.c, d.cheveux.gris * 0.7, { simple: true, coupe: 0.62, brillance: 0.25, pointe: 2.2 })); if (r) { r.cote = k; } }; if (d.sourcils.g.f === d.sourcils.d.f) so(sg, d.sourcils.g, 0); else { so(sg, d.sourcils.g, 1); so(sd, d.sourcils.d, 2); }
    await pause(((cheveux as Piece | null)?.carte.length ?? 0) * 40 + ((barbe as Piece | null)?.carte.length ?? 0) * 40); if (this.fini) return jeter();
    const longs = (p: Piece) => /long|carre|dreads|queue|tresses|catogan|ondule/.test(p.m.id), poil = (p: Piece | null, fichier: string, coul: string, gris: number) => { if (!p) return; garde(p.m.cat, `${F}|${p.m.id}|${p.m.cat === 'cheveux' ? (chapeau?.m.id ?? '') + (longs(p) ? '|' + vetements.map((x) => x.h.m.id).join() : '') : ''}`, `${fichier}|${coul}|${gris}|${p.m.id}`, () => matierePoil(sc, u.tx.prendre(`cheveux/${fichier}.webp`), coul, gris, {}), (k) => { const o = p.ajuster(c, this.B, this.N, null, 0); if (p.m.cat === 'cheveux' && longs(p)) p.couler(o, this.B, this.N, ep, 0.011); const q = this.partie(p, o, k, 0, [], p.m.cat === 'pilosite', true); const coiffe = p.m.cat === 'cheveux' && neuves.find((x) => x.slot === 'chapeau'); if (coiffe) this.aplatir(q, coiffe); this.gonfler(q); return q; }); };
    await pause(0); if (this.fini) return jeter();
    poil(cheveux as Piece | null, ch?.tex ?? 'meches', d.cheveux.c, d.cheveux.gris); await pause(0); if (this.fini) return jeter(); poil(barbe as Piece | null, ba?.tex ?? 'meches', d.pilosite.c, d.cheveux.gris * 0.9);
    // ---- échange : les anciennes parties ne partent qu'une fois les nouvelles prêtes
    this.cout = performance.now() - t0;
    if (souple1) { this.loinVieux = 0.3; if (this.lod === 2) this.lod = -1; if (this.chaine && chapeau) { this.chaine.dispose(); this.chaine = new Chaine(this.sq, chapeau.m, this.B, c); } this.exprDite = ''; return; }
    for (const p of neuves) if (!this.parties.includes(p)) { await pause(0); if (this.fini) return jeter(); this.tailler(p, u.qualite === 'mobile' ? 1 : 0); } // sans triangles, un maillage se dirait toujours prêt
    { const apres = etat(), pretes = () => { let ok = true; for (const p of neuves) if (!p.mesh.isReady(true)) ok = false; return ok; };
      if (!pretes()) { if (avant) rendre(avant); for (const fin = performance.now() + 6000; performance.now() < fin && !this.fini && !pretes(); ) await new Promise((k) => setTimeout(k, 25)); if (this.fini) return jeter(); if (avant) rendre(apres); } }
    const vieux = this.parties, vt = this.tete; this.parties = neuves; this.tete = null; this.loinVieux = premier ? -1 : 0.1; this.lod = -1; this.chaine?.dispose(); this.chaine = chapeau?.m.chaine ? new Chaine(this.sq, chapeau.m, this.B, c) : null; this.humeur(); this.exprDite = ''; this.separer(); this.niveau(0);
    const ml = new Set(neuves.map((p) => p.mesh)), mt = new Set<Mat>(neuves.map((p) => p.mat)); for (const p of vieux) { if (!ml.has(p.mesh)) p.mesh.dispose(false, false); if (p.mat !== u.cornee && !mt.has(p.mat)) p.mat.dispose(false, false); } vt?.dispose(false, false); this.surMaillages?.(this.maillages);
  }
  private partie(p: Piece, pos: Float32Array, mat: Mat, cote: 0 | 1 | 2, dessus: Piece[], visage: boolean, tete: boolean): Partie {
    const topo = p.tri[0]!.map((i) => p.carte[i]!), n = normales(pos, topo, new Float32Array(pos.length)); return this.maillage(p, pos, p.carte, topo, n, p.uv, p.jo, p.jw, mat, cote, dessus, visage, tete);
  }
  /** Sous l'étoffe, la peau encore dessinée se creuse un peu : ses facettes perçaient le t-shirt près du col. 1 : contre l'ourlet, 2 : plus loin dessous. */
  private rentre: Uint8Array = new Uint8Array(0);
  private creuser(B: Float32Array) { const r = this.rentre, N = this.N, o = Float32Array.from(B); for (let v = 0; v < r.length; v++) { const k = r[v]!; if (k) { const torse = Math.abs(B[v * 3]!) < 0.24 && B[v * 3 + 1]! > 1, d = k > 1 ? (torse ? 0.012 : 0.006) : torse ? 0.003 : 0.0015; /* un bras qui bouge fait saillir l'épaule : la peau du torse se tient plus loin de l'étoffe */ for (let a = v * 3; a < v * 3 + 3; a++) o[a] = o[a]! - N[a]! * d; } } return o; }
  private partieCorps(mat: Mat): Partie {
    const c = this.usine.corps, q = this.maillage(null, this.creuser(this.B), c.carte, c.triB, this.N, c.uv, c.jo, c.jw, mat, 0, [], true, false);
    // sous l'étoffe il fait sombre : par l'encolure, la peau se voyait éclairée comme dehors
    const o = new Float32Array(c.carte.length * 4); for (let i = 0; i < c.carte.length; i++) { const k = this.rentre[c.carte[i]!] ?? 0, v = k > 1 ? 0.12 : k ? 0.6 : 1; o[i * 4] = v; o[i * 4 + 1] = o[i * 4 + 2] = v * (k ? 0.9 : 1); o[i * 4 + 3] = 1; } q.mesh.setVerticesData(VertexBuffer.ColorKind, o); return q;
  }
  private masquer(h: { h: Piece; cote: number }[]) {
    const c = this.usine.corps, f = (v: number, ch: boolean) => h.some((x) => (x.cote > 0) === ch && x.h.cacheSommet(v) && (!x.cote || x.cote === 3 || (x.cote === 1 ? this.B[v * 3]! < 0 : this.B[v * 3]! > 0))), m = new Uint8Array(c.nCorps), e = new Uint8Array(c.nCorps); for (let v = 0; v < c.nCorps; v++) m[v] = f(v, false) ? 1 : 0; const sous = Uint8Array.from(m);
    // deux anneaux de marge : la peau continue sous les ourlets et les cols, aucun jour ne s'ouvre
    for (let k = 0; k < 2; k++) { for (let v = 0; v < c.nCorps; v++) e[v] = m[v] && c.voisins[v]!.every((w) => m[w]) ? 1 : 0; m.set(e); if (!k) for (let v = 0; v < c.nCorps; v++) sous[v]! += e[v]!; } this.rentre = sous;
    // sous un haut à manches, la peau du dessus de l'épaule ne se voit jamais : bras baissés, elle perçait l'étoffe
    const B = this.B, ep = this.hautSommet * 0.79, dessus = (v: number) => B[v * 3 + 1]! > ep && Math.abs(B[v * 3]!) > 0.11, manches = !c.voisins.some((_, v) => v < c.nCorps && !sous[v] && dessus(v) && Math.abs(B[v * 3]!) > 0.16 && Math.abs(B[v * 3]!) < 0.25);
    for (let v = 0; v < c.nCorps; v++) if (f(v, true) || (manches && sous[v] && dessus(v))) m[v] = 1; this.caches = (v) => m[v] === 1;
  }
  /** Chaussette tendue sur le pied : jamais plus épaisse que la chaussure qui la couvre. */
  private coller(h: Piece, o: Float32Array) { const { B, N } = this, pv = h.pv; for (let i = 0; i < pv.length; i++) { const j = pv[i]! * 3, k = i * 3, d = (o[k]! - B[j]!) * N[j]! + (o[k + 1]! - B[j + 1]!) * N[j + 1]! + (o[k + 2]! - B[j + 2]!) * N[j + 2]! - 0.0012; if (d > 0) for (let a = 0; a < 3; a++) o[k + a] = o[k + a]! - N[j + a]! * d; } }
  private hautSommet = 1.8; private caches: (v: number) => boolean = () => false;
  private maillage(piece: Piece | null, pos: Float32Array, carte: Uint16Array, topo: Uint16Array, n: Float32Array, uv: Float32Array, jo: Uint8Array, jw: Uint8Array, mat: Mat, cote: 0 | 1 | 2, dessus: Piece[], visage: boolean, tete: boolean): Partie {
    const f = this.refaire; if (f) { f.pos = pos; f.n = n; f.mesh.updateVerticesData(VertexBuffer.PositionKind, etaler(pos, carte)); f.mesh.updateVerticesData(VertexBuffer.NormalKind, etaler(n, carte)); return f; }
    const sc = this.usine.scene, m = new Mesh(`h_${piece?.m.id ?? 'corps'}`, sc), k = carte.length, eng = sc.getEngine(), J = new Uint8Array(k * 4), W = new Uint8Array(k * 4); for (let i = 0; i < k; i++) { const s = carte[i]! * 4; for (let e = 0; e < 4; e++) { J[i * 4 + e] = jo[s + e]!; W[i * 4 + e] = jw[s + e]!; } }
    const p: Partie = { mesh: m, piece, pos, carte, topo, n, visage, cote, dessus, mat, tete, couche: piece?.m.couche ?? 0 }; m.setVerticesBuffer(new VertexBuffer(eng, etaler(pos, carte), VertexBuffer.PositionKind, { updatable: true, size: 3 }), false); m.setVerticesBuffer(new VertexBuffer(eng, etaler(n, carte), VertexBuffer.NormalKind, { updatable: true, size: 3 })); m.setVerticesBuffer(new VertexBuffer(eng, uv, VertexBuffer.UVKind, { updatable: false, size: 2 }));
    m.setVerticesBuffer(new VertexBuffer(eng, J, VertexBuffer.MatricesIndicesKind, { updatable: false, size: 4, type: VertexBuffer.UNSIGNED_BYTE, normalized: false })); m.setVerticesBuffer(new VertexBuffer(eng, W, VertexBuffer.MatricesWeightsKind, { updatable: false, size: 4, type: VertexBuffer.UNSIGNED_BYTE, normalized: true }));
    m.skeleton = this.sq.babylon; m.numBoneInfluencers = 4; m.material = mat; m.parent = this.racine; m.receiveShadows = true; this.boite(m); m.metadata = { humain: this }; m.isPickable = false; m.setEnabled(false); if (piece?.m.id === 'cornee') m.alphaIndex = 10;
    if (piece && ['cheveux', 'pilosite', 'cils', 'sourcils'].includes(piece.m.cat)) this.fondu(m); return p;
  }
  /** Bords des mèches fondus par le suréchantillonnage (sans tri ni mélange) : doux et peu coûteux. Sans MSAA, simple découpe. */
  private fondu(m: Mesh) {
    const sc = this.usine.scene, e = sc.getEngine() as unknown as { _gl?: WebGL2RenderingContext; alphaState: { alphaBlend: boolean; setAlphaBlendFunctionParameters(a: number, b: number, c: number, d: number): void; setAlphaEquationParameters(a: number, b: number): void } }, gl = e._gl; if (!gl?.SAMPLE_ALPHA_TO_COVERAGE) return; let photo = false;
    m.onBeforeDrawObservable.add(() => {
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); photo = sc.activeCamera?.name === 'photo'; if (!photo) return; const s = e.alphaState;
      // photo détourée : l'opacité reste celle de ce qu'il y a derrière, une mèche devant la peau ne laisse pas voir le fond
      s.alphaBlend = true; s.setAlphaEquationParameters(gl.FUNC_ADD, gl.MAX); s.setAlphaBlendFunctionParameters(gl.ONE, gl.ZERO, gl.ONE, gl.ONE);
    });
    m.onAfterRenderObservable.add(() => { gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); if (!photo) return; photo = false; e.alphaState.alphaBlend = false; e.alphaState.setAlphaEquationParameters(gl.FUNC_ADD, gl.FUNC_ADD); });
  }
  private refaire: Partie | null = null;
  /** Boîte de visibilité commune à toutes les parties, centrée sur le bassin et suivie à chaque image (le squelette déforme les maillages, Babylon ne peut pas la déduire). */
  private bornes = new BoundingInfo(new Vector3(-1.4, 0, -1.4), new Vector3(1.4, 2.4, 1.4));
  private boite(m: Mesh) { m.doNotSyncBoundingInfo = true; m.setBoundingInfo(this.bornes); }
  private borner() { const p = this.sq.p(0); this.bornes.reConstruct(new Vector3(p[0] - 1.4, p[1] - 1.4, p[2] - 1.4), new Vector3(p[0] + 1.4, p[1] + 1.4, p[2] + 1.4), this.racine.computeWorldMatrix(true)); }
  /** Cheveux sous un couvre-chef : voir `coiffer`. */
  private aplatir(q: Partie, h: Partie) {
    if ((h.piece!.m.ligne ?? 0) > 1) return; // casque de verre : les cheveux restent libres dedans
    q.cachee = coiffer(q.pos, h.pos, h.carte, h.piece!.tri[0]!, this.B, this.usine.corps.nCorps, this.sq.r(this.sq.idx['eye.L']!));
    normales(q.pos, q.topo, q.n); q.mesh.updateVerticesData(VertexBuffer.PositionKind, etaler(q.pos, q.carte)); q.mesh.updateVerticesData(VertexBuffer.NormalKind, etaler(q.n, q.carte));
  }
  /** Normales des poils : celles du crâne, un peu mêlées à l'orientation des mèches ; l'éclairage reste doux et sans facettes. */
  private gonfler(q: Partie) {
    const pv = q.piece!.pv, n = q.n, h = this.sq.r(this.sq.idx.head!), c: V = [h[0], h[1] + 0.05, h[2] + 0.01], B = this.B; for (let i = 0; i < pv.length; i++) { const k = i * 3, v = pv[i]! * 3; let x = q.pos[k]! - c[0], y = q.pos[k + 1]! - c[1], z = q.pos[k + 2]! - c[2]; const l = Math.hypot(x, y, z) || 1; x = x / l + this.N[v]!; y = y / l + this.N[v + 1]!; z = z / l + this.N[v + 2]!; const s = n[k]! * x + n[k + 1]! * y + n[k + 2]! * z < 0 ? -0.16 : 0.16; x += n[k]! * s; y += n[k + 1]! * s; z += n[k + 2]! * s; const m = Math.hypot(x, y, z) || 1; n[k] = x / m; n[k + 1] = y / m; n[k + 2] = z / m; }
    // tresses et dreadlocks sont des tubes : chaque anneau garde sa rondeur, sinon ils se fondent en rubans plats
    const uv = q.piece!.uv, P = q.pos; if (q.carte.length === pv.length) for (let i = 0; i < pv.length;) { let j = i + 1; if (uv[i * 2]! % 1 <= 0.75) { i = j; continue; } while (j < pv.length && uv[j * 2 + 1] === uv[i * 2 + 1] && uv[j * 2]! > uv[j * 2 - 2]!) j++; const m = j - i - 1; if (m > 2) { const o: V = [0, 0, 0]; for (let k = i; k < j - 1; k++) for (let e = 0; e < 3; e++) o[e] = o[e]! + P[k * 3 + e]! / m; for (let k = i; k < j; k++) { const x = P[k * 3]! - o[0], y = P[k * 3 + 1]! - o[1], z = P[k * 3 + 2]! - o[2], l = Math.hypot(x, y, z) || 1, a = n[k * 3]! * 0.3 + x / l, b = n[k * 3 + 1]! * 0.3 + y / l, d = n[k * 3 + 2]! * 0.3 + z / l, L = Math.hypot(a, b, d) || 1; n[k * 3] = a / L; n[k * 3 + 1] = b / L; n[k * 3 + 2] = d / L; } } i = j; }
    void B; q.mesh.updateVerticesData(VertexBuffer.NormalKind, etaler(n, q.carte));
  }
  /** 0 et 1 : parties séparées ; 2 : un seul maillage coloré par sommet, une seule matière pour tous. */
  private niveau(l: 0 | 1 | 2) {
    if (l === this.lod) return; this.lod = l; this.gros = -1; const n = Math.max(l, this.usine.qualite === 'mobile' ? 1 : 0) as 0 | 1;
    if (l === 2 && !this.loin) this.loin = this.nouvelleOmbre(); this.tete?.setEnabled(l < 2); for (const p of this.parties) { if (l === 2) { p.mesh.setEnabled(false); continue; } p.mesh.setEnabled(this.tailler(p, n) > 0); this.boite(p.mesh); } this.calques();
  }
  /** Petites pièces du visage : dessinées seulement quand on peut les voir. */
  private finesse(dist: number) {
    if (this.lod === 2) return; const soi = this.options.premierePersonne && !this.dehors, d = this.options.detail ? 0 : dist, g = soi ? 9 : (d < 3 ? 0 : d < 5.5 ? 1 : 2) + (this.bouche || (this.options.detail && d < 3) ? 4 : 0); if (g === this.gros) return; this.gros = g; const pres = soi ? 9 : g & 3;
    for (const p of this.parties) { const q = p.piece?.m; if (!q) continue; const v = q.id === 'cornee' ? pres < 1 : q.cat === 'cils' ? pres < 2 : q.id === 'langue' || q.cat === 'dents' ? !soi && (g & 4) > 0 && pres < 2 : null; if (v !== null && v !== p.mesh.isEnabled()) { p.mesh.setEnabled(v && p.mesh.getTotalIndices() > 0); if (v) this.exprDite = ''; } }
  }
  private loinVieux = -1;
  private nouvelleOmbre() { const m = this.fondre(); m.layerMask = this.lod === 2 ? VISIBLE : 0; this.loin?.dispose(); this.loin = m; this.loinVieux = 0; this.surMaillages?.(this.maillages); return m; }
  /** Donne à une partie les triangles d'un niveau de détail ; renvoie leur nombre. */
  private tailler(p: Partie, n: 0 | 1): number {
      let t: Uint16Array; if (p.piece) { t = p.piece.triangles(n, ['sourcils'].includes(p.piece.m.cat) ? 0 : p.cote, p.dessus); if (p.piece.m.cat === 'sourcils' && p.cote) t = trier(t, (i) => (p.pos[p.carte[i]! * 3]! < 0 ? 1 : 2) === p.cote); } else t = this.triCorps(n, this.options.premierePersonne ? 'sans' : 'tout');
      if (p.cachee) t = visibles(t, p); changerIndices(p.mesh, t); return t.length;
  }
  private triCorps(n: 0 | 1 | 2, quoi: 'tout' | 'sans' | 'tete') {
    const c = this.usine.corps, he = this.sq.idx.head!, ne = this.sq.idx.neck01!; const tete = (v: number) => { let w = 0; for (let e = 0; e < 4; e++) { const o = c.jo[v * 4 + e]!; if (o >= ne && o <= he + 3) w += c.jw[v * 4 + e]!; } return w > 90; };
    return trierTri(c.tri[n], (a, b, d) => { const A = c.carte[a]!, B = c.carte[b]!, D = c.carte[d]!; if (quoi !== 'tout' && (tete(A) || tete(B) || tete(D)) !== (quoi === 'tete')) return false; return !(this.caches(A) && this.caches(B) && this.caches(D)); });
  }
  /** Première personne : la peau de la tête devient un maillage à part, sur les mêmes tampons. */
  private separer() {
    if (!this.options.premierePersonne) return; const p = this.parties.find((x) => !x.piece); if (!p) return; const m = (this.tete = new Mesh('h_tete', this.usine.scene)); for (const k of p.mesh.getVerticesDataKinds()) m.setVerticesBuffer(p.mesh.getVertexBuffer(k)!, k !== VertexBuffer.PositionKind, p.carte.length);
    m.setIndices(this.triCorps(this.usine.qualite === 'haut' ? 0 : 1, 'tete'), p.carte.length, false); m.skeleton = this.sq.babylon; m.numBoneInfluencers = 4; m.material = p.mat; m.parent = this.racine; m.receiveShadows = true; m.isPickable = false; m.metadata = { humain: this }; this.boite(m);
  }
  /** `false` : vu par ses propres yeux, la tête s'efface. `true` : la caméra a quitté le corps. */
  vuDeDehors(oui: boolean) { if (oui !== this.dehors) { this.dehors = oui; this.calques(); this.gros = -1; } }
  private calques() { const t = this.options.premierePersonne && !this.dehors ? (this.options.calqueTete ?? 0) : VISIBLE; for (const p of this.parties) p.mesh.layerMask = p.tete ? t : VISIBLE; if (this.tete) this.tete.layerMask = t; if (this.loin) this.loin.layerMask = this.lod === 2 ? VISIBLE : 0; }
  private fondre(): Mesh {
    const P: number[] = [], N: number[] = [], C: number[] = [], J: number[] = [], W: number[] = [], I: number[] = [], d = this.donnees, c = this.usine.corps, ton = tonPeau(d.peau.teint, d.peau.sousTon), poil0 = lin(hex(d.cheveux.c)), gr = d.cheveux.gris, poil = poil0.map((x) => x * 0.9 * (1 - gr) + 0.42 * gr) as V, lg = lingeDe(d), linge: V = lg ? lin(hex(lg)) : [0.3, 0.31, 0.33];
    for (const p of this.parties) {
      const id = p.piece?.m.cat, q = p.piece; if (q && ['langue', 'cornee'].includes(q.m.id) || id === 'dents' || id === 'cils' || q?.m.verre) continue; let t = q ? q.triangles(q.m.id === 'crete' ? 1 : 2, id === 'sourcils' ? 0 : p.cote, p.dessus) : this.triCorps(2, 'tout'); if (id === 'sourcils' && p.cote) t = trier(t, (i) => (p.pos[p.carte[i]! * 3]! < 0 ? 1 : 2) === p.cote); if (p.cachee) t = visibles(t, p);
      const neuf = new Map<number, number>(), jo = q?.jo ?? c.jo, jw = q?.jw ?? c.jw, pc = q && d.tenue ? Object.values(d.tenue).find((x) => x?.id === q.m.id)?.c : undefined, te = pc ? lin(hex(pc)) : null, dom = q?.m.dom, ld = dom ? Math.max(0.06, (dom[0]! + dom[1]! + dom[2]!) / 3) : 1;
      for (const i of t) {
        let k = neuf.get(i); if (k === undefined) {
          k = P.length / 3; neuf.set(i, k); const s = p.carte[i]!; for (let e = 0; e < 3; e++) { P.push(p.pos[s * 3 + e]!); N.push(p.n[s * 3 + e]!); } for (let e = 0; e < 4; e++) { J.push(jo[s * 4 + e]!); W.push(jw[s * 4 + e]!); }
          let col: V; if (!q) { const y = this.B[s * 3 + 1]! / d.taille, x = Math.abs(this.B[s * 3]!) / d.taille; col = x < 0.1 && y > 0.4 && y < 0.79 ? y < 0.55 ? [0.04, 0.04, 0.045] : linge : ton; } else if (id === 'cheveux' || id === 'pilosite' || id === 'sourcils') col = poil; else if (q.m.id === 'yeux') col = [0.25, 0.23, 0.22]; else { const u: V = [q.coul[i * 3]! / 255, q.coul[i * 3 + 1]! / 255, q.coul[i * 3 + 2]! / 255], l = dom ? Math.max(0.8, Math.min(1.2, 0.6 + 0.4 * (u[0] + u[1] + u[2]) / 3 / ld)) : 1; const s1 = Math.max(0.16, u[0] + u[1] + u[2]), s2 = dom ? Math.max(0.16, dom[0]! + dom[1]! + dom[2]!) : 1, ec = dom ? Math.abs(u[0] / s1 - dom[0]! / s2) + Math.abs(u[1] / s1 - dom[1]! / s2) + Math.abs(u[2] / s1 - dom[2]! / s2) : 0, lr = (u[0] + u[1] + u[2]) / 3 / ld; col = te && ec < 0.5 && lr < 3 /* même règle que l'étoffe de près : semelles et boutons gardent leur couleur */ ? [te[0] * l, te[1] * l, te[2] * l] : lin(dom ? [u[0] * 0.45 + dom[0]! * 0.55, u[1] * 0.45 + dom[1]! * 0.55, u[2] * 0.45 + dom[2]! * 0.55] : u); }
          C.push(col[0], col[1], col[2], 1);
        }
        I.push(k);
      }
    }
    const sc = this.usine.scene, e = sc.getEngine(), m = new Mesh('h_loin', sc); m.setVerticesBuffer(new VertexBuffer(e, new Float32Array(P), VertexBuffer.PositionKind, { updatable: false, size: 3 }), false); m.setVerticesBuffer(new VertexBuffer(e, new Float32Array(N), VertexBuffer.NormalKind, { updatable: false, size: 3 })); m.setVerticesBuffer(new VertexBuffer(e, new Float32Array(C), VertexBuffer.ColorKind, { updatable: false, size: 4 }));
    m.setVerticesBuffer(new VertexBuffer(e, Uint8Array.from(J), VertexBuffer.MatricesIndicesKind, { updatable: false, size: 4, type: VertexBuffer.UNSIGNED_BYTE, normalized: false })); m.setVerticesBuffer(new VertexBuffer(e, Uint8Array.from(W), VertexBuffer.MatricesWeightsKind, { updatable: false, size: 4, type: VertexBuffer.UNSIGNED_BYTE, normalized: true }));
    m.setIndices(I.length && P.length / 3 > 65535 ? Uint32Array.from(I) : Uint16Array.from(I)); m.skeleton = this.sq.babylon; m.numBoneInfluencers = 4; m.material = this.usine.loin; m.parent = this.racine; m.receiveShadows = true; m.isPickable = false; m.metadata = { humain: this }; m.hasVertexAlpha = false; this.boite(m); return m;
  }

  // ---------------------------------------------------------------- expressions
  private humeur() { const h = this.donnees.humeur, s = this.donnees.sourcils; this.humeurs = { /* visage au repos : le modèle de base a les coins de bouche tombants et le sourcil bas, ce qui le rend sévère */ neutre: { eyeWideLeft: 0.2, eyeWideRight: 0.2, mouthSmileLeft: 0.3, mouthSmileRight: 0.26, cheekSquintLeft: 0.18, cheekSquintRight: 0.18, browInnerUp: 0.3, browOuterUpLeft: 0.12, browOuterUpRight: 0.12 }, souriant: { eyeWideLeft: 0.2, eyeWideRight: 0.2, mouthSmileLeft: 0.34, mouthSmileRight: 0.32, cheekSquintLeft: 0.3, cheekSquintRight: 0.3 }, grognon: { browDownLeft: 0.6, browDownRight: 0.55, mouthFrownLeft: 0.4, mouthFrownRight: 0.4, mouthPressLeft: 0.3, mouthPressRight: 0.3 }, surpris: { browInnerUp: 0.7, browOuterUpLeft: 0.6, browOuterUpRight: 0.6, eyeWideLeft: 0.5, eyeWideRight: 0.5, jawOpen: 0.12 }, reveur: { eyeBlinkLeft: 0.25, eyeBlinkRight: 0.25, mouthSmileLeft: 0.2, mouthSmileRight: 0.1, browInnerUp: 0.25 } }[h] as Record<string, number>; void s; }
  /** Expression ponctuelle, noms usuels (jawOpen, mouthSmileLeft...) de 0 à 1 ; null rend la main à l'humeur. */
  exprimer(e: Record<string, number> | null) { this.forcees = e ?? {}; }
  private visage(dt: number) {
    const t = this.anim, du = t.enDuo, b = { ...this.humeurs, ...(du && visageDuo(du.n, du.t)), ...this.forcees } as Record<string, number>; if (this.etat.geste === 'parler') { const a = performance.now() / 1000, o = Math.max(0, Math.sin(a * 13) * 0.5 + Math.sin(a * 7.3) * 0.5) * 0.35; b.jawOpen = (b.jawOpen ?? 0) + o; b.mouthFunnel = Math.max(0, Math.sin(a * 5.1)) * 0.3; }
    this.cligne -= dt; let cl = 0; if (this.cligne < 0.16) cl = Math.sin(borne(1 - this.cligne / 0.16) * Math.PI); if (this.etat.geste === 'dormir') cl = 1; if (this.cligne < 0) this.cligne = Math.random() < 0.15 ? 0.3 : 1.6 + Math.random() * 4.5; const bas = Math.max(0, t.yeux.t) * 0.9; b.eyeBlinkLeft = Math.max(b.eyeBlinkLeft ?? 0, cl, bas); b.eyeBlinkRight = Math.max(b.eyeBlinkRight ?? 0, cl, bas);
    let cle = ''; const k = 1 - Math.exp(-dt * 12); for (const n of new Set([...this.expr.keys(), ...Object.keys(b)])) { const v0 = this.expr.get(n) ?? 0, but = b[n] ?? 0, v = n.startsWith('eyeBlink') ? but : v0 + (but - v0) * k; if (v < 0.004 && !but) this.expr.delete(n); else this.expr.set(n, v); if (v >= 0.004) cle += n + Math.round(v * 60); }
    if (cle === this.exprDite) return; this.exprDite = cle; this.bouche = (this.expr.get('jawOpen') ?? 0) > 0.015 || (this.expr.get('mouthSmileLeft') ?? 0) > 0.45; const c = this.usine.corps, B = this.Bv; B.set(this.B); const e = this.echelle; for (const [n, v] of this.expr) c.ajouter(B, 'e:' + n, v * e); const so = this.donnees.sourcils; for (const p of this.parties) {
      if (!p.visage || !p.mesh.isEnabled()) continue;
      const pos = p.piece ? p.piece.ajuster(c, B, this.N, null, 0) : this.creuser(B); if (p.piece?.m.cat === 'sourcils') for (const cote of p.cote ? [p.cote] : [1, 2]) { const q = cote === 1 ? so.g : so.d; let xm = 0, n = 0; for (let i = 0; i < pos.length; i += 3) if ((pos[i]! < 0) === (cote === 1)) { xm += Math.abs(pos[i]!); n++; } xm /= n || 1; for (let i = 0; i < pos.length; i += 3) if ((pos[i]! < 0) === (cote === 1)) pos[i + 1] = pos[i + 1]! + q.h * 0.0055 + (Math.abs(pos[i]!) - xm) * q.a * 0.28; }
      if (p.piece) p.pos = pos; normales(pos, p.topo, p.n); p.mesh.updateVerticesData(VertexBuffer.PositionKind, etaler(pos, p.carte)); p.mesh.updateVerticesData(VertexBuffer.NormalKind, etaler(p.n, p.carte));
    }
  }

  /** Joue un geste une fois (porte, prendre, poser, boire…) ; `cible` en repère du personnage. Renvoie sa durée. */
  jouer(n: Coup, o: { cible?: V; largeur?: number } = {}) { return this.anim.jouer(n, o); }
  private noeuds: Partial<Record<'g' | 'd', TransformNode>> = {};
  /** Nœud placé dans le creux de la main : y attacher l'objet tenu. Axe z vers les doigts, y vers le pouce. */
  prise(c: 'g' | 'd') { let n = this.noeuds[c]; if (!n) { n = this.noeuds[c] = new TransformNode('prise_' + c, this.usine.scene); n.parent = this.racine; n.rotationQuaternion = Quaternion.Identity(); this.prises(); } return n; }
  private creuxDos: { B: Float32Array; o: V } | null = null;
  /** Point du dos où s'appuie un sac, au bas du sac, dans le repère du personnage : il suit la colonne et la carrure. */
  dos(): { p: V; q: Q } {
    const s = this.sq, i = s.idx['spine02']!, r = s.r(i), B = this.B; if (this.creuxDos?.B !== B) { let z = r[2]; for (let k = 0; k < this.usine.corps.nCorps; k++) if (Math.abs(B[k * 3]!) < 0.07 && Math.abs(B[k * 3 + 1]! - r[1]) < 0.14) z = Math.min(z, B[k * 3 + 2]!); this.creuxDos = { B, o: [0, s.r(s.idx['upperarm01.L']!)[1] - 0.44 - r[1], z - r[2] - (this.donnees.tenue.veste ? 0.035 : 0.015)] }; }
    const q = s.q(i), o = rotQ(q, this.creuxDos.o), p = s.p(i); return { p: [p[0] + o[0], p[1] + o[1] + this.semelle * this.anim.debout, p[2] + o[2]], q };
  }
  private prises() { for (const c of ['g', 'd'] as const) { const n = this.noeuds[c]; if (!n) continue; const s = this.sq, k = c === 'g' ? '.L' : '.R', w = s.idx['wrist' + k]!, r = this.anim.creux(k); n.position.set(r.p[0], r.p[1] + (this.etat.assis ? 0 : this.semelle * this.anim.debout), r.p[2]); n.rotationQuaternion!.set(...r.q); void w; } }

  // ---------------------------------------------------------------- chute
  /** Chute de chiffon, purement décorative. `v` : vitesse reçue ; `plat` : aplati comme une crêpe ; `sol` : altitude du terrain. */
  chuter(v: V, plat = false, sol: (x: number, z: number) => number = () => this.racine.position.y) { this.poupee ??= new Poupee(this.sq, this.racine, v, sol); this.platBut = plat ? 1 : 0; }
  /** Se relève : à quatre pattes, un genou, puis debout. */
  relever() { if (this.poupee && !this.poupee.fin) { this.poupee.fin = true; this.anim.jouer('relever'); } this.platBut = 0; }
  get aTerre() { return !!this.poupee && !this.poupee.fin; }

  animer(dt: number, oeil: Vector3 | null) {
    if (!this.donnees || !this.parties.length || !this.racine.isEnabled()) return; const u = this.usine, q = u.qualite, px = this.options.premierePersonne && !this.dehors, dist = oeil && !px ? Vector3.Distance(oeil, this.racine.absolutePosition) : 0, F = { mobile: 0.45, bas: 0.6, moyen: 0.85, haut: 1 }[q], l = px ? 0 : dist > u.seuil * F + (this.lod === 2 ? -1.5 : 0) ? 2 : dist > 7 * F + (this.lod >= 1 ? -0.5 : 0) ? 1 : 0; this.niveau(px ? 0 : dist < 3 ? l : (Math.max(l, this.plancher) as 0 | 1 | 2)); this.finesse(dist);
    if (this.loinVieux && (this.loinVieux -= dt) <= 0) this.nouvelleOmbre();
    // au loin, le squelette avance moins souvent
    this.repos += dt; if (dist > 30 && this.repos < (dist > 70 ? 0.1 : 0.045)) { this.borner(); return; } dt = Math.min(this.repos, 0.1); this.repos = 0;
    this.anim.repere.m = this.racine.computeWorldMatrix(true).m; this.anim.suspendu = !!this.poupee && !this.poupee.fin; this.anim.animer(dt, this.etat); this.prises(); if (this.poupee && !this.poupee.pas(dt, this.sq)) this.poupee = null;
    this.plat += (this.platBut - this.plat) * (1 - Math.exp(-dt * (this.platBut ? 22 : 3.5))); const pl = this.plat, e = this.taille; this.racine.scaling.set(e * (1 + pl * 0.35), e * (1 - pl * 0.86), e * (1 + pl * 0.35)); for (const p of this.parties) if (p.mat !== u.cornee) (p.mat as unknown as { _environmentIntensity: number })._environmentIntensity = this.ambiance; // champ direct : le mutateur recompilerait
    this.chaine?.pas(dt, this.racine, this.etat.assis || this.etat.socle); this.sq.envoyer(); this.borner(); if (this.semelle && !this.etat.assis && !this.poupee) this.decaler(this.semelle * this.anim.debout); if (l < 2 && dist < 9 && !this.plancher && !px) this.visage(dt);
  }
  private decaler(y: number) { const m = this.sq.mats; for (let i = 13; i < m.length; i += 16) m[i] = m[i]! + y; }
  /** Vrai quand les textures de ce personnage sont prêtes. */
  pret() { return !!this.donnees && this.usine.tx.pret() && this.usine.peaux.pret() && (this.peau?.isReady() ?? false); }
  triangles() { return this.maillages.filter((m) => m.isEnabled()).reduce((s, m) => s + (m.getTotalIndices() / 3), 0); }
  dispose() { this.fini = true; this.usine.liste.delete(this); for (const p of this.parties) { p.mesh.dispose(false, false); if (p.mat !== this.usine.cornee) p.mat.dispose(false, false); } this.loin?.dispose(); this.tete?.dispose(false, false); this.peau?.dispose(); this.chaine?.dispose(); this.noeuds.g?.dispose(); this.noeuds.d?.dispose(); this.sq.dispose(); this.racine.dispose(); }
}
/** Certaines chaussures ont le talon modelé un centimètre trop haut : la semelle est ramenée au sol à l'arrière, la tige ne bouge pas. */
const asseoir = (pos: Float32Array) => { for (const g of [-1, 1]) { let a = 9, b = -9; for (let i = 0; i < pos.length; i += 3) if (pos[i]! * g > 0 && pos[i + 1]! < 0.08) { a = Math.min(a, pos[i + 2]!); b = Math.max(b, pos[i + 2]!); } if (b < a) continue; let t = 9, v = 9; for (let i = 0; i < pos.length; i += 3) if (pos[i]! * g > 0) { const u = (pos[i + 2]! - a) / (b - a); if (u < 0.28) t = Math.min(t, pos[i + 1]!); else if (u > 0.55 && u < 0.85) v = Math.min(v, pos[i + 1]!); } const e = t - v; if (e < 0.0025 || e > 0.03) continue; for (let i = 0; i < pos.length; i += 3) if (pos[i]! * g > 0) { const u = Math.max(0, Math.min(1, ((pos[i + 2]! - a) / (b - a) - 0.28) / 0.27)), h = Math.max(0, 1 - Math.max(0, pos[i + 1]! - t) / 0.06); pos[i + 1] = pos[i + 1]! - e * (1 - u * u * (3 - 2 * u)) * h; } } };
/** Calque ordinaire de Babylon. */
const VISIBLE = 0x0fffffff;
const etaler = (a: Float32Array, c: Uint16Array) => { const r = new Float32Array(c.length * 3); for (let i = 0; i < c.length; i++) { const s = c[i]! * 3; r[i * 3] = a[s]!; r[i * 3 + 1] = a[s + 1]!; r[i * 3 + 2] = a[s + 2]!; } return r; };
const trier = (t: Uint16Array, f: (i: number) => boolean) => trierTri(t, (a, b, c) => f(a) && f(b) && f(c));
const trierTri = (t: Uint16Array, f: (a: number, b: number, c: number) => boolean) => { const r: number[] = []; for (let i = 0; i < t.length; i += 3) if (f(t[i]!, t[i + 1]!, t[i + 2]!)) r.push(t[i]!, t[i + 1]!, t[i + 2]!); return Uint16Array.from(r); };
