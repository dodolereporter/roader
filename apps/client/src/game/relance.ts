/**
 * Le serveur a changé de version : la page neuve se charge d'elle-même, une fois, après un compte à rebours. Elle attend la fin d'un message en cours d'écriture et des envois en route.
 * Un achat, lui, n'est plus en route : la liaison est close, le serveur l'a fait et gardé, ou ne l'a jamais reçu. Si la page suivante est encore ancienne (cache), le bouton suffit.
 */
const CLE = 'roader:relance', MOTS = 'roader:brouillons', PAUSE = 120_000; export const SECONDES = 4; let routes = 0, frappe = -Infinity;
/** Messages commencés, par conversation ; « dire » pour la voix. Ils traversent le rechargement, dans cet onglet seulement. */
export const brouillons = new Map<string, string>(); try { for (const [k, v] of JSON.parse(sessionStorage.getItem(MOTS) ?? '[]') as [string, string][]) brouillons.set(k, v); sessionStorage.removeItem(MOTS); } catch { /* sans mémoire, ils se perdent */ }
export const motGarde = () => [...brouillons.values()].some((v) => v.trim());
if (typeof document !== 'undefined') { document.addEventListener('input', () => { frappe = Date.now(); }, true); /* à chaque départ de la page, bouton et F5 compris */ addEventListener('pagehide', () => { try { if (motGarde()) sessionStorage.setItem(MOTS, JSON.stringify([...brouillons].filter(([, v]) => v.trim()))); } catch { /* tant pis */ } }); }
/** Envoi qui ne doit pas être coupé par le rechargement : compte, photo. */
export function enRoute<T>(p: Promise<T>): Promise<T> { routes++; const fin = () => { routes--; }; p.then(fin, fin); return p; }
/** Quelqu'un écrit : un champ rempli, touché il y a moins de dix secondes ; une minute avec une photo jointe. Sans liaison le message ne peut plus partir : au-delà, attendre ne servirait à rien, et il est gardé. */
const ecrit = () => { const a = document.activeElement, t = Date.now() - frappe, plein = (e: Element | null) => (e instanceof HTMLTextAreaElement || e instanceof HTMLInputElement && !e.readOnly && !/^(checkbox|radio|range|button|submit|file)$/.test(e.type)) && !!e.value.trim(); return t < (document.querySelector('.joint') ? 60_000 : 10_000) && (plein(a) || [...document.querySelectorAll('form.dire input, form.saisie-tel textarea')].some(plein)); };
export interface Relance { /** on patiente : rien ne se ferme */ patienter(): void; compter(s: number): void; /** déjà relancée il y a peu : à la personne de choisir */ arreter(): void }
interface Monde { ici: { getItem(k: string): string | null; setItem(k: string, v: string): void }; heure(): number; occupe(): boolean; recharger(): void; dans(f: () => void, ms: number): unknown }
export function relancer(h: Relance, m: Monde = { ici: sessionStorage, heure: Date.now, occupe: () => routes > 0 || ecrit(), recharger: () => location.reload(), dans: (f, ms) => setTimeout(f, ms) }) {
  let garde = false; try { garde = m.heure() - Number(m.ici.getItem(CLE) ?? -Infinity) >= PAUSE; } catch { /* sans mémoire, on tournerait en rond */ } if (!garde) { h.arreter(); return; }
  let n = SECONDES; const tour = () => {
    if (m.occupe()) { n = SECONDES; h.patienter(); m.dans(tour, 1000); return; } if (n > 0) { h.compter(n--); m.dans(tour, 1000); return; }
    try { m.ici.setItem(CLE, String(m.heure())); } catch { h.arreter(); return; } m.recharger();
  }; tour();
}
