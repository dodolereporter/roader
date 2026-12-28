/** Feuille de route : un papier glissé sous le pare-soleil. Les commandes au tout premier départ, puis un mot à chaque nouvelle étape. Elle se replie dès qu'on roule ; lever les yeux vers le pare-soleil la ressort. */
import { ui, settings } from './store.ts';
import { keyName } from './touches.ts';
import { guide, suivre, type Etape } from './suivi.ts';

const W = 760, H = 392, toile = document.createElement('canvas'), fond = new Image(); toile.width = W; toile.height = H; fond.src = new URL('./matiere/papier.webp', import.meta.url).href;
export const feuille = { toile, n: 0, montre: false, /** le regard est levé vers le pare-soleil : posé par le rendu */ leve: false };
const lues = new Set<string>(), /** étapes déjà annoncées, sur le papier ou d'un mot à pied */ dites = new Set<string>(); let parti = false, conseil = false, dit = '', fin = 0;
function lignes(c: CanvasRenderingContext2D, t: string, x: number, y: number, max: number, pas: number) { let l = ''; for (const m of t.split(' ')) { if (l && c.measureText(l + ' ' + m).width > max) { c.fillText(l, x, y); y += pas; l = m; } else l = l ? l + ' ' + m : m; } c.fillText(l, x, y); return y + pas; }
function peindre(e: Etape | null, commandes: boolean) {
  const c = toile.getContext('2d')!, k = settings.keys; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#f3e6c2'; c.fillRect(0, 0, W, H); if (fond.complete && fond.naturalWidth) { c.globalCompositeOperation = 'multiply'; c.drawImage(fond, 0, 0, W, H); c.globalCompositeOperation = 'source-over'; }
  const o = c.createLinearGradient(0, 0, 0, 70); o.addColorStop(0, 'rgba(60,40,10,.4)'); o.addColorStop(1, 'rgba(60,40,10,0)'); c.fillStyle = o; c.fillRect(0, 0, W, 70); c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  c.fillStyle = '#a8361c'; c.font = '700 24px "Roader Tampon",monospace'; c.fillText(commandes ? 'Feuille de route' : 'À faire', 32, 46); c.fillStyle = '#182b26'; let px = 54; const t = (e?.titre ?? 'En route').toUpperCase(); do c.font = `800 ${px}px "Roader Titre",sans-serif`; while (c.measureText(t).width > W - 72 && (px -= 2) > 24); c.fillText(t, 32, 98);
  c.fillStyle = '#a8361c'; px = 38; do c.font = `600 ${px}px "Roader Titre",sans-serif`; while (c.measureText(e?.lieu ?? '').width > W - 72 && (px -= 2) > 20); c.fillText(e?.lieu ?? '', 32, 142); c.fillStyle = '#182b26';
  if (!commandes) { c.font = '600 48px "Roader Main",cursive'; lignes(c, e?.aide ?? '', 32, 204, W - 64, 52); }
  else ([[['avant'], 'Accélérer'], [['arriere'], 'Freiner, reculer'], [['gauche', 'droite'], 'Tourner'], [['carte'], 'Carte'], [['menu'], 'Pochette']] as [string[], string][]).forEach(([q, n], i) => {
    let x = i < 3 ? 32 : 432; const y = 172 + (i % 3) * 68; for (const a of q) { const s = keyName(k[a]!); c.font = '800 34px "Roader Titre",sans-serif'; const w = Math.max(54, c.measureText(s).width + 20); c.fillStyle = '#fffaf0'; c.strokeStyle = '#182b26'; c.lineWidth = 3; c.beginPath(); c.roundRect(x, y, w, 54, 7); c.fill(); c.stroke(); c.fillStyle = '#182b26'; c.textAlign = 'center'; c.fillText(s, x + w / 2, y + 39); c.textAlign = 'left'; x += w + 8; } c.font = '600 38px "Roader Titre",sans-serif'; c.fillText(n, x + 8, y + 40); });
  feuille.n++;
}
function suivreEtape() {
  const s = ui.get(), e = guide().etape, id = e ? e.id + e.ou : '', roule = Math.abs(s.speed) > 3, t = performance.now(); if (s.touch || s.panel || s.mode !== 'volant') { feuille.montre = false; if ((parti || dites.size) && !s.touch && !s.panel && e && s.mode !== 'volant' && !dites.has(id)) { dites.add(id); if (!e.travail) ui.toast(`${e.titre} : ${e.lieu}`); /* un travail décroché s'annonce déjà lui-même */ } return; }
  if (feuille.leve) { const cle = ['leve', id, fond.complete, Object.values(settings.keys).join()].join('|'); if (cle !== dit) { dit = cle; peindre(e, true); } feuille.montre = true; fin = t + 600; return; }
  if (roule && feuille.montre && !conseil) { conseil = true; ui.toast('Levez les yeux vers le pare-soleil pour relire les commandes'); }
  if (!parti) { if (roule) { parti = true; if (id) lues.add(id); feuille.montre = false; return; } } else { if ((roule || fin && t > fin) && !feuille.leve) { if (feuille.montre && id) lues.add(id); feuille.montre = false; fin = 0; } if (!feuille.montre && (roule || !id || lues.has(id))) return; if (!fin) fin = t + 12000; }
  const cle = [id, parti, fond.complete, Object.values(settings.keys).join()].join('|'); if (cle !== dit) { dit = cle; peindre(e, !parti); } feuille.montre = true; dites.add(id);
}
ui.sub(suivreEtape); suivre(suivreEtape); for (const f of ['800 40px "Roader Titre"', '600 40px "Roader Titre"', '600 36px "Roader Main"', '700 24px "Roader Tampon"']) void document.fonts?.load(f, 'Aé').then(() => { dit = ''; suivreEtape(); }, () => {});
