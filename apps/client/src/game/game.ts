/** Cœur du jeu : relie réseau, prédiction, regard, rendu et son. Boucle à pas fixe de 60 Hz, affichage libre. */
import { fondu, saute } from './fondu.ts';
import { arrete, premierAccueil, premiereFois } from './accueil.ts';
import { Attente } from './attente.ts';
import { viserMaille } from './visee.ts';
import { presDuRegard } from './tolerance.ts';
import { installerRepere } from '../render/world/repere.ts';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Ray } from '@babylonjs/core/Culling/ray';
import '@babylonjs/core/Culling/ray';
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { viser } from '../render/cadres.ts';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import { GESTES_DUO, type CleCasier, casierDe, nonCasier, vehiculeDe, MATIERE, aPorte, basse, bruitEchappement, estFixe, isBox, isCar, layoutOf, lieuDecor, muet, overall, placePlanche, surPlanche, rapportDe, regimeDe, type ItemEnt, type ModuleEnt, type Pose, type Slot, type Vec3, type Flanc, type FeuilleDessinee } from '@roader/content';
import { BTN, DAY_MS, fixerCiel, hourAt, rainAt, REACH, wetnessAt, type Act, type Bac, type Cmd, type Emote, type Ev, type FerryPhase, type Hello, type Player, type PontPhase, type PublicPlayer, type SelfState, type Snap, type ToClient } from '@roader/protocol';
import { checkPlace, TILE, placeABord, courseDe, driveOf, engage, toLocal, DT, EYE, EYE_LOW, ferryAt, initPhysics, pontA, sousPont, surPont, toWorld, wrap, yawOf } from '@roader/physics';
import { actif, BACS, carcasses, carcasseVisee, distCarcasse, FOUILLABLES, meubleVise, litVise, FLATS, garageProche, nearestRoad, PONT, pontLocal, pontMonde, pontProche, PONTS, suivreBacs, suivrePonts, WATER_Y, lakeDistance } from '@roader/world';
import type { Env, Pick, Quality, WorldView } from '../render/api.ts';
import type { EntityViewPlus } from '../render/entities/index.ts';
import type { Humeur } from '../render/entities/sherlock.ts';
import { ecranGps } from '../ui/gps.ts'; import { guiderVers } from '../ui/suivi.ts';
import { gestes } from '../ui/gestes.ts';
import { Duos } from './duos.ts';
import { casierVise, setSettings, settings, ui, type GameApi, type Touche, type Panel, type PontVu, type Settings, type UiState, type Vise, surCarte } from '../ui/store.ts';
import { Son } from '../audio/index.ts';
import { avertisseurDe, COUP_BREF, isolationDe, tonAvertisseur } from '../audio/calculs.ts';
import { Reperes } from '../audio/lieu.ts';
import { Communication } from './communication.ts';
import { Rig, type Eye } from './camera.ts';
import { type Axes, Input, type Key } from './input.ts';
import { choose, tientPorte, versLeBord, type Choice } from './interact.ts';
import { decorVise } from './decor.ts';
import { Places } from './lieux.ts';
import { croquis } from '../render/entities/croquis.ts';
import { Annonces } from './annonces.ts';
import { Recoltes } from './recolte.ts';
import { Presentoir, versEcran } from '../render/presentoir.ts';
import { debit } from '../render/debit.ts';
import { Nuanceurs } from '../render/nuanceurs.ts';
import { Local, bacSous, type Bacs } from './local.ts';
import { Net } from './net.ts';
import { motGarde, relancer } from './relance.ts';
import { aLaSoute, PAR_L_ARRIERE, placeInModule, placeInSoute, placeLibreInModule, placeLibreOnGround, placeOnGround, Poseur, sansFantome, SANS_SOUTE, VEHICULE, type Aim, type Autour, type Spot } from './placement.ts';
import { Eclats } from './eclats.ts';
import { Roulage, type Vehicule } from './roulage.ts';
import type { Assise } from '../render/world/assises.ts';
import { endroit } from '../audio/lieu.ts';
import { AutoQuality, niveauTrouve, retenirNiveau } from './quality.ts';
import { clamp, farMod, farPlay, lerp, mixMod, mixPlay, ServerClock, slerp, Track, type Body, type ModSample, type OnDeck, type PlaySample } from './sync.ts';

export interface Renderers { world: (s: Scene, q: Quality) => Promise<WorldView>; entities: (s: Scene, w: WorldView, q: Quality) => Promise<EntityViewPlus> }
const WALL_ZONE = 50, coarse = () => matchMedia('(pointer: coarse)').matches;

/** Lumière propre à chaque pays, dans l'ordre des biomes du générateur : haute, montagne, bocage, plaine, forêt, dunes, canyon, saline, steppe, méditerranée, falaises, plages, delta, volcan, toundra. */
const TEINTES: readonly (readonly [number, number])[] = [[-0.8, -8], [-0.5, -2], [0.1, 6], [0.35, 4], [-0.25, 3], [1, 4], [1, 12], [-0.3, -16], [0.7, -7], [0.8, 12], [-0.6, -4], [0.5, 10], [0.2, 8], [-0.4, -14], [-1, -12]];
/** Klaxon monté, sinon celui du modèle. */ const sonAvertisseur = (m?: ModuleEnt) => avertisseurDe(m?.spec.modele, m?.habitacle?.pieces?.avertisseur?.def);
export class Game {
  /** prépare les matières sans arrêter l'image */ private nuanceurs: Nuanceurs;
  scene: Scene; camera: FreeCamera; net: Net; local!: Local; rig = new Rig(); sound = new Son(); input: Input; /** proximité, CB, téléphone */ com: Communication; auto = new AutoQuality(coarse());
  world!: WorldView; ents!: EntityViewPlus; places!: Places; annonces: Annonces | null = null; /** modèle montré à côté d'un écran */ presentoir!: Presentoir; clock = new ServerClock();
  me = ''; self: SelfState | null = null; meP: Player | null = null; players = new Map<string, PublicPlayer>(); bac: Bac | null = null; ferry: FerryPhase = { from: 'ouest', moving: false, t0: 0 };
  private mods = new Map<string, Track<OnDeck<ModSample>>>(); private peds = new Map<string, Track<OnDeck<PlaySample>>>(); private shown = new Map<string, Pose>(); private spin = new Map<string, number>(); private emotes = new Map<string, { e: Emote; until: number }>(); readonly duos = new Duos(() => this.me, (t) => performance.now() + t - this.clock.now(performance.now()), (t) => ui.toast(t), (id) => this.players.get(id)?.name ?? 'Cette personne'); private falls = new Map<string, { t0: number; until: number; flat: boolean; v: Vec3 }>();
  private pending: Cmd[] = []; private acc = 0; private hand = true; private rising = false; private choice: Choice = { primary: null, secondary: null, pick: null }; private spot: Spot | null = null; private turnHeld = 0; private uiT = 0; private frames = 0; private fpsT = 0; private fps = 0;
  private seatKey = ''; private coince = 0; private rpm = 800; private load = 0; private lastV = 0; private accel = 0; private wantHello: Hello | null = null; private waiting: (() => void)[] = []; private ready = false; private busy = false; private busyAt = 0; private horns: number[] = []; private jumpT = 0; private previewed: ModuleEnt | null = null; private greeted = false; private slip = 0; private surface = 'asphalte'; private now0 = 0; quality: Quality = 'haut'; private uiPlayers: UiState['players'] = []; private receipt: UiState['receipt'] = null;

  constructor(private engine: AbstractEngine, private canvas: HTMLCanvasElement, private make: Renderers, readonly api: string) {
    this.attente = new Attente((engine as unknown as { _gl?: WebGL2RenderingContext })._gl ?? null);
    this.nuanceurs = new Nuanceurs(engine); (engine as unknown as { _features: { forceBitmapOverHTMLImageElement: boolean } })._features.forceBitmapOverHTMLImageElement = typeof createImageBitmap === 'function'; /* décoder les images hors du fil principal : 0,7 s d'arrêts au chargement */ this.auto.reprendre(niveauTrouve());
    this.scene = new Scene(engine); installerRepere(this.scene); this.scene.clearColor = new Color4(0.62, 0.72, 0.8, 1); this.scene.autoClear = true; this.scene.skipPointerMovePicking = true; this.scene.detachControl();
    this.camera = new FreeCamera('oeil', new Vector3(0, 30, 0), this.scene); this.camera.rotationQuaternion = Quaternion.Identity(); this.camera.inputs.clear(); this.camera.minZ = 0.07; this.camera.maxZ = 9000; this.scene.activeCamera = this.camera;
    this.input = new Input(canvas, (k) => this.key(k), () => { this.sound.start(); if (!this.greeted) { this.greeted = true; setTimeout(() => this.sound.play('radio-ondes'), 900); } });
    // une capture de souris demandée juste avant d'ouvrir une planche arrive après elle : on la rend aussitôt
    document.addEventListener('pointerlockchange', () => { if (this.input.blocked) this.input.unlock(); });
    canvas.addEventListener('pointermove', (e) => { if (this.vue && e.buttons & 1) this.tour = [this.tour[0]! - e.movementX * 0.006, clamp(this.tour[1]! + e.movementY * 0.01, -2.4, 1.6)]; });
    this.net = new Net({
      hello: (h) => this.hello(h), snap: (s) => this.snap(s), mod: (m) => this.late(() => this.module(m)), moddel: (id) => this.late(() => this.dropModule(id)), item: (i) => this.late(() => this.item(i)), itemdel: (id) => this.late(() => { this.venir.delete(id); this.dropItem(id); }), lot: (l) => this.late(() => this.lot(l)),
      me: (p) => this.late(() => { if (JSON.stringify(this.meP?.avatar) !== JSON.stringify(p.avatar) || this.meP?.name !== p.name) this.ents.setPlayer(this.me, p.avatar, p.name); this.meP = p; ui.set({ me: p }); }), player: (p) => this.late(() => this.player(p)), bac: (b) => this.late(() => { const was = this.bac?.active; this.bac = b; this.places?.boards.setBac(b); ui.set({ bac: b }); if (was === false && b.active) { this.sound.play('reussite'); this.mood('reussite'); } }),
      gisement: (g) => this.late(() => this.recoltes?.etat(g.id, g.reste)), carte: (l) => this.late(() => ui.set({ carteVue: new Set([...ui.get().carteVue ?? [], ...l]) })),
      ferry: (f) => this.late(() => { if (f.id) { this.traversees.set(f.id, f); return; } this.ferry = f; ui.set({ ferry: f }); }), pont: (f) => this.late(() => { const po = PONTS.find((q) => q.id === f.id); if (po) { const l = f.vers - f.de; /* l'index va au bon bouton : monter à gauche, baisser à droite, arrêt dessous */ this.ents.gesteProche?.(pontMonde(po, PONT.cx - 0.09, PONT.cy - (Math.abs(l) < 0.02 ? 0.09 : 0), PONT.cz + (Math.abs(l) < 0.02 ? 0 : l > 0 ? 0.055 : -0.055)), 1.6, 'bouton'); } this.ponts.set(f.id, { avant: this.ponts.get(f.id)?.f ?? null, f }); }), travaux: (v) => this.late(() => { this.annonces?.recevoir(v); ui.set({ courses: v }); }), trade: (t) => this.late(() => { const had = ui.get().trade; ui.set({ trade: t }); if (t && !had) this.open('troc'); if (!t && had && ui.get().panel === 'troc') this.open(null); }), ev: (e) => this.late(() => this.event(e)),
    }, (s, why) => { if (s === 'ailleurs') { ui.set({ status: 'ailleurs', error: why }); return; } if (s === 'perime') { relancer({ patienter: () => ui.set({ status: 'coupure', error: 'Une nouvelle version est arrivée. Le jeu se relancera quand tu auras fini, ton message et ta partie sont gardés' }), compter: (n) => ui.set({ status: 'erreur', error: `Une nouvelle version est arrivée. Le jeu se relance dans ${n} s, ${motGarde() ? 'ton message et ta partie sont gardés' : 'ta partie est enregistrée'}` }), arreter: () => ui.set({ status: 'erreur', error: why }) }); return; } if (s === 'jeu') { if (this.entre) ui.set({ status: 'jeu', error: '' }); } else if (this.entre) ui.set({ status: 'coupure', error: why }); else ui.set({ status: 'chargement', progress: why ? `Le serveur se prépare (${why})` : 'Connexion' }); }, (ms) => { this.clock.rtt = ms; });
    gestes.jouer = (emote) => { this.act({ k: 'emote', emote }); }; gestes.cible = () => this.voisin(); gestes.inviter = (geste) => { const v = this.voisin(); if (!v) { ui.toast('Approchez-vous de quelqu’un, à pied'); return; } void this.send({ k: 'inviter', joueur: v.id, geste }).then((r) => { if (!r.ok) { ui.toast(r.why ?? 'Ce n’est pas possible ici'); return; } this.duos.envoi((r.data as { id: string }).id, v.id); ui.toast(`Proposé à ${v.nom}`, undefined, 'duo'); }); }; gestes.assis = () => !!this.self?.seat; gestes.prend = (on) => { this.input.detour = on ? gestes : null; };
    this.com = new Communication({ me: () => this.me, seat: () => this.self?.seat ?? null, bord: () => this.local?.walk?.aboard ?? null, eye: () => this.rig.eye.p, forward: () => this.rig.forward, ents: () => this.ents, camera: this.camera, modules: () => this.local?.ents ?? new Map(), pose: (id) => this.shown.get(id) ?? null, bloque: (on) => { this.input.blocked = on; if (on) { this.input.unlock(); this.input.release(); } }, open: (p) => this.open(p), resume: () => { this.open(null); if (!coarse()) this.input.lock(); }, token: () => this.net.session?.token, mur: (a, b) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d); return l > 0.6 && !!this.local.sim.rayon([a[0], a[1], a[2]], [d[0]! / l, d[1]! / l, d[2]! / l], l - 0.3); }, son: (n) => this.sound.play(n), held: () => this.held(), exposition: () => Math.max(0.02, this.scene.imageProcessingConfiguration.exposure), assis: (id) => (this.peds.get(id)?.last()?.v.seat ?? -1) >= 0 });
    this.net.surSalle = (r) => this.com.brancher(r);
    addEventListener('resize', () => { this.retailler = true; }); document.addEventListener('visibilitychange', () => this.sound.suspend(document.hidden)); this.resize();
  }
  /** Changer la taille vide le canevas : retenu ici, appliqué juste avant de dessiner. Fait après, l'image partait vide à l'écran, comme un clin d'œil. */
  private retailler = false;
  private vuA = 0;
  /** Derrière la carte ouverte en grand, le monde ne se voit que sur un liseré sombre : une image par seconde le tient prêt, aucune pendant un geste. */
  private dessiner(now: number) { if (ui.get().panel === 'carte') { if (now - this.vuA < 1000 || performance.now() - surCarte.geste < 400) return; this.vuA = now; } if (!this.prepare()) return; if (this.retailler) this.resize(); this.scene.render(); this.attente.envoyee(now); }
  private resize() { this.retailler = false; const r = Math.min(window.devicePixelRatio || 1, this.quality === 'haut' ? 1.5 : this.quality === 'moyen' ? 1.35 : ui.get().touch ? 1.4 : 1); this.engine.setHardwareScalingLevel(this.auto.scale / r); this.engine.resize(); ui.set({ dessin: [this.engine.getRenderWidth(true), this.engine.getRenderHeight(true)] }); }

  // -------------------------------------------------------------- chargement
  async start() {
    debit.ecran = true; const say = (progress: string, avance = 0) => arrete(ui.get().status) || ui.set({ status: 'chargement', progress, avance: Math.max(avance, ui.get().avance) }); say('Mise en route de la physique', 0.02); ui.set({ touch: coarse() });
    await initPhysics(); this.local = new Local(); this.local.allowed = (e) => !this.porte(e.id) && (e.owner === this.me || e.access === 'tous' || e.access === 'amis' && !!this.meP?.friends.includes(e.owner)); this.quality = settings.quality === 'auto' ? this.auto.level : settings.quality; this.auto.nettete(settings.nettete); this.resize();
    say('Matières, routes et bâtiments', 0.06); const t0 = performance.now(), joined = this.net.connect(), accueil = premierAccueil(joined, () => this.wantHello);
    this.world = await this.make.world(this.scene, this.quality); say('Véhicules et personnages', 0.3);
    // le décor se fabrique dans les fils de calcul pendant que les véhicules et la physique se préparent ici
    const decor = (async () => { const h = await accueil, id = h.spawn.seat?.module ?? h.spawn.aboard; await this.world.ready(h.modules.find((m) => m.id === id)?.pose.p ?? h.spawn.p, (part, quoi) => say(quoi, 0.3 + part * 0.6)); })(); decor.catch(() => {});
    this.ents = await this.make.entities(this.scene, this.world, this.quality); this.nuanceurs.premier = (m) => this.ents.premier(m as AbstractMesh); this.ents.ecranGps(ecranGps); this.ents.solDesPieds?.((x, y, z) => { const h = this.local.sim.rayon([x, y + 0.6, z], [0, -1, 0], 1.25); return h ? y + 0.6 - h.t : null; }); this.places = new Places(this.scene); this.recoltes = new Recoltes(this.ents, (a, n) => this.act(a, n)); croquis.lisible = (i) => !!i.fret?.feuille && ui.get().courses?.route?.id === i.fret.travail; croquis.lire = async (i) => ((await this.send({ k: 'quete', ordre: 'feuille', id: i.fret!.travail, item: i.id })).data as FeuilleDessinee | undefined) ?? null; this.annonces = new Annonces(this.scene, (a, n) => this.act(a, n), () => this.open('carte'), () => this.world.panneaux?.() ?? [], () => this.world.coffrets?.() ?? [], () => { const l = this.local, s = this.self; if (!l || !s) return null; const f = this.rig.forward; return { seat: s.seat?.seat ?? null, aboard: !!l.walk?.aboard, speed: this.speed(), cap: Math.atan2(f[0], f[2]), convoi: l.convoy, items: l.items, ou: (id) => this.shown.get(id)?.p ?? null }; }, () => { const q = this.com.enFace(), n = q && ui.get().players.find((p) => p.id === q.id)?.name; return q && n ? { id: q.id, nom: n } : null; }); this.presentoir = new Presentoir(this.ents, this.scene);
    // dans un coin où personne n'est, le serveur prépare d'abord la route : l'écran le dit et continue d'avancer
    let part = 0.3; const patience = setInterval(() => { const u = ui.get(); if (performance.now() - t0 > 2000 && u.status === 'chargement' && !/se prépare \(/.test(u.progress)) say('On prépare la route là où vous êtes', part += (0.5 - part) * 0.012); }, 250); let premier: Hello; try { premier = await accueil; } finally { clearInterval(patience); } const h = this.wantHello ?? premier; this.wantHello = null; this.nuanceurs.ouvert = true; this.apply(h, true); this.ents.incarner(this.me); while (this.ents.avancer(12)) await new Promise((r) => setTimeout(r, 0)); const p = this.eyeStart(); await Promise.race([actif?.preparer(p[0], p[2], 700), new Promise((ok) => setTimeout(ok, 8000))]); suivreBacs([[p[0], p[2]]]);
    say('Sol sous les roues'); const chauffe = setInterval(() => this.scene.isReady(), 120); while (!this.local.sim.focus([[p[0], p[2], p[1]]], 150, 1, undefined, 1000 /* tout, mais en petits corps : ils se retireront peu à peu */)) { const e = actif?.ratee(p[0], p[2], 150); if (e) { clearInterval(chauffe); console.error('Sol sous les roues :', e); throw new Error('Le sol n’a pas pu se charger.'); } await new Promise((r) => setTimeout(r, 0)); }
    // au premier lancement, la cabine est la première chose que l'on ouvre : elle se monte pendant que le décor finit, sans retarder l'entrée de plus de deux secondes
    const cabine = this.meP && premiereFois() ? this.presentoir.prechauffer(this.meP.avatar, () => new Promise((ok) => { setTimeout(ok, 4); })).catch(() => {}) : null;
    try { await decor; if (cabine) await Promise.race([cabine, new Promise((ok) => setTimeout(ok, 2000))]); } finally { clearInterval(chauffe); } this.eclats = this.world.remous ? new Eclats(this.world.remous, (x, z) => this.local.sim.niveau(x, z), (id, p, f, gros, entre) => { if (entre || id !== 'moi') this.sound.eclabousse(p, f, gros, entre); }) : null; { const { poussieres: po, traces: tr } = this.world; if (po && tr) this.roulage = new Roulage(po, tr, (p) => { const h = this.local.sim.rayon([p[0], p[1] + 0.7, p[2]], [0, -1, 0], 1.6); return h && { y: p[1] + 0.7 - h.t, n: h.n }; }); } this.ready = true; if (this.wantHello) { const n = this.wantHello as Hello; this.wantHello = null; this.apply(n); } for (const f of this.waiting.splice(0)) f(); this.now0 = performance.now(); this.engine.runRenderLoop(() => this.frame()); this.input.blocked = true; { const [{ preparerCatalogue }, { materialsOf }] = await Promise.all([import('../render/entities/catalogue.ts'), import('../render/entities/matieres.ts')]); preparerCatalogue(materialsOf(this.scene), this.eyeStart()); } this.sound.start(); /* monté derrière l'écran de chargement (100 ms), avant le rodage : après, il figeait la première image du jeu. Le premier geste n'a plus qu'à le réveiller */ await this.rodage(say); debit.ecran = false; for (let k = 0; k < 2 && !document.hidden; k++) await new Promise((r) => requestAnimationFrame(r)); /* le dernier gros envoi passe encore derrière l'écran */ this.input.blocked = false; this.entre = this.nuanceurs.actif = true; performance.mark('jeu'); ui.set({ status: 'jeu', avance: 1, qualite: this.quality }); { const q = new URLSearchParams(location.search); if (!q.has('essai') || q.has('accueil')) this.open('arrivee'); }
    if (await fetch('/api/etat').then((r) => r.json()).then((e: { expo?: boolean }) => !!e.expo, () => false)) { const { Exposition } = await import('../render/exposition.ts'); this.expo = new Exposition(this.scene, this.world); void this.expo.charger((t) => ui.set({ progress: t })).catch((e) => console.error('Exposition', e)); }
  }
  private expo: import('../render/exposition.ts').Exposition | null = null;
  private eyeStart(): Vec3 { const s = this.self!; const m = s.seat?.module ?? s.aboard; return m && this.local.ents.has(m) ? this.local.ents.get(m)!.pose.p : s.p; }
  private hello(h: Hello) { if (!this.ready) { this.wantHello = h; this.waiting = []; return; } this.apply(h); }
  private entre = false; private images = 0; private eclats: Eclats | null = null; private roulage: Roulage | null = null; private froid = 0; /** sol sous chaque véhicule, relu de temps en temps */ private sols = new Map<string, { s: string; t: number }>();
  /**
   * Pendant le rodage, dessiner prendrait le temps de préparer : tant qu'une matière visible manque, une image sur six seulement est dessinée,
   * pour les passes d'ombre et de reflet. Le contrôle s'arrête dès que tout y est : le refaire à chaque image la ralentirait de 40 ms.
   */
  private prepare(): boolean {
    if (!this.rode) return true; const t = performance.now(), l = this.scene.meshes; let manque = false;
    for (; this.tourne < l.length && !(manque && performance.now() - t > 25); this.tourne++) { const m = l[this.tourne]!; if (m.isEnabled() && m.isVisible && m.subMeshes?.length && !m.isReady(true)) this.manque = manque = true; }
    if (this.tourne >= l.length) { this.tourne = 0; if (!this.manque) this.rode = false; this.manque = false; }
    return !this.rode || ++this.sautees % 6 === 0;
  }
  private rode = false; private manque = false; private tourne = 0; private sautees = 0;
  /**
   * Le jeu tourne derrière l'écran de chargement jusqu'à ce que tout ce qui se voit soit en mémoire vidéo, puis que les images s'enchaînent.
   * Ce qui est caché (vêtements des autres, maisons au loin) et une machine lente ne retiennent l'entrée qu'un court instant de plus.
   */
  private async rodage(say: (t: string, a?: number) => void) {
    const t0 = performance.now(); let bon = 0, vu = this.images, t = t0, plein = 0; say('Premières images', 0.92); this.rode = true;
    while (bon < 5 && performance.now() - t0 < 9000 && !(plein && performance.now() - plein > 600)) {
      await new Promise((r) => setTimeout(r, 4)); if (this.images === vu) { if (document.hidden) return; continue; }
      const n = performance.now(); if (!this.rode) { plein ||= n; bon = n - t < 50 ? bon + 1 : 0; } vu = this.images; t = n; say('Premières images', 0.92 + Math.max(bon / 5, (n - t0) / 9000) * 0.08);
    }
    this.rode = false;
  }
  /** Vol libre (touche L) : la molette règle la vitesse ; en sortant à pied, on se pose sous la caméra. */
  private vol: { p: Vec3; v: number } | null = null; private axes: Axes | null = null;
  private ouVol: [number, number] = [0, 0];
  /** permis par le serveur ; sinon la touche ne fait rien */ private volPermis = false;
  private voler() {
    if (!this.volPermis) return;
    if (this.vol) { const p = this.vol.p.map((q) => Math.round(q * 100) / 100) as Vec3; this.vol = null; if (this.self?.seat) { this.rig.yaw = 0; this.rig.pitch = 0; ui.toast('Retour au siège. Pour atterrir ailleurs, descendez avant de voler'); } else this.act({ k: 'voler', p }); return; }
    if (this.rig.fall || this.vue) return; const e = this.rig.eye, d = this.rig.forward; this.vol = { p: [...e.p], v: 14 }; this.rig.yaw = Math.atan2(d[0], d[2]); ui.toast('Vol libre : molette pour la vitesse, saut et accroupi pour monter et descendre, L pour se poser');
  }
  private planer(dt: number): Eye {
    const w = this.vol!, a = this.axes, m = this.input.takeWheel(), d = this.rig.forward; if (m) { w.v = clamp(w.v * Math.exp(-m * 0.075), 1, 900); ui.toast(`Vol : ${Math.round(w.v * 3.6)} km/h`); }
    if (a && !this.input.blocked) { const v = w.v * dt * (a.run ? 3 : 1), y = this.rig.yaw, h = (a.jump ? 1 : 0) - (a.crouch ? 1 : 0); w.p = [w.p[0] + (d[0] * a.fwd + Math.cos(y) * a.side) * v, clamp(w.p[1] + (d[1] * a.fwd + h) * v, -200, 6000), w.p[2] + (d[2] * a.fwd - Math.sin(y) * a.side) * v]; }
    return this.rig.vol(w.p);
  }
  private mouiller(dt: number) {
    const e = this.eclats; if (!e || dt <= 0) return; e.pas(dt); const o = this.rig.eye.p, w = this.local.walk;
    if (w && !w.aboard && !this.self?.seat) e.point('moi', this.local.viewWalk(this.acc / DT), dt, 0.3);
    for (const p of this.uiPlayers) if (p.pos && Math.hypot(p.pos[0] - o[0], p.pos[2] - o[2]) < 60 && !this.peds.get(p.id)?.last()?.v.module) e.point('j' + p.id, p.pos, dt, 0.3);
    for (const [id, m] of this.local.ents) { const p = this.shown.get(id); if (!p || Math.hypot(p.p[0] - o[0], p.p[2] - o[2]) > 70) continue; const r = layoutOf(m.spec).wheels; for (let i = 0; i < r.length; i++) e.point(id + i, toWorld(p, [r[i]!.x, 0, r[i]!.z]), dt, 1); }
  }
  /** Poussière, embruns, traces, fumées et saleté des véhicules à portée de vue. */
  private rouler(dt: number, env: Env) {
    const r = this.roulage; if (!r || dt <= 0) return; this.world.poussieres!.actif = settings.particules; this.world.traces!.actif = settings.traces; const o = env.camera, now = performance.now(), moi = this.self?.seat?.module, l = this.local, dehors = 17 - env.rain * 6 - (1 - env.day) * 6 - this.froid * 14, sous: Assise[] = []; let lu = false;
    for (const [id, e] of l.ents) {
      const p = this.shown.get(id), vu = this.ents.vehicule(id); if (!p || !vu) continue; const d = Math.hypot(p.p[0] - o[0], p.p[1] - o[1], p.p[2] - o[2]); if (d > 90) continue; const m = l.sim.mods.get(id), v = vu.motion.speed, a = Math.abs(v), convoi = l.convoy.includes(id); let s = this.sols.get(id);
      // un seul véhicule interrogé par image, et jamais en vol libre rapide : la question coûte cher loin des tuiles prêtes
      if (!lu && (!s || a > 0.5 && now - s.t > 350) && (!this.vol || d < 60)) { lu = true; const q = endroit(p.p); s = { s: q.tunnel || q.pont ? 'asphalte' : q.surface, t: now }; this.sols.set(id, s); }
      let tete = e; for (let i = 0; i < 12 && tete.tow; i++) tete = l.ents.get(tete.tow) ?? { ...tete, tow: null }; const lead = tete.id === moi, conduit = lead || isCar(e.spec.kind) && vu.motion.lights || a > 0.8;
      const q: Vehicule = { id, e, pose: p, v, sol: s?.s ?? 'asphalte', glisse: convoi && m ? m.wheels.filter((w) => !w.jockey).map((w) => w.grounded ? w.slip : 0) : null, charge: lead ? this.load : Math.min(1, 0.15 + a / 40), tourne: isCar(e.spec.kind) && conduit && !this.muet(id) && !m?.noye, freine: vu.motion.brake, inonde: (m?.inonde ?? 0) > 0.02 || !!vu.motion && (l.sim.niveau(p.p[0], p.p[2]) ?? -1e9) > p.p[1] + 0.02 };
      if (!q.inonde && this.world.assises && d < 70) { const w = e.spec.wid / 2 * 1.12, z = e.spec.len / 2 * 1.06, c = toWorld(p, [0, 0.03, 0]), x = toWorld(p, [w, 0.03, 0]), f = toWorld(p, [0, 0.03, z]); sous.push({ p: c, x: [x[0] - c[0], x[1] - c[1], x[2] - c[2]], z: [f[0] - c[0], f[1] - c[1], f[2] - c[2]], force: 0.62 * Math.min(1, (70 - d) / 15) }); }
      vu.tiede = q.tourne; vu.vivant = settings.parebrise; vu.salir(r.salir(q.sol, a, env.wetness, env.rain), dt); r.passer(q, dt, env.wetness, dehors); if (e.meca) r.bouillir(q, dt, e.meca.t); if (id === moi && env.rain > 0.02 && isCar(e.spec.kind)) r.entrer(q, dt, env.rain);
    }
    this.world.assises?.poser(settings.contact ? sous : []); this.world.recoins?.(settings.contact);
  }
  /** Pendant le chargement, les nouvelles du serveur attendent leur tour ; elles s'appliquent après l'état complet. */
  private late(f: () => void) { if (this.ready) f(); else this.waiting.push(f); }
  /** État complet : à l'arrivée et après chaque reconnexion. Tout ce qui n'y figure pas disparaît. */
  private apply(h: Hello, /** véhicules assemblés ensuite, par tranches */ doux = false) {
    this.duos.vider(); if (!settings.invitations) queueMicrotask(() => void this.send({ k: 'invitations', recevoir: false }));
    fixerCiel(h.ciel); this.volPermis = h.vol === true; if (!this.volPermis) this.vol = null; const l = this.local; this.me = h.you; this.meP = h.me; this.bac = h.bac; this.ferry = h.ferry; this.traversees = new Map(h.traversees.map((f) => [f.id!, f])); this.ponts = new Map(h.ponts.map((f) => [f.id, { avant: null, f }])); this.clock.reset(); this.clock.sample(h.now, performance.now()); this.self = h.spawn; this.seatKey = '?'; this.pending = []; this.hand = true;
    l.predict([], () => null); for (const t of [...l.ents.keys()]) if (!h.modules.some((m) => m.id === t)) this.dropModule(t); for (const t of [...l.items.keys()]) if (!h.items.some((m) => m.id === t)) this.dropItem(t);
    for (const t of [...this.players.keys()]) if (!h.players.some((p) => p.id === t)) { this.players.delete(t); this.ents.removePlayer(t); this.peds.delete(t); }
    this.venir.clear(); this.mods.clear(); this.peds.clear(); l.hist.resume(0); for (const m of h.modules) { l.ents.delete(m.id); l.sim.remove(m.id); } for (const i of h.items) this.item(i, false); for (const m of h.modules) this.module(m, false); if (!doux) this.ents.finir(); for (const p of h.players) this.player(p, false); this.ents.setPlayer(this.me, h.me.avatar, h.me.name);
    this.mode(h.spawn); this.places?.boards.setBac(h.bac); this.publishLists(); this.annonces?.recevoir(h.travaux); this.local.sim.recolter(!!h.recolte); this.prendDecor = !!h.recolte; this.local.sim.retiresSeuls([]); this.world.decor?.toutRendre(); this.recoltes?.recevoir(!!h.recolte, h.gisements ?? {}); ui.set({ carteVue: h.recolte ? new Set(h.carte ?? []) : null, courses: h.travaux, me: h.me, bac: h.bac, ferry: h.ferry, invite: h.invite ? (/^https?:/.test(h.invite) ? h.invite : `${location.origin}/?i=${h.invite}`) : '' });
  }

  // -------------------------------------------------------------- entités
  private module(e: ModuleEnt, publish = true) {
    const old = this.local.ents.get(e.id); if (old && old.rev > e.rev) return; this.local.setModule(e, this.shown.get(e.id) ?? e.pose); this.local.load(e.id);
    if (!this.shown.has(e.id)) this.shown.set(e.id, e.pose); if (this.previewed?.id !== e.id) this.ents.setModule(e); if (!old || old.tow !== e.tow || JSON.stringify(old.spec) !== JSON.stringify(e.spec)) this.driving();
    if (old && old.state.door !== e.state.door) this.sound.play(e.state.door ? 'porte' : 'porte-fin', this.shown.get(e.id)?.p); if (publish) this.publishLists();
  }
  private dropModule(id: string) { this.local.removeModule(id); this.ents.removeModule(id); this.mods.delete(id); this.shown.delete(id); this.sols.delete(id); this.roulage?.oublier(id); this.driving(); this.publishLists(); }
  private item(i: ItemEnt, publish = true) {
    const l = this.local, old = l.items.get(i.id); if (old && old.rev > i.rev) return; const de = l.moduleDe(old); l.items.set(i.id, i); l.sim.objet(i.id, i); this.ents.setItem(i);
    for (const q of new Set([de, l.moduleDe(i)])) if (q) l.load(q); if (publish) this.publishLists();
  }
  /** Objets des environs, reçus de loin : deux millisecondes par image, sans à-coup ; tout de suite après un déplacement d'un coup. */
  private venir = new Map<string, ItemEnt>();
  private lot(l: ToClient['lot']) {
    for (const id of l.moins) { this.venir.delete(id); this.dropItem(id, false); } for (const i of l.plus) if (i.loc.at === 'main') this.item(i); else this.venir.set(i.id, i); if (l.plus.length > 120) this.arriver(1e9); else if (l.moins.length) this.publishLists();
  }
  private arriver(ms = 2) { if (!this.venir.size) return; const fin = performance.now() + ms; for (const [id, i] of this.venir) { this.venir.delete(id); this.item(i, false); if (performance.now() > fin) break; } this.publishLists(); }
  private dropItem(id: string, publish = true) { const de = this.local.moduleDe(this.local.items.get(id)); this.local.items.delete(id); this.local.sim.objet(id, null); this.ents.removeItem(id); if (de) this.local.load(de); if (publish) this.publishLists(); }
  private player(p: PublicPlayer, publish = true) { if (p.id === this.me) return; const o = this.players.get(p.id); this.players.set(p.id, p); if (!p.online) { this.ents.removePlayer(p.id); this.peds.delete(p.id); } else if (!o || !o.online || JSON.stringify(o.avatar) !== JSON.stringify(p.avatar) || o.name !== p.name) this.ents.setPlayer(p.id, p.avatar, p.name); if (publish) ui.set({ players: this.listPlayers() }); }
  private publishLists() { ui.set({ modules: [...this.local.ents.values()], items: [...this.local.items.values()], held: this.held() }); }
  held(): ItemEnt | null { for (const i of this.local.items.values()) if (i.loc.at === 'main' && i.loc.player === this.me) return i; return null; }

  // -------------------------------------------------------------- états datés
  private selfT = 0;
  private snap(s: Snap) {
    if (!this.ready || !this.self) return; const t = performance.now(); this.clock.sample(s.t, t); const f = this.bacsA(s.t), deckOn = (p: Vec3) => { const id = bacSous(p, f); return id && this.phaseDe(id).moving ? id : ''; };
    for (const m of s.mods) { let k = this.mods.get(m[0]); if (!k) this.mods.set(m[0], k = new Track(mixMod, farMod)); const p: Vec3 = [m[1], m[2], m[3]], deck = deckOn(p), o = f.get(deck); if (o) { p[0] -= o.x; p[2] -= o.z; } k.push(s.t, { pose: { p, q: [m[4], m[5], m[6], m[7]] }, v: [m[8], m[9], m[10]], w: [m[11], m[12], m[13]], steer: m[14], brake: m[15], deck }); }
    for (const q of s.pl) { if (q[0] === this.me) continue; let k = this.peds.get(q[0]); if (!k) this.peds.set(q[0], k = new Track(mixPlay, farPlay)); const p: Vec3 = [q[1], q[2], q[3]], deck = q[6] ? '' : deckOn(p), o = f.get(deck); if (o) { p[0] -= o.x; p[2] -= o.z; } k.push(s.t, { p, yaw: q[4], pitch: q[5], module: q[6], seat: q[7], flags: q[8], deck }); }
    // remonté, dégagé, déposé ailleurs : même siège, autre endroit
    { const q = this.self; if (this.selfT && q.seat?.module === s.self.seat?.module && q.aboard === s.self.aboard && saute(q.p, s.self.p, s.t - this.selfT)) fondu(); this.selfT = s.t; }
    const l = this.local, avait = this.self.lit; this.self = s.self; if (s.self.lit && !avait) { this.rig.yaw = s.self.lit.yaw; this.rig.pitch = -0.25; } l.hist.seq = Math.max(l.hist.seq, s.ack); this.mode(s.self); this.driving();
    if (!this.rig.fall) l.correct(s, (id) => this.auth(id, s.t), f, () => this.worldYaw(), (y) => { this.rig.yaw = y; });
  }
  /** Dernier état reçu d'un module, à l'instant du paquet seulement : corriger avec un état plus ancien ferait reculer le convoi. */
  private auth(id: string, t?: number): Body | null { const k = this.mods.get(id)?.last(); if (!k || (t !== undefined && k.t !== t)) return null; const x = this.bacsA(k.t).get(k.v.deck) ?? { x: 0, z: 0 }; return { p: [k.v.pose.p[0] + x.x, k.v.pose.p[1], k.v.pose.p[2] + x.z], q: k.v.pose.q, v: k.v.v, w: k.v.w }; }
  /** Applique un changement de siège, de module ou de station debout décidé par le serveur. */
  private mode(s: SelfState) {
    const key = s.seat ? `${s.seat.module}/${s.seat.seat}` : 'pied'; if (key === this.seatKey) return; const first = this.seatKey === '?', was = this.seatKey; this.seatKey = key; if (!first) this.passer(was, key, this.me); const l = this.local;
    if (s.seat) { l.walk = null; this.rig.yaw = 0; this.rig.pitch = ui.get().touch ? -0.05 : 0.04; /* petit écran : on relève le regard, la route occupe l'image */ this.hand = true; if (!first) this.sound.play('porte-fin'); if (s.seat.seat === 0 && this.sound.active) this.sound.play('moteur'); }
    else { l.stand(s); this.rig.yaw = wrap(s.yaw); if (was !== 'pied' && !first) this.rig.pitch = 0; }
    this.driving();
  }
  /** Convoi prédit : celui dont on tient le volant, sauf pendant la traversée où le bac le porte. */
  private driving() {
    const s = this.self?.seat, l = this.local; let ids: string[] = [];
    if (s) { const e = l.ents.get(s.module); if (e && layoutOf(e.spec).seats[s.seat]?.driver && !e.tow) { ids = l.chain(e.id); const k = this.mods.get(e.id)?.last(); if (k?.v.deck || !ids.every((i) => this.mods.has(i))) ids = []; } }
    l.predict(ids, (id) => this.auth(id));
  }
  private worldYaw() { const a = this.local.walk?.aboard, p = a ? this.shown.get(a) : null; return this.rig.yaw + (p ? yawOf(p.q) : 0); }

  // -------------------------------------------------------------- événements
  private event(e: Ev) {
    const now = performance.now(), left = (u: number) => Math.max(0.4, (u - this.clock.now(now)) / 1000);
    switch (e.k) {
      case 'chute': { const dur = left(e.until); this.falls.set(e.player, { t0: now, until: now + dur * 1000, flat: e.flat, v: e.v }); this.sound.play('chute', e.player === this.me ? undefined : e.p);
        if (e.player === this.me) { const a = this.rig.eye.p; this.rising = false; this.rig.fall = { t: 0, dur, from: [...a], v: e.v, flat: e.flat, yaw: this.rig.yaw, ground: this.floorAt(e.p) }; } break; }
      case 'choc': this.sound.play('choc', this.local.convoy.includes(e.module) ? undefined : e.p, e.force); if (this.local.convoy.includes(e.module)) this.mood('alerte'); break;
      case 'radio': { if (this.com.radio(e)) break; const n = e.from === this.me ? 'Vous' : this.players.get(e.from)?.name ?? 'Un voyageur'; ui.toast(`${n} : ${e.text}`); if (e.voie === 'cb') this.sound.play('radio-ondes'); break; }
      case 'retires': for (const k of e.l) if (e.la) this.local.sim.retirer(k, ...lieuDecor(k)); else this.local.sim.remettre(k); this.world.decor?.retirer(e.l, e.la); break;
      case 'couches': for (const [x, z, vx, vz] of e.l) { this.local.sim.coucher({ x, z, vx, vz, kg: 0 }); this.world.renverser?.(x, z, vx, vz); } break;
      case 'klaxon': { const f = this.avertit.get(e.module); if (e.on) this.avertit.set(e.module, now + 8000); else if (f) this.avertit.set(e.module, Math.min(f, Math.max(now, f - 8000 + COUP_BREF * 1000))); /* appui et relâché peuvent arriver ensemble */ break; }
      case 'invitation': case 'invitation-close': case 'duo': case 'duo-fin': this.duos.evenement(e, now); if (e.k === 'duo' && (e.a === this.me || e.b === this.me)) ui.taire('duo'); /* « Proposé à… » n'a plus lieu d'être */ break;
      case 'emote': this.emotes.set(e.player, { e: e.emote, until: now + (e.emote === 'dormir' ? 90_000 : 3500) }); break;
      case 'fantome': for (const m of this.local.sim.mods.values()) { const o = m.owner === e.a ? e.b : m.owner === e.b ? e.a : null; if (o) { if (e.on) m.ghost.add(o); else m.ghost.delete(o); } } break;
      case 'info': ui.toast(e.text, undefined, e.fil); if (e.repere) guiderVers(e.repere.nom, e.repere.p); break;
      case 'acquis': ui.gagne(e.cle, e.nom, e.rarete); this.sound.play('reussite'); break;
      case 'recolte': { const moi = e.player === this.me, p = this.recoltes?.ou(e.id) ?? null; if (moi) this.recoltes?.commence(e.id, e.ms); if (moi || p) this.sound.recolter(e.player, e.geste, moi ? null : p, e.ms); this.recolter(e.id); break; }
      case 'recolte-fin': { const moi = e.player === this.me, p = this.recoltes?.ou(e.id) ?? null; if (moi || p) this.sound.finRecolte(e.player, e.ok, e.ok ? e.matiere : null, moi ? null : p); if (moi) { this.recoltes?.finit(); if (e.ok && e.matiere) { ui.toast(`${e.n} ${MATIERE[e.matiere].label.toLowerCase()} dans le sac`); } } break; }
      case 'fret': this.annonces?.entendre(e.id, e.text, now + left(e.until) * 1000); ui.toast(e.text); this.sound.play('radio-ondes'); break;
      case 'recu': ui.set({ receipt: e.receipt }); this.sound.play('reussite'); break;
    }
  }
  private floorAt(p: Vec3) { const h = this.local.sim.rayon([p[0], p[1] + 1.5, p[2]], [0, -1, 0], 8); return h ? p[1] + 1.5 - h.t : p[1]; }
  act(a: Act, sound?: string): void {
    // ranger d'un geste : le couvercle se lève, puis retombe
    if (a.k === 'caser' && !ui.get().panel) { this.couvercle({ module: a.module, cle: a.casier }); setTimeout(() => { if (!ui.get().panel) this.couvercle(null); }, 1300); }
    if (this.busy) { if (performance.now() - this.busyAt > 700) ui.toast('Un instant, l’action précédente est en cours'); return; } this.busy = true; this.busyAt = performance.now(); void this.send(a).then((r) => { this.busy = false; if (r.ok) { if (sound) this.sound.play(sound as 'porte'); if (r.why) ui.toast(r.why, undefined, a.k === 'quete' ? 'quete' : undefined); } else { ui.toast(r.why ?? 'Impossible pour le moment'); this.sound.play('refus'); } });
  }
  send = (a: Act) => this.net.act(a);

  // -------------------------------------------------------------- commandes
  /** Boîte à gants ou coffre levé pendant qu'on regarde dedans. */ private leve: { module: string; cle: CleCasier } | null = null;
  private couvercle(q: { module: string; cle: CleCasier } | null) { const a = this.leve; if (a?.module === q?.module && a?.cle === q?.cle) return; this.leve = q; for (const [k, on] of [[a, false], [q, true]] as const) if (k && this.local.ents.has(k.module)) { this.sound.play('porte'); void this.send({ k: 'module', module: k.module, set: { [k.cle]: on } }).catch(() => {}); } /* hors de la file des gestes : le couvercle ne retient pas ce qu'on range */ }
  open(p: Panel) { { const v = p === 'consigne' ? casierVise.id : null, i = v ? v.indexOf(':') : -1; this.couvercle(i > 0 ? { module: v!.slice(0, i), cle: v!.slice(i + 1) as CleCasier } : null); } const was = ui.get().panel; if (was === 'garage' && p !== 'garage') this.preview(null); ui.set({ panel: p, viseur: false }); this.input.blocked = p !== null; if (p) { this.input.unlock(); this.input.release(); if (p !== was) this.sound.play(p === 'radio' ? 'radio-ondes' : 'page'); } }
  preview(m: ModuleEnt | null) { const p = this.previewed; if (p && p.id !== m?.id) { const e = this.local.ents.get(p.id); if (e) this.ents.setModule(e); } this.previewed = m; if (m) this.ents.setModule(m); }
  private key(k: Key) {
    if (!this.ready) return; const p = ui.get().panel;
    switch (k) {
      case 'vol': this.voler(); break; case 'aligner': this.basculerPose(); break; case 'cb': this.com.tenirCb(true); break; case 'cb-fin': this.com.tenirCb(false); break;
      case 'agir': if (ui.get().viseur && this.input.manette) void this.photo(); /* la manette n'a pas de touche photo à elle */ else if (this.rig.fall) this.rise(); else if (this.choice.primary) this.choice.primary.run(); else if (this.choice.info) ui.toast(this.choice.info); break;
      case 'secondaire': { if (this.duos.enVue) { const i = this.duos.decliner(performance.now()); if (i) void this.send({ k: 'repondre', invitation: i, oui: false }); break; } this.choice.secondary?.run(); break; }
      case 'klaxon': if (this.self?.seat?.seat === 0) { this.sound.klaxon(true, sonAvertisseur(this.local.ents.get(this.self.seat.module)), tonAvertisseur(this.self.seat.module)); this.corne = true; this.act({ k: 'klaxon', on: true }); const t = performance.now(); this.horns = [...this.horns.filter((h) => t - h < 2600), t]; if (this.horns.length >= 3 && Math.abs(this.speed()) < 0.6) { this.horns = []; this.mood('salut'); } } break;
      case 'klaxon-fin': this.sound.klaxon(false); if (this.corne) this.corne = false, this.act({ k: 'klaxon', on: false }); break;
      case 'main': if (ui.get().viseur && this.input.manette) ui.set({ viseur: false }); else if (this.self?.seat?.seat === 0) { this.hand = !this.hand; this.sound.play('frein-main'); } break;
      case 'menu': if (ui.get().viseur) ui.set({ viseur: false }); else this.open(p ? null : 'menu'); break;
      case 'carte': this.open(p === 'carte' ? null : 'carte'); break; case 'carnet': this.open(p === 'carnet' ? null : 'carnet'); break; case 'radio': this.open('radio'); break;
      case 'sac': if (p === 'consigne') this.open(null); else { casierVise.soi = true; this.open('consigne'); } break;
      case 'garage': if (this.nearGarage()) this.open('garage'); else if (this.roulant()) this.open('garage'); else { const e = this.rig.eye.p, f = garageProche(e); ui.toast(`${f.label} : à ${(Math.hypot(f.x - e[0], f.z - e[2]) / 1000).toFixed(1).replace('.', ',')} km d’ici`, { nom: 'M’y guider', faire: () => ui.set({ waypoint: [f.x, f.z] }) }); } break;
      case 'photo': if (ui.get().viseur) void this.photo(); else ui.set({ viseur: true }); break; case 'geste': { const i = this.duos.accepter(performance.now()); if (i) { void this.send({ k: 'repondre', invitation: i, oui: true }).then((r) => { if (!r.ok) ui.toast(r.why ?? 'Trop tard'); }); break; } gestes.appui(); break; } case 'geste-fin': gestes.relache(); break;
    }
  }
  private rise() { const f = this.rig.fall; if (f && f.t > 0.9) { this.rising = true; f.dur = Math.min(f.dur, f.t + 0.45); } }
  private tourPonts = 0; private traversees = new Map<string, FerryPhase>();
  /** Un bac dont on n'a encore rien reçu attend à son quai. */
  private phaseDe(id: string): FerryPhase { return id === 'bac' ? this.ferry : this.traversees.get(id) ?? { id, from: 'ouest', moving: false, t0: 0 }; }
  private bacsA(t: number): Bacs { return new Map(BACS.map((b) => [b.id, ferryAt(this.phaseDe(b.id), t, b)])); }
  nearGarage() { const p = this.rig.eye.p; const f = garageProche(p); return Math.hypot(p[0] - f.x, p[2] - f.z) < WALL_ZONE; }
  // -------------------------------------------------------------- pont élévateur
  private ponts = new Map<string, { avant: PontPhase | null; f: PontPhase }>(); private pontVu: PontVu | null = null;
  /** Hauteur à l'instant demandé ; l'affichage, un peu en retard sur le serveur, peut encore lire l'ordre précédent. */
  private hauteur(id: string, t: number) { const k = this.ponts.get(id); return k ? pontA(k.avant && t < k.f.t0 ? k.avant : k.f, t).h : 0; }
  private porte(module: string) { for (const k of this.ponts.values()) if (k.f.module === module) return true; return false; }
  /** Plateau affiché au même instant que les modules distants : les roues ne s'en décollent pas. */
  private lever(t: number) {
    for (const p of PONTS) { const h = this.hauteur(p.id, t), id = this.ponts.get(p.id)?.f.module, m = id ? this.local.sim.mods.get(id) : null, q = id ? this.shown.get(id) : null, j = m?.wheels.find((w) => w.jockey); this.world.setPont(p.id, h, j && q ? pontLocal(p, toWorld(q, [j.x, 0, j.z]))[2] : null); }
  }
  /** Ce que porte le pont voisin, avec les mêmes mesures que le serveur. */
  /** Place libre à gauche puis à droite d'un pont, mesurée une fois, plateau baissé. */
  private largeurs = new Map<string, [number, number]>();
  private large(p: (typeof PONTS)[number], h: number, module: string | null): 'gauche' | 'droite' {
    let l = this.largeurs.get(p.id); if (!l && h === 0) { const x = Math.cos(p.yaw), z = -Math.sin(p.yaw), d = (s: number) => this.local.sim.rayon([p.x + x * s * 1.6, p.y + 1.1, p.z + z * s * 1.6], [x * s, 0, z * s], 12)?.t ?? 12; l = [d(-1), d(1)]; /* rien touché : murs pas encore chargés, on remesurera */ if (Math.min(...l) < 12) this.largeurs.set(p.id, l); }
    const q = module ? this.shown.get(module) : null, sens = q && Math.cos(yawOf(q.q) - p.yaw) < 0 ? -1 : 1; return l && (l[1] - l[0]) * sens > 0.8 ? 'droite' : 'gauche';
  }
  private voirPont(now: number): PontVu | null {
    const e = this.rig.eye.p, p = pontProche(e, 60); if (!p) return null; const f: PontPhase = this.ponts.get(p.id)?.f ?? { id: p.id, de: 0, vers: 0, t0: 0, module: null }, q = pontA(f, now), c = f.module ? { module: f.module, approche: null } : surPont(p, q.h, [...this.local.sim.mods.values()].map((m) => ({ id: m.id, pose: this.shown.get(m.id) ?? this.local.sim.pose(m), lay: m.lay }))), s = c.module ? this.local.ents.get(c.module)?.spec : null;
    const pris = this.local.ents.get(c.module ?? c.approche?.id ?? ''); let sol: string | null = null, prox = 5; if (pris && pris.owner !== this.me && Math.abs(this.speed()) < 0.6) for (const m of this.local.ents.values()) { const o = m.owner === this.me && this.shown.get(m.id); if (!o || Math.hypot(o.p[0] - p.x, o.p[2] - p.z) > 58) continue; const d = this.self?.seat?.module === m.id ? 0 : this.ecart(m.id); if (d < prox) { prox = d; sol = m.id; } }
    return { id: p.id, pres: Math.hypot(e[0] - p.x, e[2] - p.z) < 13.5, module: c.module, approche: c.approche, sol, cour: [...this.local.ents.values()].filter((m) => { const o = this.shown.get(m.id); return m.owner === this.me && o && Math.hypot(o.p[0] - p.x, o.p[2] - p.z) < 60; }).map((m) => m.id), leve: q.h > 0, haut: !!s && q.h >= courseDe(p, s) - 0.02, mouvement: q.fini ? 0 : f.vers > f.de ? 1 : -1, large: this.large(p, q.h, c.module) };
  }
  private roulant() { const e = this.rig.eye.p; for (const [id, m] of this.local.ents) { if (m.spec.kind !== 'atelier' || !(m.owner === this.me || m.access === 'tous' || m.access === 'amis' && this.meP?.friends.includes(m.owner))) continue; const p = this.shown.get(id); if (p && Math.hypot(p.p[0] - e[0], p.p[2] - e[2]) < 24) return true; } return false; }
  private travail(id: string) { return !!this.pontVu?.pres && this.pontVu.module === id || this.roulant(); }
  /** Remettre en état ou monter une pièce : aussi au sol, quand un autre occupe le pont. */
  private reparable(id: string) { return this.pontVu?.sol === id || this.travail(id); }
  /** Du joueur à la caisse d'un véhicule, au sol. */
  /** Où est un objet dans le monde, à travers son meuble ou son véhicule. */
  private ouEst(id: string): Vec3 | null { const i = this.local.items.get(id), l = i?.loc.at === 'meuble' ? this.local.items.get(i.loc.meuble)?.loc : i?.loc, v = vehiculeDe(l), m = v ? this.shown.get(v) : null, q = l?.at === 'monde' ? l.p : l?.at === 'module' && m ? toWorld(m, l.p) : l?.at === 'casier' && m ? toWorld(m, casierDe(this.local.ents.get(l.module)!.spec, l.casier)?.p ?? [0, 0, 0]) : null; return q; }
  private ecart(id: string) { const q = this.shown.get(id), e = this.local.ents.get(id); if (!q || !e) return 99; const v = toLocal(q, this.rig.eye.p); return Math.hypot(Math.max(0, Math.abs(v[0]) - e.spec.wid / 2), Math.max(0, Math.abs(v[2]) - e.spec.len / 2)); }
  private sous: string | null = null;
  private dessous() { const k = this.pontVu, p = k?.leve ? PONTS.find((q) => q.id === k.id) : null, w = this.local.walk; return k?.module && p && w && !w.aboard && sousPont(p, this.hauteur(k.id, this.clock.now(performance.now())), w.p, 0) ? k.module : null; }
  /** Vue d'atelier : on tourne autour de l'élément travaillé, cadré dans la partie de l'écran que la tablette laisse libre. */
  private vue: { t: number; /** champ de l'écran debout, en degrés */ fov?: number; a: number; but: number; flanc: string; h: number; bord: [number, number]; id: string; /** ce dont dépend l'angle de vue */ cle: string; /** pièce cadrée de près : hauteur, avancée et recul lissés */ y: number; z: number; r: number; vise: Vise | null; /** pièce d'un flanc : décalage vers lui */ x?: number; /** d'où part le glissement vers le dedans */ de?: Eye } | null = null; private tour = [0, 0]; private recul = 1;
  private cadrer(dt: number, e: Eye): Eye {
    this.ents.travaillerSous(this.sous); const w = ui.get().panel === 'garage' ? ui.get().travaux : null, pose = w && this.shown.get(w.module), ent = w && this.local.ents.get(w.module); if (!w || !pose || !ent) { if (this.vue) { this.ents.montrerMoteur(null); this.ents.studio = null; } this.vue = null; this.world.lampe = this.choice.pick?.t === 'organe' ? 1.5 : 1; return e; }
    const s = (this.previewed?.id === w.module ? this.previewed : ent).spec, v = this.vue ??= { t: this.self!.seat ? 1 : 0, a: 0, but: 0, flanc: '', h: s.hei, bord: [0, 0], id: '', cle: '', y: s.hei * 0.45, z: 0, r: 0, vise: null }, neuf = v.id !== w.module; v.id = w.module;
    if (v.flanc !== w.flanc || neuf) { v.flanc = w.flanc; this.tour = [0, 0]; }
    if (w.dedans) return this.dedans(dt, e, v, pose, s, w.dedans);
    const vue = w.vise ? viser(w.vise, s) : null; if (v.vise !== (w.vise ?? null)) { v.vise = w.vise ?? null; this.tour = [0, 0]; this.recul = 1; } this.ents.montrerMoteur(w.vise === 'moteur' ? w.module : null); this.world.lampe = w.vise === 'dessous' ? 2.8 : w.vise === 'moteur' ? 1.4 : w.clair ? 1.5 : 1;
    // angle d'où aucune colonne ne passe devant le véhicule, et d'où il tient dans la place laissée par le panneau
    const pt = this.pontVu?.module === w.module ? PONTS.find((q) => q.id === this.pontVu!.id) ?? null : null, k0 = `${w.flanc}|${w.vise}|${s.len}|${s.wid}|${innerWidth}x${innerHeight}|${v.bord.map((x) => x.toFixed(2))}|${!!pt}`;
    if (v.cle !== k0) { const tv = Math.tan((innerWidth < innerHeight ? 78 : 52) * Math.PI / 360); v.cle = k0; v.but = yawOf(pose.q) + degager(pt && pontLocal(pt, pose.p), pt ? yawOf(pose.q) - pt.yaw : 0, s, w.flanc === 'droite' ? 1 : -1, vue?.a ?? 0.98, vue && { ...vue, x: /^(aile|porte[GD]|roues)/.test(w.vise!) ? (w.flanc === 'droite' ? 1 : -1) * s.wid * 0.42 : 0 }, tv * innerWidth / innerHeight * (1 - v.bord[0])); if (neuf) v.a = v.but; }
    v.a += wrap(v.but + this.tour[0]! - v.a) * (1 - Math.exp(-dt * 6)); v.h = lerp(v.h, s.hei, 1 - Math.exp(-dt * 6)); v.t = Math.min(1, v.t + dt / 0.6);
    const lisse = 1 - Math.exp(-dt * 5), cap = yawOf(pose.q); v.y = lerp(v.y, vue?.y ?? v.h * 0.45, lisse); v.z = lerp(v.z, vue?.z ?? 0, lisse);
    const r = document.querySelector('.sheet.tablette, .studio-bas')?.getBoundingClientRect(); if (r && r.width) v.bord = r.width < innerWidth * 0.75 ? [Math.min(0.7, r.right / innerWidth), 0] : [0, Math.min(0.75, 1 - r.top / innerHeight)];
    const tv = Math.tan(this.camera.fov / 2), th = tv * innerWidth / innerHeight, R = clamp((s.len + 1.6) / (2 * (innerWidth < innerHeight ? 0.81 * innerWidth / innerHeight : th) * (1 - v.bord[0])), 5.6, 13), X = v.x = lerp(v.x ?? 0, w.vise && /^(aile|porte[GD]|roues)/.test(w.vise) ? (w.flanc === 'droite' ? 1 : -1) * s.wid * 0.42 : 0, lisse), c: Vec3 = [pose.p[0] + Math.sin(cap) * v.z + Math.cos(cap) * X, pose.p[1] + v.y, pose.p[2] + Math.cos(cap) * v.z - Math.sin(cap) * X], dx = Math.sin(v.a), dz = Math.cos(v.a), up = clamp((vue ? vue.up : 1.25) + this.tour[1]!, -1.4, 3);
    // l'œil reste dans la pièce : rayon tiré depuis l'extérieur des colonnes jusqu'au premier mur
    const dep = Math.min(3.9, 2.4 / Math.max(0.1, Math.abs(Math.sin(v.a - cap)))), hit = this.local.sim.rayon([c[0] + dx * dep, c[1] + up * 0.6, c[2] + dz * dep], [dx, 0, dz], Math.max(0.1, R - dep)), loin = hit ? Math.max(3.4, dep + hit.t - 0.35) : R, but = vue ? clamp(vue.r * this.recul, 1.5, loin) : clamp(loin * this.recul, 3, loin), d = v.r = v.r ? lerp(v.r, but, lisse) : but, pont = this.pontVu?.module === w.module ? PONTS.find((q) => q.id === this.pontVu!.id) : null;
    const p: Vec3 = [c[0] + dx * d, Math.max(pose.p[1] - (this.pontVu?.leve ? 1.2 : -0.5), Math.min(c[1] + up, pont ? pont.y + 3.7 : Infinity)), c[2] + dz * d], lx = c[0] - p[0], ly = c[1] - p[1], lz = c[2] - p[2];
    // deux projecteurs suivent l'œil : le premier par-dessus l'épaule, le second plus doux, de l'autre côté
    if (w.clair) { const l = Math.hypot(lx, lz) || 1, ux = lz / l, uz = -lx / l, au = (cote: number, k: number, h: number): Vec3 => [c[0] - lx * k + ux * cote * l, c[1] + h, c[2] - lz * k + uz * cote * l]; this.ents.studio = [{ p: au(-0.45, 0.8, 0.9 + l * 0.32), color: [1, 0.94, 0.85], power: 2 * l * l, range: l * 5 }, { p: au(0.7, 0.55, 0.5 + l * 0.15), color: [0.86, 0.93, 1], power: 0.9 * l * l, range: l * 5 }]; } else this.ents.studio = null;
    // de trois quarts, le bout le plus proche paraît plus grand : on vise le milieu de ce qui se voit, pas celui du véhicule
    let milieu = 0; if (!vue) { const L = Math.hypot(lx, lz) || 1, fx = lx / L, fz = lz / L; let g = 9, r = -9; for (const kx of [-1, 1]) for (const kz of [-1, 1]) { const px = lx + Math.sin(cap) * kz * s.len / 2 + Math.cos(cap) * kx * s.wid / 2, pz = lz + Math.cos(cap) * kz * s.len / 2 - Math.sin(cap) * kx * s.wid / 2, k = Math.atan2(px * fz - pz * fx, Math.max(0.3, px * fx + pz * fz)); g = Math.min(g, k); r = Math.max(r, k); } milieu = (g + r) / 2; if (innerWidth < innerHeight) v.fov = lerp(v.fov ?? 78, clamp(2 * Math.atan(Math.tan((r - g) / 2 * 1.12 + 0.03) * innerHeight / innerWidth) * 180 / Math.PI, 66, 108), lisse);   /* écran bas : le toit et la galerie tiennent dans la bande laissée libre, même quand un mur empêche de reculer */ if (innerWidth >= innerHeight && innerHeight <= 520) v.fov = lerp(v.fov ?? 72, clamp(2 * Math.atan((s.hei * 0.55 + (s.rack ? 0.35 : 0.2)) / Math.max(1.5, L - s.len * 0.3) / (1 - v.bord[1])) * 180 / Math.PI, 66, 100), lisse); } else if (innerWidth < innerHeight) v.fov = lerp(v.fov ?? 78, 92, lisse);
    const yaw = Math.atan2(lx, lz) + milieu - Math.atan(v.bord[0] * th), pitch = -Math.atan2(ly, Math.hypot(lx, lz)) + Math.atan(v.bord[1] * tv), q = mul([0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)], [Math.sin(pitch / 2), 0, 0, Math.cos(pitch / 2)]), u = v.t * v.t * (3 - 2 * v.t);
    return u >= 1 ? { p, q } : { p: [lerp(e.p[0], p[0], u), lerp(e.p[1], p[1], u), lerp(e.p[2], p[2], u)], q: slerp(e.q, q, u) };
  }
  /** L'œil entre dans le véhicule et se tourne vers ce qu'on garnit ; glisser fait tourner la tête. */
  private dedans(dt: number, e: Eye, v: NonNullable<Game['vue']>, pose: Pose, s: ModuleEnt['spec'], ou: string): Eye {
    if (v.cle !== 'dedans' + ou) { v.cle = 'dedans' + ou; this.tour = [0, 0]; this.recul = 1; v.t = 0; v.de = { p: this.rig.eye ? this.camera.position.asArray() as Vec3 : e.p, q: [...this.camera.rotationQuaternion!.asArray()] as Pose['q'] }; } v.t = Math.min(1, v.t + dt / 0.9);
    const [o, c] = coinDedans(ou, s, ui.get().travaux?.vise !== 'siege' && !s.modele && (this.local.ents.get(v.id)?.parts.siege?.cond ?? 1) < 0.32), r = document.querySelector('.studio-bas')?.getBoundingClientRect(), bas = r ? clamp(1 - r.top / innerHeight, 0, 0.75) : 0, tv = Math.tan(this.camera.fov / 2), dx = c[0] - o[0], dy = c[1] - o[1], dz = c[2] - o[2], yaw = Math.atan2(dx, dz) - this.tour[0]! * 0.8, pitch = clamp(-Math.atan2(dy, Math.hypot(dx, dz)) + Math.atan(bas * tv) - this.tour[1]! * 0.5, -1.45, 1.45);
    const l = mul([0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)], [Math.sin(pitch / 2), 0, 0, Math.cos(pitch / 2)]), au = (x: Vec3): Vec3 => { const p = new Vector3(...x).applyRotationQuaternion(new Quaternion(...pose.q)); return [pose.p[0] + p.x, pose.p[1] + p.y, pose.p[2] + p.z]; }, p = au(o), q = mul(pose.q, l), u = v.t * v.t * (3 - 2 * v.t), de = v.de ?? e;
    this.world.lampe = 1.6; this.ents.studio = [{ p: au([o[0] * 0.5, o[1] + 0.12, o[2]]), color: [1, 0.94, 0.86], power: 1.1, range: 5 }]; return u >= 1 ? { p, q } : { p: [lerp(de.p[0], p[0], u), lerp(de.p[1], p[1], u), lerp(de.p[2], p[2], u)], q: slerp(de.q, q, u) };
  }
  /** Humeur passagère de Sherlock, sur le tableau de bord du véhicule occupé. */
  private mood(h: Humeur) { this.ents?.sherlock.mood(h); }
  /** Angle entre le véhicule et ce qu'il tire, null sans remorque. */
  private pli(): number | null { const [a, b] = this.local.convoy.slice(0, 2).map((id) => this.local.sim.mods.get(id)); return a && b ? wrap(yawOf(this.local.sim.pose(b).q) - yawOf(this.local.sim.pose(a).q)) : null; }
  /** La cabine se prépare entre deux images légères, jamais pendant qu'on charge. */
  private derriere = 0;
  /** Seulement à l'arrêt : au volant, aucune image n'est retardée pour une cabine que l'on n'ouvrira peut-être pas. */
  private prechauffer() {
    const calme = (ok: () => void) => { setTimeout(() => (Math.abs(this.speed()) > 0.5 || document.hidden ? calme(ok) : window.requestIdleCallback ? window.requestIdleCallback(() => ok(), { timeout: 1200 }) : ok()), Math.abs(this.speed()) > 0.5 ? 1000 : 160); };
    if (this.ready && this.meP) void this.presentoir.prechauffer(this.meP.avatar, () => new Promise(calme)).catch(() => {});
  }
  /** Vitesse simulée ou reçue, jamais déduite de l'image. */
  private vitesseDe(id: string): Vec3 | null { const m = this.local.sim.mods.get(id); if (m && !m.kinematic) { const v = m.body.linvel(); return [v.x, v.y, v.z]; } const k = this.mods.get(id)?.last(); return !k ? null : k.v.deck ? [0, 0, 0] /* porté par le bac */ : [...k.v.v]; }
  speed() { const s = this.self?.seat?.module ?? this.local?.walk?.aboard; if (!s) return 0; const m = this.local.sim.mods.get(s); if (m && !m.kinematic) return this.local.sim.speed(m); const k = this.mods.get(s)?.last(); if (!k || k.v.deck) return 0; /* porté par le bac : immobile sur le pont */ const y = yawOf(k.v.pose.q); return k.v.v[0] * Math.sin(y) + k.v.v[2] * Math.cos(y); }

  // -------------------------------------------------------------- pas fixe
  /** gaz et frein vraiment appliqués au volant, null ailleurs */ private effort: ReturnType<typeof driveOf> | null = null;
  private step() {
    const seat = this.self!.seat, v = this.speed(), a = this.input.step(DT, v, seat?.seat === 0 ? this.pli() : null), pitch = this.rig.pitch, l = this.local; let c: Cmd; this.axes = { ...a };
    if (this.vol) { a.throttle = a.steer = a.fwd = a.side = 0; a.brake = 1; a.jump = a.crouch = a.run = false; }
    this.rig.presse = seat ? Math.abs(a.throttle) > 0.1 : Math.abs(a.fwd) + Math.abs(a.side) > 0.1; this.ents.presser?.(this.rig.presse);
    if (seat) { if (a.throttle && this.hand && seat.seat === 0) this.hand = false; c = [this.hand ? BTN.hand : 0, a.throttle, a.steer, a.brake, this.rig.yaw, pitch]; }
    else { if (a.jump) this.jumpT = 0.1; else this.jumpT -= DT; c = [(a.run ? BTN.run : 0) | (this.jumpT > 0 ? BTN.jump : 0) | (a.crouch ? BTN.crouch : 0), a.fwd, a.side, 0, wrap(this.rig.yaw), pitch]; const g = this.duos.commande(c, l.walk!.p, this.rig.yaw, performance.now()); if (g) { c = g.c; this.rig.yaw = g.yaw; } }
    // on accélère sans avancer : proposer de se dégager
    this.coince = seat?.seat === 0 && Math.abs(a.throttle) > 0.5 && Math.abs(v) < 0.5 ? this.coince + DT : /* « Dépannage » affiché reste sur la touche tant qu'on n'est pas reparti */ Math.max(0, Math.min(this.coince, 3) - DT * (Math.abs(v) > 1.5 ? 4 : seat?.seat === 0 && this.coince > 1.5 ? 0 : 1));
    if (this.rig.fall) c = [this.rising ? BTN.jump : 0, 0, 0, 0, this.rig.yaw, pitch];
    // valeurs arrondies : le serveur et la prédiction lisent exactement les mêmes nombres
    c = c.map((q, i) => i ? Math.round(q * 1e4) / 1e4 : q) as Cmd;
    if (++this.tourPonts % 40 === 1) { const ici = [[this.rig.eye.p[0], this.rig.eye.p[2]]] as [number, number][]; suivrePonts(ici); suivreBacs(ici); }
    for (const p of PONTS) l.lift(p.id, this.hauteur(p.id, this.clock.now(performance.now())));
    const n = l.step(c, this.bacsA(this.clock.now(performance.now())), (d) => { this.rig.yaw = wrap(this.rig.yaw + d); }, !this.rig.fall && !this.self!.lit);
    this.pending.push(c); if (this.pending.length >= 3) { this.net.input(n - this.pending.length + 1, this.pending); this.pending = []; }
    this.effort = seat?.seat === 0 ? driveOf(c, v) : null; /* « arrière » en roulant freine : le moteur ne force pas */ this.load = lerp(this.load, this.effort ? Math.abs(this.effort.throttle) : 0.15, 0.12); const h = l.convoy[0] ? l.sim.mods.get(l.convoy[0]) : null;
    if (h) { this.slip = Math.max(...h.wheels.map((w) => w.grounded ? w.slip : 0)); this.surface = h.surface; }
    this.accel = lerp(this.accel, (v - this.lastV) / DT, 0.12); this.lastV = v;
  }

  // -------------------------------------------------------------- image
  /** temps passé depuis la dernière image dessinée */ private ecoule = 0; private attente: Attente;
  private frame() {
    this.arriver();
    const now = performance.now(), l = this.local; this.ecoule += this.engine.getDeltaTime() / 1000; if (!this.self || !this.attente.libre(now)) return;
    const dt = Math.min(0.1, this.ecoule), perdu = this.ecoule - dt; this.ecoule = 0; if (perdu > DT) l.rattraper(Math.floor(perdu / DT), this.pending.length);
    this.input.poste = !!this.com?.auPoste(); this.input.poll(dt); const [lx, ly] = this.input.takeLook(); if (!this.input.blocked) if (this.duos.tourne) this.duos.tourner(lx, ly); else this.rig.turn(lx, ly, !!this.self.seat && !this.vol);
    const t = this.clock.received(now) - this.clock.delay(), f = this.bacsA(this.clock.now(now));
    this.remote(t, dt, f); this.acc = Math.min(this.acc + l.allure.pas(dt), 0.1); while (this.acc >= DT) { this.acc -= DT; this.step(); }
    const a = this.acc / DT; l.tick(dt); this.pose(a, dt); for (const [id, q] of f) this.world.setFerry(id, q, id !== 'bac' || !!this.bac?.active); this.lever(t);
    const eye = this.vol ? this.planer(dt) : this.presentoir.oeil(this.duos.oeil(this.cadrer(dt, this.look(dt, a)), !this.self.seat && !l.walk?.aboard && !this.vue ? l.viewWalk(a) : null, this.rig.yaw, now, dt, (o, d, m) => l.sim.rayon(o, d, m)?.t ?? m), dt); this.rig.apply(this.camera, eye, this.presentoir.actif ? 42 : this.vue ? innerWidth < innerHeight ? this.vue.fov ?? 78 : innerHeight <= 520 ? (this.vue.vise ? 60 : this.vue.fov ?? 72) : 52 /* écran debout ou très bas : tout le véhicule tient en largeur */ : this.input.zoom ? settings.fov * 0.45 : settings.fov + (settings.motion && this.self.seat && !this.vol ? Rig.large(this.speed()) : 0), dt);
    const [x, y, z] = eye.p, far = Math.abs(this.speed()) * 5, fw = this.rig.forward; const corps = this.vol ? this.self.seat ? this.shown.get(this.self.seat.module)?.p ?? eye.p : l.walk!.p : null, file = this.vol ? Math.hypot(x - this.ouVol[0], z - this.ouVol[1]) > 40 * dt : false; this.ouVol = [x, z]; if (file) actif?.prevoir(Math.floor(x / TILE), Math.floor(z / TILE), true); /* en vol rapide rien ne touche le sol sous la caméra : il se calcule, sans être monté */ l.sim.focus(corps ? file ? [[corps[0], corps[2], corps[1]]] : [[corps[0], corps[2], corps[1]], [x, z, y, true]] : [[x, z, y], [x + fw[0] * Math.min(90, far), z + fw[2] * Math.min(90, far), y, true]], 130, 1, undefined, 1);
    const srv = this.clock.now(now), hour = hourAt(srv), env: Env = { hour, rain: rainAt(srv), wetness: wetnessAt(srv), day: clamp(Math.sin((hour - 6.2) / 24 * 2 * Math.PI) * 2.2 + 0.18, 0, 1), time: srv / 1000, camera: eye.p, quality: this.quality, froid: this.froid += ((settings.ciel && actif && actif.gen.atlas.temperature(eye.p[0] + actif.ox, eye.p[2] + actif.oz, eye.p[1]) < -1 ? 1 : 0) - this.froid) * (1 - Math.exp(-dt / 3)), lune: (Math.floor(srv / DAY_MS + 0.5) / 8 + 0.5) % 1, region: this.pays(eye.p) }; if (!settings.ciel) { env.froid = -1; env.lune = -0.5; } l.sim.wetness = env.wetness;
    this.people(t, now, a, f, dt); this.mouiller(dt); this.rouler(dt, env); this.cockpit(dt); this.gaze(); this.presentoir.placer(dt, this.camera);
    const near = { eye: eye.p, speed: this.speed(), quality: this.quality, trouves: this.meP?.sherlock };
    /* derrière la cabine fermée, le monde ne se dessine pas mais se tient prêt, une image sur quatre : si le véhicule roule encore, le décor est là en sortant */ this.derriere += dt; const suit = !this.presentoir.clos && ui.get().panel !== 'carte' || this.images % 4 === 0, pas = suit ? this.derriere : 0; if (suit) this.derriere = 0; if (suit) { this.annonces?.update(eye.p); this.recoltes?.update(eye.p); } this.ents.indice(this.ents.sherlock.present && this.places.clue(near)); for (const r of this.local.sim.renverses.splice(0)) { this.world.renverser?.(r.x, r.z, r.vx, r.vz); this.sound.play('chute', [r.x, this.floorAt([r.x, eye.p[1], r.z]), r.z], Math.min(1, r.kg / 25)); } this.nuanceurs.image(); /* avant le monde et les entités : ce qu'ils préparent hors de l'image trouvait sinon la part de la précédente épuisée, et n'était jamais prêt */ if (suit) this.world.update(pas, env); this.com.image3d(now); this.ents.update(dt, env, this.camera); this.presentoir.voiler(); if (suit) this.places.update(pas, near);
    this.hear(dt, env, eye); this.dessiner(now); this.images++; this.presentoir.photographier(now); this.stats(dt, now, env);
  }
  /** Change de niveau de rendu. Les nuanceurs d'ombre changent de forme : l'image se fige un instant plutôt que de clignoter avec les anciens. */
  private setQuality(q: Quality) { if (q === this.quality) return; this.quality = q; ui.set({ qualite: q }); this.world?.setQuality(q); }
  /** Modules distants : interpolés avec un léger retard, et convoi embarqué recollé au pont du bac. */
  private remote(t: number, dt: number, f: Bacs) {
    const l = this.local;
    for (const [id, e] of l.ents) {
      if (l.convoy.includes(id)) continue; const s = this.mods.get(id)?.at(t), pose: Pose = s ? { p: [s.pose.p[0] + (f.get(s.deck)?.x ?? 0), s.pose.p[1], s.pose.p[2] + (f.get(s.deck)?.z ?? 0)], q: s.pose.q } : this.shown.get(id) ?? e.pose; this.shown.set(id, pose); l.place(id, pose);
      const v = s ? s.v[0] * Math.sin(yawOf(pose.q)) + s.v[2] * Math.cos(yawOf(pose.q)) : 0, lay = l.sim.mods.get(id)?.lay ?? layoutOf(e.spec), sp = (this.spin.get(id) ?? 0) + (s?.deck ? 0 : v / lay.wheels[0]!.r * dt); this.spin.set(id, sp);
      this.ents.poseModule(id, pose, { corne: (this.avertit.get(id) ?? 0) > performance.now(), speed: v, steer: s?.steer ?? 0, brake: s?.brake === 1, recul: s?.brake === 2, lights: this.lit(id, pose.p), wheelSpin: lay.wheels.map(() => sp), wheelComp: Math.hypot(pose.p[0] - this.rig.eye.p[0], pose.p[2] - this.rig.eye.p[2]) < 70 ? l.sim.appuis(id, pose) : lay.wheels.map(() => 0.09) });
    }
  }
  private pose(a: number, _dt: number) {
    const l = this.local; for (const id of l.convoy) { const p = l.view(id, a), m = l.sim.mods.get(id); if (!p || !m) continue; this.shown.set(id, p); const h = l.sim.mods.get(l.convoy[0]!)!, vm = l.sim.speed(m), k = l.hist.pending().at(-1)?.c, w = m.wheels.filter((q) => !q.jockey); this.ents.poseModule(id, p, { corne: this.corne && id === this.self?.seat?.module, speed: l.sim.speed(m), steer: m.steer, gaz: this.self?.seat?.seat === 0 && id === l.convoy[0] ? this.load : undefined, brake: !!k && (k[3] > 0.05 || (k[1] < 0 && l.sim.speed(h) > 0.8)), recul: !!k && !!this.self?.seat && engage(k, l.sim.speed(h)), lights: this.lit(id, p.p), wheelSpin: w.map((q) => q.spin), wheelComp: l.sim.appuis(id, p), rapport: m === h && isCar(m.spec.kind) ? rapportDe(m.elan, vm, this.load > 0.05 ? this.load : 0) + 1 : undefined }); }
  }
  /** Feux automatiques : de nuit, sous la pluie et en tunnel, pour un convoi occupé. */
  private lit(id: string, p: Vec3) {
    let h = this.local.ents.get(id); for (let i = 0; i < 12 && h?.tow; i++) h = this.local.ents.get(h.tow) ?? undefined; if (!h) return false; let used = this.self?.seat?.module === h.id; if (!used) for (const q of this.peds.values()) if (q.last()?.v.module === h.id && q.last()!.v.seat >= 0) { used = true; break; }
    if (!used) return false; const s = this.clock.now(performance.now()), hr = hourAt(s); return hr < 7.3 || hr > 18.6 || rainAt(s) > 0.25 || !!this.tunnelAt(p);
  }
  private tunnelAt(p: Vec3) { const n = nearestRoad(p[0], p[2], 9); return !!n?.sample.tunnel && Math.abs(p[1] - n.sample.y) < 6; }
  private eyeOf(module: string, seat: number): { p: Vec3; yaw: number } | null { const e = this.local.ents.get(module), s = e && layoutOf(e.spec).seats[seat]; return s ? { p: [s.x, s.y + 0.66 + settings.seat * 0.1, s.z + 0.06], yaw: s.yaw } : null; }
  private look(dt: number, a: number): Eye {
    const s = this.self!, l = this.local; if (this.rig.fall) { const f = this.rig.fall, e = this.rig.falling(dt, f, settings.motion); if (f.t >= f.dur) { this.rig.fall = null; this.rig.pitch = 0; if (!s.seat) l.stand(s); } return e; }
    if (s.seat) { const e = this.eyeOf(s.seat.module, s.seat.seat), p = this.shown.get(s.seat.module); if (e && p) return this.rig.seat(dt, this.seatKey, p, e.p, e.yaw, settings.motion, this.surface, s.seat.seat < 2 ? this.ents.vehicule(s.seat.module)?.fenetre ?? 0 : 0, this.vitesseDe(s.seat.module)); return this.rig.eye; }
    if (s.lit) { const m = l.walk?.aboard, { p, yaw, creux } = s.lit; return this.rig.allonge(dt, m ?? 'sol', m ? this.shown.get(m) ?? null : null, [p[0] - Math.sin(yaw) * 0.66, p[1] + (creux ? 0.36 : 0.2), p[2] - Math.cos(yaw) * 0.66], settings.motion); }
    const w = l.walk!, c = l.hist.pending().at(-1)?.c, moving = c ? Math.min(1, Math.hypot(c[1], c[2])) * (c[0] & BTN.run ? 5 : c[0] & BTN.crouch ? 1.3 : 2.7) : 0;
    return this.rig.walk(dt, w.aboard ?? 'sol', w.aboard ? this.shown.get(w.aboard) ?? null : null, l.viewWalk(a), w.aboard && basse(layoutOf(l.ents.get(w.aboard)!.spec)) ? 0.7 : w.crouch ? EYE_LOW : EYE, w.ground ? moving : 0, settings.motion);
  }
  /** place de chacun à la dernière image */ private assis = new Map<string, string>();
  /** D'une place à l'autre : les portières concernées battent. */
  private passer(de: string, a: string, qui: string) {
    if (de.split('/')[0] === a.split('/')[0]) return; // d'un siège à l'autre, on se glisse sans ouvrir
    for (const k of new Set([de, a])) { const [m, n] = k.split('/'); if (m && n !== undefined) this.ents.portiere(m, Number(n), qui, k === a); }
    if (qui === this.me) { const [m, n] = (a === 'pied' ? de : a).split('/'), v = m ? this.local.ents.get(m) : null, e = v && isCar(v.spec.kind) && n !== undefined ? this.eyeOf(m!, Number(n)) : null; this.rig.porte(e?.p ?? null, m ? this.shown.get(m) ?? null : null); }
  }
  /** Avec qui faire un geste à deux : quelqu'un de tout proche, à pied, le plus en face du regard. */
  private voisin(): { id: string; nom: string } | null {
    if (!this.self || this.self.seat || this.local.walk?.aboard) return null; const e = this.rig.eye.p, f = this.rig.forward, n = Math.hypot(f[0], f[2]) || 1; let v: { id: string; nom: string } | null = null, note = 0.6;
    for (const [id, p] of this.players) { const s = p.online ? this.peds.get(id)?.last()?.v : null; if (!s || s.module || s.seat >= 0) continue; const dx = s.p[0] - e[0], dz = s.p[2] - e[2], d = Math.hypot(dx, dz); if (d > 3 || Math.abs(s.p[1] - (e[1] - 1.6)) > 1.5) continue; const c = (dx * f[0] + dz * f[2]) / (Math.max(d, 0.01) * n); if (c > note) { note = c; v = { id, nom: p.name }; } }
    return v;
  }
  private people(t: number, now: number, a: number, f: Bacs, _dt: number) {
    const holders = new Set<string>(); for (const i of this.local.items.values()) if (i.loc.at === 'main') holders.add(i.loc.player); this.uiPlayers.length = 0;
    for (const [id, p] of this.players) {
      // plus rien reçu alors que les nouvelles arrivent : parti au loin sans partager sa place
      const dit = this.peds.get(id)?.last(); if (dit && this.selfT - dit.t > 6000) { this.peds.delete(id); this.ents.masquerJoueur(id); }
      const s = p.online ? this.peds.get(id)?.at(t) : null; if (!s) { if (p.online) this.uiPlayers.push({ ...p, pos: null }); continue; } const m = s.module ? this.shown.get(s.module) : null; let pos: Vec3 = [s.p[0] + (f.get(s.deck)?.x ?? 0), s.p[1], s.p[2] + (f.get(s.deck)?.z ?? 0)], yaw = s.yaw, tete = 0;
      if (s.module && !m) continue; let driver = false;
      if (m) { if (s.seat >= 0) { const e = this.local.ents.get(s.module)!, q = layoutOf(e.spec).seats[s.seat]; if (q) { pos = [q.x, q.y, q.z]; driver = q.driver; /* assis, le buste reste dans le siège : seule la tête suit le regard */ tete = wrap(yaw); yaw = q.yaw; } } pos = toWorld(m, pos); yaw += yawOf(m.q); }
      { const k = s.seat >= 0 ? `${s.module}/${s.seat}` : 'pied', o = this.assis.get(id); if (o !== k) { this.assis.set(id, k); if (o) this.passer(o, k, id); } }
      const couche = !!(s.flags & 128), creux = !!(s.flags & 256), fall = this.falls.get(id), em = this.emotes.get(id), duo = this.duos.de(id, now); this.uiPlayers.push({ ...p, pos, ...(s.flags & 512 && { tu: true }) });
      this.ents.posePlayer(id, { p: pos, yaw, tete, pitch: s.pitch, speed: s.flags & 32 ? 5 : s.flags & 16 ? 2.7 : 0, crouch: !!(s.flags & 2), seated: s.seat >= 0, driver, emote: em && em.until > now ? em.e : null, duo, ragdoll: fall && fall.until > now ? { t: (now - fall.t0) / 1000, flat: fall.flat, v: fall.v } : null, holding: holders.has(id) || this.com.sorti(id), visible: true, couche, creux, ...this.eauDe(pos, !!s.module), saut: !couche && s.seat < 0 && !s.module && !(s.flags & 1) });
      if (em?.e === 'dormir' && s.flags & 48) this.emotes.delete(id); if (duo && duo.t > 0.5 && s.flags & 48) this.duos.couper(id); // il est parti : sans attendre l'annonce
    }
    const w = this.local.walk, me = this.rig.fall; // pendant une cascade, on aperçoit ses propres jambes
    if (me) { const e = this.rig.eye.p; this.ents.posePlayer(this.me, { p: [e[0] + Math.sin(this.rig.yaw) * 0.5, me.ground, e[2] + Math.cos(this.rig.yaw) * 0.5], yaw: this.rig.yaw, pitch: 0, speed: 0, crouch: false, seated: false, driver: false, emote: null, ragdoll: { t: me.t, flat: me.flat, v: me.v }, holding: false, visible: true }); }
    // assis, le buste suit le véhicule et non la tête ; debout à bord, le lacet du regard s'ajoute à celui du module
    const seat = this.self!.seat, sp = seat ? this.shown.get(seat.module) : null, se = seat ? this.local.ents.get(seat.module) : null, body = sp && se ? wrap(yawOf(sp.q) + (layoutOf(se.spec).seats[seat!.seat]?.yaw ?? 0)) : this.worldYaw();
    // vue d'atelier : l'œil a quitté le corps, qui reste à sa place
    const hors = !!this.vue && this.vue.t > 0.35 || !!this.vol, place = hors && sp && se ? layoutOf(se.spec).seats[seat!.seat] : null, bord = hors && w?.aboard ? this.shown.get(w.aboard) : null;
    const niv = w && !w.aboard && (actif || w.p[1] < 4) ? this.local.sim.niveau(w.p[0], w.p[2]) : null, nage = niv !== null && niv - w!.p[1] > 0.95, geste = this.emotes.get(this.me), duo = this.duos.de(this.me, now), dehors = this.duos.dehors && !!w && !w.aboard && !seat;
    const lit = this.self!.lit, lm = lit && w?.aboard ? this.shown.get(w.aboard) : null; if (lit && !me) this.ents.posePlayer(this.me, { p: lm ? toWorld(lm, lit.p) : lit.p, yaw: lit.yaw + (lm ? yawOf(lm.q) : 0), pitch: 0, speed: 0, crouch: false, seated: false, driver: false, emote: null, ragdoll: null, holding: false, visible: hors, couche: true, creux: !!lit.creux });
    else if (!me) this.ents.posePlayer(this.me, { p: place ? toWorld(sp!, [place.x, place.y, place.z]) : bord ? toWorld(bord, w!.p) : w && !w.aboard ? hors && !this.vol ? [0, -600, 0] /* à pied, il masquerait la carrosserie */ : this.local.viewWalk(a) : this.rig.eye.p, yaw: body, pitch: 0, speed: 0, crouch: !!w?.crouch && !seat, seated: !!seat, driver: seat?.seat === 0, emote: geste && geste.until > now ? geste.e : null, duo, ragdoll: null, holding: false, visible: hors || dehors, saut: !!w && !w.aboard && !w.ground, eau: niv !== null ? Math.max(0, niv - w!.p[1]) : 0, nage, vy: w?.vy ?? 0 });
  }
  /** Eau autour d'un joueur : la mer comme les lacs d'altitude, au niveau que la physique utilise. */
  private eauDe(p: Vec3, abord: boolean) { const n = abord ? null : this.local.sim.niveau(p[0], p[2]), eau = n === null ? 0 : Math.max(0, n - p[1]); return { eau, nage: eau > 0.95 }; }
  private muet(id: string) { const e = this.local.ents.get(id); return !!e?.meca && muet(e.meca) !== null; }
  /** Aiguille de température : au milieu à 90 °C, au bout quand le moteur cale. */
  private chaleur(id?: string) { const t = (id && this.local.ents.get(id)?.meca?.t) || 85; return t < 90 ? (t - 20) / 140 : Math.min(1, 0.5 + (t - 90) / 64); }
  /** Régime et rapport réels, les mêmes que ceux de la physique : aiguille et son les suivent. */ private rapport = 1;
  private cockpit(dt: number) { this.ents.retros(settings.retros, this.auto.scale);
    const s = this.self!.seat, v = Math.abs(this.speed()), E = s ? this.local.sim.mods.get(s.module)?.elan : null, gaz = this.load > 0.05 ? this.load : 0, x = E ? regimeDe(E, v, gaz) : Math.min(1, v / 30); this.rapport = E ? rapportDe(E, v, gaz) + 1 : 1; const non = s ? this.muet(s.module) : false, want = non ? 0 : 780 + Math.max(this.load * 500 * (v < 1 ? 2 : 1), x * 4500); this.rpm = lerp(this.rpm, non ? 0 : clamp(want, 760, 5600), 1 - Math.exp(-dt * 7));
    const m = s ? this.local.sim.mods.get(s.module) : null, k = s ? this.mods.get(s.module)?.last()?.v : null; this.ents.setCockpit(s?.module ?? null, s?.seat ?? 0, { speed: v, rpm: this.rpm, steer: m && !m.kinematic ? m.steer : k?.steer ?? 0, fuel: 0.72, temp: this.chaleur(s?.module) });
  }

  // -------------------------------------------------------------- regard
  private aim(): Aim | null {
    const e = this.rig.eye.p, d = this.rig.forward, ray = new Ray(new Vector3(...e), new Vector3(...d), REACH + 1), ok = (m: AbstractMesh) => m.isPickable && m.isEnabled() && m.isVisible && !!m.metadata?.pick;
    // sol et murs : le moteur physique répond en quelques microsecondes, là où parcourir leurs triangles coûtait plusieurs millisecondes
    const g = this.local.sim.rayon([e[0], e[1], e[2]], [d[0], d[1], d[2]], REACH + 1);
    // le bâti dépasse parfois d'un meuble à utiliser : à quelques centimètres près, c'est le meuble qui répond
    if (g) ray.length = Math.min(ray.length, g.t + 0.25);
    const tenu = this.held()?.id, hit = viserMaille(this.scene, ray, (m) => ok(m) && m.metadata.pick.t !== 'sol' && !(m.metadata.pick.t === 'item' && m.metadata.pick.id === tenu)); // jamais l'objet porté : un moteur pend devant les yeux
    if (!hit?.hit || !hit.pickedPoint || g && hit.distance > g.t + 0.02 && hit.pickedMesh!.metadata.pick.t !== 'lieu') { if (!g) return null; const t = g.t; return { p: [e[0] + d[0] * t, e[1] + d[1] * t, e[2] + d[2] * t], n: g.n, dist: t, pick: { t: 'sol' } }; }
    const n = hit.getNormal(true, false) ?? Vector3.Up(); if (n.x * d[0] + n.y * d[1] + n.z * d[2] > 0) n.scaleInPlace(-1); return { p: [hit.pickedPoint!.x, hit.pickedPoint!.y, hit.pickedPoint!.z], n: [n.x, n.y, n.z], dist: hit.distance, pick: hit.pickedMesh!.metadata.pick as Pick };
  }
  private seen: { a: Aim | null; t: number } = { a: null, t: 0 };
  /** Viser coûte cher sur des modèles détaillés : 12 fois par seconde suffisent, 30 quand on place un objet. */
  private sight(fine: boolean) { const t = performance.now(); if (t - this.seen.t > (fine ? 33 : this.self?.seat && Math.abs(this.speed()) > 0.6 ? 250 : 80)) this.seen = { a: this.aim(), t }; return this.seen.a; }
  /** D'où vient l'objet tenu, pour pouvoir l'y remettre. */
  private venu: { id: string; loc: ItemEnt['loc'] } | null = null;
  private gaze() {
    const l = this.local, held = this.held(), s = this.self!; let aim = this.rig.fall || this.vol || this.duos.dehors || this.input.blocked ? null : this.sight(!!held); if (aim && aim.dist > REACH) aim = null; const aboard = l.walk?.aboard ?? null; this.spot = null;
    if (aim?.pick?.t === 'sol' && !held && !aboard && !s.seat) { const q = aim.p, e = carcasseVisee(this.rig.eye.p, this.rig.forward, aim.dist) ?? carcasses(q[0], q[2]).find((k) => distCarcasse(k, q) < 0.35 && q[1] > k.y + 0.12 && q[1] < k.y + k.haut + 0.6); if (e) aim = { ...aim, pick: { t: 'lieu', what: e.id } as Aim['pick'] }; else { const b = litVise(q); if (b) aim = { ...aim, pick: { t: 'lieu', what: 'lit:' + b.id } as Aim['pick'] }; else { const m = meubleVise(q); if (m) aim = { ...aim, pick: { t: 'lieu', what: m } as Aim['pick'] }; } } }
    if (!held && !aboard && !s.seat && !this.rig.fall && !this.vol && !this.input.blocked && (!aim || aim.pick?.t === 'sol')) { const q = presDuRegard(l.items.values(), this.rig.eye.p, this.rig.forward, aim?.dist ?? REACH, REACH); if (q) aim = { p: q.p, n: [0, 1, 0], dist: q.dist, pick: { t: 'item', id: q.item.id } }; }
    if (!held && !aboard && !s.seat && !this.rig.fall && !this.vol && !this.input.blocked) aim = this.annonces?.viser(aim, this.rig.eye.p, this.rig.forward, REACH) ?? null;
    const wheel = this.input.takeWheel(); if (held) this.turnHeld = wrap(this.turnHeld + wheel * Math.PI / 36); else this.turnHeld = 0; const P = this.poseur; P.tenir(held?.id ?? null); if (held) P.tourner(wheel, this.input.fin, performance.now());
    // sans maillage visé, le sol simulé répond : la pose reste possible partout
    if (held && !aim) { const e = this.rig.eye.p, d = this.rig.forward, h = l.sim.rayon([e[0], e[1], e[2]], [d[0], d[1], d[2]], REACH); if (h && !aboard) aim = { p: [e[0] + d[0] * h.t, e[1] + d[1] * h.t, e[2] + d[2] * h.t], n: h.n, dist: h.t, pick: { t: 'sol' } }; }
    if (held && !s.seat && aim) {
      const k = aim.pick as Pick | null, it = k?.t === 'item' ? l.items.get(k.id) : null, id = aboard ?? (k && 'module' in k ? k.module : it?.loc.at === 'module' ? it.loc.module : null), e = id ? l.ents.get(id) : null, pose = id ? this.shown.get(id) : null;
      this.spot = e && pose && layoutOf(e.spec).inside && (aboard || !aPorte(e.spec) || this.within(e, pose, aim.p)) ? P.libre ? placeLibreInModule(e, pose, l.itemsOf(e.id), held, aim, P.angle(e.id, yawOf(pose.q), this.worldYaw())) : placeInModule(e, pose, l.itemsOf(e.id), held, aim, this.worldYaw(), P.tour * Math.PI / 2, P.memo) : this.dehors(held, aim);
      if (e && pose && !aboard && k && 'module' in k && aLaSoute(e, pose, this.rig.eye.p)) this.spot = placeInSoute(e, pose, l.itemsOf(e.id), held, aim.p);
      else if (this.spot?.why === VEHICULE && e && !layoutOf(e.spec).inside) this.spot = { ...this.spot, why: layoutOf(e.spec).soute ? PAR_L_ARRIERE : SANS_SOUTE };
      if (this.spot && e && estFixe(held.def)) this.spot = { ...this.spot, why: 'Trop lourd pour un véhicule : posez-le dehors' };
    }
    // l'accroche peut éloigner l'objet : au-delà du bras, le serveur refuserait
    if (held && this.spot && !this.spot.why && !s.seat && l.walk) { const g = this.spot, q = g.module ? this.shown.get(g.module) : null, v = q ? toWorld(q, g.p) : g.p, o = this.rig.eye.p; if (Math.hypot(v[0] - o[0], v[2] - o[2]) > 4) this.spot = { ...g, why: 'Trop loin' }; }
    if (held && s.seat && !this.vol && !this.input.blocked) this.spot = this.planche(held, s.seat);
    this.choice = this.rig.fall ? { primary: this.rig.fall.t > 0.9 ? { label: 'Se relever', run: () => this.rise() } : null, secondary: null, pick: null } : choose({
      couche: !!s.lit, me: this.me, pick: aim?.pick as Pick | null ?? null, at: this.rig.eye.p, seated: !!s.seat, tete: s.seat && !this.vol ? this.rig.yaw : 0, aboard, speed: this.speed(), held, pont: this.pontVu, travail: (id) => this.travail(id), reparable: (id) => this.reparable(id), dessous: this.sous = this.dessous(), radio: this.sound.radioOn, seat: s.seat, modules: l.ents, items: l.items, bac: this.bac, pose: (id) => this.shown.get(id) ?? null,
      occupied: (m, i) => { for (const [id, k] of this.peds) { const v = k.last()?.v; if (v?.module === m && v.seat === i) return this.players.get(id)?.name ?? 'un voyageur'; } return null; }, read: new Set(this.meP?.journal.map((j) => j.key) ?? []),
      vise: aim?.p ?? null, haut: this.rig.forward[1] > 0.12, retour: held && this.venu?.id === held.id ? () => { const v = this.venu!.loc; if (v.at === 'module') this.act({ k: 'poser', item: held.id, module: v.module, p: v.p, yaw: v.yaw, on: v.on ?? null }, 'poser'); else if (v.at === 'monde') this.act({ k: 'poser', item: held.id, module: null, p: v.p, yaw: v.yaw, on: null }, 'poser'); } : null,
      act: (a, k) => { if (a.k === 'prendre') { const i = l.items.get(a.item); this.venu = i && (i.loc.at === 'module' || i.loc.at === 'monde') ? { id: i.id, loc: i.loc } : null; } this.act(a, k); }, droit: this.droit, open: (p) => this.open(p), place: () => this.place(), canPlace: this.spot ? this.spot.why : undefined, toggleRadio: () => this.sound.setRadio(!this.sound.radioOn), pet: () => { this.mood('salut'); }, note: (w) => this.places.found(w),
    });
    if (!this.rig.fall) this.com.proposer(this.choice, aim?.pick as Pick | null ?? null, !!s.seat && Math.abs(this.speed()) > 8, held ? 0 : wheel, aim?.dist);
    const c = this.choice.primary, g = sansFantome(this.spot?.why ?? null) ? null : c ? c.place ? this.spot : null : this.choice.pick?.t === 'organe' ? null : this.spot, /* refus d'une baie : la raison suffit, pas de gabarit rouge en travers du capot */ gp = g?.module ? this.shown.get(g.module) : null; if (g) { const q: Pose['q'] = [0, Math.sin(g.yaw / 2), 0, Math.cos(g.yaw / 2)]; this.ents.ghost(held, gp ? { p: toWorld(gp, (held && this.ents.bord(g.module!, g.p, held.def)) ?? g.p), q: mul(gp.q, q) } : { p: g.p, q }, !g.why, g.why ? [] : g.reperes?.map(([a, b]) => gp ? [toWorld(gp, a), toWorld(gp, b)] as const : [a, b] as const)); } else this.ents.ghost(held, null, false);
    if (held && !s.seat && !aboard && this.choice.secondary?.label === 'Boire' && this.eauDe(this.local.walk!.p, false).nage) this.choice.secondary = null; // on ne boit pas en nageant
    if (held && !s.seat && !aboard && !this.rig.fall && !this.vol && !this.input.blocked) { // les bras pris, on fouille quand même : la trouvaille part au dépôt
      const o = this.rig.eye.p, d = this.rig.forward, e = carcasseVisee(o, d, l.sim.rayon([o[0], o[1], o[2]], [d[0], d[1], d[2]], REACH)?.t ?? REACH);
      if (e) this.choice.secondary = this.choice.primary ?? this.choice.secondary; if (e) this.choice.primary = { label: FOUILLABLES[e.id.split(':')[1]!] ?? 'Fouiller l’épave', run: () => this.act({ k: 'fouiller', spot: e.id }, 'outil') };
    }
    if (this.annonces && !this.rig.fall) { const f = this.rig.forward; const lu = held && !s.seat && !aboard && !this.vol && !this.input.blocked ? this.annonces.viser(null, this.rig.eye.p, f, REACH)?.pick : null; /* les bras pris, on lit et décroche quand même */ this.choice = this.annonces.choisir(this.choice, { pick: (lu ?? aim?.pick ?? null) as Pick | null, held, seat: s.seat?.seat ?? null, aboard, speed: this.speed(), pos: this.rig.eye.p, cap: Math.atan2(f[0], f[2]), items: l.items }); }
    if (this.recoltes && !this.rig.fall && !this.vol && !this.input.blocked) this.choice = this.recoltes.choisir(this.choice, { pick: aim?.pick as Pick | null ?? null, at: this.rig.eye.p, regard: this.rig.forward, pied: !s.seat && !aboard && !s.lit, held: !!held, recolte: this.meP?.recolte, modules: l.ents, vitesse: Math.abs(this.speed()), droit: this.droit, ecart: (id) => this.ecart(id) });
    if (!s.seat && !aboard && !s.lit && !this.rig.fall && !this.vol && !this.input.blocked) { if (held) this.choice = versLeBord(this.choice, this.bordPour(held, aim?.pick as Pick | null ?? null), held, (a, k) => this.act(a, k)); this.choice = this.indiceEpave(this.choice, !!held); }
    if (this.coince > 1.5 && s.seat) this.choice.secondary = { label: 'Dépannage', run: () => { this.coince = 0; this.open('secours'); } };
    if (this.prendDecor && !held && !aboard && !s.seat && !s.lit && !this.rig.fall && !this.vol && !this.input.blocked) { const c = this.choice, q = c.personne?.o === c.primary ? c.personne : undefined; /* un objet visé devant quelqu'un : il garde sa touche, la personne passe en second */ if (q || !c.primary && !c.secondary) this.choice = decorVise(this.world, q ? { ...c, secondary: q.o } : c, this.rig.eye.p, this.rig.forward, Math.min(REACH, q?.d ?? REACH, (aim?.dist ?? REACH) + 0.06), (a) => this.act(a, 'prendre')); if (q && this.choice.primary === q.o) this.choice = c; }
    /* à deux, rien d'autre à faire que danser : marcher y met fin */ if (this.duos.dehors) this.choice = { primary: null, secondary: null, pick: null };
    this.ents.highlight(this.choice.primary || this.choice.secondary ? this.choice.pick : null);
  }
  /** pose libre ou alignée */ private poseur = new Poseur(settings.poseLibre);
  /** Au sol : la place se recalcule quand le regard, l'angle ou le mode changent, pas à chaque image. */
  private posee: { p: Vec3; cle: string; s: Spot } | null = null;
  private dehors(h: ItemEnt, aim: Aim): Spot {
    const P = this.poseur, l = this.local, r = P.libre ? P.angle(null, 0, this.worldYaw()) : 0, cle = `${h.id}|${h.state.open}|${h.state.feet}|${P.libre}|${P.libre ? r : P.tour + ':' + (P.memo.ecart ?? 0)}`; if (this.posee?.p === aim.p && this.posee.cle === cle) return this.posee.s;
    const a: Autour = { sim: l.sim, items: [...l.items.values()], vehicules: [...l.sim.mods.values()].map((m) => ({ pose: l.sim.pose(m), spec: m.spec })) }, s = P.libre ? placeLibreOnGround(h, aim, r, a) : placeOnGround(h, aim, this.worldYaw(), P.tour * Math.PI / 2, a, P.memo); this.posee = { p: aim.p, cle, s }; return s;
  }
  /** Bascule la pose libre ou alignée ; le choix vaut pour les prochains objets et les prochaines parties. */
  private basculerPose() { if (!this.held()) return; this.poseur.basculer(this.spot); this.posee = null; setSettings({ ...settings, poseLibre: this.poseur.libre }); }
  /** le décor se prend : interrupteur donné par le serveur */ private prendDecor = false;
  private droit = (m: ModuleEnt) => m.owner === this.me || m.access === 'tous' || m.access === 'amis' && !!this.meP?.friends.includes(m.owner);
  /** Véhicule à côté où l'objet tenu a sa place : d'abord celui qu'on regarde. Relu trois fois par seconde au plus. */
  private abord: { t: number; cle: string; m: ModuleEnt | null } = { t: 0, cle: '', m: null };
  private bordPour(h: ItemEnt, k: Pick | null): ModuleEnt | null {
    const vise = k && 'module' in k ? k.module : null, cle = h.id + '|' + vise, t = performance.now(); if (this.abord.cle === cle && t - this.abord.t < 350) return this.abord.m; let m: ModuleEnt | null = null;
    if (!estFixe(h.def)) for (const e of [...this.local.ents.values()].filter((e) => this.droit(e) && (h.owner === this.me || !!h.fret || h.owner === e.owner) && !(this.pontVu?.leve && this.pontVu.module === e.id) && this.ecart(e.id) < 3.4).sort((a, b) => +(b.id === vise) - +(a.id === vise) || this.ecart(a.id) - this.ecart(b.id))) if (tientPorte(h, e.spec) && placeABord(e.spec, this.local.itemsOf(e.id), h)) { m = e; break; }
    this.abord = { t, cle, m }; return m;
  }
  /** Carcasse à fouiller : de loin on le dit, tout près il suffit d'être tourné vers elle. */
  private indiceEpave(c: Choice, prises: boolean): Choice {
    if (!actif || c.pick?.t === 'lieu' || c.primary && !c.primary.place) return c; const o = this.rig.eye.p, f = this.rig.forward, n = Math.hypot(f[0], f[2]) || 1, neuf = !this.meP?.journal.some((j) => j.key === 'premiere-epave'); let b: { id: string; y: number } | null = null, d = neuf ? 12 : 5;
    for (const k of carcasses(o[0], o[2])) { const x = k.x - o[0], z = k.z - o[2], r = Math.hypot(x, z), e = distCarcasse(k, o); if (e < d && Math.abs(o[1] - k.y) < 3 && (x * f[0] + z * f[2]) / (r * n || 1) > (e < 2.6 ? 0.5 : 0.8)) { d = e; b = k; } }
    if (!b) return c; const l = FOUILLABLES[b.id.split(':')[1]!] ?? 'Fouiller l’épave', id = b.id; if (d < 2.6 && !prises) return { ...c, primary: { label: l, run: () => this.act({ k: 'fouiller', spot: id }, 'outil') }, pick: { t: 'lieu', what: id } };
    return { ...c, info: c.info ?? (d < 2.6 ? undefined : `${l} : approchez-vous`) };
  }
  private recoltes: Recoltes | null = null;
  /** En attendant les vrais gestes de récolte : qui se tient devant le gisement s'y affaire comme sur une réparation. */
  private recolter(id: string) { const p = this.recoltes?.ou(id); if (p) this.ents.gesteProche?.(p, 3.4, 'reparer'); }
  /** Assis à l'avant, le regard sur la planche de bord : la place libre la plus proche. */
  private planche(h: ItemEnt, k: { module: string; seat: number }): Spot | null {
    const e = this.local.ents.get(k.module), q = this.shown.get(k.module), c = placePlanche(0, h.def), b = e && surPlanche(e.spec.kind, h.def, c) ? this.ents.bord(k.module, c, h.def) : null; if (!e || !q || !b || k.seat > 1) return null;
    const o = this.rig.eye.p, f = this.rig.forward, a = toLocal(q, o), v = toLocal(q, [o[0] + f[0], o[1] + f[1], o[2] + f[2]]), t = (b[2] - a[2]) / (v[2] - a[2]); if (!(t > 0 && t < 3)) return null; const y = a[1] + (v[1] - a[1]) * t; if (y < b[1] - 0.4 || y > b[1] + 0.3) return null;
    const x = a[0] + (v[0] - a[0]) * t, p = placePlanche(c[1] > 1.5 ? x : x * c[0] / b[0], h.def), yaw = wrap(Math.PI + 0.3 + this.turnHeld); return { module: k.module, p, yaw, on: null, why: checkPlace(e.spec, this.local.itemsOf(e.id), h, p, yaw, null) };
  }
  private within(e: ModuleEnt, pose: Pose, p: Vec3) { const i = layoutOf(e.spec).inside!, y = yawOf(pose.q), dx = p[0] - pose.p[0], dz = p[2] - pose.p[2], x = dx * Math.cos(y) - dz * Math.sin(y), z = dx * Math.sin(y) + dz * Math.cos(y); return x > i.x0 - 0.02 && x < i.x1 + 0.02 && z > i.z0 - 0.02 && z < i.z1 + 0.02; }
  private place() { const h = this.held(), s = this.spot; if (h && s && !s.why) this.act({ k: 'poser', item: h.id, module: s.module, p: s.p, yaw: s.yaw, on: s.on, ...(s.module ? {} : { exact: true as const }) }, 'poser'); }

  // -------------------------------------------------------------- son, mesure, interface
  private reperes = new Reperes();
  /** avertisseurs tenus par les autres : module, puis heure où l'on cesse d'y croire */ private avertit = new Map<string, number>(); /** le nôtre est appuyé : le relâché part même si on a quitté le volant */ private corne = false;
  /** Couleurs du pays traversé, mêlées selon le poids de chaque biome : la frontière prend une dizaine de kilomètres, on ne la voit jamais passer. */
  private teinte: [number, number] = [0, 0]; private pesees = new Float64Array(TEINTES.length);
  private pays(p: Vec3): readonly [number, number] { if (!actif || this.images % 30) return this.teinte; const w = this.pesees; actif.gen.atlas.poids(p[0] + actif.ox, p[2] + actif.oz, w); let a = 0, b = 0, n = 0; TEINTES.forEach((t, i) => { a += t[0] * w[i]!; b += t[1] * w[i]!; n += w[i]!; }); return this.teinte = [a / n, b / n]; }
  private hear(dt: number, env: Env, eye: Eye) {
    const s = this.self!.seat, v = this.speed(), l = this.local, m = s?.module ?? l.walk?.aboard ?? null, e = m ? l.ents.get(m) : null, p = eye.p, others = [];
    for (const [id, q] of l.ents) { if (q.tow || id === s?.module || q.spec.kind !== 'utilitaire') continue; const o = this.shown.get(id); if (!o || Math.hypot(o.p[0] - p[0], o.p[2] - p[2]) > ((this.avertit.get(id) ?? 0) > performance.now() ? 300 : 160)) continue; let on = false; for (const k of this.peds.values()) if (k.last()?.v.module === id && k.last()!.v.seat === 0) on = true; if (on) others.push({ id, p: o.p, speed: Math.hypot(...(this.mods.get(id)?.last()?.v.v ?? [0, 0, 0])), wear: 0.4, typeMoteur: q.meca?.moteur?.cle, klaxon: (this.avertit.get(id) ?? 0) > performance.now(), avertisseur: sonAvertisseur(q), d: Math.hypot(o.p[0] - p[0], o.p[2] - p[2]) }); }
    others.sort((a, b) => +!!b.klaxon - +!!a.klaxon || a.d - b.d); others.length = Math.min(4, others.length); const c = l.hist.pending().at(-1)?.c, ici = this.reperes.ici(p, dt, !!this.vol), w = s ? null : l.walk, fond = w && !w.aboard && !this.vol && ici.niveau !== null ? ici.niveau - w.p[1] : 0, nage = fond > 0.95, walking = !s && c && (l.walk?.ground || nage) ? Math.min(1, Math.hypot(c[1], c[2])) * (c[0] & BTN.run ? 5 : 2.7) : 0; let hitch = 0;
    if (l.convoy.length > 1) hitch = Math.abs(wrap(yawOf(this.shown.get(l.convoy[0]!)!.q) - yawOf(this.shown.get(l.convoy[1]!)!.q)));
    const mo = s ? l.sim.mods.get(s.module) : null, cap = s ? this.shown.get(s.module) : null, kg = (id: string) => { const q = l.sim.mods.get(id); return q ? q.mass + q.load : 0; }, now = this.clock.now(performance.now()), lift = pontProche(p, 60), phase = lift && this.ponts.get(lift.id)?.f, haut = phase ? pontA(phase, now) : null, sousEau = this.vol || ici.niveau === null || p[1] > ici.niveau - 0.03 ? 0 : s ? Math.max(0.5, mo?.inonde ?? 0) : 1;
    this.sound.update(dt, { volume: settings.volume, engine: settings.engine, ambiance: settings.ambiance, radio: settings.radio, running: !!s && !this.muet(s.module) && !mo?.noye, rpm: this.rpm, load: this.load, wear: e ? 1 - (e.parts.moteur?.cond ?? overall(e.parts)) : 0.3, speed: v, slip: this.slip, surface: s ? this.surface === 'herbe' ? ici.sol : this.surface : e ? e.spec.kind === 'plateau' || e.spec.kind === 'utilitaire' ? 'metal' : 'bois' : ici.surface, rain: env.rain * (1 - this.froid), inside: !!s || (!!e && isBox(e.spec.kind)), tunnel: ici.tunnel, water: ici.rive, eau: ici.eau, fond, nage, sousEau, biome: ici.biome, pont: ici.pont, night: 1 - env.day, walk: walking, hitch, listener: { p, f: this.rig.forward }, others,
      eclair: this.world?.foudre ?? null, bande: !!s && ici.bande, tasse: s && !this.vol ? this.rig.choc : 0, essuieGlaces: s && this.ents.vehicule(s.module)?.balais || 0, fenetre: s ? this.ents.vehicule(s.module)?.fenetre ?? 0 : 0, echappement: s && e?.meca ? bruitEchappement(e.meca) : 0, clignotant: !!s && !!this.ents.vehicule(s.module)?.cligne, ...this.bord(m, e?.parts.interieur?.cond),
      typeMoteur: e?.meca?.moteur?.cle, rapport: s ? this.rapport : undefined, pente: cap ? (toWorld(cap, [0, 0, 1])[1] - cap.p[1]) * (v < 0 ? -1 : 1) : 0, masse: s ? kg(s.module) : undefined, masseTractee: s ? l.convoy.filter((id) => id !== s.module).reduce((n, id) => n + kg(id), 0) : 0, nbRemorques: s ? Math.max(0, l.convoy.length - 1) : 0, freinage: s?.seat === 0 ? this.effort?.brake ?? 0 : 0, portiere: e?.state.door ? 1 : 0, caravane: !s && !!e && isBox(e.spec.kind), humidite: env.wetness, orage: clamp(env.rain * 2 - 1.1, 0, 0.8), eleve: lift && phase && haut ? { p: [lift.x, lift.y + haut.h, lift.z], sens: haut.fini ? 0 : phase.vers > phase.de ? 1 : -1, h: haut.h } : null });
  }
  /** Ce que l'aménagement change au son : tissus et tapis à bord, ventilateur qui tourne. Relu deux fois par seconde. */
  private bordT = 0; private bordVu = { isolation: 0.15, ventilation: 0 };
  private bord(m: string | null, garniture = 0.4) {
    const t = performance.now(); if (t < this.bordT) return this.bordVu; this.bordT = t + 500; let mous = 0, vent = 0;
    if (m) for (const i of this.local.items.values()) if (i.loc.at === 'module' && i.loc.module === m) { if (/^(rideaux|plaid|coussin|tapis|matelas)/.test(i.def)) mous++; if (i.def === 'ventilateur' && i.state.on) vent = 1; }
    return this.bordVu = { isolation: isolationDe(garniture, mous), ventilation: vent };
  }
  private stats(dt: number, now: number, env: Env) {
    this.frames++; this.fpsT += dt; if (this.fpsT >= 0.5) { this.fps = Math.round(this.frames / this.fpsT); this.frames = this.fpsT = 0; }
    if (!document.hidden && ui.get().panel !== 'carte' && this.auto.frame(dt, settings.quality !== 'auto')) { if (settings.quality === 'auto') { if (this.auto.level !== this.quality) retenirNiveau(this.auto.level); this.setQuality(this.auto.level); } this.retailler = true; }
    if (now - this.uiT < 100) return; this.uiT = now; { const k = this.voirPont(this.clock.now(now)), r = this.roulant(); if (JSON.stringify(k) !== JSON.stringify(this.pontVu) || r !== ui.get().roulant) { this.pontVu = k; ui.set({ pont: k, roulant: r }); } } const s = this.self!, l = this.local, c = this.choice, h = this.held(), p = this.rig.eye.p, hints: UiState['hints'] = []; if (c.primary) hints.push({ key: 'agir', label: c.primary.label }); if (c.secondary && !this.duos.enVue) hints.push({ key: 'secondaire', label: c.secondary.label });
    if (c.info) hints.push({ key: '×', label: c.info }); if (!ui.get().touch || this.input.manette) { if (h && this.spot && (!c.primary || c.primary.place)) hints.push({ key: 'molette', label: 'Tourner' }, ...(sansFantome(this.spot.why) || s.seat ? [] : [{ key: 'aligner', label: this.poseur.libre ? 'Aligner' : 'Pose libre' }])); }
    { const i = this.duos.invitation(now), q = i && GESTES_DUO[i.geste]; this.com.inviter(i && q ? { cle: i.id, de: i.de, nom: this.players.get(i.de)?.name ?? 'cette personne', propose: q.nom.replace(/ à deux$/, ''), fin: this.duos.fin(i) } : null); }
    if (this.expo) { this.expo.tick(p); const n = !s.seat && !hints.length ? this.expo.nom(p, this.rig.forward) : null; if (n) hints.push({ key: '×', label: n }); }
    const cv = l.convoy.length ? l.convoy : s.seat ? l.chain(s.seat.module) : [], angles = cv.slice(1).map((id, i) => { const a = this.shown.get(cv[i]!), b = this.shown.get(id); return a && b ? wrap(yawOf(b.q) - yawOf(a.q)) : 0; }), fw = this.rig.forward, pick = c.pick;
    ui.set({ mode: s.seat ? s.seat.seat === 0 ? 'volant' : 'passager' : l.walk?.aboard ? 'bord' : 'pied', speed: Math.round(this.speed() * 3.6), hand: this.hand, convoy: cv, angles, surface: this.surface, hour: env.hour, rain: env.rain, ping: Math.round(this.clock.rtt), fps: this.fps, pos: [...p], heading: Math.atan2(fw[0], fw[2]), place: placeName(p), hints, held: h, pose: h && this.spot && !s.seat && !sansFantome(this.spot.why) ? this.poseur.libre ? 'libre' : 'alignee' : null, players: this.listPlayers(), target: pick ? 'id' in pick ? pick.id : 'module' in pick ? pick.module : 'what' in pick ? pick.what : null : null });
  }
  private listPlayers(): UiState['players'] { const seen = new Set(this.uiPlayers.map((p) => p.id)); return [...this.uiPlayers, ...[...this.players.values()].filter((p) => !seen.has(p.id)).map((p) => ({ ...p, pos: null }))]; }
  /** Photo : exactement ce que voit l'œil, sans l'interface. */
  async photo() {
    this.scene.render(); const blob = await new Promise<Blob | null>((ok) => this.canvas.toBlob(ok, 'image/jpeg', 0.92)); this.sound.play('photo'); if (!blob) { ui.toast('La photo n’a pas pu être prise'); return; } { const f = this.rig.forward; const non = this.annonces?.cliche(this.rig.eye.p, Math.atan2(f[0], f[2])); if (non) ui.toast(non); } if (await this.com.cliche(blob)) { ui.set({ photos: ui.get().photos + 1 }); return; }
    const a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = `roader-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.jpg`; a.click(); if (ui.get().photo) URL.revokeObjectURL(ui.get().photo); ui.set({ photos: ui.get().photos + 1, photo: u }); ui.toast('Photo enregistrée dans vos téléchargements');
  }
  /** Point de la carrosserie peinte sous le doigt, sur la face où la livrée le dessinera. */
  private coller(x: number, y: number, flanc = false): { cote: Flanc; at: number; y: number } | null {
    const w = ui.get().travaux, pose = w && this.shown.get(w.module), n = w && this.ents.node(w.module); if (!w || !pose || !n) return null; const f = this.camera.getForwardRay(30), tv = Math.tan(this.camera.fov / 2), d = new Vector3((2 * x / innerWidth - 1) * tv * innerWidth / innerHeight, (1 - 2 * y / innerHeight) * tv, 1).applyRotationQuaternion(this.camera.rotationQuaternion!).normalize(); f.direction.copyFrom(d);
    // une vitre n'est pas peinte : pour les baies, on vise le plan du flanc
    if (flanc) { const o = f.origin, a = toLocal(pose, [o.x, o.y, o.z]), b = toLocal(pose, [o.x + d.x, o.y + d.y, o.z + d.z]), c = w.flanc === 'droite' ? 1 : -1, s = (this.previewed?.id === w.module ? this.previewed : this.local.ents.get(w.module))?.spec, k = b[0] - a[0]; if (!s || Math.abs(k) < 1e-4) return null; const t = (c * s.wid / 2 - a[0]) / k; return t > 0 ? { cote: w.flanc, at: a[2] + (b[2] - a[2]) * t, y: a[1] + (b[1] - a[1]) * t } : null; }
    const h = viserMaille(this.scene, f, (m) => m.name.endsWith('-peinture') && m.isEnabled() && m.isDescendantOf(n)), p = h?.pickedPoint, v = h?.getNormal(true, true); if (!p || !v) return null;
    const a = toLocal(pose, [p.x, p.y, p.z]), b = toLocal(pose, [p.x + v.x, p.y + v.y, p.z + v.z]), ax = Math.abs(b[0] - a[0]), az = Math.abs(b[2] - a[2]); if (b[1] - a[1] > Math.max(ax, az) * 1.25) return null;
    return ax >= az ? { cote: a[0] < 0 ? 'gauche' : 'droite', at: a[2], y: a[1] } : { cote: a[2] > 0 ? 'avant' : 'arriere', at: a[0], y: a[1] };
  }
  /** Où se trouve une pièce à l'écran, pour la souligner. */
  /** Trois arêtes du volume, du côté qu'on regarde, ramenées à l'écran. */
  private cotes(): [number, number, number, number][] | null {
    const w = ui.get().travaux, pose = w && this.shown.get(w.module), ent = w && this.local.ents.get(w.module); if (!w || !pose || !ent) return null;
    const s = (this.previewed?.id === w.module ? this.previewed : ent).spec, c = w.flanc === 'droite' ? 1 : -1, bas = 0.06, x = c * (s.wid / 2 + 0.12), l = s.len / 2, P = (a: Vec3): [number, number] | null => { const q = toWorld(pose, a); return versEcran(this.camera, new Vector3(...q)); };
    const o: [number, number, number, number][] = []; for (const [a, b] of [[[x, bas, -l], [x, bas, l]], [[-s.wid / 2, bas, l + 0.12], [s.wid / 2, bas, l + 0.12]], [[x, bas, -l - 0.05], [x, s.hei, -l - 0.05]]] as [Vec3, Vec3][]) { const u = P(a), v = P(b); if (!u || !v) return null; o.push([...u, ...v]); } return o;
  }
  private situer(q: Vise): Touche | null {
    const w = ui.get().travaux, e = w && this.vue && this.local.ents.get(w.module), pose = w && this.shown.get(w.module); if (!e || !pose) return null; const v = viser(q, e.spec); if (!v) return null;
    const cote = /G$/.test(q) ? -1 : /D$/.test(q) ? 1 : w!.flanc === 'droite' ? 1 : -1, x = /^(aile|porte|roues|siege)/.test(q) ? cote * e.spec.wid / 2 : 0, p = new Vector3(x, v.y, v.z).applyRotationQuaternion(new Quaternion(...pose.q)).addInPlaceFromFloats(...pose.p), c = versEcran(this.camera, p); if (!c) return null;
    const r = Math.min(innerHeight * 0.3, 0.5 / Vector3.Distance(p, this.camera.position) / Math.tan(this.camera.fov / 2) * innerHeight / 2); return { zone: 'caisse', x: c[0] - r, y: c[1] - r, l: r * 2, h: r * 2 };
  }
  /** Ce que désigne un point de l'écran sur le modèle montré : une roue, le toit, la caisse, ou une partie du corps. */
  private toucher(x: number, y: number): Touche | null {
    if (this.presentoir.actif) return this.presentoir.toucher(x, y, this.camera); const w = ui.get().travaux, e = w && this.vue && this.local.ents.get(w.module), pose = w && this.shown.get(w.module); if (!e || !pose) return null;
    const s = (this.previewed?.id === e.id ? this.previewed : e).spec, r = this.camera.getForwardRay(1), tv = Math.tan(this.camera.fov / 2), th = tv * innerWidth / innerHeight, d = new Vector3((2 * x / innerWidth - 1) * th, (1 - 2 * y / innerHeight) * tv, 1).applyRotationQuaternion(this.camera.rotationQuaternion!).normalize(), o = r.origin;
    const a = toLocal(pose, [o.x, o.y, o.z]), b = toLocal(pose, [o.x + d.x, o.y + d.y, o.z + d.z]), k: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ecran = (p: Vec3) => { const q = toWorld(pose, p); return versEcran(this.camera, new Vector3(q[0], q[1], q[2])); };
    // la caisse d'abord, en boîte ; une roue ne compte que si elle n'est pas derrière
    let t0 = 0, t1 = 1e9; const lo = [-s.wid / 2, 0.35, -s.len / 2], hi = [s.wid / 2, s.hei, s.len / 2]; for (let i = 0; i < 3; i++) { const u = (lo[i]! - a[i]!) / k[i]!, v = (hi[i]! - a[i]!) / k[i]!; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); }
    let roue: { t: number; c: Vec3; r: number } | null = null; for (const q of layoutOf(s).wheels) { const v = [q.x - a[0], q.r - a[1], q.z - a[2]], t = v[0]! * k[0] + v[1]! * k[1] + v[2]! * k[2], e2 = v[0]! ** 2 + v[1]! ** 2 + v[2]! ** 2 - t * t; if (t > 0 && e2 < q.r * q.r * 1.1 && (!roue || t < roue.t)) roue = { t, c: [q.x, q.r, q.z], r: q.r }; }
    if (roue && roue.t < t0 + 0.6 || roue && t0 > t1) { const c = ecran(roue.c), h = ecran([roue.c[0], roue.c[1] + roue.r, roue.c[2]]); if (!c || !h) return null; const g = Math.hypot(c[0] - h[0], c[1] - h[1]) * 1.12; return { zone: 'roues', x: c[0] - g, y: c[1] - g, l: g * 2, h: g * 2 }; }
    if (t0 > t1) return null; const py = a[1] + k[1] * t0, pz = a[2] + k[2] * t0; return { zone: py > s.hei * 0.9 ? 'toit' : isCar(s.kind) && Math.abs(pz) > s.len / 2 - 0.06 ? pz > 0 ? 'avant' : 'arriere' : 'caisse', x, y, l: 0, h: 0 };
  }
  bridge(): GameApi {
    return {
      act: (a) => this.send(a), open: (p) => this.open(p), waypoint: (p) => ui.set({ waypoint: p }), preview: (m) => this.preview(m), presenter: (p) => this.presentoir?.montrer(p), vignette: (q, cadre) => this.presentoir.photo(q, cadre), prechauffer: () => this.prechauffer(), toucher: (x, y) => this.toucher(x, y), situer: (q) => this.situer(q), cotes: () => this.cotes(), coller: (x, y, flanc) => this.coller(x, y, flanc),
      lieu: (id) => this.ouEst(id),
      ecart: (id) => { const q = this.ouEst(id), s = ui.get().pos; return q ? Math.hypot(q[0] - s[0], q[2] - s[2]) : null; },
      casier: (id, cle) => { const e = this.local.ents.get(id), q = this.shown.get(id), c = e && casierDe(e.spec, cle), s = this.self?.seat ?? null; if (!e || !q || !c) return 'Hors de portée'; return nonCasier(c, e.spec, { siege: s?.module === id ? s.seat : null, dehors: !s && !this.local.walk?.aboard, p: toLocal(q, ui.get().pos), vitesse: Math.abs(this.speed()) }); },
      tourner: (dx, dy) => { if (this.presentoir.actif) this.presentoir.tourner(dx, dy); else if (this.vue) this.tour = [this.tour[0]! - dx * 0.006, clamp(this.tour[1]! + dy * 0.01, -2.4, 1.6)]; }, zoomer: (k) => { if (this.presentoir.actif) this.presentoir.approcher(k); else this.recul = clamp(this.recul * k, 0.55, 1.3); },
      settings: (s: Partial<Settings>) => { const q = settings.quality, n = settings.nettete; setSettings({ ...settings, ...s, keys: { ...settings.keys, ...s.keys } }); if (settings.nettete !== n && this.auto.nettete(settings.nettete)) this.retailler = true; if (settings.quality !== q) { this.setQuality(settings.quality === 'auto' ? this.auto.level : settings.quality); this.retailler = true; } },
      touch: (t) => { const { hand, ...r } = t; Object.assign(this.input.touch, r); if (hand !== undefined && hand !== this.hand) this.key('main'); },
      look: (dx, dy) => this.input.look(dx, dy), press: (k) => { this.key(k); if (k === 'klaxon') setTimeout(() => this.key('klaxon-fin'), 450); if (k === 'geste') this.key('geste-fin'); }, rotateHeld: (d) => this.input.rotate(d), basculerPose: () => this.basculerPose(), photo: () => { void this.photo(); }, fluidite: async (avance, arret) => (await import('./fluidite.ts')).testerFluidite(this, avance, arret), lier: (c) => this.net.lier(c), resume: () => { this.open(null); this.sound.start(); if (!coarse()) this.input.lock(); },
    };
  }
  /** Lecture seule, pour les essais automatiques. */
  debug() { const l = this.local; return { ready: this.entre, api: this.api, you: this.me, self: this.self, eye: this.rig.eye.p, yaw: this.rig.yaw, pitch: this.rig.pitch, speed: this.speed(), mode: ui.get().mode, hints: ui.get().hints, convoy: l?.convoy ?? [], corrections: l?.corrections ?? 0, resets: l?.resets ?? 0, error: l?.lastError ?? 0, pending: l?.hist.length ?? 0, walk: l?.walk ?? null, fps: this.fps, rtt: this.clock.rtt, quality: this.quality, held: this.held()?.id ?? null, spot: this.spot, pick: this.choice.pick, poses: Object.fromEntries(this.shown), draws: this.world?.stats(), com: this.com.debug(), uptime: performance.now() - this.now0 }; }
}
/** Où se tient l'œil pour chaque pièce : hauteur et avancée du point regardé, angle depuis l'avant, recul, hauteur de l'œil au-dessus. */
/**
 * Angle de vue d'atelier, autour du cap du véhicule. On part de l'angle voulu et l'on s'en écarte juste assez pour qu'aucune colonne
 * ne coupe la partie montrée, et que le véhicule tienne en largeur. `o` : position du véhicule dans le repère du pont, `cap` son écart de cap.
 */
export function degager(o: Vec3 | null, cap: number, s: { len: number; wid: number }, cote: 1 | -1, voulu: number, vise: { z: number; r: number; x?: number } | null, th: number): number {
  let best = cote * voulu, note = Infinity; const zc = vise?.z ?? 0, l = vise ? 0.8 : s.len / 2, w = s.wid / 2, C = Math.cos(cap), S = Math.sin(cap);
  for (let i = 0; i <= 26; i++) {
    const a = cote * (0.1 + i * 0.1), dx = Math.sin(a), dz = Math.cos(a), d = vise ? vise.r : Math.min(6.4, Math.max(5, (s.len + 1.6) / (2 * th))), ex = (vise?.x ?? 0) + dx * d, ez = zc + dz * d; let cache = 0, large = 0, n = 0, gene = 0;
    // une colonne dans le champ gêne même quand elle ne cache pas la pièce, surtout sur un écran étroit
    if (o) for (const kx of [-1, 1]) for (const kz of [-1, 1]) { const gx = kx * PONT.px - o[0], gz = kz * PONT.pz - o[2], qx = gx * C - gz * S - ex, qz = gx * S + gz * C - ez, av = -(qx * dx + qz * dz), k = (Math.abs(qx * dz - qz * dx) - PONT.pc) / Math.max(0.1, av) / th; if (av > 0.1 && av < d - 0.2 && k < 1) gene += 1.6 - Math.max(0, k); }
    for (let z = -l; z <= l + 0.01; z += l / 5) for (const x of [-w, 0, w]) {
      n++; const px = x - ex, pz = zc + z - ez, av = -(px * dx + pz * dz), tr = Math.abs(px * dz - pz * dx); large = Math.max(large, tr / Math.max(0.3, av));
      if (o) for (const kx of [-1, 1]) for (const kz of [-1, 1]) { // colonne ramenée dans le repère du véhicule, puis distance au rayon
        const gx = kx * PONT.px - o[0], gz = kz * PONT.pz - o[2], qx = gx * C - gz * S - ex, qz = gx * S + gz * C - ez, L = Math.hypot(px, pz), t = (qx * px + qz * pz) / L; if (t > 0.1 && t < L - 0.15 && Math.abs(qx * pz - qz * px) / L < PONT.pc + 0.08) { cache++; break; } }
    }
    const m = (cache / n) * 9 + gene * 0.8 + Math.max(0, large / th - 1) * 2.5 + Math.abs(Math.abs(a) - voulu) * 0.45; if (m < note - 1e-6) { note = m; best = a; }
  }
  return best;
}
/** Où se tenir dans le véhicule, et vers quoi regarder, dans son repère. */
function coinDedans(ou: string, s: ModuleEnt['spec'], caisse = false): [Vec3, Vec3] {
  const l = layoutOf(s), a = l.seats[0];
  if (!a) { const i = l.inside ?? { x0: -0.7, x1: 0.7, z0: -s.len / 2 + 0.2, z1: s.len / 2 - 0.2 }, o: Vec3 = [i.x1 - 0.35, l.floorY + 1.5, i.z0 + 0.3]; return [o, ou === 'sol' ? [0, l.floorY, i.z0 + 1.5] : ou === 'plafond' ? [0, l.floorY + 2.1, i.z1 - 0.6] : ou === 'soubassement' ? [i.x0, l.floorY + 0.5, i.z1 - 0.6] : [i.x0, l.floorY + 1.2, i.z1 - 0.5]]; }
  const x = a.x, y = a.y, z = a.z, t: Vec3 = [0, y + 0.72, z - 0.05];
  switch (ou) { case 'siege': { const k = caisse ? -1 : 1; return [[0, y + 0.74, z + 0.72], [x * 0.7 * k, y + 0.12, z - 0.1]]; } /* sur une caisse, c'est le siège d'à côté qu'on habille */ case 'tapis': return [[0, y + 0.7, z + 0.05], [x * 0.7, l.floorY, z + 0.62]]; case 'ciel': return [[0, y + 0.42, z - 0.35], [0, y + 1.0, z + 0.35]]; case 'porte': return [[-x * 0.8, y + 0.62, z + 0.1], [x * 2.2, y + 0.2, z + 0.4]]; case 'volant': return [[x * 0.55, y + 0.72, z - 0.02], [x, y + 0.36, z + 0.55]]; default: return [t, [0, y + 0.4, z + 0.8]]; }
}
const mul = (a: Pose['q'], b: Pose['q']): Pose['q'] => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
function placeName(p: Vec3) { let b = '', d = 1e9; for (const f of FLATS) { const k = Math.hypot(p[0] - f.x, p[2] - f.z); if (k < f.r + 20 && k < d) { d = k; b = f.label; } } return b; } // les routes n'annoncent pas leur nom
