/**
 * Petits intérieurs ouverts que le bâti laisse presque nus : accueil et chambres de motel, bureau de garage, abri d'embarcadère, buvette,
 * hangar. Les murs, les gros meubles et les lampes viennent de batiments/ ; ici, ce que les gens y ont apporté, selon la région.
 * Chaque meuble posé au sol est refusé s'il coupe la pièce : on va toujours d'une porte à l'autre et jusqu'au comptoir.
 * Mêmes règles que gen/ : ni sinus ni puissance de Math.
 */
import { familleDe } from './batiments/maison.ts';
import { fiche } from './batiments/outils.ts';
import type { Corps, Plan } from './batiments/types.ts';
import { batirAire, type AbriCle, type PlanAire, type PlanCle, type PoseAire } from './gen/aires.ts';
import type { Biome } from './gen/biomes.ts';
import { PI, sinCos } from './gen/maths.ts';
import { Atelier, croise, ecart, emprise, enMonde, FICHES_DECOR, type Geste, type HabillageLieu, type Lieu3, type Rect } from './habillage.ts';
import { boitesDe, type LieuButin } from '@roader/content';
import { serrureDe, type PlaceButin } from './butin.ts';
import { hash2, rng } from './noise.ts';

export type UsageRecoin = 'accueil' | 'chambre' | 'bureau' | 'attente' | 'buvette' | 'grange';
interface Trou { a: number; b: number; bas: number; haut: number }
/** Repère local : z du fond (-d/2) vers l'entrée (+d/2), x vers la gauche quand on entre. */
export interface Recoin {
  usage: UsageRecoin; x: number; y: number; z: number; yaw: number; w: number; d: number; h: number; caractere: 0 | 1 | 2 | 3; graine: number; biome: Biome; neige: number;
  /** portes : centre et demi-largeur, sur le bord ; `fond` : dans un mur parallèle à la façade */ portes: { x: number; z: number; l: number; fond: boolean }[];
  /** percements par mur : fond, rue, droite, gauche */ trous: Trou[][];
  /** ce que le bâti occupe déjà, au sol puis en hauteur */ pleins: Rect[]; pendus: { x: number; z: number; r: number; bas: number; haut: number }[];
}
type Mur = 0 | 1 | 2 | 3; const FOND = 0, RUE = 1, DROITE = 2, GAUCHE = 3, YAW = [0, PI, -PI / 2, PI / 2] as const;
const CARACTERE: Record<string, 0 | 1 | 2 | 3> = { plaine: 0, lac: 1, littoral: 1, montagne: 2, nord: 2, desert: 3, mediterranee: 3 };

function usageDe(p: Plan, c: Corps): UsageRecoin | null {
  if (!c.visitable || c.salle) return null; const n = c.id.slice(c.id.lastIndexOf(':') + 1);
  if (n === 'buvette') return 'buvette'; if (p.genre === 'motel') return n === 'accueil' ? 'accueil' : 'chambre'; if (p.genre === 'garage') return n === 'bureau' ? 'bureau' : null; if (p.genre === 'embarcadere') return n === 'a' ? 'attente' : null;
  return p.genre === 'ferme' && n === 'h' ? 'grange' : null;
}
const entre = (o: { v: number; modele: string; genre: string }) => o.v < 0.3 && (o.genre === 'vide' || o.modele === 'porte_ouverte');

/** Emprises des corps que ce fichier meuble : l'habillage des façades n'a rien à y accrocher par le dedans. */
export const corpsMeubles = (plans: readonly Plan[]): Rect[] => plans.flatMap((p) => p.corps.filter((c) => usageDe(p, c)).map((c) => { const [a, b] = sinCos(c.yaw); return { x: c.x, z: c.z, fx: a, fz: b, hx: c.w / 2, hz: c.d / 2 }; }));
/** Petits intérieurs d'un plan. Une barre de motel en donne un par porte ouverte. */
export function recoinsDe(p: Plan, biome: Biome, neige: number): Recoin[] {
  const out: Recoin[] = [];
  for (const c of p.corps) {
    const usage0 = usageDe(p, c); if (!usage0) continue; const W = c.w / 2 - c.ep, D = c.d / 2 - c.ep, [sn, cs] = sinCos(c.yaw), F = c.facades.map((f) => f.ouvertures.filter((o) => o.v < c.niveaux[0]! - 0.3));
    const face = F[0]!.some(entre) ? 0 : F[2]!.some(entre) ? 2 : -1; if (face < 0) continue;
    const zones: { x0: number; x1: number; z0: number; z1: number; usage: UsageRecoin }[] = [];
    if (usage0 !== 'chambre') zones.push({ x0: -W, x1: W, z0: -D, z1: D, usage: usage0 });
    else for (const o of F[0]!.filter(entre)) { let x0 = -W, x1 = W, z1 = D;
      for (const q of c.cloisons) if (!q.niveau && q.x0 === q.x1 && q.z0 < 0) { if (q.x0 < o.u) x0 = Math.max(x0, q.x0 + 0.06); else x1 = Math.min(x1, q.x0 - 0.06); }
      for (const q of c.cloisons) if (!q.niveau && q.z0 === q.z1 && q.x0 < x1 && q.x1 > x0) z1 = Math.min(z1, q.z0 - 0.06);
      const comptoir = p.objets.some((m) => { if (m.modele !== 'comptoir') return false; const dx = m.x - c.x, dz = m.z - c.z, u = dx * cs - dz * sn; return u > x0 && u < x1 && Math.abs(dx * sn + dz * cs) < D; }); zones.push({ x0, x1, z0: -D, z1, usage: comptoir ? 'accueil' : 'chambre' }); }
    for (const q of zones) {
      const mx = (q.x0 + q.x1) / 2, mz = (q.z0 + q.z1) / 2, w = q.x1 - q.x0, d = q.z1 - q.z0, k = face ? -1 : 1, x = c.x + mx * cs + mz * sn, z = c.z - mx * sn + mz * cs, graine = Math.floor(hash2(Math.floor(x * 8), Math.floor(z * 8), 4177) * 4294967296), h = c.niveaux[0]! - (c.niveaux.length > 1 ? 0.24 : 0.04);
      const f0 = CARACTERE[familleDe(biome)] ?? 0, t = graine % 100, caractere = (t < 78 ? f0 : t < 90 ? 0 : (f0 + 1 + (graine >>> 8) % 3) % 4) as 0 | 1 | 2 | 3, trous: Trou[][] = [[], [], [], []], portes: Recoin['portes'] = [];
      // façade i du corps, percement en `u` lu de dehors : mur du recoin et abscisse locale
      F.forEach((l, i) => { if (!(i === 0 ? q.z0 <= -D + 0.01 : i === 1 ? q.x1 >= W - 0.01 : i === 2 ? q.z1 >= D - 0.01 : q.x0 <= -W + 0.01)) return;
        for (const o of l) { const X = i === 0 ? o.u : i === 1 ? q.x1 : i === 2 ? -o.u : q.x0, Z = i === 0 ? q.z0 : i === 1 ? o.u : i === 2 ? q.z1 : -o.u, lx = -(X - mx) * k, lz = -(Z - mz) * k, large = i === 0 || i === 2, a = large ? lx : lz; if (Math.abs(a) > (large ? w : d) / 2 + 0.05) continue;
          const mur: Mur = large ? (lz > 0 ? RUE : FOND) : lx > 0 ? DROITE : GAUCHE; trous[mur]!.push({ a: a - o.w / 2, b: a + o.w / 2, bas: Math.max(0, o.v), haut: o.v + o.h }); if (entre(o)) portes.push({ x: lx, z: lz, l: o.w / 2, fond: large }); } });
      for (const e of c.cloisons) if (!e.niveau && e.z0 === e.z1 && Math.abs(e.z0 - 0.06 - q.z1) < 0.02) for (const o of e.portes) { const X = e.x0 + o.t; if (X < q.x0 || X > q.x1) continue; const lx = -(X - mx) * k, lz = -(q.z1 - mz) * k; trous[lz > 0 ? RUE : FOND]!.push({ a: lx - o.w / 2, b: lx + o.w / 2, bas: 0, haut: 2.1 }); portes.push({ x: lx, z: lz, l: o.w / 2, fond: true }); }
      const R = Math.sqrt(w * w + d * d) / 2 + 0.6, pleins: Rect[] = [], pendus: Recoin['pendus'] = [], tourne = (e: { x: number; z: number; yaw: number }, hx: number, hz: number): Rect => { const [a, b] = sinCos(e.yaw); return { x: e.x, z: e.z, fx: a, fz: b, hx, hz }; };
      for (const s of p.solides) if (s.y + s.hy > c.y + 0.12 && s.y - s.hy < c.y + 1.8 && Math.abs(s.x - x) < R + s.hx + s.hz && Math.abs(s.z - z) < R + s.hx + s.hz) pleins.push(tourne(s, s.hx, s.hz));
      for (const o of p.objets) { const b = fiche(o.modele)?.b; if (!b || Math.abs(o.x - x) > R || Math.abs(o.z - z) > R || o.y > c.y + h || o.y < c.y - 0.3) continue; const e = o.ech ?? [1, 1, 1]; pendus.push({ x: o.x, z: o.z, r: Math.max(b[3]! - b[0]!, b[5]! - b[2]!) * Math.max(e[0], e[2]) / 2, bas: o.y - c.y + b[1]! * e[1], haut: o.y - c.y + b[4]! * e[1] }); }
      for (const e of p.epaves) pleins.push(tourne(e, e.larg / 2 + 0.3, e.long / 2 + 0.3));
      out.push({ usage: q.usage, x, y: c.y, z, yaw: c.yaw + (face ? PI : 0), w, d, h, caractere, graine, portes, trous, pleins, pendus, biome, neige });
    }
  }
  return out;
}

const RECITS: Record<UsageRecoin, readonly [string, string, string, string]> = {
  accueil: ['Les clés pendent au tableau, la cafetière est tiède : on prend sa chambre, on signe le registre.', 'Des clés à gros flotteurs de liège, pour qu’elles remontent si on les perd.', 'Les raquettes sèchent près du poêle. Le registre note la neige, pas les noms.', 'Du thé, de l’ombre : on s’enregistre plus tard, quand il fera moins chaud.'],
  chambre: ['Quelqu’un a laissé sa valise, et la chambre faite.', 'Du sable dans la valise, un hublot en guise de miroir.', 'Une paire de skis contre le mur, un sac prêt pour l’aube.', 'La valise n’est pas défaite : on repart à la fraîche.'],
  bureau: ['Factures, café froid et radio allumée : le bureau d’un garage n’a jamais fermé.', 'On répare aussi les moteurs de barque ; il y a du sel sur les factures.', 'Le bureau prête une pelle et garde le poêle allumé.', 'Le thé est servi avant la clé de douze.'],
  attente: ['Le bac passe quand il passe. Quelqu’un a laissé de quoi lire.', 'Casiers et bouées : l’abri sert à tout le monde, surtout aux pêcheurs.', 'On attend le bac en tapant des pieds. Le bois est offert.', 'Un banc à l’ombre, une théière : le bac peut prendre son temps.'],
  buvette: ['Deux verres, une ardoise, le large en face.', 'La planche de surf ne quitte plus le mur.', 'Du chocolat chaud, même en juillet.', 'La glacière n’est jamais vide.'],
  grange: ['Le foin est rentré. La charrette attend un essieu depuis dix ans.', 'Une barque passe l’hiver entre deux bottes de foin.', 'Du bois pour deux hivers, et des outils rangés sous la poussière.', 'Les sacs gardent le frais au fond de la halle.'],
};
const TISSU = ['#7d2a24', '#35607c', '#39583f', '#c0702c'] as const, SOUVENIR: readonly (readonly string[])[] = [['moulin_plaine', 'gigognes', 'sabots_fleuris'], ['phare_souvenir', 'bateau_bouteille'], ['boule_neige', 'sonnaille'], ['theiere_dunes', 'rose_sables', 'cactus_ceramique']];
const CADRES = [['cadre_journal', 'cadre_bal'], ['cadre_lac', 'cadre_journal'], ['cadre_cols', 'cadre_lac'], ['cadre_cols', 'cadre_bal']] as const, INSIGNE: readonly (readonly string[])[] = [['barometre', 'fer_bonheur'], ['bouee_couronne', 'hublot_miroir', 'roue_barre'], ['raquettes_neige', 'cloche_vache'], ['miroir_soleil', 'cigale_faience', 'casseroles']];
/** Le fond d'un hangar : une grosse pièce, puis l'outillage du pays. */
const GRANDES = [['charrette', 'meule', 'moteur_sol'], ['barque_retournee', 'kayak', 'barque'], ['tas_bois', 'charrette', 'billot'], ['charrette', 'meule', 'futs_palette']] as const;
const OUTILLAGE = [['sac_farine', 'outils_jardin', 'ruches', 'caisse_bois'], ['casiers_pile', 'tonneau_bois', 'ancre', 'caisse_bois'], ['pelle_neige', 'chevre', 'tonneau_bois', 'outils_jardin'], ['sac_farine', 'tonneau_bois', 'jerrican', 'outils_jardin']] as const;
type Pose = NonNullable<Parameters<Atelier['pose']>[3]>; type Acte = [Geste, string, string?];
/** La marotte de qui tient l'endroit : une seule, pour que deux accueils de la même région ne se confondent pas. */
const MAROTTES: Partial<Record<UsageRecoin, readonly (readonly [string, Acte?])[]>> = {
  accueil: [['livres_place', ['lire', 'Emprunter un livre']], ['harmonium', ['essayer', 'Jouer un accord']], ['baby_foot', ['essayer', 'Faire une partie']], ['objets_trouves', ['fouiller', 'Fouiller les objets trouvés']], ['velo', ['essayer', 'Emprunter le vélo']], ['contrebasse', ['essayer', 'Pincer une corde']]],
  bureau: [['pneus_pile'], ['moteur_sol', ['fouiller', 'Regarder le moteur démonté']], ['casier_tri', ['fouiller', 'Fouiller les factures']], ['objets_trouves', ['fouiller', 'Fouiller les pièces oubliées']], ['velo', ['essayer', 'Emprunter le vélo']]],
  attente: [['contrebasse', ['essayer', 'Pincer une corde']], ['objets_trouves', ['fouiller', 'Fouiller les objets trouvés']], ['velo', ['essayer', 'Emprunter le vélo']], ['tableau_noir', ['lire', 'Lire les messages à la craie']], ['colis']],
};

/** Trouvailles : au plus une par pièce, et pas partout. Le détective n'a hiverné que là où il neige. */
const TROUVAILLES: readonly { froid?: true; usages: readonly UsageRecoin[]; objets: readonly (readonly [string, Acte?])[]; recit: string }[] = [
  { froid: true, usages: ['attente', 'bureau', 'accueil', 'chambre'], objets: [['etui_violon', ['essayer', 'Soulever l’étui : un violon, et une pipe froide']], ['casquette_deux_visieres']], recit: 'S. Holm hiverne ici. L’étui est rangé, la casquette sèche encore.' },
  { usages: ['accueil', 'chambre', 'bureau'], objets: [['machine_ecrire', ['lire', 'Lire la lettre commencée']]], recit: '« Si tu lis ceci, c’est que tu as pris la bonne route. » La suite n’a jamais été tapée.' },
  { usages: ['accueil', 'attente', 'grange'], objets: [['gramophone', ['essayer', 'Remonter le gramophone']]], recit: 'Un seul disque, usé au même refrain.' },
  { usages: ['attente', 'buvette', 'chambre'], objets: [['bateau_bouteille', ['lire', 'Lire le nom du bateau']]], recit: 'Le bateau dans la bouteille porte le nom de cette halte.' },
  { usages: ['attente', 'buvette', 'accueil', 'grange'], objets: [['accordeon', ['essayer', 'Essayer l’accordéon']]], recit: 'Il manque une touche. Personne ne s’en plaint.' },
  { usages: ['chambre', 'bureau', 'accueil'], objets: [['gigognes', ['essayer', 'Ouvrir les poupées']]], recit: 'La plus petite cache un ticket de bac, jamais composté.' },
];

/** Case de passage : 20 cm. `epaule` : ce qu'il faut de libre autour du marcheur, soit 90 cm de passage là où la pièce le permet. */
const CASE = 0.2, EPAULES = [0.42, 0.3] as const;
export function passages(P: Recoin, sup: readonly Rect[], epaule: number): { vus: number; relie: boolean } {
  const c = repere(P), W = P.w / 2, D = P.d / 2, nx = Math.max(2, Math.floor(P.w / CASE)), nz = Math.max(2, Math.floor(P.d / CASE)), libre = new Uint8Array(nx * nz), px = P.w / nx, pz = P.d / nz, B = [...P.pleins, ...sup];
  for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) { const [x, z] = enMonde(c, -W + (a + 0.5) * px, -D + (b + 0.5) * pz); if (!B.some((q) => ecart(q, x, z) < epaule)) libre[a * nz + b] = 1; }
  // devant une porte, le marcheur passe entre les jambages : la case libre la plus proche de l'axe fait foi
  const pres = (e: Recoin['portes'][number]) => { let m = -1, v = 0.95; for (let i = 0; i < libre.length; i++) if (libre[i]) { const x = -W + (Math.floor(i / nz) + 0.5) * px - e.x, z = -D + (i % nz + 0.5) * pz - e.z, q = x * x + z * z; if (q < v) { v = q; m = i; } } return m; };
  const s = P.portes.map(pres), s0 = s[0]; if (s0 === undefined || s0 < 0) return { vus: 0, relie: false }; const file = [s0]; libre[s0] = 2;
  for (let n = 0; n < file.length; n++) { const i = file[n]!, a = Math.floor(i / nz), b = i % nz; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const x = a + u, z = b + v; if (x < 0 || z < 0 || x >= nx || z >= nz) continue; const j = x * nz + z; if (libre[j] === 1) { libre[j] = 2; file.push(j); } } }
  return { vus: file.length, relie: s.every((i) => i >= 0 && libre[i] === 2) };
}
const repere = (P: Recoin) => { const [s, c] = sinCos(P.yaw); return { x: P.x, z: P.z, fx: -s, fz: -c, y: P.y }; };

/** Meuble un recoin. Le monde, l'affichage et les collisions obtiennent la même chose pour la même graine. */
export function garnirRecoin(id: string, P: Recoin): HabillageLieu {
  const c = repere(P), r = rng(P.graine), out: HabillageLieu = { id, objets: [], traces: [], scenes: [], manoeuvre: { disque: null, passages: [], balaye: [] } };
  const L: Lieu3 = { id, role: 'rue', x: P.x, z: P.z, y: P.y, r: 8, biome: P.biome, graine: P.graine, voies: [], murs: [], pleins: [], reserves: [], acces: [], bords: [], sol: () => P.y, eau: null }, k = new Atelier(L, c, r, 0, 'recoin:' + P.usage, false), W = P.w / 2, D = P.d / 2, K = P.caractere, LONG = [W, W, D, D] as const;
  const boite = (cle: string) => FICHES_DECOR[cle]?.b ?? [0, 0, 0, 0, 0, 0], haut = (cle: string) => boite(cle)[4]!, pris: Rect[] = [], sup: Rect[] = [], accroches: Trou[][] = [[], [], [], []];
  for (const e of P.portes) { const [x, z] = enMonde(c, e.fond ? e.x : e.x - (e.x > 0 ? 0.5 : -0.5), e.fond ? e.z - (e.z > 0 ? 0.5 : -0.5) : e.z); pris.push({ x, z, fx: e.fond ? c.fx : c.fz, fz: e.fond ? c.fz : -c.fx, hx: e.l + 0.05, hz: 0.6 }); }
  const epaule = EPAULES.find((e) => passages(P, [], e).relie) ?? 0; let vus = epaule ? passages(P, [], epaule).vus : 0;
  /** Pose au sol : dans la pièce, sans chevauchement, sans couper le passage. Rend faux et n'a rien posé sinon. */
  const met = (cle: string, x: number, z: number, o: Pose = {}) => {
    if (!epaule) return false; const n = k.objets.length, t = k.traces.length, non = () => { k.objets.length = n; k.traces.length = t; return false; }; k.pose(cle, x, z, o); const q = k.objets[n]; if (!q) return false; const e = emprise(q)!, dx = e.x - c.x, dz = e.z - c.z, u = dx * c.fz - dz * c.fx, v = dx * c.fx + dz * c.fz, a = Math.abs(e.fx * c.fz - e.fz * c.fx), b = Math.abs(e.fx * c.fx + e.fz * c.fz);
    if (Math.abs(u) + a * e.hz + b * e.hx > W + 0.01 || Math.abs(v) + b * e.hz + a * e.hx > D + 0.01 || haut(cle) * q.ech[1] > P.h - 0.05 || pris.some((p) => croise(e, p, 0.02)) || P.pleins.some((p) => croise(e, p, -0.03))) return non();
    const m = passages(P, [...sup, e], epaule), perdu = (e.hx + epaule) * (e.hz + epaule) * 4 / (CASE * CASE); if (!m.relie || m.vus < vus - perdu - 12) return non();
    vus = m.vus; sup.push(e); pris.push(e); return true; };
  const sur = (cle: string, x: number, z: number, y: number, o: Pose = {}) => k.pose(cle, x, z, { y, ombre: false, libre: true, ...o });
  /** Adosse un meuble à un mur, à la première place libre en partant de `t0` (−1 à 1) ; rend son centre. */
  const adosse = (cle: string, murs: readonly Mur[], t0: number, o: Pose = {}): { x: number; z: number; mur: Mur; yaw: number } | null => { const s = o.s ?? 1, b = boite(cle), l = (b[3]! - b[0]!) * s / 2, p = -b[2]! * s + 0.03, H = haut(cle) * s;
    for (const m of murs) for (let i = 0; i < 26; i++) { const t = t0 * LONG[m]! + (i & 1 ? 1 : -1) * Math.ceil(i / 2) * 0.3; if (Math.abs(t) + l > LONG[m]! || P.trous[m]!.concat(accroches[m]!).some((q) => t + l > q.a && t - l < q.b && H > q.bas + 0.05)) continue;
      const [x, z] = m === FOND ? [t, -D + p] : m === RUE ? [t, D - p] : m === DROITE ? [W - p, t] : [-W + p, t]; if (met(cle, x, z, { ...o, yaw: YAW[m] + (o.yaw ?? 0) })) { accroches[m]!.push({ a: t - l, b: t + l, bas: 0, haut: H }); return { x, z, mur: m, yaw: YAW[m] }; } } return null; };
  /** Accroche au mur, hors des percements, des meubles hauts et de ce que le bâti y a mis. */
  const orne = (cle: string, murs: readonly Mur[], t0: number, y: number, o: Pose = {}) => { const s = o.s ?? 1, b = boite(cle), l = (b[3]! - b[0]!) * s / 2, y0 = y + b[1]! * s, y1 = y + b[4]! * s; if (!FICHES_DECOR[cle] || y1 > P.h - 0.1) return false;
    for (const m of murs) for (let i = 0; i < 26; i++) { const t = t0 * LONG[m]! + (i & 1 ? 1 : -1) * Math.ceil(i / 2) * 0.3; if (Math.abs(t) + l > LONG[m]! - 0.05 || P.trous[m]!.concat(accroches[m]!).some((q) => t + l > q.a - 0.08 && t - l < q.b + 0.08 && y1 > q.bas - 0.06 && y0 < q.haut + 0.06)) continue;
      const [x, z] = m === FOND ? [t, -D] : m === RUE ? [t, D] : m === DROITE ? [W, t] : [-W, t], [wx, wz] = enMonde(c, x, z); if (P.pendus.some((q) => (q.x - wx) * (q.x - wx) + (q.z - wz) * (q.z - wz) < (q.r + l) * (q.r + l) && y1 > q.bas && y0 < q.haut)) continue;
      accroches[m]!.push({ a: t - l, b: t + l, bas: y0, haut: y1 }); k.pose(cle, x, z, { ombre: false, libre: true, usure: 0.2, ...o, yaw: YAW[m], y }); return true; } return false; };
  /** Où quelqu'un a laissé quelque chose à prendre ou à ouvrir : en dernier, adossé, sans jamais couper le passage. */
  const placesDedans = (): PlaceButin[] => {
    const h = rng((P.graine ^ 0x3c6ef35f) >>> 0), o: PlaceButin[] = [], lieu: LieuButin = P.usage === 'grange' ? 'hangar' : P.usage === 'bureau' ? 'garage' : P.usage === 'attente' ? 'quai' : P.usage === 'buvette' ? 'plage' : 'motel', boites = boitesDe(lieu); if (!epaule) return o;
    const place = (genre: PlaceButin['genre'], dim: [number, number, number], devant: number) => { for (let t = 0; t < 30; t++) { const m = Math.floor(h() * 4) as Mur, l = LONG[m]! - dim[0] / 2 - 0.05, u = (h() * 2 - 1) * l; if (l <= 0) continue; const bas = genre === 'mur' ? 0.4 : 0, haut = genre === 'mur' ? 2.3 : dim[1]; if (P.trous[m]!.concat(accroches[m]!).some((q) => u + dim[0] / 2 > q.a - 0.05 && u - dim[0] / 2 < q.b + 0.05 && haut > q.bas && bas < q.haut)) continue;
      const [lx, lz, nx, nz] = m === FOND ? [u, -D + 0.04, 0, 1] : m === RUE ? [u, D - 0.04, 0, -1] : m === DROITE ? [W - 0.04, u, -1, 0] : [-W + 0.04, u, 1, 0], [x, z] = enMonde(c, lx, lz), [vx, vz] = enMonde(c, lx + nx, lz + nz), fx = vx - x, fz = vz - z; if (P.pendus.some((q) => (q.x - x) * (q.x - x) + (q.z - z) * (q.z - z) < (q.r + dim[0] / 2) * (q.r + dim[0] / 2) && haut > q.bas && bas < q.haut)) continue;
      if (genre !== 'mur') { const e: Rect = { x: x + fx * (dim[2] + devant) / 2, z: z + fz * (dim[2] + devant) / 2, fx, fz, hx: dim[0] / 2, hz: (dim[2] + devant) / 2 }; if (pris.some((q) => croise(e, q, 0.02)) || P.pleins.some((q) => croise(e, q, -0.02)) || !passages(P, [...sup, e], epaule).relie) continue; sup.push(e); pris.push(e); }
      accroches[m]!.push({ a: u - dim[0] / 2, b: u + dim[0] / 2, bas, haut }); o.push({ genre, x, y: P.y, z, fx, fz, dim, lieu }); return true; } return false; };
    if (h() < 0.6 && boites.length && place('boite', [1.1, 1.9, 0.6], 0.35)) { const e = o.at(-1)!, v = serrureDe(h()); e.boite = boites[Math.floor(h() * boites.length)]!; if (v) e.serrure = v; } if (h() < 0.55) place('sol', h() < 0.6 ? [0.7, 1.3, 0.6] : [1.15, 1.7, 0.8], 0.05); if (h() < 0.5) place('mur', [1.2, 2.2, 0.35], 0); return o; };
  const s = r() < 0.5 ? 1 : -1, cotes: readonly Mur[] = s > 0 ? [DROITE, GAUCHE] : [GAUCHE, DROITE], tous: readonly Mur[] = [FOND, ...cotes, RUE], dos: readonly Mur[] = [FOND, ...cotes], tissu = TISSU[K], cadre = CADRES[K], insigne = INSIGNE[K]!, souvenir = () => k.choix(SOUVENIR[K]!), assis = (t: string) => ({ action: ['asseoir', t] as Acte });
  /** Petite table d'appoint et ce qu'on y a laissé. */
  const appoint = (murs: readonly Mur[], t: number, dessus: readonly (readonly [string, Acte?])[]) => { const cle = K === 2 || P.usage === 'grange' ? 'tonneau_bois' : 'gueridon', e = cle === 'gueridon' ? 1 : 0.85, q = adosse(cle, murs, t, { s: e }); if (!q) return false; const [vs, vc] = sinCos(q.yaw), n = dessus.length; dessus.forEach(([o, a], i) => { const b = boite(o), lx = b[3]! - b[0]!, d = n > 1 ? (i ? 0.17 : -0.17) : 0, av = lx > 0.6 ? 0 : n > 1 ? (i ? 0.1 : -0.08) : 0, y = (cle === 'tonneau_bois' ? 0.844 : haut(cle)) * e; sur(o, q.x + (lx > 0.6 ? 0 : d) * vc + (n > 1 && lx > 0.6 ? -0.12 : av) * vs, q.z - (lx > 0.6 ? 0 : d) * vs + (n > 1 && lx > 0.6 ? -0.12 : av) * vc, y, { yaw: q.yaw + (lx > 0.6 ? 0 : k.entre(-0.3, 0.3)), ...(a ? { action: a } : {}) }); }); return true; };
  const poele = () => { if (K !== 2) return; const q = adosse('poele_refuge', [cotes[1]!, FOND], -0.6); if (!q) return; const t = q.mur < 2 ? q.x : q.z; accroches[q.mur]!.push({ a: t - 0.35, b: t + 0.35, bas: 0, haut: P.h }); adosse('seau_charbon', [q.mur], t / LONG[q.mur]); };

  // une trouvaille d'abord : elle garde sa place, le reste s'arrange autour
  const froid = P.neige > 0.3 || P.biome === 'haute' || P.biome === 'toundra', u = r(), liste = TROUVAILLES.filter((e) => !e.froid && e.usages.includes(P.usage)), indice = froid && P.usage !== 'grange' && P.usage !== 'buvette' && u < 0.16 ? TROUVAILLES[0]! : u > 0.62 && liste.length ? k.choix(liste) : null; let trouve: string | null = null;
  if (indice && appoint([cotes[0]!, FOND, cotes[1]!, RUE], -0.75, indice.objets)) { trouve = indice.recit; if (indice.froid) orne('affiche_chien', [cotes[0]!, FOND, cotes[1]!], -0.7, 1.35, { action: ['lire', 'Lire l’affiche : « Répond au nom de Watson »'] }); }

  if (P.usage === 'accueil') {
    poele(); orne('tableau_cles', [FOND, cotes[0]!], -s * 0.3, 1.3, { action: ['lire', 'Regarder les clés'] }); orne('horloge_quai', tous, s * 0.4, 1.7); orne('carte_murale', [cotes[0]!, cotes[1]!, FOND], 0.2, 1.3, { action: ['lire', 'Chercher la prochaine étape'] });
    adosse('casier_tri', [FOND], s * 0.6, { action: ['fouiller', 'Regarder s’il y a du courrier'] }); adosse('fauteuil', cotes, 0.35, { teinte: tissu, ...assis('S’asseoir dans le hall') }); appoint(cotes, 0.6, [[K === 3 ? 'theiere_service' : 'cafetiere', ['boire', K === 3 ? 'Se servir un thé' : 'Se servir un café']], ['livres', ['lire', 'Feuilleter le livre d’or']]]); if (P.w > 5) adosse('fauteuil', cotes, 0.75, { teinte: tissu, ...assis('S’asseoir dans le hall') });
    adosse(K === 1 ? 'valise' : 'valises', [RUE, ...cotes], -s * 0.5); if (P.w * P.d > 40) { adosse('chariot_bagages', [cotes[1]!, RUE], 0.5); if (K === 0) adosse('contrebasse', [FOND, cotes[1]!], 0.8, { action: ['essayer', 'Pincer une corde'] }); if (K === 1) adosse('surf', dos, 0.8); if (K === 3) adosse('objets_trouves', cotes, 0, { action: ['fouiller', 'Fouiller les objets trouvés'] }); } if (K !== 3) adosse('monstera', [RUE, FOND], 0.9);
    orne(insigne[0]!, cotes, -0.3, 1.5); orne(insigne[1]!, [RUE, ...cotes], 0.5, 1.5); for (const e of cadre) orne(e, cotes, k.entre(-0.6, 0.6), 1.4);
  } else if (P.usage === 'chambre') {
    adosse('valise', [RUE, ...cotes, FOND], s * 0.5, { action: ['fouiller', 'Ouvrir la valise oubliée'] }); orne(k.choix(insigne), tous, 0.2, 1.45); orne(k.choix(cadre), tous, -0.3, 1.4); orne('portemanteau', [RUE, ...cotes], -s * 0.6, 1.65);
    if (K === 1) adosse('surf', cotes, 0.8); if (K === 2) orne('skis', cotes, 0.5, 0.05); if (K === 0) adosse('fauteuil', [RUE, ...cotes], 0.8, { teinte: tissu, ...assis('S’asseoir un moment') });
  } else if (P.usage === 'bureau') {
    poele(); const b = adosse('pupitre_ecole', [cotes[0]!, FOND, cotes[1]!], -s * 0.7); if (b) { const [vs, vc] = sinCos(b.yaw); sur('poste_radio', b.x - 0.2 * vc + 0.33 * vs, b.z + 0.2 * vs + 0.33 * vc, /* sur la tablette, pas au-dessus du banc */ haut('pupitre_ecole'), { yaw: b.yaw, action: ['essayer', 'Tourner le bouton de la radio'] }); }
    orne('tableau_cles', dos, 0.4, 1.3, { action: ['lire', 'Regarder les clés'] }); adosse('presentoir_huile', [RUE, ...cotes], s * 0.8, { action: ['fouiller', 'Regarder les bidons', 'huile'] }); orne('carte_murale', cotes, 0.2, 1.3, { action: ['lire', 'Regarder les dépannages épinglés'] }); orne('horloge_quai', tous, -0.4, 1.7); adosse('extincteur', [RUE, ...cotes], -s * 0.4);
    adosse('fauteuil', cotes, 0.5, { teinte: tissu, ...assis('Attendre la fin de la réparation') }); appoint(cotes, 0.7, [[K === 3 ? 'theiere_service' : 'cafetiere', ['boire', K === 3 ? 'Se servir un thé' : 'Se servir un café']], [souvenir()]]); orne(k.choix(insigne), cotes, -0.2, 1.5); for (const e of cadre) orne(e, tous, k.entre(-0.7, 0.7), 1.4); if (K === 2) adosse('pelle_neige', [RUE, ...cotes], 0.9);
  } else if (P.usage === 'attente') {
    poele(); for (const m of cotes) adosse('banc_quai', [m, FOND], 0.1, assis('Attendre le bac')); adosse('banc_quai', [FOND], s * 0.5, assis('Attendre le bac')); orne('tableau_departs', dos, 0, 1.4, { action: ['lire', 'Lire les horaires du bac'] }); orne('horloge_quai', dos, -s * 0.6, 1.7); orne('carte_murale', dos, s * 0.65, 1.3, { action: ['lire', 'Regarder la carte des bacs'] });
    if (K === 0) { adosse('valises', tous, 0.7); adosse('livres_place', dos, 0.9, { action: ['lire', 'Emprunter un livre'] }); } if (K === 1) adosse('casiers_pile', dos, -0.9, { action: ['fouiller', 'Regarder dans les casiers'] }); if (K === 2) { adosse('tas_bois', dos, 0.7); orne('skis', dos, 0.9, 0.05); } if (K === 3) { appoint(cotes, 0.7, [['theiere_service', ['boire', 'Se servir un thé']]]); adosse('sac_farine', [FOND], 0.8); }
    adosse('chariot_bagages', dos, -s * 0.9); orne(k.choix(insigne), cotes, -0.5, 1.5); orne('cadre_avis', dos, 0.3, 1.4, { action: ['lire', 'Lire l’avis aux passagers'] }); orne(k.choix(cadre), cotes, 0.6, 1.4);
  } else if (P.usage === 'buvette') {
    adosse('ardoise_menu', [RUE, ...cotes], s * 0.8, { action: ['lire', 'Lire les prix'] }); adosse('glaciere', dos, 0.8, { action: ['ramasser', 'Prendre une boisson fraîche'] }); adosse(K === 2 ? 'tonneau_bois' : 'surf', cotes, 0.6); appoint(dos, -0.6, [['pichet_verres'], [souvenir()]]); orne(insigne[0]!, tous, 0.4, 1.4); orne(cadre[0]!, tous, -0.4, 1.4); orne('ardoise_murale', dos, 0, 1.3, { s: 0.8 });
  } else {
    const grande = GRANDES[K]![(P.graine >>> 5) % 3]!, g = boite(grande), long = g[5]! - g[2]! > 2.5 ? PI / 2 : 0; for (const [a, b] of [[0, -0.35], [0.5 * s, -0.3], [-0.5 * s, -0.3], [0.45 * s, 0.1], [-0.45 * s, 0.1], [0, 0.2]] as const) if (met(grande, a * W, b * D, { yaw: long + k.entre(-0.25, 0.25) })) break;
    for (const e of OUTILLAGE[K]!) if (r() < 0.8) adosse(e, dos, k.entre(-0.8, 0.8)); adosse('echelle', cotes, 0.3); if (K === 0 || K === 3) orne('fer_bonheur', tous, 0.1, 1.9); orne(k.choix(insigne), cotes, 0, 1.6);
  }
  const marotte = MAROTTES[P.usage]; if (marotte) { const [e, a] = marotte[(P.graine >>> 11) % marotte.length]!; adosse(e, [...cotes, FOND, RUE], k.entre(-0.8, 0.8), a ? { action: a } : {}); }
  out.butin = placesDedans();
  for (const o of k.objets) { o.depot = 4; o.usure *= P.usage === 'grange' ? 0.8 : 0.4; } // dedans, ni neige ni mousse
  if (k.objets.length) { out.objets.push(...k.objets); out.traces.push(...k.traces.filter((t) => t.genre === 'contact')); out.scenes.push({ cle: trouve ? 'trouvaille' : 'recoin:' + P.usage, recit: trouve ?? RECITS[P.usage][K], x: P.x, z: P.z, yaw: P.yaw }); } return out;
}

// ------------------------------------------------------------------ abris des aires de repos
/** Place d'un petit objet sous un abri, dans son repère : x, z, hauteur, lacet ; `t` table, banc ou comptoir, `s` sol, `m` mur. */
type Coin = readonly ['t' | 's' | 'm', number, number, number, number];
const ABRI: Partial<Record<AbriCle, { w: number; d: number; coins: readonly Coin[] }>> = {
  halle: { w: 9, d: 6, coins: [['t', -2.7, 0.1, 0.89, 0], ['t', 2.7, -0.1, 0.89, 0], ['s', -2, 2.1, 0.12, PI], ['s', 2, 2.1, 0.12, PI]] }, auvent: { w: 7, d: 3.4, coins: [['t', 1.7, 1.18, 0.53, PI], ['s', -2.7, 0.2, 0.1, PI], ['s', 2.7, 0.1, 0.1, PI], ['m', -0.8, 1.44, 1.35, PI], ['m', 0.9, 1.44, 1.35, PI]] },
  kiosque: { w: 6.2, d: 6.2, coins: [['s', -1.5, 1.2, 0.41, 2.4], ['s', 1.4, 1.3, 0.41, -2.4]] }, pergola: { w: 8, d: 3.6, coins: [['t', -1.5, 0.1, 0.77, 0], ['t', 1.5, -0.1, 0.77, 0], ['s', 3.1, 1, 0, PI]] }, champignon: { w: 5, d: 5, coins: [['t', 1.55, 1.55, 0.45, -2.36], ['s', 0, 1.5, 0, 0]] },
  bache: { w: 6.6, d: 4.6, coins: [['t', -1.45, 0, 0.77, 0], ['t', 1.45, 0.1, 0.77, 0], ['s', 0, 1.7, 0, PI]] }, rondins: { w: 6.4, d: 4, coins: [['t', -1.4, 1.48, 0.55, PI], ['s', 2.35, 0.3, 0.12, -PI / 2], ['s', -2.35, 0.2, 0.12, PI / 2], ['m', 0, 1.76, 1.3, PI], ['m', 1.6, 1.76, 1.3, PI]] },
  arcade: { w: 8.4, d: 4.2, coins: [['t', -1.8, 1.28, 0.46, PI], ['s', 3.1, 0.2, 0.1, -PI / 2], ['s', -3.1, 0.2, 0.1, PI / 2], ['m', 0, 1.57, 1.4, PI], ['m', 2, 1.57, 1.4, PI]] }, ruine: { w: 6.8, d: 5, coins: [['s', -2.3, 1.3, 0.06, 2.4], ['s', 1.2, 1.4, 0.06, PI]] },
  paillotes: { w: 1, d: 1, coins: [['s', -4.2, 1.2, 0, 0.5], ['s', -0.6, -0.1, 0, -0.6], ['s', 2.9, 1.5, 0, 2.6]] },
  conteneur: { w: 6.2, d: 3.4, coins: [['s', -2.2, -1.4, 0, PI], ['s', 1.6, -1.4, 0, PI], ['m', 1.6, -0.88, 1.35, PI]] }, fourgon: { w: 7.4, d: 2.4, coins: [['t', -1.4, -1.32, 1.27, PI], ['t', 0.3, -1.32, 1.27, PI], ['s', -1.2, -2, 0, 0], ['s', 0.2, -2, 0, 0]] },
};
type Lot = { t: readonly string[]; s: readonly string[]; m: readonly string[] };
const PAYS: readonly Lot[] = [{ t: ['livres', 'cafetiere', 'pichet_verres'], s: ['caisse_bois', 'valises', 'tonneau_bois'], m: ['barometre', 'carte_murale', 'fer_bonheur'] }, { t: ['lanterne_marine', 'bateau_bouteille', 'pichet_verres'], s: ['cordage_love', 'bouees_grappe', 'casier'], m: ['bouee_couronne', 'hublot_miroir'] }, { t: ['lanterne_tempete', 'cafetiere', 'sonnaille'], s: ['seau_charbon', 'tonneau_bois', 'billot'], m: ['raquettes_neige', 'cloche_vache'] }, { t: ['theiere_service', 'cactus_ceramique', 'pichet_verres'], s: ['tonneau_bois', 'glaciere', 'sac_farine'], m: ['miroir_soleil', 'cigale_faience'] }];
/** Ce que le lieu ajoute à son pays : au wagon on attend, au marché on pèse, chez les routiers on fait le plein. */
const PLANS: Partial<Record<PlanCle, Partial<Lot>>> = { wagon: { s: ['valises', 'chariot_bagages'], m: ['tableau_departs', 'horloge_quai'] }, marche: { t: ['balance_plateaux', 'panier_oeufs'], s: ['cageot', 'sac_farine'] }, routiers: { t: ['cafetiere', 'poste_radio'], s: ['jerrican', 'servante'], m: ['carte_murale'] }, pecheurs: { s: ['casier', 'filet_tas'], m: ['roue_barre'] }, cinema: { t: ['poste_radio'], s: ['fauteuil'], m: ['horloge_quai'] }, refuge: { t: ['lanterne_tempete'], s: ['seau_charbon'], m: ['raquettes_neige'] }, verger: { t: ['panier_oeufs', 'pichet_verres'], s: ['cageot', 'ruches'] }, camping: { t: ['cafetiere', 'lanterne_tempete'], s: ['glaciere', 'sac_dos'] }, oratoire: { t: ['bougies'] }, puits: { t: ['theiere_dunes'], s: ['jerrican'] } };
const GESTES: Record<string, [string, string]> = { livres: ['lire', 'Feuilleter ce que d’autres ont laissé'], cafetiere: ['boire', 'Se servir un café'], pichet_verres: ['boire', 'Boire un verre d’eau'], theiere_service: ['boire', 'Se servir un thé'], theiere_dunes: ['boire', 'Se servir un thé'], bateau_bouteille: ['lire', 'Lire le nom du bateau'], valises: ['fouiller', 'Regarder les étiquettes'], poste_radio: ['essayer', 'Tourner le bouton de la radio'], tableau_departs: ['lire', 'Lire les départs d’autrefois'], carte_murale: ['lire', 'Regarder la carte'], balance_plateaux: ['essayer', 'Peser quelque chose'], fauteuil: ['asseoir', 'S’asseoir face à l’écran'], lanterne_tempete: ['allumer', 'Allumer la lanterne'], bougies: ['allumer', 'Allumer un cierge'], glaciere: ['fouiller', 'Ouvrir la glacière'] };
/** Petits objets sous l'abri d'une aire. On rejoue le plan avec des outils muets, pour savoir où l'abri se dresse. */
export function detailsAbri(p: PlanAire, neige: number, bord: boolean): PoseAire[] {
  const A = ABRI[p.abri]; if (!A) return []; let K0: { x: number; z: number; fx: number; fz: number; yaw: number } | null = null; const rien = () => undefined;
  batirAire(p, { K: { x: 0, y: 0, z: 0, fx: 0, fz: 1, yaw: 0 }, sol: () => 0, bx: rien, toit: rien, pan: rien, lampe: rien, maison: rien, place: rien, repere: rien, emp: (k, _x, _z, w, d, _h, u) => { if (!K0 && u === 'abri' && w === A.w && d === A.d) K0 = k; } }, bord);
  const k = K0 as { x: number; z: number; fx: number; fz: number; yaw: number } | null; if (!k) return []; const r = rng((p.graine ^ 0x5bd1e995) >>> 0), K = CARACTERE[familleDe(p.biome)] ?? 0, froid = neige > 0.3 || p.biome === 'haute' || p.biome === 'toundra', o: PoseAire[] = [], vus = new Set<string>(), sel = (n: 't' | 's' | 'm') => { const l = [...(PLANS[p.cle]?.[n] ?? []), ...PAYS[K]![n]].filter((e) => !vus.has(e)); const e = l[Math.floor(r() * r() * l.length)]; if (e) vus.add(e); return e; };
  const met = (cle: string, [, x, z, y, yaw]: Coin, dx = 0, action = GESTES[cle]) => { const [s, c] = sinCos(yaw); const a = x + dx * c, b = z - dx * s; o.push({ cle, u: k.x + a * k.fz + b * k.fx, v: k.z - a * k.fx + b * k.fz, yaw: k.yaw + yaw + (r() - 0.5) * 0.3 * (y > 1.29 ? 0 : 1), s: 1, y, abri: true, ...(action ? { action } : {}) }); };
  let detective = froid && r() < 0.25; for (const e of A.coins) { if (detective && e[0] === 't') { met('etui_violon', e, 0, ['essayer', 'Soulever l’étui : un violon, et une pipe froide']); met('casquette_deux_visieres', e, 0.56); detective = false; continue; } if (r() < 0.15) continue; const q = sel(e[0]); if (q) met(q, e); }
  return o;
}
