/** Dessin de la grande carte. Pendant un geste, l'image déjà faite glisse et grossit ; la suivante se peint à côté, par petites tranches, puis prend sa place. Les noms et les repères vivent sur une toile à part. */
import { actif, FERRY, type Flat } from '@roader/world';
import { surCarte, ui } from './store.ts';
import { estProche } from './proches.ts';
import { dansVue, lieuConnu } from './suivi.ts';
import { COTE, demander, FOND, NMAX, NMIN, PAS0, paveEn, preparerFond, reseauPret, tuileEn, tuileLa } from './continent.ts';
import type { Demande, Ville } from './releve.worker.ts';
import { voileEntier, voiler } from './voile.ts';
import { CHUNK, isSeen, km, MAP, STRETCHES, topoNow, visibleTiles, ZONE, type Route, type Stretch } from './topo.ts';

/** Ce qui est nommé à l'écran, pour le choisir d'un geste. */
export interface Vise { a: number; b: number; /** demi-largeur du nom */ w: number; nom: string; x: number; z: number; v?: Ville }
export interface View { x: number; z: number; k: number } // centre en mètres, pixels par mètre
export const KMAX = 2.4, /** ce qui doit tenir à l'écran : la feuille, ou les terres sans leur marge d'océan */ TX = actif ? MAP.z1 - MAP.z0 : MAP.x1 - MAP.x0, LX = MAP.x1 - MAP.x0, LZ = MAP.z1 - MAP.z0, /** taille de la feuille par rapport à Rives */ E = TX / 3800, MARGE = (actif ? 20 : 90) * E, CX = (MAP.x0 + MAP.x1) / 2, CZ = (MAP.z0 + MAP.z1) / 2;
/** La feuille est un vrai papier : grain, taches, plis et bords sont fixés au terrain, ils glissent et grossissent avec lui. */
export const papier = new Image(); papier.src = new URL('./matiere/papier.webp', import.meta.url).href;
const TACHES: [number, number, number][] = [[-1180, 1270, 150], [820, -1690, 190], [1420, 1830, 120], [-620, -1090, 95], [310, 530, 80]].map(([x, z, r]) => [CX + x! * E, CZ + z! * E, r! * E]); // fonds de tasse et traces de doigts
if (actif) preparerFond(MAP.x0, MAP.x1, MAP.z0, MAP.z1);
/** Échelle à laquelle toute la feuille tient dans le cadre : c'est la butée du zoom arrière. */
export const entiere = (W: number, H: number) => Math.min(W / (TX * (actif ? 0.97 : 1.05)), H / (LZ * (actif ? 1.012 : 1.045)));
export const borne = (v: View, W: number, H: number): View => {
  const k = Math.max(entiere(W, H), Math.min(KMAX, v.k)), cale = (o: number, a: number, b: number, vu: number) => { const r = Math.min((b - a) / 2, vu * 0.32); return Math.max(a + r, Math.min(b - r, o)); }; // le bord de la feuille se voit, sans laisser la table vide
  return { k, x: cale(v.x, MAP.x0, MAP.x1, W / k), z: cale(v.z, MAP.z0, MAP.z1, H / k) };
};
/** Vue de départ : soi et le but, tous deux dans le cadre. */
export const cadrage = (p: readonly number[], w: [number, number] | null, W: number, H: number): View => { const x = p[0]!, z = p[2]!; if (!w) return borne({ x: x + 60, z: z + 60, k: 0.4 }, W, H); return borne({ x: (x + w[0]) / 2, z: (z + w[1]) / 2, k: Math.min(0.8, (W - 150) / Math.max(60, Math.abs(x - w[0])), (H - 130) / Math.max(60, Math.abs(z - w[1]))) }, W, H); };
/** Encre des routes du continent selon leur classe : largeur, couleur, liseré. */
const ENCRE = [[1.4, '#fffaf0', '#8d8064'], [1.6, '#fffaf0', '#8d8064'], [2.2, '#fff3cf', '#86704a'], [3, '#f6d9a0', '#7a4f24'], [4, '#5b86a8', '#f7f0dc']] as const;

/** Ce que la feuille montre, tenu à jour par l'écran. */
export interface Donnees { wp: [number, number] | null; way: Route | null; places: readonly Flat[]; ferry: boolean; vues: Set<string> | null; grain: boolean }
const boites = new WeakMap<Stretch, [number, number, number, number]>();
/** Ce bout de route touche-t-il le cadre, à `m` mètres près ? */
function proche(s: Stretch, xa: number, xb: number, za: number, zb: number, m: number) {
  let b = boites.get(s); if (!b) { b = [Infinity, -Infinity, Infinity, -Infinity]; const S = s.road.samples; for (let i = s.chunk * CHUNK, e = Math.min(i + CHUNK, S.length - 1); i <= e; i++) { const q = S[i]!; b = [Math.min(b[0], q.x), Math.max(b[1], q.x), Math.min(b[2], q.z), Math.max(b[3], q.z)]; } boites.set(s, b); }
  return b[1] > xa - m && b[0] < xb + m && b[3] > za - m && b[2] < zb + m;
}
/** Le niveau de relief le plus fin qui couvre déjà tout le cadre : rien de plus grossier ne se verrait dessous. */
function complet(N: number, xa: number, xb: number, za: number, zb: number) { for (let n = N; n < NMAX; n++) { const T = COTE * PAS0 * 2 ** n; let tout = true; for (let i = Math.floor(xa / T); tout && i * T < xb; i++) for (let j = Math.floor(za / T); j * T < zb; j++) if (!tuileLa(n, i, j)) { tout = false; break; } if (tout) return n; } return NMAX; }
/** La feuille nette pour cette vue, sans noms ni repères ; chaque `yield` laisse passer l'image suivante. */
function* peindre(c: CanvasRenderingContext2D, D: Donnees, view: View, W: number, H: number, d: number): Generator<boolean | void, void> {
  const { x, z, k } = view, { vues, ferry, way, grain: grainPret } = D, X = (wx: number) => W / 2 + (wx - x) * k, Y = (wz: number) => H / 2 - (wz - z) * k; let paves: Demande[] = [];
  const fx = X(MAP.x0) - MARGE * k, fy = Y(MAP.z1) - MARGE * k, fw = (MAP.x1 - MAP.x0 + 2 * MARGE) * k, fh = (MAP.z1 - MAP.z0 + 2 * MARGE) * k;
  // la table sous la feuille, puis la feuille et son ombre : on voit le bord en bout de course
  c.setTransform(d, 0, 0, d, 0, 0); c.fillStyle = '#16332e'; c.fillRect(0, 0, W, H); c.save(); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 26 * d; c.shadowOffsetY = 7 * d; c.fillStyle = '#efe5c8'; c.fillRect(fx, fy, fw, fh); c.restore(); yield;
  const t = actif ? null : topoNow(), hw = W / 2 / k, hh = H / 2 / k, xa = Math.max(MAP.x0, x - hw), xb = Math.min(MAP.x1, x + hw), za = Math.max(MAP.z0, z - hh), zb = Math.min(MAP.z1, z + hh), net = reseauPret();
  if (actif) { // relief en tuiles : les plus grossières d'abord, remplacées dès que les fines arrivent
    const N = Math.max(NMIN, Math.min(NMAX, Math.round(Math.log2(1.35 / (k * PAS0))))), veut: Demande[] = []; c.imageSmoothingEnabled = true; c.save(); c.beginPath(); c.rect(X(MAP.x0), Y(MAP.z1), LX * k, LZ * k); c.clip();
    for (let n = NMAX, plein = complet(N, xa, xb, za, zb); n >= N; n--) { const T = COTE * PAS0 * 2 ** n; for (let i = Math.floor(xa / T); i * T < xb; i++) for (let j = Math.floor(za / T); j * T < zb; j++) { const q = n <= plein && tuileEn(n, i, j); if (q) { const a = Math.floor(X(i * T)), b = Math.floor(Y((j + 1) * T)); c.drawImage(q, a, b, Math.ceil(X((i + 1) * T)) - a, Math.ceil(Y(j * T)) - b); } if (n === N || n === N + 3) veut.push({ t: 'tuile', n, i, j }); } yield; } c.restore();
    const loin = (q: Demande) => { if (q.t !== 'tuile') return 0; const T = COTE * PAS0 * 2 ** q.n; return Math.hypot((q.i + 0.5) * T - x, (q.j + 0.5) * T - z) - (q.n - N) * 1e7; }; veut.sort((a, b) => loin(a) - loin(b)); // d'abord un fond grossier, puis le centre, puis les bords
    const pv = new Map<string, Demande>(); if (net && k > 0.015) for (let q = 0, L = net.liens; q < L.length; q += 7) if (Math.max(L[q + 3]!, L[q + 5]!) > xa && Math.min(L[q + 3]!, L[q + 5]!) < xb && Math.max(L[q + 4]!, L[q + 6]!) > za && Math.min(L[q + 4]!, L[q + 6]!) < zb) { const i = Math.floor(L[q]! / 4), j = Math.floor(L[q + 1]! / 4); pv.set(i + ',' + j, { t: 'routes', i, j, tout: k > 0.07 }); }
    paves = [...pv.values()]; const vl = new Map<string, Demande>(); if (net && k > 0.008) for (const v of net.villes) if (!v.vrai && v.x > xa - 2000 && v.x < xb + 2000 && v.z > za - 2000 && v.z < zb + 2000) { const i = Math.floor(v.i / 8), j = Math.floor(v.j / 8); vl.set(i + ',' + j, { t: 'villes', i, j }); } demander([...(k < 0.02 ? [FOND[0]!] : []), ...vl.values(), ...veut, ...paves, ...FOND]);
  }
  if (t) { c.imageSmoothingEnabled = true; const q = ZONE.step / 2; c.drawImage(t.shade, X(MAP.x0 - q), Y(MAP.z1 + q), t.shade.width * ZONE.step * k, t.shade.height * ZONE.step * k); yield; }
  c.save(); c.translate(W / 2, H / 2); c.scale(k, k); c.translate(-x, z); c.lineCap = c.lineJoin = 'round';
  if (t) for (const q of visibleTiles(t, x - hw, x + hw, z - hh, z + hh)) {
    if (k > 0.24) { c.strokeStyle = 'rgba(140,98,56,.32)'; c.lineWidth = 0.8 / k; c.stroke(q.fine); }
    c.strokeStyle = 'rgba(130,84,44,.62)'; c.lineWidth = 1.2 / k; c.stroke(q.bold); c.strokeStyle = 'rgba(30,96,110,.3)'; c.lineWidth = 0.8 / k; c.stroke(q.deep); c.strokeStyle = '#2f7482'; c.lineWidth = 1.5 / k; c.stroke(q.shore); yield;
  }
  // bouts de route locaux : ceux qu'on n'a pas faits passent sous le voile, les autres au-dessus de tout
  const bouts = function* (faits: boolean | null) { let n = 0; if (!actif || k > 0.05) for (const pass of [0, 1]) for (const s of STRETCHES) { if (!proche(s, xa, xb, za, zb, 12 / k + 8)) continue; if (++n % 40 === 0) yield;
    const gravel = s.road.surface === 'gravier', seen = isSeen(s.road.id + ':' + s.chunk), w = Math.max(gravel ? 2.2 : 3.6, s.road.half * 1.7 * k) / k; if (faits !== null && faits !== seen) continue;
    c.setLineDash(s.tunnel ? [7 / k, 6 / k] : gravel && pass ? [6 / k, 5 / k] : []);
    c.lineWidth = pass ? w : w + 2.2 / k; c.strokeStyle = pass ? (seen ? (gravel ? '#fff6dc' : '#f4c04e') : '#fffaf0') : seen ? '#6b3f1c' : '#8d8064'; c.stroke(s.path);
  } c.setLineDash([]); yield; }, couvrir = () => { if (!vues) return; c.save(); c.setTransform(d, 0, 0, d, 0, 0); voiler(c, vues, X, Y, k, paves.flatMap((q) => (q.t === 'routes' ? paveEn(q.i, q.j, q.tout)?.traces ?? [] : [])).map((e) => e.t.pts), paves.every((q) => q.t !== 'routes' || !!paveEn(q.i, q.j, q.tout))); c.restore(); };
  if (net) { // réseau du continent : grands axes de loin, tracés exacts de près
    c.strokeStyle = '#4b8fa0'; c.lineWidth = 1.6 / k; c.stroke(net.fleuves); if (k > 0.0022 && k < 0.05) { c.lineWidth = 0.9 / k; c.stroke(net.rivieres); } yield;
    const mini = k < 0.0022 ? 3 : k < 0.007 ? 2 : 1, fin = Math.min(1, 0.55 + k * 90); let par = net.classes;
    if (k > 0.0022) { par = [0, 1, 2, 3, 4].map(() => new Path2D()); const la = new Set(paves.map((q) => q.t === 'routes' && paveEn(q.i, q.j, q.tout) ? q.i + ',' + q.j : '')); for (let q = 0, L = net.liens; q < L.length; q += 7) { if (L[q + 2]! < mini || Math.max(L[q + 3]!, L[q + 5]!) < xa - 3000 || Math.min(L[q + 3]!, L[q + 5]!) > xb + 3000 || Math.max(L[q + 4]!, L[q + 6]!) < za - 3000 || Math.min(L[q + 4]!, L[q + 6]!) > zb + 3000 || la.has(Math.floor(L[q]! / 4) + ',' + Math.floor(L[q + 1]! / 4))) continue; net.trait(par[L[q + 2]!]!, q / 7); } yield; }
    const exacts = paves.flatMap((q) => (q.t === 'routes' ? paveEn(q.i, q.j, q.tout)?.traces ?? [] : [])).filter((e) => !e.t.menue || k > 0.07);
    const tracer = function* (de: number, a4: number) { for (const pass of [0, 1]) { for (let cl = Math.max(mini, de); cl <= a4; cl++) { const [l, a, b] = ENCRE[cl]!; c.strokeStyle = pass ? a : b; c.lineWidth = (pass ? l * fin : l * fin + 1.6) / k; c.stroke(par[cl]!); yield; } for (let cl = de; cl <= a4; cl++) for (const e of exacts) if (e.t.classe === cl) { const [l, a, b] = ENCRE[cl]!, w = Math.max(e.t.menue ? 1.3 : l, 6 * k); c.strokeStyle = pass ? a : b; c.lineWidth = (pass ? w : w + 1.8) / k; c.setLineDash(e.t.piste && pass ? [6 / k, 5 / k] : []); c.stroke(e.p); } c.setLineDash([]); yield; } };
    yield* tracer(0, 4); yield* bouts(false); couvrir(); yield true; if (vues) { c.globalAlpha = 0.42; yield* tracer(2, 4); c.globalAlpha = 1; } yield* bouts(true); // hors des cases vues, les grands axes restent, en pâle
  } else if (actif) { yield* bouts(false); couvrir(); yield true; yield* bouts(true); } else yield* bouts(null);
  if (!actif) { c.setLineDash(ferry ? [] : [5 / k, 6 / k]); c.strokeStyle = ferry ? '#1f4e5f' : 'rgba(31,78,95,.65)'; c.lineWidth = 2 / k; c.beginPath(); c.moveTo(FERRY.west.x, -FERRY.west.z); c.lineTo(FERRY.east.x, -FERRY.east.z); c.stroke(); c.setLineDash([]); }
  if (way?.suite) { const p = way.points[way.points.length - 1]!; c.beginPath(); c.moveTo(p[0], -p[1]); for (const [a, b] of way.suite.points) c.lineTo(a, -b); c.lineJoin = 'round'; c.strokeStyle = '#fff8e8'; c.lineWidth = 6 / k; c.stroke(); c.setLineDash([9 / k, 6 / k]); c.strokeStyle = '#c23f17'; c.lineWidth = 3.4 / k; c.stroke(); c.setLineDash([]); }
  if (way) { c.beginPath(); way.points.forEach(([a, b], i) => (i ? c.lineTo(a, -b) : c.moveTo(a, -b))); c.strokeStyle = '#fff8e8'; c.lineWidth = 8 / k; c.stroke(); c.strokeStyle = '#c23f17'; c.lineWidth = 4.6 / k; c.stroke(); }
  c.restore(); yield;

  // papier : même transformation que le dessin
  c.save(); c.beginPath(); c.rect(fx, fy, fw, fh); c.clip(); c.strokeStyle = 'rgba(70,48,14,.55)'; c.lineWidth = Math.max(1, Math.min(6, 5 * k * E)); c.strokeRect(X(MAP.x0), Y(MAP.z1), (MAP.x1 - MAP.x0) * k, (MAP.z1 - MAP.z0) * k);
  const grain = grainPret && c.createPattern(fibre(), 'repeat'); if (grain) { const f = k * E * 1.6, e = f > 4 ? f / 2 ** Math.ceil(Math.log2(f / 4)) : f; /* de très près, le même grain se répète plus fin, toujours ancré à la feuille */ grain.setTransform(new DOMMatrix([e, 0, 0, e, fx, fy])); c.globalCompositeOperation = 'multiply'; c.globalAlpha = 0.75; c.fillStyle = grain; for (let b = 0; b < H; b += 160) { c.globalCompositeOperation = 'multiply'; c.globalAlpha = 0.75; c.fillStyle = grain; c.fillRect(0, b, W, Math.min(160, H - b)); yield true; } c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; }
  for (const [tx, tz, r] of TACHES) { const a = X(tx), b = Y(tz), q = r * k; if (a + q < 0 || a - q > W || b + q < 0 || b - q > H) continue; const g = c.createRadialGradient(a, b, q * 0.2, a, b, q); g.addColorStop(0, 'rgba(120,78,28,.05)'); g.addColorStop(0.82, 'rgba(120,78,28,.09)'); g.addColorStop(0.92, 'rgba(110,68,22,.22)'); g.addColorStop(1, 'rgba(120,78,28,0)'); c.fillStyle = g; c.beginPath(); c.arc(a, b, q, 0, 7); c.fill(); }
  // un pli : creux sombre d'un côté, arête claire de l'autre, en alternance
  const pli = (debout: boolean, o: number, sens: number, L: number, fort: number) => { if (o < -L - 4 || o > (debout ? W : H) + L + 4) return; const g = debout ? c.createLinearGradient(-L, 0, L, 0) : c.createLinearGradient(0, -L, 0, L), S = 'rgba(70,48,14,', C = 'rgba(255,252,235,', a = sens > 0 ? S : C, b = sens > 0 ? C : S; for (const [q, t, v] of [[0, a, 0], [0.3, a, 0.02], [0.44, a, 0.07], [0.5, a, 0.03], [0.56, b, 0.06], [0.7, b, 0.02], [1, b, 0]] as const) g.addColorStop(q, t + v + ')'); c.fillStyle = g; const a0 = Math.max(0, debout ? fy : fx), a1 = Math.min(debout ? H : W, debout ? fy + fh : fx + fw);
    // la fibre du papier ne casse pas droit, et le pli s'use par endroits
    for (let q = a0; q < a1; q += 12) { const w = (q - (debout ? fy : fx)), e = o + Math.sin(w * 0.021) * 1.6 + Math.sin(w * 0.067 + 1) * 0.8; c.globalAlpha = fort * (0.72 + 0.28 * Math.sin(w * 0.013 + 2)); c.save(); if (debout) { c.translate(e, 0); c.fillRect(-L, q, 2 * L, Math.min(12, a1 - q)); } else { c.translate(0, e); c.fillRect(q, -L, Math.min(12, a1 - q), 2 * L); } c.restore(); } c.globalAlpha = 1; };
  // la grande feuille se replie en quatre à chaque agrandissement : on garde toujours un pli sous les yeux, à sa place sur le terrain
  for (const debout of [true, false]) { const a0 = debout ? MAP.x0 : MAP.z0, l = debout ? LX : LZ, va = debout ? xa : za, vb = debout ? xb : zb; for (let n = 6, premier = true; premier || (E > 2 && l / n * k > 300); n *= 4, premier = false) { const p = l / n, fort = premier ? 1 : Math.min(1, (p * k - 300) / 300), L = Math.min(44, p * 0.054 * k); for (let i = Math.max(1, Math.floor((va - a0) / p)); i < n && a0 + (i - 1) * p < vb; i++) if (premier || i % 4) { pli(debout, debout ? X(a0 + i * p) : Y(a0 + i * p), i % 2 ? 1 : -1, L, fort); yield; } } } c.restore();
}

/** Un nom sur la feuille : ancré au terrain, taille fixe à l'écran. */
interface Nom { cle: string; texte: string; x: number; z: number; /** écart à l'écran sous le point */ dy: number; demi: number; font: string; col: string; halo: string; /** rayon du point, 0 : aucun */ rond: number; trait: string; /** reste dans le cadre au bord */ cale: boolean; ne: number; part: number; vise: { w: number; v?: Ville } | null }
interface Couche { cv: HTMLCanvasElement; c: CanvasRenderingContext2D; vue: View | null }
const T14 = '700 14px "Roader Texte",sans-serif', T15 = '700 15px "Roader Texte",sans-serif', T17 = '700 17px "Roader Texte",sans-serif', CLAIR = 'rgba(247,240,220,.92)';
/** ms : le geste est fini ; fondu d'un nom ; écart entre deux reprises quand le relevé arrive par morceaux */ const REPOS = 110, FONDU = 170, RELEVE = 450;
/** Un texte et son liseré, tracés une seule fois. */
const mots = new Map<string, HTMLCanvasElement>(), larges = new Map<string, number>(), regle = document.createElement('canvas').getContext('2d')!;
const large = (t: string, font: string) => { const k = font + t; let w = larges.get(k); if (w === undefined) { regle.font = font; w = regle.measureText(t).width; if (document.fonts.check(font)) larges.set(k, w); } return w; };
function mot(texte: string, font: string, col: string, halo: string, d: number) {
  const k = [texte, font, col, halo, d].join('|'); let q = mots.get(k); if (q) return q; if (mots.size > 500) mots.clear(); q = document.createElement('canvas'); const h = Number(/(\d+(?:\.\d+)?)px/.exec(font)![1]); q.width = Math.ceil((large(texte, font) + 10) * d); q.height = Math.ceil(h * 1.7 * d); const c = q.getContext('2d')!; c.scale(d, d); c.font = font; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 4; c.lineJoin = 'round'; c.strokeStyle = halo; const a = q.width / d / 2, b = q.height / d / 2; c.strokeText(texte, a, b); c.fillStyle = col; c.fillText(texte, a, b); if (document.fonts.check(font)) mots.set(k, q); return q;
}

export class Feuille {
  vue: View; private W = 0; private H = 0; private d = 1; /** ce que l'image nette montre de plus que l'écran, de chaque côté */ private mx = 0; private my = 0;
  private net: Couche; private atelier: Couche; private loin: Couche; private travail: { g: Generator<boolean | void, void>; vue: View } | null = null;
  private raf = 0; private sale = true; private geste = -1e9; private fait = -1e9; private vx = 0; private vz = 0; private noms: Nom[] = []; private choisis: { k: number; t: number } | null = null; private rechoisir = true; private o: ResizeObserver; private fini = false;
  constructor(private hote: HTMLElement, private dessus: HTMLCanvasElement, private D: Donnees, vue: View, private onVue: (vaste: boolean) => void) {
    this.vue = vue; const couche = (nom: string): Couche => { const cv = document.createElement('canvas'); cv.className = 'couche ' + nom; cv.setAttribute('aria-hidden', 'true'); hote.insertBefore(cv, dessus); return { cv, c: cv.getContext('2d', { alpha: false })!, vue: null }; };
    this.loin = couche('loin'); this.net = couche('nette'); this.atelier = couche('nette'); this.net.cv.style.visibility = this.atelier.cv.style.visibility = 'hidden'; this.o = new ResizeObserver(() => this.cadrer()); this.o.observe(dessus); this.cadrer();
  }
  arreter() { this.fini = true; cancelAnimationFrame(this.raf); this.o.disconnect(); for (const q of [this.loin, this.net, this.atelier]) { q.cv.width = q.cv.height = 0; q.cv.remove(); } }
  get taille(): [number, number] { return [this.W || innerWidth, this.H || innerHeight]; }
  private cadrer() {
    const W = this.dessus.clientWidth, H = this.dessus.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (!W || !H || W === this.W && H === this.H && d === this.d) return; this.W = W; this.H = H; this.d = d;
    // des marges qui tombent juste en pixels, quelle que soit la densité
    this.mx = Math.round(Math.min(240, W * 0.2) / 24) * 24; this.my = Math.round(Math.min(240, H * 0.22) / 24) * 24; this.dessus.width = Math.round(W * d); this.dessus.height = Math.round(H * d);
    for (const q of [this.net, this.atelier]) { q.cv.style.width = W + 2 * this.mx + 'px'; q.cv.style.height = H + 2 * this.my + 'px'; } this.loin.cv.width = Math.ceil(W / 2); this.loin.cv.height = Math.ceil(H / 2);
    this.travail = null; this.net.vue = null; this.sale = this.rechoisir = true; this.aller((v) => v, false);
  }
  /** Change la vue ; un seul dessin par image affichée, quel que soit le nombre de mouvements reçus. */
  aller(f: (v: View) => View, geste = true) {
    const [W, H] = this.taille, a = this.vue, v = borne(f(a), W, H); if (geste) { const t = performance.now(), dt = Math.max(8, t - this.geste); if (dt > 200) this.vx = this.vz = 0; else { const g = 0.35; this.vx += ((v.x - a.x) / dt - this.vx) * g; this.vz += ((v.z - a.z) / dt - this.vz) * g; } this.geste = surCarte.geste = t; }
    this.vue = v; this.onVue(v.k <= entiere(W, H) * 1.02); this.demanderImage();
  }
  /** Le contenu a changé : `noms` seulement, ou toute la feuille. */
  donner(D: Partial<Donnees>, tout: boolean) { this.D = { ...this.D, ...D }; if (tout) this.sale = true; this.rechoisir = true; this.demanderImage(); }
  /** Un morceau de relevé vient d'arriver. */
  relever() { this.sale = true; this.demanderImage(); }
  demanderImage() { if (!this.raf && !this.fini) this.raf = requestAnimationFrame((t) => { this.raf = 0; this.image(t); }); }

  private image(t: number) {
    if (!this.W) return; const { W, H, mx, my, vue } = this, now = performance.now(), calme = now - this.geste > REPOS, n = this.net;
    let s = 1, tx = -mx, ty = -my, couvre = false, loinDe = true;
    const placer = () => { const q = this.net.vue; if (!q) return; s = vue.k / q.k; tx = W / 2 + (q.x - vue.x) * vue.k - (W / 2 + mx) * s; ty = H / 2 - (q.z - vue.z) * vue.k - (H / 2 + my) * s; if (Math.abs(s - 1) < 1e-9) { s = 1; tx = Math.round(tx * this.d) / this.d; ty = Math.round(ty * this.d) / this.d; } const r = tx + (W + 2 * mx) * s - W, b = ty + (H + 2 * my) * s - H; couvre = tx <= 0 && ty <= 0 && r >= 0 && b >= 0; loinDe = tx > -mx * 0.45 || ty > -my * 0.45 || r < mx * 0.45 || b < my * 0.45 || s > 1.7; };
    placer(); const juste = !!n.vue && n.vue.x === vue.x && n.vue.z === vue.z && n.vue.k === vue.k;
    if (this.travail && calme && this.travail.vue !== vue && !(this.travail.vue.x === vue.x && this.travail.vue.z === vue.z && this.travail.vue.k === vue.k)) this.travail = null; // on s'est arrêté ailleurs
    if (!this.travail && (!n.vue || (calme ? !juste || this.sale && now - this.fait > RELEVE : loinDe && now - this.fait > (s === 1 ? 0 : 350)))) {
      // en plein glissement, on peint un peu en avant : le bord n'arrive jamais vide
      const v = calme || !n.vue ? vue : borne({ k: vue.k, x: vue.x + Math.max(-0.6 * mx / vue.k, Math.min(0.6 * mx / vue.k, this.vx * 260)), z: vue.z + Math.max(-0.6 * my / vue.k, Math.min(0.6 * my / vue.k, this.vz * 260)) }, W, H), a = this.atelier, w = Math.round((W + 2 * mx) * this.d), h = Math.round((H + 2 * my) * this.d); if (a.cv.width !== w || a.cv.height !== h) { a.cv.width = w; a.cv.height = h; } else a.c.reset();
      this.sale = false; this.travail = { g: peindre(a.c, this.D, v, W + 2 * mx, H + 2 * my, this.d), vue: v };
    }
    if (this.travail) { const fin = now + (calme ? 9 : 4); let r, lourd = 0; do { r = this.travail.g.next(); if (r.value) lourd++; } while (!r.done && performance.now() < fin && lourd < (calme ? 2 : 1)); /* `true` : gros aplat, la puce graphique le paie après nous */ if (r.done) { const a = this.atelier; a.vue = this.travail.vue; this.atelier = this.net; this.net = a; a.cv.style.visibility = 'visible'; this.atelier.cv.style.visibility = 'hidden'; this.travail = null; this.fait = performance.now(); this.rechoisir = true; placer(); } }
    if (this.net.vue) this.net.cv.style.transform = `translate(${tx}px,${ty}px) scale(${s})`;
    if (couvre) this.loin.cv.style.visibility = 'hidden'; else { this.ebaucher(); this.loin.cv.style.visibility = 'visible'; }
    const c = this.choisis; if (this.rechoisir && calme || !c || calme && !this.pareils || !calme && now - c.t > 60 && Math.abs(Math.log(vue.k / c.k)) > 0.07) this.choisir(now);
    this.poser(now);
    const n2 = this.net.vue; if (this.travail || !calme || !n2 || n2.x !== vue.x || n2.z !== vue.z || n2.k !== vue.k || this.sale || this.noms.some((q) => q.part || now - q.ne < FONDU)) this.demanderImage();
  }
  /** Sous l'image nette, quand elle ne couvre pas tout : le relief déjà connu, le voile et la teinte du papier. */
  private ebaucher() {
    const { c, cv } = this.loin, { x, z, k: k0 } = this.vue, f = cv.width / this.W, W = cv.width, H = cv.height, k = k0 * f, X = (wx: number) => W / 2 + (wx - x) * k, Y = (wz: number) => H / 2 - (wz - z) * k, g = MARGE * k; c.globalAlpha = 1; c.fillStyle = '#16332e'; c.fillRect(0, 0, W, H); c.fillStyle = '#efe5c8'; c.fillRect(X(MAP.x0) - g, Y(MAP.z1) - g, LX * k + 2 * g, LZ * k + 2 * g); c.imageSmoothingEnabled = true;
    const t = actif ? null : topoNow(), xa = Math.max(MAP.x0, x - W / 2 / k), xb = Math.min(MAP.x1, x + W / 2 / k), za = Math.max(MAP.z0, z - H / 2 / k), zb = Math.min(MAP.z1, z + H / 2 / k); if (t) { const q = ZONE.step / 2; c.drawImage(t.shade, X(MAP.x0 - q), Y(MAP.z1 + q), t.shade.width * ZONE.step * k, t.shade.height * ZONE.step * k); }
    if (actif) { c.save(); c.beginPath(); c.rect(X(MAP.x0), Y(MAP.z1), LX * k, LZ * k); c.clip(); for (let N = Math.max(NMIN, Math.min(NMAX, Math.round(Math.log2(1.35 / (k0 * PAS0))))), n = complet(N, xa, xb, za, zb); n >= N; n--) { const T = COTE * PAS0 * 2 ** n; for (let i = Math.floor(xa / T); i * T < xb; i++) for (let j = Math.floor(za / T); j * T < zb; j++) { const q = tuileEn(n, i, j); if (q) { const a = Math.floor(X(i * T)), b = Math.floor(Y((j + 1) * T)); c.drawImage(q, a, b, Math.ceil(X((i + 1) * T)) - a, Math.ceil(Y(j * T)) - b); } } } c.restore(); }
    const net = reseauPret(), tracer = (mini: number) => { if (!net) return; const p = new Path2D(), L = net.liens; if (k0 < 0.0022) for (let n = mini; n < 5; n++) p.addPath(net.classes[n]!); else for (let q = 0; q < L.length; q += 7) if (L[q + 2]! >= mini && Math.max(L[q + 3]!, L[q + 5]!) > xa - 3000 && Math.min(L[q + 3]!, L[q + 5]!) < xb + 3000 && Math.max(L[q + 4]!, L[q + 6]!) > za - 3000 && Math.min(L[q + 4]!, L[q + 6]!) < zb + 3000) net.trait(p, q / 7); c.save(); c.translate(W / 2, H / 2); c.scale(k, k); c.translate(-x, z); c.lineJoin = 'round'; c.strokeStyle = '#8d8064'; c.lineWidth = 1.4 / k; c.stroke(p); c.strokeStyle = '#fffaf0'; c.lineWidth = 0.8 / k; c.stroke(p); c.restore(); }, mini = k0 < 0.0022 ? 3 : k0 < 0.007 ? 2 : 1;
    if (!this.D.vues) tracer(mini); else { voileEntier(c, X, Y); c.globalAlpha = 0.42; tracer(Math.max(2, mini)); c.globalAlpha = 1; } /* l'ébauche ne sait pas ce qui a été vu : elle cache tout, sauf les grands axes en pâle, comme l'image nette */
    if (this.D.grain) { c.globalCompositeOperation = 'multiply'; c.globalAlpha = 0.75; c.fillStyle = teintePapier(); c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; }
  }

  private ecran = (wx: number, wz: number): [number, number] => [this.W / 2 + (wx - this.vue.x) * this.vue.k, this.H / 2 - (wz - this.vue.z) * this.vue.k];
  private pareils = false;
  /** Deux textes ne se recouvrent jamais, les plus importants d'abord ; ceux déjà lus restent, et ceux du bord sont prêts d'avance. */
  private choisir(now: number) {
    const { W, H, D, vue: { k } } = this, { wp, places, vues, ferry } = D, taken: [number, number, number, number][] = [], net = reseauPret(), P = this.ecran, avant = new Map(this.noms.filter((n) => !n.part).map((n) => [n.cle, n])), proche = this.choisis && Math.abs(Math.log(k / this.choisis.k)) < 0.22, premier = !this.choisis, /** l'échelle change : un nom qui n'a plus la place s'efface net, il ne passe pas par-dessus les autres */ zoome = !!this.choisis && Math.abs(Math.log(k / this.choisis.k)) > 0.02, l: Nom[] = [];
    { const f = this.dessus.getBoundingClientRect(); for (const e of this.hote.querySelectorAll('.loupe .btn')) { const r = e.getBoundingClientRect(); taken.push([r.left - f.left - 4, r.top - f.top - 4, r.right - f.left + 4, r.bottom - f.top + 4]); } taken.push([0, H - 40, 150, H]); } // aucun nom sous les boutons ni sous l'échelle
    const drapeau = wp && P(...wp); if (drapeau) taken.push([drapeau[0] - 13, drapeau[1] - 34, drapeau[0] + 13, drapeau[1]]); // la place de l'épingle
    const libre = (r: [number, number, number, number]) => !taken.some((q) => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]);
    const ajouter = (n: Omit<Nom, 'demi' | 'ne' | 'part'>, a: number, b: number) => { const demi = large(n.texte, n.font) / 2 + 5, r: [number, number, number, number] = [a - demi, b - 9, a + demi, b + 9]; if (!libre(r)) return false; taken.push(r); l.push({ ...n, demi, ne: avant.get(n.cle)?.ne ?? (premier ? -1e9 : now), part: 0 }); return true; };
    const s = ui.get(), [sx, sz] = P(s.pos[0], s.pos[2]), mx = Math.max(20, Math.min(W - 20, sx)), mz = Math.max(20, Math.min(H - 20, sz)), cercle = k < entiere(W, H) * 6; taken.push(cercle ? [mx - 30, mz > 60 ? mz - 48 : mz - 26, mx + 30, mz > 60 ? mz + 26 : mz + 50] : [mx - 15, mz - 15, mx + 15, mz + 15]); // place gardée pour soi et son nom
    for (const [p, a, b] of this.amis()) { const w = large(p.name, T15) / 2 + 5; taken.push([a - w, b - 9, a + w, b + 9]); }
    const encre = (a: number, b: number) => (dansVue(a, b) ? '#1c2b27' : '#8a8471'), dans = (a: number, b: number, m: number) => a >= 8 - m && b >= 14 - m && a <= W - 8 + m && b <= H - 8 + m;
    const villes = (m: number, liste: readonly Ville[]) => { if (!net) return; let n = l.filter((q) => q.vise?.v).length; const gros = k < 0.003, aere = k < 0.02 ? 1.9 : 1.2, max = Math.round((W + 2 * m) * (H + 2 * m) / (gros ? 52000 : 30000)); const { x, z } = this.vue, ex = (W / 2 + m) / k, ez = (H / 2 + m) / k; for (const v of liste) { if (n >= max) break; if (Math.abs(v.x - x) > ex || Math.abs(v.z - z) > ez) continue; const [a, b] = P(v.x, v.z); if (!dans(a, b, m) || m && dans(a, b, 0)) continue; /* hors de l'exploré : la plus grande ville à 45 km à la ronde, et les destinations en cours */ if (vues && !v.grande && !lieuConnu({ id: '', x: v.x, z: v.z, r: 900 })) continue; const cle = 'v' + v.i + ',' + v.j; if (l.some((q) => q.cle === cle) || k > 0.05 && places.some((f) => Math.hypot(f.x - v.x, f.z - v.z) * k < 30)) continue; const lw = large(v.nom, T17) / 2 * aere + 6; if (!libre([a - lw, b - 13 - 15 * aere, a + lw, b + 9 * aere])) continue; if (ajouter({ cle, texte: v.nom, x: v.x, z: v.z, dy: -13, font: gros && n < 9 ? T17 : T14, col: encre(v.x, v.z), halo: CLAIR, rond: gros && n < 9 ? 4.5 : 3.2, trait: encre(v.x, v.z), cale: false, vise: { w: lw, v } }, a, b - 13)) n++; } };
    const lieux = (m: number, liste: readonly Flat[]) => { if (!actif || k > 0.05) for (const f of liste) { const [a, b] = P(f.x, f.z); if (a < -6 - m || b < -6 - m || a > W + 6 + m || b > H + 6 + m || m && a >= -6 && b >= -6 && a <= W + 6 && b <= H + 6 || l.some((q) => q.cle === 'l' + f.id)) continue; const demi = large(f.label, T15) / 2 + 8, la = m ? a : Math.max(demi, Math.min(W - demi, a)), pris = drapeau && Math.hypot(drapeau[0] - a, drapeau[1] - b) < 26 || Math.hypot(sx - a, sz - b) < 24, dy = !m && b < 26 || pris ? 24 : -15; /* le nom s'écarte du repère, du véhicule et du bord */ ajouter({ cle: 'l' + f.id, texte: f.label, x: f.x, z: f.z, dy, font: T15, col: '#1c2b27', halo: CLAIR, rond: 4.5, trait: '#1c2b27', cale: true, vise: { w: demi } }, la, b + dy); } };
    if (proche && net) { villes(0, net.villes.filter((v) => avant.has('v' + v.i + ',' + v.j))); lieux(0, places.filter((f) => avant.has('l' + f.id))); }
    if (net) villes(0, net.villes); lieux(0, places);
    if (!actif) { ajouter({ cle: 'lac', texte: 'Lac des Rives', x: 10, z: 330, dy: 0, font: `italic ${Math.max(17, Math.min(34, 46 * k))}px "Roader Carte",serif`, col: '#1d5c6d', halo: 'rgba(164,210,205,.7)', rond: 0, trait: '', cale: false, vise: null }, ...P(10, 330)); if (!ferry) { const [a, b] = P(10, -215); ajouter({ cle: 'bac', texte: 'bac hors tension', x: 10, z: -215, dy: -12, font: 'italic 14px "Roader Carte",serif', col: '#1f4e5f', halo: 'rgba(164,210,205,.8)', rond: 0, trait: '', cale: false, vise: null }, a, b - 12); } }
    if (net) villes(this.mx, net.villes); lieux(this.mx, places);
    const la = new Set(l.map((n) => n.cle)); if (!premier) for (const n of this.noms) if (!la.has(n.cle) && !zoome) l.push(n.part ? n : { ...n, part: now }); this.noms = l; this.choisis = { k, t: now }; this.pareils = now - this.geste > REPOS; this.rechoisir = false;
  }
  private amis(): [ReturnType<typeof ui.get>['players'][number], number, number][] { const s = ui.get(), { W, H } = this, wp = this.D.wp && this.ecran(...this.D.wp), l: ReturnType<Feuille['amis']> = []; for (const p of s.players) if (p.pos && !p.tu && p.online && p.id !== s.me?.id && estProche(p.id)) { const [x, y] = this.ecran(p.pos[0], p.pos[2]), a = Math.max(12, Math.min(W - 12, x)), b = Math.max(12, Math.min(H - 12, y)); l.push([p, a, wp && Math.hypot(wp[0] - a, wp[1] - b) < 40 ? b + 22 : Math.max(10, b - 18)]); } return l; }
  /** Noms, amis, repère, soi et échelle : tout ce qui bouge ou garde sa taille. */
  private peint = '';
  private poser(now: number) {
    { const s = ui.get(); let am = 0; for (const p of s.players) if (p.pos && !p.tu) am += p.pos[0] * 1.7 + p.pos[2]; const v = this.vue, vif = this.noms.some((n) => n.part || now - n.ne < FONDU), k = [v.x, v.z, v.k, this.W, this.H, this.d, this.D.wp, s.pos[0].toFixed(1), s.pos[2].toFixed(1), s.heading.toFixed(2), Math.round(am), s.players.length, this.choisis?.t].join(); if (!vif && k === this.peint) return; this.peint = vif ? '' : k; }
    const { W, H, d, D } = this, k = this.vue.k, c = this.dessus.getContext('2d')!, P = this.ecran, s = ui.get(); if (now - this.geste < REPOS) this.pareils = false; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.dessus.width, this.dessus.height); c.setTransform(d, 0, 0, d, 0, 0);
    const ecrire = (texte: string, a: number, b: number, font: string, col: string, halo = CLAIR) => { const q = mot(texte, font, col, halo, d); c.drawImage(q, Math.round((a - q.width / d / 2) * d) / d, Math.round((b - q.height / d / 2) * d) / d, q.width / d, q.height / d); };
    for (const p of s.players) if (p.pos && !p.tu && p.online && p.id !== s.me?.id) { const [x, y] = P(p.pos[0], p.pos[2]), a = Math.max(12, Math.min(W - 12, x)), b = Math.max(12, Math.min(H - 12, y)), cher = estProche(p.id), q = cher ? 7 : 4; c.save(); c.translate(a, b); c.rotate(Math.PI / 4); c.fillStyle = cher ? '#e9ab1c' : '#f7f0dc'; c.strokeStyle = '#1c2b27'; c.lineWidth = 2; c.beginPath(); c.rect(-q, -q, 2 * q, 2 * q); c.fill(); c.stroke(); c.restore(); }
    for (const [p, a, b] of this.amis()) ecrire(p.name, a, b, T15, '#1c2b27');
    this.noms = this.noms.filter((n) => !n.part || now - n.part < FONDU);
    for (const n of this.noms) { const [a, b] = P(n.x, n.z); if (a < -n.demi || b < -30 || a > W + n.demi || b > H + 30) continue; /* un nom se lève en entrant dans le cadre, il n'y arrive jamais coupé */ const bord = n.vise ? Math.max(0, Math.min(1, 1 + ((n.cale ? 14 : 0) + Math.min(a - 8, b - 14, W - 8 - a, H - 8 - b)) / 8)) : 1; if (!bord) continue; c.globalAlpha = bord * (n.part ? 1 - (now - n.part) / FONDU : Math.min(1, (now - n.ne) / FONDU + 0.05)); const la = n.cale && a > -6 && a < W + 6 ? Math.max(n.demi + 3, Math.min(W - n.demi - 3, a)) : a; ecrire(n.texte, la, b + n.dy, n.font, n.col, n.halo); if (n.rond) { c.fillStyle = '#f7f0dc'; c.strokeStyle = n.trait; c.lineWidth = 2; c.beginPath(); c.arc(a, b, n.rond, 0, 7); c.fill(); c.stroke(); } } c.globalAlpha = 1;
    const flag = (a: number, b: number) => { c.lineWidth = 2; c.strokeStyle = '#fff8e8'; c.fillStyle = '#c23f17'; c.beginPath(); c.moveTo(a, b); c.bezierCurveTo(a - 4, b - 10, a - 11, b - 13, a - 11, b - 21); c.arc(a, b - 21, 11, Math.PI, 0); c.bezierCurveTo(a + 11, b - 13, a + 4, b - 10, a, b); c.fill(); c.stroke(); c.fillStyle = '#fff8e8'; c.beginPath(); c.arc(a, b - 21, 4, 0, 7); c.fill(); }; if (D.wp) flag(...P(...D.wp));
    // soi : toujours visible, retenu au bord du cadre s'il est ailleurs, cerclé dans la vue d'ensemble
    const [sx, sz] = P(s.pos[0], s.pos[2]), mx = Math.max(20, Math.min(W - 20, sx)), mz = Math.max(20, Math.min(H - 20, sz)); if (k < entiere(W, H) * 6) { c.strokeStyle = '#fff8e8'; c.lineWidth = 6; c.beginPath(); c.arc(mx, mz, 23, 0, 7); c.stroke(); c.strokeStyle = '#1f5a4c'; c.lineWidth = 3; c.stroke(); ecrire('Vous', mx, mz > 60 ? mz - 36 : mz + 38, '800 16px "Roader Texte",sans-serif', '#1f5a4c'); }
    c.save(); c.translate(mx, mz); c.rotate(s.heading); c.fillStyle = '#1f5a4c'; c.strokeStyle = '#fff8e8'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(0, -14); c.lineTo(10, 11); c.lineTo(0, 5); c.lineTo(-10, 11); c.closePath(); c.fill(); c.stroke(); c.restore();
    // échelle
    const bar = [50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000, 200000, 500000].find((m) => m * k > 60) ?? 1000000, bw = bar * k, by = H - 18; c.fillStyle = 'rgba(247,240,220,.9)'; c.fillRect(10, by - 16, bw + 16, 26); c.fillStyle = '#1c2b27'; c.fillRect(18, by, bw / 2, 4); c.strokeStyle = '#1c2b27'; c.lineWidth = 1; c.strokeRect(18, by, bw, 4); c.font = '700 13px "Roader Texte",sans-serif'; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillText(km(bar), 18, by - 4);
  }
  /** Le nom ou le point touché, le plus près d'abord. */
  viser(a: number, b: number, d: number): Vise | undefined { return this.noms.filter((n) => n.vise && !n.part).map((n) => { const [x, y] = this.ecran(n.x, n.z); return { s: { a: x, b: y, w: n.vise!.w, nom: n.texte, x: n.x, z: n.z, v: n.vise!.v }, e: Math.abs(a - x) < n.vise!.w && Math.abs(b - y + 14) < 11 ? 1 : Math.hypot(a - x, b - y) }; }).filter((q) => q.e < d).sort((p, q) => p.e - q.e)[0]?.s; }
}
/** Le papier sur une toile : comme motif, il se pose deux fois plus vite que l'image d'origine. */
let toilePapier: HTMLCanvasElement | null = null; const fibre = () => { if (toilePapier) return toilePapier; const q = document.createElement('canvas'); q.width = papier.naturalWidth; q.height = papier.naturalHeight; q.getContext('2d')!.drawImage(papier, 0, 0); return (toilePapier = q); };
/** Couleur moyenne du papier, pour l'ébauche. */
let moyenne = ''; const teintePapier = () => { if (moyenne) return moyenne; const q = document.createElement('canvas'); q.width = q.height = 1; const c = q.getContext('2d')!; c.imageSmoothingQuality = 'high'; c.drawImage(papier, 0, 0, 1, 1); const p = c.getImageData(0, 0, 1, 1).data; return (moyenne = `rgb(${p[0]},${p[1]},${p[2]})`); };
