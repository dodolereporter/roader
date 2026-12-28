/**
 * Compte facultatif, côté navigateur. La session tient dans un cookie que cette page ne peut pas lire ; ici, seulement ce que le serveur en dit.
 * Sans compte, la partie tient au jeton gardé par ce navigateur. Une fois rattachée, ce jeton ne vaut plus rien et on l'oublie.
 */
import type { EtatCompte, ResumePartie, Session } from '@roader/protocol';

const CLE = 'roader.invite', LAISSEES = 'roader.laissees';
/** `laisser` : continuer celle du compte, l'autre reste à ce navigateur. */
export type Garder = 'ici' | 'compte' | 'laisser';
export interface VueCompte extends EtatCompte { /** deux parties ont avancé : le joueur tranche */ choix: { ici: ResumePartie; compte: ResumePartie; plein: boolean } | null; /** à dire au joueur dès qu'il peut lire */ mot: string | null }
let etat: VueCompte = { fournisseurs: [], compte: null, choix: null, mot: null }, repondre: ((g: Garder) => void) | null = null; const subs = new Set<() => void>();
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
/** clés refusées depuis que la page est ouverte : on ne tourne pas en rond */ const refusees = new Set<string>();
/** Le serveur refuse cette clé : mise de côté, pas oubliée. Il tourne peut-être un moment sur une autre sauvegarde. */
export function ecarterLocale() { const v = partieLocale(); if (!v) return; refusees.add(v.token); rangerLaissees([...laissees().filter((q) => q.token !== v.token), { ...v, refuse: Date.now() }]); ecrireLocale(null); }
/** Plus de clé en cours : la dernière laissée reprend sa place. */
const rappeler = () => { if (partieLocale()) return false; const s = laissees().reverse().find((q) => !refusees.has(q.token)); if (!s) return false; garderLocale(s); return true; };
/** Une clé refusée la dernière fois passe d'abord : la partie d'avant est peut-être revenue. Celle commencée entre-temps est laissée, donc gardée. */
export function retenterLocale(): string | null { const s = laissees().reverse().find((q) => q.refuse && !refusees.has(q.token)); if (!s) return null; garderLocale(s); return s.token; }
/** Refus du serveur, avec son code. */
class Refuse extends Error { code: number; constructor(m: string, code: number) { super(m); this.code = code; } }

async function demander<T>(chemin: string, corps: unknown = {}, jeton?: string): Promise<T> {
  const r = await fetch(`/api/compte/${chemin}`, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json', ...(jeton && { authorization: `Bearer ${jeton}` }) }, body: JSON.stringify(corps) });
  const v = await r.json().catch(() => null) as (T & { erreur?: string }) | null; if (!r.ok || !v) throw new Refuse(v?.erreur ?? 'Le serveur ne répond pas, réessayez', r.status); return v;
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
  async lire(): Promise<EtatCompte> { const r = await fetch('/api/compte', { credentials: 'same-origin', cache: 'no-store' }); if (r.status === 404) return etat; if (!r.ok) throw new Error('Le serveur ne répond pas encore'); const e = await r.json() as EtatCompte; poser(e); return e; },
  /**
   * Clé d'entrée si l'on est connecté, sinon null. Rattache d'abord la partie de ce navigateur ; si les deux ont avancé, attend la réponse du joueur.
   * Le jeton local n'est oublié qu'une fois la réponse du serveur reçue : une coupure au milieu se reprend au chargement suivant.
   */
  async entrer(): Promise<Session | null> {
    const e = await this.lire(), p = promis; promis = null; if (!e.compte) { rappeler(); if (p) this.dire(RETOURS.rate!); return null; } let garder: Garder | undefined, cote = false; const l = partieLocale();
    if (l) for (;;) {
      const r = await demander<{ etat: string; ici?: ResumePartie; compte?: ResumePartie; plein?: boolean }>('rattacher', garder ? { garder } : {}, l.token); if (r.etat === 'inconnu') break; /* une suppression est peut-être en route avec ce jeton : on le garde */ if (r.etat !== 'choix' && r.etat !== 'plein') { cote = r.etat === 'cote'; oublierLocale(); break; }
      const c = etat.choix; poser({ choix: r.etat === 'plein' && c ? { ...c, plein: true } : { ici: r.ici!, compte: r.compte!, plein: !!r.plein } }); const g = await new Promise<Garder>((ok) => { repondre = ok; }); if (g === 'laisser') { rangerLaissees([...laissees().filter((s) => s.token !== l.token), l]); ecrireLocale(null); break; } garder = g;
    }
    poser({ choix: null }); const s = await demander<Session>('billet'); void this.lire().catch(() => {});
    if (cote) this.dire('La partie de votre compte continue. Celle de ce navigateur est gardée de côté dans votre compte.'); else if (p === 'ok') this.dire(RETOURS.ok!); else if (p === 'lie') this.dire(`Vous pouvez vous connecter avec ${e.fournisseurs.filter((f) => e.compte!.liens.includes(f.cle)).map((f) => f.nom).join(' ou ')}.`); return s;
  },
  choisir(g: Garder) { repondre?.(g); repondre = null; },
  /** Quitte la page pour celle du fournisseur. */
  async partir(fournisseur: string, lier = false) { const { aller } = await demander<{ aller: string }>('depart', { fournisseur, lier }); location.assign(aller); },
  async delier(fournisseur: string) { await demander('delier', { fournisseur }); await this.lire(); },
  async reprendre(partie: string) { await demander('reprendre', { partie }); location.reload(); },
  /** Efface une partie de côté, pour de bon. Libère une place si le compte était plein. */
  async effacer(partie: string) { await demander('effacer', { partie, sur: true }); const e = await this.lire(), c = etat.choix; if (c?.plein && (e.compte?.gardees.length ?? 0) < 9) poser({ choix: { ...c, plein: false } }); },
  /** Combien d'autres parties attendent ici, sans les clés d'une suppression qui n'a pas abouti. */
  laissees: () => { const c = etat.compte, siennes = [c?.partie?.id, ...(c?.gardees ?? []).map((p) => p.id)]; return laissees().filter((q) => !siennes.includes(q.player)).length; },
  /** Remet en jeu une partie laissée à ce navigateur : la page se recharge et demande quoi en faire. */
  rappeler() { const c = etat.compte, siennes = [c?.partie?.id, ...(c?.gardees ?? []).map((p) => p.id)], s = laissees().reverse().find((q) => !siennes.includes(q.player)); if (s) { garderLocale(s); location.reload(); } },
  async sortir(partout = false) { await demander('sortir', { partout }); location.reload(); },
  /**
   * Pour garder la partie, sa nouvelle clé est tirée et rangée ici avant toute demande : réponse perdue ou page fermée, ce navigateur sait encore l'ouvrir.
   * Une demande sans réponse claire se répète ; elle n'est faite qu'une fois.
   */
  async supprimer(garder: boolean) {
    const defaire = () => { ecarterLocale(); if (avant) { ecrireLocale(avant); rangerLaissees(laissees().filter((q) => q.token !== avant.token)); } }, avant = partieLocale(), e = garder ? await this.lire() : null, joueur = e?.compte?.partie?.id ?? null; if (garder && !joueur) throw new Error('Impossible de savoir quelle partie garder. Rien n’a été supprimé.'); // jamais « effacer » à la place
    const s = joueur ? { player: joueur, token: btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') } : null;
    if (s) { garderLocale(s); if (partieLocale()?.token !== s.token) throw new Error('Ce navigateur refuse de garder la partie. Rien n’a été supprimé.'); }
    for (let n = 0; ; n++) try { await demander('supprimer', { sur: true, garder, ...(s && { jeton: s.token }) }); break; } catch (e) {
      const v = await this.lire().catch(() => null); if (v?.compte || v && e instanceof Refuse && e.code === 409) { if (s) defaire(); throw e; } // le compte est toujours là : rien n'est fait
      if (n >= 3) { if (v) break; throw e; } await new Promise((r) => setTimeout(r, 1500));
    }
    location.reload(); // une clé en attente dans ce navigateur n'est pas celle du compte : elle reste
  },
};
if (typeof location !== 'undefined') { const m = motDuRetour(); if (m) compte.dire(m); }
