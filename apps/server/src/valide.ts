/** Validation de tout ce qui vient du réseau : types, bornes, tailles. Rien n'entre dans le jeu sans passer ici. */
import { CLES_DUO, PANNEAUX, AUTOCOLLANTS, MAX_AUTOCOLLANTS, TAILLE_AUTOCOLLANT, type Autocollant, CARROSSERIE, type Carrosserie, type PlaceCarrosserie, ROUES, type Roues, FRESQUES, MOTIFS_BANDE, estGarniture, estRevetement, ZONE_LABEL, MODELES, MOTS, PLACE_LABEL, POSTE_LABEL, ORGANES, TOUS_OBJETS, KIND_LABEL, SLOT_LABEL, type Access, type DonneesHumain, type ItemKey, type ModuleKind, type ModuleSpec, type Opening, type Paint, type Slot, type Stripe, type Vec3, validerHumain , RECETTES } from '@roader/content';
import { APPEL, EMOTES, RADIO, type Act, type ActMsg, type Cmd, type InputMsg, type JoinOptions, type TradeOffer } from '@roader/protocol';

export class Refus extends Error { /** de quoi aider à corriger */ data?: unknown }
export const refuser = (pourquoi: string): never => { throw new Refus(pourquoi); };
type Brut = Record<string, unknown>;
const obj = (v: unknown): Brut => typeof v === 'object' && v !== null && !Array.isArray(v) ? v as Brut : refuser('Demande illisible');
const nb = (v: unknown, a: number, b: number): number => typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b ? v : refuser('Valeur hors limites');
const ent = (v: unknown, a: number, b: number): number => Number.isInteger(v) ? nb(v, a, b) : refuser('Nombre entier attendu');
const bool = (v: unknown): boolean => typeof v === 'boolean' ? v : refuser('Demande illisible');
const id = (v: unknown): string => typeof v === 'string' && /^[\w-]{1,48}$/.test(v) ? v : refuser('Identifiant invalide');
/** Pont d'un garage : `garage`, ou celui d'un canton, `pont:12,-7`. */
const idPont = (v: unknown): string => typeof v === 'string' && /^(garage|pont:-?\d{1,6},-?\d{1,6}(:\d{1,3})?)$/.test(v) ? v : refuser('Identifiant invalide');
const hex = (v: unknown): string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : refuser('Couleur invalide');
const parmi = <T extends string>(v: unknown, l: readonly T[], quoi = 'Choix inconnu'): T => l.includes(v as T) ? v as T : refuser(quoi);
const liste = <T>(v: unknown, max: number, f: (e: unknown) => T): T[] => Array.isArray(v) && v.length <= max ? v.map(f) : refuser('Liste trop longue');
const cles = <T extends string>(o: Record<T, unknown>) => Object.keys(o) as T[];
const vec = (v: unknown): Vec3 => { const a = liste(v, 3, (n) => nb(n, -2e6, 2e6)); return a.length === 3 ? a as Vec3 : refuser('Position invalide'); };
const lacet = (v: unknown) => { const a = nb(v, -1e4, 1e4); return Math.atan2(Math.sin(a), Math.cos(a)); };
/** Texte court saisi par un joueur : sans caractères de contrôle ni espaces en trop. */
export function texte(v: unknown, max: number, vide = false): string {
  if (typeof v !== 'string' || v.length > max * 4) return refuser('Texte trop long');
  const t = v.normalize('NFC').replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cs}<>]/gu, '').replace(/\s+/g, ' ').trim();
  if ([...t].length > max) return refuser(`Pas plus de ${max} caractères`); return t || vide ? t : refuser('Il manque un nom');
}
/** Ne garde que les réglages connus, tous booléens, et exige qu'il en reste un. */
function reglages<K extends string>(v: unknown, k: readonly K[]): Partial<Record<K, boolean>> { const o = obj(v), out: Partial<Record<K, boolean>> = {}; for (const q of k) if (o[q] !== undefined) out[q] = bool(o[q]); return Object.keys(out).length ? out : refuser('Aucun réglage demandé'); }

const MOTIFS = cles(FRESQUES);
const trois = (v: unknown) => { const c = liste(v, 3, hex); return c.length === 3 ? c as [string, string, string] : refuser('Trois couleurs attendues'); };
function peinture(v: unknown): Paint {
  const o = obj(v), m = o.mural == null ? null : obj(o.mural);
  return { base: hex(o.base), roof: hex(o.roof), finish: parmi(o.finish, ['email', 'nacre', 'alu', 'satin', 'mat']), text: texte(o.text ?? '', 24, true),
    stripes: liste(o.stripes, 6, (s): Stripe => { const q = obj(s); return { y: nb(q.y, 0, 3), h: nb(q.h, 0.005, 1), color: hex(q.color), ...(q.motif == null ? {} : { motif: parmi(q.motif, cles(MOTIFS_BANDE)), ...(q.color2 == null ? {} : { color2: hex(q.color2) }) }) }; }),
    mural: m && { motif: parmi(m.motif, MOTIFS), colors: trois(m.colors), phase: nb(m.phase, 0, 200), total: nb(m.total, 0.1, 200) },
    ...(o.autocollants === undefined ? {} : { autocollants: liste(o.autocollants, MAX_AUTOCOLLANTS, (e): Autocollant => { const q = obj(e); return { motif: parmi(q.motif, cles(AUTOCOLLANTS)), cote: parmi(q.cote, ['gauche', 'droite', 'avant', 'arriere']), at: nb(q.at, -5, 5), y: nb(q.y, 0, 4), s: nb(q.s, ...TAILLE_AUTOCOLLANT), r: nb(q.r, -360, 360), color: hex(q.color), color2: hex(q.color2) }; }) }) };
}
const roues = (v: unknown): Roues => { const o = obj(v); return { cle: parmi(o.cle, cles(ROUES), 'Roues inconnues'), ...(o.jante === undefined ? {} : { jante: hex(o.jante) }) }; };
const carrosserie = (v: unknown): Carrosserie => { const o = obj(v), r: Carrosserie = {}; for (const p of Object.keys(CARROSSERIE) as PlaceCarrosserie[]) if (o[p] !== undefined) r[p] = parmi(o[p], Object.keys(CARROSSERIE[p]), 'Pièce inconnue'); return r; };
export function plan(v: unknown): ModuleSpec {
  const o = obj(v), vus = new Set<string>();
  return { kind: parmi(o.kind, cles(KIND_LABEL), 'Modèle inconnu'), ...(o.modele === undefined ? {} : { modele: parmi(o.modele, cles(MODELES), 'Modèle inconnu') }), len: nb(o.len, 0, 9), wid: nb(o.wid, 0, 9), hei: nb(o.hei, 0, 9), roof: nb(o.roof, 0, 1), fender: nb(o.fender, 0, 1), nose: nb(o.nose, 0, 1), wheelR: nb(o.wheelR, 0, 1),
    lights: parmi(o.lights, ['rondes', 'carrees', 'escamotables']), rack: bool(o.rack), paint: peinture(o.paint), ...(o.roues === undefined ? {} : { roues: roues(o.roues) }), ...(o.carrosserie === undefined ? {} : { carrosserie: carrosserie(o.carrosserie) }),
    openings: liste(o.openings, 8, (e): Opening => { const q = obj(e), k = id(q.id); if (vus.has(k)) refuser('Deux baies portent le même nom'); vus.add(k); return { id: k, side: parmi(q.side, ['gauche', 'droite']), z: nb(q.z, -5, 5), y: nb(q.y, 0, 4), w: nb(q.w, 0.2, 5), h: nb(q.h, 0.2, 3) }; }) };
}
/** Apparence : bornée et nettoyée par la même fonction que l'affichage. Une page restée ouverte sur l'ancienne version ne peut rien effacer. */
function avatar(v: unknown): DonneesHumain {
  const o = obj(v); if (o.v !== 1) return refuser('Rechargez la page pour changer d’apparence'); obj(o.peau); obj(o.tenue); obj(o.cheveux); return validerHumain(o);
}
function offre(v: unknown): TradeOffer {
  const o = obj(v), items = liste(o.items, 40, id), modules = liste(o.modules, 8, id);
  if (new Set(items).size !== items.length || new Set(modules).size !== modules.length) refuser('Un bien figure deux fois dans l’offre');
  return { items, modules, credits: ent(o.credits, 0, 1_000_000) };
}
const cle = (v: unknown): ItemKey => parmi(v, TOUS_OBJETS, 'Objet inconnu'), piece = (v: unknown): Slot => parmi(v, cles(SLOT_LABEL), 'Pièce inconnue');

export function acte(v: unknown): Act {
  const o = obj(v), k = o.k as Act['k'];
  switch (k) {
    case 'assoir': return { k, module: id(o.module), seat: ent(o.seat, 0, 7) };
    case 'descendre': case 'degager': case 'revenir': return { k };
    case 'voler': return { k, p: vec(o.p) };
    case 'porte': return { k, module: id(o.module), open: bool(o.open) };
    case 'entrer': return { k, module: id(o.module) };
    case 'module': return { k, module: id(o.module), set: reglages(o.set, ['curtain', 'deployed', 'lamp', 'vitreG', 'vitreD', 'gants', 'coffre']) };
    case 'dehors': return { k };
    case 'ramener': return { k, biens: liste(o.biens, 60, id), payer: bool(o.payer) };
    case 'oter': case 'toutranger': return { k };
    case 'prendre': case 'empocher': case 'porter': case 'consigne': case 'sortir': case 'signer': case 'batterie': return { k, item: id(o.item) };
    case 'rappeler': return { k, item: id(o.item) };
    case 'preter': return { k, item: id(o.item), on: o.on === true };
    case 'donner': return { k, item: id(o.item), meuble: id(o.meuble) };
    case 'partage': return { k, meuble: id(o.meuble), a: o.a === 'moi' || o.a === 'tous' ? o.a : 'amis', groupe: o.groupe === true };
    case 'passages': return { k, meuble: id(o.meuble) };
    case 'ranger': return { k, item: id(o.item), meuble: id(o.meuble) };
    case 'caser': return { k, item: id(o.item), module: id(o.module), casier: o.casier === 'coffre' ? 'coffre' : 'gants' };
    case 'embarquer': return { k, item: id(o.item), module: id(o.module) };
    case 'poser': return { k, item: id(o.item), module: o.module == null ? null : id(o.module), p: vec(o.p), yaw: lacet(o.yaw), on: o.on == null ? null : id(o.on), ...(o.exact === true ? { exact: true as const } : {}) };
    case 'utiliser': return { k, item: id(o.item), set: reglages(o.set, ['on', 'open', 'feet']) };
    case 'teinter': return { k, item: id(o.item), color: hex(o.color) };
    case 'atteler': return { k, front: id(o.front), rear: id(o.rear) };
    case 'deteler': return { k, rear: id(o.rear) };
    case 'plan': return { k, module: id(o.module), rev: ent(o.rev, 0, 2 ** 31), spec: plan(o.spec) };
    case 'fresque': return { k, module: id(o.module), motif: o.motif == null ? null : parmi(o.motif, MOTIFS), colors: trois(o.colors) };
    case 'pont': return { k, pont: idPont(o.pont), ordre: parmi(o.ordre, ['monter', 'baisser', 'arreter']) };
    case 'amener': return { k, pont: idPont(o.pont), module: id(o.module) };
    case 'construire': return { k, kind: parmi(o.kind, cles(KIND_LABEL), 'Modèle inconnu') as ModuleKind, name: texte(o.name, 28), color: hex(o.color), ...(o.modele === undefined ? {} : { modele: parmi(o.modele, cles(MODELES), 'Modèle inconnu') }) };
    case 'acces': return { k, module: id(o.module), access: parmi<Access>(o.access, ['moi', 'amis', 'tous']), ...(o.conduite === undefined ? {} : { conduite: parmi<Access>(o.conduite, ['moi', 'amis', 'tous']) }) };
    case 'nommer': return { k, module: id(o.module), name: texte(o.name, 28) };
    case 'restaurer': return { k, module: id(o.module), slot: piece(o.slot) };
    case 'monter': return { k, module: id(o.module), slot: piece(o.slot), item: id(o.item) };
    case 'ramasser': return { k, lieu: typeof o.lieu === 'string' && /^[\w:,.~-]{3,120}$/.test(o.lieu) ? o.lieu : refuser('Identifiant invalide'), cle: typeof o.cle === 'string' && /^\w{2,40}$/.test(o.cle) ? o.cle : refuser('Identifiant invalide'), x: nb(o.x, -2e6, 2e6), y: nb(o.y, -2e3, 1e4), z: nb(o.z, -2e6, 2e6) };
    case 'fouiller': return { k, spot: typeof o.spot === 'string' && /^(?:epave|tas:)[\w:,.-]{1,100}$/.test(o.spot) ? o.spot : refuser('Identifiant invalide') };
    case 'reparer': return { k, module: id(o.module), mark: o.mark == null ? null : ent(o.mark, 0, 2 ** 31) };
    case 'garder': return { k, module: id(o.module), mark: ent(o.mark, 0, 2 ** 31) };
    case 'examiner': return { k, what: typeof o.what === 'string' && /^sherlock:[\w:,-]{1,40}$/.test(o.what) ? o.what : id(o.what) };
    case 'avatar': return { k, avatar: avatar(o.avatar) };
    case 'pseudo': return { k, name: typeof o.name === 'string' && o.name.length <= 200 ? o.name : refuser('Texte trop long') };
    case 'reglage': return { k, set: reglages(o.set, ['calm', 'stunt']) };
    case 'rejoindre': return { k, player: id(o.player) };
    case 'radio': return { k, text: parmi(o.text, [...RADIO, APPEL] as const, 'Message radio inconnu') };
    case 'mot': return { k, module: id(o.module), t: o.t === null ? null : Number.isInteger(o.t) && (o.t as number) >= 0 && (o.t as number) < MOTS.length ? o.t as number : refuser('Mot inconnu') };
    case 'klaxon': return { k, on: bool(o.on) };
    case 'inviter': return { k, joueur: id(o.joueur), geste: parmi(o.geste, CLES_DUO, 'Geste inconnu') };
    case 'repondre': return { k, invitation: id(o.invitation), oui: bool(o.oui) };
    case 'invitations': return { k, recevoir: bool(o.recevoir) };
    case 'emote': return { k, emote: parmi(o.emote, EMOTES, 'Geste inconnu') };
    case 'coucher': return o.item != null ? { k, item: id(o.item) } : { k, lit: typeof o.lit === 'string' && /^[\w:,./-]{1,120}$/.test(o.lit) ? o.lit : refuser('Identifiant invalide') };
    case 'lever': return { k };
    case 'troc': return { k, with: id(o.with) };
    case 'offre': return { k, trade: id(o.trade), offer: offre(o.offer) };
    case 'verrou': return { k, trade: id(o.trade), on: bool(o.on) };
    case 'confirmer': case 'annuler': return { k, trade: id(o.trade) };
    case 'fabriquer': return { k, def: cle(o.def) };
    case 'recolter': return { k, gisement: typeof o.gisement === 'string' && /^g:-?\d{1,6},-?\d{1,6}:\d{1,4}$/.test(o.gisement) ? o.gisement : refuser('Rien à récolter ici') };
    case 'vrac': return { k, module: id(o.module), sens: parmi(o.sens, ['charger', 'reprendre']) };
    case 'transformer': return { k, quoi: parmi(o.quoi, cles(RECETTES), 'Recette inconnue'), n: ent(o.n, 1, 20) };
    case 'capot': return { k, module: id(o.module), open: bool(o.open) };
    case 'deposer': return { k, module: id(o.module), quoi: parmi(o.quoi, ['moteur', 'boite', 'echappement', ...ORGANES] as const, 'Pièce inconnue') };
    case 'reposer': return { k, module: id(o.module), item: id(o.item) };
    case 'equiper': return { k, module: id(o.module), place: parmi(o.place, cles(PLACE_LABEL), 'Place inconnue'), item: o.item == null ? null : id(o.item) };
    case 'teindre': return { k, module: id(o.module), slot: parmi(o.slot, PANNEAUX, 'Ce panneau ne se peint pas à part'), color: o.color == null ? null : hex(o.color) };
    case 'garnir': return { k, module: id(o.module), poste: parmi(o.poste, cles(POSTE_LABEL), 'Garniture inconnue'), cle: o.cle == null ? null : estGarniture(o.cle) ? o.cle : refuser('Garniture inconnue') };
    case 'revetir': return { k, module: id(o.module), zone: parmi(o.zone, cles(ZONE_LABEL), 'Revêtement inconnu'), cle: o.cle == null ? null : estRevetement(o.cle) ? o.cle : refuser('Revêtement inconnu') };
    case 'eau': return { k, module: id(o.module) };
    case 'travail': return { k, ordre: parmi(o.ordre, ['prendre', 'finir', 'rendre', 'refaire']), id: typeof o.id === 'string' && /^\d{1,9}\|[0-9a-z]{1,4}\|[\w:,.|-]{3,90}$/.test(o.id) ? o.id : refuser('Annonce inconnue') };
    case 'quete': { const q = typeof o.id === 'string' && /^\d{1,9}\|q\|[\w:,.|-]{3,90}$/.test(o.id) ? o.id : refuser('Annonce inconnue'), ordre = parmi(o.ordre, ['prendre', 'inviter', 'rejoindre', 'refuser', 'quitter', 'refaire', 'geste', 'feuille', 'comparer'] as const); return ordre === 'inviter' ? { k, ordre, id: q, joueur: id(o.joueur) } : ordre === 'geste' || ordre === 'feuille' || ordre === 'comparer' ? { k, ordre, id: q, item: id(o.item) } : { k, ordre, id: q }; }
    default: { const jamais: never = k; void jamais; return refuser('Action inconnue'); }
  }
}
/** Enveloppe d'une action. `null` : pas même un numéro exploitable, on ignore. */
export function enveloppe(v: unknown): { n: number; a: unknown } | null { const m = v as ActMsg | null; return m && typeof m === 'object' && Number.isSafeInteger(m.n) && m.n >= 0 ? { n: m.n, a: m.a } : null; }

/** Paquet de commandes : au plus 12 pas, toutes les valeurs ramenées dans leurs bornes. */
export function commandes(v: unknown): InputMsg | null {
  const m = v as InputMsg | null; if (!m || typeof m !== 'object' || !Number.isSafeInteger(m.s) || m.s < 0 || !Array.isArray(m.c) || !m.c.length || m.c.length > 12) return null;
  const out: Cmd[] = [], b = (x: number, a: number, z: number) => Math.max(a, Math.min(z, x));
  for (const c of m.c as unknown[]) {
    if (!Array.isArray(c) || c.length !== 6 || !c.every((n) => typeof n === 'number' && Number.isFinite(n))) return null;
    const q = c as Cmd; out.push([q[0] & 15, b(q[1], -1, 1), b(q[2], -1, 1), b(q[3], 0, 1), Math.atan2(Math.sin(q[4]), Math.cos(q[4])), b(q[5], -1.6, 1.6)]);
  }
  return { s: m.s, c: out };
}
export function entree(v: unknown): JoinOptions | null {
  const o = v as JoinOptions | null; if (!o || typeof o !== 'object' || typeof o.token !== 'string' || !/^[\w-]{20,100}$/.test(o.token) || !Number.isInteger(o.protocol)) return null;
  return { protocol: o.protocol, token: o.token, invite: typeof o.invite === 'string' && /^[\w-]{3,64}$/.test(o.invite) ? o.invite : undefined };
}
