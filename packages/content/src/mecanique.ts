/**
 * Compatibilités et limites mécaniques. Aucun « niveau » : tout découle de masses, de couples et d'adhérence.
 * Règle centrale : TOUT se monte sur TOUT (moteurs, boîtes, roues, radiateurs, attelages). Un mariage absurde demande des adaptations
 * et se paie en poids, en place, en chaleur ou en couple bridé ; il n'est jamais refusé.
 * De même, tout véhicule attelle toutes les remorques : trop lourd, il avance au pas, peine en côte et freine mal.
 * Les bêtises se paient : roues trop petites = plus d'adhérence, radiateur trop petit = surchauffe puis panne.
 * Une panne vient toujours d'un choix du joueur, elle s'annonce, et on peut en repartir gratuitement (attendre, verser de l'eau).
 */
export type Baie = 1 | 2 | 3; // petite, moyenne, grande
export type Energie = 'essence' | 'diesel' | 'electrique';
export interface Moteur { label: string; energie: Energie; kw: number; /** couple maximal, N·m */ nm: number; kg: number; baie: Baie; /** besoin de refroidissement, kW */ chaleur: number }
export interface Boite { label: string; /** rapport de première, pont compris */ courte: number; longue: number; nmMax: number; kg: number; energies: Energie[] }
export interface Chassis { label: string; baie: Baie; kg: number; /** masse totale admise du véhicule seul */ ptac: number; nmMax: number; entraxe: 4 | 5 | 6; roueMax: number }
export interface Pneu { label: string; entraxe: 4 | 5 | 6; rayon: number; /** charge admise par roue, kg */ charge: number; sec: number; mouille: number; terre: number; neige: number; kg: number }
export interface Frein { label: string; /** masse totale que les freins tiennent en longue descente */ kgMax: number; kg: number }
export interface Attelage { label: string; /** masse remorquée admise, toute la chaîne comprise */ kgMax: number; kg: number; chassisMin: Baie }
export interface Radiateur { label: string; kw: number; baie: Baie; kg: number }

export const MOTEURS = {
  bicylindre: { label: 'Bicylindre 0,6 L', energie: 'essence', kw: 21, nm: 39, kg: 62, baie: 1, chaleur: 16 },
  quatre11: { label: 'Quatre-cylindres 1,1 L', energie: 'essence', kw: 40, nm: 85, kg: 98, baie: 1, chaleur: 30 },
  quatre16: { label: 'Quatre-cylindres 1,6 L', energie: 'essence', kw: 62, nm: 132, kg: 125, baie: 2, chaleur: 46 },
  diesel21: { label: 'Diesel 2,1 L', energie: 'diesel', kw: 50, nm: 150, kg: 172, baie: 2, chaleur: 40 },
  turbo25: { label: 'Turbo diesel 2,5 L', energie: 'diesel', kw: 84, nm: 255, kg: 215, baie: 2, chaleur: 66 },
  six30: { label: 'Six-cylindres 3,0 L', energie: 'essence', kw: 132, nm: 262, kg: 205, baie: 3, chaleur: 98 },
  camion60: { label: 'Diesel de camion 6,0 L', energie: 'diesel', kw: 135, nm: 620, kg: 480, baie: 3, chaleur: 105 },
  electro60: { label: 'Moteur électrique 60 kW', energie: 'electrique', kw: 60, nm: 210, kg: 70, baie: 1, chaleur: 12 },
} satisfies Record<string, Moteur>;
export const BOITES = {
  quatre: { label: 'Boîte 4 légère', courte: 15.5, longue: 3.9, nmMax: 100, kg: 28, energies: ['essence'] },
  cinq: { label: 'Boîte 5', courte: 17.5, longue: 3.5, nmMax: 180, kg: 38, energies: ['essence', 'diesel'] },
  cinqCourte: { label: 'Boîte 5 courte montagne', courte: 24, longue: 4.3, nmMax: 270, kg: 46, energies: ['essence', 'diesel'] },
  six: { label: 'Boîte 6 renforcée', courte: 19, longue: 2.9, nmMax: 340, kg: 58, energies: ['essence', 'diesel'] },
  huitCamion: { label: 'Boîte 8 de camion', courte: 34, longue: 3.4, nmMax: 800, kg: 165, energies: ['diesel'] },
  reducteur: { label: 'Réducteur électrique', courte: 9.6, longue: 9.6, nmMax: 320, kg: 24, energies: ['electrique'] },
} satisfies Record<string, Boite>;
export const CHASSIS = {
  mini: { label: 'Châssis de citadine', baie: 1, kg: 210, ptac: 1150, nmMax: 220, entraxe: 4, roueMax: 0.31 },
  utilitaire: { label: 'Châssis d’utilitaire', baie: 2, kg: 380, ptac: 2300, nmMax: 340, entraxe: 5, roueMax: 0.4 },
  sport: { label: 'Châssis de sportive', baie: 3, kg: 290, ptac: 1650, nmMax: 420, entraxe: 5, roueMax: 0.35 },
  camion: { label: 'Longerons de camion', baie: 3, kg: 950, ptac: 7500, nmMax: 900, entraxe: 6, roueMax: 0.52 },
} satisfies Record<string, Chassis>;
export const PNEUS = {
  mini: { label: 'Route 4 trous', entraxe: 4, rayon: 0.28, charge: 330, sec: 0.95, mouille: 0.72, terre: 0.6, neige: 0.25, kg: 12 },
  route: { label: 'Route 5 trous', entraxe: 5, rayon: 0.33, charge: 580, sec: 1, mouille: 0.78, terre: 0.6, neige: 0.25, kg: 18 },
  crampons: { label: 'Tout-terrain à crampons', entraxe: 5, rayon: 0.36, charge: 680, sec: 0.88, mouille: 0.7, terre: 0.8, neige: 0.38, kg: 25 },
  neige: { label: 'Neige 5 trous', entraxe: 5, rayon: 0.33, charge: 560, sec: 0.84, mouille: 0.76, terre: 0.64, neige: 0.5, kg: 18 },
  sport: { label: 'Gomme tendre', entraxe: 5, rayon: 0.32, charge: 470, sec: 1.18, mouille: 0.7, terre: 0.48, neige: 0.15, kg: 17 },
  camion: { label: 'Poids lourd 6 trous', entraxe: 6, rayon: 0.48, charge: 2100, sec: 0.8, mouille: 0.62, terre: 0.6, neige: 0.3, kg: 62 },
} satisfies Record<string, Pneu>;
export const FREINS = {
  tambours: { label: 'Tambours d’origine', kgMax: 2100, kg: 26 },
  disques: { label: 'Disques avant', kgMax: 3400, kg: 30 },
  renforces: { label: 'Disques ventilés', kgMax: 5200, kg: 42 },
  air: { label: 'Freins pneumatiques', kgMax: 16000, kg: 110 },
} satisfies Record<string, Frein>;
export const ATTELAGES = {
  boule: { label: 'Boule légère', kgMax: 750, kg: 9, chassisMin: 1 },
  bouleRenforcee: { label: 'Boule renforcée', kgMax: 2200, kg: 18, chassisMin: 2 },
  crochet: { label: 'Crochet mixte', kgMax: 3500, kg: 34, chassisMin: 2 },
  sellette: { label: 'Sellette de camion', kgMax: 12000, kg: 140, chassisMin: 3 },
} satisfies Record<string, Attelage>;
export const RADIATEURS = {
  petit: { label: 'Petit radiateur', kw: 34, baie: 1, kg: 6 }, moyen: { label: 'Radiateur double rang', kw: 70, baie: 2, kg: 10 }, grand: { label: 'Grand radiateur et ventilateurs', kw: 112, baie: 3, kg: 19 },
} satisfies Record<string, Radiateur>;

export interface Montage {
  chassis: keyof typeof CHASSIS; moteur: keyof typeof MOTEURS; boite: keyof typeof BOITES; pneus: keyof typeof PNEUS; freins: keyof typeof FREINS;
  attelage: keyof typeof ATTELAGES | null; radiateur: keyof typeof RADIATEURS; quatreRoues: boolean;
}
/** Le fourgon fatigué du départ : modeste, mais il tire sa première caravane. */
export const MONTAGE_DEPART: Montage = { chassis: 'utilitaire', moteur: 'quatre16', boite: 'cinq', pneus: 'crampons', freins: 'tambours', attelage: 'bouleRenforcee', radiateur: 'moyen', quatreRoues: true };

/** Ce qu'il faut bricoler pour marier ce moteur à ce véhicule, et ce que cela change. */
export interface Adaptations {
  /** 0 : le capot ferme ; 1 : capot bombé ; 2 : capot découpé, le moteur dépasse. */ capot: 0 | 1 | 2;
  kg: number; rendement: number; /** couple réellement transmis, N·m */ nm: number; travaux: string[]; effets: string[];
}
export function adaptations(m: Montage): Adaptations {
  const c: Chassis = CHASSIS[m.chassis], e: Moteur = MOTEURS[m.moteur], b: Boite = BOITES[m.boite], p: Pneu = PNEUS[m.pneus], r: Radiateur = RADIATEURS[m.radiateur], at: Attelage | null = m.attelage ? ATTELAGES[m.attelage] : null, travaux: string[] = [], effets: string[] = [];
  const capot = Math.max(0, e.baie - c.baie) as 0 | 1 | 2; let kg = 0, rendement = 1, nm: number = e.nm;
  if (capot === 1) { travaux.push('Souder des supports moteur et bomber le capot'); effets.push('Capot bombé, visible depuis le volant.'); kg += 12; }
  if (capot === 2) { travaux.push('Découper le capot et avancer la calandre'); effets.push('Le moteur dépasse du capot : bruit, chaleur et allure inoubliable.'); kg += 30; }
  if (e.baie < c.baie) travaux.push('Poser des cales : le moteur a de la place autour de lui');
  if (!b.energies.includes(e.energie)) { travaux.push('Fabriquer une cloche d’adaptation entre moteur et boîte'); effets.push('Adaptateur : un peu de puissance perdue.'); kg += 14; rendement = 0.92; }
  if (nm > b.nmMax) { nm = b.nmMax; effets.push(`Couple bridé à ${nm} N·m pour ménager la boîte. Une boîte renforcée libère le reste.`); }
  if (nm > c.nmMax) { nm = c.nmMax; travaux.push('Renforcer les longerons'); effets.push(`Couple bridé à ${nm} N·m par le châssis.`); kg += 25; }
  if (p.entraxe !== c.entraxe) { travaux.push('Visser des adaptateurs de moyeu'); kg += 6; }
  if (p.rayon > c.roueMax) { travaux.push('Découper et élargir les ailes'); effets.push('Grandes roues : le véhicule est plus haut et passe mieux les bosses.'); kg += 8; }
  if (r.baie > c.baie) { travaux.push('Fixer le radiateur devant la calandre'); effets.push('Radiateur apparent à l’avant.'); kg += 5; }
  if (at && at.chassisMin > c.baie) { travaux.push('Souder un berceau d’attelage sous le châssis'); kg += 35; }
  const nez = (e.kg + kg) / (c.kg + e.kg + kg);
  if (nez > 0.5) effets.push('Nez très lourd : direction paresseuse et avant qui plonge au freinage.');
  return { capot, kg, rendement, nm, travaux, effets };
}

// ---------------------------------------------------------------- température du moteur
export const T_NORMALE = 90, T_CHAUD = 108, T_PANNE = 122, T_REDEMARRE = 88;
export interface Chauffe { t: number; panne: boolean; /** pannes subies : chacune use le moteur */ pannes: number }
export const FROID: Chauffe = { t: 20, panne: false, pannes: 0 };
/** Avance la température de `dt` secondes. `charge` : part de la puissance demandée (0 à 1), `v` en m/s. */
export function chauffer(m: Montage, c: Chauffe, charge: number, v: number, dt: number, dehors = 20, /** part du radiateur encore efficace */ froid = 1): Chauffe {
  const e: Moteur = MOTEURS[m.moteur], r: Radiateur = RADIATEURS[m.radiateur], q = c.panne ? 0 : e.chaleur * (0.08 + 0.92 * Math.max(0, Math.min(1, charge)));
  // sous 85 °C le thermostat reste presque fermé ; au-delà, l'air de la route aide le ventilateur
  const ouvre = c.panne ? 1 : 0.06 + 0.94 * Math.max(0, Math.min(1, (c.t - 80) / 10)), air = 0.6 + 0.4 * Math.min(1, Math.abs(v) / 14);
  const t = Math.max(dehors, c.t + (q - r.kw * froid * ouvre * air * (c.t - dehors) / 75) * dt / (e.kg * 0.6 + 20));
  if (!c.panne && t >= T_PANNE) return { t, panne: true, pannes: c.pannes + 1 };
  return { t, panne: c.panne && t > T_REDEMARRE, pannes: c.pannes };
}
/** Le moteur trop chaud perd de la force avant de caler : la panne ne surprend jamais. */
export const forceAChaud = (c: Chauffe) => c.panne ? 0 : c.t <= T_CHAUD ? 1 : Math.max(0.55, 1 - 0.45 * (c.t - T_CHAUD) / (T_PANNE - T_CHAUD));
/** Un bidon d'eau, gratuit au bord d'un lac ou dans un garage. */
export const verserEau = (c: Chauffe): Chauffe => { const t = Math.max(20, c.t - 22); return { ...c, t, panne: c.panne && t > T_REDEMARRE }; };
/** Minutes avant la panne en montant à fond à 20 km/h, moteur déjà chaud ; null si elle n'arrive pas en une heure. */
export function minutesAvantPanne(m: Montage, charge = 1, v = 20 / 3.6): number | null {
  let c: Chauffe = { t: T_NORMALE, panne: false, pannes: 0 };
  for (let s = 0; s < 3600; s += 2) { c = chauffer(m, c, charge, v, 2); if (c.panne) return Math.round(s / 6) / 10; }
  return null;
}
/** Une roue écrasée sous une charge qu'elle ne supporte pas glisse au lieu d'accrocher. */
export const accroche = (p: Pneu, kgParRoue: number) => kgParRoue <= p.charge ? 1 : Math.max(0.3, Math.pow(p.charge / kgParRoue, 0.75));

const G = 9.81, RENDEMENT = 0.86, ROULEMENT = 0.013;
export interface Bilan {
  masse: number; remorque: number; total: number; /** force aux roues au démarrage, N */ poussee: number; adherence: number;
  /** pente maximale franchissable au pas, en % */ pente: number; /** pente tenue à 20 km/h, en % */ pente20: number; /** pente tenue à 50 km/h, en % */ pente50: number; vmax: number; freinage: number; surcharge: boolean; /** minutes de montée à fond avant la panne, ou null */ panne: number | null; avis: string[];
}
/** `caisse` : carrosserie, aménagement et chargement en kg. `remorques` : masse de chaque remorque chargée. `etat` : état du moteur, 0 à 1. */
export function bilan(m: Montage, caisse: number, remorques: number[], etat = 1, sol: 'sec' | 'mouille' | 'terre' | 'neige' = 'sec', surface = 3.2): Bilan {
  const c: Chassis = CHASSIS[m.chassis], e: Moteur = MOTEURS[m.moteur], b: Boite = BOITES[m.boite], p: Pneu = PNEUS[m.pneus], f: Frein = FREINS[m.freins], a: Attelage | null = m.attelage ? ATTELAGES[m.attelage] : null, r: Radiateur = RADIATEURS[m.radiateur], ad = adaptations(m);
  const masse = Math.round(c.kg + ad.kg + e.kg + b.kg + p.kg * 4 + f.kg + r.kg + (a?.kg ?? 0) + caisse), remorque = remorques.reduce((x, y) => x + y, 0), total = masse + remorque;
  const usure = 0.68 + 0.32 * Math.max(0, Math.min(1, etat)), kw = e.kw * (0.35 + 0.65 * ad.nm / e.nm) * ad.rendement * usure;
  const direct = ad.nm * ad.rendement * usure * b.courte * RENDEMENT / p.rayon;
  // gamme lente présente sur tous les véhicules : même un bicylindre fait avancer un camion, à l'allure d'un marcheur
  const poussee = Math.max(direct, kw * 1000 * RENDEMENT / 1.2), mu = p[sol] * accroche(p, masse / 4), adherence = mu * masse * G * (m.quatreRoues ? 1 : 0.55);
  const pct = (F: number) => { const s = Math.max(0, Math.min(0.42, F / (total * G) - ROULEMENT)); return Math.round(1000 * s / Math.sqrt(1 - s * s)) / 10; };
  const traine = (v: number) => 0.5 * 1.2 * 0.5 * (surface + remorques.length * 0.5) * v * v, dispo = (v: number) => Math.min(poussee, adherence, kw * 1000 * RENDEMENT / Math.max(1, v));
  let v = 0; const regime = 2 * Math.PI * (e.energie === 'diesel' ? 4200 : e.energie === 'electrique' ? 9000 : 5800) / 60 * p.rayon / b.longue;
  while (v < 60 && v < regime && dispo(v) > traine(v) + ROULEMENT * total * G) v += 0.25;
  const avis: string[] = [...ad.effets];
  const tient = a ? a.kgMax : 400; // sans attelage monté, une boule de fortune soudée au châssis
  if (remorque > tient) { const k = Math.max(0.35, Math.sqrt(tient / remorque)); v *= k; avis.push(`${a ? a.label : 'Attelage de fortune'} prévu pour ${tient} kg, le convoi en pèse ${Math.round(remorque)} : ça tient, mais ça tangue. Rouler doucement ou renforcer l’attelage.`); }
  const surcharge = masse > c.ptac || masse / 4 > p.charge;
  if (surcharge) avis.push(`Véhicule surchargé : ${masse} kg pour ${Math.min(c.ptac, p.charge * 4)} admis. Suspension écrasée, tenue de route réduite.`);
  if (masse / 4 > p.charge) avis.push(`Roues trop petites pour ce poids : elles gardent ${Math.round(accroche(p, masse / 4) * 100)} % de leur adhérence. Elles patinent en côte et glissent au freinage.`);
  const panne = minutesAvantPanne(m); if (panne !== null) avis.push(`Radiateur trop petit : surchauffe puis panne après environ ${panne} min de montée à fond. Lever le pied ou monter plus gros.`);
  if (total > f.kgMax) avis.push('Freins trop justes pour ce poids : descendre lentement ou freiner aussi les remorques.');
  const pente = pct(Math.min(poussee, adherence)), pente20 = pct(dispo(20 / 3.6) - traine(20 / 3.6)), pente50 = pct(dispo(50 / 3.6) - traine(50 / 3.6));
  if (pente < 13) avis.push(`Pente maximale ${pente} % : certaines pistes sont hors de portée. Dételer en deux voyages, alléger, se faire treuiller ou contourner.`);
  if (pente20 < 8) avis.push('Les cols se montent au pas.');
  if (adherence < direct * 0.8) avis.push('Les roues patinent avant que le moteur ne donne tout.');
  return { masse, remorque, total, poussee: Math.round(poussee), adherence: Math.round(adherence), pente, pente20, pente50, vmax: Math.round(v * 3.6), freinage: Math.round((90 / 3.6) ** 2 / (2 * G * Math.max(0.12, mu * 0.85 * Math.min(1, f.kgMax / total)))), surcharge, panne, avis };
}
