/** Quêtes à plusieurs : état commun et part de chacun. Fonctions pures, communes au serveur et au client. Seuls des actes utiles comptent, chacun une fois ; être là ne rapporte rien. */
import { rondPrime, primeDe, type LieuTravail } from './travaux.ts';

export interface OffreQuete { id: string; de: LieuTravail; vers: LieuTravail; metres: number; minutes: number; prime: number; titre: string; texte: string; /** nom de chaque lot : ils ne voyagent pas ensemble */ lots: [string, string]; kg: number }
export interface CaisseQuete { id: string; lot: 0 | 1; /** mètres faits par la route, sans l'autre lot à bord */ m: number; /** qui l'a chargée, puis déchargée : gardé même si la caisse est remplacée */ charge: string | null; livre: string | null; /** arrivée par la route et posée */ la: boolean }
export interface LotQuete { /** au plus près de l'arrivée, à vol d'oiseau : seul un rapprochement neuf compte pour qui conduit */ proche: number; volants: Record<string, number>; /** heure du monde où le lot fut complet à l'arrivée */ arrive: number | null }
export interface Quete { o: OffreQuete; equipe: string[]; caisses: CaisseQuete[]; lots: [LotQuete, LotQuete]; /** gestes à deux réussis */ pas: number; gestes: Record<string, number>; /** dernière fois que quelqu'un de l'équipe était en jeu */ vu: number }
export interface InvitationQuete { id: string; titre: string; de: string; nom: string; /** heure du monde */ fin: number }
/** Ce qu'une personne de l'équipe en sait. */
export interface VueQuete { q: Quete; /** où aller maintenant, pour qui lit */ but: 'de' | 'vers'; noms: Record<string, string>; /** quelqu'un tient déjà ce lot et attend l'autre */ attente: { par: string; lot: 0 | 1 } | null }

export const CAISSES_PAR_LOT = 2, GESTES_QUETE = 3, EQUIPE_MAX = 6, INVITATION_MS = 120_000, SIMULTANE_MS = 4000, /** les deux lots arrivés presque ensemble */ CONVOI_MS = 5 * 60_000, PRIME_CONVOI = 1.2;
/** Points qui donnent la prime entière. Le total d'une quête est de 18 : au plus trois primes entières, quel que soit le nombre de comptes. */
export const POINTS_PLEINS = 6;
export const primeQuete = (minutes: number) => rondPrime(primeDe('lourde', minutes) * 1.5);
export const toutesLa = (q: Quete) => q.caisses.every((c) => c.la);
export const droitDeVol = (o: OffreQuete) => Math.hypot(o.de.p[0] - o.vers.p[0], o.de.p[2] - o.vers.p[2]);
export function pointsQuete(q: Quete): Record<string, number> {
  const n: Record<string, number> = {}, plus = (j: string | null, v: number) => { if (j && v > 0) n[j] = (n[j] ?? 0) + v; }, D = Math.max(1, droitDeVol(q.o));
  for (const c of q.caisses) { plus(c.charge, 1); plus(c.livre, 1); } for (const l of q.lots) for (const [j, m] of Object.entries(l.volants)) plus(j, 2 * Math.min(1, m / D)); for (const [j, k] of Object.entries(q.gestes)) plus(j, k); return n;
}
export const convoiGroupe = (q: Quete) => { const [a, b] = q.lots; return a.arrive !== null && b.arrive !== null && Math.abs(a.arrive - b.arrive) <= CONVOI_MS; };
/** Crédits de chacun, avant l'usure du coin. */
export const partsQuete = (q: Quete): Record<string, number> => Object.fromEntries(Object.entries(pointsQuete(q)).map(([j, n]) => [j, Math.max(1, Math.round(q.o.prime * Math.min(1, n / POINTS_PLEINS) * (convoiGroupe(q) ? PRIME_CONVOI : 1)))]));
