/**
 * Travaux : ce qui fait vivre le voyage. Livrer, remorquer, réparer, photographier, rouler en convoi. Tout vient de la graine et de l'heure :
 * serveur et client tirent les mêmes annonces du même lieu, rien n'est posé à la main, personne n'attend au bout. Le serveur seul juge et paie.
 */
import type { MondeGen } from './gen/monde.ts';
import { A_TABLEAU } from './habillage.monde.ts';
import { aTableau } from './place-livraison.ts';
import { ANNONCES, primeQuete, type OffreQuete, periodeTravaux, primeDe, rondPrime, type CleModele, type GenreTravail, type ItemKey, type LieuTravail, type ModuleKind, type Offre, type Vec3 } from '@roader/content';
import { actif } from './actif.ts';
import type { Canton, GenreLieu, Lieu } from './gen/canton.ts';
import { accesTrajet, planTrajet, raccorder, tronconTrajet, type Pt } from './gen/trajet.ts';

/** Rayon où une charge compte comme arrivée. */
export const arrivee = (l: LieuTravail) => l.r + 25;

/** Tirage stable : même clé, même suite, des deux côtés. */
export function tirage(cle: string): () => number { let h = 2166136261; for (let i = 0; i < cle.length; i++) h = Math.imul(h ^ cle.charCodeAt(i), 16777619); return () => { h = h + 0x6d2b79f5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------------------------------------------------------------- annonces
const FRAGILES: [ItemKey, string, number, number][] = [['colis', 'porcelaine', 2, 11], ['colis', 'verres de lampe', 2, 8], ['colis', 'miel en pots', 3, 14], ['caisse_bois', 'œufs', 3, 16], ['colis', 'livres reliés', 2, 15], ['caisse_bois', 'bouteilles consignées', 3, 19], ['colis', 'appareils de mesure', 2, 9]];
const LOURDES: [ItemKey, string, number, number][] = [['fut_metal', 'huile de chauffe', 3, 150], ['sac_farine', 'farine', 6, 50], ['caisse_bois', 'boulons et ferrures', 5, 70], ['tonneau', 'goudron', 4, 95], ['caisse_bois', 'pavés', 5, 85], ['sac_farine', 'ciment', 7, 50], ['fut_metal', 'eau claire', 2, 180]];
const REMORQUES: { kind: ModuleKind; modele?: CleModele; nom: string }[] = [{ kind: 'plateau', modele: 'bateau', nom: 'Bateau oublié' }, { kind: 'plateau', modele: 'citerne', nom: 'Citerne en panne' }, { kind: 'plateau', nom: 'Plateau abandonné' }, { kind: 'caravane', nom: 'Caravane abandonnée' }, { kind: 'plateau', modele: 'porte_voiture', nom: 'Porte-voiture délaissé' }, { kind: 'plateau', modele: 'scene', nom: 'Scène de bal' }];
const CIBLES: Record<GenreTravail, readonly GenreLieu[]> = { fragile: ['garage', 'aire', 'motel', 'quai', 'embarcadere', 'cabane', 'port', 'phare', 'oasis', 'col', 'belvedere'], lourde: ['garage', 'aire', 'motel', 'quai', 'hangar', 'port', 'poste'], remorque: ['epave', 'hangar', 'cabane', 'col', 'aire', 'plage'], reparer: ['poste', 'phare'], photo: ['belvedere', 'col', 'phare', 'epave', 'oasis', 'plage', 'port'], convoi: ['garage', 'motel', 'port', 'quai'] };
const NOMS: Partial<Record<GenreLieu, string>> = { poste: 'pylône', phare: 'phare' };
const local = (l: Lieu): LieuTravail => ({ id: l.id, genre: l.genre, label: l.label, p: [l.x - actif!.ox, l.y, l.z - actif!.oz], r: l.r });
/** Canton d'un lieu : c'est lui qui se lasse de payer. */
export const cantonDe = (l: Pick<LieuTravail, 'p'>) => actif ? actif.gen.coordsCanton(l.p[0] + actif.ox, l.p[2] + actif.oz).join(',') : 'rives';
/** Lieu nommé du continent, retrouvé par l'endroit où l'on est. */
export function lieuTravail(id: string, p: ArrayLike<number>, marge = 60): LieuTravail | null {
  if (!actif) return null; const x = p[0]! + actif.ox, z = p[2]! + actif.oz, R = 160; for (const l of actif.gen.lieuxDans(x - R, z - R, x + R, z + R)) if (l.id === id && Math.hypot(l.x - x, l.z - z) < l.r + marge) return local(l); return null;
}
/** Lieu dont un point fait partie, au plus près. */
export function lieuAutour(p: ArrayLike<number>, marge = 60, garde: (g: GenreLieu) => boolean = () => true): LieuTravail | null {
  if (!actif) return null; const x = p[0]! + actif.ox, z = p[2]! + actif.oz, R = Math.max(160, marge + 60); let b: Lieu | null = null, bd = marge; for (const l of actif.gen.lieuxDans(x - R, z - R, x + R, z + R)) { const d = Math.hypot(l.x - x, l.z - z) - l.r; if (d < bd && garde(l.genre)) { bd = d; b = l; } } return b && local(b);
}
/** Lieu dont on lit les annonces ici. Le tableau d'un village donne celles du lieu habité le plus proche : `loin`, la charge s'y prend. */
export function lieuTableau(p: ArrayLike<number>): { l: LieuTravail; loin: boolean } | null {
  if (!actif) return null; const a = lieuAutour(p, 60, aTableauDOffice); if (a) return { l: a, loin: false }; const x = p[0]! + actif.ox, z = p[2]! + actif.oz, P = actif.gen.cantonEn(x, z).pole, v = (P.rang === 'bourg' || P.rang === 'hameau') && Math.hypot(P.x - x, P.z - z) < 80 ? lieuAutour(p, 3000, aTableauDOffice) : null; if (v) return { l: v, loin: true };
  const s = lieuAutour(p, 60); return s && { l: s, loin: false };
}
const aTableauDOffice = (g: GenreLieu) => A_TABLEAU.has(g);
/** Lieu qui parle à la radio : d'abord ceux qui ont un tableau. */ export const lieuRadio = (p: ArrayLike<number>, marge: number) => lieuAutour(p, marge, aTableauDOffice) ?? lieuAutour(p, marge);
/** Mètres par minute d'une personne qui conduit un convoi : le moteur physique roule ces routes à 60 km/h de moyenne (tests/trajets.test.ts), une personne regarde, hésite, se trompe. */
export const ALLURE_CONVOI = 1000 * 0.78;
/** Tracé réel d'un lieu à l'autre, en coordonnées du monde. `null` : aucune route n'y mène. */
export function traceTrajet(a: Vec3, b: Vec3): Pt[] | null {
  const { gen, ox, oz } = actif!, A = accesTrajet(gen, a[0] + ox, a[2] + oz), Z = accesTrajet(gen, b[0] + ox, b[2] + oz); if (!A || !Z) return null; const p = planTrajet(gen, [A.i, A.j], [Z.i, Z.j], 'court', 4000); if (!p) return null; let l: Pt[] = [...A.points];
  for (let k = 0; k < p.etapes.length - 1; k++) { const t = tronconTrajet(gen, p, k); if (t) l = raccorder(l, t.points); } return raccorder(l, [...Z.points].reverse());
}
/** Route de l'un à l'autre : longueur du vrai tracé et durée d'un convoi. */
export function chemin(a: Vec3, b: Vec3): { metres: number; minutes: number } | null {
  const l = traceTrajet(a, b); if (!l) return null; let m = 0; for (let k = 1; k < l.length; k++) m += Math.hypot(l[k]![0] - l[k - 1]![0], l[k]![1] - l[k - 1]![1]); m = Math.max(m, Math.hypot(a[0] - b[0], a[2] - b[2])); return { metres: Math.round(m), minutes: m / ALLURE_CONVOI };
}
/** Un but à bonne distance : on tire un canton, puis un lieu qui convient, sans jamais en construire plus de sept. */
function but(de: Lieu, genres: readonly GenreLieu[], pres: number, loin: number, u: () => number): Lieu | null {
  const g = actif!.gen, [i, j] = g.coordsCanton(de.x, de.z), vus = new Set<string>();
  for (let k = 0; k < 7; k++) {
    const a = u() * Math.PI * 2, d = pres + u() * (loin - pres), ci = i + Math.round(Math.sin(a) * d), cj = j + Math.round(Math.cos(a) * d), cle = ci + ',' + cj; if (vus.has(cle)) continue; vus.add(cle);
    let c: Canton; try { c = g.canton(ci, cj); } catch { continue; } const l = c.lieux.filter((e) => genres.includes(e.genre) && e.id !== de.id && Math.hypot(e.x - de.x, e.z - de.z) > 600); if (l.length) return l[Math.floor(u() * l.length)]!;
  }
  return null;
}
const km = (m: number) => `${(m / 1000).toFixed(m < 9950 ? 1 : 0).replace('.', ',')} km`;
function composer(id: string, genre: GenreTravail, de: Lieu, pres: number, loin: number, u: () => number, plus = 1): Offre | null {
  const l = but(de, CIBLES[genre], pres, loin, u); if (!l) return null; const ici = local(de), la = local(l), c = chemin(ici.p, la.p); if (!c || c.metres > 40_000) return null; const mat = genre === 'reparer' ? 3 + Math.floor(u() * 4) : 0, prime = rondPrime(primeDe(genre, c.minutes, mat) * plus), o: Offre = { id, genre, de: ici, vers: la, ...c, prime, titre: '', texte: '' };
  switch (genre) {
    case 'fragile': case 'lourde': { const L = genre === 'fragile' ? FRAGILES : LOURDES, [def, nom, n, kg] = L[Math.floor(u() * L.length)]!; o.fret = { def, nom, n, kg }; o.titre = `Livrer : ${nom}`; o.texte = genre === 'fragile' ? `Pour ${la.label}. ${n} colis fragiles, chaque choc se paie.` : `Pour ${la.label}. ${n} × ${kg} kg, prévoir une remorque solide.`; break; }
    case 'remorque': { const r = REMORQUES[Math.floor(u() * REMORQUES.length)]!; o.remorque = r; o.de = la; o.vers = ici; o.titre = `Ramener : ${r.nom.toLowerCase()}`; o.texte = `À prendre : ${la.label}. À atteler, puis à ramener ici.`; break; }
    case 'reparer': o.mat = mat; o.titre = `Réparer le ${NOMS[l.genre] ?? 'réseau'}`; o.texte = `${la.label} : plus de courant. Emporter ${mat} matériaux et une clé.`; break;
    case 'photo': o.titre = 'Photo demandée'; o.texte = `${la.label}, pris sur place.`; break;
    case 'convoi': o.titre = 'Convoi'; o.texte = `Jusqu’à : ${la.label}. Mieux payé avec un second véhicule.`; break;
  }
  o.texte += ` ${km(c.metres)}.`; return o;
}
const memo = new Map<string, Offre | null>();
/** Annonce déjà rédigée ; `undefined` : jamais demandée. */ export const connue = (id: string) => memo.get(id);
export const retenir = (id: string, o: Offre | null) => { if (memo.size > 400) memo.delete(memo.keys().next().value!); memo.set(id, o); };
const garder = (id: string, f: () => Offre | null) => { let o = memo.get(id); if (o === undefined) retenir(id, o = f()); return o; };
const lieuGen = (id: string, p: ArrayLike<number>): Lieu | null => { const { gen, ox, oz } = actif!, x = p[0]! + ox, z = p[2]! + oz; return gen.lieuxDans(x - 400, z - 400, x + 400, z + 400).find((l) => l.id === id) ?? null; };
/** Annonce `k` du tableau d'un lieu. La première est toujours à la portée d'une personne à pied sans le sou : un colis, tout près. */
export function annonce(l: LieuTravail, periode: number, k: number): Offre | null {
  const id = `${periode}|${k}|${l.id}`; if (!actif) return null; return garder(id, () => {
    const de = lieuGen(l.id, l.p); if (!de) return null; const u = tirage(actif!.gen.graine + id), w = u(), un = (g: GenreTravail, a: number, b: number) => composer(id, g, de, a, b, u);
    switch (k) { case 0: { let o: Offre | null = null; for (let n = 0; n < 3 && !(o && o.metres < 3000); n++) { const q = un('fragile', 0, 1.2); if (q && (!o || q.metres < o.metres)) o = q; } return o ?? un('photo', 0, 2); } /* trois tirages au plus : le trajet le plus court par la route, pas à vol d'oiseau */ case 1: return (w < 0.5 ? un('reparer', 0, 2) : null) ?? un('photo', 0, 2); case 2: return un('lourde', 0.6, 2.4); case 3: return un('remorque', 0, 2); default: return w < 0.6 ? un('convoi', 1.5, 4) : un(w < 0.8 ? 'fragile' : 'lourde', 2.5, 4.5); }
  });
}
export const annonces = (l: LieuTravail, periode: number): Offre[] => Array.from({ length: ANNONCES }, (_, k) => annonce(l, periode, k)).filter((o) => o !== null);
/** Rayon des premiers villages autour du départ, en mètres. */ const PRES_DEPART = 8000;
const memoQ = new Map<string, OffreQuete | null>(), LOTS: [string, string][] = [['isolateurs', 'fusibles'], ['bobines de câble', 'contacteurs'], ['relais', 'porcelaines']];
export const queteConnue = (id: string) => memoQ.get(id);
export const retenirQuete = (id: string, o: OffreQuete | null) => { if (memoQ.size > 200) memoQ.delete(memoQ.keys().next().value!); memoQ.set(id, o); };
/** Papier à plusieurs : un tableau sur deux environ, à chaque période. */
export function queteDe(l: LieuTravail, periode: number): OffreQuete | null {
  const id = `${periode}|q|${l.id}`; if (!actif) return null; const vu = memoQ.get(id); if (vu !== undefined) return vu;
  const o = ((): OffreQuete | null => {
    const u = tirage(actif!.gen.graine + id); if (u() > 0.85 || !aTableau(actif!.gen as MondeGen, l.id, l.p[0] + actif!.ox, l.p[2] + actif!.oz)) return null; const de = lieuGen(l.id, l.p); if (!de) return null; const ici = local(de);
    // une première quête se fait en dix minutes : courte presque toujours autour du départ, une fois sur deux ailleurs
    const court = u() < (Math.hypot(l.p[0], l.p[2]) < PRES_DEPART ? 0.9 : 0.5); let la: LieuTravail | null = null, c: ReturnType<typeof chemin> = null; for (let n = 0; n < (court ? 6 : 1) && !la; n++) { const b = but(de, CIBLES.reparer, court ? 0 : 0.8, court ? 1.6 : 3, u); if (!b) continue; const q = local(b), k = chemin(ici.p, q.p); if (k && (court ? k.metres >= 4000 && k.metres <= 8000 : k.metres <= 25_000)) { la = q; c = k; } }
    if (!la || !c) return null;
    const lots = LOTS[Math.floor(u() * LOTS.length)]!; return { id, de: ici, vers: la, ...c, prime: primeQuete(c.minutes), titre: 'Rallumer la ligne', lots, kg: 22, texte: `${la.label}, ${km(c.metres)}. À plusieurs\u00a0: deux lots à livrer.` };
  })(); retenirQuete(id, o); return o;
}
/** Une carcasse sur trois garde une note sous son pare-soleil : une course plus lointaine, mieux payée. */
export function noteDe(spot: string, p: ArrayLike<number>, periode: number): Offre | null {
  if (!actif || /^tas:(?!voiture_bachee)/.test(spot)) return null; /* un moteur au sol ou une benne n'ont pas de pare-soleil */ const id = `${periode}|note|${spot}`; return garder(id, () => { const u = tirage(actif!.gen.graine + id); if (u() > 0.34) return null; const l = lieuAutour(p, 120), de = l && lieuGen(l.id, l.p); return de ? composer(id, u() < 0.5 ? 'remorque' : 'photo', de, 1, 3, u, 1.3) : null; });
}
/** Retrouve une annonce d'après son numéro, là où se tient le joueur. `null` : périmée, inventée ou lue de trop loin. */
export function offreDe(id: string, p: ArrayLike<number>, t: number): Offre | null {
  const m = /^(\d{1,9})\|([0-9]|note)\|(.{3,90})$/.exec(id), n = periodeTravaux(t); if (!m || !actif) return null; const per = Number(m[1]); if (per !== n && per !== n - 1) return null;
  if (m[2] === 'note') return noteDe(m[3]!, p, per); if (Number(m[2]) >= ANNONCES) return null; const v = lieuTravail(m[3]!, p) ? null : lieuTableau(p), l = v?.l.id === m[3] ? v!.l : lieuTravail(m[3]!, p); return l && annonce(l, per, Number(m[2]));
}
/** Vrai si l'œil cadre le lieu : assez loin pour le voir, tourné vers lui. `cap` : lacet dans le monde. */
export function cadre(l: LieuTravail, p: ArrayLike<number>, cap: number): string | null {
  const dx = l.p[0] - p[0]!, dz = l.p[2] - p[2]!, d = Math.hypot(dx, dz); if (d > l.r + 170) return 'Trop loin'; if (d < 9) return null; /* au cœur du lieu, tout est dans le cadre */ return Math.cos(Math.atan2(dx, dz) - cap) > 0.72 ? null : 'Tournez-vous vers le lieu';
}
