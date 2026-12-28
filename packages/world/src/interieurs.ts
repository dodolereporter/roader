/**
 * Salles ouvertes au public : café, épicerie, poste, chapelle. La coque (murs, plancher, plafond, cloisons) vient de batiments/salles.ts ; ici le relief
 * des murs, les lampes, les étoffes et le mobilier. Quatre caractères par usage, trois nuances chacun, et des détails tirés de la graine.
 * Mêmes règles que gen/ : ni sinus ni puissance de Math. Repère d'une salle : z du fond (-D) vers la porte (+D), x vers la gauche quand on entre.
 */
import type { Biome } from './gen/biomes.ts';
import { atan2D, PI, sinCos } from './gen/maths.ts';
import { Atelier, croise, emprise, enMonde, FICHES_DECOR, type Geste, type HabillageLieu, type Lieu3, type Rect } from './habillage.ts';
import { hash2, rng } from './noise.ts';

/** Pièce visitable d'un bâtiment, livrée vide par `amenager` : centre au plancher, porte sur la façade -z du repère local, à l'abscisse porteU. */
export interface Piece { usage: 'cafe' | 'epicerie' | 'poste' | 'chapelle'; x: number; y: number; z: number; yaw: number; w: number; d: number; h: number; porteU: number; /** 0 bourg, 1 marin, 2 refuge, 3 soleil */ caractere: 0 | 1 | 2 | 3; nuance: 0 | 1 | 2; /** côté 0 = -z (la rue), 1 = +x, 2 = +z, 3 = -x ; u selon x (0, 2) ou z (1, 3) ; bas depuis le plancher */ ouvertures: readonly { cote: 0 | 1 | 2 | 3; u: number; w: number; bas: number; h: number }[] }

/** Dessus du tonneau : ses douves dépassent le fond de quelques centimètres. */ const TONNEAU = 0.844;
type Pose = NonNullable<Parameters<Atelier['pose']>[3]>; type Mur = 'fond' | 'rue' | 'droite' | 'gauche'; type Trio = readonly [string, string, string];
/** Boiserie, étoffe, papier ou faïence, émail des lampes : par caractère, puis par nuance. */
const BOIS: readonly Trio[] = [['#5a2f24', '#2f4a3a', '#4a3320'], ['#3f6678', '#2f5b5a', '#8a3f34'], ['#6d4527', '#5a3a22', '#7a5230'], ['#2f7d8c', '#b0622f', '#48724f']];
const ETOFFE: readonly Trio[] = [['#7d2a24', '#2f5140', '#8a5a2a'], ['#35607c', '#3b6f6a', '#a8443a'], ['#a03a2c', '#39583f', '#8a3b52'], ['#c0702c', '#2f7f86', '#a33f34']];
const PAPIER: readonly Trio[] = [['#b08d5c', '#8a9d82', '#b07a6c'], ['#8fb0bb', '#8fb3a6', '#c9b58a'], ['#a07b4c', '#8f6d44', '#b08a5a'], ['#2f7f94', '#b8682f', '#4f8060']];
const EMAIL: readonly Trio[] = [['#2d5f50', '#7a2a24', '#c79a3a'], ['#2f5d78', '#e4d9c0', '#a33327'], ['#a33327', '#2d4f3c', '#3a3a38'], ['#2f7f86', '#d6a32c', '#b0522c']];
const AFFICHES: readonly Trio[] = [['cadre_bal', 'cadre_journal', 'cadre_cols'], ['cadre_lac', 'cadre_journal', 'cadre_bal'], ['cadre_cols', 'cadre_lac', 'cadre_journal'], ['cadre_bal', 'cadre_cols', 'cadre_lac']];
/** Ce que chaque région pose sur un comptoir. */
const SOUVENIRS: Record<Biome, readonly string[]> = { haute: ['boule_neige', 'sonnaille'], montagne: ['sonnaille', 'boule_neige'], foret: ['champignon_boite', 'sonnaille'], bocage: ['sabots_fleuris', 'assiette_peinte'], plaine: ['moulin_plaine', 'sabots_fleuris'], steppe: ['gigognes', 'moulin_plaine'], mediterranee: ['assiette_peinte', 'theiere_service'], dunes: ['theiere_dunes', 'rose_sables'], canyon: ['cactus_ceramique', 'rose_sables'], saline: ['rose_sables', 'theiere_dunes'], falaises: ['phare_souvenir', 'bateau_bouteille'], plages: ['phare_souvenir', 'bateau_bouteille'], delta: ['bateau_bouteille', 'phare_souvenir'], volcan: ['boule_neige', 'assiette_peinte'], toundra: ['gigognes', 'boule_neige'] };
const RECITS: Record<Piece['usage'], readonly [string, string, string, string]> = {
  cafe: ['Le zinc est essuyé, la machine encore chaude : on se sert, on laisse une pièce.', 'Une barre au mur, une bouée, du café fort : on se croirait au bout d’un quai.', 'Le poêle est chargé, les skis sèchent contre le mur. La soupe du jour est à l’ardoise.', 'Frais dedans, brûlant dehors. Le thé infuse, les tables attendent la fin de la sieste.'],
  epicerie: ['Conserves, farine, savon : l’épicerie fait confiance, le cahier des crédits est ouvert.', 'On vend de tout ici, et surtout ce qui tient en mer.', 'Jambons au plafond, bocaux au mur : de quoi passer un col, ou un hiver.', 'Des paniers, de l’ail, des bocaux : le comptoir sent bon jusque dans la rue.'],
  poste: ['Le guichet est ouvert, le tampon posé sur son encreur. Le courrier part à cinq heures.', 'Carreaux vert d’eau et guichets vernis : les lettres du large arrivent ici.', 'Le relais garde les colis jusqu’au dégel.', 'Un banc, une carte, un guichet : le courrier passe deux fois par semaine.'],
  chapelle: ['Une nappe repassée, des cierges à moitié brûlés : quelqu’un vient encore.', 'Des bouées au mur, laissées par ceux qui sont rentrés.', 'Du bois, de la laine et le silence de la montagne.', 'Des murs clairs, un tapis, une lanterne : on y entre d’abord pour l’ombre.'],
};
const borne = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

/** Le plancher des bâtiments est un centimètre au-dessus de la cote de la pièce. */
const TAPIS = 0.012;

export function meubler(L: Lieu3, P: Piece, out: HabillageLieu) {
  const [sn, cs] = sinCos(P.yaw), c = { x: P.x, z: P.z, fx: -sn, fz: -cs, y: P.y }, r = rng(Math.floor(hash2(Math.floor(P.x * 8), Math.floor(P.z * 8), L.graine + 733) * 4294967296)), k = new Atelier(L, c, r, out.scenes.length, 'piece:' + P.usage, false), W = P.w / 2, D = P.d / 2, h = P.h, pris: Rect[] = [];
  const K = P.caractere, N = P.nuance, bois = BOIS[K]![N], etoffe = ETOFFE[K]![N], papier = PAPIER[K]![N], email = EMAIL[K]![N], affiches = AFFICHES[K]!, souvenirs = SOUVENIRS[L.biome];
  const [ex, ez] = enMonde(c, -P.porteU, D - 0.7), entree: Rect = { x: ex, z: ez, fx: c.fx, fz: c.fz, hx: 0.55, hz: 0.7 }, S = P.porteU > 0 ? 1 : -1; // S : côté opposé à la porte
  const boite = (cle: string) => FICHES_DECOR[cle]?.b ?? [0, 0, 0, 0, 0, 0], haut = (cle: string) => boite(cle)[4]!, doux = (a: number, b: number) => k.entre(a, b);
  let lame = 0; const volumes: { e: Rect; y0: number; y1: number }[] = [];
  /** Pose au sol ou sur un meuble ; refuse ce qui dépasse, se chevauche ou gêne l'entrée. */
  const met = (cle: string, x: number, z: number, o: Pose = {}) => {
    const n = k.objets.length, t = k.traces.length; k.pose(cle, x, z, o); const q = k.objets[n]; if (!q) return false; const e = emprise(q)!, dx = e.x - c.x, dz = e.z - c.z, a = Math.abs(e.fx * c.fz - e.fz * c.fx), b = Math.abs(e.fx * c.fx + e.fz * c.fz), pose = (o.y ?? 0) > 0.3; let u = dx * c.fz - dz * c.fx, v = dx * c.fx + dz * c.fz;
    // le lambris a une épaisseur : le meuble s'arrête devant
    if (!pose && lame) { const eu = Math.abs(u) + a * e.hz + b * e.hx - (W - lame - 0.004), ev = Math.abs(v) + b * e.hz + a * e.hx - (D - lame - 0.004), du = eu > 0 && eu < 0.12 ? -Math.sign(u) * eu : 0, dv = ev > 0 && ev < 0.12 ? -Math.sign(v) * ev : 0; if (du || dv) { const mx = du * c.fz + dv * c.fx, mz = -du * c.fx + dv * c.fz; u += du; v += dv; q.x += mx; q.z += mz; e.x += mx; e.z += mz; const w = k.traces[t]; if (w) { w.x += mx; w.z += mz; } } }
    if (Math.abs(u) + a * e.hz + b * e.hx > W + 0.01 || Math.abs(v) + b * e.hz + a * e.hx > D + 0.01 || (o.y ?? 0) + haut(cle) * q.ech[1] > h - 0.05 || (!pose && (croise(e, entree) || pris.some((p) => croise(e, p, 0.02))))) { k.objets.length = n; k.traces.length = t; return false; }
    if (!pose) pris.push(e); volumes.push({ e, y0: o.y ?? 0, y1: (o.y ?? 0) + haut(cle) * q.ech[1] }); return true; };
  const sur = (cle: string, x: number, z: number, y: number, o: Pose = {}) => met(cle, x, z, { y, ombre: false, libre: true, ...o }), decor = (cle: string, x: number, z: number, o: Pose = {}) => k.pose(cle, x, z, { ombre: false, libre: true, usure: 0.2, ...o });

  // ------------------------------------------------------------ murs : t court le long du mur, dans le repère de pose
  const LONG: Record<Mur, number> = { fond: W, rue: W, droite: D, gauche: D }, YAW: Record<Mur, number> = { fond: 0, rue: PI, droite: -PI / 2, gauche: PI / 2 }, MURS = ['fond', 'droite', 'gauche', 'rue'] as const, COTE = ['rue', 'gauche', 'fond', 'droite'] as const;
  const trous: Record<Mur, { a: number; b: number; bas: number; haut: number }[]> = { fond: [], rue: [], droite: [], gauche: [] }, pendus: Record<Mur, [number, number, number, number][]> = { fond: [], rue: [], droite: [], gauche: [] };
  for (const o of P.ouvertures) trous[COTE[o.cote]].push({ a: -o.u - o.w / 2, b: -o.u + o.w / 2, bas: o.bas, haut: o.bas + o.h });
  const auMur = (cle: string, m: Mur, t: number, y: number, o: Pose = {}) => { const [x, z] = m === 'fond' ? [t, -D] : m === 'rue' ? [t, D] : m === 'droite' ? [W, t] : [-W, t]; decor(cle, x, z, { yaw: YAW[m], y, ...o }); }, reserve = (m: Mur, a: number, b: number, y0: number, y1: number) => { pendus[m].push([a, b, y0, y1]); };
  /** Accroche un objet mural s'il ne couvre ni percement, ni voisin, ni meuble haut ; essaie quelques places voisines. */
  const orne = (cle: string, m: Mur, t0: number, y: number, o: Pose = {}) => { const e = o.s ?? 1, b = boite(cle), w = (b[3]! - b[0]!) * e / 2, y0 = y + b[1]! * e, y1 = y + b[4]! * e; if (!FICHES_DECOR[cle] || y1 > h - 0.12) return false;
    for (const d of [0, 0.3, -0.3, 0.6, -0.6, 0.95, -0.95, 1.4, -1.4]) { const t = t0 + d; if (Math.abs(t) + w > LONG[m] - 0.06 || trous[m].some((q) => t + w > q.a - 0.06 && t - w < q.b + 0.06 && y1 > q.bas - 0.05 && y0 < q.haut + 0.05) || pendus[m].some((q) => t + w > q[0] - 0.07 && t - w < q[1] + 0.07 && y1 > q[2] - 0.05 && y0 < q[3] + 0.05)) continue; const n = k.objets.length; auMur(cle, m, t, y, o); { const q = k.objets[n]!, f = emprise(q)!, av = Math.max(0, -b[2]! * e) + (y0 < yd ? lame + 0.004 : 0.012); /* dos au mur, devant le papier ou le lambris */ q.x += f.fx * av; q.z += f.fz * av; f.x += f.fx * av; f.z += f.fz * av; if (volumes.some((v) => v.y0 < y1 - 0.01 && v.y1 > y0 + 0.01 && croise(f, v.e, -0.005))) { k.objets.length = n; continue; } } reserve(m, t - w, t + w, y0, y1); return true; }
    return false; };
  /** Garnit un mur de modules d'un mètre entre deux hauteurs, en contournant les percements. `entier` : le module ne se coupe pas. */
  const garnir = (cle: string, m: Mur, y0: number, y1: number, nominal: number, teinte: string, entier: boolean) => {
    const J = 0.07, l = LONG[m], B = [-l, l]; for (const q of trous[m]) for (const v of [q.a - J, q.b + J]) if (v > -l && v < l) B.push(v); B.sort((a, b) => a - b);
    for (let i = 0; i + 1 < B.length; i++) { const a = B[i]!, g = B[i + 1]! - a, mi = a + g / 2; if (g < 0.05) continue; let lib: [number, number][] = [[y0, y1]];
      for (const q of trous[m]) if (mi > q.a - J && mi < q.b + J) lib = lib.flatMap(([u, v]): [number, number][] => [[u, Math.min(v, q.bas - J)], [Math.max(u, q.haut + J), v]]); lib = lib.filter(([u, v]) => v - u > (entier ? (y1 - y0) * 0.98 : 0.06));
      const n = Math.max(1, Math.round(g)); for (const [u, v] of lib) for (let j = 0; j < n; j++) auMur(cle, m, a + (j + 0.5) * g / n, u, { ech: [g / n, entier ? 1 : (v - u) / nominal, 1], teinte }); } };
  const chapelle = P.usage === 'chapelle', dado = chapelle ? '' : K === 0 ? (N === 1 ? 'lambris_frises' : 'lambris_panneaux') : K === 3 ? (P.usage === 'poste' ? 'lambris_frises' : 'faience') : '', yd = dado === '' ? 0 : dado === 'faience' ? 1.2 : dado === 'lambris_frises' ? 1.027 : 1.158;
  lame = dado ? boite(dado)[5]! : 0;
  for (const m of MURS) { if (dado) garnir(dado, m, 0, yd, yd, dado === 'faience' ? papier : bois, true); if (K === 0 && !chapelle) garnir(N === 2 || P.usage === 'poste' ? 'papier_medaillons' : 'papier_raye', m, yd, h - 0.09, 1.6, papier, false); if (K === 0 || chapelle) garnir('corniche', m, h - 0.1, h, 0.1, chapelle ? etoffe : bois, true); }
  if (K === 2 || (K === 3 && !chapelle) || (K === 1 && N === 2)) for (let i = 0, n = Math.max(2, Math.round(P.d / 1.3)); i < n; i++) decor('poutre', 0, -D + (i + 0.5) * P.d / n, { y: h, ech: [P.w, K === 2 ? 1 : 0.8, K === 2 ? 1.1 : 0.7], teinte: K === 2 ? '#4e3520' : K === 1 ? '#d9d2c2' : '#6b4a30' });
  // voilages aux vitrines, rideaux aux fenêtres
  if (!chapelle) for (const m of MURS) for (const q of trous[m]) { const w = q.b - q.a, porte = q.bas < 0.1 && w < 1.6; reserve(m, q.a - 0.14, q.b + 0.14, q.bas, q.haut); if (porte) continue;
    if (w > 1.7) { if (P.usage === 'cafe') for (let i = 0, n = Math.max(1, Math.round(w)); i < n; i++) auMur('brise_bise', m, q.a + (i + 0.5) * w / n, q.bas + 0.62, { ech: [w / n, 1, 1], ...(K ? { teinte: K === 1 ? '#dfe6e6' : K === 2 ? '#d8c4a0' : '#efe2c4' } : {}) }); }
    else auMur('rideau_long', m, (q.a + q.b) / 2, q.bas - 0.12, { ech: [(w + 0.16) / 1.3, Math.min(q.haut - q.bas + 0.24, h - 0.1 - q.bas) / 1.47, 1], teinte: etoffe }); }
  // une suspension autour de chaque lampe du bâtiment (lampesSalle) : à un quart de la largeur, de part et d'autre du centre
  const suspension = chapelle ? (K === 3 ? 'lanterne_fer' : 'couronne_lumiere') : K === 3 ? 'lanterne_fer' : K === 0 && P.usage === 'cafe' ? 'suspension_opaline' : 'suspension_email', yl = Math.min(h - 0.75, 3.6), ys = Math.min(h, yl + 0.7);
  const nef = P.d > P.w * 1.3; for (const e of [-1, 1]) { const lx = nef ? 0 : e * W / 2, lz = nef ? e * D / 2 : 0; decor(suspension, lx, lz, { y: ys, ...(suspension === 'suspension_email' ? { teinte: email } : {}) }); if (h - ys > 0.05) decor('poutre', lx, lz, { y: h, ech: [0.02, (h - ys) / 0.16, 0.13], teinte: '#2a2624' }); }

  // ------------------------------------------------------------ mobilier
  const d: Mur = S > 0 ? 'droite' : 'gauche', g: Mur = S > 0 ? 'gauche' : 'droite', plante = K === 3 ? 'cactus' : k.choix(['monstera', 'fougere']), assis = (t: string): { action: [Geste, string] } => ({ action: ['asseoir', t] });
  /** Plante au sol : les petites montent sur un tonneau. */
  const verdure = (x: number, z: number) => { if (plante === 'monstera') return met('monstera', x, z); if (!met('tonneau_bois', x, z, { s: 0.62 })) return false; return sur(plante, x, z, TONNEAU * 0.62); };
  if (P.usage === 'cafe') {
    const x = S * Math.max(0, W - 1.2), zc = -D + 1.5, zinc = K === 0 || K === 3, bar = zinc ? 'comptoir_bar' : 'comptoir_bois', hc = haut(bar), xb = S * (W - 1.08);
    if (met('etagere_bar', xb, -D + 0.24, { teinte: bois, action: ['fouiller', 'Regarder les bouteilles'] })) reserve('fond', xb - 1.1, xb + 1.1, 0, 2.3);
    if (met(bar, x, zc, { ...(zinc ? {} : { teinte: bois }), action: ['fouiller', 'Passer derrière le comptoir'] })) { sur('machine_cafe', x - S * 0.42, zc - 0.02, hc, { action: ['boire', 'Se servir un café'] }); sur('caisse_enregistreuse', x + S * 0.18, zc - 0.02, hc); sur(k.choix(souvenirs), x + S * 0.62, zc, hc, { yaw: doux(-0.4, 0.4) }); for (const e of [-0.58, 0, 0.58]) met('tabouret_bar', x + e, zc + 0.62, { yaw: doux(0, 6), action: ['asseoir', 'S’accouder au comptoir'] }); }
    if (W > 2.85) { const v = x - S * 1.56; if (met('vitrine_patisserie', v, zc + 0.02, { action: ['ramasser', 'Choisir un gâteau', 'pain'] })) sur(K === 1 ? 'lanterne_marine' : 'bouquet', v, zc, haut('vitrine_patisserie')); }
    // coin chaud, coin musique ou coin vert, au fond du côté de la porte
    const fx = -S * (W - 0.45), chaud = K === 2 && met('poele_refuge', fx, -D + 0.45); if (chaud) { reserve('fond', fx - 0.4, fx + 0.4, 0, h); reserve(g, -D, -D + 0.9, 0, h); met('seau_charbon', fx + S * 0.55, -D + 0.32); met('fauteuil', -S * (W - 0.5), -D + 1.6, { yaw: PI, ...assis('Se chauffer au poêle') }); }
    else if (K === 0 && N === 0) met('contrebasse', fx, -D + 0.5, { yaw: S * 0.5, action: ['essayer', 'Pincer une corde'] }); else if (K === 0 && N === 1 && met('tonneau_bois', fx, -D + 0.45, { s: 0.8 })) sur('gramophone', fx, -D + 0.45, TONNEAU * 0.8, { yaw: S * 0.5, action: ['essayer', 'Remonter le gramophone'] }); else verdure(fx, -D + 0.45);
    if (W > 2.75 && (K === 1 || (K === 0 && N === 2))) met('baby_foot', -S * (W - 0.95), 0.1, { yaw: PI / 2, action: ['essayer', 'Faire une partie'] });
    // banquette face à la porte, tables devant
    const nappe = K === 1 || K === 2 || N === 2, table = nappe ? 'table_nappe' : 'gueridon', chaise = K === 3 ? 'chaise_terrasse' : 'chaise_bistrot', e = nappe ? 0.7 : 0.6, z0 = zc + 1.12, nb = Math.max(0, Math.floor(D - 0.08 - z0)); for (let i = 0; i < nb; i++) met('banquette_cafe', S * (W - 0.01), z0 + i + 0.5, { yaw: -S * PI / 2, teinte: etoffe, ...assis('S’installer sur la banquette') }); if (nb) reserve(d, z0, z0 + nb, 0, 1.25);
    const attable = (a: number, b: number, C: readonly (readonly [number, number])[]) => { if (!met(table, a, b, nappe ? { teinte: etoffe } : { yaw: doux(0, 6) })) return; if (!nappe) sur(k.choix(K === 3 ? ['theiere_dunes', 'theiere_service'] : ['pichet_verres', 'cafetiere', 'bouquet']), a, b, haut('gueridon'), { yaw: doux(0, 6), s: 0.85 }); for (const [u, v] of C) met(chaise, a + u * e, b + v * e, { yaw: atan2D(-u, -v) + doux(-0.2, 0.2), ...assis('S’attabler') }); };
    for (let i = 0, n = nb > 1 ? 2 : 1; i < n; i++) attable(S * (W - 1.0), nb > 1 ? z0 + 0.5 + i * (nb - 0.95) : z0 + 0.55, [[-S, 0]]);
    for (const [a, b] of [[-S * (W - 0.62), 0.1], [-S * (W - 0.62), 1.6], [-S * (W - 0.62), D - 0.75], [-S * 0.1, 0.55], [S * 0.1, D - 0.75]] as const) attable(a, b, ([[0, 1], [0, -1], [S, 0]] as const).slice(0, k.chance(0.4) ? 3 : 2));
    met('ardoise_menu', -P.porteU + S * 0.95, D - 0.35, { yaw: PI, action: ['lire', 'Lire le menu'] }); for (const v of [-1, 1]) decor('tapis_passage', -S * 0.3, 0.35 + v * 0.55, { y: TAPIS, teinte: etoffe, ech: [1.7, 1, 1.1] });
    // murs
    const zb = z0 + nb / 2; if (K === 0) orne('miroir_bistrot', d, zb, 1.4); if (K === 1) { orne('roue_barre', d, zb, 1.5); orne('bouee_couronne', g, 0.4, 1.45); orne('hublot_miroir', g, -1.2, 1.55); } if (K === 2) { orne('skis', g, 0.3, 0.3); orne('raquettes_neige', d, zb - 0.6, 1.4); orne('chalet_coucou', d, zb + 0.3, 1.65); orne('cloche_vache', g, 1.0, 1.6); } if (K === 3) { orne('miroir_soleil', d, zb, 1.55); orne('casseroles', g, -0.8, 1.6); orne('cigale_faience', g, 0.8, 1.65); }
    orne('ardoise_murale', 'fond', -S * 0.3, 1.35, { action: ['lire', 'Lire l’ardoise du jour'] }); orne('portemanteau', 'rue', -P.porteU - S * 0.95, 1.65); orne(affiches[0], g, 0.9, 1.4); orne(affiches[1], d, z0 - 0.5, 1.4); orne(affiches[2], g, -0.6, 1.4); orne('barometre', 'fond', -S * 1.3, 1.6);
  } else if (P.usage === 'epicerie') {
    const x = S * Math.max(0, W - 1.15), z = -D + 1.5, hc = haut('comptoir_bois'), rayon = (a: number, b: number, yaw: number) => { const vert = k.chance(K === 0 ? 0.25 : 0.15); return met(vert ? 'rayon_epicerie' : 'rayon_bocaux', a, b, { yaw, ...(vert ? {} : { teinte: bois }), action: ['fouiller', 'Fouiller le rayon', 'conserve'] }); };
    const nr = Math.floor((P.w - 0.06) / 1.25); for (let a = 0; a < nr; a++) rayon((a - (nr - 1) / 2) * 1.25, -D + 0.22, 0); reserve('fond', -W, W, 0, 2.15);
    if (met('comptoir_bois', x, z, { teinte: bois })) { sur('caisse_enregistreuse', x + S * 0.5, z, hc, { action: ['lire', 'Lire le cahier des crédits'] }); sur('balance_plateaux', x - S * 0.05, z, hc, { action: ['essayer', 'Peser quelque chose'] }); sur('bocaux_comptoir', x - S * 0.56, z + 0.08, hc, { action: ['ramasser', 'Prendre un bonbon'] }); }
    if (W > 2.5) { const v = x - S * 1.5; if (K < 2) met('vitrine_patisserie', v, z, { action: ['ramasser', 'Choisir un gâteau', 'pain'] }); else if (met('tonneau_bois', v + S * 0.25, z)) sur('panier_oeufs', v + S * 0.25, z, TONNEAU); }
    for (let b = z + 1.05; b < D - 0.65; b += 1.25) rayon(S * (W - 0.22), b, -S * PI / 2); reserve(d, z + 0.35, D, 0, 2.15); met('presentoir_pain', -S * (W - 0.26), z + 0.7, { yaw: S * PI / 2, action: ['ramasser', 'Prendre une baguette', 'pain'] });
    if (K >= 2 || N === 1) decor('jambons', x, z - 0.4, { y: h }); if (K < 2) decor('suspension_email', x, z, { y: h, teinte: email });
    // îlot : un tonneau et des cageots, à hauteur de main
    const ix = -S * 0.15, iz = z + 1.7; if (met('tonneau_bois', ix, iz)) { const quoi = k.choix(['panier_oeufs', 'huche_pain', ...souvenirs]); sur(quoi, ix, iz, quoi === 'huche_pain' ? 0.88 /* plus large que le fond : elle porte sur les douves */ : TONNEAU, { yaw: doux(0, 6) }); for (const e of [-0.6, 0.6]) if (met('cageot', ix + e, iz + doux(-0.05, 0.05), { yaw: doux(-0.12, 0.12), action: ['ramasser', 'Prendre un fruit', 'pomme'] })) sur('cageot', ix + e, iz, haut('cageot'), { yaw: doux(-0.2, 0.2) }); }
    met('sac_farine', -S * (W - 0.45), D - 0.4, { yaw: doux(-0.2, 0.2) }); met('sac_farine', -S * (W - 0.4), z + 1.75, { yaw: PI / 2 + doux(-0.2, 0.2) }); met('cageot', -S * (W - 0.3), 1.2, { yaw: PI / 2, action: ['ramasser', 'Prendre un fruit', 'pomme'] }); verdure(S * (W - 0.4), D - 0.4);
    if (K >= 2) for (const e of [-0.2, 0.1]) orne('ail_tresse', g, z + e, 1.45); orne(K === 1 ? 'bouee_couronne' : K === 2 ? 'cloche_vache' : K === 3 ? 'casseroles' : 'barometre', g, z + 0.7, 1.85); orne('ardoise_murale', g, D - 1.4, 1.3, { s: 0.85, action: ['lire', 'Lire les prix'] }); orne(affiches[0], g, D - 0.6, 1.4); orne(affiches[1], 'rue', S * 1.2, 1.4); orne('horloge_quai', g, 0.1, 1.75);
  } else if (P.usage === 'poste') {
    const z = -D + borne(P.d * 0.36, 1.6, 2.0), hc = haut('comptoir_bois'), be = Math.min(D - 1.7, z + 1.5);
    for (let a = W - 0.72; a > -W + 1.5; a -= 1.41) met('guichet_poste', S * a, z, { action: ['poster', 'Remettre une lettre au guichet'] }); for (let a = -W + 0.6; a <= W - 0.5; a += 1.14) orne('casier_tri', 'fond', a, 1.3 /* au-dessus du lambris et de ce qui est posé sur le comptoir */, { action: ['fouiller', 'Chercher une lettre à son nom'] });
    if (met('comptoir_bois', S * (W - 0.92), -D + 0.32, { teinte: bois, ech: [1, 1, 0.85] })) { sur('machine_ecrire', S * (W - 1.3), -D + 0.36, hc, { action: ['essayer', 'Taper une adresse'] }); sur('pese_lettres', S * (W - 0.7), -D + 0.36, hc); } met('colis', -S * (W - 0.4), -D + 0.35, { yaw: doux(-0.2, 0.2) }); met('colis', -S * (W - 1.05), -D + 0.35, { yaw: doux(-0.3, 0.3), s: 0.85 });
    // côté public : écritoire, bancs, boîte
    if (met('comptoir_bois', -S * (W - 0.3), be, { yaw: S * PI / 2, teinte: bois, ech: [0.85, 1.05, 0.85], action: ['poster', 'Écrire une carte postale'] })) { sur('livres', -S * (W - 0.24), be - 0.4, hc * 1.05, { yaw: S * PI / 2 }); sur(k.choix(['bouquet', ...souvenirs]), -S * (W - 0.28), be + 0.42, hc * 1.05); }
    for (const b of [z + 1.3, z + 3.15]) met('banc_quai', S * (W - 0.36), b, { yaw: -S * PI / 2, ...assis('Attendre son tour') }); met('boite_postale', S * (W - 0.35), D - 0.3, { yaw: PI, action: ['poster', 'Glisser une carte postale'] }); verdure(-S * (W - 0.4), D - 0.4); met('valises', S * (W - 1.2), D - 0.4, { yaw: PI + doux(-0.2, 0.2) });
    const l = D - 0.1 - (z + 0.45); if (l > 1) for (let i = 0, n = Math.max(1, Math.round(l)); i < n; i++) decor('tapis_passage', borne(-P.porteU, -W + 0.5, W - 0.5), z + 0.45 + (i + 0.5) * l / n, { y: TAPIS, teinte: etoffe, ech: [1, 1, l / n] });
    orne('horloge_quai', d, z + 0.75, 1.75); orne('carte_murale', d, z + 1.7, 1.3, { action: ['lire', 'Chercher un bourg sur la carte'] }); orne('cadre_avis', g, z + 0.6, 1.4, { action: ['lire', 'Lire l’avis au public'] }); orne('avis_detective', g, z + 1.1, 1.45, { action: ['lire', 'Lire l’avis de recherche'] }); orne(affiches[0], g, z + 1.8, 1.38); orne('barometre', d, z + 2.8, 1.65); orne(affiches[1], 'rue', S * 1.3, 1.4); orne(K === 2 ? 'raquettes_neige' : K === 1 ? 'hublot_miroir' : K === 3 ? 'cigale_faience' : affiches[2], g, D - 0.6, 1.45);
  } else {
    // chœur surélevé, fond habillé, allée de laine
    const pr = borne(P.d * 0.32, 1.5, 3), n = Math.max(1, Math.round(P.w)), e0 = 0.16, za = -D + Math.min(pr / 2, 1.1), z0 = -D + pr; for (let i = 0; i < n; i++) k.pose('estrade', -W + (i + 0.5) * P.w / n, -D + pr / 2, { ech: [P.w / n, 1, pr], teinte: K === 2 ? '#7a5533' : K === 1 ? '#a89a80' : '#8f7350', ombre: false, usure: 0.3 });
    if ((K === 0 || (K === 3 && N !== 1)) && h > 3) decor('retable', 0, -D + 0.07, { y: e0, teinte: bois }); /* devant la corniche */ else auMur('croix_tenture', 'fond', 0, e0, { teinte: etoffe, ...(h < 2.75 ? { s: (h - 0.3) / 2.5 } : h > 4.5 ? { s: 1.4 } : {}) }); reserve('fond', -1.25, 1.25, 0, h);
    if (met('autel', 0, za, { y: e0 })) { const y = e0 + haut('autel'); for (const e of [-0.55, 0.55]) sur('bouquet', e, za, y, { s: 0.9 }); sur('bougies', 0.22, za, y, { action: ['allumer', 'Allumer un cierge'] }); }
    for (const e of [-1, 1]) met('porte_cierges', e * Math.min(1.35, W - 0.4), za, { y: e0, ...(e < 0 ? { action: ['allumer', 'Allumer un cierge'] as [Geste, string] } : {}) });
    met('lutrin', S * Math.min(1.25, W - 0.45), z0 + 0.35, { action: ['lire', 'Tourner la page'] }); met('harmonium', -S * (W - 0.42), z0 + 0.75, { yaw: S * PI / 2, action: ['essayer', 'Jouer un accord'] }); met('benitier', -P.porteU + S * 0.95, D - 0.35, { yaw: PI });
    const l = D - 0.35 - z0; for (let i = 0, q = Math.max(1, Math.round(l)); i < q; i++) decor('tapis_passage', 0, z0 + (i + 0.5) * l / q, { y: TAPIS, teinte: etoffe, ech: [0.95, 1, l / q] });
    const lb = borne((W - 0.62) / 1.6, 0.6, 1); for (let b = z0 + 0.95; b < D - 0.55; b += 0.98) for (const e of [-1, 1]) met('banc_chapelle', e * (0.55 + 0.8 * lb), b, { yaw: PI, ech: [lb, 1, 1], ...assis('S’asseoir en silence') });
    met('cloche_chapelle', -S * (W - 0.4), D - 0.45, { yaw: PI, action: ['essayer', 'Sonner la cloche'] }); if (K === 1 && h > 2.9) { const ye = Math.min(h, 3.4); decor('ex_voto', 0, z0 + 0.6, { y: ye, teinte: etoffe, yaw: PI / 2 }); if (h - ye > 0.05) decor('poutre', 0, z0 + 0.6, { y: h, ech: [0.02, (h - ye) / 0.16, 0.13], teinte: '#2a2624' }); }
    for (const m of ['droite', 'gauche'] as const) { const nb = Math.max(2, Math.round(P.d / 3)), votif = ([['cadre_lac', 'cadre_cols'], ['bouee_couronne', 'cadre_lac', 'hublot_miroir'], ['raquettes_neige', 'cadre_cols'], ['miroir_soleil', 'cadre_lac']] as const)[K]; for (let i = 0; i < nb; i++) { const t = -D + (i + 0.5) * P.d / nb; orne('applique', m, t - 0.7, 1.7); orne(votif[i % votif.length]!, m, t + 0.45, 1.5); } }
    // une nef haute : entraits de bois et cordon peint, pour que le mur ne monte pas d'un trait jusqu'au toit
    if (h > 4) { for (let i = 0, q = Math.max(2, Math.round(P.d / 2.6)); i < q; i++) decor('poutre', 0, -D + (i + 0.5) * P.d / q, { y: 4.45, ech: [P.w, 1.2, 1.2], teinte: K === 1 ? '#7d6a50' : '#4e3520' }); for (const m of MURS) garnir('corniche', m, 2.72, 2.82, 0.1, etoffe, true); }
  }
  if (!chapelle) { for (const m of ['droite', 'gauche'] as const) for (const t of [-0.4, 0.55]) orne('applique', m, D * t, 1.75); if (!trous.fond.length) orne('porte_reserve', 'fond', -S * (W - 0.6), 0, { teinte: bois }); }
  if (!k.objets.length) return; for (const o of k.objets) { o.depot = 4; o.usure *= 0.35; } // dedans, ni neige ni mousse
  out.objets.push(...k.objets); out.traces.push(...k.traces.filter((t) => t.genre === 'contact')); out.scenes.push({ cle: 'piece:' + P.usage, recit: RECITS[P.usage][K], x: P.x, z: P.z, yaw: atan2D(c.fx, c.fz) });
}
export function salle(id: string, P: Piece, graine: number, biome: Biome): HabillageLieu { const out: HabillageLieu = { id, objets: [], traces: [], scenes: [], manoeuvre: { disque: null, passages: [], balaye: [] } }; meubler({ id, role: 'rue', x: P.x, z: P.z, y: P.y, r: 8, biome, graine, voies: [], murs: [], pleins: [], reserves: [], acces: [], bords: [], sol: () => P.y, eau: null }, P, out); return out; }
