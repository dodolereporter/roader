/** Peinture de la carte orientée dans le sens de la marche : relief, routes, itinéraire, repère et compagnons. */
import { ui } from './store.ts';
import { STRETCHES, topoNow, visibleTiles } from './topo.ts';

export function peindreCarte(c: CanvasRenderingContext2D, w: number, h: number, s: ReturnType<typeof ui.get>, line: Path2D | null, e: number) {
  const X = w / 2, cy = h * 0.66, R = Math.min(w, h) / 2, k = R / (150 + Math.min(130, Math.abs(s.speed) * 1.6)), [x, , z] = s.pos;
  c.save(); c.beginPath(); c.rect(0, 0, w, h); c.clip(); c.fillStyle = '#1a2a25'; c.fillRect(0, 0, w, h); c.save(); c.translate(X, cy); c.rotate(-s.heading); c.scale(k, k); c.translate(-x, z); c.lineCap = c.lineJoin = 'round';
  const t = topoNow(), far = Math.hypot(X, cy) / k;
  if (t) for (const q of visibleTiles(t, x - far, x + far, z - far, z + far)) { c.lineWidth = 0.9 * e / k; c.strokeStyle = 'rgba(226,214,180,.17)'; c.stroke(q.fine); c.strokeStyle = 'rgba(226,214,180,.34)'; c.stroke(q.bold); c.strokeStyle = 'rgba(112,196,196,.2)'; c.stroke(q.deep); c.strokeStyle = 'rgba(124,210,206,.8)'; c.lineWidth = 1.4 * e / k; c.stroke(q.shore); }
  for (const q of STRETCHES) { const g = q.road.surface === 'gravier'; c.setLineDash(q.tunnel ? [8 / k, 6 / k] : []); c.lineWidth = (g ? 2 : 3.2) * e / k; c.strokeStyle = g ? '#b9a67c' : '#e9dfc4'; c.stroke(q.path); }
  c.setLineDash([]); if (line) { c.lineWidth = 4.4 * e / k; c.strokeStyle = '#f2b33c'; c.stroke(line); } c.restore();
  const cs = Math.cos(s.heading), sn = Math.sin(s.heading), m = 11 * e, mark = (wx: number, wz: number, col: string, square: boolean) => {
    const dx = (wx - x) * k, dz = (wz - z) * k; let a = X + dx * cs - dz * sn, b = cy - dx * sn - dz * cs; const u = a - X, v = b - h / 2;
    if (w === h) { const l = Math.hypot(u, v), q = R - m; if (l > q) { a = X + u * q / l; b = h / 2 + v * q / l; } } else { a = Math.max(m, Math.min(w - m, a)); b = Math.max(m, Math.min(h - m, b)); }
    c.save(); c.translate(a, b); if (square) c.rotate(Math.PI / 4); c.fillStyle = col; c.strokeStyle = '#17221f'; c.lineWidth = 2 * e; c.beginPath(); if (square) c.rect(-4.5 * e, -4.5 * e, 9 * e, 9 * e); else c.arc(0, 0, 5 * e, 0, 7); c.fill(); c.stroke(); c.restore(); };
  if (s.waypoint) mark(...s.waypoint, '#e8622f', false);
  for (const p of s.players) if (p.pos && !p.tu && p.id !== s.me?.id && p.online) mark(p.pos[0], p.pos[2], '#f2c12e', true);
  c.save(); c.translate(X, cy); c.scale(e, e); c.fillStyle = '#f2c12e'; c.strokeStyle = '#17221f'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, -9); c.lineTo(6.5, 7); c.lineTo(0, 3.5); c.lineTo(-6.5, 7); c.closePath(); c.fill(); c.stroke(); c.restore();
  c.restore();
}
