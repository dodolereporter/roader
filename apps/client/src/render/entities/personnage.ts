/** Joueurs du monde : l'humain réaliste (render/humains) placé, assis, au volant, à la nage ou à terre d'après l'état du jeu. */
import { debit } from '../debit.ts';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder.js';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import type { Camera, Mesh, Scene } from '@babylonjs/core';
import { GESTES_DUO, itemDef, patin, PEDALES, type CleDuo, type DonneesHumain, type GesteDuo, type ItemEnt, type Vec3 } from '@roader/content';
import type { Coup, Geste } from '../humains/anim.ts';
import { creerHumains, type Humain, type Humains, type QualiteHumain } from '../humains/index.ts';
import { ressort, Suiveur } from '../humains/math.ts';
import type { Quality } from '../api.ts';
import { clamp, smooth } from './geo.ts';
import { metaOf } from './matieres.ts';
import { ItemView } from './objets.ts';
import type { Ctx, ModuleView } from './vehicule.ts';

/** Calque des têtes locales : invisible pour l'œil, visible pour les rétroviseurs. */
export const TETE_LAYER = 0x40000000;
/** Lèvres écartées : les dents se voient, sans grimace. */
export const SOURIRE = { jawOpen: 0.1, mouthSmileLeft: 0.75, mouthSmileRight: 0.75, mouthUpperUpLeft: 0.7, mouthUpperUpRight: 0.7, mouthLowerDownLeft: 0.7, mouthLowerDownRight: 0.7, cheekSquintLeft: 0.35, cheekSquintRight: 0.35, eyeSquintLeft: 0.2, eyeSquintRight: 0.2 };
export interface PlayerPose { p: Vec3; yaw: number; /** lacet de la tête par rapport au buste */ tete?: number; pitch: number; speed: number; crouch: boolean; seated: boolean; driver: boolean; /** portrait : il regarde droit devant, les yeux ouverts */ droit?: boolean; /** montre ses dents */ sourire?: boolean; emote: string | null; /** geste à deux : lequel, avec qui, quel rôle, et les secondes écoulées depuis le départ commun */ duo?: { geste: CleDuo; avec: string; role: 'a' | 'b'; t: number } | null; ragdoll: null | { t: number; flat: boolean; v: Vec3 }; holding: boolean; visible: boolean;
  /** allongé sur un lit : `p` est le dessus du matelas sous les hanches, `yaw` va vers les pieds */ couche?: boolean; /** dans un hamac */ creux?: boolean; /** en l'air */ saut?: boolean; /** profondeur des pieds sous la surface, lacs d'altitude compris */ eau?: number; nage?: boolean; vy?: number }
/** Ce que la scène sait de plus que la pose reçue. */
export interface Autour { /** feuille de papier tenue : direction de son bord haut */ feuille?: Vector3 | null; oeil: Vec3; /** avec qui le geste à deux se joue */ ami?: Humain['anim'] | null; /** le joueur local pousse une commande */ presse?: boolean; camera: Camera; /** ce joueur est le nôtre */ soi: boolean; ambiance: number; exposition: number; /** hauteur du sol sous un point, cherchée autour de la hauteur donnée */ sol?: ((x: number, y: number, z: number) => number | null) | null; /** module où il se trouve */ module: ModuleView | null; /** siège du joueur local, -1 à pied */ siege: number; /** objet tenu */ objet: { taille: Vec3; moteur: boolean; /** écart des mains, objet à deux mains */ largeur?: number; deux?: boolean } | null; /** centre monde de l'objet tenu au coin de l'œil */ tenu: Vector3 | null; /** objet à deux mains : points de prise, dans le monde */ flancs?: { g: Vector3; d: Vector3 } | null; /** son axe debout, dans le monde : la main l'entoure et penche avec lui */ haut?: Vector3 | null }

let usine: { scene: Scene; q: Quality; p: Promise<Humains>; h: Humains | null } | null = null;
const niveauDe = (q: Quality): QualiteHumain => (q === 'bas' && typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? 'mobile' : q);
/** Une seule fabrique par scène : corps, textures et vêtements sont partagés par tous les joueurs. */
export function humainsDe(scene: Scene, q: Quality) {
  if (usine?.scene !== scene) { const u = (usine = { scene, q, h: null as Humains | null, p: creerHumains(scene, { qualite: niveauDe(q), url: `${import.meta.env?.BASE_URL ?? '/'}models/humains` }) }); u.p.then((h) => { u.h = h; }, (e: unknown) => { console.error('Personnages indisponibles', e); if (usine === u) usine = null; }); }
  return usine!.p;
}
/** Corps, animations et catalogues demandés d'avance, pendant que le décor se prépare. */
export const prechargerJoueurs = (scene: Scene, q: Quality) => void humainsDe(scene, q).catch(() => {});
/** Pour un portrait : ni coup d'œil au hasard ni balancement. À rappeler tant que dure le portrait. */
export function regarderDroit(h: Humain) {
  const a = h.anim as unknown as { tan: number; taV: number; coulants: { coup: boolean }[]; appui: number; appuiBut: number; appuiT: number; coupOeil: number; coupOeilT: number; depuis: number; lac: number; laV: number; cible: { l: number; t: number }; yeux: { l: number; t: number } };
  if (!h.etat.geste) a.coulants.length = 0; /* un geste qui finit pencherait encore la tête */ a.tan = a.taV = a.appui = a.appuiBut = a.coupOeil = a.lac = a.laV = a.cible.l = a.cible.t = a.yeux.l = a.yeux.t = 0; a.appuiT = a.coupOeilT = a.depuis = 9;
}
/** Une fois par image, quand toutes les poses sont données. */
export const animerJoueurs = (scene: Scene, dt: number, camera: Camera) => { if (usine?.scene === scene) usine.h?.animer(dt, camera); };
export const qualiteJoueurs = (scene: Scene, q: Quality) => { if (usine?.scene === scene) { usine.q = q; if (usine.h) usine.h.qualite = niveauDe(q); } };
export const oublierJoueurs = (scene: Scene) => { if (usine?.scene === scene) { const u = usine; usine = null; void u.p.then((h) => h.dispose(), () => {}); } };

export const GESTES: Record<string, Geste> = { salut: 'saluer', recule: 'guider', panne: 'reparer', danse: 'danser', boire: null, dormir: 'dormir' };
const VOIR = 160, OUBLI = 260, V = new Vector3(), I = new Matrix();
/** Retrait de l'ombre d'une personne, en mètres. */ export const RETRAIT_OMBRE = 0.008; const epaisses = new WeakSet<Mesh>();
export class PlayerView {
  private rit = false;
  /** Conteneur sans déplacement : le personnage, son étiquette et ce qu'il porte. */ readonly root: TransformNode; /** entre les deux mains */ readonly prise: TransformNode; /** main droite */ readonly main: TransformNode;
  h: Humain | null = null; private cree = false; private soi = false; private avatar: DonneesHumain | null = null; private tag: Mesh | null = null; private tagKey = ''; private s: PlayerPose | null = null; private fini = false;
  /** Position lissée, dans le module où l'on marche : ni les envois du réseau ni les pas de la physique ne se voient. */ private suit = [new Suiveur(16, 11), new Suiveur(20, 14), new Suiveur(16, 11)] as const; private suivi: ModuleView | null | undefined = undefined; /** cap du corps et sa vitesse : il suit le regard avec du retard */ private corps: [number, number] = [0, 0]; private pivote = false; /** accroupi, le corps se règle un peu sur l'œil, sans jamais quitter le sol */ private basPx = 0; private air = 0; private off: Vec3 | null = null; private assis = false; private chute = false; private angle = 0; private emote: string | null = null;
  private temps: { g: Geste; t: number; cible: Vec3 | null } | null = null; private coups: { n: Coup; cible: Vec3 | null; largeur: number }[] = [];
  constructor(private c: Ctx, readonly id: string) { this.root = new TransformNode('joueur-' + id, c.scene); this.prise = new TransformNode('prise', c.scene); this.main = new TransformNode('prise-main', c.scene); this.appui = new TransformNode('appui-dos', c.scene); this.prise.parent = this.main.parent = this.appui.parent = this.root; this.appui.rotationQuaternion = Quaternion.Identity(); this.prise.rotationQuaternion = Quaternion.Identity(); this.main.rotationQuaternion = Quaternion.Identity(); }
  set(a: DonneesHumain, name: string) { this.avatar = a; if (this.h) void this.h.modifier(this.habille()); if (name !== this.tagKey) { this.tagKey = name; this.label(name); } }
  /** Sous un toit trop bas, le couvre-chef s'enlève le temps du trajet. */ private nuTete = false;
  /** Teinte du sac porté, et si le dos est contre un siège ou un lit : le sac s'enlève alors le temps d'être assis. */ private dos: string | null = null; private adosse = false;
  private habille(): DonneesHumain { const a = this.avatar!, sac = this.dos !== null, range = this.adosse && (sac || !!a.tenue.sac); if (!this.nuTete && !sac && !range) return a; const tenue = { ...a.tenue }; if (this.nuTete) delete tenue.chapeau; if (range) delete tenue.sac; else if (sac) tenue.sac = { id: 'sac_a_dos', c: this.dos! }; return { ...a, tenue }; }
  /** Le vrai sac, posé contre le dos ; le vêtement ne garde que ses bretelles. */ private readonly appui: TransformNode; private pres = false; private sac: ItemView | null = null;
  porterSac(c: string | null, v: ItemView | null = null) {
    if (v !== this.sac) { const a = this.sac; if (a && a.root.parent === this.appui) { a.root.parent = null; a.root.setEnabled(false); for (const m of a.meshes) m.isPickable = true; } this.sac = v; }
    if (v) { const r = v.root; r.parent = this.appui; r.position.set(0, 0, -0.112); r.rotationQuaternion = null; r.rotation.set(0, Math.PI, 0); r.scaling.setAll(1); r.setEnabled(false); } if (c === this.dos) return; this.dos = c; if (!this.adosse) void this.h?.modifier(this.habille()); }
  private adosser(oui: boolean) { if (oui === this.adosse) return; this.adosse = oui; if (this.dos !== null || this.avatar?.tenue.sac) void this.h?.modifier(this.habille()); }
  private couvrir(oui: boolean) { if (oui === !this.nuTete || !this.avatar?.tenue.chapeau) return; this.nuTete = !oui; void this.h?.modifier(this.habille()); }
  /** Le corps n'est bâti que pour qui peut être vu, et selon qu'il est le nôtre ou celui d'un autre. */
  incarner() { if (!this.cree && this.avatar) this.batir(true); }
  preparer() { if (!this.cree && this.avatar) { this.root.setEnabled(false); this.batir(false); } }
  private batir(soi: boolean) {
    this.cree = true; this.soi = soi; const a = this.avatar!, old = this.h; this.h = null; if (old) { this.ombres(old, false); old.dispose(); }
    void humainsDe(this.c.scene, this.c.quality).then(async (u) => {
      if (this.fini || this.soi !== soi) return; const h = await u.creer(a, { nom: 'humain-' + this.id, detail: this.id === 'presentoir', premierePersonne: soi, calqueTete: TETE_LAYER }); if (this.fini || this.soi !== soi) { h.dispose(); return; }
      h.racine.parent = this.root; const pose = () => { this.ombres(h, true); for (const m of h.maillages) metaOf(m).soi = soi; }; h.surMaillages = pose; pose(); this.h = h; if (this.habille() !== a) void h.modifier(this.habille());
    }).catch((e: unknown) => { console.error('Personnage impossible à bâtir', e); });
  }
  private vues = new Set<Mesh>();
  private sombre = true;
  /** Le générateur rentre chaque surface de 4 cm avant de dessiner l'ombre, contre les moirures des murs : un avant-bras n'y survit pas. Une personne se contente de moins. */
  private epaissir(m: Mesh) {
    const g = this.c.shadows; if (!g || epaisses.has(m)) return; epaisses.add(m); const moteur = m.getEngine() as unknown as { _currentEffect: { setFloat3(n: string, a: number, b: number, c: number): void } | null };
    m.onBeforeDrawObservable.add(() => { moteur._currentEffect?.setFloat3('biasAndScaleSM', g.bias, RETRAIT_OMBRE, g.depthScale); }); // sans effet hors de la passe d'ombre, où ce réglage n'existe pas
  }
  private ombres(h: Humain, oui: boolean) { const l = oui && this.sombre && this.id !== 'presentoir' ? h.ombres : []; for (const m of this.vues) if (!l.includes(m)) { this.c.shadows?.removeShadowCaster(m, false); this.vues.delete(m); } for (const m of l) if (!this.vues.has(m)) { this.epaissir(m); this.c.shadows?.addShadowCaster(m, false); this.vues.add(m); } }
  /** Étiquette : losange doré et nom, lisible de loin sans écraser le paysage. */
  private label(name: string) {
    if (this.tag) { this.tag.material?.dispose(true, true); this.tag.dispose(); } const t = new DynamicTexture('nom', { width: 512, height: 96 }, this.c.scene, true), g = t.getContext() as CanvasRenderingContext2D; g.clearRect(0, 0, 512, 96); g.font = '700 54px "Roader Sans","Noto Sans",sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; const n = name.slice(0, 18), w = Math.min(410, g.measureText(n).width), x = 256 - (w + 58) / 2;
    g.shadowColor = 'rgba(0,0,0,.75)'; g.shadowBlur = 9; g.shadowOffsetY = 2; g.fillStyle = '#f2b52c'; g.beginPath(); g.moveTo(x + 20, 26); g.lineTo(x + 41, 48); g.lineTo(x + 20, 70); g.lineTo(x - 1, 48); g.fill(); g.shadowBlur = 0; g.fillStyle = '#7a4c08'; g.beginPath(); g.moveTo(x + 20, 38); g.lineTo(x + 30, 48); g.lineTo(x + 20, 58); g.lineTo(x + 10, 48); g.fill(); g.shadowBlur = 9; g.fillStyle = '#ffffff'; g.fillText(n, x + 58, 50, 410); t.update(true); t.hasAlpha = true;
    const m = new StandardMaterial('nom', this.c.scene); m.disableLighting = true; m.emissiveTexture = t; m.opacityTexture = t; m.emissiveColor = Color3.Black(); m.backFaceCulling = false; m.disableDepthWrite = true; m.fogEnabled = false; const p = CreatePlane('nom', { width: 1.28, height: 0.24 }, this.c.scene); p.material = m; p.billboardMode = 7; p.isPickable = false; p.parent = this.root; p.renderingGroupId = 0; p.alphaIndex = 9999; this.tag = p;
  }
  /** Notre corps arrivé après l'écran de chargement : il paraît complet, quand on ne regarde pas vers le bas, mains sur les genoux ; elles montent ensuite au volant. */
  private repli = 1; private venue = -1; private patience = 0;
  private paraitre(h: Humain, a: Autour, yeux: boolean, dt: number) {
    if (this.venue >= 0) { this.venue += dt; return; } const pret = h.pret() && h.maillages.every((m) => !m.isEnabled(false) || m.isReady(true)); if (pret) this.patience += dt;
    if (!yeux || (pret && (debit.ecran || this.patience > 6 || a.camera.getForwardRay(1).direction.y > -0.3))) { this.venue = yeux && !debit.ecran ? 0 : 1; h.racine.setEnabled(true); if (yeux) performance.mark('corps'); } else h.racine.setEnabled(false);
  }
  /** Corps complet à l'écran ; tant qu'il ne l'est pas, l'écran de chargement ne l'attend pas. */ get paru() { return this.venue >= 0; }
  poser(s: PlayerPose) { this.s = s; }
  cacher() { this.s = null; this.root.setEnabled(false); }
  /** Il monte ou descend : la main va à la poignée, puis referme. */ private seuil: { m: ModuleView; place: number; entre: boolean; t: number } | null = null;
  passer(m: ModuleView, place: number, entre: boolean) { this.seuil = { m, place, entre, t: 0 }; }
  /** Main sur la portière : dehors pour ouvrir en montant et refermer en descendant, dedans pour l'inverse. */
  private tenirPortiere(dt: number, e: Humain['etat'], ici: (w: Vec3) => Vec3) {
    const q = this.seuil; e.poignee = null; if (!q) return; q.t += dt; if (q.t > 1.5 || q.m.root.isDisposed()) { this.seuil = null; return; }
    const debut = q.t < 0.7, w = debut ? smooth(0, 0.1, q.t) * (1 - smooth(0.34, 0.5, q.t)) : smooth(0.78, 0.94, q.t) * (1 - smooth(1.28, 1.45, q.t)), p = w > 0.01 ? q.m.poignee(q.place, debut !== q.entre) : null; if (p) e.poignee = { p: ici(p.p), cote: p.cote, w, dedans: debut !== q.entre };
  }
  get visible() { return !!this.s; }
  /** La caméra d'atelier a quitté les yeux. */ get dehors() { return !!this.s?.visible; }
  get position(): Vec3 { return this.s?.p ?? [0, -99, 0]; }
  /** Geste joué une fois ; `cible` en coordonnées du monde. */ jouer(n: Coup, cible: Vec3 | null = null, largeur = 0.4) { if (this.h && this.coups.length < 3) this.coups.push({ n, cible, largeur }); }
  /** Geste tenu quelques secondes. */ tenir(g: Geste, t: number, cible: Vec3 | null = null) { this.temps = { g, t, cible }; }

  tick(dt: number, a: Autour) {
    const s = this.s; if (!s || !this.avatar) { this.root.setEnabled(false); return; } const { oeil } = a, rd = s.ragdoll, yeux = a.soi && !s.visible && !rd, d = Math.hypot(oeil[0] - s.p[0], oeil[1] - s.p[1], oeil[2] - s.p[2]); this.pres = d < 45;
    if (!a.soi && (d > OUBLI || (!this.cree && d > VOIR))) { this.root.setEnabled(false); this.suivi = undefined; return; }
    this.root.setEnabled(true); if (!this.cree || this.soi !== a.soi) this.batir(a.soi); const h = this.h; if (!h) { this.tag?.setEnabled(false); return; } if (s.droit) regarderDroit(h); if (!!s.sourire !== this.rit) { this.rit = !!s.sourire; h.exprimer(this.rit ? SOURIRE : null); } this.paraitre(h, a, yeux, dt);
    if (this.sombre !== (a.soi || d < (this.sombre ? 48 : 42))) { this.sombre = !this.sombre; this.ombres(h, true); } // au loin, l'ombre d'une personne ne vaut pas un dessin par cascade
    const e = h.etat, R = h.racine, m = a.module; h.ambiance = a.ambiance; h.vuDeDehors(!yeux); /* assis, l'œil du jeu est un peu plus bas que nature : le corps se tasse d'autant */ this.repli += ((s.seated ? 0.93 : 1) - this.repli) * (1 - Math.exp(-dt * 5)); h.taille = yeux ? clamp(1.62 / Math.max(1, h.yeuxDebout), 0.8, 1.2) * this.repli : 1;
    // le corps local n'arrive pas toujours avec ses pieds : à bord, seule la position de l'œil est connue
    let p = s.p, yaw = s.yaw, tangue = 0, roule = 0; const oeilRecu = Math.abs(p[1] - oeil[1]) < 0.4; if (yeux && !s.seated && !s.couche && oeilRecu) p = [oeil[0], oeil[1] - (s.crouch ? 0.95 : 1.62), oeil[2]];
    if (this.chute && !rd) { this.chute = false; h.relever(); } if (rd) { if (!this.chute) { this.chute = true; h.placer(...p, yaw); const y = p[1]; h.chuter(rd.v, rd.flat, () => y); } else if (rd.t > (rd.flat ? 2.5 : 1.7)) h.relever(); }
    // vitesse réelle, mesurée dans le module quand on y marche
    const W = m ? m.root.computeWorldMatrix(true) : null, capM = W ? Math.atan2(W.m[8]!, W.m[10]!) : 0, libre = !s.seated && !rd && !s.couche; let q = p; if (W) { Vector3.TransformCoordinatesToRef(V.set(...p), W.invertToRef(I), V); q = [V.x, V.y, V.z]; }
    const T = this.suit, neuf = !libre || this.suivi !== m || Math.hypot(q[0] - T[0].x, q[1] - T[1].x, q[2] - T[2].x) > 1.6; if (neuf) T.forEach((k, i) => k.poser(q[i]!)); else T.forEach((k, i) => k.pas(q[i]!, dt)); this.suivi = libre ? m : undefined;
    if (libre && !s.saut && !s.nage && T[1].v < -1.5 && T[1].x < q[1]!) T[1].poser(q[1]!); // au sol, on ne le traverse pas : ce sont les genoux qui amortissent
    if (libre && !yeux && !neuf) { q = [T[0].x, T[1].x, T[2].x]; if (W) { Vector3.TransformCoordinatesToRef(V.set(...q), W, V); p = [V.x, V.y, V.z]; } else p = q; }
    // le regard mène, les épaules puis les pieds suivent ; en marche le corps s'aligne plus vite
    let vz = 0, vx = 0, tourne = 0; if (libre) {
      const but = yaw - capM, vite = Math.hypot(T[0].v, T[2].v); if (neuf || this.id === 'presentoir') { this.corps = [but, 0]; this.pivote = false; } let d = Math.atan2(Math.sin(but - this.corps[0]), Math.cos(but - this.corps[0]));
      if (yeux || vite > 0.4) this.pivote = true; else if (Math.abs(d) > 0.7) this.pivote = true; else if (Math.abs(d) < 0.06 && Math.abs(this.corps[1]) < 0.3) this.pivote = false;
      const r = ressort(-d, this.corps[1], this.pivote ? 0 : -d, yeux ? 22 : vite > 0.4 ? 9 : 7, dt), lim = yeux ? 0.5 : Math.PI, /* le corps tourne au plus à 500° par seconde : un demi-tour prend le temps d'un appui */ tour = yeux ? 99 : 8.7, r1 = clamp(r[1], -tour, tour); d = clamp(-r[0], -lim, lim); if (!yeux && !neuf) { const pas = clamp(but - d - this.corps[0] - 2 * Math.PI * Math.round((but - d - this.corps[0]) / (2 * Math.PI)), -tour * dt, tour * dt); d = Math.atan2(Math.sin(but - this.corps[0] - pas), Math.cos(but - this.corps[0] - pas)); } this.corps = [but - d, r1]; tourne = d; yaw = but - d + capM;
      const c = Math.cos(this.corps[0]), z = Math.sin(this.corps[0]); vz = T[0].v * z + T[2].v * c; vx = T[0].v * c - T[2].v * z;
    } else this.corps = [yaw - capM, 0];
    // un contact perdu le temps d'un pas de physique, en descente, n'est pas un saut
    const haut = this.air > 0 && !s.saut && !yeux && !m && a.sol ? p[1] - (a.sol(p[0], p[1], p[2]) ?? p[1]) : 0; // l'annonce du sol arrive un peu avant le corps
    this.air = (s.saut || haut > 0.05) && libre && !s.nage ? this.air + dt : 0;
    this.adosser(s.seated || !!s.couche);
    e.vitesse = vz; e.lateral = vx; e.accroupi = s.crouch && !s.seated; e.saut = this.air > 0 && (T[1].v > 1.2 || this.air > 0.14 || e.saut); e.eau = Math.max(0, s.eau ?? 0); e.nage = !!s.nage && !s.seated; e.vy = e.nage ? (s.vy ?? T[1].v) : e.saut ? s.vy || T[1].v : 0; e.lacet = yeux ? 0 : clamp((s.tete ?? 0) + tourne, -1.3, 1.3); e.tangage = yeux ? 0 : clamp(s.pitch, -1, 1); e.premierePersonne = yeux; e.socle = this.id === 'presentoir' || (!!m && !s.seated); { const f = a.sol, y = p[1]; e.sol = f && libre && !m && !e.nage && d < 25 ? (x, z) => f(x, y, z) ?? y : null; } // chaque pied se pose sur le vrai sol : pente, marche, trottoir
    // siège : hauteur au-dessus du plancher, orientation complète du véhicule
    let vol: typeof e.volant = null; const L = s.seated && m ? m.lay : null; if (L && W) {
      const S = a.soi && a.siege >= 0 ? L.seats[a.siege] : L.seats.reduce((x, y) => (Math.hypot(y.x - q[0], y.z - q[2]) < Math.hypot(x.x - q[0], x.z - q[2]) ? y : x), L.seats[0]!);
      if (S) { const u = Vector3.TransformCoordinates(new Vector3(S.x, L.floorY, S.z), W), E = m!.root.absoluteRotationQuaternion.multiply(Quaternion.RotationYawPitchRoll(S.yaw, 0, 0)).toEulerAngles(); p = [u.x, u.y, u.z]; yaw = E.y; tangue = E.x; roule = E.z; if (yeux) { /* en virage la tête part vers l'extérieur : le buste s'incline autour du bassin, qui reste calé dans le siège */ const o = Vector3.TransformCoordinates(new Vector3(...oeil), W.clone().invert()), x = (o.x - S.x) * Math.cos(S.yaw) - (o.z - S.z) * Math.sin(S.yaw); roule -= Math.atan(clamp(x, -0.09, 0.09) / 0.66) * 0.8; } e.siege = (S.y - L.floorY) / h.taille; const toit = (S as { plafond?: number }).plafond; /* sous nos yeux, le buste s'incline jusqu'à ce que les cuisses reposent sur l'assise, au lieu de s'y enfoncer */ e.plafond = yeux ? (S.y - L.floorY + 0.66) / h.taille + h.anim.crane + 0.04 : !toit ? 0 : (toit - L.floorY) / h.taille; this.couvrir(!toit || toit - S.y - 0.03 > h.hauteurAssise - 0.1 + h.hautChapeau); if ((a.soi ? a.siege === 0 : s.driver) && m!.volant) vol = { centre: [0, 0, 0], axe: [0, 0, 0], rayon: (m!.rayonVolant ?? (S as { rayonVolant?: number }).rayonVolant ?? 0.19) / h.taille, angle: 0 }; }
    } else { e.siege = 0.45; e.plafond = 0; if (!s.seated) this.couvrir(true); }
    if (s.seated !== this.assis) { this.assis = s.seated; this.off = null; } e.assis = s.seated;
    if (!rd) { R.position.set(...p); R.rotation.set(tangue, yaw, roule); }
    // à la première personne, les yeux du corps viennent sous la caméra ; le balancement de la tête est filtré, le buste reste calme
    if (yeux) {
      const y = h.yeuxLocaux(), k = this.off ? 1 - Math.exp(-dt * (this.seuil || h.anim.enTransit ? 40 : s.nage || s.crouch ? 6 : 2.5)) : 1; this.off ??= [...y]; for (let i = 0; i < 3; i++) this.off[i] = this.off[i]! + (y[i]! - this.off[i]!) * k;
      const o = this.off, loin = vol && L ? (m!.volant!.parent as TransformNode).position.z - L.seats[Math.max(0, a.siege)]!.z : 0, /* volant très en avant : le buste se rapproche de lui */ recul = s.seated ? 0.05 - clamp((loin - 0.54) * 1.1, 0, 0.07) : 0.07; R.scaling.setAll(h.taille); R.position.set(0, 0, 0); const M = R.computeWorldMatrix(true), t = Vector3.TransformCoordinates(V.set(o[0], o[1], o[2] + recul), M); R.position.set(oeil[0] - t.x, s.seated || s.nage || s.couche || this.seuil || h.anim.enTransit ? oeil[1] - t.y : p[1] + this.basPx, oeil[2] - t.z);
    }
    if (yeux && !s.seated && !s.nage) { const b = s.crouch && !this.seuil && !h.anim.enTransit ? clamp(oeil[1] - 0.06 - (p[1] + h.yeuxLocaux()[1] * h.taille), -0.08, 0.08) : 0; this.basPx += (b - this.basPx) * (1 - Math.exp(-dt * 8)); }
    const inv = R.computeWorldMatrix(true).invertToRef(new Matrix()), ici = (w: Vec3): Vec3 => { const t = Vector3.TransformCoordinates(new Vector3(...w), inv); return [t.x, t.y, t.z]; };
    if (vol && m) {
      const co = m.volant!.parent as TransformNode; co.computeWorldMatrix(true); const c = co.getAbsolutePosition(), k = Vector3.TransformNormal(Vector3.TransformNormal(m.axe, W!), inv).normalize(); this.angle += (m.motion.steer * 4.3 - this.angle) * (1 - Math.exp(-dt * 13)); if (!yeux) m.volant!.rotation.z = -this.angle;
      vol.centre = ici([c.x, c.y, c.z]); vol.axe = [-k.x, -k.y, -k.z]; vol.angle = -m.volant!.rotation.z; vol.corne = !!m.motion.corne;
    } e.volant = yeux && this.venue < 0.25 ? null : vol;
    { const P = vol && m?.ent.spec.modele ? PEDALES[m.ent.spec.modele] : null, au = (i: 0 | 1 | 2): Vec3 => { const w = Vector3.TransformCoordinates(new Vector3(...patin(P!, i, m!.appuis[i])), W!); return ici([w.x, w.y, w.z]); }; e.pedales = P ? { p: [au(0), au(1), au(2)], appui: m!.appuis } : null; }
    this.tenirPortiere(dt, e, ici); e.presse = yeux ? !!a.presse : s.seated ? (m?.motion.speed ?? 0) > 0.8 : Math.hypot(e.vitesse, e.lateral) > 0.9 && !!h.anim.enTransit;
    // objets et gestes
    const o = a.objet, gros = !!o && (o.deux ?? Math.max(...o.taille) > 0.22); e.porte = o?.moteur || yeux || s.seated ? false : o ? (gros ? 'gros' : 'petit') : s.holding ? 'petit' : false; e.largeur = o ? Math.min(0.75, o.largeur || o.taille[0] * Math.min(1, 1.1 / Math.max(...o.taille))) : 0.4; e.saisie = null;
    if (yeux && o && !o.moteur && a.tenu && this.venue >= 0.25) { const D = a.camera.getDirection(Vector3.RightReadOnly), k = Math.min(1, 0.34 / Math.max(...o.taille)), l = Math.max(0.03, (Math.max(o.taille[0], o.taille[2]) * k) / 2) + (gros ? 0 : 0.02), pt = (g: number): Vec3 => ici([a.tenu!.x + D.x * l * g, a.tenu!.y + D.y * l * g, a.tenu!.z + D.z * l * g]); const m = (v: Vector3): Vec3 => ici([v.x, v.y, v.z]); e.saisie = gros && a.flancs ? { g: m(a.flancs.g), d: m(a.flancs.d) } : { g: gros ? pt(-1) : null, d: a.flancs ? m(a.flancs.d.add(D.scale(0.027))) : pt(1) }; const sens = (v: Vector3): Vec3 => { const t = Vector3.TransformNormal(v, inv).normalize(); return [t.x, t.y, t.z]; }; if (a.feuille && a.haut) e.saisie.feuille = [sens(D), sens(a.feuille), sens(a.haut)]; if (!gros && a.haut) { const n = sens(D), y = sens(a.haut); e.saisie.x = [n[1] * y[2] - n[2] * y[1], n[2] * y[0] - n[0] * y[2], n[0] * y[1] - n[1] * y[0]]; e.saisie.n = [-n[0], -n[1], -n[2]]; } }
    if (s.emote !== this.emote) { this.emote = s.emote; if (s.emote === 'boire' && !(yeux && o) && !gros) h.jouer('boire'); } this.trinquer(dt, s.emote === 'boire' && !o && !rd, a.ambiance); if (this.temps && (this.temps.t -= dt) <= 0) this.temps = null;
    { const u = s.duo && !s.seated && !rd && !s.couche && !s.nage ? s.duo : null; h.anim.duo(u ? `${u.geste}_${u.role}` : null, u?.t, !!u && !!(GESTES_DUO[u.geste] as GesteDuo).buste); if (u) h.anim.ami = a.ami ?? null; }
    e.geste = s.couche ? 'dormir' : s.seated && s.emote === 'danse' ? null : o?.moteur ? 'pousser' : s.emote ? (GESTES[s.emote] ?? null) : this.temps?.g ?? null; e.cible = this.temps?.cible && !s.emote ? ici(this.temps.cible) : null; e.lit = 0; e.creux = !!s.creux;
    for (const x of this.coups.splice(0)) h.jouer(x.n, { largeur: x.largeur, ...(x.cible && { cible: ici(x.cible) }) });
    this.etiquette(a, p, s, d);
  }
  /** L'autre, dans un geste à deux. */ get partenaire() { return this.s?.duo?.avec ?? null; }
  /** Boire sans rien tenir : une tasse sort de la poche le temps d'une gorgée. */
  private tasse: ItemView | null = null;
  private trinquer(dt: number, oui: boolean, ambiance: number) {
    if (!oui) { this.tasse?.root.setEnabled(false); return; }
    if (!this.tasse) { const v = (this.tasse = new ItemView(this.c, 'tasse-' + this.id)), l = { at: 'main' as const, player: this.id }; v.set({ id: 'tasse-' + this.id, type: 'item', rev: 0, def: 'tasse', owner: null, state: { on: false, open: false, feet: false }, loc: l, color: itemDef('tasse').color, tag: { origin: '', km: 0, restored: 0, signed: [] } } satisfies ItemEnt, this.main); v.root.position.set(0, -itemDef('tasse').size[1] / 2, 0); for (const m of v.meshes) m.isPickable = false; }
    this.tasse.root.setEnabled(true); this.tasse.tick(dt, ambiance, 1);
  }
  /** Après l'animation : ce que tiennent les mains les suit. */
  apres() {
    const h = this.h; if (!h || !this.root.isEnabled()) return; const M = h.racine.getWorldMatrix(), G = Vector3.TransformCoordinates(h.prise('g').position, M), D = Vector3.TransformCoordinates(h.prise('d').position, M); this.main.position.copyFrom(D); Quaternion.RotationYawPitchRollToRef(h.racine.rotation.y, 0, 0, this.main.rotationQuaternion!);
    Vector3.CenterToRef(G, D, this.prise.position); this.prise.rotationQuaternion!.copyFrom(this.main.rotationQuaternion!);
    // ce qui tient dans une main penche avec elle : une tasse se vide vers la bouche
    this.main.rotationQuaternion!.copyFrom(h.prise('d').absoluteRotationQuaternion);
    const v = this.sac; if (!v) return; const oui = !this.adosse && !h.etat.premierePersonne && this.pres; v.root.setEnabled(oui); if (!oui) return; for (const m of v.meshes) m.isPickable = false;
    const { p, q } = h.dos(), n = this.appui; Vector3.TransformCoordinatesToRef(new Vector3(...p), M, n.position); Quaternion.RotationYawPitchRoll(h.racine.rotation.y, h.racine.rotation.x, h.racine.rotation.z).multiplyToRef(new Quaternion(...q), n.rotationQuaternion!);
  }
  /** Un nom ne s'affiche que si l'on regarde la personne. */
  private etiquette(a: Autour, p: Vec3, s: PlayerPose, d: number) {
    if (!this.tag) return; const eye = a.oeil, v = a.camera.getForwardRay(1).direction, face = ((p[0] - eye[0]) * v.x + (p[1] + 1 - eye[1]) * v.y + (p[2] - eye[2]) * v.z) / Math.max(d, 0.1), on = !a.soi && !!this.tagKey && d < 25 && d > 1 && face > 0.996; this.tag.setEnabled(on); if (!on) return;
    const z = clamp(d * 0.075, 0.55, 9), t = this.avatar!.taille; this.tag.scaling.setAll(z); this.tag.position.set(p[0], p[1] + (s.seated ? 1.45 + (d > 14 ? 0.7 : 0) : s.ragdoll?.flat ? 1.2 : s.couche ? 0.7 : t + 0.25) + z * 0.1, p[2]); const m = this.tag.material as StandardMaterial; m.alpha = 1 - smooth(40, 60, d); (m.emissiveTexture as DynamicTexture).level = 1.15 / Math.max(0.05, a.exposition);
  }
  all(): Mesh[] { return this.h?.maillages ?? []; }
  dispose() { this.fini = true; if (this.h) { this.ombres(this.h, false); this.h.dispose(); this.h = null; } this.tasse?.dispose(); this.tag?.material?.dispose(true, true); this.tag?.dispose(); this.root.dispose(); }
}
