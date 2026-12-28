/** Ce qui se trouve seulement. Reste sur le serveur : ni liste, ni nom, ni rareté, ni compte n'en part vers un joueur avant la trouvaille. */
import { REGISTRE, type Acquis, type CleAcquis, type FamilleAcquis } from '../../../packages/content/src/acquis.ts';
import { REPRISE, type RareteJeu } from '../../../packages/content/src/raretes.ts';
import { SKINS, type Skin } from '../../../packages/content/src/skins.ts';

const s = (r: RareteJeu, l: Partial<Record<FamilleAcquis, Record<string, string>>>): Acquis[] => Object.entries(l).flatMap(([f, t]) => Object.entries(t).map(([k, nom]): Acquis => ({ cle: `${f}:${k}` as CleAcquis, famille: f as FamilleAcquis, nom, prix: null, mat: 0, rarete: r, monde: true, a: 'joueur' })));
/** Couleurs à trouver ; la couleur part avec la trouvaille. */
export const TEINTES_MONDE: Record<string, string> = { rose_motel: '#d8a0a0', turquoise: '#3f8f8b', rouge_signal: '#9c2f27', jaune_phare: '#e0b62c' };
export const SEULS: readonly Acquis[] = [
  ...s('peu commun', { habit: { palmes: 'Palmes', cone: 'Cône de chantier' }, autocollant: { trefle: 'Trèfle', feu: 'Feu de camp' } }),
  ...s('rare', { habit: { chapeau_melon: 'Chapeau melon', toque: 'Toque', long_bonnet: 'Long bonnet' }, tissu: { tartan: 'Tartan', camouflage: 'Camouflage' }, teinte: { rose_motel: 'Rose motel', turquoise: 'Turquoise des îles' }, autocollant: { boussole: 'Boussole', lune: 'Lune' } }),
  ...s('épique', { habit: { tunique: 'Tunique brodée', gilet_brode: 'Gilet brodé', peignoir: 'Peignoir', jupe_etages: 'Jupe à étages', haut_de_forme: 'Haut-de-forme' }, teinte: { rouge_signal: 'Rouge signal', jaune_phare: 'Jaune phare' }, bande: { fleurs: 'Fleurs' }, fresque: { soleil: 'Soleil', dunes: 'Dunes' } }),
  ...s('légendaire', { habit: { chaussons_lutin: 'Chaussons de lutin', bob_grenouille: 'Bob grenouille', aquarium: 'Aquarium' }, finition: { alu: 'Aluminium brossé' } }),
];
/** Vrais secrets : ni dans les coffres, ni en vente, ni repris, ni échangés. Aucun objet n'est créé, la découverte les débloque (`gagner`). Rien ici n'en dit le lieu. */
export const CACHES: readonly Acquis[] = [];
export const COMPLET: ReadonlyMap<string, Acquis> = new Map([...REGISTRE, ...[...SEULS, ...CACHES].map((q) => [q.cle, q] as const)]);
/** Skins à trouver ou à compléter, tus avant d'être complets. */
export const SKINS_SEULS: readonly Skin[] = [];
export const SKINS_TOUS: readonly Skin[] = [...SKINS, ...SKINS_SEULS];
/** Ce qui se place dans le monde, avec sa rareté. */
export const A_TROUVER = [...COMPLET.values()].filter((q) => q.monde);
/** Reprise d'un doublon au magasin de sa sorte, en crédits. */
export const repriseDe = (cle: string): number => { const q = COMPLET.get(cle); return !q || q.depart || q.a === 'pose' || q.prix === null && !q.monde ? 0 : q.prix === null ? REPRISE[q.rarete] : Math.max(4, Math.min(REPRISE[q.rarete], Math.floor(q.prix * 0.35))); };
/** Même réponse pour une clé inconnue et pour une chose pas encore trouvée. */
export const REFUS = 'Ce choix n’est pas disponible';
