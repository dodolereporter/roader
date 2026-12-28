/**
 * Tracés simplifiés de toutes les liaisons du continent, pour la carte vue de loin : la même route à toutes les échelles, sans rien construire en jeu.
 * À refaire quand le générateur déplace une route (tests/releves.test.ts le dit). Travaille une minute puis s'arrête ; relancer jusqu'à « complet ».
 *   mise exec -- node --import tsx scripts/releves-gen.ts [secondes]
 */
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { homedir } from 'node:os';
import { coderReleves, liaisons, simplifier } from '../apps/client/src/ui/releves.ts';

process.env.MONDE = 'continent'; const { actif } = await import('@roader/world');
const m = actif!.gen, D = homedir() + '/.cache/roader-travail/releves', F = D + '/partiel.json', fin = Date.now() + 1000 * Number(process.argv[2] ?? 60); mkdirSync(D, { recursive: true });
const L = liaisons(m.atlas), o: (number[] | null)[] = existsSync(F) && !process.argv.includes('neuf') ? JSON.parse(readFileSync(F, 'utf8')) : []; let n = 0;
while (o.length < L.length && Date.now() < fin) { const [i, j, d] = L[o.length]!, a = m.R.arete(i, j, d); o.push(a ? simplifier(a.r.samples) : null); if (++n % 90 === 0) m.liberer([], 0); }
writeFileSync(F, JSON.stringify(o)); console.log(o.length, 'sur', L.length);
if (o.length === L.length) { const b = coderReleves(m.atlas, o); writeFileSync(process.env.SORTIE ?? 'releves.bin', b); console.log('complet :', b.length, 'octets,', gzipSync(b).length, 'compressés,', (o.reduce((s, q) => s + (q?.length ?? 4) / 2, 0) / o.length).toFixed(1), 'points par liaison'); }
process.exit(0);
