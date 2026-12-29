/** Formes des repères, lues dans les fichiers du jeu servis aux joueurs : le serveur les a toujours à côté de lui. */
import { existsSync, readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
export interface Forme { pos: Float32Array; idx: Uint32Array }
export type LireModele = (cle: string) => Forme | null;
type Bloc = [debut: number, long: number, sommets: number, indices: number, pas: number];
const RACINE = new URL('../../../../apps/client/', import.meta.url), /** ajourés : le modèle le plus réduit perd leurs ailes */ PALES = /^(moulin|eolienne)$/;
/** Lecteur de formes ; `null` si le jeu construit n'est pas là : pas de croquis, donc pas de quête, plutôt qu'un dessin faux. */
export function lecteur(): LireModele | null {
  const base = ['dist', 'public'].map((d) => fileURLToPath(new URL(`${d}/models/batiments/`, RACINE))).find((d) => existsSync(d + 'manifeste.json')); if (!base) return null;
  const fiches = (JSON.parse(readFileSync(base + 'manifeste.json', 'utf8')) as { objets: Record<string, { famille: string }> }).objets, fichiers = new Map<string, { b: Buffer; base: number; blocs: Record<string, Bloc> }>(), formes = new Map<string, Forme | null>();
  const lire = (cle: string): Forme | null => {
    const f = fiches[cle]; if (!f) return null; const nv = PALES.test(cle) ? 1 : 2, nom = `${f.famille}.${nv}`; let F = fichiers.get(nom); if (!F) { const b = readFileSync(`${base}${nom}.bin`), n = b.readUInt32LE(4); fichiers.set(nom, F = { b, base: 8 + n, blocs: JSON.parse(b.subarray(8, 8 + n).toString()) as Record<string, Bloc> }); }
    const B = F.blocs[cle]; if (!B) return null; const [o0, l, n, ni, k] = B, d = inflateRawSync(F.b.subarray(F.base + o0, F.base + o0 + l)), idx = new Uint32Array(ni), pos = new Float32Array(n * 3); for (let i = 0, vus = 0; i < ni; i++) { const e = d[i]! | d[ni + i]! << 8; idx[i] = e ? vus - e : vus++; }
    let o = ni * 2; for (let e = 0; e < 3; e++) { let v = 0; for (let i = 0; i < n; i++) { const z = d[o + i]! | d[o + n + i]! << 8; v += (z >>> 1) ^ -(z & 1); v = v << 16 >> 16; pos[i * 3 + e] = v * k * (e === 2 ? -1 : 1); } o += n * 2; } return { pos, idx };
  };
  return (cle) => { let g = formes.get(cle); if (g === undefined) formes.set(cle, g = lire(cle)); return g; };
}
