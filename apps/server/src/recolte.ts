/**
 * Récolte et carte dévoilée. Un gisement est commun à tous : chaque geste mené au bout lui ôte une charge et la donne à une seule personne.
 * Le client demande à commencer ; le serveur compte le temps, surveille qu'on reste sur place et termine seul. Rien à gagner à mentir ou à couper.
 */
import { randomInt } from 'node:crypto';
import { apresArret, aRendre, heureRetour, presentsDe, ajouterLot, CASE_CARTE, direLot, dureeGeste, GISEMENT, MATIERE, RECOLTABLES, OUTIL_LABEL, poidsLot, RECETTES, SAC_KG, tient, VRAC_KG, VUE_CARTE, type Lot, type Recette, type Recolte, type Vec3 } from '@roader/content';
import type { Ev } from '@roader/protocol';
import { actif, gisements, type Gisement } from '@roader/world';
import type { Fiche, Module } from './etat.ts';
import { lieu } from './lieux.ts';
import type { Partie, Session } from './partie.ts';
import { refuser } from './valide.ts';

const PORTEE = 3.2, BOUGE = 0.9, TEMOIN = 150, HEURE = 3600_000, VOISIN = 40, /** part d'une grappe qui revient en premier */ PLANCHER = 0.5, GRAPPE = 200, BREDOUILLE = 12 * 60_000, APPROCHE = 700, REPIT = 60_000, /** mètres : au-delà, un geste ne se voit pas, et le dire donnerait la place de quelqu'un */ ENTENDU = 300;
const canton = (id: string) => id.split(':')[1] ?? '';
const plat = (a: ArrayLike<number>, b: ArrayLike<number>) => Math.hypot(a[0]! - b[0]!, a[2]! - b[2]!);
/** Case d'un point local et ses voisines assez proches pour être vues. */
function casesAutour(px: number, pz: number): string[] { const x = px + (actif?.ox ?? 0), z = pz + (actif?.oz ?? 0), i0 = Math.floor(x / CASE_CARTE), j0 = Math.floor(z / CASE_CARTE), o: string[] = []; for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) if (i === i0 && j === j0 || Math.hypot((i + 0.5) * CASE_CARTE - x, (j + 0.5) * CASE_CARTE - z) < VUE_CARTE) o.push(`${i},${j}`); return o; }
const carnet = (f: Fiche): Recolte => f.recolte ??= { sac: {}, outil: 0 };

/** Premier outil : la première épave fouillée le donne, y compris à qui jouait avant qu'il existe. */
export function outiller(p: Partie, f: Fiche): string { if (!p.etat.recolteOuverte) return ''; const r = carnet(f); if (r.outil) return ''; r.outil = 1; p.etat.noter(f, 'trousse', 'Au fond d’une épave, une trousse d’outils : pied-de-biche, scie, pinces. De quoi récupérer ce que la route a laissé.'); return `, et une ${OUTIL_LABEL[1].toLowerCase()}`; }
/** Ajoute au sac ce qui tient, rend ce qui a été pris. */
export function ajouterSac(p: Partie, f: Fiche, lot: Lot): Lot { if (!p.etat.recolteOuverte) return {}; const r = carnet(f), pris = tient(r.sac, lot, SAC_KG); r.sac = ajouterLot(r.sac, pris); p.etat.sale('joueurs', f.id); return pris; }

export class Recoltes {
  /** remplaçable par les essais */ autour: (x: number, z: number, r: number) => Gisement[] = gisements;
  private cours = new Map<string, { g: Gisement; fin: number; ou: Vec3 }>(); private cases = new Map<string, Set<string>>();
  constructor(private p: Partie) {}
  get ouverte() { return this.p.etat.recolteOuverte; }
  private exiger() { if (!this.ouverte) refuser('Rien à récolter pour le moment'); }
  private get vides() { return this.p.etat.gisements; }
  reste(g: Gisement) { return this.vides[g.id]?.r ?? GISEMENT[g.genre].charges; }
  /** Ce que chaque joueur sait des gisements entamés, dans ses environs seulement : un gisement qui baisse au loin dirait que quelqu'un s'y trouve. */
  private sus = new WeakMap<Session, { liaison: Session['liaison']; l: Map<string, { r: number; x: number; z: number }> }>();
  /** Gestes restants des gisements entamés des environs, à l'arrivée. */
  etats(s: Session): Record<string, number> { const l = new Map<string, { r: number; x: number; z: number }>(); this.sus.set(s, { liaison: s.liaison, l }); if (!this.ouverte) return {}; const w = this.p.posMonde(s); for (const [k, v] of Object.entries(this.vides)) if (plat(w, [v.x, 0, v.z]) < APPROCHE) l.set(k, { r: v.r, x: v.x, z: v.z }); return Object.fromEntries([...l].map(([k, v]) => [k, v.r])); }
  /** Deux fois par seconde, et dès qu'un gisement baisse. Laissé loin derrière, il s'oublie ; en y revenant, on l'apprend avant de le voir. */
  suivre() {
    if (!this.ouverte) return; const V = Object.entries(this.vides);
    for (const s of this.p.sessions.values()) {
      const q = this.sus.get(s); if (!s.liaison || !q || q.liaison !== s.liaison) continue; const w = this.p.posMonde(s), dire = (id: string, reste: number | null) => s.liaison!.envoyer('gisement', { id, reste });
      for (const [k, v] of q.l) if (!this.vides[k] || plat(w, [v.x, 0, v.z]) > APPROCHE + 100) { q.l.delete(k); dire(k, null); }
      for (const [k, v] of V) if (q.l.get(k)?.r !== v.r && plat(w, [v.x, 0, v.z]) < APPROCHE) { q.l.set(k, { r: v.r, x: v.x, z: v.z }); dire(k, v.r); }
    }
  }

  commencer(s: Session, id: string) {
    this.exiger();
    const p = this.p, f = s.f, w = p.posMonde(s); if (this.cours.get(f.id)?.g.id === id) return; if (s.siege || s.walk.aboard) refuser('Descendez d’abord');
    const g = this.autour(w[0], w[2], 8).find((q) => q.id === id); if (!g || plat([g.x, 0, g.z], w) > PORTEE || Math.abs(g.y - w[1]) > 3) return refuser('Approchez-vous'); if (p.etat.tenu(f.id)) refuser('Posez d’abord ce que vous tenez');
    const d = GISEMENT[g.genre], outil = f.recolte?.outil ?? 0; if (outil < d.outil) refuser(d.outil === 1 ? 'Ça ne cède pas à mains nues : une épave cache peut-être de quoi faire' : 'Il faudrait une trousse d’atelier, elle se fabrique à l’établi');
    if (!this.reste(g)) refuser('Il n’y a plus rien ici pour le moment'); if (poidsLot(f.recolte?.sac) + MATIERE[d.matiere].kg > SAC_KG) refuser('Votre sac est plein : videz-le dans un véhicule');
    if (this.cours.has(f.id)) this.arreter(f.id); const ms = dureeGeste(g.genre, outil); this.cours.set(f.id, { g, fin: p.t + ms, ou: [...w] }); p.evenement({ k: 'recolte', player: f.id, id, geste: d.geste, ms }, w, ENTENDU);
  }
  /** Ce joueur a les mains à une récolte. */ occupe(j: string) { return this.cours.has(j); }
  private arreter(j: string) { const c = this.cours.get(j); if (!c) return; this.cours.delete(j); const e: Ev = { k: 'recolte-fin', player: j, id: c.g.id, ok: false, matiere: null, n: 0 }; this.p.evenement(e, c.ou, ENTENDU); const s = this.p.sessions.get(j); if (s && plat(this.p.posMonde(s), c.ou) >= ENTENDU) s.liaison?.envoyer('ev', e); /* parti d'un coup : le geste s'arrête aussi chez lui */ }
  /** Vingt fois par seconde, seulement si quelqu'un travaille. */
  veiller() {
    if (!this.cours.size) return; const p = this.p;
    for (const [j, c] of [...this.cours]) {
      const s = p.sessions.get(j); if (!s?.liaison || s.siege || s.walk.aboard || s.chute || p.etat.tenu(j) || plat(p.posMonde(s), c.ou) > BOUGE) { this.arreter(j); continue; } if (p.t < c.fin) continue;
      const { g } = c, d = GISEMENT[g.genre], reste = this.reste(g); if (!reste) { this.arreter(j); p.info(j, 'Quelqu’un a pris le dernier morceau'); continue; } // à deux, le second arrive trop tard : rien ne se dédouble
      const n = ajouterSac(p, s.f, { [d.matiere]: randomInt(d.gain[0], d.gain[1] + 1) })[d.matiere] ?? 0; if (!n) { this.arreter(j); p.info(j, 'Votre sac est plein'); continue; }
      this.cours.delete(j); this.noter(g, reste - 1, j); p.etat.sale('monde', 'gisements'); p.etat.mouvement({ genre: 'recolte', joueur: j, reference: `${g.id} ${n} ${d.matiere}` });
      p.etat.noter(s.f, 'premiere-recolte', 'Le bord de la route est plein de choses utiles, pour qui s’arrête et se baisse.'); p.moi(s.f); this.suivre(); p.evenement({ k: 'recolte-fin', player: j, id: g.id, ok: true, matiere: d.matiere, n }, c.ou, ENTENDU);
      void p.etat.sauver().catch((e) => console.error('Récolte à enregistrer, nouvel essai à venir :', (e as Error).message));
    }
  }
  /** Même règle que les trouvailles (content/retours.ts) : chaque gisement a son heure, plus tôt là où il passe du monde. */
  noter(g: Gisement, r: number, j: string) {
    this.faim.set(j, this.p.t);
    const t = this.p.t, c = canton(g.id), l = Object.entries(this.vides).filter(([k]) => k !== g.id && canton(k) === c).map(([, v]) => v), h = GISEMENT[g.genre].repousse;
    this.vides[g.id] = { r, t, h, x: g.x, z: g.z, j, p: heureRetour(g.id, Math.floor(t / HEURE), t, h, presentsDe([...l, { j, t }], t), l.flatMap((v) => v.p ?? [])) };
  }
  private repris = false; /** dernière fois que chacun a trouvé quelque chose, depuis qu'il est là */ private faim = new Map<string, number>();
  /** Toutes les cinq secondes : ce qui a eu le temps de repousser revient, et la moitié d'une grappe revient avant le reste. Jamais sous les yeux de quelqu'un. */
  repousser() {
    if (!this.ouverte) return; const p = this.p, L = Object.entries(this.vides); if (!L.length) { this.repris = true; return; }
    if (!this.repris) { this.repris = true; const vu = (p.etat.butin as { vu?: number }).vu; for (const [id, v] of L) { v.p ??= v.t + v.h * HEURE; if (vu) v.p = apresArret(id, Math.floor(v.t / HEURE), v.p, vu, p.t); } }
    const ici = [...p.sessions.values()].filter((s) => s.liaison).map((s) => p.posMonde(s)), cachee = (v: { x: number; z: number }) => !ici.some((w) => plat(w, [v.x, 0, v.z]) < TEMOIN); let n = 0;
    const rendre = (id: string) => { delete this.vides[id]; n++; };
    for (const [id, v] of L) if (p.t >= (v.p ?? v.t + v.h * HEURE) && cachee(v)) rendre(id);
    // la grappe : ce qui se voit d'une même halte, déjà connu puisqu'on vient d'y passer ; un canton entier obligerait à en calculer d'autres
    const faits = new Set<string>(); for (const [id, v] of L) {
      if (!this.vides[id] || v.r || faits.has(id) || !cachee(v)) continue; const g = this.autour(v.x, v.z, GRAPPE), l = g.flatMap((q) => { const e = this.vides[q.id]; return e && !e.r ? [{ id: q.id, depuis: e.t, r: e.p ?? e.t + e.h * HEURE }] : []; }); for (const q of l) faits.add(q.id);
      for (const q of aRendre(l, g.length, PLANCHER, p.t)) if (cachee(this.vides[q]!)) rendre(q);
    }
    // la part de chacun : après douze minutes bredouille, l'endroit vide dont on approche rend une chose, avant qu'on le voie
    for (const [id, s] of p.sessions) {
      if (!s.liaison) { this.faim.delete(id); continue; } const f = this.faim.get(id); if (f === undefined) { this.faim.set(id, p.t); continue; } if (p.t - f < BREDOUILLE) continue; const w = p.posMonde(s), outil = s.f.recolte?.outil ?? 0, utile = (q: Gisement) => GISEMENT[q.genre].outil <= outil;
      let servi = false; for (const [k, e] of Object.entries(this.vides)) { // une chose par endroit vidé, sur tous ceux qu'il a devant lui
        if (e.r || p.t - e.t <= REPIT || plat(w, [e.x, 0, e.z]) >= APPROCHE || !cachee(e)) continue; const l = this.autour(e.x, e.z, GRAPPE); if (l.some((q) => q.id === k && utile(q)) && l.every((q) => !utile(q) || this.vides[q.id]?.r === 0)) { rendre(k); servi = true; }
      }
      if (servi) this.faim.set(id, p.t - BREDOUILLE + REPIT); // tant qu'il n'a rien pris, l'endroit suivant l'attend aussi
    }
    if (n) p.etat.sale('monde', 'gisements');
  }

  // -------------------------------------------------------------- véhicules et établi
  vrac(s: Session, m: Module, sens: 'charger' | 'reprendre'): string {
    this.exiger();
    const p = this.p, r = carnet(s.f); if (m.e.travail) refuser('Elle vous est confiée : rien d’autre à bord'); if (p.vitesse(m.e.id) > 0.6) refuser('Attendez l’arrêt');
    if (sens === 'reprendre' && m.e.owner !== s.f.id) refuser('Ce chargement n’est pas à vous');
    const l = sens === 'charger' ? tient(m.e.vrac, r.sac, VRAC_KG[m.e.spec.kind]) : tient(r.sac, m.e.vrac ?? {}, SAC_KG); if (!poidsLot(l)) refuser(sens === 'charger' ? poidsLot(r.sac) ? `${m.e.name} ne peut plus rien prendre` : 'Votre sac est vide' : poidsLot(m.e.vrac) ? 'Votre sac est plein' : 'Rien en vrac à bord');
    const k = sens === 'charger' ? 1 : -1; r.sac = ajouterLot(r.sac, l, k === 1 ? -1 : 1); m.e.vrac = ajouterLot(m.e.vrac, l, k); if (!poidsLot(m.e.vrac)) delete m.e.vrac;
    p.etat.sale('joueurs', s.f.id); p.charge(m.e.id); p.majModule(m); p.moi(s.f); return `${direLot(l)} ${sens === 'charger' ? 'à bord' : 'dans le sac'}`;
  }
  /** Sac d'abord, puis les véhicules à soi garés autour. */
  transformer(s: Session, quoi: Recette, n: number): string {
    this.exiger();
    const p = this.p, f = s.f, c = RECETTES[quoi], r = carnet(f), w = p.posMonde(s); if (c.outil && (n !== 1 || r.outil >= c.outil)) refuser('Vous avez déjà mieux'); if (c.outil > r.outil + 1) refuser('Il faut d’abord la trousse de récupération : fouillez une épave');
    const autour = p.etat.possede(f.id).filter((m) => m.actif && !m.e.travail && m.e.vrac && p.distModule(w, p.corps(m.e.id)!) < VOISIN), sources: { l: Lot; m: Module | null }[] = [{ l: r.sac, m: null }, ...autour.map((m) => ({ l: m.e.vrac!, m }))];
    const de: Lot = c.de, faut: Lot = {}; for (const m of RECOLTABLES) if (de[m]) faut[m] = de[m]! * n; const manque: Lot = {}; for (const m of RECOLTABLES) { const a = sources.reduce((t, q) => t + (q.l[m] ?? 0), 0); if (a < (faut[m] ?? 0)) manque[m] = faut[m]! - a; } if (poidsLot(manque)) refuser(`Il manque ${direLot(manque)}`);
    if (f.credits < c.credits * n) refuser(`Il faut ${c.credits * n} crédits, vous en avez ${f.credits}`);
    for (const q of sources) { const pris: Lot = {}; for (const m of RECOLTABLES) { const k = Math.min(faut[m] ?? 0, q.l[m] ?? 0); if (k) { pris[m] = k; faut[m]! -= k; } } if (!poidsLot(pris)) continue; const l = ajouterLot(q.l, pris, -1); if (!q.m) r.sac = l; else { if (poidsLot(l)) q.m.e.vrac = l; else delete q.m.e.vrac; p.charge(q.m.e.id); p.majModule(q.m); } }
    if (c.outil) r.outil = c.outil; p.etat.solde(f, -c.credits * n, c.mat * n, { genre: 'transformation', reference: quoi }); p.moi(f); return c.outil ? `${c.label} : les gestes vont plus vite, et les gros transformateurs cèdent` : `${c.mat * n} matériaux`;
  }

  // -------------------------------------------------------------- carte dévoilée
  carte(f: Fiche): string[] { if (!this.ouverte) return []; const l = f.carte ??= []; if (!f.carteReprise) this.reprendre(f, l); return l; }
  /** Une seule fois par personne : ce qu'elle connaissait avant le voile (lieux du carnet, garage, dernière aire, ses véhicules) se dévoile d'un coup. */
  private reprendre(f: Fiche, l: string[]) {
    const c = new Set(l), voir = (q: { x: number; z: number } | undefined) => { if (q && Number.isFinite(q.x + q.z)) for (const k of casesAutour(q.x, q.z)) if (!c.has(k)) { c.add(k); l.push(k); } };
    for (const j of f.journal) if (j.key.startsWith('lieu-')) voir(lieu(j.key.slice(5))); voir(lieu('garage')); voir(lieu(f.aire)); for (const m of this.p.etat.possede(f.id)) voir({ x: m.e.pose.p[0], z: m.e.pose.p[2] });
    f.carteReprise = true; this.p.etat.sale('joueurs', f.id);
  }
  /** Une fois par seconde et par personne : la case où l'on passe, et ses voisines proches. */
  devoiler(s: Session) {
    if (!this.ouverte) return;
    const w = this.p.posMonde(s), l = this.carte(s.f); let c = this.cases.get(s.f.id); if (!c || c.size !== l.length) this.cases.set(s.f.id, c = new Set(l)); const neuf = casesAutour(w[0], w[2]).filter((k) => !c.has(k));
    if (!neuf.length) return; for (const k of neuf) { c.add(k); l.push(k); } this.p.etat.sale('joueurs', s.f.id); this.p.dire(s.f.id, 'carte', neuf);
  }
}
