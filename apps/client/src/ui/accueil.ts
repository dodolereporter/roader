/** Première arrivée : où en est le joueur, gardé dans ce navigateur. Une fois fini, le parcours ne revient jamais. */
import { useSyncExternalStore } from 'react';
import { compte, partieLocale } from '../game/compte.ts';
import { ui } from './store.ts';

export const ETAPES = ['porte', 'pseudo', 'perso', 'reglages', 'ami', 'vehicule'] as const;
export type EtapeAccueil = (typeof ETAPES)[number];
interface Etat { /** null : pas de parcours */ etape: EtapeAccueil | null; faites: EtapeAccueil[]; /** déjà une partie ici : il voit le parcours une fois lui aussi, avec son nom et son personnage tels quels */ ancien: boolean }
const CLE = 'roader.accueil', FINI: Etat = { etape: null, faites: [], ancien: false };
const lire = (): Etat => {
  try {
    const q = new URLSearchParams(location.search); if (q.has('essai') && !q.has('accueil')) return FINI;
    const s = localStorage.getItem(CLE); if (s === 'fini') return FINI; if (s) { const e = JSON.parse(s) as Etat; return ETAPES.includes(e.etape!) ? { ...FINI, ...e } : e.ancien ? { ...FINI, ancien: true, etape: 'porte' } : FINI; }
    return { ...FINI, ancien: !!partieLocale(), etape: 'porte' };
  } catch { return FINI; }
};
let e = lire(); const subs = new Set<() => void>();
const poser = (n: Etat) => { e = n; try { localStorage.setItem(CLE, n.etape ? JSON.stringify(n) : 'fini'); } catch { /* stockage refusé : le parcours tient le temps de la page */ } for (const f of subs) f(); };
if (e !== FINI) poser(e);
export const useAccueil = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => e);
/** Le personnage et le véhicule attendent la scène ; tant qu'elle charge, on avance sur le reste. */
const TROISD: EtapeAccueil[] = ['perso', 'vehicule'];
export const accueil = {
  get: () => e,
  aller(etape: EtapeAccueil) { poser({ ...e, etape }); },
  suivant() { const faites = [...new Set([...e.faites, e.etape!])], reste = ETAPES.filter((q) => !faites.includes(q)), pret = ui.get().status === 'jeu', n = reste.find((q) => pret || !TROISD.includes(q)) ?? reste[0]; if (n) poser({ ...e, faites, etape: n }); else accueil.finir(); },
  retour() { const p = e.faites.at(-1); if (p) poser({ ...e, faites: e.faites.slice(0, -1), etape: p }); },
  finir() { poser(FINI); },
};
/** Retour du fournisseur de connexion : partie retrouvée, on y va ; compte tout neuf, on continue. Page rechargée : on reste à son étape. */
export function revenu() { const c = compte.get(); if (e.etape !== 'porte' || !c.compte || !c.revient || c.retrouvee === null) return; if (c.retrouvee) accueil.finir(); else accueil.suivant(); }
