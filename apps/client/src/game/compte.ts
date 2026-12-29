/**
 * Compte facultatif, côté navigateur. La session tient dans un cookie que cette page ne peut pas lire ; ici, seulement ce que le serveur en dit.
 * Sans compte, la partie tient au jeton gardé par ce navigateur. Une fois rattachée, ce jeton ne vaut plus rien et on l'oublie.
 */
import { enRoute } from './relance.ts';
import type { ClefGardee, EtatCompte, ResumePartie, Session } from '@roader/protocol';

const CLE = 'roader.invite', LAISSEES = 'roader.laissees', ETAPE = 'roader.etape', ETAPE_MS = 15 * 60_000;
/** `laisser` : continuer celle du compte, l'autre reste à ce navigateur. `seule` : continuer celle du navigateur, sans toucher au compte. */
export type Garder = 'ici' | 'compte' | 'laisser' | 'seule';
export interface VueCompte extends EtatCompte { /** deux parties ont avancé : le joueur tranche */ choix: { ici: ResumePartie; compte: ResumePartie | null; plein: boolean; /** compte sans connexion : peut-être une autre personne */ laisser?: boolean } | null; /** autres parties dont ce navigateur a la clé */ ici: (ClefGardee & { player: string })[]; /** à dire au joueur dès qu'il peut lire */ mot: string | null; /** la partie jouée était déjà dans le compte ; null tant qu'on ne sait pas */ retrouvee: boolean | null; /** on revient à l'instant de se connecter ; faux quand la page est seulement rechargée */ revient: boolean }
let etat: VueCompte = { fournisseurs: [], compte: null, choix: null, attente: null, ici: [], mot: null, retrouvee: null, revient: false }, repondre: ((g: Garder) => void) | null = null; const subs = new Set<() => void>();
const poser = (p: Partial<VueCompte>) => { etat = { ...etat, ...p }; for (const f of subs) f(); };

export const partieLocale = (): Session | null => { try { const s = JSON.parse(localStorage.getItem(CLE) ?? 'null') as Session | null; return s?.token ? s : null; } catch { return null; } };
const ecrireLocale = (s: Session | null) => { if (s) localStorage.setItem(CLE, JSON.stringify({ player: s.player, token: s.token })); else localStorage.removeItem(CLE); };
/** Clés que ce navigateur n'emploie pas en ce moment : partie laissée par choix, remplacée, ou refusée (`refuse`, à réessayer). Aucune n'est jamais jetée dans le doute. */
type Laissee = Session & { refuse?: number };
const laissees = (): Laissee[] => { try { const l = JSON.parse(localStorage.getItem(LAISSEES) ?? '[]') as Laissee[]; return Array.isArray(l) ? l.filter((s) => s?.token) : []; } catch { return []; } };
const rangerLaissees = (l: Laissee[]) => { if (l.length) localStorage.setItem(LAISSEES, JSON.stringify(l)); else localStorage.removeItem(LAISSEES); };
/** Garde une clé. Celle qui était là n'est pas écrasée : elle rejoint d'abord les clés laissées. Écrire avant de retirer : une coupure au milieu laisse un double, jamais un manque. */
export function garderLocale(s: Session) { const v = partieLocale(); if (v && v.token !== s.token) rangerLaissees([...laissees().filter((q) => q.token !== v.token), v]); ecrireLocale(s); const l = laissees(); if (l.some((q) => q.token === s.token)) rangerLaissees(l.filter((q) => q.token !== s.token)); }
/** Le serveur l'a confirmé : cette clé n'ouvre plus rien, sa partie est dans un compte, ou n'avait pas commencé. */
const oublierLocale = () => { const v = partieLocale(); ecrireLocale(null); if (v) rangerLaissees(laissees().filter((q) => q.token !== v.token)); };
/** clé que le joueur a choisi de continuer sans compte : on ne le redemande pas tant que la page est ouverte */ let seule: string | null = null;
/** clés refusées depuis que la page est ouverte : on ne tourne pas en rond */ const refusees = new Set<string>();
/** Le serveur refuse cette clé : mise de côté, pas oubliée. Il tourne peut-être un moment sur une autre sauvegarde. */
export function ecarterLocale() { const v = partieLocale(); if (!v) return; refusees.add(v.token); rangerLaissees([...laissees().filter((q) => q.token !== v.token), { ...v, refuse: Date.now() }]); ecrireLocale(null); }
/** Plus de clé en cours : la dernière laissée reprend sa place. */
const rappeler = () => { if (partieLocale()) return false; const s = laissees().reverse().find((q) => !refusees.has(q.token)); if (!s) return false; garderLocale(s); return true; };
/** Une clé refusée la dernière fois passe d'abord : la partie d'avant est peut-être revenue. Celle commencée entre-temps est laissée, donc gardée. */
export function retenterLocale(): string | null { const s = laissees().reverse().find((q) => q.refuse && !refusees.has(q.token)); if (!s) return null; garderLocale(s); return s.token; }
/** Refus du serveur, avec son code. */
class Refuse extends Error { code: number; constructor(m: string, code: number) { super(m); this.code = code; } }

async function demander<T>(chemin: string, corps: unknown = {}, jeton?: string, encore = true): Promise<T> {
  const r = await enRoute(fetch(chemin[0] === '/' ? chemin : `/api/compte/${chemin}`, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json', ...(etat.compte?.qui && { 'x-compte': etat.compte.qui }), ...(jeton && { authorization: `Bearer ${jeton}` }) }, body: JSON.stringify(corps) }));
  const v = await r.json().catch(() => null) as (T & { erreur?: string }) | null; if (r.status === 401 && encore && etat.compte?.qui) { const q = etat.compte.qui, e = await compte.lire().catch(() => null); if (e?.compte?.qui === q) return demander(chemin, corps, jeton, false); } /* une vieille clé gênait : effacée, on redemande une fois, si c'est bien le même compte */ if (!r.ok || !v) throw new Refuse(v?.erreur ?? 'Le serveur ne répond pas, réessayez', r.status); return v;
}
/** Mots possibles au retour du fournisseur. Rien d'autre ne vient de l'adresse. */
const RETOURS: Record<string, string> = {
  ok: 'Vous êtes connecté. Votre partie est enregistrée sur votre compte.', annule: 'Connexion annulée. Rien n’a changé.', rate: 'La connexion n’a pas abouti. Rien n’a changé, vous pouvez réessayer.',
  expire: 'Cette connexion a trop attendu. Recommencez depuis ce navigateur.', pris: 'Cette connexion appartient déjà à un autre compte.', deja: 'Votre compte a déjà une connexion de ce genre.', attendre: 'Trop d’essais. Patientez une minute.',
};
/** Mot du retour, une seule fois ; l'adresse est nettoyée. N'importe qui peut écrire cette adresse : une bonne nouvelle attend que le serveur la confirme. */
let promis: 'ok' | 'lie' | null = null;
function motDuRetour(): string | null { const u = new URL(location.href), k = u.searchParams.get('compte'); if (k === null) return null; u.searchParams.delete('compte'); history.replaceState(null, '', u); if (k === 'ok' || k === 'lie') { promis = k; return null; } return Object.hasOwn(RETOURS, k) ? RETOURS[k]! : null; }

export const compte = {
  get: () => etat, sub: (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; },
  dire(mot: string | null) { poser({ mot }); },
  /** Parties laissées à ce navigateur. */ laissees: () => laissees().length,
  async lire(): Promise<EtatCompte> { const r = await fetch('/api/compte', { credentials: 'same-origin', cache: 'no-store' }); if (r.status === 404) return etat; if (!r.ok) throw new Error('Le serveur ne répond pas encore'); const e = await r.json() as EtatCompte; poser({ attente: null, ...e }); return e; },
  /**
   * Clé d'entrée si l'on est connecté, sinon null. Rattache d'abord la partie de ce navigateur ; si les deux ont avancé, attend la réponse du joueur.
   * Le jeton local n'est oublié qu'une fois la réponse du serveur reçue : une coupure au milieu se reprend au chargement suivant.
   */
  async entrer(): Promise<Session | null> {
    const e = await this.lire(), p = promis; promis = null; if (!e.compte) { poser({ retrouvee: false }); rappeler(); void this.regarder().catch(() => {}); if (p) this.dire(RETOURS.rate!); return null; } let garder: Garder | undefined, cote = false; const l = partieLocale(); if (l && l.token === seule) { poser({ choix: null, retrouvee: false }); return null; }
    if (l) for (;;) {
      const r = await demander<{ etat: string; ici?: ResumePartie; compte?: ResumePartie | null; plein?: boolean; laisser?: boolean }>('rattacher', garder ? { garder } : {}, l.token); if (r.etat === 'inconnu') break; /* une suppression est peut-être en route avec ce jeton : on le garde */ if (r.etat !== 'choix' && r.etat !== 'plein') { cote = r.etat === 'cote'; oublierLocale(); break; }
      const c = etat.choix; poser({ choix: r.etat === 'plein' && c ? { ...c, plein: true } : { ici: r.ici!, compte: r.compte ?? null, plein: !!r.plein, laisser: !!r.laisser } }); const g = await new Promise<Garder>((ok) => { repondre = ok; }); if (g === 'seule') { seule = l.token; poser({ choix: null, retrouvee: false, revient: p === 'ok' }); return null; } if (g === 'laisser') { rangerLaissees([...laissees().filter((s) => s.token !== l.token), l]); ecrireLocale(null); break; } garder = g;
    }
    poser({ choix: null }); const s = await demander<Session>('billet'); poser({ retrouvee: !!e.compte.partie, revient: p === 'ok' }); void this.lire().catch(() => {}); void this.regarder().catch(() => {});
    if (cote) this.dire('La partie de votre compte continue. Celle de ce navigateur est gardée de côté dans votre compte.'); else if (p === 'ok') this.dire(RETOURS.ok!); else if (p === 'lie') this.dire(`Vous pouvez vous connecter avec ${e.fournisseurs.filter((f) => e.compte!.liens.includes(f.cle)).map((f) => f.nom).join(' ou ')}.`); return s;
  },
  choisir(g: Garder) { repondre?.(g); repondre = null; },
  /** Quitte la page pour celle du fournisseur. `etape` : où reprendre au retour, gardé dans cet onglet et jamais dans l'adresse. */
  async partir(fournisseur: string, lier = false, etape?: string) {
    const { aller } = await demander<{ aller: string }>('depart', { fournisseur, lier }); try { if (etape) sessionStorage.setItem(ETAPE, JSON.stringify([etape, Date.now()])); else sessionStorage.removeItem(ETAPE); } catch { /* sans mémoire d'onglet, on reprend au début */ } location.assign(aller);
  },
  /** L'étape où l'on était en partant se connecter, rendue une seule fois : connexion faite, annulée ou ratée. */
  etapeRetour(): string | null { try { const v = sessionStorage.getItem(ETAPE); sessionStorage.removeItem(ETAPE); const [e, le] = JSON.parse(v ?? '[]') as [unknown, unknown]; return typeof e === 'string' && typeof le === 'number' && Math.abs(Date.now() - le) < ETAPE_MS ? e : null; } catch { return null; } },
  /** Partie sans connexion trouvée sur ce navigateur : elle est à nous, à quelqu'un d'autre, ou on ne touche à rien. */
  async confirmer(choix: 'lier' | 'ouvrir' | 'annuler') { const nom = etat.fournisseurs.find((f) => f.cle === etat.attente?.fournisseur)?.nom; await demander('confirmer', { choix, no: etat.attente?.no }).catch(async (e: Error) => { await this.lire().catch(() => {}); throw e; }); /* la question a changé : on montre la nouvelle */ if (choix === 'ouvrir') { location.reload(); return; } await this.lire(); if (choix === 'lier') this.dire(`Vous pouvez vous connecter avec ${nom}.`); },
  async delier(fournisseur: string) { await demander('delier', { fournisseur }); await this.lire(); },
  async reprendre(partie: string) { await demander('reprendre', { partie }); location.reload(); },
  /** Efface une partie de côté : à la corbeille, ou `definitif`. Libère une place si le compte était plein. */
  async effacer(partie: string, definitif = false) { await demander('effacer', { partie, definitif, sur: true }); const e = await this.lire(), c = etat.choix; if (c?.plein && (e.compte?.gardees.length ?? 0) < 9) poser({ choix: { ...c, plein: false } }); },
  /** Reprend une partie de la corbeille du compte, et la joue. */
  async recuperer(partie: string) { await demander('recuperer', { partie }); location.reload(); },
  async detruire(partie: string) { await demander('detruire', { partie, sur: true }); await this.lire(); },

  // clés rangées ici, avec ou sans compte. `ici` suit ce que le serveur en dit.
  /** Demande au serveur ce qu'ouvrent les clés laissées à ce navigateur. */
  async regarder() {
    const l = laissees().slice(-30).reverse(); if (!l.length) { if (etat.ici.length) poser({ ici: [] }); return; } const r = await fetch('/api/parties', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jetons: l.map((q) => q.token) }) }); if (!r.ok) return;
    const v = await r.json() as ClefGardee[]; poser({ ici: l.map((q, k) => ({ ...v[k]!, player: q.player })) });
  },
  /** Remet en jeu une partie laissée ici ; celle qu'on joue est gardée. Avec un compte, la page demande quoi en faire. */
  async rouvrir(joueur: string) { const s = laissees().find((q) => q.player === joueur); if (!s) return; if (etat.ici.find((q) => q.player === joueur)?.etat === 'corbeille') await demander('/api/parties/recuperer', { jeton: s.token }); garderLocale(s); location.reload(); },
  /** Efface pour de bon une partie de la corbeille ouverte par une clé d'ici. */
  async detruireIci(joueur: string) { const s = laissees().find((q) => q.player === joueur); if (!s) return; await demander('/api/parties/detruire', { jeton: s.token, sur: true }); rangerLaissees(laissees().filter((q) => q.token !== s.token)); await this.regarder(); },
  async sortir(partout = false) { await demander('sortir', { partout }); location.reload(); },
  /**
   * `vu` : les parties telles que le joueur les a lues ; si elles ont changé, le serveur refuse. `tout` : les parties de côté restent aussi sur ce navigateur.
   * Pour garder une partie, sa nouvelle clé est tirée et rangée ici avant toute demande : réponse perdue ou page fermée, ce navigateur sait encore l'ouvrir.
   * Une demande sans réponse claire se répète ; elle n'est faite qu'une fois.
   */
  async supprimer(garder: boolean, o: { vu?: EtatCompte['compte']; definitif?: boolean; tout?: boolean } = {}) {
    const vu = o.vu ?? etat.compte ?? (await this.lire()).compte, joueur = garder ? vu?.partie?.id ?? null : null; if (!vu || garder && !joueur) throw new Error('Impossible de savoir quelles parties sont là. Rien n’a été supprimé.'); // jamais « effacer » à la place
    const avant = partieLocale(), defaire = () => { ecarterLocale(); if (avant) { ecrireLocale(avant); rangerLaissees(laissees().filter((q) => q.token !== avant.token)); } }, tirer = (player: string): Session => ({ player, token: btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') });
    const s = joueur ? tirer(joueur) : null, aussi = garder && o.tout ? vu.gardees.map((p) => tirer(p.id)) : [];
    if (s) { if (aussi.length) rangerLaissees([...laissees(), ...aussi]); garderLocale(s); if (partieLocale()?.token !== s.token || aussi.some((a) => !laissees().some((q) => q.token === a.token))) throw new Error('Ce navigateur refuse de garder la partie. Rien n’a été supprimé.'); }
    const demande = { sur: true, garder, partie: vu.partie?.id ?? null, autres: vu.gardees.map((p) => p.id), definitif: !!o.definitif, corbeille: vu.corbeille.map((p) => p.id), ...(s && { jeton: s.token }), ...(aussi.length && { aussi: Object.fromEntries(aussi.map((a) => [a.player, a.token])) }) };
    for (let n = 0; ; n++) try { await demander('supprimer', demande); break; } catch (e) {
      const v = await this.lire().catch(() => null); if (v?.compte || v && e instanceof Refuse && e.code === 409) { if (s) defaire(); throw e; } // le compte est toujours là : rien n'est fait
      if (n >= 3) { if (v) break; throw e; } await new Promise((r) => setTimeout(r, 1500));
    }
    location.reload(); // une clé en attente dans ce navigateur n'est pas celle du compte : elle reste
  },
};
if (typeof location !== 'undefined') { const m = motDuRetour(); if (m) compte.dire(m); }
