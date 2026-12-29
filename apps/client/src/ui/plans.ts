/** Livrées, finitions, pièces et roues : ce que chaque image de l'atelier change au plan du véhicule. */
import type { Skin } from '../../../../packages/content/src/skins.ts';
import { FRESQUES, MOTIFS_BANDE, ROUES, type Carrosserie, type CleRoue, type ModuleSpec, type MotifBande, type MotifFresque, type Paint, type PlaceCarrosserie } from '@roader/content';

/** Peinture, bandes et jantes d'un ensemble, posées d'un coup. */
export const avecSkin = (s: ModuleSpec, k: Skin): ModuleSpec => { const n = { ...s, paint: { ...s.paint, ...structuredClone(k.peinture), mural: null } } as ModuleSpec; return k.roues ? { ...n, roues: k.roues as ModuleSpec['roues'] } as ModuleSpec : n; };
/** Nom de fichier du véhicule sur les images toutes faites. */
export const corpsDe = (s: ModuleSpec): string => s.modele ?? s.kind;
export const FINIS: [Paint['finish'], string][] = [['mat', 'Mat'], ['satin', 'Satiné'], ['email', 'Brillant'], ['nacre', 'Nacré'], ['alu', 'Alu brossé']];
/** Premier plan, astre, arrière-plan. */
const TONS: Record<MotifFresque, [string, string, string]> = { sommets: ['#e8dcc0', '#d9552b', '#1f4e5f'], vagues: ['#8fb8ad', '#e0a030', '#1f4e5f'], soleil: ['#e0a030', '#d9552b', '#e8dcc0'], sapins: ['#1c3b30', '#e0a030', '#7d9078'], dunes: ['#c99a45', '#d9552b', '#e8dcc0'], prairie: ['#5a6446', '#e0a030', '#a9c3c9'] };
const haut = (s: ModuleSpec, k: number) => +Math.max(0.45, s.hei * k).toFixed(3);
/** Livrées toutes faites, aux cotes du véhicule. Elles gardent sa teinte de caisse. */
export const LIVREES: [string, string, (s: ModuleSpec) => Pick<Paint, 'stripes' | 'mural'>][] = [
  ['unie', 'Unie', () => ({ stripes: [], mural: null })],
  ['filet', 'Filet', (s) => ({ stripes: [{ y: haut(s, 0.5), h: 0.05, color: '#e8dcc0' }], mural: null })],
  ['route', 'Deux filets', (s) => ({ stripes: [{ y: haut(s, 0.51), h: 0.05, color: '#d9552b' }, { y: haut(s, 0.48), h: 0.05, color: '#e0a030' }], mural: null })],
  ['soleil3', 'Trois soleils', (s) => ({ stripes: [{ y: haut(s, 0.52), h: 0.09, color: '#a34a34' }, { y: haut(s, 0.47), h: 0.09, color: '#d9552b' }, { y: haut(s, 0.42), h: 0.09, color: '#e0a030' }], mural: null })],
  ['ceinture', 'Ceinture', (s) => ({ stripes: [{ y: haut(s, 0.5), h: 0.26, color: '#e8dcc0' }], mural: null })],
  ['bas', 'Bas de caisse', (s) => ({ stripes: [{ y: haut(s, 0.3), h: 0.34, color: '#22252b' }], mural: null })],
  ...(Object.keys(MOTIFS_BANDE) as MotifBande[]).map((k): (typeof LIVREES)[number] => ['bande_' + k, `Bande ${MOTIFS_BANDE[k].toLowerCase()}`, (s) => ({ stripes: [{ y: haut(s, 0.48), h: 0.2, color: '#e8dcc0', motif: k, color2: k === 'degrade' ? undefined! : '#d9552b' }].map(({ color2, ...b }) => (color2 ? { ...b, color2 } : b)), mural: null })]),
  ...(Object.keys(FRESQUES) as MotifFresque[]).map((k): (typeof LIVREES)[number] => [k, FRESQUES[k], (s) => ({ stripes: [], mural: { motif: k, colors: [...TONS[k]], phase: 0, total: s.len } })]),
];
export const VISE: Record<PlaceCarrosserie, 'pareChocs' | 'pareChocsAR' | 'galerie' | 'phares'> = { avant: 'pareChocs', arriere: 'pareChocsAR', galerie: 'galerie', phares: 'phares' };
/** Le plan avec cette pièce ; « sans » ne concerne que la galerie. */
export const avecPiece = (s: ModuleSpec, p: PlaceCarrosserie, id: string): ModuleSpec => { const { carrosserie, ...r } = s, c: Carrosserie = { ...carrosserie }, feux = id.startsWith('feux_'); delete c[p]; if (id !== 'origine' && id !== 'sans' && !feux) c[p] = id; return { ...r, ...(feux && { lights: id.slice(5) as ModuleSpec['lights'] }), ...(p === 'galerie' ? { rack: id !== 'sans' } : {}), ...(Object.keys(c).length ? { carrosserie: c } : {}) }; };
export const pieceDe = (s: ModuleSpec, p: PlaceCarrosserie) => s.carrosserie?.[p] ?? (p === 'galerie' && !s.rack ? 'sans' : p === 'phares' && !s.modele ? 'feux_' + s.lights : 'origine');
export const FEUX: Record<string, string> = { feux_rondes: 'Ronds d’origine', feux_carrees: 'Carrés d’origine', feux_escamotables: 'Escamotables' };
export const avecRoues = (s: ModuleSpec, id: string): ModuleSpec => { const { roues, ...r } = s; if (id === 'origine') return r as ModuleSpec; const cle = id as CleRoue; return { ...r, roues: { cle, ...(ROUES[cle].teinte && roues?.jante ? { jante: roues.jante } : {}) } }; };
