/** Nom de chaque commande pour ce que le joueur a en main : touche du clavier, ou bouton de la manette dès qu'elle sert. Tout écran qui nomme une commande passe par ici. */
import { settings, ui } from './store.ts';
import { keyName } from './touches.ts';

/** Boutons lus par `Input.poll` et par `nav.ts`, dans l'ordre Xbox, puis PlayStation. */
export const BOUTONS: Record<string, [string, string]> = {
  agir: ['A', '✕'], retour: ['B', '○'], main: ['B', '○'], secondaire: ['X', '□'], klaxon: ['Y', '△'], menu: ['Start', 'Options'], carte: ['Select', 'Partage'],
  radio: ['Croix ↑', 'Croix ↑'], accroupi: ['Croix ↓', 'Croix ↓'], geste: ['Croix ←', 'Croix ←'], aligner: ['Croix →', 'Croix →'], molette: ['LB / RB', 'L1 / R1'],
  avant: ['RT', 'R2'], arriere: ['LT', 'L2'], gauche: ['Manche gauche', 'Manche gauche'], droite: ['Manche gauche', 'Manche gauche'], regarder: ['Manche droit', 'Manche droit'], courir: ['Appui manche gauche', 'Appui manche gauche'], saut: ['Appui manche droit', 'Appui manche droit'],
  declencher: ['A', '✕'], ranger: ['B', '○'],
};
/** Signes PlayStation, tracés aussi gras que les lettres : ceux de la police sont trop fins. Carré de 16, trait de 2,8. */
export const SIGNES: Record<string, string> = { '✕': 'M3.4 3.4 12.6 12.6M12.6 3.4 3.4 12.6', '○': 'M8 2.4a5.6 5.6 0 1 0 0 11.2a5.6 5.6 0 1 0 0-11.2z', '□': 'M3 3H13V13H3z', '△': 'M8 2.6 13.9 12.9H2.1z' };
/** Boutons sans usage assis dans un véhicule : on parle dans la CB en tenant l'un d'eux. Rang dans la disposition standard. */
export const BOUTONS_CB: Record<number, string> = { 13: 'accroupi', 15: 'aligner', 10: 'courir', 11: 'saut' };
/** Sans bouton à elles, ces commandes se trouvent dans la pochette : la ligne à y choisir. */
const POCHETTE: Record<string, string> = { carnet: 'Carnet', garage: 'Atelier', telephone: 'Téléphone', photo: 'Photo', sac: 'Rangement' };
const FIXES: Record<string, string> = { retour: 'Échap', ranger: 'Échap', photo: 'P', declencher: 'P', molette: 'Molette' };
const sony = (id: string) => /054c|playstation|dualshock|dualsense/i.test(id);

/** Ce qui se grave sur la touche dessinée ; null : la manette n'a pas de bouton pour cela, on ne dessine rien. */
export function nomCommande(a: string, m = ui.get().manette): string | null {
  if (m !== null && a === 'micro') a = BOUTONS_CB[settings.boutonCb] ?? 'accroupi';
  if (m !== null) return BOUTONS[a]?.[sony(m) ? 1 : 0] ?? null;
  const c = settings.keys[a]; return c ? keyName(c) : FIXES[a] ?? (/^(Key|Digit|Arrow|Space|Shift|Escape|Enter)/.test(a) ? keyName(a) : a);
}
/** La même commande dans une phrase : « touche F », « bouton X », « Start, puis Atelier ». */
export function direCommande(a: string, m = ui.get().manette): string {
  const n = nomCommande(a, m); if (m === null) return `touche ${n}`; if (n) return `bouton ${n}`;
  return POCHETTE[a] ? `${nomCommande('menu', m)}, puis ${POCHETTE[a]}` : `${nomCommande('menu', m)}`;
}
