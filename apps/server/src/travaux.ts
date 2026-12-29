/**
 * Travaux en cours : prise, charge confiée, trajet suivi, paie. Le client ne fait que demander ; ici, on relit l'annonce dans le monde, on regarde
 * où sont vraiment les choses et qui a roulé. Payer retire le travail, sa charge et ajoute les crédits d'un seul tenant : rien ne se paie deux fois.
 */
import { ANNONCES, estRoute, DUREE_TRAVAIL, itemDef, layoutOf, defaultSpec, MEMOIRE_PAIE, PAS_REPARATION, paieDe, casseDe, periodeTravaux, PHYSIQUES, specModele, tiredParts, usureDe, type ItemEnt, type LieuTravail, type Offre, type OffreGroupe, type PapierRoute, type PlaceTravail, type Travail, type Vec3, type VueTravaux } from '@roader/content';
import { annonceAilleurs, noteAilleurs, placesAilleurs, queteAilleurs } from '@roader/world/annonces';
import { actif, arrivee, cadre, cantonDe, carcasses, distCarcasse, lieuRadio, lieuTableau, offreDe, surfaceY } from '@roader/world';
import { comDe } from './communication.ts';
import { type Fiche, type Module } from './etat.ts';
import { chevauche, murs, placeDans, placeRoute } from './lieux.ts';
import type { Partie, Session } from './partie.ts';
import { refuser } from './valide.ts';

/** Annonce lue loin du lieu qui la donne : elle dit où prendre ou ramener. */
const dAilleurs = (o: Offre): Offre => ({ ...o, texte: o.fret ? `À prendre : ${o.de.label}. ${o.texte}` : o.texte.replace('à ramener ici', `à ramener : ${o.vers.label}`) });
const APPARAIT = 90, COMPAGNON = 150, MAX = 2, /** au-delà du lieu, distance où sa place se prépare */ MARQUE = 500, BULLETIN = [5 * 60_000, 9 * 60_000] as const, TENUE_ANNONCE = 90_000;
const plat = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[2] - b[2]), dans = (p: Vec3, l: LieuTravail) => plat(p, l.p) < arrivee(l) && Math.abs(p[1] - l.p[1]) < 40;
const encore = (p: Vec3, l: LieuTravail) => { const d = plat(p, l.p) - arrivee(l); return d > 0 ? `, encore ${d < 950 ? `${Math.max(10, Math.ceil(d / 10) * 10)} m` : `${(d / 1000).toFixed(1).replace('.', ',')} km`}` : ''; };
/** Ce qu'on lit d'une route effacée au tableau : ni étapes ni distance, elles diraient où chercher. */
const papier = (o: OffreGroupe) => (estRoute(o) ? { id: o.id, genre: o.genre, prime: o.prime, titre: o.titre, texte: o.texte } satisfies PapierRoute : o);
/** Canaux où passe le bulletin de fret. */
const CANAUX_FRET = [17, 19];

/** Travail pris avant que la route de la charge soit mesurée : ce que le preneur et ses compagnons ont fait. */
const fait = (t: Travail) => t.parcouru + Object.values(t.aides).reduce((n, a) => n + a.m, 0);
export class Travaux {
  private vu = new Map<string, Vec3>(); private radio = new Map<string, { quand: number; o: Offre | null; fin: number }>();
  constructor(private p: Partie) {}
  private get t() { return this.p.etat.travaux; }
  private sale() { this.p.etat.sale('monde', 'travaux'); }
  de(j: string) { return this.t.cours.filter((t) => t.par === j); }
  usure(f: Fiche, c: string) { return (f.paies ?? []).filter((q) => q.c === c && this.p.t - q.t < MEMOIRE_PAIE).length; }
  /** Charges d'absents qu'un équipier peut livrer à leur place. */
  private reprises(j: string) { return this.t.cours.filter((t) => t.par !== j && !this.p.present(t.par) && (t.o.genre === 'fragile' || t.o.genre === 'lourde' || t.o.genre === 'remorque') && !!t.aides[j]); }
  vue(j: string): VueTravaux {
    const f = this.p.etat.joueurs.get(j), usure: Record<string, number> = {}; for (const q of f?.paies ?? []) if (this.p.t - q.t < MEMOIRE_PAIE) usure[q.c] = (usure[q.c] ?? 0) + 1;
    const l = this.lu.get(j); return { miens: [...this.de(j), ...this.reprises(j)], pris: [...Object.keys(this.t.faits), ...this.t.cours.map((t) => t.o.id), ...this.p.quetes.prises], usure, tableau: l && l.k >= ANNONCES ? { lieu: l.lieu.id, offres: l.offres.filter((o) => !(o.genre === 'photo' && f?.photos?.includes(o.vers.id))), ...(l.quete && { quete: papier(l.quete) }) } : null, notes: l?.notes ?? [], places: [...this.marques.values()].flatMap((m) => { const t = m.place && this.t.cours.find((q) => q.o.id === m.place!.id); return t?.pret && (t.par === j || !!t.aides[j]) ? [m.place!] : []; }), quete: this.p.quetes.vue(j), route: this.p.quetes.routes.vue(j), invitations: this.p.quetes.invitations(j) };
  }
  /** Place marquée à l'arrivée, cherchée quand quelqu'un de l'équipe approche ; `place` null : aucune ne convient. */
  private marques = new Map<string, { place: PlaceTravail | null; vus: string }>();
  private marquer() {
    const p = this.p; for (const k of this.marques.keys()) if (!this.t.cours.some((t) => t.o.id === k)) this.marques.delete(k);
    for (const t of this.t.cours) {
      const o = t.o, m = this.marques.get(o.id); if (!t.pret || !o.fret && !o.remorque && o.genre !== 'convoi') continue; const gens = [...p.sessions.values()].filter((s) => s.liaison && (s.f.id === t.par || !!t.aides[s.f.id]) && plat(p.posMonde(s), o.vers.p) < o.vers.r + MARQUE);
      if (m) { const vus = gens.map((s) => s.f.id).sort().join(); if (m.place && vus !== m.vus) { m.vus = vus; for (const s of gens) this.publier(s.f.id); } continue; } if (!gens.length || this.occupe) continue;
      const spec = o.remorque ? (o.remorque.modele ? specModele(o.remorque.modele) : defaultSpec(o.remorque.kind)) : defaultSpec('utilitaire'), hx = spec.wid / 2 + Math.max(0, spec.fender) + 0.35, hz = spec.len / 2 + 0.5; this.occupe = true;
      void placesAilleurs(o.vers, hx, hz).then((l) => { if (!this.t.cours.includes(t)) return; const gare = p.emprises(new Set([...(t.module ? [t.module] : [])])), q = l.find(([x, y, z, yaw]) => { const f = { x, z, hx, hz, yaw }; return ![...gare, ...murs(x, z, hz + 1, y)].some((e) => chevauche(e, f)); }); this.marques.set(o.id, { place: q ? { id: o.id, p: [q[0], q[1], q[2]], yaw: q[3], hx, hz } : null, vus: '' }); }).catch((x: Error) => { console.error('Place d’arrivée introuvable :', x.message); this.marques.set(o.id, { place: null, vus: '' }); }).finally(() => { this.occupe = false; }); return;
    }
  }
  /** Vue à jour pour tous : un papier pris disparaît aussi sous les yeux des autres. */
  publier(j?: string) { for (const s of this.p.sessions.values()) if (!j || s.f.id === j) s.liaison?.envoyer('travaux', this.vue(s.f.id)); }

  // -------------------------------------------------------------- prendre, rendre
  prendre(s: Session, id: string): string {
    const p = this.p, w = p.posMonde(s), r = this.radio.get(s.f.id), dite = r?.o?.id === id && r.fin > p.t ? r.o : null, o = dite ?? offreDe(id, w, p.t) ?? refuser('Cette annonce n’est plus là. Les tableaux changent deux fois par jour');
    if (!dite && s.siege) refuser('Descendez lire l’annonce'); const note = /\|note\|(.+)$/.exec(id); if (note && !dite) { const e = carcasses(w[0], w[2]).find((c) => c.id === note[1]); if (!e || distCarcasse(e, w) > 3.2) refuser('Approchez-vous de l’épave'); }
    const miens = this.de(s.f.id); if (miens.some((t) => t.o.id === id)) refuser('Vous l’avez déjà en poche'); if (this.t.faits[id] !== undefined || PHYSIQUES.includes(o.genre) && this.t.cours.some((t) => t.o.id === id)) refuser('Quelqu’un s’en est déjà chargé');
    if (miens.length >= MAX) refuser('Deux travaux à la fois, pas plus. Finissez-en un, ou rendez-le depuis le carnet'); if (PHYSIQUES.includes(o.genre) && miens.some((t) => PHYSIQUES.includes(t.o.genre))) refuser('Une seule charge à la fois : livrez d’abord l’autre');
    if (o.genre === 'photo' && s.f.photos?.includes(o.vers.id)) refuser(`Vous avez déjà photographié ${o.vers.label}`);
    const t: Travail = { o, par: s.f.id, etat: 1, objets: [], module: null, pret: !PHYSIQUES.includes(o.genre), parcouru: 0, trajet: 0, aides: {}, pas: 0, reste: DUREE_TRAVAIL }; this.t.cours.push(t); if (dite) this.radio.delete(s.f.id); this.vu.set(s.f.id, w);
    p.etat.noter(s.f, 'premier-travail', 'Première annonce décrochée. La route paie, à qui prend son temps.', false); p.moi(s.f); this.charger(t, s); this.sale(); this.publier();
    return `${o.titre}${o.genre === 'fragile' || o.genre === 'lourde' ? `, pour ${o.vers.label}` : ''}. ${o.genre === 'reparer' ? `Il faudra ${o.mat} matériaux` : o.genre === 'remorque' ? 'Elle vous attend, le GPS sait où' : t.pret && o.fret ? `${o.fret.n > 1 ? `Les ${o.fret.n} colis sont` : 'La charge est'} à vos pieds` : o.fret ? `À prendre à ${o.de.label}` : o.vers.label}, ${o.prime} crédits`;
  }
  get enCours(): readonly Travail[] { return this.t.cours; }
  /** Un équipier présent s'occupe encore de la charge ou de la remorque d'un absent. */
  poursuivie(t: Travail, rayon: number): boolean {
    const p = this.p, l = this.charges(t); return l.length > 0 && [...p.sessions.values()].some((s) => s.liaison && s.f.id !== t.par && this.equipier(t, s.f.id) && l.some((q) => plat(q, p.posMonde(s)) < rayon));
  }
  /** Où sont les colis, la charge ou la remorque. */
  private charges(t: Travail): Vec3[] {
    const p = this.p, l: Vec3[] = t.objets.flatMap((id) => { const i = p.etat.objets.get(id); if (!i) return []; const q = i.loc.at === 'main' ? p.sessions.get(i.loc.player) : null, w = q ? p.posMonde(q) : p.posObjet(i); return w ? [w] : []; }), m = t.module ? p.corps(t.module) : null; if (m) l.push(p.sim.pose(m).p); return l;
  }
  private equipier(t: Travail, j: string) { return !!t.aides[j] || !!this.p.etat.joueurs.get(t.par)?.friends.includes(j); }
  /** Route faite par la charge elle-même, qui que ce soit qui la porte ou la conduise ; un saut n'est pas un trajet. */
  private ouCharge = new Map<string, Vec3>();
  private rouler(t: Travail) {
    const p = this.p, m = t.module ? p.corps(t.module) : null, i = t.objets[0] ? p.etat.objets.get(t.objets[0]) : null, q = i?.loc.at === 'main' ? p.sessions.get(i.loc.player) : null, w = m ? p.sim.pose(m).p : q ? p.posMonde(q) : i ? p.posObjet(i) : null; if (!w || ![w[0], w[2]].every(Number.isFinite)) return;
    const a = this.ouCharge.get(t.o.id), d = a ? plat(a, w) : 0; if (a && d < 0.3) return; this.ouCharge.set(t.o.id, [w[0], w[1], w[2]]); if (a && d <= 25) { t.trajet = (t.trajet ?? fait(t)) + d; if (p.tick % 600 < 20) this.sale(); }
  }
  /** Route faite par un équipier avec la charge d'un absent : elle compte pour sa part. */
  private relais(t: Travail, preneur?: Session) {
    const p = this.p, chef = preneur && p.posMonde(preneur); for (const q of p.sessions.values()) { if (!q.liaison || q === preneur || !this.equipier(t, q.f.id)) continue; if (chef && plat(chef, p.posMonde(q)) < COMPAGNON) { this.vu.delete(t.o.id + ' ' + q.f.id); continue; } // à côté du preneur, sa route est déjà comptée
      const k = t.o.id + ' ' + q.f.id, w = p.posMonde(q), a = this.vu.get(k), d = a ? plat(a, w) : 0; if (!a || d > 25) { this.vu.set(k, w); continue; } if (d < 0.3) continue; this.vu.set(k, w); if (!this.charges(t).some((c) => plat(c, w) < 8)) continue; const r = t.aides[q.f.id] ??= { m: 0, volant: 0 }; r.m += d; if (q.siege?.seat === 0) r.volant += d; }
    if (p.tick % 600 < 20) this.sale();
  }
  /** Annonce d'un absent rendue au tableau, sans paie ni pénalité ; faux s'il faut encore attendre. */
  abandonner(t: Travail): boolean { const m = t.module ? this.p.etat.modules.get(t.module) : null; if (m) try { this.libre(m); } catch { return false; } this.clore(t); this.publier(); return true; }
  rendre(s: Session, id: string): string { const t = this.de(s.f.id).find((q) => q.o.id === id) ?? refuser('Vous n’avez pas ce travail'); const m = t.module ? this.p.etat.modules.get(t.module) : null; if (m) this.libre(m); this.clore(t); this.publier(); return 'Annonce rendue. Quelqu’un d’autre s’en chargera'; }
  /** Colis abîmés ou perdus : des neufs, sans frais, là où l'on avait pris les premiers. La route est à refaire. */
  refaire(s: Session, id: string): string {
    const p = this.p, t = this.de(s.f.id).find((q) => q.o.id === id) ?? this.reprises(s.f.id).find((q) => q.o.id === id) ?? refuser('Vous n’avez pas ce travail'), o = t.o; if (!o.fret || !t.pret) refuser('Il n’y a rien à remplacer'); if (s.siege) refuser('Descendez d’abord'); if (!dans(p.posMonde(s), o.de)) refuser(`Les neufs sont à ${o.de.label}`);
    if (t.etat > 0.995 && t.objets.every((k) => p.etat.objets.has(k))) refuser('Rien n’est abîmé'); this.oterCharge(t.objets); Object.assign(t, { etat: 1, objets: [], pret: false, parcouru: 0, trajet: 0, aides: {} }); this.ouCharge.delete(o.id); this.charger(t, s); this.sale(); this.publier(); return `${o.fret!.n > 1 ? 'Des colis neufs' : 'Une charge neuve'}. Cette fois, tout en douceur`;
  }
  /** Une remorque confiée ne disparaît ni en roulant, ni sous les pieds de quelqu'un, ni avec ce qui n'est pas à elle. */
  private libre(m: Module) {
    const p = this.p; if (m.actif && p.vitesse(m.e.id) > 0.6) refuser('Arrêtez d’abord le convoi'); if (m.actif && p.bac.enTraversee(m.e.id)) refuser('Attendez l’accostage'); if (p.aBord(m.e.id).length) refuser('Il y a encore quelqu’un dedans'); if (p.ponts.tient(m.e.id)) refuser('Baissez d’abord le pont'); if (p.etat.toutDe(m.e.id).some((i) => i.fret)) refuser('Déchargez d’abord la charge d’un autre travail');
  }
  oterCharge(objets: readonly string[]) { const p = this.p, e = p.etat; for (const id of objets) { const i = e.objets.get(id); if (!i) continue; const m = i.loc.at === 'module' ? i.loc.module : null; e.oublier('objets', id); p.sim.objet(id, null); p.portee.effacer(id); if (m) p.charge(m); } }
  private clore(t: Travail) {
    this.ouCharge.delete(t.o.id);
    for (const k of this.vu.keys()) if (k.startsWith(t.o.id + ' ')) this.vu.delete(k); const p = this.p, e = p.etat; this.oterCharge(t.objets);
    const m = t.module ? e.modules.get(t.module) : null; if (m) {
      for (const i of e.objetsDe(m.e.id)) p.rendre(i, null); const suite = e.suivant(m.e.id); if (suite) { if (p.corps(suite.e.id)) p.sim.unhitch(suite.e.id); suite.e.tow = null; suite.e.state.parked = true; p.majModule(suite); }
      const avant = m.e.tow; if (avant && m.actif) p.sim.unhitch(m.e.id); m.e.tow = null; if (m.actif) { p.ranger([m]); if (avant) p.sim.wake(avant); } e.oublier('modules', m.e.id);
    }
    this.t.cours.splice(this.t.cours.indexOf(t), 1); this.sale();
  }

  // -------------------------------------------------------------- la charge
  /** Fait apparaître ce qui est confié, quand la personne arrive sur place : jamais au loin, jamais deux fois. */
  private charger(t: Travail, s: Session) {
    if (t.pret) return; const p = this.p, w = p.posMonde(s), l = t.o.de; if (plat(w, l.p) > l.r + APPARAIT) return;
    if (t.o.fret) {
      const c = !s.siege && !s.walk.aboard ? w : p.placeSure([...l.p]), places = this.places(c, t.o.fret.n, s.yaw), d = itemDef(t.o.fret.def); if (places.length < t.o.fret.n) return;
      for (const q of places) { const i = p.etat.creerObjet(t.o.fret.def, null, { at: 'monde', p: q, yaw: s.yaw }, d.color, t.o.de.label, { fret: { travail: t.o.id, kg: t.o.fret.kg, nom: t.o.fret.nom } }); t.objets.push(i.id); p.majObjet(i); }
    } else if (t.o.remorque) {
      const r = t.o.remorque, spec = r.modele ? specModele(r.modele) : defaultSpec(r.kind), g = [{ spec, lay: layoutOf(spec) }], autres = p.emprises(); p.chargerSol(l.p);
      const pose = placeDans({ id: l.id, label: l.label, x: l.p[0], z: l.p[2], y: surfaceY(l.p[0], l.p[2]), r: l.r, blend: 20 }, g, autres, [w[0], w[2]]) ?? placeRoute([l.p[0], surfaceY(l.p[0], l.p[2]), l.p[2]], g, autres) ?? placeRoute(w, g, autres); if (!pose) return;
      const m = p.creerModule(r.kind, t.par, r.nom, pose[0]!, tiredParts(r.kind, Math.floor(p.t) % 7), undefined, 'amis', r.modele); m.e.travail = t.o.id; t.module = m.e.id; p.activer([m]); p.info(t.par, `${r.nom} : la voilà. Reculez, attelez, et doucement`);
    }
    t.pret = true; this.sale(); this.publier(t.par);
  }
  /** Places au sol pour des caisses, devant quelqu'un : ni l'une dans l'autre, ni dans un mur, ni en l'air, ni cachées derrière un panneau. */
  places(w: Vec3, n: number, cap: number): Vec3[] {
    const p = this.p, out: Vec3[] = []; for (const r of [1.3, 2, 2.8, 3.6, 4.6, 6]) for (const a of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, 3.1]) {
      if (out.length >= n) return out; const q: Vec3 = [w[0] + Math.sin(cap + a) * r, w[1], w[2] + Math.cos(cap + a) * r], y = p.sol(q, 1.2, 1.6); if (y === null || Math.abs(y - w[1]) > 0.7) continue; q[1] = y;
      if (out.some((o) => plat(o, q) < 0.85) || !p.debout([q[0], y + 0.04, q[2]], 0.12)) continue; let obstacle = false; for (const o of p.sim.obstacles.values()) if (Math.hypot(o.x - q[0], o.z - q[2]) < 0.45 + Math.max(o.hx, o.hz)) obstacle = true; const d = plat(q, w); if (!obstacle && !murs((q[0] + w[0]) / 2, (q[2] + w[2]) / 2, d / 2 + 1, w[1]).some((m) => chevauche(m, { x: (q[0] + w[0]) / 2, z: (q[2] + w[2]) / 2, hx: 0.3, hz: d / 2 + 0.3, yaw: cap + a }))) out.push(q);
    }
    return out;
  }
  /** Droit de porter une charge confiée : qui l'a prise, ses amis, et qui fait la route avec. */
  peutPorter(j: string, i: ItemEnt) { if (this.p.quetes.peutPorter(j, i)) return true; const t = this.t.cours.find((q) => q.o.id === i.fret?.travail); return !!t && (t.par === j || !!t.aides[j] || !!this.p.etat.joueurs.get(t.par)?.friends.includes(j)); }
  /** Un choc du véhicule qui porte la charge, ou de la remorque confiée elle-même. */
  choc(module: string, force: number) {
    const p = this.p; for (const t of this.t.cours) {
      const n = t.module === module ? 1 : t.objets.length ? t.objets.filter((id) => { const i = p.etat.objets.get(id); return i?.loc.at === 'module' && i.loc.module === module; }).length / t.objets.length : 0, c = casseDe(t.o.genre, force) * n; if (c < 0.01) continue;
      t.etat = Math.max(0, Math.round((t.etat - c) * 100) / 100); this.sale(); this.publier(t.par); p.info(t.par, `${t.o.fret ? t.o.fret.nom.replace(/^./, (q) => q.toUpperCase()) : t.o.remorque!.nom} : ${Math.round(t.etat * 100)} % intact, ${paieDe(t.o, t.etat, 1).preneur} crédits à l’arrivée${t.o.fret && t.etat < 0.5 ? `. Des neufs vous attendent à ${t.o.de.label}` : ''}`);
    }
  }

  // -------------------------------------------------------------- finir
  finir(s: Session, id: string): string {
    const p = this.p, t = this.de(s.f.id).find((q) => q.o.id === id) ?? this.reprises(s.f.id).find((q) => q.o.id === id) ?? refuser('Ce travail est déjà réglé'), o = t.o, w = p.posMonde(s), sur = dans(w, o.vers);
    if (s.siege && p.vitesse(s.siege.module) > 0.6) refuser('Arrêtez-vous d’abord');
    // arriver par la route, pas par une invitation : la moitié du vol d'oiseau, au moins, a été parcourue
    if (o.genre !== 'fragile' && o.genre !== 'lourde' && o.genre !== 'remorque' && t.parcouru < plat(o.de.p, o.vers.p) * 0.6) refuser('Il faut y aller par la route');
    switch (o.genre) {
      case 'fragile': case 'lourde': {
        if (!t.pret) refuser('La charge attend encore au départ'); if (!sur) refuser(`C’est à livrer : ${o.vers.label}${encore(w, o.vers)}`);
        const loin = t.objets.filter((k) => { const i = p.etat.objets.get(k); if (!i) return true; if (i.loc.at === 'module' && p.vitesse(i.loc.module) > 0.6) return true; const q = i.loc.at === 'main' ? (p.sessions.get(i.loc.player) ? p.posMonde(p.sessions.get(i.loc.player)!) : null) : p.posObjet(i); return !q || !dans(q, o.vers); }); if (loin.length) refuser(loin.length === t.objets.length ? 'La charge n’est pas là' : `Il en manque ${loin.length} sur ${t.objets.length}`); break;
      }
      case 'remorque': { const m = t.module && p.etat.modules.get(t.module); if (!m || !m.actif) return refuser('La remorque attend encore là-bas'); { const q = p.sim.pose(p.corps(m.e.id)!).p; if (!dans(q, o.vers)) refuser(`Elle est à ramener : ${o.vers.label}${encore(q, o.vers)}`); } this.libre(m); break; }
      case 'reparer': {
        if (!sur) refuser('Approchez-vous'); if (s.siege || s.walk.aboard) refuser('Descendez d’abord'); if (p.t - (this.coup.get(s.f.id) ?? -1e9) < 1500) refuser('Un instant, ça chauffe'); const n = Math.ceil(o.mat! * (t.pas + 1) / PAS_REPARATION) - Math.ceil(o.mat! * t.pas / PAS_REPARATION); if (s.f.mat < n) refuser(`Il faut encore ${n} matériaux. Une épave en regorge`);
        this.coup.set(s.f.id, p.t); if (n) p.etat.solde(s.f, 0, -n, { genre: 'reparation', reference: o.vers.id }); t.pas++; this.sale(); if (t.pas < PAS_REPARATION) { p.moi(s.f); this.publier(s.f.id); return ['Le coffret est ouvert, les fils sont à nu', 'Les contacts sont refaits, reste à remettre le courant'][t.pas - 1]!; } break;
      }
      case 'photo': { const non = cadre(o.vers, w, p.positionDe(s).cap); if (non) refuser(non); break; }
      case 'convoi': if (!sur) refuser(`L’arrivée : ${o.vers.label}${encore(w, o.vers)}`); if (s.siege?.seat !== 0) refuser('C’est au volant que l’on signe l’arrivée'); break;
    }
    // une charge ou une remorque a fait la route avec quelqu'un : amenée autrement, elle ne se paie pas
    if ((o.genre === 'fragile' || o.genre === 'lourde' || o.genre === 'remorque') && (t.trajet ?? fait(t)) < plat(o.de.p, o.vers.p) * 0.5) refuser('Cela se livre par la route : le trajet n’a pas été fait');
    return this.payer(t, s, w);
  }
  private coup = new Map<string, number>();
  private payer(t: Travail, s: Session, w: Vec3): string {
    const p = this.p, e = p.etat, F = e.joueurs.get(t.par)!, c = cantonDe(t.o.genre === 'remorque' ? t.o.vers : t.o.de), base = Math.max(300, t.parcouru * 0.5);
    const avec = Object.entries(t.aides).flatMap(([id, a]) => { const q = p.sessions.get(id); return q?.liaison && a.m >= base && plat(p.posMonde(q), w) < 250 ? [{ q, volant: a.volant > a.m * 0.5 }] : []; }).slice(0, 3), volants = avec.filter((a) => a.volant).length, k = paieDe(t.o, t.etat, usureDe(this.usure(F, c)), avec.length, volants);
    this.clore(t); this.t.faits[t.o.id] = p.t; const noter = (f: Fiche, n: number) => { e.solde(f, n, 0, { genre: 'travail', reference: t.o.id }); f.paies = [...(f.paies ?? []).filter((q) => p.t - q.t < MEMOIRE_PAIE), { c, t: p.t }]; e.noter(f, 'premier-travail', 'Première annonce honorée. La route paie, à qui prend son temps.'); p.moi(f); };
    if (t.o.genre === 'photo') s.f.photos = [...(s.f.photos ?? []), t.o.vers.id].slice(-400); noter(F, k.preneur); if (F !== s.f) p.departs.noter(F, (b) => { (b.missions ??= []).push({ par: s.f.id, texte: `a livré « ${t.o.titre} » pour vous : ${k.preneur} crédits` }); });
    for (const a of avec) { const n = Math.max(1, Math.round(k.aide * usureDe(this.usure(a.q.f, c)))); noter(a.q.f, n); p.info(a.q.f.id, `${F.name} partage la course : ${n} crédits`); }
    this.publier(); return `${{ fragile: 'Livré', lourde: 'Livré', remorque: 'Remorque rendue', reparer: 'Le courant est revenu', photo: 'Belle prise', convoi: 'Convoi arrivé' }[t.o.genre]} : ${k.preneur} crédits${t.etat < 0.995 ? `, charge intacte à ${Math.round(t.etat * 100)} %` : ''}${avec.length ? `, prime de route à ${avec.length + 1}` : ''}`;
  }

  // -------------------------------------------------------------- trois fois par seconde
  suivre(dt: number) {
    const p = this.p; for (const t of [...this.t.cours]) {
      this.rouler(t); const s = p.sessions.get(t.par); if (!s?.liaison) { this.vu.delete(t.par); this.relais(t); continue; } this.relais(t, s); t.reste -= dt * 1000; if (!t.pret && p.tick % 60 === 0) this.charger(t, s);
      if (t.reste <= 0) { const m = t.module ? p.etat.modules.get(t.module) : null; if (m) try { this.libre(m); } catch { t.reste = 30_000; continue; } this.clore(t); this.publier(); p.info(t.par, `${t.o.titre} : trop tard, l’annonce est repartie`); }
    }
    const faits = new Set(this.t.cours.map((t) => t.par)); for (const j of faits) {
      const s = p.sessions.get(j); if (!s?.liaison) continue; const w = p.posMonde(s), a = this.vu.get(j); this.vu.set(j, w); if (!a) continue; const d = plat(a, w); if (d < 0.3 || d > 25) { if (d < 0.3) this.vu.set(j, a); continue; } // un saut n'est pas un trajet
      const avec = [...p.sessions.values()].filter((q) => q !== s && q.liaison && plat(p.posMonde(q), w) < COMPAGNON); for (const t of this.de(j)) { t.parcouru += d; for (const q of avec) { const k = t.aides[q.f.id] ??= { m: 0, volant: 0 }; k.m += d; if (q.siege?.seat === 0 && q.siege.module !== s.siege?.module) k.volant += d; } }
      if (p.tick % 600 < 20) this.sale();
    }
    if (p.tick % 1200 < 20) { const v = periodeTravaux(p.t), f = this.t.faits; for (const k of Object.keys(f)) if (Number(k.split('|')[0]) < v - 1 && p.t - f[k]! > 3600_000) { delete f[k]; this.sale(); } }
    if (actif) { this.marquer(); this.lire(); if (p.tick % 60 === 0) this.bulletins(); }
  }
  /** Bulletin de fret : de temps en temps, une annonce du coin passe à la CB de ceux qui roulent les mains libres. */
  // ce que chacun a sous les yeux : une annonce calculée à la fois, tous joueurs confondus, car un canton neuf coûte cher
  private lu = new Map<string, { lieu: LieuTravail; /** lu au village, à charger là-bas */ loin: boolean; per: number; k: number; offres: Offre[]; notes: Offre[]; spots: Set<string>; /** papier à plusieurs ; absent : pas encore lu */ quete?: OffreGroupe | null }>(); queteLue(j: string, id: string): OffreGroupe | null { const q = this.lu.get(j)?.quete; return q?.id === id ? q : null; } private tour = 0;
  /** Un papier à plusieurs peut prendre plusieurs secondes : il n'arrête pas la lecture des autres annonces. */ private occupeGroupe = false; /** essais : quel papier paraît */ lireGroupe = queteAilleurs;
  private occupe = false; private lire() {
    if (this.occupe) return; const p = this.p, l = [...p.sessions.values()].filter((s) => s.liaison), per = periodeTravaux(p.t); for (const j of this.lu.keys()) if (!p.sessions.get(j)?.liaison) this.lu.delete(j);
    for (let n = 0; n < l.length; n++) {
      const s = l[this.tour++ % l.length]!; if (s.siege && p.vitesse(s.siege.module) > 6) continue; const w = p.posMonde(s), T = lieuTableau(w), lieu = T?.l; let e = this.lu.get(s.f.id); if (!lieu) { if (e) { this.lu.delete(s.f.id); this.publier(s.f.id); } continue; }
      if (!e || e.lieu.id !== lieu.id || e.per !== per || e.loin !== T!.loin) this.lu.set(s.f.id, e = { lieu, loin: T!.loin, per, k: 0, offres: [], notes: [], spots: new Set() });
      if (e.k < ANNONCES) { const v = e; this.pendant(annonceAilleurs(lieu, per, v.k), (o) => { v.k++; if (o) v.offres.push(v.loin ? dAilleurs(o) : o); return v.k === ANNONCES; }, s.f.id, v); return; }
      if (e.quete === undefined && e.loin) e.quete = null; /* ses caisses se chargent au pied du tableau */ if (e.quete === undefined && !this.occupeGroupe) { const v = e, j = s.f.id; v.quete = null; this.occupeGroupe = true; void this.lireGroupe(lieu, per).then((o) => { if (this.lu.get(j) !== v || !o) return; v.quete = o; this.publier(j); }).catch((x: Error) => console.error('Annonce perdue :', x.message)).finally(() => { this.occupeGroupe = false; }); }
      const c = carcasses(w[0], w[2]).find((q) => !e.spots.has(q.id) && distCarcasse(q, w) < 25); if (c) { e.spots.add(c.id); const v = e; this.pendant(noteAilleurs(c.id, w, per), (o) => !!o && !!v.notes.push(o), s.f.id, v); return; }
    }
  }
  /** Une demande à la fois ; la réponse ne sert que si le joueur lit toujours le même tableau. */
  private pendant<T>(q: Promise<T | null>, suite: (o: T | null) => boolean, j: string, e: object) { this.occupe = true; void q.then((o) => { if (this.lu.get(j) === e && suite(o)) this.publier(j); }).catch((x: Error) => console.error('Annonce perdue :', x.message)).finally(() => { this.occupe = false; }); }
  private bulletins() {
    const p = this.p, com = comDe(p); if (!com) return; for (const s of p.sessions.values()) {
      if (!s.liaison) { this.radio.delete(s.f.id); continue; } let r = this.radio.get(s.f.id); if (!r) this.radio.set(s.f.id, r = { quand: p.t + BULLETIN[0] / 2 + Math.random() * BULLETIN[0], o: null, fin: 0 }); if (p.t < r.quand) continue;
      r.quand = p.t + BULLETIN[0] + Math.random() * (BULLETIN[1] - BULLETIN[0]); const cb = com.posteDe(s); if (s.siege?.seat !== 0 || !cb?.allume || !CANAUX_FRET.includes(cb.canal) || this.de(s.f.id).length) continue;
      const w = p.posMonde(s), l = lieuRadio(w, 2500); if (!l) continue; if (this.occupe) { r.quand = p.t + 2000; continue; } const R = r, S = s; this.occupe = true; void annonceAilleurs(l, periodeTravaux(p.t), Math.floor(p.t / 1000) % ANNONCES).finally(() => { this.occupe = false; }).then((o) => this.emettre(S, R, o)).catch((x: Error) => console.error('Bulletin perdu :', x.message));
    }
  }
  private emettre(s: Session, r: { o: Offre | null; fin: number }, o: Offre | null) {
    const p = this.p; if (!s.liaison || !o || this.vue(s.f.id).pris.includes(o.id) || o.genre === 'photo' && s.f.photos?.includes(o.vers.id)) return;
    r.o = o; r.fin = p.t + TENUE_ANNONCE; s.liaison.envoyer('ev', { k: 'fret', id: o.id, text: `Fret, ${o.de.label}. ${o.titre}. ${o.texte} ${o.prime} crédits. À vous.`, until: r.fin });
  }
}
