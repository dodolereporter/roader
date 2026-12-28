/**
 * Couche 6 : trouvailles, indices et missions, décrits par des données. Identifiants stables : `<genre>:<i>,<j>:<rang>`.
 * Portée : le canton, plus ses voisins reliés par la route (sources de remplacement et indices vers de vrais lieux).
 * Une mission se construit à rebours : résultat voulu, pièces, lieux qui les donnent, puis preuve de l'accès par la route.
 */
import { itemDef, type ItemKey } from '@roader/content';
import { hash2, rng } from '../noise.ts';
import { solCanton, type Bac, type Canton, type GenreLieu, type Lieu, type Reseau } from './canton.ts';
import { graine } from './maths.ts';
import { cadre, versMonde } from './decor.ts';

export interface Point { x: number; y: number; z: number; yaw: number }
export interface Trouvaille extends Point { id: string; item: ItemKey; lieu: string; /** l'objet réapparaît après ce délai, en heures : passer second n'est jamais une impasse */ retour: number }
export interface Cachette extends Point { id: string; lieu: string; hiver: boolean; ou: string }
export interface Indice extends Point { id: string; texte: string; lieu: string; cible: string; ciblePos: { x: number; z: number } }
/** Pièce requise : `sources` distinctes, chacune portant toute la quantité. */
export interface Source { lieu: string; canton: string; route: string; points: Point[]; /** distance par la route jusqu'au site, en mètres */ dist: number }
export interface Voie { mode: 'gros véhicule' | 'petit véhicule'; trajets: number; /** suite de routes du lieu source au site */ routes: string[]; rayonMin: number; penteMax: number }
export interface Mission { id: string; genre: 'bac' | 'lampe' | 'livraison'; titre: string; site: string; resultat: string; besoins: { item: ItemKey; n: number; sources: Source[] }[]; voies: Voie[]; recompense: { credits: number; ouvre: string | null } }
export interface BacHorsTension extends Omit<Bac, 'sousTension'> { sousTension: boolean }
export interface Quetes { trouvailles: Trouvaille[]; cachettes: Cachette[]; indices: Indice[]; missions: Mission[]; bacs: BacHorsTension[] }

const DEPOTS: Partial<Record<GenreLieu, ItemKey[]>> = {
  garage: ['piece', 'piece', 'phare', 'pneuneige', 'radio'], aire: ['tasse', 'plaid', 'carte', 'chaise'], motel: ['banquette', 'lit', 'radio', 'coussin', 'lampe', 'affiche', 'chaise'], belvedere: ['carte', 'tasse', 'plaid'], poste: ['lampe', 'phare'], hangar: ['placard', 'piece', 'table', 'quille', 'pneuneige'],
  phare: ['phare', 'bouilloire', 'affiche'], epave: ['piece', 'piece', 'canard', 'radio'], cabane: ['bouilloire', 'plaid', 'lit', 'tablette', 'lampe'], quai: ['coussin', 'plante', 'tasse'], embarcadere: ['table', 'plante', 'chaise'], port: ['phare', 'coussin', 'chaise'], plage: ['chaise', 'quille', 'coussin'], oasis: ['plante', 'tasse', 'plaid'],
};
/** Lieux dont les objets posés n'encombrent ni chaussée ni bâtiment : en avant du côté bâti. */
function poser(c: Canton, l: Lieu, k: number, r: () => number): Point { const K = l.genre === 'belvedere' || l.genre === 'epave' || l.genre === 'cabane' || l.genre === 'quai' || l.genre === 'embarcadere' || l.genre === 'port' || l.genre === 'plage' ? cadre(l.x, l.y, l.z, l.dx, l.dz) : cadre(l.x, l.y, l.z, l.lx, l.lz), [x, z] = versMonde(K, -9 + k * 2.6 + r(), l.r > 30 ? 13.5 : 1 + r()); return { x, y: solCanton(c, x, z).y, z, yaw: K.yaw + r() }; }

/** Poste fournissant un bac : dans le canton, sinon chez un voisin relié. */
export function chercherRoute(c: Canton, de: Lieu, vers: Lieu): { routes: string[]; dist: number } | null {
  // graphe des routes du canton : chaque desserte porte à ses extrémités le lieu et la route qui la reçoit
  const lien = new Map<string, Set<string>>(), relier = (a: string, b: string) => { (lien.get(a) ?? lien.set(a, new Set()).get(a)!).add(b); (lien.get(b) ?? lien.set(b, new Set()).get(b)!).add(a); };
  for (const r of c.routes) { relier(r.id, r.de); relier(r.id, r.vers); }
  const prev = new Map<string, string>([[de.route, '']]), file = [de.route]; while (file.length) { const u = file.shift()!; if (u === vers.route) break; for (const v of [...(lien.get(u) ?? [])].sort()) if (!prev.has(v)) { prev.set(v, u); file.push(v); } }
  if (!prev.has(vers.route)) return null; const routes: string[] = []; let dist = 0; for (let u = vers.route; u; u = prev.get(u)!) { const r = c.routes.find((e) => e.id === u); if (r) { routes.push(u); dist += Math.min(r.length, 2600); } } return { routes: routes.reverse(), dist };
}
/** Trouvailles et cachettes : tirées du seul canton, donc connues aussi du navigateur, qui ne compose pas les missions. */
export function depotsDe(s: number, c: Canton) {
  const { i, j } = c, r = rng(graine(i, j, s, 91)), trouvailles: Trouvaille[] = [], cachettes: Cachette[] = [], bons = c.lieux.filter((l) => l.genre !== 'col');
  let n = 0; for (const l of bons) { const d = DEPOTS[l.genre]; if (!d) continue; const m = 1 + Math.floor(r() * 2.6); for (let k = 0; k < m; k++) { const item = d[Math.floor(r() * d.length)]!; void itemDef(item); trouvailles.push({ id: `objet:${c.id}:${n++}`, item, lieu: l.id, retour: 6 + Math.floor(r() * 42), ...poser(c, l, k, r) }); } }
  // --- deux cachettes de Sherlock par canton habité, à pied depuis un lieu ou depuis le pôle
  const OU: Partial<Record<GenreLieu, string>> = { quai: 'sous le ponton', embarcadere: 'derrière la borne du bac', belvedere: 'derrière la longue-vue', garage: 'dans la casse', motel: 'derrière le motel', aire: 'sous l’auvent', phare: 'au pied du phare', epave: 'sur le siège de l’épave', hangar: 'au fond du hangar', cabane: 'près du tas de bois', poste: 'entre deux transformateurs', port: 'au bout de la jetée', plage: 'entre les cabines', oasis: 'derrière la margelle' };
  if (c.pole.rang !== 'aucun') { const L = [...bons].sort((a, b) => hash2(i * 31 + a.genre.length, j, s + a.id.length * 7 + a.genre.charCodeAt(0)) - hash2(i * 31 + b.genre.length, j, s + b.id.length * 7 + b.genre.charCodeAt(0))); for (let k = 0; k < 2; k++) {
    const l = L[k]; let p: Point; if (l) { p = poser(c, l, 6, r); const [x, z] = versMonde(cadre(l.x, l.y, l.z, l.lx, l.lz), (r() - 0.5) * 8, l.r * 0.86); p = { x, y: solCanton(c, x, z).y, z, yaw: p.yaw }; } else { const e = c.routes.find((q) => q.rang === 'principale')!, q = e.samples[e.de === c.pole.id ? 16 + k * 9 : e.samples.length - 17 - k * 9]!, o = e.half + 5, x = q.x + q.tz * o * (k ? 1 : -1), z = q.z - q.tx * o * (k ? 1 : -1); p = { x, y: solCanton(c, x, z).y, z, yaw: 0 }; }
    cachettes.push({ id: `sherlock:${c.id}:${k}`, lieu: l?.id ?? c.pole.id, ou: l ? OU[l.genre] ?? 'à l’écart' : 'dans le fossé du carrefour', hiver: c.pole.biome === 'toundra' || c.pole.biome === 'haute' || p.y > 200, ...p }); } }
  return { trouvailles, cachettes, bons, r };
}
export function composer(R: Reseau, c: Canton): Quetes {
  const { i, j } = c, s = R.seed, { trouvailles, cachettes, bons, r } = depotsDe(s, c), h = (k: number) => hash2(i, j, s + 1500 + k), Q: Quetes = { trouvailles, cachettes, indices: [], missions: [], bacs: [] };
  // --- indices : un texte, un vrai lieu
  const G: Partial<Record<GenreLieu, string>> = { poste: 'La réserve du poste reste ouverte', epave: 'Une épave garde encore ses ailes', belvedere: 'On voit tout depuis le belvédère', hangar: 'Le hangar n’a pas été vidé', phare: 'Le gardien a laissé sa lampe', cabane: 'La cabane n’est jamais fermée', motel: 'On se sert soi-même au motel', aire: 'L’aire est assez longue pour cinq remorques', garage: 'Le garage se traverse sans manœuvre', port: 'Il reste du matériel au port', plage: 'La piste descend jusqu’au sable', oasis: 'Le puits n’est pas à sec' };
  const dir = (dx: number, dz: number) => { const a = dx < 0 ? -dx : dx, b = dz < 0 ? -dz : dz, ns = dz > 0 ? 'nord' : 'sud', eo = dx > 0 ? 'est' : 'ouest'; return a > 2.4 * b ? 'à l’' + eo : b > 2.4 * a ? 'au ' + ns : `au ${ns}-${eo}`; };
  bons.forEach((l, k) => { const v = bons[(k + 1 + Math.floor(h(20 + k) * (bons.length - 1))) % bons.length]!; if (v === l || !G[v.genre] || h(40 + k) > 0.7) return; const dx = v.x - l.x, dz = v.z - l.z; Q.indices.push({ id: `indice:${c.id}:${l.genre}`, lieu: l.id, cible: v.id, ciblePos: { x: v.x, z: v.z }, texte: `${G[v.genre]}, ${(Math.sqrt(dx * dx + dz * dz) / 1000).toFixed(1).replace('.', ',')} km ${dir(dx, dz)}.`, ...poser(c, l, 4, r) }); });
  // --- missions, à rebours
  const voisins = (): Canton[] => { const o = R.A.fondatrices(i, j); return ([[1, 0], [0, 1], [-1, 0], [0, -1]] as const).filter((_, k) => o[k]).map(([a, b]) => R.canton(i + a, j + b)); };
  const versSite = (site: Lieu, genres: GenreLieu[], qte: number, ailleurs: boolean): Source[] => {
    const o: Source[] = []; for (const g of genres) for (const l of c.lieux) if (l.genre === g && l !== site) { const p = chercherRoute(c, l, site); if (p) o.push({ lieu: l.id, canton: c.id, route: l.route, dist: p.dist, points: Array.from({ length: qte }, (_, k) => poser(c, l, 7 + k, r)) }); }
    if (ailleurs && o.length < 2) for (const v of voisins()) for (const g of genres) for (const l of v.lieux) if (l.genre === g && o.length < 3) { const e = v.routes.find((q) => q.rang === 'principale' && c.routes.some((w) => w.id === q.id)); if (e) o.push({ lieu: l.id, canton: v.id, route: l.route, dist: e.length + 1500, points: Array.from({ length: qte }, (_, k) => poser(v, l, 7 + k, r)) }); }
    return o;
  };
  const voies = (site: Lieu, src: Source, qte: number): Voie[] => { const l = c.lieux.find((e) => e.id === src.lieu), p = l ? chercherRoute(c, l, site)! : { routes: [src.route, ...c.routes.filter((q) => q.rang === 'principale').slice(0, 1).map((q) => q.id), site.route] }; const piste = p.routes.some((q) => q.startsWith('piste')); return [{ mode: 'gros véhicule', trajets: 1, routes: p.routes, rayonMin: piste ? 10 : 15, penteMax: piste ? 0.14 : 0.11 }, { mode: 'petit véhicule', trajets: qte, routes: p.routes, rayonMin: 10, penteMax: 0.14 }]; };
  for (const b of c.bacs) {
    const site = c.lieux.find((l) => l.id === b.a.lieu)!, src = versSite(site, ['poste'], 2, true); const second = versSite(site, ['garage', 'hangar'], 2, true).slice(0, 2), sources = [...src.slice(0, 2), ...second].slice(0, 3);
    // sans source certaine, le bac est livré en service : on n'annonce jamais une réparation impossible
    if (!src.length || sources.length < 2) { Q.bacs.push({ ...b, sousTension: true }); continue; }
    Q.bacs.push({ ...b, sousTension: false }); Q.missions.push({ id: `mission:${c.id}:bac`, genre: 'bac', titre: `Remettre le ${b.label.replace(/^Bac/, 'bac')} sous tension`, site: site.id, resultat: 'Le bac relie de nouveau les deux rives.', besoins: [{ item: 'demibatterie', n: 2, sources }], voies: voies(site, src[0]!, 2), recompense: { credits: 180, ouvre: b.id } });
  }
  const demande: [GenreLieu, ItemKey, GenreLieu[], string, string][] = [['phare', 'phare', ['garage', 'poste', 'epave'], 'Rallumer le phare', 'Le feu se voit de la côte entière.'], ['belvedere', 'plaid', ['motel', 'aire', 'cabane'], 'Équiper le belvédère', 'Les suivants trouveront de quoi s’asseoir au chaud.'], ['cabane', 'lampe', ['motel', 'poste', 'hangar'], 'Une lampe pour la cabane', 'La fenêtre de la cabane s’éclaire la nuit.'], ['motel', 'banquette', ['hangar', 'garage', 'epave'], 'Remeubler le motel', 'Une chambre de plus ouvre au motel.'], ['port', 'phare', ['garage', 'phare', 'epave'], 'Un feu pour la jetée', 'Le port redevient visible la nuit.'], ['oasis', 'bouilloire', ['cabane', 'motel', 'aire'], 'Le thé du désert', 'Une bouilloire attend les suivants près du puits.'], ['garage', 'piece', ['epave', 'hangar'], 'Des pièces pour le garage', 'Le garage expose une nouvelle aile.']];
  for (const [g, item, ou, titre, resultat] of demande) { const site = c.lieux.find((l) => l.genre === g); if (!site || h(60 + g.length) > 0.65) continue; const src = versSite(site, ou, 1, true); if (src.length < 2) continue; Q.missions.push({ id: `mission:${c.id}:${g}`, genre: g === 'phare' || g === 'cabane' ? 'lampe' : 'livraison', titre, site: site.id, resultat, besoins: [{ item, n: 1, sources: src.slice(0, 3) }], voies: voies(site, src[0]!, 1), recompense: { credits: 40 + Math.floor(src[0]!.dist / 60), ouvre: null } }); }
  return Q;
}
