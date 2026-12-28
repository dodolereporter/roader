/** Ce qu'un joueur possède pour toujours. Le serveur seul décide ; il n'envoie que ce qui est acquis, jamais ce qui manque. */
import { cleTeinte, DEPART, NUANCIER } from '../../../packages/content/src/acquis.ts';
import type { Skin } from '../../../packages/content/src/skins.ts';
import { COMPLET, SKINS_TOUS } from './acquis-monde.ts';
import type { Fiche } from './etat.ts';
import type { Partie, Session } from './partie.ts';

/** Ce que ce joueur a déjà sur lui et sur ses véhicules, en clés du registre. */
export function portes(p: Partie, f: Fiche): Set<string> {
  const l = new Set<string>(), t = (c?: string | null) => { if (c) l.add(cleTeinte(c)); };
  for (const q of Object.values(f.avatar.tenue)) if (q) { l.add('habit:' + q.id); if (q.m) l.add('tissu:' + q.m); t(q.c); t(q.c2); }
  for (const m of p.etat.possede(f.id)) {
    if (m.e.travail) continue; const s = m.e.spec, q = s.paint; t(q.base); t(q.roof); l.add('finition:' + q.finish); t(s.roues?.jante); if (q.text) l.add('lettrage:texte');
    for (const b of q.stripes) { t(b.color); t(b.color2); if (b.motif) l.add('bande:' + b.motif); } if (q.mural) { l.add('fresque:' + q.mural.motif); q.mural.colors.forEach(t); }
    for (const a of q.autocollants ?? []) { l.add('autocollant:' + a.motif); t(a.color); t(a.color2); } for (const v of Object.values(m.e.parts)) t(v?.color);
    for (const g of Object.values(m.e.habitacle?.garnitures ?? {})) if (g) l.add('garniture:' + g); for (const r of Object.values(m.e.revetements ?? {})) if (r) l.add('revetement:' + r);
  }
  for (const k of l) if (DEPART.has(k)) l.delete(k); return l;
}
/** Acquis du joueur. La première fois, ce qu'il porte ou a monté y entre : une ancienne sauvegarde ne perd rien. */
export function acquisDe(p: Partie, f: Fiche): string[] {
  if (!f.acquisReprise) { f.acquis = [...new Set([...(f.acquis ?? []), ...portes(p, f)])]; f.acquisReprise = true; p.etat.sale('joueurs', f.id); } return f.acquis ??= [];
}
export const possede = (p: Partie, f: Fiche, cle: string) => DEPART.has(cle) || acquisDe(p, f).includes(cle) || cle.startsWith('teinte:') && acquisDe(p, f).includes(NUANCIER);
/** Débloque pour toujours et l'annonce au seul intéressé ; un skin apporte ses pièces. Faux si l'interrupteur est coupé, la clé inconnue ou déjà acquise. */
export function gagner(p: Partie, s: Session, cle: string): boolean {
  if (!p.etat.acquisOuverts) return false; const k = SKINS_TOUS.find((q) => q.cle === cle), q = COMPLET.get(cle), n = k ?? q; if (!n || q && q.a !== 'joueur' || acquisDe(p, s.f).includes(cle) || DEPART.has(cle)) return false;
  const l = acquisDe(p, s.f); l.push(cle); for (const c of k?.pieces ?? []) if (COMPLET.get(c)?.a === 'joueur' && !possede(p, s.f, c)) l.push(c); p.moi(s.f); p.dire(s.f.id, 'ev', { k: 'acquis', cle, nom: n.nom, rarete: n.rarete }); return true;
}
/** Skins que ce joueur peut voir : entiers, ou en vente et commencés. Un skin à trouver reste tu tant qu'il n'est pas complet. `vehicule` : pièces de celui qu'on travaille. */
export function skinsVus(p: Partie, f: Fiche, vehicule: ReadonlySet<string> = new Set()): { skin: Skin; pieces: string[]; complet: boolean }[] {
  return SKINS_TOUS.flatMap((skin) => { const pieces = skin.pieces.filter((c) => possede(p, f, c) || vehicule.has(c)), complet = pieces.length === skin.pieces.length || acquisDe(p, f).includes(skin.cle); return complet || skin.vente && pieces.length ? [{ skin, pieces, complet }] : []; });
}
