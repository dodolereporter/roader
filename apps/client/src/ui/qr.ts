/** QR code local, mode octets, correction L, versions 1 à 9 (230 octets au plus). Aucun service externe. */
const DATA = [19, 34, 55, 80, 108, 136, 156, 194, 232], ECC = [7, 10, 15, 20, 26, 18, 20, 24, 30], BLOCKS = [1, 1, 1, 1, 1, 2, 2, 2, 2];
const ALIGN = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46]];
const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, v = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = v; LOG[v] = i; v = (v << 1) ^ (v & 128 ? 0x11d : 0); }
const mul = (a: number, b: number) => (a && b ? EXP[LOG[a]! + LOG[b]!]! : 0);

function remainder(data: number[], n: number): number[] {
  let gen = [1];
  for (let i = 0; i < n; i++) { const next = new Array<number>(gen.length + 1).fill(0); gen.forEach((c, k) => { next[k]! ^= c; next[k + 1]! ^= mul(c, EXP[i]!); }); gen = next; }
  const r = [...data, ...new Array<number>(n).fill(0)];
  for (let i = 0; i < data.length; i++) { const f = r[i]!; if (f) gen.forEach((c, k) => { r[i + k]! ^= mul(c, f); }); }
  return r.slice(data.length);
}
const bch = (v: number, poly: number, bits: number) => { let r = v << bits; for (let i = 31; i >= bits; i--) if ((r >>> i) & 1) r ^= poly << (i - bits); return (v << bits) | r; };
const MASKS: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0, (_, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

/** Renvoie la matrice (true = sombre), ou null si le texte est trop long. */
export function qr(text: string): boolean[][] | null {
  const bytes = [...new TextEncoder().encode(text)], v = DATA.findIndex((d) => bytes.length + 2 <= d);
  if (v < 0) return null;
  const cap = DATA[v]!, bits: number[] = [], push = (x: number, n: number) => { for (let i = n - 1; i >= 0; i--) bits.push((x >> i) & 1); };
  push(4, 4); push(bytes.length, 8); bytes.forEach((b) => push(b, 8));
  for (let i = 0; i < 4 && bits.length < cap * 8; i++) bits.push(0);
  while (bits.length % 8) bits.push(0);
  const data: number[] = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let p = 0xec; data.length < cap; p ^= 0xec ^ 0x11) data.push(p);
  const nb = BLOCKS[v]!, bl = cap / nb, blocks = Array.from({ length: nb }, (_, i) => data.slice(i * bl, (i + 1) * bl)), eccs = blocks.map((b) => remainder(b, ECC[v]!));
  const words: number[] = [];
  for (let i = 0; i < bl; i++) for (const b of blocks) words.push(b[i]!);
  for (let i = 0; i < ECC[v]!; i++) for (const b of eccs) words.push(b[i]!);

  const n = 21 + v * 4, dark = Array.from({ length: n }, () => new Array<boolean>(n).fill(false)), fixed = Array.from({ length: n }, () => new Array<boolean>(n).fill(false));
  const set = (x: number, y: number, d: boolean) => { if (x >= 0 && y >= 0 && x < n && y < n) { dark[y]![x] = d; fixed[y]![x] = true; } };
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]] as const) for (let i = -4; i <= 4; i++) for (let k = -4; k <= 4; k++) { const d = Math.max(Math.abs(i), Math.abs(k)); set(cx + i, cy + k, d !== 2 && d !== 4); }
  const al = ALIGN[v]!, last = al.length - 1;
  al.forEach((x, i) => al.forEach((y, k) => {
    if ((i === 0 && k === 0) || (i === 0 && k === last) || (i === last && k === 0)) return;
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) set(x + a, y + b, Math.max(Math.abs(a), Math.abs(b)) !== 1);
  }));
  for (let i = 8; i < n - 8; i++) { set(i, 6, i % 2 === 0); set(6, i, i % 2 === 0); }
  if (v + 1 >= 7) { const w = bch(v + 1, 0x1f25, 12); for (let i = 0; i < 18; i++) { const d = ((w >> i) & 1) === 1, a = Math.floor(i / 3), b = n - 11 + (i % 3); set(a, b, d); set(b, a, d); } }
  const format = (mask: number) => {
    const f = bch((1 << 3) | mask, 0x537, 10) ^ 0x5412, b = (i: number) => ((f >> i) & 1) === 1;
    for (let i = 0; i < 6; i++) set(8, i, b(i));
    set(8, 7, b(6)); set(8, 8, b(7)); set(7, 8, b(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, b(i));
    for (let i = 0; i < 8; i++) set(n - 1 - i, 8, b(i));
    for (let i = 8; i < 15; i++) set(8, n - 15 + i, b(i));
    set(8, n - 8, true);
  };
  format(0);
  let at = 0;
  for (let r = n - 1; r > 0; r -= 2) {
    if (r === 6) r = 5;
    for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) {
      const x = r - j, y = ((r + 1) & 2) === 0 ? n - 1 - k : k;
      if (!fixed[y]![x]) { dark[y]![x] = at < words.length * 8 && ((words[at >> 3]! >> (7 - (at & 7))) & 1) === 1; at++; }
    }
  }
  const flip = (m: number) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fixed[y]![x] && MASKS[m]!(x, y)) dark[y]![x] = !dark[y]![x]; };
  let best = 0, low = Infinity;
  for (let m = 0; m < 8; m++) { flip(m); format(m); const p = penalty(dark); if (p < low) { low = p; best = m; } flip(m); }
  flip(best); format(best);
  return dark;
}
function penalty(d: boolean[][]): number {
  const n = d.length; let p = 0, on = 0;
  for (const tr of [false, true]) for (let y = 0; y < n; y++) {
    let run = 0, prev: boolean | null = null, s = '';
    for (let x = 0; x < n; x++) { const c = tr ? d[x]![y]! : d[y]![x]!; s += c ? '1' : '0'; if (c === prev) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else { run = 1; prev = c; } }
    for (const pat of ['10111010000', '00001011101']) for (let i = s.indexOf(pat); i >= 0; i = s.indexOf(pat, i + 1)) p += 40;
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (d[y]![x]) on++;
    if (x < n - 1 && y < n - 1 && d[y]![x] === d[y]![x + 1] && d[y]![x] === d[y + 1]![x] && d[y]![x] === d[y + 1]![x + 1]) p += 3;
  }
  return p + Math.floor(Math.abs((on / (n * n)) * 20 - 10)) * 10;
}
