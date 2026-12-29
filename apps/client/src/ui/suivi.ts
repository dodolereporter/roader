/** Guidage : un seul itinéraire pour toute l'interface (GPS, carte, téléphone) et l'étape en cours. Publié deux fois par seconde, recalculé seulement s'il le faut. */
import { useSyncExternalStore } from 'react';
import { CASE_CARTE, isCar, paieDe } from '@roader/content';
import { actif, FLATS, halle, PONTS, surMur } from '@roader/world';
import { ui, type GameApi } from './store.ts';
import { direCommande } from './commandes.ts';
import { danslaRegion, isSeen, route, type Route } from './topo.ts';
import { TrajetLong } from './trajet-long.ts';

export interface Virage { sens: 'gauche' | 'droite' | 'bac' | 'demi-tour'; /** mètres restants jusqu'à lui */ m: number; /** le suivant, tout près derrière */ puis?: Virage['sens'] }
export interface Etape { id: string; titre: string; lieu: string; aide: string; ou: string; rang: number; /** position, quand ce n'est pas un lieu de la région */ p?: [number, number]; /** travail en cours */ travail?: string; /** état de la charge qui voyage, 0..1 */ charge?: number }
export interface Guide { route: Route | null; metres: number; secondes: number; virage: Virage | null; etape: Etape | null; /** nombre d'étapes */ total: number; /** nom de la destination quand ce n'est pas celle de l'étape : ami rejoint, lieu ou repère choisi */ but: string | null; /** aucune route n'y mène */ sans: boolean }
let g: Guide = { route: null, metres: 0, secondes: 0, virage: null, etape: null, total: 4, but: null, sans: false };
/** Ami que l'on va retrouver : le repère se déplace avec lui. Poser un autre repère y met fin. */
let ami: { id: string; wp: [number, number] } | null = null;
export const amiSuivi = () => ami?.id ?? null;
/** Dernière place connue de chacun, et son heure : elle reste quand quelqu'un cesse de partager, ou s'en va. */
const vus = new Map<string, { p: [number, number]; le: number }>();
export const dernierVu = (id: string) => vus.get(id) ?? null;
/** Instantanés sans nouvelle de l'ami suivi : au retour d'une coupure, sa place met une seconde à revenir. */ let muets = 0;
export function retrouver(api: GameApi, id: string): boolean { const p = ui.get().players.find((q) => q.id === id && q.online), la = p?.pos && !p.tu ? [p.pos[0], p.pos[2]] as [number, number] : vus.get(id)?.p; if (!la) return false; muets = p?.pos && !p.tu ? 0 : 99; ami = { id, wp: [...la] }; api.waypoint(ami.wp); return true; }
const subs = new Set<() => void>();
export const guide = () => g;
export const suivre = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export function useGuide<T>(sel: (g: Guide) => T): T { return useSyncExternalStore(suivre, () => sel(g)); }

/** mètres après un carrefour avant d'annoncer le suivant ; deux carrefours plus proches que cela s'annoncent ensemble */ const PASSE = 10, ENSUITE = 150;
/** Changements de route qui demandent un coup de volant, avec leur place dans le tracé. */
const trajet = (p: [number, number][], a: number, b: number) => { let s = 0; for (let k = a + 1; k <= b; k++) s += Math.hypot(p[k]![0] - p[k - 1]![0], p[k]![1] - p[k - 1]![1]); return s; };
/** Voiture tournée à l'opposé du tracé : virage manqué, ou départ dans le mauvais sens. */
export const aRebours = (p: [number, number][], i: number, cap: number) => { const b = Math.min(p.length - 1, i + 8); if (b - i < 3) return false; const d = Math.atan2(p[b]![0] - p[i]![0], p[b]![1] - p[i]![1]) - cap; return Math.cos(d) < -0.6; };
/** Chemin fait le long du tracé, entre deux points : il avance sans à-coups, là où le point le plus proche saute. */
export const avancee = (p: [number, number][], cum: number[], i: number, x: number, z: number): number => {
  let s = cum[i] ?? 0, bd = Infinity; for (let a = Math.max(0, i - 1); a <= Math.min(p.length - 2, i); a++) { const dx = p[a + 1]![0] - p[a]![0], dz = p[a + 1]![1] - p[a]![1], l = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - p[a]![0]) * dx + (z - p[a]![1]) * dz) / l)), d = (p[a]![0] + dx * t - x) ** 2 + (p[a]![1] + dz * t - z) ** 2; if (d < bd) { bd = d; s = cum[a]! + (cum[a + 1]! - cum[a]!) * t; } } return s;
};
/** Virage à annoncer : il reste affiché jusqu'à ce qu'on y soit vraiment passé, et celui qui le suit de près se montre avec lui. */
export function annoncer(tours: { i: number; sens: Virage['sens'] }[], cum: number[], s: number): Virage | null {
  const k = tours.findIndex((q) => cum[q.i]! > s - PASSE); if (k < 0) return null; const t = tours[k]!, n = tours[k + 1], puis = n && cum[n.i]! - cum[t.i]! < ENSUITE && t.sens !== 'bac' && n.sens !== 'bac' ? n.sens : undefined; return { sens: t.sens, m: Math.max(0, cum[t.i]! - s), ...(puis && { puis }) };
}
export function virages(r: Route): { i: number; sens: Virage['sens'] }[] {
  const out: { i: number; sens: Virage['sens'] }[] = [], p = r.points, cap = (a: number, b: number) => Math.atan2(p[b]![0] - p[a]![0], p[b]![1] - p[a]![1]);
  // trajet long : les carrefours se lisent dans le tracé, un angle vif sur quelques mètres ; un lacet, même serré, tourne bien plus loin
  const vif = (i: number) => { if (!r.suite && !r.voies.includes(9999) || i < 6 || i > p.length - 7) return false; const d = cap(i + 2, i + 6) - cap(i - 6, i - 2); return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) > 0.95; };
  for (let i = 1; i < p.length; i++) {
    if (r.voies[i] === r.voies[i - 1] && !vif(i)) continue;
    if (Math.hypot(p[i]![0] - p[i - 1]![0], p[i]![1] - p[i - 1]![1]) > 80) { out.push({ i: i - 1, sens: 'bac' }); continue; }
    const a = Math.max(0, i - 14), b = Math.min(p.length - 1, i + 13); if (i - a < 3 || b - i < 3) continue;
    let d = cap(Math.min(i + 4, b - 1), b) - cap(a, Math.max(a + 1, i - 5)); d = Math.atan2(Math.sin(d), Math.cos(d)); const sens = d > 0 ? 'droite' : 'gauche', v = out[out.length - 1];
    // un même carrefour ne s'annonce qu'une fois, même si le tracé y change deux fois de route
    if (Math.abs(d) > 0.4 && !(v && (i - v.i < 8 || v.sens === sens && trajet(p, v.i, i) < 45))) out.push({ i, sens });
  }
  return out;
}
/** Ordre des travaux en poche : le plus proche passe devant. Il ne se refait que si la poche change, pour que le GPS n'hésite pas en route. */
let poche = '', rangs: string[] = [];
/** À vol d'oiseau : au-delà, une course attend la fin des premiers pas au garage. */
const LOIN = 5000;
export const lieuDe = (e: Etape): [number, number] => { if (e.p) return e.p; const f = FLATS.find((q) => q.id === e.ou)!; return [f.x, f.z]; };
/** Travaux en poche : aller chercher, puis livrer. */
const enCours = (): Omit<Etape & { fait: boolean }, 'rang'>[] => {
  const l = ui.get().courses?.miens ?? [], q = ui.get().pos, d = (t: (typeof l)[number]) => { const p = (t.pret ? t.o.vers : t.o.de).p; return Math.hypot(p[0] - q[0], p[2] - q[2]); }, k = l.map((t) => t.o.id + +t.pret).join('|');
  if (k !== poche) { poche = k; rangs = [...l].sort((a, b) => d(a) - d(b)).map((t) => t.o.id); }
  return [...quete(), /* « La route effacée » ne donne ni étape ni repère : tout est sur la feuille */ ...[...l].sort((a, b) => rangs.indexOf(a.o.id) - rangs.indexOf(b.o.id)).map((t) => { const o = t.o, l = t.pret ? o.vers : o.de; const k = ui.get().consignes[o.id], m = t.pret ? ui.get().courses?.places?.find((e) => e.id === o.id) : undefined; return { id: 'travail:' + o.id, travail: o.id, fait: false, titre: o.titre, lieu: k?.gps || l.label, aide: `${k?.phrase ?? (t.pret ? o.texte : 'La charge vous attend là-bas.')} ${paieDe(o, t.etat, 1).preneur} crédits${t.etat < 0.995 ? ` dans cet état, intact à ${Math.round(t.etat * 100)} %${o.fret ? `. Ou des neufs, sans frais, à ${o.de.label}` : ''}` : ''}.`, ou: `travail:${o.id}:${t.pret ? 1 : 0}${m ? 'p' : ''}`, p: (m ? [m.p[0], m.p[2]] : [l.p[0], l.p[2]]) as [number, number], ...(t.pret && (o.fret || o.remorque) && { charge: t.etat }) }; })];
};
/** Quête à plusieurs : la même avancée pour toute l'équipe, mais chacun est guidé là où il est utile. */
const quete = (): Omit<Etape & { fait: boolean }, 'rang'>[] => {
  const v = ui.get().courses?.quete; if (!v) return []; const { q, but } = v, o = q.o, l = but === 'de' ? o.de : o.vers, k = ui.get().consignes[o.id];
  return [{ id: 'quete:' + o.id, fait: false, titre: o.titre, lieu: k?.gps || l.label, aide: k?.phrase ?? o.texte, ou: `quete:${o.id}:${but}`, p: [l.p[0], l.p[2]] }];
};
/** Vrai nom d'un lieu dans le monde en service : Garage des Rives ici, Garage de Dourmorac ailleurs. */
export const nomLieu = (id: string) => FLATS.find((q) => q.id === id)?.label ?? '';
/** Nom du lieu le plus proche d'un repère, s'il est posé dessus. */
/** Le dernier repère choisi par son nom sur la carte : il le garde, même loin de lui. */ let choisi: { p: [number, number]; nom: string } | null = null;
export const nommer = (p: [number, number], nom: string) => { choisi = { p, nom }; };
export const nomDe = (p: [number, number]) => { if (choisi && choisi.p[0] === p[0] && choisi.p[1] === p[1]) return choisi.nom; const f = FLATS.find((q) => Math.hypot(q.x - p[0], q.z - p[1]) < Math.max(25, q.r)); return f && lieuConnu(f) ? f.label : null; };
/** Repère posé par le serveur sur un bien déplacé. Une fois rejoint, ou remplacé par un autre, la mission reprend sa place. */ let bien: [number, number] | null = null;
export const guiderVers = (nom: string, p: [number, number]) => { nommer(p, nom); bien = p; ui.set({ waypoint: p }); };
/** Case de carte déjà dévoilée ; sans voile, tout l'est. */
export const dansVue = (x: number, z: number) => { const v = ui.get().carteVue; return !v || v.has(Math.floor((x + (actif?.ox ?? 0)) / CASE_CARTE) + ',' + Math.floor((z + (actif?.oz ?? 0)) / CASE_CARTE)); };
/** Un lieu a un nom une fois vu, ou quand une étape ou une annonce en poche l'a donné. */
export const lieuConnu = (f: { id: string; x: number; z: number; r: number }) => dansVue(f.x, f.z) || isSeen('lieu:' + f.id) || etapes().some((e) => e.ou === f.id || !!e.p && Math.hypot(e.p[0] - f.x, e.p[1] - f.z) < Math.max(25, f.r));
/** Le tableau du garage de départ, dès que sa halle est connue : le repère se pose dessus, pas au milieu de la cour. */
const tableau = (): { p?: [number, number] } => { const k = PONTS[0], H = k && halle(k); if (!H) return {}; const q = surMur(k, H, 'dedans', 1).p; return { p: [q[0], q[2]] }; };
/** Véhicule d'un autre posé sur le pont du garage. */
const autrui = (s: ReturnType<typeof ui.get>) => { const m = s.pont?.module ? s.modules.find((q) => q.id === s.pont!.module) : null; return m && m.owner !== s.me?.id ? m.name : null; };
/** Premières choses à faire, dans l'ordre. Titres courts : ils doivent se lire d'un coup d'œil sur le GPS. */
export function etapes(): (Etape & { fait: boolean })[] {
  const s = ui.get(), me = s.me, fait = (k: string) => !!me?.journal.some((j) => j.key === k && j.done), porte = s.held?.def === 'demibatterie', n = s.bac?.slots.filter(Boolean).length ?? 0;
  const courses = enCours(), /** une annonce choisie au mur, pas un mot trouvé dans une carcasse */ choisie = fait('premier-travail') || courses.length > 1 || courses.some((e) => !e.travail?.includes('|note|')), loin = (e: { p?: [number, number] }) => !!e.p && Math.hypot(e.p[0] - s.pos[0], e.p[1] - s.pos[2]) > LOIN && !(fait('premiere-epave') && fait('retape') && choisie);
  return [
    ...courses.filter((e) => !loin(e)),
    { id: 'epave', fait: fait('premiere-epave'), titre: 'Fouiller une épave', lieu: nomLieu('garage'), aide: 'À pied, dans la cour. Une pièce vous y attend.', ou: 'garage' },
    { id: 'retape', fait: fait('retape'), titre: 'Retaper le fourgon', lieu: nomLieu('garage'), aide: s.pont && autrui(s) ? `Le pont est pris par ${autrui(s)}. Garez-vous dans la cour, descendez et restez à côté du fourgon : il se répare au sol, ${direCommande('garage')}.` : `${s.convoy.length > 1 ? 'Dételez dans le cadre peint « Remorque », puis avancez' : 'Avancez-le'} sur le pont élévateur du garage, puis montez une pièce ou restaurez-en une, ${direCommande('garage')}.`, ou: 'garage' },
    { id: 'annonce', fait: choisie, titre: 'Décrocher une annonce', lieu: nomLieu('garage'), aide: 'Des papiers sont épinglés dans la halle, près de l’établi, et sur les panneaux de la cour. Le premier travail tient dans les bras.', ou: 'garage', ...tableau() },
    ...courses.filter(loin),
    // déjà réparé par d'autres : chaque nouveau venu a sa propre part, au même salaire
    { id: 'bac', fait: !!s.bac?.active && ((me?.batteries ?? 0) >= 2 || s.bac.slots.some((q) => q?.by === me?.id)), titre: porte ? 'Livrer la batterie' : s.bac?.active ? `Réserve du bac ${me?.batteries ?? 0}/2` : `Batteries du bac ${n}/2`, lieu: nomLieu(porte ? 'quai' : 'poste'), aide: porte ? 'Portez-la jusqu’au bac, sur le quai.' : `${s.bac?.active ? 'Le bac roule sans batterie de rechange. ' : ''}60 crédits chacune. Elles sont au poste électrique, dans la montagne. Les deux tiennent dans la soute du fourgon, chargée par l’arrière.`, ou: porte ? 'quai' : 'poste' },
  ].map((e, i) => ({ ...e, rang: i + 1 }));
}
/** Dernière étape signalée : on ne repose jamais un repère que le joueur a déplacé. */
let signale: string | null = null;

export function demarrerSuivi(api: GameApi): () => void {
  let quand = 0, calcul = 0, /** fois de suite où l'on roule à l'envers du tracé */ envers = 0, cle = '', r: Route | null = null, cum: number[] = [], tours: { i: number; sens: Virage['sens'] }[] = [], ici = 0, ecart0 = 0, timer = 0, long: TrajetLong | null = null, vu: Route | null = null, sans = false;
  // remorque dételée puis oubliée : on le dit une fois, en s'éloignant
  const dites = new Set<string>(), oubli = () => {
    const s = ui.get(), e = s.mode === 'volant' && s.me ? s.me.id : null; if (!e) return;
    if (s.speed > 12) for (const t of s.courses?.miens ?? []) { if (dites.has(t.o.id)) continue; const reste = s.items.filter((i) => t.objets.includes(i.id) && i.loc.at === 'monde').map((i) => Math.hypot((i.loc as { p: number[] }).p[0]! - s.pos[0], (i.loc as { p: number[] }).p[2]! - s.pos[2])).filter((d) => d > 40 && d < 160).length; if (reste) { dites.add(t.o.id); ui.toast(`${reste > 1 ? `Vos ${reste} colis sont restés` : 'Votre charge est restée'} par terre, derrière vous.`); return; } }
    for (const id of s.convoy.slice(1)) dites.delete(id); if (s.convoy.length !== 1 || s.speed < 12) return;
    for (const m of s.modules) { if (m.owner !== e || isCar(m.spec.kind) || m.tow || dites.has(m.id)) continue; const d = Math.hypot(m.pose.p[0] - s.pos[0], m.pose.p[2] - s.pos[2]); if (d < 40 || d > 130) continue; dites.add(m.id); ui.toast(`${m.name} reste derrière vous. Réattelez avant de partir pour l’emmener.`); return; }
  };
  const pas = () => {
    timer = 0; quand = performance.now(); const s = ui.get(); if (!s.pos[0] && !s.pos[1] && !s.pos[2]) return; /* place du joueur pas encore connue : un trajet parti d'ici resterait faux */ oubli(); let etape: Etape | null = null, total = 4;
    if (s.me && s.bac) { const l = etapes(); total = l.length; const e = l.find((q) => !q.fait); etape = e ? (g.etape && g.etape.id === e.id && g.etape.titre === e.titre && g.etape.lieu === e.lieu && g.etape.aide === e.aide && g.etape.charge === e.charge ? g.etape : e) : null; const but = e ? (e.p ? e.id + e.ou : e.ou) : null; if (e && but !== signale) { signale = but; api.waypoint(lieuDe(e)); } }
    for (const p of s.players) if (p.pos && !p.tu && p.online && p.id !== s.me?.id) vus.set(p.id, { p: [p.pos[0], p.pos[2]], le: Date.now() });
    if (ami) {
      const p = s.players.find((q) => q.id === ami!.id && q.online), w = ui.get().waypoint, nom = s.players.find((q) => q.id === ami!.id)?.name ?? 'Votre ami'; if (w !== ami.wp) ami = null; else if (p?.pos && !p.tu) { muets = 0; const loin = Math.hypot(p.pos[0] - s.pos[0], p.pos[2] - s.pos[2]);
        if (loin < 30) { ui.toast(`${p.name} est là.`); ami = null; signale = null; api.waypoint(null); } // la mission reprend sa place
        else if (Math.hypot(p.pos[0] - ami.wp[0], p.pos[2] - ami.wp[1]) > Math.max(25, loin * 0.04)) { ami = { id: ami.id, wp: [p.pos[0], p.pos[2]] }; api.waypoint(ami.wp); } }
      // le repère reste où on l'a vu en dernier ; s'il partage de nouveau, il repart avec lui
      else if (Math.hypot(ami.wp[0] - s.pos[0], ami.wp[1] - s.pos[2]) < 30) { ui.toast(p?.tu ? `${nom} est là.` : `C’est ici que vous avez vu ${nom} en dernier.`); ami = null; signale = null; api.waypoint(null); }
      else if (++muets === 5) ui.toast(p ? `${nom} ne partage plus sa position. Le repère reste où vous l’avez vu en dernier.` : `${nom} a quitté la route. Le repère reste où vous l’avez vu en dernier.`);
    }
    if (bien) { if (ui.get().waypoint !== bien) bien = null; else if (Math.hypot(bien[0] - s.pos[0], bien[1] - s.pos[2]) < 20) { bien = null; signale = null; api.waypoint(null); } }
    const wp = ui.get().waypoint, x = s.pos[0], z = s.pos[2], n = Math.max(0, s.convoy.length - 1); let metres = 0, secondes = 0, virage: Virage | null = null;
    if (!wp) { r = null; cle = ''; long?.fermer(); long = null; sans = false; } else {
      const k = [wp, !!s.bac?.active, n].join(), proche = () => { let b = 0, bd = Infinity; const p = r!.points; const essai = (a: number, c: number) => { for (let i = Math.max(0, a); i <= Math.min(p.length - 1, c); i++) { const d = (p[i]![0] - x) ** 2 + (p[i]![1] - z) ** 2; if (d < bd) { bd = d; b = i; } } }; essai(ici - 20, ici + 90); if (bd > 900) essai(0, p.length - 1); return [b, Math.sqrt(bd)] as const; };
      let [i, d] = r ? proche() : [0, 0];
      const prendre = () => { vu = r; ici = 0; cum = [0]; tours = []; if (r) { const p = r.points; for (let q = 1; q < p.length; q++) cum.push(cum[q - 1]! + Math.hypot(p[q]![0] - p[q - 1]![0], p[q]![1] - p[q - 1]![1])); tours = virages(r); [i, d] = proche(); ecart0 = Math.max(12, d); } };
      if (k !== cle || sans && quand - calcul > 20000 || r && d > ecart0 + 25 && quand - calcul > (long ? 5000 : 2000)) {
        const neuf = k !== cle; cle = k; calcul = quand; long?.fermer(); long = null; sans = false; const ici2 = [x, z] as [number, number], loin = TrajetLong.possible() && !danslaRegion(ici2, wp); let q = loin ? null : route(ici2, wp, !!s.bac?.active, n);
        // hors de la région : tracé par les Workers ; en cours de route, l'ancien tracé reste montré jusqu'au nouveau
        if (!q && TrajetLong.possible()) { long = new TrajetLong(ici2, wp, n, () => appel()); q = neuf ? null : r; } r = q; if (r !== vu || neuf) prendre();
      } else if (long?.route && long.route !== r) { r = long.route; prendre(); } else if (long?.echec) { sans = true; r = null; vu = null; }
      if (r) { ici = i; if (d < ecart0) ecart0 = Math.max(12, d); const tout = cum[cum.length - 1] || 1, reste = Math.max(0, tout - cum[i]!); metres = reste + d + r.off + (r.suite?.m ?? 0); if (long && r === long.route) long.avancer(i, reste); secondes = r.seconds * Math.min(1, metres / Math.max(1, r.meters)); virage = annoncer(tours, cum, avancee(r.points, cum, i, x, z));
        // en plein carrefour ou en manœuvre, le nez passe un instant à l'envers : on attend d'en être sûr
        envers = s.mode === 'volant' && d < 30 && metres > 60 && !(virage && virage.m < 25) && aRebours(r.points, i, s.heading) ? envers + 1 : 0; if (envers > 3) virage = { sens: 'demi-tour', m: 0 }; }
    }
    const la = etape && lieuDe(etape), but = !wp || la && la[0] === wp[0] && la[1] === wp[1] ? null : ami ? s.players.find((q) => q.id === ami!.id)?.name ?? 'Votre ami' : nomDe(wp) ?? 'Votre repère', v: Guide = { route: r, metres, secondes, virage, etape, total, but, sans };
    if (v.route === g.route && Math.round(v.metres / 5) === Math.round(g.metres / 5) && v.etape === g.etape && v.but === g.but && v.sans === g.sans && v.virage?.sens === g.virage?.sens && v.virage?.puis === g.virage?.puis) return;
    g = v; for (const f of subs) f();
  };
  const appel = () => { if (!timer) timer = window.setTimeout(pas, Math.max(0, 450 - (performance.now() - quand))); };
  appel(); const fin = ui.sub(appel); return () => { fin(); clearTimeout(timer); };
}
