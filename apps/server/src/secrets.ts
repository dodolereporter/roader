/**
 * Secrets : une cachette de loin en loin, tirée de la graine et du joueur. Serveur seulement : le navigateur ne reçoit la chose qu'à quelques
 * pas, et rien n'en dit le nombre. Ce que l'un trouve ne manque à personne ; une cachette ne donne qu'une fois.
 */
import { itemDef, itemSize, TOUS_OBJETS, suiteButin, type ItemEnt, type ItemKey, type Vec3 } from '@roader/content';
import { RAPIER, yawQuat } from '@roader/physics';
import { hourAt, rainAt } from '@roader/protocol';
import { actif } from '@roader/world';
import { CATALOGUE } from '../../../packages/content/src/catalogue.ts';
import type { Canton } from '../../../packages/world/src/gen/canton.ts';
import type { MondeGen } from '../../../packages/world/src/gen/monde.ts';
import { hash2 } from '../../../packages/world/src/noise.ts';
import { gagner, possede } from './acquis.ts';
import { CACHES } from './acquis-monde.ts';
import { porteurDe, teintePorteur } from './acquis-lieux.ts';
import type { Partie, Session } from './partie.ts';

/** Objets à part entière, un par joueur ; ni échange, ni magasin, ni coffre ordinaire. Ceux qui ne sont pas encore modelés attendent. */
export const OBJETS_SECRETS: readonly string[] = ['volant_tracteur', 'carte_ecrite', 'nain_voyageur'];
export const estSecret = (def: string) => OBJETS_SECRETS.includes(def);
export interface Coin { x: number; z: number; yaw: number; /** d'où l'on y vient, à pied */ de: [number, number]; genre: 'hauteur' | 'bout' | 'derriere' }
type Quand = 'toujours' | 'nuit' | 'pluie';

/** Le seul indice : une chose ordinaire laissée là où le chemin commence, tournée vers la suite. */
const INDICES = ['lanterne', 'chaise', 'plaid', 'tasse'] as ItemKey[], VU = 14, OUBLI = 20, INDICE = 60, LOIN = 420, GRAINE = 'secrets-1';
/** Un canton en cache un s'il a le plus petit tirage de son voisinage : jamais deux côte à côte, une dizaine de kilomètres entre eux. */
export function cantonSecret(graine: number, i: number, j: number): boolean {
  const h = hash2(i, j, graine + 9173); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if ((a || b) && hash2(i + a, j + b, graine + 9173) <= h) return false; return true;
}
/** Endroits qui récompensent la curiosité : point haut près d'un lieu, bout d'une piste, arrière d'un lieu perdu. Tous joints à pied, par une pente qui se monte et au sec. */
export function coinsDe(m: MondeGen, c: Canton): Coin[] {
  const o: Coin[] = [], sec = (x: number, z: number) => { const e = m.eau(x, z); return !e || e.dist > 2.5; }, y = (x: number, z: number) => m.ground(x, z).y, libre = (x: number, z: number) => { const r = m.nearestRoad(x, z, 12); return !r || r.dist > r.road.half + 3; };
  const plat = (x: number, z: number) => { const h = y(x, z); return [[0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]].every(([a, b]) => Math.abs(y(x + a!, z + b!) - h) < 0.24); };
  /** Marche droit devant, tant que cela se monte et reste sec. */
  const aller = (x: number, z: number, dx: number, dz: number, d: number) => { let h = y(x, z); for (let s = 1.5; s <= d; s += 1.5) { const n = y(x + dx * s, z + dz * s); if (Math.abs(n - h) > 0.85 || !sec(x + dx * s, z + dz * s)) return false; h = n; } return true; };
  const pousser = (x: number, z: number, de: [number, number], genre: Coin['genre']) => { if (sec(x, z) && libre(x, z) && plat(x, z)) { o.push({ x, z, yaw: Math.atan2(de[0] - x, de[1] - z), de, genre }); return true; } return false; };
  for (const l of c.lieux) {
    if (['belvedere', 'col', 'cabane', 'phare', 'poste', 'hangar', 'aire'].includes(l.genre)) { // monter au plus haut, pas à pas
      let x = l.x + l.lx * l.r, z = l.z + l.lz * l.r; const de: [number, number] = [x, z]; for (let k = 0; k < 45; k++) { const h = y(x, z); let mieux = h + 0.12, nx = x, nz = z; for (let a = 0; a < 12; a++) { const u = x + Math.sin(a * Math.PI / 6) * 3, v = z + Math.cos(a * Math.PI / 6) * 3, n = y(u, v); if (n > mieux && n - h < 1.6 && sec(u, v)) { mieux = n; nx = u; nz = v; } } if (nx === x && nz === z) break; x = nx; z = nz; }
      if (y(x, z) - y(de[0], de[1]) > 6) pousser(x, z, de, 'hauteur');
    }
    if (['epave', 'cabane', 'hangar', 'port', 'plage', 'oasis', 'phare', 'poste', 'quai', 'embarcadere'].includes(l.genre)) for (const [s, t] of [[1, 0.6], [1, -0.6], [0.4, 1], [0.4, -1]] as const) { const n = Math.hypot(s, t), dx = (l.lx * s + l.dx * t) / n, dz = (l.lz * s + l.dz * t) / n, x = l.x + dx * (l.r + 9), z = l.z + dz * (l.r + 9); if (aller(l.x + dx * l.r, l.z + dz * l.r, dx, dz, 9) && pousser(x, z, [l.x + dx * l.r, l.z + dz * l.r], 'derriere')) break; }
  }
  for (const r of c.routes) if (r.rang === 'piste' || r.rang === 'chemin') for (const k of [0, r.samples.length - 1]) {
    const q = r.samples[k]!, s = k ? 1 : -1, dx = q.tx * s, dz = q.tz * s; if (m.cantonEn(q.x, q.z) !== c || c.lieux.some((l) => Math.hypot(l.x - q.x, l.z - q.z) < l.r + 25) || Math.hypot(c.pole.x - q.x, c.pole.z - q.z) < 160) continue; for (const d of [26, 18, 12]) if (aller(q.x + dx * 5, q.z + dz * 5, dx, dz, d - 5) && pousser(q.x + dx * d, q.z + dz * d, [q.x + dx * 5, q.z + dz * 5], 'bout')) break;
  }
  return o.filter((e) => m.cantonEn(e.x, e.z) === c);
}
/** Ce que cette cachette garde pour ce joueur : une chose qu'il n'a pas, toujours la même tant qu'il ne l'a pas trouvée ailleurs. */
export function choseDe(canton: string, joueur: string, reste: readonly string[]): string | null { let m: string | null = null, n = -1; for (const k of reste) { const v = suiteButin(`${GRAINE}|${canton}|${joueur}|${k}`)(); if (v > n) { n = v; m = k; } } return m; }
export function quandDe(canton: string, joueur: string): Quand { const u = suiteButin(`${GRAINE}|quand|${canton}|${joueur}`)(); return u < 0.16 ? 'nuit' : u < 0.26 ? 'pluie' : 'toujours'; }
export const cestLheure = (q: Quand, t: number) => q === 'toujours' || (q === 'nuit' ? hourAt(t) > 21 || hourAt(t) < 5 : rainAt(t) > 0.3);

interface Montre { /** connexion qui l'a reçu : une autre doit le recevoir à son tour */ lien: unknown; i: ItemEnt; cle: string; canton: string }
export class Secrets {
  private la = new Map<string, Montre>(); private lieux = new Map<string, Coin[]>(); private indices = new Map<string, Montre>();
  constructor(private p: Partie) {}
  private reste(s: Session) { const f = s.f, eu = f.secrets?.o ?? []; return [...CACHES.filter((q) => porteurDe(q.famille) in CATALOGUE && !possede(this.p, f, q.cle)).map((q) => q.cle as string), ...OBJETS_SECRETS.filter((d) => d in CATALOGUE && !eu.includes(d)).map((d) => 'objet:' + d)]; }
  /** Une fois par seconde. Le canton d'un joueur est déjà bâti ; ses coins se cherchent une fois. */
  veiller() {
    const p = this.p; if (!actif || !p.etat.acquisOuverts) return; const m = actif.gen as MondeGen, t = Date.now();
    for (const s of p.sessions.values()) {
      this.indiquer(m, s);
      if (!s.liaison) { this.la.delete(s.f.id); continue; } const w = p.posMonde(s), q = this.la.get(s.f.id); if (q && q.lien !== s.liaison) { this.la.delete(s.f.id); continue; } if (q) { const l = q.i.loc; if (l.at === 'monde' && Math.hypot(l.p[0] - w[0], l.p[2] - w[2]) < OUBLI) continue; this.cacher(s); continue; }
      const c = this.coin(m, s, w); if (!c || Math.hypot(c.x - w[0], c.z - w[2]) > VU || s.siege || !cestLheure(quandDe(c.canton, s.f.id), t)) continue; const cle = choseDe(c.canton, s.f.id, this.reste(s)); if (!cle) continue;
      const i = this.poser(c, cle); if (i) { this.la.set(s.f.id, { lien: s.liaison, i, cle, canton: c.canton }); p.dire(s.f.id, 'item', i); }
    }
  }
  private indiquer(m: MondeGen, s: Session) {
    const p = this.p, w = p.posMonde(s), d = this.indices.get(s.f.id); if (!s.liaison || d && d.lien !== s.liaison) { this.indices.delete(s.f.id); return; } const c = this.coin(m, s, w), pres = !!c && Math.hypot(c.de[0] - w[0], c.de[1] - w[2]) < (d ? INDICE + 15 : INDICE) && !!this.reste(s).length;
    if (d) { if (!pres || d.canton !== c!.canton) { this.indices.delete(s.f.id); p.dire(s.f.id, 'itemdel', d.i.id); } return; } if (!pres) return; const l = INDICES.filter((k) => TOUS_OBJETS.includes(k)), def = l[Math.floor(suiteButin(`${GRAINE}|indice|${c!.canton}`)() * l.length)]; if (!def) return;
    const i = this.poser({ ...c!, x: c!.de[0], z: c!.de[1], yaw: c!.yaw + Math.PI }, 'objet:' + def); if (i) { this.indices.set(s.f.id, { lien: s.liaison, i, cle: '', canton: c!.canton }); p.dire(s.f.id, 'item', i); }
  }
  private coin(m: MondeGen, s: Session, w: Vec3): Coin & { canton: string } | null {
    const X = w[0] + actif!.ox, Z = w[2] + actif!.oz, [i, j] = m.coordsCanton(X, Z), id = `${i},${j}`; if (!cantonSecret(m.graine, i, j) || s.f.secrets?.c.includes(id)) return null;
    let l = this.lieux.get(id); if (!l) { const c = m.canton(i, j); if (!c.lieux.some((e) => Math.hypot(e.x - X, e.z - Z) < LOIN) && !m.nearestRoad(X, Z, 64)) return null; this.lieux.set(id, l = coinsDe(m, c)); if (this.lieux.size > 60) this.lieux.delete(this.lieux.keys().next().value!); }
    const c = l[Math.floor(suiteButin(`${GRAINE}|ou|${id}|${s.f.id}`)() * l.length)]; return c ? { ...c, x: c.x - actif!.ox, z: c.z - actif!.oz, de: [c.de[0] - actif!.ox, c.de[1] - actif!.oz], canton: id } : null;
  }
  /** La place se vérifie dans la simulation : un buisson, un rocher ou un véhicule a pu la prendre ; on se décale un peu. */
  private poser(c: Coin, cle: string): ItemEnt | null {
    const h = suiteButin('pose|' + cle), objet = cle.startsWith('objet:'), def = (objet ? cle.slice(6) : porteurDe(cle.split(':')[0] as never)) as ItemKey, state = { on: false, open: false, feet: true }, T = itemSize({ def, state }), g = actif!.surfaceY(c.x, c.z);
    for (let k = 0; k < 9; k++) { const x = c.x + (k ? Math.sin(k * 0.785) * 1.3 : 0), z = c.z + (k ? Math.cos(k * 0.785) * 1.3 : 0), y = this.p.sol([x, g, z], 1.5, 2); if (y === null || Math.abs(y - g) > 1 || this.p.sim.touche([x, y + T[1] / 2 + 0.08, z], yawQuat(c.yaw), new RAPIER.Cuboid(T[0] / 2, Math.max(0.02, T[1] / 2 - 0.05), T[2] / 2))) continue;
      return { id: 'b_' + Math.random().toString(36).slice(2, 12) + Date.now().toString(36), type: 'item', rev: 1, def, owner: null, loc: { at: 'monde', p: [x, y, z], yaw: c.yaw }, state, color: objet ? itemDef(def).color : teintePorteur(cle, h()), tag: { origin: '', km: 0, restored: 0, signed: [] }, ...(objet ? {} : { acquis: cle }) }; } return null;
  }
  private cacher(s: Session) { const q = this.la.get(s.f.id); if (q) { this.la.delete(s.f.id); this.p.dire(s.f.id, 'itemdel', q.i.id); } }
  /** Prise d'une chose que seul ce joueur voit. Faux si ce n'est pas un secret. */
  prendre(s: Session, id: string, refuser: (m: string) => never, recevoir: (i: ItemEnt) => string): string | false {
    if (this.indices.get(s.f.id)?.i.id === id) return refuser('On dirait que quelqu’un l’a laissé là exprès'); const q = this.la.get(s.f.id); if (!q || q.i.id !== id) return false; const p = this.p, f = s.f, w = p.posMonde(s), l = q.i.loc as { p: Vec3 }; if (s.siege || Math.hypot(l.p[0] - w[0], l.p[2] - w[2]) > 3.3 || Math.abs(l.p[1] - w[1]) > 3) refuser('Trop loin');
    const objet = q.cle.startsWith('objet:'); if (!objet && !gagner(p, s, q.cle)) { this.cacher(s); return refuser('Il n’y a plus rien'); }
    const S = f.secrets ??= { c: [], o: [] }; S.c.push(q.canton); this.cacher(s); p.etat.sale('joueurs', f.id); if (!objet) return ''; const def = q.cle.slice(6) as ItemKey; S.o.push(def);
    return `${itemDef(def).label}${recevoir(p.etat.creerObjet(def, f.id, { at: 'consigne', player: f.id }, itemDef(def).color, 'Trouvé en chemin', {}))}`;
  }
}
