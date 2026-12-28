/** Trente joueurs pendant quatorze jours sur les mêmes gisements : jamais tout vide, jamais une richesse sans fin. */
import { expect, test, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { DUREE_GESTE, GISEMENT, RECOLTABLES, type Matiere } from '@roader/content';
import { actif, FLATS, gisements, type Gisement } from '@roader/world';
import { rng } from '../packages/world/src/noise.ts';
import { Recoltes } from '../apps/server/src/recolte.ts';
const H = 3_600_000;
/** Chacun joue une à quatre heures par jour, surtout le soir ; la moitié des visites tombe sur les douze premiers lieux. Même règle que les trouvailles. */
function passages(joueurs: number, jours: number, lieux: number) { const r = rng(11), o: { j: number; h: number; lieu: number }[] = []; for (let j = 0; j < joueurs; j++) for (let d = 0; d < jours; d++) { const a = d * 24 + (r() < 0.7 ? 17 + r() * 5 : r() * 24), b = a + 1 + r() * 3; let l = Math.floor(r() * lieux); for (let h = a; h < b; h += 4 / 60) { l = r() < 0.5 ? Math.floor(r() * Math.min(lieux, 12)) : (l + 1) % lieux; o.push({ j, h, lieu: l }); } } return o.sort((a, b) => a.h - b.h); }
test('30 joueurs, 14 jours', () => {
  const G = FLATS.find((f) => f.id === 'garage')!, tous = gisements(G.x, G.z, 15000), grappes: Gisement[][] = []; for (const g of [...tous].sort((a, b) => Math.hypot(a.x - G.x, a.z - G.z) - Math.hypot(b.x - G.x, b.z - G.z))) { const q = grappes.find((l) => Math.hypot(l[0]!.x - g.x, l[0]!.z - g.z) < 150); if (q) q.push(g); else grappes.push([g]); }
  expect(actif).toBeTruthy(); expect(grappes.length).toBeGreaterThan(20);
  // le vrai service, avec un faux monde autour : seule l'horloge et la place des joueurs sont données
  const joueur = { liaison: true, f: { recolte: { outil: 1 } }, w: [0, 0, 0] }, etat = { recolteOuverte: true, gisements: {} as Record<string, { r: number; t: number }>, butin: {}, sale() {} }, P = { t: 0, etat, sessions: new Map<string, typeof joueur>(), posMonde: (s: typeof joueur) => s.w, diffuser() {} }, R = new Recoltes(P as never);
  R.autour = (x, z, r) => tous.filter((g) => Math.hypot(g.x - x, g.z - z) < r);
  const gain: Record<Matiere, number> = { ferraille: 0, bois: 0, cuivre: 0, tissu: 0 } as never, L = passages(30, 14, grappes.length), parJ = new Float64Array(30), heures = new Float64Array(30), vide = new Float64Array(30), pireVide = new Float64Array(30), sec = new Map<string, number>(), attentes: number[] = []; let plein = 1, som = 0, n = 0, der = 0;
  for (const v of L) {
    P.t = v.h * H; const q = grappes[v.lieu]!; P.sessions.clear(); joueur.w = [1e7, 0, 0]; if (P.t - der > 5 * 60_000) { der = P.t; R.repousser(); const vides = Object.entries(etat.gisements).filter(([, e]) => !e.r), part = 1 - vides.length / tous.length; plein = Math.min(plein, part); som += part; n++; const c = new Map<string, number>(); for (const [id] of vides) { const k = id.split(':')[1]!; c.set(k, (c.get(k) ?? 0) + 1); } for (const [k, x] of c) { const T = tous.filter((g) => g.id.split(':')[1] === k).length; if (T >= 4) sec.set(k, Math.min(sec.get(k) ?? 1, 1 - x / T)); } }
    P.sessions.set('j' + v.j, joueur); joueur.w = [q[0]!.x + 350, 0, q[0]!.z]; R.repousser(); // il arrive par la route, encore trop loin pour voir
    heures[v.j]! += 4 / 60; let reste = 150, pris = 0; // deux minutes et demie sur place, le reste sur la route
    for (const g of tous.filter((e) => q.some((o) => Math.hypot(e.x - o.x, e.z - o.z) < 200))) { const F = GISEMENT[g.genre]; if (F.outil > 1) continue; for (let k = R.reste(g); k > 0 && reste > 0; k--) { reste -= DUREE_GESTE[F.geste][1] / 1000 + 3; const m = (F.gain[0] + F.gain[1]) / 2; gain[F.matiere] += m; parJ[v.j]! += m; pris++; R.noter(g, k - 1, 'j' + v.j); } }
    if (pris) attentes.push(vide[v.j]! + 4); vide[v.j] = pris ? 0 : vide[v.j]! + 4; pireVide[v.j] = Math.max(pireVide[v.j]!, vide[v.j]!);
  }
  const mat = Math.floor(gain.ferraille / 4) * 2 + Math.floor(gain.bois / 5) * 2, T = heures.reduce((a, b) => a + b, 0), rare = Math.min(...sec.values());
  console.log(`RETOURS ${tous.length} gisements, ${grappes.length} grappes ; garnis au pire ${(plein * 100).toFixed(0)} %, en moyenne ${(som / n * 100).toFixed(0)} %, pire canton ${(rare * 100).toFixed(0)} %`);
  console.log(`RETOURS par joueur et heure : ${RECOLTABLES.map((m) => `${m} ${(gain[m] / T).toFixed(1)}`).join(', ')}, soit ${(mat / T).toFixed(0)} matériaux ; plus long moment sans rien : ${Math.max(...pireVide)} min, médiane ${[...pireVide].sort((a, b) => a - b)[15]} min ; plus chargé ${(Math.max(...[...parJ].map((v, i) => v / heures[i]!))).toFixed(0)} unités/h`);
  attentes.sort((a, b) => a - b); const c = (q: number) => attentes[Math.floor((attentes.length - 1) * q)]; console.log(`RETOURS minutes entre deux trouvailles : médiane ${c(0.5)}, 95e centile ${c(0.95)}, pire ${c(1)}`);
  expect(plein).toBeGreaterThan(0.15); expect(som / n).toBeGreaterThan(0.5); expect(Math.max(...pireVide)).toBeLessThanOrEqual(20); expect(mat / T).toBeLessThan(25);
}, 150_000);
