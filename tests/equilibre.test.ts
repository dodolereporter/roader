/** Dix heures de jeu simulées avec les vraies annonces et les vraies paies : seuls la conduite et les gestes sont remplacés par des durées. */
import { expect, test, vi } from 'vitest';
vi.hoisted(() => { process.env.MONDE = 'continent'; });
import { cantonDe, FLATS, lieuAutour, annonces, chemin, tirage } from '@roader/world';
import { START_CREDITS, MEMOIRE_PAIE, modeleDe, paieDe, periodeTravaux, PHYSIQUES, TRAILER_PRICE, usureDe, type GenreTravail, type Offre } from '@roader/content';

const DEPART = START_CREDITS;
/** Minutes hors conduite : lire, charger, sangler, atteler, décharger, se perdre un peu. */
const GESTES: Record<GenreTravail, number> = { fragile: 3.5, lourde: 7, remorque: 5, reparer: 3, photo: 1.5, convoi: 1.5 }, DEGATS = 0.08;
type Style = 'curieux' | 'avide' | 'casanier' | 'fauche';
interface Bilan { credits: number; gagne: number; heures: number[]; courses: number; genres: Record<string, number>; attente: number; pause: number; cantons: number }
/** Un voyageur : il lit le tableau, prend ce qui lui plaît, roule, recommence. `casanier` revient toujours au même bourg ; `fauche` commence sans rien. */
function jouer(graine: number, style: Style, duo = false, heures = 10): Bilan {
  const u = tirage(`joueur ${graine} ${style}`), G = FLATS.find((f) => f.id === 'garage')!, chez = lieuAutour([G.x, G.y, G.z], 10)!; let ici = chez, t = graine * 7 * 60_000, mat = style === 'fauche' ? 0 : 3, credits = style === 'fauche' ? 0 : DEPART, gagne = 0, attente = 0, pire = 0; const debut = t, paies: { c: string; t: number }[] = [], faits = new Set<string>(), photos = new Set<string>(), vus = new Set<string>(), genres: Record<string, number> = {}, heuresL = new Array(heures).fill(0) as number[];
  const avance = (min: number) => { t += min * 60_000; }, gain = (n: number) => { credits += n; gagne += n; const h = Math.floor((t - debut) / 3600_000); if (h < heures) heuresL[h]! += n; };
  while (t - debut < heures * 3600_000) {
    const usure = (o: Offre) => usureDe(paies.filter((q) => q.c === cantonDe(o.genre === 'remorque' ? o.vers : o.de) && t - q.t < MEMOIRE_PAIE).length);
    const l = annonces(ici, periodeTravaux(t)).filter((o) => !faits.has(o.id) && !(o.genre === 'photo' && photos.has(o.vers.id))), duree = (o: Offre) => o.minutes * (o.genre === 'remorque' ? 2 : 1) + GESTES[o.genre] * (duo && PHYSIQUES.includes(o.genre) ? 0.6 : 1), note = (o: Offre) => o.prime * usure(o) / duree(o);
    if (!l.length) { avance(2); attente += 2; pire = Math.max(pire, attente); if (attente > 8) { const v = lieuAutour([ici.p[0] + 2600, ici.p[1], ici.p[2]], 2500); if (v) { ici = v; avance(5); } } continue; } attente = 0;
    const o = style === 'curieux' ? l[Math.floor(u() * l.length)]! : l.reduce((a, b) => (note(b) > note(a) ? b : a)); faits.add(o.id);
    if (o.mat && mat < o.mat) while (mat < o.mat) { avance(1.5); mat += 3 + Math.floor(u() * 4); } // une épave fouillée
    const d = duree(o); avance(d); if (o.mat) mat -= o.mat; const etat = PHYSIQUES.includes(o.genre) ? Math.max(0.3, 1 - u() * DEGATS * 3) : 1, p = paieDe(o, etat, usure(o), duo ? 1 : 0, duo && o.genre === 'convoi' ? 1 : 0); gain(p.preneur); paies.push({ c: cantonDe(o.genre === 'remorque' ? o.vers : o.de), t }); if (o.genre === 'photo') photos.add(o.vers.id); genres[o.genre] = (genres[o.genre] ?? 0) + 1;
    // à deux, l'autre a pris une annonce aussi : on la partage en route une fois sur deux
    if (duo && u() < 0.5) gain(paieDe(o, etat, usure(o), 1).aide);
    const la = o.genre === 'remorque' ? ici : o.vers; if (style === 'casanier') { const c = la.id === chez.id ? null : chemin(la.p, chez.p); if (c) avance(c.minutes); ici = chez; } else ici = lieuAutour(la.p, 30) ?? la; if (!vus.has(ici.id)) { vus.add(ici.id); gain(10); } avance(1 + u() * 3); // regarder le paysage, boire un café
  }
  return { credits, gagne, heures: heuresL, courses: Object.values(genres).reduce((a, b) => a + b, 0), genres, attente: pire, pause: 0, cantons: new Set(paies.map((q) => q.c)).size };
}
const moyenne = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length, serie = (s: Style, duo = false) => [1, 2, 3, 4].map((g) => jouer(g, s, duo));
/** Heure à laquelle une somme est atteinte, sans rien dépenser d'autre. */
const quand = (b: Bilan, prix: number, depart: number) => { let c = depart; for (let h = 0; h < b.heures.length; h++) { if (c + b.heures[h]! >= prix) return h + (prix - c) / b.heures[h]!; c += b.heures[h]!; } return Infinity; };

test('dix heures : le premier gros achat tombe en une soirée, personne ne reste bloqué, le bourg d’origine s’épuise', () => {
  const R = { curieux: serie('curieux'), avide: serie('avide'), duo: serie('avide', true), casanier: serie('casanier'), fauche: serie('fauche') }, h = (l: Bilan[]) => moyenne(l.map((b) => b.gagne / 10)), dire: string[] = [];
  for (const [k, l] of Object.entries(R)) dire.push(`${k} : ${Math.round(h(l))} crédits/h, heures ${l[0]!.heures.map((v) => Math.round(v)).join(' ')}, ${moyenne(l.map((b) => b.courses))} courses, ${moyenne(l.map((b) => b.cantons))} cantons, attente ${Math.max(...l.map((b) => b.attente))} min, pick-up à ${l.map((b) => quand(b, modeleDe('pickup').prix, k === 'fauche' ? 0 : DEPART).toFixed(1)).join(' ')} h, camion à ${l.map((b) => quand(b, modeleDe('camion').prix, k === 'fauche' ? 0 : DEPART).toFixed(1)).join(' ')} h ${JSON.stringify(l[0]!.genres)}`); process.stderr.write(dire.join('\n') + '\n');
  // rien de gros n'est à portée dès la première minute, tout le devient en une soirée
  expect(DEPART).toBeLessThan(modeleDe('pickup').prix); expect(DEPART).toBeGreaterThan(TRAILER_PRICE.caravane);
  for (const l of [R.curieux, R.avide, R.duo]) for (const b of l) { const p = quand(b, modeleDe('camion').prix, DEPART); expect(p).toBeGreaterThan(1); expect(p).toBeLessThan(4.5); }
  // sans un sou ni un boulon, on repart ; le tableau n'est jamais vide longtemps
  for (const b of R.fauche) { expect(quand(b, 60, 0)).toBeLessThan(1); expect(b.attente).toBeLessThanOrEqual(24); }
  // à deux, c'est mieux, sans rendre ridicule qui voyage seul ; choisir au plus rentable n'écrase pas la flânerie
  expect(h(R.duo) / h(R.avide)).toBeGreaterThan(1.2); expect(h(R.duo) / h(R.avide)).toBeLessThan(2.2); expect(h(R.avide) / h(R.curieux)).toBeLessThan(1.8);
  // tourner autour du même tableau rapporte nettement moins, jamais rien
  expect(h(R.casanier) / h(R.avide)).toBeLessThan(0.75); expect(h(R.casanier)).toBeGreaterThan(20);
  // la courbe tient : la dernière moitié ne s'envole ni ne s'éteint
  for (const l of [R.curieux, R.avide]) { const a = moyenne(l.flatMap((b) => b.heures.slice(0, 5))), z = moyenne(l.flatMap((b) => b.heures.slice(5))); expect(z / a).toBeGreaterThan(0.6); expect(z / a).toBeLessThan(1.6); }
}, 170_000);
