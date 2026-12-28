/** Carte topographique : relief réel, routes parcourues, amis et repère posé au doigt. */
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { actif, FERRY, FLATS, ROADS, type Flat } from '@roader/world';
import { ui } from './store.ts';
import { Btn, Icon, Sheet, useApi, useUi } from './commun.tsx';
import { amiSuivi, dansVue, lieuConnu, nomDe, nommer, retrouver, useGuide } from './suivi.ts';
import { COTE, demander, FOND, NMAX, NMIN, PAS0, paveEn, placeVille, preparerFond, reseauPret, enReleve, suivreReleve, tuileEn, versionReleve } from './continent.ts';
import type { Demande, Ville } from './releve.worker.ts';
import { voiler } from './voile.ts';
import './carte.css';
import { isSeen, km, MAP, mins, STRETCHES, topo, topoNow, visibleTiles, ZONE } from './topo.ts';

/** Ce qui est nommé à l'écran, pour le choisir d'un geste. */
interface Vise { a: number; b: number; /** demi-largeur du nom */ w: number; nom: string; x: number; z: number; v?: Ville }
interface View { x: number; z: number; k: number } // centre en mètres, pixels par mètre
const KMAX = 2.4, /** ce qui doit tenir à l'écran : la feuille, ou les terres sans leur marge d'océan */ TX = actif ? MAP.z1 - MAP.z0 : MAP.x1 - MAP.x0, SECRET = new Set(['poste', 'belvedere']), LX = MAP.x1 - MAP.x0, LZ = MAP.z1 - MAP.z0, /** taille de la feuille par rapport à Rives */ E = TX / 3800, MARGE = (actif ? 20 : 90) * E, CX = (MAP.x0 + MAP.x1) / 2, CZ = (MAP.z0 + MAP.z1) / 2;
/** La feuille est un vrai papier : grain, taches, plis et bords sont fixés au terrain, ils glissent et grossissent avec lui. */
const papier = new Image(); papier.src = new URL('./matiere/papier.webp', import.meta.url).href;
const TACHES: [number, number, number][] = [[-1180, 1270, 150], [820, -1690, 190], [1420, 1830, 120], [-620, -1090, 95], [310, 530, 80]].map(([x, z, r]) => [CX + x! * E, CZ + z! * E, r! * E]); // fonds de tasse et traces de doigts
if (actif) preparerFond(MAP.x0, MAP.x1, MAP.z0, MAP.z1);
/** Échelle à laquelle toute la feuille tient dans le cadre : c'est la butée du zoom arrière. */
const entiere = (W: number, H: number) => Math.min(W / (TX * (actif ? 0.97 : 1.05)), H / (LZ * (actif ? 1.012 : 1.045)));
const borne = (v: View, W: number, H: number): View => {
  const k = Math.max(entiere(W, H), Math.min(KMAX, v.k)), cale = (o: number, a: number, b: number, vu: number) => { const r = Math.min((b - a) / 2, vu * 0.32); return Math.max(a + r, Math.min(b - r, o)); }; // le bord de la feuille se voit, sans laisser la table vide
  return { k, x: cale(v.x, MAP.x0, MAP.x1, W / k), z: cale(v.z, MAP.z0, MAP.z1, H / k) };
};
/** Vue de départ : soi et le but, tous deux dans le cadre. */
const cadrage = (p: readonly number[], w: [number, number] | null, W: number, H: number): View => { const x = p[0]!, z = p[2]!; if (!w) return borne({ x: x + 60, z: z + 60, k: 0.4 }, W, H); return borne({ x: (x + w[0]) / 2, z: (z + w[1]) / 2, k: Math.min(0.8, (W - 150) / Math.max(60, Math.abs(x - w[0])), (H - 130) / Math.max(60, Math.abs(z - w[1]))) }, W, H); };
/** Encre des routes du continent selon leur classe : largeur, couleur, liseré. */
const ENCRE = [[1.4, '#fffaf0', '#8d8064'], [1.6, '#fffaf0', '#8d8064'], [2.2, '#fff3cf', '#86704a'], [3, '#f6d9a0', '#7a4f24'], [4, '#5b86a8', '#f7f0dc']] as const;

export function Carte() {
  const vises = useRef<Vise[]>([]), aPied = useUi((s) => s.mode === 'pied');
  const api = useApi(), ref = useRef<HTMLCanvasElement>(null), wp = useUi((s) => s.waypoint), players = useUi((s) => s.players), me = useUi((s) => s.me?.id), ferry = useUi((s) => !!s.bac?.active), journal = useUi((s) => s.me?.journal), vues = useUi((s) => s.carteVue), courses = useUi((s) => s.courses), way = useGuide((g) => g.route), metres = useGuide((g) => g.metres), secondes = useGuide((g) => g.secondes), sans = useGuide((g) => g.sans);
  const cell = useUi((s) => Math.round(s.pos[0] / 6) + ',' + Math.round(s.pos[2] / 6)), [ready, setReady] = useState(!!topoNow()), [grainPret, setGrain] = useState(papier.complete && papier.naturalWidth > 0), [size, setSize] = useState([0, 0]);
  const [view, setView] = useState<View>(() => { return cadrage(ui.get().pos, ui.get().waypoint, innerWidth < 760 ? innerWidth : innerWidth - 420, innerWidth < 760 ? innerHeight * 0.5 : innerHeight - 170); });
  const cur = useRef(view); cur.current = view;
  const move = useCallback((f: (v: View) => View) => setView((v) => { const c = ref.current; return borne(f(v), c?.clientWidth || innerWidth, c?.clientHeight || innerHeight); }), []);
  const releve = useSyncExternalStore(suivreReleve, versionReleve), leve = useSyncExternalStore(suivreReleve, enReleve), avant = useRef<View | null>(null);
  useEffect(() => { let on = true; void topo().then(() => { if (on) setReady(true); }); return () => { on = false; }; }, []);
  useEffect(() => { if (grainPret) return; let on = true; void papier.decode().then(() => { if (on) setGrain(true); }, () => {}); return () => { on = false; }; }, [grainPret]);
  useEffect(() => { const o = new ResizeObserver(() => { const c = ref.current; if (c) { setSize([c.clientWidth, c.clientHeight]); move((v) => v); } }); o.observe(ref.current!); return () => o.disconnect(); }, []);
  // un lieu à l'écart n'apparaît qu'une fois découvert sur place ou noté dans le carnet
  const known = useCallback((f: Flat) => (!SECRET.has(f.id) || isSeen('lieu:' + f.id) || !!journal?.some((j) => /poste|belv/i.test(j.key + j.text))) && lieuConnu(f), [journal, vues, courses]);
  const places = useMemo(() => { const p = ui.get().pos, l: (Flat & { d: number })[] = []; for (const f of FLATS) if (known(f) && !l.some((q) => Math.hypot(q.x - f.x, q.z - f.z) < 12 || q.label === f.label && Math.hypot(q.x - f.x, q.z - f.z) < 400)) l.push({ ...f, d: Math.hypot(f.x - p[0], f.z - p[2]) }); return l.sort((a, b) => a.d - b.d); }, [known, cell]); // un lieu réel n'y figure qu'une fois, le plus proche d'abord

  useEffect(() => {
    const cv = ref.current; if (!cv || !size[0]) return; let paves: Demande[] = [];
    const d = Math.min(2, devicePixelRatio || 1), [W, H] = size as [number, number]; cv.width = W * d; cv.height = H * d;
    const c = cv.getContext('2d')!, { x, z, k } = view, X = (wx: number) => W / 2 + (wx - x) * k, Y = (wz: number) => H / 2 - (wz - z) * k;
    const fx = X(MAP.x0) - MARGE * k, fy = Y(MAP.z1) - MARGE * k, fw = (MAP.x1 - MAP.x0 + 2 * MARGE) * k, fh = (MAP.z1 - MAP.z0 + 2 * MARGE) * k;
    // la table sous la feuille, puis la feuille et son ombre : on voit le bord en bout de course
    c.setTransform(d, 0, 0, d, 0, 0); c.fillStyle = '#16332e'; c.fillRect(0, 0, W, H); c.save(); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 26 * d; c.shadowOffsetY = 7 * d; c.fillStyle = '#efe5c8'; c.fillRect(fx, fy, fw, fh); c.restore();
    const t = actif ? null : topoNow(), hw = W / 2 / k, hh = H / 2 / k, xa = Math.max(MAP.x0, x - hw), xb = Math.min(MAP.x1, x + hw), za = Math.max(MAP.z0, z - hh), zb = Math.min(MAP.z1, z + hh), net = reseauPret();
    if (actif) { // relief en tuiles : les plus grossières d'abord, remplacées dès que les fines arrivent
      const N = Math.max(NMIN, Math.min(NMAX, Math.round(Math.log2(1.35 / (k * PAS0))))), veut: Demande[] = []; c.imageSmoothingEnabled = true; c.save(); c.beginPath(); c.rect(X(MAP.x0), Y(MAP.z1), LX * k, LZ * k); c.clip();
      for (let n = NMAX; n >= N; n--) { const T = COTE * PAS0 * 2 ** n; for (let i = Math.floor(xa / T); i * T < xb; i++) for (let j = Math.floor(za / T); j * T < zb; j++) { const q = tuileEn(n, i, j); if (q) { const a = Math.floor(X(i * T)), b = Math.floor(Y((j + 1) * T)); c.drawImage(q, a, b, Math.ceil(X((i + 1) * T)) - a, Math.ceil(Y(j * T)) - b); } if (n === N || n === N + 3) veut.push({ t: 'tuile', n, i, j }); } } c.restore();
      const loin = (q: Demande) => { if (q.t !== 'tuile') return 0; const T = COTE * PAS0 * 2 ** q.n; return Math.hypot((q.i + 0.5) * T - x, (q.j + 0.5) * T - z) - (q.n - N) * 1e7; }; veut.sort((a, b) => loin(a) - loin(b)); // d'abord un fond grossier, puis le centre, puis les bords
      const pv = new Map<string, Demande>(); if (net && k > 0.015) for (let q = 0, L = net.liens; q < L.length; q += 7) if (Math.max(L[q + 3]!, L[q + 5]!) > xa && Math.min(L[q + 3]!, L[q + 5]!) < xb && Math.max(L[q + 4]!, L[q + 6]!) > za && Math.min(L[q + 4]!, L[q + 6]!) < zb) { const i = Math.floor(L[q]! / 4), j = Math.floor(L[q + 1]! / 4); pv.set(i + ',' + j, { t: 'routes', i, j, tout: k > 0.07 }); }
      paves = [...pv.values()]; const vl = new Map<string, Demande>(); if (net && k > 0.008) for (const v of net.villes) if (!v.vrai && v.x > xa - 2000 && v.x < xb + 2000 && v.z > za - 2000 && v.z < zb + 2000) { const i = Math.floor(v.i / 8), j = Math.floor(v.j / 8); vl.set(i + ',' + j, { t: 'villes', i, j }); } demander([...(k < 0.02 ? [FOND[0]!] : []), ...vl.values(), ...veut, ...paves, ...FOND]);
    }
    if (t) { c.imageSmoothingEnabled = true; const q = ZONE.step / 2; c.drawImage(t.shade, X(MAP.x0 - q), Y(MAP.z1 + q), t.shade.width * ZONE.step * k, t.shade.height * ZONE.step * k); }
    c.save(); c.translate(W / 2, H / 2); c.scale(k, k); c.translate(-x, z); c.lineCap = c.lineJoin = 'round';
    if (t) for (const q of visibleTiles(t, x - hw, x + hw, z - hh, z + hh)) {
      if (k > 0.24) { c.strokeStyle = 'rgba(140,98,56,.32)'; c.lineWidth = 0.8 / k; c.stroke(q.fine); }
      c.strokeStyle = 'rgba(130,84,44,.62)'; c.lineWidth = 1.2 / k; c.stroke(q.bold); c.strokeStyle = 'rgba(30,96,110,.3)'; c.lineWidth = 0.8 / k; c.stroke(q.deep); c.strokeStyle = '#2f7482'; c.lineWidth = 1.5 / k; c.stroke(q.shore);
    }
    // bouts de route locaux : ceux qu'on n'a pas faits passent sous le voile, les autres au-dessus de tout
    const bouts = (faits: boolean | null) => { if (!actif || k > 0.05) for (const pass of [0, 1]) for (const s of STRETCHES) {
      const gravel = s.road.surface === 'gravier', seen = isSeen(s.road.id + ':' + s.chunk), w = Math.max(gravel ? 2.2 : 3.6, s.road.half * 1.7 * k) / k; if (faits !== null && faits !== seen) continue;
      c.setLineDash(s.tunnel ? [7 / k, 6 / k] : gravel && pass ? [6 / k, 5 / k] : []);
      c.lineWidth = pass ? w : w + 2.2 / k; c.strokeStyle = pass ? (seen ? (gravel ? '#fff6dc' : '#f4c04e') : '#fffaf0') : seen ? '#6b3f1c' : '#8d8064'; c.stroke(s.path);
    } c.setLineDash([]); }, couvrir = () => { if (!vues) return; c.save(); c.setTransform(d, 0, 0, d, 0, 0); voiler(c, vues, X, Y, k, paves.flatMap((q) => (q.t === 'routes' ? paveEn(q.i, q.j, q.tout)?.traces ?? [] : [])).map((e) => e.t.pts)); c.restore(); };
    if (net) { // réseau du continent : grands axes de loin, tracés exacts de près
      c.strokeStyle = '#4b8fa0'; c.lineWidth = 1.6 / k; c.stroke(net.fleuves); if (k > 0.0022 && k < 0.05) { c.lineWidth = 0.9 / k; c.stroke(net.rivieres); }
      const mini = k < 0.0022 ? 3 : k < 0.007 ? 2 : 1, fin = Math.min(1, 0.55 + k * 90); let par = net.classes;
      if (k > 0.0022) { par = [0, 1, 2, 3, 4].map(() => new Path2D()); const la = new Set(paves.map((q) => q.t === 'routes' && paveEn(q.i, q.j, q.tout) ? q.i + ',' + q.j : '')); for (let q = 0, L = net.liens; q < L.length; q += 7) { if (L[q + 2]! < mini || Math.max(L[q + 3]!, L[q + 5]!) < xa - 3000 || Math.min(L[q + 3]!, L[q + 5]!) > xb + 3000 || Math.max(L[q + 4]!, L[q + 6]!) < za - 3000 || Math.min(L[q + 4]!, L[q + 6]!) > zb + 3000 || la.has(Math.floor(L[q]! / 4) + ',' + Math.floor(L[q + 1]! / 4))) continue; net.trait(par[L[q + 2]!]!, q / 7); } }
      const exacts = paves.flatMap((q) => (q.t === 'routes' ? paveEn(q.i, q.j, q.tout)?.traces ?? [] : [])).filter((e) => !e.t.menue || k > 0.07);
      const tracer = (de: number, a4: number) => { for (const pass of [0, 1]) { for (let cl = Math.max(mini, de); cl <= a4; cl++) { const [l, a, b] = ENCRE[cl]!; c.strokeStyle = pass ? a : b; c.lineWidth = (pass ? l * fin : l * fin + 1.6) / k; c.stroke(par[cl]!); } for (let cl = de; cl <= a4; cl++) for (const e of exacts) if (e.t.classe === cl) { const [l, a, b] = ENCRE[cl]!, w = Math.max(e.t.menue ? 1.3 : l, 6 * k); c.strokeStyle = pass ? a : b; c.lineWidth = (pass ? w : w + 1.8) / k; c.setLineDash(e.t.piste && pass ? [6 / k, 5 / k] : []); c.stroke(e.p); } c.setLineDash([]); } };
      tracer(0, 4); bouts(false); couvrir(); if (vues) { c.globalAlpha = 0.42; tracer(2, 4); c.globalAlpha = 1; } bouts(true); // hors des cases vues, les grands axes restent, en pâle
    } else if (actif) { bouts(false); couvrir(); bouts(true); } else bouts(null);
    if (!actif) { c.setLineDash(ferry ? [] : [5 / k, 6 / k]); c.strokeStyle = ferry ? '#1f4e5f' : 'rgba(31,78,95,.65)'; c.lineWidth = 2 / k; c.beginPath(); c.moveTo(FERRY.west.x, -FERRY.west.z); c.lineTo(FERRY.east.x, -FERRY.east.z); c.stroke(); c.setLineDash([]); }
    if (way?.suite) { const p = way.points[way.points.length - 1]!; c.beginPath(); c.moveTo(p[0], -p[1]); for (const [a, b] of way.suite.points) c.lineTo(a, -b); c.lineJoin = 'round'; c.strokeStyle = '#fff8e8'; c.lineWidth = 6 / k; c.stroke(); c.setLineDash([9 / k, 6 / k]); c.strokeStyle = '#c23f17'; c.lineWidth = 3.4 / k; c.stroke(); c.setLineDash([]); }
    if (way) { c.beginPath(); way.points.forEach(([a, b], i) => (i ? c.lineTo(a, -b) : c.moveTo(a, -b))); c.strokeStyle = '#fff8e8'; c.lineWidth = 8 / k; c.stroke(); c.strokeStyle = '#c23f17'; c.lineWidth = 4.6 / k; c.stroke(); }
    c.restore();

    // papier : même transformation que le dessin
    c.save(); c.beginPath(); c.rect(fx, fy, fw, fh); c.clip(); c.strokeStyle = 'rgba(70,48,14,.55)'; c.lineWidth = Math.max(1, Math.min(6, 5 * k * E)); c.strokeRect(X(MAP.x0), Y(MAP.z1), (MAP.x1 - MAP.x0) * k, (MAP.z1 - MAP.z0) * k);
    const grain = grainPret && c.createPattern(papier, 'repeat'); if (grain) { const f = k * E * 1.6, e = f > 4 ? f / 2 ** Math.ceil(Math.log2(f / 4)) : f; /* de très près, le même grain se répète plus fin, toujours ancré à la feuille */ grain.setTransform(new DOMMatrix([e, 0, 0, e, fx, fy])); c.globalCompositeOperation = 'multiply'; c.globalAlpha = 0.75; c.fillStyle = grain; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; }
    for (const [tx, tz, r] of TACHES) { const a = X(tx), b = Y(tz), q = r * k; if (a + q < 0 || a - q > W || b + q < 0 || b - q > H) continue; const g = c.createRadialGradient(a, b, q * 0.2, a, b, q); g.addColorStop(0, 'rgba(120,78,28,.05)'); g.addColorStop(0.82, 'rgba(120,78,28,.09)'); g.addColorStop(0.92, 'rgba(110,68,22,.22)'); g.addColorStop(1, 'rgba(120,78,28,0)'); c.fillStyle = g; c.beginPath(); c.arc(a, b, q, 0, 7); c.fill(); }
    // un pli : creux sombre d'un côté, arête claire de l'autre, en alternance
    const pli = (debout: boolean, o: number, sens: number, L: number, fort: number) => { if (o < -L - 4 || o > (debout ? W : H) + L + 4) return; const g = debout ? c.createLinearGradient(-L, 0, L, 0) : c.createLinearGradient(0, -L, 0, L), S = 'rgba(70,48,14,', C = 'rgba(255,252,235,', a = sens > 0 ? S : C, b = sens > 0 ? C : S; for (const [q, t, v] of [[0, a, 0], [0.3, a, 0.02], [0.44, a, 0.07], [0.5, a, 0.03], [0.56, b, 0.06], [0.7, b, 0.02], [1, b, 0]] as const) g.addColorStop(q, t + v + ')'); c.fillStyle = g; const a0 = Math.max(0, debout ? fy : fx), a1 = Math.min(debout ? H : W, debout ? fy + fh : fx + fw);
      // la fibre du papier ne casse pas droit, et le pli s'use par endroits
      for (let q = a0; q < a1; q += 6) { const w = (q - (debout ? fy : fx)), e = o + Math.sin(w * 0.021) * 1.6 + Math.sin(w * 0.067 + 1) * 0.8; c.globalAlpha = fort * (0.72 + 0.28 * Math.sin(w * 0.013 + 2)); c.save(); if (debout) { c.translate(e, 0); c.fillRect(-L, q, 2 * L, Math.min(6, a1 - q)); } else { c.translate(0, e); c.fillRect(q, -L, Math.min(6, a1 - q), 2 * L); } c.restore(); } c.globalAlpha = 1; };
    // la grande feuille se replie en quatre à chaque agrandissement : on garde toujours un pli sous les yeux, à sa place sur le terrain
    for (const debout of [true, false]) { const a0 = debout ? MAP.x0 : MAP.z0, l = debout ? LX : LZ, va = debout ? xa : za, vb = debout ? xb : zb; for (let n = 6, premier = true; premier || (E > 2 && l / n * k > 300); n *= 4, premier = false) { const p = l / n, fort = premier ? 1 : Math.min(1, (p * k - 300) / 300), L = Math.min(44, p * 0.054 * k); for (let i = Math.max(1, Math.floor((va - a0) / p)); i < n && a0 + (i - 1) * p < vb; i++) if (premier || i % 4) pli(debout, debout ? X(a0 + i * p) : Y(a0 + i * p), i % 2 ? 1 : -1, L, fort); } } c.restore();

    // étiquettes : deux textes ne se recouvrent jamais, les plus importants d'abord
    const taken: [number, number, number, number][] = [];
    { const f = ref.current!.getBoundingClientRect(); for (const e of ref.current!.parentElement!.querySelectorAll('.loupe .btn')) { const r = e.getBoundingClientRect(); taken.push([r.left - f.left - 4, r.top - f.top - 4, r.right - f.left + 4, r.bottom - f.top + 4]); } taken.push([0, H - 40, 150, H]); } // aucun nom sous les boutons ni sous l'échelle
    if (wp) taken.push([X(wp[0]) - 13, Y(wp[1]) - 34, X(wp[0]) + 13, Y(wp[1])]); // la place de l'épingle
    const label = (text: string, a: number, b: number, font: string, col: string, halo = 'rgba(247,240,220,.92)', force = false) => {
      c.font = font; c.textAlign = 'center'; c.textBaseline = 'middle'; const w = c.measureText(text).width / 2 + 5, r: [number, number, number, number] = [a - w, b - 9, a + w, b + 9];
      if (!force && (r[2] < 0 || r[0] > W || r[3] < 0 || r[1] > H || taken.some((q) => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]))) return false;
      taken.push(r); c.lineWidth = 4; c.lineJoin = 'round'; c.strokeStyle = halo; c.strokeText(text, a, b); c.fillStyle = col; c.fillText(text, a, b); return true;
    };
    const encre = (a: number, b: number) => (dansVue(a, b) ? '#1c2b27' : '#8a8471');
    const s = ui.get(), mx = Math.max(20, Math.min(W - 20, X(s.pos[0]))), mz = Math.max(20, Math.min(H - 20, Y(s.pos[2]))), cercle = k < entiere(W, H) * 6; taken.push(cercle ? [mx - 30, mz > 60 ? mz - 48 : mz - 26, mx + 30, mz > 60 ? mz + 26 : mz + 50] : [mx - 15, mz - 15, mx + 15, mz + 15]); // place gardée pour soi et son nom
    for (const p of players) if (p.pos && p.online && p.id !== me) {
      const a = Math.max(12, Math.min(W - 12, X(p.pos[0]))), b = Math.max(12, Math.min(H - 12, Y(p.pos[2])));
      c.save(); c.translate(a, b); c.rotate(Math.PI / 4); const cher = ui.get().me?.friends.includes(p.id), q = cher ? 7 : 4; c.fillStyle = cher ? '#e9ab1c' : '#f7f0dc'; c.strokeStyle = '#1c2b27'; c.lineWidth = 2; c.beginPath(); c.rect(-q, -q, 2 * q, 2 * q); c.fill(); c.stroke(); c.restore(); if (ui.get().me?.friends.includes(p.id)) label(p.name, a, wp && Math.hypot(X(wp[0]) - a, Y(wp[1]) - b) < 40 ? b + 22 : Math.max(10, b - 18), '700 15px "Roader Texte",sans-serif', '#1c2b27', undefined, true);
    }
    vises.current = []; if (net) { let n = 0; const gros = k < 0.003, aere = k < 0.02 ? 1.9 : 1.2, max = Math.round(W * H / (gros ? 52000 : 30000)); for (const v of net.villes) { if (n >= max) break; const a = X(v.x), b = Y(v.z); /* hors de l'exploré : la plus grande ville à 45 km à la ronde, et les destinations en cours */ if (vues && !v.grande && !lieuConnu({ id: '', x: v.x, z: v.z, r: 900 })) continue; if (a < 8 || b < 14 || a > W - 8 || b > H - 8) continue; if (k > 0.05 && places.some((f) => Math.hypot(f.x - v.x, f.z - v.z) * k < 30)) continue; c.font = '700 17px "Roader Texte",sans-serif'; const lw = c.measureText(v.nom).width / 2 * aere + 6; if (taken.some((q) => a - lw < q[2] && a + lw > q[0] && b - 13 - 15 * aere < q[3] && b + 9 * aere > q[1])) continue; if (!label(v.nom, a, b - 13, gros && n < 9 ? '700 17px "Roader Texte",sans-serif' : '700 14px "Roader Texte",sans-serif', encre(v.x, v.z))) continue; n++; vises.current.push({ a, b, w: lw, nom: v.nom, x: v.x, z: v.z, v }); c.fillStyle = '#f7f0dc'; c.strokeStyle = encre(v.x, v.z); c.lineWidth = 2; c.beginPath(); c.arc(a, b, gros && n <= 9 ? 4.5 : 3.2, 0, 7); c.fill(); c.stroke(); } }
    if (!actif || k > 0.05) for (const f of places) { const a = X(f.x), b = Y(f.z); if (a < -6 || b < -6 || a > W + 6 || b > H + 6) continue; c.font = '700 15px "Roader Texte",sans-serif'; const demi = c.measureText(f.label).width / 2 + 8, la = Math.max(demi, Math.min(W - demi, a)), pris = wp && Math.hypot(X(wp[0]) - a, Y(wp[1]) - b) < 26 || Math.hypot(X(ui.get().pos[0]) - a, Y(ui.get().pos[2]) - b) < 24; /* le nom s'écarte du repère, du véhicule et du bord */ if (label(f.label, la, b < 26 || pris ? b + 24 : b - 15, '700 15px "Roader Texte",sans-serif', '#1c2b27')) { vises.current.push({ a, b, w: demi, nom: f.label, x: f.x, z: f.z }); c.fillStyle = '#f7f0dc'; c.strokeStyle = '#1c2b27'; c.lineWidth = 2; c.beginPath(); c.arc(a, b, 4.5, 0, 7); c.fill(); c.stroke(); } }
    if (!actif) label('Lac des Rives', X(10), Y(330), `italic ${Math.max(17, Math.min(34, 46 * k))}px "Roader Carte",serif`, '#1d5c6d', 'rgba(164,210,205,.7)');
    if (!ferry && !actif) label('bac hors tension', X(10), Y(-215) - 12, 'italic 14px "Roader Carte",serif', '#1f4e5f', 'rgba(164,210,205,.8)');

    const flag = (a: number, b: number) => { c.lineWidth = 2; c.strokeStyle = '#fff8e8'; c.fillStyle = '#c23f17'; c.beginPath(); c.moveTo(a, b); c.bezierCurveTo(a - 4, b - 10, a - 11, b - 13, a - 11, b - 21); c.arc(a, b - 21, 11, Math.PI, 0); c.bezierCurveTo(a + 11, b - 13, a + 4, b - 10, a, b); c.fill(); c.stroke(); c.fillStyle = '#fff8e8'; c.beginPath(); c.arc(a, b - 21, 4, 0, 7); c.fill(); };
    if (wp) flag(X(wp[0]), Y(wp[1]));
    // soi : toujours visible, retenu au bord du cadre s'il est ailleurs, cerclé dans la vue d'ensemble
    if (cercle) { c.strokeStyle = '#fff8e8'; c.lineWidth = 6; c.beginPath(); c.arc(mx, mz, 23, 0, 7); c.stroke(); c.strokeStyle = '#1f5a4c'; c.lineWidth = 3; c.stroke(); label('Vous', mx, mz > 60 ? mz - 36 : mz + 38, '800 16px "Roader Texte",sans-serif', '#1f5a4c', undefined, true); }
    c.save(); c.translate(mx, mz); c.rotate(s.heading); c.fillStyle = '#1f5a4c'; c.strokeStyle = '#fff8e8'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(0, -14); c.lineTo(10, 11); c.lineTo(0, 5); c.lineTo(-10, 11); c.closePath(); c.fill(); c.stroke(); c.restore();
    // échelle
    const bar = [50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000, 200000, 500000].find((m) => m * k > 60) ?? 1000000, bw = bar * k, by = H - 18; c.fillStyle = 'rgba(247,240,220,.9)'; c.fillRect(10, by - 16, bw + 16, 26); c.fillStyle = '#1c2b27'; c.fillRect(18, by, bw / 2, 4); c.strokeStyle = '#1c2b27'; c.lineWidth = 1; c.strokeRect(18, by, bw, 4); c.font = '700 13px "Roader Texte",sans-serif'; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillText(km(bar), 18, by - 4);
  }, [view, size, ready, grainPret, wp, players, me, ferry, way, cell, places, releve, vues]);

  // glisser, pincer, poser
  const pts = useRef(new Map<number, [number, number]>()), moved = useRef(false);
  const at = (e: { clientX: number; clientY: number }): [number, number] => { const r = ref.current!.getBoundingClientRect(), v = cur.current; return [v.x + (e.clientX - r.left - r.width / 2) / v.k, v.z - (e.clientY - r.top - r.height / 2) / v.k]; };
  const zoom = (f: number, about?: [number, number]) => move((v) => { const c = ref.current!, k = Math.max(entiere(c.clientWidth, c.clientHeight), Math.min(KMAX, v.k * f)), q = about ?? [v.x, v.z], s = v.k / k; return { k, x: q[0] + (v.x - q[0]) * s, z: q[1] + (v.z - q[1]) * s }; });
  const zoomRef = useRef(zoom); zoomRef.current = zoom;
  useEffect(() => { const c = ref.current!, w = (e: WheelEvent) => { e.preventDefault(); zoomRef.current(Math.exp(-e.deltaY * 0.0014), at(e)); }; c.addEventListener('wheel', w, { passive: false }); return () => c.removeEventListener('wheel', w); }, []);
  const up = (e: React.PointerEvent) => { const had = pts.current.delete(e.pointerId); if (had && !moved.current && !pts.current.size && e.type === 'pointerup') { const r = ref.current!.getBoundingClientRect(), s = viser(e.clientX - r.left, e.clientY - r.top, e.pointerType === 'touch' ? 24 : 15); if (s) { void choisir(s); return; } const p = at(e); if (p[0] > MAP.x0 && p[0] < MAP.x1 && p[1] > MAP.z0 && p[1] < MAP.z1) api.waypoint(p); } };
  /** Le nom ou le point touché sur la carte. */
  const viser = (a: number, b: number, d: number) => vises.current.map((s) => ({ s, e: Math.abs(a - s.a) < s.w && Math.abs(b - s.b + 14) < 11 ? 1 : Math.hypot(a - s.a, b - s.b) })).filter((q) => q.e < d).sort((p, q) => p.e - q.e)[0]?.s;
  const choisir = async (s: Vise) => { const v = s.v ? await placeVille(s.v) : s, p: [number, number] = [v.x, v.z]; nommer(p, s.nom); api.waypoint(p); };
  const here = () => { const p = ui.get().pos; move((v) => ({ ...v, x: p[0], z: p[2], k: Math.max(v.k, 0.4) })); };
  /** Toute la feuille d'un geste ; un second revient où l'on était, sur soi. */
  const vaste = view.k <= entiere(size[0] || innerWidth, size[1] || innerHeight) * 1.02, toute = () => { if (vaste) { const p = ui.get().pos, k = avant.current?.k ?? 0.4; move(() => ({ x: p[0], z: p[2], k })); avant.current = null; } else { avant.current = view; move(() => ({ x: CX, z: CZ, k: 0 })); } }, touteRef = useRef(toute); touteRef.current = toute;
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key !== 'Home' || (e.target as HTMLElement).tagName === 'INPUT') return; e.preventDefault(); e.stopPropagation(); touteRef.current(); }; addEventListener('keydown', f, true); return () => removeEventListener('keydown', f, true); }, []);
  const goTo = (x: number, z: number, nom: string) => { const p: [number, number] = [x, z]; nommer(p, nom); api.waypoint(p); move((v) => ({ ...v, x, z })); };
  const amis = useUi((s) => s.me?.friends) ?? [], friends = players.filter((p) => p.pos && p.online && p.id !== me && amis.includes(p.id)).map((p) => ({ p, d: Math.hypot(p.pos![0] - ui.get().pos[0], p.pos![2] - ui.get().pos[2]) })).sort((a, b) => a.d - b.d), but = useGuide((g) => g.but);

  const [plie, setPlie] = useState(false);
  return <Sheet title={actif ? 'Le continent' : 'Les Rives'} sub={actif ? '1 800 km d’une côte à l’autre' : 'Feuille 01, équidistance 20 m'} shape="plein"><div className={'atlas' + (plie ? ' plie' : '')}>
    <div className="feuille">
      <canvas ref={ref} tabIndex={0} aria-label="Carte de la région. Flèches pour se déplacer, plus et moins pour zoomer, Origine pour voir toute la carte, Entrée pour poser un repère au centre."
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); if (!pts.current.size) moved.current = false; pts.current.set(e.pointerId, [e.clientX, e.clientY]); if (pts.current.size > 1) moved.current = true; }}
        onPointerMove={(e) => {
          const old = pts.current.get(e.pointerId); if (!old) return;
          const dx = e.clientX - old[0], dy = e.clientY - old[1], n = pts.current.size; if (n === 1 && !moved.current && Math.hypot(dx, dy) < 6) return; moved.current = true;
          const other = [...pts.current].find(([id]) => id !== e.pointerId)?.[1]; pts.current.set(e.pointerId, [e.clientX, e.clientY]);
          if (other) { const a = Math.hypot(old[0] - other[0], old[1] - other[1]), b = Math.hypot(e.clientX - other[0], e.clientY - other[1]); if (a > 8) zoom(b / a, at({ clientX: (e.clientX + other[0]) / 2, clientY: (e.clientY + other[1]) / 2 })); }
          move((v) => ({ ...v, x: v.x - dx / v.k / n, z: v.z + dy / v.k / n }));
        }} onPointerUp={up} onPointerCancel={up}
        onKeyDown={(e) => {
          const s = 60 / view.k, m = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, s], ArrowDown: [0, -s] }[e.key];
          if (m) { e.preventDefault(); move((v) => ({ ...v, x: v.x + m[0]!, z: v.z + m[1]! })); } else if (e.key === '+' || e.key === '=') zoom(1.3); else if (e.key === '-') zoom(1 / 1.3); else if (e.key === 'Enter') api.waypoint([view.x, view.z]);
        }} />
      {(actif ? leve : !ready) && <p className="leve">Relevé du terrain en cours</p>}
      <div className="loupe"><Btn kind="nu" icon="plus" className="fin" aria-label="Agrandir" onClick={() => zoom(1.4)} /><Btn kind="nu" icon="moins" className="fin" aria-label="Réduire" onClick={() => zoom(1 / 1.4)} /><Btn kind="nu" icon="cible" aria-label="Me retrouver" onClick={here} /><Btn kind="nu" icon="carte" aria-label="Toute la carte" title="Toute la carte (Origine)" aria-pressed={vaste} onClick={toute} />{wp && <Btn kind="nu" icon="drapeau" aria-label="Voir tout le trajet" onClick={() => move(() => cadrage(ui.get().pos, wp, size[0]!, size[1]!))} />}</div>
    </div>
    <aside>
      <button type="button" className="poignee" aria-expanded={!plie} onClick={() => setPlie(!plie)}>{plie ? 'Montrer la fiche' : 'Agrandir la carte'}</button>
      {wp ? <div className="etape"><h3>{but ?? nomDe(wp) ?? 'Votre repère'}</h3>{way && metres < 60 && way.off < 40 ? <p className="arrive">Vous y êtes</p> : way ? <>{aPied && Math.hypot(wp[0] - ui.get().pos[0], wp[1] - ui.get().pos[2]) < 2500 ? <p className="grand">{km(Math.hypot(wp[0] - ui.get().pos[0], wp[1] - ui.get().pos[2]))} à pied, tout droit</p> : <p className="grand">{mins(secondes)}</p>}<p>{way.suite ? 'environ ' : ''}{km(metres)} par la route{way.ferry ? ', traversée en bac comprise' : ''}{way.off > 3000 ? `, puis ${km(way.off)} à vol d’oiseau` : way.off > 40 ? `, puis ${km(way.off)} hors route` : ''}</p></> : <p>{sans ? 'Aucune route n’y mène.' : 'Calcul du trajet'}</p>}<Btn icon="fermer" onClick={() => api.waypoint(null)}>Retirer le repère</Btn></div>
        : <p className="consigne">Touchez la carte pour poser un repère.</p>}
      {friends.length > 0 && <><h3>Vos amis</h3><ul>{friends.map(({ p, d }) => <li key={p.id}><button type="button" aria-pressed={amiSuivi() === p.id} onClick={() => { if (retrouver(api, p.id)) move((v) => ({ ...v, x: p.pos![0], z: p.pos![2] })); }}><i className="losange" /><span>{p.name}<small>{amiSuivi() === p.id ? 'On le rejoint, ' : ''}{km(d)}</small></span><Icon n="drapeau" size={18} /></button></li>)}</ul></>}
      <h3>Lieux</h3><ul>{places.map((f) => <li key={f.id}><button type="button" onClick={() => goTo(f.x, f.z, f.label)}><i className="rond-lieu" /><span>{f.label}<small>{f.d < f.r + 15 ? 'Vous y êtes' : km(f.d)}</small></span><Icon n="drapeau" size={18} /></button></li>)}</ul>
      <ul className="legende">{actif && <><li><span className="tr auto" />Autoroute</li><li><span className="tr nat" />Nationale</li></>}<li><span className="tr vu" />Route parcourue</li><li><span className="tr" />Route inconnue</li><li><span className="tr piste" />Piste</li>{!actif && <li><span className="tr bacligne" />Traversée du bac</li>}</ul>
    </aside>
  </div></Sheet>;
}
