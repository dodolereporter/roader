/** Gestes à deux, côté joueur : qui danse avec qui, l'invitation reçue, la marche vers sa place et la vue de l'extérieur. Le serveur décide ; bouger rend toujours la main. */
import { GESTES_DUO, type CleDuo, type GesteDuo, type Vec3 } from '@roader/content';
import { BTN, type Cmd, type DuoPlace, type Ev } from '@roader/protocol';
import { wrap, yawQuat } from '@roader/physics';
import type { Eye } from './camera.ts';
import { clamp, slerp } from './sync.ts';

type Invitation = Extract<Ev, { k: 'invitation' }> & { /** reçue à, horloge de l'écran */ vue: number };
interface Joue { id: string; cle: CleDuo; /** départ commun, horloge de l'écran */ t0: number; fin: number; avec: string; role: 'a' | 'b' }
const def = (k: CleDuo): GesteDuo => GESTES_DUO[k];
/** Un appui parti juste avant que l'invitation s'affiche ne l'accepte pas. */ const LU = 500;
export class Duos {
  private l = new Map<string, Joue>(); /** ma place dans le geste en cours */ private place: (DuoPlace & { t0: number }) | null = null; private recue: Invitation | null = null; /** la mienne, en attente */ private envoyee: { id: string; a: string } | null = null;
  private k = 0; private kv = 0; private orbite: [number, number] = [1.75, 0.12]; private cap = 0;
  constructor(private moi: () => string, private versEcran: (serveur: number) => number, private avis: (t: string) => void, private nom: (id: string) => string) {}

  /** Vrai si l'événement était pour nous. */
  evenement(e: Ev, now: number): boolean {
    switch (e.k) {
      case 'duo': {
        const t0 = this.versEcran(e.debut), g = def(e.geste); if (!g) return true; const fin = g.tenu ? Infinity : t0 + g.duree * 1000; for (const [j, avec, role] of [[e.a, e.b, 'a'], [e.b, e.a, 'b']] as const) this.l.set(j, { id: e.id, cle: e.geste, t0, fin, avec, role });
        const m = this.moi(); if (e.a === m || e.b === m) { this.place = { ...(e.a === m ? e.pa : e.pb), t0 }; this.recue = this.envoyee = null; } return true;
      }
      case 'duo-fin': for (const [j, x] of this.l) if (x.id === e.id) { this.l.delete(j); if (j === this.moi()) this.place = null; } return true;
      case 'invitation': this.recue = { ...e, vue: now }; return true;
      case 'invitation-close': if (this.recue?.id === e.id) this.recue = null; if (this.envoyee?.id === e.id) { if (e.raison === 'expiree') this.avis(`${this.nom(this.envoyee.a)} n’a pas répondu`); else if (e.raison === 'refusee') this.avis(`${this.nom(this.envoyee.a)} préfère une autre fois`); this.envoyee = null; } return true;
      default: return false;
    }
  }
  /** Nouvelle liaison : plus rien n'est en cours pour nous. */ vider() { this.l.clear(); this.place = null; this.recue = this.envoyee = null; }
  envoi(id: string, a: string) { this.envoyee = { id, a }; }
  /** Invitation à montrer. */ invitation(now: number): Invitation | null { const i = this.recue; if (i && now > this.versEcran(i.fin)) this.recue = null; return this.recue; }
  /** Appui sur la touche des gestes : accepte l'invitation affichée, s'il y en a une qu'on a eu le temps de lire. */
  accepter(now: number): string | null { const i = this.invitation(now); if (!i || now - i.vue < LU) return null; this.recue = null; return i.id; }
  /** « Non merci » : l'invitation à décliner, s'il y en a une. */
  decliner(now: number): string | null { const i = this.invitation(now); if (!i) return null; this.recue = null; return i.id; }
  get enVue() { return !!this.recue; } fin(i: { fin: number }) { return this.versEcran(i.fin); }
  /** Geste à montrer pour ce joueur ; secondes négatives pendant l'approche, le temps que le mouvement arrive. */
  de(id: string, now: number): { geste: CleDuo; avec: string; role: 'a' | 'b'; t: number } | null { const x = this.l.get(id); if (!x) return null; if (now > x.fin) { this.l.delete(id); return null; } return { geste: x.cle, avec: x.avec, role: x.role, t: (now - x.t0) / 1000 }; }
  couper(id: string) { this.l.delete(id); }

  /** Pendant l'approche, on marche vers sa place en se tournant vers l'autre. Toucher une commande de marche rend la main tout de suite. */
  commande(c: Cmd, p: Vec3, yaw: number, now: number): { c: Cmd; yaw: number } | null {
    const q = this.place; if (!q) return null; if (Math.abs(c[1]) + Math.abs(c[2]) > 0.1 || c[0] & (BTN.jump | BTN.crouch) || !this.l.has(this.moi())) { this.couper(this.moi()); this.place = null; return null; }
    const dx = q.p[0] - p[0], dz = q.p[1] - p[2], d = Math.hypot(dx, dz), y = wrap(yaw + clamp(wrap(q.cap - yaw), -0.07, 0.07)); if (now > q.t0 || d < 0.03) return { c: [0, 0, 0, 0, y, c[5]], yaw: y };
    // à la vitesse qu'il faut pour arriver juste à temps, sans courir
    const v = Math.min(1, d / Math.max(0.12, (q.t0 - now) / 1000 - 0.25) / 2.7, d * 8), s = Math.sin(y), k = Math.cos(y); return { c: [0, ((dx * s + dz * k) / d) * v, ((dx * k - dz * s) / d) * v, 0, y, c[5]], yaw: y };
  }

  /** Voit-on son propre corps de l'extérieur ? */ get dehors() { return this.k > 0.25; } /** le regard fait alors tourner la vue, pas le joueur */ get tourne() { return this.k > 0.05; }
  tourner(dx: number, dy: number) { this.orbite = [wrap(this.orbite[0] + dx), clamp(this.orbite[1] + dy, -0.15, 1.1)]; }
  /** L'œil recule en douceur pour montrer les deux, sans traverser un mur, puis revient dans la tête. `pieds` : sol sous le joueur ; `libre` : distance dégagée depuis un point. */
  oeil(e: Eye, pieds: Vec3 | null, yaw: number, now: number, dt: number, libre: (o: Vec3, d: Vec3, max: number) => number, format = typeof innerWidth === 'number' ? innerWidth / innerHeight : 1.6): Eye {
    const x = pieds ? this.l.get(this.moi()) : undefined, veut = !!x && now >= x.t0 - 350 && now < x.fin; if (veut && this.k < 0.02) { this.orbite = [1.75, 0.12]; this.cap = yaw; }
    const a = ((veut ? 1 : 0) - this.k) * 26 - this.kv * 10; this.kv += a * Math.min(dt, 0.05); this.k = clamp(this.k + this.kv * Math.min(dt, 0.05), 0, 1); if (this.k < 0.004 || !pieds) { if (!pieds) this.k = this.kv = 0; return e; }
    // on tourne autour du milieu des deux, pas autour de soi
    const l = this.cap + this.orbite[0], h = this.orbite[1], m = x ? def(x.cle).ecart / 2 : 0, c: Vec3 = [pieds[0] + Math.sin(this.cap) * m, pieds[1] + 1.12, pieds[2] + Math.cos(this.cap) * m], d: Vec3 = [Math.sin(l) * Math.cos(h), Math.sin(h), Math.cos(l) * Math.cos(h)], loin = clamp(1.8 / format, 2.75, 4.2) /* écran debout : plus loin, pour que les deux tiennent en largeur */, r = Math.max(0.6, libre(c, d, loin) - 0.25), p: Vec3 = [c[0] + d[0] * r, c[1] + d[1] * r, c[2] + d[2] * r];
    const k = this.k, cy = yawQuat(l + Math.PI), sp = Math.sin(h / 2), cp = Math.cos(h / 2), q: Eye['q'] = [cy[3] * sp, cy[1] * cp, -cy[1] * sp, cy[3] * cp]; return { p: [e.p[0] + (p[0] - e.p[0]) * k, e.p[1] + (p[1] - e.p[1]) * k, e.p[2] + (p[2] - e.p[2]) * k], q: slerp(e.q, q, k) };
  }
}
