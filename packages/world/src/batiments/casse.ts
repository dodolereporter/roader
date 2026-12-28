/**
 * La casse automobile. Un convoi entre par un portail, contourne l'îlot central et ressort par l'autre sans marche arrière.
 * Devant : bureau, accueil et pièces sous appentis. Îlot : épaves fouillables au sol, puis racks. Flancs : pièces triées d'un côté, carcasses
 * empilées de l'autre. Fond : hangar-atelier, presse, grue et montagne de ferraille.
 */
import type { MOTEURS } from '../../../content/src/mecanique.ts';
import { clamp } from '../noise.ts';
import { Chantier, choix, existe, fiche, PI, sinCos, teinte } from './outils.ts';
import type { Cadre, Epave, Objet, PieceEpave, Plan, Teinte, Terrain, Vehicule } from './types.ts';

/** Dimensions de la parcelle, clôture comprise. `RECUL` : bande libre entre la clôture et la chaussée. */
export const CASSE = { w: 70, d: 59, recul: 8, demiVoie: 3.2, portail: 7 } as const;
export const COULEURS = ['#c9c1ab', '#8f3a2c', '#46677c', '#4f6b58', '#b98a34', '#7d8580', '#b7b4aa', '#5d3f35', '#2f4452', '#a86a45', '#d3cbb6', '#6f7a4a'].map(teinte), TOLES = ['#9aa09f', '#7f8a86', '#8d8577', '#6d7f86', '#a19c8c'].map(teinte), CONTENEURS = ['#8a3f2c', '#2f566b', '#54705d', '#a5823c'].map(teinte);

type Moteur = keyof typeof MOTEURS;
/** Ce que chaque épave peut réellement contenir : mêmes clés que la mécanique du jeu. */
export const VEHICULES: Record<Vehicule, { label: string; long: number; larg: number; haut: number; /** centre du modèle selon sa longueur */ dz: number; cale: number; moteurs: Moteur[]; boites: string[]; pneus: string[]; freins: string[]; radiateurs: string[] }> = {
  mini: { label: 'Petite citadine', long: 3.36, larg: 1.5, haut: 1.4, dz: 0, cale: -0.02, moteurs: ['quatre11', 'quatre11', 'bicylindre'], boites: ['quatre'], pneus: ['mini'], freins: ['tambours'], radiateurs: ['petit'] },
  utilitaire: { label: 'Fourgon', long: 4.6, larg: 1.95, haut: 2.3, dz: 0, cale: -0.06, moteurs: ['quatre16', 'diesel21', 'turbo25'], boites: ['cinq', 'cinqCourte'], pneus: ['route', 'crampons', 'neige'], freins: ['tambours', 'disques'], radiateurs: ['moyen'] },
  pickup: { label: 'Pick-up', long: 4.7, larg: 1.9, haut: 1.8, dz: 0, cale: -0.06, moteurs: ['diesel21', 'turbo25', 'quatre16'], boites: ['cinqCourte', 'cinq'], pneus: ['crampons', 'route'], freins: ['disques', 'tambours'], radiateurs: ['moyen'] },
  sport: { label: 'Sportive', long: 4.05, larg: 1.6, haut: 1.25, dz: -0.1, cale: -0.02, moteurs: ['six30', 'quatre16'], boites: ['six', 'cinq'], pneus: ['sport', 'route'], freins: ['renforces', 'disques'], radiateurs: ['grand', 'moyen'] },
  camion: { label: 'Camion ancien', long: 6.0, larg: 2.15, haut: 2.93, dz: -0.1, cale: -0.08, moteurs: ['camion60', 'turbo25'], boites: ['huitCamion'], pneus: ['camion'], freins: ['air', 'renforces'], radiateurs: ['grand'] },
  bus: { label: 'Minibus', long: 4.8, larg: 1.95, haut: 2.1, dz: 0, cale: -0.06, moteurs: ['quatre16', 'diesel21'], boites: ['cinq'], pneus: ['route', 'neige'], freins: ['tambours', 'disques'], radiateurs: ['moyen'] },
};
/** Passage libre à pied garanti autour d'une épave fouillable. */
export const DEGAGEMENT = 1.2;

/** Pose une épave fouillable ; `a` : lacet local de l'avant du véhicule. */
export function epaveAuSol(k: Chantier, id: string, v: Vehicule, x: number, z: number, a: number): Epave | null {
  const f = VEHICULES[v], r = k.r; if (!existe('epave_' + v)) return null; const corps = k.rect(x, z, f.larg, f.long, a); if (!k.libre(corps, DEGAGEMENT, true)) return null;
  const [X0, Z0] = k.m(x, z), yaw = k.yaw(a), [s, c] = sinCos(yaw), X = X0 - s * f.dz, Z = Z0 - c * f.dz, cales = r() < 0.42, [tg, rl] = k.pente(X, Z, yaw, 1.2), y = k.t.sol(X, Z) + (cales ? f.cale : -0.05), t = choix(r, COULEURS), age = 0.35 + r() * 0.6;
  const au = (lx: number, lz: number): { x: number; z: number } => ({ x: X0 + lx * c + lz * s, z: Z0 - lx * s + lz * c }), P: PieceEpave[] = [], moteur = choix(r, f.moteurs), et = (b = 0) => clamp(Math.round((0.12 + (1 - age) * 0.5 + r() * 0.35 + b) * 100) / 100, 0.05, 0.92);
  const autre = () => (r() < 0.22 ? choix(r, COULEURS) : t), pc = (slot: PieceEpave['slot'], label: string, lx: number, ly: number, lz: number, o: Partial<PieceEpave> = {}) => { P.push({ id: `${id}:${slot}`, slot, label, etat: et(), ...au(lx, lz), y: y + ly, ...o }); };
  const L = f.long / 2, W = f.larg / 2, m = 'epave_' + v;
  if (r() < 0.86) pc('capot', 'Capot', 0, f.haut * 0.6, L - 0.7, { modele: m + '_capot', teinte: autre() });
  if (r() < 0.84) pc('porteG', 'Porte gauche', -W, f.haut * 0.5, L * 0.18, { modele: m + '_porteG', teinte: autre() }); if (r() < 0.84) pc('porteD', 'Porte droite', W, f.haut * 0.5, L * 0.18, { modele: m + '_porteD', teinte: autre() });
  if (r() < 0.62) pc('moteur', 'Moteur', 0, f.haut * 0.4, L - 0.6, { modele: m + '_moteur', technique: moteur }); if (!cales) pc('roues', 'Roues', W, 0.3, L * 0.6, { modele: m + '_roues', technique: choix(r, f.pneus) });
  for (const [q, l, lx, lz, p] of [['aileG', 'Aile avant gauche', -W, L * 0.75, 0.45], ['aileD', 'Aile avant droite', W, L * 0.75, 0.45], ['pareChocs', 'Pare-chocs', 0, L, 0.5], ['siege', 'Siège', -W * 0.45, 0, 0.55], ['toit', 'Toit', 0, -L * 0.1, 0.2]] as const) if (r() < p) pc(q, l, lx, q === 'toit' ? f.haut : 0.6, lz, q === 'siege' ? {} : { teinte: t });
  if (r() < 0.5) pc('radiateur', 'Radiateur', 0, 0.5, L - 0.2, { technique: choix(r, f.radiateurs) }); if (r() < 0.4) pc('boite', 'Boîte de vitesses', 0, 0.4, L * 0.3, { technique: choix(r, f.boites) }); if (r() < 0.45) pc('freins', 'Freins', W, 0.3, -L * 0.6, { technique: choix(r, f.freins) });
  const e: Epave = { id, vehicule: v, x: X, y, z: Z, yaw, ...(tg ? { tangage: tg } : {}), ...(rl ? { roulis: rl } : {}), usure: age, long: f.long, larg: f.larg, haut: f.haut, pose: cales ? 'cales' : 'roues', teinte: t, capot: r() < 0.5 ? 1 : r() * 0.12, porteG: r() < 0.35 ? 0.25 + r() * 0.5 : 0, porteD: r() < 0.35 ? 0.25 + r() * 0.5 : 0, pieces: P, postes: [au(0, L + 0.7), au(-W - 0.7, L * 0.18), au(W + 0.7, L * 0.18)] };
  k.epave(e); k.reserver(corps, m); k.solide(corps, y + 0.12, f.haut * 0.62, 'epave'); k.solide(k.rect(...((): [number, number] => { const [sa, ca] = sinCos(a); return [x - sa * L * 0.18, z - ca * L * 0.18]; })(), f.larg * 0.86, f.long * 0.5, a), y + f.haut * 0.62, f.haut * 0.36, 'epave'); return e;
}
export const vehiculesPresents = (): Vehicule[] => (Object.keys(VEHICULES) as Vehicule[]).filter((v) => existe('epave_' + v));

/** Tout ce qui se dessine d'une épave : le corps et les pièces encore en place. `prises` : identifiants de pièces déjà récupérées. */
export function objetsEpave(e: Epave, prises: ReadonlySet<string> = new Set()): Objet[] {
  const base = { x: e.x, y: e.y, z: e.z, yaw: e.yaw, usure: e.usure, ...(e.tangage ? { tangage: e.tangage } : {}), ...(e.roulis ? { roulis: e.roulis } : {}) }, m = 'epave_' + e.vehicule, o: Objet[] = [{ ...base, modele: m, teinte: e.teinte }]; if (e.pose === 'cales') o.push({ ...base, modele: m + '_cales' });
  for (const p of e.pieces) { if (!p.modele || prises.has(p.id)) continue; const f = fiche(p.modele); if (!f) continue; const q: Objet = { ...base, modele: p.modele, ...(p.teinte ? { teinte: p.teinte } : {}) };
    if (f.p) { const ouvre = f.o ?? 1; q.charniere = { p: f.p as unknown as [number, number, number], axe: p.slot === 'capot' ? 'x' : 'y', a: p.slot === 'capot' ? (f.b[2]! + f.b[5]! > 0 ? -1 : 1) * ouvre * e.capot : p.slot === 'porteG' ? ouvre * e.porteG : p.slot === 'porteD' ? -ouvre * e.porteD : 0 }; } o.push(q); }
  return o;
}

/** Clôture d'un segment droit, au plus près de travées de 2,5 m. Le côté lisse regarde dehors. */
export function cloture(k: Chantier, x0: number, z0: number, x1: number, z1: number, dehors: number, modeles: readonly string[], fin = true) {
  const dx = x1 - x0, dz = z1 - z0, L = Math.sqrt(dx * dx + dz * dz), n = Math.max(1, Math.round(L / 2.5)); if (L < 0.6) return; const e = L / n / 2.5, u = dx / L, v = dz / L;
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = x0 + dx * t, z = z0 + dz * t, a = k.sol(x0 + dx * i / n, z0 + dz * i / n), b = k.sol(x0 + dx * (i + 1) / n, z0 + dz * (i + 1) / n), m = choix(k.r, modeles); k.poser(m, x, z, { yaw: dehors, ech: [e, 1, 1], libre: true, solide: false, y: Math.max(a, b) - 0.02, teinte: choix(k.r, TOLES), usure: 0.45 + k.r() * 0.5 }); }
  const m = k.rect((x0 + x1) / 2, (z0 + z1) / 2, Math.abs(u) > Math.abs(v) ? L : 0.2, Math.abs(u) > Math.abs(v) ? 0.2 : L); const ys = [0, 0.25, 0.5, 0.75, 1].map((t) => k.sol(x0 + dx * t, z0 + dz * t)), lo = Math.min(...ys); k.solide(m, lo - 0.3, Math.max(...ys) - lo + 2.5, 'cloture'); k.reserver(m, 'clôture');
  if (fin) k.poser('poteau_cloture', x1, z1, { yaw: dehors, libre: true, solide: false });
}

/** Plan complet. `c` : milieu de la clôture sur rue, axe vers le fond ; le terrain fourni est déjà terrassé. */
export function planCasse(c: Cadre, t: Terrain, id: string, graine: number): Plan {
  const k = new Chantier(c, t, id, 'casse', graine, graine & 1 ? 1 : -1), r = k.r, W = CASSE.w / 2, D = CASSE.d, xv = 24, h = CASSE.demiVoie, P = k.plan; P.emprise = { x0: -W, z0: -CASSE.recul, x1: W, z1: D }; const S = k.sens;
  // lacets locaux : 0 regarde le fond, PI la rue, PI/2 la droite (avant miroir)
  const FOND = 0, RUE = PI, DR = PI / 2, GA = -PI / 2, V = vehiculesPresents(), petits = V.filter((v) => v !== 'camion');
  k.surface('cour', 0, D / 2, CASSE.w - 0.3, D - 0.3);
  const bord = (x: number) => { let z = -1; while (z > -CASSE.recul - 9) { const [a, b] = k.m(x, z), q = t.route(a, b, 30); if (q && q.dist <= q.demi + 0.3) break; z -= 0.5; } return z; }, za = bord(-xv), zs = bord(xv);
  k.voie([[-xv, za], [-xv, 42], [xv, 42], [xv, zs]], h, 14); for (const [x, z] of [[-xv, za], [xv, zs]] as const) k.surface('gravier', x, z / 2 + 0.3, CASSE.portail + 2.4, -z + 1.2);
  // --- clôture, portails, enseigne
  const cl = ['cloture_tole', 'cloture_tole', 'cloture_tole2', 'cloture_tole'], bt = r() < 0.4 ? ['cloture_beton'] : cl, g = CASSE.portail / 2 + 0.15;
  cloture(k, -W, 0, -xv - g, 0, RUE, bt, false); cloture(k, -xv + g, 0, xv - g, 0, RUE, bt, false); cloture(k, xv + g, 0, W, 0, RUE, bt); cloture(k, W, 0, W, D, DR, cl); cloture(k, W, D, -W, D, FOND, cl); cloture(k, -W, D, -W, 0, GA, cl);
  const vt = choix(r, CONTENEURS);
  for (const s of [-1, 1]) { for (const q of [-1, 1]) { k.poser('pilier_portail', s * xv + q * g, 0, { yaw: RUE, libre: true, genre: 'cloture', usure: 0.6 }); }
    // vantaux rabattus contre la clôture, côté cour : le passage reste entier
    for (const q of [-1, 1]) { const x = s * xv + q * (g + 0.05), o = k.poser('vantail', x, 0.32, { yaw: q * S > 0 ? 0 : PI, libre: true, solide: false, teinte: vt, usure: 0.6 }); if (o) k.reserver(k.rect(x + q * 1.65, 0.32, 3.4, 0.35), 'vantail'); if (o) k.solide(k.rect(x + q * 1.65, 0.32, 3.3, 0.12), o.y + 0.1, 2.0, 'cloture'); } }
  k.poser('enseigne_casse', -xv + g + 5.2, -3.0, { yaw: DR, usure: 0.55, solide: false }); for (const s of [-1, 1]) { const [x, z] = [-xv + g + 5.2, -3.0 + s * 2.1]; k.solide(k.rect(x, z, 0.3, 0.3), k.sol(x, z), 5.4, 'objet'); }
  k.poser('panneau_entree', -xv + g + 1.0, -0.9, { yaw: RUE }); k.poser('panneau_sortie', xv - g - 1.0, 1.1, { yaw: FOND }); k.poser('panneau_pas', -xv + g + 0.8, 3.0, { yaw: RUE }); 
  // --- accueil : bureau dos à la clôture, porte vers la cour ; aire de réception ; pièces lourdes sous appentis
  const bu = k.poser('bureau_prefab', -10.6, 2.1, { yaw: FOND, solide: false, usure: 0.55 });
  if (bu) { for (const [x, z, w, d, y, hh] of [[0, -1.2, 6, 0.12, 0, 2.95], [-2.95, 0, 0.12, 2.5, 0, 2.95], [2.95, 0, 0.12, 2.5, 0, 2.95], [-2.6, 1.2, 0.8, 0.12, 0, 2.95], [0.88, 1.2, 4.24, 0.12, 0, 2.95], [0, 0, 6, 2.5, 0, 0.42], [0.7, 0.1, 1.9, 0.55, 0.42, 1.0], [-1.55, -0.83, 1.4, 0.5, 0.42, 1.75], [-1.72, 1.5, 1.1, 0.4, 0, 0.16], [-1.72, 1.75, 1.1, 0.3, 0, 0.3]] as const) k.boite(bu, x, y, z, w, hh, d); k.porteDe(bu, -1.725, 0.42, 1.95, 0.95, 2.08); }
  k.poser('panneau_reglement', -5.9, 3.4, { yaw: FOND }); k.lampe(-10.6, 3.9, 2.6, 10); k.reserver(k.rect(-9.5, 9.6, 17, 8.6), 'accueil');
  const au = k.poser('auvent_pieces', 5.4, 2.0, { yaw: FOND, solide: false, teinte: choix(r, TOLES), usure: 0.7 }); if (au) { k.boite(au, 0, 0, -1.36, 6, 2.4, 0.1); for (const s of [-1, 1]) k.boite(au, s * 3.06, 0, -0.2, 0.1, 2.2, 2.2); for (const x of [-3, 0, 3]) k.boite(au, x, 0, 1.3, 0.12, 2.8, 0.12); k.boite(au, 0, 2.6, 0.1, 6.4, 0.12, 3.0, 'mur'); }
  for (const x of [-1.42, 1.42]) k.poser('etagere_moteurs', 5.4 + x, 1.35, { yaw: FOND, libre: true, usure: 0.6 }); k.poser('ecriteau_moteurs', 9.0, 3.2, { yaw: FOND }); k.poser('futs', 10.1, 1.3, { yaw: FOND, usure: 0.8 }); k.poser('pile_capots', 12.4, 1.5, { yaw: 0.1, usure: 0.7 }); k.poser('palette', 14.6, 1.2, { yaw: 0.2 }); k.poser('cube_ferraille', 16.8, 1.7, { yaw: 0.15, usure: 0.7 });
  for (let i = 0; i < 3; i++) k.place(2.2 + i * 3, 9.6, RUE, 6); k.reserver(k.rect(5.2, 9.6, 9.4, 7), 'places');
  // --- îlot : quatre files d'épaves au sol, nez vers l'allée ; double rack au milieu
  let n = 0; const file = (x: number, nez: number) => { let z = 16.4 + r() * 0.4; while (z < 36) { let v = choix(r, x < -12 || x > 12 ? V : petits); if (v === 'camion' && (n % 5 || z > 30)) v = choix(r, petits); const f = VEHICULES[v], pas = f.larg / 2 + 0.05; const xx = x + (nez === GA ? 1 : -1) * f.long / 2, zz = z + pas, w = r(), vide = w < 0.07; if (!vide && epaveAuSol(k, `epave:${id}:${n}`, v, xx, zz, nez + (r() - 0.5) * 0.10)) n++; z = zz + pas + DEGAGEMENT + 0.35 + r() * 0.5; } };
  file(-19.6, GA); file(19.6, DR); file(-12.4 + 0.5, GA); file(12.4 - 0.5, DR);
  const T = r() < 0.5 ? 7 : 6, z0 = 26 - T * 1.225; for (const s of [-1, 1]) { const x = s * 2.35; // travées le long de z, voitures perpendiculaires
    for (let i = 0; i < T; i++) { const z = z0 + (i + 0.5) * 2.45; k.poser('rack_travee', x, z, { yaw: s * S > 0 ? DR * S : GA * S, libre: true, solide: false, usure: 0.75 });
      for (const [e, y] of [[0, 0.40], [1, 2.08], [2, 3.76]] as const) { if (r() < (e === 2 ? 0.34 : 0.1)) continue; const v = choix(r, petits), hmax = e === 2 ? 9 : 1.55; if (!existe(`epave_${v}_pile`)) continue; const f = VEHICULES[v], haut = f.haut - 0.25 > hmax; k.poser(haut ? `epave_${v}_ecrasee` : `epave_${v}_pile`, x, z, { yaw: r() < 0.5 ? DR : GA, dy: y, libre: true, solide: false, teinte: choix(r, COULEURS), usure: 0.55 + r() * 0.4 }); } }
    const zf = s * S > 0 ? z0 : z0 + T * 2.45; k.poser('rack_fin', x, zf, { yaw: DR, libre: true, solide: false, usure: 0.75 });
    const q = k.rect(x, z0 + T * 1.225, 4.6, T * 2.45 + 0.2); k.solide(q, k.sol(x, 26) - 0.3, 5.4, 'objet'); k.reserver(q, 'rack'); }
  // --- flanc gauche : pièces triées, du pneu à la porte
  const tri = (m: string, x: number, z: number, a = DR, o = {}) => k.poser(m, x, z, { yaw: a, usure: 0.5 + r() * 0.4, ...o });
  tri('ecriteau_pneus', -29.2, 5.2); tri('tas_pneus', -31.6, 8.3, r() * 6); tri('pile_pneus', -34.0, 11.8, DR); tri('pile_pneus', -34.0, 14.2, DR); tri('pile_pneus_pl', -32.4, 13.0, 0.2); tri('tas_pneus', -31.7, 17.4, r() * 6);
  tri('ecriteau_jantes', -29.2, 20.6); for (let i = 0; i < 3; i++) tri('bac_jantes', -33.9, 21.6 + i * 1.7, DR); tri('tas_jantes', -31.3, 23.4, 1);
  tri('ecriteau_portes', -29.2, 27.0); for (let i = 0; i < 3; i++) tri('rangee_portes', -32.4, 28.0 + i * 2.1, FOND); tri('pile_capots', -33.6, 34.4, DR); tri('pile_capots', -31.8, 34.4, DR); tri('palette', -30.0, 34.3, 0.3); tri('futs', -33.8, 37.0, DR); tri('palette', -32.2, 37.0, 0.1);
  tri('conteneur', -31.2, 43.6, FOND, { teinte: choix(r, CONTENEURS), yaw: PI / 2 }); tri('conteneur', -30.7, 57.0 - 1.4, FOND, { teinte: choix(r, CONTENEURS) }); 
  // --- flanc droit : murs de carcasses écrasées, trois à quatre de haut, sur deux rangs
  for (let z = 4.2; z < 39; z += 2.35) { if (r() < 0.06) continue; const nb = 2 + Math.floor(r() * 2.6); let y = 0; for (let e = 0; e < nb; e++) { const v = choix(r, petits), m = `epave_${v}_ecrasee`, f = fiche(m); if (!f) break; k.poser(m, 31.6 + (r() - 0.5) * 0.3, z + (r() - 0.5) * 0.12, { yaw: (r() < 0.5 ? DR : GA) + (r() - 0.5) * 0.05, dy: y - 0.03, libre: true, solide: false, teinte: choix(r, COULEURS), usure: 0.6 + r() * 0.4, suit: e === 0 }); y += f.b[4]! * 0.86; } const q = k.rect(31.6, z, 4.7, 2.0); if (y) { k.solide(q, k.sol(31.6, z) - 0.2, y + 0.3, 'epave'); k.reserver(q, 'pile'); } }
  // --- fond : hangar-atelier, presse, grue et ferraille
  const ha = k.poser('hangar_atelier', -13.5, 52.6, { yaw: RUE, solide: false, teinte: choix(r, TOLES), usure: 0.6, y: Math.max(...[[-7, -4], [7, -4], [7, 4], [-7, 4]].map(([a, b]) => k.sol(-13.5 + a!, 52.6 + b!))) });
  if (ha) { k.boite(ha, 0, 0, -4.5, 15, 4.8, 0.3); for (const s of [-1, 1]) { k.boite(ha, s * 7.5, 0, 0, 0.3, 4.8, 9); } for (const x of [-3.75, 0, 3.75]) k.boite(ha, x, 0, 4.5, 0.22, 4.6, 0.22); k.boite(ha, 0, -0.7, 0, 15.5, 0.82, 9.8, 'sol'); k.boite(ha, 0, 4.7, 0, 15.8, 1.5, 10, 'mur'); k.boite(ha, -6.75, 0.1, -0.6, 0.75, 1.0, 4.2, 'objet'); k.boite(ha, 1.2, 0.1, -3.9, 3.2, 1.0, 0.75, 'objet'); k.boite(ha, -3.7, 0.1, -4.1, 2.2, 1.95, 0.55, 'objet'); k.boite(ha, 6.3, 0.1, -2.6, 0.7, 0.7, 0.7, 'objet'); k.boite(ha, 5.9, 0.1, -3.7, 1.3, 0.9, 0.7, 'objet'); for (const x of [-3.7, 0, 3.7]) k.lampe(-13.5 - x, 52.2, 4.3, 12, [1, 0.86, 0.62], true); k.reserver(k.rect(-13.5, 47.3, 15, 1.2), 'devant'); }
  k.poser('presse', 0.6, 51.6, { yaw: RUE, usure: 0.7 }); k.poser('cube_ferraille', -1.6, 55.4, { yaw: 0.1 }); k.poser('cube_ferraille', 1.0, 55.8, { yaw: PI + 0.1 }); k.poser('cube_ferraille', 3.6, 55.5, { yaw: 0.2 });
  const gr = k.poser('grue_grappin', 12.2, 52.3, { yaw: DR, solide: false, usure: 0.6 }); if (gr) { k.boite(gr, 0, 0, -0.5, 2.9, 2.6, 4.6, 'objet'); }
  k.poser('tas_ferraille', 21.4, 52.2, { yaw: r() * 6, usure: 0.7, libre: true }); k.reserver(k.rect(21.4, 52.2, 8.4, 8), 'ferraille'); k.poser('benne', 31.0, 49.0, { yaw: FOND, teinte: choix(r, CONTENEURS), usure: 0.7 }); k.poser('tas_ferraille2', 30.4, 54.6, { yaw: r() * 6, usure: 0.7 });
  // --- éclairage
  for (const [x, z] of [[-19.4, 14.6], [19.4, 14.6], [0, 38.0]] as const) if (k.poser('mat_projecteur', x, z, { yaw: x ? (x < 0 ? GA : DR) : FOND, solide: false })) { k.solide(k.rect(x, z, 0.3, 0.3), k.sol(x, z), 7.6, 'objet'); k.lampe(x, z, 7.5, 26, [1, 0.84, 0.6]); }
  // menu désordre : jamais dans l'allée ni autour des épaves
  for (let i = 0; i < 26; i++) { const x = (r() - 0.5) * 64, z = 14 + r() * 42, m = choix(r, ['palette', 'futs', 'pile_pneus', 'cube_ferraille', 'pile_capots']); k.poser(m, x, z, { yaw: r() * 6, marge: 1.25, usure: 0.7 }); }
  return P;
}
