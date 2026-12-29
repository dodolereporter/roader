/**
 * « La route effacée » : des feuilles de croquis, une par personne, mènent de repère en repère. Le lieu à trouver ne sort jamais d'ici : le client reçoit le dessin de la
 * feuille qu'on a sous les yeux, et la réponse quand on la compare. L'équipe elle-même (invitations, départs) reste dans quetes.ts.
 */
import { bonEndroit, feuillesDues, itemDef, MEMOIRE_PAIE, partsRoute, PRESENCE_ROUTE, PRIMES_MAX, routeFinie, teinteButin, tirerButin, trouver, usureDe, vueRoute, type Feuille, type FeuilleDessinee, type OffreRoute, type QueteRoute, type SpotButin, type Vec3, type VueRoute } from '@roader/content';
import { feuilleAilleurs } from '@roader/world/annonces';
import { actif, cantonDe } from '@roader/world';
import { aPortee, maniable } from './objets.ts';
import type { Partie, Session } from './partie.ts';
import { refuser } from './valide.ts';

/** Objet d'emprunt, de la taille d'une feuille : une version du jeu qui ne connaît pas cette quête l'ouvre quand même. `fret.feuille` en fait un croquis. */
const DEF = 'carnet_route' as const, KG = 0.01, /** au-delà, une feuille est perdue */ LOIN = 60, ENTRE_ESSAIS = 3000, CACHE = 40;
const plat = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[2] - b[2]);
export interface Equipes { presents(q: QueteRoute): Session[]; dire(q: QueteRoute, texte: string, sauf?: string): void; publier(q: QueteRoute): void; nom(j: string): string; clore(q: QueteRoute): void; sale(): void }

export class Routes {
  private essais = new Map<string, number>(); private dessins = new Map<string, Promise<FeuilleDessinee | null>>(); private avant = 0; private restes = new Map<string, number>();
  constructor(private p: Partie, private g: Equipes) {}
  private get cours() { return this.p.etat.quetes.routes; }
  de(j: string) { return this.cours.find((q) => q.equipe.includes(j)) ?? null; }
  vue(j: string): VueRoute | null { const q = this.de(j); return q && vueRoute(q, Object.fromEntries(q.equipe.map((k) => [k, this.g.nom(k)]))); }

  prendre(s: Session, o: OffreRoute): string {
    const q: QueteRoute = { o, equipe: [s.f.id], pas: 0, cherche: 0, feuilles: {}, parts: {}, vu: this.p.rangement.maintenant() }; this.garnir(q, feuillesDues(q), s); this.cours.push(q); this.g.sale(); this.p.travaux.publier(); return `${o.titre}. Regardez bien la feuille : elle ne dit rien d’autre`;
  }
  /** Feuilles neuves, toutes ou aucune : la première dans la main libre de cette personne, les autres à ses pieds. */
  private garnir(q: QueteRoute, l: Feuille[], s: Session) {
    const p = this.p, e = p.etat, enMain = l.length && !s.siege && !e.tenu(s.f.id) ? 1 : 0, places = l.length > enMain ? p.travaux.places(p.posMonde(s), l.length - enMain, s.yaw) : []; if (places.length < l.length - enMain) refuser('Pas assez de place ici pour les feuilles. Faites quelques pas');
    this.oter(q, l); l.forEach((f, k) => { const i = e.creerObjet(DEF, null, k < enMain ? { at: 'main', player: s.f.id } : { at: 'monde', p: places[k - enMain]!, yaw: s.yaw }, itemDef(DEF).color, q.o.de.label, { fret: { travail: q.o.id, kg: KG, nom: 'croquis', feuille: f } }); q.feuilles[f] = i.id; p.majObjet(i); void this.dessin(q, f); });
    if (enMain) s.origine = null;
  }
  private oter(q: QueteRoute, l: Feuille[]) { this.p.travaux.oterCharge(l.flatMap((f) => q.feuilles[f] ?? [])); for (const f of l) delete q.feuilles[f]; }
  /** Avant de clore, ou d'une étape à la suivante. */
  vider(q: QueteRoute) { this.oter(q, Object.keys(q.feuilles) as Feuille[]); }
  /** Hors d'atteinte : disparue, rangée avec un véhicule, enfermée dans celui de quelqu'un d'autre, ou restée loin. Dans les mains de quelqu'un de l'équipe en jeu, elle n'est pas perdue. */
  private perdue(q: QueteRoute, f: Feuille, w: Vec3, j: string): boolean {
    const p = this.p, i = p.etat.objets.get(q.feuilles[f] ?? ''); if (!i) return true; if (i.loc.at === 'main') { const s = p.sessions.get(i.loc.player); return !s?.liaison; } const l = p.etat.porteur(i).loc, m = l.at === 'module' ? p.etat.modules.get(l.module) : null; if (m && !p.droit(j, m) && !this.g.presents(q).some((s) => p.droit(s.f.id, m))) return true; const a = p.posObjet(i); return !a || plat(a, w) > LOIN && !this.g.presents(q).some((s) => plat(a, p.posMonde(s)) < LOIN);
  }
  refaire(s: Session, q: QueteRoute): string {
    if (s.siege || s.walk.aboard) refuser('Descendez d’abord'); const w = this.p.posMonde(s), l = feuillesDues(q).filter((f) => this.perdue(q, f, w, s.f.id)); if (!l.length) refuser('Aucune feuille ne manque'); this.garnir(q, l, s); this.g.sale(); this.g.publier(q); return l.length > 1 ? `${l.length} feuilles redessinées de mémoire` : 'La feuille est redessinée de mémoire';
  }

  // -------------------------------------------------------------- le dessin
  private dessin(q: QueteRoute, f: Feuille): Promise<FeuilleDessinee | null> {
    const cle = `${q.o.id}#${q.pas}${f}`, vu = this.dessins.get(cle); if (vu) return vu; const E = q.o.etapes[q.pas]!, avant = q.pas ? q.o.etapes[q.pas - 1]!.a.oeil : q.o.de.p;
    const d = feuilleAilleurs(E, f, avant).catch((x: Error) => { console.error('Croquis perdu :', x.message); return null; }).then((o) => { if (!o) this.dessins.delete(cle); return o; }); if (this.dessins.size >= CACHE) this.dessins.delete(this.dessins.keys().next().value!); this.dessins.set(cle, d); return d;
  }
  /** Le dessin n'est rendu qu'à qui a la feuille sous les yeux. */
  async regarder(s: Session, q: QueteRoute, item: string): Promise<{ data: FeuilleDessinee }> {
    const f = this.feuille(q, item), i = this.p.etat.objets.get(item); if (!i || !maniable(this.p, s.f.id, i)) refuser('Cette feuille n’est pas à votre équipe'); const l = i!.loc; if (l.at === 'main' ? l.player !== s.f.id && !this.pres(s, l.player) : !aPortee(this.p, s, i!, 6)) refuser('Trop loin pour la lire');
    const d = await this.dessin(q, f); return d ? { data: d } : refuser('Le dessin n’est pas encore lisible. Réessayez dans un instant');
  }
  private pres(s: Session, j: string) { const a = this.p.sessions.get(j); return !!a && plat(this.p.posMonde(a), this.p.posMonde(s)) < 6; }
  private feuille(q: QueteRoute, item: string): Feuille { return (Object.keys(q.feuilles) as Feuille[]).find((f) => q.feuilles[f] === item) ?? refuser('Cette feuille n’est pas à votre équipe'); }

  // -------------------------------------------------------------- comparer
  /** « C'est bien ici ? » La réponse est oui ou non, jamais plus près ou plus loin. */
  comparer(s: Session, q: QueteRoute, item: string): string {
    const p = this.p, j = s.f.id, f = this.feuille(q, item), l = p.etat.objets.get(item)?.loc; if (s.siege || s.walk.aboard) refuser('Descendez d’abord'); if (l?.at !== 'main' || l.player !== j) refuser('Prenez la feuille en main'); if (f === 'c') refuser('Un plan ne se compare pas à ce que l’on voit. Il faut un dessin de l’endroit');
    if (p.t - (this.essais.get(j) ?? -1e9) < ENTRE_ESSAIS) refuser('Prenez le temps de regarder'); if (this.essais.size > 500) this.essais.clear(); this.essais.set(j, p.t); const E = q.o.etapes[q.pas]!, v = f === 'a' ? E.a : E.b, w = p.posMonde(s); if (!v || !w.every(Number.isFinite) || !Number.isFinite(s.yaw) || !bonEndroit(v, w, s.yaw)) return 'Non, ce n’est pas ce que montre le dessin';
    const la = this.g.presents(q).filter((k) => plat(p.posMonde(k), w) < PRESENCE_ROUTE); this.vider(q); trouver(q, q.pas, la.map((k) => k.f.id)); this.g.sale(); if (routeFinie(q)) return this.payer(q, s, la);
    try { this.garnir(q, feuillesDues(q), s); } catch { /* pas de place ici : les feuilles viendront au premier endroit dégagé */ } this.g.publier(q); this.g.dire(q, `${s.f.name} a trouvé l’endroit. Une autre feuille était cachée là`, j); return 'C’est ici. Une autre feuille était cachée là';
  }
  /** Clôture et paie d'un seul tenant : rien ne se paie deux fois. */
  private payer(q: QueteRoute, s: Session, la: Session[]): string {
    const p = this.p, e = p.etat, c = cantonDe(q.o.de), parts = partsRoute(q), gens = new Set([...q.equipe, ...Object.keys(parts)]); this.g.clore(q); e.quetes.faits[q.o.id] = p.t; const trouvent = new Set(la.filter((k) => parts[k.f.id]).sort((a, b) => +(b === s) - +(a === s)).slice(0, PRIMES_MAX).filter((k) => this.trouvaille(k, q)).map((k) => k.f.id)); let dit = 'La route est retrouvée';
    for (const j of gens) {
      const f = e.joueurs.get(j); if (!f || e.parti(j)) continue; const n = parts[j] ? Math.max(1, Math.round(parts[j]! * usureDe(p.travaux.usure(f, c)))) : 0, texte = n ? `La route est retrouvée : ${n} crédits${trouvent.has(j) ? ', et quelque chose vous attendait là' : ''}` : 'La route est retrouvée. Rien à vous verser : vous n’étiez à aucune étape';
      if (n) { e.solde(f, n, 0, { genre: 'quete', reference: q.o.id }); f.paies = [...(f.paies ?? []).filter((k) => p.t - k.t < MEMOIRE_PAIE), { c, t: p.t }]; e.noter(f, 'quete-route', 'Une route effacée, retrouvée d’un croquis à l’autre.'); p.moi(f); }
      if (j === s.f.id) dit = texte; else if (p.present(j)) p.info(j, texte, 'quete'); else if (n) p.departs.noter(f, (b) => { (b.missions ??= []).push({ texte: `« ${q.o.titre} » est finie, votre part : ${n} crédits` }); });
    }
    p.travaux.publier(); return dit;
  }
  /** Une vraie trouvaille aux pieds, tirée au hasard, à la rareté du coin. */
  private trouvaille(s: Session, q: QueteRoute): boolean {
    const p = this.p, w = p.posMonde(s), y = p.travaux.places(w, 1, s.yaw)[0] ?? w; /* nulle part où la poser devant soi : elle est à ses pieds */ if (!actif) return false; const { gen, ox, oz } = actif, am = gen.ambiance(w[0] + ox, w[2] + oz, w[1]);
    const spot: SpotButin = { id: q.o.id, genre: 'sol', p: y, yaw: s.yaw, dim: [0.8, 1.2, 0.8], lieu: 'bourg', ou: q.o.titre, biome: am.biome, froid: am.neige > 0.3 || am.biome === 'haute' || am.biome === 'toundra', loin: Math.min(1, Math.hypot(w[0], w[2]) / 60_000) };
    const def = tirerButin(spot, Math.random(), 1.6); if (!def) return false; const i = p.etat.creerObjet(def, s.f.id, { at: 'monde', p: y, yaw: s.yaw + Math.PI }, teinteButin(def, Math.random()), q.o.titre); p.majObjet(i); return true;
  }

  // -------------------------------------------------------------- trois fois par seconde
  /** Le temps de recherche ne court que si quelqu'un est en jeu ; une feuille due et absente apparaît dès que quelqu'un est à pied. */
  suivre(q: QueteRoute, l: Session[], dt: number) {
    const avant = q.cherche; q.cherche += dt; if (Math.floor(avant / 60_000) !== Math.floor(q.cherche / 60_000)) this.g.sale(); const p = this.p, manque = feuillesDues(q).filter((f) => !q.feuilles[f]); if (!manque.length || p.t < (this.restes.get(q.o.id) ?? 0)) return;
    const s = l.find((k) => !k.siege && !k.walk.aboard && k.walk.ground); if (!s) return; try { this.garnir(q, manque, s); } catch { this.restes.set(q.o.id, p.t + 5000); return; } this.restes.delete(q.o.id); this.g.sale(); this.g.publier(q); this.g.dire(q, `Une feuille de plus, près de ${s.f.name}`);
  }
  /** Millisecondes de jeu depuis le dernier passage, sans compter un arrêt du serveur. */
  pas(): number { const t = this.p.t, d = this.avant ? Math.min(2000, Math.max(0, t - this.avant)) : 0; this.avant = t; return d; }
  oublier(id: string) { this.restes.delete(id); for (const k of this.dessins.keys()) if (k.startsWith(id + '#')) this.dessins.delete(k); }
}
