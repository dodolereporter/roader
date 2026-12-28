/** Image du navigateur de bord : prochaine manœuvre, carte orientée, mission. Dessinée pour être lue sans zoomer sur le boîtier 3D. */
import { settings, ui } from './store.ts';
import { feuille } from './feuille.ts';
import { peindreCarte } from './minicarte.ts';
import { amiSuivi, guide, suivre } from './suivi.ts';
import { km, mins, topo, type Route } from './topo.ts';

const W = 512, H = 326, COL = 178, BAS = 106, F = '"Roader Titre",sans-serif', toile = document.createElement('canvas'); toile.width = W; toile.height = H;
export const ecranGps = { toile, n: 0, papier: feuille, /** champ de vision réglé, en degrés : le boîtier et la feuille se placent pour tenir entiers à l'écran */ get champ() { return settings.fov; } };
let way: Route | null = null, ligne: Path2D | null = null, dernier = '', quand = 0;
/** Écrit gros, et serre la ligne plutôt que de couper le texte. */
function ecrire(c: CanvasRenderingContext2D, t: string, x: number, y: number, max: number, px: number, col: string, gras = 800) { do c.font = `${gras} ${px}px ${F}`; while (c.measureText(t).width > max && (px -= 2) > 22); c.fillStyle = col; c.fillText(t, x, y, max); }
export function fleche(c: CanvasRenderingContext2D, sens: 'gauche' | 'droite' | 'bac' | 'droit' | 'arrivee' | 'demi-tour', x: number, y: number, t: number, col: string) {
  c.save(); c.translate(x, y); c.scale(t / 100, t / 100); c.strokeStyle = c.fillStyle = col; c.lineWidth = 17; c.lineJoin = 'round'; c.lineCap = 'butt'; c.beginPath();
  if (sens === 'bac') { c.moveTo(-42, 14); c.lineTo(42, 14); c.lineTo(26, 40); c.lineTo(-26, 40); c.closePath(); c.fill(); c.fillRect(-26, -12, 36, 20); c.fillRect(-6, -36, 9, 26); }
  else if (sens === 'arrivee') { c.fillRect(-24, -42, 9, 86); c.moveTo(-18, -42); c.lineTo(36, -24); c.lineTo(-18, -4); c.closePath(); c.fill(); }
  else if (sens === 'demi-tour') { c.moveTo(24, 44); c.lineTo(24, -10); c.arc(0, -10, 24, 0, Math.PI, true); c.lineTo(-24, 8); c.stroke(); c.beginPath(); c.moveTo(-50, 6); c.lineTo(-24, 40); c.lineTo(2, 6); c.closePath(); c.fill(); }
  else if (sens === 'droit') { c.moveTo(0, 44); c.lineTo(0, -14); c.stroke(); c.beginPath(); c.moveTo(-30, -8); c.lineTo(0, -46); c.lineTo(30, -8); c.closePath(); c.fill(); }
  else { if (sens === 'gauche') c.scale(-1, 1); c.moveTo(-24, 44); c.lineTo(-24, 4); c.quadraticCurveTo(-24, -16, -4, -16); c.lineTo(14, -16); c.stroke(); c.beginPath(); c.moveTo(10, -46); c.lineTo(46, -16); c.lineTo(10, 14); c.closePath(); c.fill(); }
  c.restore();
}
/** Convoi vu de dessus pendant une marche arrière : angles réels, rouge quand l'attelage approche du portefeuille. */
function convoi(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const s = ui.get(), L = s.convoy.map((id) => s.modules.find((m) => m.id === id)?.spec), long = L.reduce((a, q) => a + (q?.len ?? 4) + 1.2, 0), k = Math.min((h - 24) / long, 20); c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = '#14221f'; c.fillRect(x, y, w, h);
  c.strokeStyle = 'rgba(246,238,216,.16)'; c.lineWidth = 2; for (let i = 1; i < 5; i++) { c.beginPath(); c.moveTo(x, y + h * i / 5); c.lineTo(x + w, y + h * i / 5); c.stroke(); }
  let px = x + w / 2, py = y + 12, a = 0; L.forEach((q, i) => { const len = (q?.len ?? 4) * k, wid = (q?.wid ?? 2) * k, bar = i ? 1.05 * k : 0, an = i ? s.angles[i - 1] ?? 0 : 0; a += an; const dx = -Math.sin(a), dy = Math.cos(a), bad = Math.abs(an) > 0.95; if (i) { c.strokeStyle = bad ? '#ff5a30' : '#f6eed8'; c.lineWidth = 5; c.beginPath(); c.moveTo(px, py); c.lineTo(px + dx * bar, py + dy * bar); c.stroke(); }
    c.save(); c.translate(px + dx * (bar + len / 2), py + dy * (bar + len / 2)); c.rotate(a); c.fillStyle = q?.paint.base ?? '#e8dcc0'; c.strokeStyle = bad ? '#ff5a30' : '#f6eed8'; c.lineWidth = bad ? 6 : 3; c.beginPath(); c.roundRect(-wid / 2, -len / 2, wid, len, i ? 4 : 9); c.fill(); c.stroke(); c.restore(); px += dx * (bar + len + 0.16 * k); py += dy * (bar + len + 0.16 * k); }); c.restore();
}
function dessiner() {
  const s = ui.get(), t = performance.now(); if (s.mode !== 'volant' && s.mode !== 'passager') return; const g = guide(), recule = s.mode === 'volant' && s.speed < -0.3, manoeuvre = recule && s.convoy.length > 1;
  if (g.route !== way) { way = g.route; ligne = null; if (way) { ligne = new Path2D(); way.points.forEach(([x, z], i) => (i ? ligne!.lineTo(x, -z) : ligne!.moveTo(x, -z))); } dernier = ''; }
  const v = g.virage, sens = !g.route ? null : v && v.m < 1500 ? v.sens : g.metres < 120 ? 'arrivee' : 'droit', dist = !g.route ? '' : km(v && v.m < 1500 && v.sens !== 'demi-tour' ? v.m : g.metres);
  const sig = [g.etape?.charge, s.pos[0].toFixed(0), s.pos[2].toFixed(0), s.heading.toFixed(2), Math.round(s.speed / 4), s.players.map((p) => p.pos?.map((q) => Math.round(q))).join(), g.etape?.titre, g.etape?.lieu, g.but, dist, sens, v?.puis, s.hand, recule, s.mode, manoeuvre && s.angles.map((a) => a.toFixed(2))].join('|'); if (sig === dernier || dernier && t - quand < 90) return; dernier = sig; quand = t;
  const c = toile.getContext('2d')!, e = g.etape, bas = e || g.route ? BAS : 0, col = sens || manoeuvre ? COL : 0; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#10201c'; c.fillRect(0, 0, W, H); c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  c.save(); c.translate(col, 0); if (manoeuvre) convoi(c, 0, 0, W - col, H - bas); else peindreCarte(c, W - col, H - bas, s, ligne, 2.1); c.restore();
  if (col) {
    const f = c.createLinearGradient(0, 0, 0, H - bas); f.addColorStop(0, '#1d4a44'); f.addColorStop(1, '#143430'); c.fillStyle = f; c.fillRect(0, 0, col, H - bas); c.textAlign = 'center';
    if (manoeuvre) { ecrire(c, 'RECUL', col / 2, 78, col - 20, 56, '#ffc958'); const w = Math.max(0, ...s.angles.map(Math.abs)); ecrire(c, `${Math.round(w * 57.3)}°`, col / 2, 150, col - 20, 76, w > 0.95 ? '#ff6a40' : '#fff8df'); ecrire(c, 'limite 54°', col / 2, 198, col - 20, 34, '#ffc958', 600); }
    else if (sens) { const puis = v && v.m < 1500 ? v.puis : undefined; fleche(c, sens, puis ? col / 2 - 26 : col / 2, 76, 116, '#ffc958'); if (puis) fleche(c, puis, col - 34, 104, 52, '#fff8df'); /* celui d'après, plus petit */ ecrire(c, dist, col / 2, 194, col - 16, 60, '#fff8df'); }
  }
  if (bas) {
    c.fillStyle = '#ffca54'; c.fillRect(0, H - bas, W, 4); c.fillStyle = '#f38435'; c.fillRect(0, H - bas + 4, W, 4); c.fillStyle = '#ce4627'; c.fillRect(0, H - bas + 8, W, 4); c.textAlign = 'left';
    const y = H - bas + 12; // ce que l'on porte, et dans quel état : on le voit baisser à chaque choc
    const q = e?.charge, L = q === undefined ? 0 : 122; if (q !== undefined) { const col = q > 0.8 ? '#8fd06a' : q > 0.4 ? '#ffc958' : '#ff6a40', x = W - 118; c.strokeStyle = col; c.lineWidth = 5; c.lineJoin = 'round'; c.strokeRect(x, y + 16, 34, 30); c.beginPath(); c.moveTo(x, y + 26); c.lineTo(x + 34, y + 26); c.moveTo(x + 17, y + 16); c.lineTo(x + 17, y + 26); if (q < 0.8) { c.moveTo(x + 9, y + 30); c.lineTo(x + 19, y + 36); c.lineTo(x + 14, y + 45); } c.stroke(); ecrire(c, `${Math.round(q * 100)}`, x + 42, y + 45, 64, 38, col); }
    ecrire(c, (g.but ?? e?.titre ?? 'Votre repère').toUpperCase(), 16, y + 47, W - 32 - L, 50, '#fff8df'); const lieu = g.but ? amiSuivi() && 'Rejoindre' : e?.lieu, temps = g.route && g.secondes >= 60 && mins(g.secondes), tout = [lieu, temps].filter(Boolean).join('  ·  '); c.font = `600 38px ${F}`; ecrire(c, lieu && c.measureText(tout).width > W - 32 ? lieu : tout, 16, y + 85, W - 32, 38, '#ffc958', 600); // le lieu en entier d'abord ; la durée seulement s'il reste la place
  }
  // témoins : frein à main serré, marche arrière
  if (s.mode === 'volant' && (s.hand || recule && !manoeuvre)) { const x = W - 46; c.beginPath(); c.arc(x, 46, 36, 0, 7); c.fillStyle = s.hand ? '#d8361f' : '#fff8df'; c.fill(); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 50px ${F}`; c.fillStyle = s.hand ? '#fff8df' : '#10201c'; c.fillText(s.hand ? 'P' : 'R', x, 49); }
  ecranGps.n++;
}
ui.sub(dessiner); suivre(dessiner); void topo().then(() => { dernier = ''; }); for (const g of [600, 800]) void document.fonts?.load(`${g} 40px ${F}`, 'Aé').then(() => { dernier = ''; }, () => {});
