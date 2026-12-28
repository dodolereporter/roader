/** Mémoire du fil des annonces : MONDE=continent node --expose-gc --import tsx scripts/memoire-annonces.ts [garages]. Quatre voyageurs éloignés, tous les papiers de chaque garage. */
import { actif, lieuAutour } from '@roader/world';
import { annonceAilleurs } from '@roader/world/annonces';
const a = actif!, mo = () => { (globalThis as any).gc?.(); return Math.round(process.memoryUsage().rss / 1048576); }, dors = (ms: number) => new Promise((r) => setTimeout(r, ms));
const N = Number(process.argv[2] ?? 40), l = a.garages(0, 0, 45_000); console.log(`${l.length} garages à 45 km ; avant ${mo()} Mo`);
// quatre voyages entrelacés : chaque demande tombe loin de la précédente
const ordre = [0, 1, 2, 3].flatMap((q) => l.filter((_, i) => i % 4 === q).slice(0, N / 4).map((g, i) => ({ g, r: i * 4 + q }))).sort((x, y) => x.r - y.r).map((x) => x.g); let n = 0, pire = 0, max = 0; const ts: number[] = [];
for (const g of ordre) { const L = lieuAutour([g.pont.x, g.pont.y, g.pont.z], 300); if (!L) continue; for (let k = 0; k < 5; k++) { const t = performance.now(); await annonceAilleurs(L, 1, k); const d = performance.now() - t; ts.push(d); pire = Math.max(pire, d); n++; } const m = mo(); max = Math.max(max, m); if (n % 25 === 0) console.log(`${n} papiers : ${m} Mo`); }
await dors(1500); ts.sort((x, y) => x - y); console.log(`${n} papiers, pointe ${max} Mo, au repos ${mo()} Mo ; ${ts[ts.length >> 1]!.toFixed(0)} ms par papier, pire ${pire.toFixed(0)} ms`); process.exit(0);
