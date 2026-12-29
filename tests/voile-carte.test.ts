/** Le voile de la carte : rien de ce qu'on n'a pas visité ne se voit, à aucune image, ni dans l'ébauche des bords, ni pendant un geste, ni juste après un coup de molette.
 *  La vraie feuille se dessine sur une toile d'essai qui retient, pour chaque point, la part de terrain visible : 1, relief nu ; 0,1, sous le voile. */
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });

/** Part de terrain qui reste sous le voile (il couvre à 90 %), et de quoi absorber les arrondis. */ const SOUS = 0.11;
/** Mètres au-delà d'une case vue où le lavis des routes peut encore éclaircir : demi-largeur du trait et tremblé de la main. */ const BORD = 760;
const CASE = 1024, L = 240, H = 160;

// ---- la toile d'essai : `t` part de terrain, `a` opacité
class Chemin { s: [number, number, number, number][] = []; private p: [number, number] | null = null; moveTo(x: number, y: number) { this.p = [x, y]; } lineTo(x: number, y: number) { if (this.p) this.s.push([...this.p, x, y]); this.p = [x, y]; } addPath(q: Chemin) { this.s.push(...q.s); } }
type M = [number, number, number, number]; // échelle x, y ; décalage x, y
class Toile {
  t = new Float32Array(0); a = new Float32Array(0); private w = 0; private h = 0; style: Record<string, string> = {}; className = ''; parent: unknown = null; private c: Pinceau | null = null;
  get width() { return this.w; } set width(v: number) { this.w = v; this.vider(); } get height() { return this.h; } set height(v: number) { this.h = v; this.vider(); }
  /** comme dans un navigateur : changer la taille efface l'image et l'état du pinceau */ private vider() { this.c?.neuf(); this.t = new Float32Array(this.w * this.h); this.a = new Float32Array(this.w * this.h); }
  clientWidth = L; clientHeight = H; setAttribute() {} remove() {} getBoundingClientRect() { return { left: 0, top: 0, right: L, bottom: H }; }
  getContext() { return (this.c ??= new Pinceau(this)); }
}
class Pinceau {
  m: M = [1, 1, 0, 0]; cadre: [number, number, number, number] | null = null; globalAlpha = 1; globalCompositeOperation = 'source-over'; fillStyle: unknown = '#000'; strokeStyle: unknown = '#000'; lineWidth = 1; font = ''; private pile: unknown[] = []; private r: [number, number, number, number] | null = null;
  constructor(readonly canvas: Toile) {}
  save() { this.pile.push([[...this.m], this.cadre, this.globalAlpha, this.globalCompositeOperation, this.fillStyle, this.strokeStyle, this.lineWidth]); } restore() { const q = this.pile.pop() as [M, Pinceau['cadre'], number, string, unknown, unknown, number]; [this.m, this.cadre, this.globalAlpha, this.globalCompositeOperation, this.fillStyle, this.strokeStyle, this.lineWidth] = q; }
  neuf() { this.m = [1, 1, 0, 0]; this.cadre = null; this.globalAlpha = 1; this.globalCompositeOperation = 'source-over'; this.pile = []; } reset() { this.canvas.width = this.canvas.width; }
  setTransform(a: number, _b: number, _c: number, d: number, e: number, f: number) { this.m = [a, d, e, f]; } getTransform() { return { a: this.m[0], d: this.m[1] }; }
  translate(x: number, y: number) { this.m[2] += this.m[0] * x; this.m[3] += this.m[1] * y; } scale(x: number, y: number) { this.m[0] *= x; this.m[1] *= y; } rotate() {}
  beginPath() { this.r = null; } rect(x: number, y: number, w: number, h: number) { this.r = this.boite(x, y, w, h); } clip() { this.cadre = this.r; }
  private boite(x: number, y: number, w: number, h: number): [number, number, number, number] { const [a, d, e, f] = this.m; return [a * x + e, d * y + f, a * (x + w) + e, d * (y + h) + f]; }
  /** Chaque point d'un rectangle, coupé au cadre : `f` rend ce qu'on y pose, part de terrain et opacité. */
  private chaque(b: [number, number, number, number], f: (x: number, y: number) => readonly [number, number] | null) {
    const q = this.canvas, k = this.cadre, x0 = Math.max(0, Math.round(Math.max(b[0], k?.[0] ?? 0))), y0 = Math.max(0, Math.round(Math.max(b[1], k?.[1] ?? 0))), x1 = Math.min(q.width, Math.round(Math.min(b[2], k?.[2] ?? 1e9))), y1 = Math.min(q.height, Math.round(Math.min(b[3], k?.[3] ?? 1e9)));
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const v = f(x, y); if (!v) continue; const i = y * q.width + x, a = v[1] * this.globalAlpha; if (this.globalCompositeOperation === 'destination-out') { q.a[i]! *= 1 - a; continue; } if (this.globalCompositeOperation === 'multiply') continue; const n = a + q.a[i]! * (1 - a); q.t[i] = n ? (v[0] * a + q.t[i]! * q.a[i]! * (1 - a)) / n : 0; q.a[i] = n; }
  }
  fillRect(x: number, y: number, w: number, h: number) { if (typeof this.fillStyle === 'string') this.chaque(this.boite(x, y, w, h), () => [0, 1]); }
  clearRect(x: number, y: number, w: number, h: number) { const q = this.canvas; this.chaque(this.boite(x, y, w, h), (a, b) => { q.a[b * q.width + a] = 0; return null; }); }
  drawImage(q: Toile, x: number, y: number, w = q.width, h = q.height) { if (!(q instanceof Toile)) return; const b = this.boite(x, y, w, h); this.chaque(b, (a, d) => { const i = Math.min(q.width - 1, Math.floor((a + 0.5 - b[0]) / (b[2] - b[0]) * q.width)), j = Math.min(q.height - 1, Math.floor((d + 0.5 - b[1]) / (b[3] - b[1]) * q.height)); if (i < 0 || j < 0) return null; const k = j * q.width + i; return [q.t[k]!, q.a[k]!]; }); }
  /** Une route est du terrain, elle aussi. Seuls les grands axes tracés en pâle, exprès, par-dessus le voile ne comptent pas. */
  stroke(p?: Chemin) { if (!p || !(p instanceof Chemin) || this.globalAlpha === 0.42) return; const [k, , e, f] = this.m, r = Math.max(0.5, this.lineWidth * k / 2); for (const [a, b, c, d] of p.s) { const x0 = a * k + e, y0 = b * k + f, dx = (c - a) * k, dy = (d - b) * k, l = dx * dx + dy * dy || 1; this.trait.push([x0, y0, dx, dy, l]); }
    const T = this.trait.splice(0), X = T.flatMap((q) => [q[0], q[0] + q[2]]), Y = T.flatMap((q) => [q[1], q[1] + q[3]]); if (!T.length) return; this.chaque([X.reduce((a, b) => Math.min(a, b)) - r, Y.reduce((a, b) => Math.min(a, b)) - r, X.reduce((a, b) => Math.max(a, b)) + r, Y.reduce((a, b) => Math.max(a, b)) + r], (x, y) => { for (const [a, b, dx, dy, l] of T) { const s = Math.max(0, Math.min(1, ((x + 0.5 - a) * dx + (y + 0.5 - b) * dy) / l)); if ((x + 0.5 - a - s * dx) ** 2 + (y + 0.5 - b - s * dy) ** 2 < r * r) return [1, 1]; } return null; }); }
  private trait: [number, number, number, number, number][] = [];
  createPattern() { return { setTransform() {} }; } createLinearGradient() { return { addColorStop() {} }; } createRadialGradient() { return { addColorStop() {} }; } getImageData() { return { data: [250, 245, 230, 255] }; } measureText(s: string) { return { width: s.length * 8 }; }
  setLineDash() {} strokeRect() {} fill() {} arc() {} moveTo() {} lineTo() {} closePath() {} bezierCurveTo() {} strokeText() {} fillText() {}
}
let horloge = 1000, file: ((t: number) => void)[] = [];
beforeEach(() => {
  vi.resetModules(); horloge = 1000; file = []; const g = globalThis as unknown as Record<string, unknown>;
  Object.assign(g, { Path2D: Chemin, DOMMatrix: class {}, Image: class { src = ''; complete = true; naturalWidth = 512; naturalHeight = 512; decode() { return Promise.resolve(); } }, ResizeObserver: class { observe() {} disconnect() {} }, innerWidth: L, innerHeight: H, devicePixelRatio: 1, requestAnimationFrame: (f: (t: number) => void) => file.push(f), cancelAnimationFrame() {}, document: { createElement: () => new Toile(), fonts: { check: () => true, load: () => Promise.resolve() }, addEventListener() {} } });
  vi.spyOn(performance, 'now').mockImplementation(() => horloge);
});
afterEach(() => { vi.restoreAllMocks(); vi.doUnmock('../apps/client/src/ui/continent.ts'); vi.doUnmock('../apps/client/src/ui/voile.ts'); });

/** Joue tous les gestes et rend le pire terrain découvert loin de toute case vue, pour chaque couche. */
async function jouer(vues: Set<string>, verite = vues, court = false) {
  const tuile = new Toile(); tuile.width = tuile.height = 8; tuile.t.fill(1); tuile.a.fill(1); let arrive = 1e9; const { actif } = await import('@roader/world'), ox = actif!.ox, oz = actif!.oz;
  // un quadrillage de routes, tous les 2 km : il traverse des cases vues et d'autres non
  const routes = [...Array(31).keys()].flatMap((k) => { const q = (k - 15) * 2000 + 300; return [[-30000, q, 30000, q], [q, -30000, q, 30000]]; }), traces = routes.map(([a, b, c, d], i) => { const pts = new Float32Array(2 * 61); for (let n = 0; n <= 60; n++) { pts[2 * n] = a! + (c! - a!) * n / 60; pts[2 * n + 1] = b! + (d! - b!) * n / 60; } const p = new Chemin(); for (let n = 0; n <= 60; n++) n ? p.lineTo(pts[2 * n]!, -pts[2 * n + 1]!) : p.moveTo(pts[0]!, -pts[1]!); return { t: { pts, classe: i % 5, menue: false, piste: false }, p }; });
  const liens = new Float32Array(routes.flatMap(([a, b, c, d], i) => [i % 8, i >> 3, i % 5, a!, b!, c!, d!])), trait = (p: Chemin, k: number) => p.addPath(traces[k]!.p), classes = [0, 1, 2, 3, 4].map((c) => { const p = new Chemin(); traces.forEach((q) => { if (q.t.classe === c) p.addPath(q.p); }); return p; });
  vi.doMock('../apps/client/src/ui/continent.ts', () => ({ COTE: 256, PAS0: 14, NMAX: 7, NMIN: -2, FOND: [{ t: 'reseau' }], demander() {}, preparerFond() {}, reseauPret: () => ({ liens, trait, classes, fleuves: new Chemin(), rivieres: new Chemin(), villes: [] }), tuileEn: () => tuile, tuileLa: () => true, paveEn: () => (horloge > arrive ? { traces } : undefined), suivreReleve: () => () => {}, zoneContinent: () => new Promise(() => {}), placeVille: () => new Promise(() => {}), enReleve: () => false, versionReleve: () => 0 }));
  const { Feuille } = await import('../apps/client/src/ui/dessin-carte.ts'), { MAP } = await import('../apps/client/src/ui/topo.ts'), couches: Toile[] = [], hote = { insertBefore: (q: Toile) => { couches.push(q); }, querySelectorAll: () => [] }, dessus = new Toile();
  const F = new Feuille(hote as never, dessus as never, { wp: null, way: null, places: [], ferry: false, vues, grain: true }, { x: 0, z: 0, k: 0.12 }, () => {}), pire = { nette: 0, loin: 0 }, images = { nette: 0, loin: 0 };
  const controler = () => { const v = F.vue; for (const q of couches) { if (q.style.visibility === 'hidden' || !q.width) continue; const net = q.className.includes('nette'), m = net ? /translate\((.+?)px,(.+?)px\) scale\((.+?)\)/.exec(q.style.transform!)!.slice(1).map(Number) : [0, 0, L / q.width]; images[net ? 'nette' : 'loin']++;
    for (let y = 1; y < H; y += 3) for (let x = 1; x < L; x += 3) { const i = Math.floor((x - m[0]!) / m[2]!), j = Math.floor((y - m[1]!) / m[2]!); if (i < 0 || j < 0 || i >= q.width || j >= q.height) continue; const wx = v.x + (x - L / 2) / v.k, wz = v.z - (y - H / 2) / v.k; if (wx < MAP.x0 || wx > MAP.x1 || wz < MAP.z0 || wz > MAP.z1) continue;
      // de loin, une case vue déborde d'un point de l'image, agrandi avec elle pendant un zoom
      const b = BORD + 3 * Math.max(1, m[2]!) / v.k; let pres = false; for (const c of verite) { const [a, d] = c.split(',').map(Number) as [number, number], X = a * CASE - ox, Z = d * CASE - oz; if (wx > X - b && wx < X + CASE + b && wz > Z - b && wz < Z + CASE + b) { pres = true; break; } } if (!pres) pire[net ? 'nette' : 'loin'] = Math.max(pire[net ? 'nette' : 'loin'], q.t[j * q.width + i]!); } } };
  const passer = (n: number) => { for (let i = 0; i < n; i++) { horloge += 16; const l = file; file = []; for (const f of l) f(horloge); if (F.vue && couches.some((q) => q.style.transform || q.className.includes('loin') && q.style.visibility !== 'hidden')) controler(); } }, glisser = (dx: number, dz: number, n: number) => { for (let i = 0; i < n; i++) { F.aller((v) => ({ ...v, x: v.x + dx / v.k, z: v.z + dz / v.k })); passer(1); } }, zoomer = (f: number, n: number) => { for (let i = 0; i < n; i++) { F.aller((v) => ({ ...v, k: v.k * f })); passer(1); } };
  passer(30); /* les routes ne sont pas encore arrivées */ arrive = horloge; F.relever(); passer(45); glisser(18, 6, 14); passer(25); glisser(-40, -12, 12); passer(20); zoomer(0.7, 7); passer(30); if (court) return { pire, images }; zoomer(1.6, 6); passer(30); arrive = 1e9; glisser(25, 0, 10); passer(20); arrive = 0; F.relever(); passer(40); F.aller((v) => ({ ...v, k: 0 })); passer(30); zoomer(1.5, 9); passer(30); F.aller(() => ({ x: 9000, z: -7000, k: 0.05 })); passer(30);
  return { pire, images };
}
const cases = async (l: [number, number][]) => { const { actif } = await import('@roader/world'); return new Set(l.map(([x, z]) => Math.floor((x + actif!.ox) / CASE) + ',' + Math.floor((z + actif!.oz) / CASE))); }, VUES: [number, number][] = [[0, 0], [1024, 0], [0, 1024], [-2100, 300], [-3100, 300], [5000, -4000]];

test('rien de caché ne se voit, à aucune image des gestes', async () => {
  const r = await jouer(await cases(VUES)); expect(r.images.nette).toBeGreaterThan(150); expect(r.images.loin).toBeGreaterThan(20); expect(r.pire.nette).toBeLessThan(SOUS); expect(r.pire.loin).toBeLessThan(SOUS);
}, 120000);
test('témoin : ce qui est découvert est bien vu par l’essai', async () => { const r = await jouer(await cases(VUES), new Set(), true); expect(r.pire.nette).toBeGreaterThan(0.9); }, 120000);
test('témoin : une ébauche qui oublierait le voile est prise en faute', async () => {
  vi.doMock('../apps/client/src/ui/voile.ts', async (vrai) => ({ ...await vrai<object>(), voileEntier() {} })); const r = await jouer(await cases(VUES), undefined, true); expect(r.pire.loin).toBeGreaterThan(0.9);
}, 120000);
