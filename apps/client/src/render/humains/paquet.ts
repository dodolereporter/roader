/** Lecture du format « HUM1 » écrit par assets/blender/humains/paquet.py (JSON + tableaux, compressé en gzip). */
type Tab = Float32Array | Uint32Array | Uint16Array | Int16Array | Uint8Array | Int8Array;
const T = { f4: Float32Array, u4: Uint32Array, u2: Uint16Array, i2: Int16Array, u1: Uint8Array, i1: Int8Array } as const;
export interface Paquet<M> { meta: M; f32(n: string): Float32Array; u16(n: string): Uint16Array; i16(n: string): Int16Array; u8(n: string): Uint8Array }

export async function lirePaquet<M>(url: string): Promise<Paquet<M>> {
  const r = await fetch(url); if (!r.ok) throw new Error(`Humains : ${url} introuvable (${r.status})`);
  let b = await r.arrayBuffer(); const t = new Uint8Array(b, 0, 2);
  // selon le serveur, le navigateur peut avoir déjà décompressé le contenu
  if (t[0] === 0x1f && t[1] === 0x8b) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const v = new DataView(b); if (v.getUint32(0, false) !== 0x48554d31) throw new Error(`Humains : ${url} illisible`);
  const n = v.getUint32(4, true), meta = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, n))) as M & { tableaux: Record<string, [keyof typeof T, number, number]> }, tabs = new Map<string, Tab>();
  for (const [k, [ty, o, c]] of Object.entries(meta.tableaux)) tabs.set(k, new T[ty](b, 8 + n + o, c));
  const g = <A>(k: string) => { const a = tabs.get(k); if (!a) throw new Error(`Humains : tableau ${k} absent de ${url}`); return a as unknown as A; };
  return { meta, f32: g, u16: g, i16: g, u8: g };
}
