/** Animation : foulées capturées (100STYLE, CC BY 4.0) et clips (Quaternius, CC0), reportés sur notre squelette, puis gestes calculés (bras, mains, regard, respiration). */
import { borne, doux, axe, arc, add, conjQ, cross, dot, len, lin as _l, mixV, mulQ, nor, type Q, repere, ressort, rotQ, slerpQ, sub, type V } from './math.ts';
import { lirePaquet, type Paquet } from './paquet.ts';
import type { Squelette } from './squelette.ts';
import { evaluer, GESTES, type PoseGeste } from './gestes.ts';
import { inclinaison, poseNage, type PoseNage, style } from './nage.ts';
import { angle, type Appui, Pieds, Repere, type Sol } from './pieds.ts';
void _l;

interface ClipDef { n: string; d: number; k: number; o: number; boucle: boolean; v: number; /** direction du pas, 0 devant, positif vers la droite */ s?: number; /** appui de chaque pied : début et durée, en part de cycle */ a?: [[number, number], [number, number]]; /** geste à deux : ses propres tableaux */ q?: Int16Array; h?: Float32Array; /** à deux : hauteur de bassin de ce danseur à la capture, puis moyenne des deux ; distance au départ */ bassin?: [number, number]; ecart?: number; /** bras relâché après une prise : [main, début, fin, part de détente] */ lache?: [string, number, number, number][]; /** [ma main, sa main ou son épaule, début, fin, 1 si elle passe au-dessus des têtes] */ contacts?: [Bout, Bout, number, number, number?][]; /** à deux : distance des bustes une fois serrés, au lieu d'une longueur de bras */ serre?: number; /** paume ouverte, doigts tendus, au contact */ plat?: boolean }
/** Main ou épaule, droite ou gauche ; dos, haut ou bas. */ type Bout = 'md' | 'mg' | 'ed' | 'eg' | 'dh' | 'db';
export class Clips {
  readonly def = new Map<string, ClipDef>(); private q: Int16Array; private h: Float32Array; readonly nos: number; /** pose debout : toutes les rotations sont prises du même côté, sinon un bras change de chemin en plein mélange */ private ref: Int16Array;
  private readonly os: string[];
  private constructor(p: Paquet<{ os: string[]; clips: ClipDef[] }>, private dossier: string) { this.os = p.meta.os; this.q = p.i16('q'); this.h = p.f32('h'); this.nos = p.meta.os.length; this.ref = this.q.slice(0, this.nos * 4); for (const c of p.meta.clips) { if (c.n === 'debout') this.ref = this.q.slice(c.o * this.nos * 4, (c.o + 1) * this.nos * 4); this.def.set(c.n, c.n === 'sprint' ? { ...c, v: 8.2 /* vitesse du pied au sol ; celle du fichier compte aussi le vol */ } : c); } }
  static async charger(url: string) { return new Clips(await lirePaquet(url), url.replace(/[^/]*$/, 'emotes/')); }
  private venus = new Map<string, Promise<boolean>>();
  /** Emote : son fichier n'arrive que si on la joue ou si quelqu'un la joue devant nous. Faux si elle manque. */
  emote(n: string): Promise<boolean> {
    let v = this.venus.get(n); if (!v) this.venus.set(n, v = lirePaquet<ClipDef & { os: string[] }>(this.dossier + n + '.bin').then((p) => {
      const m = p.meta, K = m.k, N = this.nos, q = new Int16Array(K * N * 4), s = p.i16('q'), ou = m.os.map((o) => this.os.indexOf(o)); if (ou.includes(-1)) throw new Error('Emote ' + n + ' : squelette inconnu');
      for (let k = 0; k < K; k++) { q.set(this.ref, k * N * 4); ou.forEach((o, j) => { for (let c = 0; c < 4; c++) q[(k * N + o) * 4 + c] = s[(k * ou.length + j) * 4 + c]!; }); }
      this.def.set('e:' + n, { ...m, n: 'e:' + n, o: 0, v: 0, q, h: p.f32('h') }); return true;
    }).catch((x) => { console.warn(String(x)); setTimeout(() => this.venus.delete(n), 20_000); return false; })); return v;
  }
  /** Ajoute la pose du clip à l'instant t, pondérée, dans l'accumulateur. */
  /** Rotation d'un os dans la pose debout. */ repos(i: number): Q { const r = this.ref, o = i * 4; return [r[o]! / 32767, r[o + 1]! / 32767, r[o + 2]! / 32767, r[o + 3]! / 32767]; }
  cumuler(n: string, t: number, w: number, acc: Float32Array, hip: V) {
    const c = this.def.get(n)!, N = c.k - 1, u = ((c.boucle ? ((t % c.d) + c.d) % c.d : borne(t, 0, c.d - 1e-3)) / c.d) * N, i = Math.min(N - 1, Math.floor(u)), f = u - i, r = this.ref, q = c.q ?? this.q;
    // courbe passant par les clés : reliées en ligne droite, chacune donnait un à-coup
    const k0 = i > 0 ? i - 1 : c.boucle ? N - 1 : 0, k3 = i + 2 <= N ? i + 2 : c.boucle ? 1 : N, f2 = f * f, f3 = f2 * f, w0 = (-f3 + 2 * f2 - f) / 2, w1 = (3 * f3 - 5 * f2 + 2) / 2, w2 = (-3 * f3 + 4 * f2 + f) / 2, w3 = (f3 - f2) / 2, m = this.nos * 4, z = (c.o + k0) * m, a = (c.o + i) * m, b = (c.o + i + 1) * m, y = (c.o + k3) * m;
    for (let k = 0; k < m; k += 4) {
      const a0 = q[a + k]!, a1 = q[a + k + 1]!, a2 = q[a + k + 2]!, a3 = q[a + k + 3]!, z0 = q[z + k]!, z1 = q[z + k + 1]!, z2 = q[z + k + 2]!, z3 = q[z + k + 3]!, b0 = q[b + k]!, b1 = q[b + k + 1]!, b2 = q[b + k + 2]!, b3 = q[b + k + 3]!, y0 = q[y + k]!, y1 = q[y + k + 1]!, y2 = q[y + k + 2]!, y3 = q[y + k + 3]!;
      const W0 = a0 * z0 + a1 * z1 + a2 * z2 + a3 * z3 < 0 ? -w0 : w0, W2 = a0 * b0 + a1 * b1 + a2 * b2 + a3 * b3 < 0 ? -w2 : w2, W3 = a0 * y0 + a1 * y1 + a2 * y2 + a3 * y3 < 0 ? -w3 : w3;
      const X = z0 * W0 + a0 * w1 + b0 * W2 + y0 * W3, Y = z1 * W0 + a1 * w1 + b1 * W2 + y1 * W3, Z = z2 * W0 + a2 * w1 + b2 * W2 + y2 * W3, R = z3 * W0 + a3 * w1 + b3 * W2 + y3 * W3, e = (r[k]! * X + r[k + 1]! * Y + r[k + 2]! * Z + r[k + 3]! * R < 0 ? -w : w) / 32767;
      acc[k] = acc[k]! + X * e; acc[k + 1] = acc[k + 1]! + Y * e; acc[k + 2] = acc[k + 2]! + Z * e; acc[k + 3] = acc[k + 3]! + R * e;
    }
    const h = c.h ?? this.h, o = c.o * 3; for (let k = 0; k < 3; k++) hip[k] = hip[k]! + (h[o + k0 * 3 + k]! * w0 + h[o + i * 3 + k]! * w1 + h[o + i * 3 + 3 + k]! * w2 + h[o + k3 * 3 + k]! * w3) * w * (k === 1 && n === 'sprint' ? 0.75 : 1);
  }
}

/** Gestes tenus tant que l'état les demande. */
export type Geste = 'saluer' | 'guider' | 'pousser' | 'danser' | 'parler' | 'reparer' | 'choc' | 'capot' | 'pont' | 'caresser' | 'dormir' | null;
/** Gestes joués une fois, voir `Humain.jouer`. */
export type Coup = 'porte' | 'bouton' | 'pousser_porte' | 'prendre' | 'prendre_gros' | 'poser' | 'poser_gros' | 'boire' | 'relever' | 'berge';
export interface Volant { /** centre, dans le repère du personnage */ centre: V; /** axe pointant vers le conducteur */ axe: V; rayon: number; /** angle en radians, positif vers la droite */ angle: number; /** avertisseur tenu */ corne?: boolean }
/** Jambe presque tendue : au-delà, le bassin descend. */ const TENDUE = 0.9965;
/** Part du pied remise à plat au milieu de l'appui : la course captée reste sur l'avant du pied. */ const PLAT = 0.85;
/** À 2,7 m/s, la marche du jeu, les prises tiennent du footing : le pied remonte d'autant moins derrière. */ const CALME = 0.45;
export interface EtatHumain {
  /** vers l'avant, m/s, négatif pour reculer */ vitesse: number; /** vers la droite, m/s */ lateral: number; accroupi: boolean; assis: boolean; /** hauteur du siège au-dessus de l'origine */ siege: number; /** pavillon au-dessus de l'origine, 0 si le ciel est libre */ plafond: number; volant: Volant | null; geste: Geste; /** point visé par le geste (moteur, animal), repère du personnage */ cible: V | null; /** mains amenées de part et d'autre d'un objet, repère du personnage (vue à la première personne) */ saisie: { g: V | null; d: V | null; /** petit objet : direction des doigts et normale de la paume */ x?: V; n?: V; /** feuille de papier : sa droite, son haut et sa face lue */ feuille?: [V, V, V] } | null; /** objet tenu : 'petit' d'une main, 'gros' ou vrai à deux mains */ porte: boolean | 'petit' | 'gros'; /** largeur de l'objet tenu */ largeur: number;
  /** regard : lacet et tangage relatifs au corps, radians */ lacet: number; tangage: number; premierePersonne: boolean; /** en l'air */ saut: boolean; /** nage, d'après la physique */ nage: boolean; /** allongé dans une toile suspendue */ creux: boolean; /** pédales, dans le repère du corps : centres des patins déjà enfoncés, dans l'ordre débrayage, frein, accélérateur ; appuis de 0 à 1 */ pedales?: { p: [V, V, V]; appui: [number, number, number] } | null; /** profondeur des pieds sous la surface, mètres ; 0 au sec */ eau: number; /** vitesse verticale dans l'eau, m/s */ vy: number; /** sur un socle tournant (vestiaire) : les pieds suivent la rotation au lieu de refaire des pas */ socle: boolean; /** hauteur de la couchette pour dormir allongé */ lit: number; /** portière tenue : poignée dans le repère du corps, côté de la main, force de 0 à 1 */ poignee?: { p: V; cote: -1 | 1; w: number; dedans: boolean } | null; /** le joueur veut déjà bouger : monter ou descendre s'achève au plus vite */ presse?: boolean; /** hauteur du terrain et des marches dans le monde ; sans elle, sol plat */ sol: Sol | null;
}
export const etatNeutre = (): EtatHumain => ({ vitesse: 0, lateral: 0, accroupi: false, assis: false, siege: 0.45, plafond: 0, volant: null, geste: null, cible: null, saisie: null, porte: false, largeur: 0.4, lacet: 0, tangage: 0, premierePersonne: false, saut: false, nage: false, eau: 0, vy: 0, socle: false, lit: 0, creux: false, sol: null });

const D = Math.PI / 180, S = ['.L', '.R'] as const;
/** Appuis des clips qui ne les portent pas, relevés sur la vitesse de la pointe du pied. */
const APPUIS: Record<string, [[number, number], [number, number]]> = { marche_fiere: [[0.05, 0.56], [0.55, 0.56]], accroupi_marche: [[0.08, 0.42], [0.53, 0.55]] };
/** Rotation qui mène de b à a, en vecteur (axe multiplié par l'angle). */
const ecart = (a: ArrayLike<number>, b: ArrayLike<number>, o: number): V => { const q = mulQ(a, conjQ(b, o), o, 0), g = q[3] < 0 ? -1 : 1, l = Math.hypot(q[0], q[1], q[2]), k = l < 1e-6 ? 2 : (2 * Math.atan2(l, Math.abs(q[3]))) / l; return [q[0] * k * g, q[1] * k * g, q[2] * k * g]; };
const orthon = (x: V, n: V): V => nor(add(n, x, -dot(n, x)));
interface Transit { t: number; d: number; hip: V; pieds: [V, V]; cap: number; premier: number; loin: number }
interface Coulant { n: string; t: number; w: number; coup: boolean; cible: V | null; largeur: number; fin: boolean }
/** Pente des épaules au repos, en radians : la pose du modèle les porte à l'horizontale. */ const PENTE = 0.085;
export class Animateur {
  readonly repere = new Repere(); readonly pieds_ = new Pieds(); private vz = 0; private vx = 0; private az = 0; private ax = 0; private penche: [number, number] = [0, 0]; private vire: [number, number] = [0, 0]; private om: [number, number] = [0, 0]; private capA = 0; private marchait = false; /** allure affichée : elle rejoint la vitesse avec l'inertie d'un corps */ private sz: [number, number] = [0, 0]; private sx: [number, number] = [0, 0]; private part: [number, number] = [0, 0]; private haut: [number, number] = [0, 0]; private cle = ''; private vyAir = 0; private laV = 0; private taV = 0;
  /** Raccord à inertie : au changement d'état, l'écart avec l'ancienne pose s'éteint en gardant son élan. */ private av1: Float32Array; private av2: Float32Array; private dtA = 1 / 60; private ec: Float32Array; private ecV: Float32Array; private ecR = [0, 0, 0, 0, 0, 0]; private raccorde = 0; private rac1: V = [0, 0, 0]; private rac2: V = [0, 0, 0];
  private appui = 0; private appuiBut = 0; private appuiT = 3; private coupOeil = 0; private coupOeilT = 4;
  private etaitAssis = false; private debut = true; private tr: Transit | null = null; private hipM: V = [0, 0, 0]; private piedsM: [V, V] = [[0, 0, 0], [0, 0, 0]]; private capM = 0; private origM: V = [0, 0, 0]; private piedAssis: [V, V] | null = null; private enAir = false; private res = 0; private resV = 0; private couche = 0;
  private coulants: Coulant[] = []; private saisi = [0, 0]; private pris: [V, V] = [[0, 0, 0], [0, 0, 0]]; private jante = [{ o: 0, t: -1, a: 0, b: 0 }, { o: 0, t: -1, a: 0, b: 0 }]; private flot = 0; /** remise progressive sur les pieds en sortant de l'eau */ private sec = 1; private vn = 0; private phaseN = 0; private vyl = 0; private pn: PoseNage | null = null; private qn: Q = [0, 0, 0, 1]; private plouf = 1; private nageait = false; private gue = 0; private petit = 0; private avantBras = 0; private dernier: Volant | null = null; private raccord: [V, V] | null = null; suspendu = false;
  private poids = new Map<string, number>(); private phases = new Map<string, number>(); private acc: Float32Array; private t = Math.random() * 20; private pas = Math.random(); private lac = 0; private tan = 0; private bras = [0, 0]; private tenue = 0; private volant = 0; /** main droite sur le moyeu, de 0 à 1 */ private corne = 0; private salut = 0; private guide = 0; private paume: Record<string, V> = {}; private graine = Math.random();
  readonly yeux: { l: number; t: number } = { l: 0, t: 0 }; private cible = { l: 0, t: 0, z: 0 }; private depuis = 0; ecartBras = 0; demarche = 0; private relache = 0; private serre = 0;
  constructor(private sq: Squelette, readonly clips: Clips) { this.acc = new Float32Array(sq.n * 4); this.av1 = new Float32Array(sq.n * 4); this.av2 = new Float32Array(sq.n * 4); this.ec = new Float32Array(sq.n * 3); this.ecV = new Float32Array(sq.n * 3); }
  /** À rappeler quand la morphologie change. */
  forme() { const s = this.sq; for (const c of S) { const w = s.r(s.idx['wrist' + c]!), a = s.r(s.idx['finger2-1' + c]!), b = s.r(s.idx['finger5-1' + c]!); this.paume[c] = nor(c === '.L' ? cross(sub(a, w), sub(b, w)) : cross(sub(b, w), sub(a, w))); } }

  /** Geste à deux en cours. Son instant vient de l'heure du serveur, à chaque image : les deux et ceux qui regardent voient la même chose. */
  private em: { n: string; t: number; buste: boolean } | null = null;
  duo(n: string | null, t = 0, buste = false) { if (!n) { this.em = null; return; } const c = 'e:' + n; if (this.em?.n === c) this.em.t = t; else { this.em = { n: c, t, buste }; void this.clips.emote(n); } }
  /** Celui avec qui il se joue : les mains se rejoignent à mi-chemin, quelles que soient les tailles. */ ami: Animateur | null = null;
  /** paumes et épaules dans le monde, avant de les rapprocher de l'autre */ private bouts: Partial<Record<Bout, V>> = {}; private elans: Partial<Record<Bout, V>> = {}; private boutsT = -1; /** sommet du crâne, dans le monde */ private sommet = 0; /** de l'épaule à la paume, bras presque tendu */ private allonge = 0.6; /** paumes une fois tout réglé : le second à passer dans l'image rejoint exactement la main du premier */ private fins: Partial<Record<Bout, V>> = {}; private finT = -1;
  /** Geste à deux visible, et son instant. */
  get enDuo(): { n: string; t: number } | null { return this.em && this.clips.def.has(this.em.n) ? { n: this.em.n.slice(2), t: this.em.t } : null; }

  /** Joue un geste une fois. `cible` : point visé, repère du personnage. Renvoie sa durée en secondes. */
  jouer(n: Coup, o: { cible?: V; largeur?: number } = {}): number { for (const c of this.coulants) if (c.coup) c.fin = true; this.coulants.push({ n, t: 0, w: 0, coup: true, cible: o.cible ?? null, largeur: o.largeur ?? 0.4, fin: false }); return GESTES[n]!.d; }
  get enGeste() { return this.coulants.find((c) => c.coup && !c.fin)?.n ?? null; }
  /** Vrai pendant qu'il monte, descend, s'assoit ou se lève. */
  get enTransit() { return !!this.tr; }

  animer(dt: number, e: EtatHumain) {
    const s = this.sq, C = this.clips; this.t += dt; this.pasT = dt; [this.vz, this.az] = ressort(this.vz, this.az, e.vitesse, 20, dt); [this.vx, this.ax] = ressort(this.vx, this.ax, e.lateral, 20, dt); const v = Math.hypot(this.vz, this.vx), hanche = s.repos[1]!, but = new Map<string, number>(), met = (n: string, w: number) => { if (w > 0.001) but.set(n, (but.get(n) ?? 0) + w); };
    { const c = this.repere.cap, t = dt > 0 && !this.debut ? angle(c - this.capA) / dt : 0; this.capA = c; this.om = ressort(...this.om, borne(t, -8, 8), 9, dt); }
    if (e.assis !== this.etaitAssis) this.basculer(e); if (this.tr) { this.tr.t += (dt / this.tr.d) * (e.presse ? 3 : 1); if (this.tr.t >= 1) { this.tr = null; this.pieds_.oublier(); if (e.assis) this.raccord = S.map((c) => s.p(s.idx['foot' + c]!)) as [V, V]; } } const tr = this.tr, as = tr ? (e.assis ? doux(0.3, 0.85, tr.t) : 1 - doux(0.1, 0.62, tr.t)) : e.assis ? 1 : 0;
    let volte = false; if (e.saut && !this.enAir) this.vyAir = e.vy || 2;
    if (this.debut) { this.sz = [this.vz, 0]; this.sx = [this.vx, 0]; } this.part = ressort(...this.part, doux(0.05, 0.6, v), 15, dt); /* à l'arrêt, l'allure reste celle d'avant pendant que le corps se pose */ if (v > 0.05 && this.part[0] < 0.03) { this.sz = [this.vz, this.az]; this.sx = [this.vx, this.ax]; } else if (v > 0.5 && this.vz * this.sz[0] + this.vx * this.sx[0] < -0.3 * v * Math.hypot(this.sz[0], this.sx[0])) { this.sz = [this.vz, 0]; this.sx = [this.vx, 0]; volte = true; /* demi-tour : l'allure change de sens d'un coup, la pose s'y raccorde par inertie */ } else if (v > 0.25) { this.sz = ressort(...this.sz, this.vz, 15, dt); this.sx = ressort(...this.sx, this.vx, 15, dt); } else { this.sz[1] = this.sx[1] = 0; }
    const vs = Math.hypot(this.sz[0], this.sx[0]), va = vs + 0.04, cz = this.sz[0] / va, cx = this.sx[0] / va, /* */ m = borne(this.part[0]) * doux(0.02, 0.35, vs);
    /** Allure continue, réglée par la vitesse et la direction réelles : marche, trot, sprint, recul, pas de côté. */
    const allure = (w: number) => { const f = borne(this.demarche), n = cz * cz + cx * cx || 1, av = (cz > 0 ? (cz * cz) / n : 0) * w, ar = (cz < 0 ? (cz * cz) / n : 0) * w, co = ((cx * cx) / n) * w, c = doux(0.9, 2.2, vs), /* trot capté à 1,5 m/s, footing à 3,7, course à 4,9 : chaque allure reste près de sa vitesse */ j = borne((vs - 1.7) / 1.5), q = doux(3.4, 4.9, vs), b = doux(0.8, 1.4, vs), d = cx > 0 ? 'd' : 'g'; met('pas_av', av * (1 - c) * (1 - f)); met('marche_fiere', av * (1 - c) * f); met('trot_av', av * c * (1 - j)); met('jog_av', av * c * j * (1 - q)); met('course_av', av * c * j * q); met('pas_ar', ar * (1 - b)); met('trot_ar', ar * b); met('pas_' + d, co * (1 - b)); met('trot_' + d, co * b); };
    const E = this.em, emo = E && E.t >= 0 && C.def.has(E.n) && !(e.assis || tr || e.nage || e.saut || e.accroupi || e.porte || this.suspendu || v > 0.35 || (!C.def.get(E.n)!.boucle && E.t >= C.def.get(E.n)!.d - 0.12)) ? E : null; if (!emo) { this.ami = null; this.bouts = {}; this.recul = [0, 0]; }
    if (emo) met(emo.n, 1); else if (tr) { met(e.volant || this.volant > 0.02 ? 'conduite' : 'assis', as); met('debout', 1 - as); }
    else if (e.assis) met(e.volant ? 'conduite' : e.geste === 'parler' ? 'assis_parle' : 'assis', 1);
    else if (e.nage) met('debout', 1); else if (e.saut) { const g = doux(0.8, 2.4, v) * 0.7, /* en retombant, les jambes se tendent vers le sol ; une longue chute garde la pose de vol */ r = doux(-3, 4.4, -this.vyAir) * (1 - doux(6.5, 9, -this.vyAir)) * 0.88; met('saut', (1 - g) * (1 - r)); met('debout', (1 - g) * r); allure(g); }
    else if (e.geste === 'danser' && v < 0.3) met('danse', 1); else if (e.geste === 'pousser') met('pousse', 1); else if (e.geste === 'reparer' && v < 0.3) met('repare', 1); else if (e.geste === 'choc') met('choc', 1);
    else if (e.accroupi) { met('accroupi', 1 - m); met('accroupi_marche', m); }
    else { met(e.geste === 'parler' ? 'attente_parle' : 'debout', 1 - m); allure(m); }
    // les allures glissent d'elles-mêmes avec la vitesse ; un changement d'état se raccorde par inertie
    const posee = !tr && !e.assis, cle = !posee ? 'assis' : emo ? emo.n : e.nage ? 'nage' : e.saut ? 'saut' : ['danse', 'pousse', 'repare', 'choc'].find((n) => but.has(n)) ?? (e.accroupi ? 'bas' : e.geste === 'parler' ? 'parle' : 'debout'), change = (cle !== this.cle || volte) && posee && this.cle !== 'assis'; this.cle = cle;
    this.poids = but; let som = 0; for (const w of but.values()) som += w; som ||= 1; for (const n of [...this.phases.keys()]) if (!but.has(n)) this.phases.delete(n);
    // la foulée couvre exactement la distance parcourue : cadence et longueur se partagent l'écart avec le clip
    let lz = 0, Dm = 0, pc = 0, echelle = 1; for (const [n, w] of this.poids) { const c = C.def.get(n)!; if (c.v > 0.5) { const l = w * c.v * hanche * c.d; lz += l; Dm += w * c.d; pc += w; } }
    if (pc > 0) {
      const l = lz / pc; Dm /= pc; const ratio = (Math.max(0, this.vz * cz + this.vx * cx) * Dm) / Math.max(l, 0.05), taux = borne(Math.max(ratio ** 0.4, ratio / 1.5), 0.62, 1.9); echelle = borne(ratio / taux, 0, 1.55);
      // premier pas : le pied resté en arrière part d'abord
      if (!this.marchait && !e.saut) { const r = (c: string) => { const p = s.p(s.idx['foot' + c]!); return p[0] * this.vx + p[2] * this.vz; }; this.pas = r('.L') < r('.R') ? 0.54 : 0.05; } this.marchait = true;
      this.pas = (this.pas + (taux / Dm) * dt * doux(0.01, 0.2, v) * (e.saut ? 0.4 : 1)) % 1;
    } else if (this.part[0] < 0.1) this.marchait = false;
    this.acc.fill(0); const hip: V = [0, 0, 0];
    for (const [n, w] of this.poids) { const c = C.def.get(n)!, p = c.v > 0.5 ? this.pas * c.d : (this.phases.get(n) ?? (c.boucle ? this.graine * c.d : 0)) + dt * (0.92 + this.graine * 0.16); if (c.v <= 0.5) this.phases.set(n, p); C.cumuler(n, emo && n === emo.n ? emo.t : p, w / som, this.acc, hip); }
    // geste du buste : les jambes restent celles de l'attente, pieds plantés, cuisses d'aplomb sous le bassin
    if (emo?.buste) { if (!this.jambier.length) this.jambier = s.noms.map((n) => /^(upperleg|lowerleg|foot|toe)/.test(n)); const o = this.acc, l = Math.hypot(o[0]!, o[1]!, o[2]!, o[3]!) || 1, b = mulQ(conjQ([o[0]! / l, o[1]! / l, o[2]! / l, o[3]! / l]), C.repos(0)); for (let i = 0; i < s.n; i++) if (this.jambier[i]) { const q = /^upperleg01/.test(s.noms[i]!) ? mulQ(b, C.repos(i)) : C.repos(i); for (let j = 0; j < 4; j++) o[i * 4 + j] = q[j]!; } hip[0] = hip[2] = 0; hip[1] = Math.min(0, hip[1]) * 0.6; }
    s.local.set(this.acc); for (let i = 0; i < s.n; i++) { const o = i * 4, l = Math.hypot(this.acc[o]!, this.acc[o + 1]!, this.acc[o + 2]!, this.acc[o + 3]!) || 1; for (let j = 0; j < 4; j++) s.local[o + j] = this.acc[o + j]! / l; }
    s.racine[0] = hip[0] * hanche; s.racine[1] = hip[1] * hanche; s.racine[2] = hip[2] * hanche; this.taille = hanche;
    // à deux, les déplacements se font à l'échelle du couple, sinon le grand et le petit se croisent trop près ou trop loin
    { const D = emo && !emo.buste && this.ami ? C.def.get(emo.n) : undefined; if (D?.bassin) { const w = (this.poids.get(emo!.n) ?? 0) / som, k = (hanche + this.ami!.taille) / 2 / D.bassin[1], f = (k * D.bassin[0]) / hanche - 1; s.racine[0] += s.racine[0] * f * w; s.racine[2] += (s.racine[2] * f - ((D.ecart ?? 0) / 2) * (k - 1)) * w; } }
    // prise lâchée : le bras retombe au lieu de rester tendu vers une main qui n'est plus là
    { const D = emo && !emo.buste ? C.def.get(emo.n) : undefined; if (D?.lache) for (const [m, a, b, f] of D.lache) { const t = D.boucle ? ((emo!.t % D.d) + D.d) % D.d : emo!.t, x = doux(a, a + 0.5, t) * (1 - doux(b - 0.5, b, t)) * f; if (x > 0.005) this.brasSouple(m === 'md' ? '.R' : '.L', x); } }
    // au petit trot les coudes restent souples ; ils ne se ferment qu'en courant vraiment
    const co = ((this.poids.get('trot_av') ?? 0) + (this.poids.get('trot_ar') ?? 0)) / som; if (co > 0.01) for (const c of S) { const i = s.idx['lowerarm01' + c]!; s.poserLocal(i, slerpQ(s.local, C.repos(i), co * 0.5, i * 4)); }
    // attente détendue : la garde du clip d'origine est resserrée, jambes presque droites, bras le long du corps, doigts souples
    const w = ((this.poids.get('attente_parle') ?? 0) * 0.7) / som, wd = (this.poids.get('debout') ?? 0) / som;
    if (w > 0.01) {
      const vers = (n: string, q: Q, k: number) => { const i = s.idx[n]!; s.poserLocal(i, slerpQ(s.local, q, k * w, i * 4)); }, p = this.appui * 0.05 + Math.sin(this.t * 0.42 + this.graine * 9) * 0.01;
      vers('root', axe(0, 0, 1, p * 0.6), 0.85); for (const n of ['spine05', 'spine04', 'spine03']) vers(n, axe(0, 0, 1, -p * 0.4), 0.7); for (const n of ['spine02', 'spine01', 'neck01', 'neck02', 'head']) vers(n, axe(0, 0, 1, -p * 0.2), 0.75);
      for (const c of S) { const g = c === '.L' ? -1 : 1; vers('upperleg01' + c, mulQ(axe(0, 1, 0, g * 0.1), axe(0, 0, 1, g * -0.045 - p * 0.6)), 0.9); vers('upperleg02' + c, [0, 0, 0, 1], 0.9); vers('lowerleg01' + c, axe(1, 0, 0, 0.045), 0.9); vers('lowerleg02' + c, [0, 0, 0, 1], 0.9); vers('foot' + c, mulQ(axe(0, 1, 0, g * 0.06), axe(0, 0, 1, g * 0.045)), 0.9); }
      this.relache = w; hip[0] *= 1 - w; hip[2] *= 1 - w; s.racine[0] = hip[0] * hanche + this.appui * 0.034 * w; s.racine[2] = hip[2] * hanche; s.racine[1] -= (0.006 + Math.abs(this.appui) * 0.007) * w;
    } else this.relache = 0;
    // debout : le poids passe lentement d'une jambe à l'autre par-dessus l'attente capturée
    if (wd > 0.01) { const p = this.appui * (0.045 - 0.025 * this.droit) * wd; this.tour('root', axe(0, 0, 1, p)); for (const n of ['spine05', 'spine04', 'spine03']) this.tour(n, axe(0, 0, 1, -p * 0.4)); s.racine[0] += this.appui * 0.03 * wd; s.racine[1] -= Math.abs(this.appui) * 0.006 * wd; }
    // en l'air, les genoux montent au sommet du saut et se tendent vers le sol
    if (e.saut) { const h = 1 - 0.75 * borne(Math.abs(this.vyAir) / 3.5); for (const c of S) { const g = c === '.L' ? 1 : 0.55; this.tour('upperleg01' + c, axe(1, 0, 0, -0.42 * h * g)); this.tour('lowerleg01' + c, axe(1, 0, 0, 0.6 * h * g)); } }
    this.raccorder(change, dt);
    // carrure et embonpoint : les bras s'écartent du torse
    if (this.ecartBras > 0) for (const c of S) { const i = s.idx['upperarm01' + c]!; s.poserLocal(i, mulQ(axe(0, 0, 1, (c === '.L' ? -1 : 1) * this.ecartBras), s.local, 0, i * 4)); }
    this.vivre(dt, e); s.directe();
    // la réception d'un saut fléchit les genoux
    if (e.saut) this.vyAir += ((e.vy || (this.enAir ? -3.4 : 2)) - this.vyAir) * (1 - Math.exp(-dt * 25)); if (this.enAir && !e.saut && !e.nage) { this.choc = borne(this.vyAir * 0.62, -3.2, -0.3); this.pieds_.atterrir(this.pointesM); } this.enAir = e.saut; for (let r = dt; r > 1e-6; r -= 0.004) { const d = Math.min(r, 0.004), i = this.choc * (1 - Math.exp(-d * 28)); this.choc -= i; this.resV += i; this.resV += (-130 * this.res - 19 * this.resV) * d; this.res = borne(this.res + this.resV * d, -0.26, 0.04); }
    const mouv = borne(pc / som), appuis = this.appuis(som), pg = this.corps(dt, e, mouv), libre = !!(this.poids.get('danse') || this.poids.get('repare') || this.poids.get('pousse') || this.poids.get('choc')) || (!!emo && !emo.buste) || e.saut || this.flot > 0.4 || e.socle || this.suspendu, haut = s.idx.root! * 3;
    if (this.flot > 0.4) this.sec = 0; else this.sec += (1 - this.sec) * (1 - Math.exp(-dt * 7)); if (this.sec < 0.995) for (const k of Object.keys(pg) as (keyof PoseGeste)[]) if (typeof pg[k] === 'number') (pg as unknown as Record<string, number>)[k] = (pg[k] as number) * this.sec;
    if (tr) this.transiter(tr, e, hanche);
    else if (e.assis) { const d = e.siege + 0.095 * hanche - s.pos[1]!; s.racine[1] += d; s.racine[2] -= s.pos[2]!; this.pencher(pg, 0.75, false); s.directe(); this.tasser(dt, e); this.pieds(dt); this.pedaler(dt, e); this.piedAssis = S.map((c) => s.p(s.idx['foot' + c]!)) as [V, V]; this.pieds_.oublier(); }
    else {
      if (!e.nage) { let b = 1e9; for (const c of S) for (const o of ['foot', 'toe2-1']) { const i = s.idx[o + c]!; b = Math.min(b, s.pos[i * 3 + 1]! - s.repos[i * 3 + 1]!); } /* en vol pendant la course, la hauteur reste celle du dernier appui */ if (this.debut) this.haut = [-b, 0]; else if (mouv < 0.5 || e.saut || appuis[0] || appuis[1]) this.haut = ressort(...this.haut, -b, e.saut || change ? 30 : 22, dt); s.racine[1] += this.haut[0]; s.directe(); }
      this.sens = [cx, cz, doux(0.15, 0.6, mouv)]; this.enAvant += ((this.poids.has('accroupi_marche') ? 0 : doux(0.75, 0.96, cz)) * mouv - this.enAvant) * (1 - Math.exp(-dt * 6)); const sansSol = libre || this.couche > 0.3; if (sansSol) { this.droit = 0; this.pieds_.oublier(); this.talonNeuf = true; } else {
        const P = this.pieds_, bas = this.poids.has('accroupi_marche'), ap = P.calculer(s, this.repere, { mouv, dx: cx, dz: cz, echelle, cx: bas ? 0 : cx, cz: bas ? 1 : cz, appuis, vite: borne(v / 4), actif: 1, plat: [this.milieu[0] * PLAT, this.milieu[1] * PLAT], attaque: [this.attaque[0] * this.enAvant, this.attaque[1] * this.enAvant], pointe: 0.33 - 0.5 * doux(2.8, 4.2, v), calme: CALME * doux(1.9, 2.6, v) * (1 - doux(2.8, 4.2, v)) * this.enAvant }, dt, e.sol, mouv > 0.05 ? 1 : 1 + pg.bas);
        const retard = borne(ap.reduce((x, y) => x + y.lacet, 0) / 2, -0.6, 0.6) * 0.55 * (1 - mouv); this.tourner(retard); this.pencher(pg, 1, true);
        { const b = wd * (1 - doux(0.02, 0.35, mouv)) * (1 - doux(0.02, 0.12, Math.abs(this.res))); this.droit += (b - this.droit) * (1 - Math.exp(-dt * (b < this.droit ? 14 : 5))); } s.racine[1] += P.hauteur + this.res - pg.bas * hanche; s.racine[2] += (pg.av - 0.025 * this.droit) * hanche; if (this.droit > 0.002) this.tour('spine05', axe(1, 0, 0, -0.028 * this.droit)); s.directe(); this.poserPieds(ap, pg.bas); this.orteils(P.aplati); this.talonNeuf = false;
      }
      this.jambes(sansSol, dt); if (emo && !emo.buste) { this.ecarter(dt); this.semelles(); if (e.sol) this.epouser(e.sol); }
    }
    void haut; if (this.couche > 0.01) this.allonger(e); this.nager(dt, e, v, hanche); this.memoriser();
    this.repos(); this.omoplates(); this.brasNage(e); this.gestes(dt, e); this.mainsGeste(e); if (emo) { this.toucher(); this.seRegarder(e.premierePersonne); this.finT = emo.t; for (const [i, k] of S.entries()) this.fins[i ? 'md' : 'mg'] = this.repere.vers(this.creux(k).p); } else if (len(this.vers2) > 2e-3) this.seRegarder(true); this.regard();
  }
  private jambier: boolean[] = [];
  /** Emote de tout le corps : un pied près du sol s'y pose à plat, talon et pointe ; l'inclinaison laissée par la capture disparaît. */
  private semelles() {
    const s = this.sq, but: [V, Q][] = [], W: number[] = []; let trop = 0; for (const c of S) {
      const f = s.idx['foot' + c]!, t = s.idx['toe2-1' + c]!, rf = s.r(f), rt = s.r(t), T0 = sub(rt, rf), H0: V = [0, -rf[1], -Math.abs(T0[2]) * 0.38], B0: V = [T0[0], -rf[1], T0[2]], q = s.q(f), P = s.p(f), bas = (k: Q) => Math.min(rotQ(k, H0)[1], rotQ(k, B0)[1]), y = P[1] + bas(q), up = rotQ(q, [0, 1, 0])[1], w = (1 - doux(0.02, 0.14, y)) * (1 - doux(0.1, 1.05, Math.acos(borne(up, -1, 1))));
      const av = rotQ(q, [0, 0, 1]), q1 = slerpQ(q, axe(0, 1, 0, Math.atan2(av[0], av[2])), w); /* autour de la pointe : le pied ne glisse pas */ const pt = add(P, rotQ(q, B0)), b1 = rotQ(q1, B0), ch: V = [pt[0] - b1[0], 0, pt[2] - b1[2]]; ch[1] = Math.max(0, y * (1 - w)) - bas(q1); but.push([ch, q1]); W.push(w);
      const h = s.p(s.idx['upperleg01' + c]!), k = s.idx['lowerleg01' + c]!, lg = (len(sub(s.r(k), s.r(s.idx['upperleg01' + c]!))) + len(sub(rf, s.r(k)))) * TENDUE, r2 = (h[0] - ch[0]) ** 2 + (h[2] - ch[2]) ** 2; if (w > 0.5) trop = Math.max(trop, h[1] - ch[1] - Math.sqrt(Math.max(0.01, lg * lg - r2)));
    }
    trop = 0.006 * Math.log(1 + Math.exp(Math.min(trop, 0.2) / 0.006)); if (trop > 1e-4) { s.racine[1] -= trop; s.directe(); }
    S.forEach((c, i) => { this.membre('leg', c, but[i]![0], this.pli('leg', c, but[i]![0], rotQ(but[i]![1], [0, 0, 0.04])), but[i]![1], 1); s.directe(s.idx['foot' + c]!); }); this.orteils(W);
  }
  /** Emote de tout le corps sur un terrain en pente : chaque pied trouve son sol. */
  private epouser(sol: NonNullable<EtatHumain['sol']>) {
    const s = this.sq, y0 = this.repere.vers([0, 0, 0])[1], h = (x: number, z: number) => { const w = this.repere.vers([x, 0, z]); return borne(sol(w[0], w[2]) - y0, -0.5, 0.5); };
    const d = S.map((c) => { const f = s.p(s.idx['foot' + c]!); return h(f[0], f[2]); }), b = Math.min(d[0]!, d[1]!); if (Math.abs(d[0]!) + Math.abs(d[1]!) < 0.006) return;
    const but = S.map((c) => { const i = s.idx['foot' + c]!; return { p: s.p(i), q: s.q(i) }; }); s.racine[1] += b; s.directe(); S.forEach((c, i) => { const f = but[i]!, v: V = [f.p[0], f.p[1] + d[i]!, f.p[2]]; this.membre('leg', c, v, this.pli('leg', c, v, rotQ(f.q, [0, 0, 0.04])), f.q, 1); });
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
  /** direction du pas et part de déplacement */ private sens: V = [0, 1, 0];
  /** levée du talon de chaque pied et sa vitesse */ private talon: [number, number][] = [[0, 0], [0, 0]]; private pasT = 0.016; private talonNeuf = true;
  /** part de la pose debout, immobile : jambes tendues, bassin au-dessus des pieds */ private droit = 0;
  private poserPieds(l: Appui[], bas: number) {
    const s = this.sq, leve = Math.max(0, bas - 0.3) * 1.7; let trop = -1;
    const m = l.map((a, i) => { const c = S[i]!, f = s.idx['foot' + c]!, t = s.idx['toe2-1' + c]!, br = rotQ(a.q, sub(s.r(t), s.r(f))); let q = a.q, ch = a.cheville; if (leve > 0.01) { const x = rotQ(axe(0, 1, 0, a.lacet), [1, 0, 0]), T = axe(x[0], x[1], x[2], leve), pt = add(ch, br), v = rotQ(T, [-br[0], -br[1], -br[2]]); q = mulQ(T, q); ch = add(pt, v); } const h = s.p(s.idx['upperleg01' + c]!), k = s.idx['lowerleg01' + c]!, lg = (len(sub(s.r(k), s.r(s.idx['upperleg01' + c]!))) + len(sub(s.r(f), s.r(k)))) * (TENDUE + 0.0007 * this.droit - 0.0085 * this.sens[2] /* en marchant, le genou garde de la souplesse */);
      // jambe trop courte pour l'enjambée, en marchant : le talon se lève sur la pointe
      { const ex = len(sub(ch, h)) - lg, le = 0.012 * Math.log(1 + Math.exp(ex / 0.012)), derriere = (h[0] - ch[0]) * this.sens[0] + (h[2] - ch[2]) * this.sens[1], /* seule la jambe laissée derrière pousse sur la pointe ; à l'arrêt, le talon reste au sol et c'est le bassin qui descend */ v0 = borne(0.75 * (1 - Math.exp(-le / (len(br) * 0.55))), 0, 0.75) * Math.max(doux(0.04, 0.3, derriere / lg) * this.sens[2], this.pieds_.recu), T1 = (this.talon[i] = this.talonNeuf ? [v0, 0] : ressort(...this.talon[i]!, v0, 65, this.pasT)), t = borne(T1[0], 0, 0.75); if (t > 0.004) { const x = rotQ(axe(0, 1, 0, a.lacet), [1, 0, 0]), T = axe(x[0], x[1], x[2], t), pt = add(ch, rotQ(q, sub(s.r(s.idx['toe2-1' + c]!), s.r(f)))), v = rotQ(T, sub(ch, pt)); q = mulQ(T, q); ch = add(pt, v); } }
      const r2 = (h[0] - ch[0]) ** 2 + (h[2] - ch[2]) ** 2; trop = Math.max(trop, h[1] - ch[1] - Math.sqrt(Math.max(0.01, lg * lg - r2))); return { q, ch, a }; });
    { const d = trop > 0.12 ? trop : 0.008 * Math.log(1 + Math.exp(trop / 0.008)), /* le bassin descend sans cassure */ w = this.droit * (1 - doux(0, 0.06, bas)); /* debout sans bouger, il remonte aussi : la jambe d'appui se tend */ trop = d + (Math.max(trop, -0.05) - d) * w; }
    if (Math.abs(trop) > 1e-4) { s.racine[1] -= Math.min(trop, 0.3); s.directe(); }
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
  /** Pieds posés d'après les clips en cours : la fenêtre d'appui suit le mélange. */
  /** Pied remis à plat, les orteils le suivent : la pointe de la chaussure ne rebique pas. */
  private orteils(w: readonly number[]) { const s = this.sq; S.forEach((c, i) => { if (w[i]! < 0.01) return; const O = (this.doigtsPied[i] ??= s.noms.flatMap((n, j) => (/^toe\d-\d/.test(n) && n.endsWith(c) ? [j] : []))); for (const o of O) s.poserLocal(o, slerpQ([s.local[o * 4]!, s.local[o * 4 + 1]!, s.local[o * 4 + 2]!, s.local[o * 4 + 3]!], [0, 0, 0, 1], w[i]!)); if (O.length) s.directe(Math.min(...O)); }); }
  private doigtsPied: number[][] = [];
  /** avancée dans l'appui de chaque pied : 0 au contact, 1 au milieu, 0 au départ */ private milieu: [number, number] = [0, 0]; /** approche du sol : 1 au contact du talon, 0 une fois le pied à plat */ private attaque: [number, number] = [0, 0]; private enAvant = 0;
  private appuis(som: number): [number, number] {
    this.milieu = [0, 0]; this.attaque = [0, 0];
    const r: [number, number] = [0, 0], /* plus on court vite, moins le pied reste au sol */ tr = 1 - 0.24 * doux(1.4, 2.8, Math.hypot(this.vz, this.vx)); for (const i of [0, 1] as const) { let x = 0, y = 0, d = 0, p = 0; for (const [n, w] of this.poids) { const c = this.clips.def.get(n)!, a = (c.a ?? APPUIS[n])?.[i]; if (!(c.v > 0.5) || !a) continue; x += Math.cos(a[0] * 2 * Math.PI) * w; y += Math.sin(a[0] * 2 * Math.PI) * w; d += a[1] * w * (n.startsWith('trot') ? tr : 1); p += w; }
      if (p / som < 0.01) continue; const u = (((this.pas - Math.atan2(y, x) / (2 * Math.PI)) % 1) + 1) % 1; d /= p; { const w = u > 0.5 ? u - 1 : u; this.attaque[i] = doux(-0.26, -0.1, w) * (1 - doux(-0.03, 0.07, w)); } if (u < d) this.milieu[i] = Math.sin((Math.PI * u) / d); if (u < d) r[i] = doux(0, 0.06, u) * (1 - doux(d - 0.05, d, u)) + 1e-3; } return r;
  }
  private wR = 13; private basA = false;
  private raccorder(change: boolean, dt: number) {
    const s = this.sq, n = s.n, L = s.local, { ec, ecV, av1, av2 } = this;
    if (change && !this.debut) { this.raccorde = 0.9; for (let i = 0; i < n; i++) { const o = i * 4, j = i * 3, e = ecart(av1, L, o), w = ecart(av1, av2, o); for (let k = 0; k < 3; k++) { ec[j + k] = e[k]!; ecV[j + k] = borne(w[k]! / this.dtA, -14, 14); } } for (let k = 0; k < 3; k++) { this.ecR[k] = this.rac1[k]! - s.racine[k]!; this.ecR[k + 3] = borne((this.rac1[k]! - this.rac2[k]!) / this.dtA, -2, 2); } }
    if (change) this.wR = this.cle === 'debout' && this.basA ? 7.5 : 13; /* se relever prend le temps de pousser sur les jambes */ this.basA = this.cle === 'bas';
    if (this.raccorde > 0) { this.raccorde -= dt; if (this.raccorde <= 0) { ec.fill(0); ecV.fill(0); this.ecR.fill(0); } else {
      const w = this.wR, e = Math.exp(-w * dt); for (let i = 0; i < n; i++) { const j = i * 3; for (let k = j; k < j + 3; k++) { const g = ecV[k]! + w * ec[k]!; ec[k] = (ec[k]! + g * dt) * e; ecV[k] = (ecV[k]! - w * g * dt) * e; } const a = Math.hypot(ec[j]!, ec[j + 1]!, ec[j + 2]!); if (a > 1e-4) s.poserLocal(i, mulQ(axe(ec[j]!, ec[j + 1]!, ec[j + 2]!, a), L, 0, i * 4)); }
      for (let k = 0; k < 3; k++) { const r = ressort(this.ecR[k]!, this.ecR[k + 3]!, 0, w, dt); this.ecR[k] = r[0]; this.ecR[k + 3] = r[1]; s.racine[k] = s.racine[k]! + r[0]; } } }
    av2.set(av1); for (let k = 0; k < n * 4; k++) av1[k] = L[k]!; this.rac2 = this.rac1; this.rac1 = [s.racine[0], s.racine[1], s.racine[2]]; this.dtA = Math.max(dt, 1e-3);
  }
  /** Position monde du bassin et des pieds : point de départ d'un passage assis ou debout. */
  private choc = 0; private pointesM: V[] = []; private fin1 = new Float32Array(40); private fin2 = new Float32Array(40); private jE = new Float32Array(30); private jV = new Float32Array(30); private jT = 0; private libreA = false; private jOs: number[] | null = null;
  /** Quand les pieds quittent le sol, les jambes passent des appuis au clip sans à-coup, élan compris. */
  private jambes(libre: boolean, dt: number) {
    const s = this.sq, L = s.local, O = (this.jOs ??= S.flatMap((c) => ['upperleg01', 'upperleg02', 'lowerleg01', 'lowerleg02', 'foot'].map((n) => s.idx[n + c]!))), { fin1, fin2, jE, jV } = this;
    if (libre && !this.libreA && !this.debut) { this.jT = 0.6; const N = new Float32Array(40); O.forEach((b, i) => { for (let k = 0; k < 4; k++) N[i * 4 + k] = L[b * 4 + k]!; }); O.forEach((_, i) => { const e = ecart(fin1, N, i * 4), w = ecart(fin1, fin2, i * 4); for (let k = 0; k < 3; k++) { jE[i * 3 + k] = e[k]!; jV[i * 3 + k] = borne(w[k]! / this.dtA, -10, 10); } }); } this.libreA = libre;
    if (!libre) this.jT = 0; if (this.jT > 0) { this.jT -= dt; O.forEach((b, i) => { const j = i * 3; for (let k = j; k < j + 3; k++) [jE[k], jV[k]] = ressort(jE[k]!, jV[k]!, 0, 16, dt); const a = Math.hypot(jE[j]!, jE[j + 1]!, jE[j + 2]!); if (a > 1e-4) s.poserLocal(b, mulQ(axe(jE[j]!, jE[j + 1]!, jE[j + 2]!, a), L, 0, b * 4)); }); s.directe(); }
    fin2.set(fin1); O.forEach((b, i) => { for (let k = 0; k < 4; k++) fin1[i * 4 + k] = L[b * 4 + k]!; });
  }
  private memoriser() { const s = this.sq, R = this.repere; this.pointesM = S.map((c) => R.vers(s.p(s.idx['toe2-1' + c]!))); this.debut = false; this.hipM = R.vers(s.p(0)); this.piedsM = [R.vers(s.p(s.idx['foot.L']!)), R.vers(s.p(s.idx['foot.R']!))]; this.capM = R.cap; this.origM = R.vers([0, 0, 0]); }
  private contexte(c: Coulant): Parameters<typeof evaluer>[2] {
    const s = this.sq, h = s.idx.head!, r = s.r(h), k = (s.r(s.idx['eye.L']!)[1] - r[1]) * 0.35, lb = len(sub(s.r(s.idx['wrist.L']!), s.r(s.idx['upperarm01.L']!))); return { cible: c.cible, largeur: c.largeur, bras: lb, taille: r[1] / 0.91, bouche: add(s.p(h), rotQ(s.monde, [0, k, 0.1], h * 4)), epaules: [s.p(s.idx['upperarm01.L']!), s.p(s.idx['upperarm01.R']!)] };
  }
  /** Avance les gestes et renvoie ce qu'ils demandent au buste et au bassin. */
  private corps(dt: number, e: EtatHumain, mouv: number): PoseGeste {
    const L = this.coulants, tenu = e.geste && GESTES[e.geste] && !(mouv > 0.6) ? e.geste : null; if (tenu && !L.some((c) => !c.coup && c.n === tenu && !c.fin)) L.push({ n: tenu, t: 0, w: 0, coup: false, cible: null, largeur: 0.4, fin: false });
    const r: PoseGeste = { bas: 0, av: 0, pen: e.assis ? 0 : this.penche[0], tor: 0, inc: e.assis ? 0 : this.vire[0], tt: 0, mains: [null, null] };
    this.penche = ressort(...this.penche, borne(this.az * 0.016, -0.12, 0.17), 11, dt); this.vire = ressort(...this.vire, borne(-this.vz * this.om[0] * 0.016 - this.ax * 0.008, -0.13, 0.13), 9, dt);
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
  /** À deux, on se regarde : nuque et tête se tournent vers le visage de l'autre, sans se dévisser quand le corps lui tourne le dos. */ private vers2: V = [0, 0, 0]; private vers2V: V = [0, 0, 0]; private tete: V | null = null;
  private seRegarder(vu: boolean) {
    const s = this.sq, h = s.idx.head!, o = this.em ? this.ami?.tete : null, f = rotQ(s.q(h), [0, 0, 1]), p = s.p(h); this.tete = this.repere.vers(add(p, f, 0.08)); let but: V = [0, 0, 0];
    if (o && !vu) { const d = nor(sub(this.repere.depuis(o), p)), a = Math.acos(borne(dot(f, d), -1, 1)), x = cross(f, d), l = len(x), w = Math.min(a * 0.75, 0.44) * (1 - doux(1.4, 2.1, a)); if (l > 1e-4) but = [(x[0] / l) * w, (x[1] / l) * w, (x[2] / l) * w]; }
    for (const i of [0, 1, 2] as const) [this.vers2[i], this.vers2V[i]] = ressort(this.vers2[i], this.vers2V[i], but[i], 8, this.pasT); const n = len(this.vers2); if (n < 2e-3) return; const v = this.vers2;
    for (const c of ['neck01', 'neck02', 'head']) { const i = s.idx[c]!; s.poserMonde(i, mulQ(axe(v[0] / n, v[1] / n, v[2] / n, n / 3), s.monde, 0, i * 4)); s.directe(i); }
  }
  /** À deux, de près : carrures et vestes demandent de la place, chacun recule de la moitié de ce qui manque. */ private recul: [number, number] = [0, 0]; /** ce qui manque aux bras pour se joindre, en mètres */ private manque = 0; /** hauteur du bassin debout */ private taille = 0.91; private hanche: V | null = null;
  private ecarter(dt: number) {
    const s = this.sq, h = this.repere.vers(s.p(s.idx.spine03!)), o = this.ami?.hanche; this.hanche = h; let but = 0; if (o) but = borne(Math.max((this.em && this.clips.def.get(this.em.n)?.serre || 0.4) + (this.ecartBras + this.ami!.ecartBras) * 0.3 - Math.hypot(h[0] - o[0], h[2] - o[2]), 0) / 2 - Math.max(this.manque, this.ami!.manque) / 2, -0.12, 0.16); this.recul = ressort(...this.recul, but, 14, dt); if (!o || Math.abs(this.recul[0]) < 1e-3) return;
    const a = this.repere.depuis(h), b = this.repere.depuis(o), x = a[0] - b[0], z = a[2] - b[2], l = Math.hypot(x, z) || 1; s.racine[0] += (x / l) * this.recul[0]; s.racine[2] += (z / l) * this.recul[0]; s.directe();
  }
  /** À deux : pendant le contact, ma paume et la sienne vont au même point. Chacun part de sa pose captée, donc les deux s'accordent sans se parler. */
  /** vers l'intérieur du corps, depuis chaque point du dos */ private fonds: { dh?: V; db?: V } = {};
  /** de la colonne à la peau du dos, en haut et au milieu */ dosE: [number, number] = [0.1, 0.105]; /** demi-largeur du tronc à ces deux hauteurs */ flancE: [number, number] = [0.15, 0.15]; private cotes: { dh?: V; db?: V } = {};
  private toucher() { const COTE = (n: string) => (n === 'db' ? 1 : 0.4); /* le bras du dessous fait le tour par le flanc */
    const c = this.em && this.clips.def.get(this.em.n)?.contacts; if (!c) { this.ami = null; this.bouts = {}; return; } const s = this.sq, t = this.em!.t, A = this.ami;
    const noter = (n: Bout, p: V) => { const o = this.bouts[n], d = t - this.boutsT; this.elans[n] = o && d > 1e-3 && d < 0.1 ? [(p[0] - o[0]) / d, (p[1] - o[1]) / d, (p[2] - o[2]) / d] : [0, 0, 0]; this.bouts[n] = p; };
    for (const [i, k] of S.entries()) { noter(i ? 'md' : 'mg', this.repere.vers(this.creux(k).p)); noter(i ? 'ed' : 'eg', this.repere.vers(s.p(s.idx['upperarm01' + k]!))); } /* le dos, sous le vêtement : là où se pose la main d'une accolade */ for (const [n, os, e, l] of [['dh', 'spine01', this.dosE[0], this.flancE[0]], ['db', 'spine03', this.dosE[1], this.flancE[1]]] as const) { const j = s.idx[os]!, d = rotQ(s.q(j), [0, 0, -1]); const p = add(s.p(j), d, e), o = this.repere.vers(p); noter(n, o); this.fonds[n] = sub(this.repere.vers(add(p, d, -1)), o); this.cotes[n] = sub(this.repere.vers(add(p, rotQ(s.q(j), [1, 0, 0]), l)), o); } this.boutsT = t; { const y = this.repere.vers(s.p(s.idx['eye.L']!)); this.sommet = y[1] + this.crane; const r = (n: string) => s.r(s.idx[n]!), e = this.repere.vers([0, 0, 0]), u = this.repere.vers([0, 1, 0]); this.allonge = (len(sub(r('lowerarm01.L'), r('upperarm01.L'))) + len(sub(r('wrist.L'), r('lowerarm01.L'))) + len(sub(r('finger3-1.L'), r('wrist.L'))) * 0.8) * 0.97 * len(sub(u, e)); } if (!A?.em || A.em.n === this.em!.n) return;
    // l'autre n'est peut-être pas encore passé dans cette image : sa main est prolongée jusqu'à maintenant
    const la = (n: Bout): V | undefined => { const p = A.bouts[n], v = A.elans[n]; return p && v ? add(p, v, borne(t - A.boutsT, 0, 0.05)) : p; };
    // en boucle, une prise peut enjamber la fin du tour ; la toute première se fait en douceur
    const def = this.clips.def.get(this.em!.n)!, u = def.boucle ? ((t % def.d) + def.d) % def.d : t, prise = (a: number, b: number) => { let x = 0; for (const s of def.boucle ? [u, u - def.d, u + def.d] : [u]) x = Math.max(x, doux(a - 0.28, a, s) * (1 - doux(b, b + 0.3, s))); return x * doux(0, 0.4, t); };
    { let q = 0; for (const [m, lui, a, b] of c) if (lui[0] === 'm') { const e = this.bouts[m === 'md' ? 'ed' : 'eg']!, f = la(lui === 'md' ? 'ed' : 'eg'); if (f) q = Math.max(q, (len(sub(e, f)) - (this.allonge + A.allonge) * 0.95) * prise(a - 0.25, b)); } this.manque = borne(q - 2 * Math.min(0, this.recul[0]), 0, 0.3); }
    for (const [i, k] of S.entries()) {
      const moi: Bout = i ? 'md' : 'mg'; let w = 0, but: V = [0, 0, 0]; for (const [m, lui, a, b, dessus] of c) { if (m !== moi) continue; const q = la(lui); if (!q) continue; const x = prise(a, b); if (x < 0.01) continue; const o = this.bouts[moi]!, deja = Math.abs(t - A.finT) < this.pasT * 0.5 ? A.fins[lui] : undefined, p: V = lui[0] === 'd' ? [...q] : lui[0] === 'e' ? [q[0], q[1] + 0.05, q[2]] : deja ?? mixV(o, q, 0.5); if (dessus && !deja) { /* la main levée passe au-dessus de la tête de celui qui tourne */ const h = (this.em!.n.endsWith('_b') ? this : A).sommet + 0.045, k = doux(h - 0.55, h - 0.1, p[1]); p[1] += Math.max(0, h - p[1]) * k; } if (!deja) for (let r = 0; r < 4; r++) for (const [e, L] of [[this.bouts[i ? 'ed' : 'eg']!, this.allonge], [la(lui[1] === 'd' ? 'ed' : 'eg')!, A.allonge]] as [V, number][]) { /* jamais plus loin que le plus court des deux bras */ const d = sub(p, e), l = len(d); if (l > L) for (const j of [0, 1, 2] as const) p[j] = e[j] + (d[j] / l) * L; } if (!deja && lui[0] === 'm') /* poitrines qui se croisent de près : les mains jointes passent à côté, pas au travers */ { const v = [p[0], p[2]] as const; for (let r = 0; r < 4; r++) for (const [T, B] of [[this.hanche, this], [A.hanche, A]] as [V | null, Animateur][]) { if (!T) continue; const R = 0.165 + B.ecartBras * 0.12, x = p[0] - T[0], z = p[2] - T[2], l = Math.hypot(x, z), f = (1 - doux(0.2, 0.34, Math.abs(p[1] - T[1]))) * Math.max(0, R - l) / Math.max(l, 0.02); p[0] += x * f; p[2] += z * f; } const e = (this.ecartes[moi] ??= [0, 0]), k = 1 - Math.exp(-this.pasT * 11); e[0] += (p[0] - v[0] - e[0]) * k; e[1] += (p[2] - v[1] - e[1]) * k; p[0] = v[0] + e[0]; p[2] = v[1] + e[1]; } but = add(but, p, x); w += x; }
      if (w < 0.01) { this.coudes[k] = undefined; continue; } const P: V = [but[0] / w, but[1] / w, but[2] / w], cible = c.find(([m, l]) => m === moi && l[0] === 'd')?.[1] as 'dh' | 'db', L = A.cotes[cible]; /* accolade : chaque main se pose de son côté de la colonne, et le coude contourne le flanc au lieu de le traverser */ let large: V | null = null; if (L) { const e = this.bouts[i ? 'ed' : 'eg']!, g = Math.sign(dot(sub(e, P), L)) || 1; large = [L[0] * g, L[1] * g, L[2] * g]; for (const q of [0, 1, 2] as const) P[q] += large[q] * COTE(cible); } const p = this.repere.depuis(P), cr = this.creux(k), j = s.idx['wrist' + k]!; let main = s.q(j), f = sub(cr.p, s.p(j)); w = borne(w); /* accolade : la paume se pose à plat sur le dos, doigts dans le sens de l'avant-bras */ const F = A.fonds[cible]; if (F) { const n = nor(sub(this.repere.depuis(add(P, F)), p)), b = nor(sub(p, s.p(s.idx['lowerarm01' + k]!))), d = nor(sub(b, [n[0] * dot(b, n), n[1] * dot(b, n), n[2] * dot(b, n)])), q = slerpQ(main, mulQ(repere([0, 0, 1], [i ? -1 : 1, 0, 0], d, n), conjQ(mulQ(conjQ(main), cr.q))), w); f = rotQ(mulQ(q, conjQ(main)), f); main = q; } const po = sub(p, f); this.epauler(k, po, w); let coude = this.coudeDoux(k, this.pli('arm', k, po, [i ? 0.03 : -0.03, -0.04, -0.02])); if (large) coude = nor(mixV(coude, nor(sub(this.repere.depuis(add(P, large)), p)), 0.9 * w)); this.membre('arm', k, po, coude, main, w); /* la torsion captée de l'avant-bras déplace un peu le poignet : on vise de nouveau en corrigeant l'erreur */ if (w > 0.5) { const but2 = mixV(s.p(j), po, doux(0.5, 1, w)); let vis = but2; for (let r = 0; r < 3; r++) { this.membre('arm', k, vis, coude, main, 1); const m = sub(but2, s.p(j)); if (len(m) < 2e-3) break; vis = add(vis, m); } } this.doigts(k, def.plat ? 0.08 : 0.45, def.plat ? 0.04 : 0.35, w * 0.7);
    }
  }
  /** Respiration, transfert de poids, regard qui balaie. */
  private vivre(dt: number, e: EtatHumain) {
    const s = this.sq, r = Math.sin(this.t * 1.55 + this.graine * 6), tourne = (n: string, q: Q) => { const i = s.idx[n]!; s.poserLocal(i, mulQ(s.local, q, i * 4)); };
    tourne('spine02', axe(1, 0, 0, -r * 0.012)); tourne('neck01', axe(1, 0, 0, r * 0.009)); for (const c of S) tourne('clavicle' + c, axe(0, 0, 1, (c === '.L' ? 1 : -1) * -r * 0.012));
    [this.lac, this.laV] = ressort(this.lac, this.laV, borne(e.lacet + this.coupOeil, -1.35, 1.35), this.coupOeil ? 7 : 14, dt); [this.tan, this.taV] = ressort(this.tan, this.taV, borne(e.tangage, -1, 1), 14, dt);
    const L = this.lac, T = this.tan; for (const [n, l, t] of [['spine02', 0.12, 0.08], ['spine01', 0.13, 0.1], ['neck01', 0.2, 0.2], ['neck02', 0.25, 0.27], ['head', 0.3, 0.35]] as const) tourne(n, mulQ(axe(0, 1, 0, L * l), axe(1, 0, 0, T * t)));
    if ((this.depuis -= dt) < 0) { this.depuis = 0.5 + Math.random() * 2.6; const a = Math.random() < 0.55; this.cible.l = a ? 0 : (Math.random() - 0.5) * 0.5; this.cible.t = a ? 0 : (Math.random() - 0.5) * 0.2; } const y = 1 - Math.exp(-dt * 30); this.yeux.l += (this.cible.l - this.yeux.l) * y; this.yeux.t += (this.cible.t - this.yeux.t) * y;
  }
  private chute: [number, number][] = [[1, 0], [1, 0]];
  private omoplates() {
    const s = this.sq, t = s.q(s.idx.spine01!), av = rotQ(t, [0, 0, 1]), bas = rotQ(t, [0, -1, 0]); for (const c of S) {
      const g = c === '.L' ? -1 : 1, a = s.idx['upperarm01' + c]!, k = s.idx['clavicle' + c]!, d = nor(sub(s.p(s.idx['lowerarm01' + c]!), s.p(a))), el = Math.acos(borne(dot(d, bas), -1, 1)), lat = 1 - 0.45 * Math.max(0, dot(d, av)), j = c === '.L' ? 0 : 1, pend = (this.chute[j] = ressort(...this.chute[j]!, (1 - doux(0.45, 1.15, el)) * borne(Math.max(this.relache, this.droit)), 5, this.pasT))[0], r = doux(1.05, 2.7, el) * 0.62 * lat - PENTE * pend; s.tasse[j] = 0.17 * borne(pend); if (Math.abs(r) < 0.004) continue;
      const q = s.q(a); s.poserMonde(k, mulQ(axe(av[0], av[1], av[2], g * r), s.monde, 0, k * 4)); s.directe(k); s.poserMonde(a, q); s.directe(a);
    }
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
  /** de combien les mains jointes s'écartent des poitrines, suivi en douceur */ private ecartes: Partial<Record<Bout, [number, number]>> = {};
  private brasOs: Record<string, number[]> = {};
  private brasSouple(c: '.L' | '.R', x: number) {
    const s = this.sq; for (const i of (this.brasOs[c] ??= s.noms.flatMap((n, i) => (/^(clavicle|upperarm|lowerarm|wrist|finger|metacarpal)/.test(n) && n.endsWith(c) ? [i] : [])))) s.poserLocal(i, slerpQ(s.local, this.clips.repos(i), x, i * 4));
  }
  /** Côté du coude pendant une prise, gardé d'une image à l'autre : il tourne vite mais ne saute pas. */ private coudes: Record<string, V | undefined> = {};
  private coudeDoux(c: '.L' | '.R', d: V): V {
    const o = this.repere.vers([0, 0, 0]), l = nor(sub(this.repere.vers(d), o)), a = this.coudes[c], n = a ? nor(mixV(a, l, 1 - Math.exp(-this.pasT * 16))) : l; this.coudes[c] = n; return sub(this.repere.depuis(add(n, o)), this.repere.depuis(o));
  }
  /** Côté où plier le coude ou le genou pour aller à `but` : celui de la pose en cours, qui ne bascule jamais ; membre presque tendu, un peu de `repli`. */
  private pli(quoi: 'arm' | 'leg', c: '.L' | '.R', but: V, repli: V): V {
    const s = this.sq, a = s.p(s.idx[`upper${quoi}01${c}`]!), b = sub(s.p(s.idx[`lower${quoi}01${c}`]!), a), h = sub(s.p(s.idx[(quoi === 'arm' ? 'wrist' : 'foot') + c]!), a), u = nor(h), k = dot(b, u), x: V = [b[0] - u[0] * k, b[1] - u[1] * k, b[2] - u[2] * k], w = 1 - doux(0.03, 0.09, len(x)); return nor(add(rotQ(arc(h, sub(but, a)), x), repli, w));
  }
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
    const A = s.p(a1), B = s.p(b1), H = s.p(h), cib = force < 1 ? mixV(H, but, force) : but, l1 = len(sub(s.r(b1), s.r(a1))), l2 = len(sub(s.r(h), s.r(b1))); let v = sub(cib, A), d = len(v); const mx = (l1 + l2) * 0.9995, so = quoi === 'leg' ? (l1 + l2) * (0.985 + 0.0105 * this.droit - 0.03 * this.pieds_.marches /* escalier : la jambe laissée derrière se replie sans claquer */) : 1e9; /* jambe presque tendue : elle s'allonge de moins en moins au lieu de claquer */ if (d > so) { const g = mx - so, n = so + g * (1 - Math.exp(-(d - so) / g)); v = [(v[0] / d) * n, (v[1] / d) * n, (v[2] / d) * n]; d = n; } else if (d > mx) { v = [(v[0] / d) * mx, (v[1] / d) * mx, (v[2] / d) * mx]; d = mx; } const u = nor(v);
    const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), y = Math.sqrt(Math.max(0, l1 * l1 - x * x)), P = this.plier(u, nor(sub(pole, [u[0] * dot(pole, u), u[1] * dot(pole, u), u[2] * dot(pole, u)])), sub(B, A), force), M: V = [A[0] + u[0] * x + P[0] * y, A[1] + u[1] * x + P[1] * y, A[2] + u[2] * x + P[2] * y], E = add(A, u, d);
    const qa = mulQ(arc(sub(B, A), sub(M, A)), s.q(a1)), qa2 = mulQ(arc(sub(B, A), sub(M, A)), s.q(a2)), qb0 = s.q(b1), lo2 = mulQ(conjQ(qb0), s.q(b2)), qh0 = s.q(h), qb = mulQ(arc(sub(H, B), sub(E, M)), qb0);
    s.poserMonde(a1, qa); s.directe(a1); s.poserMonde(a2, qa2); s.directe(a2); s.poserMonde(b1, qb); s.directe(b1);
    const qf = fin ? slerpQ(qh0, fin, force) : mulQ(mulQ(qb, conjQ(qb0)), qh0), dir = nor(sub(E, M)), rel = mulQ(qf, conjQ(qb)), tw = 2 * Math.atan2(rel[0] * dir[0] + rel[1] * dir[1] + rel[2] * dir[2], rel[3]), t = tw > Math.PI ? tw - 2 * Math.PI : tw < -Math.PI ? tw + 2 * Math.PI : tw;
    /* la torsion de l'avant-bras naît avec le geste */ const f = Math.min(1, force), q1 = mulQ(axe(...dir, t * 0.2 * f), qb), q2 = mulQ(axe(...dir, t * 0.62), qb); s.poserMonde(b1, q1); s.directe(b1); s.poserMonde(b2, f < 1 ? slerpQ(mulQ(qb, lo2), q2, f) : q2); s.directe(b2); s.poserMonde(h, qf); s.directe(h);
  }
  /** Fermeture des doigts, 0 ouvert, 1 poing ; angles en degrés par phalange. */
  doigts(c: '.L' | '.R', f: number, pouce: number, force = 1, ecart = 0, /** index tendu */ pointe = false, /** pouce rabattu devant l'objet tenu, en degrés à sa base */ rabat = 0, /** pouce ramené contre l'index, en degrés */ ramene = 0) {
    const s = this.sq, n = this.paume[c]!, sg = c === '.L' ? 1 : -1;
    for (let k = 1; k <= 5; k++) for (let j = 1; j <= 3; j++) {
      const i = s.idx[`finger${k}-${j}${c}`]!, a = s.r(i), b: V = j < 3 ? s.r(s.idx[`finger${k}-${j + 1}${c}`]!) : [s.bout[i * 3]!, s.bout[i * 3 + 1]!, s.bout[i * 3 + 2]!], d = nor(sub(b, a)); let q: Q;
      if (k === 1) { const ax = nor(cross(d, nor(add(n, d, -dot(d, n))))); q = axe(...ax, (rabat && j === 1 ? rabat : pouce * [18, 30, 38][j - 1]!) * D); if (j === 1 && !rabat) q = mulQ(axe(...nor(sub(s.r(s.idx['finger3-1' + c]!), s.r(s.idx['wrist' + c]!))), sg * pouce * 26 * D), q); if (j === 1 && ramene) q = mulQ(axe(...nor(cross(d, nor(sub(s.r(s.idx['finger3-1' + c]!), s.r(s.idx['wrist' + c]!))))), ramene * D), q); }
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
    const f = doux(1, 4.5, Math.hypot(this.sz[0], this.sx[0])) * (1 - w); /* en courant, le poing se ferme sans serrer, pouce sur l'index */
    for (const c of S) this.doigts(c, 0.24 + f * 0.46, 0.16 + f * 0.5, Math.max(w, 0.55 + f * 0.4) * 0.95);
  }

  private gestes(dt: number, e: EtatHumain) {
    const s = this.sq, vers = (a: number, b: number, k: number) => a + (b - a) * (1 - Math.exp(-dt * k)), H = s.repos[s.idx.head! * 3 + 1]!, sh = (c: string) => s.p(s.idx['upperarm01' + c]!), lb = len(sub(s.r(s.idx['wrist.L']!), s.r(s.idx['upperarm01.L']!)));
    if (e.volant) this.dernier = e.volant; const prend = this.volant < 0.05; this.volant = vers(this.volant, e.volant ? 1 : 0, this.tr ? 5 : 9); this.tenue = vers(this.tenue, e.porte && e.porte !== 'petit' && !e.volant && !this.enGeste ? 1 : 0, 9); this.petit = vers(this.petit, e.porte === 'petit' && !e.volant ? 1 : 0, 9); this.salut = vers(this.salut, e.geste === 'saluer' ? 1 : 0, 5); this.guide = vers(this.guide, e.geste === 'guider' ? 1 : 0, 7);
    if (this.volant > 0.01 && this.dernier) {
      const w = this.dernier, ax = nor(w.axe), haut = nor(sub([0, 1, 0], [ax[0] * ax[1], ax[1] * ax[1], ax[2] * ax[1]])), dr = nor(cross(haut, [-ax[0], -ax[1], -ax[2]])), av: V = [-ax[0], -ax[1], -ax[2]];
      this.corne = vers(this.corne, e.volant?.corne ? 1 : 0, e.volant?.corne ? 22 : 9);
      for (const c of S) {
        const g = c === '.L' ? -1 : 1, j = this.jante[g < 0 ? 0 : 1]!, au = this.jante[g < 0 ? 1 : 0]!, b0 = g * 60 * D; if (prend) { j.o = b0 - w.angle; j.t = -1; }
        // la main tient la jante et tourne avec elle ; trop loin, elle lâche et reprend plus loin, l'autre tient
        if (j.t < 0 && Math.abs(j.o + w.angle - b0) > 3) j.o = b0 - w.angle; const ec = j.o + w.angle - b0; if (j.t < 0 && Math.abs(ec) > (Math.sign(ec) === g ? 0.75 : 1.15) && au.t < 0) { j.t = 0; j.a = j.o; j.b = b0 - Math.sign(ec) * 0.45 - w.angle; } let leve = 0; if (j.t >= 0) { j.t += dt / 0.3; const u = doux(0, 1, j.t); j.o = j.a + (j.b - j.a) * u; leve = Math.sin(borne(j.t) * Math.PI); if (j.t >= 1) j.t = -1; }
        const an = j.o + w.angle, rad: V = add([0, 0, 0], add([dr[0] * Math.sin(an), dr[1] * Math.sin(an), dr[2] * Math.sin(an)], haut, Math.cos(an))), tg: V = nor(cross(av, rad)), mt: V = g < 0 ? [-tg[0], -tg[1], -tg[2]] : tg;
        // paume posée sur la jante, doigts passant par-dessus le bord extérieur ; mt descend le long de la jante côté poignet
        const x = nor(add(add(add([av[0] * 0.6, av[1] * 0.6, av[2] * 0.6], rad, 0.3), mt, -0.4), haut, 0.35)), n0 = nor(add([av[0] * 0.45, av[1] * 0.45, av[2] * 0.45], rad, -0.85)), n = nor(sub(n0, [x[0] * dot(n0, x), x[1] * dot(n0, x), x[2] * dot(n0, x)])), lm = len(sub(s.r(s.idx['finger3-1' + c]!), s.r(s.idx['wrist' + c]!)));
        // avertisseur : la paume droite quitte la jante et appuie au centre, doigts vers le haut
        const cn = g > 0 ? this.corne : 0; let p = add(add(w.centre, rad, w.rayon + leve * 0.02), ax, leve * 0.05), xk = x, nk = n; if (cn > 0.002) { p = add(mixV(p, add(add(w.centre, ax, 0.012), haut, 0.02), cn), ax, Math.sin(cn * Math.PI) * 0.035); xk = nor(mixV(x, nor(add(haut, dr, -0.45)), cn)); const m = mixV(n, av, cn); nk = nor(sub(m, [xk[0] * dot(m, xk), xk[1] * dot(m, xk), xk[2] * dot(m, xk)])); }
        const po = add(add(p, xk, -lm * (0.93 - cn * 0.35)), nk, -lm * 0.32); this.epauler(c, po, this.volant); this.membre('arm', c, po, [g * 0.75, -1, -0.15], this.main(c, xk, nk), this.volant); this.doigts(c, (0.8 - leve * 0.6) * (1 - cn * 0.85), (0.62 - leve * 0.5) * (1 - cn * 0.8), this.volant);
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
      // feuille : pincée par le bord, doigts derrière, pouce devant, quelle que soit son inclinaison
      const F = e.saisie?.feuille; if (F) { const d = (a: number, b: number, k: number): V => [0, 1, 2].map((q) => F[0][q]! * g * a + F[1][q]! * b + F[2][q]! * k) as V, x = nor(d(-0.04, 0.79, -0.61)), po = add(add(this.pris[i]!, x, -lb * 0.16), d(0.022, -0.008, -0.005)); this.epauler(c, po, w); this.membre('arm', c, po, [g * 0.7, -1, -0.4], this.main(c, x, orthon(x, nor(d(-1, 0.3, 0.08)))), w); this.doigts(c, 0.1, 0.12, w, 0.3); continue; }
      const x = nor([-g * 0.04, 0.35, 1]); // paume à plat sur le flanc, doigts à peine pliés : le bout ne traverse pas
      this.membre('arm', c, add(add(this.pris[i]!, x, -lb * 0.16), [g * 0.022, -0.01, 0]), [g * 0.7, -1, -0.4], this.main(c, x, orthon(x, nor([-g, 0.3, 0.1]))), w); this.doigts(c, 0.1, 0.12, w, 0.3);
    }
    // à ses propres yeux, on marche coudes pliés : les avant-bras passent dans le bas de la vue, au rythme du pas
    { const libre_ = e.premierePersonne && !e.assis && !e.nage && !e.porte && !e.geste && !e.saisie && !e.saut && e.eau < 0.35 && !this.enGeste; this.avantBras = vers(this.avantBras, libre_ ? borne((Math.hypot(e.vitesse, e.lateral) - 0.5) / 1.2) : 0, 5); const w = this.avantBras; this.serre += (doux(3, 4.7, Math.hypot(e.vitesse, e.lateral)) - this.serre) * (1 - Math.exp(-dt * 4));
      if (w > 0.01) for (const [i, c] of S.entries()) { const g = i ? 1 : -1, a = sh(c), p = s.p(s.idx['wrist' + c]!), av = borne((p[2] - a[2]) / lb, -0.6, 0.6); const k = this.serre, L = (x: number, y: number) => x + (y - x) * k; /* en marche, bras presque longs et main ouverte ; en courant, coudes pliés et poing souple */ this.membre('arm', c, [a[0] - g * lb * L(0.02, 0.08), a[1] - lb * L(0.80 - 0.16 * av, 0.62 - 0.30 * av), a[2] + lb * L(0.30 + 0.45 * av, 0.42 + 0.5 * av)], [g * 0.5, -0.8, -0.9], this.main(c, nor([-g * L(0.08, 0.2), L(-0.55, 0.1), 1]), nor([-g, L(-0.1, -0.2), L(-0.1, 0.1)])), w); this.doigts(c, L(0.24, 0.74), L(0.15, 0.6), w, 0, false, 0, L(16, 34)); } }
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
