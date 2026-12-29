/** Papier sous le pare-soleil. Les commandes au tout premier départ, puis un mot court à chaque nouvelle étape, une seule fois. Il se replie seul, et dès qu'on roule ; lever les yeux vers le pare-soleil le ressort. */
import { ui, settings } from './store.ts';
import { nomCommande, SIGNES } from './commandes.ts';
import { guide, suivre, type Etape } from './suivi.ts';

const W = 760, H = 292, COMMANDES = 12000, MOT = 7000, toile = document.createElement('canvas'), fond = new Image(); toile.width = W; toile.height = H; fond.src = new URL('./matiere/papier.webp', import.meta.url).href;
export const feuille = { toile, n: 0, montre: false, /** le regard est levé vers le pare-soleil : posé par le rendu */ leve: false };
/** Ce que ce joueur a déjà lu, gardé dans ce navigateur, joueur par joueur. */
let qui = '', parti = false, lues = new Set<string>();
const cle = () => 'roader.papiers.' + qui;
function relire(id: string) { qui = id; parti = false; lues = new Set(); try { const v = JSON.parse(localStorage.getItem(cle()) ?? 'null') as { parti?: boolean; lues?: string[] } | null; if (v) { parti = !!v.parti; lues = new Set(v.lues); } } catch { /* stockage refusé : la mémoire dure le temps de la page */ } }
function retenir(id: string) { parti = true; if (id) lues.add(id); try { localStorage.setItem(cle(), JSON.stringify({ parti, lues: [...lues].slice(-80) })); } catch { /* idem */ } }
let quoi: 'commandes' | 'mot' | null = null, debut = 0, dit = '';
function lignes(c: CanvasRenderingContext2D, t: string, x: number, y: number, max: number, pas: number) { let l = ''; for (const m of t.split(' ')) { if (l && c.measureText(l + ' ' + m).width > max) { c.fillText(l, x, y); y += pas; l = m; } else l = l ? l + ' ' + m : m; } c.fillText(l, x, y); return y + pas; }
function peindre(e: Etape | null, commandes: boolean) {
  const c = toile.getContext('2d')!; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#f3e6c2'; c.fillRect(0, 0, W, H); if (fond.complete && fond.naturalWidth) { c.globalCompositeOperation = 'multiply'; c.drawImage(fond, 0, 0, W, H); c.globalCompositeOperation = 'source-over'; }
  const o = c.createLinearGradient(0, 0, 0, 50); o.addColorStop(0, 'rgba(60,40,10,.4)'); o.addColorStop(1, 'rgba(60,40,10,0)'); c.fillStyle = o; c.fillRect(0, 0, W, 50); c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.fillStyle = '#182b26';
  if (!commandes) { // le lieu et la distance sont déjà sur le GPS
    let px = 74; const t = (e?.titre ?? 'En route').toUpperCase(); do c.font = `800 ${px}px "Roader Titre",sans-serif`; while (c.measureText(t).width > W - 56 && (px -= 2) > 30); c.fillText(t, 28, 92);
    const mots = e?.aide ?? ''; px = 60; do c.font = `600 ${px}px "Roader Main",cursive`; while (c.measureText(mots).width > (W - 56) * 2.6 && (px -= 2) > 40); lignes(c, mots, 28, 152, W - 56, px * 1.02); }
  else ([[['avant'], 'Accélérer'], [['arriere'], 'Freiner'], [['gauche', 'droite'], 'Tourner'], [['klaxon'], 'Klaxon'], [['agir'], 'Agir'], [['carte'], 'Carte'], [['menu'], 'Menu']] as [string[], string][]).forEach(([q, n], i) => {
    let x = i < 4 ? 28 : 440; const y = 40 + (i % 4) * 62; for (const s of new Set(q.map((a) => nomCommande(a) ?? ''))) { c.font = '800 38px "Roader Titre",sans-serif'; const w = Math.max(56, c.measureText(s).width + 22); c.fillStyle = '#fffaf0'; c.strokeStyle = '#182b26'; c.lineWidth = 4; c.beginPath(); c.roundRect(x, y, w, 54, 8); c.fill(); c.stroke(); c.fillStyle = '#182b26'; c.textAlign = 'center'; if (SIGNES[s]) { c.save(); c.translate(x + w / 2 - 16, y + 11); c.scale(2, 2); c.lineWidth = 2.8; c.lineCap = 'square'; c.stroke(new Path2D(SIGNES[s])); c.restore(); } else c.fillText(s, x + w / 2, y + 40); c.textAlign = 'left'; x += w + 8; } c.font = '600 44px "Roader Titre",sans-serif'; c.fillText(n, x + 8, y + 42); });
  feuille.n++;
}
function montrer(e: Etape | null, id: string, commandes: boolean) { const k = [commandes, commandes || id, fond.complete, ui.get().manette, Object.keys(settings.keys).map((a) => nomCommande(a)).join()].join('|'); if (k !== dit) { dit = k; peindre(e, commandes); } feuille.montre = true; }
/** Dernier instant où une quête à plusieurs était en cours : sa paie s'affiche seule, l'étape suivante s'annonce après. */
let enQuete = -1e9;
function suivreEtape() {
  const s = ui.get(), e = guide().etape, id = e ? e.id + e.ou : '', t = performance.now(), roule = Math.abs(s.speed) > 3; if (!s.me || s.status !== 'jeu') return;
  if (e?.id.startsWith('quete:')) enQuete = t;
  if (s.me.id !== qui) { relire(s.me.id); quoi = null; } if (!parti && s.me.journal.some((q) => q.done && /^(premiere-epave|retape|premier-travail)$/.test(q.key))) retenir(''); // déjà joué, ici ou sur un autre appareil : il connaît les commandes
  const range = () => { if (quoi) { retenir(id); quoi = null; } feuille.montre = false; };
  if (s.touch || s.panel || s.mode !== 'volant') { if (quoi && t - debut > 2000) range(); else { quoi = null; feuille.montre = false; }
    if (settings.aides && parti && !s.touch && !s.panel && e && s.mode !== 'volant' && !lues.has(id) && (e.id.startsWith('quete:') || t - enQuete > 12_000)) { retenir(id); if (!e.travail && !e.id.startsWith('quete:')) ui.toast(`${e.titre} : ${e.lieu}`); /* un travail décroché s'annonce déjà lui-même */ } return; }
  if (feuille.leve) { if (quoi) range(); montrer(e, id, true); return; } // demandé du regard : même aides coupées
  if (!settings.aides) { quoi = null; feuille.montre = false; return; }
  if (quoi) { if (roule || t - debut > (quoi === 'commandes' ? COMMANDES : MOT)) { const c = quoi === 'commandes'; range(); if (c) ui.toast('Pour relire les commandes, levez les yeux vers le pare-soleil'); } else montrer(e, id, quoi === 'commandes'); return; }
  feuille.montre = false; if (roule || parti && (!id || lues.has(id))) return; quoi = parti ? 'mot' : 'commandes'; debut = t; montrer(e, id, !parti);
}
ui.sub(suivreEtape); suivre(suivreEtape); for (const f of ['800 40px "Roader Titre"', '600 40px "Roader Titre"', '600 36px "Roader Main"', '700 24px "Roader Tampon"']) void document.fonts?.load(f, 'Aé').then(() => { dit = ''; suivreEtape(); }, () => {});
