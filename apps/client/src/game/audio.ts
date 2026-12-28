/** Son entièrement synthétisé avec Web Audio. Rien ne démarre avant le premier geste. */
import type { Vec3 } from '@roader/content';
import { clamp, lerp } from './sync.ts';

export interface SoundState {
  volume: number; engine: number; /** moteur entendu : 0 coupé */ running: boolean; rpm: number; load: number; wear: number;
  speed: number; slip: number; surface: string; rain: number; inside: boolean; tunnel: boolean; water: number; night: number; walk: number; hitch: number;
  listener: { p: Vec3; f: Vec3 }; others: { id: string; p: Vec3; speed: number; wear: number }[]; /** réception de la radio : 1 nette, 0 perdue */ reception?: number;
}
type Osc = { o: OscillatorNode; g: GainNode };

export class Sound {
  private c: AudioContext | null = null; private master!: GainNode; private dry!: GainNode; private tun!: GainNode; private noise!: AudioBuffer;
  private eng: { a: Osc; b: Osc; sub: Osc; lp: BiquadFilterNode; g: GainNode; rasp: GainNode; lfo: GainNode } | null = null;
  private tire!: { f: BiquadFilterNode; g: GainNode }; private grit!: { f: BiquadFilterNode; g: GainNode }; private wind!: { f: BiquadFilterNode; g: GainNode }; private rain!: { f: BiquadFilterNode; g: GainNode }; private lake!: { f: BiquadFilterNode; g: GainNode };
  private horn: { g: GainNode; o: OscillatorNode[] } | null = null; private far = new Map<string, { pan: PannerNode; g: GainNode; o: OscillatorNode }>();
  private radio: { g: GainNode; next: number; i: number } | null = null; private step = 0; private squeak = 0; radioOn = false;

  /** À appeler dans un geste de l'utilisateur. */
  start() {
    if (this.c) { void this.c.resume(); return; }
    const c = this.c = new AudioContext({ latencyHint: 'interactive' }), comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.connect(c.destination);
    this.master = c.createGain(); this.master.gain.value = 0; this.master.connect(comp); this.dry = c.createGain(); this.dry.connect(this.master);
    const n = this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = n.getChannelData(0); let br = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; br = br * 0.86 + w * 0.14; d[i] = w * 0.45 + br * 1.4; }
    // tunnel : réverbération par réponse impulsionnelle calculée
    const ir = c.createBuffer(2, c.sampleRate * 1.9, c.sampleRate); for (let k = 0; k < 2; k++) { const q = ir.getChannelData(k); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.exp(-i / c.sampleRate * 3.1); }
    const cv = c.createConvolver(); cv.buffer = ir; this.tun = c.createGain(); this.tun.gain.value = 0; this.dry.connect(this.tun); this.tun.connect(cv); cv.connect(this.master);
    const bed = (type: BiquadFilterType, f: number, q: number) => { const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = n; s.loop = true; s.playbackRate.value = 0.9 + Math.random() * 0.2; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(this.dry); s.start(0, Math.random() * 2); return { f: fl, g }; };
    this.tire = bed('bandpass', 420, 0.6); this.grit = bed('highpass', 2400, 0.4); this.wind = bed('lowpass', 500, 0.4); this.rain = bed('highpass', 1200, 0.2); this.lake = bed('lowpass', 260, 0.3);
    const osc = (type: OscillatorType, to: AudioNode, g0: number): Osc => { const o = c.createOscillator(), g = c.createGain(); o.type = type; g.gain.value = g0; o.connect(g); g.connect(to); o.start(); return { o, g }; };
    const lp = c.createBiquadFilter(), g = c.createGain(); lp.type = 'lowpass'; lp.frequency.value = 300; lp.Q.value = 0.8; g.gain.value = 0;
    const sh = c.createWaveShaper(), cu = new Float32Array(512); for (let i = 0; i < 512; i++) { const x = i / 256 - 1; cu[i] = Math.tanh(x * 2.6); } sh.curve = cu;
    lp.connect(sh); sh.connect(g); g.connect(this.dry);
    // la raucité module l'amplitude à la demi-fréquence d'allumage, comme un cylindre qui tousse
    const am = c.createGain(); am.gain.value = 1; am.connect(lp); const lfo = c.createGain(); lfo.gain.value = 0; lfo.connect(am.gain);
    const a = osc('sawtooth', am, 0.42), b = osc('square', am, 0.16), sub = osc('triangle', am, 0.7), l = c.createOscillator(); l.type = 'sawtooth'; l.frequency.value = 12; l.connect(lfo); l.start();
    const rs = c.createBufferSource(), rf = c.createBiquadFilter(), rasp = c.createGain(); rs.buffer = n; rs.loop = true; rf.type = 'bandpass'; rf.frequency.value = 900; rf.Q.value = 0.7; rasp.gain.value = 0; rs.connect(rf); rf.connect(rasp); rasp.connect(am); rs.start();
    this.eng = { a, b, sub, lp, g, rasp, lfo }; (this.eng as { l?: OscillatorNode }).l = l;
  }
  get active() { return this.c?.state === 'running'; }
  suspend(on: boolean) { if (!this.c) return; if (on) void this.c.suspend(); else void this.c.resume(); }

  update(dt: number, s: SoundState) {
    const c = this.c; if (!c || !this.eng) return; const t = c.currentTime, set = (p: AudioParam, v: number, k = 0.06) => p.setTargetAtTime(v, t, k), e = this.eng, v = Math.abs(s.speed);
    set(this.master.gain, s.volume * 0.9, 0.1); set(this.tun.gain, s.tunnel ? 0.55 : 0, 0.25);
    const f = s.rpm / 60 * 2, w = s.wear, jit = 1 + (Math.random() - 0.5) * 0.03 * w; // quatre cylindres : deux allumages par tour
    set(e.a.o.frequency, f * jit, 0.03); set(e.b.o.frequency, f * 0.5 * jit, 0.03); set(e.sub.o.frequency, f * 0.5, 0.03); set((e as unknown as { l: OscillatorNode }).l.frequency, f * 0.25, 0.05);
    set(e.lfo.gain, 0.06 + w * 0.42 * (1 - s.load * 0.4)); set(e.rasp.gain, 0.05 + w * 0.32 + s.load * 0.1);
    set(e.lp.frequency, 160 + s.rpm * 0.11 + s.load * 620 + w * 260); set(e.g.gain, s.running ? s.engine * (0.1 + s.load * 0.12 + s.rpm / 40000) * (s.inside ? 1 : 0.75) : 0, 0.12);
    const loose = s.surface === 'gravier' ? 1 : s.surface === 'herbe' ? 0.6 : 0;
    set(this.tire.f.frequency, lerp(260, 760, clamp(v / 28, 0, 1)) * (loose ? 0.7 : 1)); set(this.tire.g.gain, clamp(v / 30, 0, 1) * 0.16 + clamp((s.slip - 0.92) * 0.35, 0, 0.12) * clamp(v / 4, 0, 1));
    set(this.grit.g.gain, loose * clamp(v / 12, 0, 1) * 0.1 + s.rain * clamp(v / 22, 0, 1) * 0.06);
    set(this.wind.f.frequency, 220 + v * 26); set(this.wind.g.gain, 0.018 + (v / 34) ** 2 * 0.3 * (s.inside ? 0.7 : 1), 0.2);
    set(this.rain.f.frequency, s.inside ? 240 : 1300, 0.12); this.rain.f.type = s.inside ? 'bandpass' : 'highpass'; set(this.rain.g.gain, s.tunnel ? 0 : s.rain * (s.inside ? 0.2 : 0.11), 0.2);
    set(this.lake.g.gain, s.water * (0.05 + 0.03 * Math.sin(t * 0.7)) * (s.inside ? 0.35 : 1), 0.4);
    // pas du marcheur
    if (s.walk > 0.4) { this.step += dt * s.walk * 0.62; if (this.step > 1) { this.step -= 1; this.hit(s.surface === 'dur' ? 900 : 380, 0.05, 0.05); } }
    // grincement des attelages quand l'articulation travaille
    this.squeak -= dt; if (s.hitch > 0.12 && v > 0.4 && this.squeak <= 0) { this.squeak = 0.7 + Math.random() * 1.8; this.tone(520 + Math.random() * 260, 0.22, 0.014 + w * 0.012, 'sawtooth', -140); }
    const L = c.listener, [px, py, pz] = s.listener.p, [fx, fy, fz] = s.listener.f;
    if (L.positionX) { set(L.positionX, px, 0.03); set(L.positionY, py, 0.03); set(L.positionZ, -pz, 0.03); set(L.forwardX, fx, 0.03); set(L.forwardY, fy, 0.03); set(L.forwardZ, -fz, 0.03); }
    else { L.setPosition(px, py, -pz); L.setOrientation(fx, fy, -fz, 0, 1, 0); }
    this.others(s.others, t); this.capte += ((s.reception ?? 1) - this.capte) * (1 - Math.exp(-dt * 3)); this.tune(t, s.inside);
  }
  /** Moteurs des quatre voisins les plus proches. */
  private others(list: SoundState['others'], t: number) {
    const c = this.c!, keep = new Set(list.map((o) => o.id));
    for (const [id, n] of this.far) if (!keep.has(id)) { n.g.gain.setTargetAtTime(0, t, 0.1); n.o.stop(t + 0.6); this.far.delete(id); setTimeout(() => n.pan.disconnect(), 900); }
    for (const o of list) {
      let n = this.far.get(o.id);
      if (!n) { const pan = c.createPanner(), g = c.createGain(), os = c.createOscillator(), lp = c.createBiquadFilter(); pan.panningModel = 'equalpower'; pan.refDistance = 5; pan.maxDistance = 220; pan.rolloffFactor = 1.3; os.type = 'sawtooth'; lp.type = 'lowpass'; lp.frequency.value = 420; g.gain.value = 0; os.connect(lp); lp.connect(g); g.connect(pan); pan.connect(this.dry); os.start(); this.far.set(o.id, n = { pan, g, o: os }); }
      n.pan.positionX.setTargetAtTime(o.p[0], t, 0.05); n.pan.positionY.setTargetAtTime(o.p[1], t, 0.05); n.pan.positionZ.setTargetAtTime(-o.p[2], t, 0.05);
      n.o.frequency.setTargetAtTime(28 + Math.abs(o.speed) * 4.2, t, 0.1); n.g.gain.setTargetAtTime(0.16 + Math.min(0.14, Math.abs(o.speed) * 0.01), t, 0.1);
    }
  }
  private out(p?: Vec3): AudioNode { if (!p) return this.dry; const n = this.c!.createPanner(); n.panningModel = 'equalpower'; n.refDistance = 4; n.rolloffFactor = 1.2; n.positionX.value = p[0]; n.positionY.value = p[1]; n.positionZ.value = -p[2]; n.connect(this.dry); setTimeout(() => n.disconnect(), 4000); return n; }
  private tone(f: number, dur: number, vol: number, type: OscillatorType = 'sine', slide = 0, at = 0, p?: Vec3) {
    const c = this.c; if (!c) return; const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.linearRampToValueAtTime(Math.max(20, f + slide), t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(this.out(p)); o.start(t); o.stop(t + dur + 0.02);
  }
  private hit(f: number, dur: number, vol: number, at = 0, p?: Vec3) {
    const c = this.c; if (!c) return; const t = c.currentTime + at, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 0.8;
    g.gain.setValueAtTime(vol * 3, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(b); b.connect(g); g.connect(this.out(p)); s.start(t, Math.random() * 2, dur + 0.05);
  }
  play(k: 'porte' | 'porte-fin' | 'lampe' | 'poser' | 'prendre' | 'attelage' | 'rideau' | 'choc' | 'chute' | 'page' | 'photo' | 'radio-ondes' | 'reussite' | 'refus' | 'outil' | 'moteur', p?: Vec3, force = 1) {
    if (!this.c) return;
    switch (k) {
      case 'porte': this.hit(1500, 0.05, 0.12, 0, p); this.tone(300, 0.35, 0.03, 'sawtooth', 120, 0.05, p); break;
      case 'porte-fin': this.hit(240, 0.16, 0.34, 0, p); this.hit(1800, 0.04, 0.1, 0.03, p); break;
      case 'lampe': this.hit(3400, 0.025, 0.16, 0, p); break;
      case 'poser': this.hit(420, 0.09, 0.2, 0, p); break;
      case 'prendre': this.hit(800, 0.07, 0.1, 0, p); break;
      case 'attelage': this.hit(1200, 0.07, 0.34, 0, p); this.tone(420, 0.3, 0.07, 'triangle', -60, 0.02, p); this.hit(700, 0.08, 0.24, 0.16, p); break;
      case 'rideau': this.hit(2600, 0.4, 0.07, 0, p); break;
      case 'choc': this.hit(180, 0.28, 0.3 * clamp(force, 0.2, 1), 0, p); this.tone(180, 0.35, 0.12 * clamp(force, 0.2, 1), 'triangle', -90, 0, p); break;
      case 'chute': this.tone(640, 0.5, 0.12, 'sine', -480, 0, p); this.hit(260, 0.2, 0.3, 0.45, p); break;
      case 'page': this.hit(3000, 0.18, 0.06); break;
      case 'photo': this.hit(4200, 0.03, 0.2); this.hit(2600, 0.05, 0.16, 0.09); break;
      case 'radio-ondes': for (let i = 0; i < 3; i++) this.tone(880, 0.16, 0.035, 'square', 0, i * 0.42); this.hit(2400, 1.5, 0.018); break;
      case 'reussite': [392, 494, 587, 784].forEach((f, i) => this.tone(f, 0.5, 0.06, 'triangle', 0, i * 0.11)); break;
      case 'refus': this.tone(210, 0.14, 0.05, 'triangle', -40); break;
      case 'outil': for (let i = 0; i < 4; i++) this.hit(2100, 0.05, 0.13, i * 0.13, p); break;
      case 'moteur': for (let i = 0; i < 6; i++) this.hit(300, 0.09, 0.16, i * 0.12); break;
    }
  }
  klaxon(on: boolean) {
    const c = this.c; if (!c) return; const t = c.currentTime;
    if (on && !this.horn) { const g = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1900; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.13, t + 0.02); f.connect(g); g.connect(this.dry); const o = [349, 440].map((q) => { const n = c.createOscillator(); n.type = 'sawtooth'; n.frequency.setValueAtTime(q * 0.94, t); n.frequency.linearRampToValueAtTime(q, t + 0.07); n.connect(f); n.start(); return n; }); this.horn = { g, o }; }
    if (!on && this.horn) { const h = this.horn; this.horn = null; h.g.gain.setTargetAtTime(0, Math.max(t, 0), 0.04); for (const o of h.o) o.stop(t + 0.35); }
  }
  /** Coup de klaxon venu d'un autre convoi. */
  klaxonAt(p: Vec3) { this.tone(349, 0.45, 0.4, 'sawtooth', 0, 0, p); this.tone(440, 0.45, 0.3, 'sawtooth', 0, 0, p); }
  /** Radio de bord : une petite valse de route jouée note à note, filtrée comme un vieux haut-parleur. */
  setRadio(on: boolean) { this.radioOn = on; if (!this.c) return; this.hit(2600, 0.25, 0.06); if (on && !this.radio) { const g = this.c.createGain(); g.gain.value = 0.5; const a = this.c.createBiquadFilter(), b = this.c.createBiquadFilter(); a.type = 'highpass'; a.frequency.value = 330; b.type = 'lowpass'; b.frequency.value = 2500; g.connect(a); a.connect(b); b.connect(this.dry); this.radio = { g, next: this.c.currentTime + 0.3, i: 0 }; } }
  private capte = 1; private friture = 0;
  private tune(t: number, inside: boolean) {
    const r = this.radio, c = this.c!; if (!r) return; const q = this.capte; r.g.gain.setTargetAtTime(this.radioOn ? (inside ? 0.5 : 0.16) * (0.08 + 0.92 * q) : 0, t, 0.1); if (this.radioOn && q < 0.85 && t > this.friture) { this.friture = t + 0.12 + Math.random() * (0.1 + q * 1.2); this.hit(1600 + Math.random() * 1400, 0.22, (inside ? 0.05 : 0.016) * (1 - q) * (0.5 + Math.random() * 0.5)); } if (!this.radioOn) { r.next = t + 0.1; return; }
    const chords = [[57, 60, 64, 67], [50, 57, 60, 65], [55, 59, 62, 65], [48, 55, 59, 64], [53, 57, 60, 64], [47, 53, 57, 62], [52, 56, 59, 62], [45, 52, 57, 60]], mel = [0, 3, 2, 1, 3, 2, 0, 2, 1, 3, 1, 2], beat = 0.31;
    while (r.next < t + 0.25) {
      const bar = Math.floor(r.i / 6) % 8, k = r.i % 6, ch = chords[bar]!, note = (m: number, d: number, v: number, type: OscillatorType) => { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = 440 * 2 ** ((m - 69) / 12); g.gain.setValueAtTime(0, r.next); g.gain.linearRampToValueAtTime(v, r.next + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, r.next + d); o.connect(g); g.connect(r.g); o.start(r.next); o.stop(r.next + d + 0.03); };
      if (k === 0) note(ch[0]! - 12, 1.3, 0.22, 'triangle'); if (k === 2 || k === 4) for (const m of ch.slice(1)) note(m, 0.32, 0.05, 'triangle');
      const h = (r.i * 7 + bar * 3) % 11; if (h > 2) note(ch[mel[(r.i + bar) % 12]!]! + 12, 0.55, 0.11, 'sine');
      r.next += beat; r.i++;
    }
  }
}
