/** État durable du monde : fiches des joueurs, modules, objets, bac. La mémoire fait foi, chaque sauvegarde est un instantané cohérent écrit en une transaction. */
import { createHash, randomBytes } from 'node:crypto';
import { accorder, clePseudo, pseudoParDefaut, defaultAvatar, itemDef, humainAleatoire, humainDepuisAvatar, modeleDe, MODELES, START_CREDITS, validerHumain, type Avatar, type CleMoteur, type DonneesHumain, type Recolte, type ItemEnt, type ItemKey, type ItemLoc, type ModuleEnt, type Pose, type Quete, type QueteRoute, type Travail, type Vec3 } from '@roader/content';
import type { Equipage } from './equipage.ts';
import type { Bac, FerryPhase, JournalEntry, Player, PublicPlayer, Receipt, SelfState } from '@roader/protocol';
import type { Bd, Requete } from './bd.ts';
import type { Prises } from './butin.ts';
import type { Emportes } from './decor.ts';
import type { Lot } from '@roader/content';

/** Endroit exact d'un joueur : repère local du module, plus la position mondiale en secours. */
export interface Position { s: SelfState; monde: Vec3; cap: number }
export interface Fiche extends Omit<Player, 'online'> {
  /** a déjà trouvé quelque chose : le premier objet d'un nouveau venu lui est gardé */ trouve?: boolean; /** secrets trouvés : cantons vidés pour ce joueur, objets reçus ; ne quitte jamais le serveur */ secrets?: { c: string[]; o: string[] }; /** pièces uniques déjà trouvées par ce joueur, que le journal peut oublier */ uniques?: string[]; /** Contenants ouverts : quand ils se regarnissent pour ce joueur, combien de fois, places déjà vidées. */ butin?: Record<string, { r: number; n: number; p: number[]; /** matière restée au fond */ l?: Lot; /** ce qui a été tiré à l'ouverture et reste à prendre : place, objet, couleur, choix acquis. Une mise à jour n'y change rien */ c?: [number, ItemKey, string, string?][] }>; /** pièces trouvées de chaque ensemble */ ensembles?: Record<string, string[]>;
  /** biens qui reviennent sans payer */ retours?: Retour[]; /** ce qui est arrivé pendant l'absence, dit au retour */ bilan?: Bilan;
  empreinte: string; code: string; /** dernier départ, heure du monde réel */ vu?: number; position: Position | null; retour: Position | null;
  /** Dernière aire sûre traversée. */ aire: string; fouilles: Record<string, number>; dote: boolean; numero: number; /** empreinte de la dotation, pour reconnaître une partie restée neuve */ debut?: string;
  /** Courses payées récemment, lieux photographiés. */ paies?: { c: string; t: number }[]; photos?: string[]; /** demi-modules apportés au bac du départ */ batteries?: number;
  /** sac et outil de récolte */ recolte?: Recolte; /** carrés de carte déjà vus */ carte?: string[]; /** anciens lieux déjà reportés sur la carte */ carteReprise?: boolean;
  /** derniers changements de pseudo, heure du monde réel */ pseudos?: number[];
  /** choix acquis pour toujours, `famille:clé` */ acquis?: string[]; /** tenue et peintures d'avant déjà reportées */ acquisReprise?: boolean;
  /** partie effacée : plus rien d'une personne ici */ parti?: boolean;
  /** Apparence d'avant les humains réalistes, conservée telle quelle : la conversion reste vérifiable et réversible. */ ancienne?: Avatar;
}
/** Ce qu'un nom changé ou effacé a touché, à montrer aux présents. */
export interface Renommes { objets: ItemEnt[]; modules: Module[]; joueurs: Fiche[]; bac: boolean }
/** `revPlan` : révision à laquelle la forme, la peinture ou les pièces ont changé pour la dernière fois. `actif` : présent dans le monde. */
export interface Module { e: ModuleEnt; revPlan: number; actif: boolean; marque: number }
export interface Mouvement { genre: string; joueur?: string | null; credits?: number; materiaux?: number; bien?: string; de?: string | null; vers?: string | null; reference?: string }
/** Bien en chemin vers son propriétaire ; `cour` : où l'attendre, pour un véhicule. */
export interface Retour { bien: string; arrive: number; cour?: Vec3 }
export interface Bilan { objets?: number; ramenes?: string[]; /** `par` : identifiant, jamais un nom recopié */ rendus?: { par: string; quoi: string }[]; missions?: { par?: string; texte: string }[] }
/** Suivi des absences, en temps réel : affaires laissées dehors ou prêtées, dernier usage des biens partagés, annonces d'absents. */
export interface SuiviDeparts { dehors: Record<string, number>; usage: Record<string, number>; missions: Record<string, number>; /** qui s'est servi du convoi d'un absent, et quand (heure du monde) */ emprunts?: Record<string, Record<string, number>> }
/** Travaux du monde : en cours, et numéros déjà pris ou payés avec leur date. */
export interface Travaux { cours: Travail[]; faits: Record<string, number> }
export interface QuetesEnCours { cours: Quete[]; /** routes effacées */ routes: QueteRoute[]; faits: Record<string, number> }
export interface Drapeaux { carte?: boolean; joueurs: number; graine?: boolean }

/** Nom que prend une partie effacée. */
const PARTI = 'Voyageur parti';
/** Ce qu'une partie effacée laisse à la corbeille. */
export interface Copie { fiche: Omit<Fiche, 'empreinte'>; amis: string[]; modules: { id: string; nom: string; texte: string }[]; mots: { module: string; mot: NonNullable<ModuleEnt['mots']>[number] }[]; signes: { objet: string; k: number; nom: string }[] }

export const nouvelId = (p: string) => p + randomBytes(9).toString('base64url');
/** Graine stable tirée d'un identifiant : le même compte retrouve toujours le même visage. */
export const graineDe = (id: string) => createHash('sha256').update('visage:' + id).digest().readUInt32LE(0);
/** Apparence lue en base : l'ancien format est converti une fois et gardé à côté. */
export function apparence(id: string, a: Avatar | DonneesHumain): { avatar: DonneesHumain; ancienne?: Avatar } {
  return a && 'v' in a ? { avatar: validerHumain(a) } : { avatar: humainDepuisAvatar({ ...defaultAvatar(0), ...(a as Avatar | undefined) }, graineDe(id)), ...(a && { ancienne: a as Avatar }) };
}
export const empreinteDe = (jeton: string) => createHash('sha256').update(jeton).digest('hex');
const COL = {
  joueurs: 'id text, nom text, empreinte text, invitation text, credits integer, materiaux integer, donnees jsonb',
  modules: 'id text, proprietaire text, rev integer, attele_a text, donnees jsonb',
  objets: 'id text, proprietaire text, rev integer, lieu text, porteur text, module text, donnees jsonb',
  recus: 'id text, le bigint, a text, b text, offres jsonb',
  mouvements: 'id text, le bigint, genre text, joueur text, credits integer, materiaux integer, bien text, de text, vers text, reference text',
  monde: 'cle text, valeur jsonb',
} as const;
type Table = keyof typeof COL;
function ecrire(t: Table, lignes: unknown[]): Requete {
  const cols = COL[t].split(', ').map((c) => c.split(' ')[0]!), pk = cols[0]!, extra = t === 'joueurs' ? ', vu_le = now()' : '';
  const suite = t === 'recus' || t === 'mouvements' ? 'do nothing' : `do update set ${cols.slice(1).map((c) => `${c} = excluded.${c}`).join(', ')}${extra}`;
  return { sql: `insert into ${t} (${cols.join(', ')}) select ${cols.join(', ')} from jsonb_to_recordset($1::text::jsonb) as t(${COL[t]}) on conflict (${pk}) ${suite}`, params: [JSON.stringify(lignes)] };
}

/** Sol découpé en carrés, pour ne lire que les objets des environs. */
export const SECTEUR = 100, secteur = (x: number, z: number) => `~${Math.floor(x / SECTEUR)},${Math.floor(z / SECTEUR)}`;
export class Etat {
  /** Trouvailles prises : retour de chaque place, pièces uniques. */ butin: Prises = { pris: {}, uniques: {} }; /** décor emporté, par place */ decor: Emportes = {};
  joueurs = new Map<string, Fiche>(); modules = new Map<string, Module>(); objets = new Map<string, ItemEnt>(); recus = new Map<string, Receipt>();
  bac: Bac = { type: 'bac', id: 'bac', rev: 1, slots: [null, null], active: false, since: 0 };
  ferry: FerryPhase & { x: number; z: number } = { from: 'ouest', moving: false, t0: 0, x: 0, z: 0 };
  /** Groupes de route en cours. */ routes: Equipage[] = [];
  /** Ponts élévateurs levés : module porté et sa pose exacte au sol. */ ponts: Record<string, { module: string; sol: Pose }> = {};
  travaux: Travaux = { cours: [], faits: {} }; quetes: QuetesEnCours = { cours: [], routes: [], faits: {} };
  /** Tout ce qui se personnalise s'achète ou se trouve : ACQUIS=1 l'allume, coupé par défaut. */ readonly acquisOuverts = process.env.ACQUIS === '1';
  /** Vol libre des parties d'essai : VOL=1 l'allume, toute autre valeur le coupe. */ get volOuvert() { return process.env.VOL?.trim() === '1'; }
  /** Interrupteur unique de la récolte et du voile de la carte : coupé par défaut, RECOLTE=1 l'allume. Coupé, rien n'est montré, accepté ni écrit. */ readonly recolteOuverte = process.env.RECOLTE === '1';
  /** Gisements entamés : charges restantes, heure du dernier geste, délai de repousse en heures, place ; retour prévu, dernier à s'être servi. */ gisements: Record<string, { r: number; t: number; h: number; x: number; z: number; p?: number; j?: string }> = {};
  departs: SuiviDeparts = { dehors: {}, usage: {}, missions: {} };
  drapeaux: Drapeaux = { joueurs: 0 }; epoque = Date.now(); neuf = true;
  private parEmpreinte = new Map<string, string>(); private parCode = new Map<string, string>(); private contenu = new Map<string, Set<string>>();
  private sales = { joueurs: new Set<string>(), modules: new Set<string>(), objets: new Set<string>(), monde: new Set<string>() };
  private mouvements: object[] = []; private recusNeufs: Receipt[] = []; /** requêtes des comptes, écrites avec les fiches */ private joints: Requete[] = []; private encours: Promise<void> | null = null; erreur: Error | null = null;
  constructor(public bd: Bd) {}

  // -------------------------------------------------------------- lecture
  async charger() {
    for (const r of await this.bd.lire<{ id: string; nom: string; empreinte: string; invitation: string; credits: number; materiaux: number; donnees: Omit<Fiche, 'id' | 'name'> }>('select * from joueurs')) { const ap = apparence(r.id, r.donnees.avatar); if (ap.ancienne) this.sale('joueurs', r.id); this.indexer({ ...r.donnees, ...ap, id: r.id, name: r.nom, empreinte: r.empreinte, code: r.invitation, credits: r.credits, mat: r.materiaux }); }
    for (const r of await this.bd.lire<{ id: string; donnees: { e: ModuleEnt; revPlan: number; marque: number } }>('select id, donnees from modules')) {
      const { e } = r.donnees, k = e.spec.modele, o = k && Object.hasOwn(MODELES, k) && modeleDe(k).auto; this.modules.set(r.id, { ...r.donnees, actif: false }); if (o && e.meca && accorder(e.meca, k)) this.sale('modules', r.id);
    }
    for (const r of await this.bd.lire<{ donnees: ItemEnt }>('select donnees from objets')) this.ajouterObjet(r.donnees, false);
    this.sherlocks(); this.signatures(); const t = Date.now(); for (const r of await this.bd.lire<{ cle: string; joueur: string | null; jusqua: string | number }>('select * from pseudos_rendus')) if (Number(r.jusqua) > t) this.rendus.set(r.cle, { joueur: r.joueur, jusqua: Number(r.jusqua) }); else this.joindre('delete from pseudos_rendus where cle = $1', [r.cle]);
    for (const r of await this.bd.lire<{ id: string; le: string | number; a: string; b: string; offres: Receipt['offers'] }>('select * from recus order by le desc limit 500')) this.recus.set(r.id, { id: r.id, at: Number(r.le), a: r.a, b: r.b, offers: r.offres });
    for (const r of await this.bd.lire<{ cle: string; valeur: never }>('select * from monde')) {
      this.neuf = false; if (r.cle === 'epoque') this.epoque = r.valeur; if (r.cle === 'bac') this.bac = r.valeur; if (r.cle === 'ferry') this.ferry = r.valeur; if (r.cle === 'ponts') this.ponts = r.valeur; if (r.cle === 'drapeaux') this.drapeaux = r.valeur; if (r.cle === 'gisements') this.gisements = r.valeur; if (r.cle === 'routes') this.routes = r.valeur; if (r.cle === 'travaux') this.travaux = r.valeur; if (r.cle === 'quetes') { this.quetes = r.valeur; this.quetes.routes ??= []; } if (r.cle === 'decor') this.decor = r.valeur; if (r.cle === 'butin') this.butin = r.valeur; if (r.cle === 'departs') this.departs = r.valeur;
    }
    if (this.butin.dehors) { this.departs.dehors = { ...this.butin.dehors, ...this.departs.dehors }; delete this.butin.dehors; this.sales.monde.add('departs'); this.sales.monde.add('butin'); }
    if (this.neuf) for (const c of ['epoque', 'bac', 'drapeaux']) this.sales.monde.add(c);
  }
  /** Parties d'avant : qui avait vraiment trouvé un Sherlock garde le sien, ou le reçoit au dépôt. Les autres n'en ont pas. */
  private sherlocks() {
    for (const f of this.joueurs.values()) {
      if (f.sherlock) continue; const vus = f.journal.filter((j) => /^sherlock-/.test(j.key)).map((j) => j.key), a = [...this.objets.values()].some((i) => i.def === 'sherlock' && i.owner === f.id); if (!vus.length && !a) continue;
      f.sherlock = { vus, tenues: ['base'] }; if (!a) this.creerObjet('sherlock', f.id, { at: 'consigne', player: f.id }, itemDef('sherlock').color, 'Les Rives'); this.sale('joueurs', f.id);
    }
  }
  // -------------------------------------------------------------- pseudos
  /** Qui porte chaque pseudo. Doublon d'avant la règle : le plus ancien le garde, l'autre est invité à changer. */ private porteurs = new Map<string, string>(); private rendus = new Map<string, { joueur: string | null; jusqua: number }>();
  private inscrire(f: Fiche) { const c = clePseudo(f.name); if (!c || f.numero === 0) return; const o = this.joueurs.get(this.porteurs.get(c) ?? ''); if (!o || o === f || (f.numero ?? Infinity) < (o.numero ?? Infinity)) this.porteurs.set(c, f.id); }
  pseudoPris(f: Fiche) { const c = clePseudo(f.name); return !!c && f.numero !== 0 && this.porteurs.get(c) !== f.id; }
  /** Libre pour ce joueur : personne ne le porte, et personne d'autre ne vient de le quitter. */
  pseudoLibre(cle: string, joueur: string) { const p = this.porteurs.get(cle), r = this.rendus.get(empreinteDe('pseudo:' + cle)); return (!p || p === joueur) && (!r || r.joueur === joueur || r.jusqua <= Date.now()); }
  /** Le pseudo quitté passe au suivant qui le portait, sinon il attend trente jours : personne ne se fait passer pour quelqu'un qui vient de partir. */
  private rendre(f: Fiche, a: string | null) {
    const c = clePseudo(f.name); if (!c || this.porteurs.get(c) !== f.id) return null; this.porteurs.delete(c); let s: Fiche | null = null; for (const o of this.joueurs.values()) if (o !== f && o.numero !== 0 && clePseudo(o.name) === c && (!s || (o.numero ?? Infinity) < (s.numero ?? Infinity))) s = o; if (s) { this.porteurs.set(c, s.id); return s; }
    if (!pseudoParDefaut(f.name)) { const e = empreinteDe('pseudo:' + c), jusqua = Date.now() + 30 * 86_400_000; this.rendus.set(e, { joueur: a, jusqua }); this.joindre('insert into pseudos_rendus (cle, joueur, jusqua) values ($1, $2, $3) on conflict (cle) do update set joueur = excluded.joueur, jusqua = excluded.jusqua', [e, a, jusqua]); } return null;
  }
  /** Change le pseudo, partout où il a été recopié : signatures, bac, carnets. */
  renommer(f: Fiche, nom: string): Renommes {
    const vus: Renommes = { objets: [], modules: [], joueurs: [], bac: false }, c = clePseudo(nom), e = empreinteDe('pseudo:' + c); if (clePseudo(f.name) !== c) { const s = this.rendre(f, f.id); if (s) vus.joueurs.push(s); }
    f.name = nom; this.porteurs.set(c, f.id); if (this.rendus.delete(e)) this.joindre('delete from pseudos_rendus where cle = $1', [e]); this.sale('joueurs', f.id);
    for (const i of this.objets.values()) { let n = false; i.tag.signataires?.forEach((q, k) => { if (q === f.id && i.tag.signed[k] !== nom) { i.tag.signed[k] = nom; n = true; } }); if (n) { this.sale('objets', i.id); vus.objets.push(i); } }
    this.nommerBac(f.id, nom, vus); return vus;
  }
  /** Le bac et la page des carnets qui remercie. */
  private nommerBac(id: string, nom: string, vus: Renommes) {
    for (const q of this.bac.slots) if (q?.by === id && q.name !== nom) { q.name = nom; vus.bac = true; } if (!vus.bac) return; this.bac.rev++; this.sale('monde', 'bac'); const merci = this.merciBac();
    for (const o of this.joueurs.values()) for (const j of o.journal) if (j.key === 'bac' && j.done && /grâce à /.test(j.text)) { j.text = j.text.replace(/grâce à .*$/s, () => merci); this.sale('joueurs', o.id); if (!vus.joueurs.includes(o)) vus.joueurs.push(o); }
  }
  private indexer(f: Fiche) { this.joueurs.set(f.id, f); this.inscrire(f); this.parEmpreinte.set(f.empreinte, f.id); this.parCode.set(f.code, f.id); }
  parJeton(jeton: string) { const i = this.parEmpreinte.get(empreinteDe(jeton)); return i ? this.joueurs.get(i) ?? null : null; }
  /** Écrit une requête dans la même transaction que la prochaine sauvegarde, dans l'ordre. Elle doit pouvoir être rejouée. */
  joindre(sql: string, params: unknown[]) { this.joints.push({ sql, params }); }
  /** Change la clé d'une partie : l'ancien jeton n'ouvre plus rien. */
  changerCle(f: Fiche, empreinte: string) { this.parEmpreinte.delete(f.empreinte); f.empreinte = empreinte; this.parEmpreinte.set(empreinte, f.id); this.sale('joueurs', f.id); }
  /**
   * Vide une fiche de tout ce qui parle de la personne, et retire son nom partout où il a été recopié, même sous un ancien nom : signatures, mots, bac, carnets des autres.
   * Ses véhicules et objets restent au monde : d'autres peuvent y avoir rangé leurs affaires. Rend ce qui a changé, à montrer aux présents.
   */
  anonymiser(id: string): Renommes {
    const vus: Renommes = { objets: [], modules: [], joueurs: [], bac: false }, f = this.joueurs.get(id); if (!f) return vus;
    const nom = f.name, code = randomBytes(8).toString('base64url'), suivant = this.rendre(f, null); if (suivant) vus.joueurs.push(suivant); for (const [e, r] of this.rendus) if (r.joueur === id) { r.joueur = null; this.joindre('update pseudos_rendus set joueur = null where cle = $1', [e]); }
    this.changerCle(f, empreinteDe(randomBytes(32).toString('base64url'))); this.parCode.delete(f.code); if (f.credits || f.mat) this.solde(f, -f.credits, -f.mat, { genre: 'effacement' });
    for (const k of Object.keys(f)) if (!['id', 'credits', 'mat', 'empreinte'].includes(k)) delete (f as unknown as Record<string, unknown>)[k];
    Object.assign(f, { name: PARTI, avatar: humainAleatoire(graineDe(code)), calm: false, stunt: false, friends: [], journal: [], hosted: null, code, position: null, retour: null, aire: 'depart', fouilles: {}, dote: true, numero: 0, parti: true } satisfies Partial<Fiche>); this.parCode.set(code, id); this.sale('joueurs', id);
    this.nommerBac(id, PARTI, vus);
    for (const o of this.joueurs.values()) {
      let n = false; const k = o.friends.indexOf(id); if (k >= 0) { o.friends.splice(k, 1); n = true; } if (o.hosted === id) { o.hosted = null; n = true; }
      if (n) { this.sale('joueurs', o.id); if (!vus.joueurs.includes(o)) vus.joueurs.push(o); }
    }
    for (const m of this.modules.values()) { const mots = m.e.mots?.filter((q) => q.de !== id); if (m.e.owner === id) { m.e.name = 'Sans nom'; m.e.spec.paint.text = ''; } else if (mots?.length === m.e.mots?.length) continue; if (m.e.mots) m.e.mots = mots; m.revPlan = m.e.rev + 1; this.sale('modules', m.e.id); vus.modules.push(m); }
    for (const i of this.objets.values()) {
      if (i.partage?.vus?.some((q) => q.q === id)) { i.partage.vus = i.partage.vus.filter((q) => q.q !== id); this.sale('objets', i.id); }
      const t = i.tag; if (!t.signed.length) continue; const l = t.signataires ?? t.signed.map(() => ''), garde = l.map((q, k) => !this.signe(i, k, id, nom)); if (garde.every(Boolean)) continue; // dans le doute, sur un objet à soi, la vieille signature part
      t.signed = t.signed.filter((_, k) => garde[k]); t.signataires = l.filter((_, k) => garde[k]); this.sale('objets', i.id); vus.objets.push(i);
    }
    return vus;
  }
  /** Cette signature est-elle la sienne ? Dans le doute, sur un objet à soi, la vieille signature sans auteur compte. */
  private signe(i: ItemEnt, k: number, id: string, nom: string) { const q = i.tag.signataires?.[k] ?? ''; return q === id || !q && (i.tag.signed[k] === nom || i.owner === id); }
  /** Partie effacée, à la corbeille ou pour de bon. */
  parti(id: string) { const f = this.joueurs.get(id); return !f || !!f.parti; }
  /** Tout ce qu'`anonymiser` va retirer du monde, pour pouvoir le rendre. */
  copier(id: string): Copie {
    const f = this.joueurs.get(id)!, { empreinte: _, ...fiche } = structuredClone(f);
    return { fiche, amis: [...this.joueurs.values()].filter((o) => o.friends.includes(id)).map((o) => o.id), modules: this.possede(id).map((m) => ({ id: m.e.id, nom: m.e.name, texte: m.e.spec.paint.text })),
      mots: [...this.modules.values()].flatMap((m) => (m.e.mots ?? []).filter((q) => q.de === id).map((q) => ({ module: m.e.id, mot: structuredClone(q) }))), signes: [...this.objets.values()].flatMap((i) => i.tag.signed.flatMap((nom, k) => (this.signe(i, k, id, f.name) ? [{ objet: i.id, k, nom }] : []))) };
  }
  /** Remet la partie comme avant l'effacement, avec ce que le monde a encore : un objet cédé ou un véhicule renommé depuis ne change pas. */
  restituer(id: string, c: Copie): Renommes {
    const vus: Renommes = { objets: [], modules: [], joueurs: [], bac: false }, modules = new Set<Module>(), f = this.joueurs.get(id)!, { credits, mat, id: _, ...reste } = structuredClone(c.fiche);
    this.parCode.delete(f.code); for (const k of Object.keys(f)) if (!['id', 'credits', 'mat', 'empreinte'].includes(k)) delete (f as unknown as Record<string, unknown>)[k]; Object.assign(f, reste); f.friends = f.friends.filter((k) => !this.parti(k)); if (f.hosted && this.parti(f.hosted)) f.hosted = null; this.parCode.set(f.code, id); this.sale('joueurs', id); if (credits || mat) this.solde(f, credits, mat, { genre: 'restitution' });
    { const e = empreinteDe('pseudo:' + clePseudo(f.name)); if (this.rendus.delete(e)) this.joindre('delete from pseudos_rendus where cle = $1', [e]); this.inscrire(f); } // son pseudo l'attendait
    this.nommerBac(id, f.name, vus);
    for (const o of this.joueurs.values()) { let n = false; if (o !== f && c.amis.includes(o.id) && !this.parti(o.id) && !o.friends.includes(id)) { o.friends.push(id); n = true; } if (n) { this.sale('joueurs', o.id); if (!vus.joueurs.includes(o)) vus.joueurs.push(o); } }
    for (const q of c.modules) { const m = this.modules.get(q.id); if (m?.e.owner !== id) continue; if (m.e.name === 'Sans nom') m.e.name = q.nom; if (!m.e.spec.paint.text) m.e.spec.paint.text = q.texte; modules.add(m); }
    for (const q of c.mots) { const m = this.modules.get(q.module); if (!m || this.parti(m.e.owner)) continue; (m.e.mots ??= []).push(q.mot); modules.add(m); } for (const m of modules) { m.revPlan = m.e.rev + 1; this.sale('modules', m.e.id); }
    for (const q of c.signes) { const i = this.objets.get(q.objet); if (!i) continue; const t = i.tag, l = t.signataires ??= t.signed.map(() => ''); t.signed.splice(q.k, 0, q.nom); l.splice(q.k, 0, id); this.sale('objets', i.id); if (!vus.objets.includes(i)) vus.objets.push(i); }
    vus.modules.push(...modules); return vus;
  }
  /** Fin de la phrase qui remercie ceux qui ont relancé le bac. */
  merciBac(nommer: (id: string) => boolean = () => true) { return `grâce à ${[...new Set(this.bac.slots.flatMap((k) => (k ? [nommer(k.by) ? k.name : 'quelqu’un'] : [])))].join(' et ')}.`; }
  /** Signatures d'avant, sans auteur : le propriétaire qui porte ce nom, sinon la seule personne qui le porte. */
  private signatures() {
    const noms = new Map<string, string | null>(); for (const f of this.joueurs.values()) noms.set(f.name, noms.has(f.name) ? null : f.id);
    for (const i of this.objets.values()) if (i.tag.signed.length && !i.tag.signataires) { const o = i.owner ? this.joueurs.get(i.owner) : null; i.tag.signataires = i.tag.signed.map((n) => (o?.name === n ? o.id : noms.get(n) ?? '')); this.sale('objets', i.id); }
  }
  /** Ce qu'un voyageur a reçu le premier jour, résumé en une empreinte : tout changement voulu la change, pas l'usure ni la route. */
  empreinteDebut(f: Fiche): string {
    const range = (v: unknown): unknown => Array.isArray(v) ? v.map(range) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([, q]) => q !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, q]) => [k, range(q)])) : v, tri = <T extends { id: string }>(l: T[]) => l.sort((a, b) => (a.id < b.id ? -1 : 1));
    const m = tri(this.possede(f.id).map((q) => q.e)).map(({ id, name, spec, tow, access, conduite, habitacle, acquis, revetements, mots, vrac, parts }) => [id, name, spec, tow, access, conduite, habitacle, acquis, revetements, mots, vrac, Object.entries(parts).map(([k, q]) => [k, q?.color, q?.origin]).sort()]);
    const o = tri([...this.objets.values()].filter((i) => i.owner === f.id)).map((i) => [i.id, i.def, i.color, i.loc.at, i.nom, i.tag.signed]); return empreinteDe(JSON.stringify(range([f.name, f.avatar, m, o])));
  }
  parInvitation(code: string) { const i = this.parCode.get(code); return i ? this.joueurs.get(i) ?? null : null; }
  public(f: Fiche, online: boolean): PublicPlayer { return { id: f.id, name: f.name, avatar: f.avatar, online, calm: f.calm, stunt: f.stunt }; }
  prive(f: Fiche): Player { return { id: f.id, name: f.name, avatar: f.avatar, online: true, credits: f.credits, mat: f.mat, calm: f.calm, stunt: f.stunt, friends: f.friends, journal: f.journal, hosted: f.hosted, batteries: this.batteries(f), ...(this.pseudoPris(f) && { pseudoPris: true as const }), ...(f.retours && { retours: f.retours.map((r) => ({ bien: r.bien, arrive: r.arrive })) }), ...(f.sherlock && { sherlock: f.sherlock }), ...(this.recolteOuverte && f.recolte && { recolte: f.recolte }), ...(this.acquisOuverts && { acquis: f.acquis ?? [] }) }; }
  /** Part de chacun au bac : les demi-modules posés avant ce compteur se relisent dans les logements. */
  batteries(f: Fiche): number { return f.batteries ?? this.bac.slots.filter((q) => q?.by === f.id).length; }

  // -------------------------------------------------------------- écriture en mémoire
  /** Numéro d'arrivée ; saute ceux dont le nom a été pris avant la règle. */
  private numeroLibre() { do this.drapeaux.joueurs++; while (this.porteurs.has(clePseudo(`Voyageur ${this.drapeaux.joueurs}`))); return this.drapeaux.joueurs; }
  creerJoueur(): { fiche: Fiche; jeton: string } {
    const jeton = randomBytes(32).toString('base64url'), numero = this.numeroLibre(); this.sale('monde', 'drapeaux');
    const moi = nouvelId('j_'), f: Fiche = { id: moi, name: `Voyageur ${numero}`, avatar: humainAleatoire(graineDe(moi)), credits: 0, mat: 0, calm: false, stunt: false, friends: [], journal: [], hosted: null,
      empreinte: empreinteDe(jeton), code: randomBytes(8).toString('base64url'), position: null, retour: null, aire: 'depart', fouilles: {}, dote: false, numero };
    this.indexer(f); this.solde(f, START_CREDITS, 3, { genre: 'depart' }); return { fiche: f, jeton };
  }
  /** Seule porte d'entrée des crédits et matériaux : jamais négatifs, toujours journalisés. */
  solde(f: Fiche, credits: number, materiaux: number, m: Mouvement) {
    if (!Number.isInteger(credits) || !Number.isInteger(materiaux) || f.credits + credits < 0 || f.mat + materiaux < 0) throw new Error('Solde impossible');
    f.credits += credits; f.mat += materiaux; this.sale('joueurs', f.id); this.mouvement({ ...m, joueur: f.id, credits, materiaux });
  }
  mouvement(m: Mouvement) { this.mouvements.push({ id: nouvelId('t_'), le: Date.now(), credits: 0, materiaux: 0, ...m }); }
  recu(r: Receipt) { this.recus.set(r.id, r); this.recusNeufs.push(r); }
  noter(f: Fiche, key: string, text: string, done = true): boolean {
    const v = f.journal.find((j) => j.key === key), j: JournalEntry = { key, text, done, at: Date.now() };
    if (v) { if (v.done || !done) return false; Object.assign(v, j); } else { f.journal.push(j); if (f.journal.length > 200) f.journal.splice(f.journal.findIndex((q) => q.done), 1); }
    this.sale('joueurs', f.id); return !v;
  }
  ajouterModule(e: ModuleEnt) { const m: Module = { e, revPlan: e.rev, actif: false, marque: 0 }; this.modules.set(e.id, m); this.sale('modules', e.id); return m; }
  ajouterObjet(i: ItemEnt, sale = true) { this.objets.set(i.id, i); const c = this.ou(i.loc); if (c) this.casier(c).add(i.id); if (sale) this.sale('objets', i.id); return i; }
  creerObjet(def: ItemKey, owner: string | null, loc: ItemLoc, color: string, origin: string, plus: Partial<ItemEnt> = {}): ItemEnt {
    const i = this.ajouterObjet({ id: nouvelId('o_'), type: 'item', rev: 1, def, owner, loc, state: { on: false, open: false, feet: true }, color, tag: { origin, km: 0, restored: 0, signed: [] }, ...plus });
    this.mouvement({ genre: 'creation', joueur: owner, bien: i.id, vers: owner, reference: def }); return i;
  }
  /** Rend au monde ce qui n'appartenait à personne : charge livrée, remorque ramenée. La base l'oublie dans la même transaction que la paie. */
  oublier(t: 'objets' | 'modules', id: string) {
    if (t === 'objets') { const i = this.objets.get(id); if (!i) return; const c = this.ou(i.loc); if (c) this.casier(c).delete(id); this.objets.delete(id); } else this.modules.delete(id);
    this.sale(t, id); this.mouvement({ genre: 'rendu', bien: id });
  }
  /** Trouvaille jamais prise : elle quitte la mémoire sans laisser de trace, la base ne l'a pas connue. */
  effacer(i: ItemEnt) { const c = this.ou(i.loc); if (c) this.casier(c).delete(i.id); this.objets.delete(i.id); this.sales.objets.delete(i.id); }
  /** Véhicule, meuble ou secteur du monde qui contient l'objet : une seule table, les identifiants ne se croisent pas. */
  private ou(l: ItemLoc) { return l.at === 'module' || l.at === 'casier' ? l.module : l.at === 'meuble' ? l.meuble : l.at === 'monde' ? secteur(l.p[0], l.p[2]) : null; }
  private casier(m: string) { let s = this.contenu.get(m); if (!s) this.contenu.set(m, s = new Set()); return s; }
  /** Change l'unique emplacement d'un objet. */
  deplacer(i: ItemEnt, loc: ItemLoc) { const de = this.ou(i.loc), vers = this.ou(loc); if (de) this.casier(de).delete(i.id); i.loc = loc; if (vers) this.casier(vers).add(i.id); this.sale('objets', i.id); }
  objetsDe = (m: string): ItemEnt[] => { const s = this.contenu.get(m); return s ? [...s].map((k) => this.objets.get(k)!) : []; };
  /** Objets du véhicule, et ce que ses meubles contiennent. */
  toutDe = (m: string): ItemEnt[] => this.objetsDe(m).flatMap((i) => [i, ...this.objetsDe(i.id)]);
  /** Le meuble qui contient l'objet, ou l'objet lui-même. */
  porteur(i: ItemEnt): ItemEnt { return i.loc.at === 'meuble' ? this.objets.get(i.loc.meuble) ?? i : i; }
  tenu(joueur: string) { for (const i of this.objets.values()) if (i.loc.at === 'main' && i.loc.player === joueur) return i; return null; }
  suivant(id: string): Module | null { for (const m of this.modules.values()) if (m.e.tow === id) return m; return null; }
  /** Convoi complet, de la tête à la dernière remorque, d'après les attelages enregistrés. */
  convoi(id: string): Module[] {
    let t = this.modules.get(id); if (!t) return []; for (let k = 0; k < 64 && t.e.tow; k++) { const n = this.modules.get(t.e.tow); if (!n) break; t = n; }
    const out: Module[] = []; for (let m: Module | null = t; m && !out.includes(m); m = this.suivant(m.e.id)) out.push(m); return out;
  }
  possede(joueur: string) { return [...this.modules.values()].filter((m) => m.e.owner === joueur); }

  // -------------------------------------------------------------- sauvegarde
  sale(t: keyof Etat['sales'], id: string) { this.sales[t].add(id); }
  get enAttente() { const s = this.sales; return s.joueurs.size + s.modules.size + s.objets.size + s.monde.size + this.mouvements.length + this.recusNeufs.length + this.joints.length; }
  /** Écrit tout ce qui a changé. La promesse se résout quand l'état présent au moment de l'appel est durable. */
  async sauver(): Promise<void> {
    while (this.encours) await this.encours.catch(() => {});
    if (!this.enAttente) return;
    const s = this.sales, mv = this.mouvements, rc = this.recusNeufs, jt = this.joints; this.joints = []; this.sales = { joueurs: new Set(), modules: new Set(), objets: new Set(), monde: new Set() }; this.mouvements = []; this.recusNeufs = [];
    const lots: Requete[] = [], tri = (x: Set<string>) => [...x].sort();
    const j = tri(s.joueurs).flatMap((k) => { const f = this.joueurs.get(k); if (!f) return []; const { id, name, empreinte, code, credits, mat, ...donnees } = f; return [{ id, nom: name, empreinte, invitation: code, credits, materiaux: mat, donnees }]; });
    const m = tri(s.modules).flatMap((k) => { const q = this.modules.get(k); return q ? [{ id: k, proprietaire: q.e.owner, rev: q.e.rev, attele_a: q.e.tow, donnees: { e: q.e, revPlan: q.revPlan, marque: q.marque } }] : []; });
    const o = tri(s.objets).flatMap((k) => { const i = this.objets.get(k); return i && !i.butin ? [{ id: k, proprietaire: i.owner, rev: i.rev, lieu: i.loc.at, porteur: i.loc.at === 'main' ? i.loc.player : null, module: i.loc.at === 'module' || i.loc.at === 'casier' ? i.loc.module : null, donnees: i }] : []; });
    if (j.length) lots.push(ecrire('joueurs', j)); if (m.length) lots.push(ecrire('modules', m)); if (o.length) lots.push(ecrire('objets', o));
    for (const [t, l, vivants] of [['objets', s.objets, this.objets], ['modules', s.modules, this.modules]] as const) { const morts = tri(l).filter((k) => !vivants.has(k)); if (morts.length) lots.push({ sql: `delete from ${t} where id in (select jsonb_array_elements_text($1::text::jsonb))`, params: [JSON.stringify(morts)] }); }
    if (rc.length) lots.push(ecrire('recus', rc.map((r) => ({ id: r.id, le: r.at, a: r.a, b: r.b, offres: r.offers })))); if (mv.length) lots.push(ecrire('mouvements', mv));
    const monde: Record<string, unknown> = { epoque: this.epoque, bac: this.bac, ferry: this.ferry, ponts: this.ponts, routes: this.routes, drapeaux: this.drapeaux, travaux: this.travaux, quetes: this.quetes, gisements: this.gisements, butin: this.butin, decor: this.decor, departs: this.departs }; if (s.monde.size) lots.push(ecrire('monde', tri(s.monde).map((cle) => ({ cle, valeur: monde[cle] }))));
    lots.push(...jt); this.encours = this.bd.lot(lots);
    try { await this.encours; this.erreur = null; }
    catch (e) {
      // rien n'a été écrit : tout redevient à sauver, dans l'ordre
      for (const t of ['joueurs', 'modules', 'objets', 'monde'] as const) for (const k of s[t]) this.sales[t].add(k); this.mouvements = [...mv, ...this.mouvements]; this.recusNeufs = [...rc, ...this.recusNeufs]; this.joints = [...jt, ...this.joints]; this.erreur = e as Error; throw e;
    } finally { this.encours = null; }
  }
}
