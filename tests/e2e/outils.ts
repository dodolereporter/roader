/** Un joueur piloté comme un vrai : clavier et souris uniquement. L'état du jeu (`?essai`) n'est que lu, pour savoir où l'on en est. */
import type { BrowserContext, CDPSession, Page } from '@playwright/test';
import type { ItemEnt, ModuleEnt, Pose, Vec3 } from '@roader/content';
import type { SelfState } from '@roader/protocol';

export interface Etat {
  you: string; self: SelfState; eye: Vec3; yaw: number; pitch: number; speed: number; mode: string; hints: { key: string; label: string }[]; convoy: string[]; fps: number; quality: string;
  held: string | null; pick: { t: string } & Record<string, unknown> | null; poses: Record<string, Pose>; walk: { aboard: string | null; p: Vec3 } | null; modules: ModuleEnt[]; items: ItemEnt[]; joueurs: { id: string; name: string; online: boolean; pos: Vec3 | null }[]; invite: string; status: string; panel: string | null; resets: number; draws: unknown;
}
const attendre = (ms: number) => new Promise((r) => setTimeout(r, ms));
const plier = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const lacet = (q: Pose['q']) => Math.atan2(2 * (q[3] * q[1] + q[0] * q[2]), 1 - 2 * (q[1] * q[1] + q[0] * q[0]));

export class Joueur {
  erreurs: string[] = []; page: Page;
  constructor(page: Page) {
    this.page = page;
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning' && /WebGL|GL_|shader/i.test(m.text())) this.erreurs.push(m.text()); });
    page.on('pageerror', (e) => this.erreurs.push(e.stack ?? e.message));
  }
  static async arriver(c: BrowserContext, url: string) { const j = new Joueur(await c.newPage()); await j.page.goto(url + (url.includes('?') ? '&' : '?') + 'essai'); await j.pret(); return j; }
  async pret() { await this.page.waitForFunction(() => { const r = (window as any).__roader; return r?.ui().status === 'jeu' && r.etat().self; }, null, { timeout: 120_000 }); }
  etat(): Promise<Etat> {
    return this.page.evaluate(() => { const r = (window as any).__roader, u = r.ui(), e = r.etat(); return { ...e, modules: u.modules, items: u.items, joueurs: u.players, invite: u.invite, status: u.status, panel: u.panel }; });
  }
  /** Répète une lecture jusqu'à ce qu'elle convienne. */
  async jusqua(quoi: string, f: (e: Etat) => unknown, ms = 15_000): Promise<Etat> {
    const fin = Date.now() + ms; let e = await this.etat(); while (!f(e)) { if (Date.now() > fin) throw new Error(`Attendu : ${quoi}. État : ${JSON.stringify({ mode: e.mode, oeil: e.eye, lacet: e.yaw, tangage: e.pitch, aides: e.hints, vise: e.pick, tenu: e.held, vitesse: e.speed })}`); await attendre(60); e = await this.etat(); } return e;
  }
  /** Capture la souris, comme un clic dans l'image. */
  async clic() { const v = this.page.viewportSize()!; await this.page.mouse.move(v.width / 2, v.height / 2); await this.page.mouse.click(v.width / 2, v.height / 2); await this.page.waitForFunction(() => !!document.pointerLockElement, null, { timeout: 5000 }); await attendre(150); }
  touche(code: string) { return this.page.keyboard.press(code, { delay: 40 }); }
  async tenir(code: string, ms: number) { await this.page.keyboard.down(code); await attendre(ms); await this.page.keyboard.up(code); }

  private souris: [number, number] = [0, 0];
  /** Tourne la tête à la souris vers un cap et un tangage du repère courant. */
  async tourner(yaw: number, pitch: number, tol = 0.012) {
    const v = this.page.viewportSize()!;
    for (let i = 0; i < 40; i++) {
      const e = await this.etat(), dy = plier(yaw - e.yaw), dp = pitch - e.pitch; if (Math.abs(dy) < tol && Math.abs(dp) < tol) return;
      const borne = (n: number, m: number) => Math.max(-m, Math.min(m, n)), mx = borne(dy / 0.0021, v.width / 3), my = borne(dp / 0.0021, v.height / 3);
      // souris capturée : la position peut sortir de la page, seul le déplacement compte
      const [x, y] = this.souris, nx = v.width / 2 + x + mx, ny = v.height / 2 + y + my;
      this.souris = [x + mx, y + my]; await this.page.mouse.move(nx, ny); await attendre(60);
    }
  }
  private angles(e: Etat, p: Vec3): [number, number] {
    const d = [p[0] - e.eye[0], p[1] - e.eye[1], p[2] - e.eye[2]] as const, m = e.walk?.aboard ?? e.self.seat?.module, base = m && e.poses[m] ? lacet(e.poses[m]!.q) : 0;
    return [plier(Math.atan2(d[0], d[2]) - base), -Math.atan2(d[1], Math.hypot(d[0], d[2]))];
  }
  async viser(p: Vec3) { const [y, t] = this.angles(await this.etat(), p); await this.tourner(y, t); await attendre(200); }
  /** Marche jusqu'à un point du monde, en corrigeant le cap. */
  async marcher(x: number, z: number, tol = 0.35, ms = 25_000) {
    const fin = Date.now() + ms, k = this.page.keyboard; let court = false, avance = false;
    try {
      for (;;) {
        const e = await this.etat(), d = Math.hypot(x - e.eye[0], z - e.eye[2]); if (d < tol) return; if (Date.now() > fin) throw new Error(`Point ${x.toFixed(1)}, ${z.toFixed(1)} non atteint, reste ${d.toFixed(2)} m, œil ${e.eye.map((n) => n.toFixed(2))}, à bord ${e.walk?.aboard}`);
        const [y] = this.angles(e, [x, e.eye[1], z]); await this.tourner(y, 0.15, d > 2 ? 0.12 : 0.05);
        if (!avance) { await k.down('KeyW'); avance = true; } if (d > 5 !== court) { court = d > 5; await (court ? k.down('ShiftLeft') : k.up('ShiftLeft')); } if (d < 1.2) { await k.up('KeyW'); await this.tenir('KeyW', Math.max(50, d * 260)); avance = false; await attendre(120); }
      }
    } finally { await k.up('KeyW'); await k.up('ShiftLeft'); await attendre(250); }
  }
  /** Point du monde donné dans le repère d'un module. */
  dans(e: Etat, id: string, p: Vec3): Vec3 {
    const { p: o, q } = e.poses[id]!, [x, y, z, w] = q, tx = 2 * (y * p[2] - z * p[1]), ty = 2 * (z * p[0] - x * p[2]), tz = 2 * (x * p[1] - y * p[0]);
    return [o[0] + p[0] + w * tx + y * tz - z * ty, o[1] + p[1] + w * ty + z * tx - x * tz, o[2] + p[2] + w * tz + x * ty - y * tx];
  }
  /** Rejoint un point donné dans le repère d'un module en faisant le tour des véhicules : plus court chemin par leurs coins. */
  async contourner(id: string, cible: Vec3, tol = 0.3) {
    // le regard finit de sortir du véhicule : sur une machine chargée, bien plus que 700 ms
    await attendre(500); let av = (await this.etat()).eye; await this.jusqua('sorti du siège, regard posé', (q) => { const d = Math.hypot(q.eye[0] - av[0], q.eye[1] - av[1], q.eye[2] - av[2]); av = q.eye; return !q.self.seat && q.mode === 'pied' && d < 0.004; });
    const e = await this.etat(), but = this.dans(e, id, cible), M = 0.4, L: [number, number][] = [[e.eye[0], e.eye[2]], [but[0], but[2]]];
    const boites = e.modules.filter((m) => e.poses[m.id]).map((m) => { const p = e.poses[m.id]!, a = lacet(p.q), x = m.spec.wid / 2 + 0.35, z1 = m.spec.len / 2 + (m.spec.kind === 'utilitaire' ? 0.35 : 1.3), z0 = -m.spec.len / 2 - 0.35; return { p: p.p, a, x, z0, z1 }; });
    for (const b of boites) for (const [x, z] of [[b.x + M, b.z1 + M], [-b.x - M, b.z1 + M], [b.x + M, b.z0 - M], [-b.x - M, b.z0 - M]] as const) L.push([b.p[0] + x * Math.cos(b.a) + z * Math.sin(b.a), b.p[2] - x * Math.sin(b.a) + z * Math.cos(b.a)]);
    const dedans = (b: typeof boites[number], x: number, z: number, r = 0) => { const dx = x - b.p[0], dz = z - b.p[2], lx = dx * Math.cos(b.a) - dz * Math.sin(b.a), lz = dx * Math.sin(b.a) + dz * Math.cos(b.a); return Math.abs(lx) < b.x - r && lz > b.z0 + r && lz < b.z1 - r; };
    // en descendant, on est encore dans la marge du véhicule quitté : on ne lui compte alors que sa tôle
    const libre = (u: [number, number], v: [number, number]) => { for (const b of boites) { const r = dedans(b, ...u) ? 0.3 : 0; for (let k = 1; k <= 40; k++) if (dedans(b, u[0] + (v[0] - u[0]) * k / 40, u[1] + (v[1] - u[1]) * k / 40, r)) return false; } return true; };
    const d = L.map((_, i) => i ? Infinity : 0), de = L.map(() => -1), vu = new Set<number>();
    for (;;) { let i = -1; L.forEach((_, k) => { if (!vu.has(k) && d[k]! < Infinity && (i < 0 || d[k]! < d[i]!)) i = k; }); if (i < 0 || i === 1) break; vu.add(i); L.forEach((q, k) => { const n = d[i]! + Math.hypot(q[0] - L[i]![0], q[1] - L[i]![1]); if (n < d[k]! && libre(L[i]!, q)) { d[k] = n; de[k] = i; } }); }
    if (d[1] === Infinity) throw new Error('Aucun passage à pied vers ' + JSON.stringify({ L: L.slice(0, 2), boites, de: d.map((q) => Number.isFinite(q) ? 1 : 0) })); const pas: [number, number][] = []; for (let i = 1; i > 0; i = de[i]!) pas.unshift(L[i]!);
    for (const [i, q] of pas.entries()) await this.marcher(q[0], q[1], i === pas.length - 1 ? tol : 0.5);
  }
  /** Attend l'aide annonçant l'action, puis appuie sur sa touche. */
  async agir(motif: RegExp, touche: 'KeyE' | 'KeyF' = 'KeyE') { const cle = touche === 'KeyE' ? 'agir' : 'secondaire'; await this.jusqua(`l’action « ${motif.source} »`, (e) => e.hints.some((h) => h.key === cle && motif.test(h.label)), 6000); await this.touche(touche); }
}
