/** Essais comptés par adresse. Une box ou un téléphone en IPv6 dispose d'un /64 entier : c'est lui qu'on compte, pas chacune de ses adresses. */
import type { IncomingMessage } from 'node:http';
import { isIPv4, isIPv6 } from 'node:net';

export function cleAdresse(ip: string | undefined): string {
  const a = (ip ?? '').trim().replace(/%.*$/, ''); if (isIPv4(a)) return a; if (!isIPv6(a)) return '?';
  const h = new URL(`http://[${a}]`).hostname.slice(1, -1), [g = '', d] = h.split('::') as [string, string?], x = g ? g.split(':') : [], y = d ? d.split(':') : [], l = d === undefined ? x : [...x, ...Array<string>(8 - x.length - y.length).fill('0'), ...y];
  if (l.slice(0, 5).every((q) => q === '0') && l[5] === 'ffff') { const n = [parseInt(l[6]!, 16), parseInt(l[7]!, 16)] as const; return [n[0] >> 8, n[0] & 255, n[1] >> 8, n[1] & 255].join('.'); } // IPv4 vue d'une prise IPv6
  return l.slice(0, 4).join(':') + '::/64';
}
/** Adresse d'un réseau privé, ou illisible : derrière un relais non déclaré, tout le monde porte la même. */
export const adressePrivee = (cle: string) => cle === '?' || /^(?:10|127|169\.254|192\.168|172\.(?:1[6-9]|2\d|3[01])|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\./.test(cle) || /^(?:f[cd]|fe[89ab]|0:0:0:0::)/.test(cle);
/** Adresse du joueur derrière `relais` relais de confiance : même règle qu'Express, le reste de l'en-tête peut être inventé. */
export function adresseDe(q: IncomingMessage, relais = 0): string | undefined {
  const x = q.headers['x-forwarded-for'], l = [q.socket.remoteAddress ?? '', ...(Array.isArray(x) ? x.join(',') : x ?? '').split(',').map((v) => v.trim()).filter(Boolean).reverse()]; return l[Math.min(relais, l.length - 1)];
}
/** Essais par adresse et par minute. */
export class Debit {
  private l = new Map<string, number[]>(); private menage = 0;
  constructor(private max: number) {}
  prend(ip: string | undefined): boolean {
    const k = cleAdresse(ip), t = Date.now(), v = (this.l.get(k) ?? []).filter((x) => t - x < 60_000); if (v.length >= this.max) return false; v.push(t); this.l.delete(k); this.l.set(k, v);
    // une foule d'adresses n'efface pas le compte des autres : seuls partent les essais périmés, puis les plus anciens
    if (this.l.size > 5000 && t - this.menage > 5000) { this.menage = t; for (const [c, q] of this.l) if (t - q.at(-1)! >= 60_000) this.l.delete(c); } if (this.l.size > 50_000) this.l.delete(this.l.keys().next().value!); return true;
  }
}
