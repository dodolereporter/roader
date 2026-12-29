/** Entrées : clavier par codes physiques, souris capturée, manette et tactile, fondus en un seul état à chaque pas. */
import { settings, ui } from '../ui/store.ts';
import { aiderRecul, butee, cadenceAidee, cadenceVolant, doser, gazRecul, RETOUR } from './aide-conduite.ts';
import { clamp } from './sync.ts';

export type Key = 'agir' | 'secondaire' | 'klaxon' | 'klaxon-fin' | 'main' | 'menu' | 'carte' | 'carnet' | 'garage' | 'radio' | 'photo' | 'geste' | 'geste-fin' | 'vol' | 'aligner' | 'sac' | 'cb' | 'cb-fin';
export interface Touch { steer: number; throttle: number; brake: number; hand: boolean; fwd: number; side: number; run: boolean; jump: boolean; crouch: boolean }
export interface Axes { throttle: number; brake: number; steer: number; fwd: number; side: number; run: boolean; jump: boolean; crouch: boolean }
const NONE: Touch = { steer: 0, throttle: 0, brake: 0, hand: false, fwd: 0, side: 0, run: false, jump: false, crouch: false };
const PRESS: Partial<Record<string, Key>> = { agir: 'agir', secondaire: 'secondaire', klaxon: 'klaxon', main: 'main', menu: 'menu', carte: 'carte', carnet: 'carnet', garage: 'garage', radio: 'radio', geste: 'geste', aligner: 'aligner', sac: 'sac' };
const dead = (v: number) => Math.abs(v) < 0.14 ? 0 : (v - Math.sign(v) * 0.14) / 0.86;

export class Input {
  private down = new Set<string>(); private pad: boolean[] = []; private wheel = 0; private lookX = 0; private lookY = 0;
  touch: Touch = { ...NONE }; touchHand: boolean | null = null; zoom = false; steer = 0; private padAx = { sx: 0, sy: 0, gas: 0, rev: 0, run: false };
  /** Vrai tant qu'un panneau est ouvert : le jeu n'écoute plus que la touche de fermeture. */
  blocked = false; used = false;
  /** Roue ouverte : la souris, la molette et le manche droit la servent ; marcher et parler continuent. */
  detour: { glisse(dx: number, dy: number): void; tourner(d: number): void; manche(x: number, y: number): void } | null = null;
  constructor(private canvas: HTMLCanvasElement, private press: (k: Key) => void, private first: () => void) {
    const go = () => { if (!this.used) { this.used = true; this.first(); } };
    for (const t of ['keydown', 'pointerdown', 'wheel'] as const) window.addEventListener(t, (e) => { if (e.isTrusted && this.manette) this.sert(null); /* les menus à la manette simulent des touches : elles ne comptent pas */ }, { passive: true });
    window.addEventListener('keydown', (e) => {
      const el = e.target as HTMLElement; if (el?.closest?.('input,textarea,select,[contenteditable]')) return;
      go(); if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (!this.blocked && e.code !== 'Escape' && !e.repeat && matchMedia('(pointer: fine)').matches) this.lock();
      if (e.code === 'Space' || e.code.startsWith('Arrow') || e.code === 'Tab') { if (!this.blocked) e.preventDefault(); }
      if (e.repeat) return; this.down.add(e.code);
      for (const [name, code] of Object.entries(settings.keys)) if (code === e.code) { const k = PRESS[name]; if (k && (!this.blocked || k === 'menu' || k === 'carte' || k === 'carnet' || k === 'sac')) this.press(k); }
      if (!this.blocked) { if (e.code === 'KeyP') this.press('photo'); if (e.code === 'KeyL') this.press('vol'); }
    });
    window.addEventListener('keyup', (e) => { this.down.delete(e.code); if (e.code === settings.keys.klaxon) this.press('klaxon-fin'); if (e.code === settings.keys.geste) this.press('geste-fin'); });
    window.addEventListener('blur', () => this.release());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.release(); });
    canvas.addEventListener('pointerdown', (e) => {
      go(); if (e.pointerType !== 'mouse' || this.blocked) return;
      if (document.pointerLockElement !== canvas) { const libre = this.libre; this.lock(); if (!libre) return; }
      if (this.detour) { if (e.button === 0) this.press('geste-fin'); return; } if (e.button === 0) this.press('agir'); if (e.button === 2) this.zoom = true;
    });
    window.addEventListener('pointerup', (e) => { if (e.button === 2) this.zoom = false; });
    window.addEventListener('pointerdown', go);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('mousemove', (e) => { this.souris = [e.clientX / innerWidth, e.clientY / innerHeight]; if ((document.pointerLockElement === canvas || this.libre) && !this.blocked) { if (this.detour) this.detour.glisse(e.movementX, e.movementY); else this.look(e.movementX, e.movementY); } });
    document.addEventListener('mouseleave', () => { this.souris = [0.5, 0.5]; });
    // Échap libère la souris sans prévenir le jeu : on ouvre alors le menu, pour ne jamais laisser une souris libre en pleine partie
    document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement === canvas) { this.libre = false; this.rendu = false; } else if (!this.blocked && !this.rendu && document.hasFocus()) this.press('menu'); });
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (this.detour) this.detour.tourner(e.deltaY); else if (!this.blocked) this.wheel += Math.sign(e.deltaY || e.deltaX) * 3; /* avec Maj, certains navigateurs défilent en travers */ }, { passive: false });
  }
  /** Capture refusée par le navigateur : la souris tourne quand même la tête, curseur caché, et continue de tourner aux bords. */
  private libre = false; private souris: [number, number] = [0.5, 0.5]; private rendu = false;
  lock() {
    if (document.pointerLockElement === this.canvas) return; const refus = () => { if (this.blocked || document.pointerLockElement) return; this.libre = true; this.canvas.style.cursor = 'none'; };
    try { const p = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined; if (p?.catch) p.catch(refus); else setTimeout(refus, 400); } catch { refus(); }
  }
  unlock() { this.libre = false; this.canvas.style.cursor = ''; if (document.pointerLockElement) { this.rendu = true; document.exitPointerLock(); } }
  release() { this.detour = null; this.down.clear(); this.touch = { ...NONE }; this.zoom = false; this.press('klaxon-fin'); }
  look(dx: number, dy: number) { const k = 0.0021 * settings.sens * (this.zoom ? 0.45 : 1); this.lookX += dx * k; this.lookY += dy * k * (settings.invertY ? -1 : 1); }
  rotate(d: number) { this.wheel += d; }
  takeLook(): [number, number] { const r: [number, number] = [this.lookX, this.lookY]; this.lookX = this.lookY = 0; return r; }
  /** Pas fin : touche de course, ou gâchette gauche de la manette. */
  get fin() { return this.is('courir') || this.down.has('ShiftRight') || this.padAx.rev > 0.4; }
  takeWheel() { const w = this.wheel; this.wheel = 0; return w; }
  private is(name: string) { const c = settings.keys[name]; return !!c && this.down.has(c); }

  /** assis dans un véhicule qui porte une CB : posé par le jeu */ poste = false; private emet = false;
  private croix = false; /** la manette est ce qui sert en ce moment : les aides montrent alors ses boutons */ get manette() { return ui.get().manette !== null; }
  private sert(m: string | null) { if (ui.get().manette !== m) ui.set({ manette: m }); }
  /** Lit la manette une fois par image. */
  poll(dt: number) {
    if (this.libre && !this.blocked && !this.detour) { const [x, y] = this.souris, b = (v: number) => v < 0.04 ? -1 : v > 0.96 ? 1 : 0; this.look(b(x) * 900 * dt, b(y) * 500 * dt); }
    const g = navigator.getGamepads?.().find((p) => p && p.connected && p.mapping === 'standard'); if (!g) { if (this.emet) { this.emet = false; this.press('cb-fin'); } this.sert(null); this.padAx = { sx: 0, sy: 0, gas: 0, rev: 0, run: false }; this.pad = []; return; }
    const b = g.buttons.map((q) => q.pressed), hit = (i: number) => b[i] && !this.pad[i], up = (i: number) => !b[i] && this.pad[i];
    if (b.some(Boolean) || g.axes.some((v) => Math.abs(v) > 0.5)) this.sert(g.id);
    this.padAx = { sx: dead(g.axes[0] ?? 0), sy: dead(g.axes[1] ?? 0), gas: g.buttons[7]?.value ?? 0, rev: g.buttons[6]?.value ?? 0, run: !!b[10] };
    const cb = settings.boutonCb; if (this.emet && (!b[cb] || this.blocked || !this.poste)) { this.emet = false; this.press('cb-fin'); }
    if (!this.blocked && !this.detour && this.poste && hit(cb)) { this.emet = true; this.press('cb'); }
    if (!this.blocked) {
      const k = 1150 * dt; if (hit(14)) { this.press('geste'); this.croix = true; } if (up(14)) { this.press('geste-fin'); this.croix = false; }
      if (this.detour) { if (this.croix) this.detour.manche(g.axes[2] ?? 0, g.axes[3] ?? 0); if (hit(4)) this.detour.tourner(-1); if (hit(5)) this.detour.tourner(1); this.pad = b; return; }
      this.look(dead(g.axes[2] ?? 0) * k, dead(g.axes[3] ?? 0) * k * 0.7);
      if (hit(0)) this.press('agir'); if (hit(2)) this.press('secondaire'); if (hit(3)) this.press('klaxon'); if (up(3)) this.press('klaxon-fin'); if (hit(12)) this.press('radio');
      if (b[4]) this.wheel -= dt * 30; if (b[5]) this.wheel += dt * 30; if (hit(1)) this.press('main'); if (hit(15) && !this.poste) this.press('aligner');
    }
    if (hit(8)) this.press('carte'); if (hit(9)) this.press('menu'); if (b.some(Boolean) && !this.used) { this.used = true; this.first(); }
    this.pad = b;
  }
  /** sens de la commande et temps depuis lequel elle est tenue */ private sens = 0; private tenu = 0;
  /** État à appliquer au pas courant. La direction au clavier monte et revient progressivement. */
  step(dt: number, speed: number, /** angle de la première remorque attelée, au volant seulement */ pli: number | null = null): Axes {
    if (this.blocked) { this.steer *= Math.exp(-dt * 6); return { throttle: 0, brake: 0, steer: this.steer, fwd: 0, side: 0, run: false, jump: false, crouch: false }; }
    const t = this.touch, p = this.padAx, up = this.is('avant') || this.down.has('ArrowUp'), dn = this.is('arriere') || this.down.has('ArrowDown'), lf = this.is('gauche') || this.down.has('ArrowLeft'), rt = this.is('droite') || this.down.has('ArrowRight');
    const kx = (rt ? 1 : 0) - (lf ? 1 : 0), ky = (up ? 1 : 0) - (dn ? 1 : 0), an = t.steer || p.sx;
    if (settings.assist) { // clavier, doigt et manette : un petit geste corrige, un geste tenu braque
      const veut = kx || doser(an, speed), sens = kx || (Math.abs(veut - this.steer) > 0.03 ? Math.sign(veut - this.steer) : 0); this.tenu = sens && sens === this.sens ? this.tenu + dt : 0; this.sens = sens; const but = kx ? kx * butee(speed, this.tenu) : veut, d = but - this.steer;
      const r = (but && Math.sign(but) === Math.sign(this.steer || but) && Math.abs(but) > Math.abs(this.steer) ? cadenceAidee(speed, this.tenu, !kx) : RETOUR) * dt; this.steer += clamp(d, -r, r);
    } else if (an && !kx) this.steer += clamp(an - this.steer, -7 * dt, 7 * dt);
    else { const back = kx === 0 || Math.sign(kx) !== Math.sign(this.steer), rate = (back ? 3.6 : cadenceVolant(speed)) * dt; this.steer += clamp(kx - this.steer, -rate, rate); }
    const gaz = clamp(ky + t.throttle + p.gas - p.rev, -1, 1), volant = clamp(this.steer, -1, 1); // au doigt ou à la manette, le geste dose déjà : pas d'aide
    const aide = settings.assist && !an && !t.throttle && !p.rev, r = aide ? gazRecul(gaz, speed, pli) : { throttle: gaz, brake: 0 };
    return {
      steer: aide ? aiderRecul(volant, kx !== 0, speed, gaz, pli) : volant, throttle: r.throttle, brake: clamp((this.is('frein') ? 1 : 0) + t.brake + r.brake, 0, 1),
      fwd: clamp(ky + t.fwd - p.sy, -1, 1), side: clamp(kx + t.side + p.sx, -1, 1),
      run: this.is('courir') || t.run || p.run, jump: this.is('frein') || t.jump || !!this.pad[11], crouch: this.is('accroupi') || t.crouch || !!this.pad[13],
    };
  }
}
