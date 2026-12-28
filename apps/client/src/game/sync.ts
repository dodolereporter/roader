/** Synchronisation : horloge, historique numéroté des commandes, correction douce et interpolation. Aucun accès au navigateur : testé avec Vitest. */
import type { Pose, Quat, Vec3 } from '@roader/content';
import type { Cmd } from '@roader/protocol';

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const wrapAngle = (a: number) => { a = (a + Math.PI) % (2 * Math.PI); return (a < 0 ? a + 2 * Math.PI : a) - Math.PI; };
export const lerpAngle = (a: number, b: number, t: number) => wrapAngle(a + wrapAngle(b - a) * t);
export const lerp3 = (a: Vec3, b: Vec3, t: number): Vec3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** Interpolation sphérique, par le chemin le plus court. */
export function slerp(a: Quat, b: Quat, t: number): Quat {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; const s = d < 0 ? -1 : 1; d = Math.abs(d);
  let u = 1 - t, v = t;
  if (d < 0.9995) { const o = Math.acos(d), n = Math.sin(o); u = Math.sin(u * o) / n; v = Math.sin(v * o) / n; }
  v *= s;
  const q: Quat = [a[0] * u + b[0] * v, a[1] * u + b[1] * v, a[2] * u + b[2] * v, a[3] * u + b[3] * v], l = Math.hypot(...q) || 1;
  return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
}
export const mulQ = (a: Quat, b: Quat): Quat => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const invQ = (q: Quat): Quat => [-q[0], -q[1], -q[2], q[3]];
export const angleQ = (a: Quat, b: Quat) => 2 * Math.acos(Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3])));

/** Horloge serveur estimée. Le paquet le moins retardé d'une fenêtre glissante fait foi ; l'écart se rattrape sans saut. */
export class ServerClock {
  private win: { off: number; at: number }[] = []; private off = 0; private set = false; jitter = 0; rtt = 0;
  sample(serverT: number, localT: number) {
    const off = serverT - localT; this.win.push({ off, at: localT }); while (this.win.length > 2 && localT - this.win[0]!.at > 4000) this.win.shift();
    let best = -Infinity; for (const w of this.win) best = Math.max(best, w.off);
    this.jitter = lerp(this.jitter, best - off, 0.05);
    const d = best - this.off; if (!this.set || Math.abs(d) > 500) { this.off = best; this.set = true; } else this.off += clamp(d, -2, 2);
  }
  /** Horloge des paquets reçus : en retard d'un demi aller-retour sur le serveur. */
  received(localT: number) { return localT + this.off; }
  now(localT: number) { return localT + this.off + this.rtt / 2; }
  /** Retard d'affichage des autres joueurs, élargi quand le réseau est irrégulier. */
  delay() { return clamp(75 + this.jitter * 2, 85, 260); }
  reset() { this.win = []; this.set = false; this.jitter = 0; }
}

/**
 * Allure des pas du client. Un serveur en retard joue moins de pas que nous : sa file s'allonge, il finirait par jeter des
 * commandes et tirer le convoi en arrière. On ralentit donc un peu, juste assez pour qu'elle se vide. La plus courte file
 * d'un tiers de seconde compte : un paquet groupé ne ralentit personne.
 */
export class Allure {
  private f: number[] = []; v = 1;
  recevoir(file: number | undefined) { if (file === undefined) { this.f = []; return; } this.f.push(file); if (this.f.length > 7) this.f.shift(); }
  pas(dt: number) { const trop = this.f.length < 7 ? 0 : Math.min(...this.f) - 3; this.v = lerp(this.v, 1 - clamp(trop * 0.025, 0, 0.5), 1 - Math.exp(-dt / 0.2)); if (this.v > 0.999) this.v = 1; return dt * this.v; }
}

/** Commandes numérotées en attente d'accusé de réception. */
export class History<S> {
  seq = 0; private q: { s: number; c: Cmd; state: S }[] = [];
  constructor(private max = 240) {}
  push(c: Cmd, state: S) { this.seq++; this.q.push({ s: this.seq, c, state }); if (this.q.length > this.max) this.q.shift(); return this.seq; }
  setLast(state: S) { const l = this.q[this.q.length - 1]; if (l) l.state = state; }
  /** État prédit au pas accusé ; tout ce qui précède est oublié. */
  ack(s: number): S | null { let hit: S | null = null; while (this.q.length && this.q[0]!.s <= s) { const e = this.q.shift()!; if (e.s === s) hit = e.state; } return hit; }
  pending() { return this.q; }
  /** Applique une correction aux états déjà prédits, pour ne pas la compter deux fois. */
  map(f: (s: S) => S) { for (const e of this.q) e.state = f(e.state); }
  /** Un nouvel accusé peut dépasser notre compteur après une reconnexion. */
  resume(s: number) { this.q = []; this.seq = Math.max(this.seq, s); }
  get length() { return this.q.length; }
}

export interface Body { p: Vec3; q: Quat; v: Vec3; w: Vec3 }
export type Convoy = Map<string, Body>;
export interface Fix { dp: Vec3; dq: Quat; dv: Vec3; dw: Vec3 }
export type Verdict = { kind: 'ok' } | { kind: 'recaler' } | { kind: 'doux'; fixes: Map<string, Fix> };
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const I: Quat = [0, 0, 0, 1];
/**
 * Compare le convoi prédit et le convoi autoritaire au même pas. Tous les modules reçoivent la même fraction de leur
 * écart : les attelages restent joints. Un écart trop grand demande un recalage complet du convoi, jamais d'un seul module.
 */
export function compareConvoy(pred: Convoy, auth: Convoy, gain = 0.16): Verdict {
  let worst = 0, turn = 0, vel = 0; const raw = new Map<string, Fix>();
  for (const [id, a] of auth) {
    const p = pred.get(id); if (!p) return { kind: 'recaler' };
    const dp = sub(a.p, p.p), dv = sub(a.v, p.v), dw = sub(a.w, p.w);
    worst = Math.max(worst, Math.hypot(...dp)); turn = Math.max(turn, angleQ(a.q, p.q)); vel = Math.max(vel, Math.hypot(...dv));
    raw.set(id, { dp, dq: mulQ(a.q, invQ(p.q)), dv, dw });
  }
  if (worst > 2.5 || turn > 0.5) return { kind: 'recaler' };
  if (worst < 0.004 && turn < 0.002 && vel < 0.02) return { kind: 'ok' };
  // l'erreur visible se rattrape plus vite quand elle grandit
  const k = clamp(gain + worst * 0.12, gain, 0.45), s = (v: Vec3): Vec3 => [v[0] * k, v[1] * k, v[2] * k], fixes = new Map<string, Fix>();
  // hauteur, roulis et tangage : la route et les ressorts les remettent seuls. Les corriger avec un aller-retour de retard entretenait le rebond, jusqu'à décoller les roues
  const nul = (b: Body) => Math.hypot(...b.v) + Math.hypot(...b.w) < 0.02; // endormi, rien ne le remet en place : on corrige tout
  for (const [id, f] of raw) { const n = Math.hypot(f.dq[1], f.dq[3]); if (nul(auth.get(id)!) && nul(pred.get(id)!) || Math.abs(f.dp[1]) > 0.2 || Math.abs(f.dq[0]) + Math.abs(f.dq[2]) > 0.08) continue; f.dp = [f.dp[0], 0, f.dp[2]]; f.dv = [f.dv[0], 0, f.dv[2]]; f.dw = [0, f.dw[1], 0]; f.dq = [0, f.dq[1] / n, 0, f.dq[3] / n]; }
  for (const [id, f] of raw) fixes.set(id, { dp: s(f.dp), dq: slerp(I, f.dq, k), dv: s(f.dv), dw: s(f.dw) });
  return { kind: 'doux', fixes };
}
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const applyFix = (b: Body, f: Fix): Body => ({ p: add(b.p, f.dp), q: mulQ(f.dq, b.q), v: add(b.v, f.dv), w: add(b.w, f.dw) });
export const fixConvoy = (c: Convoy, fixes: Map<string, Fix>): Convoy => new Map([...c].map(([id, b]) => { const f = fixes.get(id); return [id, f ? applyFix(b, f) : b]; }));

/** Suite d'états datés, relue avec un léger retard. */
export class Track<T> {
  private q: { t: number; v: T }[] = [];
  constructor(private mix: (a: T, b: T, k: number) => T, private apart: (a: T, b: T) => boolean = () => false) {}
  push(t: number, v: T) { const l = this.q[this.q.length - 1]; if (l && t <= l.t) return; this.q.push({ t, v }); if (this.q.length > 40) this.q.shift(); }
  /** Au-delà du dernier état, on prolonge au plus de 120 ms, puis on attend. Une téléportation ne s'interpole pas. */
  at(t: number): T | null {
    const q = this.q; if (!q.length) return null; if (q.length === 1 || t <= q[0]!.t) return q[0]!.v;
    for (let i = q.length - 1; i > 0; i--) { const a = q[i - 1]!, b = q[i]!; if (t < a.t) continue;
      if (this.apart(a.v, b.v)) return t >= b.t ? b.v : a.v;
      return this.mix(a.v, b.v, Math.min((t - a.t) / (b.t - a.t), 1 + 120 / Math.max(120, b.t - a.t))); }
    return q[0]!.v;
  }
  last() { return this.q[this.q.length - 1] ?? null; }
  clear() { this.q = []; }
}
export interface ModSample { pose: Pose; v: Vec3; w: Vec3; steer: number; brake: number }
/** Un échantillon enregistré dans le repère d'un bac (`deck` : son identifiant, vide à terre) y reste : les convois embarqués suivent le bac sans décalage. */
export type OnDeck<T> = T & { deck: string };
export const mixMod = (a: OnDeck<ModSample>, b: OnDeck<ModSample>, k: number): OnDeck<ModSample> => ({
  deck: b.deck, pose: { p: lerp3(a.pose.p, b.pose.p, k), q: slerp(a.pose.q, b.pose.q, Math.min(k, 1)) }, v: lerp3(a.v, b.v, Math.min(k, 1)), w: lerp3(a.w, b.w, Math.min(k, 1)), steer: lerp(a.steer, b.steer, Math.min(k, 1)), brake: b.brake });
export const farMod = (a: OnDeck<ModSample>, b: OnDeck<ModSample>) => a.deck !== b.deck || Math.hypot(...sub(a.pose.p, b.pose.p)) > 12;
export interface PlaySample { p: Vec3; yaw: number; pitch: number; module: string; seat: number; flags: number }
export const mixPlay = (a: OnDeck<PlaySample>, b: OnDeck<PlaySample>, k: number): OnDeck<PlaySample> => ({ ...b, p: lerp3(a.p, b.p, k), yaw: lerpAngle(a.yaw, b.yaw, Math.min(k, 1)), pitch: lerp(a.pitch, b.pitch, Math.min(k, 1)) });
export const farPlay = (a: OnDeck<PlaySample>, b: OnDeck<PlaySample>) => a.deck !== b.deck || a.module !== b.module || a.seat !== b.seat || Math.hypot(...sub(a.p, b.p)) > 8;

/** Écart visuel résorbé en douceur après un recalage de la simulation. */
export class Smooth {
  d: Vec3 = [0, 0, 0];
  shift(from: Vec3, to: Vec3) { this.d = add(this.d, sub(from, to)); if (Math.hypot(...this.d) > 4) this.d = [0, 0, 0]; }
  step(dt: number, rate = 9): Vec3 { const k = Math.exp(-dt * rate); this.d = [this.d[0] * k, this.d[1] * k, this.d[2] * k]; return this.d; }
}
