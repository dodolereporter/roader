/**
 * Cheveux sous un couvre-chef. Vue du centre du crâne, la coiffe est une carte de rayons : aucune mèche ne la dépasse,
 * celles qu'elle couvre ne sont pas dessinées, et sous le bord les cheveux reprennent leur volume peu à peu.
 */
const L = 64, H = 32, NC = L * H, VIDE = 9;
/** Les huit cases voisines et leur écart en radians. */
const voisines = new Int16Array(NC * 8), ecarts = new Float32Array(NC * 8);
for (let y = 0, i = 0; y < H; y++) { const dx = (2 * Math.PI / L) * Math.sin((y + 0.5) * Math.PI / H), dy = Math.PI / H; for (let x = 0; x < L; x++) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { if (!a && !b) continue; const h = y + a, ok = h >= 0 && h < H; voisines[i] = (ok ? h : y) * L + (x + b + L) % L; ecarts[i++] = Math.hypot(b ? dx : 0, ok && a ? dy : 0); } }
const cellule = (x: number, y: number, z: number, d: number) => Math.min(H - 1, Math.floor(Math.acos(Math.max(-1, Math.min(1, y / d))) * (H / Math.PI))) * L + Math.floor((Math.atan2(x, z) / (2 * Math.PI) + 0.5) * L) % L;

/** Corrige `cheveux` sur place ; renvoie, par sommet, 1 s'il est entièrement sous la coiffe. `yeux` : milieu des yeux ; `corps` : les `n` premiers sommets de la peau. */
export function coiffer(cheveux: Float32Array, coiffe: Float32Array, carte: Uint16Array, tri: Uint16Array, corps: Float32Array, n: number, yeux: ArrayLike<number>): Uint8Array {
  let haut = 0; for (let i = 1; i < n * 3; i += 3) if (corps[i]! > haut) haut = corps[i]!;
  const cy = yeux[1]! + (haut - yeux[1]!) * 0.22, cz = yeux[2]! - (haut - yeux[1]!) * 0.72, r = new Float32Array(NC).fill(VIDE), p = coiffe;
  for (let t = 0; t < tri.length; t += 3) { // la surface de la coiffe, par points serrés
    const a = carte[tri[t]!]! * 3, b = carte[tri[t + 1]!]! * 3, c = carte[tri[t + 2]!]! * 3, ax = p[a]!, ay = p[a + 1]! - cy, az = p[a + 2]! - cz, bx = p[b]! - ax, by = p[b + 1]! - cy - ay, bz = p[b + 2]! - cz - az, ex = p[c]! - ax, ey = p[c + 1]! - cy - ay, ez = p[c + 2]! - cz - az;
    const m = Math.min(16, Math.ceil(Math.sqrt(Math.max(bx * bx + by * by + bz * bz, ex * ex + ey * ey + ez * ez, (bx - ex) ** 2 + (by - ey) ** 2 + (bz - ez) ** 2)) / 0.007) || 1);
    for (let i = 0; i <= m; i++) for (let j = 0; j <= m - i; j++) { const u = i / m, v = j / m, x = ax + bx * u + ex * v, y = ay + by * u + ey * v, z = az + bz * u + ez * v, d = Math.sqrt(x * x + y * y + z * z) || 1, k = cellule(x, y, z, d); if (d < r[k]!) r[k] = d; }
  }
  // vers le sommet, les cases sont plus fines que les points
  for (let y = 0; y < H; y++) { const e = Math.round(1 / Math.sin((y + 0.5) * Math.PI / H)); if (e < 2) continue; const l = r.slice(y * L, y * L + L); for (let x = 0; x < L; x++) for (let q = -e; q <= e; q++) r[y * L + x] = Math.min(r[y * L + x]!, l[(x + q + L) % L]!); }
  // couvert : la coiffe et rien d'autre (ni visière ni large bord), à une case au moins de son bord ; sous le bord, la place s'ouvre avec l'angle
  const dedans = new Uint8Array(NC), loin = new Float32Array(NC), base = r.slice(); let peau = new Float32Array(NC);
  for (let k = 0; k < NC; k++) { let v = r[k]! < 0.155 ? 1 : 0; for (let q = k * 8; q < k * 8 + 8; q++) if (r[voisines[q]!]! >= 0.155) v = 0; dedans[k] = v; loin[k] = r[k]! < VIDE ? 0 : VIDE; }
  for (let s = 0; s < 4; s++) for (let i = 0; i < NC; i++) { const k = s & 1 ? NC - 1 - i : i; if (loin[k]! > 0) for (let q = k * 8; q < k * 8 + 8; q++) { const w = voisines[q]!, d = loin[w]! + ecarts[q]!; if (d < loin[k]!) { loin[k] = d; base[k] = base[w]!; } } }
  const libre = base.map((b, k) => { const d = loin[k]!; return d < 1 ? b * (1 + 0.6 * d + 2.2 * d * d) : VIDE; }), place = libre.map((m, k) => { for (let q = k * 8; q < k * 8 + 8; q++) m = Math.min(m, libre[voisines[q]!]!); return m; });
  // la peau, en plancher : une mèche de la nuque se serre sous le bord sans entrer dans le cou
  for (let i = 0; i < n * 3; i += 3) { const x = corps[i]!, y = corps[i + 1]! - cy, z = corps[i + 2]! - cz, d2 = x * x + y * y + z * z; if (d2 < 0.0576) { const d = Math.sqrt(d2), k = cellule(x, y, z, d); if (d > peau[k]!) peau[k] = d; } }
  for (let t = 0; t < 2; t++) peau = peau.map((d, k, a) => { if (!d) for (let q = k * 8; q < k * 8 + 8; q++) d = Math.max(d, a[voisines[q]!]!); return d; });
  const cachee = new Uint8Array(cheveux.length / 3);
  for (let i = 0; i < cachee.length; i++) {
    const k = i * 3, x = cheveux[k]!, y = cheveux[k + 1]! - cy, z = cheveux[k + 2]! - cz, d = Math.sqrt(x * x + y * y + z * z) || 1; if (d > 0.4) continue; const e = cellule(x, y, z, d); if (dedans[e] && d < 0.3) cachee[i] = 1;
    const m = Math.max(place[e]! - 0.003, r[e]! < VIDE ? 0 : peau[e]! + 0.001 + Math.min(loin[e]!, 0.4) * 0.015); if (d > m) { cheveux[k] = x / d * m; cheveux[k + 1] = cy + y / d * m; cheveux[k + 2] = cz + z / d * m; }
  }
  return cachee;
}
