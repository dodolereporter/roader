/**
 * « La route effacée » : des croquis au crayon mènent de repère en repère. Fonctions pures, communes au serveur et au client.
 * Où se trouve chaque point de vue ne quitte jamais le serveur : le client ne reçoit que le dessin de la feuille qu'il regarde.
 */
import type { Vec3 } from './index.ts';
import type { OffreQuete } from './quetes.ts';
import type { LieuTravail } from './travaux.ts';

/** a : le repère vu de l'endroit cherché ; b : le même, vu d'une autre route ; c : plan des rues autour. */
export type Feuille = 'a' | 'b' | 'c';
export interface VueCroquis { oeil: Vec3; cap: number; /** ne se reconnaît bien que de jour : un soleil est dessiné dans le coin */ jour?: true }
export interface EtapeRoute { repere: string; /** sommet du repère, et sa hauteur */ cible: { p: Vec3; h: number }; a: VueCroquis; /** absente : une seule route montre ce repère, le plan la remplace */ b: VueCroquis | null }
/** Dessin d'une feuille : encre sur quatre bits, compressée, en base 64. */
export interface FeuilleDessinee { w: number; h: number; encre: string }
export interface OffreRoute { id: string; genre: 'route'; de: LieuTravail; metres: number; minutes: number; prime: number; titre: string; texte: string; etapes: EtapeRoute[] }
/** Papier à plusieurs, l'une ou l'autre quête. */
export type OffreGroupe = OffreQuete | OffreRoute;
export const estRoute = (o: { id: string } | null | undefined): o is OffreRoute => !!o && 'genre' in o && o.genre === 'route';
/** Ce qu'un tableau montre d'une route effacée : ni étapes, ni distance d'arrivée. */
export type PapierRoute = Pick<OffreRoute, 'id' | 'genre' | 'prime' | 'titre' | 'texte'>;
export interface QueteRoute { o: OffreRoute; equipe: string[]; /** étapes déjà trouvées */ pas: number; /** temps de jeu passé sur l'étape, en ms ; ne court que si quelqu'un de l'équipe est en jeu */ cherche: number; /** objet tenu pour chaque feuille de l'étape */ feuilles: Partial<Record<Feuille, string>>; /** étapes où chacun était là */ parts: Record<string, number>; vu: number }
/** Ce qu'une personne de l'équipe en sait : jamais une position, ni un nom de lieu à trouver. */
export interface VueRoute { id: string; titre: string; pas: number; sur: number; equipe: string[]; noms: Record<string, string>; feuilles: Feuille[]; prime: number }

export const ETAPES_ROUTE = 3, /** où il faut se tenir : à pied, à cette distance du point dessiné, tourné vers le repère */ PRES_VUE = 15, FACE_VUE = 0.75, /** sans rien trouver, une feuille de plus */ INDICE_MS = [8 * 60_000, 18 * 60_000] as const, /** être là quand l'endroit est trouvé */ PRESENCE_ROUTE = 80, /** au plus trois primes entières par quête, quel que soit le nombre de comptes */ PRIMES_MAX = 3;
const ORDRE: Feuille[] = ['a', 'b', 'c'];

/** Feuilles de l'étape : une par personne, et une de plus après chaque long moment. Seul, on finit donc par toutes les avoir. */
export function feuillesDues(q: Pick<QueteRoute, 'equipe' | 'cherche' | 'pas' | 'o'>): Feuille[] {
  const e = q.o.etapes[q.pas]; if (!e) return []; const l = ORDRE.filter((f) => f !== 'b' || e.b), n = Math.max(1, q.equipe.length) + INDICE_MS.filter((t) => q.cherche >= t).length; return l.slice(0, n);
}
export const routeFinie = (q: Pick<QueteRoute, 'pas' | 'o'>) => q.o.etapes.length > 0 && q.pas >= q.o.etapes.length;
/** L'étape est trouvée : chacun de ceux qui sont là gagne la sienne, une seule fois. Rend faux si elle ne l'était pas à trouver. */
export function trouver(q: QueteRoute, etape: number, la: string[]): boolean {
  if (etape !== q.pas || routeFinie(q)) return false; for (const j of new Set(la)) if (q.equipe.includes(j)) q.parts[j] = (q.parts[j] ?? 0) + 1; q.pas++; q.cherche = 0; q.feuilles = {}; return true;
}
/** Crédits de chacun, avant l'usure du coin. */
export function partsRoute(q: Pick<QueteRoute, 'parts' | 'o'>): Record<string, number> {
  const N = Math.max(1, q.o.etapes.length), l = Object.entries(q.parts).filter(([, n]) => n > 0).map(([j, n]) => [j, Math.min(1, n / N)] as const), total = l.reduce((s, [, n]) => s + n, 0), k = Math.min(1, PRIMES_MAX / (total || 1)); return Object.fromEntries(l.map(([j, n]) => [j, Math.max(1, Math.round(q.o.prime * n * k))]));
}
export const vueRoute = (q: QueteRoute, noms: Record<string, string>): VueRoute => ({ id: q.o.id, titre: q.o.titre, pas: q.pas, sur: q.o.etapes.length, equipe: [...q.equipe], noms, feuilles: ORDRE.filter((f) => q.feuilles[f]), prime: q.o.prime });
/** Vrai si l'on se tient au point dessiné, tourné comme le dessin. */
export const bonEndroit = (v: VueCroquis, p: ArrayLike<number>, cap: number) => Math.hypot(p[0]! - v.oeil[0], p[2]! - v.oeil[2]) < PRES_VUE && Math.abs(p[1]! - v.oeil[1]) < 8 && Math.cos(cap - v.cap) > FACE_VUE;
