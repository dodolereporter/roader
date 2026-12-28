/** File d'attente à priorités devant quelques Web Workers. */
import type { Req, Res } from './sol.ts';
import { debit } from '../debit.ts';
/** Octets d'une réponse : ce que son montage enverra à la carte graphique, à peu près. */
const poids = (v: unknown, n = 0): number => { if (ArrayBuffer.isView(v)) return v.byteLength; if (!v || typeof v !== 'object' || n > 2) return 0; let s = 0; for (const e of Object.values(v)) if (e && typeof e === 'object') s += poids(e, n + 1); return s; };
const PAR_IMAGE = 4.5e5;
type Job = { m: Omit<Req, 'id'>; id: number; prio: () => number; ok: (r: Res) => void; perdu?: (() => void) | undefined };
export class Pool {
  private free: Worker[] = []; private all: Worker[] = []; private jobs: Job[] = []; private run = new Map<number, Job>(); private n = 0; private dead = false;
  /** Par type de demande : nombre, temps dans le Worker et sur le fil principal (ms), pire envoi. */
  temps: Record<string, { n: number; calcul: number; envoi: number; pire: number }> = {};
  /** Réception différée : les résultats attendent `vider`, qui les traite dans la durée allouée. */
  differe = false; private recus: { f: () => void; o: number }[] = [];
  get attente() { return this.recus.length; }
  vider(ms: number) { /* un appel par image : le compte repart ici, jamais d'un autre système qui pourrait ne pas tourner */ debit.octets = 0; const t0 = performance.now(); while (this.recus.length && !this.dead) { if (debit.octets > 0 && debit.octets + this.recus[0]!.o > PAR_IMAGE * debit.k) return; const r = this.recus.shift()!; debit.octets += r.o; r.f(); if (performance.now() - t0 >= ms) return; } }
  constructor(size: number, faire: () => Worker = () => new Worker(new URL('./sol.worker.ts', import.meta.url), { type: 'module' }), private relire: (r: Res) => Res = (r) => r) { for (let i = 0; i < size; i++) { const w = faire();
    w.onmessage = (e: MessageEvent<Res>) => { const j = this.run.get(e.data.id); this.run.delete(e.data.id); this.free.push(w); this.pump(); if (!j) return; const f = () => { const t = performance.now(), q = this.temps[j.m.t] ??= { n: 0, calcul: 0, envoi: 0, pire: 0 }; j.ok(this.relire(e.data)); const d = performance.now() - t; q.n++; q.calcul += (e.data as { ms?: number }).ms ?? 0; q.envoi += d; q.pire = Math.max(q.pire, d); }; if (this.differe && j.m.t !== ('collisions' as string)) { const d = e.data as unknown as Record<string, unknown>; /* les coques passent par leur propre file */ this.recus.push({ f, o: poids(d['t'] === 'bati' ? d['geo'] : d) }); } else f(); };
    w.onerror = (e) => console.error('Calcul du relief interrompu :', e.message); this.free.push(w); this.all.push(w); } }
  /** De 0 (à pied, en voiture) à 1 (vol au-delà de 540 km/h) : le décor se contente alors de l'essentiel, le détail attend qu'on ralentisse. */
  allure = 0; private vu: [number, number, number] | null = null; private v: [number, number] = [0, 0]; private tic = 0; private oeil: [number, number] = [0, 0];
  /** Une fois par image : vitesse de l'œil, puis tri des demandes devenues inutiles. */
  suivre(x: number, z: number) {
    const t = performance.now(), p = this.vu; this.vu = [x, z, t]; if (p) { const dt = Math.max(1, t - p[2]) / 1000, a = (x - p[0]) / dt, b = (z - p[1]) / dt; const h = Math.hypot(a, b); if (h < 1500) { /* un saut isolé (reprise, dépanneuse, téléportation) n'est pas un vol : une image ne pèse jamais plus de 300 m/s */ const k = 1 - Math.exp(-dt * 3), r = Math.min(1, 300 / Math.max(1, h)); this.v[0] += (a * r - this.v[0]) * k; this.v[1] += (b * r - this.v[1]) * k; } }
    this.oeil = [x + this.v[0], z + this.v[1]]; this.allure = Math.min(1, Math.max(0, (Math.hypot(...this.v) - 55) / 95)); if (++this.tic % 12 === 0) this.jeter();
  }
  /** Distance au point où l'œil sera dans une seconde : on prépare ce qui arrive avant ce qui s'éloigne. */
  loin(x: number, z: number) { return Math.hypot(x - this.oeil[0], z - this.oeil[1]); }
  private jeter() { if (!this.jobs.some((j) => j.perdu && j.prio() === Infinity)) return; const out: Job[] = []; this.jobs = this.jobs.filter((j) => { if (!j.perdu || j.prio() !== Infinity) return true; out.push(j); return false; }); for (const j of out) j.perdu!(); }
  /** `prio` est réévaluée à chaque tirage : plus petit d'abord ; Infinity abandonne la demande et appelle `perdu`. */
  ask<T extends Req>(m: Omit<T, 'id'>, prio: () => number, ok: (r: Res) => void, perdu?: () => void) { this.jobs.push({ m: m as unknown as Omit<Req, 'id'>, id: ++this.n, prio, ok, perdu }); this.pump(); }
  get pending() { return this.jobs.length + this.run.size + this.recus.length; }
  /** Chaque Worker garde en mémoire les cantons qu'il a bâtis (50 à 250 ms pièce) : une demande va de préférence à celui qui connaît déjà l'endroit. */
  private connus = new Map<Worker, Set<number>>();
  private endroit(m: Omit<Req, 'id'>): number { const q = m as unknown as Record<string, number | string | boolean>, c = q['t'] === 'bati' ? (q['fin'] ? 256 : 1024) : q['t'] === 'rochers' ? 128 : q['t'] === 'arbres' ? 128 * (q['n'] as number) : q['t'] === 'collisions' ? 256 : (q['size'] as number | undefined) ?? 0; if (!c || c >= 2048) return -1; const i = (q['ix'] ?? q['cx'] ?? q['i']) as number, j = (q['iz'] ?? q['cz'] ?? q['j']) as number; return (Math.floor(((i + 0.5) * c) / 2048) + 8192) * 16384 + Math.floor(((j + 0.5) * c) / 2048) + 8192; }
  private pump() {
    while (!this.dead && this.free.length && this.jobs.length) {
      let b = 0, bp = Infinity; for (let i = 0; i < this.jobs.length; i++) { const p = this.jobs[i]!.prio(); if (p < bp) { bp = p; b = i; } }
      let k = this.free.length - 1; if (bp !== Infinity) { let lieu = this.endroit(this.jobs[b]!.m); if (lieu >= 0) { const c = this.free.findIndex((w) => this.connus.get(w)?.has(lieu)); if (c >= 0) k = c; else if (this.all.length > 1) { // aucun des Workers libres ne connaît : une demande presque aussi pressante, dans un endroit connu, passe avant
        const S = this.connus.get(this.free[k]!); if (S?.size) { let q = -1, qp = bp + 0.25; for (let i = 0; i < this.jobs.length; i++) { const e = this.endroit(this.jobs[i]!.m); if (e < 0 || !S.has(e)) continue; const p = this.jobs[i]!.prio(); if (p < qp) { qp = p; q = i; } } if (q >= 0) { b = q; bp = qp; lieu = this.endroit(this.jobs[b]!.m); } } }
        const w = this.free[k]!; let S = this.connus.get(w); if (!S) this.connus.set(w, S = new Set()); S.delete(lieu); S.add(lieu); if (S.size > 40) S.delete(S.values().next().value!); } }
      const j = this.jobs[b]!; this.jobs[b] = this.jobs[this.jobs.length - 1]!; this.jobs.pop(); if (bp === Infinity && j.perdu) { j.perdu(); continue; }
      this.run.set(j.id, j); this.free.splice(k, 1)[0]!.postMessage({ ...j.m, id: j.id });
    }
  }
  dispose() { this.dead = true; for (const w of this.all) w.terminate(); this.jobs = []; this.recus = []; this.run.clear(); }
}
