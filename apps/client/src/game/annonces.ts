/**
 * Annonces dans le monde : papiers épinglés aux panneaux d'affichage et au mur des halles, notes trouvées dans les carcasses, fret entendu à la CB.
 * On lit le papier, on le décroche. Aucune fenêtre : le contenu vient du serveur, qui reste seul juge.
 */
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import { estRoute, GESTES_QUETE, toutesLa, PAS_REPARATION, rondPrime, usureDe, type ItemEnt, type Offre, type Travail, type Vec3, type VueRoute, type VueTravaux } from '@roader/content';
import { arrivee, cadre, cantonDe, halle, MURS_HALLE, PONTS, actif, surMur } from '@roader/world';
import type { Act } from '@roader/protocol';
import type { Pick } from '../render/api.ts';
import type { Choice } from './interact.ts';
import type { Aim } from './placement.ts';
import { prechargerObjet } from '../render/entities/catalogue.ts';
import { peindreRegion } from './carte-murale.ts';
import { consigne, consigneQuete, type Consigne } from './consignes.ts';
import { Depots } from './depot.ts';
import { ui } from '../ui/store.ts';
import { direCommande } from '../ui/commandes.ts';

/** Ce que le jeu sait du joueur, pour lui dire où il en est. */
export interface Etat { seat: number | null; aboard: boolean; speed: number; cap: number; convoi: readonly string[]; items: Map<string, ItemEnt>; ou(module: string): Vec3 | null }

const L = 1024, H = 696, LARGE = 1.5, HAUT = 1.02, MAIN = '"Segoe Print","Bradley Hand","Noto Sans",sans-serif', SANS = '"Roader Sans","Noto Sans",sans-serif';
/** Place de chaque papier sur la planche, en pixels : centre, taille, inclinaison. */
const PAPIERS = [[178, 176, 316, 312, -0.025], [512, 170, 316, 300, 0.02], [846, 180, 316, 316, -0.012], [178, 522, 316, 300, 0.018], [512, 526, 316, 304, -0.022], /* à plusieurs */ [846, 524, 316, 312, 0.012]] as const, TONS = ['#f3ead2', '#efe3bf', '#e9eef0', '#f4e6d8', '#eef0dc', '#f6e2a8'], QUETE = 5;
interface Papier { titre: string; texte: string; prime: number; pris: boolean; /** peu de mots, écrits plus gros */ gros?: boolean }
interface Planche { p: Vec3; yaw: number; quoi: 'annonces' | 'carte'; w: number; h: number; pont?: string; panneau?: true }
const plat = (a: ArrayLike<number>, b: ArrayLike<number>) => Math.hypot(a[0]! - b[0]!, a[2]! - b[2]!);

export interface Regard { pick: Pick | null; held: ItemEnt | null; seat: number | null; aboard: string | null; speed: number; pos: Vec3; cap: number; items: Map<string, ItemEnt> }
export class Annonces {
  vue: VueTravaux | null = null; private cb: { id: string; text: string; until: number } | null = null; private planches: Planche[] = []; private feuilles: Mesh[] = []; private matiere: PBRMaterial; private tex: DynamicTexture; private murs = new Map<string, Mesh[]>(); private montre = ''; private quand = 0; /** planches où les papiers se lisent en ce moment */ private pres: Planche[] = [];
  constructor(private scene: Scene, private agir: (a: Act, son?: string) => void, private ouvrir: () => void, private panneaux: () => readonly { x: number; y: number; z: number; yaw: number }[], private coffrets: () => readonly { x: number; z: number }[] = () => [], private etat: () => Etat | null = () => null, /** personne que l'on a en face */ private face: () => { id: string; nom: string } | null = () => null) {
    this.depots = new Depots(scene);
    this.tex = new DynamicTexture('annonces', { width: L, height: H }, scene, true); this.tex.anisotropicFilteringLevel = 8; this.tex.hasAlpha = true; const m = this.mat('annonces'); m.albedoTexture = this.tex; m.transparencyMode = 1; m.alphaCutOff = 0.5; /* du papier : il ne rend que la lumière reçue, celle du jour et des lampes proches */
    this.matiere = m;
  }
  /** Réglette sous l'auvent des tableaux, allumée du soir au matin : elle éclaire les papiers, et eux seuls. */
  private reglettes: Mesh[] = []; private tube: PBRMaterial | null = null;
  private eclairer() {
    const h = ui.get().hour, n = Math.max(0, Math.min(1, Math.max(h - 18.8, 6.9 - h))), l = this.pres.filter((q) => q.panneau); if (n > 0) this.matiere.emissiveTexture = this.tex; this.matiere.emissiveColor.set(0.014 * n, 0.0115 * n, 0.008 * n);
    this.tube ??= (() => { const m = this.mat('reglette', '#d8d2c0'); m.roughness = 0.5; return m; })(); this.tube.emissiveColor.set(0.14 * n, 0.115 * n, 0.075 * n); l.forEach((a, k) => { const f = this.reglettes[k] ??= (() => { const b = CreateBox('reglette', { width: 0.86, height: 0.028, depth: 0.045 }, this.scene); b.material = this.tube; b.isPickable = false; return b; })(); f.setEnabled(true); f.position.set(a.p[0] + Math.sin(a.yaw) * 0.1, a.p[1] + HAUT / 2 + 0.035, a.p[2] + Math.cos(a.yaw) * 0.1); f.rotation.y = a.yaw; }); for (const [k, f] of this.reglettes.entries()) if (k >= l.length) f.setEnabled(false);
  }
  private feuille(k: number) { return this.feuilles[k] ??= (() => { const f = CreatePlane('annonces', { width: LARGE, height: HAUT }, this.scene); f.material = this.matiere; f.isPickable = false; f.setEnabled(false); f.receiveShadows = true; return f; })(); }
  private mat(n: string, hex = '#ffffff') { const m = new PBRMaterial(n, this.scene); m.albedoColor = Color3.FromHexString(hex).toLinearSpace(); m.metallic = 0; m.roughness = 0.85; m.maxSimultaneousLights = 7; /* soleil, phares et lampes de véhicule passent avant les lampadaires : à quatre, un tableau reste noir sous son applique */ return m; }
  private depots: Depots; private consignes = new Map<string, Consigne>(); private dites = new Map<string, string>(); /** étapes d'une quête déjà dites : reprendre une caisse n'est pas une nouvelle étape */ private ditesQuete = new Set<string>(); private publie = ''; /** étape à dire, dès que le titre du lieu s'est effacé */ private aDire: { id: string; t: number } | null = null;
  /** Étape de chaque travail en poche, dite une fois quand elle change près du but, et répétée au carnet et au GPS. */
  private guider(oeil: Vec3) {
    const v = this.vue, e = this.etat(); this.depots.montrer(v?.places ?? [], oeil); if (!v || !e) return; const n = new Map<string, Consigne>();
    for (const t of v.miens) {
      const charge = t.module ? [e.ou(t.module)] : t.objets.map((id) => { const i = e.items.get(id), l = i?.loc; if (!l) return null; if (l.at === 'module') return e.ou(l.module); return l.at === 'monde' ? l.p : l.at === 'main' ? oeil : null; });
      const c = consigne(t, { pos: oeil, cap: e.cap, place: e.seat === 0 ? 'volant' : e.seat !== null || e.aboard ? 'bord' : 'pied', arrete: Math.abs(e.speed) < 0.6, charge, attelee: !!t.module && e.convoi.includes(t.module), touche: { secondaire: direCommande('secondaire'), photo: direCommande('photo') }, marque: v.places?.find((p) => p.id === t.o.id)?.p ?? null, armoire: this.coffrets().some((q) => plat([q.x, 0, q.z], t.o.vers.p) < t.o.vers.r + 30) });
      n.set(t.o.id, c); if (this.dites.get(t.o.id) !== c.phase) { const avant = this.dites.get(t.o.id); this.dites.set(t.o.id, c.phase); if (c.phase === 'la' || c.phase === 'manque' && avant || c.phase === 'revenir') this.aDire = { id: t.o.id, t: performance.now() }; }
    }
    if (v.quete) { const id = v.quete.q.o.id, c = consigneQuete(v.quete, { pos: oeil, place: e.seat === 0 ? 'volant' : e.seat !== null || e.aboard ? 'bord' : 'pied', arrete: Math.abs(e.speed) < 0.6 }), etape = v.quete.but + c.phase + toutesLa(v.quete.q); n.set(id, c); if (this.dites.get(id) !== etape) { this.dites.set(id, etape); if ((c.gps === 'Vous y êtes' || c.phase === 'revenir') && !this.ditesQuete.has(id + etape)) { this.ditesQuete.add(id + etape); this.aDire = { id, t: performance.now() }; } } }
    for (const k of this.dites.keys()) if (!n.has(k)) this.dites.delete(k); this.consignes = n; if (this.aDire && performance.now() - this.aDire.t > 900 && !document.querySelector('.roader-ui .lieu')) { const c = n.get(this.aDire.id); this.aDire = null; if (c && c.phase !== 'route' && (c.phase !== 'chercher' || c.gps === 'Vous y êtes')) ui.toast(c.court ?? c.phrase, undefined, v.quete ? 'quete' : undefined); }
    const cle = JSON.stringify([...n]); if (cle !== this.publie) { this.publie = cle; ui.set({ consignes: Object.fromEntries(n) }); }
  }
  recevoir(v: VueTravaux) { this.vue = v; this.montre = ''; for (const o of v.tableau?.offres ?? []) if (o.fret) prechargerObjet(o.fret.def); if (v.tableau?.quete && !estRoute(v.tableau.quete) || v.quete) prechargerObjet('caisse_bois'); }
  entendre(id: string, text: string, until: number) { this.cb = { id, text, until }; }
  /** Halles proches : une planche de liège et une carte sur le mur qui regarde la route. */
  private halles() {
    for (const [id, l] of this.murs) if (!PONTS.some((p) => p.id === id)) { for (const m of l) m.dispose(false, true); this.murs.delete(id); }
    for (const p of PONTS) if (!this.murs.has(p.id)) {
      const H = halle(p); if (!H) continue; const faire = (quoi: keyof typeof MURS_HALLE, c: string, bord: string) => { const q = MURS_HALLE[quoi], b = CreateBox('cadre ' + quoi, { width: q.w + 0.1, height: q.t + 0.1, depth: 0.045 }, this.scene), f = CreatePlane('fond ' + quoi, { width: q.w, height: q.t }, this.scene); b.material = this.mat('cadre', bord); f.material = this.mat('fond ' + quoi, c); const l = surMur(p, H, quoi); b.position.set(...l.p); b.rotation.y = l.yaw + Math.PI; f.parent = b; f.position.z = -0.024; b.isPickable = f.isPickable = false; b.receiveShadows = f.receiveShadows = true; return [b, f] as const; };
      const a = faire('annonces', '#a97f52', '#5a3f28'), d = faire('dedans', '#a97f52', '#5a3f28'), c = faire('carte', '#ffffff', '#6b4a2e'); this.murs.set(p.id, [...a, ...d, ...c]); void peindreRegion(this.scene, [p.x, p.z]).then((t) => { const m = c[1].material as PBRMaterial | null; if (m && !c[1].isDisposed()) m.albedoTexture = t; else t.dispose(); });
    }
  }
  /** Quatre fois par seconde : planches connues, et les mêmes papiers sur toutes celles du lieu. Une planche vide ferait croire qu'il n'y a rien. */
  update(oeil: Vec3) {
    const t = performance.now(); if (t < this.quand || !actif) return; this.quand = t + 250; this.guider(oeil); this.halles(); const l: Planche[] = [];
    for (const p of PONTS) if (plat([p.x, 0, p.z], oeil) < 60) for (const quoi of ['annonces', 'dedans', 'carte'] as const) { const q = MURS_HALLE[quoi], H = halle(p); if (H) l.push({ quoi: quoi === 'carte' ? 'carte' : 'annonces', ...surMur(p, H, quoi, 0.03), w: q.w, h: q.t, pont: p.id }); }
    for (const o of this.panneaux()) if (Math.hypot(o.x - oeil[0], o.z - oeil[2]) < 60) l.push({ quoi: 'annonces', p: [o.x + Math.sin(o.yaw) * 0.075, o.y + 1.38, o.z + Math.cos(o.yaw) * 0.075] /* devant les vieilles affiches, qui gondolent */, yaw: o.yaw, w: LARGE, h: HAUT, panneau: true });
    this.planches = l; const T = this.vue?.tableau; this.pres = T ? l.filter((q) => q.quoi === 'annonces').sort((u, v) => plat(u.p, oeil) - plat(v.p, oeil)).slice(0, 4) : []; for (const [k, f] of this.feuilles.entries()) if (k >= this.pres.length) f.setEnabled(false); this.eclairer(); if (!this.pres.length || !T) return;
    this.pres.forEach((a, k) => { const f = this.feuille(k); f.setEnabled(true); f.position.set(a.p[0] + Math.sin(a.yaw) * 0.006, a.p[1], a.p[2] + Math.cos(a.yaw) * 0.006); f.rotation.y = a.yaw + Math.PI; });
    const l6: (Papier | undefined)[] = PAPIERS.slice(0, QUETE).map((_, k) => { const o = T.offres[k]; return o && { titre: o.titre, texte: o.texte, prime: this.prime(o), pris: this.pris(o) }; }), Q = T.quete; if (Q) l6[QUETE] = { titre: Q.titre, texte: Q.texte, prime: Q.prime, pris: !!this.vue?.pris.includes(Q.id), gros: true }; const cle = JSON.stringify([T.lieu, l6]); if (cle !== this.montre) { this.montre = cle; this.peindre(l6); }
  }
  private pris = (o: Offre) => !!this.vue?.pris.includes(o.id) && (this.vue.miens.some((t) => t.o.id === o.id) || !['reparer', 'photo', 'convoi'].includes(o.genre));
  /** Ce que la course rapportera vraiment ici, si souvent déjà payé dans le coin. */
  private prime(o: Offre) { const n = this.vue?.usure[cantonDe(o.genre === 'remorque' ? o.vers : o.de)] ?? 0; return n > 1 ? Math.max(1, Math.round(o.prime * usureDe(n))) : rondPrime(o.prime); }
  private peindre(l: (Papier | undefined)[]) {
    const g = this.tex.getContext() as CanvasRenderingContext2D; g.clearRect(0, 0, L, H); PAPIERS.forEach(([x, y, w, h, a], k) => {
      const o = l[k]; if (!o) return; g.save(); g.translate(x, y); g.rotate(a); const pris = o.pris;
      if (pris) { g.fillStyle = TONS[k]!; g.beginPath(); g.moveTo(-26, -h / 2); g.lineTo(28, -h / 2); g.lineTo(17, -h / 2 + 30); g.lineTo(3, -h / 2 + 22); g.lineTo(-15, -h / 2 + 34); g.fill(); } else {
        g.fillStyle = 'rgb(70,52,34)'; g.fillRect(-w / 2 + 5, -h / 2 + 6, w, h); g.fillStyle = TONS[k]!; g.fillRect(-w / 2, -h / 2, w, h); g.textAlign = 'left'; g.fillStyle = '#2b2a2e'; let v = -h / 2 + 62;
        const lignes = (s: string, police: string, pas: number, max: number) => { g.font = police; let ligne = '', n = 0; for (const m of s.split(' ')) { if (ligne && g.measureText(ligne + ' ' + m).width > w - 44) { g.fillText(ligne, -w / 2 + 22, v); v += pas; ligne = m; if (++n >= max) return; } else ligne = ligne ? ligne + ' ' + m : m; } g.fillText(ligne, -w / 2 + 22, v); v += pas; };
        lignes(o.titre, `800 31px ${SANS}`, 35, 2); v += 4; g.fillStyle = '#28437a'; const t = o.gros ? [33, 30, 27, 25].find((c) => { g.font = `400 ${c}px ${MAIN}`; let n = 1, li = ''; for (const m of o.texte.split(' ')) { if (li && g.measureText(li + ' ' + m).width > w - 44) { n++; li = m; } else li = li ? li + ' ' + m : m; } return n * c * 1.2 < 166; }) ?? 25 : 25; lignes(o.texte, `400 ${t}px ${MAIN}`, Math.round(t * 1.22), 5); g.fillStyle = '#a3341f'; g.font = `800 34px ${SANS}`; g.textAlign = 'right'; g.fillText(`${o.prime} crédits`, w / 2 - 20, h / 2 - 18);
      }
      g.fillStyle = '#8f2f22'; g.beginPath(); g.arc(0, -h / 2 + 15, 9, 0, 7); g.fill(); g.fillStyle = '#e5a396'; g.beginPath(); g.arc(-3, -h / 2 + 12, 3, 0, 7); g.fill(); g.restore();
    }); this.tex.update();
  }
  /** Papier ou carte murale dans l'axe du regard. Calcul direct : les maillages du décor ne se visent pas. */
  viser(aim: Aim | null, e: Vec3, d: Vec3, portee: number): Aim | null {
    for (const b of this.planches) {
      const n: Vec3 = [Math.sin(b.yaw), 0, Math.cos(b.yaw)], face = d[0] * n[0] + d[2] * n[2]; if (face > -0.2) continue; const t = ((b.p[0] - e[0]) * n[0] + (b.p[2] - e[2]) * n[2]) / face; if (t < 0 || t > portee || aim && aim.dist < t - 0.45) continue;
      const q: Vec3 = [e[0] + d[0] * t, e[1] + d[1] * t, e[2] + d[2] * t], c = Math.cos(b.yaw + Math.PI), s = Math.sin(b.yaw + Math.PI), x = (q[0] - b.p[0]) * c - (q[2] - b.p[2]) * s, y = q[1] - b.p[1]; if (Math.abs(x) > b.w / 2 || Math.abs(y) > b.h / 2) continue;
      let what = b.quoi === 'carte' ? 'carte-garage' : ''; if (this.pres.includes(b)) { const px = (x / LARGE + 0.5) * L, py = (0.5 - y / HAUT) * H, k = PAPIERS.findIndex(([X, Y, w, h]) => Math.abs(px - X) < w / 2 && Math.abs(py - Y) < h / 2); if (k >= 0 && (k === QUETE ? this.vue?.tableau?.quete : this.vue?.tableau?.offres[k])) what = 'annonce:' + k; }
      if (what) return { p: q, n, dist: t, pick: { t: 'lieu', what } as Pick };
    }
    return aim;
  }
  /** Ajoute au choix du regard ce que les travaux permettent ici et maintenant. */
  choisir(c: Choice, x: Regard): Choice {
    const v = this.vue; if (!v) return c; const w = x.pick, act = (label: string, ordre: 'prendre' | 'finir' | 'refaire', id: string, son = 'page') => ({ label, run: () => this.agir({ k: 'travail', ordre, id }, son) });
    const q = this.quete(c, x); if (q) return q;
    if (w?.t === 'lieu' && w.what.startsWith('annonce:')) { const o = v.tableau?.offres[+w.what.slice(8)]; if (!o) return { primary: null, secondary: null, pick: null }; return this.pris(o) ? { primary: null, secondary: null, pick: null, info: v.miens.some((t) => t.o.id === o.id) ? 'Celle-ci est dans votre poche' : 'Déjà prise' } : { primary: act('Décrocher l’annonce', 'prendre', o.id), secondary: null, pick: null }; }
    if (w?.t === 'lieu' && w.what === 'carte-garage' && x.items && !this.depart(x.pos)) return { primary: { label: 'Étudier la carte murale', run: this.ouvrir }, secondary: null, pick: null };
    if (w?.t === 'lieu' && !x.held) { const o = v.notes.find((q) => q.id.endsWith('|' + w.what.replace(/^epave_/, 'epave-'))); if (o && !v.pris.includes(o.id)) return { ...c, primary: act('Garder la note du pare-soleil', 'prendre', o.id), secondary: c.primary, info: `${o.titre}. ${o.texte} ${this.prime(o)} crédits` }; }
    for (const t of v.miens) { const f = this.fin(t, x); if (f) return f(c); }
    // à pied sur place, sans rien viser d'utile : la phrase reste sous les yeux
    if (x.seat === null && !c.primary && !c.info) for (const t of v.miens) { const k = this.consignes.get(t.o.id); if (k?.phase === 'la') { c = { ...c, info: k.phrase }; break; } }
    // colis abîmés, revenus au départ : en les regardant, eux ou ce qui les porte, on en reprend des neufs
    for (const t of v.miens) if (t.o.fret && t.pret && t.etat < 0.995 && x.seat === null && !x.aboard && plat(x.pos, t.o.de.p) < arrivee(t.o.de)) {
      const i = w?.t === 'item' ? x.items.get(w.id) : null, m = !x.held && w && 'module' in w ? w.module : null; if (i?.fret?.travail === t.o.id || x.held?.fret?.travail === t.o.id || m && [...x.items.values()].some((q) => q.fret?.travail === t.o.id && q.loc.at === 'module' && q.loc.module === m)) return { ...c, secondary: act(t.o.fret.n > 1 ? 'Reprendre des colis neufs' : 'Reprendre une charge neuve', 'refaire', t.o.id) };
    }
    if (this.cb && x.seat === 0) { if (performance.now() > this.cb.until || v.miens.length) this.cb = null; else if (!c.secondary || /la radio$/.test(c.secondary.label)) /* le bouton de la radio attend que l'annonce soit passée */ return { ...c, secondary: act('Répondre au fret', 'prendre', this.cb.id, 'radio-ondes') }; }
    return c;
  }
  private invites = new Map<string, number>();
  /** Quête à plusieurs : répondre à une invitation, décrocher le papier, tenir un contact, inviter qui l'on regarde. */
  private quete(c: Choice, x: Regard): Choice | null {
    const v = this.vue!, w = x.pick, Q = v.quete, R = v.route, t = performance.now(), inv = v.invitations?.[0]; if (inv && !Q && !R && Math.abs(x.speed) < 8) { const rep = (ordre: 'rejoindre' | 'refuser') => () => this.agir({ k: 'quete', ordre, id: inv.id }, 'page'); return { primary: { label: `Rejoindre l’équipe de ${inv.nom}`, run: rep('rejoindre') }, secondary: { label: 'Non merci', run: rep('refuser') }, pick: null, info: `${inv.titre}. L’équipe verra où en sont vos caisses` }; }
    if (w?.t === 'lieu' && w.what === 'annonce:' + QUETE) { const o = v.tableau?.quete, seul = { primary: null, secondary: null, pick: null }; if (!o) return seul; if (v.pris.includes(o.id)) return { ...seul, info: (Q?.q.o.id ?? R?.id) === o.id ? 'Celle-ci est à votre équipe' : 'Une autre équipe s’en charge' }; return Q || R ? { ...seul, info: 'Votre équipe a déjà une quête' } : { ...seul, primary: { label: estRoute(o) ? 'Décrocher, seul ou à plusieurs' : 'Décrocher pour une équipe', run: () => this.agir({ k: 'quete', ordre: 'prendre', id: o.id }, 'page') } }; }
    if (R) return this.feuilleTenue(c, x, R);
    if (!Q || x.seat !== null || x.aboard) return null; const i = w?.t === 'item' ? x.items.get(w.id) : null;
    if (i?.fret?.travail === Q.q.o.id && !x.held && toutesLa(Q.q)) { const a = Q.attente, lot = Q.q.caisses.find((k) => k.id === i.id)?.lot, qui = a && a.par !== ui.get().me?.id ? Q.noms[a.par] ?? 'Quelqu’un' : null, info = qui && a!.lot !== lot ? `${qui} tient l’autre lot` : qui ? `${qui} tient déjà ce lot. Prenez l’autre : ${Q.q.o.lots[lot ? 0 : 1]}` : `Contact ${Q.q.pas + 1} sur ${GESTES_QUETE}. Une personne à chaque lot, en même temps`; return { ...c, primary: { label: `Tenir le contact : ${Q.q.o.lots[lot ?? 0]}`, run: () => this.agir({ k: 'quete', ordre: 'geste', id: Q.q.o.id, item: i.id }, 'outil') }, /* rien d'autre sous la main : ouvrir la caisse par erreur ferait manquer le contact */ secondary: null, info }; }
    if (w || x.held) return null; return this.proposer(c, Q.q.o.id, Q.q.equipe);
  }
  private proposer(c: Choice, id: string, equipe: readonly string[]): Choice | null { const f = this.face(), t = performance.now(); if (!f || equipe.includes(f.id) || t < (this.invites.get(f.id) ?? 0)) return null; return { ...c, primary: { label: `Proposer la quête à ${f.nom}`, run: () => { this.invites.set(f.id, t + 120_000); this.agir({ k: 'quete', ordre: 'inviter', id, joueur: f.id }, 'page'); } } }; }
  /** Route effacée : la feuille en main, on demande si c'est bien ici ; rien ne dit d'avance qu'on approche. */
  private feuilleTenue(c: Choice, x: Regard, R: VueRoute): Choice | null {
    if (x.seat !== null || x.aboard) return null; if (x.held?.fret?.travail === R.id) return x.held.fret.feuille === 'c' || Math.abs(x.speed) > 0.6 ? null : { ...c, secondary: { label: 'C’est ici', garde: true, run: () => this.agir({ k: 'quete', ordre: 'comparer', id: R.id, item: x.held!.id }, 'page') } }; return x.pick || x.held ? null : this.proposer(c, R.id, R.equipe);
  }
  private depart = (p: Vec3) => { const g = PONTS.find((q) => q.id === 'garage'); return !!g && plat([g.x, 0, g.z], p) < 40; };
  /** Le geste qui termine ce travail, s'il est possible d'ici. */
  private fin(t: Travail, x: Regard): ((c: Choice) => Choice) | null {
    const o = t.o, la = plat(x.pos, o.vers.p) < arrivee(o.vers), faire = (label: string) => ({ label, run: () => this.agir({ k: 'travail', ordre: 'finir', id: o.id }, 'reussite') }); if (!la || Math.abs(x.speed) > 0.6) return null; const w = x.pick;
    // assis, à l'arrêt : tout est là, on remet sans descendre
    if (x.seat !== null && (o.fret || o.remorque)) return this.consignes.get(o.id)?.phase === 'la' ? (c) => ({ ...c, secondary: faire(o.fret ? `Livrer ${o.fret.nom}` : 'Rendre la remorque') }) : null;
    if (o.fret) { const i = w?.t === 'item' ? x.items.get(w.id) : null; if (i?.fret?.travail === o.id && !x.held) return (c) => ({ ...c, primary: faire(`Livrer ${o.fret!.nom}`), secondary: c.primary ?? c.secondary }); if (x.held?.fret?.travail === o.id) return (c) => ({ ...c, secondary: faire(`Livrer ${o.fret!.nom}`) });
      // devant la remorque ou le véhicule qui porte la charge : on la remet sans la ressortir pièce à pièce
      const m = x.seat === null && !x.held && w && 'module' in w ? w.module : null; return m && [...x.items.values()].some((q) => q.fret?.travail === o.id && q.loc.at === 'module' && q.loc.module === m) ? (c) => ({ ...c, primary: faire(`Livrer ${o.fret!.nom}`), secondary: c.primary ?? c.secondary }) : null; }
    if (o.genre === 'remorque') return x.seat === null && w && 'module' in w && w.module === t.module ? (c) => ({ ...c, secondary: faire('Rendre la remorque') }) : null;
    if (o.genre === 'reparer') {
      if (x.seat !== null || x.aboard || x.held || !(t.parcouru > 0)) return null; const n = o.mat! - Math.ceil(o.mat! * t.pas / PAS_REPARATION), geste = faire(['Ouvrir le coffret', 'Refaire les contacts', 'Remettre le courant'][t.pas] ?? 'Réparer'), info = `Reste ${n} ${n > 1 ? 'matériaux' : 'matériau'} à poser`;
      // un poste a ses armoires : on travaille devant l'une d'elles, en la regardant ; un phare n'en a pas, on s'y met où l'on est
      const l = this.coffrets().filter((q) => plat([q.x, 0, q.z], o.vers.p) < o.vers.r + 30); if (!l.length) return (c) => c.primary ? c : { ...c, primary: geste, info };
      const vu = l.some((q) => { const d = plat([q.x, 0, q.z], x.pos), a = Math.atan2(q.x - x.pos[0], q.z - x.pos[2]) - x.cap; return d < 2.6 && Math.cos(a) > 0.8; });
      return vu ? (c) => ({ ...c, primary: geste, secondary: c.primary ?? c.secondary, info }) : (c) => c.primary || c.info ? c : { ...c, info: 'L’armoire électrique est dans l’enclos grillagé' };
    }
    if (o.genre === 'convoi') return x.seat === 0 ? (c) => ({ ...c, secondary: faire('Signer l’arrivée') }) : null; return null;
  }
  /** Une photo vient d'être prise : si elle cadre le lieu demandé, elle part avec l'annonce. Sinon, dit ce qui manque, près du lieu seulement. */
  cliche(pos: Vec3, cap: number): string | null { const t = this.vue?.miens.find((q) => q.o.genre === 'photo' && plat(pos, q.o.vers.p) < q.o.vers.r + 170 && !cadre(q.o.vers, pos, cap)); if (t) { this.agir({ k: 'travail', ordre: 'finir', id: t.o.id }, 'reussite'); return null; } const p = this.vue?.miens.find((q) => q.o.genre === 'photo' && plat(pos, q.o.vers.p) < q.o.vers.r + 600); return p ? `Pour l’annonce : ${cadre(p.o.vers, pos, cap)?.toLowerCase()}` : null; }
}
