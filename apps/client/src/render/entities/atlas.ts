/** Planche de vignettes dessinée une fois : cadrans, plaques, emblème, affiche, cartes. Coordonnées en fractions, origine en haut à gauche. */
export interface Cell { x: number; y: number; w: number; h: number; glow?: boolean }
const c = (x: number, y: number, w: number, h: number, glow = false): Cell => ({ x: x / 16, y: y / 16, w: w / 16, h: h / 16, glow });
export const ATLAS = {
  vitesse: c(0, 0, 4, 4, true), tours: c(4, 0, 4, 4, true), jauges: c(8, 0, 4, 4, true), embleme: c(12, 0, 4, 4),
  roader: c(0, 4, 4, 1), plaque: c(4, 4, 4, 1), bandes: c(8, 4, 8, 2), radio: c(0, 5, 4, 2, true), carte: c(4, 5, 4, 3),
  affiche: c(0, 7, 3, 4), postale: c(3, 8, 3, 2), postale2: c(3, 10, 3, 2), tasse: c(6, 8, 4, 2), coussin: c(10, 6, 3, 3), notice: c(13, 6, 3, 2), autocollant: c(10, 9, 2, 2), rustine: c(12, 9, 2, 2), chevron: c(14, 8, 2, 1),
  station: c(0, 12, 4, 1, true), ico_phares: c(4, 12, 1, 1, true), ico_pluie: c(5, 12, 1, 1, true), ico_air: c(6, 12, 1, 1, true), ico_detresse: c(7, 12, 1, 1, true), ico_vitre: c(8, 12, 1, 1),
} satisfies Record<string, Cell>;
export type AtlasKey = keyof typeof ATLAS;
export const PAL = { vert: '#1b5a4d', nuit: '#17332f', creme: '#eedfbd', orange: '#dd5a2a', ocre: '#e2a02f', rouge: '#c23f26' };

/** Soleil sur sommets : le motif de la direction artistique, dans un rectangle. */
export function sunPeaks(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, o: { fond?: string | null; bandes?: boolean } = {}) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); if (o.fond !== null) { g.fillStyle = o.fond ?? PAL.creme; g.fillRect(x, y, w, h); }
  const base = y + h * (o.bandes === false ? 1 : 0.72), u = Math.min(w, h * 1.6), cx = x + w / 2;
  g.fillStyle = PAL.orange; g.beginPath(); g.arc(cx, base - u * 0.27, u * 0.21, 0, 7); g.fill();
  const pk = (dx: number, hh: number, ww: number, col: string) => { g.fillStyle = col; g.beginPath(); g.moveTo(cx + dx - ww, base); g.lineTo(cx + dx, base - hh); g.lineTo(cx + dx + ww, base); g.fill(); g.fillStyle = PAL.creme; g.beginPath(); g.moveTo(cx + dx, base - hh); g.lineTo(cx + dx + ww * 0.3, base - hh * 0.7); g.lineTo(cx + dx + ww * 0.1, base - hh * 0.76); g.lineTo(cx + dx - ww * 0.06, base - hh * 0.62); g.lineTo(cx + dx - ww * 0.24, base - hh * 0.76); g.fill(); };
  pk(-u * 0.3, u * 0.2, u * 0.26, '#2c7464'); pk(u * 0.32, u * 0.24, u * 0.3, '#2c7464'); pk(-u * 0.05, u * 0.3, u * 0.3, PAL.vert);
  if (o.bandes !== false) { const r = y + h - base; [PAL.vert, PAL.rouge, PAL.ocre, PAL.creme].forEach((k, i) => { g.fillStyle = k; g.fillRect(x, base + r * i * 0.25, w, r * 0.25 + 1); }); }
  g.restore();
}
const FONT = '"Barlow Condensed","Roboto Condensed","Arial Narrow",Arial,sans-serif';
/** Angle d'aiguille : 0 à gauche en bas, balayage de 240 degrés dans le sens horaire. Même formule pour le dessin et pour l'aiguille. */
export const DIAL = { from: -120, to: 120, vmax: 140, rmax: 6 };
export function paintAtlas(g: CanvasRenderingContext2D, S: number) {
  const px = (k: AtlasKey) => { const a = ATLAS[k]; return [a.x * S, a.y * S, a.w * S, a.h * S] as const; };
  g.clearRect(0, 0, S, S); g.textAlign = 'center'; g.textBaseline = 'middle';
  const dial = (k: AtlasKey, max: number, step: number, sub: number, unit: string, fmt: (v: number) => string, red?: number) => {
    const [x, y, w] = px(k), cx = x + w / 2, cy = y + w / 2, R = w / 2; g.fillStyle = '#101214'; g.fillRect(x, y, w, w);
    const gr = g.createRadialGradient(cx, cy * 1, 0, cx, cy, R); gr.addColorStop(0, '#1b1e20'); gr.addColorStop(1, '#0b0d0e'); g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
    for (let v = 0; v <= max + 1e-6; v += sub) {
      const a = (DIAL.from + (DIAL.to - DIAL.from) * v / max - 90) * Math.PI / 180, big = Math.abs(v / step - Math.round(v / step)) < 1e-4, r0 = R * (big ? 0.76 : 0.83), r1 = R * 0.9;
      g.strokeStyle = red && v >= red ? '#e0452f' : '#f3ecd8'; g.lineWidth = R * (big ? 0.022 : 0.011); g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); g.stroke();
      if (big) { g.fillStyle = '#f7f1e0'; g.font = `500 ${R * 0.185}px ${FONT}`; g.fillText(fmt(v), cx + Math.cos(a) * R * 0.6, cy + Math.sin(a) * R * 0.6); }
    }
    g.fillStyle = '#f3ecd8'; g.font = `500 ${R * 0.15}px ${FONT}`; unit.split('\n').forEach((t, i) => g.fillText(t, cx, cy + R * (0.5 + i * 0.16)));
  };
  dial('vitesse', DIAL.vmax, 20, 10, 'km/h', (v) => String(Math.round(v))); dial('tours', DIAL.rmax, 1, 0.5, 'tr/min\n× 1000', (v) => String(Math.round(v)), 5);
  { const [x, y, w] = px('jauges'), cx = x + w / 2, R = w / 2; g.fillStyle = '#0d0f10'; g.fillRect(x, y, w, w); g.fillStyle = '#121517'; g.beginPath(); g.arc(cx, y + R, R, 0, 7); g.fill();
    [['E', 'F', 0.62, 'ESSENCE'], ['C', 'H', 1.32, 'EAU']].forEach(([a, b, k, n], i) => { const cy = y + R * (k as number); g.strokeStyle = '#f3ecd8'; g.lineWidth = R * 0.016; g.beginPath(); g.arc(cx, cy, R * 0.42, Math.PI * 1.2, Math.PI * 1.8); g.stroke(); g.strokeStyle = '#e0452f'; g.lineWidth = R * 0.035; g.beginPath(); g.arc(cx, cy, R * 0.42, i ? Math.PI * 1.7 : Math.PI * 1.2, i ? Math.PI * 1.8 : Math.PI * 1.3); g.stroke();
      g.fillStyle = '#f7f1e0'; g.font = `600 ${R * 0.16}px ${FONT}`; g.fillText(a as string, cx - R * 0.5, cy - R * 0.1); g.fillText(b as string, cx + R * 0.5, cy - R * 0.1); g.font = `500 ${R * 0.09}px ${FONT}`; g.fillText(n as string, cx, cy + R * 0.16); });
    g.strokeStyle = '#3a3f40'; g.lineWidth = R * 0.02; g.beginPath(); g.moveTo(x + w * 0.1, y + R * 0.92); g.lineTo(x + w * 0.9, y + R * 0.92); g.stroke(); }
  { const [x, y, w, h] = px('embleme'); g.save(); g.beginPath(); g.arc(x + w / 2, y + h / 2, w / 2, 0, 7); g.clip(); sunPeaks(g, x, y, w, h); g.restore(); }
  { const [x, y, w, h] = px('roader'); g.fillStyle = '#d8cfb8'; g.fillRect(x, y, w, h); g.strokeStyle = '#6a6250'; g.lineWidth = h * 0.06; g.strokeRect(x + h * 0.08, y + h * 0.08, w - h * 0.16, h * 0.84); g.fillStyle = '#23211c'; g.font = `700 ${h * 0.62}px ${FONT}`; g.fillText('ROADER', x + w / 2, y + h * 0.54); for (const k of [0.07, 0.93]) { g.fillStyle = '#8b8472'; g.beginPath(); g.arc(x + w * k, y + h / 2, h * 0.07, 0, 7); g.fill(); } }
  { const [x, y, w, h] = px('plaque'); g.fillStyle = '#f0efe8'; g.fillRect(x, y, w, h); g.fillStyle = '#2b57a8'; g.fillRect(x, y, w * 0.09, h); g.fillRect(x + w * 0.91, y, w * 0.09, h); g.fillStyle = '#17181a'; g.font = `700 ${h * 0.74}px ${FONT}`; g.fillText('RD-017-ER', x + w / 2, y + h * 0.55); }
  { const [x, y, w, h] = px('bandes'); g.fillStyle = PAL.creme; g.fillRect(x, y, w, h); [[PAL.rouge, 0.62], [PAL.orange, 0.72], [PAL.ocre, 0.82]].forEach(([k, t]) => { g.fillStyle = k as string; g.fillRect(x, y + h * (t as number), w, h * 0.1); }); sunPeaks(g, x + w * 0.5, y, w * 0.45, h * 0.93, { fond: null, bandes: false }); }
  { const [x, y, w, h] = px('radio'); g.fillStyle = '#141617'; g.fillRect(x, y, w, h); g.fillStyle = '#f1b64a'; g.fillRect(x + w * 0.22, y + h * 0.18, w * 0.56, h * 0.34); g.fillStyle = '#3a2208'; g.font = `600 ${h * 0.13}px ${FONT}`; g.fillText('88   92   96   100   104', x + w / 2, y + h * 0.3); g.fillRect(x + w * 0.47, y + h * 0.18, w * 0.008, h * 0.34); g.fillStyle = '#c9c2ae'; g.fillText('LES RIVES FM', x + w / 2, y + h * 0.44); for (let i = 0; i < 5; i++) { g.fillStyle = '#2c3032'; g.fillRect(x + w * (0.24 + i * 0.11), y + h * 0.66, w * 0.08, h * 0.16); } }
  { const [x, y, w, h] = px('station'); g.fillStyle = '#e9b04c'; g.fillRect(x, y, w, h); g.fillStyle = '#2a1806'; g.font = `700 ${h * 0.56}px ${FONT}`; ['88', '94', '100', '106'].forEach((t, i) => g.fillText(t, x + w * (0.12 + i * 0.253), y + h * 0.36)); for (let i = 0; i < 25; i++) g.fillRect(x + w * (0.05 + i * 0.0375), y + h * (i % 4 ? 0.8 : 0.7), w * 0.005, h * (i % 4 ? 0.14 : 0.24)); g.fillStyle = '#c8280f'; g.fillRect(x + w * 0.49, y + h * 0.06, w * 0.014, h * 0.88); }
  const ico = (k: AtlasKey, f: () => void, col = '#f7f1e0') => { const [x, y, w] = px(k); g.save(); g.translate(x + w / 2, y + w / 2); g.scale(w / 32, w / 32); g.strokeStyle = g.fillStyle = col; g.lineWidth = 3; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); f(); g.stroke(); g.restore(); };
  ico('ico_phares', () => { g.moveTo(1, -9); g.quadraticCurveTo(13, -7, 12, 0); g.quadraticCurveTo(13, 7, 1, 9); g.closePath(); for (const v of [-7, 0, 7]) { g.moveTo(-4, v); g.lineTo(-13, v + 2); } });
  ico('ico_pluie', () => { g.moveTo(-13, 0); g.quadraticCurveTo(0, -16, 13, 0); g.lineTo(8, 10); g.quadraticCurveTo(0, 5, -8, 10); g.closePath(); g.moveTo(0, 7); g.lineTo(6, -5); });
  ico('ico_air', () => { for (const v of [-8, 0, 8]) { g.moveTo(v, 11); g.bezierCurveTo(v - 7, 4, v + 7, -3, v, -11); } });
  ico('ico_detresse', () => { g.moveTo(0, -11); g.lineTo(12, 9); g.lineTo(-12, 9); g.closePath(); g.moveTo(0, -2); g.lineTo(4, 5); g.lineTo(-4, 5); g.closePath(); }, '#ff5a30');
  ico('ico_vitre', () => { g.rect(-12, -12, 24, 24); g.moveTo(-5, -2); g.lineTo(0, -7); g.lineTo(5, -2); g.moveTo(-5, 3); g.lineTo(0, 8); g.lineTo(5, 3); }, '#3a3f3e');
  { const [x, y, w, h] = px('carte'); g.fillStyle = '#e9ddb8'; g.fillRect(x, y, w, h); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.strokeStyle = '#b8b389'; g.lineWidth = w * 0.004; for (let i = 0; i < 12; i++) { g.beginPath(); for (let t = 0; t <= 20; t++) g.lineTo(x + w * t / 20, y + h * (i / 11 + 0.05 * Math.sin(t * 0.7 + i * 1.3))); g.stroke(); } g.fillStyle = '#7cb5b5'; g.beginPath(); g.ellipse(x + w * 0.62, y + h * 0.55, w * 0.2, h * 0.16, 0.5, 0, 7); g.fill(); g.strokeStyle = '#c23f26'; g.lineWidth = w * 0.011; g.beginPath(); for (let t = 0; t <= 24; t++) g.lineTo(x + w * (0.08 + t / 24 * 0.8), y + h * (0.75 - t / 24 * 0.5 + 0.08 * Math.sin(t * 0.8))); g.stroke(); g.strokeStyle = '#cbbd92'; for (const k of [1 / 3, 2 / 3]) { g.beginPath(); g.moveTo(x + w * k, y); g.lineTo(x + w * k, y + h); g.stroke(); } g.restore(); }
  { const [x, y, w, h] = px('affiche'); sunPeaks(g, x, y, w, h * 0.84); g.fillStyle = PAL.creme; g.fillRect(x, y + h * 0.84, w, h * 0.16); g.fillStyle = PAL.vert; g.font = `700 ${h * 0.075}px ${FONT}`; g.fillText('COL DU SILENCE', x + w / 2, y + h * 0.92); }
  for (const [k, ciel, eau] of [['postale', '#f0b57c', '#3f8f94'], ['postale2', '#9cc7d8', '#3b7d86']] as const) { const [x, y, w, h] = px(k); g.fillStyle = '#f6efdc'; g.fillRect(x, y, w, h); const m = w * 0.05; g.save(); g.beginPath(); g.rect(x + m, y + m, w - 2 * m, h - 2 * m); g.clip(); g.fillStyle = ciel; g.fillRect(x, y, w, h); g.fillStyle = '#5c7f83'; g.beginPath(); g.moveTo(x, y + h * 0.6); for (let i = 0; i <= 8; i++) g.lineTo(x + w * i / 8, y + h * (i % 2 ? 0.28 + i * 0.02 : 0.52)); g.lineTo(x + w, y + h * 0.7); g.lineTo(x, y + h * 0.7); g.fill(); g.fillStyle = eau; g.fillRect(x, y + h * 0.62, w, h); g.fillStyle = '#c46a42'; for (let i = 0; i < 5; i++) g.fillRect(x + w * (0.5 + i * 0.075), y + h * (0.55 - (i % 2) * 0.03), w * 0.06, h * 0.09); g.restore(); }
  { const [x, y, w, h] = px('tasse'); g.fillStyle = PAL.creme; g.fillRect(x, y, w, h); sunPeaks(g, x, y + h * 0.1, w, h * 0.8); }
  { const [x, y, w, h] = px('coussin'); g.fillStyle = PAL.creme; g.fillRect(x, y, w, h); sunPeaks(g, x, y + h * 0.12, w, h * 0.76); }
  { const [x, y, w, h] = px('notice'); g.fillStyle = '#efe4c8'; g.fillRect(x, y, w, h); g.fillStyle = '#4c4536'; for (let i = 0; i < 7; i++) g.fillRect(x + w * 0.1, y + h * (0.16 + i * 0.1), w * (0.5 + 0.28 * ((i * 7) % 3) / 2), h * 0.03); }
  { const [x, y, w, h] = px('autocollant'); g.save(); g.beginPath(); g.arc(x + w / 2, y + h / 2, w * 0.48, 0, 7); g.clip(); sunPeaks(g, x, y, w, h); g.restore(); }
  { const [x, y, w, h] = px('rustine'); g.fillStyle = '#8d8272'; g.fillRect(x, y, w, h); g.strokeStyle = '#d9ceb2'; g.setLineDash([w * 0.05, w * 0.035]); g.lineWidth = w * 0.018; g.strokeRect(x + w * 0.08, y + h * 0.08, w * 0.84, h * 0.84); g.setLineDash([]); }
  { const [x, y, w, h] = px('chevron'); g.fillStyle = PAL.ocre; g.fillRect(x, y, w, h); g.fillStyle = '#1b1c1d'; for (let i = -1; i < 6; i += 2) { g.beginPath(); g.moveTo(x + w * i / 5, y + h); g.lineTo(x + w * (i + 1) / 5, y + h); g.lineTo(x + w * (i + 2) / 5, y); g.lineTo(x + w * (i + 1) / 5, y); g.fill(); } }
}
