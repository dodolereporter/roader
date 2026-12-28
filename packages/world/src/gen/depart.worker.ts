import { departDe } from './depart.ts';
const moi = globalThis as unknown as { onmessage: ((e: { data: { octets: Uint8Array; i: number; j: number } }) => void) | null; postMessage(m: unknown, t?: Transferable[]): void };
moi.onmessage = ({ data }) => { const d = departDe(data.octets, data.i, data.j); moi.postMessage(d, d.cantons.map((c) => c.points.buffer)); };
