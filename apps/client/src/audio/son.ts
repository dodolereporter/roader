/**
 * Son de ROADER à partir d'enregistrements réels. Même contrat que `Sound` : start() dans un geste, update() à chaque image, play() pour un événement.
 * Tant qu'un paquet manque, la synthèse d'origine joue à sa place, et seulement ce qui manque.
 */
import type { GesteRecolte, Matiere, Vec3 } from '@roader/content';
import { Sound } from '../game/audio.ts';
import { clamp, lerp } from '../game/sync.ts';
import { Banque, type Tampon } from './banque.ts';
import { COUP_BREF, PROFILS, airCoupure, ambianceDe, cloison, doppler, effort, fonduRegime, noyade, occlusion, placeVoix, porteeAvertisseur, pourRepli, rapportEstime, regimeReel, roulement, rpmEstime, tablier, tonAvertisseur, tonnerre, vitesseRapprochement } from './calculs.ts';
import type { EtatSon, TypeMoteur } from './etat.ts';
import type { PaquetId } from './paquets.ts';

export type SonDOrigine = Parameters<Sound['play']>[0];
/** Bruits nouveaux, en plus de ceux du contrat d'origine. */
export type SonNouveau = keyof typeof COUPS;
type Bus = 'dehors' | 'moteur' | 'route' | 'dedans' | 'direct';
interface Coup { q: PaquetId; cle: string; g?: number; bus?: Bus; pr?: number; retard?: number; f?: number }
/** Chaque événement : un ou plusieurs enregistrements, avec leur niveau. */
const COUPS = {
  'porte': [{ q: 'base', cle: 'porte-ouvre' }], 'porte-fin': [{ q: 'base', cle: 'porte-ferme' }], 'lampe': [{ q: 'base', cle: 'interrupteur', g: 0.6 }], 'poser': [{ q: 'base', cle: 'poser', g: 0.7 }], 'prendre': [{ q: 'base', cle: 'prendre', g: 0.6 }],
  'attelage': [{ q: 'base', cle: 'attelage' }, { q: 'base', cle: 'chaine', g: 0.35, retard: 0.22 }], 'choc': [{ q: 'base', cle: 'choc', pr: 4 }], 'chute': [{ q: 'base', cle: 'chute', pr: 4 }], 'page': [{ q: 'base', cle: 'page', g: 0.7, bus: 'direct' }], 'photo': [{ q: 'base', cle: 'photo', g: 0.8, bus: 'direct' }],
  'outil': [{ q: 'base', cle: 'cliquet', pr: 3 }], 'rideau': [{ q: 'habitacle', cle: 'rideau', g: 0.8 }],
  'frein-main': [{ q: 'base', cle: 'frein-main', g: 0.8, bus: 'dedans' }], 'vitesse': [{ q: 'base', cle: 'vitesse', g: 0.4, bus: 'dedans' }], 'cle-choc': [{ q: 'base', cle: 'cle-choc', pr: 3 }], 'marteau': [{ q: 'base', cle: 'marteau', pr: 3 }], 'chaine': [{ q: 'base', cle: 'chaine' }], 'sangle': [{ q: 'base', cle: 'sangle' }],
  'tole': [{ q: 'base', cle: 'tole' }], 'bosse': [{ q: 'base', cle: 'bosse', g: 0.9, bus: 'route' }], 'flaque': [{ q: 'base', cle: 'flaque', bus: 'route' }], 'air': [{ q: 'camion', cle: 'air', bus: 'dehors' }],
  'tiroir': [{ q: 'habitacle', cle: 'tiroir' }], 'placard': [{ q: 'habitacle', cle: 'placard' }], 'vaisselle': [{ q: 'habitacle', cle: 'vaisselle' }], 'bouteille': [{ q: 'habitacle', cle: 'bouteille', g: 0.7 }], 'ceinture': [{ q: 'habitacle', cle: 'ceinture', bus: 'dedans' }], 'vitre': [{ q: 'habitacle', cle: 'vitre', g: 0.6, bus: 'dedans' }], 'grince-meuble': [{ q: 'habitacle', cle: 'grince-meuble', g: 0.5 }], 'coffre': [{ q: 'habitacle', cle: 'coffre' }], 'lit': [{ q: 'habitacle', cle: 'grince-meuble', g: 0.7 }],
  'plouf': [{ q: 'eau', cle: 'plouf', pr: 3 }], 'plongeon': [{ q: 'eau', cle: 'plongeon', pr: 5 }, { q: 'eau', cle: 'bulles', g: 0.6, retard: 0.9 }], 'roue-eau': [{ q: 'eau', cle: 'roue-eau', pr: 1 }], 'pas-eau': [{ q: 'eau', cle: 'pas-eau', pr: 1 }], 'nage': [{ q: 'eau', cle: 'nage', g: 0.6 }], 'cran': [{ q: 'pont', cle: 'cran', g: 0.7 }], 'pont-arret': [{ q: 'pont', cle: 'arret' }],
} satisfies Record<string, Coup[]>;

interface Lit { s: AudioBufferSourceNode[]; f: BiquadFilterNode; g: GainNode; pan: AudioNode[]; muet: number; vu: boolean; b: AudioBuffer; der: [number, number, number] }
interface Voix { s: AudioBufferSourceNode; g: GainNode; priorite: number; debut: number }
interface Voisin { pan: PannerNode; f: BiquadFilterNode; g: GainNode; p: Vec3; vr: number; rpm: number }
interface OptLit { vitesse?: number; coupure?: number; large?: boolean; tau?: number }
export interface OptionsSon { /** contexte fourni : essais hors ligne */ contexte?: BaseAudioContext; racine?: string; repli?: boolean; formats?: ('ogg' | 'm4a')[]; hasard?: () => number; maxVoix?: number }

const MAX_VOISINS = 4, MAX_VOIX = 24;
export class Son {
  private c: BaseAudioContext | null = null; private o: OptionsSon; private hasard: () => number; private repli: Sound | null = null; private repliDort = false; private repliTient = 0; banque!: Banque;
  private bus!: Record<Bus, GainNode>; private filtres!: { dehors: BiquadFilterNode; moteur: BiquadFilterNode; route: BiquadFilterNode; pont: BiquadFilterNode }; private master!: GainNode; private tunnel!: GainNode; private echo!: GainNode; private autres!: GainNode; private onde!: { f: BiquadFilterNode; g: GainNode };
  private peine!: { am: GainNode; prof: GainNode; o: OscillatorNode; drive: GainNode; sec: GainNode; mord: GainNode }; private siffle!: { o: OscillatorNode; g: GainNode };
  private lits = new Map<string, Lit>(); private voix: Voix[] = []; private voisins = new Map<string, Voisin>(); private ec: Vec3 = [0, 0, 0]; private avant: EtatSon | null = null; private rapport = 1; private creux = 0; private rpm = 0;
  private pas = 0; private grince = 0; private ressort = 0; private joint = 0; private meuble = 2; private oiseau = 5; private foudre = 8; private menage = 0; private vuEclair = ''; private refroidit = 0; private tic = 0; private flaque = 1; private turboP = 0; private klax: { l: AudioBufferSourceNode; g: GainNode; t: number } | null = null; private moteurPret = false; radioOn = false;
  private gestes = new Map<string, { geste: GesteRecolte; p: Vec3 | null; n: AudioNode; fin: number; coup: number }>(); private brasse = 0; private gerbe = 0; private plonge = 0; private tete = 0; private lift: { pan: PannerNode; sens: number; cran: number } | null = null; private sonde: { a: AnalyserNode; b: Float32Array<ArrayBuffer> } | null = null; private lim!: AudioNode; private temps = { n: 0, s: 0, pire: 0 };
  constructor(o: OptionsSon = {}) { this.o = o; this.hasard = o.hasard ?? Math.random; if (o.repli !== false && !o.contexte) this.repli = new Sound(); }

  /** À appeler dans un geste de l'utilisateur : rien n'est créé ni téléchargé avant. */
  start() {
    if (!this.repliDort) this.repli?.start();
    if (this.c) { this.reprend(); return; }
    const c = this.c = this.o.contexte ?? new AudioContext({ latencyHint: 'interactive' }); this.banque = new Banque(c, this.o.racine ?? '/sons/', this.o.formats, this.hasard);
    const gain = (v: number, vers?: AudioNode) => { const g = c.createGain(); g.gain.value = v; if (vers) g.connect(vers); return g; }, filtre = (type: BiquadFilterType, f: number, vers: AudioNode, q = 0.6) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(vers); return b; };
    // sortie : compresseur doux, puis limiteur courbe qui ne dépasse jamais 0,97
    const lim = c.createWaveShaper(), n = 4097, cu = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1) * 2 - 1) * 4, a = Math.abs(x); cu[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.27 * Math.tanh((a - 0.7) / 0.27)); } lim.curve = cu; lim.connect(c.destination); this.lim = lim;
    const avantLim = gain(0.25 * 0.8, lim), comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; comp.knee.value = 12; comp.attack.value = 0.006; comp.release.value = 0.22; comp.connect(avantLim);
    this.master = gain(0, comp); /* tout ce qui vient de l'air passe par l'eau quand la tête est dessous */ const og = gain(1, this.master), of = filtre('lowpass', 20000, og), sec = gain(1, of); this.onde = { f: of, g: og };
    // tunnel : parois proches puis traîne sourde ; une seule réponse calculée, sans fichier
    const ir = c.createBuffer(2, Math.round(c.sampleRate * 2.2), c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let b = 0; for (let i = 0; i < d.length; i++) { const t = i / c.sampleRate, a = Math.exp(-t * 3) * 0.7 + 0.05; b += (this.hasard() * 2 - 1 - b) * a; d[i] = b * Math.exp(-t * 2.4) * Math.min(1, t / 0.004); } for (let r = 1; r < 9; r++) d[Math.round((0.0115 * r + k * 0.0017 * r) * c.sampleRate)]! += 0.7 / r * (r % 2 ? 1 : -1); }
    for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let e = 0; for (const x of d) e += x * x; e = 1 / Math.sqrt(e); for (let i = 0; i < d.length; i++) d[i]! *= e; }
    const cv = c.createConvolver(); cv.normalize = false; cv.buffer = ir; cv.connect(gain(1, sec)); this.tunnel = gain(0, cv);
    // écho de montagne ou de canyon, pour les bruits isolés du dehors
    const de = c.createDelay(1.5), re = gain(0.34, de); de.delayTime.value = 0.62; const fe = filtre('lowpass', 1500, re, 0.3); de.connect(fe); fe.connect(sec); this.echo = gain(0, de);
    const dehors = filtre('lowpass', 20000, sec), moteur = filtre('lowpass', 14000, sec), pont = filtre('peaking', 150, sec, 1.1), route = filtre('lowpass', 16000, pont); pont.gain.value = 0; this.filtres = { dehors, moteur, route, pont };
    this.bus = { dehors: gain(1, dehors), moteur: gain(1, moteur), route: gain(1, route), dedans: gain(1, sec), direct: gain(1, this.master) }; for (const f of [dehors, moteur, pont, this.bus.dedans]) f.connect(this.tunnel); dehors.connect(this.echo); this.autres = gain(1, dehors);
    // le moteur passe par un étage qui le fait peiner : battement au cycle, saturation, coup de gueule d'admission
    const am = gain(1), sat = c.createWaveShaper(), cs = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; cs[i] = Math.tanh(x * 3.2 + 0.18) * 0.6 - 0.107; } sat.curve = cs; sat.oversample = '2x';
    const mord = gain(0, this.bus.moteur), bp = filtre('peaking', 520, mord, 0.8); bp.gain.value = 7; sat.connect(bp); const drive = gain(1, sat), secM = gain(1, this.bus.moteur); am.connect(secM); am.connect(drive);
    const o = c.createOscillator(), prof = gain(0); prof.connect(am.gain); o.type = 'triangle'; o.frequency.value = 7; o.connect(prof); o.start(); this.peine = { am, prof, o, drive, sec: secM, mord };
    const so = c.createOscillator(), sg = gain(0, this.bus.moteur); so.frequency.value = 3000; so.connect(sg); so.start(); this.siffle = { o: so, g: sg };
    this.reprend(); this.banque.veut('base');
  }
  /** Chrome peut laisser le contexte suspendu : chaque geste le relance. */
  private reprend() { const c = this.c; if (c && 'suspend' in c && !this.o.contexte) void (c as AudioContext).resume(); }
  get active() { return !!this.o.contexte || this.c?.state === 'running'; }
  /** Mémoire audio décodée, en mégaoctets. */
  get memoireMo() { return this.c ? this.banque.memoire / 1048576 : 0; }
  suspend(on: boolean) { if (!this.repliDort) this.repli?.suspend(on); if (!this.c || this.o.contexte) return; if (on) void (this.c as AudioContext).suspend(); else this.reprend(); }

  private vers(p: AudioParam, v: number, tau = 0.08) { p.setTargetAtTime(v, this.c!.currentTime, tau); }
  private source(t: Tampon, boucle: boolean) { const s = this.c!.createBufferSource(); s.buffer = t.b; if (boucle && t.d.b) { s.loop = true; s.loopStart = t.d.b[0]; s.loopEnd = t.d.b[1]; } return s; }
  /** Boucle continue : créée au premier besoin, coupée 1,5 s après le silence. */
  private lit(id: string, t: Tampon | null | undefined, sortie: AudioNode, gain: number, dt: number, { vitesse = 1, coupure = 20000, large = false, tau = 0.08 }: OptLit = {}) {
    const c = this.c!; let l = this.lits.get(id); if (l && t && l.b !== t.b) { this.coupe(id, l); l = undefined; } if (!t?.d.b && !l) return; const g = gain * (t?.d.g ?? 1);
    if (!l) {
      if (g < 0.002) return; const f = c.createBiquadFilter(), gn = c.createGain(), pan: AudioNode[] = [f], [a, b] = t!.d.b!, long = b - a, dep = this.hasard() * long; f.type = 'lowpass'; f.Q.value = 0.4; f.frequency.value = coupure; gn.gain.value = 0; f.connect(gn); gn.connect(sortie);
      // une ambiance mono s'élargit en deux lectures décalées, l'une à gauche, l'autre à droite
      const s = (large ? [-0.75, 0.75] : [0]).map((x, k) => { const q = this.source(t!, true); q.playbackRate.value = vitesse; if (x) { const p = c.createStereoPanner(); p.pan.value = x; q.connect(p); p.connect(f); pan.push(p); } else q.connect(f); q.start(0, a + (dep + k * long * 0.47) % long); return q; });
      l = { s, f, g: gn, pan, muet: 0, vu: true, b: t!.b, der: [-1, vitesse, coupure] }; this.lits.set(id, l);
    }
    l.vu = true; const d = l.der; if (Math.abs(g - d[0]) > 0.002 || g === 0 && d[0] !== 0) { this.vers(l.g.gain, g, tau); d[0] = g; } if (Math.abs(vitesse / d[1] - 1) > 0.0008) { for (const s of l.s) this.vers(s.playbackRate, vitesse, 0.04); d[1] = vitesse; } if (Math.abs(coupure / d[2] - 1) > 0.01) { this.vers(l.f.frequency, coupure, 0.1); d[2] = coupure; }
    l.muet = g < 0.002 ? l.muet + dt : 0; if (l.muet > 1.5) this.coupe(id, l);
  }
  private coupe(id: string, l: Lit) { const c = this.c!, t = c.currentTime; l.g.gain.cancelScheduledValues(t); l.g.gain.setTargetAtTime(0, t, 0.05); for (const s of l.s) s.stop(t + 0.4); l.s[0]!.onended = () => { l.g.disconnect(); for (const p of l.pan) p.disconnect(); }; this.lits.delete(id); }

  /** Un bruit isolé. Au-delà de 24 voix, le moins important cède sa place. */
  private coup(q: PaquetId, cle: string, { p, gain = 1, vitesse = 0, bus = 'dedans', pr = 2, retard = 0, coupure = 0, masque = 0 }: { p?: Vec3; gain?: number; vitesse?: number; bus?: Bus; pr?: number; retard?: number; coupure?: number; masque?: number } = {}): boolean {
    const c = this.c; if (!c) return false; const t = this.banque.un(q, cle); if (!t) return false; const k = placeVoix(this.voix, this.o.maxVoix ?? MAX_VOIX, pr); if (k === null) return true;
    if (k >= 0) { const v = this.voix.splice(k, 1)[0]!; v.g.gain.cancelScheduledValues(c.currentTime); v.g.gain.setTargetAtTime(0, c.currentTime, 0.02); v.s.stop(c.currentTime + 0.12); }
    const s = this.source(t, false), g = c.createGain(), noeuds: AudioNode[] = [g], deb = c.currentTime + retard; let sortie: AudioNode = this.bus[bus]; s.playbackRate.value = vitesse || 0.95 + this.hasard() * 0.1; g.gain.value = gain * (t.d.g ?? 1);
    if (p) { const n = this.panneau(p, 3.5); n.connect(sortie); noeuds.push(n); sortie = n; const o = occlusion(masque), d = Math.hypot(p[0] - this.ec[0], p[1] - this.ec[1], p[2] - this.ec[2]); coupure = Math.min(coupure || 20000, o.coupure, airCoupure(d)); g.gain.value *= o.gain; }
    if (coupure && coupure < 19000) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = coupure; f.Q.value = 0.4; s.connect(f); f.connect(g); noeuds.push(f); } else s.connect(g);
    g.connect(sortie); s.start(deb, t.d.d, t.d.f - t.d.d); const v: Voix = { s, g, priorite: pr, debut: deb }; this.voix.push(v); s.onended = () => { for (const n of noeuds) n.disconnect(); const i = this.voix.indexOf(v); if (i >= 0) this.voix.splice(i, 1); }; return true;
  }
  private panneau(p: Vec3, ref: number) { const n = this.c!.createPanner(); n.panningModel = 'equalpower'; n.distanceModel = 'inverse'; n.refDistance = ref; n.rolloffFactor = 1.2; n.maxDistance = 900; n.positionX.value = p[0]; n.positionY.value = p[1]; n.positionZ.value = -p[2]; return n; }

  update(dt: number, s: EtatSon) { const t = performance.now(); this.tour(dt, s); const d = performance.now() - t, m = this.temps; m.n++; m.s += d; m.pire = Math.max(m.pire, d); }
  /** Pour les essais : niveau de sortie sur les 0,7 dernières secondes, temps passé par image depuis le dernier appel, boucles et voix en cours. */
  bilan() {
    const c = this.c, m = this.temps; this.temps = { n: 0, s: 0, pire: 0 }; if (!c) return null; if (!this.sonde) { const a = c.createAnalyser(); a.fftSize = 32768; this.lim.connect(a); this.sonde = { a, b: new Float32Array(32768) }; }
    const { a, b } = this.sonde; a.getFloatTimeDomainData(b); let e = 0, k = 0; for (const x of b) { e += x * x; k = Math.max(k, Math.abs(x)); }
    return { etat: c.state, dB: 10 * Math.log10(e / b.length + 1e-12), crete: k, ms: m.s / Math.max(1, m.n), pire: m.pire, images: m.n, memoireMo: this.memoireMo, voix: this.voix.length, repliDort: this.repliDort, lits: [...this.lits].map(([id, l]) => [id, l.der[0]] as const).filter((x) => x[1] > 0.002) };
  }
  private tour(dt: number, s: EtatSon) {
    const c = this.c; if (!c) return; const B = this.banque, v = Math.abs(s.speed), type: TypeMoteur = s.typeMoteur ?? 'quatre16', prof = PROFILS[type], t = c.currentTime;
    // chargement à la demande
    const base = B.veut('base'); if (base) B.veut('klaxons'); const monde = base && B.veut('monde'); if (s.running) B.veut(prof.paquet); const pluie = s.rain > 0.02 || (s.orage ?? 0) > 0.05, meteo = pluie && B.veut('meteo'), cabine = s.inside && base && B.veut('habitacle');
    const boucles = B.tous(prof.paquet, 'charge'); this.moteurPret = boucles.length > 0;
    if ((this.menage += dt) > 5) { this.menage = 0; B.libere(45, new Set<PaquetId>(['base', 'klaxons', prof.paquet])); }
    if (this.repli) { const plein = base && monde && (this.moteurPret || !s.running) && (!pluie || meteo) && !this.radioOn && c.currentTime > this.repliTient; if (plein !== this.repliDort) { this.repliDort = plein; if (plein) this.repli.update(dt, { ...pourRepli(s, { base: true, moteur: true, meteo: true, monde: true, voisins: true }), volume: 0 }); this.repli.suspend(plein); } if (!plein) { const r = pourRepli(s, { base, moteur: this.moteurPret, meteo: !pluie || meteo, monde, voisins: this.moteurPret }); if (this.radioOn && base && monde) r.volume *= clamp(s.radio ?? 1, 0, 1); this.repli.update(dt, r); } }
    for (const l of this.lits.values()) l.vu = false;
    this.vers(this.master.gain, s.volume, 0.1);

    // où l'on est : cloisons, tunnel, pont
    const amb = clamp(s.ambiance ?? 1, 0, 1), cl = cloison(s), ta = tablier(s), F = this.filtres; this.vers(F.dehors.frequency, cl.coupure, 0.12); this.vers(this.bus.dehors.gain, cl.gain * amb, 0.12); this.vers(this.autres.gain, cl.gain, 0.12); this.vers(this.bus.dedans.gain, amb, 0.12); this.vers(F.moteur.frequency, ta.coupure, 0.12); this.vers(this.bus.moteur.gain, ta.gain, 0.12);
    this.vers(F.route.frequency, s.inside ? Math.max(cl.coupure, s.caravane ? 1500 : 2200) : 16000, 0.12); this.vers(this.bus.route.gain, (s.inside ? lerp(0.85, 0.5, s.isolation ?? 0.15) : 0.7) * amb, 0.12);
    this.vers(this.tunnel.gain, s.tunnel ? s.inside ? 0.75 + 0.25 * (s.fenetre ?? 0) : 1 : 0, 0.22); this.vers(F.pont.gain, s.pont ? 9 : 0, 0.15); const bio = ambianceDe(s.biome); this.vers(this.echo.gain, s.tunnel ? 0 : bio.echo, 0.5);
    const im = clamp(s.sousEau ?? 0, 0, 1), ny = noyade(im); this.vers(this.onde.f.frequency, ny.coupure, 0.05); this.vers(this.onde.g.gain, ny.gain, 0.05);
    this.moteur(dt, s, type, boucles, ta.coupure);
    const base1 = (cle: string, i = 0) => base ? B.tous('base', cle)[i] ?? null : null, r = roulement(s), R = this.bus.route, k = clamp(v / 28, 0, 1);

    // route et vent
    this.lit('asphalte', base1('roule-asphalte'), R, r.asphalte * 0.5, dt, { vitesse: lerp(0.72, 1.18, k), coupure: lerp(700, 5200, k) }); this.lit('mouille', base1('roule-mouille'), R, r.mouille * 0.5, dt, { vitesse: lerp(0.8, 1.15, k) });
    this.lit('gravier', base1('roule-gravier'), R, r.gravier * 0.6, dt, { vitesse: lerp(0.8, 1.2, clamp(v / 16, 0, 1)) });
    this.lit('terre', base1('roule-terre') ?? base1('roule-gravier'), R, r.terre * 0.5, dt, { vitesse: lerp(0.65, 0.95, clamp(v / 16, 0, 1)), coupure: { neige: 900, boue: 1100, sable: 2200 }[s.surface] ?? 1600 });
    this.lit('derape', base1('derapage'), this.bus.dehors, r.derapage * 0.5, dt, { vitesse: lerp(0.85, 1.15, clamp(s.slip - 0.9, 0, 1)) }); this.lit('ripe', base1('ripe'), R, r.ripe * 0.6, dt);
    this.lit('bande', base1('bande'), R, s.bande && v > 3 ? 0.7 : 0, dt, { vitesse: clamp(v / 22, 0.55, 1.4), tau: 0.03 });
    const ouvert = Math.max(s.fenetre ?? 0, (s.portiere ?? 0) * 0.8); this.lit('air', base1('vent-route'), this.bus.dedans, r.vent * (s.inside ? lerp(0.22, 0.12, s.isolation ?? 0.15) + ouvert * 0.6 : 0.5), dt, { coupure: s.inside ? lerp(900, 9000, ouvert) + v * 20 : 7000, vitesse: lerp(0.8, 1.15, k) });
    // pont : joints de dilatation, essieu après essieu, remorques comprises
    if (s.pont && v > 1.5) { this.joint += v * dt; const essieux = 2 + (s.nbRemorques ?? 0); if (this.joint > 9) { this.joint = 0; for (let i = 0; i < Math.min(6, essieux); i++) this.coup('base', 'joint', { bus: 'route', gain: clamp(0.35 + v / 45, 0, 1) * (i < 2 ? 1 : 0.6), retard: i * 2.7 / v, pr: 1 }); } } else this.joint = 6;
    if (v > 7 && r.mouille > 0.3 && (this.flaque -= dt) <= 0) { this.flaque = 2 + this.hasard() * 7; this.coup('base', 'flaque', { bus: 'route', gain: clamp(v / 25, 0.2, 0.8), pr: 1 }); }

    // freins, rapports, vitres : les changements d'état s'entendent tout seuls
    const A = this.avant, fr = s.freinage ?? 0; this.lit('frein', base1('frein-crisse'), this.bus.dehors, fr > 0.35 && v > 0.6 && v < 11 ? (fr - 0.3) * lerp(0.12, 0.5, s.wear) : 0, dt, { vitesse: lerp(0.9, 1.06, v / 11) });
    if (A) {
      const rap = s.rapport ?? rapportEstime(s.speed); if (s.running && s.rapport !== undefined ? rap !== this.rapport : rap !== this.rapport && Math.abs(s.speed - [0, 0, 6.5, 13, 21][Math.max(rap, this.rapport)]!) > 0.4) { if (type !== 'electro60' && s.running && v > 0.5) { this.creux = 0.32; this.coup('base', 'vitesse', { gain: 0.35, bus: 'dedans', pr: 1 }); } this.rapport = rap; }
      if (Math.abs((s.fenetre ?? 0) - (A.fenetre ?? 0)) > 1e-3 && !this.lits.has('leve') && cabine) this.lit('leve', B.tous('habitacle', 'vitre-moteur')[0], this.bus.dedans, 0.4, dt); else if (this.lits.has('leve')) this.lit('leve', null, this.bus.dedans, Math.abs((s.fenetre ?? 0) - (A.fenetre ?? 0)) > 1e-3 ? 0.4 : 0, dt, { tau: 0.03 });
      if (fr > 0.7 && (A.freinage ?? 0) <= 0.7 && v > 5) { this.coup('habitacle', 'vaisselle', { gain: clamp(v / 18, 0.3, 1) * (s.caravane ? 1 : 0.55), retard: 0.12, coupure: s.caravane ? 0 : 3000 }); this.coup('habitacle', 'bouteille', { gain: 0.45, retard: 0.45, coupure: s.caravane ? 0 : 2600 }); }
      if (type === 'camion60' && (A.freinage ?? 0) > 0.3 && fr < 0.05) this.coup('camion', 'air', { gain: 0.7, bus: 'dehors' });
      if (A.running && !s.running) { this.refroidit = 40; this.tic = 1.5; if (type !== 'electro60') this.coup(PROFILS[A.typeMoteur ?? 'quatre16'].paquet, 'arret', { bus: 'moteur', gain: 0.8, pr: 4 }); } if (s.running) this.refroidit = 0;
    } else this.rapport = s.rapport ?? rapportEstime(s.speed);
    // tôle d'échappement qui se rétracte, de plus en plus rarement
    if (this.refroidit > 0) { this.refroidit -= dt; if ((this.tic -= dt) <= 0) { this.tic = lerp(4.5, 0.6, this.refroidit / 40) * (0.5 + this.hasard()); this.coup('base', 'tic', { bus: 'moteur', gain: 0.18, vitesse: 1.5 + this.hasard() * 0.7, pr: 0 }); } }
    if (s.hitch > 0.12 && v > 0.4 && (this.grince -= dt) <= 0) { this.grince = 0.9 + this.hasard() * 2.4; this.coup('base', this.hasard() < 0.3 ? 'chaine' : 'grince', { bus: 'dehors', gain: clamp(0.12 + s.hitch * 0.5, 0, 0.45) * (0.7 + s.wear * 0.5), vitesse: 0.85 + this.hasard() * 0.3, pr: 1 }); }

    // suspension : elle geint quand la caisse tape, d'autant plus qu'elle est fatiguée
    this.ressort = Math.max(0, this.ressort - dt); const tasse = s.tasse ?? 0;
    if (s.inside && !s.caravane && v > 0.6 && tasse > 0.18 && this.ressort <= 0) { this.ressort = 0.7 + this.hasard() * 1.2; this.coup('base', 'grince', { bus: 'dedans', gain: clamp((tasse - 0.1) * 0.5, 0, 0.3) * (0.35 + s.wear * 0.9), vitesse: 0.55 + this.hasard() * 0.2, coupure: 1500, pr: 0 }); }

    // habitacle
    if (cabine) {
      const H = (cle: string) => B.tous('habitacle', cle)[0], D = this.bus.dedans, essuie = s.essuieGlaces ?? 0;
      this.lit('essuie', H('essuie-glaces'), D, s.caravane ? 0 : essuie > 0 ? 0.5 : 0, dt, { vitesse: ESSUIE * essuie / 0.75 }); this.lit('ventile', H('ventilation'), D, (s.ventilation ?? 0) * 0.35, dt, { vitesse: lerp(0.8, 1.15, s.ventilation ?? 0) }); this.lit('frigo', H('frigo'), D, s.caravane ? 0.16 : 0, dt);
      this.lit('cligno', H('clignotant'), D, s.clignotant && !s.caravane ? 0.4 : 0, dt, { tau: 0.01, vitesse: 1.14 /* 1,5 battement par seconde, comme les feux */ });
      const secousse = (s.surface === 'gravier' ? 1 : s.surface === 'asphalte' ? 0.18 : 0.7) * clamp(v / 14, 0, 1); if (secousse > 0.05 && (this.meuble -= dt * secousse) <= 0) { this.meuble = 1.2 + this.hasard() * 2.6; const x = this.hasard(); this.coup('habitacle', x < 0.4 ? 'grince-meuble' : x < 0.8 ? 'vaisselle' : 'bouteille', { gain: (s.caravane ? 0.4 : 0.16) * (0.5 + secousse), coupure: s.caravane ? 0 : 3200, pr: 0 }); }
    }

    // pluie : gouttes dehors, vitre et tôle dedans, rien sous un tunnel
    const eau = s.tunnel ? 0 : clamp(s.rain, 0, 1), M = (cle: string) => meteo ? B.tous('meteo', cle)[0] : null, iso = s.isolation ?? 0.15;
    this.lit('pluie', M('pluie'), this.bus.dehors, Math.sqrt(eau) * (1 - eau * 0.35) * 0.5, dt, { large: true, tau: 0.25 }); this.lit('averse', M('averse'), this.bus.dehors, clamp((eau - 0.45) / 0.55, 0, 1) * 0.55, dt, { large: true, tau: 0.25 });
    this.lit('tole', M('pluie-tole'), this.bus.dedans, s.inside ? Math.sqrt(eau) * (s.caravane ? 0.6 : 0.38) * (1 - iso * 0.65) : 0, dt, { coupure: lerp(9000, 2200, iso), large: true, tau: 0.25 }); this.lit('vitre', M('pluie-vitre'), this.bus.dedans, s.inside ? Math.sqrt(eau) * (s.caravane ? 0.18 : 0.34) * (1 + clamp(v / 40, 0, 0.5)) : 0, dt, { large: true, tau: 0.25 });
    if (s.eclair !== undefined) { if (s.eclair && s.eclair.n !== this.vuEclair) { if (this.avant) this.eclair(s.eclair.d, s.eclair.force); this.vuEclair = s.eclair.n; } }
    else if ((s.orage ?? 0) > 0.05 && (this.foudre -= dt * s.orage!) <= 0) { this.foudre = 5 + this.hasard() * 12; this.eclair(700 + this.hasard() * 5200, 0.6 + this.hasard() * 0.4); }

    // le monde autour, d'après le biome
    const E = this.bus.dehors, W = (cle: string) => monde ? B.tous('monde', cle)[0] : null, calme = s.tunnel ? 0 : clamp(1 - v / 16, 0.05, 1) * (1 - eau * 0.8), jour = 1 - s.night, nuit = clamp((s.night - 0.45) / 0.4, 0, 1), large = true;
    if (monde) {
      this.lit('brise', W('vent'), E, (s.tunnel ? 0.02 : bio.vent) * (0.8 + 0.2 * Math.sin(t * 0.23) + 0.15 * Math.sin(t * 0.61)), dt, { large, tau: 0.5, coupure: bio.echo ? 6000 : 3500 }); this.lit('siffle', W('vent-siffle'), E, s.tunnel ? 0 : bio.siffle * (1 + Math.sin(t * 0.17)), dt, { large, tau: 0.5 });
      this.lit('feuilles', W('feuilles'), E, calme * bio.feuilles, dt, { large, tau: 0.6 }); this.lit('herbes', W('herbes'), E, calme * bio.herbes, dt, { large, tau: 0.6 });
      this.lit('oiseaux', W('oiseaux'), E, calme * jour * bio.oiseaux, dt, { large, tau: 0.8 }); this.lit('cigales', W('cigales'), E, calme * jour * bio.cigales, dt, { large, tau: 0.8 }); this.lit('grillons', W('grillons'), E, calme * nuit * bio.grillons, dt, { large, tau: 0.8 });
      this.lit('grenouilles', W('grenouilles'), E, calme * nuit * Math.max(bio.grenouilles, s.eau === 'lac' ? s.water * 0.2 : 0), dt, { large, tau: 0.8 }); this.lit('ressac', W('vagues'), E, s.eau === 'mer' ? s.water * 0.55 : 0, dt, { large, tau: 0.4 });
      const cris = s.night > 0.6 ? bio.nuit : s.eau === 'mer' && s.water > 0.3 ? ['mouette'] : bio.jour; if (cris.length && calme > 0.4 && (this.oiseau -= dt) <= 0) { this.oiseau = 7 + this.hasard() * 16; const an = this.hasard() * 6.283, d = 12 + this.hasard() * 30; this.coup('monde', cris[Math.floor(this.hasard() * cris.length) % cris.length]!, { bus: 'dehors', p: [s.listener.p[0] + Math.cos(an) * d, s.listener.p[1] + 5, s.listener.p[2] + Math.sin(an) * d], gain: s.night > 0.6 ? 1.6 : 1.3, pr: 0 }); }
    }
    // l'eau : rive, courant, pas mouillés, brasse, tête dessous
    const fond = s.fond ?? 0, mouille = base && (s.water > 0.01 || fond > 0 || im > 0) && B.veut('eau'), Q = (cle: string) => mouille ? B.tous('eau', cle)[0] : null;
    if (mouille) { this.lit('clapot', Q('clapot'), E, s.eau === 'mer' || s.eau === 'riviere' ? 0 : s.water * 0.4, dt, { large, tau: 0.4 }); this.lit('ruisseau', Q('ruisseau'), E, s.eau === 'riviere' ? s.water * 0.45 : 0, dt, { large, tau: 0.4 }); this.lit('sous-eau', Q('sous-eau'), this.bus.direct, im * 0.4 * amb, dt, { large, tau: 0.08 }); }
    if (im > 0.5 && this.tete <= 0.5 && this.avant) this.coup('eau', 'bulles', { bus: 'direct', gain: 0.6 * amb, pr: 3 }); this.tete = im;
    if (s.nage && (this.brasse += dt * (s.walk > 0.4 ? 1 : 0.3)) > 1.15) { this.brasse = 0; this.coup('eau', 'nage', { bus: 'dedans', gain: s.walk > 0.4 ? 0.5 : 0.25, pr: 1 }); }
    // pont élévateur : la pompe pousse, les crans passent, l'huile redescend en soufflant
    const lv = s.eleve; if (lv && (lv.sens || this.lift?.sens) && Math.hypot(lv.p[0] - s.listener.p[0], lv.p[2] - s.listener.p[2]) < 60 && B.veut('pont')) {
      const L = this.lift ??= { pan: (() => { const n = this.panneau(lv.p, 3); n.connect(E); return n; })(), sens: 0, cran: lv.h }; this.vers(L.pan.positionX, lv.p[0], 0.05); this.vers(L.pan.positionY, lv.p[1] + 1, 0.05); this.vers(L.pan.positionZ, -lv.p[2], 0.05); const po = (cle: string) => B.tous('pont', cle)[0];
      this.lit('pont-moteur', po('moteur'), L.pan, lv.sens > 0 ? 0.8 : 0, dt, { tau: 0.06 }); this.lit('pont-huile', po('descente'), L.pan, lv.sens < 0 ? 0.6 : 0, dt, { tau: 0.08 });
      if (lv.sens !== L.sens) { if (lv.sens) { this.coup('base', 'interrupteur', { p: lv.p, bus: 'dehors', gain: 0.8 }); L.cran = lv.h; } else this.coup('pont', 'arret', { p: lv.p, bus: 'dehors', gain: 0.8, pr: 3 }); L.sens = lv.sens; }
      if (lv.sens > 0 && lv.h - L.cran > 0.12) { L.cran = lv.h; this.coup('pont', 'cran', { p: [lv.p[0], lv.p[1] + 1, lv.p[2]], bus: 'dehors', gain: 0.6, pr: 1 }); }
    } else if (this.lift && !lv) { const n = this.lift.pan; this.lift = null; setTimeout(() => n.disconnect(), 2500); }
    // pas du marcheur
    if (s.walk > 0.4 && !s.nage && (this.pas += dt * s.walk * 0.62) > 1) {
      this.pas -= 1; const cle = { dur: 'pas-dur', asphalte: 'pas-dur', gravier: 'pas-gravier', herbe: 'pas-herbe', terre: 'pas-herbe', sable: 'pas-sable', neige: 'pas-neige', boue: 'pas-boue', bois: 'pas-bois', metal: 'pas-metal' }[s.surface] ?? 'pas-herbe', o = { bus: 'dedans' as const, gain: 0.34 + this.hasard() * 0.1, pr: 1, vitesse: 0.92 + this.hasard() * 0.16 };
      if (fond < 0.04 || !this.coup('eau', 'pas-eau', { ...o, gain: o.gain * clamp(0.6 + fond, 0.6, 1.2) })) this.coup('base', cle === 'pas-dur' && !s.inside && (s.humidite ?? eau) > 0.4 ? 'pas-mouille' : cle, o);
    }

    if (this.gestes.size) this.gestesDe(dt); this.ecoute(dt, s); for (const [id, l] of this.lits) if (!l.vu) this.lit(id, null, this.bus.direct, 0, dt); this.avant = s;
  }

  /** Moteur conduit : boucles par régime, en charge et au lâcher, et tout ce qui trahit l'effort. */
  private moteur(dt: number, s: EtatSon, type: TypeMoteur, boucles: Tampon[], coupure: number) {
    const P = PROFILS[type], e = effort(s), B = this.banque, on = s.running && boucles.length > 0, lache = B.tous(P.paquet, 'lache'), v = Math.abs(s.speed), pe = this.peine, t = this.c!.currentTime; this.creux = Math.max(0, this.creux - dt);
    // sous l'effort le régime s'affaisse et ondule ; un moteur usé tousse
    const onde = e.souffrance * (0.018 * Math.sin(t * 11.3) + 0.012 * Math.sin(t * 6.1 + 1)), toux = s.wear * 0.012 * (this.hasard() - 0.5) * 2, voulu = regimeReel(type, s.rpm) * (1 - e.chute + onde + toux); this.rpm = on ? this.rpm ? lerp(this.rpm, voulu, 1 - Math.exp(-dt * 14)) : voulu : 0;
    const debraye = this.creux > 0 ? 0.35 : 1, ch = clamp(e.charge * debraye, 0, 1), plein = Math.sin(ch * Math.PI / 2), vide = lache.length ? Math.cos(ch * Math.PI / 2) : 0, ton = (P.ton) , rpm = this.rpm * ton, haut = clamp((this.rpm - P.ralenti) / (P.max - P.ralenti || 1), 0, 1);
    const niveau = on ? s.engine * P.niveau * (/* au ralenti, plus bas qu'en roulant */ 0.3 + 0.5 * haut + 0.38 * e.charge) * (1 + (s.echappement ?? 0) * 0.5) : 0;
    const joue = (nom: string, l: Tampon[], g: number) => { const parts = on ? fonduRegime(rpm, l.map((x) => x.d.r ?? 1000)) : []; l.forEach((b, i) => { const p = parts.find((x) => x.i === i); this.lit(`m-${P.paquet}-${nom}-${i}`, b, pe.am, p ? g * p.gain : 0, dt, { vitesse: p?.vitesse ?? 1, tau: 0.05 }); }); };
    if (type === 'electro60') { // pas d'explosion : un sifflement qui suit la vitesse, un souffle d'effort
      const b = boucles[0]; this.lit('m-elec', b, pe.am, on ? s.engine * (0.05 + 0.4 * ch + 0.2 * haut) * clamp(v / 2, 0.15, 1) : 0, dt, { vitesse: clamp(0.45 + haut * 1.5, 0.4, 2) });
    } else { joue('charge', boucles, niveau * (lache.length ? plein : 1)); if (lache.length) joue('lache', lache, niveau * vide * 0.85); }
    // battement une fois par cycle complet, soit rpm / 120 : il creuse avec l'effort, l'usure et les bas régimes
    this.vers(pe.o.frequency, clamp(this.rpm / 120, 3, 60), 0.05); this.vers(pe.prof.gain, on && type !== 'electro60' ? clamp(e.souffrance * 0.42 + s.wear * 0.2 + (this.rpm < P.ralenti * 1.3 ? e.charge * 0.2 : 0), 0, 0.6) : 0, 0.1); this.vers(pe.am.gain, 1 - e.souffrance * 0.12, 0.1);
    this.vers(pe.drive.gain, 1.2 + e.souffrance * 3 + (s.echappement ?? 0) * 1.5, 0.12); this.vers(pe.mord.gain, on ? e.souffrance * 0.42 + e.charge * 0.06 + (s.echappement ?? 0) * 0.3 : 0, 0.12); this.vers(pe.sec.gain, 1 - e.souffrance * 0.2, 0.12);
    // turbo : la pression monte avec retard, siffle, et retombe d'un coup quand on lâche
    const tu = on && (s.turbo ?? P.turbo), cible = tu ? e.charge * clamp(haut * 1.8, 0, 1) : 0; this.turboP = lerp(this.turboP, cible, 1 - Math.exp(-dt * (cible > this.turboP ? 1.6 : 6))); this.vers(this.siffle.o.frequency, 2400 + this.turboP * 4600, 0.1); this.vers(this.siffle.g.gain, this.turboP * 0.012 * clamp(coupure / 3000, 0.4, 1), 0.08);
  }

  /** Oreille, voisins, Doppler, obstacles. */
  private ecoute(dt: number, s: EtatSon) {
    const c = this.c!, L = c.listener, [px, py, pz] = s.listener.p, [fx, fy, fz] = s.listener.f, t = c.currentTime;
    if (L.positionX) { this.vers(L.positionX, px, 0.03); this.vers(L.positionY, py, 0.03); this.vers(L.positionZ, -pz, 0.03); this.vers(L.forwardX, fx, 0.03); this.vers(L.forwardY, fy, 0.03); this.vers(L.forwardZ, -fz, 0.03); } else { L.setPosition(px, py, -pz); L.setOrientation(fx, fy, -fz, 0, 1, 0); }
    const loin = (p: Vec3) => Math.hypot(p[0] - px, p[1] - py, p[2] - pz), pres = [...s.others].sort((a, b) => loin(a.p) - loin(b.p)).slice(0, MAX_VOISINS).filter((o) => loin(o.p) < (o.klaxon ? 300 : 260)), garde = new Set(pres.map((o) => o.id));
    for (const [id, n] of this.voisins) if (!garde.has(id)) { n.g.gain.setTargetAtTime(0, t, 0.1); for (const [k, l] of this.lits) if (k.startsWith(`v-${id}-`)) this.coupe(k, l); this.voisins.delete(id); }
    for (const o of pres) {
      const type = o.typeMoteur ?? 'quatre16', P = PROFILS[type], d = loin(o.p); let n = this.voisins.get(o.id); if (d < 120) this.banque.veut(P.paquet);
      if (!n) { const pan = this.panneau(o.p, 5), f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.Q.value = 0.4; g.gain.value = 0; g.connect(f); f.connect(pan); pan.connect(this.autres); n = { pan, f, g, p: o.p, vr: 0, rpm: 0 }; this.voisins.set(o.id, n); }
      // les positions arrivent par à-coups : on lisse la vitesse de rapprochement, et une téléportation ne siffle pas
      const vr = vitesseRapprochement(n.p, o.p, this.ec, s.listener.p, dt); if (Math.abs(vr) < 90) n.vr = lerp(n.vr, vr, 1 - Math.exp(-dt * 9)); n.p = [...o.p]; const D = doppler(n.vr), oc = occlusion(o.masque);
      this.vers(n.pan.positionX, o.p[0], 0.05); this.vers(n.pan.positionY, o.p[1], 0.05); this.vers(n.pan.positionZ, -o.p[2], 0.05); this.vers(n.f.frequency, Math.min(oc.coupure, airCoupure(d)), 0.1); this.vers(n.g.gain, oc.gain, 0.1);
      const v = Math.abs(o.speed); n.rpm = lerp(n.rpm || RPM0, o.rpm ?? rpmEstime(v), 1 - Math.exp(-dt * 6)); const l = this.banque.tous(P.paquet, 'charge'), rpm = regimeReel(type, n.rpm) * P.ton, parts = type === 'electro60' ? l.length ? [{ i: 0, gain: clamp(v / 12, 0.05, 1) * 0.5, vitesse: clamp(0.45 + v / 24, 0.4, 2) }] : [] : fonduRegime(rpm, l.map((x) => x.d.r ?? 1000));
      l.forEach((b, i) => { const p = parts.find((x) => x.i === i); this.lit(`v-${o.id}-m${i}`, b, n.g, p ? p.gain * s.engine * P.niveau * (0.75 + 0.35 * (o.charge ?? 0.4)) : 0, dt, { vitesse: (p?.vitesse ?? 1) * D, tau: 0.06 }); });
      this.lit(`v-${o.id}-k`, o.klaxon ? this.avertisseur(o.avertisseur) : null, n.g, o.klaxon ? porteeAvertisseur(d, s.inside) : 0, dt, { vitesse: tonAvertisseur(o.id) * D, tau: 0.02 });
      this.lit(`v-${o.id}-r`, this.banque.tous('base', s.rain > 0.3 ? 'roule-mouille' : 'roule-asphalte')[0], n.g, Math.pow(clamp(v / 28, 0, 1), 0.8) * 1.1 * clamp(s.ambiance ?? 1, 0, 1), dt, { vitesse: lerp(0.8, 1.15, clamp(v / 28, 0, 1)) * D });
    }
    this.ec = [px, py, pz];
  }

  play(k: SonDOrigine | SonNouveau, p?: Vec3, force = 1) {
    if (!this.c) return; const f = clamp(force, 0.15, 1);
    if (k === 'moteur') { const type = this.avant?.typeMoteur ?? 'quatre16', q = PROFILS[type].paquet; if (this.coup(q, 'demarrage', { bus: 'moteur', gain: 0.9, pr: 5, vitesse: 1 })) return; this.banque.veut(q); }
    const l: readonly Coup[] | undefined = COUPS[k as SonNouveau]; let fait = false;
    if (l) for (const x of l) { this.banque.veut(x.q); const dehors = p && this.avant?.inside && Math.hypot(p[0] - this.ec[0], p[1] - this.ec[1], p[2] - this.ec[2]) > 3; fait = this.coup(x.q, x.cle, { ...(p ? { p } : {}), gain: (x.g ?? 1) * (k === 'choc' ? f : 1), bus: x.bus ?? (dehors ? 'dehors' : 'dedans'), pr: x.pr ?? 2, retard: x.retard ?? 0, ...(k === 'choc' ? { coupure: lerp(1800, 14000, f) } : {}) }) || fait; }
    if (!fait && k in REPLIABLES && this.repli) { this.reveille(); this.repli.play(k as SonDOrigine, p, force); }
  }
  /** Quelque chose entre dans l'eau ou y avance : semelle (`gros` 0,3) ou roue (1). Appelé souvent, il choisit et espace lui-même. */
  eclabousse(p: Vec3, force: number, gros: number, entre: boolean) {
    const c = this.c; if (!c || !this.banque.veut('eau') || Math.hypot(p[0] - this.ec[0], p[2] - this.ec[2]) > 60) return; const t = c.currentTime, f = clamp(force, 0, 1);
    if (entre && gros >= 1 && f > 0.55 && t > this.plonge) { this.plonge = t + 2; this.gerbe = t + 0.3; this.play('plongeon', p); return; }
    if (t < this.gerbe || f < 0.03) return; this.gerbe = t + 0.13 + this.hasard() * 0.08; const cle = gros >= 1 ? 'roue-eau' : entre && f > 0.3 ? 'plouf' : 'pas-eau'; this.coup('eau', cle, { p, bus: 'dehors', gain: 0.25 + f * 0.75, pr: gros >= 1 ? 1 : 2, vitesse: (gros >= 1 ? 0.8 : 0.92) + this.hasard() * 0.16 });
  }
  /** Un joueur commence un geste de récolte ; `p` vaut null pour soi. La boucle s'arrête seule si la fin n'arrive jamais. */
  recolter(player: string, geste: GesteRecolte, p: Vec3 | null, ms: number) {
    const c = this.c; if (!c) return; this.banque.veut('recolte'); this.finRecolte(player, false, null, p); let n: AudioNode = this.bus.dedans; if (p) { n = this.panneau(p, 3.5); n.connect(this.bus.dehors); } this.gestes.set(player, { geste, p, n, fin: c.currentTime + ms / 1000 + 1, coup: 0.8 });
  }
  /** Fin du geste, réussi ou non : la boucle se tait, la matière gagnée s'entend. */
  finRecolte(player: string, ok: boolean, matiere: Matiere | null, p: Vec3 | null) {
    const g = this.gestes.get(player); if (g) { this.gestes.delete(player); if (g.p) setTimeout(() => g.n.disconnect(), 2500); }
    if (ok && matiere) this.coup('recolte', `gain-${matiere}`, { ...(p ? { p, bus: 'dehors' } : {}), gain: 0.8, pr: 3 });
  }
  private gestesDe(dt: number) {
    for (const [id, g] of this.gestes) {
      if (this.c!.currentTime > g.fin) { this.finRecolte(id, false, null, g.p); continue; } if (g.p && Math.hypot(g.p[0] - this.ec[0], g.p[1] - this.ec[1], g.p[2] - this.ec[2]) > 60 || !this.banque.veut('recolte')) continue;
      const lit = (cle: string, gain: number) => this.lit(`g-${id}-${cle}`, this.banque.tous('recolte', cle)[0], g.n, gain, dt, { tau: 0.05 }); lit(g.geste, g.geste === 'demonter' ? 0.9 : 0.6); if (g.geste === 'ramasser') lit('remuer', 0.3);
      if (g.geste === 'demonter' && (g.coup -= dt) <= 0) { g.coup = 1.2 + this.hasard() * 1.6; this.coup('base', this.hasard() < 0.5 ? 'grince' : 'marteau', { ...(g.p ? { p: g.p, bus: 'dehors' } : {}), gain: 0.35, pr: 1 }); }
    }
  }
  /** Réveille la synthèse le temps qu'elle joue un bruit qui n'a pas d'enregistrement. */
  private reveille() { this.repliTient = this.c!.currentTime + 3; if (this.repliDort) { this.repliDort = false; this.repli?.start(); } }
  /** Éclair vu à `distance` mètres : le tonnerre arrive au bon moment. Rend le retard en secondes. */
  eclair(distance: number, force = 1): number { const e = tonnerre(distance, force); this.banque.veut('meteo'); this.coup('meteo', e.loin ? 'tonnerre-loin' : 'tonnerre-pres', { bus: 'dehors', gain: e.gain, coupure: e.coupure, retard: e.retard, pr: 4, vitesse: lerp(1, 0.86, clamp(distance / 6000, 0, 1)) }); return e.retard; }

  /** L'avertisseur de cette famille ; l'ancien, commun à tous, tant que le paquet n'est pas arrivé. */
  private avertisseur(cle = 'fourgon') { return this.banque.un('klaxons', cle) ?? this.banque.un('base', 'klaxon'); }
  /** Avertisseur tenu : attaque réelle, puis tenue en boucle. `ton` décale un peu la note : à chacun son klaxon. Plus fort que le moteur, qui passe par le même tablier. */
  klaxon(on: boolean, cle?: string, ton = 1) {
    const c = this.c; if (!c) return; const t = c.currentTime, son = this.avertisseur(cle); if (!son) { if (on) this.reveille(); this.repli?.klaxon(on); return; }
    if (on && !this.klax) { const s = this.source(son, true), g = c.createGain(); s.playbackRate.value = ton; g.gain.setValueAtTime(1.2 * (son.d.g ?? 1), t); s.connect(g); g.connect(this.bus.moteur); s.start(t, son.d.d); this.klax = { l: s, g, t }; }
    if (!on && this.klax) { const h = this.klax; this.klax = null; const fin = Math.max(t, h.t + COUP_BREF); h.g.gain.setTargetAtTime(0, fin, 0.03); h.l.stop(fin + 0.3); h.l.onended = () => h.g.disconnect(); }
  }
  /** Coup de klaxon venu d'un autre convoi. */
  klaxonAt(p: Vec3, ton = 1) { if (!this.coup('base', 'klaxon-court', { p, bus: 'dehors', gain: 1.6, pr: 5, vitesse: ton })) this.repli?.klaxonAt(p); }
  /** La radio reste la petite valse calculée du jeu : aucune musique enregistrée n'est livrée. */
  setRadio(on: boolean) { this.radioOn = on; if (!this.repli) return; if (this.c) this.reveille(); this.repli.setRadio(on); }
  /** Coupe tout et rend la mémoire. */
  ferme() { if (this.c && !this.o.contexte) void (this.c as AudioContext).close(); this.repli?.suspend(true); this.lits.clear(); this.voix = []; this.voisins.clear(); this.c = null; }
}
const RPM0 = 760;
/** L'enregistrement bat toutes les 0,6 s ; les balais dessinés, 1,5 fois par seconde à pleine allure. */
const ESSUIE = 0.9;
const REPLIABLES: Record<SonDOrigine, 1> = { 'porte': 1, 'porte-fin': 1, 'lampe': 1, 'poser': 1, 'prendre': 1, 'attelage': 1, 'rideau': 1, 'choc': 1, 'chute': 1, 'page': 1, 'photo': 1, 'radio-ondes': 1, 'reussite': 1, 'refus': 1, 'outil': 1, 'moteur': 1 };
