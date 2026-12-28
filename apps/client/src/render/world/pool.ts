/** File d'attente à priorités devant quelques Web Workers. */
import type { Req, Res } from './sol.ts';
import { debit } from '../debit.ts';
/** Octets d'une réponse : ce que son montage enverra à la carte graphique, à peu près. */
const poids = (v: unknown, n = 0): number => { if (ArrayBuffer.isView(v)) return v.byteLength; if (!v || typeof v !== 'object' || n > 2) return 0; let s = 0; for (const e of Object.values(v)) if (e && typeof e === 'object') s += poids(e, n + 1); return s; };
const PAR_IMAGE = 4.5e5;
type Job = { m: Omit<Req, 'id'>; id: number; prio: () => number; ok: (r: Res) => void; perdu?: (() => void) | undefined; echec?: ((e: Error) => void) | undefined; /** déjà relancée une fois */ reprise?: boolean; /** réponse reçue, échec rendu ou demande abandonnée */ fait?: boolean };
/** Un calcul plus long que ça (ms) est relancé ailleurs, sans arrêter le premier : huit fois le pire relevé processeur ralenti ×6 (5,5 s). */
export const MUET = 45000;
export class Pool {
  private free: Worker[] = []; private all: Worker[] = []; private jobs: Job[] = []; private run = new Map<number, Job>(); private n = 0; private dead = false;
  /** Par type de demande : nombre, temps dans le Worker et sur le fil principal (ms), pire envoi. */
  temps: Record<string, { n: number; calcul: number; /** plus long calcul */ long: number; envoi: number; pire: number }> = {};
  /** Réception différée : les résultats attendent `vider`, qui les traite dans la durée allouée. */
  differe = false; private recus: { f: () => void; o: number }[] = [];
  get attente() { return this.recus.length; }
  vider(ms: number) { /* un appel par image : le compte repart ici, jamais d'un autre système qui pourrait ne pas tourner */ debit.octets = 0; const t0 = performance.now(); while (this.recus.length && !this.dead) { if (debit.octets > 0 && debit.octets + this.recus[0]!.o > PAR_IMAGE * debit.k) return; const r = this.recus.shift()!; debit.octets += r.o; r.f(); if (performance.now() - t0 >= ms) return; } }
  constructor(size: number, faire: () => Worker = () => new Worker(new URL('./sol.worker.ts', import.meta.url), { type: 'module' }), private relire: (r: Res) => Res = (r) => r, private muet = MUET) {
    this.neuf = () => { const w = faire(); w.onmessage = (e: MessageEvent<Res | { debut: number }>) => this.recu(w, e.data); w.onerror = (e) => this.panne(w, e.message || 'le Worker ne démarre pas'); w.onmessageerror = () => this.panne(w, 'réponse illisible'); return w; };
    for (let i = 0; i < size; i++) { const w = this.neuf(); this.free.push(w); this.all.push(w); } }
  private neuf: () => Worker;
  /** Ce que fait chaque Worker occupé ; `age` compte depuis le vrai début du calcul, page visible seulement. */
  private charge = new Map<Worker, { j: Job; age: number; parti: boolean }>();
  /** À remplacer avant de servir de nouveau. */ private casses = new Set<Worker>();
  /** Lents mais vivants, déjà remplacés dans leur équipe : leur réponse compte encore si elle arrive la première. */ private lents = new Set<Worker>();
  private horloge: ReturnType<typeof setInterval> | undefined; private vuA = 0;
  private recu(w: Worker, d: Res | { debut: number }) {
    const c = this.charge.get(w); if (this.dead || !c) return; if ('debut' in d) { if (c.j.id === d.debut) { c.age = 0; c.parti = true; } return; }
    this.rendre(w); const j = c.j; if (j.fait) { this.pump(); return; } this.clore(j); this.pump();
    const f = () => { const t = performance.now(), q = this.temps[j.m.t] ??= { n: 0, calcul: 0, long: 0, envoi: 0, pire: 0 }, ms = (d as { ms?: number }).ms ?? 0; j.ok(this.relire(d)); const v = performance.now() - t; q.n++; q.calcul += ms; q.long = Math.max(q.long, ms); q.envoi += v; q.pire = Math.max(q.pire, v); }; if (this.differe && j.m.t !== ('collisions' as string)) { const r = d as unknown as Record<string, unknown>; /* les coques passent par leur propre file */ this.recus.push({ f, o: poids(r['t'] === 'bati' ? r['geo'] : r) }); } else f();
  }
  /** Le Worker a fini : il reprend sa place, ou s'en va s'il était déjà remplacé. */
  private rendre(w: Worker) { this.charge.delete(w); if (this.lents.delete(w)) w.terminate(); else this.free.push(w); }
  /** Une seule issue par demande : les autres essais ne servent plus. */
  private clore(j: Job) { j.fait = true; this.run.delete(j.id); this.jobs = this.jobs.filter((q) => q !== j); for (const [w, c] of [...this.charge]) if (c.j === j && this.lents.has(w)) this.rendre(w); }
  /** Worker perdu, en erreur ou muet : sa demande repart une fois, puis échoue. Il n'est remplacé qu'à la demande suivante, sinon un code introuvable en créerait sans fin. */
  private panne(w: Worker, quoi: string) {
    if (this.dead) return; const c = this.charge.get(w); if (!c) { if (this.all.includes(w)) { this.casses.add(w); console.error('Calcul du décor interrompu :', quoi); } return; }
    if (!this.lents.has(w)) { w.terminate(); this.casses.add(w); } this.rendre(w); const j = c.j;
    if (!j.fait && !this.jobs.includes(j) && ![...this.charge.values()].some((q) => q.j === j)) { const e = new Error(`Calcul du décor en échec (${j.m.t}) : ${quoi}`); if (!j.reprise) { console.warn(e.message + ', nouvel essai'); this.relancer(j); } else { this.clore(j); console.error(e.message); j.echec?.(e); } }
    this.pump();
  }
  private relancer(j: Job) { j.reprise = true; this.run.delete(j.id); this.jobs.push(j); }
  private veiller() {
    const t = performance.now(), dt = t - this.vuA; this.vuA = t; if (!this.charge.size) { clearInterval(this.horloge); this.horloge = undefined; return; }
    // page cachée, ordinateur en veille, fil principal arrêté : ce temps-là ne dit rien du Worker
    if (dt > 5000 || typeof document !== 'undefined' && document.hidden) { for (const c of this.charge.values()) c.age = 0; return; }
    for (const [w, c] of [...this.charge]) { if (this.charge.get(w) !== c) continue; /* avant le début, il lit encore son code et l'atlas */ c.age += dt; if (c.age < this.muet * (c.parti ? 1 : 2)) continue;
      const quoi = `aucune réponse en ${Math.round(c.age / 1000)} s`; if (this.lents.has(w) || c.j.reprise) { this.panne(w, quoi); continue; }
      const v = this.neuf(); this.all[this.all.indexOf(w)] = v; this.connus.delete(w); this.free.push(v); this.lents.add(w); c.age = 0; console.warn(`Calcul du décor lent (${c.j.m.t}) : ${quoi}, second essai en parallèle`); this.relancer(c.j); this.pump(); }
  }
  /** De 0 (à pied, en voiture) à 1 (vol au-delà de 540 km/h) : le décor se contente alors de l'essentiel, le détail attend qu'on ralentisse. */
  allure = 0; private vu: [number, number, number] | null = null; private v: [number, number] = [0, 0]; private tic = 0; private oeil: [number, number] = [0, 0];
  /** Une fois par image : vitesse de l'œil, puis tri des demandes devenues inutiles. */
  suivre(x: number, z: number) {
    const t = performance.now(), p = this.vu; this.vu = [x, z, t]; if (p) { const dt = Math.max(1, t - p[2]) / 1000, a = (x - p[0]) / dt, b = (z - p[1]) / dt; const h = Math.hypot(a, b); if (h < 1500) { /* un saut isolé (reprise, dépanneuse, téléportation) n'est pas un vol : une image ne pèse jamais plus de 300 m/s */ const k = 1 - Math.exp(-dt * 3), r = Math.min(1, 300 / Math.max(1, h)); this.v[0] += (a * r - this.v[0]) * k; this.v[1] += (b * r - this.v[1]) * k; } }
    this.oeil = [x + this.v[0], z + this.v[1]]; this.allure = Math.min(1, Math.max(0, (Math.hypot(...this.v) - 55) / 95)); if (++this.tic % 12 === 0) this.jeter();
  }
  /** Distance au point où l'œil sera dans une seconde : on prépare ce qui arrive avant ce qui s'éloigne. */
  loin(x: number, z: number) { return Math.hypot(x - this.oeil[0], z - this.oeil[1]); }
  private jeter() { if (!this.jobs.some((j) => j.perdu && j.prio() === Infinity)) return; const out: Job[] = []; this.jobs = this.jobs.filter((j) => { if (!j.perdu || j.prio() !== Infinity) return true; out.push(j); return false; }); for (const j of out) { this.clore(j); j.perdu!(); } }
  /** `prio` est réévaluée à chaque tirage : plus petit d'abord ; Infinity abandonne la demande et appelle `perdu`. */
  ask<T extends Req>(m: Omit<T, 'id'>, prio: () => number, ok: (r: Res) => void, perdu?: () => void, /** après deux essais manqués */ echec?: (e: Error) => void) { this.jobs.push({ m: m as unknown as Omit<Req, 'id'>, id: ++this.n, prio, ok, perdu, echec }); this.pump(); }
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
      const j = this.jobs[b]!; this.jobs[b] = this.jobs[this.jobs.length - 1]!; this.jobs.pop(); if (bp === Infinity && j.perdu) { this.clore(j); j.perdu(); continue; }
      let w = this.free.splice(k, 1)[0]!; if (this.casses.delete(w)) { w.terminate(); this.connus.delete(w); const v = this.neuf(); this.all[this.all.indexOf(w)] = v; w = v; }
      this.run.set(j.id, j); this.charge.set(w, { j, age: 0, parti: false }); if (!this.horloge) { this.vuA = performance.now(); this.horloge = setInterval(() => this.veiller(), 1000); } w.postMessage({ ...j.m, id: j.id });
    }
  }
  dispose() { this.dead = true; clearInterval(this.horloge); for (const w of [...this.all, ...this.lents]) w.terminate(); this.charge.clear(); this.lents.clear(); this.jobs = []; this.recus = []; this.run.clear(); }
}
