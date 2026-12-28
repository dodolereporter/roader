/** Déplacement dans les menus aux flèches et à la manette. Rien ne tourne tant qu'aucun panneau n'est ouvert. */
const CIBLES = 'button:not(:disabled),input:not(:disabled),a[href],[role=slider][tabindex="0"],canvas[tabindex="0"]';
const visible = (e: HTMLElement) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
export const cibles = (r: ParentNode) => [...r.querySelectorAll<HTMLElement>(CIBLES)].filter(visible);
/** Dernier moyen utilisé : le repère de sélection n'apparaît qu'au clavier ou à la manette. */
export const moyen = (m: 'touches' | 'pointeur') => { const r = document.querySelector<HTMLElement>('.roader-ui'); if (r && r.dataset.moyen !== m) r.dataset.moyen = m; };
export const planche = () => document.querySelector<HTMLElement>('.recu-papier') ?? document.querySelector<HTMLElement>('.fond [role=dialog]');

/** Champ où l'on écrit : haut et bas en sortent, gauche et droite y déplacent le curseur. */
export const ECRIT = 'input:not([type=range], [type=checkbox], [type=color])';
/** Va vers l'élément le plus proche dans la direction demandée ; à défaut, fait défiler la page. */
export function aller(dir: 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight') {
  const p = planche(); if (!p) return; const l = cibles(p), a = document.activeElement as HTMLElement | null;
  if (!a || a === p || !p.contains(a)) { (p.querySelector<HTMLElement>('[data-premier]:not(:disabled)') ?? l[0])?.focus(); return; }
  const h = dir === 'ArrowLeft' || dir === 'ArrowRight', s = dir === 'ArrowRight' || dir === 'ArrowDown' ? 1 : -1, r = a.getBoundingClientRect(); let mieux: HTMLElement | null = null, note = Infinity;
  for (const e of l) {
    if (e === a) continue; const q = e.getBoundingClientRect(), av = h ? (s > 0 ? q.left - r.right : r.left - q.right) : s > 0 ? q.top - r.bottom : r.top - q.bottom; if (av < -6) continue;
    const cote = h ? Math.max(0, q.top - r.bottom, r.top - q.bottom) : Math.max(0, q.left - r.right, r.left - q.right), axe = h ? Math.abs(q.top + q.bottom - r.top - r.bottom) / 2 : Math.abs(q.left + q.right - r.left - r.right) / 2;
    if (h && cote > 60) continue; const n = Math.max(0, av) + cote * 3 + axe * 0.25; if (n < note) { note = n; mieux = e; }
  }
  if (mieux) { mieux.focus(); mieux.scrollIntoView({ block: 'nearest', inline: 'nearest' }); return; }
  if (!h) for (let e: HTMLElement | null = a; e && p.contains(e); e = e.parentElement) if (e.scrollHeight > e.clientHeight + 4 && getComputedStyle(e).overflowY !== 'visible') { e.scrollBy({ top: s * 90 }); return; }
}
const touche = (key: string) => (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key, code: key, bubbles: true, cancelable: true }));
/** Manette : croix ou manche pour aller, A choisir, B revenir, gâchettes hautes pour changer d'onglet. */
export function manette(): () => void {
  let avant: boolean[] = [], tenu = 0;
  const t = setInterval(() => {
    const g = navigator.getGamepads?.().find((q) => q?.connected && q.mapping === 'standard'); if (!g) { avant = []; return; }
    const x = g.axes[0] ?? 0, y = g.axes[1] ?? 0, b = g.buttons.map((q) => q.pressed), etat = [b[0]!, b[1]!, b[4]!, b[5]!, b[12]! || y < -0.6, b[13]! || y > 0.6, b[14]! || x < -0.6, b[15]! || x > 0.6], neuf = avant.length === 0;
    tenu = etat.some((v, i) => i > 3 && v && avant[i]) ? tenu + 1 : 0; const va = (i: number) => etat[i] && !neuf && (!avant[i] || i > 3 && tenu > 6 && tenu % 2 === 0), actif = () => moyen('touches');
    (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'] as const).forEach((k, i) => { if (va(4 + i)) { actif(); touche(k); } });
    if (va(0)) { actif(); const a = document.activeElement as HTMLElement | null; if (a && a !== planche() && planche()?.contains(a)) { /* un champ rempli se valide ; sans formulaire, on passe au bouton suivant */ if (a.matches(ECRIT)) { const f = (a as HTMLInputElement).form; if (f) f.requestSubmit(); else aller('ArrowDown'); } else a.click(); } else aller('ArrowDown'); }
    if (va(1)) touche('Escape');
    for (const [i, d] of [[2, -1], [3, 1]] as const) if (va(i)) { actif(); const o = [...(planche()?.querySelectorAll<HTMLElement>('[role=tab]') ?? [])], n = o.findIndex((q) => q.getAttribute('aria-selected') === 'true'), q = o[(n + d + o.length) % o.length]; q?.click(); q?.focus(); }
    avant = etat;
  }, 60);
  return () => clearInterval(t);
}
