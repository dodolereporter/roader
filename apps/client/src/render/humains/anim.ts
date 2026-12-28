/** Animation : mélange de clips (Quaternius, CC0, reportés sur notre squelette) puis gestes calculés (bras, mains, regard, respiration). */
import { borne, doux, axe, arc, add, conjQ, cross, dot, len, lin as _l, mixV, mulQ, nor, type Q, repere, rotQ, slerpQ, sub, type V } from './math.ts';
import { lirePaquet, type Paquet } from './paquet.ts';
import type { Squelette } from './squelette.ts';
import { evaluer, GESTES, type PoseGeste } from './gestes.ts';
import { inclinaison, poseNage, type PoseNage, style } from './nage.ts';
import { angle, type Appui, Pieds, Repere, type Sol } from './pieds.ts';
void _l;

interface ClipDef { n: string; d: number; k: number; o: number; boucle: boolean; v: number }
export class Clips {
  readonly def = new Map<string, ClipDef>(); private q: Int16Array; private h: Float32Array; readonly nos: number;
  private constructor(p: Paquet<{ os: string[]; clips: ClipDef[] }>) { this.q = p.i16('q'); this.h = p.f32('h'); this.nos = p.meta.os.length; for (const c of p.meta.clips) this.def.set(c.n, c); }
  static async charger(url: string) { return new Clips(await lirePaquet(url)); }
  /** Ajoute la pose du clip à l'instant t, pondérée, dans l'accumulateur. */
  cumuler(n: string, t: number, w: number, acc: Float32Array, hip: V) {
    const c = this.def.get(n)!, u = (c.boucle ? ((t % c.d) + c.d) % c.d : borne(t, 0, c.d - 1e-3)) / c.d * (c.k - 1), i = Math.floor(u), f = u - i, a = (c.o + i) * this.nos * 4, b = a + this.nos * 4, { q } = this;
    for (let k = 0; k < this.nos * 4; k += 4) {
      const a0 = q[a + k]!, a1 = q[a + k + 1]!, a2 = q[a + k + 2]!, a3 = q[a + k + 3]!, b0 = q[b + k]!, b1 = q[b + k + 1]!, b2 = q[b + k + 2]!, b3 = q[b + k + 3]!, s = a0 * b0 + a1 * b1 + a2 * b2 + a3 * b3 < 0 ? -f : f, g = 1 - f;
      const x = a0 * g + b0 * s, y = a1 * g + b1 * s, z = a2 * g + b2 * s, v = a3 * g + b3 * s, e = (acc[k]! * x + acc[k + 1]! * y + acc[k + 2]! * z + acc[k + 3]! * v < 0 ? -w : w) / 32767;
      acc[k] = acc[k]! + x * e; acc[k + 1] = acc[k + 1]! + y * e; acc[k + 2] = acc[k + 2]! + z * e; acc[k + 3] = acc[k + 3]! + v * e;
    }
    const j = (c.o + i) * 3; for (let k = 0; k < 3; k++) hip[k] = hip[k]! + (this.h[j + k]! * (1 - f) + this.h[j + 3 + k]! * f) * w;
  }
}

/** Gestes tenus tant que l'état les demande. */
export type Geste = 'saluer' | 'guider' | 'pousser' | 'danser' | 'parler' | 'reparer' | 'choc' | 'capot' | 'pont' | 'caresser' | 'dormir' | null;
/** Gestes joués une fois, voir `Humain.jouer`. */
export type Coup = 'porte' | 'bouton' | 'pousser_porte' | 'prendre' | 'prendre_gros' | 'poser' | 'poser_gros' | 'boire' | 'relever' | 'berge';
export interface Volant { /** centre, dans le repère du personnage */ centre: V; /** axe pointant vers le conducteur */ axe: V; rayon: number; /** angle en radians, positif vers la droite */ angle: number }
export interface EtatHumain {
  /** vers l'avant, m/s, négatif pour reculer */ vitesse: number; /** vers la droite, m/s */ lateral: number; accroupi: boolean; assis: boolean; /** hauteur du siège au-dessus de l'origine */ siege: number; /** pavillon au-dessus de l'origine, 0 si le ciel est libre */ plafond: number; volant: Volant | null; geste: Geste; /** point visé par le geste (moteur, animal), repère du personnage */ cible: V | null; /** mains amenées de part et d'autre d'un objet, repère du personnage (vue à la première personne) */ saisie: { g: V | null; d: V | null; /** petit objet : direction des doigts et normale de la paume */ x?: V; n?: V } | null; /** objet tenu : 'petit' d'une main, 'gros' ou vrai à deux mains */ porte: boolean | 'petit' | 'gros'; /** largeur de l'objet tenu */ largeur: number;
  /** regard : lacet et tangage relatifs au corps, radians */ lacet: number; tangage: number; premierePersonne: boolean; /** en l'air */ saut: boolean; /** nage, d'après la physique */ nage: boolean; /** allongé dans une toile suspendue */ creux: boolean; /** pédales, dans le repère du corps : centres des patins déjà enfoncés, dans l'ordre débrayage, frein, accélérateur ; appuis de 0 à 1 */ pedales?: { p: [V, V, V]; appui: [number, number, number] } | null; /** profondeur des pieds sous la surface, mètres ; 0 au sec */ eau: number; /** vitesse verticale dans l'eau, m/s */ vy: number; /** sur un socle tournant (vestiaire) : les pieds suivent la rotation au lieu de refaire des pas */ socle: boolean; /** hauteur de la couchette pour dormir allongé */ lit: number; /** portière tenue : poignée dans le repère du corps, côté de la main, force de 0 à 1 */ poignee?: { p: V; cote: -1 | 1; w: number; dedans: boolean } | null; /** le joueur veut déjà bouger : monter ou descendre s'achève au plus vite */ presse?: boolean; /** hauteur du terrain et des marches dans le monde ; sans elle, sol plat */ sol: Sol | null;
}
export const etatNeutre = (): EtatHumain => ({ vitesse: 0, lateral: 0, accroupi: false, assis: false, siege: 0.45, plafond: 0, volant: null, geste: null, cible: null, saisie: null, porte: false, largeur: 0.4, lacet: 0, tangage: 0, premierePersonne: false, saut: false, nage: false, eau: 0, vy: 0, socle: false, lit: 0, creux: false, sol: null });

const D = Math.PI / 180, S = ['.L', '.R'] as const;
const vol_ = (p: Map<string, number>) => (p.get('course') ?? 0) + (p.get('sprint') ?? 0), orthon = (x: V, n: V): V => nor(add(n, x, -dot(n, x)));
interface Transit { t: number; d: number; hip: V; pieds: [V, V]; cap: number; premier: number; loin: number }
interface Coulant { n: string; t: number; w: number; coup: boolean; cible: V | null; largeur: number; fin: boolean }
export class Animateur {
  readonly repere = new Repere(); readonly pieds_ = new Pieds(); private vz = 0; private vx = 0; private acc_ = 0; private sens = 1; private dir = 0; private strafe = 0; private appui = 0; private appuiBut = 0; private appuiT = 3; private coupOeil = 0; private coupOeilT = 4;
  private etaitAssis = false; private debut = true; private tr: Transit | null = null; private hipM: V = [0, 0, 0]; private piedsM: [V, V] = [[0, 0, 0], [0, 0, 0]]; private capM = 0; private origM: V = [0, 0, 0]; private piedAssis: [V, V] | null = null; private enAir = false; private res = 0; private resV = 0; private couche = 0;
  private coulants: Coulant[] = []; private saisi = [0, 0]; private pris: [V, V] = [[0, 0, 0], [0, 0, 0]]; private jante = [{ o: 0, t: -1, a: 0, b: 0 }, { o: 0, t: -1, a: 0, b: 0 }]; private flot = 0; /** remise progressive sur les pieds en sortant de l'eau */ private sec = 1; private vn = 0; private phaseN = 0; private vyl = 0; private pn: PoseNage | null = null; private qn: Q = [0, 0, 0, 1]; private plouf = 1; private nageait = false; private gue = 0; private petit = 0; private avantBras = 0; private dernier: Volant | null = null; private raccord: [V, V] | null = null; suspendu = false;
  private poids = new Map<string, number>(); private phases = new Map<string, number>(); private acc: Float32Array; private t = Math.random() * 20; private pas = Math.random(); private lac = 0; private tan = 0; private bras = [0, 0]; private tenue = 0; private volant = 0; private salut = 0; private guide = 0; private paume: Record<string, V> = {}; private graine = Math.random();
  readonly yeux: { l: number; t: number } = { l: 0, t: 0 }; private cible = { l: 0, t: 0, z: 0 }; private depuis = 0; ecartBras = 0; demarche = 0; private relache = 0;
  constructor(private sq: Squelette, private clips: Clips) { this.acc = new Float32Array(sq.n * 4); }
  /** À rappeler quand la morphologie change. */
  forme() { const s = this.sq; for (const c of S) { const w = s.r(s.idx['wrist' + c]!), a = s.r(s.idx['finger2-1' + c]!), b = s.r(s.idx['finger5-1' + c]!); this.paume[c] = nor(c === '.L' ? cross(sub(a, w), sub(b, w)) : cross(sub(b, w), sub(a, w))); } }

  /** Joue un geste une fois. `cible` : point visé, repère du personnage. Renvoie sa durée en secondes. */
  jouer(n: Coup, o: { cible?: V; largeur?: number } = {}): number { for (const c of this.coulants) if (c.coup) c.fin = true; this.coulants.push({ n, t: 0, w: 0, coup: true, cible: o.cible ?? null, largeur: o.largeur ?? 0.4, fin: false }); return GESTES[n]!.d; }
  get enGeste() { return this.coulants.find((c) => c.coup && !c.fin)?.n ?? null; }
  /** Vrai pendant qu'il monte, descend, s'assoit ou se lève. */
  get enTransit() { return !!this.tr; }

  animer(dt: number, e: EtatHumain) {
    const s = this.sq, C = this.clips; this.t += dt; const kv = 1 - Math.exp(-dt * 13), ov = this.vz; this.vz += (e.vitesse - this.vz) * kv; this.vx += (e.lateral - this.vx) * kv; this.acc_ += ((dt > 0 ? (this.vz - ov) / dt : 0) - this.acc_) * (1 - Math.exp(-dt * 7)); const v = Math.hypot(this.vz, this.vx), hanche = s.repos[1]!, vm = 1.15 * hanche, vc = 2.8 * hanche, but = new Map<string, number>(), met = (n: string, w: number) => { if (w > 0.001) but.set(n, (but.get(n) ?? 0) + w); };
    if (e.assis !== this.etaitAssis) this.basculer(e); if (this.tr) { this.tr.t += (dt / this.tr.d) * (e.presse ? 3 : 1); if (this.tr.t >= 1) { this.tr = null; this.pieds_.oublier(); if (e.assis) this.raccord = S.map((c) => s.p(s.idx['foot' + c]!)) as [V, V]; } } const tr = this.tr, as = tr ? (e.assis ? doux(0.3, 0.85, tr.t) : 1 - doux(0.1, 0.62, tr.t)) : e.assis ? 1 : 0;
    if (tr) { met(e.volant || this.volant > 0.02 ? 'conduite' : 'assis', as); met('attente', 1 - as); }
    else if (e.assis) met(e.volant ? 'conduite' : e.geste === 'parler' ? 'assis_parle' : 'assis', 1);
    else if (e.nage) met('attente', 1); else if (e.saut) met('saut', 1);
    else if (e.geste === 'danser' && v < 0.3) met('danse', 1); else if (e.geste === 'pousser') met('pousse', 1); else if (e.geste === 'reparer' && v < 0.3) met('repare', 1); else if (e.geste === 'choc') met('choc', 1);
    else if (e.accroupi) { const m = doux(0.05, 0.6, v); met('accroupi', 1 - m); met('accroupi_marche', m); }
    else { const m = doux(0.05, 0.7, v), c = doux(vm * 1.25, vc * 0.8, v), q = doux(vc * 1.15, vc * 1.5, v), f = borne(this.demarche); met(e.geste === 'parler' ? 'attente_parle' : 'attente', 1 - m); met('marche', m * (1 - c) * (1 - f)); met('marche_fiere', m * (1 - c) * f); met('course', m * c * (1 - q)); met('sprint', m * c * q); }
    const k = tr ? 1 : 1 - Math.exp(-dt * (e.assis ? 7 : 9)); let som = 0;
    for (const n of new Set([...this.poids.keys(), ...but.keys()])) { const w = (this.poids.get(n) ?? (this.poids.size ? 0 : but.get(n)!)) * (1 - k) + (but.get(n) ?? 0) * k; if (w < 0.004 && !but.has(n)) { this.poids.delete(n); this.phases.delete(n); } else { this.poids.set(n, w); som += w; } }
    // foulée synchronisée entre marche et course
    // la foulée couvre exactement la distance parcourue : cadence et longueur se partagent l'écart avec le clip
    let L = 0, Dm = 0, pc = 0; for (const [n, w] of this.poids) { const c = C.def.get(n)!; if (c.v > 0.5) { L += w * c.v * hanche * c.d; Dm += w * c.d; pc += w; } } let echelle = 1;
    if (pc > 0) {
      L /= pc; Dm /= pc; if (v > 0.08) { this.sens = this.vz < -0.25 * v ? -1 : this.vz > -0.05 * v ? 1 : this.sens; const b = Math.atan2(this.vx * this.sens, this.vz * this.sens), ec = Math.atan2(Math.sin(b - this.dir), Math.cos(b - this.dir)); this.dir += ec * (1 - Math.exp(-dt * 9)); }
      const cote = 1 - 0.42 * Math.abs(Math.sin(this.dir)), ratio = (v * Dm) / L, taux = borne(ratio ** 0.6 / cote, 0.55, 2.1); echelle = borne(ratio / taux, 0, 1.5); this.pas = (this.pas + ((this.sens * taux) / Dm) * dt * (v > 0.03 ? 1 : 0) + 1) % 1;
    }
    this.acc.fill(0); const hip: V = [0, 0, 0];
    for (const [n, w] of this.poids) { const c = C.def.get(n)!, p = c.v > 0.5 ? this.pas * c.d : (this.phases.get(n) ?? (c.boucle ? this.graine * c.d : 0)) + dt * (0.92 + this.graine * 0.16); if (c.v <= 0.5) this.phases.set(n, p); C.cumuler(n, p, w / som, this.acc, hip); }
    s.local.set(this.acc); for (let i = 0; i < s.n; i++) { const o = i * 4, l = Math.hypot(this.acc[o]!, this.acc[o + 1]!, this.acc[o + 2]!, this.acc[o + 3]!) || 1; for (let j = 0; j < 4; j++) s.local[o + j] = this.acc[o + j]! / l; }
    s.racine[0] = hip[0] * hanche; s.racine[1] = hip[1] * hanche; s.racine[2] = hip[2] * hanche;
    // course moins couchée que le clip d'origine
    const pr = ((this.poids.get('course') ?? 0) + (this.poids.get('sprint') ?? 0)) / som; if (pr > 0.01) for (const [n, k] of [['root', 0.3], ['spine04', 0.4], ['spine03', 0.4], ['spine02', 0.4]] as const) { const i = s.idx[n]! * 4, y = 2 * Math.atan2(s.local[i + 1]!, s.local[i + 3]!); s.poserLocal(i / 4, slerpQ(s.local, axe(0, 1, 0, y), pr * k, i)); }
    // attente détendue : la garde du clip d'origine est resserrée, jambes presque droites, bras le long du corps, doigts souples
    const w = ((this.poids.get('attente') ?? 0) + (this.poids.get('attente_parle') ?? 0) * 0.7) / som;
    if (w > 0.01) {
      const vers = (n: string, q: Q, k: number) => { const i = s.idx[n]!; s.poserLocal(i, slerpQ(s.local, q, k * w, i * 4)); }, p = this.appui * 0.05 + Math.sin(this.t * 0.42 + this.graine * 9) * 0.01;
      vers('root', axe(0, 0, 1, p * 0.6), 0.85); for (const n of ['spine05', 'spine04', 'spine03']) vers(n, axe(0, 0, 1, -p * 0.4), 0.7); for (const n of ['spine02', 'spine01', 'neck01', 'neck02', 'head']) vers(n, axe(0, 0, 1, -p * 0.2), 0.75);
      for (const c of S) { const g = c === '.L' ? -1 : 1; vers('upperleg01' + c, mulQ(axe(0, 1, 0, g * 0.1), axe(0, 0, 1, g * -0.045 - p * 0.6)), 0.9); vers('upperleg02' + c, [0, 0, 0, 1], 0.9); vers('lowerleg01' + c, axe(1, 0, 0, 0.045), 0.9); vers('lowerleg02' + c, [0, 0, 0, 1], 0.9); vers('foot' + c, mulQ(axe(0, 1, 0, g * 0.06), axe(0, 0, 1, g * 0.045)), 0.9); }
      this.relache = w; hip[0] *= 1 - w; hip[2] *= 1 - w; s.racine[0] = hip[0] * hanche + this.appui * 0.034 * w; s.racine[2] = hip[2] * hanche; s.racine[1] -= (0.006 + Math.abs(this.appui) * 0.007) * w;
    } else this.relache = 0;
    // carrure et embonpoint : les bras s'écartent du torse
    if (this.ecartBras > 0) for (const c of S) { const i = s.idx['upperarm01' + c]!; s.poserLocal(i, mulQ(axe(0, 0, 1, (c === '.L' ? -1 : 1) * this.ecartBras), s.local, 0, i * 4)); }
    this.vivre(dt, e); s.directe();
    // la réception d'un saut fléchit les genoux
    if (this.enAir && !e.saut) this.resV = -1.7; this.enAir = e.saut; this.resV += (-150 * this.res - 17 * this.resV) * dt; this.res = borne(this.res + this.resV * dt, -0.22, 0.05);
    const mouv = borne(pc / som), pg = this.corps(dt, e, mouv), libre = !!(this.poids.get('danse') || this.poids.get('repare') || this.poids.get('pousse') || this.poids.get('choc')) || e.saut || this.flot > 0.4 || e.socle || this.suspendu, haut = s.idx.root! * 3;
    if (this.flot > 0.4) this.sec = 0; else this.sec += (1 - this.sec) * (1 - Math.exp(-dt * 7)); if (this.sec < 0.995) for (const k of Object.keys(pg) as (keyof PoseGeste)[]) if (typeof pg[k] === 'number') (pg as unknown as Record<string, number>)[k] = (pg[k] as number) * this.sec;
    if (tr) this.transiter(tr, e, hanche);
    else if (e.assis) { const d = e.siege + 0.095 * hanche - s.pos[1]!; s.racine[1] += d; s.racine[2] -= s.pos[2]!; this.pencher(pg, 0.75, false); s.directe(); this.tasser(dt, e); this.pieds(dt); this.pedaler(dt, e); this.piedAssis = S.map((c) => s.p(s.idx['foot' + c]!)) as [V, V]; this.pieds_.oublier(); }
    else {
      if (!e.saut && !e.nage) { let b = 1e9; for (const c of S) for (const o of ['foot', 'toe2-1']) { const i = s.idx[o + c]!; b = Math.min(b, s.pos[i * 3 + 1]! - s.repos[i * 3 + 1]!); } const vol = ((this.poids.get('course') ?? 0) + (this.poids.get('sprint') ?? 0)) / som; s.racine[1] -= b < 0 ? b : b * (1 - vol); s.directe(); }
      if (libre || this.couche > 0.3) { this.pieds_.oublier(); this.strafe *= 0.8; } else {
        this.strafe += (this.dir * mouv * 0.5 - this.strafe) * (1 - Math.exp(-dt * 9)); const P = this.pieds_, ap = P.calculer(s, this.repere, { mouv, dx: Math.sin(this.dir), dz: Math.cos(this.dir), echelle, lacet: this.strafe, actif: 1, course: vol_(this.poids) > 0.4 }, dt, e.sol, mouv > 0.05 ? 1 : 1 + pg.bas);
        const retard = borne(ap.reduce((x, y) => x + y.lacet, 0) / 2, -0.6, 0.6) * 0.55 * (1 - mouv) + this.strafe * mouv; this.tourner(retard); this.pencher(pg, 1, true);
        s.racine[1] += P.hauteur + this.res - pg.bas * hanche; s.racine[2] += pg.av * hanche; s.directe(); this.poserPieds(ap, pg.bas);
      }
    }
    void haut; if (this.couche > 0.01) this.allonger(e); this.nager(dt, e, v, hanche); this.memoriser();
    this.repos(); this.brasNage(e); this.gestes(dt, e); this.mainsGeste(e); this.regard();
  }
  /** Passage debout / assis : on part de la position réelle de l'image précédente, d'où monter et descendre d'un véhicule. */
  private basculer(e: EtatHumain) {
    this.etaitAssis = e.assis; if (this.debut || this.suspendu) return;
    // le volant lâché reste où il était dans le monde
    if (!e.assis && this.dernier) { const q = axe(0, 1, 0, this.capM), k = axe(0, 1, 0, -this.repere.cap); this.dernier = { ...this.dernier, centre: this.repere.depuis(add(this.origM, rotQ(q, this.dernier.centre))), axe: rotQ(k, rotQ(q, this.dernier.axe)) }; }
    const hip = this.repere.depuis(this.hipM), pi = this.piedsM.map((q) => this.repere.depuis(q)) as [V, V], d = Math.hypot(hip[0], hip[2]); if (d > 2.6 || Math.abs(hip[1] - 0.8) > 1.6) return;
    const premier = d > 0.3 ? (Math.hypot(pi[0][0], pi[0][2]) < Math.hypot(pi[1][0], pi[1][2]) ? 0 : 1) : 0; this.tr = { t: 0, d: 0.75 + Math.min(d, 1) * 0.55, hip, pieds: pi, cap: angle(this.capM - this.repere.cap), premier, loin: d };
  }
  private transiter(tr: Transit, e: EtatHumain, hanche: number) {
    const s = this.sq, t = tr.t, ro = s.r(0), loin = doux(0.3, 0.8, tr.loin), mx = e.assis ? 1 - loin * 0.25 : 1, H1: V = e.assis ? [0, e.siege + 0.095 * hanche, 0] : [ro[0], ro[1] - 0.006, ro[2]], xz = e.assis ? doux(0.12, 0.78 * mx + 0.08, t) : doux(0.12, 0.85, t), y = e.assis ? doux(0.3, 0.9, t) : doux(0.08 + loin * 0.3, 0.8, t);
    const f = Math.sin(Math.PI * borne(t * 1.05)), pen = f * (0.5 + loin * 0.12), cap = tr.cap * (1 - doux(0.1, 0.85, t)); s.racine[0] = tr.hip[0] + (H1[0] - tr.hip[0]) * xz - ro[0]; s.racine[1] = tr.hip[1] + (H1[1] - tr.hip[1]) * y - ro[1] - f * 0.02; s.racine[2] = tr.hip[2] + (H1[2] - tr.hip[2]) * xz - ro[2] + f * 0.05 * (1 - loin);
    s.poserLocal(0, mulQ(axe(0, 1, 0, cap), mulQ(axe(1, 0, 0, pen * 0.5), s.local, 0, 0))); for (const n of ['spine04', 'spine03', 'spine02', 'spine01']) this.tour(n, axe(1, 0, 0, pen * 0.13)); this.tour('neck01', axe(1, 0, 0, -pen * 0.25)); s.directe();
    const B: [V, V] = e.assis ? (this.piedAssis ?? [[-0.13, s.r(s.idx['foot.L']!)[1], 0.4 * hanche], [0.13, s.r(s.idx['foot.R']!)[1], 0.4 * hanche]]) : [s.r(s.idx['foot.L']!), s.r(s.idx['foot.R']!)];
    const ap = ([0, 1] as const).map((i) => { const pr = i === tr.premier, a = tr.pieds[i], b = [...B[i]] as V; if (!e.assis && e.sol) { const w = this.repere.vers(b); b[1] += borne(e.sol(w[0], w[2]) - this.repere.vers([0, 0, 0])[1], -0.5, 0.5); } const u = borne((t - (pr ? 0.06 : 0.44)) / 0.46), k = doux(0, 1, u), d = Math.hypot(a[0] - b[0], a[2] - b[2]); const ch: V = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + Math.sin(u * Math.PI) * (0.03 + Math.min(d, 1) * 0.24), a[2] + (b[2] - a[2]) * k]; return { cheville: ch, q: mulQ(axe(0, 1, 0, tr.cap * (1 - k) + (i ? 0.1 : -0.1)), axe(1, 0, 0, Math.sin(u * Math.PI) * 0.25 * Math.min(1, d * 2))), lacet: tr.cap * (1 - k) } as Appui; }); this.poserPieds(ap, 0);
  }
  private tour(n: string, q: Q) { const s = this.sq, i = s.idx[n]!; s.poserLocal(i, mulQ(s.local, q, i * 4)); }
  /** Bassin tourné vers la marche, buste gardé de face. */
  private tourner(a: number) { if (Math.abs(a) < 1e-3) return; this.sq.poserLocal(0, mulQ(axe(0, 1, 0, a), this.sq.local, 0, 0)); for (const n of ['spine05', 'spine04', 'spine03', 'spine02', 'spine01']) this.tour(n, axe(0, 1, 0, -a / 5)); }
  /** Du sommet du crâne aux yeux, au repos. */ crane = 0.12; private tasse = 0;
  /** Cabine basse : le dos s'incline, le bassin glisse vers l'avant et la nuque se plie, juste assez pour passer sous le pavillon. */
  private tasser(dt: number, e: EtatHumain) {
    const s = this.sq, oeil = () => (s.p(s.idx['eye.L']!)[1] + s.p(s.idx['eye.R']!)[1]) / 2; if (!e.plafond) { this.tasse = 0; return; }
    const pose = (k: number) => { for (const n of ['spine05', 'spine04', 'spine03', 'spine02']) this.tour(n, axe(1, 0, 0, -0.11 * k)); for (const n of ['neck01', 'neck02', 'head']) this.tour(n, axe(1, 0, 0, 0.16 * k)); if (!e.premierePersonne) s.racine[1] -= 0.045 * k; s.racine[2] += 0.05 * k; s.directe(); };
    if (this.tasse > 0.002) pose(this.tasse); const trop = oeil() + this.crane + 0.04 - e.plafond; this.tasse = borne(this.tasse + borne(trop * 7, -1, 1) * (1 - Math.exp(-dt * 9)), 0, e.premierePersonne ? 1.5 : 1);
  }
  private pencher(g: PoseGeste, k: number, bassin: boolean) {
    const r = bassin ? 0.42 : 0, d = (1 - r) / 5; if (bassin && (g.pen || g.inc || g.tor)) this.sq.poserLocal(0, mulQ(mulQ(axe(0, 1, 0, g.tor * 0.25), mulQ(axe(1, 0, 0, g.pen * r), axe(0, 0, 1, g.inc))), this.sq.local, 0, 0));
    if (g.pen || g.tor) for (const n of ['spine05', 'spine04', 'spine03', 'spine02', 'spine01']) this.tour(n, mulQ(axe(0, 1, 0, g.tor * 0.15 * k), axe(1, 0, 0, g.pen * d * k))); if (g.tt || g.pen) for (const n of ['neck01', 'neck02', 'head']) this.tour(n, axe(1, 0, 0, g.tt / 3 - Math.max(0, g.pen) * 0.05));
  }
  private poserPieds(l: Appui[], bas: number) {
    const s = this.sq, leve = Math.max(0, bas - 0.3) * 1.7; let trop = 0;
    const m = l.map((a, i) => { const c = S[i]!, f = s.idx['foot' + c]!, t = s.idx['toe2-1' + c]!, br = rotQ(a.q, sub(s.r(t), s.r(f))); let q = a.q, ch = a.cheville; if (leve > 0.01) { const x = rotQ(axe(0, 1, 0, a.lacet), [1, 0, 0]), T = axe(x[0], x[1], x[2], leve), pt = add(ch, br), v = rotQ(T, [-br[0], -br[1], -br[2]]); q = mulQ(T, q); ch = add(pt, v); } const h = s.p(s.idx['upperleg01' + c]!), k = s.idx['lowerleg01' + c]!, lg = (len(sub(s.r(k), s.r(s.idx['upperleg01' + c]!))) + len(sub(s.r(f), s.r(k)))) * 0.988, r2 = (h[0] - ch[0]) ** 2 + (h[2] - ch[2]) ** 2; trop = Math.max(trop, h[1] - ch[1] - Math.sqrt(Math.max(0.01, lg * lg - r2))); return { q, ch, a }; });
    if (trop > 0) { s.racine[1] -= Math.min(trop, 0.3); s.directe(); }
    m.forEach(({ q, ch, a }, i) => { const g = i ? 1 : -1; this.membre('leg', S[i]!, ch, rotQ(axe(0, 1, 0, a.lacet), [g * (0.1 + bas * 0.55), 0, 1]), q); s.directe(s.idx['foot' + S[i]!]!); });
  }
  /** Allongé sur le dos, une main sur le ventre. */
  /** 1 debout, 0 allongé ou à la nage : la semelle ne rehausse le corps que debout */ get debout() { return 1 - Math.max(this.couche, this.flot); }
  private allonger(e: EtatHumain) {
    const s = this.sq, w = this.couche, cx = e.creux, vers = (n: string, q: Q) => { const i = s.idx[n]!; s.poserLocal(i, slerpQ(s.local, q, w, i * 4)); }; vers('root', axe(1, 0, 0, -Math.PI / 2)); for (const n of ['spine05', 'spine04', 'spine03', 'spine02', 'spine01']) vers(n, axe(1, 0, 0, (cx ? 0.075 : 0.02) + (n === 'spine02' ? Math.sin(this.t * 1.1) * 0.012 : 0))); vers('neck01', axe(1, 0, 0, 0.12)); vers('neck02', axe(1, 0, 0, 0.1)); vers('head', mulQ(axe(0, 1, 0, 0.32), axe(1, 0, 0, 0.05)));
    for (const c of S) { const g = c === '.L' ? -1 : 1; vers('upperleg01' + c, mulQ(axe(0, 0, 1, g * -0.1), mulQ(axe(0, 1, 0, g * 0.07), axe(1, 0, 0, cx ? (g > 0 ? -0.42 : -0.33) : g > 0 ? -0.28 : -0.02)))); vers('upperleg02' + c, [0, 0, 0, 1]); vers('lowerleg01' + c, axe(1, 0, 0, cx ? (g > 0 ? 0.16 : 0.02) : g > 0 ? 0.55 : 0.05)); vers('lowerleg02' + c, [0, 0, 0, 1]); vers('foot' + c, axe(1, 0, 0, 0.45)); } const r = s.r(0), but: V = [0, e.lit + 0.035 - r[1], -r[2]]; for (let k = 0; k < 3; k++) s.racine[k] = s.racine[k]! + (but[k]! - s.racine[k]!) * w; s.directe();
    this.relache *= 1 - w;
  }
  /** Nage et marche dans l'eau. Près de la surface la tête reste dehors ; au fond, le corps suit la pente de la trajectoire. */
  private nager(dt: number, e: EtatHumain, v: number, hanche: number) {
    if (e.nage && !this.nageait) this.plouf = 0; if (!e.nage && this.nageait && e.eau < 1.25 && !e.assis) this.jouer('berge'); this.nageait = e.nage; this.flot += ((e.nage ? 1 : 0) - this.flot) * (1 - Math.exp(-dt * 4)); if (this.flot < 0.004 && !e.nage) this.flot = 0; this.vyl += ((e.nage ? e.vy : 0) - this.vyl) * (1 - Math.exp(-dt * 5)); this.plouf = Math.min(1, this.plouf + dt / 1.1);
    const s = this.sq, w = this.flot, gu = e.nage || e.assis || e.saut ? 0 : doux(0.35, 0.85, e.eau) * (1 - w); this.gue += (gu - this.gue) * (1 - Math.exp(-dt * 5)); if (this.gue > 0.01) { const o = Math.sin(this.pas * 2 * Math.PI) * borne(v), g = this.gue; for (const n of ['spine04', 'spine03', 'spine02']) this.tour(n, mulQ(axe(0, 1, 0, o * 0.06 * g), axe(1, 0, 0, 0.05 * g * borne(v * 1.5)))); s.directe(); }
    if (!w) { this.pn = null; this.vn = v * 0.5; return; } this.vn += (v - this.vn) * (1 - Math.exp(-dt * 3)); v = this.vn; const st = style(v, this.vyl), fond = doux(1.62, 2.1, e.eau), th = inclinaison(st, v, this.vyl, fond); this.phaseN = (this.phaseN + dt * (st.crawl * 0.62 + (1 - st.crawl) * (0.42 + 0.28 * borne(Math.hypot(v, this.vyl) / 1.2)))) % 1; const P = (this.pn = poseNage(st, this.phaseN, this.t)), sg = this.vz < -0.1 ? -1 : 1;
    const cap = v > 0.2 ? borne(Math.atan2(this.vx * sg, this.vz * sg), -1.2, 1.2) * 0.7 * (1 - st.place) : 0, q = (this.qn = mulQ(axe(0, 1, 0, cap), mulQ(axe(1, 0, 0, (th + P.tangue) * (sg < 0 ? 0.25 : 1)), axe(0, 1, 0, P.roulis)))), vers = (n: string, x: Q) => { const i = s.idx[n]!; s.poserLocal(i, slerpQ(s.local, x, w, i * 4)); };
    const incl = (th + P.tangue) * (sg < 0 ? 0.25 : 1), re = borne(incl, 0, 1.45) * P.tete * (1 - fond * 0.45); vers('root', q); for (const n of ['spine05', 'spine04', 'spine03', 'spine02', 'spine01']) vers(n, axe(1, 0, 0, -0.035 * borne(incl))); for (const n of ['neck01', 'neck02', 'head']) vers(n, mulQ(axe(0, 1, 0, -P.roulis * 0.3), axe(1, 0, 0, -re * 0.29 + this.tan * 0.2))); for (const n of ['neck02', 'head']) this.tour(n, axe(0, 1, 0, this.lac * 0.4)); s.directe();
    // hauteur : tête à fleur d'eau en surface, bassin à mi-hauteur en plongée ; l'entrée fait passer dessous un instant
    const tete = s.p(s.idx.head!), ro = s.p(0), pl = Math.sin(Math.PI * doux(0, 1, this.plouf)) * 0.22, surf = e.eau + 0.035 + P.leve - pl - tete[1], dessous = 0.95 * hanche - ro[1], dy = (surf + (dessous - surf) * fond) * w; s.racine[1] += dy; s.racine[2] += (-0.42 * Math.sin(borne(incl, 0, 1.6)) * hanche - ro[2]) * w; s.directe();
    const lj = len(sub(s.r(s.idx['foot.L']!), s.r(s.idx['upperleg01.L']!))); for (const [i, c] of S.entries()) { const g = i ? 1 : -1, h = s.p(s.idx['upperleg01' + c]!), f = P.pieds[i]!, br = Math.min(1, Math.abs(f[0]) * 2.2) * st.brasse; this.membre('leg', c, add(h, rotQ(q, [g * f[0], f[1], f[2]]), lj), rotQ(q, [g * (0.12 + br * 1.1 + st.place * 0.5), 0, 1]), mulQ(q, mulQ(axe(0, 1, 0, g * (0.15 + br * 0.9)), axe(1, 0, 0, P.pointe[i]! * 1.05))), w); }
    s.directe(); this.relache *= 1 - w;
  }
  private brasNage(e: EtatHumain) {
    const s = this.sq, lb = len(sub(s.r(s.idx['wrist.L']!), s.r(s.idx['upperarm01.L']!))), P = this.pn, w = this.flot, en = Math.sin(Math.PI * doux(0, 0.8, this.plouf));
    if (P && w > 0.01) for (const [i, c] of S.entries()) { const g = i ? 1 : -1, a = s.p(s.idx['upperarm01' + c]!), m = mixV(P.mains[i]!, [0.72, 0.35, 0.2], en * 0.8), d = rotQ(this.qn, [g * m[0], m[1], m[2]]), x = nor(add(d, rotQ(this.qn, [0, 0.25, 0]))); this.membre('arm', c, add(a, d, lb), rotQ(this.qn, [g, -0.45 + 0.3 * P.coude, 0.35 - 0.9 * P.coude]), this.main(c, x, orthon(x, rotQ(this.qn, [g * 0.15, -0.75, 0.6]))), w); this.doigts(c, 0.07, 0.08, w); }
    if (this.gue > 0.01) for (const [i, c] of S.entries()) { const g = i ? 1 : -1, a = s.p(s.idx['upperarm01' + c]!), o = Math.sin(this.pas * 2 * Math.PI + (i ? Math.PI : 0)), y = borne(e.eau + 0.07 + o * 0.03, a[1] - lb * 0.75, a[1] - lb * 0.05); this.membre('arm', c, [a[0] + g * lb * 0.5, y, a[2] + lb * (0.42 + o * 0.16)], [g, -0.5, -0.5], this.main(c, nor([-g * 0.25, 0.1, 1]), nor([-g * 0.15, -1, 0])), this.gue * (1 - this.tenue)); this.doigts(c, 0.15, 0.1, this.gue * (1 - this.tenue)); }
  }
  /** Position monde du bassin et des pieds : point de départ d'un passage assis ou debout. */
  private memoriser() { const s = this.sq, R = this.repere; this.debut = false; this.hipM = R.vers(s.p(0)); this.piedsM = [R.vers(s.p(s.idx['foot.L']!)), R.vers(s.p(s.idx['foot.R']!))]; this.capM = R.cap; this.origM = R.vers([0, 0, 0]); }
  private contexte(c: Coulant): Parameters<typeof evaluer>[2] {
    const s = this.sq, h = s.idx.head!, r = s.r(h), k = (s.r(s.idx['eye.L']!)[1] - r[1]) * 0.35, lb = len(sub(s.r(s.idx['wrist.L']!), s.r(s.idx['upperarm01.L']!))); return { cible: c.cible, largeur: c.largeur, bras: lb, taille: r[1] / 0.91, bouche: add(s.p(h), rotQ(s.monde, [0, k, 0.1], h * 4)), epaules: [s.p(s.idx['upperarm01.L']!), s.p(s.idx['upperarm01.R']!)] };
  }
  /** Avance les gestes et renvoie ce qu'ils demandent au buste et au bassin. */
  private corps(dt: number, e: EtatHumain, mouv: number): PoseGeste {
    const L = this.coulants, tenu = e.geste && GESTES[e.geste] && !(mouv > 0.6) ? e.geste : null; if (tenu && !L.some((c) => !c.coup && c.n === tenu && !c.fin)) L.push({ n: tenu, t: 0, w: 0, coup: false, cible: null, largeur: 0.4, fin: false });
    const r: PoseGeste = { bas: 0, av: 0, pen: borne(this.acc_ * 0.02, -0.1, 0.16) * (e.assis ? 0.3 : 1), tor: 0, inc: 0, tt: 0, mains: [null, null] };
    for (const c of L) { const d = GESTES[c.n]!.d; c.t += dt / d; if (c.coup) { if (c.t >= 1) { c.t = 1; c.fin = true; } } else { c.cible = e.cible; if (c.n !== tenu) c.fin = true; } c.w += ((c.fin ? 0 : 1) - c.w) * (1 - Math.exp(-dt * (c.coup ? 13 : 6))); const w = c.w * (1 - mouv * 0.85), g = evaluer(c.n, c.coup ? c.t : c.t % 1, this.contexte(c)); r.bas += g.bas * w; r.av += g.av * w; r.pen += g.pen * w; r.tor += g.tor * c.w; r.inc += g.inc * w; r.tt += g.tt * c.w; }
    this.coulants = L.filter((c) => !(c.fin && c.w < 0.01));
    if (e.geste === 'dormir' && e.assis) { r.tt += 0.5; r.pen += 0.1; r.inc += 0.06; } this.couche += ((e.geste === 'dormir' && !e.assis ? 1 : 0) - this.couche) * (1 - Math.exp(-dt * 3.5)); if (this.couche < 0.002) this.couche = 0;
    // le poids passe d'une jambe à l'autre, un regard s'échappe de temps en temps
    if ((this.appuiT -= dt) < 0) { this.appuiT = 3.5 + Math.random() * 6; this.appuiBut = this.appuiBut > 0 ? -0.6 - Math.random() * 0.4 : this.appuiBut < 0 ? (Math.random() < 0.3 ? 0 : 0.6 + Math.random() * 0.4) : Math.random() < 0.5 ? 0.8 : -0.8; } this.appui += (this.appuiBut * (1 - mouv) - this.appui) * (1 - Math.exp(-dt * 2.2));
    if ((this.coupOeilT -= dt) < 0) { const f = this.coupOeil === 0 && mouv < 0.3 && !e.geste && !e.premierePersonne; this.coupOeil = f ? (Math.random() - 0.5) * 1.1 : 0; this.coupOeilT = f ? 0.8 + Math.random() * 1.6 : 2.5 + Math.random() * 5; }
    return r;
  }
  private mainsGeste(e: EtatHumain) {
    if (this.couche > 0.02) { const s = this.sq, w = this.couche, v = s.p(s.idx.spine04!), a = s.p(s.idx['upperarm01.L']!), lb = len(sub(s.r(s.idx['wrist.L']!), s.r(s.idx['upperarm01.L']!))), r = Math.sin(this.t * 1.1) * 0.006; this.membre('arm', '.R', [v[0] + 0.1, v[1] + 0.155 + r + this.ecartBras * 0.3, v[2] - 0.03], [1, -0.35, 0.1], this.main('.R', nor([-1, 0.05, 0.45]), [0, -1, 0]), w); this.doigts('.R', 0.18, 0.1, w); if (e.creux) this.membre('arm', '.L', [v[0] - 0.08, v[1] + 0.13 + r + this.ecartBras * 0.3, v[2] + 0.06], [-1, -0.35, 0.1], this.main('.L', nor([1, 0.05, 0.45]), [0, -1, 0]), w); else this.membre('arm', '.L', [a[0] - lb * 0.3, e.lit + 0.05, a[2] + lb * 0.92], [-1, -0.2, 0], this.main('.L', nor([-0.1, -0.02, 1]), nor([0.5, -1, 0])), w); this.doigts('.L', 0.3, 0.15, w); } for (const c of this.coulants) { const g = evaluer(c.n, c.coup ? c.t : c.t % 1, this.contexte(c)); g.mains.forEach((m, i) => { if (!m) return; const w = c.w * m.w; if (w < 0.01) return; const k = S[i]!, sg = i ? 1 : -1; this.membre('arm', k, m.p, [sg * 0.8, -1, -0.45], this.main(k, m.x, orthon(m.x, m.n)), w); this.doigts(k, m.f, m.f * 0.75, w, 0, c.n === 'bouton'); }); } }
  /** Respiration, transfert de poids, regard qui balaie. */
  private vivre(dt: number, e: EtatHumain) {
    const s = this.sq, r = Math.sin(this.t * 1.55 + this.graine * 6), tourne = (n: string, q: Q) => { const i = s.idx[n]!; s.poserLocal(i, mulQ(s.local, q, i * 4)); };
    tourne('spine02', axe(1, 0, 0, -r * 0.012)); tourne('neck01', axe(1, 0, 0, r * 0.009)); for (const c of S) tourne('clavicle' + c, axe(0, 0, 1, (c === '.L' ? 1 : -1) * -r * 0.012));
    const k = 1 - Math.exp(-dt * 8); this.lac += (borne(e.lacet + this.coupOeil, -1.35, 1.35) - this.lac) * (this.coupOeil ? k * 0.6 : k); this.tan += (borne(e.tangage, -1, 1) - this.tan) * k;
    const L = this.lac, T = this.tan; for (const [n, l, t] of [['spine02', 0.12, 0.08], ['spine01', 0.13, 0.1], ['neck01', 0.2, 0.2], ['neck02', 0.25, 0.27], ['head', 0.3, 0.35]] as const) tourne(n, mulQ(axe(0, 1, 0, L * l), axe(1, 0, 0, T * t)));
    if ((this.depuis -= dt) < 0) { this.depuis = 0.5 + Math.random() * 2.6; const a = Math.random() < 0.55; this.cible.l = a ? 0 : (Math.random() - 0.5) * 0.5; this.cible.t = a ? 0 : (Math.random() - 0.5) * 0.2; } const y = 1 - Math.exp(-dt * 30); this.yeux.l += (this.cible.l - this.yeux.l) * y; this.yeux.t += (this.cible.t - this.yeux.t) * y;
  }
  private regard() { const s = this.sq, h = s.idx.head!; for (const c of S) { const i = s.idx['eye' + c]!; s.poserMonde(i, mulQ(s.monde, mulQ(axe(0, 1, 0, this.yeux.l), axe(1, 0, 0, this.yeux.t)), h * 4)); } s.directe(h + 1); }
  /** Pieds à plat sur le plancher, assis. */
  /** Pédales : passage du pied droit de l'accélérateur au frein, du pied gauche du repose-pied au débrayage, prise en main au départ. */
  private pedale = { frein: 0, debraye: 0, w: 0 };
  /** Le talon reste au plancher, la plante vient sur le patin ; le pied se lève le temps de changer de pédale. */
  private pedaler(dt: number, e: EtatHumain) {
    const P = e.pedales, k = this.pedale; if (!P || !e.volant) { k.w = 0; return; } const s = this.sq, v = (x: number, but: number, t: number) => x + borne(but - x, -dt / t, dt / t);
    k.w = v(k.w, 1, 0.5); k.frein = v(k.frein, P.appui[1] > 0.05 ? 1 : 0, 0.22); k.debraye = v(k.debraye, P.appui[0] > 0.02 ? 1 : 0, 0.13); const f = doux(0, 1, k.frein), g = doux(0, 1, k.debraye), [D, F, A] = P.p, /* à côté du débrayage, à sa hauteur : plus bas, le pied passait sous le plancher qui remonte */ repos: V = [D[0] - 0.1, D[1] - 0.01, D[2] - 0.01];
    for (const c of S) {
      const gauche = c === '.L', u = gauche ? g : f, but = gauche ? mixV(repos, D, g) : mixV(A, F, f), an = s.r(s.idx['foot' + c]!), or = s.r(s.idx['toe2-1' + c]!), L = or[2] - an[2] + 0.045, y = but[1] + Math.sin(u * Math.PI) * 0.03;
      const t = Math.asin(borne(y / L, 0, 0.66)), talon: V = [but[0], y - Math.sin(t) * L, but[2] - Math.cos(t) * L - 0.012], q = mulQ(axe(0, 1, 0, gauche ? -0.1 : 0.08), axe(1, 0, 0, -t)), ch = add(talon, rotQ(q, [0, an[1], 0.045])); this.membre('leg', c, ch, [gauche ? -0.12 : 0.1, 0.1, 1], q, doux(0, 1, k.w));
    }
  }
  private pieds(dt: number) { const s = this.sq, ra = this.raccord; for (const c of S) { const f = s.idx['foot' + c]!, p = s.p(f), r = s.r(f); let x: V = [p[0], r[1], p[2]]; if (ra) { const i = c === '.L' ? 0 : 1; x = ra[i] = mixV(ra[i], x, 1 - Math.exp(-dt * 6)); } this.membre('leg', c, x, [0, 0, 1], axe(0, 1, 0, (c === '.L' ? -1 : 1) * 0.12)); } }

  /** Membre à deux segments : amène l'extrémité sur `but`, coude ou genou vers `pole`, avec orientation finale facultative. */
  /** Sens du coude : part du sens actuel et tourne autour du membre selon la force, sans saut quand un geste commence. */
  private plier(u: V, P: V, coude: V, force: number): V {
    if (force >= 1) return P; const k = dot(coude, u), c: V = [coude[0] - u[0] * k, coude[1] - u[1] * k, coude[2] - u[2] * k]; if (len(c) < 1e-4) return P; const n = nor(c); return rotQ(axe(u[0], u[1], u[2], Math.atan2(dot(cross(n, P), u), dot(n, P)) * force), n);
  }
  /** Volant éloigné : l'épaule s'avance vers la main au lieu de laisser le bras tendu s'arrêter avant la jante. */
  private epauler(c: '.L' | '.R', but: V, force: number) {
    const s = this.sq, i = s.idx['clavicle' + c]!, C = s.p(i), A = s.p(s.idx['upperarm01' + c]!), L = len(sub(s.r(s.idx['lowerarm01' + c]!), s.r(s.idx['upperarm01' + c]!))) + len(sub(s.r(s.idx['wrist' + c]!), s.r(s.idx['lowerarm01' + c]!))), v = sub(but, A), manque = len(v) - L * 0.97; if (manque <= 0) return;
    const r = sub(A, C), q = arc(r, add(r, nor(v), manque * 1.5)), an = 2 * Math.acos(borne(Math.abs(q[3]))); s.poserMonde(i, mulQ(slerpQ([0, 0, 0, 1], q, force * Math.min(1, 0.62 / Math.max(an, 1e-3))), s.q(i))); s.directe(i);
  }
  membre(quoi: 'arm' | 'leg', c: '.L' | '.R', but: V, pole: V, fin: Q | null, force = 1) {
    const s = this.sq, a1 = s.idx[`upper${quoi}01${c}`]!, a2 = s.idx[`upper${quoi}02${c}`]!, b1 = s.idx[`lower${quoi}01${c}`]!, b2 = s.idx[`lower${quoi}02${c}`]!, h = s.idx[(quoi === 'arm' ? 'wrist' : 'foot') + c]!;
    const A = s.p(a1), B = s.p(b1), H = s.p(h), cib = force < 1 ? mixV(H, but, force) : but, l1 = len(sub(s.r(b1), s.r(a1))), l2 = len(sub(s.r(h), s.r(b1))); let v = sub(cib, A), d = len(v); const mx = (l1 + l2) * 0.9995; if (d > mx) { v = [(v[0] / d) * mx, (v[1] / d) * mx, (v[2] / d) * mx]; d = mx; } const u = nor(v);
    const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), y = Math.sqrt(Math.max(0, l1 * l1 - x * x)), P = this.plier(u, nor(sub(pole, [u[0] * dot(pole, u), u[1] * dot(pole, u), u[2] * dot(pole, u)])), sub(B, A), force), M: V = [A[0] + u[0] * x + P[0] * y, A[1] + u[1] * x + P[1] * y, A[2] + u[2] * x + P[2] * y], E = add(A, u, d);
    const qa = mulQ(arc(sub(B, A), sub(M, A)), s.q(a1)), qa2 = mulQ(arc(sub(B, A), sub(M, A)), s.q(a2)), qb0 = s.q(b1), qh0 = s.q(h), qb = mulQ(arc(sub(H, B), sub(E, M)), qb0);
    s.poserMonde(a1, qa); s.directe(a1); s.poserMonde(a2, qa2); s.directe(a2); s.poserMonde(b1, qb); s.directe(b1);
    const qf = fin ? slerpQ(qh0, fin, force) : mulQ(mulQ(qb, conjQ(qb0)), qh0), dir = nor(sub(E, M)), rel = mulQ(qf, conjQ(qb)), tw = 2 * Math.atan2(rel[0] * dir[0] + rel[1] * dir[1] + rel[2] * dir[2], rel[3]), t = tw > Math.PI ? tw - 2 * Math.PI : tw < -Math.PI ? tw + 2 * Math.PI : tw;
    s.poserMonde(b1, mulQ(axe(...dir, t * 0.2), qb)); s.directe(b1); s.poserMonde(b2, mulQ(axe(...dir, t * 0.62), qb)); s.directe(b2); s.poserMonde(h, qf); s.directe(h);
  }
  /** Fermeture des doigts, 0 ouvert, 1 poing ; angles en degrés par phalange. */
  doigts(c: '.L' | '.R', f: number, pouce: number, force = 1, ecart = 0, /** index tendu */ pointe = false, /** pouce rabattu devant l'objet tenu, en degrés à sa base */ rabat = 0) {
    const s = this.sq, n = this.paume[c]!, sg = c === '.L' ? 1 : -1;
    for (let k = 1; k <= 5; k++) for (let j = 1; j <= 3; j++) {
      const i = s.idx[`finger${k}-${j}${c}`]!, a = s.r(i), b: V = j < 3 ? s.r(s.idx[`finger${k}-${j + 1}${c}`]!) : [s.bout[i * 3]!, s.bout[i * 3 + 1]!, s.bout[i * 3 + 2]!], d = nor(sub(b, a)); let q: Q;
      if (k === 1) { const ax = nor(cross(d, nor(add(n, d, -dot(d, n))))); q = axe(...ax, (rabat && j === 1 ? rabat : pouce * [18, 30, 38][j - 1]!) * D); if (j === 1 && !rabat) q = mulQ(axe(...nor(sub(s.r(s.idx['finger3-1' + c]!), s.r(s.idx['wrist' + c]!))), sg * pouce * 26 * D), q); }
      else { const ax = nor(cross(d, n)); q = axe(...ax, ((pointe && k === 2 ? 0.08 : f) * [66, 84, 48][j - 1]! + (5 - k) * -1.5 + 4) * D); if (j === 1) q = mulQ(axe(...n, sg * (k - 3) * (ecart * 7 - f * 2) * D), q); }
      s.poserLocal(i, force < 1 ? slerpQ(s.local, q, force, i * 4) : q);
    }
    s.directe(s.idx['wrist' + c]!);
  }
  /** Orientation de main : axe poignet -> doigts et normale de paume voulus. */
  main(c: '.L' | '.R', x: V, n: V): Q { const s = this.sq, a = nor(sub(s.r(s.idx['finger3-1' + c]!), s.r(s.idx['wrist' + c]!))); return repere(a, this.paume[c]!, x, n); }

  /** Creux de la main : position et orientation (z vers les doigts, y vers le pouce). */
  creux(c: '.L' | '.R'): { p: V; q: Q } { const s = this.sq, w = s.idx['wrist' + c]!, m = s.r(s.idx['finger3-1' + c]!), o = s.r(w), x = nor(sub(m, o)), n = this.paume[c]!, l = len(sub(m, o)), P = add(add(o, x, l * 0.92), n, l * 0.36), q0 = repere([0, 0, 1], [c === '.L' ? 1 : -1, 0, 0], x, n), d = rotQ(s.monde, sub(P, o), w * 4); return { p: add(s.p(w), d), q: mulQ(s.q(w), q0) }; }
  /** Bras au repos : mains près des cuisses, paumes vers l'intérieur, doigts à demi repliés. */
  private repos() {
    const s = this.sq, w = this.relache; if (w > 0.02) for (const c of S) {
      const g = c === '.L' ? -1 : 1, a = s.p(s.idx['upperarm01' + c]!), lb = len(sub(s.r(s.idx['wrist.L']!), s.r(s.idx['upperarm01.L']!))), o = Math.sin(this.t * 0.8 + g) * 0.006, x = a[0] + g * (lb * 0.085 + this.ecartBras * 0.4), y = a[1] - lb * 0.965, z = a[2] + lb * 0.13 + o;
      this.membre('arm', c, [x, y, z], [g * 0.2, 0, -1], this.main(c, nor([-g * 0.04, -1, 0.12]), nor([-g, 0, -0.18])), w * 0.92);
    }
    for (const c of S) this.doigts(c, 0.24, 0.16, Math.max(w, 0.55) * 0.95);
  }

  private gestes(dt: number, e: EtatHumain) {
    const s = this.sq, vers = (a: number, b: number, k: number) => a + (b - a) * (1 - Math.exp(-dt * k)), H = s.repos[s.idx.head! * 3 + 1]!, sh = (c: string) => s.p(s.idx['upperarm01' + c]!), lb = len(sub(s.r(s.idx['wrist.L']!), s.r(s.idx['upperarm01.L']!)));
    if (e.volant) this.dernier = e.volant; const prend = this.volant < 0.05; this.volant = vers(this.volant, e.volant ? 1 : 0, this.tr ? 5 : 9); this.tenue = vers(this.tenue, e.porte && e.porte !== 'petit' && !e.volant && !this.enGeste ? 1 : 0, 9); this.petit = vers(this.petit, e.porte === 'petit' && !e.volant ? 1 : 0, 9); this.salut = vers(this.salut, e.geste === 'saluer' ? 1 : 0, 5); this.guide = vers(this.guide, e.geste === 'guider' ? 1 : 0, 7);
    if (this.volant > 0.01 && this.dernier) {
      const w = this.dernier, ax = nor(w.axe), haut = nor(sub([0, 1, 0], [ax[0] * ax[1], ax[1] * ax[1], ax[2] * ax[1]])), dr = nor(cross(haut, [-ax[0], -ax[1], -ax[2]])), av: V = [-ax[0], -ax[1], -ax[2]];
      for (const c of S) {
        const g = c === '.L' ? -1 : 1, j = this.jante[g < 0 ? 0 : 1]!, au = this.jante[g < 0 ? 1 : 0]!, b0 = g * 60 * D; if (prend) { j.o = b0 - w.angle; j.t = -1; }
        // la main tient la jante et tourne avec elle ; trop loin, elle lâche et reprend plus loin, l'autre tient
        if (j.t < 0 && Math.abs(j.o + w.angle - b0) > 3) j.o = b0 - w.angle; const ec = j.o + w.angle - b0; if (j.t < 0 && Math.abs(ec) > (Math.sign(ec) === g ? 0.75 : 1.15) && au.t < 0) { j.t = 0; j.a = j.o; j.b = b0 - Math.sign(ec) * 0.45 - w.angle; } let leve = 0; if (j.t >= 0) { j.t += dt / 0.3; const u = doux(0, 1, j.t); j.o = j.a + (j.b - j.a) * u; leve = Math.sin(borne(j.t) * Math.PI); if (j.t >= 1) j.t = -1; }
        const an = j.o + w.angle, rad: V = add([0, 0, 0], add([dr[0] * Math.sin(an), dr[1] * Math.sin(an), dr[2] * Math.sin(an)], haut, Math.cos(an))), tg: V = nor(cross(av, rad)), mt: V = g < 0 ? [-tg[0], -tg[1], -tg[2]] : tg;
        // paume posée sur la jante, doigts passant par-dessus le bord extérieur ; mt descend le long de la jante côté poignet
        const x = nor(add(add(add([av[0] * 0.6, av[1] * 0.6, av[2] * 0.6], rad, 0.3), mt, -0.4), haut, 0.35)), n0 = nor(add([av[0] * 0.45, av[1] * 0.45, av[2] * 0.45], rad, -0.85)), n = nor(sub(n0, [x[0] * dot(n0, x), x[1] * dot(n0, x), x[2] * dot(n0, x)])), lm = len(sub(s.r(s.idx['finger3-1' + c]!), s.r(s.idx['wrist' + c]!)));
        const p = add(add(w.centre, rad, w.rayon + leve * 0.02), ax, leve * 0.05), po = add(add(p, x, -lm * 0.93), n, -lm * 0.32); this.epauler(c, po, this.volant); this.membre('arm', c, po, [g * 0.75, -1, -0.15], this.main(c, x, n), this.volant); this.doigts(c, 0.8 - leve * 0.6, 0.62 - leve * 0.5, this.volant);
      }
    }
    if (this.tenue > 0.01) for (const c of S) {
      const g = c === '.L' ? -1 : 1, a = sh(c), y = a[1] - lb * 0.74 + (e.tangage < 0 ? -e.tangage : -e.tangage * 0.4) * 0.12, x = g * (e.largeur / 2 + 0.03), z = Math.max(a[2], 0) + lb * 0.56; this.membre('arm', c, [x, y, z], [g * 0.9, -1, -0.5], this.main(c, nor([-g * 0.12, 0.05, 1]), nor([-g, 0.35, 0.1])), this.tenue); this.doigts(c, 0.42, 0.1, this.tenue, 0.6);
    }
    if (e.poignee && e.poignee.w > 0.01) { // main du côté de la portière ; hors de portée, elle renonce au lieu de s'étirer
      const q = e.poignee, c = q.cote < 0 ? '.L' : '.R', a = sh(c), dir = nor(sub(q.p, a)), loin = len(sub(q.p, a)) / lb, w = q.w * (1 - doux(1.3, 1.7, loin)); if (w > 0.01) { const n: V = [q.dedans ? q.cote : 0, 0, q.dedans ? 0 : 1], x = orthon(nor(add(dir, [0, q.dedans ? 0.15 : 0, q.dedans ? 0.9 : 0])), nor(add(n, dir, -dot(n, dir) * 0.5))); this.membre('arm', c, add(q.p, x, -lb * 0.17), [q.cote * 0.6, -1, -0.5], this.main(c, x, orthon(x, q.dedans ? [q.cote, 0, 0] : [0, -1, 0])), w); this.doigts(c, 0.62, 0.35, w); }
    }
    for (const [i, c] of S.entries()) {
      const b = i ? e.saisie?.d : e.saisie?.g; if (b) this.pris[i] = this.saisi[i]! < 0.02 ? b : mixV(this.pris[i]!, b, 1 - Math.exp(-dt * 40)); this.saisi[i] = vers(this.saisi[i]!, b ? 1 : 0, 9); const w = this.saisi[i]!; if (w < 0.01) continue; const g = i ? 1 : -1, f = i ? e.saisie?.x : undefined;
      // petit objet : la main l'entoure, quatre doigts devant, le pouce derrière
      if (f) { const x = nor(f), n = nor(e.saisie!.n!); this.membre('arm', c, add(add(this.pris[i]!, x, -lb * 0.2), nor(cross(n, x)), (dot(cross(n, x), [0, 1, 0]) > 0 ? -1 : 1) * 0.012), [g * 0.7, -1, -0.4], this.main(c, x, orthon(x, n)), w); this.doigts(c, 0.25, 0.3, w, 0, false, 62); continue; }
      const x = nor([-g * 0.04, 0.35, 1]); // paume à plat sur le flanc, doigts à peine pliés : le bout ne traverse pas
      this.membre('arm', c, add(add(this.pris[i]!, x, -lb * 0.16), [g * 0.022, -0.01, 0]), [g * 0.7, -1, -0.4], this.main(c, x, orthon(x, nor([-g, 0.3, 0.1]))), w); this.doigts(c, 0.1, 0.12, w, 0.3);
    }
    // à ses propres yeux, on marche coudes pliés : les avant-bras passent dans le bas de la vue, au rythme du pas
    { const libre_ = e.premierePersonne && !e.assis && !e.nage && !e.porte && !e.geste && !e.saisie && !e.saut && e.eau < 0.35 && !this.enGeste; this.avantBras = vers(this.avantBras, libre_ ? borne((Math.hypot(e.vitesse, e.lateral) - 0.5) / 1.2) : 0, 5); const w = this.avantBras;
      if (w > 0.01) for (const [i, c] of S.entries()) { const g = i ? 1 : -1, a = sh(c), p = s.p(s.idx['wrist' + c]!), av = borne((p[2] - a[2]) / lb, -0.6, 0.6); this.membre('arm', c, [a[0] - g * lb * 0.10, a[1] - lb * (0.50 - 0.34 * av), a[2] + lb * (0.50 + 0.55 * av)], [g * 0.6, -1, -0.5], this.main(c, nor([-g * 0.25, 0.25, 1]), nor([-g, -0.25, 0.1])), w); this.doigts(c, 0.45, 0.35, w); } }
    if (this.petit > 0.01) { const a = sh('.R'); this.membre('arm', '.R', [a[0] - lb * 0.05, a[1] - lb * 0.62 + Math.sin(this.pas * 4 * Math.PI) * 0.008, a[2] + lb * 0.46], [0.7, -1, -0.6], this.main('.R', nor([-0.1, 0, 1]), nor([-1, 0.2, 0.1])), this.petit); this.doigts('.R', 0.68, 0.5, this.petit); }
    if (this.salut > 0.01) {
// la main passe devant le corps en tournant, sans jamais se retourner d'un coup
      const a = sh('.R'), u = doux(0, 1, this.salut), an = u * Math.PI, o = Math.sin(this.t * 9.5) * u, bute: V = [a[0] + lb * 0.42 + o * 0.075, a[1] + lb * 0.52, a[2] + lb * 0.26], bas: V = [a[0] + lb * 0.1, a[1] - lb * 0.93, a[2] + lb * 0.12], pm = add(mixV(bas, bute, u), [0.25, 0, 0.6], lb * Math.sin(an) * 0.8), x = nor([o * 0.42 + 0.05, -Math.cos(an), Math.sin(an) + 0.05]);
      this.membre('arm', '.R', pm, [1, -0.7, -0.1], this.main('.R', x, orthon(x, nor(mixV([-1, 0, 0], [-0.12, 0.02, 1], u)))), borne(this.salut * 4)); this.doigts('.R', 0.05, 0.05, this.salut, 1);
    }
    if (this.guide > 0.01) for (const c of S) {
      // « viens, viens » : les avant-bras se replient, paumes vers soi
      const g = c === '.L' ? -1 : 1, a = sh(c), o = 0.5 + 0.5 * Math.sin(this.t * 4.6 + (g > 0 ? 0.5 : 0)), y = a[1] - lb * 0.1 + o * lb * 0.42, z = a[2] + lb * (0.74 - o * 0.42), x = a[0] + g * lb * 0.16; this.membre('arm', c, [x, y, z], [g * 0.5, -1, 0], this.main(c, nor([0, 0.35 + o, 0.9 - o * 1.1]), nor([0, 0.6 - o * 0.2, -0.5 - o * 0.5])), this.guide); this.doigts(c, 0.12 + o * 0.28, 0.2, this.guide, 0.3);
    }
    void H; void rotQ; this.bras[0] = 0;
  }
}
