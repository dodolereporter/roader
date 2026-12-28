/**
 * Voix : micro, codage Opus par petits paquets (µ-law 8 kHz si le navigateur ne sait pas), lecture placée dans l'espace ou passée par un haut-parleur de CB.
 * Rien ne s'ouvre avant le premier appui, rien n'est gardé.
 */
import { CODEC, VOIX, type CanalVoix, type TrameVoix } from '@roader/protocol';
import type { Vec3 } from '@roader/content';

const HZ = 48_000, BAS = 8000, TRAME_MS = 60, RETARD = 0.11, REPOS_MS = 60_000, SILENCE_MS = 450;
/** Le micro est lu hors du fil principal, par blocs de 20 ms. */
const CAPTURE = `class Capture extends AudioWorkletProcessor{constructor(){super();this.b=new Float32Array(960);this.n=0}process(e){const x=e[0]&&e[0][0];if(x)for(let i=0;i<x.length;i++){this.b[this.n++]=x[i];if(this.n===960){this.port.postMessage(this.b,[this.b.buffer]);this.b=new Float32Array(960);this.n=0}}return true}}registerProcessor('capture',Capture)`;

/** µ-law G.711 : un octet par échantillon. */
export function versMulaw(v: number): number { let s = Math.max(-32635, Math.min(32635, Math.round(v * 32767))); const signe = s < 0 ? 0x80 : 0; s = Math.abs(s) + 132; let e = 7; for (let m = 0x4000; e > 0 && !(s & m); m >>= 1) e--; return ~(signe | e << 4 | s >> e + 3 & 15) & 255; }
export function deMulaw(o: number): number { o = ~o & 255; const e = o >> 4 & 7, s = ((o & 15) << 3) + 132 << e; return (o & 0x80 ? 132 - s : s - 132) / 32768; }
/** Ramène 48 kHz à 8 kHz par moyenne de six points : assez pour une voix de secours. */
export function reduire(x: Float32Array): Uint8Array { const n = Math.floor(x.length / 6), o = new Uint8Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < 6; k++) s += x[i * 6 + k]!; o[i] = versMulaw(s / 6); } return o; }

export interface Parleur { p: Vec3 | null; /** 0 libre, 1 derrière une paroi */ etouffe: number }
interface Piste { canal: CanalVoix; dec: AudioDecoder | null; suite: number; vu: number; t: number; entree: GainNode; bas: BiquadFilterNode; pan: PannerNode | null; souffle: GainNode | null; force: number; sortie: GainNode; crete: number }
export type Micro = 'repos' | 'attente' | 'ouvert' | 'refuse';

export class Voix {
  private c: AudioContext | null = null; private maitre!: GainNode; private bruit!: AudioBuffer; private flux: MediaStream | null = null; private src: MediaStreamAudioSourceNode | null = null; private noeud: AudioWorkletNode | null = null; private enc: AudioEncoder | null = null; private codec: number = CODEC.opus;
  private pistes = new Map<string, Piste>(); private ouverture: Promise<boolean> | null = null; private canal: CanalVoix | null = null; private n = 0; private ts = 0; private tampon: Float32Array[] = []; private repos = 0; private parleA = 0; private emet = false; private averti = false;
  /** micro ouvert en continu à proximité, déclenché par la voix */ ouvert = false; volume = 1; volumeCb = 0.7; micro: Micro = 'repos';
  mesures = { envoyees: 0, octets: 0, recues: 0, codec: '', crete: 0, creteMicro: 0 };
  constructor(private envoyer: (canal: CanalVoix, codec: number, n: number, son: Uint8Array, fin: boolean) => void, private dire: (texte: string) => void, private change: () => void) {}

  private contexte() {
    if (this.c) { if (this.c.state === 'suspended') void this.c.resume(); return this.c; } const c = this.c = new AudioContext({ sampleRate: HZ, latencyHint: 'interactive' }), comp = c.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 6; comp.connect(c.destination); this.maitre = c.createGain(); this.maitre.connect(comp);
    const b = this.bruit = c.createBuffer(1, HZ * 2, HZ), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return c;
  }
  // -------------------------------------------------------------- micro
  /** Vrai si le micro est prêt. La question du navigateur n'est posée qu'ici, au premier usage. */
  private ouvrir(): Promise<boolean> {
    if (this.flux) return Promise.resolve(true); return this.ouverture ??= (async () => {
      const etat = (m: Micro) => { this.micro = m; this.change(); };
      if (!navigator.mediaDevices?.getUserMedia) { etat('refuse'); this.dire(isSecureContext ? 'Ce navigateur ne donne pas accès au micro' : 'Le micro demande une adresse sécurisée (https). Vous pouvez toujours écrire et écouter'); return false; }
      etat('attente');
      try {
        const c = this.contexte(), flux = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } }), u = URL.createObjectURL(new Blob([CAPTURE], { type: 'text/javascript' }));
        if (!this.noeud) { try { await c.audioWorklet.addModule(u); } finally { URL.revokeObjectURL(u); } this.noeud = new AudioWorkletNode(c, 'capture', { numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' }); this.noeud.port.onmessage = (e: MessageEvent<Float32Array>) => this.bloc(e.data); }
        await this.codeur(); this.flux = flux; this.src = c.createMediaStreamSource(flux); this.src.connect(this.noeud); flux.getAudioTracks()[0]?.addEventListener('ended', () => this.couper()); etat('ouvert'); return true;
      } catch (e) { etat('refuse'); const n = (e as Error).name; this.dire(n === 'NotAllowedError' ? 'Micro refusé. Autorisez-le dans la barre d’adresse du navigateur pour parler' : n === 'NotFoundError' ? 'Aucun micro trouvé' : 'Le micro n’a pas pu s’ouvrir'); return false; }
    })().finally(() => { this.ouverture = null; });
  }
  private async codeur() {
    if (this.enc?.state === 'configured') return; this.codec = CODEC.mulaw;
    if (typeof AudioEncoder !== 'undefined') {
      const base = { codec: 'opus', sampleRate: HZ, numberOfChannels: 1, bitrate: 24_000 }; for (const conf of [{ ...base, opus: { frameDuration: TRAME_MS * 1000, application: 'voip', signal: 'voice', usedtx: true } } as AudioEncoderConfig, base as AudioEncoderConfig]) {
        if (!(await AudioEncoder.isConfigSupported(conf).then((r) => r.supported, () => false))) continue; const enc = new AudioEncoder({ output: (p) => { const o = new Uint8Array(p.byteLength); p.copyTo(o); this.partir(o); }, error: () => { this.enc = null; this.codec = CODEC.mulaw; } }); try { enc.configure(conf); } catch { continue; } this.enc = enc; this.codec = CODEC.opus; break;
      }
    }
    this.mesures.codec = this.codec === CODEC.opus ? 'opus' : 'mulaw';
  }
  private partir(o: Uint8Array) { const canal = this.derniere; if (canal === null || !o.length) return; this.envoyer(canal, this.codec, this.n++, o, false); this.mesures.envoyees++; this.mesures.octets += o.length; }
  /** Canal des derniers sons confiés au codeur : il finit son travail après le relâchement. */
  private derniere: CanalVoix | null = null;
  private bloc(x: Float32Array) {
    let e = 0; for (let i = 0; i < x.length; i++) e = Math.max(e, Math.abs(x[i]!)); this.mesures.creteMicro = e; const t = performance.now(); if (this.canal !== null) this.repos = t;
    if (this.canal === null && this.ouvert && e > 0.045) this.parleA = t; const c = this.canal ?? (this.ouvert && t - this.parleA < SILENCE_MS && this.parleA ? VOIX.proche : null);
    if (c === null) { if (this.emet) this.terminer(); if (!this.ouvert && t - this.repos > REPOS_MS) this.couper(); return; } if (this.emet && c !== this.derniere) this.terminer(); if (!this.emet) { this.emet = true; this.derniere = c; this.change(); }
    if (this.codec === CODEC.opus && this.enc) { const d = new AudioData({ format: 'f32', sampleRate: HZ, numberOfFrames: x.length, numberOfChannels: 1, timestamp: this.ts, data: x as Float32Array<ArrayBuffer> }); this.ts += x.length / HZ * 1e6; this.enc.encode(d); d.close(); }
    else { this.tampon.push(x); if (this.tampon.length === TRAME_MS / 20) { const l = this.tampon.splice(0), o = new Uint8Array(l.length * 160); l.forEach((q, i) => o.set(reduire(q), i * 160)); this.partir(o); } }
  }
  private terminer() { this.emet = false; const c = this.derniere!, fin = () => { this.envoyer(c, this.codec, this.n++, new Uint8Array(0), true); if (!this.emet) this.derniere = null; }; this.tampon.length = 0; if (this.enc?.state === 'configured') void this.enc.flush().then(fin, fin); else fin(); this.change(); }
  private couper() { for (const t of this.flux?.getTracks() ?? []) t.stop(); this.src?.disconnect(); this.flux = null; this.src = null; if (this.micro === 'ouvert') { this.micro = 'repos'; this.change(); } }
  /** Appui ou relâchement de la touche de parole. */
  async parler(canal: CanalVoix | null) {
    this.canal = canal; if (canal === null) { this.change(); return; } this.repos = performance.now(); const deja = !!this.flux; if (!(await this.ouvrir())) { this.canal = null; this.change(); return; } if (canal === VOIX.cb && this.canal === canal) this.clic(0.25); if (!deja) this.repos = performance.now(); this.change();
  }
  async micOuvert(on: boolean) { this.ouvert = on; if (on && !(await this.ouvrir())) this.ouvert = false; if (!on) this.parleA = 0; this.change(); return this.ouvert; }
  get enParole(): CanalVoix | null { return this.canal !== null && this.flux ? this.canal : this.emet ? this.derniere : null; }

  // -------------------------------------------------------------- écoute
  recevoir(t: TrameVoix) {
    if (t.fin && !t.son.length) { this.fermer(t.de, true); return; } this.mesures.recues++; this.contexte(); let p = this.pistes.get(t.de); if (p && p.canal !== t.canal) { this.fermer(t.de, false); p = undefined; } if (!p) p = this.piste(t.de, t.canal, t.force); p.vu = performance.now(); this.regler(p, t.force);
    if (t.codec === CODEC.mulaw) { const f = new Float32Array(t.son.length); for (let i = 0; i < f.length; i++) f[i] = deMulaw(t.son[i]!); this.jouer(p, f, BAS); }
    else if (p.dec) { if (p.dec.state !== 'configured') return; try { p.dec.decode(new EncodedAudioChunk({ type: 'key', timestamp: p.t, data: t.son.slice() })); } catch { /* paquet abîmé : on attend le suivant */ } p.t += TRAME_MS * 1000; }
    else if (!this.averti) { this.averti = true; this.dire('Quelqu’un parle, mais ce navigateur ne sait pas lire les voix. Chrome, Edge ou un Firefox récent y arrivent'); } if (t.fin) this.fermer(t.de, true);
  }
  private piste(id: string, canal: CanalVoix, force: number): Piste {
    const c = this.c!, entree = c.createGain(), bas = c.createBiquadFilter(), sortie = c.createGain(); bas.type = 'lowpass'; bas.frequency.value = canal === VOIX.cb ? 2700 : 16_000; let pan: PannerNode | null = null, souffle: GainNode | null = null;
    if (canal === VOIX.cb) {
      const haut = c.createBiquadFilter(), sature = c.createWaveShaper(), cu = new Float32Array(257); haut.type = 'highpass'; haut.frequency.value = 420; for (let i = 0; i < 257; i++) cu[i] = Math.tanh((i / 128 - 1) * 2.4) * 0.72; sature.curve = cu; entree.connect(haut).connect(sature).connect(bas).connect(sortie).connect(this.maitre);
      souffle = c.createGain(); souffle.gain.value = 0; const s = c.createBufferSource(), fs = c.createBiquadFilter(); s.buffer = this.bruit; s.loop = true; fs.type = 'bandpass'; fs.frequency.value = 1900; fs.Q.value = 0.5; s.connect(fs).connect(souffle).connect(sortie); s.start(0, Math.random());
      (souffle as GainNode & { src?: AudioBufferSourceNode }).src = s; this.clic(0.35 * this.volumeCb);
    } else { pan = c.createPanner(); pan.panningModel = 'HRTF'; pan.distanceModel = 'linear'; pan.refDistance = 2; pan.maxDistance = 26; pan.rolloffFactor = 1; entree.connect(bas).connect(sortie).connect(pan).connect(this.maitre); }
    const p: Piste = { canal, dec: null, suite: 0, vu: performance.now(), t: 0, entree, bas, pan, souffle, force, sortie, crete: 0 };
    if (typeof AudioDecoder !== 'undefined') { p.dec = new AudioDecoder({ output: (d) => { const f = new Float32Array(d.numberOfFrames); d.copyTo(f, { planeIndex: 0, format: 'f32-planar' }); const hz = d.sampleRate; d.close(); this.jouer(p, f, hz); }, error: () => { p.dec = null; } }); p.dec.configure({ codec: 'opus', sampleRate: HZ, numberOfChannels: 1 }); }
    this.pistes.set(id, p); this.change(); return p;
  }
  private regler(p: Piste, force: number) {
    p.force = force; const t = this.c!.currentTime, v = p.canal === VOIX.cb ? this.volumeCb * this.volume : this.volume; p.sortie.gain.setTargetAtTime(v, t, 0.05); if (!p.souffle) return;
    // en limite de portée : le souffle monte et la voix décroche par instants
    p.souffle.gain.setTargetAtTime(0.02 + 0.26 * (1 - force) ** 1.6, t, 0.05); const trou = force < 0.45 && Math.random() < (0.45 - force) * 0.9; p.entree.gain.setTargetAtTime(trou ? 0.08 : 0.55 + 0.45 * force, t, trou ? 0.008 : 0.02);
  }
  private jouer(p: Piste, f: Float32Array, hz: number) {
    const c = this.c!, b = c.createBuffer(1, f.length, hz), s = c.createBufferSource(); let e = 0; for (let i = 0; i < f.length; i += 4) e = Math.max(e, Math.abs(f[i]!)); p.crete = e; this.mesures.crete = Math.max(this.mesures.crete, e); b.copyToChannel(f as Float32Array<ArrayBuffer>, 0); s.buffer = b; s.connect(p.entree);
    // retard : on repart avec un peu d'avance ; trop d'avance accumulée : on saute ce paquet
    if (p.suite < c.currentTime + 0.01) p.suite = c.currentTime + RETARD; else if (p.suite > c.currentTime + 0.6) return; s.start(p.suite); p.suite += b.duration;
  }
  private fermer(id: string, net: boolean) {
    const p = this.pistes.get(id); if (!p) return; this.pistes.delete(id); const c = this.c!, reste = Math.max(0, p.suite - c.currentTime); if (p.dec?.state === 'configured') void p.dec.flush().catch(() => {}).finally(() => { if (p.dec?.state !== 'closed') p.dec?.close(); });
    if (p.canal === VOIX.cb) { const t = c.currentTime + reste; if (net) this.clic(0.5 * this.volumeCb, t + 0.02); p.souffle!.gain.setTargetAtTime(0.16 * this.volumeCb, t, 0.004); p.souffle!.gain.setTargetAtTime(0, t + 0.13, 0.012); (p.souffle as GainNode & { src?: AudioBufferSourceNode }).src?.stop(t + 0.3); }
    setTimeout(() => { p.sortie.disconnect(); p.pan?.disconnect(); }, (reste + 0.6) * 1000); this.change();
  }
  /** Relais mécanique d'une CB : un claquement bref. */
  private clic(g: number, quand = 0) { const c = this.contexte(), t = Math.max(quand, c.currentTime), s = c.createBufferSource(), f = c.createBiquadFilter(), v = c.createGain(); s.buffer = this.bruit; f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 0.9; v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(0.001, t + 0.045); s.connect(f).connect(v).connect(this.maitre); s.start(t, Math.random()); s.stop(t + 0.06); }
  /** Canal occupé : deux notes sourdes. */
  occupe() { this.notes([[330, 0, 0.09], [262, 0.12, 0.14]], 'square', 0.05); }
  /** Message sur le téléphone : un bourdonnement court contre la poche, pas de sonnerie. */
  bourdonner() { navigator.vibrate?.([70, 60, 70]); this.notes([[152, 0, 0.16], [152, 0.24, 0.16]], 'sawtooth', 0.045); }
  private notes(l: [number, number, number][], type: OscillatorType, g: number) { if (!navigator.userActivation?.hasBeenActive) return; const c = this.contexte(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 620; f.connect(this.maitre); for (const [hz, q, d] of l) { const o = c.createOscillator(), v = c.createGain(), t = c.currentTime + 0.02 + q; o.type = type; o.frequency.value = hz; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + 0.012); v.gain.setValueAtTime(g, t + d - 0.02); v.gain.linearRampToValueAtTime(0, t + d); o.connect(v).connect(f); o.start(t); o.stop(t + d + 0.02); } }
  parleurs() { return [...this.pistes].map(([id, p]) => ({ id, canal: p.canal, force: p.force })); }
  get actif() { return this.pistes.size > 0; }
  /** À chaque image tant que quelqu'un parle : oreille, positions, parois. Le jeu a son axe z inversé par rapport au navigateur. */
  image(oeil: Vec3, avant: Vec3, de: (id: string) => Parleur) {
    if (!this.c || !this.pistes.size) return; const L = this.c.listener, t = this.c.currentTime, n = performance.now(); if (L.positionX) { L.positionX.value = oeil[0]; L.positionY.value = oeil[1]; L.positionZ.value = -oeil[2]; L.forwardX.value = avant[0]; L.forwardY.value = avant[1]; L.forwardZ.value = -avant[2]; } else { L.setPosition(oeil[0], oeil[1], -oeil[2]); L.setOrientation(avant[0], avant[1], -avant[2], 0, 1, 0); }
    for (const [id, p] of this.pistes) {
      if (n - p.vu > SILENCE_MS + 250) { this.fermer(id, true); continue; } if (!p.pan) continue; const q = de(id); if (q.p) { p.pan.positionX.value = q.p[0]; p.pan.positionY.value = q.p[1]; p.pan.positionZ.value = -q.p[2]; } p.bas.frequency.setTargetAtTime(q.etouffe ? 850 : 16_000, t, 0.08); p.entree.gain.setTargetAtTime(q.etouffe ? 0.6 : 1, t, 0.08);
    }
  }
  suspendre(on: boolean) { if (on) { void this.parler(null); } }
}
